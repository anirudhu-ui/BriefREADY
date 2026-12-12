import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { analyze } from "../../lib/engine";
import { isSubstringNormalised, sliceCp } from "../../lib/engine/text";
import { checkConfirmable } from "../../lib/engine/verifier";
import { LEXICON } from "../../data";

interface Rec { id: string; synthetic: boolean; project_type: string; request_text: string }
const load = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8")) as Rec[];
// golden.json is hand-built; adaption-golden.json holds the 58 Adaption-generated requests (7 project types).
const recs = [...load("./golden.json"), ...load("./adaption-golden.json")];

describe("golden set (Basic mode)", () => {
  it("has at least 10 records covering 6 project types, all marked synthetic", () => {
    expect(recs.length).toBeGreaterThanOrEqual(70);
    expect(new Set(recs.map((r) => r.project_type)).size).toBeGreaterThanOrEqual(7);
    expect(recs.every((r) => r.synthetic)).toBe(true);
  });
  for (const r of recs) {
    it(`${r.id}: every displayed quote exists in the original`, async () => {
      const res = await analyze(r.request_text);
      expect(res.items.length).toBeGreaterThan(0);
      for (const it of res.items) {
        if (it.status === "missing") {
          expect(it.quote).toBeUndefined();
          continue;
        }
        expect(it.quote, `${it.slot} has no quote`).toBeTruthy();
        expect(isSubstringNormalised(r.request_text, it.quote!), `${r.id} ${it.slot}: ${it.quote}`).toBe(true);
        expect(sliceCp(r.request_text, it.span!).trim()).toBe(it.quote);
        if (it.status === "confirmed") expect(checkConfirmable(it.quote!, LEXICON), `${r.id} ${it.slot} confirmed but fragile`).toBeUndefined();
      }
      expect(res.questions.length).toBeLessThanOrEqual(7);
    });
  }
});
