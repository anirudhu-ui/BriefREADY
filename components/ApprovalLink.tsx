"use client";
import { useState } from "react";
import type { BriefRow, QuestionOut } from "@/lib/engine";
import { encodeSnapshot } from "@/lib/snapshot";

export function ApprovalLink({ packName, rows, questions, origin }: { packName: string; rows: BriefRow[]; questions: QuestionOut[]; origin: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const open = rows.filter((r) => !r.confirmed).length;
  const make = async () => {
    const link = `${origin}/approve#${encodeSnapshot({ v: 1, p: packName, at: new Date().toISOString().slice(0, 10), rows: rows.map((r) => ({ l: r.label, v: r.confirmed ? r.value : undefined })), q: questions.map((q) => q.text) })}`;
    setUrl(link);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the link stays visible below */
    }
  };
  return (
    <section aria-labelledby="ap-h" className="mt-6 print:hidden">
      <h2 id="ap-h" className="tag text-ink-soft">Approval link</h2>
      <p className="mt-1 text-sm text-ink-soft">Freeze this brief into a read-only link for the client. They can approve it with their name, and both of you can check you are looking at the same version. {open > 0 ? `${open} point${open === 1 ? " is" : "s are"} still To be confirmed and will show that way.` : "Every point is confirmed."}</p>
      <button type="button" className="btn-ghost mt-2" onClick={make}>{copied ? "Link copied" : "Copy approval link"}</button>
      {url && <p className="mt-2 break-all text-sm"><a className="link" href={url} target="_blank" rel="noopener noreferrer">Open the client’s view</a></p>}
      <p className="mt-1 text-sm text-ink-soft">The brief lives in the link itself. Nothing is sent to or stored on a server, and a new link is needed after the brief changes.</p>
    </section>
  );
}
