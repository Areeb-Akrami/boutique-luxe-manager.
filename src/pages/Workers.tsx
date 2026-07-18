import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import {
  Plus,
  Trash2,
  Pencil,
  Users,
  Phone,
  DollarSign,
  ChevronDown,
  ChevronUp,
  Calendar,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

interface Worker {
  id: string;
  name: string;
  phone: string | null;
  base_salary: number;
  salary_type: "monthly" | "per_piece";
  rate_per_piece: number | null;
  is_active: boolean;
}

interface WorkHistory {
  id: string;
  bill_id: string;
  service_type: string;
  amount: number;
  quantity: number;
  unit_type: string;
  bill_number?: string;
  date?: string;
}

export default function Workers() {
  const { user } = useAuth();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [workHistoryMap, setWorkHistoryMap] = useState<Record<string, WorkHistory[]>>({});
  const [expandedWorker, setExpandedWorker] = useState<string | null>(null);

  const [formData, setFormData] = useState<Worker>({
    id: "",
    name: "",
    phone: "",
    base_salary: 0,
    salary_type: "monthly",
    rate_per_piece: null,
    is_active: true,
  });

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);

    try {
      // Fetch workers
      const { data: workersData, error: workersError } = await (supabase as any)
        .from("workers")
        .select("*")
        .eq("user_id", user.id)
        .order("name");

      if (workersError) throw workersError;

      if (workersData) {
        setWorkers(workersData || []);

        // Fetch work history for all workers
        const { data: servicesData, error: servicesError } = await (supabase as any)
          .from("services")
          .select("id, bill_id, service_type, amount, quantity, unit_type, worker_id, created_at")
          .in("worker_id", (workersData || []).map((w: any) => w.id))
          .order("created_at", { ascending: false });

        if (servicesError) throw servicesError;

        // Fetch bills to get bill numbers
        const billIds = [...new Set((servicesData || []).map((s) => s.bill_id).filter(Boolean))] as string[];
        const { data: billsData } = await supabase
          .from("bills")
          .select("id, bill_number, date")
          .in("id", billIds);

        // Create map of work history by worker
        const billMap = new Map(billsData?.map((b) => [b.id, b]) || []);
        const historyMap: Record<string, WorkHistory[]> = {};

        workersData.forEach((worker) => {
          historyMap[worker.id] = (servicesData || [])
            .filter((s) => s.worker_id === worker.id)
            .map((s) => {
              const bill = billMap.get(s.bill_id);
              return {
                id: s.id,
                bill_id: s.bill_id,
                service_type: s.service_type,
                amount: s.amount,
                quantity: s.quantity,
                unit_type: s.unit_type,
                bill_number: bill?.bill_number || "N/A",
                date: bill?.date || s.created_at,
              };
            });
        });

        setWorkHistoryMap(historyMap);
      }
    } catch (error) {
      console.error("Error loading data:", error);
      toast.error("Failed to load workers");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      id: "",
      name: "",
      phone: "",
      base_salary: 0,
      salary_type: "monthly",
      rate_per_piece: null,
      is_active: true,
    });
    setEditingId(null);
  };

  const openDialog = (worker?: Worker) => {
    if (worker) {
      setEditingId(worker.id);
      setFormData({ ...worker });
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    resetForm();
  };

  const saveWorker = async () => {
    if (!user || !formData.name.trim()) {
      toast.error("Worker name is required");
      return;
    }

    if (formData.salary_type === "per_piece" && (!formData.rate_per_piece || formData.rate_per_piece <= 0)) {
      toast.error("Please enter a valid per-piece rate.");
      return;
    }

    if (formData.salary_type === "monthly" && formData.base_salary <= 0) {
      toast.error("Please enter a valid monthly base salary.");
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        // Update existing worker
        const { error } = await (supabase as any)
          .from("workers")
          .update({
            name: formData.name,
            phone: formData.phone || null,
            base_salary: formData.base_salary,
            salary_type: formData.salary_type,
            rate_per_piece: formData.salary_type === "per_piece" ? formData.rate_per_piece : null,
            is_active: formData.is_active,
          })
          .eq("id", editingId)
          .eq("user_id", user.id);

        if (error) throw error;
        toast.success("Worker updated!");
      } else {
        // Create new worker
        const { error } = await (supabase as any)
          .from("workers")
          .insert({
            user_id: user.id,
            name: formData.name,
            phone: formData.phone || null,
            base_salary: formData.base_salary,
            salary_type: formData.salary_type,
            rate_per_piece: formData.salary_type === "per_piece" ? formData.rate_per_piece : null,
            is_active: formData.is_active,
          });

        if (error) throw error;
        toast.success("Worker added!");
      }

      loadData();
      closeDialog();
    } catch (error) {
      console.error("Error saving worker:", error);
      toast.error("Failed to save worker");
    } finally {
      setSaving(false);
    }
  };

  const deleteWorker = async (id: string) => {
    if (!user || !window.confirm("Delete this worker? Work history will remain in bills.")) return;

    try {
      const { error } = await (supabase as any)
        .from("workers")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;

      toast.success("Worker deleted!");
      loadData();
    } catch (error) {
      console.error("Error deleting worker:", error);
      toast.error("Failed to delete worker");
    }
  };

  const getUnitLabel = (unit: string): string => {
    const units: Record<string, string> = {
      pieces: "pcs",
      hours: "hrs",
      fixed: "fixed",
    };
    return units[unit] || unit;
  };

  const formatDate = (dateStr?: string): string => {
    if (!dateStr) return "N/A";
    try {
      return new Date(dateStr).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <MainLayout>
      <div className="min-h-screen bg-gradient-to-b from-black via-purple-950 to-black p-4 md:p-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-4xl font-bold text-gold-gradient mb-2">
                Workers
              </h1>
              <p className="text-muted-foreground">
                Manage workers and view their work history
              </p>
            </div>
            <Button
              onClick={() => openDialog()}
              className="bg-gold hover:bg-gold/90 text-black"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Worker
            </Button>
          </div>

          {/* Workers List */}
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="glass-card rounded-xl p-6 animate-pulse"
                >
                  <Skeleton className="h-8 mb-4" />
                  <Skeleton className="h-12" />
                </div>
              ))}
            </div>
          ) : workers.length === 0 ? (
            <div className="glass-card rounded-xl p-12 text-center">
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No workers added yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {workers.map((worker) => {
                const isExpanded = expandedWorker === worker.id;
                const workItems = workHistoryMap[worker.id] || [];

                return (
                  <div
                    key={worker.id}
                    className="glass-card rounded-xl border border-gold/20 hover:border-gold/40 transition-all overflow-hidden"
                  >
                    {/* Worker Header */}
                    <div
                      className="p-6 cursor-pointer hover:bg-gold/5 transition-colors"
                      onClick={() =>
                        setExpandedWorker(isExpanded ? null : worker.id)
                      }
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="text-xl font-bold text-gold">
                              {worker.name}
                            </h3>
                            {!worker.is_active && (
                              <span className="text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded">
                                Inactive
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                            {worker.phone && (
                              <div className="flex items-center gap-1">
                                <Phone className="w-4 h-4" />
                                {worker.phone}
                              </div>
                            )}
                            <div className="flex items-center gap-1">
                              <DollarSign className="w-4 h-4" />
                              {worker.salary_type === "monthly"
                                ? `Base: ${formatCurrency(worker.base_salary || 0)}/mo`
                                : `Rate: ${formatCurrency(worker.rate_per_piece || 0)}/pcs`}
                            </div>
                            <div className="flex items-center gap-1">
                              <Briefcase className="w-4 h-4" />
                              {worker.salary_type === "monthly" ? "Monthly" : "Per piece"}
                            </div>
                            <div className="flex items-center gap-1">
                              <Briefcase className="w-4 h-4" />
                              {workItems.length} work item{workItems.length !== 1 ? "s" : ""}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isExpanded ? (
                            <ChevronUp className="w-5 h-5 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-muted-foreground" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Expanded Work History */}
                    {isExpanded && (
                      <div className="border-t border-gold/10 bg-black/30 p-6 space-y-4">
                        {workItems.length === 0 ? (
                          <p className="text-muted-foreground text-sm">
                            No work history yet
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {/* Work Items */}
                            {workItems.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-3 p-2 rounded-lg bg-gold/5 border border-gold/10 hover:border-gold/30 transition-colors text-sm"
                              >
                                <div className="flex-1">
                                  <div className="text-white font-medium">{item.service_type}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {item.quantity} {getUnitLabel(item.unit_type)} • {formatDate(item.date)}
                                  </div>
                                </div>
                                <div className="text-right whitespace-nowrap">
                                  <div className="text-white font-semibold">{formatCurrency(item.amount)}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex gap-2 pt-3 border-t border-gold/10">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openDialog(worker)}
                            className="border-gold/30 hover:border-gold/50"
                          >
                            <Pencil className="w-4 h-4 mr-1" />
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteWorker(worker.id)}
                            className="border-red-500/30 hover:border-red-500/50 text-red-400"
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Add/Edit Worker Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-gold">
                {editingId ? "Edit Worker" : "Add New Worker"}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Worker Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g., Rajesh, Priya"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone || ""}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                  placeholder="+91 ..."
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="salaryType">Salary Type *</Label>
                <select
                  id="salaryType"
                  value={formData.salary_type}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      salary_type: e.target.value as "monthly" | "per_piece",
                    })
                  }
                  className="mt-1 block w-full rounded-md border border-muted-foreground bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:ring-gold"
                >
                  <option value="monthly">Monthly</option>
                  <option value="per_piece">Per Piece</option>
                </select>
              </div>

              {formData.salary_type === "monthly" && (
                <div>
                  <Label htmlFor="baseSalary">Base Salary (Monthly) *</Label>
                  <Input
                    id="baseSalary"
                    type="number"
                    value={formData.base_salary || 0}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        base_salary: parseFloat(e.target.value) || 0,
                      })
                    }
                    placeholder="10000"
                    className="mt-1"
                  />
                </div>
              )}

              {formData.salary_type === "per_piece" && (
                <div>
                  <Label htmlFor="ratePerPiece">Rate per Piece (₹) *</Label>
                  <Input
                    id="ratePerPiece"
                    type="number"
                    value={formData.rate_per_piece || 0}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        rate_per_piece: parseFloat(e.target.value) || 0,
                      })
                    }
                    placeholder="100"
                    className="mt-1"
                  />
                </div>
              )}

              <div className="flex items-center gap-2">
                <Input
                  type="checkbox"
                  id="isActive"
                  checked={formData.is_active}
                  onChange={(e) =>
                    setFormData({ ...formData, is_active: e.target.checked })
                  }
                  className="w-4 h-4"
                />
                <Label htmlFor="isActive" className="mb-0">
                  Active
                </Label>
              </div>

              <div className="flex gap-3 pt-4 border-t border-gold/10">
                <Button
                  variant="outline"
                  onClick={closeDialog}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={saveWorker}
                  disabled={saving}
                  className="flex-1 bg-gold hover:bg-gold/90 text-black"
                >
                  {saving ? "Saving..." : editingId ? "Update" : "Add Worker"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
