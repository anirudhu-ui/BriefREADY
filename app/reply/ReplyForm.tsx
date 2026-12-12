"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { answersToText, decodeShare, type SharePayload } from "@/lib/share";

export function ReplyForm() {
  const hash = useSyncExternalStore(
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    () => window.location.hash,
    () => null, // server: the hash is not known yet
  );
  const data: SharePayload | null | undefined = useMemo(() => (hash === null ? undefined : (decodeShare(hash) ?? null)), [hash]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const text = data ? answersToText(data, answers) : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the text box below stays selectable */
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="serif text-2xl font-semibold tracking-tight">BriefReady</h1>
      {data === undefined && <p className="mt-6 text-ink-soft">Loading your questions…</p>}
      {data === null && (
        <p role="alert" className="mt-6 border border-dotted border-missing p-3 st-missing">
          This link is not valid or has been cut short. Ask the person who sent it for a new one.
        </p>
      )}
      {data && (
        <>
          <p className="serif mt-4 text-[18px]">A few quick questions about your {data.p || "project"}. Answer what you can, skip what you are not sure about, then send your answers back.</p>
          <p className="mt-3 border border-dotted border-unclear p-2 text-sm st-unclear">
            Only answer what each question asks. Never type passwords, one-time codes, card or bank details here. If a question asks for those, close this page.
          </p>
          <ol className="mt-6 flex flex-col gap-5">
            {data.q.map((x, i) => (
              <li key={i}>
                <label htmlFor={`a${i}`} className="block">
                  <span className="tag text-ink-soft">{i + 1}. {x.l}</span>
                  <span className="serif mt-1 block text-[17px]">{x.t}</span>
                </label>
                <textarea
                  id={`a${i}`}
                  className="original mt-2 min-h-20 w-full rounded-[3px] border border-rule bg-sheet p-3"
                  maxLength={500}
                  value={answers[i] ?? ""}
                  onChange={(e) => setAnswers((a) => Object.assign([...a], { [i]: e.target.value }))}
                />
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={!text} onClick={copy}>{copied ? "Copied" : "Copy my answers"}</button>
            <a className={`btn-ghost ${text ? "" : "pointer-events-none opacity-50"}`} aria-disabled={!text} href={text ? `https://wa.me/?text=${encodeURIComponent(text)}` : undefined} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
          </div>
          <p className="mt-3 text-sm text-ink-soft">Your answers stay on your device until you send them. Nothing is stored on a server.</p>
          <label htmlFor="preview" className="tag mt-6 block text-ink-soft">What you will send</label>
          <textarea id="preview" readOnly className="original mt-1 min-h-24 w-full rounded-[3px] border border-rule bg-sheet p-3" value={text} />
        </>
      )}
    </main>
  );
}
