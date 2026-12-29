/* The benches of Milestone 5. No display code; like lens.js and relay.js, each model gives
   createBench (bench.js) its knobs, start and optics. Views look along the beam: u right, v up.

   Level 7, fiber coupling: values [t1h, t1v, t2h, t2v, dz] = beam angles added by M1 and M2
   (rad) and the focus error of the fiber stage (m). With D from M1 to M2 and L from M2 to the
   coupling lens (focal length f), the beam meets the lens at height y = D t1 + L (t1 + t2) and
   angle t1 + t2. At the fiber the spot is f (t1 + t2) off the core and comes in at y / f.

   Level 8, Michelson: values [ah, av, dL] = tilt of the arm 2 mirror (rad) and how much longer
   arm 2 is than arm 1 (m). The mount pivots at a corner, so the mirror centre also moves by
   lever x (ah + av): dLe = dL + lever (ah + av), and the path difference is OPD = 2 dLe. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const O = AT.optics, C = 299792458;

  const polar = (rng, r) => { const a = rng.range(0, 2 * Math.PI); return [r * Math.cos(a), r * Math.sin(a)]; };
  const cutAt = (env, s, probe) => AT.cutAt(env, s, probe); // see bench.js: probe options
  const along = (lay, leg, s, y) => {
    const L = lay.legs[leg];
    return O.along(O.along(O.along(L.origin, L.dir, s - L.s0), L.right, y[0]), [0, 0, 1], y[1]);
  };

  // ---------- Fiber coupling ----------
  /* The plan's coupling formula, kept for the Level 11 cavity until it gets its own overlap model:
     dx offset, theta angle, dz focus error from the mode (radius wf); M the size match. */
  function coupling(fb, lambda, dx, theta, dz, M) {
    const zR = Math.PI * fb.wf * fb.wf / lambda;
    return M * Math.exp(-((dx / fb.wf) ** 2) - (Math.PI * fb.wf * theta / lambda) ** 2) / (1 + (dz / (2 * zR)) ** 2);
  }
  const sizeMatch = (ws, wf) => 4 / (ws / wf + wf / ws) ** 2;

  /* Level 7 coupling, exact for a paraxial Gaussian beam into a Gaussian fiber mode (review item B1).
     The laser's q is propagated through free space, the lens and free space to the fiber facet, a
     distance f + dz behind the lens (dz: the focus stage). There the beam has radius w and wavefront
     radius R; the chief ray, entering the lens at height y with angle ts, leaves at angle a = ts - y/f
     and meets the facet at p = y + (f + dz) a. The fiber's mode is a waist of radius wf, flat, on the
     axis. eta = overlap1D(w, R, wf, p_x, a_x) overlap1D(w, R, wf, p_y, a_y) (optics.js), which holds
     the size and curvature mismatch, the offset, the angle and their cross terms together. */
  function fiberOptics(lambda, waist, sLens, f, wf) {
    const q0 = O.qAtWaist(waist, lambda), qL = O.qThrough(q0, O.free(sLens)), qA = O.qThrough(qL, O.lens(f));
    const at = dz => { const q = O.qThrough(qA, O.free(f + dz)); return { q, w: O.qRadius(q, lambda), R: O.qCurvature(q) }; };
    const eta = (dz, p = [0, 0], a = [0, 0]) => {
      const b = at(dz);
      return O.overlap1D(b.w, b.R, wf, p[0], a[0], lambda) * O.overlap1D(b.w, b.R, wf, p[1], a[1], lambda);
    };
    // The beam's own waist behind the lens (where Re q = 0), and the stage position that couples most.
    const zWaist = -qA.re - f, zR = Math.PI * wf * wf / lambda;
    const zStar = O.argmax(dz => eta(dz), zWaist - 20 * zR, zWaist + 20 * zR);
    return { q0, qL, qA, at, eta, zWaist, zStar, best: eta(zStar), nominal: eta(0), wLens: O.qRadius(qL, lambda) };
  }

  function fiberModel(cfg, level, lay, rng, env) {
    const fb = cfg.fiber, lambda = cfg.laser.lambda, f = fb.f, D = lay.sM2 - lay.sM1, L = fb.at, wf = fb.wf;
    const sLens = lay.sM2 + L, sFiber = sLens + f;
    const theta0 = lambda / (Math.PI * wf), zR = Math.PI * wf * wf / lambda;
    const F = fiberOptics(lambda, cfg.laser.waist, sLens, f, wf), M = F.best, zStar = F.zStar;
    const q0 = F.q0, qL = F.qL, wLens = F.wLens;
    /* Tolerances: each error alone costs the same share of the best as frac of its 1/e value did in
       the plan's formula, exp(-frac^2), solved on the exact model with a bracketed root. Then the
       worst corner of all three together is checked: if it keeps less than 90% of the best, the share
       is raised (each tolerance shrinks) by another root solve until the worst corner keeps 90%. */
    const rel = (p, a, dz) => F.eta(zStar + dz, p, a) / M;
    const tolsFor = share => {
      const t0 = O.rootOf(d => rel([d, 0], [0, 0], 0) - share, 0, wf, 'fiber offset tolerance');
      const t1 = O.rootOf(t => rel([0, 0], [t, 0], 0) - share, 0, theta0, 'fiber angle tolerance');
      const tp = O.rootOf(z => rel([0, 0], [0, 0], z) - share, 0, 2 * zR, 'fiber focus tolerance');
      const tm = O.rootOf(z => rel([0, 0], [0, 0], -z) - share, 0, 2 * zR, 'fiber focus tolerance');
      return [t0, t1, Math.min(tp, tm)];
    };
    const N = 16, worstFor = t => {
      let worst = 1;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const z of [-t[2], 0, t[2]]) {
        const ai = 2 * Math.PI * i / N, aj = 2 * Math.PI * j / N;
        worst = Math.min(worst, rel([t[0] * Math.cos(ai), t[0] * Math.sin(ai)], [t[1] * Math.cos(aj), t[1] * Math.sin(aj)], z));
      }
      return worst;
    };
    let share = Math.exp(-fb.frac * fb.frac), tol = tolsFor(share), worst = worstFor(tol);
    if (worst < 0.9) {
      share = O.rootOf(sh => worstFor(tolsFor(sh)) - 0.9, share, 1 - 1e-6, 'fiber tolerance share');
      tol = tolsFor(share); worst = worstFor(tol);
    }

    // Start: spot offset a wf, angle b theta0 and focus c 2 zR from the best, from the level's ranges.
    const st0 = level.start;
    const p0 = polar(rng, rng.range(...st0.a) * wf), a0 = polar(rng, rng.range(...st0.b) * theta0);
    const dz0 = zStar + (rng.uniform() < 0.5 ? -1 : 1) * rng.range(...st0.c) * 2 * zR;
    // Invert the ray: y = p - (f + dz) a, ts = a + y/f, t1 = (y - L ts)/D.
    const y0 = p0.map((x, i) => x - (f + dz0) * a0[i]), ts0 = a0.map((x, i) => x + y0[i] / f);
    const t10 = y0.map((x, i) => (x - L * ts0[i]) / D);
    const values = [t10[0], t10[1], ts0[0] - t10[0], ts0[1] - t10[1], dz0];
    const turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));

    function compute(v) {
      const t1 = [v[0], v[1]], ts = [v[0] + v[2], v[1] + v[3]], dz = v[4];
      const y = t1.map((x, i) => D * x + L * ts[i]);
      const th = ts.map((x, i) => x - y[i] / f), dx = y.map((x, i) => x + (f + dz) * th[i]);
      const eta = F.eta(dz, dx, th);
      return { v, t1, ts, y, dx, th, dz, eta };
    }
    function beamAt(o, s, probe) {
      const f0 = cutAt(env, s, probe) ? 0 : 1, P = env.laserPower();
      let y = [0, 0];
      if (s > lay.sM1 && s <= lay.sM2) y = o.t1.map(x => x * (s - lay.sM1));
      else if (s > lay.sM2 && s <= sLens) y = o.t1.map((x, i) => D * x + (s - lay.sM2) * o.ts[i]);
      else if (s > sLens) y = o.y.map((x, i) => x + (s - sLens) * o.th[i]);
      const q = s <= sLens ? O.qThrough(q0, O.free(s)) : O.qThrough(F.qA, O.free(s - sLens));
      return { u: y[0], v: y[1], w: O.qRadius(q, lambda), power: f0 * P, bare: f0 * P, masks: [] };
    }
    const sFacet = o => sFiber + o.dz;
    const truePower = o => (cutAt(env, sFacet(o), false) ? 0 : 1) * o.eta * env.laserPower();
    function face(o, i, probe) {
      if (i === 0) return Object.assign(beamAt(o, sLens - 1e-4, probe), { kind: 'target', u: o.y[0], v: o.y[1], tol: tol[1] * f });
      // The fiber's far end shines on a card: a fixed spot whose brightness is the coupled power.
      const P = cutAt(env, sFacet(o), probe) ? 0 : o.eta * env.laserPower();
      return { kind: 'fiberOut', u: 0, v: 0, w: 3e-3, power: P, bare: env.laserPower(), masks: [], eta: o.eta, best: M };
    }
    // What the trainee must remove: the spot offset and angle at the facet, and the focus from the best.
    function offsets(o) {
      return [{ u: o.dx[0], v: o.dx[1], tol: tol[0] }, { u: o.th[0], v: o.th[1], tol: tol[1] }, { u: o.dz - zStar, v: 0, tol: tol[2] }]
        .map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    const path = o => [lay.legs[0].origin, lay.m1, along(lay, 1, lay.sM2, o.t1.map(x => x * D)),
      along(lay, 2, sLens, o.y), along(lay, 2, sFacet(o), o.dx)];
    return {
      knobs: cfg.knobs, planes: [sLens, sFiber], start: { values, turns },
      ends: o => [0, lay.sM1, lay.sM2, sLens, sFacet(o)],
      compute, beamAt, face, offsets, path, truePower,
      // The facet rides on the focus stage: the light must reach it where it is now, not at the
      // stage's zero (rc.1 used the zero, so a card between the two finished the level in the dark).
      requiredEnd: sFacet,
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: o => [{ name: 'target cap on the coupling lens', at: sLens, needs: [{ branch: 'beam', to: sLens - 1e-4 }] },
        { name: 'fiber output card', at: sFacet(o), needs: [{ branch: 'into the fiber', to: sFacet(o) }] },
        { name: 'power meter', at: sFacet(o), needs: [{ branch: 'into the fiber', to: sFacet(o) }] }],
      // At least 90% of the best coupling these optics allow.
      performance: o => ({ value: o.eta / M, min: 0.9, key: 'coupling' }),
      lensAt: o => [{ s: sFiber, u: 0, v: 0, dz: o.dz }],
      tilt: () => null,
      // The values the aligned bench has, for the reach check (bench.js).
      idealValues: [0, 0, 0, 0, zStar],
      // For the physics panel.
      info: { theta0, zR, ws: F.at(F.zWaist).w, wLens, M, nominal: F.nominal, zStar, zWaist: F.zWaist,
        wFocus: F.at(zStar).w, RFocus: F.at(zStar).R, wAtF: F.at(0).w, RAtF: F.at(0).R, D, L, tol, share, worst }
    };
  }

  /* Until the cavity gets its own model: the plan's fiber model, which the Level 11 cavity is built
     on. Same values and geometry; the cavity overrides the coupling. */
  function fiberModelPlan(cfg, level, lay, rng, env) {
    const fb = cfg.fiber, lambda = cfg.laser.lambda, f = fb.f, D = lay.sM2 - lay.sM1, L = fb.at;
    const sLens = lay.sM2 + L, sFiber = sLens + f;
    const theta0 = lambda / (Math.PI * fb.wf), zR = Math.PI * fb.wf * fb.wf / lambda;
    const tol = [fb.frac * fb.wf, fb.frac * theta0, fb.frac * 2 * zR];
    const q0 = O.qAtWaist(cfg.laser.waist, lambda), qL = O.qThrough(q0, O.free(sLens));
    const wLens = O.qRadius(qL, lambda), ws = lambda * f / (Math.PI * wLens);
    const qF = O.qThrough(O.qThrough(qL, O.lens(f)), O.free(f)), M = sizeMatch(O.qRadius(qF, lambda), fb.wf);
    const st0 = level.start;
    const dx = polar(rng, rng.range(...st0.a) * fb.wf), th = polar(rng, rng.range(...st0.b) * theta0);
    const dz = (rng.uniform() < 0.5 ? -1 : 1) * rng.range(...st0.c) * 2 * zR;
    const ts = dx.map(x => x / f), y = th.map(x => x * f), t1 = y.map((x, i) => (x - L * ts[i]) / D);
    const values = [t1[0], t1[1], ts[0] - t1[0], ts[1] - t1[1], dz];
    const turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));
    function compute(v) {
      const t1 = [v[0], v[1]], ts = [v[0] + v[2], v[1] + v[3]];
      const y = t1.map((x, i) => D * x + L * ts[i]);
      const dx = ts.map(x => f * x), th = y.map(x => x / f);
      const eta = coupling(fb, lambda, Math.hypot(...dx), Math.hypot(...th), v[4], M);
      return { v, t1, ts, y, dx, th, dz: v[4], eta };
    }
    function beamAt(o, s, probe) {
      const f0 = cutAt(env, s, probe) ? 0 : 1, P = env.laserPower();
      let y = [0, 0];
      if (s > lay.sM1 && s <= lay.sM2) y = o.t1.map(x => x * (s - lay.sM1));
      else if (s > lay.sM2 && s <= sLens) y = o.t1.map((x, i) => D * x + (s - lay.sM2) * o.ts[i]);
      else if (s > sLens) y = o.y.map((x, i) => x + (s - sLens) * (o.ts[i] - x / f));
      const q = s <= sLens ? O.qThrough(q0, O.free(s)) : O.qThrough(O.qThrough(qL, O.lens(f)), O.free(s - sLens));
      return { u: y[0], v: y[1], w: O.qRadius(q, lambda), power: f0 * P, bare: f0 * P, masks: [] };
    }
    function offsets(o) {
      return [{ u: o.dx[0], v: o.dx[1], tol: tol[0] }, { u: o.th[0], v: o.th[1], tol: tol[1] }, { u: o.dz, v: 0, tol: tol[2] }]
        .map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    const path = o => [lay.legs[0].origin, lay.m1, along(lay, 1, lay.sM2, o.t1.map(x => x * D)),
      along(lay, 2, sLens, o.y), along(lay, 2, sFiber, o.dx)];
    return {
      knobs: cfg.knobs, planes: [sLens, sFiber], start: { values, turns },
      ends: () => [0, lay.sM1, lay.sM2, sLens, sFiber],
      compute, beamAt, offsets, path, tilt: () => null,
      info: { theta0, zR, ws, wLens, M, wFocus: O.qRadius(qF, lambda), D, L }
    };
  }

  // ---------- Michelson ----------
  // Fringe contrast against path difference for a Gaussian spectrum of FWHM dnu (plan formula).
  const visibility = (dnu, opd) => Math.exp(-((Math.PI * dnu * opd / C) ** 2) / (4 * Math.LN2));
  // The path difference at which the contrast falls to v.
  const opdFor = (dnu, v) => C / (Math.PI * dnu) * Math.sqrt(4 * Math.LN2 * Math.log(1 / v));
  function sourceOf(cfg, level) {
    const name = cfg.michelson.source && cfg.michelson.source !== 'auto' ? cfg.michelson.source : level.source || 'hene';
    const lambda = cfg.laser.lambda, s = AT.sources[name];
    return { name, dnu: s.dnu || C * s.dlambda / (lambda * lambda), dlambda: s.dlambda || s.dnu * lambda * lambda / C };
  }

  function michelsonModel(cfg, level, lay, rng, env) {
    const mi = cfg.michelson, lambda = cfg.laser.lambda, source = sourceOf(cfg, level);
    const sBS = lay.sM2 + mi.bs, sArm = sBS + mi.arm;
    const q0 = O.qAtWaist(cfg.laser.waist, lambda);
    const w = O.qRadius(O.qThrough(q0, O.free(sBS + 2 * mi.arm + mi.out)), lambda);
    const wFar = O.qRadius(O.qThrough(q0, O.free(sBS + 2 * mi.arm + mi.far)), lambda);
    const armTol = opdFor(source.dnu, mi.contrast) / 2;
    // Fringes across the beam (2w) for a mirror tilt a: 2 a 2w / lambda.
    const perRad = 4 * w / lambda;

    const st0 = level.start, a = polar(rng, rng.range(...st0.tilt));
    const dLe = (rng.uniform() < 0.5 ? -1 : 1) * Math.min(rng.range(...st0.arm), 0.95 * armTol + (source.name === 'hene' ? 0 : Infinity));
    const values = [a[0], a[1], dLe - mi.lever * (a[0] + a[1])];
    const turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));

    function compute(v) {
      const dLe = v[2] + mi.lever * (v[0] + v[1]), opd = 2 * dLe;
      return { v, a: [v[0], v[1]], dLe, opd, V: visibility(source.dnu, opd), N: [v[0] * perRad, v[1] * perRad] };
    }
    function beamAt(o, s, probe) {
      const f0 = cutAt(env, s, probe) ? 0 : 1, P = env.laserPower();
      // After the beam splitter half the light goes on to the arm 1 mirror.
      const k = s > sBS ? 0.5 : 1;
      return { u: 0, v: 0, w: O.qRadius(O.qThrough(q0, O.free(s)), lambda), power: f0 * k * P, bare: f0 * k * P, masks: [] };
    }
    function face(o, i, probe) {
      /* Each arm sends a quarter of the light to the output (the splitter passes and reflects half,
         twice). Arm 1 runs on along the bench to its mirror and back, so a card anywhere on it stops that
         beam both ways; arm 2 leaves the bench at the splitter. The contrast follows from what is left:
         V = 2 sqrt(p1 p2) |gamma| / (p1 + p2), |gamma| the source's coherence at this path difference. */
      const q = env.laserPower() / 4, p1 = cutAt(env, sArm, probe) ? 0 : q, p2 = cutAt(env, sBS, probe) ? 0 : q;
      const base = { power: p1 + p2, bare: env.laserPower(), weights: [p1, p2], masks: [] };
      if (i === 0) return Object.assign(base, { kind: 'fringes', w, a: o.a, opd: o.opd, lambda, dnu: source.dnu, gamma: o.V, V: O.twoBeam(p1, p2, o.V).V, N: o.N });
      // Far card: the two returning beams, apart by twice the tilt times the distance.
      return Object.assign(base, { kind: 'twoSpots', w: wFar, arms: true, spots: [[0, 0], o.a.map(x => 2 * x * mi.far)] });
    }
    function offsets(o) {
      return [{ u: o.N[0], v: o.N[1], tol: mi.fringes }, { u: o.dLe, v: 0, tol: armTol }]
        .map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    const path = () => [lay.legs[0].origin, lay.m1, lay.m2, along(lay, 2, sBS, [0, 0]), along(lay, 2, sArm, [0, 0])];
    return {
      knobs: cfg.knobs, planes: [sBS, sArm], start: { values, turns },
      ends: () => [0, lay.sM1, lay.sM2, sBS, sArm],
      compute, beamAt, face, offsets, path, truePower: () => 0, requiredEnd: () => sArm,
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: () => [['screen', mi.out], ['far card', mi.far]].map(([name, d]) => ({ name, at: sBS, aside: d,
        needs: [{ branch: 'arm 1', to: sArm }, { branch: 'arm 2', to: sBS }] })),
      lensAt: o => [{ s: sBS, u: 0, v: 0, dL: o.v[2] }],
      tilt: o => o.a,
      info: { source, armTol, w, wFar, perRad, sBS, sArm }
    };
  }

  AT.fiberModel = fiberModel;
  AT.fiberModelPlan = fiberModelPlan;
  AT.optics.fiberOptics = fiberOptics;
  AT.michelsonModel = michelsonModel;
  AT.optics.coupling = coupling;
  AT.optics.sizeMatch = sizeMatch;
  AT.optics.visibility = visibility;
  AT.optics.opdFor = opdFor;
})(globalThis);
