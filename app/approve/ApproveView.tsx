"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { approvalText, decodeSnapshot, fingerprint, type SnapshotPayload } from "@/lib/snapshot";

export function ApproveView() {
  const hash = useSyncExternalStore(
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    () => window.location.hash,
    () => null,
  );
  const data: SnapshotPayload | null | undefined = useMemo(() => (hash === null ? undefined : (decodeSnapshot(hash) ?? null)), [hash]);
  const [fp, setFp] = useState("");
  const [name, setName] = useState("");
  const [approved, setApproved] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    if (data) fingerprint(data).then((f) => live && setFp(f));
    return () => {
      live = false;
    };
  }, [data]);

  const open = data?.rows.filter((r) => !r.v).length ?? 0;
  const approve = () => data && setApproved(approvalText(data, name, fp, new Date().toISOString().slice(0, 10)));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(approved);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the text box stays selectable */
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="serif text-2xl font-semibold tracking-tight">BriefReady</h1>
      {data === undefined && <p className="mt-6 text-ink-soft">Loading the brief…</p>}
      {data === null && <p role="alert" className="mt-6 border border-dotted border-missing p-3 st-missing">This link is not valid or has been cut short. Ask the person who sent it for a new one.</p>}
      {data && (
        <>
          <h2 className="serif mt-4 text-xl">Brief for your {data.p || "project"}</h2>
          <p className="mt-1 text-sm text-ink-soft">Dated {data.at || "unknown"}. Version <span className="font-mono">{fp || "…"}</span>. Read it through. Points marked “To be confirmed” are not agreed yet.</p>
          <table className="mt-4 w-full border-collapse text-left">
            <caption className="sr-only">The brief</caption>
            <thead><tr><th scope="col" className="tag border-b border-rule py-1 pr-3 text-ink-soft">Point</th><th scope="col" className="tag border-b border-rule py-1 text-ink-soft">What was agreed</th></tr></thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i} className="align-top">
                  <th scope="row" className="border-b border-rule py-2 pr-3 font-semibold">{r.l}</th>
                  <td className={`border-b border-rule py-2 ${r.v ? "" : "italic st-unclear"}`}>{r.v ?? "To be confirmed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.q.length > 0 && (
            <>
              <h3 className="tag mt-6 text-ink-soft">Still open</h3>
              <ol className="mt-1 list-decimal pl-5">{data.q.map((x, i) => <li key={i} className="serif">{x}</li>)}</ol>
            </>
          )}
          <div className="mt-8 border-t border-rule pt-4 print:hidden">
            <label htmlFor="who" className="tag block text-ink-soft">Your name</label>
            <input id="who" className="original mt-1 w-full max-w-sm rounded-[3px] border border-rule bg-sheet p-2" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            {open > 0 && <p className="mt-2 text-sm st-unclear">{open} point{open === 1 ? " is" : "s are"} still To be confirmed. Approving covers only the points that have a value.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn" disabled={!name.trim() || !fp} onClick={approve}>Approve the confirmed points</button>
              <button type="button" className="btn-ghost" onClick={() => window.print()}>Print or save as PDF</button>
            </div>
          </div>
          {approved && (
            <div className="mt-6">
              <label htmlFor="rec" className="tag block text-ink-soft">Your approval, to send back</label>
              <textarea id="rec" readOnly className="original mt-1 min-h-40 w-full rounded-[3px] border border-rule bg-sheet p-3" value={approved} />
              <div className="mt-2 flex flex-wrap gap-2 print:hidden">
                <button type="button" className="btn" onClick={copy}>{copied ? "Copied" : "Copy approval"}</button>
                <a className="btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(approved)}`} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
              </div>
              <p className="mt-2 text-sm text-ink-soft print:hidden">Nothing is stored or sent from this page. Send this text back so you both hold the same record.</p>
            </div>
          )}
        </>
      )}
    </main>
  );
}
