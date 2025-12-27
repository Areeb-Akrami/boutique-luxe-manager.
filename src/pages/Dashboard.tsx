import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { KPICard } from "@/components/dashboard/KPICard";
import { RecentBills } from "@/components/dashboard/RecentBills";
import { 
  IndianRupee, 
  Clock, 
  TrendingUp, 
  Wallet,
  Plus,
  Shirt,
  Users,
  Receipt
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface DashboardStats {
  totalRevenue: number;
  pendingAmount: number;
  totalExpenses: number;
  netProfit: number;
  billCount: number;
  dupattatCount: number;
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    totalRevenue: 0,
    pendingAmount: 0,
    totalExpenses: 0,
    netProfit: 0,
    billCount: 0,
    dupattatCount: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchStats = async () => {
      // Fetch bills
      const { data: bills } = await supabase
        .from("bills")
        .select("total_amount, status, advance_amount")
        .eq("user_id", user.id);

      // Fetch expenses
      const { data: expenses } = await supabase
        .from("expenses")
        .select("amount")
        .eq("user_id", user.id);

      // Fetch salaries
      const { data: salaries } = await supabase
        .from("salaries")
        .select("amount")
        .eq("user_id", user.id);

      // Fetch dupattas
      const { data: dupattas } = await supabase
        .from("dupattas")
        .select("id")
        .eq("user_id", user.id);

      if (bills) {
        const totalRevenue = bills
          .filter((b) => b.status === "paid")
          .reduce((sum, b) => sum + (b.total_amount || 0), 0);

        const advanceReceived = bills
          .filter((b) => b.status === "advance")
          .reduce((sum, b) => sum + (b.advance_amount || 0), 0);

        const pendingAmount = bills
          .filter((b) => b.status === "unpaid" || b.status === "advance")
          .reduce((sum, b) => {
            if (b.status === "advance") {
              return sum + ((b.total_amount || 0) - (b.advance_amount || 0));
            }
            return sum + (b.total_amount || 0);
          }, 0);

        const totalExpenses = (expenses?.reduce((sum, e) => sum + (e.amount || 0), 0) || 0) +
          (salaries?.reduce((sum, s) => sum + (s.amount || 0), 0) || 0);

        setStats({
          totalRevenue: totalRevenue + advanceReceived,
          pendingAmount,
          totalExpenses,
          netProfit: totalRevenue + advanceReceived - totalExpenses,
          billCount: bills.length,
          dupattatCount: dupattas?.length || 0,
        });
      }

      setLoading(false);
    };

    fetchStats();
  }, [user]);

  const quickActions = [
    { icon: Receipt, label: "New Bill", path: "/bills", color: "text-gold" },
    { icon: Shirt, label: "Track Dupatta", path: "/dupattas", color: "text-purple-400" },
    { icon: Users, label: "Add Salary", path: "/salaries", color: "text-blue-400" },
    { icon: Wallet, label: "Add Expense", path: "/expenses", color: "text-red-400" },
  ];

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="animate-fade-up">
            <h1 className="text-3xl font-bold text-foreground mb-1">
              Welcome back, <span className="text-gold-gradient">Manager</span>
            </h1>
            <p className="text-muted-foreground">
              Here's what's happening with your boutique today.
            </p>
          </div>

          <Button 
            variant="gold" 
            size="lg" 
            className="animate-fade-up"
            onClick={() => navigate("/bills")}
          >
            <Plus className="w-5 h-5" />
            Create New Bill
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KPICard
            title="Total Revenue"
            value={stats.totalRevenue}
            icon={<IndianRupee className="w-6 h-6" />}
            variant="success"
            delay={1}
          />
          <KPICard
            title="Pending Amount"
            value={stats.pendingAmount}
            icon={<Clock className="w-6 h-6" />}
            variant="warning"
            delay={2}
          />
          <KPICard
            title="Total Expenses"
            value={stats.totalExpenses}
            icon={<Wallet className="w-6 h-6" />}
            variant="danger"
            delay={3}
          />
          <KPICard
            title="Net Profit"
            value={stats.netProfit}
            icon={<TrendingUp className="w-6 h-6" />}
            variant={stats.netProfit >= 0 ? "success" : "danger"}
            delay={4}
          />
        </div>

        {/* Quick Actions */}
        <div className="glass-card rounded-2xl p-6 animate-fade-up" style={{ animationDelay: "0.3s" }}>
          <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {quickActions.map((action, index) => (
              <button
                key={action.path}
                onClick={() => navigate(action.path)}
                className="flex flex-col items-center gap-3 p-6 bg-secondary/30 rounded-xl hover:bg-secondary/50 transition-all duration-300 group"
                style={{ animationDelay: `${(index + 5) * 0.1}s` }}
              >
                <div className={`w-12 h-12 rounded-xl bg-secondary flex items-center justify-center ${action.color} group-hover:scale-110 transition-transform`}>
                  <action.icon className="w-6 h-6" />
                </div>
                <span className="text-sm font-medium text-foreground">{action.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Recent Bills */}
        <RecentBills />

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-card rounded-2xl p-6 animate-fade-up" style={{ animationDelay: "0.4s" }}>
            <h3 className="text-lg font-semibold text-foreground mb-4">Bills Overview</h3>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-3xl font-bold text-gold-gradient">{stats.billCount}</p>
                <p className="text-muted-foreground">Total Bills</p>
              </div>
              <div className="w-16 h-16 rounded-full bg-gold/20 flex items-center justify-center">
                <Receipt className="w-8 h-8 text-gold" />
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-6 animate-fade-up" style={{ animationDelay: "0.5s" }}>
            <h3 className="text-lg font-semibold text-foreground mb-4">Dupatta Orders</h3>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-3xl font-bold text-gold-gradient">{stats.dupattatCount}</p>
                <p className="text-muted-foreground">Total Orders</p>
              </div>
              <div className="w-16 h-16 rounded-full bg-purple-500/20 flex items-center justify-center">
                <Shirt className="w-8 h-8 text-purple-400" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
