# Quick start

1. **Get OpticEZ 0.9.1.** [Launch in a browser](https://mr-amjad.github.io/OpticEZ/) or use either the single file `OpticEZ_0.9.1.html` from https://github.com/MR-AMJAD/OpticEZ/releases
   (`dist/AlignmentTrainer.html` in the source): it is the whole program, with no install and no account. Or with Python:
   `pip install OpticEZ` once, then `opticez` whenever you want to start it. Both work offline afterwards.
2. **Open it** in Chrome or Edge (tested); the `opticez` command opens your default browser by itself. Firefox and Safari have not been tested yet.
3. **Pick an experiment** with the Experiment list at the top left. Start with Level 1 on **Guided**: a coach says
   which knob to turn.
4. **Turn the knobs.** Drag a knob round in the 3D view or in the Adjustments panel, or use its arrow buttons. The
   step buttons set 1/8, 1/100 or 1/1000 of a turn. Keyboard: 1 to 5 pick a knob, arrows turn it, Shift for finer.
5. **Read the instruments** on the right: irises, cameras, a power meter and, on later levels, interference
   cameras, a cavity scan, a polarimeter or diffraction orders. Every picture comes from the simulation; **Details**
   says what each one shows and how to read it. **Enlarge** makes them bigger.
6. **Use the card** to see the beam at any place along its path, and **Block** to check what each instrument shows
   without light.
7. **Hold it.** When every target is inside its tolerance, keep your hands off for the hold time. The result shows
   the score, its parts and what to try next. **Explain** compares your moves with the expert's.
8. Move up to **Bench** (no coach), **Hard** (mounts settle and drift) and **Exam** (no hints, no beam drawn,
   questions at the end).

Results stay in your browser. **Progress** shows them, exports a CSV and prints an instructor report.
**Feedback** prepares a report you can save or copy (PRIVACY.md). The **i** button opens *About the physics*.

OpticEZ is a simulator for learning alignment. It does not replace laser safety training or supervised work in a
laboratory.
