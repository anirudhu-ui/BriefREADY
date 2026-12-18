import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { analyze } from "../../lib/engine";

// Slot agreement between the engine (Basic mode) and the human labels in adaption-labels.json.
// The target is 87%, on every split. Refresh the labels with `npm run review:score` after editing review-sheet.csv.
interface Rec { id: string; request_text: string; split: string }
interface Label { id: string; slot: string; status: string }
const read = <T>(f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8")) as T;
const recs = read<Rec[]>("./adaption-golden.json");
const labels = read<Label[]>("./adaption-labels.json");

describe("slot agreement with human labels (Basic mode)", async () => {
  const want = new Map(labels.map((l) => [`${l.id}|${l.slot}`, l.status]));
  const tally: Record<string, { n: number; ok: number }> = { all: { n: 0, ok: 0 } };
  for (const r of recs) {
    const res = await analyze(r.request_text, { llm: null });
    for (const it of res.items.filter((i) => !i.slot.startsWith("x-"))) {
      const w = want.get(`${r.id}|${it.slot}`);
      if (!w) continue;
      for (const k of ["all", r.split]) {
        const t = (tally[k] ??= { n: 0, ok: 0 });
        t.n++;
        if (it.status === w) t.ok++;
      }
    }
  }
  it("labels cover every slot", () => expect(tally.all.n).toBe(labels.length));
  for (const k of ["all", "tune", "holdout"]) {
    it(`${k}: at least 87% of slots match`, () => {
      expect(tally[k].n).toBeGreaterThan(0);
      expect(tally[k].ok / tally[k].n).toBeGreaterThanOrEqual(0.87);
    });
  }
});
