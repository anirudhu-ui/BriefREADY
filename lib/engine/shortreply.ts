// Short replies: "1. 15 March", "2) delivery", "yes", "the second one".
// A numbered line is bound to the question with that number. A bare yes/no or "the second one" cannot be
// matched safely, so the person picks which question it answers; nothing is guessed.
import type { Change, Item, LexEntry, QuestionOut } from "./types";
import { confirmedText } from "./derive";
import { sameValue } from "./values";
import { LIST_SLOTS } from "./followup";
import { APPROX, buildU16ToCp, lexMatches, timeVagueness } from "./scan";

export type PickKind = "yes" | "no" | "ordinal";
export interface PickChoice {
  itemId: string;
  slot: string;
  label: string;
  question: string;
  value: string; // what the brief would print
}
export interface ShortPick {
  kind: PickKind;
  quote: string; // the client's words, e.g. "the second one"
  span: [number, number];
  choices: PickChoice[];
}
export interface ShortReplyResult {
  changes: Change[];
  pick: ShortPick | null;
  unmatched: number[]; // question numbers that do not exist
}

const YES = /^(?:yes|yeah|yep|yup|sure|ok(?:ay)?|correct|right|haan|han|haa|ha|ji(?:\s+haan)?|avunu|avnu|అవును|हाँ|हां|जी)[.!\s]*$/iu;
const NO = /^(?:no|nope|nah|not needed|nahi|nahin|kaadu|ledu|వద్దు|లేదు|नहीं|नही|ना)[.!\s]*$/iu;
const ORD_WORDS: Record<string, number> = { first: 1, "1st": 1, one: 1, pehla: 1, modati: 1, पहला: 1, మొదటి: 1, second: 2, "2nd": 2, two: 2, doosra: 2, rendo: 2, రెండో: 2, రెండవ: 2, दूसरा: 2, third: 3, "3rd": 3, three: 3, teesra: 3, moodo: 3, మూడో: 3, మూడవ: 3, तीसरा: 3, fourth: 4, "4th": 4, four: 4 };
const ORDINAL = /^(?:the\s+)?(?:option\s+|number\s+|no\.?\s*)?([^\s.!]+)(?:\s+one)?[.!\s]*$/iu;

const YESNO_Q = /^\s*(?:do|does|did|is|are|was|were|can|could|will|would|should|shall|have|has|may)\b/i;

