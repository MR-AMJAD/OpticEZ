// Property-based physics and scoring checks (review Parts G3 and G5). Instrument readings use
// face(i, false): what the trainee sees. The full card-position check is light_path.js. Each property is tried on
// every level (where it applies) over random states drawn from a fixed seed, including screws
// driven to their ends of travel. Usage: node tools/validation/properties.js [out.json]
const AT = require('../../tests/engine_node.js');
const LEVELS = Object.keys(AT.levels).map(Number), out = [], t0 = Date.now();
/* cases counts only what was really compared. What was not goes in cov, by name and never in silence:
   skipped      could have been tried but gave nothing to compare (for example, a run that did not finish)
   unreachable  cannot be set up on this bench at all (for example, a place beyond the card's rail) */
function prop(id, what, n, bad, cov) {
  const c = cov ? { tested: n, skipped: cov.skipped || [], unreachable: cov.unreachable || [] } : undefined;
  out.push(Object.assign({ id, what, cases: n, failures: bad.length, examples: bad.slice(0, 3), ok: !bad.length }, c && { coverage: c }));
  console.log(`  ${bad.length ? 'FAIL' : 'pass'}  ${id} ${what}: ${n} cases` + (bad.length ? `, ${bad.length} failures, e.g. ${JSON.stringify(bad.slice(0, 2))}` : ''));
  if (c) console.log(`        ${id} coverage: ${n} tested, ${c.skipped.length} skipped, ${c.unreachable.length} physically unreachable` + [['skipped', c.skipped], ['unreachable', c.unreachable]].filter(x => x[1].length).map(x => `\n        ${id} ${x[0]}: ${x[1].join('; ')}`).join(''));
}
// The card's rail ends 2 cm before the end of the main beam line (setCard in bench.js).
const railEnd = b => b.lay.sEnd - 0.02;
const m3 = x => +x.toFixed(4) + ' m';
const rnd = AT.makeRng(2026);
const bench = (lv, d = 'bench', seed = 1, extra = {}) => AT.createBench(Object.assign({ level: lv, difficulty: d, seed }, extra));
// Random screw turns, sometimes far enough to hit the ends of travel.
function scramble(b, far) { b.knobs.forEach((k, i) => b.turn(b.KNOBS[i], rnd.range(-1, 1) * (far ? 2 * k.travel : 3))); }
const solved = (lv, d = 'bench', seed = 1) => { const b = bench(lv, d, seed); AT.expert.play(b, 'right', 400); return b; };
const hold = b => { for (let i = 0; i < (b.cfg.hold + 1) / b.cfg.dt && !b.state().done; i++) b.tick(); return b; };

