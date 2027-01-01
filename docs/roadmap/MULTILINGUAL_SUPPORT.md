# Language support in OpticEZ 0.9.1

## First language packs

| Language menu label | Code | Direction |
| --- | --- | --- |
| English | en | Left to right |
| Français | fr | Left to right |
| Deutsch | de | Left to right |
| فارسی | fa | Right to left |
| العربية | ar | Right to left |
| 简体中文 | zh-Hans | Left to right |
| اردو | ur | Right to left |
| Español | es | Left to right |
| 日本語 | ja | Left to right |
| 한국어 | ko | Left to right |

All ten languages are in scope now. Traditional Chinese remains a separate future
locale. Nine draft packs now include the Exam bank, feedback, instructions,
physics explanations, controls and instrument captions. The dictionary inventory
has entries for all paths. This does not certify fluency, scientific equivalence
or full coverage of text drawn outside the dictionaries. Keep the draft label
until fluent optics reviewers have checked each translation. The following are release goals.

## Learner experience

- Make the language selector easy to find on first launch and on the Progress
  page. Use native language names. Remember the choice locally when possible.
- Switching languages must preserve the bench, mode, seed, score, timer and
  progress. Keep English available as a fallback.
- Translate instructions, feedback, instrument labels, accessible names,
  questions, answer explanations, physics notes and safety text across all 13
  experiments. Never send learner text to a translation service.
- For Persian, Urdu and Arabic, lay out text and navigation right to left. Preserve
  physical coordinates, optical paths, knob directions, plots and handedness.
  Isolate formulas, signed numbers and SI units so their order stays clear.

## Implementation and release checks

Use the existing [language pack mechanism](../../src/ui/lang/README.md) and
the offline build. Audit strings outside the main dictionary, including canvas
text, feedback, About and question banks. Bundle every pack in both the
standalone HTML and Python distribution. Keep export keys and numeric data stable.

1. Check missing keys, placeholders, units and answer ordering against English.
   Report fallback usage for each pack. Label incomplete packs as partial.
2. Have fluent optics reviewers check the terminology, especially polarization,
   interference, alignment direction and the distinction between power and intensity.
3. Exercise all four modes for each experiment and language. Compare identical
   input sequences with English for unchanged physics, scoring and Exam privacy.
4. Check offline startup, persistence, keyboard access, 200% zoom, narrow screens,
   long German labels, Arabic and Persian shaping, Chinese glyphs and 2D fallback.
