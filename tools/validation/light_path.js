// The obstruction matrix: every instrument of every level against a card just before, exactly at and just
// after every component and detector, and against the beam block.
// Where each instrument stands and which way its light comes is written here a second time, from the
// configuration and the knob values only, so the engine is not checked against its own list.
// Usage: node tools/validation/light_path.js [out.json]
// or: python tests/run_js.py tools/validation/light_path.js [out.json]
const AT = require('../../tests/engine_node.js');
const U = 1e-6, C = AT.opticsChoices, t0 = Date.now();

/* [component positions, instruments]. An instrument: { read, needs: { branch: distance the light has to
   cover along the bench } }. read(bench) gives one power per branch. */
function geometry(b) {
  const c = b.cfg, v = b.values(), m2 = c.geometry.laserToM1 + c.geometry.D, F = i => b.face(i), P = i => () => [F(i).power];
  const parts = { M1: c.geometry.laserToM1, M2: m2 }, ins = {}, meter = to => { ins['power meter'] = { needs: { beam: to }, read: () => [b.truePower()] }; };
  if (c.fiber) {
    const lens = m2 + c.fiber.at, facet = lens + c.fiber.f + v[4];
    Object.assign(parts, { 'coupling lens': lens, 'facet at the stage zero': lens + c.fiber.f, 'facet where it is': facet });
    ins['cap on the coupling lens'] = { needs: { beam: lens - 1e-4 }, read: P(0) }; ins['fiber output'] = { needs: { 'into the fiber': facet }, read: P(1) }; meter(facet);
  } else if (c.michelson) {
    const bs = m2 + c.michelson.bs, arm = bs + c.michelson.arm;
    Object.assign(parts, { splitter: bs, 'arm 1 mirror': arm });
    ['screen', 'far card'].forEach((n, i) => { ins[n] = { needs: { 'arm 1': arm, 'arm 2': bs }, read: () => F(i).weights }; });
  } else if (c.mz) {
    const bs = m2 + c.mz.bs, ma = bs + c.mz.side;
    Object.assign(parts, { BS1: bs, MA: ma });
    ins['near screen'] = { needs: { 'arm A': ma, 'arm B': bs }, read: () => [F(0).pA, F(0).pB] }; ins['far card'] = { needs: { 'arm A': ma, 'arm B': bs }, read: () => F(1).weights };
  } else if (c.filter) {
    const lens = m2 + c.filter.at + v[2], pin = m2 + c.filter.at + c.filter.f, out = m2 + c.meter.at;
    Object.assign(parts, { lens, pinhole: pin, collimator: pin + c.filter.f2, 'output camera and meter': out });
    ins['input camera'] = { needs: { beam: lens }, read: P(0) }; ins['output camera'] = { needs: { 'through the pinhole': out }, read: P(1) }; meter(out);
  } else if (c.cavity) {
    const lens = m2 + c.cavity.at + v[4], inn = m2 + c.cavity.at + c.cavity.f, out = inn + c.cavity.L, pd = m2 + c.meter.at;
    Object.assign(parts, { 'mode-matching lens': lens, 'entrance mirror': inn, 'cavity centre': (inn + out) / 2, 'exit mirror': out, photodiode: pd });
    ins['cavity scan'] = { needs: { 'through the cavity': pd }, read: P(0) }; ins['camera behind the cavity'] = { needs: { 'through the cavity': pd }, read: P(1) }; meter(pd);
  } else if (c.polar) {
    const q = m2 + c.polar.qwp, h = m2 + c.polar.hwp, s = m2 + c.polar.pbs, out = m2 + c.meter.at;
    Object.assign(parts, { 'quarter-wave plate': q, 'half-wave plate': h, splitter: s, meter: out });
    ins.polarimeter = { needs: { beam: h }, read: P(0) }; ins['port meters'] = { needs: { transmitted: out, rejected: s }, read: () => [F(1).T, F(1).R] }; meter(out);
  } else if (c.aom) {
    const a = m2 + c.aom.at, l = a + c.aom.f + v[3], mir = l + c.aom.f;
    Object.assign(parts, { splitter: a - 0.15, AOM: a, "cat's eye lens": l, "cat's eye mirror": mir });
    ins['first-pass card'] = { needs: { 'first pass': a }, read: () => [F(0).power] }; ins['output camera'] = { needs: { 'round trip': mir }, read: P(1) };
    ins['power meter'] = { needs: { 'round trip': mir }, read: () => [b.truePower()] };
  } else if (c.objective) {
    const o = m2 + c.objective.at, f = o + c.objective.parfocal;
    Object.assign(parts, { 'back aperture': o, focus: f });
    ins['aperture camera'] = { needs: { beam: o }, read: P(0) }; ins['focal spot'] = { needs: { 'through the objective': f }, read: P(1) };
  } else if (c.relay) {
    const s = m2 + c.shear.at, cam = m2 + c.camera.at;
    Object.assign(parts, { L1: m2 + c.lenses[0].at + v[0], L2: m2 + c.lenses[1].at + v[1], 'shear plate': s, 'pupil camera': cam });
    ins['pupil camera'] = { needs: { beam: cam }, read: P(0) }; ins['shear plate'] = { needs: { beam: s }, read: P(1) };
  } else if (c.kind === 'lens') {
    const cam = m2 + c.camera.at;
    if (c.shear) {
      const s = m2 + c.shear.at;
      Object.assign(parts, { L1: m2 + c.lenses[0].at, L2: m2 + c.lenses[1].at + v[0], 'shear plate': s });
      ins['shear plate'] = { needs: { beam: s }, read: P(0) };
    } else {
      const l = m2 + c.lenses[0].at;
      Object.assign(parts, { iris: m2 + c.irises[0].at, lens: l });
      ins['back-reflection on the iris'] = { needs: { 'to the lens and back': l }, read: P(0) };
    }
    parts.camera = cam; ins.camera = { needs: { beam: cam }, read: P(1) };
  } else {
    c.target.planes.forEach((p, i) => { parts[c.meter ? 'iris ' + (i + 1) : ['near', 'far'][i] + ' end'] = m2 + p; ins[c.meter ? 'iris ' + (i + 1) : ['near', 'far'][i] + ' end of the rail'] = { needs: { beam: m2 + p }, read: P(i) }; });
    if (c.meter) { parts.meter = m2 + c.meter.at; meter(m2 + c.meter.at); }
  }
  return { parts, ins };
}

