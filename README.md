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
| **B** | Vague, hedged, approximate, relative or unit-less statements are demoted to Unclear. |
| **C** | Missing items are slot-filled from a per-project-type checklist, never imagined by the model. |
| **D** | A label must share a word with its quote. |
| **E** | The brief is built from Confirmed items only. |

The model can only propose `confirmed` or `unclear` items with an exact quote, and the UI always shows the **original** substring, never the model's copy. If no API keys are set, or the AI fails, the same pipeline runs on rules alone (**Basic mode**) and shows a banner.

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
| `npm test` | Vitest: offsets, scanner, verifier gates, slot-fill, brief renderer, golden set |
| `npm run test:e2e` | Playwright: paste sample, analyse, edit label, copy brief and questions |
| `npm run benchmark` | Golden-set metrics in Basic mode (add `-- --ai` for AI mode); writes `benchmark-results.md` |
| `npm run check:palette` | WCAG AA contrast for both themes, plus a hue ban (no 250 to 340 degrees) |
| `npm run lint` | ESLint |

## Project structure

```
app/                  Next.js app router: page, layout, /api/analyze route
components/           HighlightedText, ReviewBoard, ItemCard, BriefPane, Status
lib/engine/           Pure TypeScript pipeline, shared by server and client
  scan.ts             Sentence offsets, dates, money, vague-term rules
  llm.ts              Groq and Gemini adapters (Zod-validated)
  verifier.ts         Evidence Lock gates A to E
  orchestrator.ts     Ties the scan, LLM and verifier together
  derive.ts, edit.ts  Brief, checklist and question rendering; inline edits
data/                 Checklist packs (7) and the vague-term lexicon
tests/                Unit, golden-set and Playwright e2e tests
scripts/              Benchmark, palette check, smoke test
docs/                 PRD, TRD, design notes
```

## Quality and evaluation

The golden set in `tests/golden/` is **synthetic**: written by the team for testing, not real client messages. The golden test runs every request through the pipeline in Basic mode and fails if any displayed quote is not a substring of the original, or if a Confirmed item still contains a vague word.

Latest benchmark (Basic mode, rules only, 12 synthetic records):

| Split | Grounding rate | Slot agreement | Unclear recall | False-confirms |
|---|---|---|---|---|
| tune | 100% (36/36) | 89% (48/54) | 64% (7/11) | 1 |
| holdout | 100% (21/21) | 67% (18/27) | 38% (3/8) | 0 |
| all | 100% (57/57) | 81% (66/81) | 53% (10/19) | 1 |

Expected labels are an AI draft and have not yet been human-reviewed. Treat slot agreement and recall as indicative. Details are in [`benchmark-results.md`](benchmark-results.md).

## Golden set and Adaption test data

### Golden-set rules

Each record in `tests/golden/golden.json` has an id, a `synthetic` flag, a project type, the request text, the expected label for every checklist slot, and a `tune` or `holdout` split. `npm test` (`golden.test.ts`) runs every record through the pipeline in Basic mode and enforces these rules:

1. The set has at least 10 records, covers at least 6 project types, and every record is marked synthetic.
2. Every displayed quote is a substring of the original request (after normalisation), and its span slices back to exactly that quote.
3. Missing items never carry a quote.
4. A Confirmed item never contains a vague word from the lexicon.
5. No result produces more than 7 questions.

`npm run benchmark` scores the same records against the expected labels: grounding rate, slot agreement, Unclear recall and false-confirms. Rules were tuned only on the `tune` split. The last 4 records are a `holdout` that was never tuned on.

### How Adaption was used

Adaption generated **synthetic client requests only**. It is never part of the analysis pipeline.

- **Pilot (10 rows):** `tests/golden/adaption-pilot.json`. Review found copied examples across rows (5 of 10 repeated the same "3 pages, actually 5" pattern), only 3 project types, and one mislabelled row. That is why the pilot is not used as ground truth.
- **Second batch (launched 10 Dec 2026):** one Adaption job per project type, 58 rows in total, matching the seven checklist packs. The pipeline reads the client message from the adapted `enhanced_prompt` field.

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

**Current status:** the benchmark above runs on the 12 hand-built records only. The seven Adaption exports are kept out of version control for now. In Round 3 they will be human-labelled, added as extra golden records with their own holdout, and run through the same rules and benchmark.

## Privacy and security

- Emails and phone numbers are masked, length-preserving, before any AI call, and the interface says that text is processed by an AI service.
- Pasted text is treated as data, never instructions. Model output is schema-only, and all text is escaped when rendered.
- Input size limit and per-IP rate limit on the API route.
- Nothing is stored: no database, no accounts, no logging of request text.

## Roadmap

- **Answer-Back:** paste the client's reply and merge it into the brief, with the client's quote shown as evidence.
- **Contradiction detection** within a single request.
- **Exports** and a full accessibility pass.
- **Adaption test data:** add the seven per-project-type Adaption datasets (58 rows) to the golden set, human-labelled before they count as ground truth, and re-run the benchmark.

See [`docs/PRD.md`](docs/PRD.md) for the full requirements and [`docs/TRD.md`](docs/TRD.md) for the technical design.

## Known limitations

- Gate A proves a quote exists, not that the model understood it. Every Confirmed point is shown beside its quote and is editable.
- English only, one request per run.
- Rate limiting is in memory and resets per serverless instance.
- Basic mode has narrower recall than AI mode; slots it cannot match show as Missing.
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
