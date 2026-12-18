"use client";
import { useState } from "react";
import { diffBriefs, diffToText } from "@/lib/engine";
import type { BriefRow } from "@/lib/engine";
import type { BriefVersion } from "@/lib/engine/versions";

const KIND: Record<string, string> = { confirmed: "NOW CONFIRMED", changed: "CHANGED", unconfirmed: "NO LONGER CONFIRMED", added: "ADDED", removed: "REMOVED" };

export function VersionHistory({ versions, current }: { versions: BriefVersion[]; current: BriefRow[] }) {
  const all = [...versions, { id: "current", label: "Current brief", rows: current }];
  const [from, setFrom] = useState(all[0].id);
  const [to, setTo] = useState("current");
  const [copied, setCopied] = useState(false);
  const a = all.find((v) => v.id === from) ?? all[0];
  const b = all.find((v) => v.id === to) ?? all[all.length - 1];
  const diff = diffBriefs(a.rows, b.rows);
  const text = diffToText(diff, a.label, b.label);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* text stays visible */
    }
  };
  return (
    <section aria-labelledby="vh-h" className="mt-6 print:hidden">
      <h2 id="vh-h" className="tag text-ink-soft">Brief history</h2>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <label>From <select className="original ml-1 rounded-[3px] border border-rule bg-sheet p-1" value={from} onChange={(e) => setFrom(e.target.value)}>{all.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
        <label>To <select className="original ml-1 rounded-[3px] border border-rule bg-sheet p-1" value={to} onChange={(e) => setTo(e.target.value)}>{all.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
      </div>
      <div role="status" aria-live="polite">
        {diff.length === 0 ? (
          <p className="serif mt-2">No changes between these two versions yet. Versions are added each time you apply something from a client reply.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {diff.map((d) => (
              <li key={`${d.slot}-${d.kind}`} className="note">
                <p className="tag text-ink-soft">{KIND[d.kind]}</p>
                <p className="mt-1 font-semibold">{d.label}</p>
                <p className="text-sm text-ink-soft">{d.from ?? "To be confirmed"} → {d.to ?? "To be confirmed"}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
      {diff.length > 0 && <button type="button" className="btn-ghost mt-2" onClick={copy}>{copied ? "Copied" : "Copy the changes"}</button>}
    </section>
  );
}
