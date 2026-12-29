# Facilitator sheet (one per session)

Read docs/PLAYTEST_PROTOCOL.md first. This page, ANSWER_KEY.md and the session log are not for the participant.

**Session code:** ________  **Group:** A / B / C  **Session:** A / B  **Date:** ________  **Facilitator:** ________

## Before the participant arrives
- [ ] Consent form: no empty line marked with >. Printed: consent form, sheet 1 (PRE_TEST.md), sheet 2 (POST_TEST.md), **separately**. Sheet 2 stays out of sight.
- [ ] SHA-256 of the HTML file equals docs/BUILD_MANIFEST.json (`Get-FileHash` on Windows).
- [ ] Browser ________ version ________; screen ________; mouse; sound off; no network needed.
- [ ] Progress page shows no results. Export tried once on this computer.
- [ ] Copy of the session log for this code. Its rows are the planned tasks: fill in code and group on **every** row.
- [ ] A clock that shows minutes and seconds.

## How to set a task
Level, mode and Optics first, then type the start number and press Enter. Check all of them on the screen, then start the clock.
Default optics: "Defaults" in the Optics window. After the transfer block set the defaults again.

## Session A
| Clock (planned) | Step | Limit | Done |
|---|---|---|---|
| 0:00 | Consent signed; years hands-on; which of the 13 setups done for real | | [ ] |
| 0:05 | Sheet 1, then take it away | 10 min | [ ] |
| 0:15 | Code typed as the name on the Progress page; Guided Level 1, then Guided Level 2, start 1 | 5 + 5 | [ ] |
| 0:25 | Bench Level 1, start 101 | 6 | [ ] |
| | Bench Level 3, start 102 | 6 | [ ] |
| | Bench Level 7, start 103 | 10 | [ ] |
| | Bench Level 10, start 104 | 8 | [ ] |
| 1:00 | Sheet 2, screen closed. Take it away | 12 | [ ] |
| 1:12 | Break | 3 | [ ] |
| 1:15 | Exam Level 1, start 201, 2 in mirrors, 405 nm | 5 | [ ] |
| | Exam Level 7, start 202, 11 mm coupler | 8 | [ ] |
| | Exam Level 10, start 203, 10 um pinhole, 25 mm lens | 7 | [ ] |
| 1:40 | Prediction demonstration (below) | 5 | [ ] |
| 1:45 | Debrief; CSV exported, opened once, stored under the code | 5 | [ ] |
| 1:50 | End. Spare time only for technical interruptions: ____ of 10 min used | | |

## Session B (Level 11; only after session A)
| Clock (planned) | Step | Limit | Done |
|---|---|---|---|
| 0:00 | Consent for session B; code typed again | | [ ] |
| 0:03 | Guided Level 11, start 400 | 6 | [ ] |
| 0:10 | Bench Level 11, start 401 | 15 | [ ] |
| 0:26 | Bench Level 11, start 402 | 15 | [ ] |
| 0:42 | Debrief; CSV exported | | [ ] |

## While they work
1. Say: "This simulates an optical bench. Please think aloud. I can explain the controls, but not how to align. You may stop at any time."
2. Do not open Explain during the session. Hints are allowed on Bench; the program counts them.
3. When the final hold runs, write the care rating (1 to 5, protocol section 7) **before** the score appears.
4. At the limit: if the hands-off countdown runs, let it end. Otherwise say "Time is up, that is fine", write down the moves shown at the top, and go on.
5. Give the row its status at once. No row may stay empty at the end:

| What happened | Status |
|---|---|
| Score shown | `completed` |
| Limit reached | `timed_out` |
| Not started, block or session over | `not_reached` |
| Browser, computer, fire alarm ... | `technical` + reason; may be repeated once with start + 50 as attempt 2 |
| Person stopped the task or the session | `withdrawn` (+ "gave up" if they go on with the next task) |

**May say:** what a control does, how to zoom, that they can stop. **May not say:** which knob, which way, whether it is going
well. If you help anyway, write it under `assistance_given`.
**If the page reloads or freezes:** note the time, status `technical`, check on the Progress page what was saved.
**If somebody withdraws from the session:** thank them, set this and all later rows to `withdrawn`, ask whether the data so far may be kept.

## Prediction demonstration (5 minutes)
Level 9 on Bench, start 301. Align it yourself beforehand, in a guest window of the browser, so that your attempt is not saved with the
participant's. Before the card goes in, ask: "What goes dark, what changes, what stays?" Then put it in and let them look.

| Card | Said before | Right? |
|---|---|---|
| between the laser and the first splitter | | |
| in arm A, between the first splitter and mirror MA | | |

Right: everything dark; the fringes vanish while one beam stays on both the near and the far screen.

## Debrief
1. What was hardest? 2. What was unlike a real bench? 3. Did the stars feel fair? Which score would you have given yourself?
4. Which hint helped, which did not? 5. Was there enough time?
