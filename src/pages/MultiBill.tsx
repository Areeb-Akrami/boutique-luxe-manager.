import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Trash2,
  Loader2,
  ChevronDown,
  ChevronUp,
  FileStack,
  Scissors,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";

const SERVICE_TYPES = [
  "Stitching",
  "Embroidery",
  "Tailor",
  "Applique",
  "Handwork",
  "Scalf",
  "Hanging",
  "Dupatta Dying",
  "Alteration",
  "Other",
];

interface ServiceRow { service_type: string; amount: number }
interface MaterialRow { material_type: string; material_name: string; amount: number }

interface DressEntry {
  id: string;          // local key
  bill_number: string;
  master_id: string;
  stitching_status: string;
  delivery_date: string;
  services: ServiceRow[];
  materials: MaterialRow[];
  collapsed: boolean;
}

interface Master { id: string; name: string }

const newDress = (idx: number): DressEntry => ({
  id: crypto.randomUUID(),
  bill_number: "",
  master_id: "",
  stitching_status: "In Stitching",
  delivery_date: "",
  services: [{ service_type: "Stitching", amount: 0 }],
  materials: [],
  collapsed: false,
});

export default function MultiBill() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [masters, setMasters] = useState<Master[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Shared customer info
  const [customer, setCustomer] = useState({
    customer_name: "",
    customer_phone: "",
    status: "unpaid",
    payment_mode: "cash",
    advance_amount: 0,
  });

  const [dresses, setDresses] = useState<DressEntry[]>([newDress(0)]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("masters")
      .select("id, name")
      .eq("user_id", user.id)
      .order("name")
      .then(({ data }) => setMasters(data || []));
  }, [user]);

  // ── Dress helpers ────────────────────────────────────────────
  const addDress = () => setDresses([...dresses, newDress(dresses.length)]);
  const removeDress = (id: string) => {
    if (dresses.length === 1) { toast.error("Need at least 1 bill"); return; }
    setDresses(dresses.filter((d) => d.id !== id));
  };
  const updateDress = (id: string, patch: Partial<DressEntry>) =>
    setDresses(dresses.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const toggleCollapse = (id: string) =>
    setDresses(dresses.map((d) => (d.id === id ? { ...d, collapsed: !d.collapsed } : d)));

  // Service helpers per dress
  const addService = (id: string) =>
    updateDress(id, {
      services: [...dresses.find((d) => d.id === id)!.services, { service_type: "Stitching", amount: 0 }],
    });
  const removeService = (dressId: string, i: number) => {
    const dress = dresses.find((d) => d.id === dressId)!;
    if (dress.services.length === 1) return;
    updateDress(dressId, { services: dress.services.filter((_, idx) => idx !== i) });
  };
  const updateService = (dressId: string, i: number, patch: Partial<ServiceRow>) => {
    const svcs = [...dresses.find((d) => d.id === dressId)!.services];
    svcs[i] = { ...svcs[i], ...patch };
    updateDress(dressId, { services: svcs });
  };

  // Material helpers per dress
  const addMaterial = (id: string) =>
    updateDress(id, {
      materials: [...dresses.find((d) => d.id === id)!.materials, { material_type: "Crepe", material_name: "", amount: 0 }],
    });
  const removeMaterial = (dressId: string, i: number) => {
    const mats = dresses.find((d) => d.id === dressId)!.materials.filter((_, idx) => idx !== i);
    updateDress(dressId, { materials: mats });
  };
  const updateMaterial = (dressId: string, i: number, patch: Partial<MaterialRow>) => {
    const mats = [...dresses.find((d) => d.id === dressId)!.materials];
    mats[i] = { ...mats[i], ...patch };
    if (patch.material_type && patch.material_type !== "Other") mats[i].material_name = "";
    updateDress(dressId, { materials: mats });
  };

  const dressTotal = (d: DressEntry) =>
    d.services.reduce((s, sv) => s + (sv.amount || 0), 0) +
    d.materials.reduce((s, m) => s + (m.amount || 0), 0);

  const grandTotal = dresses.reduce((s, d) => s + dressTotal(d), 0);

  // ── Save all bills ───────────────────────────────────────────
  const handleSaveAll = async () => {
    if (!user) return;

    // Validate
    const missingBillNum = dresses.find((d) => !d.bill_number.trim());
    if (missingBillNum) { toast.error("All bills need a bill number"); return; }

    // Check duplicate bill numbers within the batch
    const nums = dresses.map((d) => d.bill_number.trim().toLowerCase());
    if (new Set(nums).size !== nums.length) {
      toast.error("Bill numbers must be unique"); return;
    }

    setSaving(true);
    try {
      for (const dress of dresses) {
        const total = dressTotal(dress);
        const { data: bill, error: billErr } = await supabase
          .from("bills")
          .insert({
            user_id: user.id,
            bill_number: dress.bill_number.trim(),
            customer_name: customer.customer_name.trim() || null,
            customer_phone: customer.customer_phone.trim() || null,
            delivery_date: dress.delivery_date || null,
            status: customer.status,
            payment_mode: customer.payment_mode,
            advance_amount: customer.status === "advance" ? customer.advance_amount : 0,
            total_amount: total,
            master_id: dress.master_id || null,
            stitching_status: dress.stitching_status,
            given_to_customer: false,
            date: new Date().toISOString().split("T")[0],
          })
          .select()
          .single();

        if (billErr) throw billErr;

        const svcRows = [
          ...dress.services.filter((s) => s.amount > 0).map((s) => ({
            user_id: user.id,
            bill_id: bill.id,
            service_type: s.service_type,
            amount: s.amount,
            material_type: null as string | null,
            material_name: null as string | null,
          })),
          ...dress.materials.filter((m) => m.amount > 0).map((m) => ({
            user_id: user.id,
            bill_id: bill.id,
            service_type: m.material_type === "Other" && m.material_name ? m.material_name : m.material_type,
            amount: m.amount,
            material_type: m.material_type,
            material_name: m.material_type === "Other" ? (m.material_name || null) : null,
          })),
        ];

        if (svcRows.length > 0) {
          const { error: svcErr } = await supabase.from("services").insert(svcRows);
          if (svcErr) throw svcErr;
        }
      }

      setSaved(true);
      toast.success(`✅ ${dresses.length} bill${dresses.length > 1 ? "s" : ""} created for ${customer.customer_name || "customer"}!`);

      setTimeout(() => navigate("/bills"), 1800);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to save bills";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <MainLayout>
      <div className="max-w-3xl mx-auto space-y-6">

        {/* Header */}
        <div className="animate-fade-up">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-gold/15 flex items-center justify-center">
              <FileStack className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Multi Bill</h1>
              <p className="text-sm text-muted-foreground">
                One customer · Multiple dresses · All created at once
              </p>
            </div>
          </div>
        </div>

        {/* ── Shared Customer Info ─────────────────────────────── */}
        <div className="glass-card rounded-2xl p-6 border border-gold/20 space-y-4 animate-fade-up">
          <h2 className="font-semibold text-foreground flex items-center gap-2">
            <span className="text-gold">👤</span> Customer Details
            <span className="text-xs text-muted-foreground font-normal">(shared across all dresses)</span>
          </h2>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Customer Name <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input
                placeholder="e.g. Fatima Malik"
                value={customer.customer_name}
                onChange={(e) => setCustomer({ ...customer, customer_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Phone <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input
                placeholder="Phone number"
                value={customer.customer_phone}
                onChange={(e) => setCustomer({ ...customer, customer_phone: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Payment Status</Label>
              <Select value={customer.status} onValueChange={(v) => setCustomer({ ...customer, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unpaid">Unpaid</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="advance">Advance</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Payment Mode</Label>
              <Select value={customer.payment_mode} onValueChange={(v) => setCustomer({ ...customer, payment_mode: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {customer.status === "advance" && (
              <div className="space-y-2 animate-fade-in">
                <Label>Advance Amt</Label>
                <Input
                  type="number"
                  value={customer.advance_amount || ""}
                  onChange={(e) => setCustomer({ ...customer, advance_amount: Number(e.target.value) })}
                />
              </div>
            )}
          </div>
        </div>

        {/* ── Dress Bills ──────────────────────────────────────── */}
        <div className="space-y-4">
          {dresses.map((dress, dressIdx) => (
            <div
              key={dress.id}
              className="glass-card rounded-2xl border border-border overflow-hidden animate-fade-up"
            >
              {/* Dress header */}
              <div
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-secondary/20 transition-colors"
                onClick={() => toggleCollapse(dress.id)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-sm font-bold text-gold">
                    {dressIdx + 1}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">
                      Dress #{dressIdx + 1}
                      {dress.bill_number && (
                        <span className="text-muted-foreground font-normal text-sm ml-2">
                          — Bill {dress.bill_number}
                        </span>
                      )}
                    </p>
                    {dressTotal(dress) > 0 && (
                      <p className="text-xs text-gold">{formatCurrency(dressTotal(dress))}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {dresses.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:bg-destructive/10 h-7 w-7"
                      onClick={(e) => { e.stopPropagation(); removeDress(dress.id); }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                  {dress.collapsed
                    ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    : <ChevronUp className="w-4 h-4 text-muted-foreground" />}
                </div>
              </div>

              {/* Dress body */}
              {!dress.collapsed && (
                <div className="p-4 pt-0 space-y-4 border-t border-border/50">

                  {/* Bill number + Master + Delivery + Status */}
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Bill Number *</Label>
                      <Input
                        placeholder="e.g. BL-101"
                        value={dress.bill_number}
                        onChange={(e) => updateDress(dress.id, { bill_number: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Delivery Date <span className="text-muted-foreground">(optional)</span></Label>
                      <Input
                        type="date"
                        value={dress.delivery_date}
                        onChange={(e) => updateDress(dress.id, { delivery_date: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Assign Master</Label>
                      <Select
                        value={dress.master_id || "none"}
                        onValueChange={(v) => updateDress(dress.id, { master_id: v === "none" ? "" : v })}
                      >
                        <SelectTrigger className="h-9 text-sm">
                          <SelectValue placeholder="No master" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No master</SelectItem>
                          {masters.map((m) => (
                            <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Stitching Status</Label>
                      <Select
                        value={dress.stitching_status}
                        onValueChange={(v) => updateDress(dress.id, { stitching_status: v })}
                      >
                        <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="In Stitching">🟡 In Stitching</SelectItem>
                          <SelectItem value="Ready">🔵 Ready</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* ── Services ──── */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Scissors className="w-3.5 h-3.5 text-gold" />
                        <Label className="text-xs font-semibold">Stitching &amp; Services</Label>
                      </div>
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => addService(dress.id)}>
                        <Plus className="w-3 h-3 mr-1" /> Add
                      </Button>
                    </div>
                    {dress.services.map((svc, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-secondary/30 rounded-lg">
                        <div className="flex-1">
                          <Select
                            value={svc.service_type}
                            onValueChange={(v) => updateService(dress.id, i, { service_type: v })}
                          >
                            <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {SERVICE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="w-24">
                          <Input
                            className="h-8 text-sm"
                            type="number"
                            placeholder="₹"
                            value={svc.amount || ""}
                            onChange={(e) => updateService(dress.id, i, { amount: Number(e.target.value) })}
                          />
                        </div>
                        {dress.services.length > 1 && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeService(dress.id, i)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* ── Materials ──── */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-blue-400" />
                        <Label className="text-xs font-semibold">Materials (Fabric)</Label>
                        <span className="text-xs text-muted-foreground">(optional)</span>
                      </div>
                      <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => addMaterial(dress.id)}>
                        <Plus className="w-3 h-3 mr-1" /> Add
                      </Button>
                    </div>
                    {dress.materials.length === 0 && (
                      <p className="text-xs text-muted-foreground pl-1">No materials added</p>
                    )}
                    {dress.materials.map((mat, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-blue-500/5 border border-blue-500/15 rounded-lg">
                        <div className="w-32">
                          <Select
                            value={mat.material_type}
                            onValueChange={(v) => updateMaterial(dress.id, i, { material_type: v })}
                          >
                            <SelectTrigger className="h-8 text-sm border-blue-500/30"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Crepe">Crepe</SelectItem>
                              <SelectItem value="Georgette">Georgette</SelectItem>
                              <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {mat.material_type === "Other" && (
                          <div className="flex-1">
                            <Input className="h-8 text-sm" placeholder="Name" value={mat.material_name}
                              onChange={(e) => updateMaterial(dress.id, i, { material_name: e.target.value })} />
                          </div>
                        )}
                        <div className={mat.material_type === "Other" ? "w-24" : "flex-1"}>
                          <Input className="h-8 text-sm" type="number" placeholder="₹" value={mat.amount || ""}
                            onChange={(e) => updateMaterial(dress.id, i, { amount: Number(e.target.value) })} />
                        </div>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeMaterial(dress.id, i)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>

                  {/* Dress total */}
                  {dressTotal(dress) > 0 && (
                    <div className="flex justify-end pt-1">
                      <span className="text-sm text-muted-foreground">
                        Dress #{dressIdx + 1} total:{" "}
                        <span className="text-gold font-semibold">{formatCurrency(dressTotal(dress))}</span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Add dress */}
          <Button
            variant="outline"
            className="w-full border-dashed border-gold/30 text-gold hover:bg-gold/5 hover:border-gold/50"
            onClick={addDress}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Another Dress / Bill
          </Button>
        </div>

        {/* ── Grand Total + Save ───────────────────────────────── */}
        <div className="glass-card rounded-2xl p-5 border border-gold/20 space-y-3 animate-fade-up">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-sm">{dresses.length} dress{dresses.length > 1 ? "es" : ""} / {dresses.length} bill{dresses.length > 1 ? "s" : ""}</span>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Grand Total</p>
              <p className="text-2xl font-bold text-gold-gradient">{formatCurrency(grandTotal)}</p>
            </div>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => navigate("/bills")}>
              Cancel
            </Button>
            <Button
              variant="gold"
              className="flex-2 min-w-[160px]"
              onClick={handleSaveAll}
              disabled={saving || saved}
            >
              {saved ? (
                <><CheckCircle2 className="w-4 h-4 mr-2" /> Bills Created!</>
              ) : saving ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving…</>
              ) : (
                <><FileStack className="w-4 h-4 mr-2" /> Create {dresses.length} Bill{dresses.length > 1 ? "s" : ""}</>
              )}
            </Button>
          </div>
        </div>

      </div>
    </MainLayout>
  );
}
