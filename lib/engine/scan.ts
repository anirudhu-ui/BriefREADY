import * as chrono from "chrono-node";
import type { Hit, HitKind, LexEntry } from "./types";

export function buildU16ToCp(text: string): Int32Array {
  const t = new Int32Array(text.length + 1);
  let cp = 0;
  for (let i = 0; i < text.length; ) {
    const c = text.codePointAt(i)!;
    const w = c > 0xffff ? 2 : 1;
    for (let k = 0; k < w; k++) t[i + k] = cp;
    i += w;
    cp++;
  }
  t[text.length] = cp;
  return t;
}

export function sentenceSpans(text: string, t: Int32Array): [number, number][] {
  const seg = new Intl.Segmenter("en", { granularity: "sentence" });
  return Array.from(seg.segment(text)).map((s) => [t[s.index], t[s.index + s.segment.length]] as [number, number]);
}

function sentenceOf(sentences: [number, number][], cp: number): number {
  for (let i = 0; i < sentences.length; i++) if (cp >= sentences[i][0] && cp < sentences[i][1]) return i;
  return Math.max(0, sentences.length - 1);
}

const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---- time -------------------------------------------------------------
const TEMPORAL =
  /\d|\b(?:today|tomorrow|tonight|yesterday|next|this|coming|week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)\b/i;
const DURATION_SRC =
  "\\b(?:within|in|over|after|by)\\s+(?:the next\\s+)?(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+)\\s+(?:day|week|month|year)s?\\b";

// "30 seconds" on its own is a length, not a date; chrono reads it as "30 seconds from now".
const BARE_DURATION = /^\d+\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)$/i;

// "a week" in "one thumbnail a week" is a frequency; "last month" in "like the one we saw last month" is a past reference.
// Neither is a deadline.
const FREQUENCY = /^(?:a|an|per|each|every)\s+(?:day|week|month|year)$/i;
const PAST_REFERENCE = /^(?:last|previous)\s+\w+$|\bago$/i;

export function parseTimes(text: string) {
  return chrono
    .parse(text, new Date(), { forwardDate: true })
    .filter((r) => !BARE_DURATION.test(r.text.trim()))
    .filter((r) => !FREQUENCY.test(r.text.trim()) && !PAST_REFERENCE.test(r.text.trim()))
    .filter((r) => TEMPORAL.test(r.text) || /^[A-Z]/.test(r.text));
}

const RELATIVE_PHRASE =
  /\b(?:(?:end|start|beginning|middle) of|mid)\s+(?:the\s+)?(?:this\s+|next\s+)?(?:month|week|year|quarter)\b|\b(?:this|next)\s+(?:month|week|year|quarter)\b/i;

export function timeVagueness(quote: string): string | undefined {
  if (RELATIVE_PHRASE.test(quote)) return "Relative time with no calendar date.";
  const rs = parseTimes(quote);
  const dur = new RegExp(DURATION_SRC, "i").test(quote);
  if (rs.length === 0 && !dur) return undefined;
  const absolute = rs.some((r) => r.start.isCertain("day") && r.start.isCertain("month"));
  return absolute ? undefined : "Relative time with no calendar date.";
}

