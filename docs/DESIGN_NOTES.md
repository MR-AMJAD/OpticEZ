# OpticEZ design notes

The choices made at each step of the build, kept for anyone who wants to know why the simulator behaves as it does.
The [README](../README.md) is the short version.

**This is a history, not a description of the present version.** Each section says what was true when it was written. These
statements were replaced later; the documents named on the right are the current ones:

| Written below | Now |
|---|---|
| Score out of 900, stars from moves against par, par from the reference expert | 1000 points in seven parts, par from an instrument-only player (docs/SCORING_SYSTEM.md) |
| 10 s hold on every level | 5, 10, 15 or 20 s by mode |
| Explain can be opened at any time | not in an Exam before its end |
| Beam drawn only to mirror 1 until the level is finished | always drawn on its real path, except in an Exam |
| Level 3: a tilt shifts the beam by t(n - 1)/n per radian | thick-lens trace (docs/PHYSICS_REFERENCE.md) |
| Level 6: 24 pixels across the pupil | 40 pixels |
| Levels 7 and 11: coupling from the product formula, tolerance at 0.18 of the 1/e value; Level 11 rings | exact overlap, tolerances solved on it; Hermite-Gauss orders per axis |
| Level 10: output from a 128 x 128 FFT | exact focal field of the rippled beam |
| No instrument reading depended on the card behind a splitter, pinhole or facet | every instrument follows the light that reaches it (docs/OPTICAL_PATH_AUDIT.md) |
| Name and licence not chosen | OpticEZ, MIT licence |

## Folders

- `src/engine/`: physics, knobs, scoring, the expert strategy and explain mode. It has no display code. A front
  end sends `turn`, `setCard`, `setBlocked`, `moveIris`, `setLaser`, `hint` and `tick` to
  `AT.createBench({ level, difficulty, seed })` and reads plain numbers back (`beamAt`, `face`, `offsets`,
  `state`, `score`, and `path` and `nominal` for drawing in 3D), so a Unity, Godot or three.js view can use the same rules. `AT.explain(...)` replays an
  attempt for explain mode. `face(i)` is what instrument i shows, with the card and the block; `idealFace(i)` is the
  picture without them, for Explain only. Level settings are in `config.js`, the score weights in `score.js`. `bench.js` holds the
  knob mechanics, clock and score that every level shares, with the two-mirror model of Levels 1 and 2;
  `lens.js` is the model of the lens levels 3 and 4, `relay.js` those of Level 5 (4f relay) and Level 6 (objective), `hard.js` those of Level 7 (fiber coupling) and Level 8 (Michelson).
- `src/ui/`: the browser front end. Every word on screen is in `strings.js`. `scene.js` is the 3D bench (parts in `hardware.js` and `optomech.js`), `layout.js` the page layout.
- `src/vendor/three.min.js`: the parts of three.js (r188) the 3D view uses, bundled once as
  `tools/vendor_three.md` describes. three.js is MIT licensed; its licence text is in `src/vendor/three-LICENSE.txt`.
  That is three.js's own notice, which its licence asks to keep with the code, not a licence for this project.
- `tools/build.py`: joins `src/` into the single HTML file. Run `python tools/build.py`.
- `tests/run_tests.py`: 34 groups of checks on the built file in headless Chrome or Edge (docs/VALIDATION_REPORT.md).
  Needs NumPy and SciPy and takes about 11 minutes. Add numbers to run only some: `python tests/run_tests.py 1 3`.
- `tools/plan_physics_checks.py`, `tools/plan_walk_overshoot_check.py`: the calculations that checked the
  plan's formulas (mirror knob gains, walk convergence ratio, pinhole transmission against numerical integration,
  ray model against Fresnel diffraction, 4f matrix terms, telescope curvature, fiber overlap, and overshooting
  by 1/(1 - r)). The Fresnel part of the first one takes about 30 s.

## Choices made in Milestone 1

- The 0.5 mm waist is at the laser exit, 0.2 m before mirror 1.
- Bench difficulty has backlash, crosstalk and 0.5% power meter noise. Hard adds 5% settling, drift of
  5 µrad per √minute plus a steady 3 µrad per minute, and a larger starting error.
