# OpticEZ optical path audit (1.0.0-rc.2)

For every instrument on every level: where it stands, what the light crosses before it, and what must happen when that
light is stopped. The engine holds the same list (`detectors()` in each model, used by the numbers, the pictures, both
bench views, completion and score), and `tools/validation/light_path.js` checks it from outside. Names are the engine's; since rc.4 the app shows some of them as
the instrument they stand for: Level 8 "screen" is the interference camera, Level 9 "near screen" the camera 10 cm after BS2.

Last run: 128 setups (levels, difficulties and optics) in 256 states, 5,504 card positions, 14,496 instrument readings,
478 completion runs: **0 failures**.

What is checked at each position: just before and just behind every component and instrument (moving ones where they
really are) and between them. Instruments before the card must not change; those behind it must lose exactly the light the
card stops; a free arm must stay; interference must vanish with one arm; the block at the laser must make everything
dark; the attempt must finish only when the light arrives. 2,292 further states were not finishing states
to begin with, so for them only the readings were checked. Test group 31 repeats the check on the rendered pictures of all 13 levels.

**Observed and ideal values.** `bench.face(i)` is the real reading: what instrument i shows with the card and the block
where they are. `bench.face(i, false)` is the same call with the default written out. `bench.idealFace(i)` (the same as
`bench.face(i, true)`) is hypothetical: the picture as if card and block were out. Only Explain and tests of the optics use it,
and it is never shown as a reading. Up to rc.1 the ideal value was the default of `bench.face(i)`; rc.2 changed that. When
everything is dark, no instrument shows a number other than zero or "no light".

Distances are along the beam from the laser, in metres, with the default optics in one aligned state. A card at a distance
smaller than "needs light up to" darkens the instrument (or one branch of it).

## Level 1

Path: laser, M1, M2, iris 1, iris 2, meter.

Places: M1 0.2, M2 0.5, iris 1 0.7, iris 2 1.5, meter 1.6. Card positions tried: 80.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| iris 1 | 0.7 | M1, M2 | none | does not occur: one beam only | no spot |
| iris 2 | 1.5 | M1, M2, iris 1 | none | does not occur: one beam only | no spot |
| power meter | 1.6 | M1, M2, both irises | none | does not occur: one beam only | 0 |

## Level 2

Path: laser, M1, M2, rail iris at the near end, then at the far end.

Places: M1 0.2, M2 0.5, near end 0.6, far end 1.8. Card positions tried: 64.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| near end of the rail | 0.6 | M1, M2 | none | does not occur: one beam only | no spot |
| far end of the rail | 1.8 | M1, M2 | none | does not occur: one beam only | no spot |

One iris is moved between two places, so the near place never shadows the far one. No power meter: completion asks for light at the far end, not for a power.

## Level 3

Path: laser, M1, M2, iris, lens, camera.

Places: M1 0.2, M2 0.5, iris 0.7, lens 0.85, camera 1.6. Card positions tried: 320.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| back-reflection on the iris | to the lens and back: 0.85 | M1, M2, iris, lens face | lens back to the iris: a card anywhere between iris and lens stops it, on the way out or back | does not occur: one beam only | no returned spot |
| camera | 1.6 | M1, M2, iris, lens | none | does not occur: one beam only | no spot |

No power meter.

## Level 4

Path: laser, M1, M2, L1, L2, shear plate, camera.

Places: M1 0.2, M2 0.5, L1 0.6, L2 0.8525, shear plate 1.1, camera 1.55. Card positions tried: 384.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| shear plate | 1.1 | M1, M2, L1, L2 | none | does not occur: one beam only | no fringes, no reading |
| camera | 1.55 | M1, M2, L1, L2 | none | does not occur: one beam only | no spot |

L2 moves with its stage; its real place is used. The shear plate is inserted for a reading and passes the beam on. No power meter.

## Level 5

Path: laser, M1, M2 (galvo), L1, L2, shear plate, pupil camera.

Places: M1 0.2, M2 0.5, L1 0.6048, L2 0.9112, shear plate 0.97, pupil camera 1.1. Card positions tried: 384.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| pupil camera | 1.1 | M1, M2, L1, L2 | none | does not occur: one beam only | no spot; the yellow scan marker is a drawing, not light |
| shear plate | 0.97 | M1, M2, L1, L2 | none | does not occur: one beam only | no fringes, no reading |

Both lenses move; their real places are used. No power meter.

## Level 6

Path: laser, M1, M2, back aperture, objective, focus.

Places: M1 0.2, M2 0.5, back aperture 0.9, focus 0.945. Card positions tried: 448.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| aperture camera | 0.9 | M1, M2 | none | does not occur: one beam only | no spot |
| focal spot | through the objective: 0.945 | M1, M2, aperture, objective | none | does not occur: one beam only | no spot, no peak value |

The card between aperture and focus is allowed (0.900 to 0.945 m by default). On many real objectives this place is inside the barrel, so there it is a thought experiment. No power meter.

## Level 7

Path: laser, M1, M2, coupling lens, fiber facet on the focus stage, fiber, meter.

