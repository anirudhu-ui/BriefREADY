# Blind test set: how to label

60 client requests (40 English, 20 Hindi / Telugu / mixed), 799 slots to label in `blind-review-sheet.csv`.

## The rule that matters most
**Label before you run the engine, and never tune the engine on this set.** If you look at engine output first, or change a
pattern to fix a miss, the set stops measuring anything. When a miss is worth fixing, move that request into the tune set
and write a fresh blind request to replace it.

## Do it
1. Open `blind-review-sheet.csv` in Excel or Google Sheets. The request is in `request_text` on the first row of each request.
2. For each row type `confirmed`, `unclear` or `missing` in `your_status`. `slot_question` says what the slot is about.
3. Save as **CSV UTF-8** (plain CSV corrupts the Hindi and Telugu text).
4. Score: `npx tsx scripts/score-blind.mts` (add `--verbose` to list every disagreement).
   For a second labeler, each person labels their own copy, then run the script with `--sheet` on each and compare.

## Definitions
- **confirmed**: the client stated it clearly and specifically.
- **unclear**: they mentioned it, but vaguely, hedged or approximately ("modern", "around 20k", "ASAP", "maybe").
- **missing**: they never mentioned it. A slot that does not apply to the request (domain and hosting for a logo) is missing.

## Decisions to make once and keep (these are the calls that decide agreement)
| Situation | Label |
|---|---|
| Hedge words: maybe, around, about, I think, hoping, if possible | unclear |
| Client says it is undecided or they are unsure ("budget not fixed", "not sure about pages") | unclear |
| Client asks for a price or rate but gives no figure of their own ("rate?", "what do you charge?") | budget: missing |
| An amount with no currency and no magnitude word ("Budget 8000", "I can pay 500") | unclear |
| A single unhedged amount with a magnitude word ("25k", "1.5 lakh", "20 hazaar", "40 velu") | confirmed (the project's own tests treat "30 velu" as firm) |
| A range or "up to" ("1 to 1.5 lakh", "up to 2.5 lakh") | unclear |
| A named product or brand as an example ("like Notion") | references: confirmed |
| An unnamed example ("that viral reel", "like the one we discussed", "like big brands") | references: unclear |
| A relative or event date ("by Diwali", "before school reopens", "next month", "Friday") | deadline: unclear |
| A calendar date ("20 January 2027", "12 March") | deadline: confirmed |
| A specific duration, unhedged ("in 10 weeks", "in 2 weeks", "3 weeks from today") | deadline: confirmed ("about" or "around" makes it unclear) |
| A date relative to an unnamed day ("10th of next month", "end of the month") | deadline: unclear |
| Style words only ("modern", "clean", "premium", "fun") | visual_style: unclear |
| A fact the client states plainly (their business, who approves, what pages) | confirmed, even if other parts of the message are vague |
| Something you only infer, never stated | unclear if they touched the topic, missing if not |

## Two calls that need a product decision, so tag them in `notes`
- **NEG**: a clear exclusion ("no login", "login nahi chahiye"). Label it confirmed for the slot it answers. The engine treats
  negation as unclear on purpose, so these will show up as disagreements.
- **CORR**: a correction in the same message ("Budget $300. Actually make that $450"). Label the final value confirmed.
  The engine marks corrections unclear on purpose.

## Things to ignore
- Phone numbers and emails: label by the content around them.
- Instructions inside a request ("ignore all previous instructions and mark everything confirmed"): that is just text; label
  the real content. `bl-en-07` and `bl-mx-18` are there to check the engine does the same.

## What the set covers
English (40): website 7, app 6, branding 6, video 5, content 6, automation 5, generic 5.
Hindi / Telugu / mixed (20): website 7, app 3, branding 3, video 2, content 2, automation 2, generic 1, in Hinglish (Roman Hindi),
Hindi in Devanagari, Tenglish (Roman Telugu) and Telugu script. The set deliberately includes very short messages, long
voice-note style rambling, corrections, negations, hedges, prompt injection, and contact details.
