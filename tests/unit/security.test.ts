import { describe, expect, it } from "vitest";
import { maskPII } from "../../lib/engine/mask";
import { cpLen } from "../../lib/engine/text";
import { clientIp, rateLimited } from "../../lib/ratelimit";
import { POST } from "../../app/api/analyze/route";

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  POST(new Request("http://app.test/api/analyze", { method: "POST", headers: { "content-type": "application/json", host: "app.test", "x-real-ip": `9.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`, ...headers }, body }));

describe("privacy masking before any AI call", () => {
  it.each([
    ["email", "mail ravi.k@gmail.com now", "ravi.k@gmail.com"],
    ["UPI id", "pay to ravi@okaxis please", "ravi@okaxis"],
    ["phone", "call +91 98765 43210", "98765"],
    ["Aadhaar", "id 1234 5678 9012", "5678"],
    ["card", "card 4111 1111 1111 1111", "4111 1111"],
    ["PAN", "PAN ABCDE1234F here", "ABCDE1234F"],
    ["URL token", "see https://x.com/p?token=abc123SECRET ok", "abc123SECRET"],
  ])("masks %s", (_n, input, secret) => {
    const out = maskPII(input);
    expect(out).not.toContain(secret);
    expect(cpLen(out)).toBe(cpLen(input)); // offsets stay valid
  });
  it("leaves ordinary text and amounts alone", () => {
    const t = "Budget is ₹80,000 for 5 pages by 15 October 2027.";
    expect(maskPII(t)).toBe(t);
  });
});

describe("rate limiter", () => {
  it("uses the platform address, then the last forwarded entry (the forged first one is ignored)", () => {
    expect(clientIp(new Headers({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "6.6.6.6" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers())).toBe("local");
  });
  it("blocks one client after its limit", () => {
    const results = Array.from({ length: 25 }, () => rateLimited("test-client"));
    expect(results.slice(0, 20).every((r) => !r)).toBe(true);
    expect(results[24]).toBe(true);
  });
});

describe("/api/analyze guards", () => {
  it("accepts a normal request", async () => {
    const r = await post(JSON.stringify({ text: "We need a website for our cafe." }));
    expect(r.status).toBe(200);
  });
  it("refuses cross-site requests", async () => {
    expect((await post(JSON.stringify({ text: "hi" }), { origin: "https://evil.example" })).status).toBe(403);
    expect((await post(JSON.stringify({ text: "hi" }), { "sec-fetch-site": "cross-site" })).status).toBe(403);
  });
  it("requires JSON", async () => {
    expect((await post("text=hi", { "content-type": "text/plain" })).status).toBe(415);
  });
  it("refuses oversized bodies before parsing", async () => {
    expect((await post("x".repeat(70_000), { "content-length": "70000" })).status).toBe(413);
    expect((await post(JSON.stringify({ text: "a".repeat(70_000) }))).status).toBe(413);
  });
  it("rejects bad JSON, empty and over-long text, and ignores an unknown pack", async () => {
    expect((await post("{nope")).status).toBe(400);
    expect((await post(JSON.stringify({ text: "   " }))).status).toBe(400);
    expect((await post(JSON.stringify({ text: "a".repeat(5000) }))).status).toBe(400);
    expect((await post(JSON.stringify({ text: "We need a website.", pack: "../../etc/passwd" }))).status).toBe(200);
  });
});
