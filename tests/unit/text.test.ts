import { describe, expect, it } from "vitest";
import { locateQuote, normalizeWithMap, sliceCp, isSubstringNormalised } from "../../lib/engine/text";
import { maskPII } from "../../lib/engine/mask";

const loc = (text: string, q: string) => {
  const r = locateQuote(normalizeWithMap(text), q);
  return r ? sliceCp(text, r.span) : null;
};

describe("offsets", () => {
  it("handles emoji before the quote", () => {
    const t = "Hi 🙂🙂 need a menu page please";
    expect(loc(t, "a menu page")).toBe("a menu page");
    const r = locateQuote(normalizeWithMap(t), "menu page")!;
    expect(r.span).toEqual([13, 22]); // code points, not UTF-16 units
  });
  it("matches curly vs straight quotes and returns the original text", () => {
    const t = "I’ll send the “photos” soon";
    expect(loc(t, "I'll send the \"photos\"")).toBe("I’ll send the “photos”");
  });
  it("handles \\r\\n and repeated spaces", () => {
    const t = "need a\r\n  menu   page";
    expect(loc(t, "a menu page")).toBe("a\r\n  menu   page");
  });
  it("is case-insensitive", () => {
    expect(loc("We Need A Logo", "a logo")).toBe("A Logo");
  });
  it("snaps a slightly altered quote to the real span", () => {
    const t = "Please build a website with a booking system for tables";
    expect(loc(t, "build a website with a booking systems for tables")).toBe("build a website with a booking system for tables");
  });
  it("drops a quote that is not in the text", () => {
    expect(loc("need a logo", "need a mobile application with payments")).toBeNull();
  });
  it("isSubstringNormalised agrees", () => {
    expect(isSubstringNormalised("A “b” c", 'a "b" c')).toBe(true);
  });
});

describe("mask", () => {
  it("is length preserving and masks email and phone, not budgets", () => {
    const t = "mail me a@b.co or +91 98765 43210, budget 20000 or 20k";
    const m = maskPII(t);
    expect(Array.from(m).length).toBe(Array.from(t).length);
    expect(m).not.toContain("a@b.co");
    expect(m).not.toContain("98765");
    expect(m).toContain("20000");
    expect(m).toContain("20k");
  });
});
