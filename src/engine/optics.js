/* Optics formulas. Pure functions, SI units (m, rad, W), no display code. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};

  // ---------- Ray matrices and Gaussian beam ----------
  const free = d => [1, d, 0, 1];
  const lens = f => [1, 0, -1 / f, 1];
  // mul(a, b) is the matrix product a*b: b acts on the ray first.
  const mul = (a, b) => [
    a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
  // Elements in the order the light meets them.
  const system = elements => elements.reduce((m, e) => mul(e, m), [1, 0, 0, 1]);

  const rayleigh = (w0, lambda) => Math.PI * w0 * w0 / lambda;
  const qAtWaist = (w0, lambda) => ({ re: 0, im: rayleigh(w0, lambda) });
  function qThrough(q, m) {
    const nr = m[0] * q.re + m[1], ni = m[0] * q.im;
    const dr = m[2] * q.re + m[3], di = m[2] * q.im;
    const s = dr * dr + di * di;
    return { re: (nr * dr + ni * di) / s, im: (ni * dr - nr * di) / s };
  }
  const qRadius = (q, lambda) =>
    Math.sqrt(lambda * (q.re * q.re + q.im * q.im) / (Math.PI * q.im));
  // Wavefront radius of curvature; Infinity at a waist.
  const qCurvature = q => q.re === 0 ? Infinity : (q.re * q.re + q.im * q.im) / q.re;

  // ---------- Circular aperture ----------
  /* Fraction of a Gaussian beam (1/e^2 radius w, centre offset rho) that passes a
     circular hole of radius R: T = 1 - Q1(2 rho/w, 2R/w).
     With J ~ Poisson(2 rho^2/w^2) and K ~ Poisson(2 R^2/w^2), T = P(J < K). */
  function apertureT(R, w, rho) {
    const y = 2 * R * R / (w * w), mu = 2 * rho * rho / (w * w);
    if (y === 0) return 0;
    if (mu === 0) return -Math.expm1(-y);
    // Further than 6 w from the edge the answer is 0 or 1 to about 1e-31.
    if (rho - R > 6 * w) return 0;
    if (R - rho > 6 * w) return 1;
    const m = Math.max(mu, y), n = Math.ceil(m + 12 * Math.sqrt(m) + 40);
    const lmu = Math.log(mu), ly = Math.log(y), pj = new Float64Array(n + 1), pk = new Float64Array(n + 1);
    let lf = 0;
    for (let i = 0; i <= n; i++) {
      if (i) lf += Math.log(i);
      pj[i] = Math.exp(i * lmu - mu - lf);
      pk[i] = Math.exp(i * ly - y - lf);
    }
    let above = 0, sum = 0;
    for (let i = n; i >= 0; i--) { sum += pj[i] * above; above += pk[i]; }
    return Math.min(1, sum);
  }

  // ---------- Level 1 ----------
  const walkRatio = (D, a, b) => a * (D + a + b) / ((D + a) * (a + b));
  const pinholePositions = (D, a, b, t1, t2) =>
    [D * t1 + a * (t1 + t2), D * t1 + (a + b) * (t1 + t2)];
  const screwAngle = (pitch, turns, arm) => pitch * turns / arm;
  /* Beam deflection per radian of mirror tilt, from the law of reflection d' = d - 2 (d.n) n (review
     item A3). A fold mirror meets the beam at incidence theta (45 degrees for a 90 degree fold).
     Tilting it about the axis normal to the plane of incidence turns the beam in that plane by 2;
     tilting it about the in-plane axis lying in the mirror surface turns it out of the plane by
     2 cos(theta): sqrt 2 at 45 degrees, 2 at normal incidence. axis: 0 in-plane (horizontal here),
     1 out of plane (vertical). Every mirror knob of every level takes its factor from here. */
  const mirrorGain = (axis, incidence = Math.PI / 4) => axis ? 2 * Math.cos(incidence) : 2;

  // ---------- Later levels: formulas only ----------
  const telescopeCurvature = (f2, delta) => -f2 * f2 / delta;
  const shearFringeAngle = (s, n, wedge, R) => Math.atan(s / (2 * n * wedge * R));
  const relayB = (f1, f2, e1, e2) => -(f2 / f1) * e1 - (f1 / f2) * e2;
  const relayC = (f1, f2, delta) => delta / (f1 * f2);
  function fiberCoupling(wf, lambda, dx, theta, dz) {
    const zr = rayleigh(wf, lambda);
    return Math.exp(-((dx / wf) ** 2) - (Math.PI * wf * theta / lambda) ** 2) /
      (1 + (dz / (2 * zr)) ** 2);
  }
  const modeMismatch = (w1, w2) => 4 / (w1 / w2 + w2 / w1) ** 2;
  const fringeSpacing = (lambda, tilt) => lambda / (2 * tilt);
  const fringeContrast = (dnu, opd) =>
    Math.exp(-((Math.PI * dnu * opd / 299792458) ** 2) / (4 * Math.LN2));

  // ---------- Robust root finding (review item A6) ----------
  /* Root of fn in [lo, hi], lo < hi, by bisection. fn(lo) and fn(hi) must have opposite signs; if they do
     not, hi is moved out (doubling the distance from lo, up to maxExpand times) until they do.

     ASSUMPTION: fn is continuous on the bracket. A sign change proves a root only for a continuous
     function, and no finite number of evaluations can prove continuity. The solver refuses the jumps and
     poles it can see, at the place where the sign changes. It cannot see a jump that is small beside
     what fn changes between two neighbouring numbers there (1e18 (x - 0.5) with a step of 1), one smaller
     than the noise limit below, or anything elsewhere in the bracket. So ok means: every value asked for
     was finite, the sign changes at x to within the stated width, and nothing seen there contradicts a
     continuous function. A caller that knows how close to zero fn must come says so with fabs.

     Returns { x, ok, status, residual, expanded, iterations }; residual is fn(x). If not ok, x is NaN and
     status says why:
       'exact'          fn is exactly zero at x (a bracket end counts)
       'converged'      the bracket is narrower than xabs + xrel |x| and fn changes across it by no more
                        than the noise limit max(ftol min(|fn(lo)|, |fn(hi)|), fabs); or, where that is not
                        reached, the bracket was closed to two neighbouring numbers and the change of fn
                        across it was still shrinking (at least halved over the last 8 halvings)
       'invalid'        lo or hi is not finite, or lo >= hi
       'nonfinite'      fn returned NaN or an infinity at some point it was asked for
       'unbracketed'    no sign change, also after moving hi out
       'iterations'     maxIter halvings were not enough
       'discontinuous'  the sign changes, but the change of fn stops shrinking: a jump or a pole, or a
                        function so steep that it cannot be told from one
       'residual'       |fn(x)| is above fabs, the caller's own limit (in the units of fn)
     1200 halvings cover the whole range of double precision, so a root many decades smaller than the
     bracket (1e-80 in [0, 1]) is found too. */
  // Middle and end-to-end change, without overflow: hi - lo is infinite for [-1e308, 1e308].
  const middle = (lo, hi) => Number.isFinite(hi - lo) ? lo + (hi - lo) / 2 : lo / 2 + hi / 2;
  const halfChange = (a, b) => Math.abs(Number.isFinite(b - a) ? (b - a) / 2 : b / 2 - a / 2);
  function solveRoot(fn, lo, hi, opts = {}) {
    const o = Object.assign({ maxExpand: 40, maxIter: 1200, xrel: 1e-12, xabs: 0, ftol: 1e-12, fabs: null }, opts);
    let expanded = 0, iterations = 0;
    const fail = (status, residual = NaN) => ({ x: NaN, ok: false, status, residual, expanded, iterations });
    const found = (x, status, residual) => ({ x, ok: true, status, residual, expanded, iterations });
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || !(lo < hi)) return fail('invalid');
    let flo = fn(lo);
    if (!Number.isFinite(flo)) return fail('nonfinite');
    if (flo === 0) return found(lo, 'exact', 0);
    let fhi = fn(hi);
    for (;;) {
      if (!Number.isFinite(fhi)) return fail('nonfinite');
      if (fhi === 0) return found(hi, 'exact', 0);
      if (flo > 0 !== fhi > 0) break;
      if (expanded >= o.maxExpand || hi === Number.MAX_VALUE) return fail('unbracketed');
      const next = lo + 2 * (hi - lo);
      hi = Number.isFinite(next) ? next : Math.min(hi + (hi / 2 - lo / 2) * 2, Number.MAX_VALUE); expanded++;
      fhi = fn(hi);
    }
    const limit = Math.max(o.ftol * Math.min(Math.abs(flo), Math.abs(fhi)), o.fabs || 0);
    const changes = [halfChange(flo, fhi)];
    let quiet = false;
    for (;;) {
      quiet = changes[changes.length - 1] <= limit / 2;
      if (quiet && hi - lo <= o.xabs + o.xrel * Math.max(Math.abs(lo), Math.abs(hi))) break;
      const m = middle(lo, hi);
      if (m <= lo || m >= hi) break; // neighbouring numbers: as close as it gets
      if (iterations >= o.maxIter) return fail('iterations', fn(m));
      iterations++;
      const fm = fn(m);
      if (!Number.isFinite(fm)) return fail('nonfinite');
      if (fm === 0) return found(m, 'exact', 0);
      if (fm > 0 === flo > 0) { lo = m; flo = fm; } else { hi = m; fhi = fm; }
      changes.push(halfChange(flo, fhi));
    }
    const x = middle(lo, hi), residual = fn(x), last = changes.length - 1;
    if (!Number.isFinite(residual)) return fail('nonfinite');
    if (!quiet && !(last > 0 && changes[last] <= 0.5 * changes[Math.max(0, last - 8)])) return fail('discontinuous', residual);
    if (o.fabs !== null && Math.abs(residual) > o.fabs) return fail('residual', residual);
    return found(x, 'converged', residual);
  }
  /* The root, or an error naming what failed (for settings that must always be solvable). The optical
     targets solved here are fractions of a power or coupling, or an angle in radians, so the residual must
     be within 1e-9 of the target unless the caller asks for something else. */
  const TARGET_RESIDUAL = 1e-9;
  function rootOf(fn, lo, hi, what, opts) {
    const r = solveRoot(fn, lo, hi, Object.assign({ fabs: TARGET_RESIDUAL }, opts));
    if (!r.ok) throw new Error('No solution for ' + (what || 'a tolerance') + ' between ' + lo + ' and ' + hi + ' (' + r.status + ')');
    return r.x;
  }
  // Maximum of a unimodal function on [lo, hi] by golden-section search.
  function argmax(fn, lo, hi, iters = 120) {
    const g = (Math.sqrt(5) - 1) / 2;
    let a = lo, b = hi, c = b - g * (b - a), d = a + g * (b - a), fc = fn(c), fd = fn(d);
    for (let i = 0; i < iters; i++) {
      if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = fn(c); }
      else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = fn(d); }
    }
    return (a + b) / 2;
  }

  // ---------- Two-beam interference ----------
  /* Two overlapping beams of intensities I1 and I2 with degree of coherence |gamma| (0 to 1):
     I = I1 + I2 + 2 sqrt(I1 I2) |gamma| cos(phase). The contrast is V = 2 sqrt(I1 I2) |gamma| / (I1 + I2):
     |gamma| for equal beams, less for unequal ones, and 0 when either beam is missing. */
  function twoBeam(I1, I2, gamma = 1) {
    const sum = I1 + I2, cross = 2 * Math.sqrt(I1 * I2) * gamma;
    return { mean: sum, cross, V: sum > 0 ? cross / sum : 0, max: sum + cross, min: sum - cross };
  }

  // ---------- Gaussian mode overlap (review items B1, B2) ----------
  /* Power coupled from a Gaussian beam into a Gaussian mode, along one transverse axis. Exact for
     paraxial scalar fields. The beam: 1/e^2 radius w, wavefront radius R (Infinity at a waist), centre
     offset d and tilt theta from the mode's axis, at the plane where the mode has its waist (radius
     wm, flat wavefront). With k = 2 pi/lambda, a1 = 1/w^2 + i k/(2R), a2 = 1/wm^2,
       E1 = exp(-a1 (x - d)^2 - i k theta x),  E2 = exp(-a2 x^2)  (fields as exp(i(wt - kz)), so R > 0
     diverges and theta > 0 points towards +x),
       eta = |int E1 E2*|^2 / (int |E1|^2 int |E2|^2)
     and int exp(-A x^2 + B x - C) dx = sqrt(pi/A) exp(B^2/(4A) - C) with A = a1 + a2,
     B = 2 a1 d - i k theta, C = a1 d^2. A round beam couples eta_x eta_y. For d = theta = 0 the product
     is the textbook 4 / [(w/wm + wm/w)^2 + (pi w wm / lambda)^2 / R^2]. */
  function overlap1D(w, R, wm, d, theta, lambda) {
    const k = 2 * Math.PI / lambda, a1r = 1 / (w * w), a1i = Number.isFinite(R) ? k / (2 * R) : 0;
    const Ar = a1r + 1 / (wm * wm), Ai = a1i;
    const Br = 2 * a1r * d, Bi = 2 * a1i * d - k * theta;
    const B2r = Br * Br - Bi * Bi, B2i = 2 * Br * Bi, den = 4 * (Ar * Ar + Ai * Ai);
    const re = (B2r * Ar + B2i * Ai) / den - a1r * d * d; // Re[B^2/(4A) - C]
    return 2 / (w * wm * Math.hypot(Ar, Ai)) * Math.exp(2 * re);
  }

  // ---------- 3D vectors ----------
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const along = (p, d, t) => [p[0] + t * d[0], p[1] + t * d[1], p[2] + t * d[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const reflect = (d, n) => along(d, n, -2 * dot(d, n));
  // Distance along the ray (p, d) to the plane through c with normal n.
  const toPlane = (p, d, c, n) => dot(sub(c, p), n) / dot(d, n);

  // ---------- Focal spot by FFT ----------
  // In-place radix-2 FFT of n complex values (re, im), n a power of two.
  function fft(re, im, n, off, stride) {
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        const a = off + i * stride, b = off + j * stride;
        let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = off + (i + k) * stride, b = off + (i + k + len / 2) * stride;
          const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
  /* Intensity at the focus of a lens, from the field in its pupil: an aperture of radius 1
     (pupil coordinates), a Gaussian beam of radius w centred at (dx, dy), and a wavefront error
     in waves: Zernike coma of RMS (cu, cv) along u and v, plus defocus W020 rho^2. n: grid size,
     m: pixels across the pupil. Returns n*n values, the peak of a perfect uniform pupil being 1,
     centred at (n/2, n/2); one pixel is m/(2n) of lambda/NA in the focal plane. */
  function focalSpot(o) {
    const n = o.n || 128, m = o.m || 40, re = new Float64Array(n * n), im = new Float64Array(n * n);
    const r8 = Math.sqrt(8);
    let norm = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i - n / 2 + 0.5) / (m / 2), y = (n / 2 - j - 0.5) / (m / 2), p2 = x * x + y * y;
      if (p2 > 1) continue;
      norm++;
      const a = Math.exp(-((x - o.dx) ** 2 + (y - o.dy) ** 2) / (o.w * o.w));
      const rho = Math.sqrt(p2), z = r8 * (3 * rho * p2 - 2 * rho), c = rho ? x / rho : 0, s = rho ? y / rho : 0;
      const W = z * (o.cu * c + o.cv * s) + o.defocus * p2, ph = 2 * Math.PI * W;
      // Shift so the focus lands at the grid centre: multiply by (-1)^(i+j).
      const sg = (i + j) & 1 ? -1 : 1;
      re[j * n + i] = sg * a * Math.cos(ph); im[j * n + i] = sg * a * Math.sin(ph);
    }
    for (let j = 0; j < n; j++) fft(re, im, n, j * n, 1);
    for (let i = 0; i < n; i++) fft(re, im, n, i, n);
    const out = new Float64Array(n * n), k = 1 / (norm * norm);
    for (let q = 0; q < n * n; q++) out[q] = (re[q] * re[q] + im[q] * im[q]) * k;
    return out;
  }

  /* Spatial filter (review item A7). The input beam (radius w_in, with ripples) is focused by a lens
     onto a pinhole and re-collimated by a second lens (shown at the input's scale, upright). Units:
     input plane x in w_in, focal plane X in w0 = lambda f/(pi w_in), focus error Z in Rayleigh ranges
     zR = pi w0^2/lambda, so the defocus is the phase exp(-i Z r^2) on the input.
     The ripples are cosines, so the input field is exactly a sum of tilted Gaussians,
       a(x) = sum_m c_m exp(-(1 + iZ) r^2 + 2 pi i k_m.x)   (k_m in cycles per w_in),
     and its Fourier transform (the focal field, with u = X/pi) is exactly
       E(X) = sum_m c_m pi/(1 + iZ) exp(-|X - pi k_m|^2 / (1 + iZ)).
     That is evaluated directly, without an FFT, on a grid that covers only the pinhole, so there is no
     wrap-around, no fixed field of view and the phase is sampled finely enough at any defocus (pixel
     <= 0.12 w0 and <= R/10, where the largest local phase or beat gradient is below 6 rad per w0).
     The input power is exact: sum_mn c_m c_n* (pi/2) exp(-pi^2 |k_m - k_n|^2 / 2). Edge pixels pass
     the part of their area inside the hole. The output is the inverse transform of the field inside
     the hole, evaluated at the display pixels only (a separable matrix DFT).
     o: { R, ox, oy (w0), Z, ripples: [[amp, fx, fy, phase]], view: { n, px } (display pixels, in w_in;
     default 64 at 0.1) }. Returns T (power through the pinhole), Tclean (the same for the clean
     beam, from apertureT), inp and out (n*n intensities, rows from the top), and the grid used. */
  function rippleTerms(ripples) {
    const t = [{ c: [1, 0], k: [0, 0] }];
    for (const [amp, fx, fy, ph] of ripples || []) {
      t.push({ c: [amp / 2 * Math.cos(ph), amp / 2 * Math.sin(ph)], k: [fx, fy] });
      t.push({ c: [amp / 2 * Math.cos(ph), -amp / 2 * Math.sin(ph)], k: [-fx, -fy] });
    }
    return t;
  }
  function inputPower(terms) {
    let P = 0;
    for (const a of terms) for (const b of terms) {
      const dk2 = (a.k[0] - b.k[0]) ** 2 + (a.k[1] - b.k[1]) ** 2;
      P += (a.c[0] * b.c[0] + a.c[1] * b.c[1]) * Math.PI / 2 * Math.exp(-Math.PI * Math.PI * dk2 / 2);
    }
    return P;
  }
  // The input beam's intensity at the display pixels (rows from the top, x right).
  function filterInput(ripples, view) {
    const nv = view.n, px = view.px, terms = rippleTerms(ripples), inp = new Float64Array(nv * nv);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nv; i++) {
      const x = (i - nv / 2) * px, y = (nv / 2 - j) * px;
      let mr = 0, mi = 0;
      for (const t of terms) { const ph = 2 * Math.PI * (t.k[0] * x + t.k[1] * y); mr += t.c[0] * Math.cos(ph) - t.c[1] * Math.sin(ph); mi += t.c[0] * Math.sin(ph) + t.c[1] * Math.cos(ph); }
      inp[j * nv + i] = Math.exp(-2 * (x * x + y * y)) * (mr * mr + mi * mi);
    }
    return inp;
  }
  function spatialFilter(o) {
    const view = o.view || { n: 64, px: 0.1 }, nv = view.n, px = view.px;
    const terms = rippleTerms(o.ripples), Z = o.Z || 0, R = o.R, D = 1 + Z * Z, Pin = inputPower(terms);
    // Focal grid over the pinhole, centred on it.
    const fpx = Math.min(o.fpx || 0.12, R / 10), half = Math.ceil(R / fpx) + 1, N = 2 * half + 1;
    const X = new Float64Array(N), Y = new Float64Array(N);
    for (let i = 0; i < N; i++) { X[i] = o.ox + (i - half) * fpx; Y[i] = o.oy + (half - i) * fpx; }
    // Each term is separable: E_m = c_m pi (1 - iZ)/D gx(X) gy(Y), g(t) = exp(-(t - a)^2 (1 - iZ)/D).
    // Every spot well inside the hole (7 radii from its edge): nothing is clipped, out = in exactly.
    if (rippleTerms(o.ripples).every(t => Math.hypot(Math.PI * t.k[0] - o.ox, Math.PI * t.k[1] - o.oy) + 7 * Math.sqrt(D) < R)) {
      const inp = filterInput(o.ripples, view);
      return { T: 1, Tclean: apertureT(R, Math.sqrt(D), Math.hypot(o.ox, o.oy)), inp, out: o.image === false ? null : inp, n: nv, px, grid: { fpx, N: 0 }, Pin };
    }
    // Only the chord of the hole in each row is needed (lo[j] to hi[j]).
    const lo = new Int32Array(N), hi = new Int32Array(N);
    for (let j = 0; j < N; j++) {
      const dy = Y[j] - o.oy, c = Math.sqrt(Math.max(0, (R + fpx) ** 2 - dy * dy));
      lo[j] = Math.max(0, Math.floor(half - c / fpx)); hi[j] = Math.min(N, Math.ceil(half + c / fpx) + 1);
    }
    const Er = new Float64Array(N * N), Ei = new Float64Array(N * N), gxr = new Float64Array(N), gxi = new Float64Array(N);
    const gyr = new Float64Array(N), gyi = new Float64Array(N), reach = 7 * Math.sqrt(D);
    for (const t of terms) {
      const ax = Math.PI * t.k[0], ay = Math.PI * t.k[1];
      // A term whose spot lies more than 7 of its radii from every point of the hole adds nothing (e^-49).
      if (Math.hypot(ax - o.ox, ay - o.oy) - R > reach) continue;
      const pr = Math.PI / D * (t.c[0] + Z * t.c[1]), pi = Math.PI / D * (t.c[1] - Z * t.c[0]); // c pi (1 - iZ)/D
      for (let i = 0; i < N; i++) {
        let d = (X[i] - ax) ** 2, m = Math.exp(-d / D); gxr[i] = m * Math.cos(Z * d / D); gxi[i] = m * Math.sin(Z * d / D);
        d = (Y[i] - ay) ** 2; m = Math.exp(-d / D); gyr[i] = m * Math.cos(Z * d / D); gyi[i] = m * Math.sin(Z * d / D);
      }
      for (let j = 0; j < N; j++) {
        const yr = pr * gyr[j] - pi * gyi[j], yi = pr * gyi[j] + pi * gyr[j];
        for (let i = lo[j], k = j * N + lo[j]; i < hi[j]; i++, k++) {
          Er[k] += yr * gxr[i] - yi * gxi[i]; Ei[k] += yr * gxi[i] + yi * gxr[i];
        }
      }
    }
    // The pinhole, and the power through it (|E|^2 d^2u with d^2u = d^2X / pi^2).
    let kept = 0;
    for (let j = 0; j < N; j++) for (let i = lo[j]; i < hi[j]; i++) {
      const k = j * N + i, c = Math.min(1, Math.max(0, 0.5 + (R - Math.hypot(X[i] - o.ox, Y[j] - o.oy)) / fpx));
      const a = Math.sqrt(c); Er[k] *= a; Ei[k] *= a;
      kept += c * (Er[k] * Er[k] + Ei[k] * Ei[k]) / (a * a || 1);
    }
    const dA = fpx * fpx / (Math.PI * Math.PI), T = Math.min(1, kept * dA / Pin);
    // Display: input intensity, and the output field out(x) = sum E(X) e^{2i x.X} dA at the pixels.
    const xs = new Float64Array(nv), inp = filterInput(o.ripples, view), out = new Float64Array(nv * nv);
    for (let i = 0; i < nv; i++) xs[i] = (i - nv / 2) * px;
    const Tclean = apertureT(R, Math.sqrt(D), Math.hypot(o.ox, o.oy));
    if (o.image === false) return { T, Tclean, n: nv, px, grid: { fpx, N }, Pin };
    // Rows first: A[j][i'] = sum_i E[j][i] e^{2i x_i' X_i}, then columns: out[j'][i'] = sum_j A[j][i'] e^{2i y_j' Y_j}.
    const Ar = new Float64Array(N * nv), Ai = new Float64Array(N * nv), cr = new Float64Array(N * nv), ci = new Float64Array(N * nv);
    for (let i2 = 0; i2 < nv; i2++) for (let i = 0; i < N; i++) { const ph = 2 * xs[i2] * X[i]; cr[i2 * N + i] = Math.cos(ph); ci[i2 * N + i] = Math.sin(ph); }
    for (let j = 0; j < N; j++) for (let i2 = 0; i2 < nv; i2++) {
      let sr = 0, si = 0;
      for (let i = lo[j], k = j * N + lo[j], q = i2 * N + lo[j]; i < hi[j]; i++, k++, q++) { sr += Er[k] * cr[q] - Ei[k] * ci[q]; si += Er[k] * ci[q] + Ei[k] * cr[q]; }
      Ar[j * nv + i2] = sr; Ai[j * nv + i2] = si;
    }
    for (let j2 = 0; j2 < nv; j2++) {
      const y = -xs[j2];
      for (let j = 0; j < N; j++) { const ph = 2 * y * Y[j]; cr[j] = Math.cos(ph); ci[j] = Math.sin(ph); }
      for (let i2 = 0; i2 < nv; i2++) {
        let sr = 0, si = 0;
        for (let j = 0; j < N; j++) { const a = Ar[j * nv + i2], b = Ai[j * nv + i2]; sr += a * cr[j] - b * ci[j]; si += a * ci[j] + b * cr[j]; }
        out[j2 * nv + i2] = (sr * sr + si * si) * dA * dA;
      }
    }
    return { T, Tclean, inp, out, n: nv, px, grid: { fpx, N }, Pin };
  }

  AT.optics = {
    free, lens, mul, system, rayleigh, qAtWaist, qThrough, qRadius, qCurvature,
    apertureT, walkRatio, pinholePositions, screwAngle, mirrorGain, telescopeCurvature,
    shearFringeAngle, relayB, relayC, fiberCoupling, modeMismatch, fringeSpacing,
    fringeContrast, dot, along, sub, reflect, toPlane, fft, focalSpot, spatialFilter,
    solveRoot, twoBeam, rootOf, argmax, overlap1D, filterInput
  };
})(globalThis);
