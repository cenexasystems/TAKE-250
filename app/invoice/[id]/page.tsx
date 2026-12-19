"use client";

import { use, useEffect, useState } from "react";
import { Copy, Download, Printer } from "lucide-react";
import { fetchOrderByIdAction } from "@/app/pos/actions";
import InvoiceDocument from "@/app/components/InvoiceDocument";
import PrintSettings from "@/app/components/PrintSettings";
import { printInvoiceDocument } from "@/lib/print-thermal-receipt";
import type { InvoiceOrder } from "@/lib/invoice-format";

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<InvoiceOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [embedded, setEmbedded] = useState(false);
  const [printPaper, setPrintPaper] = useState<"A4" | "A5">("A4");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => { setEmbedded(window.self !== window.top); }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setOrder(null);
    fetchOrderByIdAction(id)
      .then((result) => {
        if (active && result?.success && result.data) {
          setOrder(result.data as InvoiceOrder);
          document.title = "Invoice #" + result.data.id + " - Nandara";
        }
      })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get("printDocument") === "1" && window.parent !== window) {
      if (!loading && !order) window.parent.postMessage({ type: "nandara:receipt-unavailable" }, window.location.origin);
      if (!order) return;
      setPrintPaper(query.get("paper") === "A5" ? "A5" : "A4");
      let cancelled = false;
      const images = Array.from(document.images).map((img) => img.decode().catch(() => {}));
      void Promise.all(images).then(() => {
        if (!cancelled) window.parent.postMessage({ type: "nandara:receipt-ready" }, window.location.origin);
      });
      return () => { cancelled = true; };
    }
    if (order && (query.get("print") === "true" || window.location.hash === "#print")) {
      const timer = window.setTimeout(() => window.print(), 400);
      return () => window.clearTimeout(timer);
    }
  }, [loading, order]);

  const copyLink = async () => {
    const link = window.location.origin + window.location.pathname;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { window.prompt("Copy invoice link", link); }
  };
  const downloadPdf = async () => {
    if (!order || downloading) return;
    setDownloading(true);
    try {
      const { downloadInvoicePdf } = await import("@/lib/invoice-pdf");
      await downloadInvoicePdf(order);
    } catch { window.alert("Could not create the PDF. Please try again."); }
    finally { setDownloading(false); }
  };
  if (loading) return <div className="p-6 text-sm">Loading invoice...</div>;
  if (!order) return <div className="p-6 text-sm">Invoice unavailable. Please check the link or contact Nandara.</div>;

  return (
    <main className="nd-invoice-page">
      <style>{`
        .nd-invoice-page { min-height:100vh; padding:24px 16px; background:#f1f0ee; font-family:Arial,Helvetica,sans-serif; }
        .nd-invoice-actions { box-sizing:border-box; max-width:800px; margin:0 auto 16px; padding:10px 14px; display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; background:#fff; border:1px solid #dedede; border-radius:6px; }
        .nd-invoice-actions button { display:inline-flex; align-items:center; gap:6px; padding:8px 12px; border:1px solid #d9dde1; border-radius:6px; background:#fff; color:#20252b; font-size:13px; font-weight:600; cursor:pointer; }
        .nd-invoice-actions .nd-action-primary { background:#8c6d23; border-color:#8c6d23; color:#fff; }
        @media screen and (max-width:540px) { .nd-invoice-page { padding:12px 8px; } }
        @media print {
          /* Zero page margins suppress Chrome's automatic headers and footers. */
          @page { size:A4 portrait; margin:0; }
          html,body { display:block !important; min-height:0 !important; margin:0 !important; padding:0 !important; background:white !important; }
          .print-hide { display:none !important; }
          .nd-invoice-page { box-sizing:border-box; min-height:0; padding:15mm; background:white; -webkit-box-decoration-break:clone; box-decoration-break:clone; }
        }
      `}</style>
      {embedded && <style>{`
        @media screen {
          .nd-invoice-page { padding:40px 5.3%; }
          .nd-invoice-page .nd-document { max-width:none; padding:40px; }
        }
        @media screen and (max-width:540px) {
          .nd-invoice-page { padding:12px 8px; }
          .nd-invoice-page .nd-document { padding:15px 12px; }
        }
      `}</style>}
      {printPaper === "A5" && <style>{`@media print { @page { size:A5 portrait; margin:0; } .nd-invoice-page { padding:10mm; } }`}</style>}
      {!embedded && <nav className="nd-invoice-actions print-hide" aria-label="Invoice actions">
        <button type="button" onClick={copyLink}><Copy size={15} /> {copied ? "Link copied" : "Copy Link"}</button>
        <button type="button" onClick={downloadPdf} disabled={downloading}><Download size={15} /> {downloading ? "Preparing PDF..." : "Download PDF"}</button>
        <button type="button" className="nd-action-primary" onClick={() => setSettingsOpen(true)}><Printer size={15} /> Print</button>
      </nav>}
      <InvoiceDocument order={order} />
      {settingsOpen && <PrintSettings onClose={() => setSettingsOpen(false)} onPrint={(options) => {
        setSettingsOpen(false);
        printInvoiceDocument(id, options);
      }} />}
    </main>
  );
}
