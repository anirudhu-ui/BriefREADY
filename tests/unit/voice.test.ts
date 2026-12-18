import { afterEach, describe, expect, it, vi } from "vitest";
import { sniffAudio, MAX_AUDIO_BYTES } from "../../lib/audio";
import { createTranscriber, NoSpeech } from "../../lib/transcribe";
import { POST } from "../../app/api/transcribe/route";

const OGG = new Uint8Array([79, 103, 103, 83, 0, 2, 0, 0, 0, 0, 0, 0]);
const env = { GROQ_API_KEY: "k", GROQ_TRANSCRIBE_MODEL: "whisper", GEMINI_API_KEY: "g", GEMINI_MODEL: "m" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
let n = 0;
const post = async (file: Uint8Array<ArrayBuffer> | null, headers: Record<string, string> = {}) => {
  const form = new FormData();
  if (file) form.set("audio", new Blob([file]), "PTT-20261212.opus");
  // send the upload as finished bytes, like a real request, not as a stream that is still being generated
  const wire = new Response(form);
  const type = wire.headers.get("content-type")!;
  const body = new Uint8Array(await wire.arrayBuffer());
  return POST(new Request("http://app.test/api/transcribe", { method: "POST", headers: { host: "app.test", "x-real-ip": `7.7.7.${++n}`, "content-type": type, ...headers }, body }));
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("audio format detection", () => {
  it("recognises WhatsApp opus and rejects other files", () => {
    expect(sniffAudio(OGG)?.ext).toBe("ogg");
    expect(sniffAudio(new TextEncoder().encode("%PDF-1.7 not audio"))).toBeUndefined();
  });
});

describe("transcriber", () => {
  it("falls back to Gemini when Groq fails", async () => {
    const f = vi.fn(async (url: string | URL | Request) =>
      String(url).includes("groq") ? json({}, 500) : json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Website kavali" }] } }] }),
    );
    await expect(createTranscriber(env, f as typeof fetch)!(OGG, sniffAudio(OGG)!)).resolves.toBe("Website kavali");
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("reports silence instead of invented words", async () => {
    const f = vi.fn(async () => json({ text: "Thank you.", segments: [{ no_speech_prob: 0.95, avg_logprob: -1.2 }] }));
    await expect(createTranscriber(env, f as unknown as typeof fetch)!(OGG, sniffAudio(OGG)!)).rejects.toBeInstanceOf(NoSpeech);
  });
  it("is unavailable without keys", () => expect(createTranscriber({})).toBeNull());
});

describe("/api/transcribe", () => {
  const configure = () => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  };
  it("returns the transcript", async () => {
    configure();
    vi.stubGlobal("fetch", vi.fn(async () => json({ text: " I need a website " })));
    const res = await post(OGG);
    expect(await res.json()).toEqual({ text: "I need a website" });
  });
  it("validates the upload", async () => {
    configure();
    expect((await post(null)).status).toBe(400);
    expect((await post(new TextEncoder().encode("hello world, not audio"))).status).toBe(415);
    expect((await post(new Uint8Array(MAX_AUDIO_BYTES + 100_000))).status).toBe(413);
    expect((await post(OGG, { origin: "http://evil.test" })).status).toBe(403);
  });
  it("says so when no key is set, and hides provider errors", async () => {
    for (const k of Object.keys(env)) vi.stubEnv(k, "");
    expect((await post(OGG)).status).toBe(503);
    configure();
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: "secret detail" }, 500)));
    const res = await post(OGG);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "transcribe_failed" });
  });
});
