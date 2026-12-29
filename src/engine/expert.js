/* The expert strategy: near target point with M1, far one with M2, until both are inside
   the tolerance. It gives each start its par, plays the expert side of explain mode, and
   is the scripted player of test 4. It uses the small-angle formulas and the nominal knob
   gains; it never reads the mirror angles. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};

  // Beam angle per knob turn: [horizontal, vertical].
  function gains(cfg) {
    const g = AT.optics.screwAngle(cfg.knob.pitch, 1, cfg.knob.arm);
    return [AT.optics.mirrorGain(0) * g, AT.optics.mirrorGain(1) * g];
  }
  // Lever from a mirror to a target point.
  const lever = (cfg, mirror, point) => (mirror ? 0 : cfg.geometry.D) + cfg.target.planes[point];

  /* Par: the moves of the walk, from the small-angle formulas alone. err = [[u, v], [u, v]]
     at the two target points. Crosstalk c mixes the axes of each correction. An axis counts
     as needing a turn down to a quarter of the expert's skip level, because the 3D mirrors couple the
     axes a little and can push a small error over that level. */
  function par(cfg, level, err) {
    const t = cfg.target, E = cfg.expert, c = level.crosstalk, g = gains(cfg);
    let y = err.map(e => e.slice()), moves = 0;
    const ok = () => y.every(e => AT.normError(t, { u: e[0], v: e[1] }) <= E.parAim);
    const mixed = x => [x[0] + c * x[1] / g[1] * g[0], x[1] + c * x[0] / g[0] * g[1]];
    function step(mirror, point) {
      const want = y[point].map((e, axis) =>
        Math.abs(e) < E.skip / 4 * AT.tolerance(t, axis) ? 0 : -e / lever(cfg, mirror, point));
      const n = want.filter(Boolean).length, th = mixed(want);
      y = y.map((e, j) => e.map((v, axis) => v + lever(cfg, mirror, j) * th[axis]));
      moves += n;
      return n;
    }
    while (!ok() && moves < 200) {
      const n = step(0, 0);
      if (ok()) break;
      if (!n + !step(1, 1) === 2) break;
    }
    return moves;
  }

  /* The knob travel the walk needs: for each knob, the lowest and highest setting it passes
     through, in turns from the start, with the small-angle formulas and no crosstalk.
     tilt: the four mirror tilts off alignment (rad), as the bench draws them. */
  function excursion(cfg, tilt) {
    const t = cfg.target, E = cfg.expert, g = gains(cfg), turn = AT.optics.screwAngle(cfg.knob.pitch, 1, cfg.knob.arm);
    const beam = [0, 1].map(m => [0, 1].map(axis => tilt[2 * m + axis] * g[axis] / turn));
    let y = [0, 1].map(p => [0, 1].map(axis => lever(cfg, 0, p) * beam[0][axis] + lever(cfg, 1, p) * beam[1][axis]));
    const at = [0, 0, 0, 0], lo = [0, 0, 0, 0], hi = [0, 0, 0, 0];
    const ok = () => y.every(e => AT.normError(t, { u: e[0], v: e[1] }) <= E.parAim);
    function step(mirror, point) {
      y[point].slice().forEach((e, axis) => {
        const n = -e / (lever(cfg, mirror, point) * g[axis]), i = 2 * mirror + axis;
        at[i] += n; lo[i] = Math.min(lo[i], at[i]); hi[i] = Math.max(hi[i], at[i]);
        y = y.map((v, j) => v.map((x, a) => a === axis ? x + lever(cfg, mirror, j) * g[axis] * n : x));
      });
    }
    for (let r = 0; r < 100 && !ok(); r++) { step(0, 0); step(1, 1); }
    return { lo, hi };
  }

  /* Lens levels: the expert works through the targets in the level's walk order (Level 3:
     centre the lens on the camera, then tilt it until the back-reflection returns to the iris;
     Level 4: spacing from the shear plate, then pointing on the camera), and repeats until
     both hold. Each turn comes from the knob's slope at the current setting, as an expert
     who knows the formulas would work it out. 'reversed' takes the targets the other way. */
  function playLens(bench, order, maxMoves, aim) {
    const cfg = bench.cfg, lv = bench.level, E = cfg.expert, K = bench.knobs;
    const walk = order === 'right' ? cfg.walk : cfg.walk.slice().reverse();
    const last = K.map(() => 1), wait = lv.settle ? Math.round(E.settleWait / cfg.dt) : 0;
    let id = 0, moves = 0, limit = false, rounds = 0;
    aim = aim || E.aim;
    const done = () => bench.normErrors().every(n => n <= aim);
    // A joint group (Level 11: position and angle together) walks both mirrors of each axis at once.
    const joint = cfg.joint || {};
    function correctJoint(group) {
      for (const ax of [0, 1]) {
        const ks = K.map((k, i) => ({ k, i })).filter(x => group.includes(x.k.target) && x.k.axis === ax && x.k.mirror !== false);
        if (ks.length !== 2 || moves >= maxMoves || limit) continue;
        const off = bench.offsets();
        if (group.every(t => Math.abs(ax ? off[t].v : off[t].u) < E.skip * off[t].tol)) continue;
        const n2 = bench.jointTurns(ks.map(x => x.k.id), group);
        if (!n2) continue;
        ks.forEach((x, j) => {
          let n = n2[j] / (1 + lv.settle);
          const dir = Math.sign(n) || 1;
          if (dir !== last[x.i]) n += dir * bench.backlashOf(x.i);
          if (Math.abs(bench.state().turns[x.i] + n) > x.k.travel) return;
          last[x.i] = dir;
          const made = bench.turn(x.k.id, n, 'expert' + ++id);
          if (Math.abs(made - n) > 1e-12) limit = true;
          moves++;
          for (let k2 = 0; k2 < wait; k2++) bench.tick();
        });
      }
    }
    function correct(target) {
      if (joint[target]) return correctJoint(joint[target]);
      K.forEach((k, i) => {
        if (k.target !== target || moves >= maxMoves || limit) return;
        const o = bench.offsets()[target], y = k.axis ? o.v : o.u;
        if (Math.abs(y) < E.skip * o.tol) return;
        let n = -y / bench.slopeOf(i) / (1 + lv.settle);
        const dir = Math.sign(n) || 1;
        if (dir !== last[i]) n += dir * bench.backlashOf(i);
        /* A knob that would need more than its travel to fix its target (Level 7: M2 barely moves
           the spot when the fiber sits near M2's image, f^2/L past the focus) is left for this
           round, as a person would move on to another knob; the next round tries it again. */
        if (Math.abs(bench.state().turns[i] + n) > k.travel) return;
        last[i] = dir;
        const made = bench.turn(k.id, n, 'expert' + ++id);
        if (Math.abs(made - n) > 1e-12) limit = true;
        moves++;
        for (let k2 = 0; k2 < wait; k2++) bench.tick();
      });
    }
    while (!done() && moves < maxMoves && !limit && rounds++ < 100) {
      const before = moves;
      for (const target of walk) { if (done()) break; correct(target); }
      if (moves === before) break; // every knob would need more than its travel: give up
    }
    return { solved: done(), moves, limit };
  }

  /* Par on a lens level: the moves the expert needs on the same start, with the same mounts,
     down to the stricter parAim. */
  function lensPar(opts) {
    const b = AT.createBench(Object.assign({}, opts, { noPar: true }));
    return Math.max(1, playLens(b, 'right', 200, b.cfg.expert.parAim).moves);
  }

  /* order 'right': M1 on the near point, M2 on the far one. 'reversed': the other way round.
     overshoot multiplies the first far-point correction. */
  function play(bench, order, maxMoves, overshoot) {
    if (bench.cfg.kind === 'lens') return playLens(bench, order, maxMoves);
    const cfg = bench.cfg, lv = bench.level, E = cfg.expert, t = cfg.target, g = gains(cfg);
    const last = [1, 1, 1, 1], wait = lv.settle ? Math.round(E.settleWait / cfg.dt) : 0;
    let id = 0, moves = 0, first = true, limit = false, rounds = 0;
    function correct(mirror, point, k) {
      const o = bench.offsets()[point];
      [o.u, o.v].forEach((y, axis) => {
        if (Math.abs(y) < E.skip * AT.tolerance(t, axis) || moves >= maxMoves) return;
        const i = 2 * mirror + axis, dir = -Math.sign(y) || 1;
        let n = -k * y / (lever(cfg, mirror, point) * g[axis]) / (1 + lv.settle);
        if (dir !== last[i]) n += dir * bench.backlashOf(i); // take up the backlash first
        last[i] = dir;
        const made = bench.turn(bench.KNOBS[i], n, 'expert' + ++id);
        if (Math.abs(made - n) > 1e-12) limit = true;
        moves++;
        for (let k2 = 0; k2 < wait; k2++) bench.tick();
      });
    }
    const done = () => bench.normErrors().every(n => n <= E.aim);
    while (!done() && moves < maxMoves && !limit && rounds++ < 100) {
      correct(0, order === 'right' ? 0 : 1, 1);
      if (done() || moves >= maxMoves) break;
      correct(1, order === 'right' ? 1 : 0, first && overshoot ? overshoot : 1);
      first = false;
    }
    return { solved: done(), moves, limit };
  }

  AT.expert = { gains, lever, par, play, playLens, lensPar, excursion };
})(globalThis);
