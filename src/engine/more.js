/* The extra setups, part 2. No display code; like the other models, each gives createBench
   (bench.js) its knobs, start and optics. Views look along the beam: u right, v up.

   Level 11, Fabry-Perot cavity: values as Level 7 [t1h, t1v, t2h, t2v, dz], with the cavity's
   waist (radius w0, at its centre) in place of the fiber mode and the mode-matching lens in place
   of the coupling lens; dz is how far the beam's waist lies from the cavity centre.

   Level 12, polarisation: values [qwp, hwp] = the angles of the plates' fast axes from the
   splitter's transmission axis (rad). Jones vectors, x along the transmission axis.

   Level 13, AOM double pass: values [d, a_h, a_v, e] = AOM tilt from the Bragg angle (rad), cat's
   eye mirror tilt (rad), and how much further than f the lens is from the AOM (m). */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const O = AT.optics, deg = Math.PI / 180;

  const cutAt = (env, s, probe) => AT.cutAt(env, s, probe); // see bench.js: probe options
  const along = (lay, s, y) => {
    const L = lay.legs[2];
    return O.along(O.along(O.along(L.origin, L.dir, s - L.s0), L.right, y[0]), [0, 0, 1], y[1]);
  };
  const polar = (rng, r) => { const a = rng.range(0, 2 * Math.PI); return [r * Math.cos(a), r * Math.sin(a)]; };
  const fact = n => { let f = 1; for (let k = 2; k <= n; k++) f *= k; return f; };

  // ---------- Fabry-Perot cavity ----------
  /* Waist of a symmetric two-mirror cavity (length L, mirror radius R) and its transverse mode
     spacing as a fraction of the free spectral range, arccos(g)/pi with g = 1 - L/R. */
  const cavityWaist = (L, R, lambda) => Math.sqrt(lambda / Math.PI * Math.sqrt(L * (2 * R - L)) / 2);
  const modeSpacing = (L, R) => Math.acos(1 - L / R) / Math.PI;
  /* Plan model, kept only for comparison in the tests (review item B2): Poisson in A for offset and
     tilt, geometric in rho^2 for the waist. Exact only when one of the two is absent. */
  function modeOrders(A, match, nMax) {
    const r2 = 1 - match, out = new Array(nMax + 1).fill(0);
    for (let p = 0; 2 * p <= nMax; p++) for (let k = 0; k + 2 * p <= nMax; k++)
      out[k + 2 * p] += match * r2 ** p * Math.exp(-A) * A ** k / fact(k);
    return out;
  }

  /* Exact Hermite-Gauss decomposition, one transverse axis (review item B2). The beam at the cavity
     centre: radius w, wavefront radius R, offset d, tilt theta (fields as exp(i(wt - kz)), like
     AT.optics.overlap1D): E(x) = exp(-a1 (x - d)^2 - i k theta x), a1 = 1/w^2 + i k/(2R). The cavity
     modes at their waist wm: u_n(x) = N_n H_n(sqrt2 x/wm) exp(-x^2/wm^2), N_n^2 = sqrt(2/pi)/(2^n n! wm).
     With the generating function sum_n H_n(s) t^n/n! = exp(2st - t^2), the integral of E against it is
     sqrt(pi/A) e^alpha exp(beta t + gamma t^2), with A = a1 + 1/wm^2, b = 2 a1 d - i k theta,
     alpha = b^2/(4A) - a1 d^2, beta = sqrt2 b/(wm A), gamma = 2/(wm^2 A) - 1. Its Taylor coefficients
     h_n obey h_{n+1} = beta h_n + 2 gamma n h_{n-1}; scaled, g_n = h_n / sqrt(2^n n!):
       g_0 = 1, g_1 = beta/sqrt2, g_{n+1} = beta g_n / sqrt(2(n+1)) + gamma sqrt(n/(n+1)) g_{n-1},
     and c_n = K g_n with |K|^2 = sqrt(2/pi)/wm |sqrt(pi/A) e^alpha|^2 / (sqrt(pi/2) w), so sum |c_n|^2 = 1.
     Returns the complex amplitudes c_n, n = 0..nMax (their powers, and what is left beyond nMax). */
  const cx = (r, i) => [r, i], cmulx = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const cdiv = (a, b) => { const s = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / s, (a[1] * b[0] - a[0] * b[1]) / s]; };
  const csqrt = a => { const r = Math.hypot(a[0], a[1]), t = Math.atan2(a[1], a[0]) / 2, m = Math.sqrt(r); return [m * Math.cos(t), m * Math.sin(t)]; };
  const cexp = a => { const m = Math.exp(a[0]); return [m * Math.cos(a[1]), m * Math.sin(a[1])]; };
  function hgAmplitudes(w, R, wm, d, theta, lambda, nMax) {
    const k = 2 * Math.PI / lambda, a1 = cx(1 / (w * w), Number.isFinite(R) ? k / (2 * R) : 0);
    const A = cx(a1[0] + 1 / (wm * wm), a1[1]), b = cx(2 * a1[0] * d, 2 * a1[1] * d - k * theta);
    const b2 = cmulx(b, b), alpha = cx(cdiv(b2, cx(4 * A[0], 4 * A[1]))[0] - a1[0] * d * d, cdiv(b2, cx(4 * A[0], 4 * A[1]))[1] - a1[1] * d * d);
    const beta = cdiv(cx(Math.SQRT2 * b[0] / wm, Math.SQRT2 * b[1] / wm), A);
    const gq = cdiv(cx(2 / (wm * wm), 0), A), gamma = cx(gq[0] - 1, gq[1]);
    const K0 = cmulx(csqrt(cdiv(cx(Math.PI, 0), A)), cexp(alpha)), kr = Math.sqrt(Math.sqrt(2 / Math.PI) / wm / (Math.sqrt(Math.PI / 2) * w));
    const K = cx(K0[0] * kr, K0[1] * kr), g = [cx(1, 0), cx(beta[0] / Math.SQRT2, beta[1] / Math.SQRT2)];
    for (let n = 1; n < nMax; n++) {
      const t1 = cmulx(beta, g[n]), t2 = cmulx(gamma, g[n - 1]), s1 = 1 / Math.sqrt(2 * (n + 1)), s2 = Math.sqrt(n / (n + 1));
      g.push(cx(t1[0] * s1 + t2[0] * s2, t1[1] * s1 + t2[1] * s2));
    }
    const c = g.slice(0, nMax + 1).map(x => cmulx(K, x)), pw = c.map(x => x[0] * x[0] + x[1] * x[1]);
    return { c, p: pw, rest: Math.max(0, 1 - pw.reduce((s, x) => s + x, 0)) };
  }
  // Power in each order N = n + m (up to nOrd) from the two axes; 'missing' is what lies beyond nOrd.
  function orderPowers(px, py, nOrd) {
    const out = new Array(nOrd + 1).fill(0);
    for (let n = 0; n <= nOrd; n++) for (let m = 0; n + m <= nOrd; m++) out[n + m] += px[n] * py[m];
    return { orders: out, missing: Math.max(0, 1 - out.reduce((s, x) => s + x, 0)) };
  }

  /* Level 11. values [t1h, t1v, t2h, t2v, dl]: beam angles from M1 and M2 (rad), and how far the
     mode-matching lens has been slid along its rail towards the cavity (m). The laser's q is carried
     through free space, the lens (at its rail position) and free space to the cavity centre; the chief
     ray (as in Level 7) gives the offset and angle there. Each axis is decomposed exactly into the
     cavity's HG modes (hgAmplitudes); order N collects n + m = N. The lens of the input mirror's
     substrate is left out (a plano-concave substrate acts as a weak negative lens; a real setup folds
     it into the mode-matching design). */
  function cavityModel(cfg, level, lay, rng, env) {
    const cv = cfg.cavity, lambda = cfg.laser.lambda, w0 = cavityWaist(cv.L, cv.R, lambda), f = cv.f;
    const D = lay.sM2 - lay.sM1, sLens = lay.sM2 + cv.at, sCav = sLens + f, sC = sCav + cv.L / 2, sExit = sCav + cv.L, sPD = lay.sM2 + cfg.meter.at;
    const zR = Math.PI * w0 * w0 / lambda, nu = modeSpacing(cv.L, cv.R), theta0 = lambda / (Math.PI * w0), NORD = 12, NHG = 40;
    const q0 = O.qAtWaist(cfg.laser.waist, lambda), g = 1 - cv.L / cv.R;
    const beamAtCentre = dl => {
      const sl = sLens + dl, qA = O.qThrough(O.qThrough(O.qThrough(q0, O.free(sl)), O.lens(f)), O.free(sC - sl));
      return { sl, q: qA, w: O.qRadius(qA, lambda), R: O.qCurvature(qA), zw: sC + qA.re * -1 }; // zw: where the beam's waist is
    };
    const tem00 = (dl, p = [0, 0], a = [0, 0]) => {
      const B = beamAtCentre(dl);
      return O.overlap1D(B.w, B.R, w0, p[0], a[0], lambda) * O.overlap1D(B.w, B.R, w0, p[1], a[1], lambda);
    };
    // The best lens position on the rail (golden section within the rail, after a coarse scan).
    const k5 = cfg.knobs[4], railHalf = k5.gain * k5.travel, lo = Math.max(-railHalf, -cv.at + 0.02), hi = Math.min(railHalf, f - 0.02);
    let best0 = lo, bv = -1;
    for (let i = 0; i <= 400; i++) { const x = lo + (hi - lo) * i / 400, e = tem00(x); if (e > bv) { bv = e; best0 = x; } }
    const step = (hi - lo) / 400, dStar = O.argmax(x => tem00(x), Math.max(lo, best0 - step), Math.min(hi, best0 + step));
    const M = tem00(dStar), Bs = beamAtCentre(dStar);
    // Tolerances on the exact overlap, as Level 7: each alone costs exp(-frac^2); the worst mix keeps 90%.
    const rel = (p, a, z) => tem00(dStar + z, p, a) / M;
    const tolsFor = share => [
      O.rootOf(d => rel([d, 0], [0, 0], 0) - share, 0, w0, 'cavity offset tolerance'),
      O.rootOf(t => rel([0, 0], [t, 0], 0) - share, 0, theta0, 'cavity angle tolerance'),
      Math.min(O.rootOf(z => rel([0, 0], [0, 0], z) - share, 0, zR, 'cavity lens tolerance'),
        O.rootOf(z => rel([0, 0], [0, 0], -z) - share, 0, zR, 'cavity lens tolerance'))];
    const worstFor = t => {
      let worst = 1;
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) for (const z of [-t[2], 0, t[2]]) {
        const ai = 2 * Math.PI * i / 16, aj = 2 * Math.PI * j / 16;
        worst = Math.min(worst, rel([t[0] * Math.cos(ai), t[0] * Math.sin(ai)], [t[1] * Math.cos(aj), t[1] * Math.sin(aj)], z));
      }
      return worst;
    };
    let share = Math.exp(-cv.frac * cv.frac), tol = tolsFor(share), worst = worstFor(tol);
    if (worst < 0.9) { share = O.rootOf(sh => worstFor(tolsFor(sh)) - 0.9, share, 1 - 1e-6, 'cavity tolerance share'); tol = tolsFor(share); worst = worstFor(tol); }

    // Start: offset a w0 and angle b theta0 at the centre, the lens c 2 zR from its best (within the rail).
    const st0 = level.start;
    const p0 = polar(rng, rng.range(...st0.a) * w0), a0 = polar(rng, rng.range(...st0.b) * theta0);
    const dl0 = Math.max(lo, Math.min(hi, dStar + (rng.uniform() < 0.5 ? -1 : 1) * rng.range(...st0.c) * 2 * zR));
    const sl0 = sLens + dl0, y0 = p0.map((x, i) => x - (sC - sl0) * a0[i]), ts0 = a0.map((x, i) => x + y0[i] / f);
    const t10 = y0.map((x, i) => (x - (sl0 - lay.sM2) * ts0[i]) / D);
    const values = [t10[0], t10[1], ts0[0] - t10[0], ts0[1] - t10[1], dl0];
    const turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));

    function compute(v) {
      const t1 = [v[0], v[1]], ts = [v[0] + v[2], v[1] + v[3]], dl = v[4], B = beamAtCentre(dl);
      const y = t1.map((x, i) => D * x + (B.sl - lay.sM2) * ts[i]);
      const th = ts.map((x, i) => x - y[i] / f), dx = y.map((x, i) => x + (sC - B.sl) * th[i]);
      const hx = hgAmplitudes(B.w, B.R, w0, dx[0], th[0], lambda, NHG), hy = hgAmplitudes(B.w, B.R, w0, dx[1], th[1], lambda, NHG);
      const op = orderPowers(hx.p, hy.p, NORD);
      return { v, t1, ts, y, dx, th, dz: dl - dStar, dl, B, hx, hy, orders: op.orders, missing: op.missing, eta: op.orders[0] };
    }
    function beamAt(o, s, probe) {
      const f0 = cutAt(env, s, probe) ? 0 : 1, P = env.laserPower(), sl = o.B.sl;
      let y = [0, 0];
      if (s > lay.sM1 && s <= lay.sM2) y = o.t1.map(x => x * (s - lay.sM1));
      else if (s > lay.sM2 && s <= sl) y = o.t1.map((x, i) => D * x + (s - lay.sM2) * o.ts[i]);
      else if (s > sl) y = o.y.map((x, i) => x + (s - sl) * o.th[i]);
      if (s <= sCav) {
        const q = s <= sl ? O.qThrough(q0, O.free(s)) : O.qThrough(O.qThrough(O.qThrough(q0, O.free(sl)), O.lens(f)), O.free(s - sl));
        return { u: y[0], v: y[1], w: O.qRadius(q, lambda), power: f0 * P, bare: f0 * P, masks: [] };
      }
      /* Behind the entrance mirror the light has the cavity's mode, on the cavity's axis. With the cavity
         on its TEM00 resonance the power carried through is the TEM00 share. A card inside stops the
         light after half a round trip, so nothing resonates: only what the entrance mirror passes once
         falls on it, 1 - r = pi/F for a finesse F = pi sqrt(r)/(1 - r) and r near 1. */
      const c = env.st.card, out = AT.probeOpts(probe).block, inside = !out && c !== null && c > sCav && c < sExit, k = inside ? Math.PI / cv.finesse : o.orders[0];
      return { u: 0, v: 0, w: w0 * Math.sqrt(1 + ((s - sC) / zR) ** 2), power: f0 * k * P, bare: f0 * P, masks: [] };
    }
    /* The photodiode, the camera (a pick-off) and the meter all stand behind the exit mirror and see only
       transmitted light. So any card before them darkens them: before the cavity no light reaches it,
       inside it nothing resonates (above), behind it the transmitted beam is stopped. */
    const truePower = o => (cutAt(env, sPD, false) ? 0 : 1) * o.orders[0] * env.laserPower();
    function face(o, i, probe) {
      // power: what the scan's peaks add up to with every order on resonance (the drawing scales by it).
      // fields: incident on the cavity, the share of it in the cavity's TEM00 mode (mode matching), and
      // what the detector gets on the TEM00 resonance. An ideal lossless symmetric cavity reflects the rest.
      const P = cutAt(env, sPD, probe) ? 0 : env.laserPower(), Pin = cutAt(env, sCav, probe) ? 0 : env.laserPower();
      const card = env.st.card, broken = !AT.probeOpts(probe).card && card !== null && card > sCav && card < sExit;
      const through = broken ? 0 : Pin * o.orders[0];
      const base = { power: P, fields: { incident: Pin, matching: o.orders[0], transmitted: through, detected: P * o.orders[0], reflected: Pin - through - (broken ? Pin * Math.PI / cv.finesse : 0) }, bare: env.laserPower(), masks: [], orders: o.orders, missing: o.missing, cx: o.hx.c, cy: o.hy.c, u: 0, v: 0, w: w0, best: M };
      if (i === 0) return Object.assign(base, { kind: 'scope', spacing: nu, finesse: cv.finesse, first: cv.first, scan: cv.scan });
      return Object.assign(base, { kind: 'cavityMode' });
    }
    function offsets(o) {
      return [{ u: o.dx[0], v: o.dx[1], tol: tol[0] }, { u: o.th[0], v: o.th[1], tol: tol[1] }, { u: o.dz, v: 0, tol: tol[2] }]
        .map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    const path = o => [lay.legs[0].origin, lay.m1, along(lay, lay.sM2, o.t1.map(x => x * D)), along(lay, o.B.sl, o.y),
      along(lay, sCav, o.y.map((x, i) => x + (sCav - o.B.sl) * o.th[i])), along(lay, sPD, [0, 0])];
    /* Walking one target per mirror converges only if |(a1/p1)(p2/a2)| < 1 (p, a: position and angle
       at the centre per radian of mirror 1 and 2); with a 400 mm lens 'M2 position, M1 angle' gives 1.42
       per round (diverges) and the other way 0.70, and some beams give 0.99. So Level 11 walks both
       mirrors of an axis together (config joint), and this factor is only reported. */
    const J = (k) => { const v = [0, 0, 0, 0, dStar], e = 1e-6; v[k] = e; const o = compute(v), z = compute([0, 0, 0, 0, dStar]); return [(o.dx[0] - z.dx[0]) / e, (o.th[0] - z.th[0]) / e]; };
    const m1 = J(0), m2 = J(2), walkFactor = Math.abs(m1[0] / m1[1] * m2[1] / m2[0]);
    const knobs = cfg.knobs;
    const C0 = 299792458, fsr = C0 / (2 * cv.L);
    return {
      knobs, planes: [sLens, sCav], start: { values, turns },
      ends: o => [0, lay.sM1, lay.sM2, o.B.sl, sCav, sPD],
      compute, beamAt, face, offsets, path, truePower, tilt: () => null,
      requiredEnd: () => sPD,
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: () => ['photodiode (cavity scan)', 'camera behind the cavity (pick-off)', 'power meter'].map(name => ({ name, at: sPD,
        needs: [{ branch: 'through the resonating cavity', to: sPD }] })),
      performance: o => ({ value: o.orders[0] / M, min: 0.9, key: 'tem00' }),
      lensAt: o => [{ s: o.B.sl, u: 0, v: 0 }],
      idealValues: [0, 0, 0, 0, dStar],
      info: { w0, zR, nu, sLens, sCav, sC, sExit, sPD, L: cv.L, R: cv.R, g, finesse: cv.finesse, f, Lm: cv.at, D, theta0,
        fsr, linewidth: fsr / cv.finesse, wMirror: w0 * Math.sqrt(1 + (cv.L / 2 / zR) ** 2), stable: g * g < 1,
        M, dStar, wBest: Bs.w, RBest: Bs.R, waistBest: Bs.zw - sC, ws: O.qRadius({ re: 0, im: Bs.q.im }, lambda), tol, share, worst, walkFactor }
    };
  }

  // ---------- Polarisation ----------
  /* Jones calculus with complex numbers as [re, im]. A retarder of retardance G with its fast
     axis at angle t: R(t) diag(1, e^iG) R(-t). */
  const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const cadd = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const cscale = (a, k) => [a[0] * k, a[1] * k];
  function plate(E, t, G) {
    const c = Math.cos(t), s = Math.sin(t), e = [Math.cos(G), Math.sin(G)];
    const a = cadd(cscale(E[0], c), cscale(E[1], s)), b = cadd(cscale(E[0], -s), cscale(E[1], c)); // into the plate's axes
    const b2 = cmul(b, e);
    return [cadd(cscale(a, c), cscale(b2, -s)), cadd(cscale(a, s), cscale(b2, c))];
  }
  // Azimuth psi and ellipticity chi of a Jones vector, from its Stokes parameters.
  function ellipse(E) {
    const x2 = E[0][0] ** 2 + E[0][1] ** 2, y2 = E[1][0] ** 2 + E[1][1] ** 2, xy = cmul(E[0], [E[1][0], -E[1][1]]);
    const S0 = x2 + y2, S1 = x2 - y2, S2 = 2 * xy[0], S3 = -2 * xy[1];
    return { psi: Math.atan2(S2, S1) / 2, chi: Math.asin(Math.max(-1, Math.min(1, S3 / S0))) / 2, S0 };
  }
  // An ellipse at azimuth psi with ellipticity chi: R(psi) [cos chi, i sin chi].
  const elliptical = (psi, chi) => [[Math.cos(psi) * Math.cos(chi), -Math.sin(psi) * Math.sin(chi)],
    [Math.sin(psi) * Math.cos(chi), Math.cos(psi) * Math.sin(chi)]];

  function polarModel(cfg, level, lay, rng, env) {
    const pl = cfg.polar, sQ = lay.sM2 + pl.qwp, sH = lay.sM2 + pl.hwp, sP = lay.sM2 + pl.pbs, sMeter = lay.sM2 + cfg.meter.at;
    const q0 = O.qAtWaist(cfg.laser.waist, cfg.laser.lambda);
    // The input polarisation: from a fiber, an ellipse at a random azimuth; from a laser, a line.
    const psi0 = rng.range(-90, 90) * deg, chi0 = (rng.uniform() < 0.5 ? -1 : 1) * rng.range(...pl.ellipticity) * deg * (pl.input === 'fiber' ? 1 : 0);
    const Ein = elliptical(psi0, chi0);
    // Each error alone may send 'reject' of the power to the other port: sin^2(err) = reject.
    const tol = Math.asin(Math.sqrt(pl.reject));
    const afterQ = q => ellipse(plate(Ein, q, Math.PI / 2));
    function compute(v) {
      const E1 = plate(Ein, v[0], Math.PI / 2), E2 = plate(E1, v[1], Math.PI), e1 = ellipse(E1), e2 = ellipse(E2);
      const T = E2[0][0] ** 2 + E2[0][1] ** 2, Rj = E2[1][0] ** 2 + E2[1][1] ** 2;
      return { v, e1, e2, T, R: Rj, chi: e1.chi, psi: e2.psi };
    }
    // Start: the quarter-wave plate a tolerances of ellipticity off (found by halving from the
    // ellipse's axis), and the half-wave plate b tolerances of azimuth off.
    const st0 = level.start, sq = rng.uniform() < 0.5 ? -1 : 1, sh = rng.uniform() < 0.5 ? -1 : 1;
    const wantChi = Math.min(rng.range(...st0.a) * tol, 40 * deg);
    const near = [psi0, psi0 + Math.PI / 2].reduce((a, b) => Math.abs(afterQ(a).chi) < Math.abs(afterQ(b).chi) ? a : b);
    // Kept within 30 degrees of the axis, where turning the plate still changes the ellipticity
    // steadily (at 45 degrees it stops changing and a beginner's turn has no clear direction).
    const reach = Math.abs(afterQ(near + sq * 30 * deg).chi);
    // dq is a size (>= 0); its sign is sq, applied once below (review A5: the laser case applied sq twice,
    // so every linear start had the same sign).
    const dq = pl.input === 'fiber' ? O.rootOf(d => Math.min(wantChi, reach) - Math.abs(afterQ(near + sq * d).chi), 0, 30 * deg, 'quarter-wave plate start', { maxExpand: 0 }) : rng.range(...st0.a) * tol;
    const qStart = near + sq * dq;
    // The half-wave plate angle that would put the line on the transmission axis, then b off.
    const psi1 = afterQ(qStart).psi, hStart = psi1 / 2 + sh * rng.range(...st0.b) * tol / 2;
    const values = [qStart, hStart], turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));
    const wrap = a => { a = (a + Math.PI / 2) % Math.PI; if (a < 0) a += Math.PI; return a - Math.PI / 2; };
    function offsets(o) {
      return [{ u: o.chi, v: 0, tol }, { u: wrap(o.psi), v: 0, tol }].map(x => Object.assign(x, { rho: Math.abs(x.u) }));
    }
    function beamAt(o, s, probe) {
      const f0 = cutAt(env, s, probe) ? 0 : 1, P = env.laserPower() * (s > sP ? portT(o) : 1);
      return { u: 0, v: 0, w: O.qRadius(O.qThrough(q0, O.free(s)), cfg.laser.lambda), power: f0 * P, bare: f0 * P, masks: [] };
    }
    /* A lossless splitter with extinction ratio ER (review item A5): each port passes a share
       eps = 1/(ER + 1) of the polarisation meant for the other one, so a pure p input gives
       PT : PR = (1 - eps) : eps = ER : 1, and PT + PR = T + R = 1 for any input (the old
       T + R/ER, R + T/ER summed to 1 + 1/ER). T and R are the Jones powers along and across the
       transmission axis. */
    const eps = 1 / (pl.extinction + 1);
    const portT = o => (1 - eps) * o.T + eps * o.R, portR = o => eps * o.T + (1 - eps) * o.R;
    const truePower = o => (cutAt(env, sMeter, false) ? 0 : 1) * portT(o) * env.laserPower();
    function face(o, i, probe) {
      // The polarimeter sits after the half-wave plate (plane sH), the port meters at the PBS (review
      // G3: both used the PBS place, so a card between the two blanked the polarimeter).
      // The transmitted port runs on along the bench to its meter, so it needs the way free up to there.
      const P = cutAt(env, i === 0 ? sH : sP, probe) ? 0 : env.laserPower(), PT = cutAt(env, sMeter, probe) ? 0 : env.laserPower();
      if (i === 0) return { kind: 'ellipse', power: P, bare: env.laserPower(), masks: [], u: 0, v: 0, w: 1e-3,
        before: ellipse(Ein), afterQ: o.e1, after: o.e2, qwp: o.v[0], hwp: o.v[1] };
      return { kind: 'ports', power: P, bare: env.laserPower(), masks: [], u: 0, v: 0, w: 1e-3, T: portT(o) * PT, R: portR(o) * P, extinction: pl.extinction };
    }
    const path = () => [lay.legs[0].origin, lay.m1, lay.m2, ...[sQ, sH, sP, sMeter].map(s => along(lay, s, [0, 0]))];
    return {
      knobs: cfg.knobs, planes: [sH, sP], start: { values, turns },
      ends: () => [0, lay.sM1, lay.sM2, sQ, sH, sP, sMeter],
      compute, beamAt, face, offsets, path, truePower,
      requiredEnd: () => sMeter,
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: () => [{ name: 'polarimeter (pick-off after the half-wave plate)', at: sH, needs: [{ branch: 'beam', to: sH }] },
        { name: 'port meters', at: sP, needs: [{ branch: 'rejected port', to: sP }, { branch: 'transmitted port', to: sMeter }] },
        { name: 'power meter', at: sMeter, needs: [{ branch: 'transmitted port', to: sMeter }] }],
      // The rejected port may take at most three times the per-error allowance.
      performance: o => ({ value: 1 - o.R, min: 1 - 3 * pl.reject, key: 'rejected' }),
      idealValues: [near, afterQ(near).psi / 2],
      lensAt: () => [], tilt: () => null,
      info: { tol, psi0, chi0, sQ, sH, sP, sMeter, extinction: pl.extinction, input: pl.input, eps, best: 1 - eps }
    };
  }

  // ---------- AOM double pass ----------
  /* Single-pass Bragg efficiency (review item B3). A sound wave of frequency F and speed v is a
     grating of period Lambda = v/F; light at the Bragg angle theta_B = lambda/(2 Lambda) = lambda F/(2v)
     goes into the first order, deflected by 2 theta_B and shifted by +F. Coming in at an angle mis from
     the Bragg angle of that frequency, the phase mismatch over the interaction length L gives
     eta = eta0 sinc^2(L mis / Lambda), sinc x = sin(pi x)/(pi x) (weak-interaction / small-mismatch
     form; Saleh and Teich, Fundamentals of Photonics, ch. 19). The AOM is set once for the centre
     frequency Fc, tilted d from that Bragg angle; at F = Fc + df the Bragg angle is theta_B(Fc) +
     lambda df/(2v), so mis = d - kappa df/2 with kappa = lambda/v, and Lambda = v/F changes too. */
  const sinc = x => Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
  const bragg = (a, d, F = a.rf) => a.eta * sinc(a.length * d / (a.v / F)) ** 2;
  /* The cat's eye (lens f at f + e from the AOM, mirror at its focus, tilted alpha). The round trip
     from the AOM back to it is the ray matrix [[-1, -2e], [0, -1]] plus 2 f alpha of offset, so the
     return is always antiparallel to the first-order beam (no angle error, whatever the RF) and only
     displaced: a ray leaving at t comes back -2 e t + 2 f alpha from where it left. Being antiparallel,
     the return meets the grating with the same mismatch as the first pass and is diffracted again with
     the same efficiency, into the direction opposite to the input, shifted by 2F in all.
     With the RF tuned by df the first order turns by t = kappa df, so the output is displaced by
     D(df) = 2 f alpha - 2 e kappa df along the deflection plane and 2 f alpha_v across it, with no
     change of angle: at e = 0 the output does not walk as the RF is swept (the reason for the cat's eye).
     The output goes to the meter through a single-mode fiber coupler aligned to the ideal return path
     (as in most double-pass setups), so a displacement D costs exp(-|D|^2/w^2) (two beams of radius w).
     Output power at F: T(F) = eta(F)^2 exp(-|D(df)|^2/w^2). Computed at the centre and both ends of the
     sweep; the meter reads the centre. Left out: the change of the deflection with the AOM tilt (second
     order, 2 theta_B d), RF power and transducer bandwidth (eta0 taken flat across the sweep). */
  function aomModel(cfg, level, lay, rng, env) {
    const a = cfg.aom, lambda = cfg.laser.lambda, Lam = a.v / a.rf, sA = lay.sM2 + a.at, sMeter = lay.sM2 + cfg.meter.at;
    const thB = lambda / (2 * Lam), kappa = lambda / a.v; // Bragg angle at the centre; deflection per Hz
    const q0 = O.qAtWaist(cfg.laser.waist, lambda), w = O.qRadius(O.qThrough(q0, O.free(sA)), lambda);
    const freqs = [a.rf - a.sweep, a.rf, a.rf + a.sweep];
    // Tolerances: each error alone keeps frac of the best double-pass power at the centre frequency.
    const dTol = O.rootOf(d => bragg(a, d) ** 2 - a.frac * a.eta ** 2, 0, Lam / a.length, 'AOM angle tolerance', { maxExpand: 0 });
    const yTol = w * Math.sqrt(-Math.log(a.frac));
    const sw = 2 * a.sweep * kappa;                 // deflection change across the sweep
    const walkTol = a.walk * w;                     // output walk allowed across the sweep
    const eTol = walkTol / (2 * sw);
    function compute(v) {
      const d = v[0], y = [2 * a.f * v[1], 2 * a.f * v[2]], e = v[3];
      const at = freqs.map(F => {
        const df = F - a.rf, eta = bragg(a, d - kappa * df / 2, F), D = [y[0] - 2 * e * kappa * df, y[1]];
        return { F, eta, D, T: eta * eta * Math.exp(-(D[0] ** 2 + D[1] ** 2) / (w * w)), angle: 0 };
      });
      const c = at[1], walk = Math.abs(at[2].D[0] - at[0].D[0]);
      return { v, eta: c.eta, y, walk, T: c.T, at, Tmin: Math.min(...at.map(x => x.T)) };
    }
    // Best possible: aligned (d, alpha, e = 0); the sweep ends still lose to the Bragg mismatch.
    const ideal = compute([0, 0, 0, 0]);
    /* The completion gate: the weakest of the three frequencies, against the aligned bench's weakest,
       must be at least what the worst state inside all three tolerances keeps (so 'in tolerance' and
       'performance' agree), computed here over the corners. */
    let gate = 1;
    for (const sd of [-1, 1]) for (const se of [-1, 1]) for (let k = 0; k < 16; k++) {
      const ang = 2 * Math.PI * k / 16, r = yTol / (2 * a.f);
      gate = Math.min(gate, compute([sd * dTol, r * Math.cos(ang), r * Math.sin(ang), se * eTol]).Tmin / ideal.Tmin);
    }
    const st0 = level.start, pick = r => (rng.uniform() < 0.5 ? -1 : 1) * rng.range(...r);
    const ang = rng.range(0, 2 * Math.PI), yr = rng.range(...st0.b) * yTol;
    // The lens stays at least 0.4 f from the AOM, and within reach of the rail.
    const e = Math.sign(pick([1, 1])) * Math.min(rng.range(...st0.c) * eTol, 0.6 * a.f, 0.6 * cfg.knobs[3].gain * cfg.knobs[3].travel);
    const values = [pick(st0.a) * dTol, yr * Math.cos(ang) / (2 * a.f), yr * Math.sin(ang) / (2 * a.f), e];
    const turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));
    function offsets(o) {
      return [{ u: o.v[0], v: 0, tol: dTol }, { u: o.y[0], v: o.y[1], tol: yTol }, { u: o.walk * Math.sign(o.v[3] || 1), v: 0, tol: walkTol }]
        .map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    function beamAt(o, s, probe) {
      const f0 = cutAt(env, s, probe) ? 0 : 1, P = env.laserPower() * (s > sA ? o.eta : 1);
      return { u: 0, v: 0, w: O.qRadius(O.qThrough(q0, O.free(s)), lambda), power: f0 * P, bare: f0 * P, masks: [] };
    }
    // Any card on the way out or back stops the output.
    const sMirror = o => sA + 2 * a.f + o.v[3]; // the cat's eye mirror, on the lens's carriage
    const truePower = o => (cutAt(env, sMirror(o), false) ? 0 : 1) * o.T * env.laserPower();
    // Camera fields of view (review item A8): wide enough for both first-pass orders at this
    // wavelength and RF, with a margin of 3 spot radii; the output camera for the start's spots.
    const wCard = 1.4 * w, cardHalf = Math.max(4e-3, 1.15 * thB * a.card + 3 * wCard);
    const s0 = compute(values), outHalf = Math.max(1.5e-3, 1.15 * Math.max(...s0.at.map(x => Math.hypot(...x.D))) + 3 * w, 1.6 * yTol);
    function face(o, i, probe) {
      const P = cutAt(env, sA, probe) ? 0 : env.laserPower();
      // First-pass card: a pick-off right behind the AOM shows the zero and first order, 2 thB apart a.card
      // on. It needs the light only up to the AOM.
      if (i === 0) return { kind: 'twoSpots', w: wCard, power: P, bare: env.laserPower(), masks: [],
        spots: [[-thB * a.card, 0], [thB * a.card, 0]], weights: [P * (1 - o.eta), P * o.eta], eta: o.eta, half: cardHalf };
      // Output camera, exposed at both ends of the RF sweep: each spot at its own place and power.
      // The output is light that went to the cat's eye mirror and back: a card anywhere on that
      // round trip blanks it, as it does the meter (review G3: only the path up to the AOM was checked).
      const back = cutAt(env, sMirror(o), probe) ? 0 : 1;
      const lo = o.at[0], hi = o.at[2], Pout = back * P * Math.max(lo.T, hi.T);
      return { kind: 'twoSpots', w, power: Pout, bare: env.laserPower(), masks: [],
        spots: [lo.D, hi.D], weights: [back * P * lo.T, back * P * hi.T], ring: yTol, half: outHalf, sweep: o.at };
    }
    // The beam to the cat's eye lens and on to its mirror, one focal length behind it on the same carriage.
    const path = o => [lay.legs[0].origin, lay.m1, lay.m2, along(lay, sA, [0, 0]), along(lay, sA + a.f + o.v[3], [0, 0]), along(lay, sA + 2 * a.f + o.v[3], [0, 0])];
    return {
      knobs: cfg.knobs, planes: [sA, sMeter], start: { values, turns },
      ends: o => [0, lay.sM1, lay.sM2, sA, sA + a.f + o.v[3], sMirror(o)],
      compute, beamAt, face, offsets, path, truePower,
      // Out to the cat's eye mirror and back through the AOM.
      requiredEnd: sMirror,
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: o => [{ name: 'first-pass card (pick-off behind the AOM)', at: sA, needs: [{ branch: 'first pass', to: sA }] },
        { name: 'output camera', at: lay.sM2 + a.at - 0.15, needs: [{ branch: 'out to the cat\'s eye mirror and back', to: sMirror(o) }] },
        { name: 'power meter', at: lay.sM2 + a.at - 0.15, needs: [{ branch: 'out to the cat\'s eye mirror and back', to: sMirror(o) }] }],
      performance: o => ({ value: o.Tmin / ideal.Tmin, min: gate - 1e-9, key: 'doublePass' }),
      lensAt: o => [{ s: sA + a.f + o.v[3], u: 0, v: 0 }],
      tilt: () => null,
      info: { w, Lam, thB, kappa, sw, dTol, yTol, walkTol, eTol, sA, sMeter, f: a.f, rf: a.rf, sweep: a.sweep, eta0: a.eta, length: a.length,
        v: a.v, ideal: ideal.at.map(x => x.T), gate, cardHalf, outHalf, card: a.card, shift: 2 * a.rf }
    };
  }

  AT.cavityModel = cavityModel;
  AT.polarModel = polarModel;
  AT.aomModel = aomModel;
  // Exposed for the independent reference checks (tools/validation).
  AT.cavityHG = hgAmplitudes;
  AT.cavityOrders = orderPowers;
  AT.aomBragg = bragg;
  Object.assign(AT.optics, { cavityWaist, modeSpacing, modeOrders, hgAmplitudes, orderPowers, plate, ellipse, elliptical, bragg });
})(globalThis);
