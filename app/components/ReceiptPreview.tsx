"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";
import { fetchOrderByIdAction } from "@/app/pos/actions";
import { ThermalDocument, printThermalDocument } from "@/lib/print-thermal-document";
import type { InvoiceOrder } from "@/lib/invoice-format";

export default function ReceiptPreview({ id, onClose }: { id: string; onClose: () => void }) {
  const [order, setOrder] = useState<InvoiceOrder | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setOrder(null);
    fetchOrderByIdAction(id)
      .then((result) => { if (active && result?.success && result.data) setOrder(result.data as InvoiceOrder); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return createPortal(
    <div className="nd-receipt-overlay" onMouseDown={onClose}>
      <style>{`
        .nd-receipt-overlay { position:fixed; inset:0; z-index:1000; display:flex; align-items:center; justify-content:center; padding:16px; background:#0009; backdrop-filter:blur(3px); font-family:Arial,Helvetica,sans-serif; color:#20252b; }
        .nd-receipt-dialog { width:min(100%,440px); max-height:92vh; display:flex; flex-direction:column; overflow:hidden; background:white; border-radius:16px; box-shadow:0 18px 60px #0004; }
        .nd-receipt-head,.nd-receipt-foot { display:flex; align-items:center; gap:10px; padding:14px 20px; }
        .nd-receipt-head { background:linear-gradient(110deg,#fff,#f5ebd0); font-weight:800; }
        .nd-receipt-head button { margin-left:auto; background:white; border:1px solid #ddd; border-radius:8px; padding:7px; cursor:pointer; }
        .nd-receipt-view { overflow:auto; padding:20px 12px; background:#eceae6; }
        .nd-receipt-view .nd-thermal-document { max-width:100%; margin:0 auto; box-shadow:0 1px 5px #0002; }
        .nd-receipt-foot { justify-content:flex-end; border-top:1px solid #ddd; }
        .nd-receipt-foot button { display:flex; align-items:center; gap:7px; background:#8c6d23; color:white; padding:10px 15px; border:0; border-radius:9px; font-weight:700; cursor:pointer; }
        .nd-receipt-foot button:disabled { opacity:.5; cursor:default; }
        @media print { .nd-receipt-overlay { display:none !important; } }
      `}</style>
      <section className="nd-receipt-dialog" role="dialog" aria-modal="true" aria-label="Receipt preview" onMouseDown={(event) => event.stopPropagation()}>
        <header className="nd-receipt-head"><Printer size={19} /> RECEIPT PREVIEW <button type="button" onClick={onClose} aria-label="Close receipt preview"><X size={18} /></button></header>
        <div className="nd-receipt-view">
          {loading ? <p>Loading receipt...</p> : order ? <ThermalDocument order={order} width="80" /> : <p>Receipt unavailable.</p>}
        </div>
        <footer className="nd-receipt-foot"><button type="button" disabled={!order || loading} onClick={() => { if (order) void printThermalDocument(id, "80", order); }}><Printer size={16} /> Print Receipt</button></footer>
      </section>
    </div>, document.body,
  );
}
