/* The benches of Milestone 4. No display code; like lens.js, each model gives createBench
   (bench.js) its knobs, start and optics. Views look along the beam: u to the right, v up.

   Level 5, the 4f relay: a galvo where M2 was scans the beam angle by +-scan in u. Two lenses
   (f1, f2) on stages image the galvo onto the objective pupil. values [a, b] = how far L1 and L2
   sit from their nominal places along the beam (m). The beam is traced with ray matrices: the
   chief ray of the scan gives the pupil walk B (pupil height per radian of scan, the B element
   of the galvo-to-pupil matrix), and the Gaussian beam the collimation seen on the shear plate.

   Level 6, the objective: M1 is fixed; M2 steers the (expanded) beam onto the objective, which
   sits in a tip/tilt mount pivoting a distance p behind its back aperture.
   values [ah, av, th, tv] = beam angle set by M2 and objective tilt (rad). The objective is
   aligned when both are zero. On the back aperture the beam is off centre by
   d = L a - p t (L from M2 to the aperture), and it meets the objective at an angle a - t,
   which adds coma (waves RMS per degree, a property of the objective). The aperture is taken
   at the mounting shoulder and the focus a parfocal distance (45 mm) after it. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const O = AT.optics;
  const DEG = Math.PI / 180;

  // Shared: the start, and a point on the last leg in table coordinates.
  const polar = (rng, range) => {
    const r = rng.range(...range), a = rng.range(0, 2 * Math.PI);
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  const pointOn = (lay, s, y) => {
    const last = lay.legs[2];
    return O.along(O.along(O.along(last.origin, last.dir, s - last.s0), last.right, y[0]), [0, 0, 1], y[1]);
  };
  const cutAt = (env, s, probe) => AT.cutAt(env, s, probe); // see bench.js: probe options

  // ---------- Level 5 ----------
  function relayModel(cfg, level, lay, rng, env) {
    const [L1, L2] = cfg.lenses, lambda = cfg.laser.lambda, R = cfg.relay;
    const base = [lay.sM2 + L1.at, lay.sM2 + L2.at];
    const sCam = lay.sM2 + cfg.camera.at, sShear = lay.sM2 + cfg.shear.at;
    const planes = [sCam, sShear];
    const q0 = O.qAtWaist(cfg.laser.waist, lambda);
    const st0 = level.start.lens;
    const sign = () => rng.uniform() < 0.5 ? -1 : 1;

    // Ray matrix [A, B, C, D] products, applied right to left.
    const mul = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3]];
    const F = L => [1, L, 0, 1], Lf = f => [1, 0, -1 / f, 1];
    function compute(v) {
      const s1 = base[0] + v[0], s2 = base[1] + v[1];
      // Galvo to pupil camera.
      const m = [F(sCam - s2), Lf(L2.f), F(s2 - s1), Lf(L1.f), F(s1 - lay.sM2)].reduce(mul);
      const B = m[1], C = m[2];
      // The beam: laser to galvo, then the lenses.
      const qG = O.qThrough(q0, O.free(lay.sM2));
      const q1 = O.qThrough(qG, O.free(s1 - lay.sM2)), q1o = O.qThrough(q1, O.lens(L1.f));
      const q2 = O.qThrough(q1o, O.free(s2 - s1)), q2o = O.qThrough(q2, O.lens(L2.f));
      const qS = O.qThrough(q2o, O.free(sShear - s2)), qC = O.qThrough(q2o, O.free(sCam - s2));
      const inv = qS.re / (qS.re * qS.re + qS.im * qS.im);
      const sh = cfg.shear;
      return {
        v, s: [s1, s2], q: [q1o, q2o], B, C, walk: 2 * B * R.scan, // pupil walk over the whole scan (m)
        w: [O.qRadius(q1, lambda), O.qRadius(q2, lambda)], wShear: O.qRadius(qS, lambda), wCam: O.qRadius(qC, lambda),
        tan: sh.s * inv / (2 * sh.n * sh.wedge), R: inv ? 1 / inv : Infinity
      };
    }
    function beamAt(o, s, probe) {
      let f = cutAt(env, s, probe) ? 0 : 1;
      const bare = f * env.laserPower();
      [L1, L2].forEach((l, i) => { if (o.s[i] < s) f *= O.apertureT(l.radius, o.w[i], 0); });
      // The Gaussian beam carried on from the last lens before s.
      const q = s <= o.s[0] ? O.qThrough(q0, O.free(s)) : s <= o.s[1] ? O.qThrough(o.q[0], O.free(s - o.s[0])) : O.qThrough(o.q[1], O.free(s - o.s[1]));
      return { u: 0, v: 0, w: O.qRadius(q, lambda), power: f * env.laserPower(), bare, masks: [] };
    }
    function face(o, i, probe) {
      if (i === 1) return Object.assign(beamAt(o, sShear, probe), { kind: 'shear', tan: o.tan, R: o.R, spec: cfg.shear, lambda });
      // The pupil camera: where the beam lands as the galvo sweeps from -scan to +scan.
      return Object.assign(beamAt(o, sCam, probe), { kind: 'pupil', sweep: o.B * R.scan, scan: R.scan,
        pupil: R.pupil, tol: R.tol * R.pupil, spec: cfg.camera });
    }
    function offsets(o) {
      return [{ u: o.walk, v: 0, tol: R.tol * R.pupil }, { u: o.tan, v: 0, tol: cfg.shear.tol }]
        .map(x => Object.assign(x, { rho: Math.abs(x.u) }));
    }
    /* The lens places where the pupil does not walk and the output is collimated (review G4). The
       nominal places assume a collimated input; a small beam (0.5 mm at 405 nm has zR = 0.5 m) still
       diverges at the relay, so collimation needs L2 moved, by up to 2 cm on the 100/200 relay, more
       than the stage could reach from a start drawn about the nominal place. Solved by Newton's method
       on the two readings (scaled by their tolerances); the start is drawn about this solution. */
    const err = v => { const x = offsets(compute(v)); return x.map(y => y.u / y.tol); };
    let ideal = [0, 0];
    for (let it = 0; it < 40; it++) {
      const e = err(ideal), h = 1e-5, J = [0, 1].map(j => { const p = ideal.slice(); p[j] += h; return err(p).map((x, i) => (x - e[i]) / h); });
      const det = J[0][0] * J[1][1] - J[1][0] * J[0][1];
      if (!det) break;
      const d0 = (e[0] * J[1][1] - e[1] * J[1][0]) / det, d1 = (J[0][0] * e[1] - J[0][1] * e[0]) / det;
      ideal = [ideal[0] - d0, ideal[1] - d1];
      if (Math.hypot(d0, d1) < 1e-10) break;
    }
    if (!err(ideal).every(x => Math.abs(x) < 1e-3)) throw new Error('Level 5: no lens places give a still, collimated pupil for these optics');
    let values;
    // Draw again until neither reading is close to good by chance (L1 and L2 errors can cancel).
    for (let k = 0; k < 50; k++) {
      values = [ideal[0] + sign() * rng.range(...st0), ideal[1] + sign() * rng.range(...st0)];
      if (offsets(compute(values)).every(x => x.rho > 1.5 * x.tol)) break;
    }
    const turns = cfg.knobs.map(() => rng.range(-2, 2));
    const path = o => [lay.legs[0].origin, lay.m1, lay.m2, pointOn(lay, o.s[0], [0, 0]),
      pointOn(lay, o.s[1], [0, 0]), pointOn(lay, lay.sEnd, [0, 0])];
    return {
      knobs: cfg.knobs, planes, start: { values, turns },
      ends: o => [0, lay.sM1, lay.sM2, o.s[0], o.s[1], lay.sEnd],
      compute, beamAt, face, offsets, path, truePower: () => 0, requiredEnd: () => sCam, idealValues: ideal,
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: () => [{ name: 'pupil camera', at: sCam, needs: [{ branch: 'beam', to: sCam }] },
        { name: 'shear plate', at: sShear, needs: [{ branch: 'beam', to: sShear }] }],
      lensAt: o => o.s.map(s => ({ s, u: 0, v: 0 })),
      tilt: () => null
    };
  }

  // ---------- Level 6 ----------
  function objectiveModel(cfg, level, lay, rng, env) {
    const ob = cfg.objective, lambda = cfg.laser.lambda;
    const sObj = lay.sM2 + ob.at, L = ob.at, p = ob.pivot, aperture = ob.NA * ob.f;
    const sFocus = sObj + ob.parfocal, planes = [sObj, sFocus];
    const q0 = O.qAtWaist(cfg.laser.waist, lambda);
    const wObj = O.qRadius(O.qThrough(q0, O.free(sObj)), lambda);
    /* Start: a decentre D and an angle phi between beam and objective, from the level's
       ranges. The beam angle a and the tilt t that give them: a - t = phi, L a - p t = D. */
    const st0 = level.start, D = polar(rng, st0.decentre), phi = polar(rng, st0.tilt);
    const a = D.map((d, i) => (d - p * phi[i]) / (L - p)), t = a.map((x, i) => x - phi[i]);
    const values = [a[0], a[1], t[0], t[1]];
    const turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));

    function compute(v) {
      const a = [v[0], v[1]], t = [v[2], v[3]];
      const d = a.map((x, i) => L * x - p * t[i]), phi = a.map((x, i) => x - t[i]);
      // Coma in waves RMS along u and v, and how far the focus walks sideways per metre of defocus.
      const coma = phi.map(x => ob.coma * x / DEG);
      return { v, a, t, d, phi, coma, walk: d.map(x => x / ob.f), centre: t.map(x => p * x) };
    }
    function beamAt(o, s, probe) {
      let f = cutAt(env, s, probe) ? 0 : 1;
      const bare = f * env.laserPower();
      if (s > sObj) f *= O.apertureT(aperture, wObj, Math.hypot(o.d[0], o.d[1]));
      // Piecewise (review item A4): M1 is fixed and aligned, so the beam is on axis up to M2; M2's angle
      // acts only after M2. (It was applied before M2 as well, moving the beam upstream of the mirror.)
      let y = o.a.map(x => x * Math.max(0, Math.min(s, sObj) - lay.sM2)), w = wObj;
      if (s > sObj) {
        // Behind the aperture the light converges to the focus (drawn over the parfocal distance: the
        // simulator does not model the lenses inside the barrel).
        const t = Math.min(1, (s - sObj) / ob.parfocal), w0 = lambda * ob.f / (Math.PI * wObj);
        y = y.map((x, i) => x + (o.centre[i] - x) * t); w = Math.hypot(w0, wObj * (1 - t));
      }
      return { u: y[0], v: y[1], w, power: f * env.laserPower(), bare, masks: [] };
    }
    function face(o, i, probe) {
      // The aperture camera looks at the back aperture; the focal spot is parfocal further on, so a card
      // between the two darkens the spot only.
      const b = beamAt(o, i ? sFocus : sObj, probe), through = O.apertureT(aperture, wObj, Math.hypot(o.d[0], o.d[1]));
      if (i === 0) return Object.assign(b, { kind: 'aperture', u: o.d[0], v: o.d[1], aperture, through, spec: ob });
      // The focal spot: the pupil field in units of the aperture radius, for the FFT in the view.
      return { kind: 'focus', power: b.power, bare: b.bare, spec: ob, lambda,
        w: wObj / aperture, dx: o.d[0] / aperture, dy: o.d[1] / aperture, coma: o.coma, walk: o.walk, phi: o.phi };
    }
    function offsets(o) {
      return [{ u: o.d[0], v: o.d[1], tol: ob.decentreTol }, { u: o.coma[0], v: o.coma[1], tol: ob.comaTol }]
        .map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    const path = o => {
      const y = o.a.map(x => x * L);
      return [lay.legs[0].origin, lay.m1, lay.m2, pointOn(lay, sObj, y), pointOn(lay, sFocus, o.centre)];
    };
    return {
      knobs: cfg.knobs, planes, start: { values, turns },
      ends: () => [0, lay.sM1, lay.sM2, sObj, sFocus],
      compute, beamAt, face, offsets, path, truePower: () => 0, requiredEnd: () => sFocus,
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: () => [{ name: 'back aperture camera', at: sObj, needs: [{ branch: 'beam', to: sObj }] },
        { name: 'focal spot', at: sFocus, needs: [{ branch: 'through the objective', to: sFocus }] }],
      lensAt: o => [{ s: sObj, u: o.centre[0], v: o.centre[1] }],
      tilt: o => o.t
    };
  }

  AT.relayModel = relayModel;
  AT.objectiveModel = objectiveModel;
})(globalThis);
