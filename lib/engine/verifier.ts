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

export function verifyCandidates(text: string, nm: NormMap, cands: Candidate[], lexicon: LexEntry[]): Verified[] {
  const out: Verified[] = [];
  for (const c of cands) {
    // Gate A
    const loc = locateQuote(nm, c.quote, c.hint);
    if (!loc) continue;
    const quote = sliceCp(text, loc.span).trim();
    if (quote.length < 1 || quote.length > 160) continue;

    let status = c.status;
    let reason = c.reason;
    let entry = c.entry;
    let vague = c.entry?.kind === "vague";
    // Gate B
    if (status === "confirmed") {
      const bad = checkConfirmable(quote, lexicon);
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
      label = label && labelMatchesQuote(label, quote) ? label : `“${quote}”`;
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
    });
  }
  return out;
}
