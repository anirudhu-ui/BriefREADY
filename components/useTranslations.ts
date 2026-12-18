"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { BriefLang, Item } from "@/lib/engine";

const BATCH = 40;

/** Translations of the client quotes the brief shows, fetched as they appear and kept per language. */
export function useTranslations(items: Item[], lang: BriefLang, needed: boolean) {
  const [cache, setCache] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const wanted = useMemo(() => {
    if (!needed) return [];
    const quotes = items.filter((i) => i.status !== "missing").flatMap((i) => [i.quote, ...(i.more ?? []).map((m) => m.quote)]);
    return Array.from(new Set(quotes.filter((q): q is string => Boolean(q) && q!.length <= 200)));
  }, [items, needed]);

  const todo = useMemo(() => wanted.filter((q) => cache[`${lang}|${q}`] === undefined).slice(0, BATCH), [wanted, cache, lang]);
  const key = JSON.stringify(todo);

  useEffect(() => {
    const quotes = JSON.parse(key) as string[];
    if (!quotes.length) return;
    const ctl = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ quotes, target: lang }), signal: ctl.signal });
        const body = await res.json().catch(() => ({}));
        if (ctl.signal.aborted) return;
        const ok = res.ok && Array.isArray(body.translations);
        setError(ok ? null : body.error === "translation_unavailable" ? "Translation needs an AI key on the server." : "Translation failed.");
        // failures are cached as null too, so there is no request loop; "Try again" clears them
        setCache((c) => ({ ...c, ...Object.fromEntries(quotes.map((q, i) => [`${lang}|${q}`, ok ? (body.translations[i] ?? null) : null])) }));
      } catch {
        if (ctl.signal.aborted) return;
        setError("Translation failed: check your connection.");
        setCache((c) => ({ ...c, ...Object.fromEntries(quotes.map((q) => [`${lang}|${q}`, null])) }));
      }
    })();
    return () => ctl.abort();
  }, [key, lang, attempt]);

  const tr = useCallback((q: string) => (needed ? (cache[`${lang}|${q}`] ?? undefined) : undefined), [cache, lang, needed]);
  const retry = () => {
    setError(null);
    setCache((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== null)));
    setAttempt((a) => a + 1);
  };
  const failed = wanted.filter((q) => cache[`${lang}|${q}`] === null).length;
  return { tr, busy: todo.length > 0, error: failed ? error : null, failed, retry };
}