- A 1/1000 turn step was added to the plan's 1/8 and 1/100. One 1/100 turn moves the spot on iris 2 by about
  0.26 mm, which is too coarse for the 0.1 mm target.
- T1 x T2 is within 0.4% of a Fresnel calculation when aligned. With the beam half on the edge of an iris it can
  be off by about 0.04 of the laser power.

## Choices made in Milestone 2

- Score out of 900: accuracy 500 (how far inside the target), moves 300 (par divided by your moves), time 100
  (full under 1 minute, nothing after 5). Minus 50 per hint at Bench and Hard, 50 for full laser power before
  the beam is aligned, 20 per knob run to the end of its screw. Results are kept in this browser only.
- Par is the expert's walk planned with the small-angle formulas, stopping at half the tolerance. The real expert
  stops at three quarters of it, so par leaves room for the 3D mirrors, crosstalk and drift. In test 4 the expert
  finishes every one of 6,000 starts within par.
- The laser starts at Low (0.1 mW). "Moving a component with the beam unblocked" is not scored yet: Levels 1
  and 2 have nothing to insert, and sliding the Level 2 iris with the beam on is normal practice. It comes with
  the lenses in Milestone 3.
- Level 2 uses one iris on a 1.2 m rail. It is finished when the height is within 0.2 mm at both ends and the
  beam is within 0.5 mm sideways, so it still passes the hole. The plan lists a camera for Level 2; the iris is
  used instead until the camera arrives in Milestone 3.
- Explain mode can be opened at any time after the first move, not only at the end.

## Choices made for the 3D view

- Built from simple shapes in code: an optical table with a 25 mm hole grid, the laser head, two kinematic mounts
  with brass knobs that turn with the knob settings, iris and meter on posts, the Level 2 rail, the card and a
  beam block. Blender models can replace the shapes later, one at a time.
- As in the top view, the beam is drawn only up to mirror 1 until the level is finished, then along its whole
  true path, so the 3D view never gives away more than a card would. Glowing spots show where light lands on the
  card and on the iris faces.
- Drag to look around, scroll or pinch to zoom, right-drag to pan. Dragging a brass knob sideways turns it
  (100 px is a quarter turn, Shift for ten times finer). Switch between 3D and the top view at the top of the
  panel; the choice is remembered. If a browser has WebGL turned off, only the top view is offered.
- The file is now about 700 KB, most of it three.js, and still works offline.

Name and licence are not chosen yet.

## Choices made for the mount knobs and the optics settings

- The 3D mounts are kinematic mounts drawn from code shapes: mirror in a front plate, springs
  pulling it back against a pivot ball and two fine-thread adjusters in the back plate, each with
  a knurled knob and an index mark. A knob moves along its screw by one pitch per turn; that travel
  is drawn 4 times larger so it can be seen. Hovering a knob shows its name.
- The Optics button opens a panel for beam diameter (0.5 to 3 mm), wavelength (405, 532, 633 nm),
  mirror mounts (1 inch or 2 inch) and iris hole diameter (1 to 4 mm). Applying restarts the same
  start number; results are kept per setting. The defaults are the bench as before.
- A 2-inch mount is modelled with twice the lever arm of a 1-inch one (50 mm against 25 mm, the
  same screw): half the tilt per turn and half the tilt range. These are typical round values, not
  a maker's specification. The 3D mount is drawn at twice the size.
- Starts are checked against the screw travel: the knobs start where the expert's whole walk stays
  0.3 turn inside the ends, and a start that no knob setting allows is drawn again. This changes
  the start knob readings of a few Hard starts on 1-inch mounts too.
- Holes smaller than the beam at the far end are not offered, because the iris model is a clipped
  Gaussian without diffraction. Small beams spread more, so a 0.5 mm beam needs at least a 3 mm hole.

## Choices made in Milestone 3 (lenses)

- On Levels 3 and 4 the two mirrors are already aligned and fixed; their knobs are drawn but not in play. The
  camera's dashed cross is the reference, where the beam landed before the lenses went in (as if marked earlier).
