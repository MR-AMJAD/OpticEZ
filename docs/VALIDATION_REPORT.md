# OpticEZ validation report (0.9.0)

rc.1 to rc.6.1 below are internal development builds (1.0.0-rc.x), never published.

## 0.9.0 summary

The engine is unchanged apart from its version text, and gives the same numbers as the rc.2 to rc.6.1 engines
(SCIENTIFIC_VALIDATION.md section 1). 0.9.0 is rc.6.1 with the public version number and the address of the
public repository in the Feedback window, and adds the Python launcher and groups 59 and 60. The complete
suite ran on the page of this release: 908 checks in 60 groups in Chrome and in Edge on the graphics card and in Chrome with
software WebGL, 868 with WebGL off (42 checks of the 3D view not applicable). Every check of the application passed. One check of a
maintainer's tool failed, was corrected and passed when repeated. The Python package
installed and ran on Python 3.9 to 3.13 (823 of 823 checks, local files, Windows 11). Details: SCIENTIFIC_VALIDATION.md section 2.

## rc.6.1 summary

The engine is unchanged apart from its version text, and gives the same numbers as the rc.2 to rc.6 engines
(SCIENTIFIC_VALIDATION.md section 1). rc.6.1 corrects how a picture chosen for a feedback report is read, shown and
exported, and adds group 58 (36 checks) for it and two checks in group 57 (791 + 36 + 2 = 829). The complete suite passed on the final page: 829 of 829 checks in 58 groups in Chrome and in Edge on the graphics
card and in Chrome with software WebGL, and 789 of 789 with WebGL off (42 checks of the 3D view not applicable), each
of the last two on its second run; the first runs, on a busy PC, missed redraw time limits only. Details: SCIENTIFIC_VALIDATION.md section 2.

## rc.6 summary

The engine is unchanged apart from its version text, and gives the same numbers as the rc.2 to rc.5 engines
(SCIENTIFIC_VALIDATION.md section 1). The complete suite passed on the final page: 791 of 791 checks in 57 groups in
Chrome and in Edge on the graphics card, and in Chrome with software WebGL (on its second run; the first, on a busy
PC, missed three redraw time limits). rc.6 adds groups 51 to 57 (93 checks): lines taken out of a feedback report
staying out in every export, picture requests that belong to their draft, completion on the simulation's clock, the
performance record, rendered diagram labels at nine sizes, Exam reports for every kind on every level, and the
public beta candidate. Details: SCIENTIFIC_VALIDATION.md section 2.

## rc.5 summary

The engine is unchanged apart from its version text, and gives the same numbers as the rc.2, rc.3 and rc.4 engines
(SCIENTIFIC_VALIDATION.md section 1). The complete suite passed on the final page: 698 of 698 checks in 50 groups in Chrome and 698 of 698 in Edge on the graphics card; 698 of 698 in Chrome with software WebGL. rc.5 adds groups 38 to 50 (92 checks in groups 38 to 50, and 1 more in group 36 checks): Level 12
against an independent Jones calculation, instruments without light on every level and mode, saturation, the Level 6
camera, SI power text, the cavity scan against NumPy, Exam reports, the report snapshot and exports, feedback without
consent prompts, rendered text size and layouts, the keyboard, reduced motion, WebGL off, and the release tools with
the unchanged engine. Details: SCIENTIFIC_VALIDATION.md section 2.

## rc.4 summary

The engine is unchanged apart from its version text, and gives the same numbers as the rc.2 and rc.3 engines
(SCIENTIFIC_VALIDATION.md section 1). On 2026-12-27 the complete suite (groups 0-37) passed 605 of 605 checks in
Chrome 159 and 605 of 605 in Edge 159, with the graphics card, on the same build. The 534 checks of rc.3 are
unchanged; 71 new checks cover the instruments, the feedback system and privacy, About the physics, text size and
the public files. Details: SCIENTIFIC_VALIDATION.md section 2.

## rc.3 summary

