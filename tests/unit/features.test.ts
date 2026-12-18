import { describe, expect, it } from "vitest";
import { analyze } from "../../lib/engine";
import { translate } from "../../lib/engine/translate";
import { audioProblem, MAX_AUDIO_BYTES, uploadName } from "../../lib/audio";
import { crossSite } from "../../lib/guard";

describe("voice note rules", () => {
  it("validates type and size, renames opus", () => {
    expect(audioProblem({ name: "PTT.OPUS", size: 10 })).toBeUndefined();
    expect(audioProblem({ name: "a.exe", size: 10 })).toBe("type");
    expect(audioProblem({ name: "a.mp3", size: 0 })).toBe("empty");
    expect(audioProblem({ name: "a.mp3", size: MAX_AUDIO_BYTES + 1 })).toBe("large");
    expect(uploadName("x y.opus")).toBe("voice-note.ogg");
  });
  it("rejects other origins", () => {
    expect(crossSite(new Headers({ origin: "https://evil.test", host: "localhost" }))).toBe(true);
    expect(crossSite(new Headers({ origin: "null", host: "localhost" }))).toBe(true);
    expect(crossSite(new Headers({ origin: "http://localhost", host: "localhost" }))).toBe(false);
  });
});

describe("mixed-language requests", () => {
  const run = (text: string, quote: string, slot = "budget") =>
    analyze(text, { llm: async () => ({ pack: "website", items: [{ slot, label: "Budget", status: "confirmed", quote }] }) });

  it("keeps the original script as evidence", async () => {
    for (const [text, quote] of [
      ["मुझे website चाहिए। बजट 20000 रुपये है।", "20000 रुपये"],
      ["నాకు website కావాలి. బడ్జెట్ 20000 రూపాయలు.", "20000 రూపాయలు"],
    ]) {
      const item = (await run(text, quote)).items.find((i) => i.slot === "budget")!;
      expect(item.quote).toBe(quote);
      expect(item.status).toBe("confirmed");
    }
  });
  it("demotes Hindi and Telugu hedges", async () => {
    for (const [text, quote] of [
      ["website ka budget shayad 20000 rupaye", "20000 rupaye"],
      ["website budget దాదాపు 20000 రూపాయలు", "20000 రూపాయలు"],
      ["वेबसाइट का बजट लगभग 20000 रुपये", "20000 रुपये"],
    ]) expect((await run(text, quote)).items.find((i) => i.slot === "budget")!.status).toBe("unclear");
  });
});

describe("translate", () => {
  const echo = async (_s: string, u: string) => JSON.stringify({ strings: (JSON.parse(u).strings as string[]).map((x) => `T:${x}`) });
  it("keeps order across chunks and masks contact details", async () => {
    const src = Array.from({ length: 30 }, (_, i) => `s${i}`);
    expect(await translate(src, "hi", echo)).toEqual(src.map((s) => `T:${s}`));
    expect((await translate(["mail a@b.com"], "te", echo))[0]).not.toContain("a@b.com");
  });
  it("rejects a wrong-length reply and drops added links", async () => {
    await expect(translate(["a", "b"], "en", async () => '{"strings":["x"]}')).rejects.toThrow();
    expect(await translate(["a"], "en", async () => '{"strings":["see http://bad.test"]}')).toEqual(["a"]);
  });
});
