import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Settings as SettingsIcon, Store, Phone, MapPin, Image, Save } from "lucide-react";

export default function Settings() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    shop_name: "Boutique Manager",
    shop_phone: "",
    shop_address: "",
    logo_url: "",
  });

  useEffect(() => {
    if (user) fetchSettings();
  }, [user]);

  const fetchSettings = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("settings")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (data) {
      setSettings({
        shop_name: data.shop_name || "Boutique Manager",
        shop_phone: data.shop_phone || "",
        shop_address: data.shop_address || "",
        logo_url: data.logo_url || "",
      });
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    try {
      // Check if settings exist
      const { data: existing } = await supabase
        .from("settings")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("settings")
          .update({
            shop_name: settings.shop_name,
            shop_phone: settings.shop_phone,
            shop_address: settings.shop_address,
            logo_url: settings.logo_url,
          })
          .eq("user_id", user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from("settings").insert({
          user_id: user.id,
          shop_name: settings.shop_name,
          shop_phone: settings.shop_phone,
          shop_address: settings.shop_address,
          logo_url: settings.logo_url,
        });

        if (error) throw error;
      }

      toast.success("Settings saved successfully!");
    } catch (error: any) {
      toast.error(error.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="max-w-2xl mx-auto flex items-center justify-center h-96">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="animate-fade-up">
          <h1 className="text-3xl font-bold text-foreground mb-1">Settings</h1>
          <p className="text-muted-foreground">Configure your shop profile</p>
        </div>

        {/* Settings Form */}
        <div className="glass-card rounded-2xl p-8 animate-fade-up">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-gold/20 flex items-center justify-center text-gold">
              <SettingsIcon className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-foreground">Shop Profile</h2>
              <p className="text-sm text-muted-foreground">This information appears on your invoices</p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Store className="w-4 h-4 text-gold" />
                Shop Name
              </Label>
              <Input
                placeholder="Enter your shop name"
                value={settings.shop_name}
                onChange={(e) => setSettings({ ...settings, shop_name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-gold" />
                Phone Number
              </Label>
              <Input
                placeholder="Enter your phone number"
                value={settings.shop_phone}
                onChange={(e) => setSettings({ ...settings, shop_phone: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-gold" />
                Address
              </Label>
              <Textarea
                placeholder="Enter your shop address"
                value={settings.shop_address}
                onChange={(e) => setSettings({ ...settings, shop_address: e.target.value })}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Image className="w-4 h-4 text-gold" />
                Logo URL
              </Label>
              <Input
                placeholder="https://example.com/logo.png"
                value={settings.logo_url}
                onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
              />
              {settings.logo_url && (
                <div className="mt-4 p-4 bg-secondary/30 rounded-xl">
                  <p className="text-sm text-muted-foreground mb-2">Logo Preview:</p>
                  <img
                    src={settings.logo_url}
                    alt="Shop Logo"
                    className="max-h-20 rounded-lg"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>
              )}
            </div>

            <Button
              variant="gold"
              size="lg"
              className="w-full mt-8"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? (
                <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  Save Settings
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Account Info */}
        <div className="glass-card rounded-2xl p-6 animate-fade-up" style={{ animationDelay: "0.1s" }}>
          <h3 className="text-lg font-semibold text-foreground mb-4">Account Information</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
              <span className="text-muted-foreground">Email</span>
              <span className="text-foreground">{user?.email}</span>
            </div>
            <div className="flex justify-between items-center p-3 bg-secondary/30 rounded-lg">
              <span className="text-muted-foreground">User ID</span>
              <span className="text-foreground font-mono text-sm">{user?.id.slice(0, 8)}...</span>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
