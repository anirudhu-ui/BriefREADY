"use client";
import { useState } from "react";
import type { Change, ChangeKind, ShortPick, PickChoice } from "@/lib/engine";
import { changeNote, roughHours } from "@/lib/engine";
import { VoiceNote } from "@/components/VoiceNote";

interface Props {
  reply: string;
  onReply: (v: string) => void;
  busy: boolean;
  error: string | null;
  changes: Change[] | null;
  pick: ShortPick | null;
  unmatched: number[];
  limit: number;
  onCheck: () => void;
  onApply: (c: Change) => void;
  onDismiss: (c: Change) => void;
  onApplyAnswers: () => void;
  onPick: (c: PickChoice) => void;
  onDismissPick: () => void;
}

const KIND: Record<ChangeKind, { tag: string; cls: string; note: string; apply?: string; skip: string }> = {
  answers: { tag: "ANSWERS A QUESTION", cls: "confirmed", note: "The client settled this point.", apply: "Confirm from reply", skip: "Ignore" },
  changes: { tag: "CHANGES A CONFIRMED POINT", cls: "unclear", note: "This differs from what the brief says now. Decide which one stands.", apply: "Use the new value", skip: "Keep current" },
  new: { tag: "NEW REQUEST", cls: "unclear", note: "This adds to what was already agreed. It may change scope, time or price.", apply: "Add to brief", skip: "Ignore" },
  vague: { tag: "STILL VAGUE", cls: "missing", note: "The client replied, but the wording is still open. Ask again.", skip: "Dismiss" },
};

function useCopy() {
  const [done, setDone] = useState<string | null>(null);
  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(id);
      setTimeout(() => setDone((d) => (d === id ? null : d)), 2000);
    } catch {
      /* the text stays visible and selectable */
    }
  };
  return { done, copy };
}

function ScopeImpact({ c }: { c: Change }) {
  const [hours, setHours] = useState("");
  const [rate, setRate] = useState("");
  const [cur, setCur] = useState("");
  const { done, copy } = useCopy();
  const hint = c.kind === "new" ? roughHours(c.slot, c.quote) : null;
  const h = Number(hours);
  const r = Number(rate);
  const note = changeNote({ kind: c.kind === "new" ? "new" : "changes", label: c.label, quote: c.quote, previous: c.previous, hours: h > 0 ? h : undefined, rate: r > 0 ? r : undefined, currency: cur });
  return (
    <details className="mt-2 border border-dotted border-rule p-2">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">Scope impact and change note</summary>
      <p className="text-sm text-ink-soft">Type your own estimate. Nothing here is a quote until you send it.</p>
      {hint && <p className="mt-1 text-sm text-ink-soft">Rule of thumb to start from: {hint.low}–{hint.high} h ({hint.basis}). Replace it with your own number.</p>}
      <div className="mt-2 flex flex-wrap gap-3">
        <label className="text-sm">Hours<input inputMode="decimal" className="original ml-2 w-20 rounded-[3px] border border-rule bg-sheet p-1" value={hours} onChange={(e) => setHours(e.target.value)} /></label>
        <label className="text-sm">Rate per hour<input inputMode="decimal" className="original ml-2 w-24 rounded-[3px] border border-rule bg-sheet p-1" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
        <label className="text-sm">Currency<input className="original ml-2 w-16 rounded-[3px] border border-rule bg-sheet p-1" maxLength={4} value={cur} onChange={(e) => setCur(e.target.value)} /></label>
      </div>
      <label htmlFor={`note-${c.id}`} className="tag mt-2 block text-ink-soft">Message to send the client</label>
      <textarea id={`note-${c.id}`} readOnly className="original mt-1 min-h-28 w-full rounded-[3px] border border-rule bg-sheet p-2" value={note} />
      <button type="button" className="btn-ghost mt-1" onClick={() => copy(c.id, note)}>{done === c.id ? "Copied" : "Copy change note"}</button>
    </details>
  );
}

