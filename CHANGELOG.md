# Changelog

All notable changes are listed here. Versions follow [semantic versioning](https://semver.org).

**About the numbers.** 0.9.0 begins the public release series. The entries 1.0.0-rc.1 to 1.0.0-rc.6.1 below it are
internal development builds, numbered before the public numbering was chosen. None of them was published. By date they
come before 0.9.0, although their numbers look higher. The numbers for physics (3), scoring (2) and levels (2) are
separate and did not change.

## 0.9.1 - Public Preview

Choose English, French, German, Spanish, Simplified Chinese, Japanese, Korean, Persian, Arabic or Urdu in the trainer. Translations are preliminary and await specialist review. Use English to check unfamiliar terminology.

In Level 7 Guided mode, expand the fiber back-reflection panel to compare bare and coated facets with optional isolation. This illustrates optical power returning in the launch mode. It does not predict laser instability. The alignment model, scoring and completion criteria are unchanged.

[Open in your browser](https://mr-amjad.github.io/OpticEZ/) or use the offline version. Visiting the hosted page contacts GitHub. Progress may differ between hosted and local copies.

## 0.9.0 - Public Preview, first public version

The application is the internal build 1.0.0-rc.6.1 with the public version number. The engine is unchanged apart from its
version text: all 15 files of `src/engine/` are byte for byte those of 1.0.0-rc.6.1 except `AT.VERSION.app` in `config.js`,
and the numbers are identical. No tolerance, start, completion criterion, score weight, par, star threshold, instrument,
experiment or layout changed.

Application
* The version is 0.9.0; *About the physics* says "Public Preview" beside it, and its line on earlier engines names the
  internal builds 1.0.0-rc.2 to 1.0.0-rc.6.1.
* The preview of a feedback report offers a button that opens the empty issue form of https://github.com/MR-AMJAD/OpticEZ
  in a new tab. Nothing is sent, and no connection is made before the button is pressed. The version texts, the
  repository setting (`src/ui/owner_settings.js`) and the comment above it are the whole difference in the page.
* Results, trainee names and settings saved by 1.0.0-rc.6.1 are read as before.

Python package
* New: `pip install OpticEZ`, then `opticez`, opens the same page in the default web browser (also `python -m opticez`,
  `--no-open`, `--list`, `--version`). No dependency, no network, nothing left running. The page is kept in one folder of
  the user, so that its address stays the same after an upgrade.
* The launcher replaces a page only if its SHA-256 stands in the record that it keeps beside the page
  (`OpticEZ.install.json`). An edited page, another file of that name, a link or a folder is left alone: nothing is
  changed or opened, the exit status is 1, and the message says what to do. (A first draft of the launcher, never
  published, trusted a comment at the start of the file and could overwrite a file of the user's; found in review.)

Tests and tools
* New group 59: the version everywhere, the engine against 1.0.0-rc.6.1, results saved by 1.0.0-rc.6.1, the launcher, and
  a publishing workflow that starts only by hand. New `tests/install_check.py`: the wheel and the source distribution
  installed, launched, upgraded and removed in new environments.
* New group 60 and `tests/launcher_cases.py`: what the launcher does with files it finds, and the repository's address.
* The expected version in group 57 follows the new number; `BETA_RELEASE_NOTES.md` is now `RELEASE_NOTES.md`.
* Correction of the 1.0.0-rc.6.1 records: its 829 checks are the 791 of rc.6, 36 in group 58 and **two** in group 57 (the
  engine against rc.6, and the package list naming `tests/groups_rc6_1.py`). The earlier text counted one.
* New: `.gitattributes`, so that a checkout never changes line ends and the SHA-256 values hold on every system.

## 1.0.0-rc.6.1 - corrective candidate for the first public beta (not published)

Focused correction of the one blocking finding of the independent review of rc.6. The engine is unchanged apart from
its version text: all 15 files of `src/engine/` are byte for byte those of rc.6 except `AT.VERSION.app` in
`config.js`, and the numbers are identical. No tolerance, start, completion criterion, score weight, par or star
threshold changed.

Feedback
* Fixed: a preview opened while a chosen picture was still being read did not show the picture, but the report saved
  from that preview held it once the reading ended. The same could happen, unseen, to Save locally and Copy. While a
  picture is being read the window now says "Preparing image…", offers **Cancel image**, and does not preview, save or
  copy; the preview is a fixed snapshot, shows the picture itself, and every export is made from that snapshot.
* Changed: choosing another file removes the earlier picture at once (rc.6 kept it until the new one was ready, so
  saving in between gave the old picture). If the new file cannot be read, the report has no picture and says so.
* Closing the window, starting a new report, another experiment or kind, and turning the screenshot off end a reading
  and drop the picture; a late result is ignored.

Tests and tools
* New group 58 (36 checks): the reading held back in every order, exports compared with the preview pixel by pixel and
  field by field, the files the browser really saves, cancelling, replacing by a picture of the same size, unreadable
  files, closing and reopening, the Exam, keyboard focus, and 25 repeats. Group 57 also compares the engine with rc.6.
* With `OPTICEZ_WEBGL=0` the checks that need the 3D view are now reported as **not applicable**, apart from passed and
  failed, and every group runs to its end; in rc.6 nine groups stopped at the first call to the 3D view. In the other
  modes a missing 3D view still fails.
* One check of group 52 changed with the behaviour above: an unreadable file now leaves the report without a picture.
* 829 checks in 58 groups (rc.6: 791 checks in 57 groups); no limit loosened. Results on the final page: 829 of 829
  in Chrome and in Edge on the graphics card; in Chrome with software WebGL 821 of 829 on a busy PC (eight redraw time
  limits) and 829 of 829 on the second run; with WebGL off 773 of 789 on a busy PC (sixteen redraw time limits) and
  789 of 789 on the second run, with 42 checks of the 3D view not applicable. Every run is listed in
  SCIENTIFIC_VALIDATION.md section 2.

Documents
* The performance report says what "first input" does and does not show; PRIVACY.md describes how pictures are read,
  shown, replaced and removed; the test needs (NumPy, SciPy, PyYAML) are named in full.

## 1.0.0-rc.6 - final candidate for the first public beta (not published)

Corrective release after the independent review of rc.5. The engine is unchanged apart from its version text: all 15
files of `src/engine/` are byte for byte those of rc.5 except `AT.VERSION.app` in `config.js`, and the rc.2 to rc.6
builds give identical numbers. No tolerance, start, completion criterion, score weight, par or star threshold changed.

Feedback
* Fixed: a line taken out of a report in the preview (for example the start number) came back after going back to
  the form and editing, when saving or copying straight from the form, or when previewing again, because the report
  was rebuilt with an empty list of removed lines. Removed lines now stay out for the whole draft, in the preview,
  Save locally, Copy, JSON, CSV and the picture, until the person ticks them again; the form names them. Taking the
  start number, difficulty or optics out of the configuration also keeps them out of the attempt part. A new report
  starts with every line in.
* Hardened: a picture file still being read when the person chooses another, removes the picture, turns the
  screenshot off, picks another experiment or kind of report, or closes the window is now dropped instead of being
  added to whatever report is open when it arrives. A picture taken of the bench is dropped when another experiment
  is chosen. Decoded images are released. (Found by reading the code. No one reported it in normal use; with a picture read
  that was held back on purpose, the rc.5 page attached a file chosen for one draft to the next draft opened, and
  the rc.6 page does not.)
* The laser safety note in *About the physics* adds that completing OpticEZ does not show that you are qualified to
  operate a real laser system on your own.

Interface
* Top-view diagram labels moved where they ran into each other or into parts on phones: Level 12 "Rejected port" now
  sits beside its dump, clear of "Meter"; Level 5 shear plate, Level 8 beam splitter, camera and arm 2, Level 10
  collimator, Level 11 mode-matching lens and photodiode, Level 13 M2 and cat's eye, Level 7 coupler and meter. Leader
  lines join the moved Level 5 and Level 10 labels to their parts. No part moved; text stays at least 12 rendered px.
* The experiment button carries the whole experiment name as its tooltip (it may be cut on a narrow phone; its
  accessible name and the bench heading hold the whole name).
* The page counts frame time that it does not credit to the bench (`AT.app.clockStats()`), for the tests and reports.
  The bench's clock itself is unchanged: at most 0.25 s per frame, paused while a window is open or the page hidden.

Tests and tools
* Completion is tested on the simulation's own clock (exactly hold/dt ticks after the last move, never earlier, with
  resets, pauses, stalls, open windows, a hidden or frozen page and restarts), with a separate 60 s wall-clock watchdog
  instead of a fixed 11 s sleep.
* `tools/measure_performance.py` now separates default start-up (OpticEZ always opens on Level 1) from loading the
  requested experiment, controls present from visible from a real key press and its visible response, and a render
  submitted from a render completed on the GPU (WebGL fence). It makes no claim about display presentation.
* `tests/run_tests.py`: `OPTICEZ_WEBGL=0` runs the suite in a browser with WebGL turned off, `OPTICEZ_RUN_NAME` names
  the log files; each log records the mode and the folder it ran from. Group 50 reads the performance records of
  the version under test.
* `tools/verify_release.py` also checks the review package's evidence index and logs. The rc.5 performance records
  left `docs/performance/` (they describe rc.5; the review package keeps them).
* New groups 51 to 57: feedback exclusions in every export, picture-request ownership, simulation-time completion,
  the performance record, rendered label collisions at nine sizes, the Exam report for every kind on every level
  (117 reports), and the public beta candidate (version, documents, issue forms, repository setting, engine).
* 791 checks in 57 groups (rc.5: 698 checks in 50 groups); no limit loosened. Results on the final page: 791 of 791
  in Chrome and in Edge on the graphics card; in Chrome with software WebGL 788 of 791 on a busy PC (three redraw
  time limits) and 791 of 791 on the second run; 672 of 685 with WebGL turned off, every failure in a check that
  drives the 3D view. SCIENTIFIC_VALIDATION.md section 2 lists every run.

## 1.0.0-rc.5 - candidate for the first public beta (not published)

The engine is unchanged apart from its version text: all 15 files of `src/engine/` are byte for byte those of rc.4
except `AT.VERSION.app` in `config.js`, and the rc.2, rc.3, rc.4 and rc.5 builds give identical numbers
(ENGINE_COMPARISON in SCIENTIFIC_VALIDATION.md). No tolerance, start, completion criterion, score weight, par or star
threshold changed. Every change is in the interface (`src/ui/`), its texts and the documents.

Instruments
* Level 12: the dashed mark on the rejected port's bar is now the splitter's own leak ε = 1/(ER + 1) (rc.4 drew
  1/ER). The goal, Details and coaching separate what the plates send across the axis (1.8° per error, 0.3%
  together) from that leak. The polarimeter says where it stands (behind the λ/2 plate), which trace is which plane,
  and its convention; Guided names the state between the plates and the state at the polarimeter apart.
* Level 11: without light the mode camera keeps the TEM00 field and shows no gain, and the scope a flat zero; rc.4
  sized the dark camera by the strongest mode, which told the hidden start. Peaks just beyond the scan's ends are
  drawn so that their flanks show; the notes say each order is drawn as a Lorentzian.
* No hidden information without light, on any instrument (test group 39, all levels and modes): Level 7's target
  camera no longer gives the beam's position in Guided when no light reaches it; the AOM output camera's dark field
  no longer depends on the start; the AOM order names are fixed marks.
* Saturation is said in words and in the accessible name as well as drawn red (Level 5 pupil camera included; rc.4
  hid it there). The Level 6 focal camera says "Auto exposure" and "√Intensity" on the picture, and the coaching no
  longer calls a defocused spot weak. Far cards of Levels 8 and 9 are exposed for both arms together.
* Power in SI units is rounded once, then given its prefix: 996 nW stays "996 nW" and 9.96 µW stays "9.96 µW"
  (rc.4 rounded up too early just below every power of ten: 996 nW became "1.00 µW", 9.96 µW "10.0 µW").

Feedback and privacy
* No consent form and no "I agree" box: the window asks "What to include in your report" (written feedback on; the
  experiment configuration, the attempt and a screenshot off), says "Your report stays on your computer until you
  choose to share it.", and offers Preview report, Save locally and Copy. Nothing opens at start.
* Eight kinds: scientific or physics error, incorrect instrument behavior, software bug, usability problem,
  educational difficulty, visual or accessibility issue, feature suggestion, general feedback. The scientific form
  asks for what was observed, what was expected, the conditions and a reference.
* During an Exam a report holds the version, the experiment, the kind and the person's words only; the other parts
  say "Technical details are unavailable during an active Exam."
* One snapshot of the bench is taken when the window opens, so the report's readings belong to the experiment shown.
* PRIVACY.md and FEEDBACK.md rewritten; the GitHub note now reads "GitHub issues may be publicly visible. Review
  your report before posting."; the issue forms ask for less.

Interface
* The 3D view falls back to the top view with a visible note when WebGL is off, without errors.
* The diagram's labels stay at 12 px or more on phones (the diagram scrolls sideways) and tablets.

Tests and tools
* Groups 38 to 50; `tools/engine_compare.py`, `tools/measure_performance.py`, `tools/verify_release.py`,
  `tools/review_checks.py` and `tools/release_screenshots.py`, all taking their paths from their arguments.
* 698 checks in 50 groups (rc.4: 605 checks in groups 0 to 37); no limit loosened. Results on the final page:
  SCIENTIFIC_VALIDATION.md section 2.
* KNOWN_LIMITATIONS.md (new) and MODEL_LIMITATIONS.md updated for the instrument pictures.

## 1.0.0-rc.4 - candidate for the first public beta (not published)

The engine is unchanged apart from its version text: the rc.2, rc.3 and rc.4 engines give identical numbers
(SCIENTIFIC_VALIDATION.md). No tolerance, start, score weight, par or star threshold changed.

Instruments (`src/ui/instruments.js`, new)
* Every instrument redrawn for its purpose and from the engine's numbers only: beam profiler cameras (linear grey
  scale with its legend, stated exposure, red saturation marking, calibrated cross-hairs and scale bars, sections
  taken from the same pixels, a fixed dark pattern instead of decorative noise), a power meter (three significant
  figures with SI prefixes, measurement range and 1 nW floor stated, 30 s history in watts on a log or linear axis),
  the interference cameras (fields added with the source's coherence; one arm gives no fringes), the cavity scan on
  a frequency axis with mode orders at their power and a mode camera with its gain written on it, a polarimeter
  (ellipse, axes in degrees, turning direction, plate axes) and splitter port meters whose sum is the light
  arriving, spatial-filter cameras with one exposure for input and output, AOM orders with a section and (Guided)
  their shares, an RF-swept output camera.
* Enlarge for a bigger instrument column; Details explains each instrument for the level.
* Stokes parameters and AOM order shares in Guided only; Bench, Hard and Exam show only what the instrument shows.

Feedback, privacy and transparency
* Feedback window (header, Progress page, experiment list; an optional questionnaire link once after a result):
  eight kinds of report, a scientific error form, separate consent for written text, reproduction data,
  performance and a picture, a preview with every line removable, detection and removal of e-mail addresses,
  phone numbers, file paths and the trainee name, JSON, CSV, PNG and copied-text export, no network use. During an
  Exam no action log, score or measurement can be included.
* *About the physics* (the i button): statement of what has and has not been established, laser safety note,
  models, assumptions, numerical methods, approximations, limitations, checks, results and references.
* `src/ui/owner_settings.js`: the only place a public repository can be named (empty). GitHub issue forms in
  `.github/ISSUE_TEMPLATE/`.
* Documents: PRIVACY, FEEDBACK, SCIENTIFIC_VALIDATION, QUICK_START, BETA_RELEASE_NOTES; MODEL_LIMITATIONS and
  INSTRUCTOR_GUIDE moved to the top folder; README rewritten with screenshots of this build.

Fixes
* rc.3's source package left out `.github/` and `.gitignore`; both are back.
* Text below 12 px (five-knob step buttons, mastery badge, licence text, Explain plot labels) raised to 12 px.
* CITATION.cff named a repository address that does not exist yet; removed until the repository is created.
* The rc.3 notes said the rc.3 engine was the rc.2 engine apart from its version text. Compared with the rc.2
  package that is not literally so: `optics.js` also has the root-solver corrections approved after the third
  review (which change no bench number). Corrected in SCIENTIFIC_VALIDATION.md.

Tests: groups 35 to 37 (instruments against the engine, feedback and privacy, About, text size, public files).

## 1.0.0-rc.3 - release candidate (not published)

New interface and 3D bench. The engine (`src/engine/`) is the rc.2 engine with the root-solver corrections listed
below; apart from those, only its version text changed (see the rc.4 note on this wording).
No tolerance, start, score, par or star threshold changed.

* 3D bench for all 13 levels, built in code from generic, mechanically plausible parts: kinematic mirror mounts with
  separate fixed and moving plates, pivot ball, springs and black knurled adjusters; lens cells with retaining rings;
  a fiber coupler with lens, ferrule, connector and a focus stage; stages, rails, irises, cameras, a cube splitter,
  waveplates in rotation mounts, a spatial filter, a cavity, an AOM. The rc.2 Blender model is no longer embedded.
* Mirrors reflect what is in front of them, redrawn when the view changes (quality setting); a soft studio light.
* Views: whole bench, top, side and a close-up list (mirror mounts, the key part, adjusters from behind, lens and
  fiber close-ups, the instrument, any part), framed to the window; labels with leader lines that never overlap.
* A see-through housing for the fiber coupler and the lens cells while learning; never in the Exam.
* New page layout and type (docs/UI_DESIGN.md, docs/TYPOGRAPHY.md): no serif type, sizes of at least 12 px,
  tabular mono figures, darker neutral instrument backgrounds, knobs grouped by mount, power history in log or lin.
* Two-way highlight between a control and its screw on the bench.

## Unreleased (rc.2 corrections, part of rc.3)

Corrections after a third independent review (of rc.2). No tolerance, start, score, par or star threshold changed.

* Root finder: a jump hidden by large values at the ends of the bracket is refused (it was reported as a root), midpoints no
  longer overflow, optical targets must be met to 1e-9, and the continuity assumption and its limits are written down.
* Tests say what they could not try: property P3 names the four instruments of Levels 8 and 9 that the card cannot
  get behind; P8, S2 and S4 describe only what they cover.
* The tests' browser start tries a locked or half-written port file again within its 30 s.
* Play test: every task ends in one of five statuses, time limits fit the session, separate question sheets before and after, the second
  one before the Exams (which show the answers), an optional Level 11 session, and an analysis that counts timeouts, tasks never
  reached, interruptions and withdrawals apart.
* New offline tool that compares the present score with a travel-weighted one on future human attempts.
* docs/OPTICAL_PATH_AUDIT.md described the default of `bench.face(i)` the wrong way round; other outdated statements corrected.

## 1.0.0-rc.2 - release candidate (not published)

Corrections after a second independent review of rc.1. No tolerance, difficulty, star threshold or par changed.

Light paths
* Level 7: finishing needs light at the fiber's real facet, which moves with the focus stage. Before, a card at the
  facet's nominal place could stop all light and the level still finished with three stars.
* Level 6: a card between aperture and focus darkens the focal spot and leaves the aperture view lit.
* Levels 8 and 9: a card in one arm leaves one beam, without fringes and with contrast 0, near and far.
* Level 10: meter and output camera go dark when the light is stopped behind the pinhole.
* Level 11: scan, camera and meter go dark for a card before, in or behind the cavity; the photodiode stands
  behind the exit mirror for every lens; the cavity is drawn where it is.
* Level 12: the transmitted-port reading goes to 0 with the card in that port.
* Both bench views end the beam at the card on every branch; Level 13's last leg is drawn.

Numbers
* The root finder checks its result and refuses, with a reason, what it cannot solve (steep functions, jumps,
  values that are not finite). All bench tolerances are unchanged.

Interface
* The banner and the CSV export give counted adjustments, knob travel, excess travel and reversals, and say that par comes from
  simulated players. The instrument pictures describe their reading for screen readers. Licences are readable in the app.

Tests and documents
* The tests check `dist/` against the sources first and never rebuild it; all 6,096 benches are solved in every
  full run; new checks for light paths, rendered instruments, keyboard use and tampered builds.
* New: docs/OPTICAL_PATH_AUDIT.md, docs/SCORING_CALIBRATION.md, forms for the play test. References to files that
  are not public removed.

## 1.0.0-rc.1 - release candidate (not published)

Revision after an independent technical review. The working notes are not part of the public files; this is
the summary.

Physics corrections
* Completion needs the light to reach the last instrument: a card or the block in the path, clipping
  or too little power stop the hold (all levels).
* Mirror steering out of the plane of incidence is √2 × tilt at a 45° fold (was 2×); upstream readings
  no longer change with downstream knobs.
* Level 3 lens tilt: sign and size of the beam shift corrected (thick-lens trace).
* Level 5: starts drawn about the lens places that really collimate the beam (small beams).
* Level 7: exact Gaussian overlap with wavefront curvature; goal 90 % of the best these optics allow.
* Level 10: robust root finding; exact focal field of the rippled beam (no FFT field-of-view errors).
* Level 11: exact Hermite-Gauss decomposition; mirrors walked together; goal 90 % of the reachable TEM00.
* Level 12: PBS ports sum to the input; start sign fixed; polarimeter reads its own place.
* Level 13: power and pointing at each RF frequency; camera fields of view; a card on the round trip
  blanks the output.
* Levels 1-2: iris views go dark when the beam is blocked.

Evaluation
* 1000-point score in seven categories, stars at 500/750/900 with conditions, hint ladder with costs,
  mastery badge; hold time by difficulty (5/10/15/20 s). Old results kept apart.
* Par from an expert that uses only instrument readings; Bench/Hard notes no longer reveal hidden errors.

Teaching and interface
* Exam mode with 39 questions; Explain shows the expert comparison, the first major mistake and a
  diagnosis; beam line on/off; mount profiles; per-level 3D views; phone reading bar; accessibility.
* Trainee saved with each attempt; versions stored; export filters; printable instructor report;
  spreadsheet-safe CSV; storage faults reported.

Validation and release
* Independent NumPy/SciPy references, all-combination coverage, property tests, 3D render checks,
  crash-safe test runner; 474 checks.
* Licence notices inside the HTML; build manifest with SHA-256 and a rebuild check; new docs (model
  limitations, training and instructor guides, validation report, play-test protocol, release checklist).

## 0.9.1 - Public Preview

Choose English, French, German, Spanish, Simplified Chinese, Japanese, Korean, Persian, Arabic or Urdu in the trainer. Translations are preliminary and await specialist review. Use English to check unfamiliar terminology.

In Level 7 Guided mode, expand the fiber back-reflection panel to compare bare and coated facets with optional isolation. This illustrates optical power returning in the launch mode. It does not predict laser instability. The alignment model, scoring and completion criteria are unchanged.

[Open in your browser](https://mr-amjad.github.io/OpticEZ/) or use the offline version. Visiting the hosted page contacts GitHub. Progress may differ between hosted and local copies.

## 0.9.0 - Preview (never published)

First complete version; prepared for publication but not published.

* 13 levels: two-pinhole beam walk, height and levelling, lens centring, telescope collimation, 4f relay,
  objective aperture, fiber coupling, Michelson, Mach-Zehnder, spatial filter, Fabry-Perot cavity, waveplates
  and PBS, AOM double pass.
* Kinematic mount knobs with backlash, cross-talk and screw travel; 1-inch and 2-inch mirrors; optics settings
  for beam size, wavelength and iris size.
* Guided, Bench and Hard difficulty; scoring against an expert strategy with stars against par; explain mode.
* 3D and top bench views (three.js, Blender parts) with the beam drawn on its true path.
* Progress page, CSV export for instructors, optional sound (off by default), keyboard control, language files.
* Test suite of 357 checks, run in headless Chrome.
* MIT licence.
