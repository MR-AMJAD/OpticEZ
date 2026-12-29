/* Explain mode: replays an attempt and the expert's play of the same start, records the
   error after every move, and finds the moments worth a note. Returns numbers and text
   keys; the words are in ui/strings.js. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};

  // Replay a log and record the state before and after every move.
  function moveHistory(opts, log, endTick) {
    const b = AT.createBench(opts), t = b.cfg.target, moves = [], lastDir = {};
    const snap = () => {
      const off = b.offsets();
      return { off, err: off.map(o => AT.plotError(t, o)), norm: off.map(o => AT.normError(t, o)),
        faces: b.planes.map((_, i) => b.idealFace(i)), tick: b.state().tick };
    };
    const start = snap();
    let i = 0, cur = null, earlyPowerTick = -1;
    for (let tk = 0; tk <= endTick; tk++) {
      while (i < log.length && log[i].tick === tk) {
        const e = log[i++];
        if (e.type === 'turn') {
          if (b.startsMove(e.knob, e.delta, e.gesture)) {
            const s = cur ? snap() : start;
            if (cur) cur.after = s;
            const dir = Math.sign(e.delta);
            cur = { n: moves.length + 1, knob: e.knob, mirror: b.targetOf(e.knob), turned: 0, before: s,
              reversed: lastDir[e.knob] !== undefined && dir !== lastDir[e.knob], limit: false };
            moves.push(cur);
          }
          cur.turned += b.turn(e.knob, e.delta, e.gesture);
          if (e.delta) lastDir[e.knob] = Math.sign(e.delta);
          if (b.limitNow() === e.knob) cur.limit = true;
        } else {
          AT.applyAction(b, e);
          if (e.type === 'laser' && earlyPowerTick < 0 && b.state().earlyPower) earlyPowerTick = tk;
        }
      }
      if (tk < endTick) b.tick();
    }
    const end = snap();
    if (cur) cur.after = end;
    return { start, end, moves, bench: b, earlyPowerTick };
  }

  /* Rounds: a run of M1 moves followed by a run of M2 moves. The error left at the end of
     each round shrinks by r per round in the right order and grows by 1/r in the wrong one. */
  function rounds(h) {
    const out = [];
    let mirror = 0;
    h.moves.forEach((m, i) => {
      const next = h.moves[i + 1];
      if (m.mirror === 1 && (!next || next.mirror === 0)) out.push(Math.max(...m.after.err));
      mirror = m.mirror;
    });
    return out;
  }

  function notes(h, cfg, level, par, r) {
    const out = [], wrong = [];
    let backlash = false, centred = false;
    for (const m of h.moves) {
      const own = m.mirror, other = 1 - own, b = m.before, a = m.after;
      if (a.norm[own] > 1 && a.err[own] > 1.3 * b.err[own] && a.err[other] < 0.8 * b.err[other])
        wrong.push({ key: 'wrongMirror', move: m.n, knob: m.knob, point: own,
          from: b.err[own], to: a.err[own], factor: a.err[own] / b.err[own] });
      if (m.reversed && level.backlash && !backlash) {
        backlash = true;
        out.push({ key: 'backlash', move: m.n, knob: m.knob, size: level.backlash });
      }
      if (own === 1 && !centred && h.moves.length > par && b.norm[1] > 3 && a.err[1] < 0.15 * b.err[1] && b.norm[0] < 1.5) {
        centred = true;
        out.push({ key: 'centred', move: m.n, factor: 1 / (1 - r) });
      }
      if (m.limit) out.push({ key: 'limit', move: m.n, knob: m.knob });
    }
    out.push(...wrong.slice(0, 2));
    if (wrong.length > 2) out.push({ key: 'wrongMore', move: wrong[2].move, count: wrong.length - 2 });
    if (h.earlyPowerTick >= 0) out.push({ key: 'earlyPower', time: h.earlyPowerTick * cfg.dt });
    out.sort((x, y) => x.move - y.move);
    const rs = rounds(h);
    if (rs.length >= 2) {
      const ratio = Math.pow(rs[rs.length - 1] / rs[0], 1 / (rs.length - 1));
      out.unshift({ key: ratio > 1 ? 'roundsGrow' : 'rounds', list: rs, ratio, r });
    }
    if (h.bench.state().hints) out.push({ key: 'hints', count: h.bench.state().hints, paid: level.paidHints });
    if (!wrong.length && h.moves.length <= par) out.unshift({ key: 'clean' });
    return out;
  }

  /* Lens levels. Each move belongs to the target its knob mainly sets (mirror holds that
     index here too). Notes: moves that made their own target worse, and on Level 3 the
     coupling between centring and the back-reflection. */
  function lensNotes(h, cfg, level, par) {
    const out = [], wrong = [];
    let backlash = false, coupling = false;
    const lv = cfg.id, first = h.moves[0];
    if (lv === 3 && first && first.mirror === 0 && first.before.norm[1] > 3)
      out.push({ key: 'tiltFirst', move: first.n });
    for (const m of h.moves) {
      const own = m.mirror, b = m.before, a = m.after;
      if (a.norm[own] > 1 && a.err[own] > 1.5 * b.err[own])
        wrong.push({ key: 'wrongWay', move: m.n, knob: m.knob, point: own, from: b.norm[own], to: a.norm[own] });
      if (lv === 3 && own === 1 && !coupling && Math.abs(a.err[0] - b.err[0]) > 1) {
        coupling = true;
        out.push({ key: 'coupling', move: m.n, from: b.off[0].rho, to: a.off[0].rho });
      }
      if (m.reversed && level.backlash && !backlash) {
        backlash = true;
        out.push({ key: 'backlash', move: m.n, knob: m.knob, size: level.backlash });
      }
      if (m.limit) out.push({ key: 'limit', move: m.n, knob: m.knob });
    }
    out.push(...wrong.slice(0, 2));
    if (wrong.length > 2) out.push({ key: 'wrongMore', move: wrong[2].move, count: wrong.length - 2 });
    if (h.earlyPowerTick >= 0) out.push({ key: 'earlyPower', time: h.earlyPowerTick * cfg.dt });
    out.sort((x, y) => x.move - y.move);
    if (h.bench.state().hints) out.push({ key: 'hints', count: h.bench.state().hints, paid: level.paidHints });
    if (!wrong.length && h.moves.length <= par && !out.some(n => n.key === 'tiltFirst')) out.unshift({ key: 'cleanLens' });
    return out;
  }
  // The numbers for the physics panel of a lens level.
  function lensPhysics(b) {
    const cfg = b.cfg, K = b.knobs, L = b.lay, off = (b.state().final || {}).offsets || b.offsets();
    const p = { offsets: off, perTurn: K.map(k => k.gain), lambda: cfg.laser.lambda };
    const lenses = b.lensAt();
    if (cfg.mz) {
      const z = cfg.mz, a = z.near, bb = z.far, d = z.side;
      // Walk ratio as in Level 1, with MB d before BS2 and the cards a and b after it.
      Object.assign(p, { d, a, b: bb, r: a * (d + bb) / ((d + a) * bb), V: b.info.V, w: b.info.wNear });
      return p;
    }
    if (cfg.cavity || cfg.polar || cfg.aom) {
      Object.assign(p, b.info, { T: b.truePower() / b.laserPower() }, cfg.cavity ? { missing: b.idealFace(0).missing } : {}, cfg.aom ? { at: b.idealFace(1).sweep } : {});
      return p;
    }
    if (cfg.filter) {
      Object.assign(p, b.info, { T: b.truePower() / b.laserPower() });
      return p;
    }
    if (cfg.fiber) {
      const I = b.info, fb = cfg.fiber;
      Object.assign(p, { wf: fb.wf, f: fb.f, zR: I.zR, ws: I.wFocus, wLens: I.wLens, M: I.M, theta0: I.theta0, D: I.D, L: I.L,
        nominal: I.nominal, zStar: I.zStar, zWaist: I.zWaist, wFocus: I.wFocus, tol: I.tol, share: I.share,
        eta: b.truePower() / b.laserPower() });
      return p;
    }
    if (cfg.michelson) {
      const I = b.info, mi = cfg.michelson, f0 = b.idealFace(0);
      Object.assign(p, { source: I.source, armTol: I.armTol, w: I.w, far: mi.far, lever: mi.lever, V: f0.V,
        alphaTol: mi.fringes / I.perRad });
      return p;
    }
    if (cfg.relay) {
      const [l1, l2] = cfg.lenses, sh = cfg.shear, R = cfg.relay, o = b.idealFace(1), v = b.values();
      Object.assign(p, { f1: l1.f, f2: l2.f, mag: l2.f / l1.f, a: v[0], b: v[1], scan: R.scan, pupil: R.pupil,
        tol: R.tol * R.pupil, Btol: R.tol * R.pupil / (2 * R.scan), B: b.idealFace(0).sweep / R.scan, R: o.R, angle: Math.atan(o.tan),
        dTol: l2.f * l2.f * sh.tol * 2 * sh.n * sh.wedge / sh.s });
      return p;
    }
    if (cfg.objective) {
      const ob = cfg.objective, f1 = b.idealFace(1), v = b.values();
      Object.assign(p, { name: ob.name, f: ob.f, NA: ob.NA, aperture: ob.NA * ob.f, w: f1.w * ob.NA * ob.f, comaPerDeg: ob.coma,
        L: ob.at, pivot: ob.pivot, phi: Math.hypot(v[0] - v[2], v[1] - v[3]) });
      return p;
    }
    const cam = L.sM2 + cfg.camera.at;
    p.camWidth = 2 * b.idealFace(1).w;
    if (cfg.id === 3) {
      const l = cfg.lenses[0], sL = lenses[0].s, f0 = b.idealFace(0);
      Object.assign(p, { f: l.f, n: l.n, thick: l.thick, Lc: cam - sL, Rs: (l.n - 1) * l.f,
        Lb: sL - (L.sM2 + cfg.irises[0].at), kappa: l.thick * (l.n - 1) * ((l.n - 1) * l.f - l.thick / 2) / (l.n * (l.n - 1) * l.f), turn: (l.n - 1) * (l.thick / 2) / ((l.n - 1) * l.f),
        camPerTilt: l.thick * (l.n - 1) * ((l.n - 1) * l.f - l.thick / 2) / (l.n * (l.n - 1) * l.f) - (l.n - 1) * (l.thick / 2) / ((l.n - 1) * l.f) * (cam - sL), backWidth: 2 * f0.w,
        decentre: lenses[0], tilt: b.lensTilt() });
    } else {
      const [l1, l2] = cfg.lenses, sh = cfg.shear, f2 = b.idealFace(0);
      Object.assign(p, { f1: l1.f, f2: l2.f, mag: l2.f / l1.f, spacing: b.values()[0], R: f2.R, angle: Math.atan(f2.tan),
        s: sh.s, nShear: sh.n, wedge: sh.wedge, fringe: cfg.laser.lambda / (2 * sh.n * sh.wedge),
        Lc: cam - lenses[1].s, decentre: lenses[1], beamWidth: 2 * f2.w,
        dTol: l2.f * l2.f * sh.tol * 2 * sh.n * sh.wedge / sh.s });
    }
    return p;
  }

  /* Everything explain mode shows. opts as for createBench; log and endTick from the attempt. */
  function explain(opts, log, endTick) {
    const you = moveHistory(opts, log, endTick), b = you.bench, cfg = b.cfg, g = cfg.geometry;
    const pro = AT.createBench(opts);
    AT.expert.play(pro, 'right', 200);
    for (let i = 0; i < cfg.hold / cfg.dt + 1 && !pro.state().done; i++) pro.tick();
    const expert = moveHistory(opts, pro.log, pro.state().tick);
    if (cfg.kind === 'lens')
      return { you, expert, par: b.par, score: b.score(), notes: lensNotes(you, cfg, b.level, b.par), physics: lensPhysics(b) };
    const [a, p1] = cfg.target.planes, r = AT.optics.walkRatio(g.D, a, p1 - a);
    const gains = AT.expert.gains(cfg), mirrorPerTurn = AT.optics.screwAngle(cfg.knob.pitch, 1, cfg.knob.arm);
    const final = b.state().final || { offsets: b.offsets(), norm: b.normErrors() };
    const off = final.offsets;
    const physics = {
      D: g.D, a, b: p1 - a, r, overshoot: 1 / (1 - r), reverse: 1 / r, mirrorPerTurn, gains,
      // Spot movement at the far point for 1/100 turn of each mirror's horizontal and vertical knob.
      far: [0, 1].map(m => gains.map(x => x * AT.expert.lever(cfg, m, 1) / 100)),
      offsets: off, rounds: rounds(you)
    };
    if (cfg.meter) {
      const L = AT.benchLayout(g), w = cfg.target.planes.map(p => AT.optics.qRadius(
        AT.optics.qThrough(AT.optics.qAtWaist(cfg.laser.waist, cfg.laser.lambda),
          AT.optics.free(L.sM2 + p)), cfg.laser.lambda));
      physics.w = w; physics.hole = cfg.irises[0].hole;
      physics.T = off.map((o, i) => AT.optics.apertureT(cfg.irises[i].hole, w[i], o.rho));
    } else {
      physics.slope = (off[1].v - off[0].v) / (p1 - a);
    }
    return {
      you, expert, par: b.par, score: b.score(),
      notes: notes(you, cfg, b.level, b.par, r), physics
    };
  }

  AT.explain = explain;
  AT.moveHistory = moveHistory;
})(globalThis);
