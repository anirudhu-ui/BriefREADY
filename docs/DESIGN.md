# BriefReady: Design Document

**Team:** AGU | **Round:** 2 "The Build" | **Version:** 2.0

---

## 1. Design principles

1. **Honesty is visible.** Gaps are shown, never hidden. "To be confirmed" is a feature, not a failure.
2. **Always show the source.** The client's original text is on screen next to every judgement.
3. **Never colour alone.** Status is conveyed by label, icon shape and colour together.
4. **One screen, one job.** Paste, review, copy. No setup, no sign-in, no settings.
5. **The human decides.** Every label and brief field can be edited; edits are marked.

## 2. Information architecture

Single page with two states:

- **Input state:** large paste box, "Try sample" button, privacy note, Analyse button.
- **Result state:** three panes on desktop; tabs on mobile.

```
┌────────────────────────────────────────────────────────────────┐
│ BriefReady        [Review | Brief | Questions]      (dark mode) │
├───────────────────┬───────────────────────┬────────────────────┤
│ Original request  │ Review board          │ Draft brief        │
│ (highlighted)     │ 5 ✓ · 4 ? · 7 ✕       │ (editable)         │
│                   │ ┌ item cards ───────┐ │ Checklist          │
│ click a highlight │ │ CONFIRMED Pages   │ │ Questions to send  │
│ → jumps to card   │ │ "a menu page"     │ │ [Copy brief]       │
│                   │ └───────────────────┘ │ [Copy questions]   │
├───────────────────┴───────────────────────┴────────────────────┤
│ Readiness: 5 of 16 decisions confirmed ▓▓▓░░░░░░░              │
└────────────────────────────────────────────────────────────────┘
```

On screens under about 900 px, the three panes become tabs: **Review**, **Brief**, **Questions**, with the original text collapsible above the review.

## 3. User flow

1. Land on page → paste text or press **Try sample**.
2. Press **Analyse** → loading state (skeleton cards, "Reading your request…").
3. Result: highlights in the original, cards on the board, brief and questions rendered.
4. Click a card or a highlight to jump between them.
5. Edit a label, note or brief field; the brief and readiness update live.
6. **Copy brief** and **Copy questions** (WhatsApp / email format toggle in Round 3).
7. Optional in Round 3: paste the client's reply (Answer-Back).

## 4. Visual language

### Colour tokens (CSS variables; define light and dark sets)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #FAFAF9 | #0F1115 | Page background |
| `--surface` | #FFFFFF | #171A21 | Cards and panes |
| `--text` | #1C1917 | #ECECEC | Body text |
| `--muted` | #57534E | #A1A1AA | Secondary text |
| `--border` | #E7E5E4 | #2A2F3A | Dividers |
| `--accent` | #2563EB | #60A5FA | Primary buttons, links |
| `--confirmed` | #15803D | #4ADE80 | Confirmed status |
| `--confirmed-bg` | #DCFCE7 | #12301F | Confirmed highlight |
| `--unclear` | #B45309 | #FBBF24 | Unclear status |
| `--unclear-bg` | #FEF3C7 | #3A2A0B | Unclear highlight |
| `--missing` | #B91C1C | #F87171 | Missing status |
| `--missing-bg` | #FEE2E2 | #3A1414 | Missing card tint |

Verify every text and background pair for at least 4.5:1 contrast (WCAG AA) before shipping, particularly the highlight backgrounds.

### Status indicators (shape + text + colour)

| Status | Icon | Label | Card border |
|---|---|---|---|
| Confirmed | ✓ check in a circle | CONFIRMED | Solid, green |
| Unclear | ? in a triangle or diamond | UNCLEAR | Dashed, amber |
| Missing | ✕ or empty dotted circle | MISSING | Dotted, red |

### Typography

- UI and body: Inter (fallback: system-ui, sans-serif).
- Quotes and original text: a serif or mono such as Source Serif / JetBrains Mono, so the client's words look visibly different from the tool's words.
- Scale: 14 px body, 12 px meta, 16 px card titles, 24 px page title. Line height 1.5.

### Spacing and shape

8 px spacing grid, 12 px card radius, 1 px borders, minimal shadow (one soft level for the active card).

## 5. Components

### PasteBox
- Large textarea, character counter against the limit, placeholder: "Paste a client's message here: WhatsApp, email, or a voice-note transcript."
- Buttons: **Try sample**, **Analyse** (disabled when empty).
- Note under the box: "Emails and phone numbers are masked before analysis. Text is processed by an AI service. Nothing is stored."

