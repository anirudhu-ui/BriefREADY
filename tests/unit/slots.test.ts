import { describe, expect, it } from "vitest";
import { analyze } from "../../lib/engine";

// Phrasing that is NOT in the golden set, so these guard the patterns and not the labelled examples.
const status = async (text: string, slot: string) => {
  const r = await analyze(text, { llm: null });
  const it = r.items.find((i) => i.slot === slot);
  return { status: it?.status, quote: it?.quote };
};

describe("slot patterns", () => {
  it("reads who the client is, even when a hedge sits elsewhere in the sentence", async () => {
    const r = await status("Hoping you can build a site for our new bookshop in Kochi.", "client_business");
    expect(r.status).toBe("confirmed");
    expect(r.quote).toBe("our new bookshop in Kochi");
  });
  it("does not read a blog section or an online store as the client's business", async () => {
    expect((await status("Need a site with a blog section and an online store.", "client_business")).status).toBe("missing");
  });
  it("tells a named example from an unnamed one", async () => {
    expect((await status("Need a mobile app, something like Spotify but for podcasts.", "references")).status).toBe("confirmed");
    expect((await status("Need a mobile app, like the one we saw last week.", "references")).status).toBe("unclear");
    expect((await status("Need a mobile app, like Spotify but different.", "references")).status).toBe("unclear");
  });
  it("treats an undecided budget or page list as unclear, not missing", async () => {
    expect((await status("Need a website. We haven't decided on a budget yet.", "budget")).status).toBe("unclear");
    expect((await status("Need a website for my shop. Not sure what pages we need.", "pages")).status).toBe("unclear");
  });
  it("does not take \"you can do\" or an away date for the client's own commitment or deadline", async () => {
    expect((await status("Need a website for my cafe. Let me know if you can do it.", "client_provides")).status).toBe("missing");
    expect((await status("Need a website for my cafe. Our director is away until next week.", "deadline")).status).toBe("missing");
  });
  it("does not read \"a professional\" (a person) as a style word", async () => {
    expect((await status("I am looking for a professional to build a website for my cafe.", "visual_style")).status).toBe("missing");
  });
  it("a vague pattern never beats a firm match for the same slot", async () => {
    const r = await status("Need a website. Budget is around 20k.", "budget");
    expect(r.quote).toBe("around 20k");
  });
});
