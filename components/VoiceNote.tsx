"use client";
import { useState } from "react";
import { AUDIO_ACCEPT, audioProblem } from "@/lib/audio";

const MESSAGES: Record<string, string> = {
  type: "That file type is not supported. Use OGG, OPUS, MP3, M4A, MP4, WAV, WEBM or FLAC.",
  empty: "That file is empty.",
  large: "Voice notes must be 4 MB or smaller.",
  no_speech: "No speech was found in that recording.",
  not_configured: "Voice transcription is not set up. Add GROQ_API_KEY and GROQ_TRANSCRIBE_MODEL.",
  rate_limited: "Too many requests, try again in a minute.",
};
const FAILED = "Could not transcribe the voice note. Try again.";

export function VoiceNote({ onText }: { onText: (t: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const upload = async (file: File) => {
    setDone(false);
    const problem = audioProblem(file);
    if (problem) return setError(MESSAGES[problem]);
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append("audio", file);
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setError(MESSAGES[body.error as string] ?? FAILED);
      onText(body.text as string);
      setDone(true);
    } catch {
      setError(FAILED);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 border-t border-rule pt-3">
      <label htmlFor="voice" className="tag block text-ink-soft">Or upload a voice note</label>
      <input
        id="voice"
        type="file"
        accept={`audio/*,${AUDIO_ACCEPT}`}
        disabled={busy}
        className="mt-1 min-h-11 w-full text-sm"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = ""; // so the same file can be picked again
          if (f) upload(f);
        }}
      />
      <p className="text-sm text-ink-soft">Max 4 MB. Audio is sent to an AI service as recorded (nothing in it is masked) and is not stored by this app.</p>
      <p role="status" className="text-sm">{busy ? "Transcribing…" : done ? "Transcript added above. Check it, then analyse." : ""}</p>
      {error && <p role="alert" className="mt-2 border border-dotted border-missing p-3 st-missing">{error}</p>}
    </div>
  );
}
