# OpticEZ physics reference

One section per level: what is modelled, the governing equations, units, assumptions, limits, and
how it is checked. SI units throughout (m, rad, W, Hz) unless a line says otherwise. Tests named
"group N" are in `tests/run_tests.py` (1–14) and `tests/groups_v1.py` (15 on). Classification of each
simplification follows the review: *simplified educational model*, *numerical limitation*,
*experimental approximation*, *unverified assumption*.

Shared parts:
- **Gaussian beams.** Complex beam parameter q, ABCD propagation (`optics.js`). Paraxial, scalar,
  TEM00 laser, M² = 1.
- **Apertures (irises, lens rims, pinholes).** Power through a circular hole of radius R for a
  Gaussian of radius w offset ρ: the generalised Marcum-Q series (`apertureT`). Geometric: the
  diffraction ripple after a hard edge is drawn as a blur, not computed (simplified educational model).
- **Mirror steering.** A 45° fold turns the beam 2δ in the plane of incidence and 2δ·cos 45° = √2·δ
  out of it (`mirrorGain`, group 16 against a NumPy rotation of the mirror normal). Levels 1 and 2
  use a full 3D vector trace with d' = d − 2(d·n)n.
- **Mounts.** Screw pitch / lever arm per turn, backlash, crosstalk, settling (creep), drift, meter
  noise. Values are typical of 1″ kinematic mounts (experimental approximation, not a specific product).
- **Where the light goes.** Every instrument has a place on the bench and a list of the light it needs, per
  arm and per pass (`detectors()` in each model). A card stops exactly the light that has to cross it;
  numbers, pictures, both bench views, completion and score use the same list. All of it is tabulated in
  docs/OPTICAL_PATH_AUDIT.md and tested in groups 30 and 31.
- **Completion.** All targets in tolerance, the card out of the required path (up to the place where the
  light is used, moving parts where they really are), the beam unblocked,
  enough light at the last instrument, the level's own performance gate, and the predicted settled
  state also in tolerance, held for the hold time (group 15).
- **Root finding.** Every inversion uses a bracketed, expanding bisection (`solveRoot`). **It assumes that the
  function is continuous**, as all the optical ones here are. It checks what a finite number of evaluations can
  check: every value finite, the bracket closed to 1e-12 relative, and the change of the function across the bracket
  either negligible (1e-12 of its size at the ends) or still shrinking down to neighbouring numbers. It refuses the jumps
  and poles this shows. It cannot find every discontinuity: not one below that limit, or hidden by a very steep
  slope, or elsewhere in the bracket. For the optical targets `rootOf` also asks that the function is
  within 1e-9 of zero. Otherwise there is no number but a reason (`invalid`, `nonfinite`, `unbracketed`,
  `iterations`, `discontinuous`, `residual`). Midpoints do not overflow, even between -1e308 and 1e308.
  Checked by tools/validation/solver.js, and the tolerances it gives by SciPy (reference R16).

## Level 1: two irises (beam walk)
Model: 3D vector reflection at M1 and M2; spot positions on two irises; Gaussian aperture power.
Walk ratio of the "M1 on iris 1, M2 on iris 2" iteration a(D+a+b)/((D+a)(a+b)) (group 1 from an exact
solution of the two centring steps). Limits: hard-edge diffraction not computed; the largest useful
steering is set by the iris hole minus the beam radius. Validated: groups 1, 2, 16.

## Level 2: beam height on a rail
Same mirror model; a rail iris read at the near and far end. Gains from the 3D trace (√2 for the
out-of-plane axis of each 45° fold). Validated: groups 3, 16 (upstream invariance).

## Level 3: lens centring and tilt
Thin lens (f) for the decentre: deflection δ/f. Tilt (corrected in the revision): traced through both
faces of the plano-convex lens (R = (n − 1)f towards the laser, thickness t, pivot at mid-thickness
zp = t/2), a tilt θ shifts the centre ray by t(n − 1)(R − zp)/(nR)·θ and turns it by −(n − 1)zp/R·θ.
Back-reflection from the curved face: the sphere's centre is decentred by δ + (R − zp)θ, so the
reflection leaves at 2(δ/R + (1 − zp/R)θ); the face acts as a convex mirror of focal length −R/2 for
the reflected beam size. Assumptions: paraxial, first order in tilt (astigmatism and coma from the
tilt neglected). Validated: group 8, group 22 against an exact Snell trace of the thick lens (camera
0.23%, back-reflection 0.03%). The plan's tilted-plate rule (t(n − 1)/n·θ as a decentre) was wrong in
sign and size (−6.80 µm vs +8.62 µm per mrad at 0.75 m).

## Level 4: telescope collimation
ABCD for both lenses; wavefront radius from q at the shear plate; shear-plate fringe angle
tan φ = s/(2nαR) (s shear, α wedge, n index). Validated: group 8 (ray matrix and fringe formula).
Limit: thin lenses, no spherical aberration.

## Level 5: 4f relay
Full ABCD product galvo → L1 → L2 → pupil camera (exact, not the first-order plan formula, which is
kept only in a test as a cross-check); pupil walk 2B·scan; collimation from q on the shear plate.
Validated: group 9.

## Level 6: objective back aperture
Decentre on the aperture d = La − pt (p: mount pivot behind the aperture); angle to the axis gives
coma (λ RMS per degree, a level setting, not a lens design). Focal spot: scalar FFT of the pupil
field (Gaussian beam, aperture, coma, defocus), 128 × 128, 40 pixels across the pupil; checked
against the Airy pattern for a uniform pupil and the Maréchal estimate for small coma (group 9).
Labels: the camera's "peak" is relative to the same beam centred and aberration-free, not a Strehl
ratio; the Strehl value in the explanation is the Maréchal estimate for the coma alone. Limit:
scalar and paraxial; for NA above about 0.6 the focus depends on polarisation (Richards–Wolf), which
is left out (simplified educational model).

