/* Guided mode and hints: chooses the next step of the walk from the state of the bench.
   Returns a text key and values; the words are in ui/strings.js. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  /* Lens levels: work through the targets in the level's walk order, like the expert, and
     say which knobs to turn which way (clockwise raises a reading when the slope is positive). */
  function lensCoach(bench) {
    const walk = bench.cfg.walk, K = bench.knobs;
    let phase = 0, round = 1;
    return function next() {
      const s = bench.state(), n = bench.normErrors(), off = bench.offsets();
      if (s.done) return { key: 'done' };
      if (s.blocked) return { key: 'blocked' };
      // The same rule as the hold timer (bench.validity): aligned is not enough on its own.
      const v = bench.validity();
      if (v.reasons.includes('card')) return { key: 'cardIn' };
      if (v.ok) return { key: 'hold', left: Math.ceil(bench.cfg.hold - s.held) };
      if (bench.aligned()) return { key: 'invalid', why: v.reasons };
      if (s.laser === 'full') return { key: 'lowPower' };
      // A joint step (Level 11) covers several targets: its error is the largest of them.
      const joint = bench.cfg.joint || {}, err = t => joint[t] ? Math.max(...joint[t].map(x => n[x])) : n[t];
      // When this target is good, move on to the next one in the walk that is not.
      if (err(walk[phase]) < 0.6) {
        for (let k = 1; k < walk.length; k++) {
          const p = (phase + k) % walk.length;
          if (err(walk[p]) > 0.6) {
            if (p <= phase) round++;
            phase = p; break;
          }
        }
      }
      const target = walk[phase], o = off[target];
      const turns = [];
      if (joint[target]) {
        // Walk both mirrors of each axis together, in the directions the slope matrix gives.
        for (const ax of [0, 1]) {
          const ks = K.filter(k => joint[target].includes(k.target) && k.axis === ax);
          if (ks.length !== 2 || joint[target].every(t => Math.abs(ax ? off[t].v : off[t].u) < 0.3 * off[t].tol)) continue;
          const n2 = bench.jointTurns(ks.map(k => k.id), joint[target]);
          if (n2) ks.forEach((k, j) => { if (Math.abs(n2[j]) > 1e-4) turns.push({ knob: k.id, cw: n2[j] > 0, share: n2[j] }); });
        }
        return { key: 'lens' + bench.levelId + '_' + target, again: round > 1, round, turns, joint: true };
      }
      K.forEach((k, i) => {
        if (k.target !== target) return;
        const y = k.axis ? o.v : o.u;
        if (Math.abs(y) > 0.3 * o.tol) turns.push({ knob: k.id, cw: -y / bench.slopeOf(i) > 0 });
      });
      return { key: 'lens' + bench.levelId + '_' + target, again: round > 1, round, turns };
    };
  }

  AT.createCoach = function (bench) {
    if (bench.cfg.kind === 'lens') return lensCoach(bench);
    const t = bench.cfg.target, rail = bench.cfg.irises.some(i => i.rail);
    let phase = 0, round = 1;
    // Knob directions that reduce the error; clockwise moves the spot right or up.
    function dirs(m, o) {
      const out = [];
      if (Math.abs(o.u) > 0.3 * AT.tolerance(t, 0)) out.push({ knob: m + 'h', cw: o.u < 0 });
      if (Math.abs(o.v) > 0.3 * AT.tolerance(t, 1)) out.push({ knob: m + 'v', cw: o.v < 0 });
      return out;
    }
    return function next() {
      const s = bench.state(), off = bench.offsets(), n = bench.normErrors();
      if (s.done) return { key: 'done' };
      if (s.blocked) return { key: 'blocked' };
      // The same rule as the hold timer (bench.validity): aligned is not enough on its own.
      const v = bench.validity();
      if (v.reasons.includes('card')) return { key: 'cardIn' };
      if (v.ok) return { key: 'hold', left: Math.ceil(bench.cfg.hold - s.held) };
      if (bench.aligned()) return { key: 'invalid', why: v.reasons };
      if (s.laser === 'full') return { key: 'lowPower' };
      const f = bench.face(1), dark = f.power < 0.02 * f.bare;
      if (phase === 0 && n[0] < 0.6) phase = 1;
      else if (phase === 1 && (n[1] < 0.6 || dark)) {
        phase = 0; round++;
        if (dark) return { key: 'lost', round, turns: dirs('m1', off[0]) };
      }
      if (rail && Math.abs(s.irises[0] - bench.planes[phase]) > 0.01) return { key: phase ? 'slideFar' : 'slideNear', round };
      return phase === 0
        ? { key: round === 1 ? 'nearFirst' : 'near', round, turns: dirs('m1', off[0]) }
        : { key: round === 1 ? 'farFirst' : 'far', round, turns: dirs('m2', off[1]) };
    };
  };
})(globalThis);
