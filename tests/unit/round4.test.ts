import { describe, expect, it } from "vitest";
import { analyze, applyChange, buildView, choiceToChange, changeNote, diffBriefs, diffToText, optionsOf, resolveShortReply, roughHours, sliceCp } from "@/lib/engine";
import type { Item, QuestionOut } from "@/lib/engine";
import { LEXICON, PACKS } from "@/data";
import { approvalText, decodeSnapshot, encodeSnapshot, fingerprint, type SnapshotPayload } from "@/lib/snapshot";
import { translate } from "@/lib/engine/translate";
import { forgetTemplate, loadTemplates, saveTemplate } from "@/lib/templates";

const item = (id: string, slot: string, label: string, over: Partial<Item> = {}): Item => ({ id, slot, label, status: "missing", priority: 1, source: "rule", ...over });
const q = (itemId: string, text: string): QuestionOut => ({ itemId, text, why: "", priority: 1 });

describe("options in a question", () => {
  it("reads a parenthesis list and an 'A or B' ending", () => {
    expect(optionsOf("How should customers get orders (pickup, delivery)?")).toEqual(["pickup", "delivery"]);
    expect(optionsOf("Is the 20k in rupees or dollars?")).toEqual(["rupees", "dollars"]);
    expect(optionsOf("How many pages do you need?")).toEqual([]);
  });
});

describe("short replies", () => {
  it("binds numbered lines to the question with that number", async () => {
    const res = await analyze("I need a website for my bakery. Make it modern.", { llm: null });
    const view = buildView(res.items, PACKS.find((p) => p.id === res.pack)!);
    const first = view.questions[0];
    const target = res.items.find((i) => i.id === first.itemId)!;
    const reply = "1. 15 March 2027\n";
    const r = resolveShortReply(reply, view.questions, res.items, LEXICON);
    expect(r.changes).toHaveLength(1);
    expect(r.changes[0].slot).toBe(target.slot);
    expect(sliceCp(reply, r.changes[0].span)).toBe(r.changes[0].quote);
    expect(r.changes[0].quote).toBe("15 March 2027");
  });

  it("marks a vague numbered answer as still vague and offers a sharper question", () => {
    const items = [item("a", "deadline", "Deadline", { question: "By what date must it be live?" })];
    const r = resolveShortReply("1. asap", [q("a", "By what date must it be live?")], items, LEXICON);
    expect(r.changes[0].kind).toBe("vague");
    expect(r.changes[0].nudge).toMatch(/asap/i);
  });

  it("flags a number that matches no question", () => {
    const r = resolveShortReply("9. blue", [q("a", "Colour?")], [item("a", "colours", "Colours")], LEXICON);
    expect(r.unmatched).toEqual([9]);
    expect(r.changes).toHaveLength(0);
  });

  it("asks which question a bare yes answers, offering only yes/no questions", () => {
    const items = [item("a", "hosting", "Hosting"), item("b", "budget", "Budget")];
    const qs = [q("a", "Do you need hosting?"), q("b", "What is the most you can spend?")];
    const r = resolveShortReply("yes", qs, items, LEXICON);
    expect(r.pick?.kind).toBe("yes");
    expect(r.pick?.choices.map((c) => c.slot)).toEqual(["hosting"]);
    const ch = choiceToChange(r.pick!, r.pick!.choices[0], items);
    expect(ch).toMatchObject({ kind: "answers", value: "Yes", quote: "yes" });
    const next = applyChange(items, ch).find((i) => i.slot === "hosting")!;
    expect(next).toMatchObject({ status: "confirmed", value: "Yes", quote: "yes", origin: "reply" });
  });

  it("maps 'the second one' onto the option written in the question", () => {
    const items = [item("a", "delivery", "Delivery")];
    const qs = [q("a", "How should customers get orders (pickup, delivery)?")];
    const r = resolveShortReply("the second one", qs, items, LEXICON);
    expect(r.pick?.kind).toBe("ordinal");
    expect(r.pick?.choices[0].value).toBe("delivery");
    expect(resolveShortReply("2", qs, items, LEXICON).pick?.choices[0].value).toBe("delivery");
  });

  it("offers nothing when no question fits", () => {
    const r = resolveShortReply("the third one", [q("a", "What is the deadline?")], [item("a", "deadline", "Deadline")], LEXICON);
    expect(r.pick?.choices).toEqual([]);
  });

  it("leaves long free text alone", () => {
    const r = resolveShortReply("We would like the site live before our spring launch event in the third week of March", [], [], LEXICON);
    expect(r.pick).toBeNull();
    expect(r.changes).toEqual([]);
  });
});

