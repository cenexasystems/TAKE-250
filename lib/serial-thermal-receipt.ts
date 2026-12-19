import { fetchOrderByIdAction } from "@/app/pos/actions";
import { invoiceDate, invoiceDetails, money, paymentLabel, type InvoiceOrder } from "./invoice-format";

type PrinterPort = {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  writable: WritableStream<Uint8Array> | null;
};
type SerialNavigator = Navigator & { serial?: { requestPort: () => Promise<PrinterPort> } };
let selectedPort: PrinterPort | undefined;
let busy = false;

export function hasSerialPrinter() { return !!selectedPort; }

export async function chooseSerialPrinter() {
  const serial = (navigator as SerialNavigator).serial;
  if (!serial) return false;
  try {
    selectedPort = await serial.requestPort();
    return true;
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "NotFoundError")) {
      window.alert("Could not select the serial printer.");
    }
    return false;
  }
}

async function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = "/logo.png";
  });
}

async function receiptRaster(order: InvoiceOrder, width: "58" | "80") {
  const { items, taxRows, phone, customer, discount, delivery } = invoiceDetails(order);
  const dots = width === "58" ? 384 : 576;
  const pad = 12;
  const font = "22px monospace";
  const canvas = document.createElement("canvas");
  const measure = canvas.getContext("2d");
  if (!measure) throw new Error("Receipt rendering is unavailable.");
  measure.font = font;
  const marks: Array<{ y: number; text?: string; right?: string; center?: boolean; bold?: boolean; rule?: boolean; logo?: HTMLImageElement }> = [];
  let y = 8;
  const add = (text: string, center = false, bold = false) => {
    const words = String(text).split(/\s+/);
    let line = "";
    const push = () => { if (line) { marks.push({ y, text: line, center, bold }); y += 29; line = ""; } };
    for (const word of words) {
      if (line && measure.measureText(line + " " + word).width > dots - pad * 2) push();
      let part = word;
      while (measure.measureText(part).width > dots - pad * 2 && part.length > 1) {
        let cut = part.length - 1;
        while (cut > 1 && measure.measureText(part.slice(0, cut)).width > dots - pad * 2) cut--;
        line = part.slice(0, cut); push(); part = part.slice(cut);
      }
      line += (line ? " " : "") + part;
    }
    push();
  };
  const rule = () => { marks.push({ y: y + 6, rule: true }); y += 18; };
  const row = (left: string, right: string, bold = false) => {
    if (measure.measureText(left + " " + right).width > dots - pad * 2) { add(left, false, bold); add(right, false, bold); return; }
    marks.push({ y, text: left, right, bold }); y += 29;
  };
  const logo = await loadLogo();
  if (logo) { marks.push({ y, logo }); y += 106; }
  add("NANDARA", true, true);
  add("Fashion for Everyone", true);
  add("No: 64/4, Pallavaram Main Road", true);
  add("Kundrathur, Chennai - 600069", true);
  add("Ph: 93453 00470", true);
  rule(); add("RECEIPT", true, true); rule();
  add("Bill: " + order.id); add("Date: " + invoiceDate(order.created_at)); add("Name: " + customer);
  if (phone) add("Phone: " + phone);
  rule();
  for (const item of items) {
    add(item.snapshot_name);
    row(`${item.quantity} x ${money(item.snapshot_price)}`, money(Number(item.snapshot_price) * Number(item.quantity)));
  }
  rule(); row("Subtotal", money(order.subtotal));
  if (discount > 0) row("Discount", "-" + money(discount));
  if (delivery > 0) row("Delivery", money(delivery));
  taxRows.forEach((tax) => row(tax.label, money(tax.amount)));
  rule(); row("TOTAL", money(order.grand_total), true);
  row("Payment", paymentLabel(order.payment_method));
  if (order.payment_method === "split") { row("Cash", money(order.cash_amount)); row("GPay", money(order.gpay_amount)); }
  if (order.payment_method !== "gpay" && Number(order.cash_received || 0) > 0) {
    const due = order.payment_method === "split" ? Number(order.cash_amount || 0) : Number(order.grand_total);
    row("Cash received", money(order.cash_received)); row("Change", money(Math.max(0, Number(order.cash_received) - due)));
  }
  rule(); add("Thank you for visiting!", true); add("Visit again", true);
  if (y > 24000) throw new Error("Receipt is too long for direct printing.");
  canvas.width = dots; canvas.height = y + 8;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Receipt rendering is unavailable.");
  ctx.fillStyle = "white"; ctx.fillRect(0, 0, dots, canvas.height);
  ctx.fillStyle = "black"; ctx.textBaseline = "top";
  for (const mark of marks) {
    if (mark.logo) {
      // Turn the gold artwork on the dark logo into black ink on white paper.
      const logoCanvas = document.createElement("canvas"); logoCanvas.width = 96; logoCanvas.height = 96;
      const lc = logoCanvas.getContext("2d");
      if (lc) {
        lc.drawImage(mark.logo, 0, 0, 96, 96);
        const pixels = lc.getImageData(0, 0, 96, 96);
        for (let i = 0; i < pixels.data.length; i += 4) {
          const shade = pixels.data[i] + pixels.data[i + 1] + pixels.data[i + 2] > 280 ? 0 : 255;
          pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = shade;
        }
        lc.putImageData(pixels, 0, 0); ctx.drawImage(logoCanvas, (dots - 96) / 2, mark.y);
      }
    } else if (mark.rule) {
      ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(pad, mark.y); ctx.lineTo(dots - pad, mark.y); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.font = (mark.bold ? "bold " : "") + font;
      ctx.textAlign = mark.center ? "center" : "left";
      ctx.fillText(mark.text || "", mark.center ? dots / 2 : pad, mark.y);
      if (mark.right) { ctx.textAlign = "right"; ctx.fillText(mark.right, dots - pad, mark.y); }
    }
  }
  return canvas;
}

