import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown,
  IndianRupee,
  Clock,
  Wallet,
  Calendar,
  Shirt,
  Palette
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";

type TimeRange = "today" | "week" | "month" | "all";

export default function Insights() {
  const { user } = useAuth();
  const [timeRange, setTimeRange] = useState<TimeRange>("month");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    revenue: 0,
    expenses: 0,
    pending: 0,
    profit: 0,
    billCount: 0,
    paidBills: 0,
    unpaidBills: 0,
    dupattaDyingRevenue: 0,
    dyingExpense: 0,
  });
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [expenseData, setExpenseData] = useState<any[]>([]);

  useEffect(() => {
    if (user) fetchInsights();
  }, [user, timeRange]);

  const getDateFilter = () => {
    const now = new Date();
    switch (timeRange) {
      case "today":
        return now.toISOString().split("T")[0];
      case "week":
        const weekAgo = new Date(now.setDate(now.getDate() - 7));
        return weekAgo.toISOString().split("T")[0];
      case "month":
        const monthAgo = new Date(now.setMonth(now.getMonth() - 1));
        return monthAgo.toISOString().split("T")[0];
      default:
        return null;
    }
  };

  const fetchInsights = async () => {
    if (!user) return;
    setLoading(true);

    const dateFilter = getDateFilter();

    // Fetch bills
    let billsQuery = supabase
      .from("bills")
      .select("*")
      .eq("user_id", user.id);
    
    if (dateFilter) {
      billsQuery = billsQuery.gte("date", dateFilter);
    }
    
    const { data: bills } = await billsQuery;

    // Fetch expenses
    let expensesQuery = supabase
      .from("expenses")
      .select("*")
      .eq("user_id", user.id);
    
    if (dateFilter) {
      expensesQuery = expensesQuery.gte("date", dateFilter);
    }
    
    const { data: expenses } = await expensesQuery;

    // Fetch salaries
    let salariesQuery = supabase
      .from("salaries")
      .select("*")
      .eq("user_id", user.id);
    
    if (dateFilter) {
      salariesQuery = salariesQuery.gte("date", dateFilter);
    }
    
    const { data: salaries } = await salariesQuery;

    // Fetch dupattas (standalone dupatta dying orders)
    let dupattasQuery = supabase
      .from("dupattas")
      .select("*")
      .eq("user_id", user.id);
    
    if (dateFilter) {
      dupattasQuery = dupattasQuery.gte("order_date", dateFilter);
    }
    
    const { data: dupattas } = await dupattasQuery;

    // Fetch services (to get Dupatta Dying from bills)
    let servicesQuery = supabase
      .from("services")
      .select("*")
      .eq("user_id", user.id)
      .eq("service_type", "Dupatta Dying");
    
    const { data: dupattaServices } = await servicesQuery;

    if (bills) {
      const revenue = bills
        .filter((b) => b.status === "paid")
        .reduce((sum, b) => sum + (b.total_amount || 0), 0);

      const advanceReceived = bills
        .filter((b) => b.status === "advance")
        .reduce((sum, b) => sum + (b.advance_amount || 0), 0);

      const pending = bills
        .filter((b) => b.status === "unpaid" || b.status === "advance")
        .reduce((sum, b) => {
          if (b.status === "advance") {
            return sum + ((b.total_amount || 0) - (b.advance_amount || 0));
          }
          return sum + (b.total_amount || 0);
        }, 0);

      // Calculate Dying Expense separately (excluded from total expenses)
      const dyingExpenseTotal = expenses?.filter(e => e.category === "Dying Expense").reduce((sum, e) => sum + (e.amount || 0), 0) || 0;
      
      // Total expenses EXCLUDING dying expense
      const totalExpenses = 
        (expenses?.filter(e => e.category !== "Dying Expense").reduce((sum, e) => sum + (e.amount || 0), 0) || 0) +
        (salaries?.reduce((sum, s) => sum + (s.amount || 0), 0) || 0);

      // Calculate Dupatta Dying revenue from both sources
      const dupattaOrdersRevenue = dupattas?.filter(d => d.status === "completed").reduce((sum, d) => sum + (d.amount || 0), 0) || 0;
      const dupattaServicesRevenue = dupattaServices?.reduce((sum, s) => sum + (s.amount || 0), 0) || 0;
      const totalDupattaDyingRevenue = dupattaOrdersRevenue + dupattaServicesRevenue;

      setStats({
        revenue: revenue + advanceReceived,
        expenses: totalExpenses,
        pending,
        profit: revenue + advanceReceived - totalExpenses,
        billCount: bills.length,
        paidBills: bills.filter((b) => b.status === "paid").length,
        unpaidBills: bills.filter((b) => b.status === "unpaid" || b.status === "advance").length,
        dupattaDyingRevenue: totalDupattaDyingRevenue,
        dyingExpense: dyingExpenseTotal,
      });

      // Group revenue by date
      const revenueByDate: Record<string, number> = {};
      bills.forEach((b) => {
        const date = b.date;
        if (b.status === "paid") {
          revenueByDate[date] = (revenueByDate[date] || 0) + (b.total_amount || 0);
        }
      });

      setRevenueData(
        Object.entries(revenueByDate)
          .map(([date, amount]) => ({
            date: new Date(date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
            amount,
          }))
          .slice(-7)
      );
    }

    // Group expenses by category
    if (expenses) {
      const expensesByCategory: Record<string, number> = {};
      expenses.forEach((e) => {
        const cat = e.category || "Other";
        expensesByCategory[cat] = (expensesByCategory[cat] || 0) + (e.amount || 0);
      });

      setExpenseData(
        Object.entries(expensesByCategory).map(([name, value]) => ({
          name,
          value,
        }))
      );
    }

    setLoading(false);
  };

  const COLORS = ["#D4AF37", "#8B5CF6", "#3B82F6", "#10B981", "#F59E0B", "#EF4444"];

  const timeRanges: { value: TimeRange; label: string }[] = [
    { value: "today", label: "Today" },
    { value: "week", label: "This Week" },
    { value: "month", label: "This Month" },
    { value: "all", label: "All Time" },
  ];

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="animate-fade-up">
            <h1 className="text-3xl font-bold text-foreground mb-1">Luxe Insights</h1>
            <p className="text-muted-foreground">Your business analytics at a glance</p>
          </div>

          <div className="flex gap-2 animate-fade-up">
            {timeRanges.map((range) => (
              <Button
                key={range.value}
                variant={timeRange === range.value ? "gold" : "outline"}
                size="sm"
                onClick={() => setTimeRange(range.value)}
              >
                {range.label}
              </Button>
            ))}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card rounded-xl p-6 animate-fade-up">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center text-green-500">
                <IndianRupee className="w-5 h-5" />
              </div>
              <span className="text-sm text-muted-foreground">Net Revenue</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{formatCurrency(stats.revenue)}</p>
            <div className="flex items-center gap-1 text-green-500 text-sm mt-2">
              <TrendingUp className="w-4 h-4" />
              <span>Collected payments</span>
            </div>
          </div>

          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.1s" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center text-yellow-500">
                <Clock className="w-5 h-5" />
              </div>
              <span className="text-sm text-muted-foreground">Liabilities</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{formatCurrency(stats.pending)}</p>
            <div className="flex items-center gap-1 text-yellow-500 text-sm mt-2">
              <span>{stats.unpaidBills} pending bills</span>
            </div>
          </div>

          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.2s" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center text-red-500">
                <Wallet className="w-5 h-5" />
              </div>
              <span className="text-sm text-muted-foreground">Expenses</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{formatCurrency(stats.expenses)}</p>
            <div className="flex items-center gap-1 text-red-500 text-sm mt-2">
              <TrendingDown className="w-4 h-4" />
              <span>Total spent</span>
            </div>
          </div>

          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.3s" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${stats.profit >= 0 ? "bg-gold/20 text-gold" : "bg-red-500/20 text-red-500"}`}>
                <BarChart3 className="w-5 h-5" />
              </div>
              <span className="text-sm text-muted-foreground">Net Profit</span>
            </div>
            <p className="text-2xl font-bold text-gold-gradient">{formatCurrency(stats.profit)}</p>
            <div className={`flex items-center gap-1 text-sm mt-2 ${stats.profit >= 0 ? "text-green-500" : "text-red-500"}`}>
              {stats.profit >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              <span>{stats.profit >= 0 ? "Profitable" : "Loss"}</span>
            </div>
          </div>

          {/* Dupatta Dying Revenue Card */}
          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.35s" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-500">
                <Shirt className="w-5 h-5" />
              </div>
              <span className="text-sm text-muted-foreground">Dupatta Dying Revenue</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{formatCurrency(stats.dupattaDyingRevenue)}</p>
            <div className="flex items-center gap-1 text-purple-500 text-sm mt-2">
              <TrendingUp className="w-4 h-4" />
              <span>Bills + Orders</span>
            </div>
          </div>

          {/* Dying Expense Card */}
          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.4s" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center text-orange-500">
                <Palette className="w-5 h-5" />
              </div>
              <span className="text-sm text-muted-foreground">Dying Expense</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{formatCurrency(stats.dyingExpense)}</p>
            <div className="flex items-center gap-1 text-orange-500 text-sm mt-2">
              <TrendingDown className="w-4 h-4" />
              <span>Dying costs</span>
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue Chart */}
          <div className="glass-card rounded-2xl p-6 animate-fade-up" style={{ animationDelay: "0.4s" }}>
            <h3 className="text-lg font-semibold text-foreground mb-6">Revenue Trend</h3>
            {revenueData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 30% 18%)" />
                  <XAxis dataKey="date" stroke="hsl(215 20% 55%)" fontSize={12} />
                  <YAxis stroke="hsl(215 20% 55%)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(222 47% 10%)",
                      border: "1px solid hsl(43 58% 52% / 0.2)",
                      borderRadius: "8px",
                    }}
                    formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                  />
                  <Bar dataKey="amount" fill="hsl(43 58% 52%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                No revenue data for this period
              </div>
            )}
          </div>

          {/* Expense Breakdown */}
          <div className="glass-card rounded-2xl p-6 animate-fade-up" style={{ animationDelay: "0.5s" }}>
            <h3 className="text-lg font-semibold text-foreground mb-6">Expense Breakdown</h3>
            {expenseData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={expenseData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {expenseData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "hsl(222 47% 10%)",
                      border: "1px solid hsl(43 58% 52% / 0.2)",
                      borderRadius: "8px",
                    }}
                    formatter={(value: number) => formatCurrency(value)}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                No expense data for this period
              </div>
            )}
            
            {/* Legend */}
            {expenseData.length > 0 && (
              <div className="flex flex-wrap gap-3 mt-4 justify-center">
                {expenseData.map((entry, index) => (
                  <div key={entry.name} className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ background: COLORS[index % COLORS.length] }}
                    />
                    <span className="text-xs text-muted-foreground">{entry.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.6s" }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-sm">Total Bills</p>
                <p className="text-3xl font-bold text-gold-gradient">{stats.billCount}</p>
              </div>
              <div className="text-right">
                <p className="text-green-500 text-sm">{stats.paidBills} paid</p>
                <p className="text-yellow-500 text-sm">{stats.unpaidBills} pending</p>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.7s" }}>
            <p className="text-muted-foreground text-sm mb-1">Expense/Income Ratio</p>
            <p className="text-3xl font-bold text-foreground">
              {stats.revenue > 0 ? ((stats.expenses / stats.revenue) * 100).toFixed(1) : 0}%
            </p>
            <p className="text-muted-foreground text-xs mt-2">
              {stats.expenses < stats.revenue * 0.5 ? "Healthy ratio" : "Consider reducing expenses"}
            </p>
          </div>

          <div className="glass-card rounded-xl p-6 animate-fade-up" style={{ animationDelay: "0.8s" }}>
            <p className="text-muted-foreground text-sm mb-1">Profit Margin</p>
            <p className="text-3xl font-bold text-gold-gradient">
              {stats.revenue > 0 ? ((stats.profit / stats.revenue) * 100).toFixed(1) : 0}%
            </p>
            <p className="text-muted-foreground text-xs mt-2">
              After all expenses
            </p>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
