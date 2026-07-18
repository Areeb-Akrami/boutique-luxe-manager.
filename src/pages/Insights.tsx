import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatCurrency, cn } from "@/lib/utils";
import { format, isSameDay, isWithinInterval } from "date-fns";
import type { DateRange } from "react-day-picker";
import {
  BarChart3,
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Clock,
  Wallet,
  CreditCard,
  Banknote,
  Smartphone,
  Building2,
  Calendar,
  Shirt,
  Palette,
  X,
  Layers,
  Scissors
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
import BillFormDialog from "@/components/production/BillFormDialog";

type TimeRange = "today" | "week" | "month" | "all";
type MetricType = "revenue" | "liabilities" | "expenses" | "profit" | "dupattaDying" | "dyingExpense" | "serviceDetail" | "materialDetail" | "paymentDetail" | "paymentMethods" | null;

interface ServiceStats {
  stitching: number;
  embroidery: number;
  tailor: number;
  applique: number;
  handwork: number;
  scalf: number;
  hanging: number;
  alteration: number;
  other: number;
  breakdown: { name: string; amount: number }[];
}

interface DetailItem {
  id: string;
  date: string;
  description: string;
  amount: number;
  status?: string;
  category?: string;
}

export default function Insights() {
  const { user } = useAuth();
  const [timeRange, setTimeRange] = useState<TimeRange>("month");
  const [loading, setLoading] = useState(true);
  const [selectedMetric, setSelectedMetric] = useState<MetricType>(null);
  const [detailItems, setDetailItems] = useState<DetailItem[]>([]);
  const [editBillId, setEditBillId] = useState<string | null>(null);
  const [showEditBill, setShowEditBill] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
  const [selectedServiceType, setSelectedServiceType] = useState<string | null>(null);
  const [serviceStats, setServiceStats] = useState<ServiceStats>({
    stitching: 0,
    embroidery: 0,
    tailor: 0,
    applique: 0,
    handwork: 0,
    scalf: 0,
    hanging: 0,
    alteration: 0,
    other: 0,
    breakdown: [],
  });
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
  const [materialStats, setMaterialStats] = useState({
    crepe: 0,
    georgette: 0,
    other: 0,
    breakdown: [] as { name: string; amount: number }[],
  });
  const [paymentStats, setPaymentStats] = useState({
    cash: 0,
    upi: 0,
    card: 0,
    bank: 0,
  });
  const [customerRecords, setCustomerRecords] = useState<{
    key: string;
    name: string;
    phones: string[];
    bills: {
      bill_number: string | null;
      total_amount: number;
      status: string;
      date: string;
      delivery_date: string | null;
      stitching_status: string;
      advance_amount: number;
    }[];
    totalAmount: number;
  }[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);
  const [expandedBill, setExpandedBill] = useState<string | null>(null); // "customerKey|billIndex"

  useEffect(() => {
    if (user) fetchInsights();
  }, [user, timeRange]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("insights-services-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "services" }, () => fetchInsights())
      .on("postgres_changes", { event: "*", schema: "public", table: "bills" }, () => fetchInsights())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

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

      // ── Payment Stats Calculation ──
      const paidBills = bills.filter(b => b.status === "paid");
      const payCash = paidBills.filter(b => b.payment_mode === "cash").reduce((sum, b) => sum + (b.total_amount || 0), 0);
      const payUpi = paidBills.filter(b => b.payment_mode === "upi").reduce((sum, b) => sum + (b.total_amount || 0), 0);
      const payCard = paidBills.filter(b => b.payment_mode === "card").reduce((sum, b) => sum + (b.total_amount || 0), 0);
      const payBank = paidBills.filter(b => b.payment_mode === "bank").reduce((sum, b) => sum + (b.total_amount || 0), 0);

      setPaymentStats({ cash: payCash, upi: payUpi, card: payCard, bank: payBank });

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

      // ── Customer Records — group bills by name+phone ──
      const custMap: Record<string, typeof customerRecords[0]> = {};
      bills.forEach((b) => {
        const name = (b.customer_name || "").trim();
        const phone = (b.customer_phone || "").trim();
        const phone2 = ((b as { customer_phone2?: string | null }).customer_phone2 || "").trim();
        // Grouping key: prefer phone, fall back to name, fall back to id
        const key = phone || name || b.id;
        if (!custMap[key]) {
          custMap[key] = { key, name: name || "Unknown", phones: [], bills: [], totalAmount: 0 };
        }
        // Collect unique phones
        [phone, phone2].filter(Boolean).forEach((p) => {
          if (!custMap[key].phones.includes(p)) custMap[key].phones.push(p);
        });
        // Merge name if available
        if (name && custMap[key].name === "Unknown") custMap[key].name = name;
        custMap[key].bills.push({
          bill_number: b.bill_number,
          total_amount: b.total_amount || 0,
          status: b.status,
          date: b.date,
          delivery_date: b.delivery_date || null,
          stitching_status: b.stitching_status || "",
          advance_amount: b.advance_amount || 0,
        });
        custMap[key].totalAmount += b.total_amount || 0;
      });
      setCustomerRecords(
        Object.values(custMap).sort((a, b) => b.totalAmount - a.totalAmount)
      );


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

    // Fetch services with material info (all, filtered via bill join)
    let materialQuery = supabase
      .from("services")
      .select("amount, service_type, material_type, material_name, bills!inner(date, user_id, bill_number, customer_name)")
      .eq("user_id", user.id);

    const { data: allServices } = await materialQuery;

    if (allServices) {
      const dateFilter = getDateFilter();
      const filtered = dateFilter
        ? allServices.filter((s) => {
          const billDate = (s.bills as any)?.date;
          return billDate && billDate >= dateFilter;
        })
        : allServices;

      // ── Material Stats Calculation ──
      const crepe = filtered
        .filter((s) => s.material_type === "Crepe")
        .reduce((sum, s) => sum + (s.amount || 0), 0);
      const georgette = filtered
        .filter((s) => s.material_type === "Georgette")
        .reduce((sum, s) => sum + (s.amount || 0), 0);

      const otherMaterialRows = filtered.filter(
        (s) => s.material_type === "Other" || (s.material_type && s.material_type !== "Crepe" && s.material_type !== "Georgette")
      );
      const otherMaterials = otherMaterialRows.reduce((sum, s) => sum + (s.amount || 0), 0);

      const materialNameMap: Record<string, number> = {};
      filtered
        .filter((s) => s.material_type)
        .forEach((s) => {
          const key =
            s.material_type === "Other" && s.material_name
              ? s.material_name
              : s.material_type === "Crepe"
                ? "Crepe"
                : s.material_type === "Georgette"
                  ? "Georgette"
                  : s.material_name || s.material_type || "Other";
          materialNameMap[key] = (materialNameMap[key] || 0) + (s.amount || 0);
        });

      setMaterialStats({
        crepe,
        georgette,
        other: otherMaterials,
        breakdown: Object.entries(materialNameMap)
          .map(([name, amount]) => ({ name, amount }))
          .sort((a, b) => b.amount - a.amount),
      });

      // ── Service Stats Calculation (Revenue) ──
      // Exclude Dupatta Dying as it has its own widget
      const serviceRows = filtered.filter(s => !s.material_type && s.service_type !== "Dupatta Dying");

      const stitching = serviceRows.filter(s => s.service_type === "Stitching").reduce((sum, s) => sum + (s.amount || 0), 0);
      const embroidery = serviceRows.filter(s => s.service_type === "Embroidery").reduce((sum, s) => sum + (s.amount || 0), 0);
      const tailor = serviceRows.filter(s => s.service_type === "Tailor").reduce((sum, s) => sum + (s.amount || 0), 0);
      const applique = serviceRows.filter(s => s.service_type === "Applique").reduce((sum, s) => sum + (s.amount || 0), 0);
      const handwork = serviceRows.filter(s => s.service_type === "Handwork").reduce((sum, s) => sum + (s.amount || 0), 0);
      const scalf = serviceRows.filter(s => s.service_type === "Scalf").reduce((sum, s) => sum + (s.amount || 0), 0);
      const hanging = serviceRows.filter(s => s.service_type === "Hanging").reduce((sum, s) => sum + (s.amount || 0), 0);
      const alteration = serviceRows.filter(s => s.service_type === "Alteration").reduce((sum, s) => sum + (s.amount || 0), 0);

      const otherServiceRows = serviceRows.filter(s =>
        !["Stitching", "Embroidery", "Tailor", "Applique", "Handwork", "Scalf", "Hanging", "Alteration"].includes(s.service_type)
      );
      const otherServices = otherServiceRows.reduce((sum, s) => sum + (s.amount || 0), 0);

      const serviceNameMap: Record<string, number> = {};
      serviceRows.forEach(s => {
        const key = s.service_type || "Other";
        serviceNameMap[key] = (serviceNameMap[key] || 0) + (s.amount || 0);
      });

      setServiceStats({
        stitching,
        embroidery,
        tailor,
        applique,
        handwork,
        scalf,
        hanging,
        alteration,
        other: otherServices,
        breakdown: Object.entries(serviceNameMap)
          .map(([name, amount]) => ({ name, amount }))
          .sort((a, b) => b.amount - a.amount),
      });
    }

    setLoading(false);
  };

  const fetchMetricDetails = async (metric: MetricType, serviceType?: string) => {
    if (!user || !metric) return;

    // Set metric immediately to open dialog
    setSelectedMetric(metric);
    if (serviceType) setSelectedServiceType(serviceType);
    setDetailLoading(true);

    const dateFilter = getDateFilter();
    let items: DetailItem[] = [];

    try {
      switch (metric) {
        case "revenue": {
          let query = supabase
            .from("bills")
            .select("*")
            .eq("user_id", user.id)
            .eq("status", "paid");
          if (dateFilter) query = query.gte("date", dateFilter);
          const { data } = await query.order("date", { ascending: false });
          items = data?.map(bill => ({
            id: bill.id,
            date: bill.date,
            description: bill.customer_name || "Customer",
            amount: bill.total_amount || 0,
            status: "Paid"
          })) || [];
          break;
        }

        case "liabilities": {
          let query = supabase
            .from("bills")
            .select("*")
            .eq("user_id", user.id)
            .in("status", ["unpaid", "advance"]);
          if (dateFilter) query = query.gte("date", dateFilter);
          const { data } = await query.order("date", { ascending: false });
          items = data?.map(bill => ({
            id: bill.id,
            date: bill.date,
            description: bill.customer_name || "Customer",
            amount: bill.status === "advance"
              ? (bill.total_amount || 0) - (bill.advance_amount || 0)
              : bill.total_amount || 0,
            status: bill.status === "advance" ? "Advance Paid" : "Unpaid"
          })) || [];
          break;
        }

        case "expenses": {
          let expQuery = supabase
            .from("expenses")
            .select("*")
            .eq("user_id", user.id)
            .neq("category", "Dying Expense");
          if (dateFilter) expQuery = expQuery.gte("date", dateFilter);
          const { data: expenses } = await expQuery.order("date", { ascending: false });

          let salQuery = supabase
            .from("salaries")
            .select("*")
            .eq("user_id", user.id);
          if (dateFilter) salQuery = salQuery.gte("date", dateFilter);
          const { data: salaries } = await salQuery.order("date", { ascending: false });

          const expenseItems = expenses?.map(exp => ({
            id: exp.id,
            date: exp.date,
            description: exp.description || exp.category || "Expense",
            amount: exp.amount || 0,
            category: exp.category || "Other"
          })) || [];

          const salaryItems = salaries?.map(sal => ({
            id: sal.id,
            date: sal.date,
            description: `Salary - ${sal.worker_name}`,
            amount: sal.amount || 0,
            category: "Salary"
          })) || [];

          items = [...expenseItems, ...salaryItems].sort((a, b) =>
            new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          break;
        }

        case "dupattaDying": {
          let dupQuery = supabase
            .from("dupattas")
            .select("*")
            .eq("user_id", user.id)
            .eq("status", "completed");
          if (dateFilter) dupQuery = dupQuery.gte("order_date", dateFilter);
          const { data: dupattas } = await dupQuery.order("order_date", { ascending: false });

          const { data: services } = await supabase
            .from("services")
            .select("*, bills!inner(date, customer_name)")
            .eq("user_id", user.id)
            .eq("service_type", "Dupatta Dying");

          const dupattaItems = dupattas?.map(dup => ({
            id: dup.id,
            date: dup.order_date,
            description: `Dupatta Order - ${dup.customer_name || "Customer"}`,
            amount: dup.amount || 0,
            status: "Completed"
          })) || [];

          const serviceItems = services?.map(svc => ({
            id: svc.id,
            date: (svc.bills as any)?.date || "",
            description: `Dupatta Dying - ${(svc.bills as any)?.customer_name || "Customer"}`,
            amount: svc.amount || 0,
            status: "From Bill"
          })) || [];

          items = [...dupattaItems, ...serviceItems].sort((a, b) =>
            new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          break;
        }

        case "dyingExpense": {
          let query = supabase
            .from("expenses")
            .select("*")
            .eq("user_id", user.id)
            .eq("category", "Dying Expense");
          if (dateFilter) query = query.gte("date", dateFilter);
          const { data } = await query.order("date", { ascending: false });
          items = data?.map(exp => ({
            id: exp.id,
            date: exp.date,
            description: exp.description || "Dying Expense",
            amount: exp.amount || 0,
            category: "Dying Expense"
          })) || [];
          break;
        }
        case "serviceDetail": {
          const typeToFetch = serviceType || selectedServiceType;
          if (!typeToFetch) break;

          const { data: services } = await supabase
            .from("services")
            .select("*, bills!inner(date, customer_name, bill_number)")
            .eq("user_id", user.id)
            .eq("service_type", typeToFetch);

          const filtered = services?.filter(s => {
            const billDate = (s.bills as any)?.date;
            return !dateFilter || (billDate && billDate >= dateFilter);
          }) || [];

          items = filtered.map(svc => ({
            id: svc.bill_id,
            date: (svc.bills as any)?.date || "",
            description: `${svc.service_type} - ${(svc.bills as any)?.customer_name || "Customer"} ${(svc.bills as any)?.bill_number ? `(#${(svc.bills as any)?.bill_number})` : ""}`,
            amount: svc.amount || 0,
            status: "From Bill"
          })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          break;
        }

        case "materialDetail": {
          const matType = serviceType || selectedServiceType;
          if (!matType) break;

          const { data: services } = await supabase
            .from("services")
            .select("*, bills!inner(date, customer_name, bill_number)")
            .eq("user_id", user.id)
            .not("material_type", "is", null);

          let filteredServices = services || [];

          if (matType === "Crepe") {
            filteredServices = filteredServices.filter(s => s.material_type === "Crepe");
          } else if (matType === "Georgette") {
            filteredServices = filteredServices.filter(s => s.material_type === "Georgette");
          } else if (matType === "Other") {
            filteredServices = filteredServices.filter(s =>
              s.material_type === "Other" ||
              (s.material_type && s.material_type !== "Crepe" && s.material_type !== "Georgette")
            );
          }

          const filtered = filteredServices.filter(s => {
            const billDate = (s.bills as any)?.date;
            return !dateFilter || (billDate && billDate >= dateFilter);
          });

          items = filtered.map(svc => ({
            id: svc.bill_id, // Link to Bill
            date: (svc.bills as any)?.date || "",
            description: `${svc.material_name || svc.material_type} - ${(svc.bills as any)?.customer_name || "Customer"} ${(svc.bills as any)?.bill_number ? `(#${(svc.bills as any)?.bill_number})` : ""}`,
            // Highlight amount
            amount: svc.amount || 0,
            status: "From Bill"
          })).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          break;
        }

        case "paymentMethods": {
          // Just open the dialog, data is already in paymentStats
          break;
        }

        case "paymentDetail": {
          const paymentMethod = serviceType || selectedServiceType; // Reusing selectedServiceType for payment method
          if (!paymentMethod) break;

          let query = supabase
            .from("bills")
            .select("*")
            .eq("user_id", user.id)
            .eq("status", "paid"); // Only show paid bills for payment details

          // Map display names to database values
          let dbPaymentMethod: string | null = null;
          if (paymentMethod === "Cash") dbPaymentMethod = "cash";
          else if (paymentMethod === "UPI") dbPaymentMethod = "upi";
          else if (paymentMethod === "Card") dbPaymentMethod = "card";
          else if (paymentMethod === "Bank") dbPaymentMethod = "bank";

          if (dbPaymentMethod) {
            query = query.eq("payment_mode", dbPaymentMethod);
          } else {
            // If "Other" or unknown, filter for non-standard payment modes
            query = query.not("payment_mode", "in", ["cash", "upi", "card", "bank"]);
          }

          if (dateFilter) query = query.gte("date", dateFilter);
          const { data } = await query.order("date", { ascending: false });

          items = data?.map(bill => ({
            id: bill.id,
            date: bill.date,
            description: `${bill.customer_name || "Customer"} (#${bill.bill_number})`,
            amount: bill.total_amount || 0,
            status: bill.payment_mode || "N/A"
          })) || [];
          break;
        }
      }

      // Apply date range filter if selected
      if (dateRange?.from) {
        if (dateRange.to) {
          // Range selected: filter items within the range
          items = items.filter(item => {
            const itemDate = new Date(item.date);
            return isWithinInterval(itemDate, { start: dateRange.from, end: dateRange.to });
          });
        } else {
          // Only start date selected: filter for that single day
          items = items.filter(item => isSameDay(new Date(item.date), dateRange.from));
        }
      }

      setDetailItems(items);
    } catch (error) {
      console.error("Error fetching metric details:", error);
    } finally {
      setDetailLoading(false);
    }
  };

  const getMetricTitle = (metric: MetricType): string => {
    switch (metric) {
      case "revenue": return "Net Revenue Details";
      case "liabilities": return "Liabilities Details";
      case "expenses": return "Expenses Details";
      case "profit": return "Net Profit Breakdown";
      case "dupattaDying": return "Dupatta Dying Revenue Details";
      case "dyingExpense": return "Dying Expense Details";
      case "serviceDetail": return `${selectedServiceType} Revenue Details`;
      case "materialDetail": return `${selectedServiceType} Material Details`;
      case "paymentDetail": return `${selectedServiceType} Payment Details`;
      case "paymentMethods": return "Payment Breakdown";
      default: return "Details";
    }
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
          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            onClick={() => fetchMetricDetails("revenue")}
          >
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

          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.1s" }}
            onClick={() => fetchMetricDetails("liabilities")}
          >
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

          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.2s" }}
            onClick={() => fetchMetricDetails("expenses")}
          >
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

          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.3s" }}
            onClick={() => fetchMetricDetails("profit")}
          >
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
          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.35s" }}
            onClick={() => fetchMetricDetails("dupattaDying")}
          >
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
          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.4s" }}
            onClick={() => fetchMetricDetails("dyingExpense")}
          >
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

          {/* Payment Breakdown Card */}
          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.45s" }}
            onClick={() => fetchMetricDetails("paymentMethods")}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-500/20 flex items-center justify-center text-indigo-500">
                <Wallet className="w-5 h-5" />
              </div>
              <span className="text-sm text-muted-foreground">Payment Breakdown</span>
            </div>
            <p className="text-2xl font-bold text-foreground">
              {formatCurrency(paymentStats.cash + paymentStats.upi + paymentStats.card + paymentStats.bank)}
            </p>
            <div className="flex items-center gap-1 text-indigo-500 text-sm mt-2">
              <span>View by category</span>
            </div>
          </div>
        </div>

        {/* Services Breakdown Section */}
        <div className="animate-fade-up" style={{ animationDelay: "0.25s" }}>
          <h2 className="text-xl font-bold text-foreground mb-4">Services Breakdown</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[
              { key: "embroidery", label: "Embroidery", value: serviceStats.embroidery, color: "text-purple-500", bg: "bg-purple-500/20", icon: Layers },
              { key: "tailor", label: "Tailor", value: serviceStats.tailor, color: "text-cyan-500", bg: "bg-cyan-500/20", icon: Scissors },
              { key: "applique", label: "Applique", value: serviceStats.applique, color: "text-indigo-500", bg: "bg-indigo-500/20", icon: Scissors },
              { key: "handwork", label: "Handwork", value: serviceStats.handwork, color: "text-pink-500", bg: "bg-pink-500/20", icon: Scissors },
              { key: "scalf", label: "Scalf", value: serviceStats.scalf, color: "text-yellow-500", bg: "bg-yellow-500/20", icon: Layers },
              { key: "stitching", label: "Stitching", value: serviceStats.stitching, color: "text-blue-500", bg: "bg-blue-500/20", icon: Shirt },
              { key: "hanging", label: "Hanging", value: serviceStats.hanging, color: "text-green-500", bg: "bg-green-500/20", icon: Wallet },
              { key: "alteration", label: "Alteration", value: serviceStats.alteration, color: "text-orange-500", bg: "bg-orange-500/20", icon: Scissors },
            ].map((service) => (
              <div
                key={service.key}
                className="glass-card rounded-xl p-4 cursor-pointer hover:bg-secondary/10 transition-colors"
                onClick={() => {
                  fetchMetricDetails("serviceDetail", service.label);
                }}
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className={`w-8 h-8 rounded-lg ${service.bg} flex items-center justify-center ${service.color}`}>
                    <service.icon className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium text-muted-foreground">{service.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{formatCurrency(service.value)}</p>
              </div>
            ))}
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
          {/* Crepe */}
          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.5s" }}
            onClick={() => fetchMetricDetails("materialDetail", "Crepe")}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-sm text-muted-foreground">Crepe Total</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{formatCurrency(materialStats.crepe)}</p>
          </div>

          {/* Georgette */}
          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.6s" }}
            onClick={() => fetchMetricDetails("materialDetail", "Georgette")}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-3 h-3 rounded-full bg-purple-500" />
              <span className="text-sm text-muted-foreground">Georgette Total</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{formatCurrency(materialStats.georgette)}</p>
          </div>

          {/* Other */}
          <div
            className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:scale-105 transition-transform"
            style={{ animationDelay: "0.7s" }}
            onClick={() => fetchMetricDetails("materialDetail", "Other")}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-3 h-3 rounded-full bg-orange-500" />
              <span className="text-sm text-muted-foreground">Other Total</span>
              <p className="text-3xl font-bold text-foreground">{formatCurrency(materialStats.other)}</p>
            </div>
          </div>

          {/* Payment Breakdown KPI Card (New) */}
          <div className="glass-card rounded-xl p-6 animate-fade-up cursor-pointer hover:bg-secondary/10 transition-colors border border-green-500/20" style={{ animationDelay: "0.8s" }} onClick={() => fetchMetricDetails("paymentMethods")}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center text-green-500">
                <Wallet className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-muted-foreground">Total Payments</span>
            </div>
            <p className="text-3xl font-bold text-foreground">
              {formatCurrency(paymentStats.cash + paymentStats.upi + paymentStats.card + paymentStats.bank)}
            </p>
            <p className="text-xs text-muted-foreground mt-2">Click to view breakdown</p>
          </div>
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

          {/* ── Shop Material Total ─────────────────────────────── */}
          <div className="space-y-4 animate-fade-up" style={{ animationDelay: "0.9s" }}>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">🏬 Shop Material Total</h2>
              <span className="text-xs text-gold bg-gold/10 border border-gold/20 px-2 py-0.5 rounded-full">LIVE</span>
            </div>

            {/* 3 summary cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { label: "Crepe Total", value: materialStats.crepe, color: "bg-blue-500/10 border-blue-500/20", textColor: "text-blue-400", dot: "bg-blue-400" },
                { label: "Georgette Total", value: materialStats.georgette, color: "bg-purple-500/10 border-purple-500/20", textColor: "text-purple-400", dot: "bg-purple-400" },
                { label: "Other Total", value: materialStats.other, color: "bg-orange-500/10 border-orange-500/20", textColor: "text-orange-400", dot: "bg-orange-400" },
              ].map((card) => (
                <div key={card.label} className={`glass-card rounded-xl p-6 border ${card.color}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${card.dot}`} />
                    <p className="text-sm text-muted-foreground">{card.label}</p>
                  </div>
                  <p className={`text-2xl font-bold ${card.textColor}`}>{formatCurrency(card.value)}</p>
                </div>
              ))}
            </div>

            {/* Material breakdown list */}
            <div className="glass-card rounded-2xl p-6">
              <h3 className="font-semibold text-foreground mb-4">Material Breakdown</h3>
              {materialStats.breakdown.length === 0 ? (
                <p className="text-muted-foreground text-sm py-4 text-center">
                  No material data for this period. Select material type when creating bills.
                </p>
              ) : (
                <div className="space-y-3">
                  {materialStats.breakdown.map((item) => {
                    const total = materialStats.crepe + materialStats.georgette + materialStats.other;
                    const pct = total > 0 ? (item.amount / total) * 100 : 0;
                    return (
                      <div key={item.name} className="flex items-center gap-4">
                        <div className="w-32 flex-shrink-0">
                          <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                        </div>
                        <div className="flex-1 bg-secondary rounded-full h-2">
                          <div
                            className="bg-gradient-to-r from-gold-dark to-gold h-2 rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(pct, 2)}%` }}
                          />
                        </div>
                        <div className="text-right flex-shrink-0 w-24">
                          <p className="text-sm font-semibold text-foreground">{formatCurrency(item.amount)}</p>
                          <p className="text-xs text-muted-foreground">{pct.toFixed(1)}%</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          {/* ── End Shop Material Total ─────────────────────────── */}

        </div>

        {/* Detail Dialog */}
        <Dialog open={selectedMetric !== null} onOpenChange={() => {
          setSelectedMetric(null);
          setDateRange(undefined);
        }}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="text-2xl font-bold text-gold-gradient flex items-center gap-2">
                  {selectedMetric === "paymentDetail" && (
                    <Button variant="ghost" size="icon" onClick={() => fetchMetricDetails("paymentMethods")}>
                      <ArrowLeft className="w-5 h-5" />
                    </Button>
                  )}
                  {getMetricTitle(selectedMetric)}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Detailed insights and breakdown for the selected metric.
                </DialogDescription>

                {/* Date Picker */}
                <div className="flex items-center gap-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className={cn(
                          "justify-start text-left font-normal",
                          !dateRange?.from && "text-muted-foreground"
                        )}
                      >
                        <Calendar className="mr-2 h-4 w-4" />
                        {dateRange?.from ? (
                          dateRange.to ? (
                            `${format(dateRange.from, "MMM d")} - ${format(dateRange.to, "MMM d, yyyy")}`
                          ) : (
                            format(dateRange.from, "PPP")
                          )
                        ) : (
                          "Pick dates"
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                      <CalendarComponent
                        mode="range"
                        selected={dateRange}
                        onSelect={(range) => {
                          setDateRange(range);
                          if (range?.from) {
                            fetchMetricDetails(selectedMetric);
                          }
                        }}
                        numberOfMonths={2}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  {dateRange?.from && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDateRange(undefined);
                        fetchMetricDetails(selectedMetric);
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </DialogHeader>

            {detailLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <div className="space-y-4">
                {selectedMetric === "paymentMethods" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      { key: "cash", label: "Cash", value: paymentStats.cash, color: "text-green-500", bg: "bg-green-500/20", icon: Banknote },
                      { key: "upi", label: "UPI", value: paymentStats.upi, color: "text-blue-500", bg: "bg-blue-500/20", icon: Smartphone },
                      { key: "card", label: "Card", value: paymentStats.card, color: "text-purple-500", bg: "bg-purple-500/20", icon: CreditCard },
                      { key: "bank", label: "Bank", value: paymentStats.bank, color: "text-orange-500", bg: "bg-orange-500/20", icon: Building2 },
                    ].map((pay) => (
                      <div
                        key={pay.key}
                        className="glass-card rounded-xl p-6 cursor-pointer hover:bg-secondary/10 transition-colors flex items-center justify-between"
                        onClick={() => fetchMetricDetails("paymentDetail", pay.label)}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-xl ${pay.bg} flex items-center justify-center ${pay.color}`}>
                            <pay.icon className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="text-lg font-semibold text-foreground">{pay.label}</p>
                            <p className="text-sm text-muted-foreground">Click to view bills</p>
                          </div>
                        </div>
                        <p className="text-xl font-bold text-foreground">{formatCurrency(pay.value)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Summary */}
                    <div className="glass-card rounded-lg p-4">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Total Items:</span>
                        <span className="font-semibold">{detailItems.length}</span>
                      </div>
                      <div className="flex justify-between items-center mt-2">
                        <span className="text-muted-foreground">Total Amount:</span>
                        <span className="font-bold text-gold-gradient">
                          {formatCurrency(detailItems.reduce((sum, item) => sum + item.amount, 0))}
                        </span>
                      </div>
                    </div>

                    {/* Details Table - Desktop */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Date</th>
                            <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Description</th>
                            {(selectedMetric === "liabilities" || selectedMetric === "revenue" || selectedMetric === "dupattaDying" || selectedMetric === "paymentDetail") && (
                              <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Status</th>
                            )}
                            {selectedMetric === "expenses" && (
                              <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground">Category</th>
                            )}
                            <th className="text-right py-3 px-4 text-sm font-semibold text-muted-foreground">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailItems.length > 0 ? (
                            detailItems.map((item) => {
                              const isBillRow = selectedMetric === "liabilities" || selectedMetric === "revenue" || selectedMetric === "paymentDetail";
                              return (
                                <tr
                                  key={item.id}
                                  className={`border-b border-border/50 hover:bg-secondary/20 ${isBillRow ? "cursor-pointer" : ""}`}
                                  onClick={isBillRow ? () => { setEditBillId(item.id); setShowEditBill(true); } : undefined}
                                >
                                  <td className="py-3 px-4 text-sm">
                                    {new Date(item.date).toLocaleDateString("en-IN", {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric"
                                    })}
                                  </td>
                                  <td className="py-3 px-4 text-sm">{item.description}</td>
                                  {(selectedMetric === "liabilities" || selectedMetric === "revenue" || selectedMetric === "dupattaDying" || selectedMetric === "paymentDetail") && (
                                    <td className="py-3 px-4 text-sm">
                                      <span className={`px-2 py-1 rounded-full text-xs ${item.status === "Paid" || item.status === "Completed"
                                        ? "bg-green-500/20 text-green-500"
                                        : "bg-yellow-500/20 text-yellow-500"
                                        }`}>
                                        {item.status || (selectedMetric === "paymentDetail" ? "Paid" : "Pending")}
                                      </span>
                                    </td>
                                  )}
                                  {selectedMetric === "expenses" && (
                                    <td className="py-3 px-4 text-sm">
                                      <span className="px-2 py-1 rounded-full text-xs bg-secondary">
                                        {item.category}
                                      </span>
                                    </td>
                                  )}
                                  <td className="py-3 px-4 text-sm text-right font-semibold">
                                    {formatCurrency(item.amount)}
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-muted-foreground">
                                No data available for this period
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Details Cards - Mobile */}
                    <div className="md:hidden space-y-3">
                      {detailItems.length > 0 ? (
                        detailItems.map((item) => (
                          <div key={item.id} className="glass-card rounded-lg p-4">
                            <div className="flex justify-between items-start mb-2">
                              <div className="flex-1">
                                <p className="font-semibold text-foreground">{item.description}</p>
                                <p className="text-xs text-muted-foreground mt-1">
                                  {new Date(item.date).toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric"
                                  })}
                                </p>
                              </div>
                              <p className="font-bold text-gold-gradient ml-2">
                                {formatCurrency(item.amount)}
                              </p>
                            </div>
                            {(item.status || item.category || selectedMetric === "paymentDetail") && (
                              <div className="mt-2">
                                <span className={`px-2 py-1 rounded-full text-xs ${item.status === "Paid" || item.status === "Completed"
                                  ? "bg-green-500/20 text-green-500"
                                  : item.status
                                    ? "bg-yellow-500/20 text-yellow-500"
                                    : selectedMetric === "paymentDetail" ? "bg-green-500/20 text-green-500" : "bg-secondary"
                                  }`}>
                                  {item.status || (selectedMetric === "paymentDetail" ? "Paid" : item.category)}
                                </span>
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="py-8 text-center text-muted-foreground">
                          No data available for this period
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Bill Edit from Insights */}
        {
          showEditBill && editBillId && (
            <BillFormDialog
              open={showEditBill}
              onClose={() => { setShowEditBill(false); setEditBillId(null); }}
              onSaved={() => { setShowEditBill(false); setEditBillId(null); fetchMetricDetails(selectedMetric); }}
              editBillId={editBillId}
            />
          )
        }
      </div>
    </MainLayout >
  );
}
