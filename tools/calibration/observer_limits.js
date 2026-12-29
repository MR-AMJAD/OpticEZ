/* How far the instrument-only player gets on the levels it finds hard (second review, scoring items):
     python tests/run_js.py tools/calibration/observer_limits.js level difficulty seeds maxMoves
   Prints one line per start: solved, counted adjustments, active time, probing turns, readings, the final
   figure against its pass mark and the final errors in tolerances (read afterwards, not by the player). */
const AT = require('../../tests/engine_node.js');
const [lv, df, seeds, maxMoves] = [+process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]];
const out = [];
for (let s = 501; s < 501 + seeds; s++) {
  const b = AT.createBench({ level: lv, difficulty: df, seed: s }), start = b.normErrors(), r = AT.observer.play(b, { maxMoves }), p = b.validity().perf, e = r.solved ? b.score() : null;
  out.push({ level: lv, difficulty: df, seed: s, maxMoves, solved: r.solved, moves: r.moves, counted: e && e.efficiency.effMoves, time: +r.time.toFixed(0), probes: r.probes, reads: r.reads, plan: b.par,
    perf: p && +p.value.toFixed(3), need: p && +p.min.toFixed(3), start: start.map(x => +x.toFixed(2)), end: b.normErrors().map(x => +x.toFixed(2)) });
}
console.log(JSON.stringify(out));
