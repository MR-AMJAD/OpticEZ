# Adaptive optics laboratory: a plan for a later version

**Planning only.** Nothing described here exists in OpticEZ 0.9.0. No version and no date is promised, and it must not
delay or change the current release. Levels 1 to 13 and their physics stay as they are.

## The idea

One learning loop, built up over seven levels:

1. An unknown aberration is generated.
2. The learner measures a simulated detector response.
3. The wavefront is estimated from the measurement.
4. The aberration coefficients are reconstructed.
5. A correction is applied.
6. The residual optical error is measured.
7. The focal image is seen to improve, or not.

| Level | Experiment | The learner's task | Instrument |
|---|---|---|---|
| 14 | Interactive Zernike aberrations | recognise and cancel single modes, then a mixture | pupil phase map (Guided only), focal camera |
| 15 | PSF, MTF and Strehl ratio | judge image quality with three measures and say where they disagree | focal camera, MTF curve |
| 16 | Shack-Hartmann wavefront sensing | set lenslets, exposure and reference; read the spot displacements | lenslet camera |
| 17 | Wavefront reconstruction | choose the number of modes; see noise, fitting and aliasing | slopes, coefficients with error bars |
| 18 | Manual deformable mirror correction | flatten the wavefront with a few actuators | mirror map, sensor, focal camera |
| 19 | Closed-loop adaptive optics | choose gain and delay for a moving aberration; keep the loop stable | residual against time |
| 20 | Sensorless adaptive optics | correct with the image alone | focal camera, metric |

## Proposed models

**Pupil and modes.** Unit disc, complex field `P(ρ,θ) = A exp(iφ)`, `φ = (2π/λ) Σ a_j Z_j`. Zernike polynomials in Noll's
order and normalisation (each mode has an rms of 1 over the disc), coefficients in nanometres rms of wavefront. The
convention is stated on the screen, because OSA/ANSI order and other normalisations are common. Piston is not measurable
and is never scored; tip and tilt are reported apart.

**Focal image.** Fraunhofer diffraction, `PSF = |FFT(P)|²` on a zero-padded grid, scalar and monochromatic. MTF as the
modulus of the transform of the PSF, divided by its value at zero. Strehl ratio as the peak of the PSF over the peak of the
same pupil without aberration. The Maréchal form `S ≈ exp(−σ²)`, σ in radians rms, is shown as an approximation beside
it, with the range in which it is close (roughly σ below 1 rad), never as the definition.

**Shack-Hartmann sensor.** Two models, to be compared with each other: (a) geometric, spot shift = focal length × the mean
wavefront slope over the lenslet; (b) diffractive, one small transform for each lenslet, with pixels. Centre of gravity
with threshold and window. Dynamic range (a spot leaving its cell) and partly lit lenslets at the edge must behave as
they do on a real sensor.

**Reconstruction.** Least squares, `a = G⁺ s`, with the slope matrix `G` calculated from the same Zernike definitions, and
a truncated singular value decomposition. The condition number is shown. Zonal reconstruction (Fried geometry) may follow.

**Deformable mirror.** Influence functions (Gaussian, with a coupling given for neighbouring actuators), stroke limits,
the factor 2 of reflection, optional hysteresis. Correction = least squares in the mirror's own space, so that the fitting
error is visible and cannot be removed by turning harder.

**Closed loop.** Discrete integrator with leak, `c[n+1] = (1−l) c[n] − g R s[n−d]`, delay of one or two frames. The moving
aberration: a few modes with a first-order random process, later frozen-flow phase screens. The stability limit of the
gain follows from the delay and is compared with the simulated one.

**Sensorless.** A quality measure (for example image sharpness) recorded at `−b, 0, +b` of each mode, a parabola through the
three, one correction per mode; the number of exposures is part of the score.

## Measurement noise

Photon noise (Poisson), read noise (Gaussian), background, quantisation and saturation, from a stated number of photons per
frame. The noise comes from the existing seeded generator, so that a start number always gives the same measurement. Every
reading that has noise says so.

