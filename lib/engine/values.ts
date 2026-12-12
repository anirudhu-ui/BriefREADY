// Comparing two stated values ("₹50,000" vs "50k", "15 Oct" vs "20 Dec"). Pure, no network.

const MULT: Record<string, number> = { k: 1e3, thousand: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, m: 1e6, mn: 1e6, million: 1e6, cr: 1e7, crore: 1e7, crores: 1e7 };
const WORDS: Record<string, string> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" };
const AMOUNT = /(\d[\d,]*(?:\.\d+)?)\s?(k|thousand|lakhs?|lacs?|l|mn|m|million|crores?|cr)?\b/gi;

/** Every number in the text, with k / lakh / crore applied: "₹2,00,000" -> [200000], "20k to 30k" -> [20000, 30000]. */
export function amountsOf(s: string): number[] {
  const text = s.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, (w) => WORDS[w.toLowerCase()]);
  const out: number[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const n = parseFloat(m[1].replace(/,/g, ""));
    if (Number.isNaN(n)) continue;
    const suffix = m[2]?.toLowerCase();
    out.push(n * (suffix ? (MULT[suffix] ?? 1) : 1));
  }
  return out;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const MON = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const DAY_FIRST = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}`, "i");
const MONTH_FIRST = new RegExp(`\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "i");

/** Day and month of a date written in words ("20 December", "Oct 15th"), or undefined. Year is ignored. */
export function monthDay(s: string): string | undefined {
  const a = DAY_FIRST.exec(s);
  if (a) return `${MONTHS.indexOf(a[2].toLowerCase())}-${Number(a[1])}`;
  const b = MONTH_FIRST.exec(s);
  if (b) return `${MONTHS.indexOf(b[1].toLowerCase())}-${Number(b[2])}`;
  return undefined;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Do two quotes state the same value for this slot? */
export function sameValue(slot: string, a: string, b: string): boolean {
  if (slot === "deadline") {
    const da = monthDay(a);
    const db = monthDay(b);
    if (da && db) return da === db;
  }
  const xa = amountsOf(a);
  const xb = amountsOf(b);
  if (xa.length && xb.length) return xa.length === xb.length && xa.every((v, i) => v === xb[i]);
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}
