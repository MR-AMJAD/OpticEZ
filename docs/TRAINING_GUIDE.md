# OpticEZ training guide

For trainees. Open `dist/AlignmentTrainer.html` in Chrome, Edge or Firefox; nothing to install, no
internet needed. Your results stay in this browser.

## The bench

Each level is a small laser setup. You turn the knobs of real-style kinematic mounts and lens stages;
the instruments (irises, a card, cameras, a power meter, a shear plate, fringe screens) show what the
light does. The level finishes when every target is inside its tolerance, the light reaches the last
instrument (card out, beam unblocked), and you keep your hands off for the hold time:
Guided 5 s, Bench 10 s, Hard 15 s, Exam 20 s.

Controls: drag a knob round, use its step buttons, or the keyboard (1-5 pick a knob, arrows turn it,
Shift for 1/1000 turn; C card, B block, L laser power, H hint, E explain, V 3D or top view, P progress).

## Difficulties

| Mode | What changes |
|---|---|
| Guided | A coach names the knob and direction all the time. Small starts, no backlash. For learning the controls and the method; no independence points. |
| Bench | Real-size errors, backlash, crosstalk. Notes say which instrument is off, never by how much. |
| Hard | Larger starts, mounts that settle (creep) and drift; 15 s hold. |
| Exam | Hard, 20 s hold, no hints, the beam line not drawn in the views, three questions about the setup after the hold; Explain opens only at the end. |

## Hints (cost to the independence score)

The hint button climbs a ladder: first what to look at (instrument reading, 5 points), then which
way (direction, 15), then which knob (25); the full solution costs 50 and gives no star. Concept
explanations are free. More than 5 direction or knob hints caps the attempt at one star.

## Your score (1000 points)

Accuracy 300, stability during the hold 200, procedure 150 (for example, no full laser power before
the beam is aligned), movement efficiency 150, diagnostic reasoning 100, independence 50, time 50.
Stars at 500, 750 and 900; three stars also need every error within half its tolerance, no direct hints, a steady hold, no screw run to its
end and no major fault. The banner after each finish says what each category measured and what the
next star needs. Details: docs/SCORING_SYSTEM.md.

## Suggested path

1. Guided Level 1 and 2: learn the beam walk (M1 to the near iris, M2 to the far one, repeat).
2. Bench Levels 1-4: mirrors, then lenses (centre with the camera, tilt with the back reflection).
3. Bench Levels 5-7: relays, objectives, fiber coupling with only a meter.
4. Bench Levels 8-13: interferometers, spatial filter, cavity, polarisation, AOM.
5. Hard on each level, then the Exam. Mastery is 950 points on Hard or Exam on three different starts.
6. Change the optics (Optics panel: beam size, wavelength, 2-inch mounts, lens and pinhole choices)
   to practise transfer to setups you have not seen.

Use Explain after a finish to compare your attempt with the expert's, see your first major
mistake and read the physics of the level.

## What it does not teach

Real optics are dirtier: dust, scattered light, wobbling posts, laser safety. Use OpticEZ to learn the
method and the reading of instruments, then practise on a real bench under supervision.
Laser safety training is not part of OpticEZ. See MODEL_LIMITATIONS.md.
