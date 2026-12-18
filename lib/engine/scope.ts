// Scope-change helper. The hours below are a rule of thumb to start from, never a quote:
// the person types their own hours and rate, and the note says it is an estimate.
export interface HoursRange { low: number; high: number; count: number; unit: string; basis: string }

const PER: Record<string, { low: number; high: number; unit: string }> = {
  pages: { low: 4, high: 8, unit: "page" },
  features: { low: 8, high: 24, unit: "feature" },
  integrations: { low: 8, high: 20, unit: "integration" },
  platforms: { low: 40, high: 120, unit: "platform" },
  languages: { low: 10, high: 30, unit: "language" },
  scope: { low: 4, high: 16, unit: "item" },
};
const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1, an: 1 };

function countOf(quote: string): number {
  const num = quote.match(/\b(\d{1,2})\b/);
  if (num) return Number(num[1]);
  const w = quote.toLowerCase().match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/);
  if (w) return WORDS[w[1]];
  const parts = quote.split(/,|\band\b|&|\+/i).map((x) => x.trim()).filter(Boolean);
  return Math.max(1, parts.length);
}

/** A starting range for a request that adds to a list point; null where no honest rule of thumb exists. */
export function roughHours(slot: string, quote: string): HoursRange | null {
  const r = PER[slot];
  if (!r) return null;
  const count = Math.min(countOf(quote), 20);
  return { low: r.low * count, high: r.high * count, count, unit: r.unit, basis: `rule of thumb: ${r.low}-${r.high} h per ${r.unit}, counted ${count}` };
}

export interface NoteInput {
  label: string;
  quote: string;
  previous?: string;
  hours?: number;
  rate?: number;
  currency?: string;
  kind: "new" | "changes";
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** A message the freelancer can send before doing extra work. Always labelled as an estimate. */
export function changeNote(i: NoteInput): string {
  const cur = i.currency ?? "";
  const lines = [
    i.kind === "new" ? `Change request: ${i.label}` : `Change to a confirmed point: ${i.label}`,
    `You wrote: “${i.quote}”`,
    i.previous ? `The brief says now: ${i.previous}` : "This was not in the confirmed brief.",
  ];
  if (i.hours && i.hours > 0) {
    lines.push(i.rate && i.rate > 0 ? `My estimate: ${fmt(i.hours)} h x ${cur}${fmt(i.rate)}/h = ${cur}${fmt(i.hours * i.rate)}` : `My estimate: ${fmt(i.hours)} h`);
  } else lines.push("My estimate: to be confirmed");
  lines.push("This is an estimate, not a fixed quote. The delivery date may move. I will start on it after you approve.");
  return lines.join("\n");
}
