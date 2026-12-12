import { describe, expect, it } from "vitest";
import { analyze, applyChange, briefToMarkdown, briefToWhatsApp, buildView, compareFollowUp, PACKS } from "../../lib/engine";
import { amountsOf, sameValue } from "../../lib/engine/values";

const ORIGINAL = "We need a website for our cafe. Budget is around 20k. Deadline soon.";
const run = async (reply: string) => {
  const orig = await analyze(ORIGINAL);
  const rep = await analyze(reply, { packId: orig.pack });
  return { orig, rep, changes: compareFollowUp(orig.items, rep.items) };
};

describe("values", () => {
  it("normalises money", () => {
    expect(amountsOf("₹2,00,000")).toEqual([200000]);
    expect(amountsOf("20k to 30k")).toEqual([20000, 30000]);
    expect(sameValue("budget", "₹50,000", "50k")).toBe(true);
    expect(sameValue("budget", "50k", "60k")).toBe(false);
  });
  it("compares dates by day and month", () => {
    expect(sameValue("deadline", "15th October", "15 Oct")).toBe(true);
    expect(sameValue("deadline", "15 Oct", "15 Nov")).toBe(false);
  });
});

describe("contradiction detection", () => {
  it("two different word counts become Unclear with both quotes", async () => {
    const r = await analyze("I need a blog article written. It should be 600 words. The pieces will each run to 800 words.");
    const it = r.items.find((i) => i.slot === "word_count")!;
    expect(it.status).toBe("unclear");
    expect(it.question).toMatch(/Which one/);
  });
  it("two different budgets become Unclear", async () => {
    const r = await analyze("We need a website. Our budget is ₹5,000 total. We can pay ₹8,000 if you add a blog.");
    const it = r.items.find((i) => i.slot === "budget")!;
    expect(it.status).toBe("unclear");
    expect(it.more?.length).toBe(1);
  });
  it("two different deadlines become Unclear", async () => {
    const r = await analyze("We need a website. It must be live by 10 October 2027. We need it delivered by 20 November 2027.");
    const it = r.items.find((i) => i.slot === "deadline")!;
    expect(it.status).toBe("unclear");
    expect(it.question).toMatch(/Which one/);
  });
  it("the same amount written two ways is not a contradiction", async () => {
    const r = await analyze("We need a website. Our budget is ₹50,000, so 50k all in.");
    expect(r.items.find((i) => i.slot === "budget")?.status).toBe("confirmed");
  });
});

describe("follow-up check", () => {
  it("a reply that settles open points is 'answers'", async () => {
    const { changes } = await run("Budget is ₹25,000 and we need it live by 20 December 2027.");
    expect(changes.filter((c) => c.kind === "answers").map((c) => c.slot).sort()).toEqual(["budget", "deadline"]);
  });
  it("applying an answer confirms the point with the reply as evidence", async () => {
    const { orig, changes } = await run("Budget is ₹25,000.");
    const items = applyChange(orig.items, changes.find((c) => c.slot === "budget")!);
    const b = items.find((i) => i.slot === "budget")!;
    expect(b).toMatchObject({ status: "confirmed", origin: "reply", source: "client-reply" });
    expect(b.previous?.status).toBe("unclear");
    expect(buildView(items, PACKS.find((p) => p.id === orig.pack)!).readiness.confirmed).toBeGreaterThan(buildView(orig.items, PACKS.find((p) => p.id === orig.pack)!).readiness.confirmed);
  });
  it("a different value for a confirmed point is 'changes'", async () => {
    const orig = await analyze("We need a website. Our budget is ₹80,000 and it must be live by 15 October 2027.");
    const rep = await analyze("Update: the budget is now ₹1,20,000.", { packId: orig.pack });
    expect(compareFollowUp(orig.items, rep.items).some((c) => c.kind === "changes" && c.slot === "budget")).toBe(true);
  });
  it("the same value again changes nothing", async () => {
    const orig = await analyze("We need a website. Our budget is ₹80,000.");
    const rep = await analyze("Yes, the budget is 80k.", { packId: orig.pack });
    expect(compareFollowUp(orig.items, rep.items)).toEqual([]);
  });
  it("a reply with nothing relevant changes nothing", async () => {
    expect((await run("Thanks, talk soon!")).changes).toEqual([]);
  });
});

describe("exports", () => {
  it("markdown and WhatsApp include the brief and questions", async () => {
    const r = await analyze(ORIGINAL);
    const pack = PACKS.find((p) => p.id === r.pack)!;
    const v = buildView(r.items, pack);
    expect(briefToMarkdown(v.brief, v.questions, pack.name, v.readiness)).toMatch(/^# Draft brief: .*\n[\s\S]*## Questions for the client/);
    expect(briefToWhatsApp(v.brief, v.questions, pack.name)).toMatch(/^\*Draft brief/);
  });
});
