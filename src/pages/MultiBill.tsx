import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency, generateBillNumber } from "@/lib/utils";
import { FileStack, Plus, Trash2, Save, Check } from "lucide-react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BillRow {
  id: number;
  customer_name: string;
  customer_phone: string;
  service_type: string;
  amount: number;
  status: string;
  saved: boolean;
}

const SERVICE_TYPES = [
  "Stitching",
  "Dupatta",
  "Handwork",
  "Embroidery",
  "Hanging",
  "Fabric",
  "Alteration",
  "Other"
];

export default function MultiBill() {
  const { user } = useAuth();
  const [rows, setRows] = useState<BillRow[]>(
    Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      customer_name: "",
      customer_phone: "",
      service_type: "Stitching",
      amount: 0,
      status: "unpaid",
      saved: false,
    }))
  );
  const [saving, setSaving] = useState(false);

  const updateRow = (id: number, field: keyof BillRow, value: string | number) => {
    setRows(rows.map((row) => 
      row.id === id ? { ...row, [field]: value, saved: false } : row
    ));
  };

  const addMoreRows = () => {
    const nextId = Math.max(...rows.map((r) => r.id)) + 1;
    setRows([
      ...rows,
      ...Array.from({ length: 5 }, (_, i) => ({
        id: nextId + i,
        customer_name: "",
        customer_phone: "",
        service_type: "Stitching" as string,
        amount: 0,
        status: "unpaid",
        saved: false,
      })),
    ]);
  };

  const removeRow = (id: number) => {
    if (rows.length > 1) {
      setRows(rows.filter((row) => row.id !== id));
    }
  };

  const saveAllBills = async () => {
    if (!user) return;

    const validRows = rows.filter((row) => row.customer_name.trim() && row.amount > 0 && !row.saved);
    
    if (validRows.length === 0) {
      toast.error("No valid bills to save");
      return;
    }

    setSaving(true);

    try {
      for (const row of validRows) {
        const billNumber = generateBillNumber();
        
        // Create bill
        const { data: billData, error: billError } = await supabase
          .from("bills")
          .insert({
            user_id: user.id,
            bill_number: billNumber,
            customer_name: row.customer_name.trim(),
            customer_phone: row.customer_phone.trim() || null,
            date: new Date().toISOString().split("T")[0],
            status: row.status,
            payment_mode: "cash",
            total_amount: row.amount,
          })
          .select()
          .single();

        if (billError) throw billError;

        // Create service
        await supabase.from("services").insert({
          user_id: user.id,
          bill_id: billData.id,
          service_type: row.service_type,
          amount: row.amount,
        });

        // Mark row as saved
        setRows((prev) =>
          prev.map((r) => (r.id === row.id ? { ...r, saved: true } : r))
        );
      }

      toast.success(`${validRows.length} bills saved successfully!`);
    } catch (error: any) {
      toast.error(error.message || "Failed to save bills");
    } finally {
      setSaving(false);
    }
  };

  const totalAmount = rows
    .filter((r) => !r.saved)
    .reduce((sum, row) => sum + (row.amount || 0), 0);

  const savedCount = rows.filter((r) => r.saved).length;
  const pendingCount = rows.filter((r) => r.customer_name && r.amount > 0 && !r.saved).length;

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="animate-fade-up">
            <h1 className="text-3xl font-bold text-foreground mb-1">Batch Billing</h1>
            <p className="text-muted-foreground">Create multiple bills at once for high-speed entry</p>
          </div>

          <div className="flex gap-3 animate-fade-up">
            <Button variant="outline" onClick={addMoreRows}>
              <Plus className="w-4 h-4" />
              Add 5 More
            </Button>
            <Button variant="gold" size="lg" onClick={saveAllBills} disabled={saving || pendingCount === 0}>
              {saving ? (
                <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  Save All ({pendingCount})
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-card rounded-xl p-4 animate-fade-up">
            <p className="text-muted-foreground text-sm">Pending Bills</p>
            <p className="text-2xl font-bold text-foreground">{pendingCount}</p>
          </div>
          <div className="glass-card rounded-xl p-4 animate-fade-up" style={{ animationDelay: "0.1s" }}>
            <p className="text-muted-foreground text-sm">Saved Bills</p>
            <p className="text-2xl font-bold text-green-500">{savedCount}</p>
          </div>
          <div className="glass-card rounded-xl p-4 animate-fade-up" style={{ animationDelay: "0.2s" }}>
            <p className="text-muted-foreground text-sm">Pending Total</p>
            <p className="text-2xl font-bold text-gold-gradient">{formatCurrency(totalAmount)}</p>
          </div>
        </div>

        {/* Batch Entry Table */}
        <div className="glass-card rounded-2xl p-6 animate-fade-up overflow-x-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-lg bg-gold/20 flex items-center justify-center text-gold">
              <FileStack className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">Quick Entry Form</h2>
          </div>

          <div className="min-w-[800px]">
            {/* Header */}
            <div className="grid grid-cols-[40px_1fr_150px_150px_120px_100px_50px] gap-3 mb-3 px-2">
              <span className="text-xs text-muted-foreground font-medium">#</span>
              <span className="text-xs text-muted-foreground font-medium">Customer Name</span>
              <span className="text-xs text-muted-foreground font-medium">Phone</span>
              <span className="text-xs text-muted-foreground font-medium">Service</span>
              <span className="text-xs text-muted-foreground font-medium">Amount</span>
              <span className="text-xs text-muted-foreground font-medium">Status</span>
              <span></span>
            </div>

            {/* Rows */}
            <div className="space-y-2">
              {rows.map((row, index) => (
                <div
                  key={row.id}
                  className={`grid grid-cols-[40px_1fr_150px_150px_120px_100px_50px] gap-3 p-2 rounded-lg transition-all ${
                    row.saved 
                      ? "bg-green-500/10 border border-green-500/20" 
                      : "bg-secondary/30 hover:bg-secondary/50"
                  }`}
                  style={{ animationDelay: `${index * 0.02}s` }}
                >
                  <div className="flex items-center justify-center text-muted-foreground text-sm">
                    {row.saved ? (
                      <Check className="w-4 h-4 text-green-500" />
                    ) : (
                      row.id
                    )}
                  </div>
                  <Input
                    placeholder="Customer name"
                    value={row.customer_name}
                    onChange={(e) => updateRow(row.id, "customer_name", e.target.value)}
                    disabled={row.saved}
                    className="h-9"
                  />
                  <Input
                    placeholder="Phone"
                    value={row.customer_phone}
                    onChange={(e) => updateRow(row.id, "customer_phone", e.target.value)}
                    disabled={row.saved}
                    className="h-9"
                  />
                  <Select
                    value={row.service_type}
                    onValueChange={(value) => updateRow(row.id, "service_type", value)}
                    disabled={row.saved}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SERVICE_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    placeholder="₹0"
                    value={row.amount || ""}
                    onChange={(e) => updateRow(row.id, "amount", Number(e.target.value))}
                    disabled={row.saved}
                    className="h-9"
                  />
                  <Select
                    value={row.status}
                    onValueChange={(value) => updateRow(row.id, "status", value)}
                    disabled={row.saved}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unpaid">Unpaid</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="advance">Advance</SelectItem>
                    </SelectContent>
                  </Select>
                  {!row.saved && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-destructive hover:bg-destructive/10"
                      onClick={() => removeRow(row.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
