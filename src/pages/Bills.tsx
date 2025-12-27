import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  formatCurrency, 
  formatDate, 
  generateBillNumber,
  cn 
} from "@/lib/utils";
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
  Pencil
} from "lucide-react";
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
import { InvoicePrint } from "@/components/invoice/InvoicePrint";
import { useReactToPrint } from "react-to-print";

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
  services?: Service[];
}

interface ShopSettings {
  shop_name: string;
  shop_phone: string;
  shop_address: string;
  logo_url: string;
}

const SERVICE_TYPES = [
  "Stitching",
  "Dupatta Dying",
  "Handwork",
  "Embroidery",
  "Hanging",
  "Fabric",
  "Alteration",
  "Other"
];

export default function Bills() {
  const { user } = useAuth();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [paperSize, setPaperSize] = useState<"A5" | "A4">("A5");
  const [shopSettings, setShopSettings] = useState<ShopSettings>({
    shop_name: "Boutique Manager",
    shop_phone: "",
    shop_address: "",
    logo_url: "",
  });

  const printRef = useRef<HTMLDivElement>(null);

  const [formData, setFormData] = useState({
    customer_name: "",
    customer_phone: "",
    delivery_date: "",
    status: "unpaid",
    payment_mode: "cash",
    advance_amount: 0,
  });
  const [services, setServices] = useState<Service[]>([
    { service_type: "Stitching", amount: 0 }
  ]);

  const totalAmount = services.reduce((sum, s) => sum + (s.amount || 0), 0);

  useEffect(() => {
    if (user) {
      fetchBills();
      fetchSettings();
    }
  }, [user]);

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

    if (error) {
      toast.error("Failed to load bills");
    } else {
      setBills(data || []);
    }
    setLoading(false);
  };

  const fetchBillServices = async (billId: string) => {
    const { data } = await supabase
      .from("services")
      .select("*")
      .eq("bill_id", billId);
    return data || [];
  };

  const handleViewBill = async (bill: Bill) => {
    const services = await fetchBillServices(bill.id);
    setSelectedBill({ ...bill, services });
    setIsViewOpen(true);
  };

  const getPageStyle = () => {
    if (paperSize === "A4") {
      return `
        @page {
          size: A4 portrait;
          margin: 0;
        }
        @media print {
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `;
    }
    return `
      @page {
        size: A5 landscape;
        margin: 0;
      }
      @media print {
        body {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      }
    `;
  };

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    pageStyle: getPageStyle(),
  });

  const resetForm = () => {
    setFormData({
      customer_name: "",
      customer_phone: "",
      delivery_date: "",
      status: "unpaid",
      payment_mode: "cash",
      advance_amount: 0,
    });
    setServices([{ service_type: "Stitching", amount: 0 }]);
    setEditingId(null);
  };

  const openCreate = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const openEdit = async (bill: Bill) => {
    const billServices = await fetchBillServices(bill.id);
    setFormData({
      customer_name: bill.customer_name,
      customer_phone: bill.customer_phone || "",
      delivery_date: bill.delivery_date || "",
      status: bill.status,
      payment_mode: bill.payment_mode || "cash",
      advance_amount: bill.advance_amount,
    });
    setServices(billServices.length > 0 ? billServices : [{ service_type: "Stitching", amount: 0 }]);
    setEditingId(bill.id);
    setIsDialogOpen(true);
  };

  const addService = () => {
    setServices([...services, { service_type: "Stitching", amount: 0 }]);
  };

  const removeService = (index: number) => {
    if (services.length > 1) {
      setServices(services.filter((_, i) => i !== index));
    }
  };

  const updateService = (index: number, field: keyof Service, value: string | number) => {
    const updated = [...services];
    updated[index] = { ...updated[index], [field]: value };
    setServices(updated);
  };

  const handleSave = async () => {
    if (!user) return;
    if (!formData.customer_name.trim()) {
      toast.error("Customer name is required");
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        // Update bill
        const { error: billError } = await supabase
          .from("bills")
          .update({
            customer_name: formData.customer_name.trim(),
            customer_phone: formData.customer_phone.trim() || null,
            delivery_date: formData.delivery_date || null,
            status: formData.status,
            payment_mode: formData.payment_mode,
            advance_amount: formData.status === "advance" ? formData.advance_amount : 0,
            total_amount: totalAmount,
          })
          .eq("id", editingId);

        if (billError) throw billError;

        // Delete old services and insert new ones
        await supabase.from("services").delete().eq("bill_id", editingId);
        
        const servicesData = services
          .filter((s) => s.amount > 0)
          .map((s) => ({
            user_id: user.id,
            bill_id: editingId,
            service_type: s.service_type,
            amount: s.amount,
          }));

        if (servicesData.length > 0) {
          const { error: servicesError } = await supabase.from("services").insert(servicesData);
          if (servicesError) throw servicesError;
        }

        toast.success("Bill updated!");
      } else {
        // Create bill
        const billNumber = generateBillNumber();
        const { data: billData, error: billError } = await supabase
          .from("bills")
          .insert({
            user_id: user.id,
            bill_number: billNumber,
            customer_name: formData.customer_name.trim(),
            customer_phone: formData.customer_phone.trim() || null,
            date: new Date().toISOString().split("T")[0],
            delivery_date: formData.delivery_date || null,
            status: formData.status,
            payment_mode: formData.payment_mode,
            advance_amount: formData.status === "advance" ? formData.advance_amount : 0,
            total_amount: totalAmount,
          })
          .select()
          .single();

        if (billError) throw billError;

        // Create services
        const servicesData = services
          .filter((s) => s.amount > 0)
          .map((s) => ({
            user_id: user.id,
            bill_id: billData.id,
            service_type: s.service_type,
            amount: s.amount,
          }));

        if (servicesData.length > 0) {
          const { error: servicesError } = await supabase.from("services").insert(servicesData);
          if (servicesError) throw servicesError;
        }

        toast.success(`Bill ${billNumber} created!`);
      }

      setIsDialogOpen(false);
      resetForm();
      fetchBills();
    } catch (error: any) {
      toast.error(error.message || "Failed to save bill");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await supabase.from("services").delete().eq("bill_id", id);
    const { error } = await supabase.from("bills").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete");
    } else {
      toast.success("Bill deleted");
      fetchBills();
    }
  };

  const filteredBills = bills.filter((bill) => {
    const query = searchQuery.toLowerCase();
    return (
      bill.bill_number.toLowerCase().includes(query) ||
      bill.customer_name.toLowerCase().includes(query) ||
      (bill.customer_phone && bill.customer_phone.includes(query))
    );
  });

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      paid: "badge-paid",
      unpaid: "badge-unpaid",
      advance: "badge-advance",
    };
    return badges[status] || "badge-unpaid";
  };

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="animate-fade-up">
            <h1 className="text-3xl font-bold text-foreground mb-1">Bills</h1>
            <p className="text-muted-foreground">Manage your customer bills and invoices</p>
          </div>

          <Button variant="gold" size="lg" className="animate-fade-up" onClick={openCreate}>
            <Plus className="w-5 h-5" />
            Create New Bill
          </Button>
        </div>

        <div className="glass-card rounded-xl p-4 animate-fade-up">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              placeholder="Search by bill number, customer name, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12"
            />
          </div>
        </div>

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
                {searchQuery ? "Try a different search term" : "Create your first bill to get started"}
              </p>
              {!searchQuery && (
                <Button variant="gold" onClick={openCreate}>
                  <Plus className="w-4 h-4" />
                  Create Bill
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBills.map((bill, index) => (
                <div
                  key={bill.id}
                  className="flex items-center gap-4 p-4 bg-secondary/30 rounded-xl hover:bg-secondary/50 transition-all duration-300 cursor-pointer group animate-fade-up opacity-0"
                  style={{ animationDelay: `${index * 0.05}s`, animationFillMode: "forwards" }}
                  onClick={() => handleViewBill(bill)}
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
                      {bill.customer_phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {bill.customer_phone}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(bill.date)}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="font-semibold text-foreground">{formatCurrency(bill.total_amount)}</p>
                    {bill.status === "advance" && bill.advance_amount > 0 && (
                      <p className="text-xs text-gold">Advance: {formatCurrency(bill.advance_amount)}</p>
                    )}
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-gold"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEdit(bill);
                    }}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-gold"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleViewBill(bill);
                    }}
                  >
                    <Eye className="w-4 h-4" />
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/10"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(bill.id);
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create/Edit Bill Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="glass-card max-w-2xl max-h-[90vh] overflow-y-auto border-gold/20">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gold-gradient">
              {editingId ? "Edit Bill" : "Create New Bill"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Customer Name *</Label>
                <Input
                  placeholder="Enter customer name"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Phone Number</Label>
                <Input
                  placeholder="Enter phone number"
                  value={formData.customer_phone}
                  onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Delivery Date</Label>
                <Input
                  type="date"
                  value={formData.delivery_date}
                  onChange={(e) => setFormData({ ...formData, delivery_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unpaid">Unpaid</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="advance">Advance</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Payment Mode</Label>
                <Select
                  value={formData.payment_mode}
                  onValueChange={(value) => setFormData({ ...formData, payment_mode: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="bank">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.status === "advance" && (
              <div className="space-y-2 animate-fade-in">
                <Label>Advance Amount</Label>
                <Input
                  type="number"
                  placeholder="Enter advance amount"
                  value={formData.advance_amount || ""}
                  onChange={(e) => setFormData({ ...formData, advance_amount: Number(e.target.value) })}
                />
              </div>
            )}

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-lg font-semibold">Services</Label>
                <Button variant="outline" size="sm" onClick={addService}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Service
                </Button>
              </div>

              <div className="space-y-3">
                {services.map((service, index) => (
                  <div key={index} className="flex items-center gap-3 p-4 bg-secondary/30 rounded-xl animate-fade-in">
                    <div className="flex-1">
                      <Select
                        value={service.service_type}
                        onValueChange={(value) => updateService(index, "service_type", value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SERVICE_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>{type}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-32">
                      <Input
                        type="number"
                        placeholder="Amount"
                        value={service.amount || ""}
                        onChange={(e) => updateService(index, "amount", Number(e.target.value))}
                      />
                    </div>
                    {services.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => removeService(index)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between p-4 bg-gold/10 rounded-xl border border-gold/20">
              <span className="text-lg font-semibold text-foreground">Total Amount</span>
              <span className="text-2xl font-bold text-gold-gradient">{formatCurrency(totalAmount)}</span>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="gold" className="flex-1" onClick={handleSave} disabled={saving}>
                {saving ? (
                  <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                ) : editingId ? (
                  "Update Bill"
                ) : (
                  <>
                    <Receipt className="w-4 h-4" />
                    Create Bill
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Bill Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="glass-card max-w-2xl border-gold/20">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gold-gradient">
              Bill Details - {selectedBill?.bill_number}
            </DialogTitle>
          </DialogHeader>

          {selectedBill && (
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Customer Name</p>
                  <p className="font-semibold">{selectedBill.customer_name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-semibold">{selectedBill.customer_phone || "N/A"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="font-semibold">{formatDate(selectedBill.date)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <span className={getStatusBadge(selectedBill.status)}>
                    {selectedBill.status.charAt(0).toUpperCase() + selectedBill.status.slice(1)}
                  </span>
                </div>
              </div>

              {selectedBill.services && selectedBill.services.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-semibold">Services</h3>
                  {selectedBill.services.map((service, index) => (
                    <div key={index} className="flex justify-between p-3 bg-secondary/30 rounded-lg">
                      <span>{service.service_type}</span>
                      <span className="font-semibold">{formatCurrency(service.amount)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between p-4 bg-gold/10 rounded-xl border border-gold/20">
                <span className="text-lg font-semibold">Total Amount</span>
                <span className="text-2xl font-bold text-gold-gradient">
                  {formatCurrency(selectedBill.total_amount)}
                </span>
              </div>

              {selectedBill.status === "advance" && selectedBill.advance_amount > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Advance Paid</span>
                    <span className="text-green-500">{formatCurrency(selectedBill.advance_amount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Balance Due</span>
                    <span className="text-yellow-500">
                      {formatCurrency(selectedBill.total_amount - selectedBill.advance_amount)}
                    </span>
                  </div>
                </div>
              )}

              {/* Paper Size Selection */}
              <div className="flex items-center gap-4 p-3 bg-secondary/30 rounded-lg">
                <span className="text-sm text-muted-foreground">Paper Size:</span>
                <div className="flex gap-2">
                  <Button
                    variant={paperSize === "A5" ? "gold" : "outline"}
                    size="sm"
                    onClick={() => setPaperSize("A5")}
                  >
                    A5 Landscape
                  </Button>
                  <Button
                    variant={paperSize === "A4" ? "gold" : "outline"}
                    size="sm"
                    onClick={() => setPaperSize("A4")}
                  >
                    A4 Portrait
                  </Button>
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setIsViewOpen(false)}>
                  Close
                </Button>
                <Button variant="gold" className="flex-1" onClick={() => handlePrint()}>
                  <Printer className="w-4 h-4" />
                  Print Invoice
                </Button>
              </div>
            </div>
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
