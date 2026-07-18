import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Receipt, Loader2, Phone, Scissors, Layers } from "lucide-react";
import PhotoUploader from "@/components/ui/PhotoUploader";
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

interface Worker {
    id: string;
    name: string;
}

interface Service {
    service_type: string;
    amount: number;
    rate?: number;
    worker_id?: string;
    quantity?: number;
    unit_type?: "pieces" | "hours" | "fixed";
}

interface Material {
    material_type: string; // "Crepe" | "Georgette" | "Other"
    material_name: string; // filled when type = Other
    amount: number;
}

interface Master {
    id: string;
    name: string;
}

interface Props {
    open: boolean;
    onClose: () => void;
    onSaved: () => void;
    preselectedMasterId?: string;
    preselectedMasterName?: string;
    editBillId?: string;
}

export default function BillFormDialog({
    open,
    onClose,
    onSaved,
    preselectedMasterId,
    editBillId,
}: Props) {
    const { user } = useAuth();
    const [masters, setMasters] = useState<Master[]>([]);
    const [workers, setWorkers] = useState<Worker[]>([]);
    const [saving, setSaving] = useState(false);
    const [waTemplate, setWaTemplate] = useState<string>("bill_link");
    const [autoSendBillLink, setAutoSendBillLink] = useState<boolean>(true);

    const [form, setForm] = useState({
        bill_number: "",
        customer_name: "",
        customer_phone: "",
        customer_phone2: "",
        public_token: "",
        delivery_date: "",
        status: "unpaid",
        payment_mode: "cash",
        advance_amount: 0,
        master_id: preselectedMasterId || "",
        stitching_status: "In Stitching",
        given_to_customer: false,
        photos: [] as string[],
    });

    /** Stitching / labour services */
    const [services, setServices] = useState<Service[]>([
        { service_type: "Stitching", amount: 0, rate: 0, quantity: 1, unit_type: "pieces" },
    ]);

    /** Fabric / material costs — completely separate */
    const [materials, setMaterials] = useState<Material[]>([]);

    // Calculate services total as sum of (amount * quantity)
    const servicesTotal = services.reduce((s, sv) => s + ((sv.amount || 0) * (sv.quantity || 1)), 0);
    const materialsTotal = materials.reduce((s, m) => s + (m.amount || 0), 0);
    const totalAmount = servicesTotal + materialsTotal;

    useEffect(() => {
        const loadData = async () => {
            if (!user) return;
            
            // Load masters
            const { data: mastersData } = await supabase
                .from("masters")
                .select("id, name")
                .eq("user_id", user.id)
                .order("name");
            setMasters(mastersData || []);

            // Load workers (optional - table may not exist yet)
            try {
                const { data: workersData } = await (supabase as any)
                    .from("workers")
                    .select("id, name")
                    .eq("user_id", user.id)
                    .order("name");
                setWorkers(workersData || []);
            } catch (err) {
                // Workers table doesn't exist yet - will work after migration
                setWorkers([]);
            }

            if (editBillId) loadEditBill(editBillId);
        };
        
        loadData();
    }, [user, editBillId]);

    const loadEditBill = async (billId: string) => {
        const [{ data: bill }, { data: svcs }] = await Promise.all([
            supabase.from("bills").select("*").eq("id", billId).single(),
            supabase.from("services").select("*").eq("bill_id", billId),
        ]);
        if (bill) {
            setForm({
                bill_number: bill.bill_number || "",
                customer_name: bill.customer_name || "",
                customer_phone: bill.customer_phone || "",
                customer_phone2: (bill as { customer_phone2?: string | null }).customer_phone2 || "",
                    public_token: (bill as any).public_token || "",
                delivery_date: bill.delivery_date || "",
                status: bill.status,
                payment_mode: bill.payment_mode || "cash",
                advance_amount: bill.advance_amount || 0,
                master_id: bill.master_id || "",
                stitching_status: bill.stitching_status || "In Stitching",
                given_to_customer: bill.given_to_customer || false,
                photos: (bill as any).photos || [],
            });

            if (svcs && svcs.length > 0) {
                // Rows with NO material_type → service rows
                const svcRows = svcs.filter((s) => !s.material_type);
                // Rows WITH material_type → material rows
                const matRows = svcs.filter((s) => !!s.material_type);

                setServices(
                    svcRows.length > 0
                        ? svcRows.map((s) => ({ service_type: s.service_type, amount: s.amount }))
                        : [{ service_type: "Stitching", amount: 0 }]
                );
                setMaterials(
                    matRows.map((s) => ({
                        material_type: s.material_type || "Crepe",
                        material_name: s.material_name || "",
                        amount: s.amount,
                    }))
                );
            }
        }
    };

    const handleSave = async () => {
        if (!user) return;

        // Validate bill number is provided
        if (!form.bill_number.trim()) {
            toast.error("Bill Number is required");
            return;
        }

        setSaving(true);
        try {
            // ensure a public token exists when user wants to auto-send a public bill link
            let publicToken = form.public_token || "";
            if (autoSendBillLink && !publicToken) {
                publicToken = (globalThis as any).crypto?.randomUUID?.() || Math.random().toString(36).slice(2, 10);
            }

            const billPayload = {
                bill_number: form.bill_number.trim(),
                customer_name: form.customer_name.trim() || null,
                customer_phone: form.customer_phone.trim() || null,
                customer_phone2: form.customer_phone2.trim() || null,
                public_token: publicToken || null,
                delivery_date: form.delivery_date || null,
                status: form.status,
                payment_mode: form.payment_mode,
                advance_amount: form.status === "advance" ? form.advance_amount : 0,
                total_amount: totalAmount,
                master_id: form.master_id || null,
                stitching_status: form.stitching_status,
                given_to_customer: form.given_to_customer,
                photos: form.photos,
                user_id: user.id,
            };

            const buildRows = (billId: string) => {
                // Service rows (no material_type)
                const svcRows = services
                    .filter((s) => s.amount > 0)
                    .map((s) => ({
                        user_id: user.id,
                        bill_id: billId,
                        service_type: s.service_type,
                        amount: s.amount,
                        worker_id: s.worker_id || null,
                        quantity: s.quantity || 1,
                        unit_type: s.unit_type || "pieces",
                        material_type: null as string | null,
                        material_name: null as string | null,
                    }));

                // Material rows (tagged with material_type)
                const matRows = materials
                    .filter((m) => m.amount > 0 && m.material_type)
                    .map((m) => ({
                        user_id: user.id,
                        bill_id: billId,
                        // Store material label as service_type so old queries still work
                        service_type: m.material_type === "Other" && m.material_name
                            ? m.material_name
                            : m.material_type,
                        amount: m.amount,
                        material_type: m.material_type,
                        material_name: m.material_type === "Other" ? (m.material_name || null) : null,
                    }));

                return [...svcRows, ...matRows];
            };

            if (editBillId) {
                const { error } = await supabase.from("bills").update(billPayload).eq("id", editBillId);
                if (error) throw error;
                await supabase.from("services").delete().eq("bill_id", editBillId);
                const rows = buildRows(editBillId);
                if (rows.length > 0) await supabase.from("services").insert(rows);
                toast.success("Bill updated!");
                if (autoSendBillLink) {
                    sendWhatsApp(waTemplate || "bill_link");
                    toast.success("WhatsApp opened for sending");
                }
            } else {
                const { data: newBill, error } = await supabase
                    .from("bills")
                    .insert({ ...billPayload, date: new Date().toISOString().split("T")[0] })
                    .select()
                    .single();
                if (error) throw error;
                const rows = buildRows(newBill.id);
                if (rows.length > 0) await supabase.from("services").insert(rows);
                    toast.success(`Bill ${form.bill_number} created!`);
                    // open WA link if requested
                    if (autoSendBillLink) {
                        sendWhatsApp(waTemplate || "bill_link");
                        toast.success("WhatsApp opened for sending");
                    }
            }
            onSaved();
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : "Failed to save bill";
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    // WhatsApp quick-send helpers
    const WA_TEMPLATES: { id: string; label: string; text: string }[] = [
        { id: "none", label: "No message", text: "" },
        { id: "delivery", label: "Delivery Reminder", text: "Hello {customer_name}, your order {bill_number} (₹{amount}) will be ready on {delivery_date}." },
        { id: "payment", label: "Payment Reminder", text: "Hi {customer_name}, payment of ₹{amount} for bill {bill_number} is pending. Please pay at your convenience." },
        { id: "bill_link", label: "Bill Link", text: "Your bill {bill_number} for ₹{amount} is ready. View here: {bill_url}" },
        { id: "ready", label: "Order Ready / Finished", text: "Hello {customer_name}, your order {bill_number} is finished and ready for pickup. Total ₹{amount}. Thank you!" },
        { id: "invoice_text", label: "Invoice (text)", text: "" },
    ];

    const normalizePhone = (phone?: string) => {
        if (!phone) return "";
        const digits = phone.replace(/[^0-9+]/g, "");
        return digits;
    };

    const buildWhatsAppUrl = (templateId: string) => {
        const tpl = WA_TEMPLATES.find((t) => t.id === templateId);
        if (!tpl) return null;
        const phone = normalizePhone(form.customer_phone || "");
        if (!phone) return null;
        const publicOrigin = (import.meta as any).env?.VITE_PUBLIC_URL || window.location.origin;

        let text = "";
        if (templateId === "invoice_text") {
            // Build a readable plain-text invoice
            const lines: string[] = [];
            lines.push(`Invoice ${form.bill_number} - ${form.customer_name || "Customer"}`);
            lines.push("\nServices:");
            services.forEach((s, idx) => {
                const qty = s.quantity || 1;
                const rate = s.rate || 0;
                const amt = (s.amount || 0) * qty;
                lines.push(`${idx + 1}. ${s.service_type} x${qty} @ ₹${rate} = ₹${amt}`);
            });
            if (materials && materials.length > 0) {
                lines.push("\nMaterials:");
                materials.forEach((m, idx) => {
                    lines.push(`${idx + 1}. ${m.material_name || m.material_type} - ₹${m.amount}`);
                });
            }
            lines.push("\nTotal: ₹" + String(totalAmount));
            lines.push("\nThank you!");
            text = lines.join("\n");
        } else {
            const replacements: Record<string, string> = {
                customer_name: form.customer_name || "",
                bill_number: form.bill_number || "",
                amount: String(totalAmount),
                delivery_date: form.delivery_date || "",
                bill_url: form.public_token ? (publicOrigin + `/bills/public/${form.public_token}`) : (publicOrigin + `/bills/${form.bill_number}`),
            };
            text = tpl.text || "";
            Object.keys(replacements).forEach((k) => {
                text = text.replace(new RegExp(`\\{${k}\\}`, "g"), replacements[k] || "");
            });
        }

        const encoded = encodeURIComponent(text.trim());
        const phoneParam = phone.startsWith("+") ? phone.slice(1) : phone;
        return `https://wa.me/${phoneParam}?text=${encoded}`;
    };

    const sendWhatsApp = (templateId: string) => {
        const url = buildWhatsAppUrl(templateId);
        if (!url) {
            toast.error("No phone number or message available to send");
            return;
        }
        window.open(url, "_blank");
    };

    

    // ── Service helpers ────────────────────────────────────────
    const addService = () => setServices([...services, { service_type: "Stitching", amount: 0, quantity: 1, unit_type: "pieces" }]);
    const removeService = (i: number) => { if (services.length > 1) setServices(services.filter((_, idx) => idx !== i)); };
    const updateService = (i: number, patch: Partial<Service>) => {
        const u = [...services];
        const updated = { ...u[i], ...patch };
        const quantity = updated.quantity || 0;
        const rate = updated.rate || 0;
        if (rate > 0 && quantity > 0) {
            updated.amount = rate * quantity;
        }
        u[i] = updated;
        setServices(u);
    };

    // ── Material helpers ───────────────────────────────────────
    const addMaterial = () => setMaterials([...materials, { material_type: "Crepe", material_name: "", amount: 0 }]);
    const removeMaterial = (i: number) => setMaterials(materials.filter((_, idx) => idx !== i));
    const updateMaterial = (i: number, patch: Partial<Material>) => {
        const u = [...materials];
        u[i] = { ...u[i], ...patch };
        if (patch.material_type && patch.material_type !== "Other") u[i].material_name = "";
        setMaterials(u);
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent className="glass-card max-w-3xl border-gold/20 flex flex-col p-0 gap-0 max-h-[90vh]">
                <DialogHeader className="px-6 pt-5 pb-3 border-b border-border/50 flex-shrink-0">
                    <DialogTitle className="text-xl font-bold text-gold-gradient">
                        {editBillId ? "Edit Bill" : "Create New Bill"}
                    </DialogTitle>
                    <DialogDescription id="bill-dialog-desc" className="text-sm text-muted-foreground">
                        Create or edit invoice details and send to customer via WhatsApp or download PDF.
                    </DialogDescription>
                </DialogHeader>

                {/* Scrollable form body */}
                <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
                    {/* Bill number + customer */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Bill Number <span className="text-destructive">*</span></Label>
                            <Input
                                placeholder="e.g. BL-001"
                                value={form.bill_number}
                                onChange={(e) => setForm({ ...form, bill_number: e.target.value })}
                                disabled={!!editBillId}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Customer Name <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input
                                placeholder="Customer name"
                                value={form.customer_name}
                                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Phone 1 <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input
                                placeholder="Phone number"
                                value={form.customer_phone}
                                onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Phone 2 <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input
                                placeholder="Alternate phone"
                                value={form.customer_phone2}
                                onChange={(e) => setForm({ ...form, customer_phone2: e.target.value })}
                            />
                        </div>
                    </div>

                    {/* Delivery Date + Master in one row */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Delivery Date <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input
                                type="date"
                                value={form.delivery_date}
                                onChange={(e) => setForm({ ...form, delivery_date: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Assign Master</Label>
                            <Select
                                value={form.master_id || "none"}
                                onValueChange={(v) => setForm({ ...form, master_id: v === "none" ? "" : v })}
                            >
                                <SelectTrigger><SelectValue placeholder="No master assigned" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">No master assigned</SelectItem>
                                    {masters.map((m) => (
                                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Production Status */}
                    <div className="grid grid-cols-2 gap-4 p-4 bg-secondary/20 rounded-xl border border-gold/10">
                        <div className="space-y-2">
                            <Label>Stitching Status</Label>
                            <Select
                                value={form.stitching_status}
                                onValueChange={(v) => setForm({ ...form, stitching_status: v })}
                            >
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="In Stitching">🟡 In Stitching</SelectItem>
                                    <SelectItem value="Ready">🔵 Ready</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Given to Customer</Label>
                            <button
                                type="button"
                                onClick={() => setForm({ ...form, given_to_customer: !form.given_to_customer })}
                                className={`w-full h-10 rounded-lg border transition-all duration-200 font-medium text-sm flex items-center justify-center gap-2 ${form.given_to_customer
                                    ? "bg-green-500/20 border-green-500/40 text-green-400"
                                    : "bg-secondary/40 border-border text-muted-foreground"
                                    }`}
                            >
                                {form.given_to_customer ? "✅ Yes – Delivered" : "⬜ Not yet delivered"}
                            </button>
                        </div>
                    </div>

                    {/* Payment */}
                    <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label>Status</Label>
                            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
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
                            <Select value={form.payment_mode} onValueChange={(v) => setForm({ ...form, payment_mode: v })}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="cash">Cash</SelectItem>
                                    <SelectItem value="upi">UPI</SelectItem>
                                    <SelectItem value="card">Card</SelectItem>
                                    <SelectItem value="bank">Bank Transfer</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        {form.status === "advance" && (
                            <div className="space-y-2 animate-fade-in">
                                <Label>Advance Amt</Label>
                                <Input
                                    type="number"
                                    value={form.advance_amount || ""}
                                    onChange={(e) => setForm({ ...form, advance_amount: Number(e.target.value) })}
                                />
                            </div>
                        )}
                    </div>

                    {/* ── SERVICES (Stitching / Labour) ───────────────────── */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg bg-gold/15 flex items-center justify-center">
                                    <Scissors className="w-3.5 h-3.5 text-gold" />
                                </div>
                                <Label className="text-base font-semibold">Stitching &amp; Services</Label>
                            </div>
                            <Button variant="outline" size="sm" onClick={addService}>
                                <Plus className="w-4 h-4 mr-1" /> Add
                            </Button>
                        </div>
                        {services.map((svc, i) => (
                            <div key={i} className="space-y-3 p-3 bg-secondary/30 rounded-xl border border-gold/10">
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                    {/* Service Type */}
                                    <div>
                                        <Label className="text-xs font-semibold mb-1 block">Service Type</Label>
                                        <Select
                                            value={svc.service_type}
                                            onValueChange={(v) => updateService(i, { service_type: v })}
                                        >
                                            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                {SERVICE_TYPES.map((t) => (
                                                    <SelectItem key={t} value={t}>{t}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {/* Rate */}
                                    <div>
                                        <Label className="text-xs font-semibold mb-1 block">Rate (₹)</Label>
                                        <Input
                                            type="number"
                                            placeholder="100"
                                            value={svc.rate !== undefined ? svc.rate : ""}
                                            onChange={(e) => {
                                                const value = Number(e.target.value);
                                                const rate = Number.isNaN(value) ? 0 : value;
                                                const quantity = svc.quantity || 0;
                                                updateService(i, {
                                                    rate,
                                                    amount: rate > 0 && quantity > 0 ? rate * quantity : svc.amount,
                                                });
                                            }}
                                            className="h-9"
                                        />
                                    </div>

                                    {/* Quantity */}
                                    <div>
                                        <Label className="text-xs font-semibold mb-1 block">Quantity</Label>
                                        <Input
                                            type="number"
                                            placeholder="1"
                                            value={svc.quantity || ""}
                                            onChange={(e) => {
                                                const value = Number(e.target.value);
                                                const quantity = Number.isNaN(value) ? 0 : value;
                                                const rate = svc.rate || 0;
                                                updateService(i, {
                                                    quantity,
                                                    amount: rate > 0 && quantity > 0 ? rate * quantity : svc.amount,
                                                });
                                            }}
                                            className="h-9"
                                        />
                                    </div>

                                    {/* Amount */}
                                    <div>
                                        <Label className="text-xs font-semibold mb-1 block">Amount (₹)</Label>
                                        <Input
                                            type="number"
                                            placeholder="Total"
                                            value={svc.amount || ""}
                                            onChange={(e) => updateService(i, { amount: Number(e.target.value) })}
                                            className="h-9"
                                        />
                                    </div>

                                    {/* Worker */}
                                    <div>
                                        <Label className="text-xs font-semibold mb-1 block">Assign Worker</Label>
                                        <Select
                                            value={svc.worker_id || "none"}
                                            onValueChange={(v) => updateService(i, { worker_id: v === "none" ? undefined : v })}
                                        >
                                            <SelectTrigger className="h-9"><SelectValue placeholder="Select..." /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="none">Unassigned</SelectItem>
                                                {workers.map((w) => (
                                                    <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {/* Quantity & Unit Type (shown if worker assigned) */}
                                {svc.worker_id && (
                                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gold/10 animate-fade-in">
                                        <div>
                                            <Label className="text-xs font-semibold mb-1 block">Quantity</Label>
                                            <Input
                                                type="text"
                                                inputMode="numeric"
                                                placeholder="1"
                                                value={svc.quantity || ""}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (val === "" || val === "0") {
                                                        updateService(i, { quantity: undefined });
                                                    } else {
                                                        const num = parseInt(val, 10);
                                                        if (!isNaN(num) && num > 0) {
                                                            updateService(i, { quantity: num });
                                                        }
                                                    }
                                                }}
                                                className="h-9"
                                            />
                                        </div>
                                        <div>
                                            <Label className="text-xs font-semibold mb-1 block">Unit Type</Label>
                                            <Select
                                                value={svc.unit_type || "pieces"}
                                                onValueChange={(v: any) => updateService(i, { unit_type: v })}
                                            >
                                                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="pieces">Pieces</SelectItem>
                                                    <SelectItem value="hours">Hours</SelectItem>
                                                    <SelectItem value="fixed">Fixed</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                )}

                                {services.length > 1 && (
                                    <div className="pt-2 border-t border-gold/10">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="text-destructive hover:bg-destructive/10 h-8"
                                            onClick={() => removeService(i)}
                                        >
                                            <Trash2 className="w-4 h-4 mr-1" />
                                            Remove
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))}

                        {servicesTotal > 0 && (
                            <div className="flex justify-end">
                                <span className="text-sm text-muted-foreground">
                                    Services subtotal: <span className="text-foreground font-medium">{formatCurrency(servicesTotal)}</span>
                                </span>
                            </div>
                        )}
                    </div>

                    {/* ── MATERIALS (Crepe / Georgette / Other) ───────────── */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg bg-blue-500/15 flex items-center justify-center">
                                    <Layers className="w-3.5 h-3.5 text-blue-400" />
                                </div>
                                <Label className="text-base font-semibold">Materials (Fabric)</Label>
                                <span className="text-xs text-muted-foreground">(optional)</span>
                            </div>
                            <Button variant="outline" size="sm" onClick={addMaterial}>
                                <Plus className="w-4 h-4 mr-1" /> Add
                            </Button>
                        </div>

                        {materials.length === 0 && (
                            <p className="text-xs text-muted-foreground pl-1">
                                Tap <strong>Add</strong> to track Crepe / Georgette / Other fabric costs separately.
                            </p>
                        )}

                        {materials.map((mat, i) => (
                            <div key={i} className="flex items-center gap-3 p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl">
                                {/* Material type */}
                                <div className="w-36">
                                    <Select
                                        value={mat.material_type}
                                        onValueChange={(v) => updateMaterial(i, { material_type: v })}
                                    >
                                        <SelectTrigger className="border-blue-500/30">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Crepe">Crepe</SelectItem>
                                            <SelectItem value="Georgette">Georgette</SelectItem>
                                            <SelectItem value="Other">Other</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Custom name (only when Other) */}
                                {mat.material_type === "Other" && (
                                    <div className="flex-1 animate-fade-in">
                                        <Input
                                            placeholder="Material name"
                                            value={mat.material_name}
                                            onChange={(e) => updateMaterial(i, { material_name: e.target.value })}
                                            className="border-blue-500/30"
                                        />
                                    </div>
                                )}

                                {/* Amount */}
                                <div className={mat.material_type === "Other" ? "w-28" : "flex-1"}>
                                    <Input
                                        type="number"
                                        placeholder="₹ Amount"
                                        value={mat.amount || ""}
                                        onChange={(e) => updateMaterial(i, { amount: Number(e.target.value) })}
                                        className="border-blue-500/30"
                                    />
                                </div>

                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-destructive hover:bg-destructive/10"
                                    onClick={() => removeMaterial(i)}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                        ))}

                        {materialsTotal > 0 && (
                            <div className="flex justify-end">
                                <span className="text-sm text-muted-foreground">
                                    Materials subtotal: <span className="text-blue-400 font-medium">{formatCurrency(materialsTotal)}</span>
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Total */}
                    <div className="p-4 bg-gold/10 rounded-xl border border-gold/20 space-y-2">
                        {materialsTotal > 0 && servicesTotal > 0 && (
                            <div className="flex justify-between text-sm text-muted-foreground">
                                <span>Services</span><span>{formatCurrency(servicesTotal)}</span>
                            </div>
                        )}
                        {materialsTotal > 0 && (
                            <div className="flex justify-between text-sm text-muted-foreground">
                                <span>Materials</span><span>{formatCurrency(materialsTotal)}</span>
                            </div>
                        )}

                        <PhotoUploader
                            bucket="bill-photos"
                            folderPath="bills"
                            existingPhotos={form.photos}
                            onPhotosChange={(urls) => setForm(prev => ({ ...prev, photos: urls }))}
                        />

                        <div className="flex items-center justify-between border-t border-gold/20 pt-2">
                            <span className="text-lg font-semibold">Total Amount</span>
                            <span className="text-2xl font-bold text-gold-gradient">{formatCurrency(totalAmount)}</span>
                        </div>
                    </div>
                </div>{/* end scrollable body */}

                {/* Sticky footer — always visible */}
                <div className="flex gap-3 px-6 py-4 border-t border-border/50 flex-shrink-0 bg-background/80 backdrop-blur-sm">
                    <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>

                    <div className="flex items-center gap-2">
                        <Select value={waTemplate} onValueChange={(v) => setWaTemplate(v)}>
                            <SelectTrigger className="w-48">
                                <SelectValue placeholder="WhatsApp message" />
                            </SelectTrigger>
                            <SelectContent>
                                {WA_TEMPLATES.map((t) => (
                                    <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button variant="ghost" onClick={() => sendWhatsApp(waTemplate)} title="Send WhatsApp" className="flex items-center gap-2">
                            <Phone className="w-4 h-4 text-green-500" />
                            <span className="text-sm">Send WA</span>
                        </Button>
                    </div>

                    <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-2">
                            <Checkbox checked={autoSendBillLink} onCheckedChange={(v) => setAutoSendBillLink(Boolean(v))} />
                            <span className="text-sm">Send bill link via WhatsApp after save</span>
                        </label>
                    </div>

                    

                    <Button variant="gold" className="flex-1" onClick={handleSave} disabled={saving}>
                        {saving ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : editBillId ? (
                            "Update Bill"
                        ) : (
                            <><Receipt className="w-4 h-4" /> Create Bill</>
                        )}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
