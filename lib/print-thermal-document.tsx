"use client";

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { fetchOrderByIdAction } from "@/app/pos/actions";
import { invoiceDate, invoiceDetails, money, paymentLabel, type InvoiceOrder } from "./invoice-format";

let printing = false;

export function ThermalDocument({ order, width }: { order: InvoiceOrder; width: "58" | "80" }) {
  const { items, taxRows, phone, customer, discount, delivery } = invoiceDetails(order);
  const cashDue = order.payment_method === "split" ? Number(order.cash_amount || 0) : Number(order.grand_total);
  const change = Math.max(0, Number(order.cash_received || 0) - cashDue);
  const quantity = items.reduce((sum, item) => sum + Number(item.quantity), 0);
  const date = new Date(order.created_at);
  const time = Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).format(date);
  const amount = (value: number) => money(value).replace(/^₹\s*/, "");
  return <article className="nd-thermal-document" style={{ width: width + "mm" }}>
    <style>{`
      .nd-thermal-document { box-sizing:border-box; padding:3mm; background:white; color:#000; font:bold 12px/1.35 'Courier New',monospace; overflow-wrap:anywhere; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .nd-thermal-document h1 { margin:0; font-size:18px; font-weight:900; }
      .nd-thermal-center { text-align:center; }
      .nd-thermal-logo { display:block; width:22mm; height:18mm; object-fit:cover; margin:0 auto 4px; filter:grayscale(1) invert(1) contrast(2); }
      .nd-thermal-rule { border:0; border-top:1px dashed #000; margin:5px 0; }
      .nd-thermal-row { display:flex; justify-content:space-between; gap:5px; }
      .nd-thermal-columns { display:grid; grid-template-columns:minmax(0,1fr) 12% 23% 25%; gap:2px; align-items:start; }
      .nd-thermal-columns > :nth-child(n+2) { text-align:right; }
      .nd-thermal-item { margin:2px 0; break-inside:avoid; }
      .nd-thermal-total { border-top:3px solid #000; border-bottom:3px solid #000; padding:4px 0; margin:4px 0; font-size:16px; font-weight:900; }
      ${width === "58" ? ".nd-thermal-document { font-size:10px; } .nd-thermal-total { font-size:14px; }" : ""}
    `}</style>
    <header className="nd-thermal-center"><img src="/logo.png" alt="Nandara logo" className="nd-thermal-logo" /><h1>NANDARA</h1><div>Fashion for Everyone</div><div>No: 64/4, Pallavaram Main Road</div><div>Kundrathur, Chennai - 600069</div><div>Ph: 93453 00470</div></header>
    <hr className="nd-thermal-rule" />
    <div className="nd-thermal-center" style={{ letterSpacing: 2 }}>INVOICE</div>
    <hr className="nd-thermal-rule" />
    <div>Bill No: {order.id}</div>
    <div className="nd-thermal-row"><span>Date: {invoiceDate(order.created_at).replace(/\//g, "-")}</span><span>{time}</span></div>
    <div>Name: {customer}{phone ? " · " + phone : ""}</div>
    <hr className="nd-thermal-rule" />
    <div className="nd-thermal-columns"><span>Item</span><span>Qty</span><span>Rate</span><span>Amount</span></div>
    <hr className="nd-thermal-rule" />
    {items.map((item, index) => <div className="nd-thermal-columns nd-thermal-item" key={item.id || index}>
      <span>{item.snapshot_name}</span><span>{item.quantity}</span><span>{amount(Number(item.snapshot_price))}</span><span>{amount(Number(item.snapshot_price) * Number(item.quantity))}</span>
    </div>)}
    <hr className="nd-thermal-rule" />
    <div className="nd-thermal-row"><span>Items: {items.length} &nbsp; Qty: {quantity}</span><span>{money(order.subtotal)}</span></div>
    {discount > 0 && <div className="nd-thermal-row"><span>Discount</span><span>-{money(discount)}</span></div>}
    {delivery > 0 && <div className="nd-thermal-row"><span>Delivery</span><span>{money(delivery)}</span></div>}
    {taxRows.map((row, index) => <div className="nd-thermal-row" key={index}><span>{row.label}</span><span>{money(row.amount)}</span></div>)}
    <div className="nd-thermal-row nd-thermal-total"><span>TOTAL</span><span>{money(order.grand_total)}</span></div>
    <div className="nd-thermal-row"><span>Paid Via</span><span>{paymentLabel(order.payment_method)}</span></div>
    {order.payment_method === "split" && <><div className="nd-thermal-row"><span>Cash</span><span>{money(order.cash_amount)}</span></div><div className="nd-thermal-row"><span>GPay</span><span>{money(order.gpay_amount)}</span></div></>}
    {order.payment_method !== "gpay" && Number(order.cash_received || 0) > 0 && <><div className="nd-thermal-row"><span>Cash received</span><span>{money(order.cash_received)}</span></div><div className="nd-thermal-row"><span>Change</span><span>{money(change)}</span></div></>}
    {order.status?.toUpperCase() === "COMPLETED" && <div className="nd-thermal-row"><span>Amount Paid</span><span>{money(order.grand_total)}</span></div>}
    <hr className="nd-thermal-rule" /><footer className="nd-thermal-center">thank you – come again<br />* * *</footer>
  </article>;
}

export async function printThermalDocument(id: string, width: "58" | "80", previewOrder?: InvoiceOrder) {
  if (printing) return;
  printing = true;
  const container = document.createElement("div");
  container.id = "receipt";
  container.style.cssText = "position:fixed;left:-10000px;top:0;";
  document.getElementById("print-page-style")?.remove();
  const pageStyle = document.createElement("style");
  pageStyle.id = "print-page-style";
  document.body.appendChild(container);
  const root = createRoot(container);
  let fallback: number | undefined;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (fallback) window.clearTimeout(fallback);
    window.removeEventListener("afterprint", cleanup);
    root.unmount();
    container.remove();
    pageStyle.remove();
    printing = false;
  };
  try {
    let order = previewOrder;
    if (!order) {
      const result = await fetchOrderByIdAction(id);
      if (!result?.success || !result.data) throw new Error("Receipt unavailable");
      order = result.data as InvoiceOrder;
    }
    const receiptOrder = order;
    flushSync(() => root.render(<ThermalDocument order={receiptOrder} width={width} />));
    const receipt = container.querySelector("article");
    if (!receipt) throw new Error("Receipt layout unavailable");
    await document.fonts.ready;
    await Promise.all(Array.from(receipt.querySelectorAll("img")).map((image) => image.decode().catch(() => {})));
    const height = receipt.getBoundingClientRect().height;
    if (!height) throw new Error("Receipt layout unavailable");
    const heightMm = Math.ceil(height * 25.4 / 96) + 2;
    // Chromium applies page size and margins to the top-level document.
    // Put these rules in the head and print this page with only the receipt visible.
    pageStyle.textContent = `
      @page { size:${width}mm ${heightMm}mm; margin:0; }
      @media print {
        html, body {
          display:block !important; position:static !important;
          width:${width}mm !important; min-width:0 !important; max-width:${width}mm !important;
          height:auto !important; min-height:0 !important; max-height:none !important;
          margin:0 !important; padding:0 !important; overflow:visible !important;
          background:white !important; page:auto !important;
        }
        body * { visibility:hidden !important; }
        body > * { display:none !important; }
        body > #receipt, #receipt * { visibility:visible !important; }
        body > #receipt {
          display:block !important; position:absolute !important;
          left:0 !important; top:0 !important; right:auto !important; bottom:auto !important;
          width:${width}mm !important; height:auto !important;
          margin:0 !important; padding:0 !important; transform:none !important;
          text-align:left !important; overflow:visible !important;
        }
        #receipt .nd-thermal-document {
          box-sizing:border-box !important; width:${width}mm !important; max-width:none !important;
          margin:0 !important; padding:3mm !important; box-shadow:none !important;
        }
      }
    `;
    document.head.appendChild(pageStyle);
    window.addEventListener("afterprint", cleanup, { once: true });
    fallback = window.setTimeout(cleanup, 600000);
    // Resolve the injected print styles before opening Chrome's preview.
    document.documentElement.getBoundingClientRect();
    window.print();
  } catch {
    cleanup();
    window.alert("Could not prepare the thermal receipt. Please try again.");
  }
}