- Level 3: a plano-convex lens (f 150 mm, curved side to the laser) on an x, y mount carried by a kinematic tilt
  plate, so four knobs: lens x, y (0.254 mm per turn) and tip, tilt (10 mrad per turn). The camera is 750 mm after
  the lens, the back-reflection iris 150 mm before it. Finished when the camera spot is within 0.1 mm of the
  reference and the back-reflection within 0.3 mm of the iris hole. The back-reflection is the one from the
  curved face: 2β from tilt plus 2δ/R from decentre, as the plan gives, spread by that face acting as a convex
  mirror. A tilted lens also shifts the beam by t(n - 1)/n per radian (thickness 4 mm), so centring and tilt need
  a second round; this is the reason the expert centres first.
- Level 4: a 4x Keplerian telescope (L1 50 mm fixed, L2 200 mm). L2 is on a stage with a micrometer (0.5 mm
  per turn, steps of 1, 1/10 and 1/100 turn) and an x, y mount. The shear plate has 2 mm shear and a 260 µrad
  wedge, so fringes are 0.8 mm apart at 633 nm. Finished when the fringes are within 2° of the reference line and
  the camera spot within 0.1 mm. The laser beam is not perfectly collimated itself, so the best spacing is a
  little off f1 + f2; the level is judged on the fringes, not on the spacing.
- Par on the lens levels is the expert's own count on the same start aiming at half the tolerance, because the
  expert there reads the knob slopes from the model instead of a closed formula.
- Explain mode plots both readings in units of their tolerance, since they are different quantities (mm and
  fringe angle). Notes added: tilting before centring, the decentre moving the back-reflection, and moves that made
  their own reading worse.
- The Optics panel adds the lens focal length (Level 3: 100, 150, 200 mm), the telescope's second lens (150, 200,
  250 mm; the bench lengthens to fit) and the lens diameter (12.7 or 25.4 mm). In 3D, lens decentre, tilt and stage
  travel are drawn 4 times larger, like the screws.
- `LatheGeometry` was added to the bundled three.js parts for the lens glass.
- Not done here: the plan's "moving a component with the beam unblocked" penalty. On these levels the lens is
  adjusted in the beam on purpose, so the penalty needs a level where parts are placed; it waits for that.

## Choices made in Milestone 4 (relays and objectives)