// ---------- G3 physics properties ----------
{ // Finite, nonnegative, no gain; fractions in [0, 1]; extreme displacement included.
  const bad = []; let n = 0;
  for (const lv of LEVELS) for (let s = 1; s <= 12; s++) {
    const b = bench(lv, ['guided', 'bench', 'hard'][s % 3], s); scramble(b, s % 2 === 0); n++;
    const P = b.truePower(), Pl = b.laserPower(), perf = b.validity().perf;
    const faces = b.planes.map((_, i) => b.face(i, false));
    if (!(Number.isFinite(P) && P >= 0 && P <= Pl * (1 + 1e-12))) bad.push({ lv, s, P, Pl });
    if (faces.some(f => !(Number.isFinite(f.power) && f.power >= 0 && f.power <= f.bare * (1 + 1e-12) + 1e-300))) bad.push({ lv, s, faces: faces.map(f => [f.power, f.bare]) });
    if (perf && !(perf.value >= 0 && perf.value <= 1 + 1e-9)) bad.push({ lv, s, perf: perf.value });
    if (!b.normErrors().every(x => Number.isFinite(x) && x >= 0)) bad.push({ lv, s, err: b.normErrors() });
  }
  prop('P1', 'power finite, nonnegative and never above the laser; instrument power never above what arrives; fractions in [0, 1] (random and end-of-travel states, all levels)', n, bad);
}
{ // Zero light with the block in; linear in laser power. (Says nothing about the card: see P3, P8.)
  const bad = []; let n = 0;
  for (const lv of LEVELS) {
    const b = solved(lv); n++;
    const hi = b.truePower(); b.setLaser(b.state().laser === 'full' ? 'low' : 'full'); const lo = b.truePower();
    const k = b.laserPower(); b.setLaser(b.state().laser === 'full' ? 'low' : 'full'); const k0 = b.laserPower();
    if (Math.abs(lo / k - hi / k0) > 1e-12 * Math.max(1, hi / k0)) bad.push({ lv, hi, lo });
    b.setBlocked(true);
    if (b.truePower() !== 0 || b.planes.some((_, i) => b.face(i, false).power !== 0)) bad.push({ lv, blocked: b.truePower() });
    b.setBlocked(false);
  }
  prop('P2', 'blocked beam gives exactly zero at every instrument and the goal; readings scale linearly with laser power', n, bad);
}
{ // Upstream invariance: a card placed after an instrument does not change that instrument.
  // Level 13: a card on the way to the cat's eye must blank the double-pass output (one case; the
  // positions all along that way are in P8 and light_path.js).
  { const b = bench(13); AT.expert.play(b, 'right', 300); const a = b.face(1, false).power; b.setCard(b.lay.sM2 + b.cfg.aom.at + 0.05); const c = b.face(1, false).power; b.setCard(null);
    prop('P3b', "Level 13: a card between the AOM and the cat's eye blanks the double-pass output", 1, a > 0 && c === 0 ? [] : [{ before: a, withCard: c }]); }
  /* Every instrument with a picture, and the power meter where there is one, on an aligned bench: a card 1 cm
     behind the last place the instrument's light must reach (for light that goes out and returns, the turning
     point; the farthest branch). Where the card's rail ends before that place, no such card position exists:
     listed as unreachable, and checked against the bench's own geometry so that the list cannot grow unseen. */
  const bad = [], cov = { skipped: [], unreachable: [] }, arms = []; let n = 0, m = 0;
  for (const lv of LEVELS) {
    const b = solved(lv, 'bench', 3), D = b.detectors(), count = b.planes.length + (b.cfg.meter ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const read = () => i < b.planes.length ? b.face(i, false) : { power: b.truePower() };
      const need = Math.max(...D[i].needs.map(x => x.to)), who = `Level ${lv} ${D[i].name}`, before = read(), a = JSON.stringify(before);
      if (need >= railEnd(b)) {
        cov.unreachable.push(`${who} (needs a card behind ${m3(need)}, the rail ends at ${m3(railEnd(b))})`);
        // What can be tried there: the card at the end of its rail stands in one arm; the other arm must not change.
        const w = f => f.weights || [f.pA, f.pB];
        b.setCard(need + 0.01); const at = b.state().card, x = w(before), y = w(read()); b.setCard(null); m++;
        if (Math.abs(at - railEnd(b)) > 1e-12 || !(x[0] > 0 && x[1] > 0 && y[0] === 0 && y[1] === x[1])) arms.push({ lv, i, at, before: x, after: y });
        continue;
      }
      if (!(before.power > 0)) { cov.skipped.push(`${who} (dark without the card)`); continue; }
      b.setCard(Math.min(need + 0.01, railEnd(b))); const at = b.state().card, c = JSON.stringify(read()); b.setCard(null); n++;
      if (!(at > need) || a !== c) bad.push({ lv, instrument: i, need, at });
    }
  }
  prop('P3', 'a card 1 cm behind the last place an instrument\'s light must reach leaves that instrument unchanged (aligned Bench start, one position for each instrument the card can get behind)', n, bad, cov);
  prop('P3c', 'Levels 8 and 9, whose instruments the card cannot get behind: at the end of its rail it stops one arm and leaves the other arm\'s light exactly unchanged', m, arms);
}
{ // Random card positions on random and solved states, against the instrument list of the bench.
  /* This compares the readings with detectors(), the engine's own list of places. It shows that numbers, pictures
     and completion follow that one list, not that the list is right: the places are checked from outside by
     light_path.js (rebuilt from the configuration) and, for Level 7's facet, by reference R12. */
  const bad = [], seen = {}, cov = { skipped: [], unreachable: [] }; let n = 0;
  for (const lv of LEVELS) for (let k = 0; k < 40; k++) {
    const b = k % 2 ? bench(lv, 'bench', 30 + k) : solved(lv, 'bench', 30 + k % 8); if (k % 2) scramble(b, false);
    const read = () => b.planes.map((_, i) => { const f = b.face(i, false); return f.weights && b.detectors()[i].needs.length > 1 ? f.weights : f.kind === 'mzScreen' ? [f.pA, f.pB] : f.kind === 'ports' ? [f.R, f.T] : [f.power]; });
    const a = read(), P = b.truePower(), s = rnd.range(0.02, b.lay.sEnd - 0.02); b.setCard(s); const c = read(), D = b.detectors(); n++;
    a.forEach((v, i) => v.forEach((x, j) => { const need = D[i].needs[j].to, want = s < need ? 0 : x, q = seen[`Level ${lv} ${D[i].name}${v.length > 1 ? ', branch ' + (j + 1) : ''}`] ||= { cut: 0, free: 0, need, end: railEnd(b) }; if (x > 0) q[s < need ? 'cut' : 'free']++; if (Math.abs(c[i][j] - want) > 1e-15) bad.push({ lv, s, i, j, got: c[i][j], want }); }));
    const cut = D.some(d => d.needs.some(x => !x.free)), v = b.validity();
    if (cut !== v.reasons.includes('card') || (cut && v.ok)) bad.push({ lv, s, cut, reasons: v.reasons });
    if (b.cfg.meter && b.truePower() !== (s < b.requiredEnd() ? 0 : P)) bad.push({ lv, s, meter: b.truePower() });
  }
  // Which lit branches were met on both sides of the card.
  for (const [k, q] of Object.entries(seen)) {
    if (!q.cut) cov.skipped.push(`${k}: no card before it`);
    if (!q.free) (q.need >= q.end ? cov.unreachable : cov.skipped).push(`${k}: no card behind it${q.need >= q.end ? ` (${m3(q.need)}, the rail ends at ${m3(q.end)})` : ''}`);
  }
  prop('P8', 'readings follow the engine\'s own list of light paths (40 random card positions per level on Bench, random and aligned states): each branch of each picture and the meter read zero or exactly as without the card, and the level does not count as done while a needed branch is stopped. Consistency only; the list itself is checked by light_path.js, and for Level 7 by R12', n, bad, cov);
}
{ // The ideal state is the best: random states near it never do better (levels with a power goal).
  const bad = []; let n = 0;
  for (const lv of LEVELS) {
    const b = bench(lv); const v = b.validity(); if (!v.perf) continue;
    AT.expert.play(b, 'right', 400); const best = b.validity().perf.value;
    for (let k = 0; k < 20; k++) { b.knobs.forEach((_, i) => b.turn(b.KNOBS[i], rnd.range(-0.05, 0.05))); n++; const p = b.validity().perf.value; if (p > 1 + 1e-9) bad.push({ lv, p }); }
    void best;
  }
  prop('P4', 'performance never exceeds the reachable maximum (normalised value <= 1) near the optimum', n, bad);
}
{ // Symmetry and rotation: closed-form couplings.
  const O = AT.optics, bad = []; let n = 0;
  for (let k = 0; k < 200; k++) {
    const w = rnd.range(1e-6, 5e-6), R = rnd.uniform() < 0.3 ? Infinity : rnd.range(-1, 1), wm = rnd.range(1e-6, 5e-6), d = rnd.range(-5e-6, 5e-6), t = rnd.range(-0.05, 0.05), l = 633e-9;
    const a = O.overlap1D(w, R, wm, d, t, l), b2 = O.overlap1D(w, R, wm, -d, -t, l), c = O.overlap1D(w, R, wm, d, 0, l), c2 = O.overlap1D(w, R, wm, -d, 0, l);
    n++; if (Math.abs(a - b2) > 1e-12 || Math.abs(c - c2) > 1e-12 || a > 1 + 1e-12) bad.push({ w, R, wm, d, t, a, b2 });
  }
  // Level 7: rotating both mirror errors together about the axis leaves the coupling unchanged (round beam).
  const b = bench(7), m = AT.fiberModel(b.cfg, b.level, b.lay, AT.makeRng(1), {});
  for (let k = 0; k < 50; k++) {
    const v = [0, 0, 0, 0].map(() => rnd.range(-1e-4, 1e-4)), a = rnd.range(0, 2 * Math.PI), c = Math.cos(a), s = Math.sin(a), dz = m.info.zStar + rnd.range(-1e-5, 1e-5);
    const r = [c * v[0] - s * v[1], s * v[0] + c * v[1], c * v[2] - s * v[3], s * v[2] + c * v[3]];
    const e1 = m.compute(v.concat(dz)).eta, e2 = m.compute(r.concat(dz)).eta; n++;
    if (Math.abs(e1 - e2) > 1e-12) bad.push({ e1, e2 });
  }
  // Level 10: mirror symmetry of the pinhole offset, and rotation of the clean beam.
  for (const [ox, oy, Z] of [[0.8, 0.3, 0], [1.2, -0.4, 2], [0.5, 0.5, 5]]) {
    const T = (x, y) => AT.optics.spatialFilter({ R: 2, ox: x, oy: y, Z, ripples: [], image: false }).T, r = Math.hypot(ox, oy);
    n++; if (Math.abs(T(ox, oy) - T(-ox, oy)) > 1e-4 || Math.abs(T(ox, oy) - T(r, 0)) > 2e-3) bad.push({ ox, oy, Z, a: T(ox, oy), b: T(-ox, oy), c: T(r, 0) });
  }
  prop('P5', 'symmetry: +-offset and +-tilt couple the same; rotating the errors about the axis changes nothing (Levels 7, 10)', n, bad);
}
{ // Monotonic where physics says so.
  const O = AT.optics, bad = []; let n = 0;
  const mono = (f, xs, name) => { n++; const y = xs.map(f); for (let i = 1; i < y.length; i++) if (y[i] > y[i - 1] + 1e-12) { bad.push({ name, at: xs[i] }); return; } };
  const xs = Array.from({ length: 40 }, (_, i) => i * 0.15);
  mono(r => O.apertureT(1, 1, r), xs, 'aperture vs offset');
  mono(w => O.apertureT(1, 0.2 + w, 0), xs, 'aperture vs beam size');
  mono(d => O.overlap1D(2e-6, Infinity, 2e-6, d * 1e-6, 0, 633e-9), xs, 'fiber vs offset');
  mono(t => O.overlap1D(2e-6, Infinity, 2e-6, 0, t * 0.02, 633e-9), xs, 'fiber vs tilt');
  mono(r => AT.optics.spatialFilter({ R: 2, ox: r, oy: 0, Z: 0, ripples: [], image: false }).T, xs.slice(0, 20), 'pinhole vs offset');
  mono(d => AT.cavityHG(300e-6, Infinity, 300e-6, d * 50e-6, 0, 1064e-9, 4).p[0], xs, 'cavity TEM00 vs offset');
  mono(d => AT.aomBragg({ eta: 0.8, length: 3e-3, v: 4200, rf: 80e6 }, d * 2e-5), xs.slice(0, 12), 'Bragg vs mismatch (main lobe)');
  prop('P6', 'monotonic: hole, fiber, pinhole, cavity TEM00 and Bragg efficiency fall as the error grows', n, bad);
}
{ // Reproducibility, replay equivalence, time step.
  const bad = []; let n = 0;
  for (const lv of LEVELS) {
    const a = bench(lv, 'hard', 9), b = bench(lv, 'hard', 9), c = bench(lv, 'hard', 10); n++;
    if (JSON.stringify(a.values()) !== JSON.stringify(b.values())) bad.push({ lv, same: false });
    if (JSON.stringify(a.values()) === JSON.stringify(c.values())) bad.push({ lv, differentSeedSame: true });
    AT.expert.play(a, 'right', 300); hold(a);
    const r = AT.replay({ level: lv, difficulty: 'hard', seed: 9 }, a.log, a.state().tick);
    if (JSON.stringify(r.values()) !== JSON.stringify(a.values()) || r.state().done !== a.state().done || r.score().total !== a.score().total) bad.push({ lv, replay: [a.score().total, r.score().total] });
  }
  for (const lv of [1, 7, 10]) {
    const secs = dt => { const cfg = Object.assign({}, AT.levels[lv], { dt }); const b = AT.createBench({ config: cfg, level: lv, difficulty: 'bench', seed: 4 }); AT.expert.play(b, 'right', 300);
      const t0 = b.state().tick; for (let i = 0; i < 40 / dt && !b.state().done; i++) b.tick(); return (b.state().tick - t0) * dt; };
    const a = secs(0.05), b = secs(0.025); n++;
    if (Math.abs(a - b) > 0.06) bad.push({ lv, dt05: a, dt025: b });
  }
  prop('P7', 'same seed same bench; replaying the action log gives the same state and score (Hard, with drift, one start per level); hold time in seconds independent of the time step (Levels 1, 7 and 10)', n, bad);
}

