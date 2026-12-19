"use client";

import { use, useEffect, useRef, useState } from "react";
import { fetchOrderByIdAction } from "@/app/pos/actions";
import { invoiceDate, invoiceDetails, money, paymentLabel, type InvoiceOrder } from "@/lib/invoice-format";

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<InvoiceOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [width, setWidth] = useState<"58" | "80">("80");
  const [paperHeight, setPaperHeight] = useState(200);
  const receiptRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setWidth(new URLSearchParams(window.location.search).get("width") === "58" ? "58" : "80");
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setOrder(null);
    fetchOrderByIdAction(id)
      .then((result) => {
        if (active && result?.success && result.data) setOrder(result.data as InvoiceOrder);
      })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!order) return;
    const height = receiptRef.current?.getBoundingClientRect().height;
    if (height) setPaperHeight(Math.ceil(height * 25.4 / 96) + 2);
  }, [order, width]);

  useEffect(() => {
    if (!order) return;
    document.title = "Receipt " + order.id + " - Nandara";
    const query = new URLSearchParams(window.location.search);
    if (query.get("embedded") === "1" && window.parent !== window) {
      const frame = window.requestAnimationFrame(() => window.parent.postMessage({ type: "nandara:receipt-ready" }, window.location.origin));
      return () => window.cancelAnimationFrame(frame);
    }
    if (query.get("print") !== "true") return;
    const timer = window.setTimeout(() => window.print(), 250);
    return () => window.clearTimeout(timer);
  }, [order, width, paperHeight]);

  useEffect(() => {
    if (!loading && !order && new URLSearchParams(window.location.search).get("embedded") === "1" && window.parent !== window) {
      window.parent.postMessage({ type: "nandara:receipt-unavailable" }, window.location.origin);
    }
  }, [loading, order]);

  if (loading) return <p className="p-4">Loading receipt...</p>;
  if (!order) return <p className="p-4">Receipt unavailable.</p>;

  const { items, taxRows, phone, customer, discount, delivery } = invoiceDetails(order);
  const cashDue = order.payment_method === "split" ? Number(order.cash_amount || 0) : Number(order.grand_total);
  const change = Math.max(0, Number(order.cash_received || 0) - cashDue);

  return (
    <main className="receipt-page">
      <style>{`
        .receipt-page { background: #faf8f5; color: #000; min-height: 100vh; padding: 20px 0; font-family: 'Courier New', monospace; }
        .receipt-tools { width: 80mm; max-width: 100%; margin: 0 auto 12px; text-align: right; }
        .receipt-tools button { background: #8c6d23; color: white; border: 0; padding: 8px 14px; border-radius: 6px; cursor: pointer; }
        .thermal-receipt { box-sizing: border-box; width: ${width}mm; max-width: 100%; margin: 0 auto; padding: 3mm; background: white; font-size: 12px; line-height: 1.35; overflow-wrap: anywhere; }
        .thermal-receipt h1 { margin: 0; font-size: 22px; font-weight: bold; }
        .thermal-center { text-align: center; }
        .thermal-rule { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
        .thermal-row { display: flex; justify-content: space-between; gap: 6px; }
        .thermal-item { margin: 5px 0; break-inside: avoid; }
        .thermal-total { font-size: 15px; font-weight: bold; }
        @media print {
          @page { size: ${width}mm ${paperHeight}mm; margin: 0; }
          html, body { display: block !important; width: ${width}mm !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; background: white !important; }
          .receipt-page { min-height: 0; padding: 0; background: white; }
          .receipt-tools { display: none !important; }
          .thermal-receipt { width: ${width}mm; max-width: none; margin: 0; padding: 3mm; }
        }
      `}</style>
      <div className="receipt-tools"><button onClick={() => window.print()}>Print Receipt</button></div>
      <article className="thermal-receipt" ref={receiptRef}>
        <header className="thermal-center">
          <h1>NANDARA</h1>
          <div>Fashion for Everyone</div>
          <div>No: 64/4, Pallavaram Main Road</div>
          <div>Kundrathur, Chennai - 600069</div>
          <div>Ph: 93453 00470</div>
        </header>
        <hr className="thermal-rule" />
        <div>Bill: {order.id}</div>
        <div>Date: {invoiceDate(order.created_at)}</div>
        <div>Name: {customer}</div>
        {phone && <div>Phone: {phone}</div>}
        <hr className="thermal-rule" />
        <div className="thermal-row"><strong>Item / Qty x Rate</strong><strong>Amount</strong></div>
        <hr className="thermal-rule" />
        {items.map((item, index) => (
          <div className="thermal-item" key={item.id || index}>
            <div>{item.snapshot_name}</div>
            <div className="thermal-row">
              <span>{item.quantity} x {money(item.snapshot_price)}</span>
              <span>{money(Number(item.snapshot_price) * Number(item.quantity))}</span>
            </div>
          </div>
        ))}
        <hr className="thermal-rule" />
        <div className="thermal-row"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
        {discount > 0 && <div className="thermal-row"><span>Discount</span><span>-{money(discount)}</span></div>}
        {delivery > 0 && <div className="thermal-row"><span>Delivery</span><span>{money(delivery)}</span></div>}
        {taxRows.map((row, index) => <div className="thermal-row" key={index}><span>{row.label}</span><span>{money(row.amount)}</span></div>)}
        <hr className="thermal-rule" />
        <div className="thermal-row thermal-total"><span>TOTAL</span><span>{money(order.grand_total)}</span></div>
        <div className="thermal-row"><span>Payment</span><span>{paymentLabel(order.payment_method)}</span></div>
        {order.payment_method === "split" && <>
          <div className="thermal-row"><span>Cash</span><span>{money(order.cash_amount)}</span></div>
          <div className="thermal-row"><span>GPay</span><span>{money(order.gpay_amount)}</span></div>
        </>}
        {order.payment_method !== "gpay" && Number(order.cash_received || 0) > 0 && <>
          <div className="thermal-row"><span>Cash received</span><span>{money(order.cash_received)}</span></div>
          <div className="thermal-row"><span>Change</span><span>{money(change)}</span></div>
        </>}
        <hr className="thermal-rule" />
        <footer className="thermal-center">Thank you for visiting!<br />Visit again</footer>
      </article>
    </main>
  );
}
