// Follow-up check: compares a later client message with the current brief.
//   answers  - settles a point that was Missing or Unclear (Answer-Back)
//   changes  - gives a different value for a point that was already Confirmed
//   new      - adds something to a list point that was already Confirmed (scope creep)
//   vague    - the client replied, but is still vague
// Nothing is applied automatically: the person decides per change.
import type { Change, Item } from "./types";
import { confirmedText } from "./derive";
import { sameValue } from "./values";

// points that are lists: a second, different value adds to scope instead of replacing the first
export const LIST_SLOTS = new Set(["pages", "features", "platforms", "usage", "tools", "format", "scope", "integrations", "files", "colours", "footage", "sources", "stores", "languages"]);

export function compareFollowUp(items: Item[], reply: Item[]): Change[] {
  const out: Change[] = [];
  const seen = new Set<string>();
  const add = (c: Omit<Change, "id">) => {
    const key = `${c.kind}|${c.slot}|${c.quote.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ ...c, id: `${c.kind}-${c.slot}-${c.span[0]}` });
  };

  for (const r of reply) {
    if (r.status === "missing" || !r.quote || !r.span || r.slot.startsWith("x-")) continue;
    const cur = items.find((i) => i.slot === r.slot);
    if (!cur) continue;
    const curText = confirmedText(cur);
    const base = { slot: r.slot, label: cur.label, previous: curText ?? cur.quote };

    if (r.status === "unclear") {
      // a reply that is still vague only matters where the brief has nothing firm yet
      if (!curText && r.quote !== cur.quote) add({ ...base, kind: "vague", quote: r.quote, span: r.span, note: r.reason, nudge: r.question ?? cur.question });
      continue;
    }

    const candidates = [{ quote: r.quote, span: r.span }, ...(r.more ?? []).map((m) => ({ quote: m.quote, span: m.span }))];
    for (const c of candidates) {
      if (!curText) add({ ...base, kind: "answers", ...c });
      else if (sameValue(r.slot, curText, c.quote)) continue;
      else add({ ...base, kind: LIST_SLOTS.has(r.slot) ? "new" : "changes", ...c });
    }
  }
  const order = { answers: 0, changes: 1, new: 2, vague: 3 } as const;
  return out.sort((a, b) => order[a.kind] - order[b.kind] || a.span[0] - b.span[0]);
}

export function applyChange(items: Item[], c: Change): Item[] {
  if (c.kind === "vague") return items;
  return items.map((it) => {
    if (it.slot !== c.slot) return it;
    if (c.kind === "new") {
      return {
        ...it,
        more: [...(it.more ?? []), { quote: c.quote, span: c.span, reply: true }],
        value: it.value ? `${it.value}, ${c.quote}` : it.value,
      };
    }
    return {
      ...it,
      status: "confirmed",
      quote: c.quote,
      span: c.span,
      more: undefined,
      value: c.value,
      reason: undefined,
      question: undefined,
      vague: undefined,
      origin: "reply",
      source: "client-reply",
      previous: { status: it.status, quote: it.quote ?? it.value },
    };
  });
}

export const applyAll = (items: Item[], changes: Change[]): Item[] => changes.reduce(applyChange, items);
