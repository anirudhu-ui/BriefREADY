import { describe, expect, it } from "vitest";
import { answersToText, decodeShare, encodeShare, type SharePayload } from "../../lib/share";
import { sameValue } from "../../lib/engine/values";
import { analyze, compareFollowUp } from "../../lib/engine";

const P: SharePayload = { v: 1, p: "Website", q: [{ l: "Budget", t: "What is the budget, in ₹?" }, { l: "Deadline", t: "When must it be live?" }] };

describe("client answer form link", () => {
  it("round-trips, including non-ASCII", () => expect(decodeShare("#" + encodeShare(P))).toEqual(P));
  it("rejects garbage, wrong version and oversize", () => {
    expect(decodeShare("#not-base64!!")).toBeUndefined();
    expect(decodeShare("#" + encodeShare({ ...P, v: 2 as 1 }))).toBeUndefined();
    expect(decodeShare("#" + "A".repeat(13000))).toBeUndefined();
    expect(decodeShare("")).toBeUndefined();
  });
  it("caps questions and text length", () => {
    const big: SharePayload = { v: 1, p: "x", q: Array.from({ length: 9 }, () => ({ l: "L".repeat(100), t: "T".repeat(400) })) };
    const d = decodeShare("#" + encodeShare(big))!;
    expect(d.q.length).toBe(7);
    expect(d.q[0].t.length).toBe(300);
  });
  it("answers come back as labelled lines and skip blanks", () => {
    expect(answersToText(P, ["₹25,000", " "])).toBe("Answers about my Website:\nBudget: ₹25,000");
    expect(answersToText(P, ["", ""])).toBe("");
  });
  it("the follow-up check reads the client's answers", async () => {
    const orig = await analyze("We need a website for our cafe. Budget is around 20k. Deadline soon.");
    const rep = await analyze(answersToText(P, ["₹25,000", "20 December 2027"]), { packId: orig.pack });
    expect(compareFollowUp(orig.items, rep.items).filter((c) => c.kind === "answers").map((c) => c.slot).sort()).toEqual(["budget", "deadline"]);
  });
});

describe("dates without a date library", () => {
  it("compares day and month", () => {
    expect(sameValue("deadline", "20 December 2027", "December 20th")).toBe(true);
    expect(sameValue("deadline", "15 Oct", "15 Nov")).toBe(false);
  });
});
