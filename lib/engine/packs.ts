import type { Pack } from "./types";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

interface Hit {
  pack: Pack;
  kw: string;
  start: number;
  end: number;
  weight: number;
}

// "I will send the logo" / "we only have a rough logo": the client is supplying material, not asking for it.
const SUPPLIED = /\b(?:send|provide|share|supply|attach|upload|give|have|has|got)\s+(?:you\s+)?(?:(?:the|a|an|my|our|some|all)\s+(?:\w+\s+){0,2})?$/i;

const STRONG = 3;
const WEAK = 1;

/**
 * Picks the checklist pack for a request.
 * - Keywords match as whole words, with an optional plural ("newsletter" also matches "newsletters").
 * - A keyword that names the deliverable itself (strongKeywords) counts 3x; other keywords count once.
 * - A longer match swallows shorter matches inside it, so "website copy" counts for Content only,
 *   not for Website, and "copy paste" does not count as "copy".
 * - Each distinct keyword counts once per pack.
 * - A keyword the client says they will supply ("I will send the logo") is not counted.
 */
export function detectPack(text: string, packs: Pack[]): { pack: Pack; ambiguous: boolean } {
  const generic = packs.find((p) => p.id === "generic") ?? packs[packs.length - 1];

  const hits: Hit[] = [];
  for (const p of packs) {
    const strong = new Set((p.strongKeywords ?? []).map((k) => k.toLowerCase()));
    for (const kw of new Set([...p.detectKeywords, ...(p.strongKeywords ?? [])])) {
      const re = new RegExp(`(?<![\\w-])${esc(kw)}(?:s|es)?(?![\\w-])`, "gi");
      for (const m of text.matchAll(re)) {
        if (SUPPLIED.test(text.slice(Math.max(0, m.index! - 40), m.index!))) continue;
        hits.push({ pack: p, kw: kw.toLowerCase(), start: m.index!, end: m.index! + m[0].length, weight: strong.has(kw.toLowerCase()) ? STRONG : WEAK });
      }
    }
  }

  const kept = hits.filter(
    (h) => !hits.some((o) => o !== h && o.start <= h.start && o.end >= h.end && o.end - o.start > h.end - h.start),
  );

  const score = new Map<Pack, Map<string, number>>();
  for (const h of kept) {
    if (!score.has(h.pack)) score.set(h.pack, new Map());
    score.get(h.pack)!.set(h.kw, h.weight);
  }
  const ranked = packs
    .filter((p) => p.detectKeywords.length > 0)
    .map((p) => ({ p, n: [...(score.get(p)?.values() ?? [])].reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.n - a.n);

  if (!ranked.length || ranked[0].n === 0) return { pack: generic, ambiguous: true };
  const tie = ranked.length > 1 && ranked[1].n === ranked[0].n;
  return { pack: ranked[0].p, ambiguous: tie };
}
