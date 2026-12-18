"use client";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { AnalyzeResponse, Change, ChecklistEntry, Item, PickChoice, ShortPick, Status } from "@/lib/engine";
import { briefToMarkdown, briefToText, briefToWhatsApp, buildView, questionsToText } from "@/lib/engine/derive";
import { applyAll, applyChange, compareFollowUp } from "@/lib/engine/followup";
import { choiceToChange, resolveShortReply } from "@/lib/engine/shortreply";
import type { BriefVersion } from "@/lib/engine/versions";
import { changeStatus, setValue } from "@/lib/engine/edit";
import { LEXICON, PACKS } from "@/data";
import { MAX_INPUT_CHARS } from "@/lib/config";
import { SAMPLE_REQUEST } from "@/lib/sample";
import { HighlightedText } from "@/components/HighlightedText";
import { ReviewBoard } from "@/components/ReviewBoard";
import { BriefEditor, ChecklistEditor, QuestionList, ReadinessBar } from "@/components/BriefPane";
import { ExportDialog } from "@/components/ExportDialog";
import { ParticleGlobe } from "@/components/ParticleGlobe";
import { StoryStrip } from "@/components/StoryStrip";
import { FollowUp } from "@/components/FollowUp";
import { VoiceNote } from "@/components/VoiceNote";
import { VersionHistory } from "@/components/VersionHistory";
import { ApprovalLink } from "@/components/ApprovalLink";
import { TemplateBar } from "@/components/TemplateBar";
import { forgetTemplate, loadTemplates, saveTemplate } from "@/lib/templates";
import { TranslatedBrief } from "@/components/TranslatedBrief";
import { encodeShare } from "@/lib/share";
import { StatusIcon, tagOf } from "@/components/Status";

type Phase = "input" | "loading" | "result";
type Tab = "review" | "brief" | "questions";

const ERRORS: Record<string, string> = {
  rate_limited: "Too many requests, try again in a minute.",
  too_long: `That is longer than ${MAX_INPUT_CHARS.toLocaleString()} characters. Shorten it and try again.`,
  empty: "Paste a request first.",
};

