import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  Plus,
  Search,
  Receipt,
  User,
  Phone,
  Calendar,
  Trash2,
  Printer,
  Eye,
  Pencil,
  Scissors,
  Filter,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { InvoicePrint } from "@/components/invoice/InvoicePrint";
import { useReactToPrint } from "react-to-print";
import BillFormDialog from "@/components/production/BillFormDialog";

interface Service {
  id?: string;
  service_type: string;
  amount: number;
}

interface Bill {
  id: string;
  bill_number: string;
  customer_name: string;
  customer_phone: string | null;
  date: string;
  delivery_date: string | null;
  status: string;
  payment_mode: string | null;
  advance_amount: number;
  total_amount: number;
  master_id: string | null;
  stitching_status: string;
  given_to_customer: boolean;
  delivered_date: string | null;
  ready_date: string | null;
  master_name?: string;
  services?: Service[];
}

interface Master {
  id: string;
  name: string;
}

interface ShopSettings {
  shop_name: string;
  shop_phone: string;
  shop_address: string;
  logo_url: string;
}

const today = new Date().toISOString().split("T")[0];

export default function Bills() {
  const { user } = useAuth();
  const [bills, setBills] = useState<Bill[]>([]);
  const [masters, setMasters] = useState<Master[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showBillForm, setShowBillForm] = useState(false);
  const [editBillId, setEditBillId] = useState<string | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [paperSize, setPaperSize] = useState<"A5" | "A4">("A5");
  const [shopSettings, setShopSettings] = useState<ShopSettings>({
    shop_name: "Boutique Manager",
    shop_phone: "",
    shop_address: "",
    logo_url: "",
  });

  // Filters
  const [showFilters, setShowFilters] = useState(false);
  const [filterMaster, setFilterMaster] = useState("all");
  const [filterStitching, setFilterStitching] = useState("all");
  const [filterDelivery, setFilterDelivery] = useState("");
  const [filterCollection, setFilterCollection] = useState("all");

  // Pre-apply filter from dashboard card query param
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const f = searchParams.get("filter");
    if (!f) return;
    setShowFilters(true);
    if (f === "today") {
      // Due today and still in stitching
      setFilterDelivery(today);
      setFilterStitching("In Stitching");
    } else if (f === "ready") {
      // Ready for pickup — not yet delivered
      setFilterStitching("Ready");
      setFilterCollection("pending");
    } else if (f === "overdue") {
      // Overdue: Bills page shows these with 🔴 badge — we filter to In Stitching only; user sees the overdue ones highlighted
      setFilterStitching("In Stitching");
      setFilterCollection("pending");
    } else if (f === "delivered") {
      // Delivered today — given to customer
      setFilterCollection("delivered");
    }
  }, [searchParams]);

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    fetchBills();
    fetchSettings();
    fetchMasters();

    const channel = supabase
      .channel("bills-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bills" },
        () => fetchBills()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const fetchMasters = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("masters")
      .select("id, name")
      .eq("user_id", user.id)
      .order("name");
    setMasters(data || []);
  };

  const fetchSettings = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("settings")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data) {
      setShopSettings({
        shop_name: data.shop_name || "Boutique Manager",
        shop_phone: data.shop_phone || "",
        shop_address: data.shop_address || "",
        logo_url: data.logo_url || "",
      });
    }
  };

  const fetchBills = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("bills")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) { toast.error("Failed to load bills"); }
    else {
      // Enrich with master name
      const { data: masterData } = await supabase
        .from("masters")
        .select("id, name")
        .eq("user_id", user.id);

      const masterMap: Record<string, string> = {};
      (masterData || []).forEach((m) => { masterMap[m.id] = m.name; });

      setBills(
        (data || []).map((b) => ({
          ...b,
          master_name: b.master_id ? masterMap[b.master_id] : undefined,
          stitching_status: b.stitching_status || "In Stitching",
          given_to_customer: b.given_to_customer || false,
        }))
      );
    }
    setLoading(false);
  };

  const fetchBillServices = async (billId: string) => {
    const { data } = await supabase.from("services").select("*").eq("bill_id", billId);
    return data || [];
  };

  const handleViewBill = async (bill: Bill) => {
    const services = await fetchBillServices(bill.id);
    setSelectedBill({ ...bill, services });
    setIsViewOpen(true);
  };

  const getPageStyle = () => {
    if (paperSize === "A4") {
      return `@page { size: A4 portrait; margin: 0; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`;
    }
    return `@page { size: A5 landscape; margin: 0; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`;
  };

  const handlePrint = useReactToPrint({ contentRef: printRef, pageStyle: getPageStyle() });

  const handleDelete = async (id: string) => {
    await supabase.from("services").delete().eq("bill_id", id);
    const { error } = await supabase.from("bills").delete().eq("id", id);
    if (error) toast.error("Failed to delete");
    else toast.success("Bill deleted");
  };

  const markReady = async (billId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const { error } = await supabase
      .from("bills")
      .update({ stitching_status: "Ready", ready_date: new Date().toISOString() })
      .eq("id", billId);
    if (error) toast.error("Failed to update");
    else toast.success("Marked Ready! 🔵");
  };

  const markDelivered = async (billId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const { error } = await supabase
      .from("bills")
      .update({ given_to_customer: true, delivered_date: new Date().toISOString() })
      .eq("id", billId);
    if (error) toast.error("Failed to update");
    else toast.success("Marked Delivered! 🟢");
  };

  const getStatusBadge = (bill: Bill) => {
    if (bill.given_to_customer)
      return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30">🟢 Delivered</span>;
    const isOverdue = bill.delivery_date && bill.delivery_date < today && bill.stitching_status !== "Ready";
    if (isOverdue)
      return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30">🔴 Overdue</span>;
    if (bill.stitching_status === "Ready")
      return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">🔵 Ready</span>;
    return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">🟡 Stitching</span>;
  };

  const getPaymentBadge = (status: string) => {
    const map: Record<string, string> = {
      paid: "badge-paid",
      unpaid: "badge-unpaid",
      advance: "badge-advance",
    };
    return map[status] || "badge-unpaid";
  };

  const filteredBills = bills.filter((bill) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      (bill.bill_number || "").toLowerCase().includes(q) ||
      (bill.customer_name || "").toLowerCase().includes(q) ||
      (bill.customer_phone && bill.customer_phone.includes(q)) ||
      (bill.master_name && bill.master_name.toLowerCase().includes(q));

    const matchMaster = filterMaster === "all" || bill.master_id === filterMaster;
    const matchStitching = filterStitching === "all" || bill.stitching_status === filterStitching;
    const matchDelivery = !filterDelivery || bill.delivery_date === filterDelivery;
    const matchCollection =
      filterCollection === "all" ||
      (filterCollection === "delivered" && bill.given_to_customer) ||
      (filterCollection === "pending" && !bill.given_to_customer);

    return matchSearch && matchMaster && matchStitching && matchDelivery && matchCollection;
  });

  const hasActiveFilters =
    filterMaster !== "all" ||
    filterStitching !== "all" ||
    filterDelivery !== "" ||
    filterCollection !== "all";

  const clearFilters = () => {
    setFilterMaster("all");
    setFilterStitching("all");
    setFilterDelivery("");
    setFilterCollection("all");
  };

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="animate-fade-up">
            <h1 className="text-3xl font-bold text-foreground mb-1">Bills</h1>
            <p className="text-muted-foreground">Manage customer bills and production tracking</p>
          </div>
          <Button
            variant="gold"
            size="lg"
            className="animate-fade-up"
            onClick={() => { setEditBillId(null); setShowBillForm(true); }}
          >
            <Plus className="w-5 h-5" />
            Create New Bill
          </Button>
        </div>

        {/* Search + Filter Row */}
        <div className="glass-card rounded-xl p-4 animate-fade-up space-y-3">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="Search by bill number, customer, phone, or master..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12"
              />
            </div>
            <Button
              variant={hasActiveFilters ? "gold" : "outline"}
              size="icon"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter className="w-4 h-4" />
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="icon" onClick={clearFilters} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>

          {showFilters && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-gold/10 animate-fade-in">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Master</p>
                <Select value={filterMaster} onValueChange={setFilterMaster}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Masters</SelectItem>
                    {masters.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Stitching Status</p>
                <Select value={filterStitching} onValueChange={setFilterStitching}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="In Stitching">In Stitching</SelectItem>
                    <SelectItem value="Ready">Ready</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Delivery Date</p>
                <Input
                  type="date"
                  className="h-9"
                  value={filterDelivery}
                  onChange={(e) => setFilterDelivery(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Collection</p>
                <Select value={filterCollection} onValueChange={setFilterCollection}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="pending">Pending Pickup</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        {/* Bills List */}
        <div className="glass-card rounded-2xl p-6 animate-fade-up">
          {loading ? (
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
          ) : filteredBills.length === 0 ? (
            <div className="text-center py-12">
              <Receipt className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <p className="text-xl text-foreground mb-2">No bills found</p>
              <p className="text-muted-foreground mb-6">
                {searchQuery || hasActiveFilters ? "Try adjusting your search or filters" : "Create your first bill to get started"}
              </p>
              {!searchQuery && !hasActiveFilters && (
                <Button variant="gold" onClick={() => { setEditBillId(null); setShowBillForm(true); }}>
                  <Plus className="w-4 h-4" /> Create Bill
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBills.map((bill, index) => (
                <div
                  key={bill.id}
                  className="flex items-center gap-4 p-4 bg-secondary/30 rounded-xl hover:bg-secondary/50 transition-all duration-300 cursor-pointer group animate-fade-up opacity-0"
                  style={{ animationDelay: `${index * 0.04}s`, animationFillMode: "forwards" }}
                  onClick={() => handleViewBill(bill)}
                >
                  <div className="w-12 h-12 rounded-xl bg-gold/20 flex items-center justify-center text-gold flex-shrink-0">
                    <Receipt className="w-5 h-5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-semibold text-foreground">{bill.bill_number}</span>
                      <span className={getPaymentBadge(bill.status)}>
                        {bill.status.charAt(0).toUpperCase() + bill.status.slice(1)}
                      </span>
                      {getStatusBadge(bill)}
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" /> {bill.customer_name}
                      </span>
                      {bill.customer_phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {bill.customer_phone}
                        </span>
                      )}
                      {bill.master_name && (
                        <span className="flex items-center gap-1 text-gold/80">
                          <Scissors className="w-3 h-3" /> {bill.master_name}
                        </span>
                      )}
                      {bill.delivery_date && (
                        <span className={`flex items-center gap-1 ${bill.delivery_date < today && !bill.given_to_customer && bill.stitching_status !== "Ready"
                          ? "text-red-400"
                          : ""
                          }`}>
                          <Calendar className="w-3 h-3" /> {formatDate(bill.delivery_date)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <p className="font-semibold text-foreground">{formatCurrency(bill.total_amount)}</p>
                    {bill.status === "advance" && bill.advance_amount > 0 && (
                      <p className="text-xs text-gold">Adv: {formatCurrency(bill.advance_amount)}</p>
                    )}
                  </div>

                  {/* Quick Inline Actions */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    {!bill.given_to_customer && bill.stitching_status !== "Ready" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-blue-400 hover:bg-blue-500/10 text-xs h-8 px-2"
                        onClick={(e) => markReady(bill.id, e)}
                      >
                        Ready
                      </Button>
                    )}
                    {!bill.given_to_customer && bill.stitching_status === "Ready" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-green-400 hover:bg-green-500/10 text-xs h-8 px-2"
                        onClick={(e) => markDelivered(bill.id, e)}
                      >
                        Deliver
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-gold h-8 w-8"
                      onClick={(e) => { e.stopPropagation(); setEditBillId(bill.id); setShowBillForm(true); }}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-gold h-8 w-8"
                      onClick={(e) => { e.stopPropagation(); handleViewBill(bill); }}
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:bg-destructive/10 h-8 w-8"
                      onClick={(e) => { e.stopPropagation(); handleDelete(bill.id); }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bill Form Dialog */}
      {showBillForm && (
        <BillFormDialog
          open={showBillForm}
          onClose={() => { setShowBillForm(false); setEditBillId(null); }}
          onSaved={() => { setShowBillForm(false); setEditBillId(null); }}
          editBillId={editBillId || undefined}
        />
      )}

      {/* View Bill Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader className="px-6 pt-5 pb-3 border-b border-border/50 flex-shrink-0">
            <DialogTitle className="text-xl font-bold text-gold-gradient">
              Bill Details – {selectedBill?.bill_number}
            </DialogTitle>
          </DialogHeader>
          {selectedBill && (
            <>
              <div className="overflow-y-auto flex-1 px-6 py-4 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-sm text-muted-foreground">Customer</p><p className="font-semibold">{selectedBill.customer_name}</p></div>
                  <div><p className="text-sm text-muted-foreground">Phone</p><p className="font-semibold">{selectedBill.customer_phone || "N/A"}</p></div>
                  <div><p className="text-sm text-muted-foreground">Date</p><p className="font-semibold">{formatDate(selectedBill.date)}</p></div>
                  <div><p className="text-sm text-muted-foreground">Delivery</p><p className="font-semibold">{selectedBill.delivery_date ? formatDate(selectedBill.delivery_date) : "N/A"}</p></div>
                  <div><p className="text-sm text-muted-foreground">Master</p><p className="font-semibold">{selectedBill.master_name || "Unassigned"}</p></div>
                  <div><p className="text-sm text-muted-foreground">Status</p>{getStatusBadge(selectedBill)}</div>
                </div>

                {selectedBill.services && selectedBill.services.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-semibold">Services</h3>
                    {selectedBill.services.map((s, i) => (
                      <div key={i} className="flex justify-between p-3 bg-secondary/30 rounded-lg">
                        <span>{s.service_type}</span>
                        <span className="font-semibold">{formatCurrency(s.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between p-4 bg-gold/10 rounded-xl border border-gold/20">
                  <span className="text-lg font-semibold">Total Amount</span>
                  <span className="text-2xl font-bold text-gold-gradient">{formatCurrency(selectedBill.total_amount)}</span>
                </div>

                <div className="flex items-center gap-4 p-3 bg-secondary/30 rounded-lg">
                  <span className="text-sm text-muted-foreground">Paper Size:</span>
                  <div className="flex gap-2">
                    <Button variant={paperSize === "A5" ? "gold" : "outline"} size="sm" onClick={() => setPaperSize("A5")}>A5 Landscape</Button>
                    <Button variant={paperSize === "A4" ? "gold" : "outline"} size="sm" onClick={() => setPaperSize("A4")}>A4 Portrait</Button>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 px-6 py-4 border-t border-border/50 flex-shrink-0 bg-background/80 backdrop-blur-sm">
                <Button variant="outline" className="flex-1" onClick={() => setIsViewOpen(false)}>Close</Button>
                <Button variant="gold" className="flex-1" onClick={() => handlePrint()}>
                  <Printer className="w-4 h-4" /> Print Invoice
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Hidden Print Component */}
      <div style={{ display: "none" }}>
        {selectedBill && (
          <InvoicePrint ref={printRef} bill={selectedBill} settings={shopSettings} paperSize={paperSize} />
        )}
      </div>
    </MainLayout>
  );
}