Places: M1 0.2, M2 0.5, coupling lens 0.85, facet at the stage zero 0.8545, facet where it is 0.8544. Card positions tried: 644.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| cap on the coupling lens | 0.8499 | M1, M2 | none | does not occur: one beam only | no spot |
| fiber output | into the fiber: 0.8544 | M1, M2, lens | none | does not occur: one beam only | dark |
| power meter | 0.8544 | M1, M2, lens, fiber | none | does not occur: one beam only | 0 |

The facet's real place moves with the stage. A card behind it is beside the fiber and stops nothing.

## Level 8

Path: laser, M1, M2, splitter; arm 1 to its mirror and back, arm 2 to its mirror and back; splitter; screen, far card.

Places: M1 0.2, M2 0.5, splitter 0.8, arm 1 mirror 0.95. Card positions tried: 208.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| screen | arm 1: 0.95, arm 2: 0.8 | M1, M2, splitter, both arm mirrors | each arm: mirror back to the splitter | one beam, no fringes, contrast 0 | dark |
| far card | arm 1: 0.95, arm 2: 0.8 | M1, M2, splitter, both arm mirrors | each arm: mirror back to the splitter | one spot | dark |

The card can be put in arm 1 (between splitter and mirror), where it stops both passes of that arm, or before the splitter, where it stops everything. Arm 2 leaves the rail and cannot be reached by the card alone; so "only arm 2 blocked" does not occur. The output leg is sideways. No power meter.

## Level 9

Path: laser, M1, M2, BS1; arm A over MA, arm B over MB; BS2; near screen, far card.

Places: M1 0.2, M2 0.5, BS1 0.6, MA 0.8. Card positions tried: 208.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| near screen | arm A: 0.8, arm B: 0.6 | M1, M2, BS1, MA or MB, BS2 | none | one beam, no fringes | dark |
| far card | arm A: 0.8, arm B: 0.6 | M1, M2, BS1, MA or MB, BS2 | none | one spot | dark |

The card can be put before BS1 (everything dark) or in arm A between BS1 and MA. No power meter.

## Level 10

Path: laser, M1, M2, input camera's pick-off, lens, pinhole, collimator, output camera's pick-off, meter.

Places: M1 0.2, M2 0.5, lens 0.7008, pinhole 0.716, collimator 0.816, output camera and meter 1. Card positions tried: 864.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| input camera | 0.7008 | M1, M2 | none | does not occur: one beam only | dark |
| output camera | through the pinhole: 1 | M1, M2, lens, pinhole, collimator | none | does not occur: one beam only | dark |
| power meter | 1 | M1, M2, lens, pinhole, collimator | none | does not occur: one beam only | 0 |

The pinhole's transmission is a property of the alignment and stays known to the engine; delivered power needs the whole path to the meter.

## Level 11

Path: laser, M1, M2, mode-matching lens, entrance mirror, cavity, exit mirror, photodiode (meter and scan) with the camera's pick-off.

Places: M1 0.2, M2 0.5, mode-matching lens 0.6092, entrance mirror 1.1, cavity centre 1.15, exit mirror 1.2, photodiode 1.25. Card positions tried: 784.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| cavity scan | through the cavity: 1.25 | M1, M2, lens, both cavity mirrors | the round trips in the cavity | does not occur: one beam only | flat trace, no peaks |
| camera behind the cavity | through the cavity: 1.25 | M1, M2, lens, both cavity mirrors | the round trips in the cavity | does not occur: one beam only | dark |
| power meter | 1.25 | M1, M2, lens, both cavity mirrors | the round trips in the cavity | does not occur: one beam only | 0 |

A card between the mirrors is physically possible and is allowed: it stops the resonance, so nothing is transmitted. The light reflected from the entrance mirror is not shown by any instrument. The lens moves on its rail; its real place is used.

## Level 12

Path: laser, M1, M2, quarter-wave plate, half-wave plate, polarimeter's pick-off, splitter; transmitted port to the meter, rejected port sideways.

Places: M1 0.2, M2 0.5, quarter-wave plate 0.62, half-wave plate 0.7, splitter 0.8, meter 0.95. Card positions tried: 576.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| polarimeter | 0.7 | M1, M2, both plates | none | does not occur: one beam only | no ellipse, no values |
| port meters | transmitted: 0.95, rejected: 0.8 | M1, M2, both plates, splitter | none | card behind the splitter: transmitted port 0, rejected port unchanged | both 0 |
| power meter | 0.95 | M1, M2, both plates, splitter | none | does not occur: one beam only | 0 |

## Level 13

Path: laser, M1, M2, splitter, AOM, lens, end mirror, then back through lens and AOM to the splitter and the output.

Places: M1 0.2, M2 0.5, splitter 0.6, AOM 0.75, cat's eye lens 0.9531, cat's eye mirror 1.1031. Card positions tried: 540.

| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |
|---|---|---|---|---|---|
| first-pass card | first pass: 0.75 | M1, M2, splitter, AOM | none | does not occur: one beam only | no spots |
| output camera | round trip: 1.1031 | M1, M2, splitter, AOM, lens, end mirror | end mirror, lens, AOM, splitter: a card anywhere behind the splitter stops it | first-pass card still lit, output dark | dark |
| power meter | round trip: 1.1031 | M1, M2, splitter, AOM, lens, end mirror | the same round trip | first-pass card still lit, meter 0 | 0 |

The lens and end mirror move with the stage; their real places are used.