/** Options written into a question: "(pickup, delivery)" or "rupees or dollars". Empty when there are fewer than two. */
export function optionsOf(question: string): string[] {
  const q = question.replace(/\?+\s*$/, "").trim();
  const paren = [...q.matchAll(/\(([^()]+)\)/g)].pop()?.[1];
  const seg = paren ?? q.split(/[:;]/).pop() ?? q;
  if (!/,|\sor\s|\//i.test(seg)) return [];
  const parts = seg.split(/\s*(?:,|\/|\bor\b)\s*/i).map((x) => x.trim().replace(/^(?:and|the|a|an)\s+/i, "")).filter(Boolean);
  if (parts.length < 2) return [];
  if (!paren) parts[0] = parts[0].replace(/^.*\b(?:in|at|for|on|by|with|via|using|is|are|be)\s+/i, "");
  const clean = parts.map((x) => x.trim()).filter(Boolean);
  return clean.length >= 2 && clean.every((x) => x.split(/\s+/).length <= 4) ? clean : [];
}

function vagueReason(slot: string, text: string, lexicon: LexEntry[]): { reason: string; nudge?: string } | undefined {
  const hits = lexMatches(text, lexicon);
  if (hits.length) {
    const e = hits[0];
    const terms = (e.terms ?? []).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const found = terms.length ? text.match(new RegExp(`\\b(?:${terms.join("|")})\\b`, "iu"))?.[0] : undefined;
    return { reason: e.why, nudge: e.question.replace("{quote}", found || text) };
  }
  if (APPROX.test(text)) return { reason: "The answer is approximate." };
  if (slot === "deadline") {
    const tv = timeVagueness(text);
    if (tv) return { reason: tv, nudge: `You said “${text}”. What exact date is that?` };
  }
  return undefined;
}

export function resolveShortReply(reply: string, questions: QuestionOut[], items: Item[], lexicon: LexEntry[]): ShortReplyResult {
  const out: ShortReplyResult = { changes: [], pick: null, unmatched: [] };
  const t = buildU16ToCp(reply);
  const cp = (i: number) => t[Math.min(i, reply.length)];

  // numbered lines: "1. 15 March", "Q2) delivery", "3 - about 20k"
  const re = /^[ \t]*(?:q(?:uestion)?\s*)?(\d{1,2})[ \t]*[.):\-–][ \t]*(.+?)[ \t]*$/gim;
  let m: RegExpExecArray | null;
  while ((m = re.exec(reply))) {
    const n = Number(m[1]);
    const q = questions[n - 1];
    if (!q) { out.unmatched.push(n); continue; }
    const it = items.find((i) => i.id === q.itemId);
    if (!it) continue;
    const text = m[2];
    const start = m.index + m[0].indexOf(text);
    const span: [number, number] = [cp(start), cp(start + text.length)];
    const cur = confirmedText(it);
    const base = { slot: it.slot, label: it.label, previous: cur ?? it.quote, quote: text, span };
    const v = vagueReason(it.slot, text, lexicon);
    if (v) {
      if (!cur) out.changes.push({ ...base, id: `short-vague-${it.slot}-${span[0]}`, kind: "vague", note: v.reason, nudge: v.nudge ?? it.question });
    } else if (!cur) out.changes.push({ ...base, id: `short-answers-${it.slot}-${span[0]}`, kind: "answers" });
    else if (!sameValue(it.slot, cur, text)) out.changes.push({ ...base, id: `short-change-${it.slot}-${span[0]}`, kind: LIST_SLOTS.has(it.slot) ? "new" : "changes" });
  }
  if (out.changes.length || out.unmatched.length) return out;

  // a single short line: yes / no / "the second one"
  const one = reply.trim();
  if (!one || one.length > 40 || /\n/.test(one)) return out;
  const start = reply.indexOf(one);
  const span: [number, number] = [cp(start), cp(start + one.length)];
  const open = questions.map((q) => ({ q, it: items.find((i) => i.id === q.itemId) })).filter((x): x is { q: QuestionOut; it: Item } => Boolean(x.it));
  const mk = (x: { q: QuestionOut; it: Item }, value: string): PickChoice => ({ itemId: x.it.id, slot: x.it.slot, label: x.it.label, question: x.q.text, value });

  if (YES.test(one) || NO.test(one)) {
    const yes = YES.test(one);
    const choices = open.filter((x) => YESNO_Q.test(x.q.text)).map((x) => mk(x, yes ? "Yes" : "No"));
    out.pick = { kind: yes ? "yes" : "no", quote: one, span, choices };
    return out;
  }
  const o = one.match(ORDINAL);
  const n = o ? ORD_WORDS[o[1].toLowerCase()] ?? (/^[1-4]$/.test(o[1]) ? Number(o[1]) : undefined) : undefined;
  if (n) {
    const choices = open.flatMap((x) => {
      const opts = optionsOf(x.q.text);
      return opts[n - 1] ? [mk(x, opts[n - 1])] : [];
    });
    out.pick = { kind: "ordinal", quote: one, span, choices };
  }
  return out;
}

/** The change a person approves when they pick which question a short reply answers. */
export function choiceToChange(pick: ShortPick, c: PickChoice, items: Item[]): Change {
  const it = items.find((i) => i.id === c.itemId);
  const cur = it && confirmedText(it);
  return {
    id: `pick-${c.slot}-${pick.span[0]}`,
    kind: !cur ? "answers" : cur.toLowerCase() === c.value.toLowerCase() ? "answers" : LIST_SLOTS.has(c.slot) ? "new" : "changes",
    slot: c.slot,
    label: c.label,
    quote: pick.quote,
    span: pick.span,
    previous: cur ?? it?.quote,
    value: c.value,
    note: `The client wrote “${pick.quote}” in reply to “${c.question}”.`,
  };
}
