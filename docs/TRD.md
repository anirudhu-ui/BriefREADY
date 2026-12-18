# BriefReady: Technical Requirements Document (TRD)

**Team:** AGU | **Round:** 2 "The Build" | **Version:** 2.0

---

## 1. Architecture overview

```
Browser (Next.js, React, TypeScript, Tailwind, shadcn/ui)
   │  POST { text }
   ▼
Serverless API: app/api/analyze/route.ts   (Vercel)
   │  validate → rate-limit → PII mask
   ▼
Analysis engine: packages/engine  (pure TypeScript, unit-tested)
   ├─ scan        segmenter + entities (Intl.Segmenter, chrono-node, regex)
   ├─ lexicon     vague-term JSON
   ├─ packs       7 checklist packs (JSON)
   ├─ adapter     LLM adapter (Groq primary, Gemini fallback) + Zod
   ├─ verifier    Evidence Lock, gates A to E
   ├─ ranker      question ranker
   └─ renderer    brief renderer (Confirmed only)
   ▼
Response { items[], questions[], brief, readiness, mode }
```

**Stateless by design:** no database, no accounts, request text never stored or logged.

## 2. Repository layout

```
briefready/
├─ apps/web/                 Next.js app (UI + /api/analyze)
│  ├─ app/
│  │  ├─ page.tsx
│  │  └─ api/analyze/route.ts
│  └─ components/            PasteBox, HighlightedText, ReviewBoard, ItemCard,
│                            BriefEditor, ChecklistEditor, QuestionList, ReadinessBar
├─ packages/
│  ├─ engine/
│  │  ├─ src/{scan,adapter,verifier,orchestrator,ranker,renderer,mask,types}.ts
│  │  └─ tests/
│  └─ packs/                 lexicon.json, packs/*.json
├─ tests/{golden,e2e}/
├─ docs/                     PRD.md, TRD.md, DESIGN.md
└─ .github/workflows/ci.yml
```

A monorepo is optional. If time is short, use a single Next.js app with `lib/engine/` and `data/` folders; the module boundaries stay the same.

## 3. Stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js (App Router), React, TypeScript | One codebase for UI and API; shared types; easy Vercel deploy |
| Styling | Tailwind CSS, shadcn/ui (Radix) | Fast, accessible primitives |
| Validation | Zod | LLM output is untrusted input |
| LLM primary | Groq, Llama 3.3 70B | Low latency, JSON mode, temperature 0 |
| LLM fallback | Gemini Flash | Independent provider behind the same adapter interface |
| Sentences | `Intl.Segmenter` plus regex | Exact character offsets, no dependency |
| Dates | `chrono-node` | Deterministic parsing of "next Friday", "in 2 weeks" |
| Tests | Vitest, Playwright | Golden-set regression and end-to-end |
| CI/Deploy | GitHub Actions, Vercel | Preview URLs, no server to run |

Model names and keys come from environment variables so they can be swapped without code changes:

```
GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile
GEMINI_API_KEY=
GEMINI_MODEL=            # set to the current Flash model id
LLM_TIMEOUT_MS=8000
MAX_INPUT_CHARS=4000
```

Check the current model ids in each provider's console before deploying.

## 4. Data model

```ts
export type Status = "confirmed" | "unclear" | "missing";

export interface Item {
  id: string;
  slot: string;                 // "deadline", "pages", "budget", ...
  label: string;                // short human label
  status: Status;
  quote?: string;               // exact phrase; absent for missing
  span?: [number, number];      // code-point offsets in the ORIGINAL text
  reason?: string;              // why unclear
  question?: string;            // plain-language client question
  priority: 1 | 2 | 3;          // 1 blocks the start of work
  source: "rule" | "llm" | "client-reply" | "user";
  edited?: boolean;
}

export interface AnalyzeResponse {
  mode: "ai" | "basic";
  pack: string;                 // detected project type
  items: Item[];
  questions: { itemId: string; text: string; why: string; priority: 1|2|3 }[];
  brief: BriefFields;           // built from confirmed items only
  readiness: { confirmed: number; total: number };
}
```

### LLM output schema (Zod)

The model returns only candidates:

```ts
const Candidate = z.object({
  slot: z.string(),
  label: z.string().max(80),
  status: z.enum(["confirmed", "unclear"]),   // model can never emit "missing"
  quote: z.string().min(1).max(160),
  reason: z.string().max(160).optional(),
});
const LlmOut = z.object({ pack: z.string(), items: z.array(Candidate).max(40) });
```

## 5. API contract

### `POST /api/analyze`

Request: `{ "text": string }`

Behaviour:
1. Reject empty input or input over `MAX_INPUT_CHARS` (HTTP 400).
2. Apply per-IP rate limit (HTTP 429 with a friendly message).
3. Create a length-preserving masked copy (emails, phone numbers) for the model.
4. Run the orchestrator; return `AnalyzeResponse`.

Set `export const maxDuration` on the route so the function is not cut off before the 8 s LLM timeout plus overhead; confirm the limit allowed on your Vercel plan.

Errors never leak provider messages or keys. If both providers fail or return invalid output twice, the response is `mode: "basic"` with rule-only results (HTTP 200).

## 6. Pipeline

