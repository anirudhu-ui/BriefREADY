import type { Pack } from "./types";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function detectPack(text: string, packs: Pack[]): { pack: Pack; ambiguous: boolean } {
  const generic = packs.find((p) => p.id === "generic") ?? packs[packs.length - 1];
  const scores = packs
    .filter((p) => p.detectKeywords.length > 0)
    .map((p) => ({
      p,
      n: p.detectKeywords.filter((k) => new RegExp(`(?<![\\w-])${esc(k)}(?![\\w-])`, "i").test(text)).length,
    }))
    .sort((a, b) => b.n - a.n);
  if (!scores.length || scores[0].n === 0) return { pack: generic, ambiguous: true };
  const tie = scores.length > 1 && scores[1].n === scores[0].n;
  return { pack: scores[0].p, ambiguous: tie };
}
