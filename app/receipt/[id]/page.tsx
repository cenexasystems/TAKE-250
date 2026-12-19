"use client";

import { use, useEffect, useRef, useState } from "react";
import { fetchOrderByIdAction } from "@/app/pos/actions";
import { ThermalDocument } from "@/lib/print-thermal-document";
import type { InvoiceOrder } from "@/lib/invoice-format";

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<InvoiceOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [width, setWidth] = useState<"58" | "80">("80");
  const [paperHeight, setPaperHeight] = useState(200);
  const receiptRef = useRef<HTMLDivElement>(null);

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
    const query = new URLSearchParams(window.location.search);
    if (!order) {
      if (!loading && query.get("embedded") === "1" && window.parent !== window) {
        window.parent.postMessage({ type: "nandara:receipt-unavailable" }, window.location.origin);
      }
      return;
    }
    document.title = "Receipt " + order.id + " - Nandara";
    if (query.get("embedded") === "1" && window.parent !== window) {
      const frame = window.requestAnimationFrame(() => window.parent.postMessage({ type: "nandara:receipt-ready" }, window.location.origin));
      return () => window.cancelAnimationFrame(frame);
    }
    if (query.get("print") === "true") {
      const timer = window.setTimeout(() => window.print(), 250);
      return () => window.clearTimeout(timer);
    }
  }, [loading, order, paperHeight]);

  if (loading) return <p className="p-4">Loading receipt...</p>;
  if (!order) return <p className="p-4">Receipt unavailable.</p>;

  return (
    <main className="receipt-page">
      <style>{`
        .receipt-page { min-height:100vh; padding:20px 0; background:#faf8f5; color:#000; }
        .receipt-tools { width:${width}mm; max-width:100%; margin:0 auto 12px; text-align:right; }
        .receipt-tools button { background:#8c6d23; color:white; border:0; padding:8px 14px; border-radius:6px; cursor:pointer; }
        .receipt-content { width:${width}mm; max-width:100%; margin:0 auto; }
        @media print {
          @page { size:${width}mm ${paperHeight}mm; margin:0; }
          html,body { display:block !important; width:${width}mm !important; min-height:0 !important; margin:0 !important; padding:0 !important; background:white !important; }
          .receipt-page { min-height:0; padding:0; background:white; }
          .receipt-tools { display:none !important; }
          .receipt-content { max-width:none; margin:0; }
        }
      `}</style>
      <div className="receipt-tools"><button onClick={() => window.print()}>Print Receipt</button></div>
      <div className="receipt-content" ref={receiptRef}><ThermalDocument order={order} width={width} /></div>
    </main>
  );
}
