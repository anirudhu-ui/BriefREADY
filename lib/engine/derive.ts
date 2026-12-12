// Ranker, brief renderer (Gate E), checklist, readiness. Pure: runs on server and client.
import type { BriefRow, ChecklistEntry, Item, Pack, Priority, QuestionOut, Readiness, View } from "./types";

export const TBC = "To be confirmed";
const W: Record<Priority, number> = { 1: 1, 2: 0.6, 3: 0.3 };

// the text printed for a confirmed item: user value first, else the client's own quote
export const confirmedText = (it: Item): string | undefined =>
  it.status === "confirmed" ? (it.value?.trim() || [it.quote, ...(it.more ?? []).map((m) => m.quote)].filter(Boolean).join(", ") || undefined) : undefined;

export function buildQuestions(items: Item[]): QuestionOut[] {
  type G = { leader: Item; score: number; extra: string[]; order: number };
  const groups = new Map<string, G>();
  items.forEach((it, order) => {
    if (it.status === "confirmed" || !it.question) return;
    const score = W[it.priority] * (it.status === "missing" ? 1 : 0.8) + (it.vague ? 0.5 : 0);
    const key = (it.topic ?? it.slot).toLowerCase();
    const g = groups.get(key);
    if (!g) groups.set(key, { leader: it, score, extra: [], order });
    else if (score > g.score) {
      if (g.leader.quote) g.extra.push(g.leader.quote);
      g.leader = it;
      g.score = score;
    } else if (it.quote && it.quote !== g.leader.quote) g.extra.push(it.quote);
  });
  return Array.from(groups.values())
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, 7)
    .map((g) => {
      const base = g.leader.why ?? "Needed before work can start.";
      const uniq = Array.from(new Set(g.extra)).slice(0, 3);
      const why = uniq.length ? `${base} Also unclear: ${uniq.map((q) => `“${q}”`).join(", ")}.` : base;
      const priority: Priority = g.score >= 0.8 ? 1 : g.score >= 0.5 ? 2 : 3;
      return { itemId: g.leader.id, text: g.leader.question!, why, priority };
    });
}

export function buildBrief(items: Item[], pack: Pack): BriefRow[] {
  return pack.slots.map((s) => {
    const it = items.find((x) => x.slot === s.slot);
    const value = it ? confirmedText(it) : undefined; // Gate E: confirmed only
    const note = !value && it?.status === "unclear" && it.quote ? `client said “${it.quote}”` : undefined;
    return { slot: s.slot, label: s.label, value, note, confirmed: Boolean(value), edited: it?.edited };
  });
}

export function buildChecklist(items: Item[], pack: Pack): ChecklistEntry[] {
  const out: ChecklistEntry[] = [];
  for (const s of pack.slots) {
    const it = items.find((x) => x.slot === s.slot);
    const v = it && confirmedText(it);
    if (s.deliverable && v) out.push({ id: `deliver:${s.slot}`, text: `${s.label}: ${v}`, kind: "deliver" });
  }
  for (const s of pack.slots) {
    const it = items.find((x) => x.slot === s.slot);
    if (!it || !confirmedText(it)) out.push({ id: `confirm:${s.slot}`, text: `Confirm ${s.label.toLowerCase()}`, kind: "confirm" });
  }
  return out;
}

export function buildView(items: Item[], pack: Pack): View {
  const brief = buildBrief(items, pack);
  return {
    questions: buildQuestions(items),
    brief,
    checklist: buildChecklist(items, pack),
    readiness: { confirmed: brief.filter((r) => r.confirmed).length, total: pack.slots.length },
  };
}

export function briefToText(brief: BriefRow[], packName: string): string {
  const lines = [`Draft brief (${packName})`, ""];
  for (const r of brief) {
    lines.push(`${r.label}: ${r.value ?? TBC}`);
    if (!r.value && r.note) lines.push(`  (${r.note})`);
  }
  return lines.join("\n");
}

export function questionsToText(qs: QuestionOut[]): string {
  if (qs.length === 0) return "Hi! I have everything I need to start. Thanks!";
  return ["Hi! A few quick questions so I can start on the right foot:", "", ...qs.map((q, i) => `${i + 1}. ${q.text}`), "", "Thanks!"].join("\n");
}

export function briefToMarkdown(brief: BriefRow[], questions: QuestionOut[], packName: string, readiness?: Readiness): string {
  const done = brief.filter((r) => r.value);
  const open = brief.filter((r) => !r.value);
  const lines = [`# Draft brief: ${packName}`, ""];
  if (readiness) lines.push(`Readiness: ${readiness.confirmed} of ${readiness.total} decisions confirmed.`, "");
  lines.push("## Confirmed", "");
  lines.push(...(done.length ? done.map((r) => `- **${r.label}:** ${r.value}`) : ["- Nothing confirmed yet."]), "");
  lines.push("## To be confirmed", "");
  lines.push(...(open.length ? open.map((r) => `- **${r.label}:** ${r.note ?? "no mention in the request"}`) : ["- Nothing left."]), "");
  lines.push("## Questions for the client", "");
  lines.push(...(questions.length ? questions.map((q, i) => `${i + 1}. ${q.text}`) : ["Nothing left to ask."]), "");
  return lines.join("\n");
}

// WhatsApp formatting: *bold* and _italic_
export function briefToWhatsApp(brief: BriefRow[], questions: QuestionOut[], packName: string): string {
  const lines = [`*Draft brief (${packName})*`, ""];
  for (const r of brief) lines.push(`*${r.label}:* ${r.value ?? `_${TBC}_`}`);
  if (questions.length) lines.push("", "*Questions for you*", ...questions.map((q, i) => `${i + 1}. ${q.text}`));
  return lines.join("\n");
}
