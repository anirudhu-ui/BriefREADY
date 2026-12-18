// Evidence Lock. Gates A (quote), B (status), D (wording). C and E live in orchestrator / derive.
import type { LexEntry, Status } from "./types";
import { type NormMap, locateQuote, sliceCp } from "./text";
import { APPROX, lexMatches, numberWithoutUnit, timeVagueness } from "./scan";

export interface Candidate {
  slot: string;
  standalone?: boolean;
  label?: string;
  status: "confirmed" | "unclear";
  quote: string;
  reason?: string;
  source: "rule" | "llm";
  hint?: [number, number];
  entry?: LexEntry;
  noClause?: boolean; // skip the clause-level hedge check (see PackSlot.stable)
  loose?: boolean; // came from a slot's vaguePatterns: loses to a firm or lexicon match for the same slot
}

export interface Verified {
  slot: string;
  standalone: boolean;
  label?: string;
  status: Exclude<Status, "missing">;
  quote: string; // always the ORIGINAL substring
  span: [number, number];
  reason?: string;
  vague: boolean;
  entry?: LexEntry;
  source: "rule" | "llm";
  snapped: boolean;
  loose?: boolean;
}

export interface Confirmable {
  reason: string;
  entry?: LexEntry;
}

// Gate B: can this quote stand as a confirmed fact?
export function checkConfirmable(quote: string, lexicon: LexEntry[]): Confirmable | undefined {
  const lex = lexMatches(quote, lexicon);
  const vague = lex.find((e) => e.kind === "vague");
  if (vague) return { reason: vague.why, entry: vague };
  const hedge = lex.find((e) => e.kind === "hedge");
  if (hedge) return { reason: hedge.why, entry: hedge };
  if (APPROX.test(quote)) return { reason: "Approximate value, not a firm one." };
  const tv = timeVagueness(quote);
  if (tv) return { reason: tv };
  if (numberWithoutUnit(quote)) return { reason: "A number with no unit." };
  return undefined;
}

// Gate B2: a quote can look firm on its own while the clause around it is hedged
// ("maybe 20k to 30k", "not sure if we need iOS", "just a rough idea of 40k"). Only the clause is checked,
// not the whole sentence, so a hedge about one point does not demote a different point.
const CLAUSE_BREAK = /[.!?;\n]|,\s|\s[-–—]\s|\b(?:but|though|although|however)\b/gi;
const UNDECIDED = [
  /\b(?:haven['’]?t|hasn['’]?t|have not|has not|don['’]?t|do not|didn['’]?t|did not)\s+(?:yet\s+)?(?:decided|finali[sz]ed|fixed|approved|confirmed|chosen|set|listed|know)\b/i,
  /\bnot (?:yet )?(?:decided|final|finalised|finalized|fixed|confirmed)\b/i,
  /\brough (?:idea|estimate|figure|guess)\b/i,
  /\b(?:hoping|hope|wondering)\b/i,
  /\b(?:i['’]?m|we['’]?re|i am|we are)\s+thinking\b/i,
];
const ASKS_YOU = /\b(?:let me know (?:if|whether)|if you can|whether you can|can you|could you|do you|are you able)\b/i;

export function clauseAround(text: string, span: [number, number]): string {
  const cps = Array.from(text);
  const before = cps.slice(0, span[0]).join("");
  const after = cps.slice(span[1]).join("");
  let start = 0;
  for (const m of before.matchAll(CLAUSE_BREAK)) start = m.index! + m[0].length;
  const stop = after.search(new RegExp(CLAUSE_BREAK.source, "i"));
  const end = stop === -1 ? after.length : stop;
  return before.slice(start) + cps.slice(span[0], span[1]).join("") + after.slice(0, end);
}

export function checkClause(text: string, span: [number, number], quote: string, lexicon: LexEntry[]): Confirmable | undefined {
  const clause = clauseAround(text, span);
  const hedge = lexMatches(clause, lexicon).find((e) => e.kind === "hedge");
  if (hedge) return { reason: hedge.why, entry: hedge };
  if (UNDECIDED.some((re) => re.test(clause))) return { reason: "The client sounds undecided in this sentence." };
  if (/^you\b/i.test(quote) && ASKS_YOU.test(clause)) return { reason: "Phrased as a question to you, not a settled point." };
  return undefined;
}

const STOP = new Set(["the", "and", "for", "with", "that", "this", "from", "your", "our", "are", "have", "will", "can", "you", "its", "not", "but"]);
function tokens(s: string): Set<string> {
  return new Set(
    (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/s$/, "")),
  );
}
// Gate D: model-written label must share a content word with its quote.
export function labelMatchesQuote(label: string, quote: string): boolean {
  const q = tokens(quote);
  for (const w of tokens(label)) if (q.has(w)) return true;
  return false;
}

// Anything a model writes that reaches the screen is untrusted: a successful prompt injection could put a link or a
// scam sentence there. Labels are limited to plain words, reasons must be plain sentences about the quote.
const PLAIN_LABEL = /^[\p{L}\p{N} ,'’&/()-]{1,50}$/u;
const LINKISH = /https?:|www\.|\w@\w|\.\w{2,}\/|[<>`\[\]{}\\|]|\b[a-z0-9-]+\.(?:com|net|org|io|in|co|app|xyz|ru|top|info|link|me)\b/i;
export function safeLabel(label: string | undefined, quote: string): string | undefined {
  return label && PLAIN_LABEL.test(label) && !LINKISH.test(label) && labelMatchesQuote(label, quote) ? label : undefined;
}
export function safeReason(reason: string | undefined, quote: string): string | undefined {
  if (!reason || reason.length > 160 || LINKISH.test(reason) || /[^\P{C}\n]/u.test(reason)) return undefined;
  return labelMatchesQuote(reason, quote) ? reason : undefined; // must talk about the client's own words
}

export function verifyCandidates(text: string, nm: NormMap, cands: Candidate[], lexicon: LexEntry[]): Verified[] {
  const out: Verified[] = [];
  for (const c of cands) {
    // Gate A
    const loc = locateQuote(nm, c.quote, c.hint);
    if (!loc) continue;
    const quote = sliceCp(text, loc.span).trim();
    if (quote.length < 1 || quote.length > 160) continue;

    let status = c.status;
    let reason = c.source === "llm" ? safeReason(c.reason, quote) : c.reason; // model text only if it passes the checks
    let entry = c.entry;
    let vague = c.entry?.kind === "vague";
    // Gate B
    if (status === "confirmed") {
      const bad = checkConfirmable(quote, lexicon) ?? (c.noClause ? undefined : checkClause(text, loc.span, quote, lexicon));
      if (bad) {
        status = "unclear";
        reason = bad.reason;
        entry = bad.entry ?? entry;
        vague = vague || bad.entry?.kind === "vague";
      }
    } else if (!reason) {
      reason = c.entry?.why ?? checkConfirmable(quote, lexicon)?.reason ?? "Not specific enough to act on.";
    }

    // Gate D (only free-text labels written by the model)
    let label = c.label;
    if (c.standalone && c.source === "llm") {
      label = safeLabel(label, quote) ?? `“${quote}”`;
    }
    out.push({
      slot: c.slot,
      standalone: Boolean(c.standalone),
      label,
      status,
      quote,
      span: loc.span,
      reason,
      vague,
      entry,
      source: c.source,
      snapped: !loc.exact,
      loose: c.loose,
    });
  }
  return out;
}
