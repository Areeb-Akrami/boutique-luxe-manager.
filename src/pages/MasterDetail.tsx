import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import {
    ArrowLeft,
    Scissors,
    Phone,
    IndianRupee,
    Plus,
    Calendar,
    CheckCircle2,
    Clock,
    Loader2,
    AlertTriangle,
    Trash2,
    Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, formatDate } from "@/lib/utils";
import BillFormDialog from "@/components/production/BillFormDialog";

interface Master {
    id: string;
    name: string;
    phone: string | null;
    salary_type: string;
    rate_per_piece: number | null;
}

interface Bill {
    id: string;
    bill_number: string;
    customer_name: string;
    total_amount: number;
    delivery_date: string | null;
    stitching_status: string;
    given_to_customer: boolean;
    delivered_date: string | null;
    date: string;
    master_id: string | null;
}

const today = new Date().toISOString().split("T")[0];

type TabId = "today" | "stitching" | "ready" | "completed" | "all";

const TABS: { id: TabId; label: string }[] = [
    { id: "today", label: "Today's Work" },
    { id: "stitching", label: "In Stitching" },
    { id: "ready", label: "Ready for Pickup" },
    { id: "completed", label: "Completed" },
    { id: "all", label: "All Orders" },
];

export default function MasterDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [master, setMaster] = useState<Master | null>(null);
    const [bills, setBills] = useState<Bill[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabId>("all");
    const [showBillForm, setShowBillForm] = useState(false);
    const [editBillId, setEditBillId] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        if (!user || !id) return;

        const [{ data: masterData }, { data: billData }] = await Promise.all([
            supabase.from("masters").select("*").eq("id", id).single(),
            supabase
                .from("bills")
                .select("id, bill_number, customer_name, total_amount, delivery_date, stitching_status, given_to_customer, delivered_date, date, master_id")
                .eq("master_id", id)
                .eq("user_id", user.id)
                .order("created_at", { ascending: false }),
        ]);

        if (masterData) setMaster(masterData);
        setBills(billData || []);
        setLoading(false);
    }, [user, id]);

    useEffect(() => {
        fetchData();

        const channel = supabase
            .channel(`master-detail-${id}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "bills" }, fetchData)
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [fetchData, id]);

    const markReady = async (billId: string) => {
        const { error } = await supabase
            .from("bills")
            .update({ stitching_status: "Ready", ready_date: new Date().toISOString() })
            .eq("id", billId);
        if (error) toast.error("Failed to update");
        else toast.success("Marked as Ready! 🔵");
    };

    const markDelivered = async (billId: string) => {
        const { error } = await supabase
            .from("bills")
            .update({ given_to_customer: true, delivered_date: new Date().toISOString() })
            .eq("id", billId);
        if (error) toast.error("Failed to update");
        else toast.success("Marked as Delivered! 🟢");
    };

    const deleteBill = async (billId: string) => {
        await supabase.from("services").delete().eq("bill_id", billId);
        const { error } = await supabase.from("bills").delete().eq("id", billId);
        if (error) toast.error("Failed to delete bill");
        else toast.success("Bill deleted");
    };

    const getTabBills = (): Bill[] => {
        switch (activeTab) {
            case "today":
                return bills.filter(
                    (b) => b.delivery_date === today && b.stitching_status !== "Ready"
                );
            case "stitching":
                return bills.filter(
                    (b) => b.stitching_status === "In Stitching" && !b.given_to_customer
                );
            case "ready":
                return bills.filter(
                    (b) => b.stitching_status === "Ready" && !b.given_to_customer
                );
            case "completed":
                return bills.filter((b) => b.given_to_customer);
            case "all":
            default:
                return bills;
        }
    };

    const getStatusBadge = (bill: Bill) => {
        if (bill.given_to_customer)
            return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30">🟢 Delivered</span>;
        const isOverdue =
            bill.delivery_date &&
            bill.delivery_date < today &&
            bill.stitching_status !== "Ready";
        if (isOverdue)
            return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30">🔴 Overdue</span>;
        if (bill.stitching_status === "Ready")
            return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">🔵 Ready</span>;
        return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">🟡 Stitching</span>;
    };

    const salary =
        master?.salary_type === "per_piece"
            ? bills.filter((b) => b.stitching_status === "Ready").length *
            (master.rate_per_piece || 0)
            : null;

    const tabBills = getTabBills();

    return (
        <MainLayout>
            <div className="max-w-6xl mx-auto space-y-6">
                {/* Back + Header */}
                <div className="flex items-center gap-4 animate-fade-up">
                    <Button variant="ghost" size="icon" onClick={() => navigate("/masters")}>
                        <ArrowLeft className="w-5 h-5" />
                    </Button>
                    {loading ? (
                        <Loader2 className="w-6 h-6 animate-spin text-gold" />
                    ) : (
                        <div className="flex-1 flex items-center justify-between flex-wrap gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-xl bg-gold/20 flex items-center justify-center">
                                    <Scissors className="w-6 h-6 text-gold" />
                                </div>
                                <div>
                                    <h1 className="text-2xl font-bold text-foreground">{master?.name}</h1>
                                    {master?.phone && (
                                        <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                                            <Phone className="w-3 h-3" /> {master.phone}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center gap-3 flex-wrap">
                                {salary !== null && (
                                    <div className="flex items-center gap-2 px-4 py-2 bg-gold/10 border border-gold/30 rounded-xl">
                                        <IndianRupee className="w-4 h-4 text-gold" />
                                        <span className="font-semibold text-gold">
                                            {formatCurrency(salary)}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            ({bills.filter((b) => b.stitching_status === "Ready").length} pieces × ₹{master?.rate_per_piece})
                                        </span>
                                    </div>
                                )}
                                <Button
                                    variant="gold"
                                    onClick={() => setShowBillForm(true)}
                                >
                                    <Plus className="w-4 h-4" />
                                    Add Order
                                </Button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Stats Strip */}
                {!loading && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-fade-up">
                        {[
                            { label: "Total Orders", value: bills.length, icon: <Scissors className="w-5 h-5 text-gold" />, color: "bg-gold/10 border-gold/20" },
                            { label: "In Stitching", value: bills.filter((b) => b.stitching_status === "In Stitching" && !b.given_to_customer).length, icon: <Clock className="w-5 h-5 text-yellow-400" />, color: "bg-yellow-500/10 border-yellow-500/20" },
                            { label: "Ready", value: bills.filter((b) => b.stitching_status === "Ready" && !b.given_to_customer).length, icon: <AlertTriangle className="w-5 h-5 text-blue-400" />, color: "bg-blue-500/10 border-blue-500/20" },
                            { label: "Delivered", value: bills.filter((b) => b.given_to_customer).length, icon: <CheckCircle2 className="w-5 h-5 text-green-400" />, color: "bg-green-500/10 border-green-500/20" },
                        ].map((s) => (
                            <div key={s.label} className={`glass-card rounded-xl p-4 border ${s.color} flex items-center gap-3`}>
                                {s.icon}
                                <div>
                                    <p className="text-xl font-bold text-foreground">{s.value}</p>
                                    <p className="text-xs text-muted-foreground">{s.label}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Tabs */}
                <div className="glass-card rounded-2xl overflow-hidden animate-fade-up">
                    <div className="flex overflow-x-auto border-b border-gold/10">
                        {TABS.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex-shrink-0 px-5 py-4 text-sm font-medium transition-all duration-200 border-b-2 ${activeTab === tab.id
                                    ? "text-gold border-gold bg-gold/5"
                                    : "text-muted-foreground border-transparent hover:text-foreground hover:bg-secondary/30"
                                    }`}
                            >
                                {tab.label}
                                <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${activeTab === tab.id ? "bg-gold/20 text-gold" : "bg-secondary text-muted-foreground"}`}>
                                    {
                                        tab.id === "today" ? bills.filter((b) => b.delivery_date === today && b.stitching_status !== "Ready").length :
                                            tab.id === "stitching" ? bills.filter((b) => b.stitching_status === "In Stitching" && !b.given_to_customer).length :
                                                tab.id === "ready" ? bills.filter((b) => b.stitching_status === "Ready" && !b.given_to_customer).length :
                                                    tab.id === "completed" ? bills.filter((b) => b.given_to_customer).length :
                                                        bills.length
                                    }
                                </span>
                            </button>
                        ))}
                    </div>

                    <div className="p-4">
                        {loading ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="w-6 h-6 animate-spin text-gold" />
                            </div>
                        ) : tabBills.length === 0 ? (
                            <div className="text-center py-12 text-muted-foreground">
                                <Scissors className="w-10 h-10 mx-auto mb-3 opacity-40" />
                                <p>No orders in this category</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {tabBills.map((bill) => {
                                    const isOverdue =
                                        bill.delivery_date &&
                                        bill.delivery_date < today &&
                                        bill.stitching_status !== "Ready" &&
                                        !bill.given_to_customer;
                                    return (
                                        <div
                                            key={bill.id}
                                            className={`flex items-center gap-4 p-4 rounded-xl transition-all duration-200 ${isOverdue ? "bg-red-500/5 border border-red-500/20" : "bg-secondary/30"
                                                }`}
                                        >
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                    <span className="font-semibold text-foreground text-sm">{bill.bill_number}</span>
                                                    {getStatusBadge(bill)}
                                                </div>
                                                <p className="text-sm text-muted-foreground">{bill.customer_name}</p>
                                                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                                                    {bill.delivery_date && (
                                                        <span className={`flex items-center gap-1 ${isOverdue ? "text-red-400" : ""}`}>
                                                            <Calendar className="w-3 h-3" />
                                                            {formatDate(bill.delivery_date)}
                                                        </span>
                                                    )}
                                                    <span className="font-medium text-foreground">{formatCurrency(bill.total_amount)}</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                                    onClick={() => {
                                                        setEditBillId(bill.id);
                                                        setShowBillForm(true);
                                                    }}
                                                    title="Edit bill"
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                </Button>
                                                {!bill.given_to_customer && bill.stitching_status !== "Ready" && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="border-blue-500/40 text-blue-400 hover:bg-blue-500/10 text-xs"
                                                        onClick={() => markReady(bill.id)}
                                                    >
                                                        Mark Ready
                                                    </Button>
                                                )}
                                                {!bill.given_to_customer && bill.stitching_status === "Ready" && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="border-green-500/40 text-green-400 hover:bg-green-500/10 text-xs"
                                                        onClick={() => markDelivered(bill.id)}
                                                    >
                                                        Mark Delivered
                                                    </Button>
                                                )}
                                                {bill.given_to_customer && (
                                                    <span className="text-xs text-green-400">✓ Done</span>
                                                )}
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                                    onClick={() => deleteBill(bill.id)}
                                                    title="Delete bill"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Bill Form Dialog with master pre-selected */}
            {(showBillForm || editBillId) && master && (
                <BillFormDialog
                    open={showBillForm || !!editBillId}
                    onClose={() => {
                        setShowBillForm(false);
                        setEditBillId(null);
                    }}
                    onSaved={() => {
                        setShowBillForm(false);
                        setEditBillId(null);
                        fetchData();
                    }}
                    preselectedMasterId={master.id}
                    preselectedMasterName={master.name}
                    editBillId={editBillId}
                />
            )}
        </MainLayout>
    );
}
