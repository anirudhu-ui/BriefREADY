// Voice-note rules shared by the upload box and the server.
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // serverless hosts refuse bodies above about 4.5 MB
export const AUDIO_ACCEPT = ".ogg,.opus,.mp3,.m4a,.mp4,.wav,.webm,.flac,.mpeg,.mpga";

export function audioProblem(file: { name: string; size: number }): "type" | "empty" | "large" | undefined {
  const ext = file.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  if (!ext || !AUDIO_ACCEPT.split(",").includes(ext)) return "type";
  if (file.size === 0) return "empty";
  if (file.size > MAX_AUDIO_BYTES) return "large";
  return undefined;
}

// WhatsApp saves voice notes as .opus (Opus in an Ogg container); the service only knows the .ogg name.
export const uploadName = (name: string) => `voice-note${name.toLowerCase().match(/\.[a-z0-9]+$/)![0].replace(".opus", ".ogg")}`;

/** What the server found in the bytes themselves (the file name and the browser's type are not trusted). */
export interface AudioKind {
  ext: string;
  mime: string;
}

const ascii = (b: Uint8Array, at: number, text: string) => text.split("").every((c, i) => b[at + i] === c.charCodeAt(0));

/** Recognises the audio formats WhatsApp, phones and browsers produce; anything else is undefined. */
export function sniffAudio(b: Uint8Array): AudioKind | undefined {
  if (b.length < 12) return undefined;
  if (ascii(b, 0, "OggS")) return { ext: "ogg", mime: "audio/ogg" }; // WhatsApp .opus is Opus in Ogg
  if (ascii(b, 0, "fLaC")) return { ext: "flac", mime: "audio/flac" };
  if (ascii(b, 0, "RIFF") && ascii(b, 8, "WAVE")) return { ext: "wav", mime: "audio/wav" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { ext: "webm", mime: "audio/webm" };
  if (ascii(b, 4, "ftyp")) return { ext: "m4a", mime: "audio/mp4" };
  if (ascii(b, 0, "ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { ext: "mp3", mime: "audio/mpeg" };
  return undefined;
}
