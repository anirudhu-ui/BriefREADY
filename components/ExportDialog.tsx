"use client";
import { useRef, useState } from "react";
import { copyText, download } from "@/components/BriefPane";
import { buildExport, type ExportData, type ExportFormat, type Include } from "@/lib/export";

const FORMATS: [ExportFormat, string][] = [["markdown", "Markdown"], ["text", "Plain text"], ["whatsapp", "WhatsApp"]];
const SECTIONS: [keyof Include, string][] = [["brief", "Brief fields and “To be confirmed” markers"], ["checklist", "Deliverables checklist"], ["questions", "Client questions"]];

export function ExportDialog({ data }: { data: ExportData }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fmt, setFmt] = useState<ExportFormat>("markdown");
  const [inc, setInc] = useState<Include>({ brief: true, checklist: true, questions: true });
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const output = buildExport(fmt, data, inc);
  const nothing = !inc.brief && !inc.checklist && !inc.questions;

  const open = () => {
    setResult(null);
    dialog.current?.showModal();
  };
  const run = async () => {
    const ok = await copyText(output);
    setResult(ok ? "copied" : "failed");
    if (ok && canvas.current) confetti(canvas.current);
  };

  return (
    <>
      <button id="open-export" type="button" className="btn" onClick={open}>Export</button>
      <dialog ref={dialog} aria-labelledby="export-h" className="export-dialog m-auto w-[min(32rem,calc(100vw-2rem))] max-h-[90vh] overflow-auto rounded-[4px] border border-rule bg-sheet p-6 text-ink">
        <canvas ref={canvas} aria-hidden="true" className="pointer-events-none fixed inset-0 h-full w-full" />
        <div className="flex items-start justify-between gap-4 border-b border-rule pb-3">
          <h2 id="export-h" className="serif text-2xl font-semibold">Export brief</h2>
          <button type="button" className="btn-ghost" onClick={() => dialog.current?.close()}>Close</button>
        </div>

        <fieldset className="mt-4">
          <legend className="tag text-ink-soft">Format</legend>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {FORMATS.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={fmt === k} className={fmt === k ? "btn" : "btn-ghost"} onClick={() => { setFmt(k); setResult(null); }}>{label}</button>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="tag text-ink-soft">Include</legend>
          {SECTIONS.map(([k, label]) => (
            <label key={k} className="flex min-h-9 items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={inc[k]} onChange={() => { setInc((c) => ({ ...c, [k]: !c[k] })); setResult(null); }} />
              {label}
            </label>
          ))}
        </fieldset>

        <pre aria-label="Preview" tabIndex={0} className="page mt-4 max-h-48 overflow-auto whitespace-pre-wrap text-sm">{output}</pre>

        <div role="status" className="mt-3 min-h-8">
          {result === "copied" && <span className="stamp stamp-slam text-confirmed">BRIEF COPIED</span>}
          {result === "failed" && <span className="st-missing">Copy failed. Select the preview text or download it.</span>}
        </div>

        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-ghost" disabled={nothing} onClick={() => download(fmt === "markdown" ? "brief.md" : "brief.txt", output)}>Download</button>
          <button id="run-export" type="button" className="btn" disabled={nothing} onClick={run}>Copy and finish</button>
        </div>
      </dialog>
    </>
  );
}

function confetti(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d");
  if (!ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  c.width = window.innerWidth;
  c.height = window.innerHeight;
  const css = getComputedStyle(document.documentElement);
  const colors = ["--accent", "--confirmed", "--unclear", "--missing"].map((v) => css.getPropertyValue(v).trim());
  const bits = Array.from({ length: 85 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const s = 7 + Math.random() * 11;
    return { x: c.width / 2, y: c.height / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3, r: Math.random() * 6, color: colors[i % colors.length] };
  });
  let frame = 0;
  const step = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    if (++frame > 90) return;
    ctx.globalAlpha = Math.min(1, (90 - frame) / 35);
    for (const p of bits) {
      p.vy += 0.32;
      p.x += (p.vx *= 0.99);
      p.y += p.vy;
      p.r += 0.15;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.color;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