1. **Pre-flight:** validate, mask PII (replace with same-length filler so offsets stay valid).
2. **Deterministic scan:** sentence spans, dates and durations (chrono-node), money patterns, responsibility phrases ("I'll send", "you will write"), vague-lexicon hits. Rules produce items with exact spans.
3. **Pack detection:** keyword rules first, LLM only if ambiguous, Generic fallback.
4. **LLM extraction:** prompt with the masked text delimited as data; JSON mode; temperature 0; Zod-validate; one retry on invalid output; fallback provider on timeout or error.
5. **Evidence verifier (Evidence Lock):** gates A to E (below).
6. **Slot-fill:** every required slot of the pack with no surviving item becomes **Missing** (created by code).
7. **Rank and render:** score questions, merge by topic, cap at 7; render brief from Confirmed only.

### Evidence Lock gates

| Gate | Check | On failure |
|---|---|---|
| A Quote | NFC normalise, collapse whitespace, unify quote characters, case-fold; exact substring; else windowed edit-distance match of at least 0.92 snapped to the real span; length 1 to 160 | Item dropped |
| B Status | Vague lexicon hit, hedge ("maybe", "if possible"), approximation ("around", "about"), relative time with no date, number with no unit inside the quote | Confirmed demoted to Unclear with reason |
| C Slots | Required pack slots with no verified item | Created as Missing |
| D Wording | Label shares at least one content token with its quote | Show quote verbatim instead of label |
| E Brief | Renderer accepts only `status === "confirmed"` | Others print "To be confirmed" |

**Offsets:** compute spans on the original text; masking is length-preserving; use code-point offsets, tested against emoji and curly quotes. Always snap model quotes to the real span in the original and display the original substring, never the model's copy.

**Honest limit:** Gate A proves a quote exists, not that the model understood it. Hence every Confirmed point is shown beside its quote, every item is editable, and a human reviews before anything is sent.

### Question ranking

```
score = w_slot × f_status + 0.5 × [vague word present]
f_missing = 1.0, f_unclear = 0.8
w_slot higher for: deadline, budget, scope (pages/features), acceptance
```
Merge questions on the same topic, sort by score, cap at 7, assign P1 to P3.

## 7. Knowledge base (data, not prompt text)

- `lexicon.json`: `{ terms: string[], why: string, question: string }[]` (modern, quickly, simple, cheap, professional, "like Amazon", a few, secure/scalable/fast, and so on).
- `packs/*.json`: `{ id, detectKeywords, slots: { slot, label, priority, question, patterns? }[] }` for Website, App, Logo/branding, Video/graphics, Content/writing, Automation/data, Generic.
  - `patterns`: a match is a firm mention (still passed through the vague/hedge gates). A pattern that starts with `(?cs)` is case-sensitive (used to tell "like Apple" from "like fast").
  - `vaguePatterns`: a match means the client touched the point but left it open ("not sure what pages", "before the monsoon"). A firm match for the same slot always wins; these are slot-specific so they cannot demote unrelated confirmed quotes the way a global lexicon entry would.
  - `stable`: a plain fact (who the client is, what is delivered, who approves); a hedge elsewhere in the clause ("hoping you can…") does not demote it. Words inside the quote itself still do.

## 8. Basic mode (rules only)

Used when the LLM is down, times out twice or returns invalid output twice. Uses scanner hits and pack slots only. Pack slots are matched with regex patterns defined in each pack (for example `deadline` → chrono-node date or duration). Everything not matched is Missing; vague words are Unclear. The UI shows a small banner: "Basic mode: AI unavailable, results are rule-based."

## 9. Security and privacy

- Prompt: system instruction states the pasted text is data; text sits between clear delimiters; output restricted to the schema; anything that does not quote the text is dropped.
- Render all user and model text through React escaping; never `dangerouslySetInnerHTML`.
- No logging of request bodies; log only status codes and timings.
- Secrets only in Vercel environment variables; never in the repo or client bundle.
- Per-IP rate limit (in-memory or Upstash-style store; in-memory is acceptable for the hackathon but note it resets per serverless instance).
- Input size limit.

## 10. Testing

| Test | Tool | Pass condition |
|---|---|---|
| Verifier unit tests | Vitest | Altered quotes dropped or snapped; demotion rules fire |
| Offset tests | Vitest | Correct spans with emoji, curly quotes, `\r\n` |
| Scanner tests | Vitest | Dates, durations, money, vague terms detected |
| Golden set (30 requests, 6 types) | Vitest script | No displayed quote missing from the original |
| Basic-mode test | Vitest | Sample request yields usable output with LLM mocked to fail |
| End-to-end | Playwright | Paste sample → review → edit label → copy brief and questions |
| Incognito link check | Manual | Public URL and repo open without sign-in |

Mark synthetic requests in the golden set as synthetic. The golden set is also the benchmark for Round 3.

## 11. CI and deployment

- GitHub Actions: install, type-check, lint, Vitest, Playwright (on PR).
- Vercel: connect the repo, add env vars, deploy `main`. Verify the production URL in a private window.
- README must include: how to run locally, env vars, architecture summary, AI/library/model disclosure, known limitations.

## 12. Disclosure

List in the README: models used (Groq Llama, Gemini), libraries, UI kit, and AI assistance in planning or coding (Claude; Adaption tools if used for data). The organisers asked for disclosure of libraries, templates and AI use.

## 13. Definition of done for Round 2

- [ ] P0 features F1 to F9 work end to end on the deployed link
- [ ] F10 to F12 work, or are listed honestly as partial
- [ ] Golden set passes with no quote failing the verifier
- [ ] Basic mode verified by disabling the LLM keys
- [ ] CI green; README complete
- [ ] Links verified in incognito