export function FollowUp({ reply, onReply, busy, error, changes, pick, unmatched, limit, onCheck, onApply, onDismiss, onApplyAnswers, onPick, onDismissPick }: Props) {
  const answers = changes?.filter((c) => c.kind === "answers") ?? [];
  const { done, copy } = useCopy();
  return (
    <section aria-labelledby="fu-h" className="print:hidden">
      <h2 id="fu-h" className="tag text-ink-soft">Client replied?</h2>
      <p className="mt-1 text-sm text-ink-soft">Paste their answer or any later message. Points it settles can be confirmed with their own words, and anything that changes the brief is flagged for you. Short replies work too: number each line to match the questions (“1. 15 March”), or paste just “yes” or “the second one” and say which question it answers.</p>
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
      <VoiceNote onText={(t) => onReply(reply.trim() ? `${reply.trimEnd()}\n\n${t}` : t)} />
      <p id="reply-note" className="text-sm text-ink-soft">Same privacy rules as the original: contact details are masked and nothing is stored.</p>
      {error && <p role="alert" className="mt-2 border border-dotted border-missing p-2 text-sm st-missing">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <button id="check-reply" type="button" className="btn" disabled={busy || !reply.trim()} onClick={onCheck}>{busy ? "Checking…" : "Check reply"}</button>
        {answers.length > 1 && <button id="apply-answers" type="button" className="btn-ghost" onClick={onApplyAnswers}>Confirm all {answers.length} answers</button>}
      </div>

      {unmatched.length > 0 && <p role="status" className="mt-3 text-sm st-unclear">There is no question number {unmatched.join(", ")} in the list. Check the numbers against the questions above.</p>}

      {pick && (
        <div className="note note-unclear mt-3" role="group" aria-label="Which question does this reply answer?">
          <p className="tag st-unclear">WHICH QUESTION IS THIS ANSWERING?</p>
          <p className="quote mt-1">“{pick.quote}”</p>
          {pick.choices.length === 0 ? (
            <p className="mt-1 text-sm text-ink-soft">None of the open questions fits that short an answer. Ask the client to write it out in a sentence.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2">
              {pick.choices.map((c) => (
                <li key={c.itemId}>
                  <p className="text-sm"><span className="font-semibold">{c.label}:</span> {c.question}</p>
                  <button type="button" className="btn-ghost mt-1" aria-label={`Use it for ${c.label}: ${c.value}`} onClick={() => onPick(c)}>Use it for this: {c.value}</button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="link mt-2 min-h-11 px-2 text-sm" onClick={onDismissPick}>None of these</button>
        </div>
      )}

      {changes && changes.length === 0 && !pick && unmatched.length === 0 && <p className="serif mt-3">Nothing in that reply answers or changes the brief.</p>}
      {changes && changes.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3" aria-label="What the reply does to the brief">
          {changes.map((c) => {
            const k = KIND[c.kind];
            return (
              <li key={c.id} className={`note note-${k.cls}`}>
                <p className={`tag st-${k.cls}`}>{k.tag}</p>
                <p className="mt-1 font-semibold">{c.label}</p>
                <p className="quote mt-1">“{c.quote}”{c.value && c.value !== c.quote ? <span className="text-ink-soft"> means “{c.value}”</span> : null}</p>
                {c.previous && <p className="mt-1 text-sm text-ink-soft">Brief says now: {c.previous}</p>}
                <p className="mt-1 text-sm text-ink-soft">{c.note ?? k.note}</p>
                {c.kind === "vague" && c.nudge && (
                  <div className="mt-2 border border-dotted border-rule p-2">
                    <p className="tag text-ink-soft">ASK NEXT</p>
                    <p className="serif mt-1">{c.nudge}</p>
                    <button type="button" className="btn-ghost mt-1" onClick={() => copy(`nudge-${c.id}`, c.nudge!)}>{done === `nudge-${c.id}` ? "Copied" : "Copy this question"}</button>
                  </div>
                )}
                {(c.kind === "new" || c.kind === "changes") && <ScopeImpact c={c} />}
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
