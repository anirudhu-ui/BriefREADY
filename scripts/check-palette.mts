// Contrast (WCAG AA) and hue-ban check for the palette in app/globals.css.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.04) return -1; // neutral
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const block = (re: RegExp) => Object.fromEntries([...(css.match(re)?.[1] ?? "").matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const light = block(/:root \{([^}]*)\}/);
const dark = block(/:root\[data-theme="dark"\] \{([^}]*)\}/);

let fail = 0;
for (const [name, t] of [["light", light], ["dark", dark]] as const) {
  const pairs: [string, string, number][] = [
    ["ink", "paper", 4.5], ["ink", "sheet", 4.5], ["ink-soft", "paper", 4.5], ["ink-soft", "sheet", 4.5],
    ["accent", "paper", 4.5], ["accent", "sheet", 4.5], ["on-accent", "accent", 4.5],
    ["confirmed", "sheet", 4.5], ["unclear", "sheet", 4.5], ["missing", "sheet", 4.5],
    ["confirmed", "confirmed-bg", 4.5], ["unclear", "unclear-bg", 4.5], ["missing", "missing-bg", 4.5],
    ["ink", "confirmed-bg", 4.5], ["ink", "unclear-bg", 4.5], ["ink", "missing-bg", 4.5],
    ["rule", "paper", 1.0],
  ];
  for (const [fg, bg, min] of pairs) {
    const r = ratio(t[fg], t[bg]);
    const ok = r >= min;
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name} ${fg} on ${bg}: ${r.toFixed(2)} (need ${min})`);
  }
  for (const [k, v] of Object.entries(t)) {
    const h = hue(v);
    if (h >= 250 && h <= 340) { fail++; console.log(`FAIL hue ${name} --${k} ${v} h=${h.toFixed(0)}`); }
  }
}
process.exit(fail ? 1 : 0);
