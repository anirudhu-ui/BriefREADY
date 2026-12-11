# BriefReady: Product Requirements Document (PRD)

**Team:** AGU (Anirudh Upadhyay, Amathul Lubna)
**Event:** We Code Coders: TryHackingMe, Round 2 "The Build"
**Window:** Thu 10 Dec 2026, 10:00 IST to Sun 13 Dec 2026, 10:00 IST (strict)
**Version:** 2.0 (builds on the Round 1 plan v1.0)

---

## 1. Summary

BriefReady turns one pasted, vague project request into an honest draft brief. Every point is labelled **Confirmed**, **Unclear** or **Missing**, quoted from the client's own words, and the tool produces an editable brief, a deliverables checklist and a short list of questions to send back.

**Promise:** No assumption is ever presented as a fact.

**Core mechanism (the Evidence Lock):** The language model may *propose* points, but deterministic code decides what is shown. Only verified Confirmed points enter the brief. Missing items are computed from a per-project-type checklist, never imagined by the model.

## 2. Round 2 goal

A judge must be able to open the public link, with no sign-in and no walkthrough, and complete the central workflow:

> paste request → highlighted review (Confirmed / Unclear / Missing) → editable brief + checklist → prioritised client questions → copy

A login screen, settings page or empty dashboard does not count. The central workflow is what is scored.

## 3. Problem and users

Freelancers and small teams receive one-line requests such as "modern website, quickly". Pages, content, deadline, budget and definition of done get guessed. Client and builder expect different results, which leads to rework and disputes.

| User | Priority | Need |
|---|---|---|
| Freelancer (web, app, design, video) | Primary | Know what to ask, fast, in professional wording |
| Student developer / campus team | Primary | Repeatable way to scope work |
| Small agency lead | Secondary | Consistent hand-off briefs |
| Client (non-technical) | Indirect | A few plain-language questions |

## 4. Scope

### In scope for Round 2
Single page app, no accounts, no database, English only, one pasted text request in, brief + checklist + questions out.

### Explicitly out of scope
Accounts, saved history, file upload, integrations (email, WhatsApp, Notion), payments, proposals and pricing, real-time collaboration, languages other than English.

## 5. Functional requirements

Priority: **P0** must ship in Round 2, **P1** should ship in Round 2, **P2** is Round 3.

| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|
| F1 | Single paste box with "Try sample" button; original text always visible beside the review | P0 | Sample loads in one click; original never hidden on desktop |
| F2 | Deterministic scan: sentence offsets, dates, durations, money, responsibilities | P0 | Unit tests pass on tricky strings (emoji, curly quotes, line breaks) |
| F3 | LLM extraction with mandatory exact quotes, schema-validated | P0 | Invalid JSON is rejected and retried once |
| F4 | Evidence verifier: a quote must exist in the original or the item is dropped | P0 | 100% of displayed quotes are substrings (after normalisation) of the original |
| F5 | Three-state labels with quote, reason and highlight linking | P0 | Click item scrolls to phrase and vice versa |
| F6 | Vague-term decoder with "why vague" and "what to ask" | P0 | "modern", "quickly", "around 20k" all flagged Unclear |
| F7 | Project-type checklist packs generate Missing items | P0 | 7 packs; Generic fallback; slot with no evidence becomes Missing |
| F8 | Editable brief and deliverables checklist built from Confirmed only; "To be confirmed" elsewhere | P0 | No Unclear or Missing value ever printed as a fact |
| F9 | Prioritised question list, max 7, jargon-free, one-click copy | P0 | Questions merged by topic, sorted P1 to P3 |
| F10 | Inline editing and label override with "edited by you" marker | P1 | Overrides persist while the page is open |
| F11 | Basic mode: full rules-only analysis if the AI is unavailable | P1 | With LLM disabled, the sample still produces a usable result |
| F12 | Readiness counter ("5 of 16 decisions confirmed") | P1 | Updates live on edit |
| F13 | Answer-Back: merge the client's reply into the brief | P2 (R3) | See section 8 |
| F14 | Contradiction detection | P2 (R3) | See section 8 |
| F15 | Exports and accessibility pass | P2 (R3) | See section 8 |

## 6. Non-functional requirements

- **Trust:** zero invented facts; every Confirmed and Unclear point cites an exact quote.
- **Performance:** analysis returns in 10 s or less at p95; Basic mode in under 1 s.
- **Reliability:** works with the AI down (Basic mode); provider fallback Groq to Gemini.
- **Privacy:** stateless, no login, request text never stored; emails and phone numbers masked before any AI call; visible notice that text is processed by an AI service.
- **Security:** pasted text is data, never instructions; output is schema-only; all text is escaped when rendered; input size limit and per-IP rate limit.
- **Accessibility:** status shown by text label and icon as well as colour; keyboard navigable; live region for results; WCAG 2.1 AA contrast target.
- **Access:** every link opens without sign-in (test in incognito).

