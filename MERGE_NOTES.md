# Merge notes (Dec 17)

This folder is your `briefready` with two things combined:

1. **Slot-agreement improvements** (97% agreement with the hand labels on `tests/golden/review-sheet.csv`, holdout 95%).
   New engine fields: per-slot `vaguePatterns`, `stable`, and case-sensitive `(?cs)` patterns (see `docs/TRD.md`).
2. **Voice, translation and Hindi/Telugu support, rebuilt.** An earlier extract of a different zip over this folder replaced
   `lib/audio.ts`, `lib/engine/translate.ts`, both API routes and parts of the engine with older versions. They were rebuilt from the
   surviving files (`lib/transcribe.ts`, `lib/http.ts`, `lib/i18n.ts`, `lib/engine/language.ts`, `data/lexicon-multi.json`,
   `components/useTranslations.ts`) and from `tests/unit/voice.test.ts` and `multilingual.test.ts`, which are the specification.

Rebuilt from the tests, so compare against your own copy if you have one:
- `lib/audio.ts`: `AudioKind`, `sniffAudio` (Ogg/Opus, MP3, M4A/MP4, WAV, WebM, FLAC by magic bytes)
- `app/api/transcribe/route.ts`: uses `guard`, `readLimited`, `createTranscriber`; error codes `large`, `type`, `no_speech`, `not_configured`, `transcribe_failed`
- `lib/engine/translate.ts`: the old `translate()` is kept as it was; `safeTranslation` and `translateQuotes` added
- `app/api/translate/route.ts`: accepts `{quotes, target}` (new, returns `{translations}`) and `{lang, strings}` (old, returns `{strings}`)
- `lib/engine/derive.ts`: `buildView(items, pack, {lang, tr})`, `briefToText/briefToMarkdown` take a language; English output is unchanged
- `lib/engine/orchestrator.ts` + `data/index.ts`: `mixed` option; the Hindi/Telugu lexicon is added when a request mixes those languages in
- `lib/engine/scan.ts`: "30 velu" and "20 हज़ार" count as money

Not restored (not covered by any test, so I could not tell what it looked like): any screen that uses the language picker or
`useTranslations`. The hook is still here but nothing imports it.
