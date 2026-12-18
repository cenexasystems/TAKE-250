import type { Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import { invoiceDate, invoiceDetails, money, paymentLabel, type InvoiceOrder } from "./invoice-format";

const accent = "#8c6d23";
const gold = "#d4af37";
const muted = "#626d78";
const line = "#d9dde1";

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
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
    logoDataUrl(),
  ]);
  const pdf = (pdfModule as unknown as { default?: typeof pdfModule }).default || pdfModule;
  const fonts = (fontModule as unknown as { default?: Record<string, string> }).default
    || (fontModule as unknown as Record<string, string>);
  const { items, tax, taxLabel, phone, customer, discount, delivery } = invoiceDetails(order);

  const tableRows: TableCell[][] = [
    ["#", "ITEM DESCRIPTION", "QTY", "RATE", "AMOUNT"].map((text, index) => ({
      text,
      bold: true,
      color: "#ffffff",
      fillColor: accent,
      fontSize: 9,
      alignment: (index > 1 ? "right" : "left") as "right" | "left",
    })),
    ...items.map((item, index): TableCell[] => [
      { text: String(index + 1), color: muted },
      { text: item.snapshot_name, bold: true },
      { text: String(item.quantity), alignment: "right" },
      { text: money(item.snapshot_price), alignment: "right" },
      { text: money(Number(item.snapshot_price) * Number(item.quantity)), alignment: "right", bold: true },
    ]),
  ];

  const summaryRow = (label: string, value: string): Content => ({
    columns: [
      { text: label, color: muted },
      { text: value, alignment: "right" },
    ],
    margin: [0, 3, 0, 3],
  });

  const definition: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [42, 40, 42, 52],
    info: { title: "Invoice " + order.id, author: "Nandara" },
    defaultStyle: { font: "Roboto", fontSize: 10, color: "#202a35" },
    images: { nandaraLogo: logo },
    content: [
      {
        columns: [
          { text: tax > 0 ? "TAX INVOICE" : "INVOICE", bold: true, color: muted },
          { text: "Invoice: #" + order.id, bold: true, color: muted, alignment: "right" },
        ],
        margin: [0, 0, 0, 18],
      },
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: 511, y2: 0, lineWidth: 0.7, lineColor: line }], margin: [0, 0, 0, 24] },
      {
        columns: [
          { image: "nandaraLogo", fit: [62, 62], width: 76 },
          {
            width: "*",
            stack: [
              { text: "Nandara", color: accent, fontSize: 17, bold: true, margin: [0, 0, 0, 5] },
              { text: "Fashion for Everyone", color: muted },
              { text: "No: 64/4, Pallavaram Main Road, Kundrathur, Chennai - 600069", color: muted, margin: [0, 2, 0, 4] },
              { text: "Phone: 93453 00470", color: muted },
            ],
          },
          {
            width: 112,
            stack: [
              { text: "Date: " + invoiceDate(order.created_at), alignment: "right", color: muted },
              { text: "Payment: " + paymentLabel(order.payment_method), alignment: "right", color: muted, margin: [0, 4, 0, 0] },
            ],
          },
        ],
        columnGap: 8,
        margin: [0, 0, 0, 24],
      },
      {
        table: {
          widths: ["*"],
          body: [[{
            fillColor: "#faf8f5",
            border: [false, false, false, false],
            stack: [
              { text: "BILL TO", color: muted, bold: true, fontSize: 9, margin: [0, 0, 0, 5] },
              { text: customer, bold: true, fontSize: 13, margin: [0, 0, 0, 4] },
              { text: phone ? "Mobile Number: +91 " + phone : "Walk-in customer", color: muted },
              { text: "Order source: " + (order.source === "ONLINE" ? "Online" : "POS Counter"), color: muted, margin: [0, 3, 0, 0] },
            ],
          }]],
        },
        layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 14, paddingRight: () => 14, paddingTop: () => 12, paddingBottom: () => 12 },
        margin: [0, 0, 0, 24],
      },
      {
        table: { headerRows: 1, dontBreakRows: true, widths: [20, "*", 28, 65, 75], body: tableRows },
        layout: "lightHorizontalLines",
      },
      {
        columns: [
          { width: "*", text: "" },
          {
            width: 210,
            stack: [
              summaryRow("Subtotal", money(order.subtotal)),
              ...(discount > 0 ? [summaryRow("Discount", "-" + money(discount))] : []),
              summaryRow("Delivery", delivery ? money(delivery) : "FREE"),
              ...(tax > 0 ? [summaryRow(taxLabel, money(tax))] : []),
              { canvas: [{ type: "line", x1: 0, y1: 0, x2: 210, y2: 0, lineWidth: 2, lineColor: gold }], margin: [0, 6, 0, 7] },
              {
                columns: [
                  { text: "TOTAL", bold: true, color: accent, fontSize: 16 },
                  { text: money(order.grand_total), bold: true, color: accent, fontSize: 16, alignment: "right" },
                ],
              },
              ...(order.payment_method === "split" ? [
                summaryRow("Cash", money(order.cash_amount)),
                summaryRow("GPay", money(order.gpay_amount)),
              ] : []),
            ],
          },
        ],
        margin: [0, 24, 0, 0],
      },
    ],
    footer: () => ({
      stack: [
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: 511, y2: 0, lineWidth: 0.7, lineColor: line }] },
        { text: "THANK YOU FOR SHOPPING WITH US", color: accent, bold: true, fontSize: 10, alignment: "center", margin: [0, 10, 0, 0] },
      ],
      margin: [42, 8, 42, 0],
    }),
  };

  pdf.createPdf(definition, undefined, undefined, fonts).download(
    "Invoice-" + order.id.replace(/[^a-zA-Z0-9_-]/g, "_") + ".pdf",
  );
}
