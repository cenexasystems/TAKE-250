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
  status?: string;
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

export function amountInWords(value: number) {
  const small = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const words = (n: number): string => {
    if (n < 20) return small[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? " " + small[n % 10] : "");
    for (const [size, label] of [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"], [100, "Hundred"]] as const) {
      if (n >= size) return words(Math.floor(n / size)) + " " + label + (n % size ? " " + words(n % size) : "");
    }
    return "";
  };
  const paiseTotal = Math.round(Math.max(0, Number(value) || 0) * 100);
  const rupees = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;
  return words(rupees) + " Rupees" + (paise ? " and " + words(paise) + " Paise" : "") + " Only";
}

export function displayInvoiceDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(date);
}

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function isTaxItemName(name?: string) {
  return /^(GST|CGST|SGST|IGST)(?:\s*\(|\s*@|\s*$)/i.test(name || "");
}

export function taxBreakdown(taxItems: { name: string; amount: number }[]) {
  return taxItems.flatMap(({ name, amount }) => {
    const total = roundMoney(amount);
    if (total < 0) return [];
    if (!/^GST(?:\s*\(|\s*@|\s*$)/i.test(name)) return [{ label: name, amount: total }];
    const rate = name.match(/(\d+(?:\.\d+)?)\s*%/);
    const halfRate = rate ? ` (${Number((Number(rate[1]) / 2).toFixed(4))}%)` : "";
    const cgst = roundMoney(total / 2);
    return [
      { label: "CGST" + halfRate, amount: cgst },
      { label: "SGST" + halfRate, amount: roundMoney(total - cgst) },
    ];
  });
}

export function invoiceDetails(order: InvoiceOrder) {
  const items = (order.order_items || []).filter((item) => !isTaxItemName(item.snapshot_name));
  const taxItems = (order.order_items || []).filter((item) => isTaxItemName(item.snapshot_name));
  const tax = roundMoney(taxItems.reduce((sum, item) => sum + Number(item.snapshot_price) * Number(item.quantity), 0));
  const taxRows = taxBreakdown(taxItems.map((item) => ({ name: item.snapshot_name, amount: Number(item.snapshot_price) * Number(item.quantity) })));
  const phone = (order.customers?.phone || "").split("_")[0].replace(/\D/g, "").slice(-10);
  return {
    items,
    tax,
    taxRows,
    taxLabel: taxItems[0]?.snapshot_name || "GST",
    phone,
    customer: order.customers?.name || "Cash Customer",
    discount: Number(order.discount_amount || 0),
    delivery: Number(order.delivery_fee || 0),
  };
}