The rc.3 engine is the rc.2 engine with the approved root-solver corrections in `optics.js` and a new version text
in `config.js` (an earlier version of this paragraph said "identical apart from the version text", which is true only
of the corrected rc.2 sources, not of the rc.2 package); rc.3 replaces the interface and the 3D bench. On 2026-12-27 the complete suite (`python tests/run_tests.py`, groups 1-34)
passed 534 of 534 checks in Chrome 159 and 534 of 534 in Edge 159, with the graphics card (`OPTICEZ_GPU=1`), on
the same build (page SHA-256 in docs/BUILD_MANIFEST.json). That run includes the 35 independent reference
calculations, the 49 root-finder checks, the obstruction matrix (128 setups, 5,504 card positions, 0 failures),
the full coverage (6,096 benches built and finished by the expert), the 3D beam-path checks on all 13 levels, the
interface, accessibility, phone, keyboard, offline and reproducible-build checks.

Changed tests, with the reason: group 13 checked the embedded Blender model, which rc.3 no longer has; it now
checks that the parts generated in code are present for six levels, use the view's own materials, and that the
knobs still turn by dragging. No other test was changed. Not tested: Firefox (not installed on the test
machine) and real phones (phone sizes are emulated in Chrome). Performance: docs/PERFORMANCE.md.

## Earlier report (1.0.0-rc.2 with the corrections after its third review)

**What this report establishes:** the physics engine agrees with independent calculations, every
optics setting builds a solvable bench, physical and scoring properties hold, and the app runs
offline in Chrome. **What it does not establish:** that the simulator matches a physical bench, or
that it trains people well. No human play test and no bench comparison have been done
(docs/PLAYTEST_PROTOCOL.md is prepared). Simulation-based calibration (par, time references, star
thresholds) is described in docs/SCORING_CALIBRATION.md and is not human validation.

How to reproduce everything here: `python tests/run_tests.py` (groups 1-34, including the
scripts below), or run the scripts alone.

## 1. Independent reference calculations

`tools/validation/independent_refs.py`: Python with NumPy and SciPy; each quantity computed by a
different formulation from the engine (library special functions, numerical quadrature, FFT, matrix
products, vector geometry). The engine runs in the test browser (or Node.js) only to produce the values compared.

