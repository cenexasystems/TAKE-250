"use client";

import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { fetchOrderByIdAction } from "@/app/pos/actions";
import { invoiceDate, invoiceDetails, money, paymentLabel, type InvoiceOrder } from "./invoice-format";

let printing = false;

export function ThermalDocument({ order, width, printing = false }: { order: InvoiceOrder; width: "58" | "80"; printing?: boolean }) {
  const { items, taxRows, phone, customer, discount, delivery } = invoiceDetails(order);
  const cashDue = order.payment_method === "split" ? Number(order.cash_amount || 0) : Number(order.grand_total);
  const change = Math.max(0, Number(order.cash_received || 0) - cashDue);
  return <article className="nd-thermal-document" style={{ width: width + "mm" }}>
    <style>{`
      .nd-thermal-document { box-sizing:border-box; padding:3mm; background:white; color:black; font:12px/1.4 'Courier New',monospace; overflow-wrap:anywhere; }
      .nd-thermal-document h1 { margin:0; font-size:20px; font-weight:bold; }
      .nd-thermal-center { text-align:center; }
      .nd-thermal-logo { display:block; width:22mm; height:18mm; object-fit:cover; margin:0 auto 4px; filter:grayscale(1) invert(1) contrast(2); }
      .nd-thermal-rule { border:0; border-top:1px dashed black; margin:7px 0; }
      .nd-thermal-row { display:flex; justify-content:space-between; gap:5px; }
      .nd-thermal-item { margin:5px 0; break-inside:avoid; }
      ${printing ? `@media print {
        html,body { page:auto !important; display:block !important; width:auto !important; min-width:0 !important; max-width:none !important; height:auto !important; min-height:0 !important; max-height:none !important; margin:0 !important; padding:0 !important; background:white !important; }
        body > :not(#nd-thermal-print-root) { display:none !important; }
        #nd-thermal-print-root { page:nd-thermal !important; display:block !important; position:static !important; inset:auto !important; float:none !important; transform:none !important; width:${width}mm !important; height:auto !important; min-height:0 !important; margin:0 !important; padding:0 !important; text-align:left !important; }
        .nd-thermal-document { margin:0 !important; max-width:none !important; }
      }` : ""}
    `}</style>
    <header className="nd-thermal-center"><img src="/logo.png" alt="Nandara logo" className="nd-thermal-logo" /><h1>NANDARA</h1><div>Fashion for Everyone</div><div>No: 64/4, Pallavaram Main Road</div><div>Kundrathur, Chennai - 600069</div><div>Ph: 93453 00470</div></header>
    <hr className="nd-thermal-rule" />
    <div>Bill: {order.id}</div><div>Date: {invoiceDate(order.created_at)}</div><div>Name: {customer}</div>{phone && <div>Phone: {phone}</div>}
    <hr className="nd-thermal-rule" />
    <div className="nd-thermal-row"><strong>Item / Qty x Rate</strong><strong>Amount</strong></div>
    <hr className="nd-thermal-rule" />
    {items.map((item, index) => <div className="nd-thermal-item" key={item.id || index}>
      <div>{item.snapshot_name}</div><div className="nd-thermal-row"><span>{item.quantity} x {money(item.snapshot_price)}</span><span>{money(Number(item.snapshot_price) * Number(item.quantity))}</span></div>
    </div>)}
    <hr className="nd-thermal-rule" />
    <div className="nd-thermal-row"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
    {discount > 0 && <div className="nd-thermal-row"><span>Discount</span><span>-{money(discount)}</span></div>}
    {delivery > 0 && <div className="nd-thermal-row"><span>Delivery</span><span>{money(delivery)}</span></div>}
    {taxRows.map((row, index) => <div className="nd-thermal-row" key={index}><span>{row.label}</span><span>{money(row.amount)}</span></div>)}
    <hr className="nd-thermal-rule" />
    <div className="nd-thermal-row" style={{ fontSize: 15, fontWeight: "bold" }}><span>TOTAL</span><span>{money(order.grand_total)}</span></div>
    <div className="nd-thermal-row"><span>Payment</span><span>{paymentLabel(order.payment_method)}</span></div>
    {order.payment_method === "split" && <><div className="nd-thermal-row"><span>Cash</span><span>{money(order.cash_amount)}</span></div><div className="nd-thermal-row"><span>GPay</span><span>{money(order.gpay_amount)}</span></div></>}
    {order.payment_method !== "gpay" && Number(order.cash_received || 0) > 0 && <><div className="nd-thermal-row"><span>Cash received</span><span>{money(order.cash_received)}</span></div><div className="nd-thermal-row"><span>Change</span><span>{money(change)}</span></div></>}
    <hr className="nd-thermal-rule" /><footer className="nd-thermal-center">Thank you for visiting!<br />Visit again</footer>
  </article>;
}

export async function printThermalDocument(id: string, width: "58" | "80", previewOrder?: InvoiceOrder) {
  if (printing) return;
  printing = true;
  const container = document.createElement("div");
  container.id = "nd-thermal-print-root";
  container.style.cssText = "position:fixed;left:-10000px;top:0;";
  const pageStyle = document.createElement("style");
  document.body.appendChild(container);
  const root = createRoot(container);
  let fallback: number | undefined;
  const cleanup = () => {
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
    flushSync(() => root.render(<ThermalDocument order={receiptOrder} width={width} printing />));
    await document.fonts.ready;
    await Promise.all(Array.from(container.querySelectorAll("img")).map((image) => image.decode().catch(() => {})));
    const height = container.querySelector("article")?.getBoundingClientRect().height;
    if (!height) throw new Error("Receipt layout unavailable");
    const heightMm = Math.ceil(height * 25.4 / 96) + 2;
    // A named page keeps invoice sheet margins from overriding the receipt.
    const marginBoxes = ["top-left-corner", "top-left", "top-center", "top-right", "top-right-corner", "right-top", "right-middle", "right-bottom", "bottom-right-corner", "bottom-right", "bottom-center", "bottom-left", "bottom-left-corner", "left-bottom", "left-middle", "left-top"];
    // Keep page rules in an unconditional stylesheet so the browser sees them
    // when it first calculates the print page size and margins.
    const emptyMargins = marginBoxes.map((box) => `@${box} { content: none !important; }`).join("\n");
    pageStyle.textContent = `@page { size: ${width}mm ${heightMm}mm !important; margin: 0 !important;
        ${emptyMargins}
      }
      @page nd-thermal { size: ${width}mm ${heightMm}mm !important; margin: 0 !important;
        ${emptyMargins}
      }`;
    document.head.appendChild(pageStyle);
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    window.addEventListener("afterprint", cleanup, { once: true });
    fallback = window.setTimeout(cleanup, 600000);
    window.print();
  } catch {
    cleanup();
    window.alert("Could not prepare the thermal receipt. Please try again.");
  }
}
