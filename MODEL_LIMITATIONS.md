# OpticEZ model limitations

> **Status of this release: OpticEZ 0.9.0, Public Preview**, the first public version.
> OpticEZ is an educational optical alignment simulator. It uses documented physical models and
> approximations, and its numerical calculations have been checked against independent references. It has not yet
> been experimentally compared with a complete physical optical bench, and human learning effectiveness has not yet
> been established. Scoring and star thresholds are provisional. Automated expert solvability does not establish human
> usability. The reviews so far were AI-assisted, which is not academic peer review. OpticEZ does not replace
> institutional laser safety training or supervised laboratory instruction, and completing it does not establish
> that anyone is qualified to operate a real laser system independently.

OpticEZ is a training simulator. Its optics are textbook models chosen so that the readings a trainee
sees behave the way a real bench does, and the numbers are checked against independent calculations
(SCIENTIFIC_VALIDATION.md and docs/VALIDATION_REPORT.md). It is not a model of any particular product, it contains no measured
data, and it has not been compared with a physical bench or tested with people. Each limitation is
classified as in the review: **simplified educational model** (a deliberate simplification),
**numerical limitation**, **experimental approximation** (typical values, not measured), **unverified
assumption** (needs human or bench data).

## Throughout

| Limitation | Class | Effect |
|---|---|---|
| Paraxial, scalar Gaussian optics, TEM00 laser with M² = 1 | simplified educational model | No aberrations of mirrors; lens aberrations only where a level models them (Level 6 coma). |
| Diffraction from hard iris edges drawn as a blur, not computed | simplified educational model | Iris views show where the light is, not the Fresnel rings. |
| Detector noise on cameras is a fixed dark pattern of about 1% of full scale; no shot noise, read noise or ADC steps | simplified educational model | Pictures do not flicker; a camera shows exactly the engine's intensity plus the same faint pattern every time. |
| Mount values (pitch, lever arm, backlash 0.02 turn × mount profile, crosstalk 3 %, creep, drift) | experimental approximation | Typical of 1-inch kinematic mounts, not a specific product. |
| Meter noise is 0.5% Gaussian on the reading (Bench and Hard), averaged over 0.3 s, with a 1 nW floor; no shot noise, no ADC steps | simplified educational model | Readings are shown to three significant figures, the resolution this noise supports. |
| Air currents, temperature, vibration not modelled, except the slow drift and creep on Hard | simplified educational model | |
| Par and time references from simulated experts, not from people | unverified assumption | See docs/SCORING_CALIBRATION.md and docs/PLAYTEST_PROTOCOL.md. |
| The card and the block are thin, opaque and larger than the beam; nothing scatters from them and no light leaks past | simplified educational model | A card in one arm of an interferometer removes exactly that arm. |
| Pick-offs that feed side instruments (Level 10 cameras, Level 11 camera, Level 12 polarimeter) take no light from the beam | simplified educational model | Their readings are the beam's at that place. |
| Star thresholds (500/750/900) and score weights | unverified assumption | Chosen from simulated players; to be checked by the play test. |

## By level

