import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import { amountInWords, displayInvoiceDate, invoiceDetails, money, paymentLabel, type InvoiceOrder } from "./invoice-format";

async function logoDataUrl() {
  const response = await fetch("/logo.png");
  if (!response.ok) throw new Error("Logo unavailable");
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Logo unavailable"));
    reader.readAsDataURL(blob);
  });
}

export async function downloadInvoicePdf(order: InvoiceOrder) {
  const [pdfModule, fontModule, logo] = await Promise.all([
    import("pdfmake/build/pdfmake"), import("pdfmake/build/vfs_fonts"), logoDataUrl(),
  ]);
  const pdf = (pdfModule as unknown as { default?: typeof pdfModule }).default || pdfModule;
  const fonts = (fontModule as unknown as { default?: Record<string, string> }).default || (fontModule as unknown as Record<string, string>);
  const { items, tax, taxRows, phone, customer, discount, delivery } = invoiceDetails(order);
  const muted = "#566473";
  const line = "#d9dde1";
  const label = (text: string): Content => ({ text: text.toUpperCase(), bold: true, color: muted, fontSize: 9, margin: [0, 0, 0, 4] });
  const row = (name: string, value: string): Content => ({ columns: [{ text: name, color: muted }, { text: value, alignment: "right" }], margin: [0, 3, 0, 3] });
  const table: TableCell[][] = [
    ["#", "ITEM DESCRIPTION", "QTY", "RATE (₹)", "TOTAL (₹)"].map((text, i) => ({ text, bold: true, color: muted, fillColor: "#f5f6f7", fontSize: 9, alignment: (i > 1 ? "right" : "left") as "right" | "left" })),
    ...items.map((item, i): TableCell[] => [
      { text: String(i + 1), color: muted }, { text: item.snapshot_name },
      { text: String(item.quantity), alignment: "right" },
      { text: money(item.snapshot_price), alignment: "right" },
      { text: money(Number(item.snapshot_price) * Number(item.quantity)), alignment: "right", bold: true },
    ]),
  ];
  const definition: TDocumentDefinitions = {
    pageSize: "A4", pageMargins: [43, 43, 43, 43],
    info: { title: "Invoice " + order.id, author: "Nandara" },
    defaultStyle: { font: "Roboto", fontSize: 10, color: "#20252b" }, images: { nandaraLogo: logo },
    content: [
      { columns: [
        { width: "*", stack: [
          { image: "nandaraLogo", fit: [70, 58], margin: [0, 0, 0, 6] },
          { text: "Nandara", bold: true, fontSize: 17, color: "#8c6d23" },
          { text: "Fashion for Everyone\nNo: 64/4, Pallavaram Main Road, Kundrathur, Chennai - 600069\nPhone: 93453 00470", color: muted },
        ] },
        { width: 130, alignment: "right", stack: [
          { text: tax > 0 ? "TAX INVOICE" : "INVOICE", bold: true, color: "#8c6d23", fontSize: 12 },
          { text: "#" + order.id, bold: true, margin: [0, 6, 0, 2] },
          { text: displayInvoiceDate(order.created_at) + "\nMODE: " + paymentLabel(order.payment_method).toUpperCase(), color: muted },
        ] },
      ], margin: [0, 0, 0, 16] },
      { columns: [
        { width: "*", stack: [label("Billed to"), { text: customer, bold: true, fontSize: 12 }, ...(phone ? [{ text: "+91 " + phone, color: muted }] : [])] },
        ...(order.source !== "ONLINE" ? [{ width: 120, alignment: "right" as const, stack: [label("Place of supply"), { text: "Tamil Nadu (33)" }] }] : []),
      ], margin: [0, 0, 0, 16] },
      { table: { headerRows: 1, dontBreakRows: true, widths: [20, "*", 30, 65, 70], body: table }, layout: "lightHorizontalLines", margin: [0, 0, 0, 18] },
      { columns: [
        { width: "*", stack: [
          label("Amount in words"), { text: amountInWords(Number(order.grand_total)), italics: true, bold: true, margin: [0, 0, 0, 12] },
          row("Bill Total", money(order.grand_total)), row("Paid Via", paymentLabel(order.payment_method)),
          ...(order.payment_method === "split" ? [row("Cash", money(order.cash_amount)), row("GPay", money(order.gpay_amount))] : []),
          ...(order.status?.toUpperCase() === "COMPLETED" ? [row("Total Paid", money(order.grand_total)), row("Balance Due", money(0))] : []),
          { text: "Terms & Notes", bold: true, color: muted, margin: [0, 10, 0, 3] },
          { text: "• Thank you for choosing Nandara.\n• Please keep this invoice for your records.", color: muted, fontSize: 9 },
        ] },
        { width: "*", stack: [
          row("Subtotal", money(order.subtotal)), ...(discount > 0 ? [row("Discount", "-" + money(discount))] : []),
          ...(delivery > 0 ? [row("Delivery", money(delivery))] : []),
          ...(tax > 0 ? taxRows.map((entry) => row(entry.label, money(entry.amount))) : [row("GST", "Non-GST bill")]),
          { columns: [{ text: "TOTAL", bold: true, fontSize: 15 }, { text: money(order.grand_total), bold: true, fontSize: 15, alignment: "right" }], margin: [0, 8, 0, 0] },
        ] },
      ], columnGap: 24 },
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: 509, y2: 0, lineWidth: 0.7, lineColor: line }], margin: [0, 20, 0, 8] },
      { text: "© " + new Date(order.created_at).getFullYear() + " Nandara · Powered by Cenexa Systems", alignment: "center", color: muted, fontSize: 8 },
    ],
  };
  pdf.createPdf(definition, undefined, undefined, fonts).download("Invoice-" + order.id.replace(/[^a-zA-Z0-9_-]/g, "_") + ".pdf");
}
