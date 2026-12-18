import { NextResponse } from "next/server";
import { createAsk } from "@/lib/engine/llm";
import { translate, translateQuotes, TranslateRequest, TranslateStringsRequest } from "@/lib/engine/translate";
import { fail, guard, readLimited } from "@/lib/http";

export const maxDuration = 60;

const MAX_BODY_BYTES = 64 * 1024;

// Two request shapes share this route:
//   { quotes, target } -> { translations }  the client's own words, each checked before it is shown
//   { lang, strings }  -> { strings }       fixed brief text (TranslatedBrief)
export async function POST(req: Request) {
  const refused = guard(req);
  if (refused) return refused;
  const bytes = await readLimited(req, MAX_BODY_BYTES);
  if (!bytes) return fail("too_long", 413);
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return fail("bad_request", 400);
  }
  const quotes = TranslateRequest.safeParse(json);
  const strings = quotes.success ? undefined : TranslateStringsRequest.safeParse(json);
  if (!quotes.success && !strings?.success) return fail("bad_request", 400);

  const ask = createAsk();
  if (!ask) return fail(quotes.success ? "translation_unavailable" : "not_configured", 503); // each caller's own wording
  try {
    if (quotes.success) return NextResponse.json({ translations: await translateQuotes(quotes.data.quotes, quotes.data.target, ask) });
    return NextResponse.json({ strings: await translate(strings!.data!.strings, strings!.data!.lang, ask) });
  } catch {
    console.log("translate error"); // never log the text
    return fail("translation_failed", 502);
  }
}
