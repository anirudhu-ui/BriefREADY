// Approval snapshot: the confirmed brief frozen into a link. The brief travels in the URL fragment, so nothing
// is sent to or stored on a server. The fingerprint lets both sides check they are looking at the same version.
export interface SnapshotRow { l: string; v?: string } // v missing = To be confirmed
export interface SnapshotPayload {
  v: 1;
  p: string; // project type name
  at: string; // YYYY-MM-DD
  rows: SnapshotRow[];
  q: string[]; // questions still open
}
const MAX_HASH = 16000;
const clip = (s: unknown, n: number) => (typeof s === "string" ? s.slice(0, n) : "");

export function normalise(p: SnapshotPayload): SnapshotPayload {
  return {
    v: 1,
    p: clip(p.p, 60),
    at: /^\d{4}-\d{2}-\d{2}$/.test(p.at) ? p.at : "",
    rows: (Array.isArray(p.rows) ? p.rows : []).slice(0, 30).map((r) => ({ l: clip(r?.l, 60), ...(clip(r?.v, 400) ? { v: clip(r?.v, 400) } : {}) })).filter((r) => r.l),
    q: (Array.isArray(p.q) ? p.q : []).slice(0, 7).map((x) => clip(x, 300)).filter(Boolean),
  };
}

export function encodeSnapshot(p: SnapshotPayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(normalise(p)));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSnapshot(hash: string): SnapshotPayload | undefined {
  try {
    const raw = hash.replace(/^#/, "");
    if (!raw || raw.length > MAX_HASH) return undefined;
    const bin = atob(raw.replace(/-/g, "+").replace(/_/g, "/"));
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as SnapshotPayload;
    if (d?.v !== 1 || !Array.isArray(d.rows)) return undefined;
    const n = normalise(d);
    return n.rows.length ? n : undefined;
  } catch {
    return undefined;
  }
}

/** Short fingerprint of the content, e.g. "7F3A-91C2-0BD4". Same brief, same fingerprint. */
export async function fingerprint(p: SnapshotPayload): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(normalise(p)));
  const h = await crypto.subtle.digest("SHA-256", data);
  const hex = Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase().slice(0, 12);
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

export function approvalText(p: SnapshotPayload, name: string, fp: string, date: string): string {
  const open = p.rows.filter((r) => !r.v).length;
  return [
    `Approval of brief (${p.p || "project"}), version ${fp}`,
    `Brief dated ${p.at || "unknown"}. Approved on ${date} by ${name.trim() || "(name not given)"}.`,
    "",
    ...p.rows.map((r) => `- ${r.l}: ${r.v ?? "To be confirmed"}`),
    "",
    open ? `${open} point${open === 1 ? " is" : "s are"} still To be confirmed. This approval covers only the points that have a value above.` : "Every point in this brief is confirmed.",
  ].join("\n");
}
