# OpticEZ play-test protocol

Status: **prepared, not yet run.** No person has taken part. Every number in the OpticEZ documents about par, time
references, star thresholds and score calibration comes from simulated players (docs/SCORING_CALIBRATION.md). When the
study has been run, its results go in a new file `docs/PLAYTEST_RESULTS.md`; raw data stay with the person running it.

Forms, in docs/playtest/: FACILITATOR_SHEET.md, PRE_TEST.md, POST_TEST.md, ANSWER_KEY.md, CONSENT_TEMPLATE.md, and
the tables SESSION_LOG_TEMPLATE.csv, SESSION_LOG_L11_TEMPLATE.csv and QUESTION_SCORES_TEMPLATE.csv.

## 1. What the study can answer

1. Can people finish Levels 1, 3, 7 and 10, and how long do they take?
2. Are par and the reference time realistic **for these levels on Bench**, and, with session B, for Level 11?
3. Do the stars separate careful from careless alignment?
4. Do answers to the questions change after practice?
5. Does the skill carry over to other optics on levels already practised?
6. Where do people get stuck, and do hints help?

It cannot calibrate Levels 2, 4 to 6, 8, 9, 12 and 13, or Guided and Hard: their par stays simulated.

## 2. Participants

| Group | Who | Target number |
|---|---|---|
| A Beginners | undergraduates or technicians with no hands-on alignment | 8 to 12 |
| B Graduate students | have aligned a few setups in a lab | 8 to 12 |
| C Experienced researchers | align optics routinely | 5 to 8 |

Take part only with signed consent. Record a code (A01, B03 ...), the group, years of hands-on optics and which of the 13
setups the person has aligned for real, never a name. Before the first participant, run one full pilot with one
facilitator and one volunteer to test the timing. Pilot data are not analysed; if the pilot changes a time limit, change it here first.

## 3. Equipment

- The same build for everyone; its SHA-256 (docs/BUILD_MANIFEST.json) goes in the study's records.
- Laptop or desktop with a mouse, Chrome or Edge, the file opened from disk. Sound off.
- Browser storage empty before each participant (the Progress page shows no results).
- One facilitator per session. Screen recording only with consent.

## 4. Session A (110 minutes; book 120)

| Step | Minutes | What |
|---|---|---|
| 1 | 5 | Consent, background |
| 2 | 10 | Sheet 1 (PRE_TEST.md, 12 questions) on paper, no app |
| 3 | 10 | Learning the controls: Guided Level 1 (limit 5), Guided Level 2 (limit 5) |
| 4 | 35 | Practice on Bench, default optics: Level 1 start 101 (limit 6), Level 3 start 102 (6), Level 7 start 103 (10), Level 10 start 104 (8); 5 minutes for changing levels |
| 5 | 12 | Sheet 2 (POST_TEST.md, 18 questions) on paper, screen closed |
| 6 | 3 | Break |
| 7 | 25 | Transfer in Exam mode: Level 1 start 201, 2 in mirrors, 405 nm (limit 5); Level 7 start 202, 11 mm coupler (8); Level 10 start 203, 10 um pinhole, 25 mm lens (7); 5 minutes for the optics and the questions the Exam asks |
| 8 | 5 | Prediction demonstration on Level 9 |
| 9 | 5 | Debrief, export |

**Which time counts.** The limit of each task counts, from the moment its level opens. The limits in a block add up to less
than the block, so they cannot collide. Time lost to a technical interruption is added back, from the 10 spare minutes. If those are used
up, the block still ends on time and the tasks left are *not reached*. Time left over is not given to other tasks. If the
"hands off" countdown is running when the limit comes, let it end; if it completes, the attempt is completed.
The questions after an Exam are outside its limit, but must be answered: only then is the attempt saved.

**Why this order.** The Exam shows the right answers to the same questions that are on the sheets. Sheet 2 therefore comes
before the Exams, not after them. The prediction demonstration shows Level 9, so it comes after sheet 2 as well.

**What is new to the participant, and what is not:**

| Part | Seen before? |
|---|---|
| Sheet 2, questions 1 to 12 | Yes, on sheet 1. A gain can come partly from meeting them again. |
| Sheet 2, questions 13 to 18 (Levels 9 and 11) | Not in this session: neither level is played or shown before. Not a pre/post comparison, because there is no first answer. People may know them from the lab: check the background data. |
| Transfer block | The levels are practised; the optics, starts and Exam mode are new. This is transfer to new settings, not to a new kind of task. |
| Level 9 | Never a hands-on transfer task. It is a demonstration with predictions, at the end. |

