export function printThermalReceipt(id: string) {
  const frame = document.createElement("iframe");
  frame.title = "Thermal receipt print document";
  frame.style.cssText = "position:fixed;left:-10000px;top:0;width:80mm;height:1px;border:0;";
  frame.src = `/receipt/${encodeURIComponent(id)}?embedded=1`;

  let timeout = window.setTimeout(() => {
    cleanup();
    window.alert("Could not prepare the receipt. Please try again.");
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
      window.alert("Receipt unavailable. Please try again.");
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
