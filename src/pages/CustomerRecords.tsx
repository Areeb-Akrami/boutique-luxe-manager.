import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Pencil, Printer, Users } from "lucide-react";
import { InvoicePrint } from "@/components/invoice/InvoicePrint";
import { useReactToPrint } from "react-to-print";
import BillFormDialog from "@/components/production/BillFormDialog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Service {
    id?: string;
    service_type: string;
    amount: number;
}

interface Bill {
    id: string;
    bill_number: string | null;
    customer_name: string | null;
    customer_phone: string | null;
    customer_phone2?: string | null;
    date: string;
    delivery_date: string | null;
    status: string;
    payment_mode: string | null;
    advance_amount: number;
    total_amount: number;
    master_id: string | null;
    stitching_status: string;
    given_to_customer: boolean;
    delivered_date: string | null;
    ready_date: string | null;
    master_name?: string;
    services?: Service[];
}

interface CustomerGroup {
    key: string;
    name: string;
    phones: string[];
    bills: Bill[];
    totalAmount: number;
}

interface ShopSettings {
    shop_name: string;
    shop_phone: string;
    shop_address: string;
    logo_url: string;
}

const today = new Date().toISOString().split("T")[0];

// ─── Component ────────────────────────────────────────────────────────────────

export default function CustomerRecords() {
    const { user } = useAuth();
    const [customers, setCustomers] = useState<CustomerGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);

    // Bill detail view
    const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
    const [isViewOpen, setIsViewOpen] = useState(false);
    const [paperSize, setPaperSize] = useState<"A5" | "A4">("A5");
    const [shopSettings, setShopSettings] = useState<ShopSettings>({
        shop_name: "Boutique Manager",
        shop_phone: "",
        shop_address: "",
        logo_url: "",
    });

    // Edit
    const [editBillId, setEditBillId] = useState<string | null>(null);
    const [showBillForm, setShowBillForm] = useState(false);

    const printRef = useRef<HTMLDivElement>(null);
    const getPageStyle = () =>
        paperSize === "A4"
            ? `@page { size: A4 portrait; margin: 0; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`
            : `@page { size: A5 landscape; margin: 0; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`;
    const handlePrint = useReactToPrint({ contentRef: printRef, pageStyle: getPageStyle() });

    useEffect(() => {
        if (user) {
            fetchAll();
            fetchSettings();
        }
    }, [user]);

    const fetchSettings = async () => {
        if (!user) return;
        const { data } = await supabase
            .from("settings")
            .select("*")
            .eq("user_id", user.id)
            .maybeSingle();
        if (data) {
            setShopSettings({
                shop_name: data.shop_name || "Boutique Manager",
                shop_phone: data.shop_phone || "",
                shop_address: data.shop_address || "",
                logo_url: data.logo_url || "",
            });
        }
    };

    const fetchAll = async () => {
        if (!user) return;
        setLoading(true);

        const { data: billsData } = await supabase
            .from("bills")
            .select("*")
            .eq("user_id", user.id)
            .order("date", { ascending: false });

        const { data: mastersData } = await supabase
            .from("masters")
            .select("id, name")
            .eq("user_id", user.id);

        const masterMap: Record<string, string> = {};
        (mastersData || []).forEach((m) => { masterMap[m.id] = m.name; });

        const bills: Bill[] = (billsData || []).map((b) => ({
            ...b,
            master_name: b.master_id ? masterMap[b.master_id] : undefined,
            stitching_status: b.stitching_status || "In Stitching",
            given_to_customer: b.given_to_customer || false,
        }));

        // Group by phone/name
        const map: Record<string, CustomerGroup> = {};
        bills.forEach((b) => {
            const name = (b.customer_name || "").trim();
            const phone = (b.customer_phone || "").trim();
            const phone2 = (b.customer_phone2 || "").trim();
            const key = phone || name || b.id;
            if (!map[key]) {
                map[key] = { key, name: name || "Unknown", phones: [], bills: [], totalAmount: 0 };
            }
            [phone, phone2].filter(Boolean).forEach((p) => {
                if (!map[key].phones.includes(p)) map[key].phones.push(p);
            });
            if (name && map[key].name === "Unknown") map[key].name = name;
            map[key].bills.push(b);
            map[key].totalAmount += b.total_amount || 0;
        });

        setCustomers(Object.values(map).sort((a, b) => b.totalAmount - a.totalAmount));
        setLoading(false);
    };

    const fetchBillServices = async (billId: string): Promise<Service[]> => {
        const { data } = await supabase.from("services").select("*").eq("bill_id", billId);
        return data || [];
    };

    const handleViewBill = async (bill: Bill) => {
        const services = await fetchBillServices(bill.id);
        setSelectedBill({ ...bill, services });
        setIsViewOpen(true);
    };

    const getStatusBadge = (bill: Bill) => {
        if (bill.given_to_customer)
            return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30">🟢 Delivered</span>;
        const isOverdue = bill.delivery_date && bill.delivery_date < today && bill.stitching_status !== "Ready";
        if (isOverdue)
            return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30">🔴 Overdue</span>;
        if (bill.stitching_status === "Ready")
            return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">🔵 Ready</span>;
        return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">🟡 Stitching</span>;
    };

    const filtered = customers.filter((c) => {
        const q = search.toLowerCase();
        return !q ||
            c.name.toLowerCase().includes(q) ||
            c.phones.some((p) => p.includes(q)) ||
            c.bills.some((b) => b.bill_number && b.bill_number.toLowerCase().includes(q));
    });

    return (
        <MainLayout>
            <div className="space-y-6 p-4 md:p-6 max-w-4xl mx-auto">

                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gold/15 flex items-center justify-center">
                            <Users className="w-5 h-5 text-gold" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-foreground">Customer Records</h1>
                            <p className="text-sm text-muted-foreground">
                                {loading ? "Loading…" : `${customers.length} customer${customers.length !== 1 ? "s" : ""}`}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Search */}
                <input
                    type="text"
                    placeholder="Search by name or phone…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-gold/30"
                />

                {/* List */}
                {loading ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="glass-card rounded-2xl p-4 h-16 animate-pulse bg-secondary/30" />
                        ))}
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="glass-card rounded-2xl p-10 text-center border border-border">
                        <p className="text-muted-foreground">
                            {search ? `No customers match "${search}"` : "No records yet — bills will appear here"}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {filtered.map((c) => {
                            const isExpanded = expandedCustomer === c.key;
                            return (
                                <div key={c.key} className="glass-card rounded-2xl overflow-hidden border border-border">
                                    {/* Customer header */}
                                    <button
                                        className="w-full flex items-center justify-between p-4 hover:bg-secondary/20 transition-colors text-left"
                                        onClick={() => setExpandedCustomer(isExpanded ? null : c.key)}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-gold/15 flex items-center justify-center text-gold font-bold">
                                                {c.name.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="font-semibold text-foreground text-base">{c.name}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {c.phones.length > 0 ? c.phones.join(" · ") : "No phone"} &nbsp;·&nbsp; {c.bills.length} bill{c.bills.length !== 1 ? "s" : ""}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <p className="font-bold text-gold">{formatCurrency(c.totalAmount)}</p>
                                            <span className="text-muted-foreground text-xs">{isExpanded ? "▲" : "▼"}</span>
                                        </div>
                                    </button>

                                    {/* Bill rows */}
                                    {isExpanded && (
                                        <div className="border-t border-border/50 divide-y divide-border/30">
                                            {[...c.bills].sort((a, b) => b.date.localeCompare(a.date)).map((bill) => (
                                                <button
                                                    key={bill.id}
                                                    className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-secondary/10 transition-colors text-left group"
                                                    onClick={() => handleViewBill(bill)}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${bill.status === "paid" ? "bg-emerald-500" :
                                                            bill.status === "advance" ? "bg-amber-400" : "bg-rose-500"
                                                            }`} />
                                                        <div>
                                                            <p className="text-sm font-semibold text-foreground group-hover:text-gold transition-colors">
                                                                {bill.bill_number ? `Bill #${bill.bill_number}` : "No bill no."}
                                                            </p>
                                                            <p className="text-xs text-muted-foreground">
                                                                {formatDate(bill.date)}
                                                                {bill.delivery_date && ` · Delivery: ${formatDate(bill.delivery_date)}`}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <div className="text-right">
                                                            <p className="text-sm font-semibold text-foreground">{formatCurrency(bill.total_amount)}</p>
                                                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${bill.status === "paid" ? "bg-emerald-500/15 text-emerald-400" :
                                                                bill.status === "advance" ? "bg-amber-400/15 text-amber-400" :
                                                                    "bg-rose-500/15 text-rose-400"
                                                                }`}>
                                                                {bill.status.charAt(0).toUpperCase() + bill.status.slice(1)}
                                                            </span>
                                                        </div>
                                                        <span className="text-muted-foreground text-xs opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Bill View Dialog */}
            <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
                <DialogContent aria-describedby={undefined}>
                    <DialogHeader>
                        <div className="flex items-center justify-between">
                            <DialogTitle className="text-xl font-bold text-gold-gradient">
                                Bill Details – {selectedBill?.bill_number || "No bill no."}
                            </DialogTitle>
                            {/* Edit button in header */}
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-muted-foreground hover:text-gold gap-1.5"
                                onClick={() => {
                                    if (!selectedBill) return;
                                    setIsViewOpen(false);
                                    setEditBillId(selectedBill.id);
                                    setShowBillForm(true);
                                }}
                            >
                                <Pencil className="w-4 h-4" /> Edit
                            </Button>
                        </div>
                    </DialogHeader>

                    {selectedBill && (
                        <div className="space-y-6 py-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div><p className="text-sm text-muted-foreground">Customer</p><p className="font-semibold">{selectedBill.customer_name || "—"}</p></div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Phone</p>
                                    <p className="font-semibold">
                                        {selectedBill.customer_phone || "N/A"}
                                        {selectedBill.customer_phone2 && <span className="text-muted-foreground"> · {selectedBill.customer_phone2}</span>}
                                    </p>
                                </div>
                                <div><p className="text-sm text-muted-foreground">Date</p><p className="font-semibold">{formatDate(selectedBill.date)}</p></div>
                                <div><p className="text-sm text-muted-foreground">Delivery</p><p className="font-semibold">{selectedBill.delivery_date ? formatDate(selectedBill.delivery_date) : "N/A"}</p></div>
                                <div><p className="text-sm text-muted-foreground">Master</p><p className="font-semibold">{selectedBill.master_name || "Unassigned"}</p></div>
                                <div><p className="text-sm text-muted-foreground">Status</p>{getStatusBadge(selectedBill)}</div>
                                {selectedBill.status === "advance" && (
                                    <>
                                        <div><p className="text-sm text-muted-foreground">Advance Paid</p><p className="font-semibold text-amber-400">{formatCurrency(selectedBill.advance_amount)}</p></div>
                                        <div><p className="text-sm text-muted-foreground">Still to Pay</p><p className="font-semibold text-rose-400">{formatCurrency(selectedBill.total_amount - selectedBill.advance_amount)}</p></div>
                                    </>
                                )}
                            </div>

                            {selectedBill.services && selectedBill.services.length > 0 && (
                                <div className="space-y-2">
                                    <h3 className="font-semibold">Services</h3>
                                    {selectedBill.services.map((s, i) => (
                                        <div key={i} className="flex justify-between p-3 bg-secondary/30 rounded-lg">
                                            <span>{s.service_type}</span>
                                            <span className="font-semibold">{formatCurrency(s.amount)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex items-center justify-between p-4 bg-gold/10 rounded-xl border border-gold/20">
                                <span className="text-lg font-semibold">Total Amount</span>
                                <span className="text-2xl font-bold text-gold-gradient">{formatCurrency(selectedBill.total_amount)}</span>
                            </div>

                            <div className="flex items-center gap-4 p-3 bg-secondary/30 rounded-lg">
                                <span className="text-sm text-muted-foreground">Paper Size:</span>
                                <div className="flex gap-2">
                                    <Button variant={paperSize === "A5" ? "gold" : "outline"} size="sm" onClick={() => setPaperSize("A5")}>A5 Landscape</Button>
                                    <Button variant={paperSize === "A4" ? "gold" : "outline"} size="sm" onClick={() => setPaperSize("A4")}>A4 Portrait</Button>
                                </div>
                            </div>

                            <div className="flex gap-3">
                                <Button variant="outline" className="flex-1" onClick={() => setIsViewOpen(false)}>Close</Button>
                                <Button variant="gold" className="flex-1" onClick={() => handlePrint()}>
                                    <Printer className="w-4 h-4" /> Print Invoice
                                </Button>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Edit Bill Form */}
            {showBillForm && (
                <BillFormDialog
                    open={showBillForm}
                    onClose={() => { setShowBillForm(false); setEditBillId(null); }}
                    onSaved={() => { setShowBillForm(false); setEditBillId(null); fetchAll(); }}
                    editBillId={editBillId || undefined}
                />
            )}

            {/* Hidden Print Component */}
            <div style={{ display: "none" }}>
                {selectedBill && (
                    <InvoicePrint ref={printRef} bill={selectedBill} settings={shopSettings} paperSize={paperSize} />
                )}
            </div>
        </MainLayout>
    );
}
