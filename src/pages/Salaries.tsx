import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import {
  Plus,
  Search,
  Users,
  Calendar,
  Trash2,
  Pencil,
  Scissors,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface Salary {
  id: string;
  worker_id: string;
  worker_name: string;
  amount: number;
  date: string;
  status: "paid" | "advance";
  notes: string | null;
}

interface Worker {
  id: string;
  name: string;
  phone: string | null;
  base_salary: number;
  salary_type: "monthly" | "per_piece";
  rate_per_piece: number | null;
  is_active: boolean;
}

interface WorkSummary {
  id: string;
  bill_number: string;
  skill_type: string;
  quantity: number;
  unit_type: string;
  amount: number;
  date: string;
}

export default function Salaries() {
  const { user } = useAuth();
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [workSummary, setWorkSummary] = useState<WorkSummary[]>([]);

  const [formData, setFormData] = useState({
    worker_id: "",
    amount: 0,
    status: "paid" as "paid" | "advance",
    date: new Date().toISOString().split("T")[0],
    notes: "",
  });

  useEffect(() => {
    if (user) {
      fetchWorkers();
      fetchSalaries();
    }
  }, [user]);

  const fetchWorkers = async () => {
    if (!user) return;
    try {
      const { data, error } = await (supabase as any)
        .from("workers")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("name", { ascending: true });

      if (error) throw error;
      setWorkers(data || []);
    } catch (error) {
      console.error("Error fetching workers:", error);
      setWorkers([]);
    }
  };

  const fetchSalaries = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("salaries")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: false });

      if (error) throw error;
      // Type cast since salaries table structure varies
      setSalaries((data as any[]) || []);
    } catch (error) {
      toast.error("Failed to load salaries");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkerWorkSummary = async (workerId: string, month: string) => {
    if (!user) return;

    try {
      // Get first day of month
      const [year, monthNum] = month.split("-");
      const startDate = `${year}-${monthNum}-01`;

      // Get last day of month
      const nextMonth = new Date(`${year}-${monthNum}-01`);
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      const endDate = nextMonth.toISOString().split("T")[0];

      // Fetch services for this worker in this month
      const { data: services, error } = await (supabase as any)
        .from("services")
        .select("id, service_type, quantity, unit_type, amount, bills(bill_number, date)")
        .eq("user_id", user.id)
        .eq("worker_id", workerId)
        .gte("bills.date", startDate)
        .lt("bills.date", endDate);

      if (error) throw error;

      // Map services to individual work items with bill info
      const workItems: WorkSummary[] = (services || []).map((svc: any) => ({
        id: svc.id,
        bill_number: svc.bills?.bill_number || "N/A",
        skill_type: svc.service_type || "Other",
        quantity: svc.quantity || 0,
        unit_type: svc.unit_type || "pieces",
        amount: svc.amount || 0,
        date: svc.bills?.date || "",
      }));

      setWorkSummary(workItems);
      return workItems;
    } catch (error) {
      console.error("Error fetching work summary:", error);
      setWorkSummary([]);
      return [];
    }
  };

  const resetForm = () => {
    setFormData({
      worker_id: "",
      amount: 0,
      status: "paid",
      date: new Date().toISOString().split("T")[0],
      notes: "",
    });
    setEditingId(null);
    setSelectedWorker(null);
    setWorkSummary([]);
  };

  const openCreate = async (worker?: Worker) => {
    resetForm();
    if (worker) {
      setSelectedWorker(worker);
      const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
      const workItems = await fetchWorkerWorkSummary(worker.id, currentMonth);
      const defaultAmount =
        worker.salary_type === "per_piece"
          ? workItems.reduce((sum, item) => sum + item.amount, 0)
          : worker.base_salary;

      setFormData((prev) => ({
        ...prev,
        worker_id: worker.id,
        amount: defaultAmount,
      }));
    }
    setIsDialogOpen(true);
  };

  const openEdit = (salary: Salary) => {
    const worker = workers.find((w) => w.id === salary.worker_id);
    setSelectedWorker(worker || null);
    setFormData({
      worker_id: salary.worker_id,
      amount: salary.amount,
      status: salary.status,
      date: salary.date,
      notes: salary.notes || "",
    });
    setEditingId(salary.id);
    if (worker) {
      const month = salary.date.slice(0, 7);
      fetchWorkerWorkSummary(worker.id, month);
    }
    setIsDialogOpen(true);
  };

  const saveSalary = async () => {
    if (!user || !formData.worker_id) {
      toast.error("Select a worker");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        user_id: user.id,
        worker_id: formData.worker_id,
        worker_name: selectedWorker?.name || "",
        amount: formData.amount,
        date: formData.date,
        status: formData.status,
        notes: formData.notes || null,
      };

      if (editingId) {
        const { error } = await supabase
          .from("salaries")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        toast.success("Salary updated!");
      } else {
        const { error } = await supabase.from("salaries").insert(payload);
        if (error) throw error;
        toast.success("Salary recorded!");
      }

      fetchSalaries();
      setIsDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error("Failed to save salary");
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const deleteSalary = async (id: string) => {
    if (!window.confirm("Delete this salary record?")) return;

    try {
      const { error } = await supabase.from("salaries").delete().eq("id", id);
      if (error) throw error;
      toast.success("Deleted!");
      fetchSalaries();
    } catch (error) {
      toast.error("Failed to delete");
    }
  };

  // Group salaries by worker
  const workerSalaries = salaries.reduce(
    (acc, salary) => {
      const key = salary.worker_name;
      if (!acc[key]) acc[key] = [];
      acc[key].push(salary);
      return acc;
    },
    {} as Record<string, Salary[]>
  );

  // Calculate totals per worker
  const workerTotals = Object.entries(workerSalaries).reduce(
    (acc, [name, records]) => {
      const paid = records
        .filter((s) => s.status === "paid")
        .reduce((sum, s) => sum + s.amount, 0);
      const advance = records
        .filter((s) => s.status === "advance")
        .reduce((sum, s) => sum + s.amount, 0);
      acc[name] = { paid, advance };
      return acc;
    },
    {} as Record<string, { paid: number; advance: number }>
  );

  const filteredSalaries = salaries.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      (s.worker_name || "").toLowerCase().includes(q) ||
      s.date.includes(q)
    );
  });

  const suggestedAmount = selectedWorker
    ? selectedWorker.salary_type === "per_piece"
      ? workSummary.reduce((sum, item) => sum + item.amount, 0)
      : selectedWorker.base_salary
    : 0;

  return (
    <MainLayout>
      <div className="min-h-screen bg-gradient-to-b from-black via-purple-950 to-black p-4 md:p-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-4xl font-bold text-gold-gradient mb-2">
                Worker Salaries
              </h1>
              <p className="text-muted-foreground">
                Track salary payments with work reference
              </p>
            </div>
            <Button
              onClick={() => openCreate()}
              className="bg-gold hover:bg-gold/90 text-black"
            >
              <Plus className="w-4 h-4 mr-2" />
              Record Salary
            </Button>
          </div>

          {/* Search */}
          <div className="mb-6 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              placeholder="Search worker or date..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-secondary/30 border-gold/20"
            />
          </div>

          {/* Workers Grid - Quick Actions */}
          {!loading && workers.length > 0 && (
            <div className="mb-8">
              <h3 className="text-xl font-bold text-gold-gradient px-1 mb-4">
                Quick Pay
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {workers.map((worker) => (
                  <button
                    key={worker.id}
                    onClick={() => openCreate(worker)}
                    className="glass-card rounded-xl p-5 text-left hover:border-gold/30 hover:bg-gold/5 transition-all duration-300 group border border-gold/10"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-10 h-10 rounded-xl bg-gold/10 flex items-center justify-center text-gold group-hover:bg-gold/20 transition-colors">
                        <Users className="w-5 h-5" />
                      </div>
                      <span className="text-xs bg-gold/20 text-gold px-2 py-1 rounded-full font-semibold">
                        Pay
                      </span>
                    </div>
                    <h4 className="font-bold text-foreground text-lg mb-2">
                      {worker.name}
                    </h4>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Base:</span>
                        <span className="font-semibold text-gold">
                          {formatCurrency(worker.base_salary || 0)}
                        </span>
                      </div>
                      {worker.phone && (
                        <div className="text-xs text-muted-foreground">
                          {worker.phone}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Salary History */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : Object.keys(workerSalaries).length === 0 ? (
            <div className="glass-card rounded-xl p-12 text-center border border-gold/10">
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">No salary records yet</p>
              <Button onClick={() => openCreate()} className="bg-gold hover:bg-gold/90 text-black">
                <Plus className="w-4 h-4 mr-2" />
                Record First Salary
              </Button>
            </div>
          ) : (
            <div className="glass-card rounded-xl overflow-hidden border border-gold/10">
              <Accordion type="single" collapsible className="w-full">
                {Object.entries(workerSalaries).map(
                  ([workerName, records], idx) => {
                    const totals = workerTotals[workerName];
                    return (
                      <AccordionItem
                        key={workerName}
                        value={workerName}
                        className="border-b border-gold/10 last:border-0"
                      >
                        <AccordionTrigger className="hover:bg-secondary/30 px-6 py-4 transition-colors">
                          <div className="flex-1 text-left">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-foreground">
                                {workerName}
                              </h4>
                              <span className="text-[10px] bg-secondary px-2 py-0.5 rounded-full text-muted-foreground uppercase font-bold">
                                {records.length} records
                              </span>
                            </div>
                            <div className="flex gap-3 text-xs mt-1">
                              <span className="text-emerald-400">
                                Paid: {formatCurrency(totals.paid)}
                              </span>
                              <span className="text-amber-400">
                                Adv: {formatCurrency(totals.advance)}
                              </span>
                            </div>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="px-6 pb-4 bg-secondary/20">
                          <div className="space-y-2 pt-2 border-t border-gold/10">
                            {records.map((salary) => (
                              <div
                                key={salary.id}
                                className="flex items-center justify-between p-3 bg-secondary/30 rounded-lg hover:bg-secondary/50 transition-colors"
                              >
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="text-sm font-medium text-foreground">
                                      {formatDate(salary.date)}
                                    </span>
                                    <span
                                      className={cn(
                                        "text-xs font-semibold px-2 py-1 rounded",
                                        salary.status === "paid"
                                          ? "bg-emerald-500/20 text-emerald-400"
                                          : "bg-amber-500/20 text-amber-400"
                                      )}
                                    >
                                      {salary.status === "paid"
                                        ? "✓ Paid"
                                        : "⏳ Advance"}
                                    </span>
                                  </div>
                                  <div className="text-sm font-semibold text-gold">
                                    {formatCurrency(salary.amount)}
                                  </div>
                                  {salary.notes && (
                                    <div className="text-xs text-muted-foreground mt-1">
                                      {salary.notes}
                                    </div>
                                  )}
                                </div>
                                <div className="flex gap-2 ml-3">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => openEdit(salary)}
                                    className="h-8 w-8 p-0 hover:bg-gold/20"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => deleteSalary(salary.id)}
                                    className="h-8 w-8 p-0 text-red-400 hover:bg-red-500/10"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  }
                )}
              </Accordion>
            </div>
          )}
        </div>

        {/* Salary Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-gold">
                {editingId ? "Edit Salary" : "Record Salary Payment"}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-6">
              {/* Worker Selection */}
              <div className="space-y-2">
                <Label>Select Worker *</Label>
                <Select
                  value={formData.worker_id}
                  onValueChange={(v) => {
                    const worker = workers.find((w) => w.id === v);
                    setSelectedWorker(worker || null);
                    setFormData((prev) => ({
                      ...prev,
                      worker_id: v,
                      amount: worker?.base_salary || 0,
                    }));
                    if (worker) {
                      const currentMonth = new Date()
                        .toISOString()
                        .slice(0, 7);
                      fetchWorkerWorkSummary(worker.id, currentMonth);
                    }
                  }}
                >
                  <SelectTrigger className="border-gold/20">
                    <SelectValue placeholder="Select worker..." />
                  </SelectTrigger>
                  <SelectContent>
                    {workers.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Base Salary Display */}
              {selectedWorker && (
                <div className="bg-gold/10 border border-gold/30 rounded-lg p-4">
                  <p className="text-sm text-muted-foreground mb-2">
                    Fixed Monthly Base Salary
                  </p>
                  <p className="text-3xl font-bold text-gold">
                    {formatCurrency(selectedWorker.base_salary || 0)}
                  </p>
                </div>
              )}

              {/* Work Summary - Reference Only */}
              {workSummary.length > 0 && (
                <div className="space-y-3 bg-secondary/30 rounded-lg p-4 border border-gold/10">
                  <p className="text-sm font-semibold text-muted-foreground">
                    📊 Work Completed This Month (For Reference)
                  </p>
                  <div className="space-y-2">
                    {workSummary.map((work) => (
                      <div
                        key={work.id}
                        className="flex items-center justify-between text-sm p-2 bg-secondary/40 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <Scissors className="w-4 h-4 text-gold/60" />
                          <div className="flex flex-col">
                            <span className="text-foreground font-medium">
                              {work.skill_type}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              Bill #{work.bill_number}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-muted-foreground font-medium">
                            {work.quantity}{" "}
                            {work.unit_type === "pieces"
                              ? "pcs"
                              : work.unit_type === "hours"
                                ? "hrs"
                              : ""}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground italic pt-2 border-t border-gold/10">
                    ℹ️ This shows what work they did this month. Salary is fixed and doesn't change.
                  </p>
                </div>
              )}

              {/* Amount */}
              <div className="space-y-2">
                <Label>Amount to Pay (₹) *</Label>
                <Input
                  type="number"
                  value={formData.amount || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      amount: parseFloat(e.target.value) || 0,
                    })
                  }
                  placeholder="10000"
                  className="border-gold/20"
                />
                {selectedWorker && (
                  <p className="text-xs text-muted-foreground">
                    Suggested amount: <span className="text-foreground font-medium">{formatCurrency(suggestedAmount)}</span>
                    {selectedWorker.salary_type === "per_piece" ? " based on this worker's completed work." : " based on monthly base salary."}
                  </p>
                )}
              </div>

              {/* Date */}
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) =>
                    setFormData({ ...formData, date: e.target.value })
                  }
                  className="border-gold/20"
                />
              </div>

              {/* Status */}
              <div className="space-y-2">
                <Label>Payment Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(v: any) =>
                    setFormData({ ...formData, status: v })
                  }
                >
                  <SelectTrigger className="border-gold/20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">✓ Paid</SelectItem>
                    <SelectItem value="advance">⏳ Advance</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label>Notes (Optional)</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData({ ...formData, notes: e.target.value })
                  }
                  placeholder="Bonus, deduction, remarks..."
                  className="h-20 resize-none border-gold/20"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4 border-t border-gold/10">
                <Button
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={saveSalary}
                  disabled={saving || !formData.worker_id}
                  className="flex-1 bg-gold hover:bg-gold/90 text-black"
                >
                  {saving ? "Saving..." : editingId ? "Update Salary" : "Record Salary"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
