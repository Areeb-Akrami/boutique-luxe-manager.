import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { cn, isValidEmail, getPasswordStrength } from "@/lib/utils";
import { toast } from "sonner";
import { Eye, EyeOff, Sparkles, Mail, Lock, ArrowRight } from "lucide-react";

type AuthMode = "login" | "signup" | "reset" | "update-password";

export default function Auth() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, signIn, signUp, signOut, resetPassword, updatePassword, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const passwordStrength = getPasswordStrength(password);

  useEffect(() => {
    if (user && mode !== "update-password") {
      navigate("/");
    }

    const type = searchParams.get("type");
    if (type === "recovery") {
      setMode("update-password");
    }

    // Handle hash fragments (e.g., errors from Supabase redirects)
    const hash = window.location.hash;
    if (hash) {
      const params = new URLSearchParams(hash.substring(1));
      const error = params.get("error_description") || params.get("error");
      if (error) {
        toast.error(error.replace(/\+/g, " "));
        // Clear hash to prevent repeated toasts
        window.history.replaceState(null, "", window.location.pathname + window.location.search);

        // If we were in recovery mode, go back to login
        if (type === "recovery") {
          setMode("login");
          navigate("/auth", { replace: true });
        }
      }
    }
  }, [user, navigate, searchParams, mode]);

  const validateForm = (): boolean => {
    let valid = true;
    setEmailError("");
    setPasswordError("");

    // Email is not required for update-password mode
    if (mode !== "update-password") {
      if (!email) {
        setEmailError("Email is required");
        valid = false;
      } else if (!isValidEmail(email)) {
        setEmailError("Please enter a valid email");
        valid = false;
      }
    }

    if (mode !== "reset" && !password) {
      setPasswordError("Password is required");
      valid = false;
    } else if (mode !== "reset" && password.length < 6) {
      setPasswordError("Password must be at least 6 characters");
      valid = false;
    }

    if ((mode === "signup" || mode === "update-password") && password !== confirmPassword) {
      setPasswordError("Passwords do not match");
      valid = false;
    }

    return valid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setLoading(true);

    try {
      if (mode === "login") {
        const { error } = await signIn(email, password);
        if (error) {
          if (error.message.includes("Invalid login credentials")) {
            toast.error("Invalid email or password");
          } else {
            toast.error(error.message);
          }
        } else {
          toast.success("Welcome back!");
          navigate("/");
        }
      } else if (mode === "signup") {
        const { error } = await signUp(email, password);
        if (error) {
          if (error.message.includes("already registered")) {
            toast.error("This email is already registered. Please sign in.");
          } else {
            toast.error(error.message);
          }
        } else {
          toast.success("Account created successfully!");
          navigate("/");
        }
      } else if (mode === "reset") {
        const { error } = await resetPassword(email);
        if (error) {
          toast.error(error.message);
        } else {
          toast.success("Password reset link sent to your email!");
          setMode("login");
        }
      } else if (mode === "update-password") {
        const { error } = await updatePassword(password);
        if (error) {
          toast.error(error.message);
        } else {
          toast.success("Password updated successfully!");
          navigate("/");
        }
      }
    } catch (err) {
      toast.error("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'hsl(222, 47%, 6%)' }}>
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <AnimatedBackground />

      <div className="w-full max-w-md animate-fade-up">
        {/* Logo Section */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-700 via-amber-500 to-amber-400 flex items-center justify-center shadow-glow-gold">
              <Sparkles className="w-6 h-6 text-slate-900" />
            </div>
            <h1 className="text-3xl font-bold text-gold-gradient">Boutique Manager</h1>
          </div>
          <p className="text-muted-foreground">Premium Business Management Suite</p>
        </div>

        {/* Auth Card */}
        <div className="glass-card rounded-2xl p-8">
          {/* Tab Switcher */}
          {(mode === "login" || mode === "signup") && (
            <div className="flex mb-8 p-1 bg-secondary/50 rounded-xl">
              <button
                onClick={() => setMode("login")}
                className={cn(
                  "flex-1 py-3 text-sm font-medium rounded-lg transition-all duration-300",
                  mode === "login"
                    ? "bg-gradient-to-r from-amber-600 to-amber-500 text-slate-900 shadow-lg"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Sign In
              </button>
              <button
                onClick={() => setMode("signup")}
                className={cn(
                  "flex-1 py-3 text-sm font-medium rounded-lg transition-all duration-300",
                  mode === "signup"
                    ? "bg-gradient-to-r from-amber-600 to-amber-500 text-slate-900 shadow-lg"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Create Account
              </button>
            </div>
          )}

          {mode === "reset" && (
            <div className="mb-8 text-center">
              <h2 className="text-xl font-semibold mb-2">Reset Password</h2>
              <p className="text-sm text-muted-foreground">Enter your email to receive a password reset link.</p>
            </div>
          )}

          {mode === "update-password" && (
            <div className="mb-8 text-center">
              <h2 className="text-xl font-semibold mb-2">New Password</h2>
              <p className="text-sm text-muted-foreground">Please enter your new password below.</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email Field */}
            {mode !== "update-password" && (
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium text-foreground">
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={cn("pl-11", emailError && "border-destructive")}
                  />
                </div>
                {emailError && (
                  <p className="text-xs text-destructive animate-fade-in">{emailError}</p>
                )}
              </div>
            )}

            {/* Password Field */}
            {mode !== "reset" && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="password" className="text-sm font-medium text-foreground">
                    {mode === "update-password" ? "New Password" : "Password"}
                  </Label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => setMode("reset")}
                      className="text-xs text-amber-500 hover:text-amber-400 transition-colors"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={mode === "update-password" ? "Enter new password" : "Enter your password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={cn("pl-11 pr-11", passwordError && "border-destructive")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Strength Indicator */}
                {(mode === "signup" || mode === "update-password") && password && (
                  <div className="space-y-2 animate-fade-in">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5, 6].map((level) => (
                        <div
                          key={level}
                          className={cn(
                            "h-1 flex-1 rounded-full transition-all duration-300",
                            level <= passwordStrength.score
                              ? passwordStrength.score <= 2
                                ? "bg-red-500"
                                : passwordStrength.score <= 4
                                  ? "bg-yellow-500"
                                  : "bg-green-500"
                              : "bg-secondary"
                          )}
                        />
                      ))}
                    </div>
                    <p className={cn(
                      "text-xs",
                      passwordStrength.score <= 2 ? "text-red-500" :
                        passwordStrength.score <= 4 ? "text-yellow-500" : "text-green-500"
                    )}>
                      Password strength: {passwordStrength.label}
                    </p>
                  </div>
                )}
                {passwordError && (
                  <p className="text-xs text-red-500 animate-fade-in">{passwordError}</p>
                )}
              </div>
            )}

            {/* Confirm Password (Signup and Update only) */}
            {(mode === "signup" || mode === "update-password") && (
              <div className="space-y-2 animate-fade-in">
                <Label htmlFor="confirmPassword" className="text-sm font-medium text-foreground">
                  Confirm Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    placeholder="Confirm your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-11"
                  />
                </div>
              </div>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              variant="gold"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  {mode === "login" ? "Sign In" :
                    mode === "signup" ? "Create Account" :
                      mode === "reset" ? "Send Reset Link" : "Update Password"}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>

            {mode === "reset" && (
              <button
                type="button"
                onClick={() => setMode("login")}
                className="w-full text-center text-sm text-muted-foreground hover:text-foreground transition-colors"
                disabled={loading}
              >
                Back to Login
              </button>
            )}
          </form>
        </div>

        {/* Footer */}
        {(mode === "login" || mode === "signup") && (
          <p className="text-center text-sm text-muted-foreground mt-6">
            {mode === "login" ? "Don't have an account? " : "Already have an account? "}
            <button
              onClick={() => setMode(mode === "login" ? "signup" : "login")}
              className="text-amber-500 hover:text-amber-400 transition-colors font-medium"
            >
              {mode === "login" ? "Sign up" : "Sign in"}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