## 5. Session B: Level 11 (45 minutes, optional, for its par)

Only for people who have finished session A, on another day or after a long break, so that the Level 11 questions on sheet 2
stay unseen. First group C; group B if they wish. Needs its own line in the consent form.

| Step | Minutes | What |
|---|---|---|
| 1 | 3 | Consent repeated, code typed again |
| 2 | 7 | Guided Level 11, start 400 (limit 6): getting to know the scan and the camera, not used for par |
| 3 | 16 | Bench Level 11, start 401 (limit 15), default optics |
| 4 | 16 | Bench Level 11, start 402 (limit 15), default optics |
| 5 | 3 | Debrief, export |

The present par (402 adjustments) comes from a program's Guided runs and is probably far too high. Without session B it stays marked as
uncalibrated. If fewer than half of the Bench attempts finish, no par can be given, only "more than": report that.

## 6. How every task ends: one status each

Every planned task has a row in the session log, and every row gets exactly one status:

| Status | When | Counted as |
|---|---|---|
| `completed` | the program showed the score | finished |
| `timed_out` | started, and not finished at its limit | tried, not finished; time and adjustments are "more than" |
| `not_reached` | never started, because the block or session ended | neither tried nor failed; number reported |
| `technical` | broken off by the computer, the browser or an interruption from outside | left out of the rates; number and reason reported. May be repeated once with the start number + 50, as a new row (attempt 2) |
| `withdrawn` | the person stopped this task or the session; later tasks of that session too | left out of the rates; number reported |

Someone who gives up one task but goes on: `withdrawn` for that task, with "gave up" as the reason. Never press them to go on. If
somebody asks for their data to be deleted, delete all of it and report only that one person withdrew. The program saves only completed
attempts, so for the others the log is the only record: also write down the number of moves the top bar shows.

## 7. Measurements

| Measure | Source |
|---|---|
| Completion rate | completed / (completed + timed_out), with the other three statuses beside it |
| Active time, counted adjustments, par, reversals, excess travel, worst error, score parts, hints, faults, stars | CSV export |
| Moves at the limit | session log (`moves_shown_at_stop`). The top bar counts gestures, the export also counts reversals and full turns inside one, so this is a lower bound |
| Care rating, 1 to 5 | session log, written during the final hold, **before the score appears** |
| Questions | right, wrong, "I do not know" and unanswered, counted apart |

Care rating, by what was seen and not by the result: 1 random turning, 2 mostly trial and error, 3 a plan with many corrections,
4 a clear plan, few corrections, 5 systematic, each turn with a purpose. Exploring on purpose is not carelessness.

## 8. Analysis plan (fixed before the study)

`python tools/playtest/analyse.py EXPORT_DIR SESSION_LOG.csv [QUESTION_SCORES.csv]` makes the tables. It stops at a row without a
valid status, and lists completed attempts missing from the export and exported ones missing from the log.

- Per group, level and mode: counts of all five statuses; median and quartiles. Timed-out attempts enter the medians of time and
  adjustments as "more than the limit"; if they reach the median, it is given as "more than".
- Par: if group C's median on Bench is over 1.5 times par or under half of it, and at least 5 people tried, propose a new par from that median.
- Stars: expected share of three stars on Bench 30 to 80 % in group C, under 30 % in group A. Report it; change thresholds only
  in a later version.
- Questions: paired change on the 12 repeated questions for each group; blanks shown, not counted as wrong. Questions 13 to 18 alone.
- Transfer: each person's transfer score over the practice score on the same level, stated with the change of mode (Bench to Exam).
- Scoring: `python tools/playtest/compare_scoring.py EXPORT_DIR SESSION_LOG.csv` compares the present score with one that
  weights travel more, on the same attempts, against the care rating (docs/SCORING_CALIBRATION.md, section 6).
- Whatever is changed because of these people must be checked with **other** people before it is called validated.
- Report every person and every status; leave nothing out without the reason. With these numbers this is a
  usability and calibration study, not proof that the training works.

## 9. Data

Export the CSV after each session, named by the code. Keep raw files, consent forms and the list linking codes to names in separate
places, not in the public repository, for as long as the consent form says. Publish only group results.

## 10. Not covered

Comparison with a real bench, what people remember weeks later, classroom use, the levels named in section 1.
