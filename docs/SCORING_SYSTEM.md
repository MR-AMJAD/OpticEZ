# OpticEZ scoring (version 2)

Every finished attempt gets a score out of 1000, a star rating and a written breakdown. The code is
`src/engine/score.js`; every weight and threshold is in `AT.scoring.config` there. Scoring
version 1 (stars against par, 900 points) results are kept in the browser but shown apart and never
counted with version 2.

| Category | Points | What is measured |
|---|---|---|
| Final accuracy | 300 | E = 0.5·RMS + 0.5·worst of the final normalized errors (1 = the tolerance edge); share 1 − E². Where the level has an optical figure (meter power, coupling, TEM00, rejected port, double-pass power, pinhole transmission) a quarter of the share is that figure's position between the pass mark and the best these optics allow. |
| Stability | 200 | The final hold window, from the true optical state at every tick: 0.4 × (1 − excursion/0.5) + 0.6 × margin/0.5, where excursion is peak minus mean of the worst error and margin is 1 − peak; −0.1 for each drop out of tolerance after holding at least 1 s. The meter's detector noise is not used, so it costs nothing. |
| Procedure | 150 | Events. Major (−40): full power before the beam is aligned. Minor (−10 each): a knob run to the end of its screw (at most 3 counted), an aligned axis knocked back out (after 2 free), turning knobs with the beam blocked, turning a knob again while its mount is still creeping (Hard, after 3 free). Pressing a diagnostic control earns nothing by itself. Completion-invalidating conditions (card or block in the path, clipping, performance below the gate, unsettled mounts) stop the hold, so the level does not finish. |
| Movement efficiency | 150 | 0.6 × par / counted adjustments + 0.4 × useful travel / total travel. An adjustment is one gesture; each reversal inside a held drag adds one, and each full turn in one gesture adds one. Useful travel is the net turn of each knob from the start. The banner and the CSV export also give the plain counts: counted adjustments, knob travel, excess travel (travel beyond the net turn) and reversals. Par comes from simulated players, not from people. |
| Diagnostic reasoning | 100 | Assessment mode: the share of the level's questions answered right. Otherwise measured and labelled as such: the share of adjustments after which the knob's own target (or the worst error) was closer, mapped 0.3 → 0, 0.8 → full. |
| Independence | 50 | Help asked for, by kind: concept 0, instrument reading −5, direction −15, knob instruction −25, full solution −50. Guided mode shows the coach all the time and earns none. |
| Time | 50 | Active time (pauses, reading explanations and the optics or progress pages, a hidden tab, and the hold itself excluded) against the level's reference: full up to the reference, nothing at 4 × it. The reference is 20 s + 8 s × par unless the level sets one. |

## Stars

- under 500: completed practice, no star
- 500–749: one star, basic alignment
- 750–899: two stars, competent alignment
- 900 and over: three stars, excellent alignment, and only if the worst final error is at most 0.5 of
  its tolerance, the stability share is at least 0.8, no knob hit its screw end, there is no major
  fault and no direction or knob-instruction hint. Any of those caps the attempt at two stars.
- More than 5 direction and knob-instruction hints together cap the attempt at one star; showing the full solution gives no star.
- Guided stars are marked Guided and kept apart from independent ones.

## Mastery badge

An attempt is a mastery attempt when it scores at least 950 on Hard or in Assessment with no
direction, knob or solution hints, no major fault, an accuracy share of at least 0.9 and a stability
share of at least 0.9. It counts only on a start (seed) played for the first time on that level. The
badge needs three such starts on the same level.

## Hold times

Guided 5 s, Bench 10 s, Hard 15 s, Assessment 20 s (`hold` in each difficulty in `config.js`).

## What is not yet calibrated

The weights and thresholds are provisional. They were checked by simulation only (see
`docs/SCORING_CALIBRATION.md`), not with human players. The play-test protocol in
`docs/PLAYTEST_PROTOCOL.md` describes how to calibrate the reference times and the star thresholds
with real trainees.

## Simulated habits and laser safety

The procedure category rewards habits that are good practice on a real bench (low power while
aligning, beam unblocked while adjusting, not forcing screws to their ends). It is not laser-safety
training and does not replace an institution's laser-safety course, eyewear rules or local
procedures.
