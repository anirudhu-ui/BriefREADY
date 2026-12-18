// True when another site is calling our API (would spend our model quota through a visitor's browser).
export function crossSite(headers: Headers): boolean {
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (headers.get("sec-fetch-site") === "cross-site") return true;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
