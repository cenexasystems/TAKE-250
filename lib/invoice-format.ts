export type InvoiceItem = {
  id?: string;
  snapshot_name: string;
  snapshot_price: number;
  quantity: number;
};

export type InvoiceOrder = {
  id: string;
  created_at: string;
  source: string;
  subtotal: number;
  discount_type?: string;
  discount_value?: number;
  discount_amount?: number;
  delivery_fee?: number;
  grand_total: number;
  payment_method?: string;
  cash_amount?: number;
  gpay_amount?: number;
  cash_received?: number;
  customers?: { name?: string | null; phone?: string | null } | null;
  order_items?: InvoiceItem[];
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money(value: number | undefined) {
  return currency.format(Number(value || 0));
}

export function invoiceDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function paymentLabel(method?: string) {
  if (method === "split") return "Cash + GPay";
  if (method === "gpay") return "GPay";
  return "Cash";
}

export function invoiceDetails(order: InvoiceOrder) {
  const items = (order.order_items || []).filter((item) => !item.snapshot_name?.startsWith("GST"));
  const taxItems = (order.order_items || []).filter((item) => item.snapshot_name?.startsWith("GST"));
  const tax = taxItems.reduce((sum, item) => sum + Number(item.snapshot_price) * Number(item.quantity), 0);
  const phone = (order.customers?.phone || "").split("_")[0].replace(/\D/g, "").slice(-10);
  return {
    items,
    tax,
    taxLabel: taxItems[0]?.snapshot_name || "GST",
    phone,
    customer: order.customers?.name || "Cash Customer",
    discount: Number(order.discount_amount || 0),
    delivery: Number(order.delivery_fee || 0),
  };
}
