/* Realistic par and reference times from the observation-based expert (review C5, M11).
   node tools/calibration/par_calibration.js <levels comma list> <seeds> [maxMoves]
   Prints JSON per level and difficulty: share solved, counted adjustments (as the score counts
   them) and active time of the solved runs, with the 75th percentile used as par. */
const AT = require('../../tests/engine_node.js');
const levels = (process.argv[2] || '1').split(',').map(Number), seeds = +(process.argv[3] || 10), maxMoves = +(process.argv[4] || 600);
const q = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo); };
const out = [];
for (const lv of levels) for (const df of ['guided', 'bench', 'hard']) {
  const eff = [], act = [], ref = [];
  let solved = 0;
  for (let s = 1; s <= seeds; s++) {
    const b = AT.createBench({ level: lv, difficulty: df, seed: 500 + s });
    const r = AT.observer.play(b, { maxMoves });
    if (!r.solved) continue;
    solved++;
    const e = b.score();
    eff.push(e.efficiency.effMoves); act.push(e.time.active); ref.push(b.par);
  }
  out.push({ level: lv, difficulty: df, seeds, solved, effMedian: q(eff, 0.5), effP75: q(eff, 0.75), activeMedian: q(act, 0.5), activeP75: q(act, 0.75), refParMedian: q(ref, 0.5) });
}
console.log(JSON.stringify(out));
