import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import { Receipt, User, Phone, Calendar, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface Bill {
  id: string;
  bill_number: string;
  customer_name: string;
  customer_phone: string | null;
  date: string;
  status: string;
  total_amount: number;
}

export function RecentBills() {
  const { user } = useAuth();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchBills = async () => {
      const { data, error } = await supabase
        .from("bills")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (!error && data) {
        setBills(data);
      }
      setLoading(false);
    };

    fetchBills();
  }, [user]);

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      paid: "badge-paid",
      unpaid: "badge-unpaid",
      advance: "badge-advance",
    };
    return badges[status] || "badge-unpaid";
  };

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-foreground">Recent Bills</h2>
        </div>
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-4 p-4 bg-secondary/30 rounded-xl">
              <Skeleton className="w-12 h-12 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-6 w-20" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-6 animate-fade-up">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-foreground">Recent Bills</h2>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-gold">
          View All
        </Button>
      </div>

      {bills.length === 0 ? (
        <div className="text-center py-12">
          <Receipt className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">No bills yet</p>
          <p className="text-sm text-muted-foreground/60">Create your first bill to get started</p>
        </div>
      ) : (
        <div className="space-y-3">
          {bills.map((bill, index) => (
            <div
              key={bill.id}
              className={cn(
                "flex items-center gap-4 p-4 bg-secondary/30 rounded-xl hover:bg-secondary/50 transition-all duration-300 cursor-pointer group animate-fade-up opacity-0"
              )}
              style={{ animationDelay: `${index * 0.1}s`, animationFillMode: "forwards" }}
            >
              <div className="w-12 h-12 rounded-xl bg-gold/20 flex items-center justify-center text-gold">
                <Receipt className="w-5 h-5" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-foreground">{bill.bill_number}</span>
                  <span className={getStatusBadge(bill.status)}>
                    {bill.status.charAt(0).toUpperCase() + bill.status.slice(1)}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <User className="w-3 h-3" />
                    {bill.customer_name}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatDate(bill.date)}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <p className="font-semibold text-foreground">{formatCurrency(bill.total_amount)}</p>
              </div>

              <Button
                variant="ghost"
                size="icon"
                className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-gold"
              >
                <Eye className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