export default function Home() {
  const [phase, setPhase] = useState<Phase>("input");
  const [text, setText] = useState("");
  const [analysed, setAnalysed] = useState(""); // the exact text the offsets refer to
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyzeResponse | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("review");
  const [origOpen, setOrigOpen] = useState(true);
  const [announce, setAnnounce] = useState("");
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [extras, setExtras] = useState<ChecklistEntry[]>([]);
  const [dark, setDark] = useState<boolean | null>(null); // null = follow the system
  const [reply, setReply] = useState("");
  const [replyAll, setReplyAll] = useState(""); // every reply checked so far; offsets of reply-sourced points point into this
  const [changes, setChanges] = useState<Change[] | null>(null);
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [pick, setPick] = useState<ShortPick | null>(null);
  const [unmatched, setUnmatched] = useState<number[]>([]);
  const [versions, setVersions] = useState<BriefVersion[]>([]);
  const [tplTick, setTplTick] = useState(0);
  const [tplMsg, setTplMsg] = useState("");

  useEffect(() => {
    if (dark !== null) document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (phase === "result") document.getElementById("orig-h")?.focus();
  }, [phase]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pack = useMemo(() => PACKS.find((p) => p.id === data?.pack) ?? PACKS[PACKS.length - 1], [data]);
  const view = useMemo(() => buildView(items, pack), [items, pack]);
  const tags = useMemo(() => new Map(items.map((it, i) => [it.id, tagOf(i, it.status)])), [items]);
  const template = useMemo(() => loadTemplates()[pack.id], [pack.id, tplTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const checklist = useMemo(() => [...view.checklist.filter((c) => !removed.has(c.id)), ...extras], [view.checklist, removed, extras]);

  const analyse = useCallback(async (input: string) => {
    if (!input.trim()) return setError(ERRORS.empty);
    if (input.length > MAX_INPUT_CHARS) return setError(ERRORS.too_long);
    setError(null);
    setPhase("loading");
    setAnnounce("Analysing");
    try {
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: input }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(ERRORS[body.error as string] ?? "Something went wrong on our side. Your text is kept: try again.");
        setPhase("input");
        setAnnounce("Analysis failed");
        return;
      }
      const r = body as AnalyzeResponse;
      setData(r);
      setItems(r.items);
      setVersions([{ id: "v0", label: "First analysis", rows: buildView(r.items, PACKS.find((p) => p.id === r.pack) ?? PACKS[PACKS.length - 1]).brief }]);
      setPick(null);
      setUnmatched([]);
      setTplMsg("");
      setAnalysed(input);
      setSelected(null);
      setRemoved(new Set());
      setChecked(new Set());
      setExtras([]);
      setReply("");
      setReplyAll("");
      setChanges(null);
      setReplyError(null);
      setTab("review");
      setPhase("result");
      const c = (s: Status) => r.items.filter((i) => i.status === s).length;
      setAnnounce(`Analysis complete: ${c("confirmed")} confirmed, ${c("unclear")} unclear, ${c("missing")} missing.`);
    } catch {
      setError("Could not reach the server. Your text is kept: check your connection and try again.");
      setPhase("input");
    }
  }, []);

  const select = useCallback((id: string) => {
    setSelected(id);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const opts: ScrollIntoViewOptions = { block: "nearest", behavior: reduce ? "auto" : "smooth" };
    document.getElementById(`card-${id}`)?.scrollIntoView(opts);
    document.getElementById(`mark-${id}`)?.scrollIntoView(opts);
  }, []);

  const onBriefEdit = (slot: string, v: string) => {
    const it = items.find((i) => i.slot === slot);
    if (it) setItems((cur) => setValue(cur, it.id, v));
  };

  const snap = (label: string, next: Item[]) => setVersions((v) => [...v, { id: `v${v.length}`, label, rows: buildView(next, pack).brief }]);
  const checkReply = async () => {
    if (!reply.trim() || !data) return;
    if (reply.length > MAX_INPUT_CHARS) return setReplyError(ERRORS.too_long);
    setReplyBusy(true);
    setReplyError(null);
    setPick(null);
    setUnmatched([]);
    // keep earlier replies in the text so earlier highlights stay valid; shift this reply's offsets past them
    const prefix = replyAll ? `${replyAll}\n\n` : "";
    const off = Array.from(prefix).length;
    const shift = (s: [number, number]): [number, number] => [s[0] + off, s[1] + off];
    try {
      // short replies ("1. 15 March", "yes", "the second one") are matched against the questions first
      const sr = resolveShortReply(reply, view.questions, items, LEXICON);
      const shortChanges = sr.changes.map((c) => ({ ...c, span: shift(c.span) }));
      const numberedOnly = reply.split(/\n/).every((l) => !l.trim() || /^\s*(?:q(?:uestion)?\s*)?\d{1,2}\s*[.):\-–]/i.test(l));
      let found: Change[] = shortChanges;
      if (sr.pick || (shortChanges.length && numberedOnly)) {
        if (sr.pick) setPick({ ...sr.pick, span: shift(sr.pick.span) });
      } else {
        const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: reply, pack: data.pack }) });
        const body = await res.json().catch(() => ({}));
        if (!res.ok && !shortChanges.length) {
          setReplyError(ERRORS[body.error as string] ?? "Something went wrong on our side. Your reply is kept: try again.");
          return;
        }
        if (res.ok) {
          const r = body as AnalyzeResponse;
          const shifted = r.items.map((it) => ({ ...it, span: it.span && shift(it.span), more: it.more?.map((m) => ({ ...m, span: shift(m.span) })) }));
          const seen = new Set(shortChanges.map((c) => `${c.slot}|${c.quote.toLowerCase()}`));
          found = [...shortChanges, ...compareFollowUp(items, shifted).filter((c) => !seen.has(`${c.slot}|${c.quote.toLowerCase()}`))];
        }
      }
      setUnmatched(sr.unmatched);
      setChanges(found);
      setReplyAll(prefix + reply);
      setReply("");
      setAnnounce(sr.pick ? "Short reply: choose which question it answers." : found.length ? `Reply checked: ${found.length} point${found.length === 1 ? "" : "s"} to review.` : "Reply checked: nothing changes the brief.");
    } catch {
      setReplyError("Could not reach the server. Your reply is kept: check your connection and try again.");
    } finally {
      setReplyBusy(false);
    }
  };
  const applyOne = (c: Change) => {
    const next = applyChange(items, c);
    setItems(next);
    snap(`After reply: ${c.label}`, next);
    setChanges((cs) => (cs ?? []).filter((x) => x.id !== c.id));
    setAnnounce(`${c.label} updated from the client’s reply.`);
  };
  const dismissOne = (c: Change) => setChanges((cs) => (cs ?? []).filter((x) => x.id !== c.id));
  const applyAnswers = () => {
    const a = (changes ?? []).filter((c) => c.kind === "answers");
    const next = applyAll(items, a);
    setItems(next);
    snap(`After reply: ${a.length} answers`, next);
    setChanges((cs) => (cs ?? []).filter((c) => c.kind !== "answers"));
    setAnnounce(`${a.length} points confirmed from the client’s reply.`);
  };
  const applyPick = (choice: PickChoice) => {
    if (!pick) return;
    const c = choiceToChange(pick, choice, items);
    const next = applyChange(items, c);
    setItems(next);
    snap(`After reply: ${c.label}`, next);
    setPick(null);
    setAnnounce(`${c.label} updated from the client’s reply.`);
  };

  const reset = () => {
    setReply("");
    setReplyAll("");
    setChanges(null);
    setPick(null);
    setUnmatched([]);
    setVersions([]);
    setReplyError(null);
    setPhase("input");
    setData(null);
    setItems([]);
    setError(null);
  };

  const showResult = phase !== "input";
  const toggleTheme = () => setDark((d) => !(d ?? window.matchMedia("(prefers-color-scheme: dark)").matches));

  return (
    <div className="min-h-screen pb-20">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:bg-sheet focus:p-2">Skip to content</a>
      <header className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 sm:px-6 print:hidden">
        <div className="flex items-baseline gap-3">
          <span className="serif text-2xl font-semibold tracking-tight">
            BriefReady
          </span>
          <span className="hidden text-sm text-ink-soft sm:inline">a margin-note review of a client request</span>
        </div>
        <div className="flex items-center gap-2">
          {showResult && <button type="button" className="btn-ghost" onClick={reset}>New request</button>}
          <button type="button" className="btn-ghost" onClick={toggleTheme}>Switch theme</button>
        </div>
      </header>

      <div role="status" aria-live="polite" className="sr-only">{announce}</div>

      <main id="main" className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        {!showResult && (
          <section className="mx-auto max-w-3xl" aria-labelledby="paste-h">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 id="paste-h" className="serif text-4xl font-medium leading-tight sm:text-5xl">
                  Paste the request.<br />See what the client actually said.
                </h1>
                <p className="mt-3 text-lg text-ink-soft">No assumption is ever presented as a fact. Every point is quoted word for word or marked to be confirmed.</p>
              </div>
              <ParticleGlobe />
            </div>
            <div className="mt-8 rounded-[4px] border border-rule bg-sheet p-4 shadow-sm">
              <label htmlFor="paste" className="tag block text-ink-soft">Client request</label>
              <textarea
                id="paste"
                className="original mt-1 min-h-48 w-full rounded-[3px] border border-rule bg-paper p-4"
                placeholder="Paste a client's message here: WhatsApp, email, or a voice-note transcript. Telugu-English and Hindi-English mixes are fine."
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-describedby="paste-note paste-count"
              />
              <div className="mt-1 flex justify-between gap-3 text-sm text-ink-soft">
                <p id="paste-note">Emails and phone numbers are masked before analysis. Text is processed by an AI service. Nothing is stored.</p>
                <p id="paste-count" className={`shrink-0 font-mono ${text.length > MAX_INPUT_CHARS ? "st-missing font-semibold" : ""}`}>{text.length.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()}</p>
              </div>
              <VoiceNote onText={(t) => { setText((cur) => (cur.trim() ? `${cur.trimEnd()}\n\n${t}` : t)); setError(null); }} />
              {error && <p role="alert" className="mt-3 border border-dotted border-missing p-3 st-missing">{error}</p>}
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" id="analyse" className="btn" disabled={!text.trim()} onClick={() => analyse(text)}>Analyse request <span aria-hidden="true">→</span></button>
                <button type="button" id="sample" className="btn-ghost" onClick={() => { setText(SAMPLE_REQUEST); setError(null); }}>Try sample</button>
              </div>
            </div>
            <ul className="mt-10 grid gap-4 border-t border-rule pt-6 sm:grid-cols-3" aria-label="How points are marked">
              {(["confirmed", "unclear", "missing"] as Status[]).map((s) => (
                <li key={s} className={`note note-${s}`} style={s === "unclear" ? { borderLeftStyle: "solid" } : undefined}>
                  <span className={`tag inline-flex items-center gap-1 st-${s}`}><StatusIcon status={s} />{s.toUpperCase()}</span>
                  <p className="mt-1 text-sm text-ink-soft">
                    {s === "confirmed" ? "The client said it clearly. Quoted word for word." : s === "unclear" ? "The client said something vague, hedged or approximate." : "The client never mentioned it. We ask."}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {showResult && (
          <div className="settle">
            {data?.mode === "basic" && phase === "result" && (
              <p className="mb-4 border border-rule bg-sheet p-3 text-sm" role="note">
                <span className="tag text-accent">Basic mode </span>AI is unavailable, so this review uses rules only. Results may miss details.
              </p>
            )}
            {data?.mode === "basic" && phase === "result" && /[\u0900-\u097F\u0C00-\u0C7F]/.test(analysed) && (
              <p className="mb-4 border border-rule bg-sheet p-3 text-sm st-missing" role="alert">
                This request has Hindi or Telugu text. Basic mode reads English only, so add an AI key before relying on this review.
              </p>
            )}
            <nav className="mb-4 flex gap-2 min-[1200px]:hidden print:hidden" aria-label="Sections">
              {([["review", "Review", "min-[900px]:hidden"], ["brief", "Brief", ""], ["questions", "Questions", ""]] as [Tab, string, string][]).map(([k, l, c]) => (
                <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`${c} min-h-11 flex-1 rounded-[3px] border px-3 font-semibold ${tab === k ? "border-accent bg-accent text-[var(--on-accent)]" : "border-rule bg-sheet"}`}>{l}</button>
              ))}
            </nav>

            <div className="grid gap-6 min-[900px]:grid-cols-2 min-[1200px]:grid-cols-[1fr_1.1fr_1.2fr]">
              <section aria-labelledby="orig-h" className={`${tab === "review" ? "block" : "hidden"} min-[900px]:block print:hidden`}>
                <div className="flex items-center justify-between">
                  <h2 id="orig-h" tabIndex={-1} className="tag text-ink-soft outline-none focus-visible:outline focus-visible:outline-2">Original request</h2>
                  <button type="button" className="link min-h-11 text-sm min-[900px]:hidden" aria-expanded={origOpen} onClick={() => setOrigOpen((o) => !o)}>{origOpen ? "Collapse" : "Expand"}</button>
                </div>
                <div className={`${origOpen ? "block" : "hidden"} min-[900px]:block note mt-1 max-h-[calc(100vh-8rem)] overflow-auto`}>
                  {phase === "loading" ? <div className="original">{text}</div> : <HighlightedText text={analysed} items={items} tags={tags} selected={selected} onSelect={select} />}
                </div>
                {replyAll && phase === "result" && (
                  <div className="mt-4">
                    <h2 id="reply-h" className="tag text-ink-soft">Client reply</h2>
                    <div className="note mt-1 max-h-72 overflow-auto" aria-labelledby="reply-h">
                      <HighlightedText from="reply" text={replyAll} items={items} tags={tags} selected={selected} onSelect={select} />
                    </div>
                  </div>
                )}
                <div className="hidden min-[900px]:block">
                  <StoryStrip />
                </div>
              </section>

              <div className={`${tab === "review" ? "block" : "hidden"} min-[900px]:block print:hidden`}>
                {phase === "loading" ? <Skeleton /> : (
                  <>
                    {items.every((i) => i.status === "missing") && <p className="mb-3 serif">We couldn’t find specific details. Here are the questions to start with.</p>}
                    <ReviewBoard items={items} tags={tags} selected={selected} onSelect={select} onStatus={(id, s) => setItems((c) => changeStatus(c, id, s))} onValue={(id, v) => setItems((c) => setValue(c, id, v))} />
                  </>
                )}
              </div>

              <div className="flex flex-col gap-8 min-[900px]:col-span-2 min-[1200px]:col-span-1">
                <div className={`${tab === "brief" ? "block" : tab === "review" ? "hidden min-[900px]:block" : "hidden"} min-[1200px]:block print:block`}>
                  {phase === "loading" ? <Skeleton /> : (
                    <>
                      <BriefEditor
                        rows={view.brief}
                        text={briefToText(view.brief, data?.packName ?? "")}
                        onEdit={onBriefEdit}
                        actions={<ExportDialog data={{ packName: data?.packName ?? "", brief: view.brief, checklist: checklist.map((c) => ({ ...c, done: checked.has(c.id) })), questions: view.questions }} />}
                        markdown={briefToMarkdown(view.brief, view.questions, data?.packName ?? "", view.readiness)}
                        whatsapp={briefToWhatsApp(view.brief, view.questions, data?.packName ?? "")}
                      />
                      <TranslatedBrief rows={view.brief} questions={view.questions} />
                      <VersionHistory versions={versions} current={view.brief} />
                      <ApprovalLink packName={data?.packName ?? ""} rows={view.brief} questions={view.questions} origin={origin} />
                      <TemplateBar
                        packName={data?.packName ?? ""}
                        template={template}
                        message={tplMsg}
                        onSave={() => { setTplMsg(saveTemplate(pack.id, { extras: extras.map((e) => e.text), removed: Array.from(removed), savedAt: new Date().toISOString().slice(0, 10) }) ? "Template saved in this browser." : "Could not save: this browser blocks local storage."); setTplTick((t) => t + 1); }}
                        onApply={() => { if (!template) return; setExtras(template.extras.map((t, i) => ({ id: `extra:tpl-${Date.now()}-${i}`, text: t, kind: "deliver" as const }))); setRemoved(new Set(template.removed.filter((id) => view.checklist.some((c) => c.id === id)))); setTplMsg("Template applied."); }}
                        onForget={() => { forgetTemplate(pack.id); setTplTick((t) => t + 1); setTplMsg("Template forgotten."); }}
                      />
                      <ChecklistEditor
                        entries={checklist}
                        checked={checked}
                        onToggle={(id) => setChecked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
                        onRemove={(id) => {
                          if (extras.some((e) => e.id === id)) setExtras((x) => x.filter((e) => e.id !== id));
                          else setRemoved((s) => new Set(s).add(id));
                        }}
                        onAdd={(t) => setExtras((x) => [...x, { id: `extra:${Date.now()}`, text: t, kind: "deliver" }])}
                      />
                    </>
                  )}
                </div>
                <div className={`${tab === "questions" ? "block" : "hidden"} min-[1200px]:block print:block`}>
                  {phase === "loading" ? <Skeleton /> : (
                    <div className="flex flex-col gap-8">
                      <QuestionList
                        questions={view.questions}
                        text={questionsToText(view.questions)}
                        shareUrl={
                          origin && view.questions.length
                            ? `${origin}/reply#${encodeShare({ v: 1, p: data?.packName ?? "", q: view.questions.map((q) => ({ l: items.find((i) => i.id === q.itemId)?.label ?? "", t: q.text })) })}`
                            : undefined
                        }
                      />
                      <FollowUp
                        reply={reply}
                        onReply={setReply}
                        busy={replyBusy}
                        error={replyError}
                        changes={changes}
                        pick={pick}
                        unmatched={unmatched}
                        onPick={applyPick}
                        onDismissPick={() => setPick(null)}
                        limit={MAX_INPUT_CHARS}
                        onCheck={checkReply}
                        onApply={applyOne}
                        onDismiss={dismissOne}
                        onApplyAnswers={applyAnswers}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {phase === "result" && (
        <footer className="fixed inset-x-0 bottom-0 border-t border-rule bg-sheet px-4 py-3 sm:px-6 print:hidden">
          <ReadinessBar r={view.readiness} />
        </footer>
      )}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <p className="serif">Reading your request…</p>
      {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}
    </div>
  );
}
