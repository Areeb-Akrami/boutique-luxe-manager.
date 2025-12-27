import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Plus, Search, Wallet, Calendar, Trash2, Pencil } from "lucide-react";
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

interface Expense {
  id: string;
  description: string;
  category: string | null;
  amount: number;
  date: string;
}

const EXPENSE_CATEGORIES = [
  "Dying Expense",
  "Rent",
  "Utilities",
  "Supplies",
  "Transport",
  "Marketing",
  "Equipment",
  "Maintenance",
  "Food",
  "Miscellaneous"
];

export default function Expenses() {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    description: "",
    category: "Miscellaneous",
    amount: 0,
    date: new Date().toISOString().split("T")[0],
  });

  useEffect(() => {
    if (user) fetchExpenses();
  }, [user]);

  const fetchExpenses = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false });

    if (error) {
      toast.error("Failed to load expenses");
    } else {
      setExpenses(data || []);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setFormData({
      description: "",
      category: "Miscellaneous",
      amount: 0,
      date: new Date().toISOString().split("T")[0],
    });
    setEditingId(null);
  };

  const openCreate = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const openEdit = (expense: Expense) => {
    setFormData({
      description: expense.description,
      category: expense.category || "Miscellaneous",
      amount: expense.amount,
      date: expense.date,
    });
    setEditingId(expense.id);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!user) return;
    if (!formData.description.trim()) {
      toast.error("Description is required");
      return;
    }
    if (formData.amount <= 0) {
      toast.error("Amount must be greater than 0");
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        const { error } = await supabase
          .from("expenses")
          .update({
            description: formData.description.trim(),
            category: formData.category,
            amount: formData.amount,
            date: formData.date,
          })
          .eq("id", editingId);

        if (error) throw error;
        toast.success("Expense updated!");
      } else {
        const { error } = await supabase.from("expenses").insert({
          user_id: user.id,
          description: formData.description.trim(),
          category: formData.category,
          amount: formData.amount,
          date: formData.date,
        });

        if (error) throw error;
        toast.success("Expense added!");
      }

      setIsDialogOpen(false);
      resetForm();
      fetchExpenses();
    } catch (error: any) {
      toast.error(error.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete");
    } else {
      toast.success("Expense deleted");
      fetchExpenses();
    }
  };

  const filteredExpenses = expenses.filter((e) =>
    e.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (e.category && e.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const categoryTotals = expenses.reduce((acc, e) => {
    const cat = e.category || "Miscellaneous";
    acc[cat] = (acc[cat] || 0) + e.amount;
    return acc;
  }, {} as Record<string, number>);

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      Rent: "bg-purple-500/20 text-purple-400",
      Utilities: "bg-blue-500/20 text-blue-400",
      Supplies: "bg-green-500/20 text-green-400",
      Transport: "bg-yellow-500/20 text-yellow-400",
      Marketing: "bg-pink-500/20 text-pink-400",
      Equipment: "bg-orange-500/20 text-orange-400",
      Maintenance: "bg-teal-500/20 text-teal-400",
      Food: "bg-red-500/20 text-red-400",
      Miscellaneous: "bg-gray-500/20 text-gray-400",
    };
    return colors[category] || colors.Miscellaneous;
  };

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="animate-fade-up">
            <h1 className="text-3xl font-bold text-foreground mb-1">Expenses</h1>
            <p className="text-muted-foreground">Track your business expenses</p>
          </div>

          <Button variant="gold" size="lg" className="animate-fade-up" onClick={openCreate}>
            <Plus className="w-5 h-5" />
            Add Expense
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="glass-card rounded-xl p-6 animate-fade-up">
            <p className="text-muted-foreground text-sm mb-1">Total Expenses</p>
            <p className="text-2xl font-bold text-gold-gradient">{formatCurrency(totalExpenses)}</p>
          </div>
          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.1s" }}>
            <p className="text-muted-foreground text-sm mb-1">Categories Used</p>
            <p className="text-2xl font-bold text-foreground">{Object.keys(categoryTotals).length}</p>
          </div>
        </div>

        <div className="glass-card rounded-xl p-4 animate-fade-up">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              placeholder="Search expenses..."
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
          ) : filteredExpenses.length === 0 ? (
            <div className="text-center py-12">
              <Wallet className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <p className="text-xl text-foreground mb-2">No expenses recorded</p>
              <p className="text-muted-foreground mb-6">Start tracking your expenses</p>
              <Button variant="gold" onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Add Expense
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredExpenses.map((expense, index) => (
                <div
                  key={expense.id}
                  className="flex items-center gap-4 p-4 bg-secondary/30 rounded-xl hover:bg-secondary/50 transition-all duration-300 group animate-fade-up opacity-0"
                  style={{ animationDelay: `${index * 0.05}s`, animationFillMode: "forwards" }}
                >
                  <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center text-red-400">
                    <Wallet className="w-5 h-5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-foreground">{expense.description}</p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="w-3 h-3" />
                      {formatDate(expense.date)}
                    </div>
                  </div>

                  {expense.category && (
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getCategoryColor(expense.category)}`}>
                      {expense.category}
                    </span>
                  )}

                  <p className="font-semibold text-foreground">{formatCurrency(expense.amount)}</p>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-gold"
                    onClick={() => openEdit(expense)}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(expense.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="glass-card max-w-md border-gold/20">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gold-gradient">
              {editingId ? "Edit Expense" : "Add Expense"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Description *</Label>
              <Input
                placeholder="What was this expense for?"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Category</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData({ ...formData, category: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                  "Add Expense"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