describe("vague wording the lexicon now catches", () => {
  it("marks 'look good' and 'reasonable' as Unclear", async () => {
    const res = await analyze("I need a website for my gym. Make it look good. Price should be reasonable.", { llm: null });
    expect(res.items.find((i) => i.slot === "visual_style")?.status).toBe("unclear");
    expect(res.items.find((i) => i.slot === "budget")?.status).toBe("unclear");
  });
  it("marks Hindi and Telugu hedges as Unclear, never Confirmed", async () => {
    const res = await analyze("Website chahiye bakery ke liye, budget pata nahi, jaldi se jaldi.", { llm: null });
    expect(res.items.filter((i) => i.status === "confirmed").every((i) => !/pata nahi|jaldi/i.test(i.quote ?? ""))).toBe(true);
    expect(res.items.some((i) => i.status === "unclear" && /pata nahi|jaldi/i.test(i.quote ?? ""))).toBe(true);
  });
});

describe("brief history", () => {
  const row = (slot: string, label: string, value?: string) => ({ slot, label, value, confirmed: Boolean(value) });
  it("lists what a reply changed", () => {
    const a = [row("deadline", "Deadline"), row("budget", "Budget", "20k"), row("pages", "Pages", "3 pages")];
    const b = [row("deadline", "Deadline", "15 March"), row("budget", "Budget", "30k"), row("pages", "Pages")];
    const d = diffBriefs(a, b);
    expect(d.map((x) => [x.slot, x.kind])).toEqual([["deadline", "confirmed"], ["budget", "changed"], ["pages", "unconfirmed"]]);
    expect(diffToText(d, "First analysis", "Current")).toContain("Budget: 20k -> 30k");
    expect(diffBriefs(a, a)).toEqual([]);
  });
});

describe("scope change", () => {
  it("gives a labelled rule-of-thumb range for lists and nothing for other points", () => {
    expect(roughHours("pages", "3 more pages")).toMatchObject({ low: 12, high: 24, count: 3 });
    expect(roughHours("features", "a gallery and a blog")).toMatchObject({ count: 2, low: 16, high: 48 });
    expect(roughHours("budget", "30k")).toBeNull();
  });
  it("writes an estimate note that says it is an estimate", () => {
    const n = changeNote({ kind: "new", label: "Pages", quote: "a blog page", previous: "menu page", hours: 6, rate: 500, currency: "Rs " });
    expect(n).toContain("6 h x Rs 500/h = Rs 3,000");
    expect(n).toMatch(/estimate, not a fixed quote/);
    expect(changeNote({ kind: "new", label: "Pages", quote: "x" })).toContain("My estimate: to be confirmed");
  });
});

describe("approval snapshot", () => {
  const p: SnapshotPayload = { v: 1, p: "Website", at: "2026-12-13", rows: [{ l: "Budget", v: "Rs 30,000" }, { l: "Deadline" }], q: ["By what date must it be live?"] };
  it("round-trips and rejects junk", () => {
    expect(decodeSnapshot(encodeSnapshot(p))).toEqual(p);
    expect(decodeSnapshot("not-base64!!")).toBeUndefined();
    expect(decodeSnapshot("a".repeat(20000))).toBeUndefined();
    expect(decodeSnapshot(encodeSnapshot({ ...p, rows: [] }))).toBeUndefined();
  });
  it("gives the same fingerprint for the same brief and a different one after a change", async () => {
    const a = await fingerprint(p);
    expect(a).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(await fingerprint({ ...p })).toBe(a);
    expect(await fingerprint({ ...p, rows: [{ l: "Budget", v: "Rs 40,000" }, { l: "Deadline" }] })).not.toBe(a);
  });
  it("says which points are still open in the approval text", () => {
    const t = approvalText(p, "Asha", "AAAA-BBBB-CCCC", "2026-12-14");
    expect(t).toContain("Deadline: To be confirmed");
    expect(t).toContain("1 point is still To be confirmed");
  });
});

describe("saved templates", () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it("saves, loads and forgets a template per project type", () => {
    const s = mem();
    expect(saveTemplate("website", { extras: ["Send invoice"], removed: ["confirm:budget"], savedAt: "2026-12-13" }, s)).toBe(true);
    expect(loadTemplates(s).website.extras).toEqual(["Send invoice"]);
    expect(loadTemplates(s).app).toBeUndefined();
    forgetTemplate("website", s);
    expect(loadTemplates(s)).toEqual({});
  });
  it("ignores corrupt storage", () => {
    expect(loadTemplates({ getItem: () => "{broken", setItem: () => {} })).toEqual({});
  });
});

describe("translation keeps numbers and links honest", () => {
  const ask = (out: string[]) => async () => JSON.stringify({ strings: out });
  it("shows the original when a number changes or a link appears", async () => {
    expect(await translate(["Budget 30,000 and 3 pages"], "hi", ask(["बजट 30000 और 3 पेज"]))).toEqual(["बजट 30000 और 3 पेज"]);
    expect(await translate(["Budget 30,000 and 3 pages"], "hi", ask(["बजट 40000 और 3 पेज"]))).toEqual(["Budget 30,000 and 3 pages"]);
    expect(await translate(["Budget 30,000"], "te", ask(["బడ్జెట్ ౩౦,౦౦౦"]))).toEqual(["Budget 30,000"]);
    expect(await translate(["send photos"], "hi", ask(["फ़ोटो भेजें http://x.example"]))).toEqual(["send photos"]);
  });
});
