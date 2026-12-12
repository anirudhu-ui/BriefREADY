import { NextResponse } from "next/server";
import { analyze, createLlm, PACKS } from "@/lib/engine";
import { MAX_INPUT_CHARS } from "@/lib/config";
import { clientIp, rateLimited } from "@/lib/ratelimit";

export const maxDuration = 30;

const MAX_BODY_BYTES = 64 * 1024; // far above the 4,000-character input limit, small enough to refuse floods

export async function POST(req: Request) {
  // Only our own pages may call this (blocks other sites from spending our model quota through a visitor's browser).
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && host && new URL(origin).host !== host)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "bad_request" }, { status: 415 });
  }
  const declared = Number(req.headers.get("content-length"));
  if (declared > MAX_BODY_BYTES) return NextResponse.json({ error: "too_long", limit: MAX_INPUT_CHARS }, { status: 413 });

  const ip = clientIp(req.headers);
  if (rateLimited(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  let text: unknown;
  let packId: string | undefined;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "too_long", limit: MAX_INPUT_CHARS }, { status: 413 });
    const body = JSON.parse(raw) as { text?: unknown; pack?: unknown };
    text = body.text;
    // optional: analyse a client reply against the pack of the original request
    if (typeof body.pack === "string" && PACKS.some((p) => p.id === body.pack)) packId = body.pack;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (typeof text !== "string" || text.trim().length === 0) return NextResponse.json({ error: "empty" }, { status: 400 });
  if (text.length > MAX_INPUT_CHARS) return NextResponse.json({ error: "too_long", limit: MAX_INPUT_CHARS }, { status: 400 });

  const started = Date.now();
  try {
    const llm = createLlm();
    if (!llm) {
      const missing = ["GROQ_API_KEY", "GROQ_MODEL"].filter((k) => !process.env[k]);
      console.log(`llm disabled: Groq needs ${missing.join(" and ") || "nothing"}; Gemini needs GEMINI_API_KEY and GEMINI_MODEL`);
    }
    const res = await analyze(text, { llm, packId });
    console.log(`analyze ok mode=${res.mode} ms=${Date.now() - started}`); // never log the text
    return NextResponse.json(res);
  } catch {
    console.log(`analyze error ms=${Date.now() - started}`);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
