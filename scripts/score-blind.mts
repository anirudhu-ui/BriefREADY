// Scores the engine (Basic mode) against labels you made BEFORE running it.
//   npx tsx scripts/score-blind.mts            summary
//   npx tsx scripts/score-blind.mts --verbose  also list every disagreement
//   npx tsx scripts/score-blind.mts --sheet path/to/labelled.csv
// The blind set is for measuring only. Do not tune patterns on it: when a miss is worth fixing, move that request
// to the tune set and write a fresh blind request to replace it.
import { readFileSync } from "node:fs";
import { analyze } from "../lib/engine";

const args = process.argv.slice(2);
const verbose = args.includes("--verbose");
const sheetPath = args.includes("--sheet") ? args[args.indexOf("--sheet") + 1] : "tests/golden/blind/blind-review-sheet.csv";

function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  const src = text.replace(/^\uFEFF/, ""); // Excel adds a byte-order mark to "CSV UTF-8"
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); out.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter((r) => r.length > 1);
}

const [head, ...body] = parseCsv(readFileSync(sheetPath, "utf8"));
const ix = Object.fromEntries(head.map((h, i) => [h, i]));
const labels = new Map<string, string>();
let blank = 0;
for (const r of body) {
  const s = (r[ix.your_status] ?? "").trim().toLowerCase();
  if (!s) { blank++; continue; }
  if (!["confirmed", "unclear", "missing"].includes(s)) throw new Error(`Bad your_status "${s}" for ${r[ix.id]} / ${r[ix.slot]}`);
  labels.set(`${r[ix.id]}|${r[ix.slot]}`, s);
}
if (!labels.size) { console.log("No labels yet: fill your_status in the sheet first."); process.exit(1); }
if (blank) console.log(`Note: ${blank} rows have no label and are skipped.\n`);

const reqs = JSON.parse(readFileSync(new URL("../tests/golden/blind/blind-requests.json", import.meta.url), "utf8")) as { id: string; language: string; pack: string; request_text: string }[];
type T = { n: number; ok: number; unclear: number; unclearHit: number; falseConfirm: number };
const tally: Record<string, T> = {};
const bump = (k: string, f: (t: T) => void) => f((tally[k] ??= { n: 0, ok: 0, unclear: 0, unclearHit: 0, falseConfirm: 0 }));
const bad: string[] = [];
let packOk = 0;
for (const r of reqs) {
  if (![...labels.keys()].some((k) => k.startsWith(r.id + "|"))) continue;
  const det = await analyze(r.request_text, { llm: null }); // pack detection, as a user would get it
  if (det.pack === r.pack) packOk++;
  else bad.push(`PACK  ${r.id}: engine chose "${det.pack}", intended "${r.pack}"`);
  const res = await analyze(r.request_text, { llm: null, packId: r.pack }); // slots judged under the intended pack
  for (const it of res.items.filter((i) => !i.slot.startsWith("x-"))) {
    const want = labels.get(`${r.id}|${it.slot}`);
    if (!want) continue;
    const group = r.language === "en" ? "english" : "hindi/telugu mix";
    for (const k of ["all", group]) bump(k, (t) => {
      t.n++;
      if (it.status === want) t.ok++;
      if (want === "unclear") { t.unclear++; if (it.status === "unclear") t.unclearHit++; }
      if (it.status === "confirmed" && want !== "confirmed") t.falseConfirm++;
    });
    if (it.status !== want) bad.push(`SLOT  ${r.id} ${it.slot}: engine=${it.status} you=${want} quote=${JSON.stringify(it.quote ?? "")}`);
  }
}
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}% (${a}/${b})` : "n/a");
console.log("| Group | Labelled slots | Slot agreement | Unclear recall | False-confirms |\n|---|---|---|---|---|");
for (const k of ["all", "english", "hindi/telugu mix"]) { const t = tally[k]; if (t) console.log(`| ${k} | ${t.n} | ${pct(t.ok, t.n)} | ${pct(t.unclearHit, t.unclear)} | ${t.falseConfirm} |`); }
const nReq = reqs.filter((r) => [...labels.keys()].some((k) => k.startsWith(r.id + "|"))).length;
console.log(`\nPack detection: ${pct(packOk, nReq)} of the labelled requests went to the intended pack.`);
if (verbose) console.log("\n" + bad.join("\n"));
else console.log(`\n${bad.length} disagreements (run with --verbose to list them).`);
