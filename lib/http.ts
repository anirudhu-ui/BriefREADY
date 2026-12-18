// Guards shared by the voice and translation routes (same rules as /api/analyze).
import { NextResponse } from "next/server";
import { clientIp, rateLimited } from "./ratelimit";

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** A refusal for cross-site or rate-limited callers, otherwise undefined. */
export function guard(req: Request): NextResponse | undefined {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && host && URL.parse(origin)?.host !== host)) return fail("forbidden", 403);
  if (rateLimited(clientIp(req.headers))) return fail("rate_limited", 429);
}

/** The request body, or undefined once it grows past `max` bytes (works without a Content-Length header). */
export async function readLimited(req: Request, max: number): Promise<Uint8Array<ArrayBuffer> | undefined> {
  if (Number(req.headers.get("content-length")) > max) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    // stop reading but do not cancel: cancelling a multipart stream that is still being written can throw later
    if (size > max) return undefined;
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}