export async function printSerialThermalReceipt(id: string, width: "58" | "80", baudRate: number) {
  if (busy) return;
  const serial = (navigator as SerialNavigator).serial;
  if (!serial) { window.alert("Direct serial printing is unavailable in this browser."); return; }
  busy = true;
  let port: PrinterPort | undefined;
  let opened = false;
  try {
    // The port chooser must run directly from the Print Now click.
    port = selectedPort || await serial.requestPort();
    selectedPort = port;
    const result = await fetchOrderByIdAction(id);
    if (!result?.success || !result.data) throw new Error("Receipt unavailable.");
    const canvas = await receiptRaster(result.data as InvoiceOrder, width);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Receipt rendering is unavailable.");
    await port.open({ baudRate }); opened = true;
    const writer = port.writable?.getWriter();
    if (!writer) throw new Error("Printer connection is not writable.");
    try {
      await writer.write(new Uint8Array([0x1b, 0x40]));
      const bytesPerRow = canvas.width / 8;
      for (let top = 0; top < canvas.height; top += 128) {
        const height = Math.min(128, canvas.height - top);
        const pixels = ctx.getImageData(0, top, canvas.width, height).data;
        const data = new Uint8Array(8 + bytesPerRow * height);
        data.set([0x1d, 0x76, 0x30, 0, bytesPerRow & 255, bytesPerRow >> 8, height & 255, height >> 8]);
        for (let row = 0; row < height; row++) for (let col = 0; col < canvas.width; col++) {
          const p = (row * canvas.width + col) * 4;
          if (pixels[p] + pixels[p + 1] + pixels[p + 2] < 384) data[8 + row * bytesPerRow + (col >> 3)] |= 0x80 >> (col & 7);
        }
        await writer.write(data);
      }
      await writer.write(new Uint8Array([0x0a, 0x0a, 0x0a, 0x1d, 0x56, 0]));
    } finally { writer.releaseLock(); }
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "NotFoundError")) {
      selectedPort = undefined;
      window.alert("Direct printing failed. Check the printer connection, ESC/POS support and baud rate. You can also choose Browser print dialog.");
    }
  } finally {
    if (opened && port) { try { await port.close(); } catch {} }
    busy = false;
  }
}
