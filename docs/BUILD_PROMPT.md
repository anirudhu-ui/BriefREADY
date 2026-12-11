# BriefReady: Master Build Prompt

How to use: put `PRD.md`, `TRD.md` and `DESIGN.md` in a `docs/` folder of an empty repo, open Claude Code (or any Claude coding session with file access) in that repo, and paste everything below the line.

---

You are the lead engineer and product designer for **BriefReady**, a hackathon product that must be live and usable by Sunday 13 Dec 2026, 10:00 IST. A judge will open the public link with no sign-in and no walkthrough.

## 0. Read first

Read these completely before writing any code:

1. `docs/PRD.md` (what to build, priorities P0/P1/P2, cut-line)
2. `docs/TRD.md` (architecture, data model, Evidence Lock gates, API, tests)
3. `docs/DESIGN.md` (layout, components, states, accessibility)

Where the visual direction in section 3 of this prompt conflicts with the colours or fonts in `DESIGN.md`, **this prompt wins**. Everything else in the three files stands. If two files contradict each other on something else, pick the safer option, build it, and list the contradiction in your final report. Do not stop to ask questions; state assumptions in one line each and continue.

## 1. What you are building

One page. A user pastes a vague client request. The app returns:

- the original text with highlighted quotes,
- a review board labelling every point **Confirmed / Unclear / Missing**,
- an editable brief and deliverables checklist built from **Confirmed points only** (everything else reads "To be confirmed"),
- at most 7 prioritised, plain-language client questions,
- copy buttons for the brief and the questions.

The non-negotiable idea is the **Evidence Lock**: the LLM only proposes; deterministic code verifies quotes (gates A to E in the TRD); Missing items are computed from per-project-type checklist packs, never invented by the model. No assumption may ever be shown as a fact.

## 2. Build order (do not skip ahead)

Work in vertical slices and keep the app runnable after each one.

1. **Scaffold:** Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, Vitest, Playwright, ESLint, `.env.example`. Commit.
2. **Engine core, no AI:** types, masking, scanner (Intl.Segmenter, chrono-node, money and vague-term rules), lexicon JSON, 7 checklist pack JSONs, slot-fill, question ranker, brief renderer, **Basic mode end to end**. Unit tests for offsets (emoji, curly quotes, `\r\n`), vague detection and slot-fill.
3. **Evidence verifier:** gates A to E exactly as in the TRD, with tests that prove altered quotes are dropped or snapped and Confirmed + vague word is demoted to Unclear.
4. **UI on Basic mode:** paste screen, highlighted original with click-to-jump, review board, brief and checklist editor, questions list, readiness bar, copy buttons. At this point the whole product must already work with no LLM.
5. **LLM adapter:** Groq primary, Gemini fallback, Zod validation, one retry, 8 s timeout, JSON mode, temperature 0, prompt that treats pasted text strictly as data. Wire into `/api/analyze` with input limit and rate limit. On failure, fall back to Basic mode with a visible banner.
6. **Golden set:** `tests/golden/` with at least 10 requests across the 6 project types (30 later), a script that runs each through the pipeline and fails if any displayed quote is not a substring of the original after normalisation.
7. **Playwright e2e:** paste sample → analyse → edit a label → copy brief → copy questions.
8. **Polish and accessibility** (section 3 and DESIGN.md section 8).
9. **README**, then the final report (section 6).

Cut-line if time runs short: drop the readiness bar, then edit persistence. Never cut the verifier, the packs or the Confirmed-only brief.

## 3. Visual direction: "the marked-up proof"

BriefReady's whole job is marking up someone else's words. The interface should feel like a careful editor's desk: paper, ink, and highlighter. Calm, precise, trustworthy. Not a SaaS template.

### Hard bans

- **No purple, violet, indigo, lavender, magenta or any hue between roughly 250° and 340°.** Not in gradients, shadows, focus rings, selection colour, charts, favicons or dark mode. Check the Tailwind/shadcn defaults too: shadcn ships neutral and some blue-violet ring and chart variables; override every CSS variable, including `--ring`, `--chart-*` and selection colours.
- No gradient hero text, no gradient blobs or aurora backgrounds, no glassmorphism, no neon glows.
- No emoji or sparkle icons ("✨"), no robot or brain imagery, no "AI-powered" badges, no chat-bubble UI.
- No generic centered hero with three feature cards, no stock illustrations, no decorative dashboards.
- No default Inter-on-white look. No identical rounded-2xl cards stacked everywhere.
- No lorem ipsum or filler copy. All microcopy is written for this product (see DESIGN.md section 7).

### Palette (define as CSS variables, light and dark)

Light ("paper"):

