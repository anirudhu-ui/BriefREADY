import { NextResponse } from "next/server";
import { analyze, createLlm } from "@/lib/engine";
import { MAX_INPUT_CHARS } from "@/lib/config";
import { rateLimited } from "@/lib/ratelimit";

export const maxDuration = 30;

export async function POST(req: Request) {
  let text: unknown;
  try {
    text = ((await req.json()) as { text?: unknown }).text;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (typeof text !== "string" || text.trim().length === 0) return NextResponse.json({ error: "empty" }, { status: 400 });
  if (text.length > MAX_INPUT_CHARS) return NextResponse.json({ error: "too_long", limit: MAX_INPUT_CHARS }, { status: 400 });

  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (rateLimited(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const started = Date.now();
  try {
    const llm = createLlm();
    if (!llm) {
      const missing = ["GROQ_API_KEY", "GROQ_MODEL"].filter((k) => !process.env[k]);
      console.log(`llm disabled: Groq needs ${missing.join(" and ") || "nothing"}; Gemini needs GEMINI_API_KEY and GEMINI_MODEL`);
    }
    const res = await analyze(text, { llm });
    console.log(`analyze ok mode=${res.mode} ms=${Date.now() - started}`); // never log the text
    return NextResponse.json(res);
  } catch {
    console.log(`analyze error ms=${Date.now() - started}`);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