// ---------- G5 scoring properties ----------
const S = AT.scoring, C = S.config;
{ // Bounds and star rules on random attempts (random turns, hints, faults).
  const bad = []; let n = 0, unfinished = 0;
  for (let k = 0; k < 260; k++) {
    const lv = LEVELS[k % 13], b = bench(lv, ['guided', 'bench', 'hard'][k % 3], 100 + k);
    const kinds = ['concept', 'read', 'direction', 'knob', 'solution'];
    for (let h = 0; h < (k % 5); h++) b.hint(kinds[(k + h) % 5]);
    scramble(b, false);
    if (k % 4) { AT.expert.play(b, 'right', 300); hold(b); if (!b.state().done) { AT.expert.play(b, 'right', 300); hold(b); } } else hold(b);
    n++;
    const sc = b.score(), st = b.state(), used = st.help || {}, direct = (used.knob || 0) + (used.direction || 0);
    if (!st.done) { if (sc) bad.push({ lv, k, unfinishedScored: sc.total }); unfinished++; continue; }
    if (!(sc.total >= 0 && sc.total <= 1000 && Number.isInteger(sc.stars) && sc.stars >= 0 && sc.stars <= 3)) bad.push({ lv, k, total: sc.total, stars: sc.stars });
    // The published rule (docs/SCORING_SYSTEM.md), written out again: thresholds, then the caps.
    const why = sc.capped || [], cap = why.includes('solution') ? 0 : why.includes('manyHints') ? 1 : why.length ? 2 : 3;
    const want = Math.min(C.stars.filter(x => sc.total >= x).length, cap);
    if (sc.stars !== want) bad.push({ lv, k, stars: sc.stars, rule: want, why });
    if (sc.stars === 3 && (sc.total < C.stars[2] || direct || used.solution)) bad.push({ lv, k, three: sc.total, direct });
    if (used.solution && sc.stars) bad.push({ lv, k, solutionStars: sc.stars });
    if (direct > C.manyHints && sc.stars > 1) bad.push({ lv, k, manyHints: direct, stars: sc.stars });
    if (sc.total === 0 && sc.stars) bad.push({ lv, k, zeroStars: sc.stars });
    if (sc.masteryAttempt && (direct || used.solution)) bad.push({ lv, k, masteryWithHints: true });
  }
  n -= unfinished;
  prop('S0', 'an attempt that does not finish has no score and no stars', unfinished, bad.filter(x => 'unfinishedScored' in x));
  prop('S1', 'scores stay in 0..1000; stars always follow the published thresholds and caps; no 3 stars below 900 or with direct hints; solution 0 stars; no mastery with hints', n, bad);
}
{ // Efficiency falls with unnecessary travel; micro-stepping (gesture splitting) gains nothing.
  // Scripted comparisons, one start each: samples, not a proof for every way of playing. Splitting is compared on
  // Guided and Bench only. On Hard the mounts creep and drift, so turns made at other times end in another state and
  // the total moves by chance either way (520 starts: tiny turns higher in 199, lower in 273, mean -8 points).
  const waste = [], split = [], cw = { skipped: [] }, cs = { skipped: [] }; let nw = 0, ns = 0, worst = -Infinity;
  const finish = b => { for (let k = 0; k < 3 && !b.state().done; k++) { AT.expert.play(b, 'right', 300); hold(b); } return b.score(); };
  for (const lv of LEVELS) for (const d of ['guided', 'bench', 'hard']) {
    const a = bench(lv, d, 21), b = bench(lv, d, 21), [k0, k1] = b.KNOBS;
    [[k0, 2], [k0, -2], [k1, 1.5], [k1, -1.5]].forEach(([k, x]) => { b.turn(k, x); b.tick(); });
    const sa = finish(a), sb = finish(b);
    if (!sa || !sb) cw.skipped.push(`Level ${lv} ${d}: not finished`);
    else { nw++; if (!(sb.parts.efficiency < sa.parts.efficiency)) waste.push({ lv, d, eff: [sa.parts.efficiency, sb.parts.efficiency] }); }
    if (d === 'hard') { cs.skipped.push(`Level ${lv} hard`); continue; }
    // The same correction made as one turn or as many tiny turns in a row.
    const one = bench(lv, d, 22), many = bench(lv, d, 22);
    one.turn(one.KNOBS[0], 0.8); for (let i = 0; i < 80; i++) { many.turn(many.KNOBS[0], 0.01); many.tick(); }
    const s1 = finish(one), s2 = finish(many);
    if (!s1 || !s2) cs.skipped.push(`Level ${lv} ${d}: not finished`);
    else { ns++; worst = Math.max(worst, s2.total - s1.total); if (s2.total > s1.total) split.push({ lv, d, oneTurn: s1.total, manyTiny: s2.total }); }
  }
  prop('S2', 'four needless large turns before the expert plays lower the efficiency points (one start for each level and difficulty)', nw, waste, cw);
  prop('S2b', 'one first turn split into 80 tiny ones does not raise the total score (Guided and Bench, one start for each level; largest gain ' + worst + ' points; Hard is left out because its drift depends on the timing)', ns, split, cs);
}
{ // Repeated identical seeds cannot establish mastery: mastery needs distinct first-seen seeds.
  const bad = []; let n = 1;
  if (!(C.mastery && C.mastery.seeds >= 3)) bad.push({ config: C.mastery });
  prop('S3', 'mastery requires ' + (C.mastery && C.mastery.seeds) + ' different seeds (the progress page counts distinct seeds; browser test group 29 checks the page)', n, bad);
}
{ // A valid alternative strategy is not rejected: the instrument-only observer works in its own
  // order and stops as soon as the hold runs (at the edge of tolerance). It must finish with no
  // procedure deduction, no star cap and at least one star; what it loses is only measured
  // precision, stability, efficiency and time (the observer that stops at the edge scores 640-880).
  const bad = [], cov = { skipped: [] }; let n = 0;
  for (const lv of [1, 2, 3, 4, 9, 10, 12]) for (const seed of [31, 32]) {
    const b = bench(lv, 'bench', seed); const r = AT.observer.play(b, { maxMoves: 600 }); hold(b);
    if (!r.solved) { cov.skipped.push(`Level ${lv} start ${seed}: the observer did not finish within 600 adjustments`); continue; } // see SCORING_CALIBRATION.md
    const sc = b.score(); n++;
    if (!b.state().done || !sc || sc.stars < 1 || sc.capped.some(x => !['worst', 'stability'].includes(x)) || sc.parts.procedure < C.weights.procedure)
      bad.push({ lv, seed, stars: sc && sc.stars, total: sc && sc.total, capped: sc && sc.capped, procedure: sc && sc.parts.procedure });
  }
  prop('S4', 'an alternative valid strategy (instrument-only observer, its own order) finishes with full procedure points, no procedural or help cap (only the measured 3-star conditions may apply) and at least 1 star (Bench, Levels 1, 2, 3, 4, 9, 10 and 12, two starts each)', n, bad, cov);
}
const fails = out.filter(x => !x.ok);
console.log(`${out.length - fails.length} of ${out.length} properties hold in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (process.argv[2]) require('fs').writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
process.exit(fails.length ? 1 : 0);