- Level 5: a galvo stands where M2 was and scans the beam ±35 mrad in the horizontal. A 4f relay (L1 100 mm,
  L2 200 mm by default) images it onto the objective pupil (8 mm), where the pupil camera sits. Both lenses are on
  stages with micrometers (0.5 mm per turn). The pupil walk is 2Bθ over the scan, B taken from the galvo-to-pupil
  ray matrix (the plan's B = -(f2/f1)ε1 - (f1/f2)ε2 holds to first order; test 9 checks both). Finished when the
  walk is under 2% of the pupil and the shear plate (1 mm shear) shows the beam collimated within 2°. The pupil
  camera shows the streak of the sweep and the spot now, with a bar for the galvo angle, so the spot can be seen to
  move with the galvo or against it. Moving L1 sets the walk (f2/f1)² times as strongly as L2, so the expert
  steadies the spot with L1 and collimates with L2; each round shrinks the error by (f1/f2)².
- The Optics panel offers relays 100/200, 75/150 and 50/200 mm. A 1:1 relay is left out: there moving either
  lens does the same thing, so two stages cannot fix two errors.
- Level 6: M1 is aligned and fixed; M2 steers a beam already expanded (5x by default, 5 mm across) onto an
  objective in a kinematic tip/tilt mount that pivots 30 mm behind its back aperture. Decentre on the aperture is
  Lα - pτ (L = 400 mm from M2); the angle between beam and objective axis adds coma at a set amount per degree
  (0.3, 0.5, 0.8 λ RMS for the 20x, 40x and 60x objectives: a property of the design, chosen for the level, not a
  law). Finished when the beam is within 0.1 mm of the aperture centre and the coma under λ/14 RMS.
- The focal spot is the squared FFT (128 × 128, 24 pixels across the pupil) of the field in the back aperture:
  Gaussian beam, aperture edge, coma and the defocus set by the focus slider (±1.5 waves). Test 9 checks it against
  the Airy pattern, the Maréchal Strehl ratio and the z d/f focus walk of a decentred beam. The picture's exposure
  follows the brightest pixel, as camera software does; the readout gives the peak against a perfect focus.
- The objective's aperture is taken at its mounting shoulder and the focus 45 mm (the parfocal distance) after it,
  for drawing. The Optics panel offers the objective (20x, 40x, 60x) and the beam expander (3x, 5x, 7x).
- The top view now scales short benches to fit their height as well as their length.

## Choices made in Milestone 5 (fiber coupling and Michelson)

- Level 7: both mirrors are in play (four knobs) plus a focus screw on the fiber stage (0.254 mm per turn). An
  aspheric lens 350 mm after M2 (f 4.5 mm by default; 8 and 11 mm in the Optics panel) focuses onto a single-mode
  fiber with a mode radius of 2.15 µm at 633 nm (1.75 µm at 532, 1.4 µm at 405). Coupling is the plan's formula,
  times the size match 4/(ws/wf + wf/ws)² of the focused spot (from the Gaussian beam) and the fiber mode.
  Each error (spot offset, angle, focus) is judged against 0.18 of its 1/e value, so having all three in
  tolerance guarantees at least 90% of the best possible coupling (test 10 checks the worst case, 90.8%). Starts
  are set in units of those 1/e values, so Guided starts with a few percent coupled and Hard with nanowatts.
- Instruments: a cap with a cross on the lens (where the beam meets it), the light from the fiber's far end on a
  card, and the power meter, which auto-ranges (nW, µW, mW) on a log bar from 1 nW, because coupling spans six
  decades. The expert walks the beam: M2 onto the core, M1 for the angle, then focus, repeated.
- Level 8: M1 and M2 are fixed; the beam (expanded 4 times) meets a beam splitter, a fixed arm 1 mirror and an
  arm 2 mirror in a kinematic mount on a fine stage (50 µm per turn). Finished with under half a fringe across the
  beam and the arm mismatch within 90% contrast. The mount pivots at a corner, so tilting it also changes the arm
  length by 12.5 mm per rad (12.5 µm per mrad): with a short source that loses the fringes, so the order matters.
- Source: Guided and Bench use a HeNe (1.5 GHz wide: 90% contrast within about ±1.7 cm, so the arm length is
  easy); Hard uses a short-coherence source 20 nm wide (±1.7 µm), started 15 to 50 µm off, so the fringes must be
  searched for. The Optics panel can force either source on any difficulty.
- Instruments: the interference screen (fringes with their real spacing, the contrast at each point from the
  local path difference, and fringes finer than a pixel washed out) and a card 1 m away showing the two returning
  spots, which is how the tilt is found when there are too many fringes to see.
- The knob panel fits five knobs in one row. TubeGeometry and CatmullRomCurve3 were added to the bundled three.js
  parts for the fiber.

## Choices made in the first extra setups (Mach-Zehnder and spatial filter)

- Level 9, Mach-Zehnder: M1 and M2 are fixed and feed a square of side 20 cm: BS1, mirror MA (arm A, fixed),
  mirror MB (arm B) and BS2, which joins the arms. Arm B is steered with MB and with BS2 itself (a plate splitter
  in a kinematic mount), so the task is a beam walk like Level 1: MB for a screen 10 cm after BS2 (within
  0.05 mm), BS2 for a card 1 m after it (within 0.3 mm). Both arms are the same length. The knobs have six turns
  of travel so Hard starts still fit on 2-inch mounts.
- Instruments: the screen shows the two output beams added as fields, so shear, tilt fringes (λ/θ apart) and the
  contrast all appear together; the far card shows the two spots, arm B dimmer when the splitters are not 50:50.
  The Optics panel offers 50:50, 70:30 and 90:10 splitters; the best contrast 2R(1-R)/(R²+(1-R)²) is shown there.
- Level 10, spatial filter: a 16 mm lens on a focus screw, a 20 µm pinhole on an x, y mount, then a 100 mm
  collimating lens and a power meter. The input beam carries fixed ripples (dust and scratches: periods 0.3 to 1
  beam radius, 4 to 9% each). The output is calculated with Fourier optics, not rays: the beam (with ripples and
  the defocus phase) is transformed to the focal plane by FFT (128 x 128), masked by the pinhole (edge pixels by
  the area inside the hole) and transformed back. Power through it agrees with the Gaussian disc integral within
  0.6% (test 11). The focal field is kept between pinhole moves, so only one transform runs per move.
- Tolerances: each error alone may cost 5% of the best power. Starts are set in tolerances (Guided 2 to 3.5,
  Bench 3.5 to 6, Hard 6 to 10), capped by the knob travel, so every pinhole and lens choice is the same puzzle.
  The beam meets the lens slightly off axis, so refocusing moves the spot sideways and the pinhole must follow.
- Optics panel: pinhole 10, 15, 20, 30 or 50 µm (with its size compared to the focused spot, and a warning when
  it clips the beam or lets ripples through) and lens 8, 16 or 25 mm.

## Choices made in the last extra setups (Fabry-Perot, polarisation, AOM double pass)

- Name: OpticEZ, "optical alignment made easier to learn" (page title, top bar, this README). The level menu
  names were shortened a little so the top bar still fits one line on a 1366 px laptop.
- Level 11, Fabry-Perot cavity: two mirrors of radius 250 mm, 100 mm apart (waist 142 µm at 633 nm, transverse
  modes 0.295 of a free spectral range apart), a 400 mm mode-matching lens on a rail (25 mm per turn) and both
  steering mirrors. The scope shows the piezo scan over 1.25 free spectral ranges: one peak per mode order, its
  height the power in that order. Offset and tilt fill order k with e^-A A^k/k! (a coherent state of the
  Hermite-Gauss modes); a waist of the wrong size or place fills the Laguerre-Gauss rings, order 2p, with
  (1-ρ²)ρ^2p. Test 12 checks both by projecting fields onto the modes numerically. The camera behind the cavity
  shows the mode of the tallest peak. TEM00 power uses the Level 7 formula with the cavity waist as the mode;
  tolerances at 0.18 of each 1/e value (at least 90% of the best). Optics panel: lens 300/400/500 mm, finesse
  100/300/3000 (only the peak width).
- Level 12, waveplates and PBS: light from a fiber, elliptical (ellipticity 10 to 30 degrees, any azimuth), then a
  quarter-wave plate and a half-wave plate in rotation mounts (fine screw 5 degrees per turn) and a polarising
  splitter. Jones calculus. Each error alone may send 0.1% to the rejected port. The polarimeter draws the
  ellipse before and after the plates with each plate's fast axis; the port meters show the rejected port on a
  log scale with the splitter's own leak marked. Quarter-wave starts stay within 30 degrees of the ellipse axis,
  where turning still changes the ellipticity steadily. Optics panel: input from a fiber or straight from a
  laser (linear), splitter extinction 100, 1000 or 10000 to 1.
- Level 13, AOM double pass: splitter, quarter-wave plate, AOM (80 MHz, 4200 m/s, 10 mm interaction length,
  85% peak efficiency) on a rotation stage, and a cat's eye (lens and mirror on one rail carriage, 5 mm per
  turn) with a tip/tilt mirror. Bragg efficiency η0 sinc²(Lδ/Λ), passed twice. The cat's eye round trip is
  [[-1, -2e], [0, -1]], so the output walks 2e times the first order's turn when the RF is swept ±10 MHz; the
  output camera shows both ends of the sweep. A mirror tilt α moves the output 2fα. Tolerances: each error alone
  may cost 5% of the best double-pass power, the walk at most 0.1 beam radius. AOM starts stay inside the
  first zero of the Bragg curve. Optics panel: RF 80 or 200 MHz, cat's eye lens 100, 150 or 250 mm.

