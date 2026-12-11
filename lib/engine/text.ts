// Text utilities: code-point offsets, normalisation with offset maps, quote location.

export const cpLen = (s: string): number => Array.from(s).length;

export function sliceCp(text: string, span: [number, number]): string {
  return Array.from(text).slice(span[0], span[1]).join("");
}

const gseg = new Intl.Segmenter("en", { granularity: "grapheme" });

function normGrapheme(g: string): string {
  if (/^\s+$/u.test(g)) return " ";
  return g
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .replace(/[\u2018\u2019\u201A\u201B\u2032`\u00B4]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\u2026/g, "...");
}

export interface NormMap {
  norm: string;
  startMap: number[]; // norm UTF-16 index -> first code point of its source grapheme
  endMap: number[]; // norm UTF-16 index -> code point AFTER its source grapheme
}

export function normalizeWithMap(text: string): NormMap {
  let norm = "";
  const startMap: number[] = [];
  const endMap: number[] = [];
  let cp = 0;
  for (const { segment } of gseg.segment(text)) {
    const n = cpLen(segment);
    const first = cp;
    const last = cp + n;
    cp = last;
    const piece = normGrapheme(segment);
    if (piece === " ") {
      if (norm.length === 0) continue;
      if (norm.endsWith(" ")) {
        endMap[endMap.length - 1] = last;
        continue;
      }
    }
    for (let k = 0; k < piece.length; k++) {
      norm += piece[k];
      startMap.push(first);
      endMap.push(last);
    }
  }
  return { norm, startMap, endMap };
}

export function normalizeQuote(q: string): string {
  return normalizeWithMap(q).norm.trim();
}

function toSpan(nm: NormMap, start: number, end: number): [number, number] | null {
  while (start < end && nm.norm[start] === " ") start++;
  while (end > start && nm.norm[end - 1] === " ") end--;
  if (end <= start) return null;
  return [nm.startMap[start], nm.endMap[end - 1]];
}

// Sellers approximate substring matching. Returns best window in norm coordinates.
export function approxFind(text: string, pat: string): { start: number; end: number; dist: number } | null {
  const n = text.length;
  const m = pat.length;
  if (m === 0 || n === 0) return null;
  let prevD = new Uint16Array(m + 1);
  let prevS = new Int32Array(m + 1);
  let curD = new Uint16Array(m + 1);
  let curS = new Int32Array(m + 1);
  for (let i = 0; i <= m; i++) {
    prevD[i] = i;
    prevS[i] = 0;
  }
  let best = { start: 0, end: 0, dist: m + 1 };
  for (let j = 1; j <= n; j++) {
    curD[0] = 0;
    curS[0] = j;
    const tc = text[j - 1];
    for (let i = 1; i <= m; i++) {
      const sub = prevD[i - 1] + (pat[i - 1] === tc ? 0 : 1);
      const del = prevD[i] + 1; // text char extra
      const ins = curD[i - 1] + 1; // pattern char missing
      let d = sub;
      let s = prevS[i - 1];
      if (del < d) {
        d = del;
        s = prevS[i];
      }
      if (ins < d) {
        d = ins;
        s = curS[i - 1];
      }
      curD[i] = d;
      curS[i] = s;
    }
    if (curD[m] < best.dist) best = { start: curS[m], end: j, dist: curD[m] };
    [prevD, curD] = [curD, prevD];
    [prevS, curS] = [curS, prevS];
  }
  return best.dist <= m ? best : null;
}

export interface Located {
  span: [number, number];
  exact: boolean;
}

export function locateQuote(nm: NormMap, rawQuote: string, hint?: [number, number], minSim = 0.92): Located | null {
  const q = normalizeQuote(rawQuote);
  if (q.length < 1) return null;
  // exact: prefer the occurrence at the hint
  const idx = nm.norm.indexOf(q);
  if (idx >= 0) {
    let chosen = idx;
    if (hint) {
      let k = idx;
      while (k >= 0) {
        if (nm.startMap[k] === hint[0]) {
          chosen = k;
          break;
        }
        k = nm.norm.indexOf(q, k + 1);
      }
    }
    const span = toSpan(nm, chosen, chosen + q.length);
    return span ? { span, exact: true } : null;
  }
  // fuzzy snap
  if (q.length < 13) return null;
  const f = approxFind(nm.norm, q);
  if (!f) return null;
  const sim = 1 - f.dist / q.length;
  if (sim < minSim) return null;
  const span = toSpan(nm, f.start, f.end);
  return span ? { span, exact: false } : null;
}

export function isSubstringNormalised(original: string, quote: string): boolean {
  const q = normalizeQuote(quote);
  return q.length > 0 && normalizeWithMap(original).norm.includes(q);
}