// Optics that move a component or change a branch, one at a time from the defaults.
const VARY = { 3: ['lensF'], 4: ['teleF2'], 5: ['relay'], 6: ['objective', 'expand'], 7: ['coupler', 'lambda'], 8: ['source'], 9: ['split'], 10: ['filterF', 'pinhole'], 11: ['mmLens', 'finesse'], 12: ['input', 'extinction'], 13: ['catF', 'rf'] };
const failures = [], matrix = [], count = { setups: 0, states: 0, cardPositions: 0, readings: 0, completionRuns: 0, skippedCompletionRuns: 0 };
const near = (a, b) => a === b || Math.abs(a - b) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b));
for (const lv of Object.keys(AT.levels).map(Number)) {
  const setups = [{}]; (VARY[lv] || []).forEach(k => (C[k] || []).forEach(x => setups.push({ [k]: x })));
  const row = { level: lv, instruments: null, cards: 0 };
  for (const optics of setups) for (const [seed, difficulty] of [[501, 'bench'], [77, 'hard']]) {
    count.setups++;
    const mk = solve => { const b = AT.createBench({ level: lv, difficulty, seed, optics: Object.assign({}, AT.opticsDefault, optics) }); if (solve) AT.expert.play(b, 'right', 400); return b; };
    for (const solve of [false, true]) {
      count.states++;
      const b = mk(solve), G = geometry(b), names = Object.keys(G.ins), all = names.flatMap(n => Object.values(G.ins[n].needs)), end = Math.max(...all);
      const say = (what, x) => failures.push(Object.assign({ level: lv, optics, seed, solve, what }, x));
      const free = Object.fromEntries(names.map(n => [n, G.ins[n].read().slice()]));
      if (!row.instruments) row.instruments = names.map(n => ({ name: n, needs: Object.fromEntries(Object.entries(G.ins[n].needs).map(([k, s]) => [k, +s.toFixed(4)])) })), row.parts = Object.fromEntries(Object.entries(G.parts).map(([k, s]) => [k, +s.toFixed(4)]));
      // The engine's own list says the same distances.
      const own = b.detectors(); own.forEach((d, i) => { const w = Object.values(G.ins[names[i]].needs); if (d.needs.length !== w.length || d.needs.some((x, k) => !near(x.to, w[k]) && !(d.needs.length > 1 && w.some(y => near(y, x.to))))) say('engine list differs', { at: names[i], engine: d.needs, here: w }); });
      if (own.length !== names.length) say('engine list has another length', { engine: own.length, here: names.length });
      if (!near(b.requiredEnd(), end)) say('required end', { engine: b.requiredEnd(), here: end });
      const spots = [0.02]; Object.values(G.parts).sort((x, y) => x - y).forEach((s, i, a) => { spots.push(s - U, s, s + U); if (i) spots.push((s + a[i - 1]) / 2); }); Object.values(all).forEach(s => spots.push(s - U, s, s + U));
      const good = solve && b.validity().ok;
      const lim = b.lay.sEnd - 0.02;
      for (const s of [...new Set(spots)].filter(s => s >= 0.02 && s <= lim)) {
        b.setCard(s); count.cardPositions++; row.cards++;
        const cut = names.some(n => Object.values(G.ins[n].needs).some(d => s < d));
        for (const n of names) {
          const got = G.ins[n].read(); count.readings++;
          Object.entries(G.ins[n].needs).forEach(([branch, d], k) => { const want = s < d ? 0 : free[n][k]; if (!near(got[k], want)) say('reading', { card: s, instrument: n, branch, got: got[k], want }); });
        }
        if (b.cfg.michelson || b.cfg.mz) { // contrast from what is left
          const f = b.face(0), W = b.cfg.mz ? [f.pA, f.pB] : f.weights, g = f.gamma === undefined ? 1 : f.gamma, V = W[0] + W[1] ? 2 * Math.sqrt(W[0] * W[1]) * g / (W[0] + W[1]) : 0;
          if (!near(f.V, V)) say('contrast', { card: s, got: f.V, want: V });
        }
        if (b.validity().reasons.includes('card') !== cut) say('completion rule', { card: s, cut, reasons: b.validity().reasons });
        if (good) { // hold it out: finished exactly when every branch is free
          if (s < end - 2 * U && !(Math.abs(s - end) < 0.01)) { count.skippedCompletionRuns++; continue; }
          // Hard drifts and creeps, so an instrument in the focus of a moving stage can pass a card in its
          // plane during the hold: then the hold starts again. Done may only follow an unbroken hold.
          const x = mk(true), why = new Set(); x.setCard(s); let last = -1 - Math.round(x.state().held / x.cfg.dt); // the hold may have begun while the expert waited
          for (let i = 0; i < (x.cfg.hold + 2) / x.cfg.dt && !x.state().done; i++) { x.tick(); const z = x.state(); if (z.why.length) { last = i; z.why.forEach(k => why.add(k)); } else if (z.done && (i - last) * x.cfg.dt < x.cfg.hold - 1e-6) say('finished too early', { card: s }); } count.completionRuns++;
          if (x.state().done ? cut && !(Math.abs(s - end) < 1e-5) : !why.size) say('completion', { card: s, done: x.state().done, reasons: x.validity().reasons });
        }
      }
      // Hold interrupted half way: it starts again from zero.
      if (good) { const x = mk(true), half = Math.round(x.cfg.hold / 2 / x.cfg.dt); for (let i = 0; i < half; i++) x.tick(); const h = x.state().held; x.setCard(Math.min(end - 0.001, lim)); x.tick(); const z = x.state().held; if (!(h > 0) || z !== 0) say('hold not reset', { before: h, after: z }); }
      b.setCard(null); b.setBlocked(true);
      for (const n of names) if (G.ins[n].read().some(x => x !== 0)) say('block', { instrument: n, got: G.ins[n].read() });
      b.setBlocked(false);
      for (const n of names) G.ins[n].read().forEach((x, k) => { if (x !== free[n][k]) say('not restored', { instrument: n }); });
    }
  }
  matrix.push(row);
}
const by = {}; failures.forEach(f => { const k = `level ${f.level}: ${f.what}${f.instrument ? ' ' + f.instrument : ''}`; by[k] = (by[k] || 0) + 1; });
const out = Object.assign({}, count, { failures: failures.length, byKind: by, first: failures.slice(0, 20), seconds: (Date.now() - t0) / 1000, matrix });
console.log(JSON.stringify(Object.assign({}, out, { matrix: undefined }), null, 1));
if (process.argv[2]) require('fs').writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
process.exit(failures.length ? 1 : 0);