## Blender models

- `tools/blender/build_models.py` builds the bench parts in Blender and writes `src/models/opticez.glb`
  (about 320 KB): laser head, post holder on its base, the two plates of the kinematic mount, iris housing, power
  meter head, camera, AOM, and the platform under the cubes. Run it with Blender 4.2 or newer
  (`blender -b -P tools/blender/build_models.py`) or with the `bpy` module (`pip install bpy`). It was built
  with Blender 5.3.1.
- `tools/build.py` embeds the file in the page as base64, and three.js's GLTFLoader (now in the bundle) reads it,
  so the app is still one offline file. Each mesh is named part_material, and the page gives it its own
  material, so the models and the code shapes look alike.
- The parts sit where the code shapes were, with the same origins and axes (the export keeps the 3D view's y-up
  coordinates). Everything that moves or is turned (knobs, screws, lens rings, the mirror) is still drawn in
  code, so dragging and the simulation are unchanged. If the models are missing or cannot be read, the code
  shapes are drawn instead.
- No vendor CAD files are used, so there is nothing to check against Thorlabs or Newport terms.

## Finishing milestone (Milestone 6)

- **Aligned banner.** When a level is finished, a small banner shows "Aligned!", the stars, the score and
  moves against par, with Next level, Play again, Explain, Progress and Close. Stars: 3 at or under par, 2 within
  twice par, 1 for any finish (`AT.stars` in `config.js`; `bench.score().stars`). No animations or badges.
