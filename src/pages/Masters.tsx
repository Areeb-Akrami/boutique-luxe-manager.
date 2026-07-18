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
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Plus,
    Scissors,
    Phone,
    IndianRupee,
    Loader2,
    Pencil,
    Trash2,
    Package,
    CheckCircle2,
    Clock,
    TruckIcon,
    Calendar,
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";

interface Master {
    id: string;
    name: string;
    phone: string | null;
    salary_type: string;
    rate_per_piece: number | null;
    created_at: string;
}

interface MasterStats {
    total: number;
    inStitching: number;
    ready: number;
    deliveredToday: number;
    upcoming: number;
    salary: number;
}

const today = new Date().toISOString().split("T")[0];

export default function Masters() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [masters, setMasters] = useState<Master[]>([]);
    const [stats, setStats] = useState<Record<string, MasterStats>>({});
    const [loading, setLoading] = useState(true);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingMaster, setEditingMaster] = useState<Master | null>(null);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        name: "",
        phone: "",
        salary_type: "monthly",
        rate_per_piece: "",
    });

    useEffect(() => {
        if (!user) return;
        fetchMasters();
    }, [user]);

    const fetchMasters = async () => {
        if (!user) return;

        const { data: masterData, error } = await supabase
            .from("masters")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false });

        if (error) { toast.error("Failed to load masters"); return; }

        const masterList = masterData || [];
        setMasters(masterList);

        // Fetch stats for all masters
        const { data: bills } = await supabase
            .from("bills")
            .select("master_id, stitching_status, given_to_customer, delivered_date, delivery_date")
            .eq("user_id", user.id)
            .not("master_id", "is", null);

        const statsMap: Record<string, MasterStats> = {};
        for (const m of masterList) {
            const masterBills = (bills || []).filter((b) => b.master_id === m.id);
            const inStitching = masterBills.filter(
                (b) => b.stitching_status === "In Stitching" && !b.given_to_customer
            ).length;
            const ready = masterBills.filter(
                (b) => b.stitching_status === "Ready" && !b.given_to_customer
            ).length;
            const deliveredToday = masterBills.filter(
                (b) =>
                    b.given_to_customer &&
                    b.delivered_date &&
                    b.delivered_date.split("T")[0] === today
            ).length;
            const upcoming = masterBills.filter(
                (b) =>
                    b.delivery_date &&
                    b.delivery_date >= today &&
                    !b.given_to_customer
            ).length;
            const readyCount = masterBills.filter(
                (b) => b.stitching_status === "Ready"
            ).length;
            const salary =
                m.salary_type === "per_piece"
                    ? readyCount * (m.rate_per_piece || 0)
                    : 0;

            statsMap[m.id] = {
                total: masterBills.length,
                inStitching,
                ready,
                deliveredToday,
                upcoming,
                salary,
            };
        }
        setStats(statsMap);
        setLoading(false);
    };

    const openCreate = () => {
        setEditingMaster(null);
        setForm({ name: "", phone: "", salary_type: "monthly", rate_per_piece: "" });
        setIsDialogOpen(true);
    };

    const openEdit = (master: Master) => {
        setEditingMaster(master);
        setForm({
            name: master.name,
            phone: master.phone || "",
            salary_type: master.salary_type,
            rate_per_piece: master.rate_per_piece?.toString() || "",
        });
        setIsDialogOpen(true);
    };

    const handleSave = async () => {
        if (!user) return;
        if (!form.name.trim()) { toast.error("Name is required"); return; }
        setSaving(true);
        try {
            const payload = {
                name: form.name.trim(),
                phone: form.phone.trim() || null,
                salary_type: form.salary_type,
                rate_per_piece:
                    form.salary_type === "per_piece" && form.rate_per_piece
                        ? parseFloat(form.rate_per_piece)
                        : null,
                user_id: user.id,
            };
            if (editingMaster) {
                const { error } = await supabase
                    .from("masters")
                    .update(payload)
                    .eq("id", editingMaster.id);
                if (error) throw error;
                toast.success("Master updated!");
            } else {
                const { error } = await supabase.from("masters").insert(payload);
                if (error) throw error;
                toast.success("Master added!");
            }
            setIsDialogOpen(false);
        } catch (e: any) {
            toast.error(e.message || "Failed to save");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        const { error } = await supabase.from("masters").delete().eq("id", id);
        if (error) toast.error("Failed to delete");
        else toast.success("Master deleted");
    };

    return (
        <MainLayout>
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="animate-fade-up">
                        <h1 className="text-3xl font-bold text-foreground mb-1">Masters</h1>
                        <p className="text-muted-foreground">Manage tailor masters and track their workload</p>
                    </div>
                    <Button variant="gold" size="lg" className="animate-fade-up" onClick={openCreate}>
                        <Plus className="w-5 h-5" />
                        Add Master
                    </Button>
                </div>

                {/* Master cards */}
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="w-8 h-8 animate-spin text-gold" />
                    </div>
                ) : masters.length === 0 ? (
                    <div className="glass-card rounded-2xl p-16 text-center animate-fade-up">
                        <Scissors className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                        <p className="text-xl text-foreground mb-2">No masters yet</p>
                        <p className="text-muted-foreground mb-6">Add your first tailor master to start tracking production</p>
                        <Button variant="gold" onClick={openCreate}>
                            <Plus className="w-4 h-4" />
                            Add Master
                        </Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                        {masters.map((master, index) => {
                            const s = stats[master.id] || { total: 0, inStitching: 0, ready: 0, deliveredToday: 0, upcoming: 0, salary: 0 };
                            return (
                                <div
                                    key={master.id}
                                    className="glass-card rounded-2xl p-6 animate-fade-up opacity-0 hover:border-gold/30 border border-transparent transition-all duration-300 cursor-pointer group"
                                    style={{ animationDelay: `${index * 0.07}s`, animationFillMode: "forwards" }}
                                    onClick={() => navigate(`/masters/${master.id}`)}
                                >
                                    {/* Card Header */}
                                    <div className="flex items-start justify-between mb-5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-xl bg-gold/20 flex items-center justify-center">
                                                <Scissors className="w-6 h-6 text-gold" />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-foreground text-lg leading-tight">{master.name}</h3>
                                                {master.phone && (
                                                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                                                        <Phone className="w-3 h-3" /> {master.phone}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-gold"
                                                onClick={(e) => { e.stopPropagation(); openEdit(master); }}>
                                                <Pencil className="w-4 h-4" />
                                            </Button>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                                onClick={(e) => { e.stopPropagation(); handleDelete(master.id); }}>
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Stats Grid */}
                                    <div className="grid grid-cols-3 gap-3 mb-4">
                                        <div className="bg-secondary/40 rounded-xl p-3 text-center">
                                            <p className="text-2xl font-bold text-foreground">{s.total}</p>
                                            <p className="text-xs text-muted-foreground">Total</p>
                                        </div>
                                        <div className="bg-yellow-500/10 rounded-xl p-3 text-center border border-yellow-500/20">
                                            <p className="text-2xl font-bold text-yellow-400">{s.inStitching}</p>
                                            <p className="text-xs text-muted-foreground">Stitching</p>
                                        </div>
                                        <div className="bg-blue-500/10 rounded-xl p-3 text-center border border-blue-500/20">
                                            <p className="text-2xl font-bold text-blue-400">{s.ready}</p>
                                            <p className="text-xs text-muted-foreground">Ready</p>
                                        </div>
                                    </div>

                                    {/* Footer row */}
                                    <div className="flex items-center justify-between text-sm pt-3 border-t border-gold/10">
                                        <span className="flex items-center gap-1 text-muted-foreground">
                                            <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                                            {s.deliveredToday} delivered today
                                        </span>
                                        <span className="flex items-center gap-1 text-muted-foreground">
                                            <Calendar className="w-3.5 h-3.5 text-gold" />
                                            {s.upcoming} upcoming
                                        </span>
                                    </div>

                                    {/* Salary badge */}
                                    {master.salary_type === "per_piece" && s.salary > 0 && (
                                        <div className="mt-3 flex items-center gap-2 p-2.5 bg-gold/10 rounded-lg border border-gold/20">
                                            <IndianRupee className="w-4 h-4 text-gold" />
                                            <span className="text-sm font-semibold text-gold">
                                                Salary: {formatCurrency(s.salary)}
                                            </span>
                                            <span className="text-xs text-muted-foreground ml-auto">
                                                {s.ready} × {formatCurrency(master.rate_per_piece || 0)}
                                            </span>
                                        </div>
                                    )}

                                    {master.salary_type === "monthly" && (
                                        <div className="mt-3 flex items-center gap-2 p-2.5 bg-secondary/30 rounded-lg">
                                            <TruckIcon className="w-4 h-4 text-muted-foreground" />
                                            <span className="text-xs text-muted-foreground">Monthly salary</span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Add/Edit Master Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent aria-describedby={undefined}>
                    <DialogHeader>
                        <DialogTitle className="text-xl font-bold text-gold-gradient">
                            {editingMaster ? "Edit Master" : "Add New Master"}
                        </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-2">
                            <Label>Full Name *</Label>
                            <Input
                                placeholder="Master's name"
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Phone</Label>
                            <Input
                                placeholder="Phone number"
                                value={form.phone}
                                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Salary Type</Label>
                            <Select value={form.salary_type} onValueChange={(v) => setForm({ ...form, salary_type: v })}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="monthly">Monthly</SelectItem>
                                    <SelectItem value="per_piece">Per Piece</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        {form.salary_type === "per_piece" && (
                            <div className="space-y-2 animate-fade-in">
                                <Label>Rate per Piece (₹)</Label>
                                <Input
                                    type="number"
                                    placeholder="e.g. 150"
                                    value={form.rate_per_piece}
                                    onChange={(e) => setForm({ ...form, rate_per_piece: e.target.value })}
                                />
                            </div>
                        )}
                        <div className="flex gap-3 pt-2">
                            <Button variant="outline" className="flex-1" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                            <Button variant="gold" className="flex-1" onClick={handleSave} disabled={saving}>
                                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingMaster ? "Update" : "Add Master"}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </MainLayout>
    );
}