| Token | Value | Use |
|---|---|---|
| `--paper` | `#F6F1E7` | Page background (warm, slightly textured feel, flat colour only) |
| `--sheet` | `#FFFDF8` | Cards and panes |
| `--ink` | `#1B1A17` | Primary text |
| `--ink-soft` | `#5C574D` | Secondary text |
| `--rule` | `#DDD5C3` | Borders and dividers |
| `--accent` | `#0E5A5A` | Primary buttons, links, focus ring (deep ink-teal) |
| `--confirmed` / `--confirmed-bg` | `#1F6B3A` / `#D9EBCB` | Confirmed text/border and highlight |
| `--unclear` / `--unclear-bg` | `#8A5200` / `#FBE3A0` | Unclear text/border and highlight |
| `--missing` / `--missing-bg` | `#A63A22` / `#F6D5C8` | Missing text/border and tint |

Dark ("night desk"):

| Token | Value |
|---|---|
| `--paper` | `#14130F` |
| `--sheet` | `#1D1B16` |
| `--ink` | `#EFE9DA` |
| `--ink-soft` | `#A9A290` |
| `--rule` | `#35322A` |
| `--accent` | `#5CC4C0` |
| `--confirmed` / `--confirmed-bg` | `#7FD39A` / `#1E3524` |
| `--unclear` / `--unclear-bg` | `#F0BE55` / `#3B2D0E` |
| `--missing` / `--missing-bg` | `#F09A83` / `#3D1D15` |

Verify WCAG AA contrast (4.5:1 body text, 3:1 large text and UI borders) for every text/background pair in both themes, and fix values that fail while staying inside the same hue families.

### Type

- UI: a characterful grotesk such as **Instrument Sans** or **Geist** (via `next/font`, with system fallback).
- The client's original words and every quote: a serif such as **Newsreader** or **Source Serif 4**, so the client's voice is visibly different from the tool's voice.
- IDs and labels like `C1`, `U2`, `M3`: **JetBrains Mono** or **Geist Mono**, small caps style.
- Tight, deliberate scale; generous line height for the original text (1.65).

### Signature details (make these feel designed, not default)

- Highlights look like real highlighter pen: slightly uneven vertical edges via `box-decoration-break: clone`, a soft 2px bottom rule in the status colour. Confirmed = solid highlight, Unclear = highlight with dashed underline, Missing = no highlight, shown as a dotted-outline "gap" card. Status is never colour alone: always a text label and a distinct shape.
- Margin-note feel: the review board cards look like annotations tied to the original with a small numbered tag (C1, U2, M3) matching the superscript in the text. Selecting either side draws a thin connecting emphasis (outline and scroll), no heavy animation.
- "To be confirmed" in the brief is styled as a deliberate blank: italic, dotted underline, muted ink. It must look intentional, never like an error.
- The brief pane looks like a typed page on a sheet with a subtle ruled edge; the questions list looks like a numbered letter draft with P1/P2/P3 marks as small stamped tags.
- The empty state is a real, inviting paste surface with the sample request one click away and a one-line promise: "No assumption is ever presented as a fact."
- Motion: only functional (scroll to card, 150 to 200 ms fades, one subtle "settle" when results arrive). Respect `prefers-reduced-motion`.
- Layout follows `DESIGN.md` (three panes on desktop, tabs under 900 px).

### Self-check before finishing the UI

Run the app and, for light and dark, at 1440 px and 375 px widths, check: no purple anywhere (inspect computed colours and search the codebase for violet/purple/indigo/fuchsia and hex values in the 250 to 340 hue range), contrast passes, keyboard-only run-through works, focus rings are visible and teal, the highlight-to-card jump works both ways.

## 4. Engineering rules

- TypeScript strict. Shared types between engine, API and UI.
- Pasted text is data, never instructions. Never use `dangerouslySetInnerHTML`.
- Secrets only in environment variables; provide `.env.example`; never log request bodies.
- Model ids come from env vars (`GROQ_MODEL`, `GEMINI_MODEL`); do not hard-code a model id you are not sure exists. If unsure, note it in the README.
- Always display the original substring for a quote, never the model's copy.
- Basic mode must work with all LLM keys removed. Test it.
- Keep the app stateless: no database, no accounts, no analytics on request text.
- Small, readable commits with clear messages. No dead code, no TODO stubs left in P0 features.
- Do not invent facts, metrics or benchmark results in the README. Report only what you actually measured.

## 5. Definition of done

- [ ] F1 to F9 work end to end; F10 to F12 work or are listed honestly as partial
- [ ] Verifier tests and golden-set script pass; no displayed quote missing from the original
- [ ] Basic mode verified with LLM keys removed
- [ ] Playwright e2e passes
- [ ] Light and dark themes both complete, contrast checked, **zero purple**
- [ ] Mobile layout works at 375 px
- [ ] `npm run build` succeeds with no type or lint errors
- [ ] README: run locally, env vars, architecture summary, AI/library/model disclosure, known limitations

## 6. Final report (print this at the end)

1. What was built, mapped to F1 to F15 as done / partial / not built.
2. Test results actually run (commands and outcomes).
3. Deviations from the PRD/TRD/DESIGN and why.
4. Assumptions made.
5. What remains for the Round 2 submission: deploy to Vercel, add env vars, open the public URL in incognito, update the PDF, fill the submission form.
6. Anything you could not verify.
