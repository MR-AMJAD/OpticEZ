/* Scoring calibration by simulation (review C1, C2, C9). Runs scripted players on every level and
   difficulty and reports the score and stars each one gets. Usage:
   node tools/calibration/score_calibration.js [seeds]   (default 6 seeds)
   Players (all use the reference expert to finish, so they differ only in the habit tested):
   expert       the reference expert (stops at 0.75 of tolerance)
   precise      the expert asked to finish at 0.35 of tolerance
   edge         the expert stopping at 0.97 of tolerance (just inside the pass region)
   wasteful     6 random wrong turns first, then the expert
   helped       6 knob-instruction hints, then the expert
   solution     asks for the full solution
   earlyPower   full power before alignment, then the expert */
const AT = require('../../tests/engine_node.js');
const seeds = +(process.argv[2] || 6);
const players = {
  expert: () => {},
  precise: b => { b.cfg.expert = Object.assign({}, b.cfg.expert, { aim: 0.35 }); },
  edge: b => { b.cfg.expert = Object.assign({}, b.cfg.expert, { aim: 0.97, skip: 0.9 }); },
  wasteful: (b, r) => { for (let i = 0; i < 6; i++) b.turn(b.KNOBS[Math.floor(r() * b.KNOBS.length)], (r() - 0.5) * 0.4); },
  helped: b => { for (let i = 0; i < 6; i++) b.hint('knob'); },
  solution: b => b.hint('solution'),
  earlyPower: b => b.setLaser('full')
};
const rows = [];
for (const lv of Object.keys(AT.levels).map(Number)) for (const df of ['guided', 'bench', 'hard']) for (const [name, fn] of Object.entries(players)) {
  const tot = [], stars = [0, 0, 0, 0]; let fails = 0, worst = [], stab = [];
  for (let s = 1; s <= seeds; s++) {
    const b = AT.createBench({ level: lv, difficulty: df, seed: 100 + s });
    let x = s * 9301; const r = () => (x = (x * 16807) % 2147483647) / 2147483647;
    fn(b, r);
    AT.expert.play(b, 'right', 400);
    for (let i = 0; i < (b.cfg.hold + 6) / b.cfg.dt && !b.state().done; i++) b.tick();
    const e = b.score();
    if (!e) { fails++; continue; }
    tot.push(e.total); stars[e.stars]++; worst.push(e.accuracy.worst); stab.push(e.stability.frac);
  }
  const m = a => a.length ? a.reduce((p, q) => p + q, 0) / a.length : NaN;
  rows.push({ level: lv, difficulty: df, player: name, n: tot.length, fails, mean: Math.round(m(tot)), min: Math.min(...tot), max: Math.max(...tot), stars, worst: +m(worst).toFixed(2), stability: +m(stab).toFixed(2) });
}
console.log(JSON.stringify(rows));
