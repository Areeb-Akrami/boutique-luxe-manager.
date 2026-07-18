import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";

export default function PublicBill() {
  const { token } = useParams<{ token: string }>();
  const [bill, setBill] = useState<any | null>(null);
  const [services, setServices] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!token) return;
      setLoading(true);
      try {
        const rpc = await supabase.rpc("get_public_bill", { p_token: token });
        const payload = rpc.data as any;
        if (!payload) {
          setBill(null);
          setLoading(false);
          return;
        }
        setBill(payload.bill || null);
        setServices(payload.services || []);
        setMaterials(payload.materials || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]);

  if (loading) return <div className="p-6">Loading...</div>;
  if (!bill) return <div className="p-6">Bill not found or link expired.</div>;

  const servicesTotal = services.reduce((s, v) => s + ((v.amount || 0) * (v.quantity || 1)), 0);
  const materialsTotal = materials.reduce((s, m) => s + (m.amount || 0), 0);
  const total = servicesTotal + materialsTotal;

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Bill {bill.bill_number}</h1>
        <div className="flex gap-2">
          <button className="btn" onClick={() => window.print()}>Print</button>
        </div>
      </div>

      <div className="mb-4">
        <div><strong>Customer:</strong> {bill.customer_name || "-"}</div>
        <div><strong>Phone:</strong> {bill.customer_phone || "-"}</div>
        <div><strong>Delivery:</strong> {bill.delivery_date || "-"}</div>
      </div>

      <section className="mb-4">
        <h2 className="font-semibold">Services</h2>
        <table className="w-full mt-2">
          <thead>
            <tr className="text-left text-sm text-muted-foreground"><th>Service</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>
          </thead>
          <tbody>
            {services.map((s) => (
              <tr key={s.id} className="py-1">
                <td>{s.service_type}</td>
                <td>{s.quantity || 1}</td>
                <td>{formatCurrency(s.rate || 0)}</td>
                <td>{formatCurrency((s.amount || 0) * (s.quantity || 1))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {materials.length > 0 && (
        <section className="mb-4">
          <h2 className="font-semibold">Materials</h2>
          <table className="w-full mt-2">
            <thead>
              <tr className="text-left text-sm text-muted-foreground"><th>Material</th><th>Amount</th></tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}><td>{m.material_name || m.material_type}</td><td>{formatCurrency(m.amount || 0)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="mt-6 p-4 border rounded bg-gold/5">
        <div className="flex justify-between"><span>Services</span><span>{formatCurrency(servicesTotal)}</span></div>
        <div className="flex justify-between"><span>Materials</span><span>{formatCurrency(materialsTotal)}</span></div>
        <div className="flex justify-between font-bold text-lg mt-2"><span>Total</span><span>{formatCurrency(total)}</span></div>
      </div>

    </div>
  );
}
