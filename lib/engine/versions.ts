// Brief history: what changed between two versions of the brief.
import type { BriefRow } from "./types";

export interface BriefVersion {
  id: string;
  label: string;
  rows: BriefRow[];
}
export type DiffKind = "confirmed" | "changed" | "unconfirmed" | "added" | "removed";
export interface RowDiff {
  slot: string;
  label: string;
  kind: DiffKind;
  from?: string; // undefined = To be confirmed
  to?: string;
}

const val = (r?: BriefRow) => (r && r.confirmed ? r.value : undefined);

export function diffBriefs(a: BriefRow[], b: BriefRow[]): RowDiff[] {
  const out: RowDiff[] = [];
  const bs = new Map(b.map((r) => [r.slot, r]));
  const as = new Map(a.map((r) => [r.slot, r]));
  for (const rb of b) {
    const ra = as.get(rb.slot);
    const from = val(ra);
    const to = val(rb);
    if (!ra) { if (to) out.push({ slot: rb.slot, label: rb.label, kind: "added", to }); continue; }
    if (from === to) continue;
    out.push({ slot: rb.slot, label: rb.label, kind: !from ? "confirmed" : !to ? "unconfirmed" : "changed", from, to });
  }
  for (const ra of a) if (!bs.has(ra.slot) && val(ra)) out.push({ slot: ra.slot, label: ra.label, kind: "removed", from: val(ra) });
  return out;
}

const TBC = "To be confirmed";
export function diffToText(d: RowDiff[], fromLabel: string, toLabel: string): string {
  if (!d.length) return `No changes between "${fromLabel}" and "${toLabel}".`;
  return [`Changes from "${fromLabel}" to "${toLabel}":`, ...d.map((x) => `- ${x.label}: ${x.from ?? TBC} -> ${x.to ?? TBC}`)].join("\n");
}
