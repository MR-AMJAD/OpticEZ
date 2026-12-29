// Regression tests for the defects found in the second independent review of 1.0.0-rc.1 (and in the
// path audit that followed it). Every one of them FAILS on 1.0.0-rc.1 and must pass from rc.2 on.
// Usage: node tools/validation/regressions_rc2.js [out.json]
// or, without Node.js: python tests/run_js.py tools/validation/regressions_rc2.js [--root other_release]
const AT = require('../../tests/engine_node.js');
const O = AT.optics, out = [], uW = x => +(x * 1e6).toFixed(3);
function test(id, what, fn) {
  let r; try { r = fn(); } catch (e) { r = { ok: false, detail: 'threw: ' + (e && e.message) }; }
  out.push({ id, what, ok: !!r.ok, detail: r.detail });
  console.log(`  ${r.ok ? 'pass' : 'FAIL'}  ${id} ${what}: ${typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail)}`);
}
const solved = (level, optics = {}, seed = 501, difficulty = 'bench') => {
  const b = AT.createBench({ level, difficulty, seed, optics: Object.assign({}, AT.opticsDefault, optics) });
  AT.expert.play(b, 'right', 400); return b;
};
const hold = (b, extra = 2) => { for (let i = 0; i < (b.cfg.hold + extra) / b.cfg.dt; i++) b.tick(); return b.state(); };
const real = (b, i) => b.face(i, false);

