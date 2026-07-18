import { useEffect, useState, useCallback } from "react";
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
  Receipt,
  Scissors,
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";

interface DashboardStats {
  totalRevenue: number;
  pendingAmount: number;
  totalExpenses: number;
  netProfit: number;
  billCount: number;
  dupattatCount: number;
}

interface ProductionStats {
  todayWork: number;
  readyForPickup: number;
  overdue: number;
  completedToday: number;
}

interface MasterWorkload {
  name: string;
  pending: number;
}

const today = new Date().toISOString().split("T")[0];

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
  const [production, setProduction] = useState<ProductionStats>({
    todayWork: 0,
    readyForPickup: 0,
    overdue: 0,
    completedToday: 0,
  });
  const [masterWorkload, setMasterWorkload] = useState<MasterWorkload[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    if (!user) return;

    const [
      { data: bills },
      { data: expenses },
      { data: salaries },
      { data: dupattas },
    ] = await Promise.all([
      supabase.from("bills").select("total_amount, status, advance_amount, stitching_status, given_to_customer, delivery_date, delivered_date, master_id").eq("user_id", user.id),
      supabase.from("expenses").select("amount").eq("user_id", user.id),
      supabase.from("salaries").select("amount").eq("user_id", user.id),
      supabase.from("dupattas").select("id").eq("user_id", user.id),
    ]);

    if (bills) {
      const totalRevenue = bills.filter((b) => b.status === "paid").reduce((s, b) => s + (b.total_amount || 0), 0);
      const advanceReceived = bills.filter((b) => b.status === "advance").reduce((s, b) => s + (b.advance_amount || 0), 0);
      const pendingAmount = bills
        .filter((b) => b.status === "unpaid" || b.status === "advance")
        .reduce((s, b) => {
          if (b.status === "advance") return s + ((b.total_amount || 0) - (b.advance_amount || 0));
          return s + (b.total_amount || 0);
        }, 0);
      const totalExpenses =
        (expenses?.reduce((s, e) => s + (e.amount || 0), 0) || 0) +
        (salaries?.reduce((s, sv) => s + (sv.amount || 0), 0) || 0);

      setStats({
        totalRevenue: totalRevenue + advanceReceived,
        pendingAmount,
        totalExpenses,
        netProfit: totalRevenue + advanceReceived - totalExpenses,
        billCount: bills.length,
        dupattatCount: dupattas?.length || 0,
      });

      // Production stats
      const todayWork = bills.filter(
        (b) => b.delivery_date === today && b.stitching_status !== "Ready" && !b.given_to_customer
      ).length;
      const readyForPickup = bills.filter(
        (b) => b.stitching_status === "Ready" && !b.given_to_customer
      ).length;
      const overdue = bills.filter(
        (b) => b.delivery_date && b.delivery_date < today && b.stitching_status !== "Ready" && !b.given_to_customer
      ).length;
      const completedToday = bills.filter(
        (b) => b.given_to_customer && b.delivered_date && b.delivered_date.split("T")[0] === today
      ).length;

      setProduction({ todayWork, readyForPickup, overdue, completedToday });

      // Master workload
      const { data: masters } = await supabase.from("masters").select("id, name").eq("user_id", user.id);
      if (masters) {
        const wl: MasterWorkload[] = masters
          .map((m) => ({
            name: m.name,
            pending: bills.filter((b) => b.master_id === m.id && !b.given_to_customer).length,
          }))
          .filter((m) => m.pending > 0)
          .sort((a, b) => b.pending - a.pending);
        setMasterWorkload(wl);
      }
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    fetchStats();

    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "bills" }, fetchStats)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, fetchStats]);

  const quickMarkReady = async (billId: string) => {
    const { error } = await supabase
      .from("bills")
      .update({ stitching_status: "Ready", ready_date: new Date().toISOString() })
      .eq("id", billId);
    if (error) toast.error("Failed");
    else toast.success("Marked Ready!");
  };

  const quickActions = [
    { icon: Receipt, label: "New Bill", path: "/bills", color: "text-gold" },
    { icon: Scissors, label: "Masters", path: "/masters", color: "text-purple-400" },
    { icon: Shirt, label: "Track Dupatta", path: "/dupattas", color: "text-blue-400" },
    { icon: Wallet, label: "Add Expense", path: "/expenses", color: "text-red-400" },
  ];

  const productionCards = [
    {
      label: "Today's Work",
      value: production.todayWork,
      icon: <Clock className="w-5 h-5 text-yellow-400" />,
      color: "bg-yellow-500/10 border-yellow-500/20",
      textColor: "text-yellow-400",
      desc: "Due today, not ready",
      filter: "today",
    },
    {
      label: "Ready for Pickup",
      value: production.readyForPickup,
      icon: <PackageCheck className="w-5 h-5 text-blue-400" />,
      color: "bg-blue-500/10 border-blue-500/20",
      textColor: "text-blue-400",
      desc: "Waiting for customer",
      filter: "ready",
    },
    {
      label: "Overdue",
      value: production.overdue,
      icon: <AlertTriangle className="w-5 h-5 text-red-400" />,
      color: "bg-red-500/10 border-red-500/20",
      textColor: "text-red-400",
      desc: "Past delivery date",
      filter: "overdue",
    },
    {
      label: "Completed Today",
      value: production.completedToday,
      icon: <CheckCircle2 className="w-5 h-5 text-green-400" />,
      color: "bg-green-500/10 border-green-500/20",
      textColor: "text-green-400",
      desc: "Delivered today",
      filter: "delivered",
    },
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
            <p className="text-muted-foreground">Here's what's happening with your boutique today.</p>
          </div>
          <Button variant="gold" size="lg" className="animate-fade-up" onClick={() => navigate("/bills")}>
            <Plus className="w-5 h-5" /> Create New Bill
          </Button>
        </div>

        {/* Financial KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <KPICard title="Total Revenue" value={stats.totalRevenue} icon={<IndianRupee className="w-6 h-6" />} variant="success" delay={1} />
          <KPICard title="Pending Amount" value={stats.pendingAmount} icon={<Clock className="w-6 h-6" />} variant="warning" delay={2} />
          <KPICard title="Total Expenses" value={stats.totalExpenses} icon={<Wallet className="w-6 h-6" />} variant="danger" delay={3} />
          <KPICard title="Net Profit" value={stats.netProfit} icon={<TrendingUp className="w-6 h-6" />} variant={stats.netProfit >= 0 ? "success" : "danger"} delay={4} />
        </div>

        {/* Production Status */}
        <div className="animate-fade-up" style={{ animationDelay: "0.2s" }}>
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Scissors className="w-5 h-5 text-gold" />
            Production Status
            <span className="text-xs text-gold bg-gold/10 border border-gold/20 px-2 py-0.5 rounded-full ml-1">LIVE</span>
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {productionCards.map((card) => (
              <div
                key={card.label}
                className={`glass-card rounded-xl p-5 border ${card.color} cursor-pointer hover:scale-[1.02] transition-transform`}
                onClick={() => navigate(`/bills?filter=${card.filter}`)}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}>
                    {card.icon}
                  </div>
                  <span className={`text-3xl font-bold ${card.textColor}`}>{card.value}</span>
                </div>
                <p className="font-medium text-foreground text-sm">{card.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Master Workload + Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Master Workload */}
          <div className="glass-card rounded-2xl p-6 animate-fade-up" style={{ animationDelay: "0.3s" }}>
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <Scissors className="w-5 h-5 text-gold" />
              Master Workload
            </h2>
            {masterWorkload.length === 0 ? (
              <p className="text-muted-foreground text-sm py-4 text-center">
                No pending work assigned to masters
              </p>
            ) : (
              <div className="space-y-3">
                {masterWorkload.slice(0, 5).map((m) => (
                  <div key={m.name} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gold/20 flex items-center justify-center text-gold text-xs font-bold flex-shrink-0">
                      {m.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-foreground truncate">{m.name}</span>
                        <span className="text-sm font-bold text-gold ml-2">{m.pending}</span>
                      </div>
                      <div className="w-full bg-secondary rounded-full h-1.5">
                        <div
                          className="bg-gradient-to-r from-gold-dark to-gold h-1.5 rounded-full transition-all"
                          style={{ width: `${Math.min((m.pending / (masterWorkload[0]?.pending || 1)) * 100, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Button variant="outline" size="sm" className="mt-4 w-full" onClick={() => navigate("/masters")}>
              View All Masters
            </Button>
          </div>

          {/* Quick Actions */}
          <div className="glass-card rounded-2xl p-6 animate-fade-up" style={{ animationDelay: "0.35s" }}>
            <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-4">
              {quickActions.map((action) => (
                <button
                  key={action.path}
                  onClick={() => navigate(action.path)}
                  className="flex flex-col items-center gap-3 p-6 bg-secondary/30 rounded-xl hover:bg-secondary/50 transition-all duration-300 group"
                >
                  <div className={`w-12 h-12 rounded-xl bg-secondary flex items-center justify-center ${action.color} group-hover:scale-110 transition-transform`}>
                    <action.icon className="w-6 h-6" />
                  </div>
                  <span className="text-sm font-medium text-foreground">{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Bills */}
        <RecentBills />

        {/* Overview cards */}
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