### HighlightedText
- Renders the original text with `<mark>` spans using computed offsets.
- Green background for Confirmed, amber for Unclear; Missing has no highlight (there is nothing to highlight).
- Each mark has a small superscript ID (C1, U2) matching its card.
- Hover and focus show a ring; Enter or click scrolls to the matching card.

### ItemCard
- Header: status badge, decision label (for example "Deadline").
- Body: quote in the quote font; for Unclear, a one-line reason; for Missing, "No mention in the request".
- Footer: the question that will be asked (if any), **Edit** and **Change label** actions.
- "edited by you" tag appears after any override.
- Active card is outlined when its highlight is selected.

### ReviewBoard
- Summary strip: "5 confirmed · 4 unclear · 7 missing".
- Filter chips: All, Confirmed, Unclear, Missing.
- Sort: by priority first, then by position in the original.

### BriefEditor
- Fields: Client, Deliverable, Pages, Features, Client provides, Visual style, Deadline, Budget.
- Confirmed values are normal text; everything else shows **To be confirmed** in a muted, italic, dotted-underline style.
- For approximate values, a margin note keeps the quote: *client said "around 20k"*.
- Each field is directly editable; edited fields carry the "edited by you" tag.

### ChecklistEditor
- Checkbox list generated from Confirmed deliverables, plus "Confirm To be confirmed items".
- Add and remove items inline.

### QuestionList
- Maximum 7, each with a priority chip (P1 blocks the start of work), question text, and a one-line "why we ask".
- Plain language, no jargon.
- **Copy questions** copies a numbered list with a short greeting line.

### ReadinessBar
- Text plus progress bar: "Readiness: 5 of 16 decisions confirmed". Text is always present; the bar is decorative.

### BasicModeBanner
- Shown only in Basic mode: "AI is unavailable, so this review uses rules only. Results may miss details." Neutral blue, not an error red.

## 6. States

| State | Behaviour |
|---|---|
| Empty | Prompt text, sample button prominent |
| Loading | Skeleton cards, disabled Analyse, live-region message "Analysing" |
| Success (AI) | Full result |
| Success (Basic) | Result plus banner |
| Input too long | Inline message with the limit; nothing sent |
| Rate limited | Friendly message: "Too many requests, try again in a minute" |
| Error | Plain message and a retry button; pasted text is kept |
| Nothing found | "We couldn't find specific details. Here are the questions to start with." (all Missing) |

## 7. Copy and microcopy

- Tone: calm, plain, professional. Short sentences.
- Never write "AI thinks" or "we assume". Use "The client said" and "Not mentioned".
- Missing label text: "No mention: ask the client".
- Brief placeholder: always the exact phrase **To be confirmed**.
- Question style: "By what date must the site be live?" rather than "Please specify the timeline."

## 8. Accessibility

- Full keyboard navigation: Tab order original → board → brief → questions; Enter on a highlight jumps to its card; Escape clears selection.
- Visible focus rings on all interactive elements.
- Results announced through an `aria-live="polite"` region.
- Highlights are real elements with accessible names, for example "Confirmed: a menu page".
- Status never relies on colour alone (section 4).
- Respect `prefers-reduced-motion` (no scroll animation) and `prefers-color-scheme` (default theme).
- Touch targets at least 44 px on mobile.

## 9. Responsive behaviour

| Width | Layout |
|---|---|
| 1200 px and up | Three panes |
| 900 to 1199 px | Two panes (original + board), brief and questions in a tab below |
| Under 900 px | Single column with tabs: Review, Brief, Questions |

## 10. Round 3 design additions

- **Answer-Back:** a "Client replied?" box under the questions; changed items animate once with a subtle highlight and a "Confirmed from client reply" tag showing the client's quote.
- **Contradiction:** an Unclear card showing both quotes side by side.
- **Scope-creep check (if adopted):** a "New client message" box that returns "New request" or "Changes a confirmed point" cards linked to the affected brief field.
- **Exports:** Markdown, plain text, WhatsApp/email format, print stylesheet.

## 11. Design acceptance checklist

- [ ] The original text is visible next to the review on desktop
- [ ] Every status has text, icon and colour
- [ ] Contrast checked in light and dark themes
- [ ] The brief never shows an Unclear or Missing value as fact
- [ ] Keyboard-only run-through completed (paste → review → edit → copy)
- [ ] Mobile layout checked at 375 px width
