// Client answer form: the questions travel in the URL hash, so nothing is sent to or stored on the server.
export interface ShareQuestion {
  l: string; // short label, e.g. "Budget"
  t: string; // the question
}
export interface SharePayload {
  v: 1;
  p: string; // project type name
  q: ShareQuestion[];
}

const MAX_HASH = 12000;
const clip = (s: unknown, n: number) => (typeof s === "string" ? s.slice(0, n) : "");

export function encodeShare(p: SharePayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Returns undefined for anything malformed or oversized: the page then shows a plain "link not valid" message. */
export function decodeShare(hash: string): SharePayload | undefined {
  try {
    const raw = hash.replace(/^#/, "");
    if (!raw || raw.length > MAX_HASH) return undefined;
    const bin = atob(raw.replace(/-/g, "+").replace(/_/g, "/"));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    const d = JSON.parse(json) as Partial<SharePayload>;
    if (d.v !== 1 || !Array.isArray(d.q)) return undefined;
    const q = d.q
      .slice(0, 7)
      .map((x) => ({ l: clip(x?.l, 60), t: clip(x?.t, 300) }))
      .filter((x) => x.t);
    if (!q.length) return undefined;
    return { v: 1, p: clip(d.p, 60), q };
  } catch {
    return undefined;
  }
}

/** The text the client sends back. Each line starts with the point's label so the follow-up check can read it. */
export function answersToText(p: SharePayload, answers: string[]): string {
  const lines = p.q.map((x, i) => ({ x, a: (answers[i] ?? "").trim() })).filter((r) => r.a).map((r) => `${r.x.l || "Answer"}: ${r.a}`);
  return lines.length ? [`Answers about my ${p.p || "project"}:`, ...lines].join("\n") : "";
}