| Id | Quantity | Independent method | Cases | Worst difference | Tolerance | Result |
|---|---|---|---|---|---|---|
| R1 | Gaussian through a circular hole (Levels 1, 2, 10) | SciPy noncentral chi-square CDF | 303 | 1.80e-14 (absolute) | 1e-09 | pass |
| R2 | Level 7 fiber coupling, curved offset tilted beam (all three couplers, 72 states) | ABCD matrix products + 801x801 numerical complex-field overlap | 72 | 1.61e-14 (absolute) | 1e-06 | pass |
| R3 | Beam deflection per mirror tilt, both axes, incidence 0 to 60 degrees | Rodrigues rotation of the mirror normal, vector reflection, central difference | 8 | 3.99e-11 (relative) | 1e-06 | pass |
| R3b | Level 1 pinhole crossings and walk ratio for any mirror angles | ray-matrix products | 50 | 4.44e-16 (relative) | 1e-09 | pass |
| R4 | ABCD system matrices and Gaussian q (Levels 3 to 7, 10, 11) | NumPy matrix products, complex q | 100 | 3.94e-16 (relative) | 1e-10 | pass |
| R4b | Level 5 relay power term C = delta/(f1 f2) | matrix product lens-gap-lens | 30 | 4.55e-14 (relative) | 1e-09 | pass |
| R5 | Level 10 power through the pinhole, rippled beam, offset and defocus | NumPy 2D FFT of the input field (1024^2), hard circular mask | 18 | 9.65e-04 (absolute) | 5e-03 | pass |
| R5b | Level 10 clean-beam reference Tclean | same FFT without ripples | 18 | 6.07e-04 (absolute) | 5e-03 | pass |
| R5c | FFT convergence of R5 (focal pixel halved: 2048^2 at the same input step) | grid refinement | 3 | 1.78e-04 (absolute) | 2e-03 | pass |
| R6 | Level 12 quarter- and half-wave plates on any input polarisation | NumPy Jones matrices R(-t) diag(1, e^iG) R(t) | 60 | 5.55e-16 (absolute) | 1e-12 | pass |
| R6b | Level 12 energy: the two PBS ports sum to the input | sum of port powers | 60 | 6.66e-16 (absolute) | 1e-12 | pass |
| R7 | Level 11 HG mode powers with mismatch, curvature, offset and tilt together (per axis, n <= 12) | numerical projection on SciPy Hermite polynomials (1601 points) | 24 | 7.77e-16 (absolute) | 1e-08 | pass |
| R7b | Level 11 transverse-order powers N = n + m (both axes misaligned and mismatched) | 2D product of the projections | 24 | 1.22e-15 (absolute) | 1e-08 | pass |
| R8 | Level 6 focal-spot peak (Strehl) with defocus and coma | NumPy FFT of a 4x finer pupil (256 px across) | 6 | 7.15e-03 (relative) | 2e-02 | pass |
| R9 | Level 13 Bragg efficiency against angular mismatch | NumPy sinc of the phase mismatch | 16 | 0.00e+00 (absolute) | 1e-12 | pass |
| R10 | Level 8 fringe contrast with both arms, one arm and no arm, every source and wavelength | spectrum summed, one arm phase scanned, (max - min)/(max + min) | 90 | 2.22e-16 (absolute) | 1e-06 | pass |
| R10b | Level 8 power on the screen and on the far card with both, one and no arm | field amplitudes 1/2 per arm, squared | 90 | 0.00e+00 (absolute) | 1e-12 | pass |
| R10c | Contrast of two beams of any powers and coherence | phase scan | 62 | 2.22e-16 (absolute) | 1e-06 | pass |
| R11 | Level 9 power of each arm at both outputs, every splitter, arms free or blocked | unitary 2x2 splitter matrices | 9 | 2.22e-16 (absolute) | 1e-12 | pass |
| R11b | Level 9 energy: both outputs together carry what the free arms bring, at every phase | sum over ports | 9 | 6.66e-16 (absolute) | 1e-12 | pass |
| R11c | Level 9 fringe contrast with unequal and blocked arms | phase scan of the matrix result | 9 | 5.48e-16 (absolute) | 1e-06 | pass |
| R12 | Level 7: light in the fiber exactly when the card is behind the facet where it is now (stage both ways) | distances added up by hand | 540 | 0.00e+00 (wrong cases) | 0e+00 | pass |
| R12b | Level 7: the completion rule asks for the way free to that facet | same | 540 | 3.45e-17 (m) | 1e-12 | pass |
| R12c | Level 7 played to the end: finished exactly when the card is behind the facet (1 um to 1 cm away) | sign of card minus facet | 108 | 0.00e+00 (wrong cases) | 0e+00 | pass |
| R13 | Level 11 incident, transmitted and detected light with the card before, inside and behind the cavity | sum over round trips of an ideal symmetric cavity | 24 | 2.22e-16 (absolute) | 1e-12 | pass |
| R13b | Level 11 light on a card inside the cavity (one pass of the entrance mirror, pi/F) | 1 - r from F = pi sqrt(r)/(1 - r) | 6 | 1.58e-02 (relative) | 2e-02 | pass |
| R14 | Level 10 power delivered to the meter and the output camera, card before and behind every part | noncentral chi-square CDF times the free way | 810 | 1.41e-13 (absolute) | 1e-09 | pass |
| R14b | Level 10 beam radius at the pinhole against the focus error (engine: a collimated beam on the lens) | ABCD through the lens, focus error from the true focus | 90 | 8.51e-03 (relative) | 2e-02 | pass |
| R14c | Level 10 collimated radius at the output | ABCD through both lenses | 30 | 8.58e-03 (relative) | 2e-02 | pass |
| R15 | Level 13 output displacement (beam radii) and direction (rad) over the sweep | ray matrices out to the tilted mirror and back | 324 | 1.39e-16 (absolute) | 1e-09 | pass |
| R15b | Level 13 efficiency of one pass over the sweep | phase-mismatched waves summed along the crystal | 324 | 1.75e-08 (absolute) | 1e-06 | pass |
| R15c | Level 13 double-pass power | efficiency squared times the displaced-beam overlap by quadrature | 324 | 1.58e-08 (absolute) | 1e-06 | pass |
| R15d | Level 13 dense sweep, 401 frequencies: how far the power falls below the weakest of centre and both ends | dense frequency scan | 108 | 0.00e+00 (relative) | 1e-09 | pass |
| R16 | Tolerances of Levels 7, 10 and 13 for every beam, wavelength and optic | the same condition solved with SciPy brentq on an independent formula | 492 | 1.63e-11 (relative) | 1e-06 | pass |
| R16b | Level 7: the worst mix of the three tolerances keeps at least 90% of the best | shortfall below 0.9 | 240 | 1.58e-12 (absolute) | 1e-09 | pass |