- **Progress page** (Progress button or P): best stars and score for all 13 levels x 3 difficulties, from the
  results kept in this browser. Choosing a cell starts that level and difficulty with a new start number.
- **Instructor export:** on the Progress page, "Export results" saves a CSV file (opens in Excel; UTF-8 with a
  byte order mark) with every finished attempt: the trainee's name, date, level, difficulty, start number,
  score, maximum, moves, par, stars, time and the optics used. Nothing leaves the computer.
- **Sound:** off by default; switched on under Settings on the Progress page. A short two-tone chime when a
  level is finished and a soft knock when a knob reaches the end of its screw, made with the Web Audio API (no
  sound files).
- **Keyboard:** besides 1 to 5, arrows and C, B: L laser, H hint, E explain, O optics, V 3D or top view, R restart,
  N new start, P progress page, Esc closes a window. The list is on the Progress page. Every button is reachable
  with Tab.
- **Languages:** text is taken from `AT.strings.en` merged with the chosen language, so a partial translation
  works; a language is one file in `src/ui/lang` (see the README there). The choice appears on the Progress page
  once a second language exists.
- **Not finishing although it looks aligned** (a play-test report from a phone, Level 1, laser on Full): at full power
  the spot glares and fills the iris hole, so a beam 0.2 to 0.3 mm off looked centred. Zoomed-in iris views are
  now exposed like a camera (the spot never saturates) and draw a thin outline where the spot is at half its
  peak. When the knobs are left alone for 3 s but the beam is not inside, the note says which target is out and
  by how much (mm on Levels 1 and 2, times the tolerance on the others) and warns about glare on Full. Inside the
  target it counts down the 10 s hold.
- **Top bar:** a Progress button was added; "Block beam" became "Block" and two level names were shortened so the
  bar still fits one line at 1366 px with three-digit move counts.
- **Redraw-speed test:** now one redraw per animation frame, as the page runs; instruments must stay under 16 ms,
  and the 3D part is judged only on a graphics card (with software WebGL it is reported). The 13 failures on
  the Windows test PC came from the old tight loop with forced software WebGL.
- Test 14 covers all of this.

## Beam drawing and checks after a Level 7 play-test report

- **The beam is drawn along its true path on every level, in both views,** from the laser through M1 and M2 to
  where the light really ends: the camera, meter, fiber, objective or cat's eye mirror, the card or beam block if
  they are in, or the first iris plate or mirror edge that stops nearly all of it. Earlier the beam was drawn only
  up to M1 until the level was finished, so nothing could be read off the views; the play tester found the missing
  M1 to M2 segment confusing. At bench scale millimetre errors do not show, so the views still give nothing away that the
  iris faces and card do not.
- Michelson and Mach-Zehnder side arms and the AOM output light up in the top view too, and the unlit (dashed)
  path stops where light ends.
- Level 7: the fiber focus stage was drawn 160 times its travel, so at the end of its screw the fiber seemed to
  fly away from the lens; it is now drawn 20 times. A second power meter standing in the beam on Levels 7 and 10
  was removed (the meter is at the far end of the fiber, or after the collimator). Level 13: the beam now goes to
  the cat's eye lens and mirror, the rail carriages of Levels 11 and 13 move at true scale, and their knobs no
  longer drift away.
- When a knob reaches the end of its screw the note says so and to turn it back. Every start is solvable without
  reaching a screw end (checked: 150 starts per level at Bench and Hard, the expert never hits one). Levels 7, 10
  and 11 say what to do when almost no light reaches the meter (for the fiber: leave the focus alone until there
  is signal). The meter shows "< 0.01 nW" instead of 0.00 nW.
