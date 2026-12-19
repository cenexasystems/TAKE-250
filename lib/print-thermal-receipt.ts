import type { PrintOptions } from "@/app/components/PrintSettings";
import { printThermalDocument } from "./print-thermal-document";
import { printSerialThermalReceipt } from "./serial-thermal-receipt";

export function printInvoiceDocument(id: string, options: PrintOptions) {
  if (options.type === "thermal") {
    if (options.transport === "serial") {
      void printSerialThermalReceipt(id, options.paper === "58" ? "58" : "80", options.baudRate || 9600);
      return;
    }
    void printThermalDocument(id, options.paper === "58" ? "58" : "80");
    return;
  }
  const frame = document.createElement("iframe");
  frame.title = "Invoice print document";
  frame.style.cssText = "position:fixed;left:-10000px;top:0;width:80mm;height:1px;border:0;";
  frame.src = `/invoice/${encodeURIComponent(id)}?printDocument=1&paper=${options.paper === "A5" ? "A5" : "A4"}`;

  let timeout = window.setTimeout(() => {
    cleanup();
    window.alert("Could not prepare the invoice. Please try again.");
  }, 30000);

  function cleanup() {
    window.clearTimeout(timeout);
    window.removeEventListener("message", onMessage);
    frame.remove();
  }

  function onMessage(event: MessageEvent) {
    if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
    if (event.data?.type === "nandara:receipt-unavailable") {
      cleanup();
      window.alert("Invoice unavailable. Please try again.");
    } else if (event.data?.type === "nandara:receipt-ready") {
      window.clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      const receiptWindow = frame.contentWindow;
      if (!receiptWindow) { cleanup(); return; }
      receiptWindow.addEventListener("afterprint", cleanup, { once: true });
      timeout = window.setTimeout(cleanup, 120000);
      try {
        receiptWindow.focus();
        receiptWindow.print();
      } catch {
        cleanup();
        window.alert("Could not open the print dialog. Please try again.");
      }
    }
  }

  window.addEventListener("message", onMessage);
  document.body.appendChild(frame);
}

export function printThermalReceipt(id: string) {
  printInvoiceDocument(id, { type: "thermal", paper: "80" });
}