Notes from the same run (limits of the model, not of the numbers):

- Level 10 model form: the engine puts the focus exactly one focal length behind the lens; for the diverging laser beam it lies up to 212 um further on. The focus stage's zero is defined at the focus, so only the drawn lens position differs.
- Level 13 model form: the engine's weak-interaction efficiency eta0 sinc^2 against the full coupled-wave solution (Kogelnik) changes the double-pass power by at most 0.030 of the input inside the tolerances over the sweep. This is a limit of the model, not a numerical error.

These are independent calculations, not measurements: agreement means the engine computes its models correctly, not that
a real bench would read the same. Some share the model's equations (R3b, R4, R4b, R9, R13, R15) and check only their
evaluation; R1, R2, R3, R5, R7, R8, R10 and R16 use another formulation. The convergence of the numerics is checked by R5c and R8 (finer grids) and R15d (denser frequencies).

## 2. Optics-configuration coverage

`python tests/full_coverage.py`: every option the Optics panel offers, every combination, on Guided, Bench and Hard, each
solved by the reference expert. Each bench: finite start, not already complete, tolerances finite, first
instrument lit; once aligned every instrument lit; finished with no screw at its end.

| | |
|---|---|
| Optics configurations | 2,032 |
| Benches constructed | 6,096 |
| Expert attempts | 6,096 |
| Successful completions | 6,096 |
| Benches without an expert attempt | 0 |
| Configurations skipped (hole smaller than the beam, not offered in the app) | 320 |
| Starts (seeds) used | 1, 2, 3, 4, 5, 6, 7, one per bench |
| Failures | 0 |
| Duration | 11 s with 8 browsers |

Each bench is tried from one start, so this shows that every configuration can be solved, not that every start can. A
sampled mode (one difficulty in three) exists for quick checks and labels itself so.

| Level | Optics keys | Combinations | Not offered | Benches | Expert finished | Worst goal margin |
|---|---|---|---|---|---|---|
| 1 | beam, lambda, mount, hole | 50 | 46 | 150 | 150 of 150 | 0.099 |
| 2 | beam, lambda, mount, hole | 50 | 46 | 150 | 150 of 150 | geometric goal |
| 3 | beam, lambda, mount, hole, lensF, lensSize | 348 | 228 | 1044 | 1044 of 1044 | geometric goal |
| 4 | beam, lambda, mount, teleF2, lensSize | 144 | 0 | 432 | 432 of 432 | geometric goal |
| 5 | beam, lambda, mount, relay, lensSize | 144 | 0 | 432 | 432 of 432 | geometric goal |
| 6 | beam, lambda, mount, objective, expand | 216 | 0 | 648 | 648 of 648 | geometric goal |
| 7 | beam, lambda, mount, coupler | 72 | 0 | 216 | 216 of 216 | 0.071 |
| 8 | beam, lambda, mount, source | 72 | 0 | 216 | 216 of 216 | geometric goal |
| 9 | beam, lambda, mount, split | 72 | 0 | 216 | 216 of 216 | geometric goal |
| 10 | beam, lambda, mount, pinhole, filterF | 360 | 0 | 1080 | 1080 of 1080 | 0.073 |
| 11 | beam, lambda, mount, mmLens, finesse | 216 | 0 | 648 | 648 of 648 | 0.071 |
| 12 | beam, lambda, mount, input, extinction | 144 | 0 | 432 | 432 of 432 | 0.003 |
| 13 | beam, lambda, mount, rf, catF | 144 | 0 | 432 | 432 of 432 | 0.239 |

