/* The lens benches of Levels 3 and 4. The mirrors are aligned and fixed, so the beam enters
   the last leg on its nominal path; from there it is traced through thin lenses with their
   decentre (a ray matrix with an offset term) and carried as a Gaussian beam (q parameter).
   No display code. A model gives createBench (bench.js) its knobs, start and optics.

   Level 3, one lens: values [x, y, tip, tilt] = decentre (m) and tilt (rad) of the lens.
   Level 4, telescope: values [spacing error (m), x, y] of the second lens.
   Views look along the beam: u to the right, v up. The back-reflection iris is seen from
   the lens side, so its u is mirrored: right on that view is left looking along the beam. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const O = AT.optics;

  function lensModel(cfg, level, lay, rng, env) {
    const lens = cfg.lenses, last = lay.legs[2], st0 = level.start;
    const tele = !!cfg.shear, lambda = cfg.laser.lambda;
    const base = lens.map(l => lay.sM2 + l.at);
    const sCam = lay.sM2 + cfg.camera.at, sShear = tele ? lay.sM2 + cfg.shear.at : null;
    const planes = tele ? [sShear, sCam] : [lay.sM2 + cfg.irises[0].at, sCam];
    const q0 = O.qAtWaist(cfg.laser.waist, lambda);

    // ---------- Start ----------
    const polar = range => {
      const r = rng.range(...range), a = rng.range(0, 2 * Math.PI);
      return [r * Math.cos(a), r * Math.sin(a)];
    };
    let values, turns;
    if (tele) {
      const sign = rng.uniform() < 0.5 ? -1 : 1;
      values = [sign * rng.range(...st0.spacing), ...polar(st0.decentre)];
      turns = [rng.range(-1, 1), rng.range(-0.8, 0.8), rng.range(-0.8, 0.8)];
    } else {
      values = [...polar(st0.decentre), ...polar(st0.tilt)];
      turns = cfg.knobs.map(() => rng.range(-0.8, 0.8));
    }

    // ---------- Optics ----------
    /* The lenses as the beam meets them: position s, focal length f, decentre (u, v).
       Level 3 tilt (review item B4, confirmed error): the plan treated a tilt as a decentre of
       t(n - 1)/n per radian, which bends the beam. Traced surface by surface (first order, checked
       against an exact Snell trace), a plano-convex lens (curved face R = (n - 1)f towards the laser,
       thickness t) tilted by theta about a point zp behind its curved vertex leaves the centre ray
         displaced by  t (n - 1)(R - zp)/(n R) theta   and turned by  -(n - 1) zp/R theta
       (the sphere is decentred by (R - zp) theta, the flat face tilted by theta). The mount pivots
       at the middle of the lens, zp = t/2. Signs: tilt values as before (u: +v2, v: -v3). */
    function elements(v) {
      if (tele) return [{ s: base[0], f: lens[0].f, d: [0, 0], spec: lens[0] },
        { s: base[1] + v[0], f: lens[1].f, d: [v[1], v[2]], spec: lens[1] }];
      const l = lens[0], R = (l.n - 1) * l.f, zp = l.pivot === undefined ? l.thick / 2 : l.pivot;
      const ky = l.thick * (l.n - 1) * (R - zp) / (l.n * R), ka = (l.n - 1) * zp / R, th = [v[2], -v[3]];
      return [{ s: base[0], f: l.f, d: [v[0], v[1]], spec: l, kick: { y: th.map(x => ky * x), a: th.map(x => -ka * x) }, zp, R }];
    }
    function compute(v) {
      const el = elements(v), seg = [{ s: 0, y: [0, 0], th: [0, 0], q: q0 }];
      for (const e of el) {
        const p = seg[seg.length - 1], L = e.s - p.s;
        const y = p.y.map((x, i) => x + p.th[i] * L);
        // A thin lens bends a ray at height y by -(y - d)/f, d being the lens centre; a tilted
        // lens (Level 3) also displaces and turns it (kick, see elements).
        const th = p.th.map((t, i) => t - (y[i] - e.d[i]) / e.f + (e.kick ? e.kick.a[i] : 0));
        const yOut = e.kick ? y.map((x, i) => x + e.kick.y[i]) : y;
        const qIn = O.qThrough(p.q, O.free(L));
        seg.push({ s: e.s, y: yOut, yIn: y, th, q: O.qThrough(qIn, O.lens(e.f)), wIn: O.qRadius(qIn, lambda), e });
      }
      const o = { v, el, seg };
      if (tele) {
        const q = at(o, sShear).q, inv = q.re / (q.re * q.re + q.im * q.im); // 1/R
        const sh = cfg.shear;
        o.tan = sh.s * inv / (2 * sh.n * sh.wedge); // tan of the fringe angle
        o.R = inv ? 1 / inv : Infinity;
      } else {
        /* Back-reflection from the curved front face (radius R = (n - 1) f for a plano-convex
           lens): a tilt b sends it back at 2b, a decentre d adds 2d/R. It travels back L to the
           iris as a beam from a convex mirror of focal length -R/2. Signs: u mirrored. */
        // The sphere's centre is decentred by d + (R - zp) theta, so the reflection leaves at
        // 2 (d/R + (1 - zp/R) theta) (the plan had theta without the zp/R term).
        const l = lens[0], R = (l.n - 1) * l.f, L = base[0] - planes[0], zp = o.el[0].zp, g = 1 - zp / R;
        const qL = O.qThrough(q0, O.free(base[0]));
        const qb = O.qThrough(O.qThrough(qL, O.lens(-R / 2)), O.free(L));
        o.back = { u: 2 * L * (g * v[2] + v[0] / R), v: 2 * L * (g * v[3] - v[1] / R), w: O.qRadius(qb, lambda), R, L };
      }
      return o;
    }
    // The centre ray and the beam at distance s.
    function at(o, s) {
      let p = o.seg[0];
      for (const x of o.seg) if (x.s <= s) p = x;
      const L = s - p.s;
      return { y: p.y.map((x, i) => x + p.th[i] * L), q: O.qThrough(p.q, O.free(L)), seg: p };
    }

    // ---------- What the instruments see ----------
    function beamAt(o, s, probe) {
      const st = env.st, b = at(o, s), masks = [];
      let f = AT.cutAt(env, s, probe) ? 0 : 1;
      const bare = f * env.laserPower();
      cfg.irises.forEach((spec, i) => {
        const si = st.irises[i];
        if (si >= s) return;
        const w = O.qRadius(at(o, si).q, lambda);
        f *= O.apertureT(spec.hole, w, 0) + 1 - O.apertureT(spec.plate, w, 0);
        if (s < base[0]) masks.push({ u: 0, v: 0, r: spec.hole, blur: Math.sqrt(lambda * (s - si)) / 2 });
      });
      for (const x of o.seg.slice(1)) if (x.s < s) f *= O.apertureT(x.e.spec.radius, x.wIn, Math.hypot(x.yIn[0] - x.e.d[0], x.yIn[1] - x.e.d[1]));
      return { u: b.y[0], v: b.y[1], w: O.qRadius(b.q, lambda), power: f * env.laserPower(), bare, masks };
    }
    function face(o, i, probe) {
      const st = env.st, P = env.laserPower(), cut = s => AT.cutAt(env, s, probe);
      if (i === 1) return Object.assign(beamAt(o, sCam, probe), { kind: 'camera', spec: cfg.camera });
      if (tele) {
        const b = beamAt(o, sShear, probe);
        return Object.assign(b, { kind: 'shear', tan: o.tan, R: o.R, spec: cfg.shear, lambda });
      }
      // The reflection reaches the iris only if nothing stops the beam before the lens.
      const lit = cut(base[0]) ? 0 : beamAt(o, base[0], true).power / P;
      return { kind: 'back', u: o.back.u, v: o.back.v, w: o.back.w, power: lit * cfg.back.reflect * P,
        through: cut(planes[0]) ? 0 : P, spec: cfg.irises[0], bare: P, masks: [] };
    }
    function offsets(o) {
      const cam = at(o, sCam).y, c = { u: cam[0], v: cam[1], tol: cfg.camera.tol };
      const first = tele ? { u: o.tan, v: 0, tol: cfg.shear.tol } : { u: o.back.u, v: o.back.v, tol: cfg.back.tol };
      return [first, c].map(x => Object.assign(x, { rho: Math.hypot(x.u, x.v) }));
    }
    // The centre ray: laser, M1, M2, each lens, end of the bench (table coordinates).
    function path(o) {
      const pt = (s, y) => O.along(O.along(O.along(last.origin, last.dir, s - last.s0), last.right, y[0]), [0, 0, 1], y[1]);
      return [lay.legs[0].origin, lay.m1, lay.m2, ...o.seg.slice(1).map(x => pt(x.s, x.y)), pt(lay.sEnd, at(o, lay.sEnd).y)];
    }
    return {
      knobs: cfg.knobs, planes, start: { values, turns },
      ends: o => [0, lay.sM1, lay.sM2, ...o.el.map(e => e.s), lay.sEnd],
      compute, beamAt, face, offsets, path, truePower: () => 0,
      requiredEnd: () => sCam, // the camera is the last instrument
      /* Where each instrument stands and the light it needs (docs/OPTICAL_PATH_AUDIT.md): for every
         branch, the distance along the bench up to which the way must be free. */
      detectors: () => [tele ? { name: 'shear plate', at: sShear, needs: [{ branch: 'beam', to: sShear }] }
        : { name: 'back-reflection on the iris', at: planes[0], needs: [{ branch: 'to the lens and back', to: base[0] }] },
      { name: 'camera', at: sCam, needs: [{ branch: 'beam', to: sCam }] }],
      // Where each lens is now (s along the path, decentre u, v), for the views.
      lensAt: o => o.el.map(e => ({ s: e.s, u: e.d[0], v: e.d[1] })),
      tilt: o => tele ? null : [o.v[2], o.v[3]]
    };
  }

  AT.lensModel = lensModel;
})(globalThis);