test('R1', 'Level 7, 11 mm coupler, card at 0.861 m (nominal facet): no completion with no light in the fiber', () => {
  const b = solved(7, { coupler: 0.011 }), dz = b.values()[4], before = b.truePower(); b.setCard(0.861);
  const after = b.truePower(), why = b.validity().reasons, st = hold(b), blocked = after === 0;
  return { ok: blocked ? !st.done && why.includes('card') && b.score() === null : st.done && after === before,
    detail: { facetMinusNominal_um: +(dz * 1e6).toFixed(2), before: uW(before), after: uW(after), why, done: st.done, stars: st.done ? b.score().stars : null } };
});
test('R2', 'Level 7, every coupler and wavelength, facet moved to both sides: done exactly when the fiber gets light', () => {
  const bad = []; let n = 0, both = [0, 0];
  for (const coupler of AT.opticsChoices.coupler) for (const lambda of AT.opticsChoices.lambda) for (const side of [-1, 1]) {
    // A stage error of either sign inside the focus tolerance (the best focus is not at the nominal plane).
    const mk = () => { const b = solved(7, { coupler, lambda }), I = b.info, k = b.knobs[4]; b.turn('fz', side * 0.3 * I.tol[2] / k.gain + (side < 0 ? -0.03 : 0)); return b; };
    const b0 = mk(), nominal = b0.lay.sM2 + b0.cfg.fiber.at + coupler, facet = nominal + b0.values()[4];
    both[b0.values()[4] > 0 ? 1 : 0]++;
    for (const s of [nominal - 1e-6, nominal, nominal + 1e-6, facet - 1e-6, facet, facet + 1e-6, facet - 1e-3, facet + 1e-3]) {
      const b = mk(); if (!b.validity().ok) continue; // not a finishing state: says nothing
      b.setCard(s); const P = b.truePower(), st = hold(b); n++;
      if (st.done !== (P > 0) || (st.done && !(st.final.power > 0))) bad.push({ coupler, lambda, side, s_minus_facet_um: +((s - facet) * 1e6).toFixed(2), P: uW(P), done: st.done });
    }
  }
  return { ok: !bad.length && n > 60, detail: { cases: n, failures: bad.length, facetBehindNominal: both, first: bad[0] } };
});
test('R3', 'Level 6, card at 0.920 m between objective and focus: aperture lit, focus dark, no completion', () => {
  const b = solved(6); const f0 = real(b, 1).power; b.setCard(0.92); const a = real(b, 0).power, f = real(b, 1).power, st = hold(b);
  return { ok: a > 0 && f0 > 0 && f === 0 && !st.done, detail: { aperture: uW(a), focusBefore: uW(f0), focusAfter: uW(f), done: st.done } };
});
test('R4', 'Level 8, card at 0.875 m in arm 1: one beam left, contrast 0, far card shows one spot', () => {
  const b = solved(8); const V0 = real(b, 0).V, P0 = real(b, 0).power; b.setCard(0.875); const f = real(b, 0), g = real(b, 1), W = g.weights || [g.power, g.power], st = hold(b);
  return { ok: V0 > 0.99 && f.V === 0 && f.power > 0 && W[0] === 0 && W[1] > 0 && !st.done, detail: { Vbefore: V0, Vafter: f.V, screen: uW(f.power), before: uW(P0), farSpots: W.map(uW), done: st.done } };
});
test('R5', 'Level 9, card at 0.700 m in arm A, splitters 50, 70 and 90%: pA 0, pB unchanged, near and far agree', () => {
  const res = AT.opticsChoices.split.map(split => { const b = solved(9, { split }); const b0 = real(b, 0); b.setCard(0.7); const n = real(b, 0), f = real(b, 1), st = hold(b);
    return { split, before: [b0.pA, b0.pB].map(uW), after: [n.pA, n.pB].map(uW), far: f.weights.map(uW), ok: n.pA === 0 && n.pB === b0.pB && b0.pB > 0 && f.weights[0] === 0 && f.weights[1] === n.pB && !st.done }; });
  return { ok: res.every(x => x.ok), detail: res };
});
test('R6', 'Level 10, card at 0.860 m after the pinhole: meter and filtered camera dark, input camera lit', () => {
  const b = solved(10); const P0 = b.truePower(); b.setCard(0.86); const P = b.truePower(), d = real(b, 0).power, f = real(b, 1).power, st = hold(b);
  return { ok: P0 > 0 && P === 0 && f === 0 && d > 0 && !st.done, detail: { meterBefore: uW(P0), meterAfter: uW(P), input: uW(d), filtered: uW(f), done: st.done } };
});
test('R7', 'Level 11, card at 0.975 m before the cavity: scan and mode camera dark, like the meter', () => {
  const b = solved(11); b.setCard(0.975); const v = [b.truePower(), real(b, 0).power, real(b, 1).power], st = hold(b);
  return { ok: v.every(x => x === 0) && !st.done, detail: { meter: uW(v[0]), scan: uW(v[1]), mode: uW(v[2]), done: st.done } };
});
test('R8', 'Level 11, card at 1.150 m inside the cavity: no resonance, so no transmitted light on any instrument', () => {
  const b = solved(11); b.setCard(1.15); const v = [b.truePower(), real(b, 0).power, real(b, 1).power], st = hold(b);
  return { ok: v.every(x => x === 0) && !st.done, detail: { meter: uW(v[0]), scan: uW(v[1]), mode: uW(v[2]), done: st.done } };
});
test('R9', 'Root finder: a steep function, x / 1e-80 - 1 on [0, 1], is solved or refused, never wrong', () => {
  const r = O.solveRoot(x => x / 1e-80 - 1, 0, 1);
  return { ok: !r.ok || Math.abs(r.x / 1e-80 - 1) < 1e-9, detail: r };
});
test('R10', 'Root finder: a function that is not finite inside the bracket is refused', () => {
  const r = O.solveRoot(x => x === 0.5 ? NaN : x - 0.6, 0, 1);
  return { ok: !r.ok || Math.abs(r.x - 0.6) < 1e-9, detail: r };
});
// ---- Found in the path audit for rc.2, not in the review ----
test('A1', 'Level 12, card between the splitter and the meter: the transmitted port reads 0 like the meter, the rejected port still reads', () => {
  const b = solved(12); const f0 = real(b, 1); b.setCard(b.lay.sM2 + b.cfg.polar.pbs + 0.05); const f = real(b, 1), st = hold(b);
  return { ok: b.truePower() === 0 && f.T === 0 && f.R === f0.R && f.R > 0 && !st.done, detail: { meter: uW(b.truePower()), transmitted: uW(f.T), rejected: uW(f.R), done: st.done } };
});
test('A2', 'Level 11: the photodiode stands behind the cavity\'s exit mirror for every mode-matching lens', () => {
  const r = AT.opticsChoices.mmLens.map(f => { const b = AT.createBench({ level: 11, difficulty: 'bench', seed: 1, optics: { mmLens: f } }), c = b.cfg.cavity, exit = b.lay.sM2 + c.at + c.f + c.L;
    return { f, exit: +exit.toFixed(3), photodiode: +(b.lay.sM2 + b.cfg.meter.at).toFixed(3) }; });
  return { ok: r.every(x => x.photodiode > x.exit + 0.005), detail: r };
});
test('A3', 'Every level: the drawn path has one vertex for each distance the views use, at that distance along the bench', () => {
  // Levels 1 and 2 trace real tilted mirrors, whose hit points move a few mm.
  const bad = [];
  for (const lv of Object.keys(AT.levels).map(Number)) { const b = AT.createBench({ level: lv, difficulty: 'bench', seed: 42 }), P = b.path(), E = b.ends();
    if (P.length !== E.length) { bad.push(`L${lv}: ${P.length} vertices, ${E.length} distances`); continue; }
    E.forEach((s, i) => { const n = b.nominal(s), along = P[i].reduce((t, x, k) => t + (x - n.p[k]) * n.dir[k], 0); if (Math.abs(along) > (lv < 3 ? 5e-3 : 2e-3)) bad.push(`L${lv} vertex ${i} is ${(along * 1e3).toFixed(1)} mm off`); }); }
  return { ok: !bad.length, detail: bad.length ? bad : 'all 13' };
});
const fails = out.filter(x => !x.ok);
console.log(`${out.length - fails.length} of ${out.length} regression tests pass`);
if (process.argv[2]) require('fs').writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
process.exit(fails.length ? 1 : 0);
