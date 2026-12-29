/* A two-mirror bench. No display code: a front end sends actions (turn, setCard, setBlocked,
   moveIris, setLaser, hint, tick) and reads plain numbers back.

   Table axes: x to the right, y away from the viewer, z up. The laser runs along +x,
   M1 turns it to +y, M2 turns it back to +x along the irises.
   Views look along the beam: u is to the right, v is up. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const O = AT.optics;
  const KNOBS = ['m1h', 'm1v', 'm2h', 'm2v'];
  const S = Math.SQRT1_2, UP = [0, 0, 1];

  function layout(g) {
    const m1 = [0, 0, 0], m2 = [0, g.D, 0], X = [1, 0, 0], Y = [0, 1, 0];
    const sM1 = g.laserToM1, sM2 = sM1 + g.D;
    return {
      m1, m2, sM1, sM2, sEnd: sM2 + g.end,
      legs: [
        { s0: 0, origin: [-g.laserToM1, 0, 0], dir: X, right: [0, -1, 0] },
        { s0: sM1, origin: m1, dir: Y, right: [1, 0, 0] },
        { s0: sM2, origin: m2, dir: X, right: [0, -1, 0] }]
    };
  }

  // Mirror normal: tilt h about the vertical axis, then v about the horizontal axis.
  function normal(nx, ny, h, v) {
    const c = Math.cos(h), s = Math.sin(h), cv = Math.cos(v);
    return [(nx * c - ny * s) * cv, (nx * s + ny * c) * cv, Math.sin(v)];
  }

  // tilt: mirror angles [m1h, m1v, m2h, m2v]. Positive always moves the spots right or up.
  function trace(lay, tilt) {
    const n1 = normal(-S, S, tilt[0], tilt[1]), n2 = normal(S, -S, -tilt[2], tilt[3]);
    const p0 = lay.legs[0].origin, d0 = lay.legs[0].dir;
    const t1 = O.toPlane(p0, d0, lay.m1, n1), h1 = O.along(p0, d0, t1), d1 = O.reflect(d0, n1);
    const t2 = O.toPlane(h1, d1, lay.m2, n2), h2 = O.along(h1, d1, t2), d2 = O.reflect(d1, n2);
    return {
      rays: [{ p: p0, d: d0, z: 0 }, { p: h1, d: d1, z: t1 }, { p: h2, d: d2, z: t1 + t2 }],
      miss: [Math.hypot(...O.sub(h1, lay.m1)), Math.hypot(...O.sub(h2, lay.m2))]
    };
  }

  const legIndex = (lay, s) => s < lay.sM1 ? 0 : s < lay.sM2 ? 1 : 2;

  /* What a beam query may ignore. Every model's beamAt(o, s, probe) and face(o, i, probe) take:
     - false or {}: the real beam. The beam block (at the laser) stops everything after it, and the
       card stops everything after the card.
     - { card: true }: the light falling ON the card at its own position. The card does not shadow
       itself, but the block and every aperture upstream still count (review item A2).
     - { card: true, block: true }: as if card and block were out; apertures still count. For drawing
       where light would go and for the instruments' alignment readings.
     - true (legacy) or { card: true, block: true, ideal: true }: an idealised reference that also
       ignores the Level 2 rail iris. Only for the expert, explain mode and tests, never for a reading. */
  /* A card exactly in a detector's plane stands behind it and leaves it lit;
     PLANE (1 nm, far below any stage) keeps rounding from deciding which side it is on.
     Every instrument, the completion rule and the coach use this one rule, with the same distances
     (model.detectors), so they cannot disagree. */
  const PLANE = 1e-9;
  const probeOpts = p => p === true ? { card: true, block: true, ideal: true } : p || {};
  const cutAt = (env, s, p) => {
    const o = probeOpts(p), st = env.st;
    return (!o.block && st.blocked) || (!o.card && st.card !== null && st.card < s - PLANE);
  };

  // Where the centre ray crosses the plane at distance s along the nominal path.
  function crossing(lay, tr, s) {
    const i = legIndex(lay, s), leg = lay.legs[i], ray = tr.rays[i];
    const c = O.along(leg.origin, leg.dir, s - leg.s0);
    const t = O.toPlane(ray.p, ray.d, c, leg.dir), q = O.sub(O.along(ray.p, ray.d, t), c);
    const f = O.dot(ray.d, leg.dir);
    return {
      u: O.dot(q, leg.right), v: O.dot(q, UP), z: ray.z + t,
      du: O.dot(ray.d, leg.right) / f, dv: O.dot(ray.d, UP) / f
    };
  }

  /* Seeded start. The two errors are drawn, then turned into mirror angles with the
     small-angle formulas. The knobs start at random settings, so no knob reading gives the
     answer away. */
  function drawStart(cfg, level, rng) {
    const D = cfg.geometry.D, [a, p1] = cfg.target.planes, b = p1 - a, st = level.start;
    const sign = () => rng.uniform() < 0.5 ? -1 : 1;
    let near, far, t1;
    do {
      if (st.shape === 'level') {
        near = [rng.range(-st.flat, st.flat), sign() * rng.range(...st.near)];
        far = [rng.range(-st.flat, st.flat), sign() * rng.range(...st.far)];
      } else {
        const pn = rng.range(0, 2 * Math.PI), pf = rng.range(0, 2 * Math.PI);
        const rn = rng.range(...st.near), rf = rng.range(...st.far);
        near = [rn * Math.cos(pn), rn * Math.sin(pn)];
        far = [rf * Math.cos(pf), rf * Math.sin(pf)];
      }
      // Beam angle after M2 that gives these errors, then the angle after M1.
      t1 = [0, 1].map(i => (near[i] - a * (far[i] + near[i] * b / (D + a)) / b) / D);
    } while (Math.hypot(...t1) * D > cfg.mirrorRadius / 2); // the beam must hit M2 well inside
    const t2 = [0, 1].map(i => (far[i] + near[i] * b / (D + a)) / b - t1[i]);
    const tilt = [t1[0] / 2, t1[1] / (2 * S), t2[0] / 2, t2[1] / (2 * S)];
    return { tilt, turns: KNOBS.map(() => rng.range(-0.8, 0.8)) };
  }

  /* The knobs must be able to make the whole walk without running into the end of the screw:
     the start settings are moved, if needed, so that the walk stays 0.3 turn inside the travel.
     If no start setting allows it, the mount cannot take that error (a 2-inch mount has half
     the range of a 1-inch one) and another start is drawn. */
  function reachable(cfg, draw) {
    const T = cfg.knob.travel - 0.3;
    for (let n = 0; ; n++) {
      const s = draw(), x = AT.expert.excursion(cfg, s.tilt);
      const range = s.turns.map((_, i) => [-T - x.lo[i], T - x.hi[i]]);
      if (range.every(r => r[0] <= r[1]) || n > 500)
        return { tilt: s.tilt, turns: s.turns.map((t, i) => Math.max(range[i][0], Math.min(range[i][1], t))) };
    }
  }

  /* The two-mirror bench of Levels 1 and 2: the knobs tilt the mirrors. A model gives the
     knobs, the start and the optics; createBench below adds the knob mechanics, the
     instruments' clock and the score, which all levels share. env: { st, laserPower }. */
  function mirrorModel(cfg, level, lay, rng, env) {
    const k = cfg.knob, t = cfg.target, gain = k.pitch / k.arm; // mirror angle per turn
    const knobs = KNOBS.map((id, i) => ({ id, gain, travel: k.travel, pair: i ^ 1, target: i >> 1, axis: i & 1,
      drift: 1, steps: [cfg.steps.coarse, cfg.steps.fine, cfg.steps.touch] }));
    const planes = t.planes.map(p => lay.sM2 + p);
    const start = reachable(cfg, () => drawStart(cfg, level, rng));
    const waistQ = O.qAtWaist(cfg.laser.waist, cfg.laser.lambda);
    const radius = z => O.qRadius(O.qThrough(waistQ, O.free(z)), cfg.laser.lambda);

    function compute(tilt) {
      const st = env.st, tr = trace(lay, tilt), iris = cfg.irises.map((spec, i) => {
        const s = st.irises[i], c = crossing(lay, tr, s), w = radius(c.z), rho = Math.hypot(c.u, c.v);
        const hole = O.apertureT(spec.hole, w, rho);
        // Light beyond the edge of the plate goes past the iris.
        return { ...c, w, rho, s, spec, hole, pass: hole + 1 - O.apertureT(spec.plate, w, rho) };
      });
      const mirror = tr.miss.map((m, i) => O.apertureT(cfg.mirrorRadius, radius(tr.rays[i + 1].z), m));
      return { tr, iris, mirror };
    }
    function beamAt(o, s, probe) {
      const c = crossing(lay, o.tr, s), masks = [], po = probeOpts(probe);
      let f = cutAt(env, s, probe) ? 0 : 1;
      if (s >= lay.sM1) f *= o.mirror[0];
      if (s >= lay.sM2) f *= o.mirror[1];
      const bare = f * env.laserPower();
      for (const p of o.iris) {
        if (p.s >= s || (po.ideal && p.spec.rail)) continue;
        f *= p.pass;
        if (p.rho < p.spec.plate) {
          const L = s - p.s;
          masks.push({ u: p.du * L, v: p.dv * L, r: p.spec.hole, blur: Math.sqrt(cfg.laser.lambda * L) / 2 });
        }
      }
      return { u: c.u, v: c.v, w: radius(c.z), power: f * env.laserPower(), bare, masks };
    }
    const offsets = o => planes.map(s => {
      const c = crossing(lay, o.tr, s);
      return { u: c.u, v: c.v, rho: Math.hypot(c.u, c.v) };
    });
    function path(o) {
      const r = o.tr.rays[2];
      return [o.tr.rays[0].p, o.tr.rays[1].p, r.p, O.along(r.p, r.d, lay.sEnd - lay.sM2)];
    }
    // The meter sits right after the last iris, so only light through its hole reaches it.
    // ideal: as if card and block were out (for the performance check, which judges the optics).
    function truePower(o, ideal) {
      if (!cfg.meter) return 0;
      const last = o.iris[cfg.irises.length - 1], sm = lay.sM2 + cfg.meter.at;
      const opt = ideal ? { card: true, block: true } : {};
      return beamAt(o, last.s, opt).power * last.hole * (cutAt(env, sm, opt) ? 0 : 1);
    }
    // The optical path the level needs: up to the meter (Level 1), or to the far target point that
    // the rail iris must reach (Level 2). A card or block before this point stops the task.
    const requiredEnd = () => cfg.meter ? lay.sM2 + cfg.meter.at : Math.max(...planes);
    // Level 1 has a meter: the power through both irises must stay near its best (90%).
    let best = 0;
    const performance = cfg.meter ? o => {
      best = best || truePower(compute([0, 0, 0, 0]), true); // a perfectly aligned beam
      return { value: truePower(o, true) / best, min: 0.9, key: 'meter' };
    } : null;
    return {
      knobs, planes, start: { values: start.tilt, turns: start.turns }, ends: () => [0, lay.sM1, lay.sM2, lay.sEnd],
      requiredEnd, performance,
      compute, beamAt, offsets, path, truePower,
      face: (o, i, probe) => beamAt(o, planes[i], probe),
      detectors: () => planes.map((s, i) => ({ name: cfg.meter ? 'iris ' + (i + 1) : (i ? 'far' : 'near') + ' iris position', at: s, needs: [{ branch: 'beam', to: s }] }))
        .concat(cfg.meter ? [{ name: 'power meter', at: lay.sM2 + cfg.meter.at, needs: [{ branch: 'beam', to: lay.sM2 + cfg.meter.at }] }] : []),
      par: o => AT.expert.par(cfg, level, offsets(o).map(x => [x.u, x.v]))
    };
  }

  /* opts: { level, difficulty, seed, overrides, optics }. optics: see AT.withOptics.
     overrides change any effect, for example { drift: 5e-6 }. */
  function createBench(opts) {
    const cfg = Object.assign({}, AT.withOptics(opts.config || AT.levels[opts.level || 1], opts.optics));
    const level = Object.assign({}, cfg.difficulty[opts.difficulty], opts.overrides);
    // Hold time per difficulty (Guided 5 s, Bench 10 s, Hard 15 s; Assessment 20 s).
    if (opts.assessment) level.hold = AT.scoring ? AT.scoring.config.assessmentHold || 20 : 20;
    if (level.hold) cfg.hold = level.hold;
    const lay = layout(cfg.geometry), rng = AT.makeRng(opts.seed), t = cfg.target;
    const env = { st: null, laserPower: () => cfg.laser.power * (env.st.laser === 'low' ? cfg.laser.low : 1) };
    const model = (cfg.task === 'relay' ? AT.relayModel : cfg.task === 'objective' ? AT.objectiveModel
      : cfg.task === 'mz' ? AT.mzModel : cfg.task === 'cavity' ? AT.cavityModel : cfg.task === 'polar' ? AT.polarModel : cfg.task === 'aom' ? AT.aomModel : cfg.task === 'filter' ? AT.filterModel
      : cfg.task === 'fiber' ? AT.fiberModel : cfg.task === 'michelson' ? AT.michelsonModel
      : cfg.kind === 'lens' ? AT.lensModel : mirrorModel)(cfg, level, lay, rng, env);
    const K = model.knobs, names = K.map(k => k.id), n = K.length, zeros = () => K.map(() => 0);
    const planes = model.planes, start = model.start;
    // Backlash of knob i: the difficulty's base value scaled by its mechanical profile (AT.mech).
    const backlashOf = i => level.backlash * AT.mech[K[i].mech || AT.mechOf(K[i].id)].backlash;
    const st = env.st = {
      tick: 0, turns: start.turns.slice(),
      // Screw position after backlash. Every knob starts as if last turned clockwise.
      screw: start.turns.map((x, i) => x - backlashOf(i) / 2),
      creep: zeros(), creepLeft: zeros(), drift: zeros(),
      card: null, blocked: false, laser: 'low', meter: 0,
      irises: cfg.irises.map(i => lay.sM2 + i.at),
      moves: 0, lastMoveTick: 0, held: 0, done: false, doneTick: 0, limit: null,
      limitHits: 0, limitMove: -1, hints: 0, earlyPower: false, earlyPowerTick: -1, final: null, why: [],
      // For the evaluation (score.js): the start, every gesture, the hold period, help asked, pauses.
      startTurns: start.turns.slice(), gestures: [], holdStats: { n: 0, sum: 0, peak: 0 }, breaks: 0,
      help: {}, paused: false, pausedTicks: 0
    };
    // Steady thermal slope of each axis, per minute.
    const slope = K.map(() => level.slope ? level.slope * (rng.uniform() < 0.5 ? -1 : 1) : 0);
    const log = [];
    let gesture = null, cache = null;

    // What the knobs set: screw position plus creep, with crosstalk from the other knob of the mount.
    function knobValues() {
      const e = st.screw.map((s, i) => s + st.creep[i]), c = level.crosstalk;
      return K.map((k, i) => (e[i] + (k.pair >= 0 ? c * e[k.pair] : 0)) * k.gain);
    }
    const rest = knobValues(), bias = start.values.map((x, i) => x - rest[i]);
    // Mirror angles, or lens decentre, tilt and spacing: the hidden truth.
    const values = () => knobValues().map((x, i) => x + bias[i] + st.drift[i] * K[i].drift);
    const laserPower = env.laserPower;
    const optics = () => cache || (cache = model.compute(values()));
    const beamAt = (s, probe) => model.beamAt(optics(), s, probe);
    /* What the instrument at target point i shows (an iris, the camera, the shear plate): the real
       reading, with the card and the block where they are. idealFace is the hypothetical one, as if both
       were out, for the physics panel and for tests of the optics; it is never shown as a reading. (Up to
       rc.1 the hypothetical one was the default, which hid obstruction faults from the tests.) */
    const face = (i, probe = false) => model.face(optics(), i, probe);
    const idealFace = i => model.face(optics(), i, true);
    // Every instrument with the branches of light it needs, and whether each branch is free now.
    const detectors = () => model.detectors(optics()).map(d => Object.assign(d, { needs: d.needs.map(n => Object.assign(n, { free: !cutAt(env, n.to) })) }));
    // The centre ray in table coordinates (m), and the distance along the path of each point.
    const path = () => model.path(optics());
    // A point on the nominal path at distance s, with the beam direction and the view axes there.
    function nominal(s) {
      const leg = lay.legs[legIndex(lay, s)];
      return { p: O.along(leg.origin, leg.dir, s - leg.s0), dir: leg.dir, right: leg.right, up: UP };
    }
    // Errors at the target points. This is the hidden truth.
    const offsets = () => model.offsets(optics());
    const normErrors = () => offsets().map(o => AT.normError(t, o));
    const aligned = () => normErrors().every(x => x <= 1);

    /* Where the light the level needs must reach (its last instrument), and the light that gets
       there when everything is perfectly aligned (values zero, or the model's ideal values). */
    const requiredEnd = () => model.requiredEnd ? model.requiredEnd(optics()) : Math.max(...planes);
    const idealPass = (() => {
      const o = model.compute(model.idealValues || K.map(() => 0)), end = model.requiredEnd ? model.requiredEnd(o) : Math.max(...planes);
      return model.beamAt(o, end - 1e-6, { card: true, block: true }).power / env.laserPower();
    })();
    // The level's performance figure at the ideal setting: the top of its accuracy scale.
    const idealPerf = model.performance ? model.performance(model.compute(model.idealValues || K.map(() => 0))).value : undefined;
    /* Review item A1: one level-aware rule for when a level counts as done, used by the hold timer,
       the score, the coach and the notes. ok only if every condition holds:
       aligned   every target inside its tolerance
       blocked   the beam block is out
       card      the card is out of every path the level needs: before the place the light must reach, as
                 the optics stand now, or in any branch that an instrument reads (levels without a power
                 meter are judged the same way)
       light     at least half the light an aligned bench gets there reaches it (catches clipping)
       performance  the level's own optical target (meter power, coupling, TEM00, rejected port...)
       settling  the mounts have settled (Hard): less than 0.001 turn of creep left on any knob
       numeric   every reading, of every instrument, is a finite number
       Returns { ok, reasons: [keys], ... details }. */
    const finite = x => typeof x === 'number' ? Number.isFinite(x) : Array.isArray(x) ? x.every(finite) : true;
    // R, a wavefront radius, is the one reading that may be infinite (a flat wavefront).
    const readable = o => finite(model.truePower(o)) && planes.every((_, i) => Object.entries(model.face(o, i, false)).every(([k, x]) => k === 'R' ? !Number.isNaN(x) : finite(x)));
    function validity() {
      const o = optics(), n = normErrors(), reasons = [], end = requiredEnd(), P = laserPower();
      if (!n.every(Number.isFinite)) reasons.push('numeric');
      if (!n.every(x => x <= 1)) reasons.push('aligned');
      if (st.blocked) reasons.push('blocked');
      if (cutAt(env, end, { block: true }) || model.detectors(o).some(d => d.needs.some(x => cutAt(env, x.to, { block: true })))) reasons.push('card');
      const reach = model.beamAt(o, end - 1e-6, { card: true, block: true }).power / P;
      if (!(reach >= 0.5 * idealPass)) reasons.push('light');
      const perf = model.performance ? model.performance(o) : null;
      if (perf && !(perf.value >= perf.min)) reasons.push('performance');
      // Settling (Hard): the creep still to come must not carry any target out of its tolerance.
      if (st.creepLeft.some(x => x !== 0)) {
        const e = st.screw.map((x, i) => x + st.creep[i] + st.creepLeft[i]), c = level.crosstalk;
        const later = K.map((k, i) => (e[i] + (k.pair >= 0 ? c * e[k.pair] : 0)) * k.gain + bias[i] + st.drift[i] * k.drift);
        if (!model.offsets(model.compute(later)).every(x => AT.normError(t, x) <= 1)) reasons.push('settling');
      }
      if (!reasons.length && !readable(o)) reasons.push('numeric');
      return { ok: !reasons.length, reasons, end, reach: reach / (idealPass || 1), perf };
    }
    const truePower = () => model.truePower(optics());
    /* How much one turn of knob i changes the reading it mainly moves, at the current
       setting and without crosstalk. The expert and the coach use it. */
    function slopeOf(i) {
      const v = values(), k = K[i], h = 1e-3, read = o => k.axis ? o[k.target].v : o[k.target].u;
      const a = read(model.offsets(model.compute(v)));
      v[i] += k.gain * h;
      return (read(model.offsets(model.compute(v))) - a) / h;
    }
    // The same for any target: how one turn of knob i changes target t along the knob's axis.
    function slopeTo(i, t) {
      const v = values(), k = K[i], h = 1e-3, read = o => k.axis ? o[t].v : o[t].u;
      const a = read(model.offsets(model.compute(v)));
      v[i] += k.gain * h;
      return (read(model.offsets(model.compute(v))) - a) / h;
    }
    /* Turns of the knobs in 'ids' (same axis) that zero the targets 'ts' together, from the slope
       matrix at the current setting (a beam walk with two mirrors, solved as an expert would). */
    function jointTurns(ids, ts) {
      const idx = ids.map(id => names.indexOf(id)), ax = K[idx[0]].axis, off = model.offsets(model.compute(values()));
      const e = ts.map(t => ax ? off[t].v : off[t].u), J = ts.map(t => idx.map(i => slopeTo(i, t)));
      const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
      if (!det) return null;
      return [-(J[1][1] * e[0] - J[0][1] * e[1]) / det, -(-J[1][0] * e[0] + J[0][0] * e[1]) / det];
    }

    /* One gesture (one drag, or quick repeated steps in one direction) counts as one move. */
    function startsMove(knob, delta, gestureId) {
      const g = gesture;
      return !(g && g.knob === knob && (gestureId !== undefined ? g.id === gestureId
        : g.id === undefined && g.dir === Math.sign(delta) && (st.tick - g.tick) * cfg.dt < 1));
    }
    // Turn a knob. Returns the turn actually made, which is less at the end of the screw.
    function turn(knob, delta, gestureId) {
      const i = names.indexOf(knob);
      if (i < 0) throw new Error('Unknown knob ' + knob);
      log.push({ tick: st.tick, type: 'turn', knob, delta, gesture: gestureId });
      const G = st.gestures;
      if (startsMove(knob, delta, gestureId)) {
        st.moves++;
        const errs = normErrors();
        G.push({ knob, target: K[i].target, dir: Math.sign(delta), size: 0, rev: 0, tick: st.tick, errs, before: Math.max(...errs),
          blocked: st.blocked, creeping: !!level.settle && Math.abs(st.creepLeft[i]) > 2e-3 });
      } else if (G.length && Math.sign(delta) && Math.sign(delta) !== G[G.length - 1].dir) {
        // A drag held while reversing counts each reversal (no gaming the move count).
        G[G.length - 1].rev++; G[G.length - 1].dir = Math.sign(delta);
      }
      if (G.length) G[G.length - 1].size += Math.abs(delta);
      gesture = { knob, id: gestureId, dir: Math.sign(delta), tick: st.tick };
      const before = st.turns[i], want = before + delta, travel = K[i].travel;
      const to = Math.max(-travel, Math.min(travel, want));
      st.limit = to !== want ? knob : null;
      if (st.limit && st.limitMove !== st.moves) { st.limitHits++; st.limitMove = st.moves; }
      // A turn starts a new hold period (it is not a tolerance violation).
      st.lastMoveTick = st.tick; st.held = 0; st.holdStats = { n: 0, sum: 0, peak: 0 };
      if (to === before) return 0;
      const old = st.screw[i], h = backlashOf(i) / 2;
      st.turns[i] = to;
      st.screw[i] = Math.max(to - h, Math.min(to + h, old));
      st.creepLeft[i] += level.settle * (st.screw[i] - old);
      cache = null;
      return to - before;
    }
    function setCard(s) {
      st.card = s === null ? null : Math.max(0.02, Math.min(lay.sEnd - 0.02, s));
      log.push({ tick: st.tick, type: 'card', s: st.card });
    }
    function setBlocked(b) {
      st.blocked = !!b;
      log.push({ tick: st.tick, type: 'block', on: st.blocked });
    }
    // Slide a movable iris along its rail; at is measured from M2.
    function moveIris(i, at) {
      const r = cfg.irises[i].rail;
      if (!r) return;
      st.irises[i] = lay.sM2 + Math.max(r[0], Math.min(r[1], at));
      log.push({ tick: st.tick, type: 'iris', i, at });
      cache = null;
    }
    // 'low' or 'full'. Full power before the beam is aligned is a bad habit.
    function setLaser(p) {
      st.laser = p === 'full' ? 'full' : 'low';
      if (st.laser === 'full' && !aligned() && !st.done && !st.earlyPower) {
        st.earlyPower = true; st.earlyPowerTick = st.tick;
      }
      log.push({ tick: st.tick, type: 'laser', p: st.laser });
    }
    /* Help asked for. kind: concept, read (how to read an instrument), direction, knob (which knob
       and how far), solution (the expert finishing it). Only the last three cost independence. */
    function hint(kind = 'knob') {
      st.hints++;
      st.help[kind] = (st.help[kind] || 0) + 1;
      log.push({ tick: st.tick, type: 'hint', kind });
    }
    // Paused (reading a tutorial or an explanation, or the page hidden): the bench stands still.
    function setPaused(p) {
      st.paused = !!p;
      log.push({ tick: st.tick, type: 'pause', on: st.paused });
    }

    function finish() {
      const off = offsets(), nm = off.map(o => AT.normError(t, o));
      st.done = true; st.doneTick = st.tick;
      const elapsed = (st.tick + st.pausedTicks) * cfg.dt, perf = model.performance ? model.performance(optics()) : null;
      st.final = {
        offsets: off, norm: nm, time: st.tick * cfg.dt - cfg.hold,
        power: cfg.meter ? truePower() / laserPower() : null,
        perf, perfBest: perf ? idealPerf : undefined,
        // Active time leaves out pauses and the hold itself.
        active: st.tick * cfg.dt - cfg.hold, elapsed, paused: st.pausedTicks * cfg.dt
      };
    }
    function tick() {
      if (st.paused) { st.pausedTicks++; return; }
      st.tick++;
      const dt = cfg.dt;
      if (level.settle) {
        const f = -Math.expm1(-dt / cfg.settleTime);
        for (let i = 0; i < n; i++) {
          const d = f * st.creepLeft[i];
          st.creep[i] += d; st.creepLeft[i] -= d;
        }
        cache = null;
      }
      if (level.drift || level.slope) {
        for (let i = 0; i < n; i++)
          st.drift[i] += level.drift * Math.sqrt(dt / 60) * rng.gauss() + slope[i] * dt / 60;
        cache = null;
      }
      if (cfg.meter) {
        const reading = truePower() * (level.noise ? 1 + level.noise * rng.gauss() : 1);
        st.meter += (reading - st.meter) * -Math.expm1(-dt / cfg.meterAverage);
      }
      if (!st.done) {
        const v = validity();
        if (v.ok) {
          const e = Math.max(...normErrors()), h = st.holdStats;
          h.n++; h.sum += e; h.peak = Math.max(h.peak, e);
        } else {
          if (st.held >= (AT.scoring ? AT.scoring.config.stability.breakAfter : 1)) st.breaks++;
          st.holdStats = { n: 0, sum: 0, peak: 0 };
        }
        st.held = v.ok ? st.held + dt : 0;
        st.why = v.reasons;
        if (st.held >= cfg.hold - 1e-9) finish();
      }
    }

    const par = model.par ? model.par(optics()) : opts.noPar ? 0 : AT.expert.lensPar(opts);
    /* Realistic par and reference time (review C5): what the observation-based expert needs on
       this level and difficulty (75th percentile of its counted adjustments and active time over
       calibration starts, par_table.js). par above stays the reference expert's plan. */
    const real = AT.parTable && AT.parTable[cfg.id] && AT.parTable[cfg.id][opts.difficulty];
    const parReal = real ? real.par : Math.max(1, par), refTime = real ? real.time : null;

    /* Score once the level is done: the 1000-point evaluation (score.js). extra: { quiz } in
       Assessment. Returns null before the end. */
    const score = extra => AT.scoring.evaluate(api, extra);

    const api = {
      cfg, level, lay, planes, par, parReal, refTime, seed: opts.seed, difficulty: opts.difficulty, levelId: cfg.id, log, assessment: !!opts.assessment,
      KNOBS: names, knobs: K, ends: () => model.ends(optics()), info: model.info || null,
      lensAt: () => model.lensAt ? model.lensAt(optics()) : [], lensTilt: () => model.tilt ? model.tilt(optics()) : null,
      backlashOf, turn, startsMove, setCard, setBlocked, moveIris, setLaser, hint, setPaused, tick, beamAt, face, idealFace, detectors, offsets, path, nominal,
      normErrors, aligned, validity, requiredEnd, truePower, tilt: values, values, slopeOf, slopeTo, jointTurns, score, laserPower,
      // Which target point a knob mainly sets (for mirrors: M1 the near one, M2 the far one).
      targetOf: knob => K[names.indexOf(knob)].target,
      moves: () => st.moves, limitNow: () => st.limit,
      state: () => JSON.parse(JSON.stringify(st)),
      time: () => st.tick * cfg.dt
    };
    return api;
  }

  function apply(b, e) {
    if (e.type === 'turn') b.turn(e.knob, e.delta, e.gesture);
    else if (e.type === 'card') b.setCard(e.s);
    else if (e.type === 'block') b.setBlocked(e.on);
    else if (e.type === 'iris') b.moveIris(e.i, e.at);
    else if (e.type === 'laser') b.setLaser(e.p);
    else if (e.type === 'hint') b.hint(e.kind);
    else if (e.type === 'pause') b.setPaused(e.on);
  }

  // Run a recorded session again. The result is identical to the last digit.
  function replay(opts, log, endTick) {
    const b = createBench(opts);
    let i = 0;
    for (let t = 0; t <= endTick; t++) {
      while (i < log.length && log[i].tick === t) apply(b, log[i++]);
      if (t < endTick) b.tick();
    }
    return b;
  }

  AT.KNOBS = KNOBS;
  AT.probeOpts = probeOpts;
  AT.cutAt = cutAt;
  AT.createBench = createBench;
  AT.replay = replay;
  AT.applyAction = apply;
  AT.benchLayout = layout;
  AT.traceBench = trace;
  AT.crossing = crossing;
})(globalThis);