## Hidden truth and measurement stay apart

* The engine keeps the true coefficients in an object that the instruments and the interface cannot reach. Instruments
  receive the field and return detector data only.
* The reconstruction receives detector data and the calibration, never the truth.
* In Bench, Hard and Exam no picture, label, accessible name, export or feedback report may contain or imply the truth. The
  existing tests for the hidden start (instruments equal for every start without light) are extended to this.
* Afterwards *Explain* may show truth, estimate and residual side by side.
* A test replaces the truth while the detector data stay the same: every reading and the reconstruction must stay the same.

## Pupil sampling

| Question | Proposal, to be confirmed by a convergence study |
|---|---|
| Pupil grid | 128 × 128 inside a 512 × 512 transform; 256 × 256 as the reference |
| Phase step between samples | below π at the largest permitted aberration, or the setting is refused with a message |
| Focal sampling | at least 2 samples per λN, which padding by a factor of 4 gives |
| Edge of the disc | area-weighted edge pixels; error against the exact Airy pattern stated |
| Orthogonality | Zernike modes are not exactly orthogonal on a grid or on a pupil with an obstruction; the measured cross-talk is documented |
| Speed | one transform of 512 × 512 per redraw must fit the present redraw limit, or go to a lower rate |

## Limits of reconstruction to be taught, not hidden

A finite number of lenslets cannot see high modes: they fold into low ones (aliasing). More fitted modes than the slopes
support amplify noise. Waffle-like patterns of the mirror can be invisible to the sensor. Errors that lie outside the
common path of sensor and camera remain in the image. A small sensor residual therefore does not prove a good image, and
Level 18 should let the learner meet such a case.

## Physical assumptions and what is left out

Scalar, monochromatic, thin pupil, no polarisation, no field dependence (one isoplanatic patch), no scintillation, no
chromatic effects, ideal imaging apart from the stated aberration. Named values are typical, not those of a product.

## Independent validation needed before any of it is released

| Item | Independent reference |
|---|---|
| Zernike values, norms, derivatives | closed formulas in exact arithmetic (SymPy); numerical integration in SciPy |
| Unaberrated PSF and MTF | Airy pattern; analytic MTF of a circular pupil |
| PSF with defocus, astigmatism, coma, spherical aberration | direct numerical diffraction integral, not an FFT; an established package such as HCIPy or POPPY |
| Strehl ratio | direct sum over the pupil; Maréchal only inside its range |
| Lenslet spots | geometric against diffractive; analytic shift for pure tilt and defocus |
| Reconstruction | NumPy `lstsq`; noise propagation against a Monte Carlo run |
| Mirror fit | separate NumPy least squares |
| Closed loop | analytic stability limit and rejection curve of the integrator with delay |
| Sensorless | noise-free case with a known quadratic measure |
| Every level | solvable by a scripted strategy that receives only what the learner sees |

Limits are fixed before the comparison is run, and a miss is reported. As for Levels 1 to 13, this would show that the
code computes what the models say. It would not show agreement with a laboratory or that people learn from it.

## Order of work, if it is taken up

1. Models and references as a separate prototype, outside the application; convergence study; review.
2. Levels 14 and 15 (no hidden measurement chain yet); review.
3. Levels 16 and 17 with the separation of truth and measurement; review.
4. Levels 18 to 20.

Every step gets its own version number; the scoring of new levels starts provisional. The levels number and the physics
number in the application change when the first of them is released.

## Reading

R. J. Noll, *J. Opt. Soc. Am.* 66, 207 (1976). J. W. Hardy, *Adaptive Optics for Astronomical Telescopes*, Oxford University
Press, 1998. R. K. Tyson, *Principles of Adaptive Optics*, CRC Press. M. J. Booth, *Light: Science & Applications* 3, e165 (2014).
D. L. Fried, *J. Opt. Soc. Am.* 67, 370 (1977). To be checked against the originals before any formula is taken from them.
