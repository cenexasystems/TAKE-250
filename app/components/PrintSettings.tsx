"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";

export type PrintOptions = { type: "thermal"; paper: "58" | "80" } | { type: "sheet"; paper: "A4" | "A5" };

export default function PrintSettings({ onClose, onPrint }: { onClose: () => void; onPrint: (options: PrintOptions) => void }) {
  const [type, setType] = useState<"thermal" | "sheet">("thermal");
  const [roll, setRoll] = useState<"58" | "80">("80");
  const [sheet, setSheet] = useState<"A4" | "A5">("A4");
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return createPortal(
    <div className="nd-print-overlay" onMouseDown={onClose}>
      <style>{`
        .nd-print-overlay { position:fixed; inset:0; z-index:1000; display:flex; align-items:center; justify-content:center; padding:16px; background:#0009; backdrop-filter:blur(3px); font-family:Arial,Helvetica,sans-serif; color:#20252b; }
        .nd-print-dialog { width:min(100%,448px); background:#fafafa; border-radius:15px; overflow:hidden; box-shadow:0 16px 50px #0003; }
        .nd-print-head,.nd-print-foot { display:flex; align-items:center; gap:9px; padding:16px 20px; }
        .nd-print-head { background:linear-gradient(110deg,#fff,#f3e8cc); font-size:14px; font-weight:800; }
        .nd-print-icon { display:grid; place-items:center; width:30px; height:30px; border-radius:9px; background:#e9ddc2; }
        .nd-print-close { margin-left:auto; display:grid; place-items:center; border:1px solid #dedede; border-radius:10px; background:#fff; padding:8px; cursor:pointer; }
        .nd-print-body { padding:20px; }
        .nd-print-label { font-size:11px; font-weight:800; text-transform:uppercase; margin:0 0 9px; }
        .nd-print-options { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
        .nd-print-options + .nd-print-label { margin-top:20px; }
        .nd-print-options button { border:2px solid #dedede; border-radius:11px; background:transparent; color:#484848; padding:11px 6px; font-size:13px; font-weight:700; cursor:pointer; }
        .nd-print-options button[aria-pressed=true] { border-color:#756b5e; color:#20252b; background:#faf8f3; }
        .nd-print-paper button { padding:8px 6px; font-size:12px; }
        .nd-print-foot { justify-content:flex-end; border-top:1px solid #e1e1e1; background:#f5f5f5; }
        .nd-print-foot button { border:0; background:transparent; font-size:12px; font-weight:700; cursor:pointer; padding:9px 13px; }
        .nd-print-foot .nd-print-now { background:#756b5e; color:white; border-radius:10px; display:flex; align-items:center; gap:7px; }
        @media print { .nd-print-overlay { display:none !important; } }
      `}</style>
      <section className="nd-print-dialog" role="dialog" aria-modal="true" aria-label="Print settings" onMouseDown={(event) => event.stopPropagation()}>
        <header className="nd-print-head"><span className="nd-print-icon"><Printer size={16} /></span> PRINT SETTINGS <button type="button" className="nd-print-close" onClick={onClose} aria-label="Close print settings"><X size={16} /></button></header>
        <div className="nd-print-body">
          <div className="nd-print-label">Printer type</div>
          <div className="nd-print-options">
            <button type="button" aria-pressed={type === "thermal"} onClick={() => setType("thermal")}>Thermal Roll</button>
            <button type="button" aria-pressed={type === "sheet"} onClick={() => setType("sheet")}>Sheet (A4/A5)</button>
          </div>
          <div className="nd-print-label">Paper size</div>
          <div className="nd-print-options nd-print-paper">
            {type === "thermal" ? (["58", "80"] as const).map((size) => <button type="button" key={size} aria-pressed={roll === size} onClick={() => setRoll(size)}>{size} mm</button>) : (["A4", "A5"] as const).map((size) => <button type="button" key={size} aria-pressed={sheet === size} onClick={() => setSheet(size)}>{size}</button>)}
          </div>
        </div>
        <footer className="nd-print-foot"><button type="button" onClick={onClose}>Cancel</button><button type="button" className="nd-print-now" onClick={() => onPrint(type === "thermal" ? { type, paper: roll } : { type, paper: sheet })}><Printer size={14} /> Print Now</button></footer>
      </section>
    </div>, document.body,
  );
}
