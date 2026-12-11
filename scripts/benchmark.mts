// Runs the golden set through the pipeline and writes benchmark-results.md.
// Basic mode by default. Pass --ai to use Groq/Gemini when keys are set in .env.local.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { analyze } from "../lib/engine";
import { createLlm } from "../lib/engine/llm";
import { isSubstringNormalised } from "../lib/engine/text";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const useAi = process.argv.includes("--ai");
const llm = useAi ? createLlm() : null;
if (useAi && !llm) throw new Error("--ai needs GROQ_API_KEY and GROQ_MODEL (or Gemini equivalents)");

interface Rec { id: string; request_text: string; split: "tune" | "holdout"; expected?: { slot: string; status: string }[] }
const recs = JSON.parse(readFileSync("tests/golden/golden.json", "utf8")) as Rec[];

interface Tally { quotes: number; grounded: number; pairs: number; agree: number; unclearExp: number; unclearHit: number; falseConfirm: number; falseConfirmList: string[]; aiRuns: number }
const blank = (): Tally => ({ quotes: 0, grounded: 0, pairs: 0, agree: 0, unclearExp: 0, unclearHit: 0, falseConfirm: 0, falseConfirmList: [], aiRuns: 0 });
const T: Record<string, Tally> = { tune: blank(), holdout: blank(), all: blank() };

for (const r of recs) {
  const res = await analyze(r.request_text, { llm });
  for (const key of [r.split, "all"]) {
    const t = T[key];
    if (res.mode === "ai") t.aiRuns++;
    for (const it of res.items) {
      if (it.quote) {
        t.quotes++;
        if (isSubstringNormalised(r.request_text, it.quote)) t.grounded++;
      }
    }
    for (const e of r.expected ?? []) {
      const got = res.items.find((i) => i.slot === e.slot);
      t.pairs++;
      if (got?.status === e.status) t.agree++;
      if (e.status === "unclear") {
        t.unclearExp++;
        if (got?.status === "unclear") t.unclearHit++;
      }
      if (got?.status === "confirmed" && e.status !== "confirmed") {
        t.falseConfirm++;
        t.falseConfirmList.push(`${r.id}/${e.slot} (expected ${e.status}): "${got.quote}"`);
      }
    }
  }
}

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}% (${a}/${b})` : "n/a");
const row = (name: string, t: Tally) => `| ${name} | ${pct(t.grounded, t.quotes)} | ${pct(t.agree, t.pairs)} | ${pct(t.unclearHit, t.unclearExp)} | ${t.falseConfirm} |`;
const out = [
  `# Benchmark results`,
  ``,
  `Mode: ${useAi ? "AI (Groq/Gemini with rules)" : "Basic (rules only)"}. Records: ${recs.length}, all synthetic. Expected labels: AI draft, not yet human-reviewed.`,
  `"tune" = records used while fixing rules; "holdout" = last 4 records, never tuned on.`,
  ``,
  `| Split | Grounding rate | Slot agreement | Unclear recall | False-confirms |`,
  `|---|---|---|---|---|`,
  row("tune", T.tune),
  row("holdout", T.holdout),
  row("all", T.all),
  ``,
  `False-confirms (pipeline said Confirmed, label said otherwise):`,
  ...(T.all.falseConfirmList.length ? T.all.falseConfirmList.map((x) => `- ${x}`) : ["- none"]),
  ``,
].join("\n");
writeFileSync("benchmark-results.md", out);
console.log(out);
