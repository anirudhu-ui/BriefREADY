"use client";
import { useState } from "react";
import type { BriefRow, QuestionOut } from "@/lib/engine";
import { TBC } from "@/lib/engine/derive";
import { LANGUAGES, type Lang } from "@/lib/engine/translate";
import { copyText } from "./BriefPane";

const MESSAGES: Record<string, string> = {
  not_configured: "Translation needs an AI key (Groq or Gemini).",
  rate_limited: "Too many requests, try again in a minute.",
};
const FAILED = "Could not translate the brief. Try again.";

export function TranslatedBrief({ rows, questions }: { rows: BriefRow[]; questions: QuestionOut[] }) {
  const [lang, setLang] = useState<Lang>("en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ key: string; strings: string[] } | null>(null);
  const [copied, setCopied] = useState(false);

  // order: heading-free labels, confirmed values, questions, "To be confirmed"
  const source = [...rows.map((r) => r.label), ...rows.flatMap((r) => (r.value ? [r.value.slice(0, 600)] : [])), ...questions.map((q) => q.text), TBC];
  const key = JSON.stringify([lang, source]);
  const t = result?.key === key ? result.strings : null; // hidden as soon as the brief or language changes

  const run = async () => {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang, strings: source }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return setError(MESSAGES[body.error as string] ?? FAILED);
      setResult({ key, strings: body.strings as string[] });
    } catch {
      setError(FAILED);
    } finally {
      setBusy(false);
    }
  };

  const valued = rows.filter((r) => r.value);
  const shown = t && rows.map((r, i) => ({ slot: r.slot, label: t[i], original: r.value, value: r.value ? t[rows.length + valued.indexOf(r)] : t[t.length - 1], note: r.note }));
  const asked = t ? t.slice(rows.length + valued.length, -1) : [];
  const plain = shown
    ? [...shown.map((r) => `${r.label}: ${r.value}${r.original ? ` [${r.original}]` : ""}`), "", ...asked.map((q, i) => `${i + 1}. ${q}`)].join("\n")
    : "";

  return (
    <section aria-labelledby="tr-h" className="print:hidden">
      <h2 id="tr-h" className="tag text-ink-soft">Brief in your language</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="lang">Language</label>
        <select id="lang" className="btn-ghost" value={lang} onChange={(e) => { setLang(e.target.value as Lang); setError(null); }}>
          {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button id="translate" type="button" className="btn-ghost" disabled={busy} onClick={run}>{busy ? "Translating…" : "Translate brief"}</button>
        {shown && <button type="button" className="btn-ghost" onClick={async () => setCopied(await copyText(plain))}>{copied ? "Copied" : "Copy translation"}</button>}
      </div>
      {error && <p role="alert" className="mt-2 border border-dotted border-missing p-3 st-missing">{error}</p>}
      {shown && (
        <div className="page mt-2" lang={lang} id="translated">
          <p className="mb-3 text-sm text-ink-soft">Machine translation. The client’s own words are shown under each confirmed point and remain the evidence.</p>
          <dl className="flex flex-col gap-3">
            {shown.map((r) => (
              <div key={r.slot}>
                <dt className="tag text-ink-soft">{r.label}</dt>
                <dd className="break-words">
                  {r.value}
                  {r.original && <span className="serif block text-sm text-ink-soft" lang="">“{r.original}”</span>}
                  {!r.original && r.note && <span className="serif block text-sm text-ink-soft" lang="">{r.note}</span>}
                </dd>
              </div>
            ))}
          </dl>
          {asked.length > 0 && <ol className="mt-4 list-decimal pl-5">{asked.map((q, i) => <li key={i}>{q}</li>)}</ol>}
        </div>
      )}
    </section>
  );
}
