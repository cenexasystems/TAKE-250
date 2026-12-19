import { amountInWords, displayInvoiceDate, invoiceDetails, money, paymentLabel, type InvoiceOrder } from "@/lib/invoice-format";

export default function InvoiceDocument({ order }: { order: InvoiceOrder }) {
  const { items, tax, taxRows, phone, customer, discount, delivery } = invoiceDetails(order);
  return (
    <article className="nd-document">
      <style>{`
        .nd-document { box-sizing:border-box; width:100%; max-width:800px; margin:0 auto; padding:32px; background:#fff; border:1px solid #d9dde1; border-radius:9px; color:#20252b; font:14px/1.5 Arial,Helvetica,sans-serif; }
        .nd-doc-head,.nd-doc-parties { display:flex; justify-content:space-between; gap:16px; }
        .nd-doc-head { padding-bottom:20px; border-bottom:1px solid #d9dde1; align-items:flex-start; }
        .nd-doc-logo { display:block; width:86px; height:70px; object-fit:cover; border-radius:3px; margin-bottom:8px; }
        .nd-doc-name { font-size:22px; line-height:1.2; font-weight:800; color:#8c6d23; margin:0 0 5px; }
        .nd-doc-meta { text-align:right; flex-shrink:0; }
        .nd-doc-badge { display:inline-block; padding:4px 11px; border:1px solid #d8c58a; border-radius:4px; background:#faf4e3; color:#5b4617; font-size:11px; font-weight:800; letter-spacing:.05em; }
        .nd-doc-muted { color:#566473; font-size:13px; }
        .nd-doc-parties { padding:16px 0; border-bottom:1px solid #d9dde1; }
        .nd-doc-label { font-size:10px; font-weight:700; text-transform:uppercase; color:#64748b; letter-spacing:.04em; margin:0 0 4px; }
        .nd-doc-customer { font-size:16px; font-weight:700; }
        .nd-doc-table { width:100%; border-collapse:collapse; margin:16px 0; font-size:13px; }
        .nd-doc-table th { background:#f5f6f7; color:#536170; font-size:10px; font-weight:700; text-transform:uppercase; padding:10px 8px; text-align:left; border-bottom:1px solid #d9dde1; }
        .nd-doc-table td { padding:11px 8px; border-bottom:1px solid #e5e7eb; vertical-align:top; }
        .nd-doc-table th:nth-child(n+3),.nd-doc-table td:nth-child(n+3) { text-align:right; }
        .nd-doc-bottom { display:grid; grid-template-columns:1.2fr 1fr; gap:32px; padding-top:8px; }
        .nd-doc-row { display:flex; justify-content:space-between; gap:10px; padding:4px 0; font-size:13px; }
        .nd-doc-words { font-style:italic; font-weight:600; margin:4px 0 14px; }
        .nd-doc-payment { border-top:1px solid #e5e7eb; padding-top:8px; }
        .nd-doc-notes { border-top:1px solid #e5e7eb; margin-top:10px; padding-top:8px; color:#566473; font-size:11px; }
        .nd-doc-notes p { margin:2px 0; }
        .nd-doc-total { border-top:2px solid #292929; margin-top:5px; padding-top:9px; font-size:17px; font-weight:800; }
        .nd-doc-footer { margin-top:28px; padding-top:12px; border-top:1px solid #d9dde1; color:#64748b; text-align:center; font-size:11px; }
        @media screen and (max-width:540px) {
          .nd-document { padding:15px 12px; }
          .nd-doc-head { gap:8px; }
          .nd-doc-meta { font-size:11px; }
          .nd-doc-muted { font-size:11px; }
          .nd-doc-table th,.nd-doc-table td { padding:8px 3px; font-size:10px; }
          .nd-doc-bottom { grid-template-columns:1fr; gap:14px; }
        }
        @media print {
          .nd-document { max-width:none; border:0; border-radius:0; padding:0; font-size:10pt; line-height:1.4; color:#20252b; }
          .nd-doc-head { padding-bottom:5mm; }
          .nd-doc-logo { width:24mm; height:19mm; margin-bottom:2mm; }
          .nd-doc-name { font-size:15pt; }
          .nd-doc-muted,.nd-doc-row,.nd-doc-table { font-size:9pt; }
          .nd-doc-label,.nd-doc-table th { font-size:8pt; }
          .nd-doc-parties { padding:4mm 0; }
          .nd-doc-table { margin:4mm 0; }
          .nd-doc-table th,.nd-doc-table td { padding:2.5mm 2mm; }
          .nd-doc-bottom { grid-template-columns:1.25fr .9fr; gap:10mm; padding-top:2mm; }
          .nd-doc-total { font-size:12pt; }
          .nd-doc-footer { margin-top:7mm; padding-top:3mm; font-size:7pt; }
          .nd-document { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
          .nd-doc-table thead { display:table-header-group; }
          .nd-doc-table tr,.nd-doc-bottom { break-inside:avoid; }
        }
      `}</style>
      <header className="nd-doc-head">
        <div>
          <img src="/logo.png" alt="Nandara logo" className="nd-doc-logo" />
          <div className="nd-doc-name">Nandara</div>
          <div className="nd-doc-muted">Fashion for Everyone<br />No: 64/4, Pallavaram Main Road, Kundrathur, Chennai - 600069<br />Phone: 93453 00470</div>
        </div>
        <div className="nd-doc-meta">
          <div className="nd-doc-badge">{tax > 0 ? "TAX INVOICE" : "INVOICE"}</div>
          <div style={{ marginTop: 7, fontWeight: 700 }}>#{order.id}</div>
          <div className="nd-doc-muted">{displayInvoiceDate(order.created_at)}<br />MODE: {paymentLabel(order.payment_method).toUpperCase()}</div>
        </div>
      </header>
      <section className="nd-doc-parties">
        <div><div className="nd-doc-label">Billed to</div><div className="nd-doc-customer">{customer}</div>{phone && <div className="nd-doc-muted">+91 {phone}</div>}</div>
        {order.source !== "ONLINE" && <div style={{ textAlign: "right" }}><div className="nd-doc-label">Place of supply</div><div className="nd-doc-muted">Tamil Nadu (33)</div></div>}
      </section>
      <table className="nd-doc-table">
        <thead><tr><th>#</th><th>Item description</th><th>Qty</th><th>Rate (₹)</th><th>Total (₹)</th></tr></thead>
        <tbody>{items.map((item, index) => <tr key={item.id || index}><td>{index + 1}</td><td>{item.snapshot_name}</td><td>{item.quantity}</td><td>{money(item.snapshot_price)}</td><td><strong>{money(Number(item.snapshot_price) * Number(item.quantity))}</strong></td></tr>)}</tbody>
      </table>
      <section className="nd-doc-bottom">
        <div>
          <div className="nd-doc-label">Amount in words</div>
          <div className="nd-doc-words">{amountInWords(Number(order.grand_total))}</div>
          <div className="nd-doc-payment">
            <div className="nd-doc-row"><span>Bill Total</span><strong>{money(order.grand_total)}</strong></div>
            <div className="nd-doc-row"><span>Paid Via</span><span>{paymentLabel(order.payment_method)}</span></div>
            {order.payment_method === "split" && <><div className="nd-doc-row"><span>Cash</span><span>{money(order.cash_amount)}</span></div><div className="nd-doc-row"><span>GPay</span><span>{money(order.gpay_amount)}</span></div></>}
            {order.status?.toUpperCase() === "COMPLETED" && <>
              <div className="nd-doc-row"><span>Total Paid</span><strong>{money(order.grand_total)}</strong></div>
              <div className="nd-doc-row"><span>Balance Due</span><strong style={{ color: "#078352" }}>{money(0)}</strong></div>
            </>}
          </div>
          <div className="nd-doc-notes">
            <strong>Terms &amp; Notes</strong>
            <p>• Thank you for choosing Nandara.</p>
            <p>• Please keep this invoice for your records.</p>
          </div>
        </div>
        <div>
          <div className="nd-doc-row"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
          {discount > 0 && <div className="nd-doc-row"><span>Discount</span><span>-{money(discount)}</span></div>}
          {delivery > 0 && <div className="nd-doc-row"><span>Delivery</span><span>{money(delivery)}</span></div>}
          {tax > 0 ? taxRows.map((row, index) => <div className="nd-doc-row" key={index}><span>{row.label}</span><span>{money(row.amount)}</span></div>) : <div className="nd-doc-row"><span>GST</span><span>Non-GST bill</span></div>}
          <div className="nd-doc-row nd-doc-total"><span>TOTAL</span><span>{money(order.grand_total)}</span></div>
        </div>
      </section>
      <footer className="nd-doc-footer">© {new Date(order.created_at).getFullYear()} Nandara · Powered by Cenexa Systems</footer>
    </article>
  );
}
