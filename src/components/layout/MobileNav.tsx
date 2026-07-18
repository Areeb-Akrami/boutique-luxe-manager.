import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  LayoutDashboard,
  Receipt,
  FileStack,
  Shirt,
  Users,
  Wallet,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  Scissors,
} from "lucide-react";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/" },
  { icon: Receipt, label: "Bills", path: "/bills" },
  { icon: FileStack, label: "Multi Bill", path: "/multi-bill" },
  { icon: Scissors, label: "Masters", path: "/masters" },

  { icon: Shirt, label: "Dupatta Dying", path: "/dupattas" },
  { icon: Users, label: "Salaries", path: "/salaries" },  { icon: Users, label: "Workers", path: "/workers" },  { icon: Wallet, label: "Expenses", path: "/expenses" },
  { icon: BarChart3, label: "Insights", path: "/insights" },
  { icon: Users, label: "Customer Records", path: "/customer-records" },
  { icon: Settings, label: "Settings", path: "/settings" },
];

export function MobileNav() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const { signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <nav className="md:hidden fixed top-0 left-0 right-0 glass-card border-b border-gold/10 z-40 flex items-center px-4 justify-between overflow-visible" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))', height: 'calc(5rem + env(safe-area-inset-top))' }}>
      {/* Logo */}
      <div className="flex items-center gap-2">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold-dark via-gold to-gold-light flex items-center justify-center shadow-glow-gold">
          <Sparkles className="w-5 h-5 text-primary-foreground" />
        </div>
        <div className="flex flex-col">
          <span className="font-bold text-gold-gradient leading-tight">Boutique</span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Manager</span>
        </div>
      </div>

      {/* Menu Button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(!isOpen)}
        className="text-gold"
      >
        {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </Button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 glass-card border-b border-gold/10 p-4 space-y-2 max-h-[calc(100vh-5rem)] overflow-y-auto bg-background/95 backdrop-blur-md" style={{ top: 'calc(5rem + env(safe-area-inset-top))' }}>
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 w-full text-base",
                  isActive
                    ? "bg-gradient-to-r from-gold/20 to-transparent text-gold font-semibold"
                    : "text-foreground hover:text-gold hover:bg-secondary/80"
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.label}</span>
              </NavLink>
            );
          })}

          <div className="border-t border-gold/10 pt-2 mt-2">
            <Button
              variant="ghost"
              onClick={() => {
                handleSignOut();
                setIsOpen(false);
              }}
              className="w-full justify-start gap-3 text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <LogOut className="w-5 h-5" />
              <span>Sign Out</span>
            </Button>
          </div>
        </div>
      )}
    </nav>
  );
}