## Level 7: fiber coupling
Exact overlap of the propagated Gaussian (q through the lens to the facet) with the fiber's
Gaussian mode, per axis, including curvature, offset, angle and cross terms (M04). Goal: 90% of the
best the optics allow; tolerances solved on the exact model so the worst mix keeps 90%.
The facet sits where the focus stage has put it: power, completion, card and both views all use that
place. Default optics: 83.86% at the focal plane, 88.02% at the best stage position (7.59 µm further).
Limits: the fiber mode is taken as Gaussian (good for step-index single-mode fibers near their
operating wavelength); the core model neglects lens aberrations and Fresnel losses. See the separate [Guided reflection comparison](FACET_RETURN.md). Validated: groups 10, 17
(NumPy 2D overlap, ABCD chief ray, all 36 option combinations).

## Level 8: Michelson
OPD = 2(ΔL + lever·(α_h + α_v)) (corner-pivot mount), fringes across the beam 2α·2w/λ, contrast for a
Gaussian spectrum |γ| = exp(−(πΔν·OPD/c)²/(4 ln 2)). At the output I = I1 + I2 + 2√(I1I2)·|γ|·cos φ, so the
contrast is V = 2√(I1I2)·|γ|/(I1 + I2). Each arm crosses the 50:50 splitter twice: 25% of the laser per arm
on the screen. With one arm blocked its term is gone: V = 0, one beam, no fringes. Validated: group 10,
group 22 (contrast by integrating the spectrum numerically; fringe count by summing two waves).
Limits: detector area and spatial overlap of the two beams not modelled beyond the fringe count.

## Level 9: Mach-Zehnder
Summed fields on a grid at the near and far screens; best contrast of the observed port
2R(1 − R)/(R² + (1 − R)²); the two arms bring pA = (1 − R)² and pB = R² of the laser to the observed port,
each zero when its own arm is blocked; complementary ports conserve energy (group 22). Validated: groups 11, 22.

## Level 10: spatial filter
Path: input camera (just before the lens), lens, pinhole, collimator, output camera and meter. The pinhole's
transmission is a property of the alignment; the meter shows it only if the light also reaches the meter.
Clean Gaussian main beam for the meter and the score (apertureT, defocused spot radius
w0√(1 + Z²)); exact focal field of the rippled beam for the cameras (M05: sum of 21 shifted,
defocused Gaussians, evaluated on the pinhole, inverse transform at the display pixels). Dirty and
clean differ by at most 0.7% of the input over Hard starts. Starts keep the focus within 60 zR; beyond
about 100 zR the 64-pixel output image is under-sampled (meter unaffected). Validated: groups 11, 18.

## Level 11: Fabry-Perot mode matching
q through the lens at its rail position to the cavity centre; exact Hermite-Gauss amplitudes per axis
from the generating function (M06); orders 0–12 shown, the rest reported. Cavity: g = 1 − L/R,
w0² = (λ/π)√(L(2R − L))/2, mode spacing arccos(g)/π FSR, FSR c/2L, linewidth FSR/F. Goal: 90% of the
reachable TEM00. Photodiode, scan and camera stand behind the exit mirror and need the light through the whole
cavity; the mode-matching efficiency is a property of the alignment and is shown only as light on them. A
card between the mirrors stops the resonance (explicit model, see MODEL_LIMITATIONS.md). Left out: the input mirror substrate's lensing. Validated: groups 12, 19.

## Level 12: waveplates and PBS
Jones calculus R(θ)·diag(1, e^{iΓ})·R(−θ); ellipse from Stokes parameters; lossless PBS with
extinction ratio ER: eps = 1/(ER + 1), PT = (1 − eps)T + eps·R, PR = eps·T + (1 − eps)R (M07).
Validated: groups 12, 20, 22 (periodicity, half-wave mapping, handedness).

## Level 13: AOM double pass
Bragg: Λ = v/F, θ_B = λF/2v, η = η0 sinc²(L·mis/Λ), mis = d − κδf/2 (κ = λ/v). Cat's eye round trip
[[−1, −2e], [0, −1]]: antiparallel return, displacement 2fα − 2eκδf; same mismatch on the return.
Output fiber-coupled: exp(−|D|²/w²). Power and pointing at the centre and both sweep ends; a sweep of 401 frequencies never
falls below the weakest of these three (reference R15d, 108 cases). Both passes are given the same peak
efficiency η0. That is a simplification: Donley et al. (2005) report 75% double-pass diffraction
efficiency for a real system, and the second pass need not equal the first.
Left out: deflection change with AOM tilt (second order), RF power and transducer bandwidth.
Validated: groups 12, 21.

## References
- A. E. Siegman, *Lasers* (University Science Books, 1986): Gaussian beams, ABCD, resonator modes.
- B. E. A. Saleh, M. C. Teich, *Fundamentals of Photonics*, 2nd ed. (Wiley, 2007): ch. 3 (beam
  optics), ch. 6 (polarisation, Jones), ch. 19 (acousto-optics).
- H. Kogelnik, T. Li, "Laser beams and resonators", Appl. Opt. 5, 1550 (1966).
- E. A. Donley et al., "Double-pass acousto-optic modulator system", Rev. Sci. Instrum. 76, 063112 (2005).
- M. Born, E. Wolf, *Principles of Optics*, 7th ed.: Airy pattern, Maréchal criterion.
- B. Richards, E. Wolf, Proc. R. Soc. A 253, 358 (1959): vector focusing (the limit of Level 6).
