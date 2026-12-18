// Which Indian languages are mixed into a request. Deterministic, so server and browser agree.
export type SourceLang = "hi" | "te";
export type BriefLang = "en" | "hi" | "te";

export const BRIEF_LANGS: { id: BriefLang; name: string }[] = [
  { id: "en", name: "English" },
  { id: "hi", name: "हिन्दी (Hindi)" },
  { id: "te", name: "తెలుగు (Telugu)" },
];

export const SOURCE_NAMES: Record<SourceLang, string> = { hi: "Hindi", te: "Telugu" };

// Romanised marker words. None of them is an ordinary English word; two different ones are needed.
const ROMAN: Record<SourceLang, RegExp> = {
  hi: /\b(?:hai|hain|chahiye|chahie|chaiye|nahi|nahin|karna|karo|karenge|karke|mujhe|humein|hamein|hamara|humara|hamare|mera|meri|kya|aur|bhi|wala|wali|chahte|banwana|banana hai|jaldi|lagbhag|thoda|accha|achha|hoga|hazaar|hazar|liye|mein)\b/gi,
  te: /\b(?:kavali|kaavali|undali|undaali|cheyali|cheyyali|cheyandi|ledu|kani|naaku|naku|maaku|maku|chesthara|chestara|cheyagalara|mariyu|kuda|kooda|lopala|varaku|twaraga|tvaraga|konchem|avuthundi|cheppandi|vaddu|inka|velu)\b/gi,
};
const SCRIPT: Record<SourceLang, RegExp> = { hi: /[\u0904-\u0939\u0958-\u0961]/, te: /[\u0C05-\u0C39]/ };

export function detectLanguages(text: string): SourceLang[] {
  return (["hi", "te"] as SourceLang[]).filter(
    (l) => SCRIPT[l].test(text) || new Set((text.match(ROMAN[l]) ?? []).map((w) => w.toLowerCase())).size >= 2,
  );
}
