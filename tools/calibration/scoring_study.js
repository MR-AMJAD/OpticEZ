/* Scoring study for rc.2 (second review, scoring items). Not used by the game: it only measures.
     python tests/run_js.py tools/calibration/scoring_study.js levels seeds [out.json]
   For each start it plays the same bench with several scripted habits and keeps, per attempt, the score
   parts, the reasons for a cap at two stars, the counted adjustments, the travel and the reversals, and
   the efficiency points that other formulas would give. Simulated players only: no human data.
   Players:
   expert, precise, wasteful   as in score_calibration.js (wasteful: 6 random wrong turns first)
   preciseWasteful             the 6 wrong turns, then the expert that finishes at 0.35 of tolerance
   zigzag                      every correction goes the wrong way first, then all the way back
   split                       every correction made as three short turns the same way
   observer                    the instrument-only player (observer.js, at most 600 adjustments) */
const AT = require('../../tests/engine_node.js');
const levels = (process.argv[2] || '1').split(',').map(Number), seeds = +(process.argv[3] || 6);
const aim = b => { b.cfg.expert = Object.assign({}, b.cfg.expert, { aim: 0.35 }); };
const wrong = (b, r) => { for (let i = 0; i < 6; i++) b.turn(b.KNOBS[Math.floor(r() * b.KNOBS.length)], (r() - 0.5) * 0.4); };
const play = b => AT.expert.play(b, 'right', 400);
const via = f => b => { const turn = b.turn; let id = 0; b.turn = (k, n) => f((x, m) => turn(k, x, 'v' + id + m), n, ++id); play(b); b.turn = turn; };
const players = {
  expert: play, precise: b => { aim(b); play(b); },
  wasteful: (b, r) => { wrong(b, r); play(b); }, preciseWasteful: (b, r) => { wrong(b, r); aim(b); play(b); },
  zigzag: via((t, n) => { t(-n, 'a'); return t(2 * n, 'b') - n; }),
  split: via((t, n) => t(n / 3, 'a') + t(n / 3, 'b') + t(n / 3, 'c')),
  observer: b => AT.observer.play(b, { maxMoves: 600 })
};
const clamp = x => Math.max(0, Math.min(1, x));
const rows = [];
for (const lv of levels) for (const df of ['guided', 'bench', 'hard']) for (let s = 1; s <= seeds; s++) for (const [name, fn] of Object.entries(players)) {
  if (name === 'observer' && (lv === 7 || lv === 11)) continue; // hundreds of adjustments: see par_calibration.js
  const b = AT.createBench({ level: lv, difficulty: df, seed: 100 + s });
  let x = s * 9301; const r = () => (x = (x * 16807) % 2147483647) / 2147483647;
  fn(b, r);
  for (let i = 0; i < (b.cfg.hold + 6) / b.cfg.dt && !b.state().done; i++) b.tick();
  const e = b.score(), row = { lv, df, s, player: name, done: !!e };
  if (e) {
    const E = e.efficiency, tr = E.travelFrac, m = E.effMoves, W = 150;
    Object.assign(row, { total: e.total, stars: e.stars, capped: e.capped, parts: e.parts, worst: e.accuracy.worst, moves: m, par: E.par, refPar: E.refPar, travel: E.travel, need: E.need, travelFrac: tr, reversals: E.reversals,
      // Efficiency points under other formulas; 'now' is the production one.
      alt: { now: W * (0.6 * clamp(E.par / m) + 0.4 * tr), planPar: W * (0.6 * clamp(E.refPar / m) + 0.4 * tr), planPar3: W * (0.6 * clamp(3 * E.refPar / m) + 0.4 * tr),
        travelHeavy: W * (0.3 * clamp(E.par / m) + 0.7 * tr), travelOnly: W * tr, reversal: W * (0.4 * clamp(E.par / m) + 0.4 * tr + 0.2 * clamp(1 - E.reversals / Math.max(4, m))) } });
  }
  rows.push(row);
}
if (process.argv[4]) require('fs').writeFileSync(process.argv[4], JSON.stringify(rows)); else console.log(JSON.stringify(rows));
