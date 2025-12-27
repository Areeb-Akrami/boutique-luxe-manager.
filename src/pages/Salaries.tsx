import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import { Plus, Search, Users, Calendar, Trash2, Pencil, ChevronLeft, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Salary {
  id: string;
  worker_name: string;
  amount: number;
  date: string;
  status: 'paid' | 'advance';
  notes: string | null;
}

interface Worker {
  id: string;
  name: string;
  phone: string | null;
}

export default function Salaries() {
  const { user } = useAuth();
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [formData, setFormData] = useState({
    worker_name: "",
    amount: 0,
    status: "paid" as "paid" | "advance",
    date: new Date().toISOString().split("T")[0],
    notes: "",
  });

  useEffect(() => {
    if (user) {
      fetchSalaries();
      fetchWorkers();
    }
  }, [user]);

  const fetchWorkers = async () => {
    if (!user) return;
    const { data, error } = await (supabase as any)
      .from("workers")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true });

    if (!error && data) {
      setWorkers(data as any);
    }
  };

  const fetchSalaries = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("salaries")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false });

    if (error) {
      toast.error("Failed to load salaries");
    } else {
      setSalaries((data as any) || []);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setFormData({
      worker_name: "",
      amount: 0,
      status: "paid",
      date: new Date().toISOString().split("T")[0],
      notes: "",
    });
    setEditingId(null);
  };

  const openCreate = (workerName?: string) => {
    resetForm();
    if (workerName) {
      setFormData(prev => ({ ...prev, worker_name: workerName }));
    }
    setIsDialogOpen(true);
  };

  const openEdit = (salary: Salary) => {
    setFormData({
      worker_name: salary.worker_name,
      amount: salary.amount,
      status: salary.status || "paid",
      date: salary.date,
      notes: salary.notes || "",
    });
    setEditingId(salary.id);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!user) return;
    if (!formData.worker_name.trim()) {
      toast.error("Worker name is required");
      return;
    }
    if (formData.amount <= 0) {
      toast.error("Amount must be greater than 0");
      return;
    }

    setSaving(true);

    try {
      // 1. Save Worker if new
      const workerExists = workers.some(w => w.name.toLowerCase() === formData.worker_name.trim().toLowerCase());
      if (!workerExists) {
        await (supabase as any).from("workers").insert({
          user_id: user.id,
          name: formData.worker_name.trim(),
        });
        fetchWorkers();
      }

      if (editingId) {
        const { error } = await supabase
          .from("salaries")
          .update({
            worker_name: formData.worker_name.trim(),
            amount: formData.amount,
            status: formData.status,
            date: formData.date,
            notes: formData.notes.trim() || null,
          })
          .eq("id", editingId);

        if (error) throw error;
        toast.success("Salary updated!");
      } else {
        const { error } = await supabase.from("salaries").insert({
          user_id: user.id,
          worker_name: formData.worker_name.trim(),
          amount: formData.amount,
          status: formData.status,
          date: formData.date,
          notes: formData.notes.trim() || null,
        });

        if (error) throw error;
        toast.success("Salary entry added!");
      }

      setIsDialogOpen(false);
      resetForm();
      fetchSalaries();
    } catch (error: any) {
      toast.error(error.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("salaries").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete");
    } else {
      toast.success("Entry deleted");
      fetchSalaries();
    }
  };

  const filteredSalaries = salaries.filter((s) => {
    const matchesSearch = s.worker_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesWorker = selectedWorker ? s.worker_name === selectedWorker : true;
    return matchesSearch && matchesWorker;
  });

  const workerTotals = salaries.reduce((acc, s) => {
    if (!acc[s.worker_name]) {
      acc[s.worker_name] = { paid: 0, advance: 0 };
    }
    if (s.status === 'advance') {
      acc[s.worker_name].advance += s.amount;
    } else {
      acc[s.worker_name].paid += s.amount;
    }
    return acc;
  }, {} as Record<string, { paid: number, advance: number }>);

  const totalPaid = salaries.filter(s => s.status !== 'advance').reduce((sum, s) => sum + s.amount, 0);
  const totalAdvance = salaries.filter(s => s.status === 'advance').reduce((sum, s) => sum + s.amount, 0);

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="animate-fade-up">
            <div className="flex items-center gap-3 mb-1">
              {selectedWorker && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-gold hover:bg-gold/10"
                  onClick={() => setSelectedWorker(null)}
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>
              )}
              <h1 className="text-3xl font-bold text-foreground">
                {selectedWorker ? `${selectedWorker}'s History` : "Worker Salaries"}
              </h1>
            </div>
            <p className="text-muted-foreground">
              {selectedWorker
                ? `Detailed payment ledger for ${selectedWorker}`
                : "Track worker payments and ledger"}
            </p>
          </div>

          <Button
            variant="gold"
            size="lg"
            className="animate-fade-up"
            onClick={() => openCreate(selectedWorker || undefined)}
          >
            <Plus className="w-5 h-5" />
            Add Payment
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="glass-card rounded-xl p-6 animate-fade-up">
            <p className="text-muted-foreground text-sm mb-1">Total Workers</p>
            <p className="text-2xl font-bold text-foreground">{Object.keys(workerTotals).length}</p>
          </div>
          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.1s" }}>
            <p className="text-muted-foreground text-sm mb-1">Total Entries</p>
            <p className="text-2xl font-bold text-foreground">{salaries.length}</p>
          </div>
          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.2s" }}>
            <p className="text-muted-foreground text-sm mb-1">Total Paid</p>
            <p className="text-2xl font-bold text-emerald-400">{formatCurrency(totalPaid)}</p>
          </div>
          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.3s" }}>
            <p className="text-muted-foreground text-sm mb-1">
              {selectedWorker ? "Worker Balance" : "Total Advance"}
            </p>
            <p className={cn(
              "text-2xl font-bold",
              selectedWorker ? "text-gold-gradient" : "text-amber-400"
            )}>
              {selectedWorker
                ? formatCurrency(workerTotals[selectedWorker]?.paid || 0)
                : formatCurrency(totalAdvance)
              }
            </p>
          </div>
        </div>

        {/* Worker Summary Cards - Only show in main view */}
        {!selectedWorker && Object.keys(workerTotals).length > 0 && (
          <div className="space-y-4 animate-fade-up">
            <h3 className="text-xl font-bold text-gold-gradient px-1">Workers Summary</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(workerTotals).map(([name, totals], index) => (
                <button
                  key={name}
                  onClick={() => setSelectedWorker(name)}
                  className="glass-card rounded-xl p-5 text-left hover:border-gold/30 transition-all duration-300 group"
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-10 h-10 rounded-xl bg-gold/10 flex items-center justify-center text-gold">
                      <Users className="w-5 h-5" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-gold opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
                  </div>
                  <h4 className="font-bold text-lg text-foreground mb-3">{name}</h4>
                  <div className="flex justify-between text-sm">
                    <div>
                      <p className="text-muted-foreground mb-0.5">Paid</p>
                      <p className="font-semibold text-emerald-400">{formatCurrency(totals.paid)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-muted-foreground mb-0.5">Advance</p>
                      <p className="font-semibold text-amber-400">{formatCurrency(totals.advance)}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="glass-card rounded-xl p-4 animate-fade-up">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              placeholder={selectedWorker ? `Search ${selectedWorker}'s history...` : "Search by worker name..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12"
            />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 animate-fade-up">
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 p-4 bg-secondary/30 rounded-xl">
                  <Skeleton className="w-12 h-12 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredSalaries.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <p className="text-xl text-foreground mb-2">
                {selectedWorker ? `No history for ${selectedWorker}` : "No salary records"}
              </p>
              <p className="text-muted-foreground mb-6">
                {selectedWorker ? "Add a payment to start the ledger" : "Add your first worker payment"}
              </p>
              <Button variant="gold" onClick={() => openCreate(selectedWorker || undefined)}>
                <Plus className="w-4 h-4" />
                Add Payment
              </Button>
            </div>
          ) : (
            <Accordion type="single" collapsible className="space-y-3 border-none">
              {Object.entries(workerTotals).map(([workerName, totals], index) => {
                const workerSalaries = filteredSalaries.filter(s => s.worker_name === workerName);
                if (workerSalaries.length === 0) return null;

                return (
                  <AccordionItem
                    key={workerName}
                    value={workerName}
                    className="border-none glass-card rounded-xl overflow-hidden animate-fade-up opacity-0"
                    style={{ animationDelay: `${index * 0.05}s`, animationFillMode: "forwards" }}
                  >
                    <AccordionTrigger className="px-4 py-4 hover:no-underline hover:bg-secondary/30 transition-all [&>svg]:text-gold">
                      <div className="flex flex-1 items-center gap-4 text-left">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400">
                          <Users className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-foreground">{workerName}</h4>
                            <span className="text-[10px] bg-secondary px-2 py-0.5 rounded-full text-muted-foreground uppercase font-bold">
                              {workerSalaries.length} records
                            </span>
                          </div>
                          <div className="flex gap-3 text-xs mt-1">
                            <span className="text-emerald-400">Paid: {formatCurrency(totals.paid)}</span>
                            <span className="text-amber-400">Adv: {formatCurrency(totals.advance)}</span>
                          </div>
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-4">
                      <div className="space-y-2 pt-2 border-t border-gold/10">
                        {workerSalaries.map((salary) => (
                          <div
                            key={salary.id}
                            className="flex items-center gap-4 p-3 bg-secondary/20 rounded-lg group hover:bg-secondary/40 transition-all"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className={cn(
                                  "text-[10px] uppercase font-bold px-2 py-0.5 rounded-md border",
                                  salary.status === 'advance'
                                    ? "bg-amber-400/10 text-amber-400 border-amber-400/20"
                                    : "bg-emerald-400/10 text-emerald-400 border-emerald-400/20"
                                )}>
                                  {salary.status}
                                </span>
                                <span className="text-sm text-foreground font-medium">
                                  {formatCurrency(salary.amount)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-1">
                                <Calendar className="w-3 h-3" />
                                {formatDate(salary.date)}
                                {salary.notes && <span>• {salary.notes}</span>}
                              </div>
                            </div>

                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-gold"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEdit(salary);
                                }}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:bg-destructive/10"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDelete(salary.id);
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          )}
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="glass-card max-w-md border-gold/20">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gold-gradient">
              {editingId ? "Edit Salary Payment" : "Add Salary Payment"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Worker Name *</Label>
              <Select
                value={formData.worker_name}
                onValueChange={(val) => setFormData({ ...formData, worker_name: val })}
              >
                <SelectTrigger className="w-full bg-background border-gold/20">
                  <SelectValue placeholder="Select or type a worker" />
                </SelectTrigger>
                <SelectContent className="bg-background border-gold/20">
                  <div className="px-2 py-2">
                    <Input
                      placeholder="Type new worker name..."
                      className="h-8 mb-2"
                      value={formData.worker_name}
                      onChange={(e) => setFormData({ ...formData, worker_name: e.target.value })}
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                  </div>
                  {workers.map((w) => (
                    <SelectItem key={w.id} value={w.name}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Payment Type</Label>
              <div className="flex gap-2">
                <Button
                  variant={formData.status === 'paid' ? 'gold' : 'outline'}
                  className="flex-1"
                  onClick={() => setFormData({ ...formData, status: 'paid' })}
                >
                  Paid
                </Button>
                <Button
                  variant={formData.status === 'advance' ? 'gold' : 'outline'}
                  className="flex-1"
                  onClick={() => setFormData({ ...formData, status: 'advance' })}
                >
                  Advance
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Amount *</Label>
                <Input
                  type="number"
                  placeholder="₹0"
                  value={formData.amount || ""}
                  onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                placeholder="Optional notes..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>

            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="gold" className="flex-1" onClick={handleSave} disabled={saving}>
                {saving ? (
                  <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                ) : editingId ? (
                  "Update"
                ) : (
                  "Add Payment"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
