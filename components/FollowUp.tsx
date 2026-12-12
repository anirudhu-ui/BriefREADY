"use client";
import type { Change, ChangeKind } from "@/lib/engine";

interface Props {
  reply: string;
  onReply: (v: string) => void;
  busy: boolean;
  error: string | null;
  changes: Change[] | null;
  limit: number;
  onCheck: () => void;
  onApply: (c: Change) => void;
  onDismiss: (c: Change) => void;
  onApplyAnswers: () => void;
}

const KIND: Record<ChangeKind, { tag: string; cls: string; note: string; apply?: string; skip: string }> = {
  answers: { tag: "ANSWERS A QUESTION", cls: "confirmed", note: "The client settled this point.", apply: "Confirm from reply", skip: "Ignore" },
  changes: { tag: "CHANGES A CONFIRMED POINT", cls: "unclear", note: "This differs from what the brief says now. Decide which one stands.", apply: "Use the new value", skip: "Keep current" },
  new: { tag: "NEW REQUEST", cls: "unclear", note: "This adds to what was already agreed. It may change scope, time or price.", apply: "Add to brief", skip: "Ignore" },
  vague: { tag: "STILL VAGUE", cls: "missing", note: "The client replied, but the wording is still open. Ask again.", skip: "Dismiss" },
};

export function FollowUp({ reply, onReply, busy, error, changes, limit, onCheck, onApply, onDismiss, onApplyAnswers }: Props) {
  const answers = changes?.filter((c) => c.kind === "answers") ?? [];
  return (
    <section aria-labelledby="fu-h" className="print:hidden">
      <h2 id="fu-h" className="tag text-ink-soft">Client replied?</h2>
      <p className="mt-1 text-sm text-ink-soft">Paste their answer or any later message. Points it settles can be confirmed with their own words, and anything that changes the brief is flagged for you.</p>
      <label htmlFor="reply" className="sr-only">Client reply</label>
      <textarea
        id="reply"
        className="original mt-2 min-h-28 w-full rounded-[3px] border border-rule bg-sheet p-3"
        placeholder="Paste the client's reply here."
        value={reply}
        maxLength={limit * 2}
        onChange={(e) => onReply(e.target.value)}
        aria-describedby="reply-note"
      />
      <p id="reply-note" className="text-sm text-ink-soft">Same privacy rules as the original: contact details are masked and nothing is stored.</p>
      {error && <p role="alert" className="mt-2 border border-dotted border-missing p-2 text-sm st-missing">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button id="check-reply" type="button" className="btn" disabled={busy || !reply.trim()} onClick={onCheck}>{busy ? "Checking…" : "Check reply"}</button>
        {answers.length > 1 && <button id="apply-answers" type="button" className="btn-ghost" onClick={onApplyAnswers}>Confirm all {answers.length} answers</button>}
      </div>

      {changes && changes.length === 0 && <p className="serif mt-3">Nothing in that reply answers or changes the brief.</p>}
      {changes && changes.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3" aria-label="What the reply does to the brief">
          {changes.map((c) => {
            const k = KIND[c.kind];
            return (
              <li key={c.id} className={`note note-${k.cls}`}>
                <p className={`tag st-${k.cls}`}>{k.tag}</p>
                <p className="mt-1 font-semibold">{c.label}</p>
                <p className="quote mt-1">“{c.quote}”</p>
                {c.previous && <p className="mt-1 text-sm text-ink-soft">Brief says now: {c.previous}</p>}
                <p className="mt-1 text-sm text-ink-soft">{c.note ?? k.note}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {k.apply && <button type="button" className="btn-ghost" aria-label={`${k.apply}: ${c.label}`} onClick={() => onApply(c)}>{k.apply}</button>}
                  <button type="button" className="link min-h-11 px-2 text-sm" aria-label={`${k.skip}: ${c.label}`} onClick={() => onDismiss(c)}>{k.skip}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
