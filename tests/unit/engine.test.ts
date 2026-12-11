import { describe, expect, it } from "vitest";
import { analyze } from "../../lib/engine";
import { scan } from "../../lib/engine/scan";
import { verifyCandidates } from "../../lib/engine/verifier";
import { normalizeWithMap } from "../../lib/engine/text";
import { LEXICON, PACKS } from "../../data";
import { SAMPLE_REQUEST } from "../../lib/sample";
import { briefToText, buildView } from "../../lib/engine/derive";
import { changeStatus, setValue } from "../../lib/engine/edit";
import { createLlm, parseLlmJson } from "../../lib/engine/llm";

const find = (r: Awaited<ReturnType<typeof analyze>>, slot: string) => r.items.find((i) => i.slot === slot)!;

describe("scanner", () => {
  it("finds money, relative date, responsibility and vague terms", () => {
    const { hits } = scan(SAMPLE_REQUEST, LEXICON);
    const kinds = new Set(hits.map((h) => h.kind));
    for (const k of ["money", "date", "responsibility", "vague", "hedge"]) expect(kinds.has(k as never)).toBe(true);
  });
  it("flags modern, quickly and around 20k as unclear in Basic mode", async () => {
    const r = await analyze(SAMPLE_REQUEST);
    expect(r.mode).toBe("basic");
    const quotes = r.items.filter((i) => i.status === "unclear").map((i) => i.quote);
    expect(quotes).toContain("modern");
    expect(quotes).toContain("quickly");
    expect(quotes).toContain("around 20k");
  });
});

describe("slot fill", () => {
  it("creates Missing items from the pack for slots with no evidence", async () => {
    const r = await analyze("I need a website.");
    const missing = r.items.filter((i) => i.status === "missing");
    expect(missing.length).toBeGreaterThanOrEqual(10);
    expect(missing.every((i) => !i.quote)).toBe(true);
    expect(find(r, "deliverable").status).toBe("confirmed");
  });
  it("sample request yields usable Basic output", async () => {
    const r = await analyze(SAMPLE_REQUEST, { llm: async () => { throw new Error("down"); } });
    expect(r.mode).toBe("basic");
    expect(find(r, "pages").quote).toBe("a menu page");
    expect(r.questions.length).toBeGreaterThan(0);
    expect(r.questions.length).toBeLessThanOrEqual(7);
  });
});

describe("evidence verifier", () => {
  const text = "Please build a website with a booking system for tables. Launch around next month, budget 50000.";
  const nm = normalizeWithMap(text);
  const v = (quote: string, status: "confirmed" | "unclear" = "confirmed") =>
    verifyCandidates(text, nm, [{ slot: "pages", status, quote, source: "llm" }], LEXICON);

  it("drops invented quotes", () => {
    expect(v("a native mobile app for iOS")).toHaveLength(0);
  });
  it("snaps altered quotes and returns the original substring", () => {
    const out = v("a website with a booking systems for tables");
    expect(out).toHaveLength(1);
    expect(text).toContain(out[0].quote);
    expect(out[0].snapped).toBe(true);
  });
  it("demotes confirmed + vague word", () => {
    const t = "We want a modern site";
    const out = verifyCandidates(t, normalizeWithMap(t), [{ slot: "visual_style", status: "confirmed", quote: "a modern site", source: "llm" }], LEXICON);
    expect(out[0].status).toBe("unclear");
  });
  it("demotes hedges, approximations, relative dates and unit-less numbers", () => {
    const cases: [string, string][] = [
      ["maybe 5 pages", "maybe 5 pages"],
      ["around 20k", "around 20k"],
      ["by next Friday", "by next Friday"],
      ["Budget is 50", "Budget is 50"],
    ];
    for (const [t, q] of cases) {
      const out = verifyCandidates(t, normalizeWithMap(t), [{ slot: "x", status: "confirmed", quote: q, source: "llm" }], LEXICON);
      expect(out[0].status, t).toBe("unclear");
    }
  });
  it("keeps firm facts confirmed", () => {
    for (const t of ["3 pages", "by 20 December 2026", "budget 50000 rupees", "a menu page"]) {
      const out = verifyCandidates(t, normalizeWithMap(t), [{ slot: "x", status: "confirmed", quote: t, source: "llm" }], LEXICON);
      expect(out[0].status, t).toBe("confirmed");
    }
  });
  it("Gate D replaces a label that shares no word with the quote", () => {
    const t = "We need three landing pages";
    const out = verifyCandidates(t, normalizeWithMap(t), [{ slot: "x-foo", standalone: true, label: "Elephant migration", status: "confirmed", quote: "three landing pages", source: "llm" }], LEXICON);
    expect(out[0].label).toBe("“three landing pages”");
  });
});

describe("LLM merge", () => {
  it("ignores model output that does not quote the text and never emits Missing", async () => {
    const llm = async () => ({
      pack: "website",
      items: [
        { slot: "pages", label: "Pages", status: "confirmed" as const, quote: "five pages including shop", reason: undefined },
        { slot: "deadline", label: "Deadline", status: "confirmed" as const, quote: "by 20 December 2026" },
      ],
    });
    const r = await analyze("I need a website live by 20 December 2026.", { llm });
    expect(r.mode).toBe("ai");
    expect(find(r, "pages").status).toBe("missing");
    expect(find(r, "deadline").status).toBe("confirmed");
    for (const i of r.items) if (i.quote) expect("I need a website live by 20 December 2026.").toContain(i.quote);
  });
  it("parseLlmJson drops invalid items and rejects bad envelopes", () => {
    const ok = parseLlmJson('```json\n{"pack":"website","items":[{"slot":"a","label":"b","status":"missing","quote":"x"},{"slot":"a","label":"b","status":"unclear","quote":"x"}]}\n```');
    expect(ok.items).toHaveLength(1);
    expect(() => parseLlmJson("nope")).toThrow();
  });
  it("createLlm returns null with no keys (Basic mode)", () => {
    expect(createLlm({})).toBeNull();
  });
});

describe("brief renderer (Gate E)", () => {
  it("prints only confirmed values; everything else is To be confirmed", async () => {
    const r = await analyze(SAMPLE_REQUEST);
    const text = briefToText(r.brief, r.packName);
    expect(text).toContain("Pages: a menu page");
    expect(text).toContain("Budget: To be confirmed");
    expect(text).toContain("Deadline: To be confirmed");
    expect(text).not.toMatch(/Budget: .*20k/);
  });
  it("editing updates the brief and readiness live", async () => {
    const r = await analyze(SAMPLE_REQUEST);
    const pack = PACKS.find((p) => p.id === r.pack)!;
    const budget = find(r, "budget");
    const edited = setValue(r.items, budget.id, "INR 25000");
    const view = buildView(edited, pack);
    expect(view.brief.find((b) => b.slot === "budget")!.value).toBe("INR 25000");
    expect(view.readiness.confirmed).toBe(r.readiness.confirmed + 1);
    const flipped = changeStatus(edited, budget.id, "missing");
    expect(buildView(flipped, pack).brief.find((b) => b.slot === "budget")!.value).toBeUndefined();
  });
});

describe("bakery regression", () => {
  it("keeps About us and menu as confirmed pages", async () => {
    const r = await analyze("I am a small bakery business, create me a small About us pages website and put our menu on it .. the budget is around 5k rupees, deliverable by 13 dec");
    expect(find(r, "pages").status).toBe("confirmed");
    const text = briefToText(r.brief, r.packName);
    expect(text).toContain("About us pages");
    expect(text).toContain("put our menu");
    expect(find(r, "budget").status).toBe("unclear");
  });
});
