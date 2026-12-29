/* The extra setups, part 1. No display code; like the other models, each gives createBench
   (bench.js) its knobs, start and optics. Views look along the beam: u right, v up.

   Level 9, Mach-Zehnder: values [mbh, mbv, bsh, bsv] = beam angles added to arm B by mirror MB
   and by the second splitter BS2 (rad). MB is d before BS2, so at BS2 arm B is d a_MB off arm A
   and at an angle a_MB + a_BS; at a distance z after BS2 the two beams are y(z) = d a_MB + z (a_MB + a_BS)
   apart. Targets: y at the near card (a) and at the far card (b).

   Level 10, spatial filter: values [ox, oy, dz] = pinhole offset (m) from where the focus would be
   with the lens in place, and the lens's focus error (m). The beam meets the lens at a small angle
   inAngle, so the focus moves sideways by inAngle dz as the lens moves. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const O = AT.optics;

  const polar = (rng, r) => { const a = rng.range(0, 2 * Math.PI); return [r * Math.cos(a), r * Math.sin(a)]; };
  const cutAt = (env, s, probe) => AT.cutAt(env, s, probe); // see bench.js: probe options
  const along = (lay, s, y) => {
    const L = lay.legs[2];
    return O.along(O.along(O.along(L.origin, L.dir, s - L.s0), L.right, y[0]), [0, 0, 1], y[1]);
  };
  // Root of a decreasing function between lo and hi, by halving.

  // ---------- Mach-Zehnder ----------
  /* Contrast of the output fringes for splitters that reflect R: the arms bring (1 - R)^2 and R^2
     of the power, V = 2 R (1 - R) / (R^2 + (1 - R)^2). */
  const mzContrast = R => 2 * R * (1 - R) / (R * R + (1 - R) * (1 - R));

  function mzModel(cfg, level, lay, rng, env) {
    const mz = cfg.mz, lambda = cfg.laser.lambda, R = mz.split, d = mz.side;
    const sBS1 = lay.sM2 + mz.bs, sMA = sBS1 + mz.side;
    const q0 = O.qAtWaist(cfg.laser.waist, lambda);
    // Both arms are the same length: BS1 to BS2 is two sides of the square.
    const sOut = sBS1 + 2 * mz.side;
    const wNear = O.qRadius(O.qThrough(q0, O.free(sOut + mz.near)), lambda);
    const wFar = O.qRadius(O.qThrough(q0, O.free(sOut + mz.far)), lambda);

    // Start: the separations at the near and far cards, from the level's ranges.
    const st0 = level.start, ya = polar(rng, rng.range(...st0.near)), yb = polar(rng, rng.range(...st0.far));
    const th = ya.map((x, i) => (yb[i] - x) / (mz.far - mz.near)), p = ya.map((x, i) => x - mz.near * th[i]);
    const aMB = p.map(x => x / d), values = [aMB[0], aMB[1], th[0] - aMB[0], th[1] - aMB[1]];
    const turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));
    const phase0 = rng.range(0, 2 * Math.PI);

    function compute(v) {
      const aMB = [v[0], v[1]], th = [v[0] + v[2], v[1] + v[3]], p = aMB.map(x => d * x);
      const y = z => p.map((x, i) => x + z * th[i]);
      return { v, p, th, near: y(mz.near), far: y(mz.far) };
    }
    function beamAt(o, s, probe) {
      const f0 = cutAt(env, s, probe) ? 0 : 1, P = env.laserPower() * (s > sBS1 ? 1 - R : 1);
      return { u: 0, v: 0, w: O.qRadius(O.qThrough(q0, O.free(s)), lambda), power: f0 * P, bare: f0 * P, masks: [] };
    }
    function face(o, i, probe) {
      /* Arm A (passed by BS1) runs on along the bench to MA, so it needs the way free to MA; arm B leaves
         the bench at BS1. Here A passes BS2 and B is reflected by it; the other port of BS2 gets
         P R (1 - R) from each arm, so the four powers add up to P. */
      const P = env.laserPower(), inA = cutAt(env, sMA, probe) ? 0 : P * (1 - R), inB = cutAt(env, sBS1, probe) ? 0 : P * R;
      const pA = inA * (1 - R), pB = inB * R, other = [inA * R, inB * (1 - R)];
      if (i === 0) {
        // The phase between the arms at the centre: a fixed part plus the path the tilt adds.
        const phase = phase0 + 2 * Math.PI * (o.p[0] * o.th[0] + o.p[1] * o.th[1]) / (2 * lambda);
        return { kind: 'mzScreen', w: wNear, pA, pB, other, V: O.twoBeam(pA, pB).V, power: pA + pB, bare: env.laserPower(), shift: o.near, th: o.th, phase, lambda, masks: [] };
      }
      return { kind: 'twoSpots', w: wFar, arms: true, power: pA + pB, bare: P, spots: [[0, 0], o.far], weights: [pA, pB], other, masks: [] };
    }
    function offsets(o) {
      return [{ u: o.near[0], v: o.near[1], tol: mz.nearTol }, { u: o.far[0], v: o.far[1], tol: mz.farTol }]
        .map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    const path = () => [lay.legs[0].origin, lay.m1, lay.m2, along(lay, sBS1, [0, 0]), along(lay, sMA, [0, 0])];
    return {
      knobs: cfg.knobs, planes: [sOut + mz.near, sOut + mz.far], start: { values, turns },
      ends: () => [0, lay.sM1, lay.sM2, sBS1, sMA],
      compute, beamAt, face, offsets, path, truePower: () => 0,
      requiredEnd: () => sMA, // arm A runs on along the bench to MA: a card anywhere after BS1 cuts it
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: () => [['near screen', mz.near], ['far card', mz.far]].map(([name, d]) => ({ name, at: sMA, aside: d,
        needs: [{ branch: 'arm A', to: sMA }, { branch: 'arm B', to: sBS1 }] })),
      lensAt: () => [], tilt: () => null,
      info: { V: mzContrast(R), wNear, wFar, d, sBS1, sMA }
    };
  }

  // ---------- Spatial filter ----------
  /* The ripples on the input beam (dust and scratches upstream): fixed for every start, so the
     dirty beam always looks the same. Periods 0.3 to 1 beam radius, so they land 3 to 10 spot
     radii from the focus. In cycles per input beam radius. */
  const ripples = (() => {
    const r = AT.makeRng(11), out = [];
    for (let k = 0; k < 10; k++) {
      const f = 1 / r.range(0.3, 1), a = r.range(0, 2 * Math.PI);
      out.push([r.range(0.04, 0.09), f * Math.cos(a), f * Math.sin(a), r.range(0, 2 * Math.PI)]);
    }
    return out;
  })();

  function filterModel(cfg, level, lay, rng, env) {
    const fl = cfg.filter, lambda = cfg.laser.lambda, f = fl.f, Rp = fl.pinhole / 2;
    const sLens = lay.sM2 + fl.at, sPin = sLens + f, sCol = sPin + fl.f2, sOut = lay.sM2 + cfg.meter.at;
    const q0 = O.qAtWaist(cfg.laser.waist, lambda), qL = O.qThrough(q0, O.free(sLens));
    const wIn = O.qRadius(qL, lambda), w0 = lambda * f / (Math.PI * wIn), zR = Math.PI * w0 * w0 / lambda;
    const wz = dz => w0 * Math.sqrt(1 + (dz / zR) ** 2);
    const Tmax = O.apertureT(Rp, w0, 0);
    // Tolerances: each error alone keeps frac of the best power, so both together keep about frac^2.
    const rhoTol = O.rootOf(r => O.apertureT(Rp, w0, r) - fl.frac * Tmax, 0, Rp + 2 * w0, 'pinhole offset tolerance');
    const zTol = O.rootOf(z => O.apertureT(Rp, wz(z), 0) - fl.frac * Tmax, 0, 50 * zR, 'pinhole focus tolerance');
    const ang = fl.inAngle;

    // Start: in tolerances, so every pinhole and lens gives the same puzzle, kept within half
    // the knob travel (a big pinhole on a short lens has very loose tolerances).
    const reach = i => 0.5 * cfg.knobs[i].gain * cfg.knobs[i].travel;
    const st0 = level.start, rel = polar(rng, Math.min(rng.range(...st0.a) * rhoTol, 0.6 * reach(0)));
    /* The focus start is also kept within 60 zR (review item A7): further out, a big pinhole passes
       under 2% and the camera's output image is under-sampled (its total can be off by up to 2x, the
       meter is not affected); see docs/MODEL_LIMITATIONS.md. */
    const dz = (rng.uniform() < 0.5 ? -1 : 1) * Math.min(rng.range(...st0.c) * zTol, reach(2), 60 * zR);
    const values = [rel[0] + ang[0] * dz, rel[1] + ang[1] * dz, dz];
    const turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));

    function compute(v) {
      const rel = [v[0] - ang[0] * v[2], v[1] - ang[1] * v[2]], w = wz(v[2]);
      return { v, rel, dz: v[2], w, T: O.apertureT(Rp, w, Math.hypot(...rel)) };
    }
    function beamAt(o, s, probe) {
      const f0 = cutAt(env, s, probe) ? 0 : 1, P = env.laserPower();
      // Up to the lens (where it is now) the laser's beam; from there to the collimator a Gaussian beam
      // about the focus, f behind the lens; then collimated. The pinhole takes its share.
      const w = s <= sLens + o.dz ? O.qRadius(O.qThrough(q0, O.free(s)), lambda) : wz(Math.min(s, sCol) - sPin - o.dz), k = s > sPin ? o.T : 1;
      return { u: 0, v: 0, w, power: f0 * k * P, bare: f0 * P, masks: [] };
    }
    /* T is a property of the pinhole and the beam on it; the power delivered also needs the way free to
       the meter. The output camera looks at the beam in the meter's plane (a pick-off in front of it). */
    const truePower = o => (cutAt(env, sOut, false) ? 0 : 1) * o.T * env.laserPower();
    function face(o, i, probe) {
      const P = cutAt(env, i ? sOut : sLens + o.dz, probe) ? 0 : env.laserPower();
      const base = { R: Rp / w0, ripples, w: wIn * fl.f2 / f, bare: env.laserPower(), masks: [] };
      if (i === 0) return Object.assign(base, { kind: 'dirty', power: P, ox: 0, oy: 0, Z: 0 });
      return Object.assign(base, { kind: 'filtered', power: P, delivered: P * o.T,
        ox: o.rel[0] / w0, oy: o.rel[1] / w0, Z: o.dz / zR, T: o.T });
    }
    function offsets(o) {
      return [{ u: o.rel[0], v: o.rel[1], tol: rhoTol }, { u: o.dz, v: 0, tol: zTol }]
        .map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    const path = o => [lay.legs[0].origin, lay.m1, lay.m2, along(lay, sLens + o.dz, [0, 0]), along(lay, sPin, [0, 0]),
      along(lay, sCol, [0, 0]), along(lay, lay.sEnd, [0, 0])];
    return {
      knobs: cfg.knobs, planes: [sPin, lay.sEnd], start: { values, turns },
      ends: o => [0, lay.sM1, lay.sM2, sLens + o.dz, sPin, sCol, lay.sEnd],
      compute, beamAt, face, offsets, path, truePower,
      requiredEnd: () => sOut,
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: o => [{ name: 'input camera (pick-off before the lens)', at: sLens + o.dz, needs: [{ branch: 'beam', to: sLens + o.dz }] },
        { name: 'output camera (pick-off at the meter)', at: sOut, needs: [{ branch: 'through the pinhole', to: sOut }] },
        { name: 'power meter', at: sOut, needs: [{ branch: 'through the pinhole', to: sOut }] }],
      performance: o => ({ value: o.T / Tmax, min: 0.9, key: 'pinhole' }),
      lensAt: o => [{ s: sLens + o.dz, u: 0, v: 0 }, { s: sPin, u: o.v[0], v: o.v[1] }],
      tilt: () => null,
      info: { wIn, w0, zR, Tmax, rhoTol, zTol, Rp, sLens, sPin, sCol }
    };
  }

  AT.mzModel = mzModel;
  AT.filterModel = filterModel;
  AT.optics.mzContrast = mzContrast;
  AT.filterRipples = ripples;
})(globalThis);
