/* Test 4: the scripted expert (src/engine/expert.js) plays many seeded starts. */
(function (root) {
  'use strict';
  const AT = root.AT;
  function run(levelId, difficulty, count, reversedCount, optics) {
    const cfg = AT.withOptics(AT.levels[levelId], optics), g = cfg.geometry, [a, p1] = cfg.target.planes;
    const q = AT.optics.walkRatio(g.D, a, p1 - a);
    const r = { count, reversedCount, solved: 0, withinPar: 0, held: 0, reversedSolved: 0,
      overshootMoves: 0, overshootOneRound: 0, parMin: 1e9, parMax: 0, moves: 0, worst: null };
    for (let seed = 1; seed <= count; seed++) {
      const opts = { level: levelId, difficulty, seed, optics }, b = AT.createBench(opts), p = b.par;
      const w = AT.expert.play(b, 'right', 200);
      r.moves += w.moves; r.solved += w.solved && !w.limit;
      if (w.solved && w.moves <= p) r.withinPar++; else r.worst = { seed, p, w };
      r.parMin = Math.min(r.parMin, p); r.parMax = Math.max(r.parMax, p);
      for (let i = 0; i < b.cfg.hold / b.cfg.dt + 1; i++) b.tick();
      r.held += b.state().done;
      // The reversed walk gets five times par.
      if (seed <= reversedCount) r.reversedSolved += AT.expert.play(AT.createBench(opts), 'reversed', 5 * p).solved;
      if (difficulty === 'guided') {
        const o = AT.expert.play(AT.createBench(opts), 'right', 200, 1 / (1 - q)).moves;
        r.overshootMoves = Math.max(r.overshootMoves, o);
        r.overshootOneRound += o <= 6;
      }
    }
    r.moves /= count;
    return r;
  }
  AT.expertTest = { run };
})(globalThis);
