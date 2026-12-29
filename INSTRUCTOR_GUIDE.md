# OpticEZ instructor guide

> **Status of this release: OpticEZ 0.9.0, Public Preview**, the first public version.
> OpticEZ is an educational optical alignment simulator. It uses documented physical models and
> approximations, and its numerical calculations have been checked against independent references. It has not yet
> been experimentally compared with a complete physical optical bench, and human learning effectiveness has not yet
> been established. Scoring and star thresholds are provisional. Automated expert solvability does not establish human
> usability. The reviews so far were AI-assisted, which is not academic peer review. OpticEZ does not replace
> institutional laser safety training or supervised laboratory instruction, and completing it does not establish
> that anyone is qualified to operate a real laser system independently.

## Running a class

1. Give each trainee the file `dist/AlignmentTrainer.html` (check its SHA-256 against
   docs/BUILD_MANIFEST.json or the release's SHA256SUMS.txt so everyone has the same build).
2. On the Progress page each trainee types their name or a code in the trainee field **before**
   starting; it is saved with every attempt from then on. Blank means anonymous. Several trainees can
   share one browser: each attempt keeps the name it started with.
3. Results stay in that browser's local storage. Nothing is sent anywhere.

## Collecting results

On the Progress page:
- **Filters:** trainee, level, difficulty, from a date, exams only.
- **Export CSV:** one row per finished attempt with the trainee, date, level, difficulty, start number (seed), optics,
  score and the points of its seven parts, stars, mastery, moves and par, counted adjustments, knob travel, excess travel,
  reversals, worst error, hints by kind, faults, active time, exam answers, app and physics versions. Attempts
  that were not finished are not saved. Cells that start with
  = + - @ are written as text, so a spreadsheet does not run them as formulas.
- **Instructor report** (printable): per level and difficulty the attempts, independent and assisted
  attempts, best score, stars, mean accuracy, stability and efficiency, first to last score and
  mastery; the most common mistakes; recommended next exercises.

Results from the older scoring (version 0.9, 900 points) are kept but listed apart and never mixed
with version 2. A sample export and report with fictional trainees: docs/demo/.

## Assessment

Use **Exam** mode for assessment: Hard bench, 20 s hold, no hints, no beam line drawn, three
questions per level after the hold (the diagnostic points are then the share answered right). For a
fair comparison give everyone the same level, optics and seed (the seed is in the export). A browser
is not a secure exam environment: a trainee can clear storage or open a second copy.

## Interpreting scores

Score categories measure the attempt, not knowledge. The thresholds and par are calibrated with
simulated players only (docs/SCORING_CALIBRATION.md); until a play test is done
(docs/PLAYTEST_PROTOCOL.md), use them to compare trainees and progress, not as pass marks.

## Feedback from a class

The **Feedback** button (header, Progress page, experiment list) lets a trainee prepare a report and save it as a
JSON or CSV file or copy it as text; OpticEZ sends nothing. If you collect reports from a class:

* Ask trainees to keep only the parts they are happy to share; every part is chosen separately and shown before saving.
* Reports never contain the trainee name. If a trainee types a name, e-mail address or file path into a text field,
  the preview points it out and offers to remove it.
* During an Exam a report holds only what the trainee writes and what the screen shows: no action log, no score.
* The optional questionnaire records impressions. Do not report its answers as evidence of learning.
* Pass reports to the maintainers the way the README describes. They are not collected automatically.

## Laser safety

OpticEZ does not replace your institution's laser safety training or supervised laboratory instruction. Tell
trainees which training and rules apply before they work with a real laser.
