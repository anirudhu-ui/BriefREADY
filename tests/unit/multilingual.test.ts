import { afterEach, describe, expect, it, vi } from "vitest";
import { analyze, buildView, briefToMarkdown, briefToText, PACKS, sliceCp } from "../../lib/engine";
import { detectLanguages } from "../../lib/engine/language";
import { safeTranslation } from "../../lib/engine/translate";
import { TERMS } from "../../lib/i18n";
import { SAMPLE_REQUEST } from "../../lib/sample";
import { POST } from "../../app/api/translate/route";

const HINGLISH = "Mujhe ek website chahiye apne café ke liye. Budget ₹25,000 hai. Jaldi chahiye aur design accha hona chahiye. Login nahi chahiye.";
const TENGLISH = "Maaku oka website kavali. Budget 30 velu. Konchem manchiga undali, inka twaraga cheyali.";
const NATIVE = "हमें एक वेबसाइट चाहिए। हमारा बजट 20 हज़ार है।";
const packOf = (id: string) => PACKS.find((p) => p.id === id)!;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("language detection", () => {
  it("finds romanised and native-script mixes, and leaves English alone", () => {
    expect(detectLanguages(HINGLISH)).toEqual(["hi"]);
    expect(detectLanguages(TENGLISH)).toEqual(["te"]);
    expect(detectLanguages(NATIVE)).toEqual(["hi"]);
    expect(detectLanguages("నాకు వెబ్‌సైట్ కావాలి")).toEqual(["te"]);
    expect(detectLanguages(SAMPLE_REQUEST)).toEqual([]);
  });
});

describe("analysis of mixed-language requests", () => {
  it.each([HINGLISH, TENGLISH, NATIVE])("keeps every quote as the client's own words: %s", async (text) => {
    const r = await analyze(text);
    for (const it of r.items) if (it.span) expect(sliceCp(text, it.span)).toBe(it.quote);
  });
  it("does not confirm vague or negated Hindi and Telugu wording", async () => {
    for (const text of [HINGLISH, TENGLISH]) {
      const r = await analyze(text);
      const confirmed = r.items.filter((i) => i.status === "confirmed").map((i) => i.quote ?? "").join(" ");
      expect(confirmed).not.toMatch(/jaldi|accha|nahi|konchem|manchiga|twaraga/i);
      expect(r.items.some((i) => i.status === "unclear" && /jaldi|twaraga/i.test(i.quote ?? ""))).toBe(true);
    }
  });
  it("confirms a firm budget stated in the mix", async () => {
    const budget = async (t: string) => (await analyze(t)).items.find((i) => i.slot === "budget");
    expect(await budget(HINGLISH)).toMatchObject({ status: "confirmed", quote: "₹25,000" });
    expect(await budget(TENGLISH)).toMatchObject({ status: "confirmed", quote: "30 velu" });
  });
});

describe("short replies to a mixed-language request", () => {
  it("still treats Hindi vagueness as unclear", async () => {
    const r = await analyze("Design accha, 5 pages", { packId: "website", mixed: true });
    expect(r.items.some((i) => i.status === "unclear" && i.quote === "accha")).toBe(true);
  });
});

describe("brief in the developer's language", () => {
  it("has Hindi and Telugu wording for every label and project type", () => {
    for (const p of PACKS) for (const s of [p.name, ...p.slots.map((x) => x.label)]) expect(TERMS[s], s).toBeDefined();
  });
  it("shows the translation and preserves the original evidence", async () => {
    const r = await analyze(TENGLISH);
    const v = buildView(r.items, packOf(r.pack), { lang: "en", tr: (q) => (q === "30 velu" ? "30,000" : undefined) });
    expect(v.brief.find((b) => b.slot === "budget")).toMatchObject({ value: "30,000", evidence: "30 velu" });
    expect(briefToText(v.brief, r.packName)).toContain("client’s words: “30 velu”");
  });
  it("localises headings and labels", async () => {
    const r = await analyze(HINGLISH);
    const v = buildView(r.items, packOf(r.pack), { lang: "hi", tr: () => undefined });
    const md = briefToMarkdown(v.brief, v.questions, r.packName, v.readiness, "hi");
    expect(md).toContain("# ब्रीफ़ का मसौदा: वेबसाइट");
    expect(md).toContain("**बजट:** ₹25,000");
  });
  it("leaves the English brief exactly as before", async () => {
    const r = await analyze(SAMPLE_REQUEST);
    expect(buildView(r.items, packOf(r.pack), { lang: "en", tr: () => undefined }).brief).toEqual(r.brief);
  });
});

describe("translation safety", () => {
  it("accepts faithful translations", () => {
    expect(safeTranslation("30 velu", "30,000")).toBe("30,000");
    expect(safeTranslation("bees hazaar", "20,000")).toBe("20,000");
    expect(safeTranslation("paanch pages", "5 pages")).toBe("5 pages");
    expect(safeTranslation("ek website chahiye", "need a website")).toBe("need a website");
    expect(safeTranslation("20 हज़ार", "20 thousand")).toBe("20 thousand");
  });
  it("rejects changed, lost or invented numbers, links and junk", () => {
    expect(safeTranslation("30 velu", "3,000")).toBeNull();
    expect(safeTranslation("₹25,000 hai", "the budget is set")).toBeNull();
    expect(safeTranslation("jaldi chahiye", "needed in 2 days")).toBeNull();
    expect(safeTranslation("jaldi chahiye", "see evil.com")).toBeNull();
    expect(safeTranslation("jaldi chahiye", "line\nbreak")).toBeNull();
    expect(safeTranslation("jaldi chahiye", 42)).toBeNull();
  });
});

describe("/api/translate", () => {
  let n = 0;
  const post = (body: unknown) =>
    POST(new Request("http://app.test/api/translate", { method: "POST", headers: { host: "app.test", "content-type": "application/json", "x-real-ip": `6.6.6.${++n}` }, body: JSON.stringify(body) }));
  it("validates input and reports a missing key", async () => {
    for (const k of ["GROQ_API_KEY", "GEMINI_API_KEY"]) vi.stubEnv(k, "");
    expect((await post({ quotes: [], target: "en" })).status).toBe(400);
    expect((await post({ quotes: ["x"], target: "fr" })).status).toBe(400);
    expect((await post(null)).status).toBe(400);
    expect((await post({ quotes: ["x".repeat(201)], target: "en" })).status).toBe(400);
    expect((await post({ quotes: ["jaldi"], target: "en" })).status).toBe(503);
  });
  it("returns checked translations and never sends contact details", async () => {
    vi.stubEnv("GROQ_API_KEY", "k");
    vi.stubEnv("GROQ_MODEL", "m");
    const f = vi.fn(async (_u: unknown, init?: RequestInit) => {
      expect(String(init?.body)).not.toContain("98765");
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ translations: ["quickly", "call me"] }) } }] }));
    });
    vi.stubGlobal("fetch", f);
    const res = await post({ quotes: ["jaldi", "call 98765 43210"], target: "en" });
    expect(await res.json()).toEqual({ translations: ["quickly", null] });
  });
});
