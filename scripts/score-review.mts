// Reads the filled tests/golden/review-sheet.csv and reports slot agreement between the engine (Basic mode) and the human labels.
// Rows with an empty or invalid your_status are skipped. Writes tests/golden/adaption-labels.json.
import { readFileSync, writeFileSync } from "node:fs";

function parse(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [], cell = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') inQ = false; else cell += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); out.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}
const [head, ...body] = parse(readFileSync("tests/golden/review-sheet.csv", "utf8")).filter((r) => r.length > 1);
const ix = Object.fromEntries(head.map((h, i) => [h, i]));
const OK = new Set(["confirmed", "unclear", "missing"]);
const tally: Record<string, { n: number; agree: number; uExp: number; uHit: number; falseC: number }> = {};
const labels: { id: string; slot: string; status: string }[] = [];
for (const r of body) {
  const mine = (r[ix.your_status] ?? "").trim().toLowerCase();
  if (!OK.has(mine)) continue;
  labels.push({ id: r[ix.id], slot: r[ix.slot], status: mine });
  for (const k of [r[ix.split], "all"]) {
    const t = (tally[k] ??= { n: 0, agree: 0, uExp: 0, uHit: 0, falseC: 0 });
    t.n++;
    if (r[ix.engine_status] === mine) t.agree++;
    if (mine === "unclear") { t.uExp++; if (r[ix.engine_status] === "unclear") t.uHit++; }
    if (r[ix.engine_status] === "confirmed" && mine !== "confirmed") t.falseC++;
  }
}
if (!labels.length) { console.log("No rows have a your_status yet. Fill the column with confirmed, unclear or missing."); process.exit(0); }
writeFileSync("tests/golden/adaption-labels.json", JSON.stringify(labels, null, 1) + "\n");
const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}% (${a}/${b})` : "n/a");
console.log("| Split | Labelled slots | Slot agreement | Unclear recall | False-confirms |\n|---|---|---|---|---|");
for (const [k, t] of Object.entries(tally)) console.log(`| ${k} | ${t.n} | ${pct(t.agree, t.n)} | ${pct(t.uHit, t.uExp)} | ${t.falseC} |`);
