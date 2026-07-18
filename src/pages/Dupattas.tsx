import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDate, generateOrderNumber, getDaysUntilDelivery, cn } from "@/lib/utils";
import { Plus, Search, Shirt, User, Calendar, Clock, Pencil, Trash2, Palette } from "lucide-react";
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
import PhotoUploader from "@/components/ui/PhotoUploader";

interface Dupatta {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string | null;
  order_date: string;
  delivery_date: string | null;
  status: string;
  amount: number;
  payment_mode: string | null;
  notes: string | null;
  bill_number?: string | null;
  dying_colour?: string | null;
  photos?: string[];
}

export default function Dupattas() {
  const { user } = useAuth();
  const [dupattas, setDupattas] = useState<Dupatta[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    customer_name: "",
    customer_phone: "",
    delivery_date: "",
    status: "pending",
    amount: 0,
    payment_mode: "cash",
    notes: "",
    bill_number: "",
    dying_colour: "",
    photos: [] as string[],
  });

  useEffect(() => {
    if (user) fetchDupattas();
  }, [user]);

  const fetchDupattas = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("dupattas")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Failed to load orders");
    } else {
      setDupattas((data as any) || []);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setFormData({
      customer_name: "",
      customer_phone: "",
      delivery_date: "",
      status: "pending",
      amount: 0,
      payment_mode: "cash",
      notes: "",
      bill_number: "",
      dying_colour: "",
      photos: [],
    });
    setEditingId(null);
  };

  const openCreate = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const openEdit = (dupatta: Dupatta) => {
    setFormData({
      customer_name: dupatta.customer_name || "",
      customer_phone: dupatta.customer_phone || "",
      delivery_date: dupatta.delivery_date || "",
      status: dupatta.status,
      amount: dupatta.amount,
      payment_mode: dupatta.payment_mode || "cash",
      notes: dupatta.notes || "",
      bill_number: dupatta.bill_number || "",
      dying_colour: dupatta.dying_colour || "",
      photos: dupatta.photos || [],
    });
    setEditingId(dupatta.id);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!user) return;

    // Customer name is optional now
    // if (!formData.customer_name.trim()) ...

    setSaving(true);

    try {
      const payload = {
        customer_name: formData.customer_name.trim() || null,
        customer_phone: formData.customer_phone.trim() || null,
        delivery_date: formData.delivery_date || null,
        status: formData.status,
        amount: formData.amount,
        payment_mode: formData.payment_mode,
        notes: formData.notes.trim() || null,
        bill_number: formData.bill_number.trim() || null,
        dying_colour: formData.dying_colour.trim() || null,
        photos: formData.photos,
      };

      if (editingId) {
        const { error } = await supabase
          .from("dupattas")
          .update(payload)
          .eq("id", editingId);

        if (error) throw error;
        toast.success("Order updated!");
      } else {
        const orderNumber = generateOrderNumber();
        const { error } = await supabase.from("dupattas").insert({
          user_id: user.id,
          order_number: orderNumber,
          order_date: new Date().toISOString().split("T")[0],
          ...payload
        });

        if (error) throw error;
        toast.success(`Order ${orderNumber} created!`);
      }

      setIsDialogOpen(false);
      resetForm();
      fetchDupattas();
    } catch (error: any) {
      toast.error(error.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("dupattas").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete");
    } else {
      toast.success("Order deleted");
      fetchDupattas();
    }
  };

  const filteredDupattas = dupattas.filter((d) => {
    const query = searchQuery.toLowerCase();
    return (
      d.order_number.toLowerCase().includes(query) ||
      (d.customer_name && d.customer_name.toLowerCase().includes(query)) ||
      (d.customer_phone && d.customer_phone.includes(query)) ||
      (d.bill_number && d.bill_number.toLowerCase().includes(query))
    );
  });

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      pending: "badge-pending",
      completed: "badge-completed",
      cancelled: "badge-cancelled",
    };
    return badges[status] || "badge-pending";
  };

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="animate-fade-up">
            <h1 className="text-3xl font-bold text-foreground mb-1">Dupatta Dying</h1>
            <p className="text-muted-foreground">Track dupatta dying orders and deliveries</p>
          </div>

          <Button variant="gold" size="lg" className="animate-fade-up" onClick={openCreate}>
            <Plus className="w-5 h-5" />
            New Order
          </Button>
        </div>

        <div className="glass-card rounded-xl p-4 animate-fade-up">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              placeholder="Search orders..."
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
          ) : filteredDupattas.length === 0 ? (
            <div className="text-center py-12">
              <Shirt className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <p className="text-xl text-foreground mb-2">No orders found</p>
              <p className="text-muted-foreground mb-6">Start tracking your dupatta orders</p>
              <Button variant="gold" onClick={openCreate}>
                <Plus className="w-4 h-4" />
                New Order
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredDupattas.map((dupatta, index) => {
                const daysUntil = dupatta.delivery_date ? getDaysUntilDelivery(dupatta.delivery_date) : null;

                return (
                  <div
                    key={dupatta.id}
                    className="flex items-center gap-4 p-4 bg-secondary/30 rounded-xl hover:bg-secondary/50 transition-all duration-300 group animate-fade-up opacity-0"
                    style={{ animationDelay: `${index * 0.05}s`, animationFillMode: "forwards" }}
                  >
                    {/* Photo or Icon */}
                    <div className="w-14 h-14 rounded-xl bg-purple-500/10 flex-shrink-0 flex items-center justify-center text-purple-400 overflow-hidden border border-purple-500/20">
                      {dupatta.photos && dupatta.photos.length > 0 ? (
                        <img
                          src={dupatta.photos[0]}
                          alt="Dupatta"
                          className="w-full h-full object-cover"
                          onClick={() => window.open(dupatta.photos![0], "_blank")}
                        />
                      ) : (
                        <Shirt className="w-6 h-6" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-semibold text-foreground">{dupatta.order_number}</span>
                        {dupatta.bill_number && (
                          <span className="text-xs px-2 py-0.5 bg-secondary rounded text-muted-foreground font-mono">
                            #{dupatta.bill_number}
                          </span>
                        )}
                        <span className={getStatusBadge(dupatta.status)}>
                          {dupatta.status.charAt(0).toUpperCase() + dupatta.status.slice(1)}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                        {dupatta.customer_name && (
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {dupatta.customer_name}
                          </span>
                        )}
                        {dupatta.dying_colour && (
                          <span className="flex items-center gap-1">
                            <Palette className="w-3 h-3" />
                            {dupatta.dying_colour}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(dupatta.order_date)}
                        </span>
                      </div>
                    </div>

                    {daysUntil !== null && dupatta.status === "pending" && (
                      <div className={cn(
                        "hidden sm:flex px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap",
                        daysUntil < 0 ? "bg-red-500/20 text-red-500" :
                          daysUntil === 0 ? "bg-yellow-500/20 text-yellow-500" :
                            daysUntil <= 3 ? "bg-orange-500/20 text-orange-500" :
                              "bg-green-500/20 text-green-500"
                      )}>
                        <Clock className="w-3 h-3 inline mr-1" />
                        {daysUntil < 0 ? `${Math.abs(daysUntil)}d overdue` :
                          daysUntil === 0 ? "Due today" :
                            `${daysUntil}d left`}
                      </div>
                    )}

                    <div className="text-right whitespace-nowrap">
                      <p className="font-semibold text-foreground">{formatCurrency(dupatta.amount)}</p>
                    </div>

                    <div className="flex items-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-gold"
                        onClick={() => openEdit(dupatta)}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(dupatta.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gold-gradient">
              {editingId ? "Edit Order" : "New Dupatta Order"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Customer Name <span className="text-xs text-muted-foreground">(optional)</span></Label>
                <Input
                  placeholder="Enter name"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Phone Number</Label>
                <Input
                  placeholder="Enter phone"
                  value={formData.customer_phone}
                  onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Bill Number <span className="text-xs text-muted-foreground">(optional)</span></Label>
              <Input
                placeholder="e.g. BL-123"
                value={formData.bill_number}
                onChange={(e) => setFormData({ ...formData, bill_number: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Delivery Date</Label>
                <Input
                  type="date"
                  value={formData.delivery_date}
                  onChange={(e) => setFormData({ ...formData, delivery_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Amount</Label>
                <Input
                  type="number"
                  placeholder="₹0"
                  value={formData.amount || ""}
                  onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                />
              </div>
            </div>

            {editingId && (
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
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Dying Colour</Label>
              <div className="relative">
                <Palette className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="e.g. Maroon, bottle green..."
                  value={formData.dying_colour}
                  onChange={(e) => setFormData({ ...formData, dying_colour: e.target.value })}
                />
              </div>
            </div>

            <PhotoUploader
              bucket="bill-photos"
              folderPath="dupattas"
              existingPhotos={formData.photos}
              onPhotosChange={(urls) => setFormData(prev => ({ ...prev, photos: urls }))}
            />

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                placeholder="Any special instructions..."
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
                  "Create Order"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