## 3. Light paths

Every instrument's place and the light it needs are listed in docs/OPTICAL_PATH_AUDIT.md. `tools/validation/light_path.js`
put the card just before, just behind and between all components in 128 setups: 5,504 card positions, 14,496 readings and
478 completion runs, 0 failures. Test group 31 repeats it on the rendered instrument pictures and both bench views of all
13 levels. `tools/validation/regressions_rc2.js` holds the 13 defects of rc.1: all fail on rc.1, all pass on rc.2.

## 4. Physics and scoring properties

`tools/validation/properties.js`: random states from a fixed seed. They sample; they prove nothing beyond the cases counted.

| Id | Property | Tested | Skipped | Unreachable | Result |
|---|---|---|---|---|---|
| P1 | power finite, nonnegative and never above the laser; instrument power never above what arrives; fractions in [0, 1] (random and end-of-travel states, all levels) | 156 | - | - | pass |
| P2 | blocked beam gives exactly zero at every instrument and the goal; readings scale linearly with laser power | 13 | - | - | pass |
| P3b | Level 13: a card between the AOM and the cat's eye blanks the double-pass output | 1 | - | - | pass |
| P3 | a card 1 cm behind the last place an instrument's light must reach leaves that instrument unchanged (aligned Bench start, one position for each instrument the card can get behind) | 28 | 0 | 4 | pass |
| P3c | Levels 8 and 9, whose instruments the card cannot get behind: at the end of its rail it stops one arm and leaves the other arm's light exactly unchanged | 4 | - | - | pass |
| P8 | readings follow the engine's own list of light paths (40 random card positions per level on Bench, random and aligned states): each branch of each picture and the meter read zero or exactly as without the card, and the level does not count as done while a needed branch is stopped. Consistency only; the list itself is checked by light_path.js, and for Level 7 by R12 | 520 | 1 | 4 | pass |
| P4 | performance never exceeds the reachable maximum (normalised value <= 1) near the optimum | 120 | - | - | pass |
| P5 | symmetry: +-offset and +-tilt couple the same; rotating the errors about the axis changes nothing (Levels 7, 10) | 253 | - | - | pass |
| P6 | monotonic: hole, fiber, pinhole, cavity TEM00 and Bragg efficiency fall as the error grows | 7 | - | - | pass |
| P7 | same seed same bench; replaying the action log gives the same state and score (Hard, with drift, one start per level); hold time in seconds independent of the time step (Levels 1, 7 and 10) | 16 | - | - | pass |
| S0 | an attempt that does not finish has no score and no stars | 67 | - | - | pass |
| S1 | scores stay in 0..1000; stars always follow the published thresholds and caps; no 3 stars below 900 or with direct hints; solution 0 stars; no mastery with hints | 193 | - | - | pass |
| S2 | four needless large turns before the expert plays lower the efficiency points (one start for each level and difficulty) | 39 | 0 | 0 | pass |
| S2b | one first turn split into 80 tiny ones does not raise the total score (Guided and Bench, one start for each level; largest gain 0 points; Hard is left out because its drift depends on the timing) | 26 | 13 | 0 | pass |
| S3 | mastery requires 3 different seeds (the progress page counts distinct seeds; browser test group 29 checks the page) | 1 | - | - | pass |
| S4 | an alternative valid strategy (instrument-only observer, its own order) finishes with full procedure points, no procedural or help cap (only the measured 3-star conditions may apply) and at least 1 star (Bench, Levels 1, 2, 3, 4, 9, 10 and 12, two starts each) | 13 | 1 | 0 | pass |

Skipped: could have been tried but gave nothing to compare. Unreachable: cannot be set up on this bench. "-": the property has no such cases.

- P3 and P8, unreachable: the screen and the far card of Level 8, the near camera and the far card of Level 9. Their light
  turns round at 0.95 m and 0.80 m, and the card's rail ends at 0.93 m and 0.78 m, so no card can stand behind it. P3c tests what is
  possible there. (The rc.2 report said "every instrument" for P3; it had left these four out without saying so.)
