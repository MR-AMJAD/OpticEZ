// Optics-configuration coverage (review Part G4). Every option the Optics panel offers for each
// level is enumerated (the same keys the panel shows, src/ui/app.js drawSetup), and every
// combination is built on all three difficulties. For each bench:
//   start valid: finite state and power, not already complete, tolerances finite and positive;
//   observable: the first instrument receives light at the start, and every instrument once aligned;
//   achievable: the ideal state meets the displayed goal (performance >= its minimum);
// and the reference expert must finish it: errors inside tolerance, every completion condition met,
// the goal reached, light at every instrument, no screw at its end of travel.
// Two modes, and the output says which one ran:
//   --full      the expert plays every bench (every combination on all three difficulties);
//   (default)   SAMPLED: every bench is built and checked, but the expert plays one difficulty per
//               combination (rotating), a third of them.
// The start seed rotates through 1 to 7. --shard=i/n does every n-th combination, for running n at once
// (tests/full_coverage.py does that and joins the parts).
// Usage: node tools/validation/coverage.js [out.json] [--full] [--shard=i/n]
const AT = require('../../tests/engine_node.js');
const C = AT.opticsChoices, DIFFS = ['guided', 'bench', 'hard'];
function keysFor(cfg) {
  return ['beam', 'lambda', 'mount'].concat(cfg.irises.length ? ['hole'] : [],
    cfg.cavity ? ['mmLens', 'finesse'] : cfg.polar ? ['input', 'extinction'] : cfg.aom ? ['rf', 'catF'] : cfg.mz ? ['split'] : cfg.filter ? ['pinhole', 'filterF'] : cfg.fiber ? ['coupler'] : cfg.michelson ? ['source'] : cfg.relay ? ['relay', 'lensSize'] : cfg.objective ? ['objective', 'expand'] : cfg.shear ? ['teleF2', 'lensSize'] : cfg.lenses ? ['lensF', 'lensSize'] : []);
}
function* combos(keys, i = 0, o = {}) {
  if (i === keys.length) { yield Object.assign({}, o); return; }
  for (const v of C[keys[i]]) { o[keys[i]] = v; yield* combos(keys, i + 1, o); }
}
const args = process.argv.slice(2), FULL = args.includes('--full'), file = args.find(a => !a.startsWith('--'));
const [SH, SN] = ((args.find(a => a.startsWith('--shard=')) || '--shard=0/1').slice(8)).split('/').map(Number);
const t0 = Date.now(), seeds = new Set(), out = { mode: FULL ? 'full' : 'sampled (expert on one difficulty in three)', shard: `${SH}/${SN}`, version: AT.VERSION, levels: {}, failures: [] };
let idx = 0;
for (const id of Object.keys(AT.levels)) {
  const cfg = AT.levels[id], keys = keysFor(cfg), L = { keys, combos: 0, skippedHole: 0, benches: 0, expertRuns: 0, expertOk: 0, expertNotRun: 0, rounds: [0, 0, 0], worstGoalMargin: Infinity };
  for (const c of combos(keys)) {
    const o = Object.assign({}, AT.opticsDefault, c);
    if (cfg.irises.length && !AT.holeFits(cfg, o).fits) { if (SH === 0) L.skippedHole++; continue; } // not offered (shown disabled)
    if (idx % SN !== SH) { idx++; continue; }
    L.combos++;
    DIFFS.forEach((d, k) => {
      const seed = 1 + (idx % 7), fail = why => out.failures.push({ level: +id, difficulty: d, seed, optics: c, why });
      let b;
      try { b = AT.createBench({ level: +id, difficulty: d, seed, optics: o }); } catch (e) { fail('build: ' + e.message); return; }
      L.benches++; seeds.add(seed);
      const v = b.values(), off = b.offsets(), P = b.truePower();
      if (!v.every(Number.isFinite) || !Number.isFinite(P) || P < 0) fail('start not finite');
      if (!off.every(x => x.tol === undefined || (Number.isFinite(x.tol) && x.tol > 0)) || !b.normErrors().every(Number.isFinite)) fail('tolerance or error not finite');
      if (b.validity().ok) fail('already complete at the start');
      if (!(b.face(0).power > 0)) fail('no light at the first instrument');
      if (!FULL && k !== idx % 3) L.expertNotRun++;
      else {
        L.expertRuns++;
        // Up to three rounds of adjusting and holding: on Hard the mounts settle and drift, and a
        // real expert touches up when the hold is lost.
        let val, st;
        for (let round = 0; round < 3; round++) {
          AT.expert.play(b, 'right', 400);
          for (let i = 0; i < (b.cfg.hold + 1) / b.cfg.dt && !b.state().done; i++) b.tick();
          val = b.validity(); st = b.state();
          if (st.done) { L.rounds[round]++; break; }
        }
        b.planes.forEach((s, i) => { if (!(b.face(i).power > 0)) fail('no light at instrument ' + i + ' when aligned'); });
        if (val.ok && st.done && !st.limit) { L.expertOk++; if (val.perf) L.worstGoalMargin = Math.min(L.worstGoalMargin, val.perf.value - val.perf.min); }
        else fail('expert did not finish: ' + val.reasons.join(',') + (st.limit ? ' (screw at end of travel)' : ''));
      }
    });
    idx++;
  }
  out.levels[id] = L;
  L.worstGoalMargin = Number.isFinite(L.worstGoalMargin) ? L.worstGoalMargin : null;
  console.log(`Level ${id}: ${L.combos} combinations x 3 difficulties = ${L.benches} benches, expert ${L.expertOk}/${L.expertRuns}, worst goal margin ${L.worstGoalMargin !== null ? L.worstGoalMargin.toFixed(3) : "n/a (geometric goal)"}` + (L.skippedHole ? ` (${L.skippedHole} hole sizes too small for the beam, not offered)` : ''));
}
out.seconds = (Date.now() - t0) / 1000;
const sum = k => Object.values(out.levels).reduce((s, L) => s + L[k], 0);
Object.assign(out, { configurations: sum('combos'), benchesConstructed: sum('benches'), expertAttempts: sum('expertRuns'), successfulCompletions: sum('expertOk'),
  benchesWithoutExpert: sum('expertNotRun'), skippedConfigurations: sum('skippedHole'), seedsTested: [...seeds].sort() });
console.log(`Mode: ${out.mode}. ${out.configurations} configurations, ${out.benchesConstructed} benches constructed, ${out.expertAttempts} expert attempts, ${out.successfulCompletions} completed, ${out.benchesWithoutExpert} benches without an expert attempt, ${out.skippedConfigurations} configurations skipped (hole too small for the beam, not offered), seeds ${out.seedsTested}`);
console.log(`${out.failures.length} failures in ${out.seconds.toFixed(0)} s`);
out.failures.slice(0, 30).forEach(f => console.log('  FAIL', JSON.stringify(f)));
if (file) require('fs').writeFileSync(file, JSON.stringify(out, null, 1));
process.exit(out.failures.length ? 1 : 0);
