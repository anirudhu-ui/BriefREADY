import type { AnalyzeResponse, Hit, Item, LexEntry, Pack, PackSlot } from "./types";
import { LEXICON, MULTI_LEXICON, PACKS } from "../../data";
import { detectLanguages } from "./language";
import { maskPII } from "./mask";
import { matchPatterns, scan } from "./scan";
import { normalizeWithMap } from "./text";
import { detectPack } from "./packs";
import { type Candidate, type Verified, clauseAround, verifyCandidates } from "./verifier";
import { amountsOf, sameValue } from "./values";
import type { LlmFn } from "./llm";
import { buildView } from "./derive";

export interface AnalyzeOptions {
  llm?: LlmFn | null;
  packs?: Pack[];
  lexicon?: LexEntry[];
  mixed?: boolean; // the request mixes Hindi or Telugu in even if detection cannot tell (short client replies)
  packId?: string; // analyse against this pack instead of detecting one (used for client replies)
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "other";
const overlaps = (a: [number, number], b: [number, number]) => a[0] < b[1] && b[0] < a[1];
const AWAY = /\b(?:away|unavailable|on leave|out of (?:the )?office|travell?ing|back)\b/i;
const DEFAULT_WHY = "Needed before work can start.";

function ruleCandidates(text: string, pack: Pack, lexicon: LexEntry[]): Candidate[] {
  const { sentences, hits } = scan(text, lexicon);
  const cands: Candidate[] = [];
  const cpsText = Array.from(text);
  // a date in a sentence where the client promises to send something is the client's own date, not the project deadline
  const respSentences = new Set(hits.filter((h) => h.kind === "responsibility").map((h) => h.sentence));
  for (const slot of pack.slots) {
    for (const h of hits) {
      if (slot.slot === "deadline" && (h.kind === "date" || h.kind === "duration") && respSentences.has(h.sentence)) continue;
      // "my boss is away until sometime next week" and "plan for the weekend" are not delivery dates
      if (slot.slot === "deadline" && h.kind === "date" && (AWAY.test(clauseAround(text, h.span)) || (/^(?:the\s+)?weekend$/i.test(h.quote) && /\bfor\s+(?:the\s+)?$/i.test(cpsText.slice(0, h.span[0]).join(""))) || /\b(?:just|only)\s+(?:the\s+)?$/i.test(cpsText.slice(0, h.span[0]).join("")))) continue;
      if (slot.kinds?.includes(h.kind as never)) cands.push({ slot: slot.slot, status: "confirmed", quote: h.quote, hint: h.span, source: "rule" });
    }
    if (slot.patterns) {
      for (const h of matchPatterns(text, sentences, slot.patterns)) {
        cands.push({ slot: slot.slot, status: "confirmed", quote: h.quote, hint: h.span, source: "rule", noClause: slot.stable });
      }
    }
    if (slot.vaguePatterns) {
      for (const h of matchPatterns(text, sentences, slot.vaguePatterns)) {
        cands.push({ slot: slot.slot, status: "unclear", quote: h.quote, hint: h.span, source: "rule", reason: "Mentioned, but left open or not specific enough.", loose: true });
      }
    }
  }
  const seenHedge = new Set<number>();
  const vague: Hit[] = hits.filter((h) => h.kind === "vague" || h.kind === "hedge");
  for (const h of vague) {
    if (h.kind === "hedge") {
      if (seenHedge.has(h.sentence)) continue; // one hedge per sentence
      seenHedge.add(h.sentence);
    }
    const e = h.entry!;
    if (e.slot === "deadline" && AWAY.test(clauseAround(text, h.span))) continue; // "away until next week" is not a deadline
    const known = e.slot && pack.slots.some((s) => s.slot === e.slot);
    cands.push({
      slot: known ? e.slot! : `x-${e.id}-${h.span[0]}`,
      standalone: !known,
      status: "unclear",
      quote: h.quote,
      hint: h.span,
      source: "rule",
      entry: e,
    });
  }
  return cands;
}

const rank = (v: Verified) => (v.status === "confirmed" ? 0 : 4) + (v.entry ? 2 : 0) + (v.source === "llm" ? 0 : 1) + (v.loose ? 2 : 0);

export async function analyze(text: string, opts: AnalyzeOptions = {}): Promise<AnalyzeResponse> {
  const allPacks = opts.packs ?? PACKS;
  const forced = opts.packId ? allPacks.find((p) => p.id === opts.packId) : undefined;
  const packs = forced ? [forced] : allPacks;
  const lexicon = opts.lexicon ?? (opts.mixed || detectLanguages(text).length ? [...LEXICON, ...MULTI_LEXICON] : LEXICON);

  let llmOut: Awaited<ReturnType<LlmFn>> | null = null;
  if (opts.llm) {
    try {
      llmOut = await opts.llm(maskPII(text), packs);
    } catch {
      llmOut = null; // fall back to Basic mode
    }
  }

  const det = forced ? { pack: forced, ambiguous: false } : detectPack(text, packs);
  let pack = det.pack;
  if (det.ambiguous && llmOut) pack = packs.find((p) => p.id === llmOut!.pack) ?? pack;

  const cands = ruleCandidates(text, pack, lexicon);
  if (llmOut) {
    for (const it of llmOut.items) {
      const known = pack.slots.some((s) => s.slot === it.slot);
      cands.push({
        slot: known ? it.slot : `x-${slug(it.slot)}`,
        standalone: !known,
        label: it.label,
        status: it.status,
        quote: it.quote,
        reason: it.reason,
        source: "llm",
      });
    }
  }

  const nm = normalizeWithMap(text);
  const verified = verifyCandidates(text, nm, cands, lexicon); // Gates A, B, D

  // one primary item per pack slot; leftovers that are unclear become standalones
  const primaries = new Map<string, Verified>();
  let standalones: Verified[] = verified.filter((v) => v.standalone);
  for (const slot of pack.slots) {
    const list = verified.filter((v) => !v.standalone && v.slot === slot.slot).sort((a, b) => rank(a) - rank(b) || a.span[0] - b.span[0]);
    if (!list.length) continue;
    primaries.set(slot.slot, list[0]);
    for (const extra of list.slice(1)) if (extra.status === "unclear" && extra.entry) standalones.push({ ...extra, standalone: true });
  }
  // drop slots no pack owns (should not happen) and prune overlapping standalones
  const taken: [number, number][] = Array.from(primaries.values()).map((v) => v.span);
  standalones = standalones.sort((a, b) => Number(b.vague) - Number(a.vague) || a.span[0] - b.span[0]);
  const keptStand: Verified[] = [];
  for (const v of standalones) {
    if (taken.some((s) => overlaps(s, v.span))) continue;
    taken.push(v.span);
    keptStand.push(v);
    if (keptStand.length >= 8) break;
  }

  // a confirmed point the client corrects in the same message ("3 pages, actually make it 5") is not a fact
  const cps = Array.from(text);
  const CORRECTION = /^[\s,.;:-]*(?:but\s+|and\s+|no,?\s+)?(?:actually|no wait|wait|instead|scratch that|on second thought|change of plan|make it|let'?s make it)\b/i;
  for (const [slot, v] of primaries) {
    if (v.status !== "confirmed") continue;
    const after = cps.slice(v.span[1], v.span[1] + 40).join("");
    if (CORRECTION.test(after)) primaries.set(slot, { ...v, status: "unclear", reason: "The client corrected this in the same message.", entry: undefined });
  }

  // two different numbers for the same point ("500 words ... make it 700 words", "budget 20k ... budget 30k") are a contradiction
  const conflicts = new Map<string, { quote: string; span: [number, number] }[]>();
  const MONEYISH = /\b(?:budget|pay|paying|spend|cost|price|charge|fee|total|rupees)\b/i;
  const DUEISH = /\b(?:live|deliver\w*|deadline|due|need(?:ed)?|finish\w*|complete\w*|ready|launch\w*|submit\w*)\b/i;
  for (const [slot, v] of primaries) {
    if (v.status !== "confirmed" || ["pages", "features"].includes(slot)) continue;
    const group: Verified[] = [];
    for (const x of verified.filter((y) => !y.standalone && y.slot === slot && y.status === "confirmed" && (slot === "deadline" || amountsOf(y.quote).length > 0)).sort((a, b) => a.span[0] - b.span[0])) {
      if (group.some((g) => overlaps(g.span, x.span))) continue;
      if (slot === "budget" && !MONEYISH.test(clauseAround(text, x.span))) continue; // a price for an extra is not the budget
      if (slot === "deadline" && !DUEISH.test(clauseAround(text, x.span))) continue; // a start or event date is not the deadline
      group.push(x);
    }
    const first = group[0];
    if (!first) continue;
    const sig = (x: Verified) => amountsOf(x.quote).join("|");
    const differs = (x: Verified) => (slot === "deadline" ? !sameValue("deadline", first.quote, x.quote) : sig(x) !== sig(first));
    const others = group.filter((x, i) => i > 0 && differs(x));
    if (!others.length) continue;
    const distinct = others.filter((x, i) => others.findIndex((y) => (slot === "deadline" ? sameValue(slot, x.quote, y.quote) : sig(y) === sig(x))) === i);
    primaries.set(slot, { ...first, status: "unclear", reason: `The request gives two different values: ${[first, ...distinct].map((x) => `“${x.quote}”`).join(" and ")}.`, entry: undefined });
    conflicts.set(slot, distinct.map((x) => ({ quote: x.quote, span: x.span })));
  }

  const more = new Map<string, { quote: string; span: [number, number] }[]>();
  const COUNT = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\b/i;
  for (const [slot, v] of primaries) {
    if (!["pages", "features"].includes(slot) || v.status !== "confirmed") continue;
    const group: Verified[] = [];
    const all = verified
      .filter((x) => !x.standalone && x.slot === slot && x.status === "confirmed")
      .sort((a, b) => b.span[1] - b.span[0] - (a.span[1] - a.span[0]));
    for (const x of all) if (!group.some((g) => overlaps(g.span, x.span))) group.push(x);
    group.sort((a, b) => a.span[0] - b.span[0]);
    const corrected = group.find((x) => CORRECTION.test(cps.slice(x.span[1], x.span[1] + 40).join("")));
    const counts = new Set(group.flatMap((x) => x.quote.match(COUNT)?.[1]?.toLowerCase() ?? []));
    if (corrected || counts.size > 1) {
      primaries.set(slot, { ...(corrected ?? group[0]), status: "unclear", reason: "The client gave two different versions.", entry: undefined });
    } else {
      primaries.set(slot, group[0]);
      more.set(slot, group.slice(1).map((x) => ({ quote: x.quote, span: x.span })));
    }
  }

  const items: Item[] = [];
  const base = (slot: PackSlot) => ({ slot: slot.slot, priority: slot.priority, why: slot.why ?? DEFAULT_WHY });

  for (const slot of pack.slots) {
    const v = primaries.get(slot.slot);
    if (!v) {
      // Gate C: slot with no verified evidence is created as Missing by code
      items.push({ id: "", ...base(slot), label: slot.label, status: "missing", reason: "No mention in the request.", question: slot.question, source: "rule" });
      continue;
    }
    const clash = conflicts.get(slot.slot);
    const q =
      v.status === "unclear"
        ? clash
          ? `You mentioned ${[v.quote, ...clash.map((c) => c.quote)].map((x) => `“${x}”`).join(" and ")} for ${slot.label.toLowerCase()}. Which one should we use?`
          : v.entry && v.entry.slot === slot.slot
            ? v.entry.question.replace("{quote}", v.quote)
            : slot.question
        : undefined;
    items.push({
      id: "",
      ...base(slot),
      label: slot.label,
      status: v.status,
      quote: v.quote,
      span: v.span,
      more: clash ?? more.get(slot.slot),
      reason: v.status === "unclear" ? v.reason : undefined,
      question: q,
      why: v.status === "unclear" && v.entry && v.entry.slot === slot.slot ? v.entry.why : slot.why ?? DEFAULT_WHY,
      vague: v.vague || undefined,
      source: v.source,
    });
  }
  for (const v of keptStand) {
    const e = v.entry;
    items.push({
      id: "",
      slot: v.slot.startsWith("x-") ? v.slot : `x-${slug(v.slot)}-${v.span[0]}`,
      topic: e?.slot,
      priority: v.vague ? 2 : 3,
      label: v.label ?? (e?.kind === "hedge" ? "Hedged wording" : "Vague wording"),
      status: v.status,
      quote: v.quote,
      span: v.span,
      reason: v.status === "unclear" ? v.reason : undefined,
      question: v.status === "unclear" ? (e ? e.question.replace("{quote}", v.quote) : `You said “${v.quote}”. What exactly do you mean?`) : undefined,
      why: e?.why ?? "The wording leaves room for different readings.",
      vague: v.vague || undefined,
      source: v.source,
    });
  }

  items.sort((a, b) => a.priority - b.priority || (a.span?.[0] ?? 1e9) - (b.span?.[0] ?? 1e9));
  items.forEach((it, i) => (it.id = `i${i + 1}`));

  return { mode: llmOut ? "ai" : "basic", pack: pack.id, packName: pack.name, items, ...buildView(items, pack) };
}