- P8, skipped: no random position happened to fall behind Level 5's pupil camera (P3 tests one).
- P8 compares readings with the engine's own list of places; section 3 is the check of that list from outside.
- S2b, skipped: the 13 levels on Hard, where drift changes the total either way (docs/SCORING_CALIBRATION.md, section 6).
- S4, skipped: one start of Level 12 that the observer did not finish.

## 5. Root finder

`tools/validation/solver.js`: 49 checks. Known roots from 1e-300 to 1.5e308, badly scaled and flat functions, 2,000 random power
laws, brackets as wide as double precision allows, and refusals with a reason for jumps, poles, values that are not finite, missing
brackets, too few steps and residuals above the caller's limit. Two of the checks show, on purpose, what it cannot detect: the solver
assumes a continuous function, and no finite number of evaluations can prove that (docs/PHYSICS_REFERENCE.md).

All 136,674 roots behind the tolerances of 1,404 benches on Levels 7 and 10 to 13 are the same numbers as in rc.2, with residuals of at
most 2.2e-12 against the limit of 1e-9. Reference R16 confirms the tolerances of Levels 7, 10 and 13 with SciPy.

## 6. Browser test suite

`python tests/run_tests.py`, on one Windows PC (Chrome 159), one full run each, no retries:

| Page tested | Run | Checks passed | Groups | Skipped | Crashed | Time |
|---|---|---|---|---|---|---|
| present page, `6582f32d6a4ecb38f461daa9663402f5b28a72e1d9284a844c4b19c268dc576a` | software WebGL | 528 of 528 | 34 | 0 | 0 | 10 min |
| rc.2 as reviewed, `0ae090e31f46392360d8a928f176e98025b4c6e01afd8913b662c1e65e8c30bc` | software WebGL | 517 of 517 | 33 | 0 | 0 | 11 min |
| rc.2 as reviewed, same page | graphics card | 517 of 517 | 33 | 0 | 0 | 9 min |

The present page has not been run on the graphics card or in the cloud.

| Part | Groups | What is checked |
|---|---|---|
| Completion, geometry, levels | 1, 3 to 13, 15 to 22 | card, block and clipping never complete, mirror gains, overlaps, pinhole, cavity modes, PBS energy, AOM |
| Scoring | 2, 14, 23, 24 | the 1000-point evaluation, stars and caps, observer par |
| Teaching | 25, 26 | Exam, question bank, hints, beam on/off, mount profiles, Explain |
| Interface | 27, 29, 33 | screen sizes 1366×650 to 390×844, 3D geometry and pixels, names and descriptions of the pictures, keyboard only, visible focus, reduced motion, touch, words beside colours |
| Progress | 14, 28 | trainee, versions, filters, report, damaged storage, failed save |
| Validation | 29, 30 | frame timing, offline, all scripts above |
| Light in the pictures | 31 | card and block against the rendered instruments and both views, all levels |
| Browser start, play-test forms and tools | 34 | locked port file, time plan, question sheets, analysis and scoring comparison on made-up rows |
| The checks themselves | 0, 32 | dist/ and manifest against the sources before anything runs; nine deliberately altered copies are all detected |

Drawing time on the test PC (RTX 4060 Ti), three separate things: JavaScript submission median 1.3 ms (95%: 2.2), finished by the GPU 1.3 ms (2.2), interval between frames 16.7 ms (17.2).
The frame interval is the screen's refresh, not the work OpticEZ needs.

## 7. Build reproducibility

`python tools/verify_build.py` builds the page again in memory and compares it byte for byte with dist/ and the
manifest; it changes nothing. The licence notices are inside the HTML and readable in the app.

## 8. Known gaps

- No comparison with a physical bench; no human data (MODEL_LIMITATIONS.md, docs/PLAYTEST_PROTOCOL.md).
- One PC, one browser. Phones by emulation only; no screen reader was used by a person.
- The results are from one Windows PC, not from GitHub Actions.
