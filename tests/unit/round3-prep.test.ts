import { describe, expect, it } from "vitest";
import { analyze, PACKS } from "../../lib/engine";
import { detectPack } from "../../lib/engine/packs";

const status = async (text: string, slot: string) => (await analyze(text)).items.find((i) => i.slot === slot)?.status;
const pack = (text: string) => detectPack(text, PACKS).pack.id;

describe("Gate B2: hedge in the same clause demotes a confirmed point", () => {
  it("'maybe' in front of the budget", async () => {
    expect(await status("I need a website for my boutique. I'm thinking maybe 20k to 30k, and it needs to be ready by 5 March 2027.", "budget")).toBe("unclear");
  });
  it("'rough idea' and 'haven't approved'", async () => {
    expect(await status("We need a website. The committee hasn't approved a final budget yet, just a rough idea of 40k to 60k rupees.", "budget")).toBe("unclear");
  });
  it("'not sure if we need iOS'", async () => {
    expect(await status("We need a mobile app. Also not sure if we need iOS or just Android for now.", "platforms")).not.toBe("confirmed");
  });
  it("a question to the freelancer is not a client commitment", async () => {
    expect(await status("We need a website. Please let me know if you can handle the content writing and images.", "client_provides")).not.toBe("confirmed");
  });
  it("does not demote a firm point because a different clause is hedged", async () => {
    expect(await status("We need a mobile app. Budget is ₹2,00,000, but I'm not sure about the platforms.", "budget")).toBe("confirmed");
  });
  it("a firm budget with no hedge still confirms", async () => {
    expect(await status("We need a website. Our budget is ₹80,000 and it must be live by 15 October 2027.", "budget")).toBe("confirmed");
  });
});

describe("scanner: things that are not deadlines or money", () => {
  it("a bare range like '5-10 posts' is a quantity, not a budget", async () => {
    const res = await analyze("I need social captions for my skincare line, 5-10 posts please.");
    expect(res.items.find((i) => i.slot === "budget")?.quote ?? "").not.toMatch(/5-10/);
  });
  it("'one thumbnail a week' is a frequency, not a deadline", async () => {
    const res = await analyze("Looking for a designer to make one thumbnail a week for my YouTube channel.");
    expect(res.items.find((i) => i.slot === "deadline")?.status).toBe("missing");
  });
  it("'last month' in a reference is not a deadline", async () => {
    const res = await analyze("I need a promo video, like that viral reel from last month.");
    expect(res.items.find((i) => i.slot === "deadline")?.status).toBe("missing");
  });
  it("'payment schedule' is not a payments feature", async () => {
    const res = await analyze("I need a website. I haven't finalized the currency or payment schedule.");
    expect(res.items.find((i) => i.slot === "features")?.status).toBe("missing");
  });
});

describe("pack detection", () => {
  it("'website copy' is a content job, not a website job", () => expect(pack("We need some website copy for our new cafe.")).toBe("content"));
  it("plural 'newsletters' counts", () => expect(pack("I need 4 email newsletters written for my coaching business.")).toBe("content"));
  it("'social media kit' is branding", () => expect(pack("Need a social media kit for my new bakery.")).toBe("branding"));
  it("'web application' is an app", () => expect(pack("We want an inventory management web application for our warehouse.")).toBe("app"));
  it("material the client will send does not decide the pack", () => expect(pack("Build me a delivery app like Swiggy. I will send the logo and brand colours.")).toBe("app"));
  it("an add-on does not outvote the deliverable", () => expect(pack("We need a proper website for our firm. Can you handle the content writing too?")).toBe("website"));
  it("copy-paste is automation, not content", () => expect(pack("Get the lead info from a few sites into my sheet so I don't have to copy paste.")).toBe("automation"));
  it("falls back to generic when nothing matches", () => expect(pack("Help me plan the weekend offsite for our team.")).toBe("generic"));
});

describe("vague wording added from the Adaption data", () => {
  it("'some help with' is not a deliverable", async () => {
    expect(await status("I need some help with the corporate retreat in Bangalore.", "deliverable")).not.toBe("confirmed");
  });
  it("mood words are flagged as style", async () => {
    const res = await analyze("I need a website for my cafe. Just make it look warm and vibrant.");
    expect(res.items.some((i) => i.slot === "visual_style" && i.status === "unclear")).toBe(true);
  });
});
