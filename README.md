<div align="center">

# BriefReady

**Turn a vague client request into an honest brief.**

Paste a client message. Every point comes back marked **Confirmed**, **Unclear** or **Missing**, quoted from the client's own words, with an editable brief, a deliverables checklist and the questions to send back.

[![CI](https://github.com/anirudhu-ui/BriefREADY/actions/workflows/ci.yml/badge.svg)](https://github.com/anirudhu-ui/BriefREADY/actions/workflows/ci.yml)
![Last commit](https://img.shields.io/github/last-commit/anirudhu-ui/BriefREADY?color=0e5a5a)
![Repo size](https://img.shields.io/github/repo-size/anirudhu-ui/BriefREADY?color=0e5a5a)
![Top language](https://img.shields.io/github/languages/top/anirudhu-ui/BriefREADY?color=3178c6)
![Stars](https://img.shields.io/github/stars/anirudhu-ui/BriefREADY?style=flat&color=f1c40f)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-149eca?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-0f172a?style=for-the-badge&logo=tailwindcss&logoColor=38bdf8)
![Vitest](https://img.shields.io/badge/Vitest-6e9f18?style=for-the-badge&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2ead33?style=for-the-badge&logo=playwright&logoColor=white)
![Groq](https://img.shields.io/badge/Groq-f55036?style=for-the-badge)
![Gemini](https://img.shields.io/badge/Gemini-4285f4?style=for-the-badge&logo=googlegemini&logoColor=white)

![Evidence Lock](https://img.shields.io/badge/Evidence_Lock-no_invented_facts-0e5a5a?style=flat-square)
![Basic mode](https://img.shields.io/badge/Works_without_AI-Basic_mode-8a5200?style=flat-square)
![Accessibility](https://img.shields.io/badge/Contrast-WCAG_AA-1f6b3a?style=flat-square)
![Stateless](https://img.shields.io/badge/Data-nothing_stored-a63a22?style=flat-square)

> *No assumption is ever presented as a fact.*

</div>

<!-- Live demo: add the deployed URL here -->

---

## The problem

Freelancers and small teams get requests like *"modern website, quickly, around 20k"*. Pages, content, deadline, budget and the definition of done all get guessed. Client and builder then expect different things, which means rework and disputes.

## What BriefReady does

1. **Paste** the request (WhatsApp, email or a voice-note transcript), or load the built-in sample.
2. **Review** the original text with highlights. Each point is labelled and linked to a card on the review board. Click either one to jump to the other.
3. **Edit** the generated brief and deliverables checklist. Only Confirmed points are written as facts; everything else reads "To be confirmed".
4. **Send back** at most 7 plain-language, prioritised questions, copied in one click.

| Label | Meaning |
|---|---|
| **Confirmed** | The client said it clearly. Quoted word for word. |
| **Unclear** | The client said something vague, hedged or approximate ("modern", "ASAP", "around 20k"). |
| **Missing** | The client never mentioned it. BriefReady asks. |

## How it stays honest: the Evidence Lock

The language model may *propose* points, but deterministic code decides what the user sees.

```mermaid
flowchart TD
    A["POST /api/analyze"] --> B["Validate, rate-limit, mask emails and phone numbers"]
    B --> C["Rule scan: sentences, dates, durations, money, vague terms"]
    B --> D["LLM adapter: Groq, then Gemini fallback, Zod-validated, 1 retry"]
    C --> E["Candidates"]
    D --> E
    E --> F["Verifier gates A to E"]
    F --> G["Items, brief, checklist, max 7 questions"]
```

| Gate | Rule |
|---|---|
| **A** | A quote must exist in the original text. Otherwise it is snapped to the nearest match or dropped. |
| **B** | Vague, hedged, approximate, relative or unit-less statements are demoted to Unclear. A hedge in the same clause also demotes a point that looks firm on its own ("maybe 20k to 30k", "not sure if we need iOS", "just a rough idea of 40k"). |
| **C** | Missing items are slot-filled from a per-project-type checklist, never imagined by the model. |
| **D** | A label must share a word with its quote. |
| **E** | The brief is built from Confirmed items only. |

The model can only propose `confirmed` or `unclear` items with an exact quote, and the UI always shows the **original** substring, never the model's copy. If no API keys are set, or the AI fails, the same pipeline runs on rules alone (**Basic mode**) and shows a banner.

## Round 3 features

- **Client follow-up check.** Paste the client's reply (or any later message). Points it settles flip to Confirmed with the client's own sentence as evidence and show what they were before. A different value for a confirmed point is flagged **Changes a confirmed point**; something added to a list (pages, features, platforms) is flagged **New request**; a reply that is still vague is flagged too. Nothing is applied without your click, and the reply is shown highlighted beside the original.
- **Contradiction detection.** Two different values for one point in a single request ("budget ₹5,000 … can pay ₹8,000", "600 words … 800 words") make the point Unclear, show both quotes, and ask which one stands. The same amount written two ways ("₹50,000" and "50k") is not a conflict.
- **Client answer form.** One click turns your open questions into a link. The client opens it on their phone, answers in plain boxes and sends the answers back (copy or WhatsApp). Paste that reply into **Client replied?** and the points flip to Confirmed. The questions travel in the URL fragment, so nothing is sent to or stored on a server, and the link carries only the questions, never the client's original message.
- **Exports.** Copy for WhatsApp, download as Markdown, or print / save as PDF (print styles show only the brief and questions).

## Final-round features

- **Voice notes.** Upload a voice note (WhatsApp `.opus`/`.ogg`, MP3, M4A, MP4, WAV, WEBM, FLAC; up to 4 MB) on the start screen or under *Client replied?*. It is transcribed with Groq Whisper (`GROQ_TRANSCRIBE_MODEL`) and the transcript lands in the text box, where you can fix misheard words before analysing. Audio is never stored or logged. Speech cannot be masked, so it goes to the speech provider as recorded.
- **Hindi and Telugu mixed with English.** Requests in native or Latin script are accepted. The AI prompt keeps every quote in the client's own words; Hindi and Telugu hedges and vague words (for example *pata nahi*, *jaldi se jaldi*, *konchem*, *తెలియదు*) are flagged Unclear; Hindi and Telugu unit words (*hazaar*, *lakh*, *din*, *పేజీ*) count as units so amounts are not wrongly called unit-less. Basic mode reads English well and shows a warning for Hindi or Telugu text.
- **Brief language.** Switch the brief and questions to English, Hindi or Telugu. The AI translates; the client's original words always stay beside each translation. A translation that changes a number or adds a link is dropped and the original is shown. Personal identifiers are masked before translating.
- **Short replies.** In *Client replied?* number each line to match the questions (`1. 15 March`). A bare `yes`, `no` or `the second one` cannot be matched safely, so you pick which question it answers. Nothing is guessed.
- **Reply nudges.** When a reply is still vague (`ASAP`), the card offers a sharper question to copy and send.
- **Scope-change note.** A *New request* or *Changes a confirmed point* card has a Scope impact panel: type your hours and rate (a rule of thumb is shown as a starting point only) and copy a change note that is marked as an estimate, not a quote.
- **Brief history.** Every time you apply something from a reply, a version is saved in the session. *Brief history* compares any two versions, or a version with the current brief, and copies the changes.
- **Approval link.** Freezes the brief into a read-only link for the client (`/approve`). The brief lives in the URL fragment, so nothing is sent to or stored on a server. The client types a name and gets an approval text with a version fingerprint that both sides can compare.
- **My checklist template.** Save the checklist items you add or remove as your own starting point for each of the seven project types. Stored in your browser only, and only when you click Save.
- **Wider vague-word lists.** English, Hindi and Telugu hedges and vague terms were widened (`look good`, `reasonable`, `next week`, `the usual stuff`, ...).

## Features

- Seven checklist packs: Website, App, Logo/branding, Video/graphics, Content/writing, Automation/data, and a Generic fallback.
- A vague-term lexicon that explains *why* a phrase is vague and *what to ask* about it.
- Inline editing and label overrides, marked "edited by you".
- Live readiness counter ("5 of 16 decisions confirmed").
- Light and dark themes, both checked for WCAG AA contrast.
- Keyboard navigation, a live region for results, and status shown by text and icon as well as colour.
- Stateless: no accounts, no database, request text is never stored or logged.

## Getting started

**Requirements:** Node.js 20 or newer.

```bash
git clone https://github.com/anirudhu-ui/BriefREADY.git
cd BriefREADY
npm install --legacy-peer-deps
cp .env.example .env.local     # optional: leave keys empty for Basic mode
npm run dev                    # http://localhost:3000
```

On Windows PowerShell, use `Copy-Item .env.example .env.local`.

### Environment variables

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY`, `GROQ_MODEL` | Primary LLM. The provider is skipped unless both are set. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Fallback LLM. Set the model to the current Flash id from the Gemini console. |
| `LLM_TIMEOUT_MS` | Per-call timeout (default `8000`). The total budget across retries is twice this. |
| `NEXT_PUBLIC_MAX_INPUT_CHARS` | Input limit (default `4000`). |
| `RATE_LIMIT_PER_MIN` | Per-IP requests per minute (default `20`, in memory). |

No model id is hard-coded. Check ids in each provider's console before deploying.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build, type-check included |
| `npm test` | Vitest: offsets, scanner, verifier gates, slot-fill, brief renderer, golden set, contradictions, follow-up check, exports, client form link |
| `npm run test:e2e` | Playwright: paste sample, analyse, edit label, copy brief and questions |
| `npm run eval:adaption` | Runs the 58 Adaption requests: pack detection and hard rules; writes `tests/golden/adaption-results.md` |
| `npm run review:sheet` | Writes `tests/golden/review-sheet.csv`: every slot of the 58 Adaption requests with the engine's label and a `your_status` column (the committed copy is filled with AI labels; a person can overwrite them) |
| `npm run review:score` | Reads the filled sheet and reports slot agreement against human labels; writes `tests/golden/adaption-labels.json` |
| `npm run benchmark` | Golden-set metrics in Basic mode (add `-- --ai` for AI mode); writes `benchmark-results.md` |
| `npm run check:palette` | WCAG AA contrast for both themes, plus a hue ban (no 250 to 340 degrees) |
| `npm run lint` | ESLint |

## Project structure

```
app/                  Next.js app router: page, layout, /api/analyze, /api/transcribe, /api/translate, /reply client form, /approve approval page
components/           HighlightedText, ReviewBoard, ItemCard, BriefPane, Status
lib/engine/           Pure TypeScript pipeline, shared by server and client
  scan.ts             Sentence offsets, dates, money, vague-term rules
  llm.ts              Groq and Gemini adapters (Zod-validated)
  verifier.ts         Evidence Lock gates A to E
  orchestrator.ts     Ties the scan, LLM and verifier together
  derive.ts, edit.ts  Brief, checklist and question rendering; inline edits
  followup.ts         Client reply vs brief: answers, changes, new requests, vague
  shortreply.ts       Numbered and one-word replies ("1. 15 March", "yes", "the second one")
  versions.ts         Brief history and diff
  scope.ts            Rule-of-thumb hours and the change note
  translate.ts        Brief translation with number and link checks
lib/snapshot.ts       Approval link payload and fingerprint
lib/templates.ts      Saved checklist templates (browser only)
data/                 Checklist packs (7) and the vague-term lexicon
tests/                Unit, golden-set and Playwright e2e tests
scripts/              Benchmark, palette check, smoke test
docs/                 PRD, TRD, design notes
```

## Performance

- **Small client bundle:** 193 KB of JavaScript gzipped across all routes (measured from the production build). Date parsing with `chrono-node` runs only on the server; the browser uses a small day-and-month comparer, which removed about 64 KB gzipped from the client.
- **Static pages:** the main page and the client form are prerendered; only `/api/analyze` runs on demand.
- **Basic mode is instant:** with no API keys the whole analysis is rule-based and returns in milliseconds. AI mode adds one model call with an 8 s timeout and a fallback provider.
- **Lean assets:** self-hosted variable fonts (no third-party font requests), no images, no analytics, no client-side state libraries.

## Quality and evaluation

The golden set in `tests/golden/` is **synthetic**: written by the team for testing, not real client messages. The golden test runs every request through the pipeline in Basic mode and fails if any displayed quote is not a substring of the original, or if a Confirmed item still contains a vague word.

Latest benchmark (Basic mode, rules only, 12 synthetic records):

| Split | Grounding rate | Slot agreement | Unclear recall | False-confirms |
|---|---|---|---|---|
| tune | 100% (39/39) | 96% (52/54) | 91% (10/11) | 1 |
| holdout | 100% (23/23) | 74% (20/27) | 75% (6/8) | 0 |
| all | 100% (62/62) | 89% (72/81) | 84% (16/19) | 1 |

The vague-word lists were widened in the final round using the misses on these 12 records, **including the holdout**, so the holdout is no longer blind and these numbers flatter the engine. Before that change the figures were 81% slot agreement and 53% Unclear recall (63% and 38% on the holdout).

Expected labels are an AI draft and have not yet been human-reviewed. Treat slot agreement and recall as indicative. Details are in [`benchmark-results.md`](benchmark-results.md).

## Golden set and Adaption test data

### Golden-set rules

Each record in `tests/golden/golden.json` (12, hand-built) and `tests/golden/adaption-golden.json` (58, generated with Adaption) has an id, a `synthetic` flag, a project type, the request text and a `tune` or `holdout` split. The hand-built records also carry an expected label for every checklist slot. `npm test` (`golden.test.ts`) runs all 70 requests through the pipeline in Basic mode and enforces these rules:

1. The set has at least 70 records, covers all 7 project types, and every record is marked synthetic.
2. Every displayed quote is a substring of the original request (after normalisation), and its span slices back to exactly that quote.
3. Missing items never carry a quote.
4. A Confirmed item never contains a vague word from the lexicon.
5. No result produces more than 7 questions.

`npm run benchmark` scores the 12 hand-built records against their expected labels (table above). `npm run eval:adaption` runs the 58 Adaption records and reports pack detection and rule violations.

### How Adaption was used

Adaption generated **synthetic client requests only**. It is never part of the analysis pipeline.

- **Pilot (10 rows):** `tests/golden/adaption-pilot.json`. Review found copied examples across rows (5 of 10 repeated the same "3 pages, actually 5" pattern), only 3 project types, and one mislabelled row. That is why the pilot is not used as ground truth.
- **Second batch (launched 10 Dec 2026):** one Adaption job per project type, 58 rows in total, matching the seven checklist packs. The pipeline reads the client message from the adapted `enhanced_prompt` field, and the job's project type is the label.

| Project type | Rows |
|---|---|
| Website | 14 |
| App | 10 |
| Branding | 8 |
| Video | 8 |
| Content | 8 |
| Automation | 6 |
| Generic | 4 |

Job ids and notes are in [`tests/golden/adaption-jobs.md`](tests/golden/adaption-jobs.md).

### What the Adaption data changed in the engine

The first run of the 58 requests, with no changes to the engine, showed that the hard rules held (0 violations) but that the checklist pack was wrong for 18 of 58 requests (69% correct overall). Reading the Confirmed points on the 42 tune requests found 14 that should not have been Confirmed. Fixes:

| Problem found | Fix |
|---|---|
| "Maybe 20k to 30k", "not sure if we need iOS" or "rough idea of 40k" confirmed because the quote alone looked firm | Gate B2: hedges and "undecided" phrases in the same clause now demote the point |
| "Let me know if you can handle the content writing" read as the client supplying content | A quote phrased as a question to the freelancer is no longer Confirmed |
| "5-10 posts" read as a budget; "one thumbnail a week" and "like the one from last month" read as deadlines; "payment schedule" read as a payments feature; "a short brief" read as a Shorts format | Scanner and pack patterns tightened |
| "Website copy" classed as a website job, "newsletters" not matching "newsletter", "I will send the logo" classed as branding | Pack detection now weights deliverable words, accepts plurals, lets a longer phrase beat the words inside it, and ignores material the client will supply |
| Style words such as "fancy", "vibe", "luxe", "warm", "punchy" and "some help with" passed as specific | Added to the vague-term lexicon |

| Split | Pack detection before | Pack detection now | Rule violations |
|---|---|---|---|
| tune (42) | 71% (30/42) | 100% (42/42) | 0 |
| holdout (16) | 63% (10/16) | 81% (13/16) | 0 |
| all (58) | 69% (40/58) | 95% (55/58) | 0 |

`tests/unit/round3-prep.test.ts` locks each fix in with a regression test, and all 12 original records detect the right pack (12/12).

**Caveats.** The 14 wrong confirmations were found by reading the output, so they are an AI-assisted audit, not a human-labelled benchmark. The holdout is not strictly blind: its raw text was visible while the rules were being fixed, so the holdout number is indicative only. These records have no expected slot labels yet, so slot agreement and Unclear recall are still measured on the 12 hand-built records. Human labels for the 58 are the next step.

## Privacy and security

**Privacy**
- Emails, phone numbers, Aadhaar and card numbers, UPI ids, PAN numbers and URL query strings are masked, length-preserving, before any AI call, and the interface says that text is processed by an AI service.
- Nothing is stored: no database, no accounts, no logging of request text (logs hold only mode and timing). The client answer form keeps questions in the URL fragment, which browsers never send to a server.

**Hardening** (covered by `tests/unit/security.test.ts` and a live probe of the production build)
- `/api/analyze` accepts only JSON from our own origin (cross-site requests get 403), refuses bodies over 64 KB before parsing (413), caps input at 4,000 characters, and validates the optional `pack` against a fixed list.
- Rate limiting per client and one global cap to bound model spend. The client address comes from platform headers (`x-vercel-forwarded-for`, `x-real-ip`) or the last `X-Forwarded-For` entry, never the first, which a client can forge. The limiter is in memory and per instance; for sustained abuse add a platform firewall rule.
- Security headers on every route: a production Content-Security-Policy (`default-src 'self'`, no framing, no third-party origins), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, HSTS and `Cross-Origin-Opener-Policy`. `X-Powered-By` is off.
- **Prompt injection** (tested in `tests/unit/injection.test.ts` against a simulated compromised model): pasted text is sent only as delimited data, and the delimiter characters inside it are neutralised so it cannot close the block. The model has no tools and no access to keys; keys travel only in the auth header, the endpoint, model and parameters are fixed, and output is capped at 2,000 tokens. Model output is schema-only; every quote must exist in the original text; the model can never emit "Missing"; and model-written labels and reasons are shown only if they are plain words about the client's own quote, so a hijacked model cannot put links or instructions on screen. All text is rendered through React (no `innerHTML`, no `eval`).
- Share links are decoded defensively (size, version and field limits; malformed links show a plain error), and the client form warns people never to type passwords, one-time codes or card details.
- API keys are server-only environment variables; `.env*` files are git-ignored.
- `npm audit` reports 0 known vulnerabilities in production dependencies, and adversarial 4,000-character inputs run in under 200 ms (no regex denial of service).

## Roadmap

- **Scope-change pricing:** estimate what a flagged new request adds to time and cost.
- **LLM-assisted follow-ups:** the reply check already uses the AI extractor when keys are set; broaden it to answers that never restate the question.
- **Accessibility pass:** screen-reader run-through of the new follow-up panel.
- **Human labels for the Adaption data:** label expected slot statuses for the 58 requests, so slot agreement, Unclear recall and false-confirms are measured on 70 records instead of 12.
- **Self-corrections as contradictions:** several Adaption requests change their own answer ("500 words. Actually, make it 700"); they are natural test cases for contradiction detection.

See [`docs/PRD.md`](docs/PRD.md) for the full requirements and [`docs/TRD.md`](docs/TRD.md) for the technical design.

## Known limitations

- Gate A proves a quote exists, not that the model understood it. Every Confirmed point is shown beside its quote and is editable.
- English only, one request per run. The follow-up check matches a reply to points by wording, so a bare "yes" or "the second one" is not understood.
- Rate limiting is in memory and resets per serverless instance; behind no proxy at all, forwarded headers can be forged.
- Basic mode has narrower recall than AI mode; slots it cannot match show as Missing. On the 42 Adaption tune requests it marks 425 of 648 checklist slots Missing, which is why it always fills the 7-question cap.
- Highlights that overlap another highlight are not drawn; their card still appears on the board.
- Playwright e2e, a keyboard run-through and the 375 px layout still need a manual check in a real browser before each release.

## AI, library and model disclosure

- **Models:** Groq (model id via env, e.g. `openai/gpt-oss-120b`) as primary, Google Gemini Flash as fallback.
- **Libraries:** Next.js, React, Tailwind CSS, Zod, chrono-node, Vitest, Playwright, Fontsource (Instrument Sans, Newsreader, JetBrains Mono).
- **AI-assisted development:** Claude was used for planning and writing code.
- **Test data:** golden-set requests are synthetic. Adaption was used only to generate synthetic test data (see [How Adaption was used](#how-adaption-was-used)), never in the analysis pipeline.

## Team

**Team AGU**: Anirudh Upadhyay and Amathul Lubna.
Built for *We Code Coders: TryHackingMe*, Round 2 "The Build".

## Voice notes and mixed languages

- **Voice note to brief:** upload a recording (OGG, OPUS, MP3, M4A, MP4, WAV, WEBM, FLAC, up to 4 MB). The transcript fills the request box; check it, then analyse. Needs `GROQ_API_KEY` and `GROQ_TRANSCRIBE_MODEL` (for example `whisper-large-v3`). Audio is sent to Groq unmasked.
- **Mixed Telugu/Hindi-English:** paste as is. Quotes stay in the client's own words. Press **Translate brief** for English, Hindi or Telugu. Needs a Groq or Gemini key; Basic mode reads English only. Exports stay untranslated (use **Copy translation**).

### Adaption requests

58 synthetic requests generated with Adaption Labs (7 project types) run through the same hard rules: pack detection 55/58 (95%), 0 rule violations.

`tests/golden/review-sheet.csv` lists every checklist slot of those requests (776 rows) with the engine's label and a `your_status` column. **That column was filled by an AI (Claude) from the request text, not by a person, and the labeller had seen the engine's output earlier, so it is not blind. Treat it as a second AI opinion until a person checks it.** `npm run review:score` compares the engine (Basic mode) with those labels:

| Split | Labelled slots | Slot agreement | Unclear recall | False-confirms |
|---|---|---|---|---|
| tune | 560 | 76% (423/560) | 56% (76/135) | 3 |
| holdout | 216 | 76% (164/216) | 49% (21/43) | 4 |
| all | 776 | 76% (587/776) | 54% (97/178) | 7 |

Of the 189 disagreements, 165 are slots the engine calls Missing that the labels call stated or vague, so Basic mode under-detects more than it over-claims. The 7 false confirmations are: "WhatsApp" read as an integration (2), "reel" read as the format (2), "daily" with an undecided schedule, "no script yet" read as a script, and a whole sentence read as a feature. To replace the AI labels with human ones, edit the `your_status` column and re-run the scorer.

## Known limits

- Gate A proves a quote exists in the original, not that the model understood it.
- Basic mode has narrower recall and reads English best. AI mode has not been benchmarked.
- Expected labels in the golden set, and the labels in the Adaption review sheet, are AI-written. No person has checked them yet.
- Voice notes use one speech provider (Groq); there is no fallback. Translations are AI-written: numbers and links are checked, meaning is not.
- Short-reply matching asks you to choose which question a bare "yes" answers. Free-text replies are matched by wording.
- Scope-change hours are a rule of thumb you must replace with your own estimate.
- Saved templates and brief history live in the browser session only; clearing site data removes templates.
- The rate limiter is in memory and per server instance. English is the app's own interface language.
- A manual keyboard, screen-reader and 375 px pass is still to be done: see [`docs/ACCESSIBILITY-CHECKLIST.md`](docs/ACCESSIBILITY-CHECKLIST.md).
