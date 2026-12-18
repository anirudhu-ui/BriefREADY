import { NextResponse } from "next/server";
import { MAX_AUDIO_BYTES, sniffAudio } from "@/lib/audio";
import { fail, guard, readLimited } from "@/lib/http";
import { createTranscriber, NoSpeech } from "@/lib/transcribe";

export const maxDuration = 60;

export async function POST(req: Request) {
  const refused = guard(req);
  if (refused) return refused;
  const type = req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) return fail("bad_request", 400);

  const bytes = await readLimited(req, MAX_AUDIO_BYTES + 64 * 1024); // the form adds a little to the audio itself
  if (!bytes) return fail("large", 413);
  const file = await new Response(bytes, { headers: { "content-type": type } })
    .formData()
    .then((f) => f.get("audio"))
    .catch(() => null);
  if (!(file instanceof Blob) || file.size === 0) return fail("bad_request", 400);
  if (file.size > MAX_AUDIO_BYTES) return fail("large", 413);

  const audio = new Uint8Array(await file.arrayBuffer());
  const kind = sniffAudio(audio); // judged by the bytes, not by the name
  if (!kind) return fail("type", 415);

  const transcribe = createTranscriber();
  if (!transcribe) return fail("not_configured", 503);
  try {
    return NextResponse.json({ text: await transcribe(audio, kind) });
  } catch (e) {
    if (e instanceof NoSpeech) return fail("no_speech", 422);
    return fail("transcribe_failed", 502); // provider details stay in the server log
  }
}
