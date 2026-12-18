// Writes tests/golden/review-sheet.csv: every checklist slot of the 58 Adaption requests with the label the
// engine gives it (Basic mode). A person fills the "your_status" column (confirmed / unclear / missing).
// Then run `npm run review:score` to measure slot agreement against human labels.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { analyze } from "../lib/engine";

interface Rec { id: string; project_type: string; request_text: string; split: string }
const recs = JSON.parse(readFileSync("tests/golden/adaption-golden.json", "utf8")) as Rec[];
const q = (s: string) => `"${s.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
const rows = [["id", "split", "project_type", "slot", "label", "engine_status", "engine_quote", "your_status", "notes", "request_text"].join(",")];
for (const r of recs) {
  const res = await analyze(r.request_text, { llm: null });
  res.items.filter((i) => !i.slot.startsWith("x-")).forEach((it, k) => {
    rows.push([r.id, r.split, r.project_type, it.slot, q(it.label), it.status, q(it.quote ?? ""), "", "", k === 0 ? q(r.request_text) : ""].join(","));
  });
}
// never overwrite a sheet that already has labels in it
const target = "tests/golden/review-sheet.csv";
const filled = existsSync(target) && /,(confirmed|unclear|missing),[^,\n]*,[^,\n]*,/.test(readFileSync(target, "utf8").split("\n").slice(1).map((l) => l.replace(/"[^"]*"/g, "x")).join("\n"));
const out = filled ? "tests/golden/review-sheet.new.csv" : target;
writeFileSync(out, rows.join("\n") + "\n");
console.log(`Wrote ${out} with ${rows.length - 1} rows for ${recs.length} requests.${filled ? " The existing sheet already has labels, so it was left alone." : ""}`);