const UNIT =
  /\b(?:pages?|screens?|days?|weeks?|months?|years?|hours?|minutes?|users?|items?|products?|posts?|words?|seconds?|revisions?|rounds?|versions?|concepts?|options?|logos?|videos?|reels?|articles?|newsletters?|emails?|captions?|pieces?|slides?|stories|rupees|dollars|bucks|usd|inr|rs|euros?|lakhs?|lacs?|crores?|thousand|million|am|pm|jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\b|[₹$€£%]|\d\s?(?:k|m|l|cr)\b/i;
export const numberWithoutUnit = (q: string): boolean => !LOCAL_UNIT.test(q) && (/\d/.test(q) && !UNIT.test(q));
// Hindi and Telugu unit words (native and Latin script), so "5 पेज" or "20 hazaar" counts as having a unit
const LOCAL_UNIT = /पेज|रुपय|रुपए|हज़ार|हजार|लाख|दिन|हफ्त|महीन|పేజీ|రూపాయ|వేల|లక్ష|రోజు|వారా|నెల|\b(?:rupaye|rupayalu|hazaar|hazar|din|hafte|mahine|vela|velu|rojulu|vaaralu|nelalu)\b/i;

export const APPROX = /\b(?:around|approx\.?|approximately|roughly|nearly|almost|ish)\b|\babout\b(?=\s*(?:₹|rs\.?|inr|\$|€|£)?\s*(?:\d|(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|hundred|half|next|this|end|mid|diwali|eid|holi|christmas|new year)\b))|~/i;

// ---- lexicon ------------------------------------------------------------
export interface CompiledLex {
  entry: LexEntry;
  re: RegExp;
}
const lexCache = new WeakMap<LexEntry[], CompiledLex[]>();
export function compileLexicon(lex: LexEntry[]): CompiledLex[] {
  const hit = lexCache.get(lex);
  if (hit) return hit;
  const out = lex.map((entry) => {
    const src = entry.pattern ?? "\\b(?:" + (entry.terms ?? []).map(esc).join("|") + ")\\b";
    return { entry, re: src.startsWith("(?cs)") ? new RegExp(src.slice(5), "gu") : new RegExp(src, "giu") };
  });
  lexCache.set(lex, out);
  return out;
}

export function lexMatches(text: string, lex: LexEntry[]): LexEntry[] {
  const found: LexEntry[] = [];
  for (const { entry, re } of compileLexicon(lex)) {
    re.lastIndex = 0;
    if (re.test(text)) found.push(entry);
  }
  return found;
}

// ---- scan -----------------------------------------------------------------
const HEDGE = "(?:around|about|approx\\.?|approximately|roughly|nearly|almost|under|up to|~)\\s*";
const CUR = "(?:₹|rs\\.?|inr|\\$|usd|€|eur|£|gbp)";
const NUM = "\\d[\\d,]*(?:\\.\\d+)?";
const SUF = "(?:\\s?(?:k|lakhs?|lacs?|l|m|mn|million|crores?|cr|thousand)\\b)?";
// Hindi and Telugu amounts: "30 velu" is 30,000 and "20 हज़ार" is 20,000
const MAG = "(?:hazaar|hazar|hajar|velu|vela|veyyi|lakhs?|lacs?|crores?|ह(?:\\u095B|\\u091C\\u093C|\\u091C)ार|लाख|करोड़|వేలు|వేల|లక్షలు|లక్ష|కోట్లు)(?![\\p{L}\\p{M}])";
const MONEY_L = `(?:${HEDGE})?${NUM}\\s?${MAG}`;
const MONEY_A = `(?:${HEDGE})?${CUR}\\s?${NUM}${SUF}`;
const MONEY_C = `\\b(?:budget|pay|paying|spend)(?:\\s+(?:is|of|will be|:))?\\s*${NUM}(?!\\d|[,.]\\d|\\s?${MAG}|\\s?(?:k|lakhs?|lacs?|l|m|mn|million|crores?|cr|thousand|rupees|dollars|bucks|usd|inr|euros?|days?|weeks?|pages?|months?)\\b)`;
const MONEY_R = `(?:${HEDGE})?(?:${CUR}\\s?)?${NUM}${SUF}\\s*(?:to|-|–|and)\\s*(?:${CUR}\\s?)?${NUM}${SUF}`;
const MONEY_B = `(?:${HEDGE})?${NUM}\\s?(?:k|lakhs?|lacs?|thousand|rupees|dollars|bucks|usd|inr|euros?)\\b`;
const HAS_CURRENCY = /[₹$€£]|\d\s?(?:hazaar|hazar|hajar|velu|vela|veyyi|हज़ार|हजार|लाख|వేలు|వేల|లక్ష)|\d\s?(?:k|lakhs?|lacs?|l|m|mn|million|crores?|cr|thousand)\b|\b(?:rs|inr|usd|eur|gbp|rupees|dollars|bucks)\b/i;
const RESP =
  "\\b(?:(?:i['’]?ll|i will|i can|we['’]?ll|we will|we can|i(?:['’]ve| have)|we(?:['’]ve| have))\\s+(?:send|provide|share|give|supply|write|design|handle|create|upload|take care of|bring|get|have|do|ready)|you(?:['’]?ll| will| can| should)\\s+(?:send|provide|share|give|supply|write|design|handle|create|upload|take care of))\\b(?:(?!\\s+(?:by|before|until|within|on)\\b)[^.!?\\n,;]){0,60}";

export interface ScanResult {
  sentences: [number, number][];
  hits: Hit[];
}

export function scan(text: string, lexicon: LexEntry[]): ScanResult {
  const t = buildU16ToCp(text);
  const sentences = sentenceSpans(text, t);
  const hits: Hit[] = [];

  const push = (kind: HitKind, i: number, len: number, extra: Partial<Hit> = {}) => {
    let s = i;
    let e = i + len;
    while (isWord(text[e - 1]) && isWord(text[e])) e++; // never cut a word in half
    while (s < e && /\s/.test(text[s])) s++;
    while (e > s && /[\s.,;:!?]/.test(text[e - 1])) e--;
    if (e <= s) return;
    const span: [number, number] = [t[s], t[e]];
    const s1 = sentenceOf(sentences, span[0]);
    if (s1 !== sentenceOf(sentences, span[1] - 1)) return;
    hits.push({ kind, span, quote: text.slice(s, e), sentence: s1, ...extra });
  };
  const run = (src: string, kind: HitKind) => {
    const re = new RegExp(src, "giu");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m[0].length === 0) re.lastIndex++;
      else push(kind, m.index, m[0].length);
    }
  };

  run(DURATION_SRC, "duration");
  const durRanges = hits.filter((h) => h.kind === "duration").map((h) => h.span);
  for (const r of parseTimes(text)) {
    const a = t[r.index];
    const b = t[r.index + r.text.length];
    if (durRanges.some(([x, y]) => a < y && b > x)) continue;
    push("date", r.index, r.text.length, { certain: r.start.isCertain("day") && r.start.isCertain("month") });
  }
  run(MONEY_R, "money");
  // a bare range such as "5-10 posts" is a quantity, not money: keep ranges that carry a currency or a k/lakh suffix
  for (let i = hits.length - 1; i >= 0; i--) {
    if (hits[i].kind === "money" && !HAS_CURRENCY.test(hits[i].quote)) hits.splice(i, 1);
  }
  run(MONEY_A, "money");
  run(MONEY_B, "money");
  run(MONEY_L, "money");
  run(MONEY_C, "money");
  run(RESP, "responsibility");

  // drop overlapping money duplicates, keep the longest
  const money = hits.filter((h) => h.kind === "money").sort((x, y) => y.span[1] - y.span[0] - (x.span[1] - x.span[0]));
  const dropped = new Set<Hit>();
  for (const a of money) {
    if (dropped.has(a)) continue;
    for (const b of money) if (a !== b && !dropped.has(b) && a.span[0] < b.span[1] && b.span[0] < a.span[1]) dropped.add(b);
  }

  for (const { entry, re } of compileLexicon(lexicon)) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m[0].length === 0) re.lastIndex++;
      else push(entry.kind, m.index, m[0].length, { entry });
    }
  }

  const kept = hits.filter((h) => !dropped.has(h));
  kept.sort((a, b) => a.span[0] - b.span[0]);
  return { sentences, hits: kept };
}

export function matchPatterns(text: string, sentences: [number, number][], patterns: string[]): Hit[] {
  const t = buildU16ToCp(text);
  const out: Hit[] = [];
  for (const src of patterns) {
    let re: RegExp;
    try {
      // a pattern that starts with (?cs) is case-sensitive, so it can tell "like Apple" from "like fast"
      re = src.startsWith("(?cs)") ? new RegExp(src.slice(5), "gu") : new RegExp(src, "giu");
    } catch {
      continue;
    }
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      let s = m.index;
      let e = m.index + m[0].length;
      while (isWord(text[e - 1]) && isWord(text[e])) e++;
      while (s < e && /\s/.test(text[s])) s++;
      while (e > s && /[\s.,;:!?]/.test(text[e - 1])) e--;
      if (e <= s) continue;
      const span: [number, number] = [t[s], t[e]];
      const s1 = sentenceOf(sentences, span[0]);
      if (s1 !== sentenceOf(sentences, span[1] - 1)) continue;
      out.push({ kind: "pattern", span, quote: text.slice(s, e), sentence: s1 });
    }
  }
  return out.sort((a, b) => a.span[0] - b.span[0]);
}