## 7. Success metrics (targets, to be measured and reported, not claimed)

| Measure | Target | Method |
|---|---|---|
| Quotes shown that exist in the original | 100% | Automated test on every golden request |
| Slot-label agreement with a human | 85% or more | Golden set of 30 requests |
| Vague terms flagged (recall) | 90% or more | Lexicon-labelled subset |
| Paste to usable brief | 10 s or less (p95) | Timed in browser |
| Works when AI unavailable | Yes | LLM-down drill |

## 8. Round 3 improvements (to name in the Round 2 submission)

The organisers require three **meaningful** additions, not cosmetic or design changes.

1. **I1 Answer-Back loop.** Paste the client's reply; Missing and Unclear items flip to Confirmed, each citing the client's sentence; readiness rises; the question list shrinks.
2. **I2 Contradiction detection plus published benchmark.** Two different values for one slot ("3 pages" then "5 pages") become Unclear with both quotes shown. Publish grounding rate and slot agreement on the golden set.
3. **I3 Scope-creep check (recommended replacement for "exports and accessibility").** Paste a later client message; the tool compares it with the confirmed brief and flags it as "new request" or "changes a confirmed point". Exports (Markdown, WhatsApp/email format, print-to-PDF) and an accessibility pass can ship alongside, but the headline improvement should be functional. The Round 1 plan listed exports and accessibility as I3, which a judge may read as cosmetic.

## 9. Changes from the Round 1 plan (for the submission form)

Fill this in honestly at submission time. Starting points:

- Team is two people, so the four roles are merged between Anirudh and Amathul (see section 11).
- Anything from F1 to F12 that was cut or simplified (list it plainly).
- Any library, model or template added or swapped (for example the fallback model version).
- I3 changed from exports/accessibility to scope-creep check (if you adopt it).
- Disclosure: AI assistance used (Claude; Adaption if used), libraries and models listed in the repo README.

## 10. Round 2 submission checklist

- [ ] Working project link (opens in incognito, no sign-in)
- [ ] Source-code repository link (public, or access set so reviewers can open it)
- [ ] Updated project PDF (v2.0, with Round 2 changes)
- [ ] List of completed features (map to F1 to F12 with done / partial / not done)
- [ ] Technology and implementation details (summarise the TRD)
- [ ] Explanation of changes made to the original plan (section 9)
- [ ] Three major improvements for Round 3 (section 8)
- [ ] Only the team leader (Anirudh) submits, once, using the link posted in the official group
- [ ] Submit well before Sun 13 Dec 10:00 IST; late submissions are not evaluated

## 11. Team and ownership

| Member | Owns |
|---|---|
| Anirudh Upadhyay (lead) | LLM adapter and prompts, evidence verifier, orchestrator and `/api/analyze`, Basic-mode fallback, deployment and rate limiting, README and architecture notes |
| Amathul Lubna | Paste screen, highlighted original with click-to-jump, review board, brief/checklist editor, responsive layout, accessibility, Playwright end-to-end test |
| Shared | Vague-term lexicon, 7 checklist packs, golden set (split 15 requests each), user tests (at least 5), demo video |

Each person reviews at least one of the other's pull requests.

## 12. Three-day plan

| When (IST) | Anirudh | Amathul |
|---|---|---|
| Thu 10 Dec (day 1) | Repo, Next.js scaffold, Zod types, scanner, verifier gates A to E with unit tests | Design tokens, layout shell, paste screen, highlighter component against a mock JSON contract |
| Fri 11 Dec (day 2) | LLM adapter (Groq, Gemini fallback), orchestrator, `/api/analyze`, Basic mode | Review board, brief and checklist editor, questions panel, copy buttons |
| Sat 12 Dec (day 3) | Integration, golden-set run, deploy to Vercel, rate limiting | Polish, keyboard and contrast pass, e2e test, 5 user tests |
| Sun 13 Dec (until 10:00) | Incognito link test, PDF v2.0, submission | Demo capture, final bug fixes |

**Cut-line:** if behind, drop F12 first, then F10 persistence. Never cut F4, F7 or F8; they are the product.

## 13. Risks

| Risk | Mitigation |
|---|---|
| LLM slow or down | 8 s timeout, fallback provider, Basic mode |
| Model alters quotes | Gate A fuzzy-snap or drop; golden-set test fails build on any non-matching quote |
| Offset bugs (emoji, curly quotes) | Normalise once; code-point offsets; dedicated tests |
| Schedule overrun | Strict P0/P1/P2 cut-line; shared JSON contract from day one |
| Prompt injection in pasted text | Text is data; schema-only output; drop-if-not-quoted; HTML escaping |
| Submission link inaccessible | Incognito test of every link before submitting |
