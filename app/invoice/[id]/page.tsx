"use client";

import { use, useEffect, useState } from "react";
import { Copy, Download } from "lucide-react";
import { fetchOrderByIdAction } from "@/app/pos/actions";
import { invoiceDate, invoiceDetails, money, paymentLabel, type InvoiceOrder } from "@/lib/invoice-format";

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<InvoiceOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [embedded, setEmbedded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setEmbedded(window.self !== window.top);
  }, []);

  const copyLink = async () => {
    const link = window.location.origin + window.location.pathname;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy invoice link", link);
    }
  };

  const downloadPdf = async () => {
    if (!order || downloading) return;
    setDownloading(true);
    try {
      const { downloadInvoicePdf } = await import("@/lib/invoice-pdf");
      await downloadInvoicePdf(order);
    } catch {
      window.alert("Could not create the PDF. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setOrder(null);
    fetchOrderByIdAction(id)
      .then((result) => {
        if (!active) return;
        if (result?.success && result.data) {
          setOrder(result.data as InvoiceOrder);
          document.title = "Invoice #" + result.data.id + " - Nandara";
        }
      })
      .catch(() => {
        // The customer sees the invoice unavailable state below.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!order) return;

    const printInvoice = () => window.setTimeout(() => window.print(), 100);
    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin === window.location.origin &&
        event.source === window.parent &&
        event.data?.type === "nandara:print-invoice"
      ) {
        if (event.data.action === "download") {
          void import("@/lib/invoice-pdf")
            .then(({ downloadInvoicePdf }) => downloadInvoicePdf(order))
            .catch(() => window.alert("Could not create the PDF. Please try again."));
        } else {
          printInvoice();
        }
      }
    };
    window.addEventListener("message", handleMessage);
    const query = new URLSearchParams(window.location.search);
    let timer: number | undefined;
    if (query.get("print") === "true" || window.location.hash === "#print") {
      timer = window.setTimeout(() => window.print(), 400);
    }
    return () => {
      window.removeEventListener("message", handleMessage);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [order]);

  if (loading) {
    return <div className="min-h-screen bg-[#f4f4f4] p-6 text-sm text-neutral-600">Loading invoice...</div>;
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#f4f4f4] p-6 text-sm text-neutral-600">
        Invoice unavailable. Please check the link or contact Nandara.
      </div>
    );
  }

  const { items, tax, taxLabel, phone, customer, discount, delivery } = invoiceDetails(order);

  return (
    <main className="nandara-invoice-page">
      <style>{`
        .nandara-invoice-page {
          min-height: 100vh;
          padding: 24px 16px;
          background: #f2f2f2;
          color: #202a35;
          font-family: Arial, Helvetica, sans-serif;
        }
        .nandara-invoice-actions {
          box-sizing: border-box;
          max-width: 900px;
          margin: 0 auto 16px;
          padding: 12px 16px;
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 8px;
          background: #fff;
          border: 1px solid #dedede;
          border-radius: 8px;
        }
        .nandara-invoice-actions button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 9px 14px;
          border: 1px solid #d9dde1;
          border-radius: 6px;
          background: #fff;
          color: #202a35;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }
        .nandara-invoice-actions .download-pdf {
          background: #8c6d23;
          border-color: #8c6d23;
          color: #fff;
        }
        .nandara-invoice-actions button:disabled { opacity: 0.65; cursor: wait; }
        .nandara-invoice-sheet {
          box-sizing: border-box;
          width: 100%;
          max-width: 900px;
          min-height: 1000px;
          margin: 0 auto;
          padding: 38px 40px;
          background: #fff;
          border: 1px solid #dedede;
          border-radius: 8px;
          display: flex;
          flex-direction: column;
        }
        .nandara-invoice-top {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          color: #616c78;
          font-size: 13px;
          font-weight: 700;
          padding-bottom: 24px;
          border-bottom: 1px solid #d9dde1;
        }
        .nandara-invoice-seller {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
          padding: 30px 0;
        }
        .nandara-invoice-brand {
          display: flex;
          align-items: center;
          gap: 16px;
          min-width: 0;
        }
        .nandara-invoice-logo {
          width: 88px;
          height: 88px;
          flex: 0 0 88px;
          object-fit: contain;
        }
        .nandara-invoice-brand h1 {
          margin: 0 0 5px;
          color: #8c6d23;
          font-size: 23px;
          line-height: 1.2;
          font-weight: 700;
        }
        .nandara-invoice-muted {
          color: #626d78;
          font-size: 13px;
          line-height: 1.55;
        }
        .nandara-invoice-meta {
          text-align: right;
          white-space: nowrap;
        }
        .nandara-invoice-billto {
          padding: 20px 22px;
          border-radius: 9px;
          background: #faf8f5;
          margin: 0 0 30px;
        }
        .nandara-invoice-label {
          margin: 0 0 5px;
          color: #626d78;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
        }
        .nandara-invoice-customer {
          margin: 0 0 3px;
          font-size: 17px;
          font-weight: 700;
        }
        .nandara-invoice-table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          font-size: 13px;
        }
        .nandara-invoice-table th {
          padding: 12px 10px;
          background: #8c6d23;
          color: #fff;
          text-align: left;
          font-size: 11px;
          text-transform: uppercase;
        }
        .nandara-invoice-table td {
          padding: 14px 10px;
          border-bottom: 1px solid #e1e4e7;
          vertical-align: top;
          overflow-wrap: anywhere;
        }
        .nandara-invoice-table th:nth-last-child(-n+3),
        .nandara-invoice-table td:nth-last-child(-n+3) {
          text-align: right;
        }
        .nandara-invoice-table td:last-child { font-weight: 700; }
        .nandara-invoice-summary {
          width: min(360px, 100%);
          margin: 34px 0 0 auto;
          font-size: 14px;
        }
        .nandara-invoice-summary-row {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          padding: 6px 0;
        }
        .nandara-invoice-total {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          border-top: 3px solid #d4af37;
          margin-top: 9px;
          padding-top: 12px;
          color: #8c6d23;
          font-size: 21px;
          font-weight: 700;
        }
        .nandara-invoice-footer {
          margin-top: auto;
          padding-top: 40px;
          text-align: center;
          color: #8c6d23;
          font-size: 12px;
          font-weight: 700;
        }
        .nandara-invoice-footer span {
          display: block;
          border-top: 1px solid #d9dde1;
          padding-top: 18px;
        }
        @media screen and (max-width: 600px) {
          .nandara-invoice-page { padding: 0; }
          .nandara-invoice-sheet {
            min-height: 100vh;
            padding: 20px 14px;
            border: 0;
            border-radius: 0;
          }
          .nandara-invoice-top { font-size: 11px; padding-bottom: 14px; gap: 8px; }
          .nandara-invoice-seller { flex-direction: column; padding: 20px 0; gap: 12px; }
          .nandara-invoice-brand { gap: 10px; }
          .nandara-invoice-logo { width: 58px; height: 58px; flex-basis: 58px; }
          .nandara-invoice-brand h1 { font-size: 18px; }
          .nandara-invoice-muted { font-size: 12px; }
          .nandara-invoice-meta { text-align: left; }
          .nandara-invoice-billto { padding: 14px; margin-bottom: 20px; }
          .nandara-invoice-table { font-size: 11px; }
          .nandara-invoice-table th, .nandara-invoice-table td { padding: 8px 4px; }
          .nandara-invoice-table th { font-size: 9px; }
          .nandara-invoice-number-col { display: none; }
          .nandara-invoice-summary { margin-top: 22px; }
        }
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          html, body {
            background: #fff !important;
            color: #202a35 !important;
            margin: 0 !important;
            padding: 0 !important;
            min-height: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-hide { display: none !important; }
          .nandara-invoice-page { min-height: 0; padding: 0; background: #fff; }
          .nandara-invoice-sheet {
            width: 100%;
            max-width: none;
            min-height: 268mm;
            margin: 0;
            padding: 0;
            border: 0;
            border-radius: 0;
          }
          .nandara-invoice-table thead { display: table-header-group; }
          .nandara-invoice-table tr, .nandara-invoice-summary { break-inside: avoid; }
        }
      `}</style>

      {!embedded && (
        <nav className="nandara-invoice-actions print-hide" aria-label="Invoice actions">
          <button type="button" onClick={copyLink}>
            <Copy size={16} /> {copied ? "Link copied" : "Copy Link"}
          </button>
          <button type="button" className="download-pdf" onClick={downloadPdf} disabled={downloading}>
            <Download size={16} /> {downloading ? "Preparing PDF..." : "Download PDF"}
          </button>
        </nav>
      )}

      <article className="nandara-invoice-sheet">
        <div className="nandara-invoice-top">
          <span>{tax > 0 ? "TAX INVOICE" : "INVOICE"}</span>
          <span>Invoice: #{order.id}</span>
        </div>

        <section className="nandara-invoice-seller">
          <div className="nandara-invoice-brand">
            <img src="/logo.png" alt="Nandara logo" className="nandara-invoice-logo" />
            <div>
              <h1>Nandara</h1>
              <div className="nandara-invoice-muted">
                Fashion for Everyone<br />
                No: 64/4, Pallavaram Main Road, Kundrathur, Chennai - 600069<br />
                Phone: 93453 00470
              </div>
            </div>
          </div>
          <div className="nandara-invoice-meta nandara-invoice-muted">
            Date: {invoiceDate(order.created_at)}<br />
            Payment: {paymentLabel(order.payment_method)}
          </div>
        </section>

        <section className="nandara-invoice-billto">
          <p className="nandara-invoice-label">Bill to</p>
          <p className="nandara-invoice-customer">{customer}</p>
          <div className="nandara-invoice-muted">
            {phone ? "Mobile Number: +91 " + phone : "Walk-in customer"}<br />
            Order source: {order.source === "ONLINE" ? "Online" : "POS Counter"}
          </div>
        </section>

        <table className="nandara-invoice-table">
          <colgroup>
            <col className="nandara-invoice-number-col" style={{ width: "7%" }} />
            <col style={{ width: "43%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "19%" }} />
            <col style={{ width: "19%" }} />
          </colgroup>
          <thead>
            <tr>
              <th className="nandara-invoice-number-col">#</th>
              <th>Item description</th>
              <th>Qty</th>
              <th>Rate</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={item.id || index}>
                <td className="nandara-invoice-number-col">{index + 1}</td>
                <td>{item.snapshot_name}</td>
                <td>{item.quantity}</td>
                <td>{money(item.snapshot_price)}</td>
                <td>{money(Number(item.snapshot_price) * Number(item.quantity))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="nandara-invoice-summary">
          <div className="nandara-invoice-summary-row"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
          {discount > 0 && (
            <div className="nandara-invoice-summary-row">
              <span>Discount{order.discount_type === "PERCENT" ? " (" + order.discount_value + "%)" : ""}</span>
              <span>-{money(discount)}</span>
            </div>
          )}
          <div className="nandara-invoice-summary-row"><span>Delivery</span><span>{delivery ? money(delivery) : "FREE"}</span></div>
          {tax > 0 && (
            <div className="nandara-invoice-summary-row"><span>{taxLabel}</span><span>{money(tax)}</span></div>
          )}
          <div className="nandara-invoice-total"><span>TOTAL</span><span>{money(order.grand_total)}</span></div>
          {order.payment_method === "split" && (
            <>
              <div className="nandara-invoice-summary-row"><span>Cash</span><span>{money(order.cash_amount)}</span></div>
              <div className="nandara-invoice-summary-row"><span>GPay</span><span>{money(order.gpay_amount)}</span></div>
            </>
          )}
        </section>

        <footer className="nandara-invoice-footer"><span>THANK YOU FOR SHOPPING WITH US</span></footer>
      </article>
    </main>
  );
}
