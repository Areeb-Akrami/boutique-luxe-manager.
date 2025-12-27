import { forwardRef } from "react";
import { formatCurrency, formatDate } from "@/lib/utils";

interface Service {
  service_type: string;
  amount: number;
}

interface InvoiceData {
  bill_number: string;
  customer_name: string;
  customer_phone: string | null;
  date: string;
  delivery_date: string | null;
  status: string;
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

export type PaperSize = "A5" | "A4";

interface InvoicePrintProps {
  bill: InvoiceData;
  settings: ShopSettings;
  paperSize: PaperSize;
}

const paperDimensions = {
  A5: { width: "210mm", height: "148mm" }, // A5 landscape
  A4: { width: "210mm", height: "297mm" }, // A4 portrait
};

export const InvoicePrint = forwardRef<HTMLDivElement, InvoicePrintProps>(
  ({ bill, settings, paperSize }, ref) => {
    const balanceDue = bill.status === "advance" 
      ? bill.total_amount - bill.advance_amount 
      : bill.status === "unpaid" 
        ? bill.total_amount 
        : 0;

    const dimensions = paperDimensions[paperSize];
    const isA4 = paperSize === "A4";

    return (
      <div
        ref={ref}
        className="bg-white text-black font-sans"
        style={{
          width: dimensions.width,
          height: dimensions.height,
          padding: isA4 ? "20mm" : "6mm",
          boxSizing: "border-box",
        }}
      >
        {/* Header */}
        <div className={`flex justify-between items-start border-b-2 border-gray-800 ${isA4 ? "pb-6 mb-6" : "pb-4 mb-4"}`}>
          <div className="flex items-center gap-4">
            {settings.logo_url && (
              <img
                src={settings.logo_url}
                alt="Logo"
                className={isA4 ? "w-24 h-24 object-contain" : "w-16 h-16 object-contain"}
              />
            )}
            <div>
              <h1 className={`font-bold text-gray-900 ${isA4 ? "text-3xl" : "text-2xl"}`}>
                {settings.shop_name || "Boutique Manager"}
              </h1>
              {settings.shop_address && (
                <p className={`text-gray-600 max-w-xs ${isA4 ? "text-base" : "text-sm"}`}>{settings.shop_address}</p>
              )}
              {settings.shop_phone && (
                <p className={`text-gray-600 ${isA4 ? "text-base" : "text-sm"}`}>Ph: {settings.shop_phone}</p>
              )}
            </div>
          </div>
          <div className="text-right">
            <h2 className={`font-bold text-gray-800 ${isA4 ? "text-2xl" : "text-xl"}`}>INVOICE</h2>
            <p className={`font-semibold text-gray-700 ${isA4 ? "text-base" : "text-sm"}`}>{bill.bill_number}</p>
            <p className={`text-gray-600 ${isA4 ? "text-base" : "text-sm"}`}>Date: {formatDate(bill.date)}</p>
            {bill.delivery_date && (
              <p className={`text-gray-600 ${isA4 ? "text-base" : "text-sm"}`}>Delivery: {formatDate(bill.delivery_date)}</p>
            )}
          </div>
        </div>

        {/* Customer Info */}
        <div className={`bg-gray-100 rounded ${isA4 ? "mb-6 p-4" : "mb-4 p-3"}`}>
          <p className={`text-gray-600 ${isA4 ? "text-base" : "text-sm"}`}>Bill To:</p>
          <p className={`font-semibold ${isA4 ? "text-xl" : "text-lg"}`}>{bill.customer_name}</p>
          {bill.customer_phone && (
            <p className={`text-gray-600 ${isA4 ? "text-base" : "text-sm"}`}>Phone: {bill.customer_phone}</p>
          )}
        </div>

        {/* Services Table */}
        <table className={`w-full ${isA4 ? "mb-8 text-base" : "mb-4 text-sm"}`}>
          <thead>
            <tr className="border-b-2 border-gray-800">
              <th className={`text-left font-semibold ${isA4 ? "py-3" : "py-2"}`}>S.No</th>
              <th className={`text-left font-semibold ${isA4 ? "py-3" : "py-2"}`}>Service</th>
              <th className={`text-right font-semibold ${isA4 ? "py-3" : "py-2"}`}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {bill.services?.map((service, index) => (
              <tr key={index} className="border-b border-gray-300">
                <td className={isA4 ? "py-3" : "py-2"}>{index + 1}</td>
                <td className={isA4 ? "py-3" : "py-2"}>{service.service_type}</td>
                <td className={`text-right ${isA4 ? "py-3" : "py-2"}`}>{formatCurrency(service.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="flex justify-end">
          <div className={isA4 ? "w-80" : "w-64"}>
            <div className={`flex justify-between border-b border-gray-300 ${isA4 ? "py-2 text-lg" : "py-1"}`}>
              <span className="font-semibold">Total:</span>
              <span className="font-bold">{formatCurrency(bill.total_amount)}</span>
            </div>
            {bill.status === "advance" && bill.advance_amount > 0 && (
              <>
                <div className={`flex justify-between text-green-700 ${isA4 ? "py-2 text-lg" : "py-1"}`}>
                  <span>Advance Paid:</span>
                  <span>{formatCurrency(bill.advance_amount)}</span>
                </div>
                <div className={`flex justify-between font-bold text-red-700 border-t border-gray-800 ${isA4 ? "py-2 text-lg" : "py-1"}`}>
                  <span>Balance Due:</span>
                  <span>{formatCurrency(balanceDue)}</span>
                </div>
              </>
            )}
            {bill.status === "unpaid" && (
              <div className={`flex justify-between font-bold text-red-700 ${isA4 ? "py-2 text-lg" : "py-1"}`}>
                <span>Amount Due:</span>
                <span>{formatCurrency(bill.total_amount)}</span>
              </div>
            )}
            {bill.status === "paid" && (
              <div className={`flex justify-between font-bold text-green-700 ${isA4 ? "py-2 text-lg" : "py-1"}`}>
                <span>Status:</span>
                <span>PAID</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className={`border-t border-gray-300 text-center text-gray-500 ${isA4 ? "mt-12 pt-6 text-sm" : "mt-6 pt-4 text-xs"}`}>
          <p>Thank you for your business!</p>
        </div>
      </div>
    );
  }
);

InvoicePrint.displayName = "InvoicePrint";