| Level | Limitation | Class |
|---|---|---|
| 1, 2 | Beam steering exact in 3D; iris power from the Gaussian aperture integral; diffraction after the iris not computed | simplified educational model |
| 3 | Thick plano-convex lens to first order in tilt; astigmatism and coma from tilt left out | simplified educational model |
| 4, 5 | Thin lenses; no spherical aberration; shear plate reads the wavefront radius only | simplified educational model |
| 6 | Scalar FFT focus, 128² grid, 40 pixels across the pupil (Strehl within 0.7 % of a 4× finer grid); coma per degree is a level setting, not a lens design; the card can stand between the aperture plane and the focus, which on many real objectives is inside the barrel; above NA ≈ 0.6 a vector (Richards-Wolf) model would be needed | simplified educational model, numerical limitation |
| 7 | The light must reach the facet where the stage has put it, so a card within the stage's travel of the nominal facet may be before or behind it; fiber mode taken as Gaussian; lens aberrations and Fresnel losses left out | simplified educational model |
| 8 | Both arms and the splitter lossless and equal (50:50); a blocked arm leaves the other arm's beam without fringes; fringe count and contrast; beam overlap on the detector not modelled beyond that; Gaussian spectrum for the short-coherence source | simplified educational model |
| 9 | Summed fields on a grid; splitter loss left out | simplified educational model |
| 10 | Clean-beam power for the meter; exact focal field of the rippled beam for the cameras; the focus is put one focal length behind the lens, while the slightly diverging beam focuses up to 0.21 mm further on (the stage's zero is defined at the focus, so no reading changes); starts within 60 zR, beyond about 100 zR the 64-pixel output image is under-sampled (meter unaffected) | numerical limitation |
| 11 | Exact Hermite-Gauss decomposition per axis (orders 0-12 shown); the input mirror substrate's lensing left out; the cavity is not scanned in time (mode powers shown directly); a card between the mirrors is treated as a complete interruption: no resonance, no transmitted light on any instrument (a card after one mirror pass would really let up to about π/F of the input reach it, but nothing gets past it) | simplified educational model |
| 12 | Ideal waveplates (exact retardance, no wavelength dependence); PBS described by one extinction ratio | simplified educational model |
| 13 | Weak-interaction sinc² Bragg efficiency, which differs from the full coupled-wave solution by at most 0.030 of the input inside the tolerances; both passes have the same peak efficiency, while in a real cat's-eye double pass the second pass can be weaker (beam size, angle and polarisation differ); deflection change with AOM tilt (second order), RF power and transducer bandwidth left out | simplified educational model |

## Expert and scoring

- The reference expert uses the true state; it plays the explain mode and checks that every start is
  solvable. The observation-based expert (src/engine/observer.js) uses only instrument readings and
  sets par. It solves every Bench start of most levels, but is slow or incomplete on Level 7 Hard and
  Level 11 (Bench and Hard), where the easier difficulty's par is used; the Level 7 Bench par (339) is
  the median of the 8 of 10 starts it solved, so it leaves out the hard ones. See docs/SCORING_CALIBRATION.md. People may do better or
  worse: **unverified assumption** until the play test.
- The diagnostic-reasoning points outside the Exam are a measured proxy (how often a turn improved the
  knob's own target), not a test of understanding.
- Mastery (950 points on Hard or Exam, on 3 different first-seen seeds) is a practice badge, not a
  certification.

## Browsers and devices

OpticEZ is tested automatically in Chrome and in Edge on one Windows PC, with its graphics card and with
software WebGL. Firefox was not installed on the test PC and has **not been tested**; Safari has not been
tested either. Phone layouts were checked by emulating phone screens in Chrome (size, touch, user agent); no
physical phone or tablet has been tested.

## The 3D bench (rc.3)

* The bench is a drawing of the engine's state, not a second simulation. Only what the knobs moved is drawn; the
  hidden start error is not, so the drawn mirrors look aligned at the start (as on a real bench, a small error
  is not visible by eye). The magnified-motion option draws knob motion three times larger and says so.
* The engine tilts each mirror about its centre; the drawn mount tilts the moving plate about its pivot ball.
  The largest difference is 0.76 mm along the mirror normal at full travel of both screws (docs/MECHANICAL_MODELS.md).
* The beam is drawn with the engine's width along the engine's path and stops where the engine says the light
  stops. Light scattered by edges, ghosts of the AR coatings and the cavity's multiple reflections are not drawn.
* Mirror reflections are a planar reflection of the scene (one per mirror at medium and high quality, none at low),
  redrawn when the view moves; they do not reflect each other, and the beam is not drawn in them, so a mirror never
  shows a beam path that does not exist. Glass shows the studio light only.
* Dimensions are typical of each kind of part, not of any product. The lens close-up is drawn to scale.

## The instruments (unchanged since the internal build rc.5)

The engine gives each instrument numbers: beam positions, sizes and powers, mode amplitudes, polarisation states.
Turning them into pictures is a display model, checked against the engine (tests, groups 35 and 38 to 43) but not
a model of any particular camera. What the pictures simplify:

* **Exposure.** There is no single rule for all cameras:
  * The beam, alignment, pupil, interference and AOM cameras have a fixed exposure set for Low laser power (the
    beam at 85 to 92% of full scale, the spatial-filter cameras at 62% for a clean beam, the AOM output at 62%).
    Full power saturates them, as it would a real camera: saturated pixels are drawn red, and the picture, its text
    and its accessible name say "Saturated". A real camera would let you change the exposure; here it is fixed.
  * The **focal spot (Level 6)** is auto-exposed: scaled to its own brightest pixel, and drawn as the square root of
    the intensity so that the weak diffraction rings are visible. Its picture says "Auto exposure" and "√Intensity".
    It therefore shows the shape and width of the spot, never its power; its section curves are linear.
  * The **mode camera (Level 11)** has a gain that doubles until the picture is bright enough; the gain is written on
    it. Without light it shows its dark pattern at the TEM00 field size, with no gain (rc.4 sized the dark field by
    the strongest mode, which the start decides).
  * The **far cards (Levels 8 and 9)** are exposed for both arms together, so overlapping spots stay in range; one arm
    alone is half as bright.
* **Sections.** The curves along the bottom and left of a camera come from the same pixels as the picture: through
  the yellow cross (the centre of the drawn spot) on the Level 3 and 4 beam cameras and the Level 6 aperture camera,
  central (along the crosshair) on every other camera.
* **Far cards (Levels 8 and 9)** show the light of the two beams added without interference: the phase averaged
  sum. Real far-field fringes are not drawn on the card; the interference camera shows them.
* **The cavity scan (Level 11)** is a picture of the resonances, not a detector trace in time. Each transverse mode
  order is a Lorentzian peak at first + N·(Gouy spacing) of a free spectral range, half width 1/(2F) of a range,
  height the share of the input light in that order. The exact Airy line is Lorentzian near its top: drawn this way the line differs
  from the Airy line by at most 0.015% of the peak at F = 100, and less at higher finesse (test group 43). Orders add as powers; orders under 0.01% are left out; each pixel column shows the highest point
  of each line in it (a real oscilloscope would average); peaks up to one range beyond either end of the scan are
  included so that their flanks show.
* **The AOM orders (Level 13)** are two Gaussian spots at the angle each order leaves the crystal, with the power
  the Bragg formula gives; their percentages are shown in Guided only, and the order names are fixed marks that stay
  (grey) when there is no light. The RF-swept output camera is a double exposure at the two ends of the sweep; while
  it is dark its field is set by the target ring alone.
* **The polarimeter (Level 12)** stands behind the half-wave plate. Bright: the ellipse after both plates; faint: the
  light going into the quarter-wave plate. The state between the plates is not drawn (Guided gives its ellipticity in
  words). Convention: E(t) = Re[(Ex, Ey)·e^(−iωt)], drawn looking along the beam (the light travels away from the
  viewer) with x to the right and y up, 0° on the splitter's transmission axis. S₃ = −2 Im(Ex·Ey*) = S₀ sin 2χ, and
  S₃ > 0 turns counterclockwise as drawn; someone looking into the beam, towards the source, sees the same light
  turn clockwise. Note that (x right, y up, propagation away from the viewer) is a left-handed set of axes; no name
  (left or right circular) is used, because the two naming conventions in textbooks disagree. Stokes parameters are
  written in Guided only. Without light the dial is empty: no traces and no plate marks.
* **The splitter meters (Level 12)** show each port's power and share of the light arriving. The dashed mark on the
  rejected port's logarithmic bar is the splitter's own leak, ε = 1/(ER + 1) of the light (rc.4 drew 1/ER), which no
  alignment can remove. The goal counts only what the plates send across the axis (each error within
  asin(√0.001) = 1.81°, both together at most 0.3%), not this leak.
* **Without light** every instrument shows the same picture for every start: the field, scale bar, marks, notes, gain
  and accessible name come from the chosen optics only (test group 39).
