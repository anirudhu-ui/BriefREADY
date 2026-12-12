"use client";
import { useState } from "react";
import type { BriefRow, ChecklistEntry, QuestionOut, Readiness } from "@/lib/engine";

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

function CopyButton({ label, text, id }: { label: string; text: string; id: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      id={id}
      type="button"
      className="btn-ghost"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        }
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function BriefEditor({
  rows,
  text,
  onEdit,
  markdown,
  whatsapp,
  actions,
}: {
  rows: BriefRow[];
  text: string;
  onEdit: (slot: string, v: string) => void;
  markdown?: string;
  whatsapp?: string;
  actions?: React.ReactNode;
}) {
  return (
    <section aria-labelledby="brief-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="brief-h" className="tag text-ink-soft">Draft brief</h2>
        <div className="flex flex-wrap gap-2 print:hidden" role="group" aria-label="Export the brief">
          <CopyButton id="copy-brief" label="Copy brief" text={text} />
          {whatsapp && <CopyButton id="copy-whatsapp" label="Copy for WhatsApp" text={whatsapp} />}
          {markdown && <button id="download-md" type="button" className="btn-ghost" onClick={() => download("brief.md", markdown)}>Download .md</button>}
          <button id="print-brief" type="button" className="btn-ghost" onClick={() => window.print()}>Print / PDF</button>
          {actions}
        </div>
      </div>
      <div className="page mt-2">
        <dl className="flex flex-col gap-3">
          {rows.map((r) => (
            <div key={r.slot}>
              <dt className="tag text-ink-soft">
                {r.label} {r.edited && <span className="ml-1">· edited by you</span>}
              </dt>
              <dd>
                <label className="sr-only" htmlFor={`b-${r.slot}`}>{r.label}</label>
                <BriefField id={`b-${r.slot}`} value={r.value} onCommit={(v) => onEdit(r.slot, v)} />
                {!r.value && r.note && <p className="serif text-sm text-ink-soft">{r.note}</p>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function BriefField({ id, value, onCommit }: { id: string; value?: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value ?? "";
  return (
    <input
      id={id}
      className={`field ${!shown ? "tbc" : ""}`}
      value={shown}
      placeholder="To be confirmed"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null && draft !== (value ?? "")) onCommit(draft);
        setDraft(null);
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function ChecklistEditor({
  entries,
  checked,
  onToggle,
  onRemove,
  onAdd,
}: {
  entries: ChecklistEntry[];
  checked: Set<string>;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");
  return (
    <section aria-labelledby="check-h" className="mt-6">
      <h2 id="check-h" className="tag text-ink-soft">Deliverables checklist</h2>
      <ul className="page mt-2 flex flex-col">
        {entries.map((e) => (
          <li key={e.id} className="flex min-h-11 items-center gap-2 border-b border-dashed border-rule last:border-0">
            <input id={`c-${e.id}`} type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={checked.has(e.id)} onChange={() => onToggle(e.id)} />
            <label htmlFor={`c-${e.id}`} className={`serif flex-1 ${e.kind === "confirm" ? "text-ink-soft italic" : ""}`}>{e.text}</label>
            <button type="button" className="link min-h-11 px-2 text-sm" aria-label={`Remove ${e.text}`} onClick={() => onRemove(e.id)}>Remove</button>
          </li>
        ))}
        <li className="flex gap-2 pt-3">
          <label className="sr-only" htmlFor="add-check">Add checklist item</label>
          <input
            id="add-check"
            className="field"
            placeholder="Add an item"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && draft.trim()) {
                onAdd(draft.trim());
                setDraft("");
              }
            }}
          />
          <button type="button" className="btn-ghost" onClick={() => { if (draft.trim()) { onAdd(draft.trim()); setDraft(""); } }}>Add</button>
        </li>
      </ul>
    </section>
  );
}

export function QuestionList({ questions, text, shareUrl }: { questions: QuestionOut[]; text: string; shareUrl?: string }) {
  return (
    <section aria-labelledby="q-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="q-h" className="tag text-ink-soft">Questions to send</h2>
        <div className="flex flex-wrap gap-2 print:hidden">
          <CopyButton id="copy-questions" label="Copy questions" text={text} />
          {shareUrl && <CopyButton id="copy-form-link" label="Copy client form link" text={shareUrl} />}
        </div>
      </div>
      <div className="page mt-2">
        {questions.length === 0 ? (
          <p className="serif">Nothing left to ask. Every decision is confirmed.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {questions.map((q, i) => (
              <li key={q.itemId} className="flex gap-3">
                <span className="tag pt-1 text-ink-soft">{i + 1}.</span>
                <div>
                  <span className="stamp mr-2 text-accent" title={q.priority === 1 ? "Blocks the start of work" : ""}>P{q.priority}</span>
                  <span className="serif text-[17px]">{q.text}</span>
                  <p className="text-sm text-ink-soft">Why we ask: {q.why}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export function ReadinessBar({ r }: { r: Readiness }) {
  const pct = r.total ? Math.round((r.confirmed / r.total) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <p className="font-semibold">Readiness: {r.confirmed} of {r.total} decisions confirmed</p>
      <div className="hidden h-2 flex-1 rounded-sm bg-rule sm:block" aria-hidden="true">
        <div className="h-2 rounded-sm bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
