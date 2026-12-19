"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";
import { chooseSerialPrinter, hasSerialPrinter } from "@/lib/serial-thermal-receipt";

export type PrintOptions = { type: "thermal" | "sheet"; paper: "58" | "80" | "A4" | "A5"; transport?: "browser" | "serial"; baudRate?: number };

export default function PrintSettings({ onClose, onPrint }: { onClose: () => void; onPrint: (options: PrintOptions) => void }) {
  const [type, setType] = useState<PrintOptions["type"]>("thermal");
  const [roll, setRoll] = useState<"58" | "80">("80");
  const [sheet, setSheet] = useState<"A4" | "A5">("A4");
  const [serialAvailable, setSerialAvailable] = useState(false);
  const [transport, setTransport] = useState<"browser" | "serial">("browser");
  const [baudRate, setBaudRate] = useState(9600);
  const [printerSelected, setPrinterSelected] = useState(false);
  useEffect(() => {
    const supported = "serial" in navigator && window.isSecureContext;
    setSerialAvailable(supported);
    setPrinterSelected(hasSerialPrinter());
    if (supported) setTransport("serial");
  }, []);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);
  return createPortal(
    <div className="nd-print-overlay" onMouseDown={onClose}>
      <style>{`
        .nd-print-overlay { position:fixed; inset:0; z-index:1000; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(0,0,0,.58); backdrop-filter:blur(3px); font-family:Arial,Helvetica,sans-serif; color:#20252b; }
        .nd-print-dialog { width:min(100%,480px); background:#fff; border-radius:16px; overflow:hidden; box-shadow:0 18px 60px #0004; }
        .nd-print-head,.nd-print-foot { display:flex; align-items:center; gap:10px; padding:16px 22px; }
        .nd-print-head { background:linear-gradient(110deg,#fff,#f5ebd0); font-size:15px; font-weight:800; }
        .nd-print-head button { margin-left:auto; border:1px solid #dedede; border-radius:10px; background:white; padding:8px; cursor:pointer; }
        .nd-print-body { padding:22px; }
        .nd-print-label { font-size:12px; font-weight:800; text-transform:uppercase; margin:0 0 9px; }
        .nd-print-options { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:20px; }
        .nd-print-options button { border:2px solid #e1e1e1; border-radius:11px; background:white; color:#444; padding:12px 6px; font-weight:700; cursor:pointer; }
        .nd-print-options button[aria-pressed=true] { border-color:#8c6d23; color:#5b4617; background:#faf8f1; }
        .nd-print-foot { justify-content:flex-end; border-top:1px solid #e5e7eb; background:#f8f8f8; }
        .nd-print-foot button { border:0; background:transparent; font-weight:700; cursor:pointer; padding:10px 14px; }
        .nd-print-foot .nd-print-now { background:#8c6d23; color:white; border-radius:10px; display:flex; align-items:center; gap:7px; }
        @media print { .nd-print-overlay { display:none !important; } }
      `}</style>
      <section className="nd-print-dialog" role="dialog" aria-modal="true" aria-label="Print settings" onMouseDown={(event) => event.stopPropagation()}>
        <header className="nd-print-head"><Printer size={19} /> PRINT SETTINGS <button type="button" onClick={onClose} aria-label="Close print settings"><X size={18} /></button></header>
        <div className="nd-print-body">
          <div className="nd-print-label">Printer type</div>
          <div className="nd-print-options">
            <button type="button" aria-pressed={type === "thermal"} onClick={() => setType("thermal")}>Thermal Roll</button>
            <button type="button" aria-pressed={type === "sheet"} onClick={() => setType("sheet")}>Sheet (A4/A5)</button>
          </div>
          <div className="nd-print-label">Paper size</div>
          <div className="nd-print-options" style={{ marginBottom: 0 }}>
            {type === "thermal" ? (["58", "80"] as const).map((size) => <button key={size} type="button" aria-pressed={roll === size} onClick={() => setRoll(size)}>{size} mm</button>) : (["A4", "A5"] as const).map((size) => <button key={size} type="button" aria-pressed={sheet === size} onClick={() => setSheet(size)}>{size}</button>)}
          </div>
          {type === "thermal" && <div style={{ marginTop: 18 }}>
            <div className="nd-print-label">Print method</div>
            <select value={transport} onChange={(event) => setTransport(event.target.value as "browser" | "serial")} style={{ width: "100%", padding: 9, border: "1px solid #ccc", borderRadius: 8 }}>
              {serialAvailable && <option value="serial">Direct thermal printer (ESC/POS serial)</option>}
              <option value="browser">Browser print dialog</option>
            </select>
            {transport === "serial" && <>
              <div className="nd-print-label" style={{ marginTop: 12 }}>Serial baud rate</div>
              <select value={baudRate} onChange={(event) => setBaudRate(Number(event.target.value))} style={{ width: "100%", padding: 9, border: "1px solid #ccc", borderRadius: 8 }}>
                {[9600, 19200, 38400, 115200].map((rate) => <option key={rate} value={rate}>{rate}</option>)}
              </select>
              <button type="button" onClick={() => { void chooseSerialPrinter().then((selected) => { if (selected) setPrinterSelected(true); }); }} style={{ marginTop: 10, border: "1px solid #ccc", borderRadius: 8, padding: "7px 10px", cursor: "pointer" }}>
                {printerSelected ? "Change printer" : "Choose printer"}
              </button>
              <p style={{ fontSize: 12, color: "#555", marginTop: 8 }}>{printerSelected ? "Serial printer selected." : "Select your ESC/POS serial or virtual COM printer when prompted."}</p>
            </>}
            {!serialAvailable && <p style={{ fontSize: 12, color: "#555", marginTop: 8 }}>Direct serial printing requires a compatible browser and serial printer.</p>}
          </div>}
        </div>
        <footer className="nd-print-foot"><button type="button" onClick={onClose}>Cancel</button><button type="button" className="nd-print-now" onClick={() => onPrint({ type, paper: type === "thermal" ? roll : sheet, transport, baudRate })}><Printer size={16} /> Print Now</button></footer>
      </section>
    </div>, document.body,
  );
}
