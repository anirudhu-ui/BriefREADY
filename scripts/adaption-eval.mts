// Runs the Adaption-generated requests through the pipeline (Basic mode) and reports
// pack detection, hard-rule violations and label counts. Pass --show-tune to print per-record items
// for the tune split only (the holdout split is never printed, so it stays unseen).
import { readFileSync, writeFileSync } from "node:fs";
import { analyze } from "../lib/engine";
import { PACKS } from "../data";
import { detectPack } from "../lib/engine/packs";
import { isSubstringNormalised, sliceCp } from "../lib/engine/text";
import { checkConfirmable } from "../lib/engine/verifier";
import { LEXICON } from "../data";

interface Rec { id: string; project_type: string; request_text: string; split: "tune" | "holdout" }
const recs = JSON.parse(readFileSync("tests/golden/adaption-golden.json", "utf8")) as Rec[];
const show = process.argv.includes("--show-tune");

const stat = { tune: { n: 0, pack: 0, viol: 0, c: 0, u: 0, m: 0, q: 0 }, holdout: { n: 0, pack: 0, viol: 0, c: 0, u: 0, m: 0, q: 0 } };
const wrongPack: string[] = [];
for (const r of recs) {
  const s = stat[r.split];
  s.n++;
  const det = detectPack(r.request_text, PACKS).pack.id;
  if (det === r.project_type) s.pack++;
  else if (r.split === "tune") wrongPack.push(`${r.id}: expected ${r.project_type}, detected ${det}`);
  const res = await analyze(r.request_text);
  for (const it of res.items) {
    s[it.status === "confirmed" ? "c" : it.status === "unclear" ? "u" : "m"]++;
    if (it.status !== "missing") {
      const ok = it.quote && isSubstringNormalised(r.request_text, it.quote) && sliceCp(r.request_text, it.span!).trim() === it.quote;
      const frag = it.status === "confirmed" && it.quote && checkConfirmable(it.quote, LEXICON);
      if (!ok || frag) { s.viol++; if (r.split === "tune") console.log("VIOLATION", r.id, it.slot, it.quote); }
    }
  }
  s.q += res.questions.length;
  if (res.questions.length > 7) { s.viol++; }
  if (show && r.split === "tune") {
    console.log(`\n## ${r.id} [pack ${res.pack}]\n${r.request_text}`);
    for (const it of res.items) console.log(`  ${it.status.padEnd(9)} ${it.slot.padEnd(16)} ${it.quote ? JSON.stringify(it.quote) : ""}`);
  }
}
console.log("\n--- summary ---");
for (const k of ["tune", "holdout"] as const) {
  const s = stat[k];
  console.log(`${k}: ${s.n} records | pack detection ${s.pack}/${s.n} | rule violations ${s.viol} | items C/U/M ${s.c}/${s.u}/${s.m} | avg questions ${(s.q / s.n).toFixed(1)}`);
}
if (wrongPack.length) console.log("\nTune pack misses:\n" + wrongPack.join("\n"));

const pct = (a: number, b: number) => `${Math.round((100 * a) / b)}% (${a}/${b})`;
const all = { n: stat.tune.n + stat.holdout.n, pack: stat.tune.pack + stat.holdout.pack, viol: stat.tune.viol + stat.holdout.viol };
writeFileSync(
  "tests/golden/adaption-results.md",
  `# Adaption test-data results

Mode: Basic (rules only). Records: ${all.n} synthetic requests generated with Adaption, 7 project types.
Split: every 4th record per project type is held out (${stat.holdout.n}); the rest (${stat.tune.n}) were used while fixing rules.
These records have no expected slot labels yet, so this report covers pack detection and the hard rules only.

| Split | Pack detection | Hard-rule violations |
|---|---|---|
| tune | ${pct(stat.tune.pack, stat.tune.n)} | ${stat.tune.viol} |
| holdout | ${pct(stat.holdout.pack, stat.holdout.n)} | ${stat.holdout.viol} |
| all | ${pct(all.pack, all.n)} | ${all.viol} |

Hard rules: every quote is a substring of the original, its span slices back to the same text, no Confirmed item contains a vague word, at most 7 questions.
`,
);
