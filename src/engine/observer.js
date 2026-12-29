/* The observation-based expert (review C5, M11). Unlike the reference expert (expert.js), which
   reads the hidden optical state and exact slopes, this player uses only what a trainee can see:

   - Position levels (1-6, 9): the spot or pattern position on each instrument, read with a
     reading error (sigma, in tolerances) and only while the beam is on the instrument. It learns
     how each knob moves each reading by small probing turns, solves for the turns (least squares),
     then corrects its estimate from every move it makes (Broyden update).
   - Signal levels (7, 8, 10-13): one reading to make as large as it will go: the meter (coupling,
     pinhole transmission, TEM00 transmission, PBS rejected port, double-pass power over the RF
     sweep) or, on Level 8, the fringe count and contrast. Read with the detector's noise,
     averaged for half a second; searched one knob at a time with three readings and a parabola,
     then along the net direction of each round (a beam walk).

   Like a careful person it finishes every correction turning the same way (a turn the other way
   goes past and comes back, so the backlash is always taken up), waits until the readings stop
   changing after a turn (settling, Hard), and stops when the bench's hold timer runs (the "hands
   off" countdown the trainee sees). It never calls offsets()/normErrors()/slopeOf() for its
   decisions: readings come through read() below, which adds the reading error.

   Use: AT.observer.play(bench, { maxMoves }) -> { solved, moves, time, probes, reads }.
   Its counted adjustments set the realistic par (tools/calibration/par_calibration.js). */
(function (root) {
  'use strict';
  const AT = root.AT;

  // What each level lets a trainee observe. vector: signed positions on instruments; signal:
  // one reading to maximise. sigma: reading error in tolerances (spot on a card or camera 0.05,
  // judged from a fringe or spot pattern 0.1). field: tolerances visible on the instrument.
  const SPEC = {
    1: { mode: 'vector', sigma: 0.05, field: 80 }, 2: { mode: 'vector', sigma: 0.05, field: 16 },
    3: { mode: 'vector', sigma: 0.05, field: 40 }, 4: { mode: 'vector', sigma: 0.1, field: 40 },
    5: { mode: 'vector', sigma: 0.1, field: 40 }, 6: { mode: 'vector', sigma: 0.1, field: 40 },
    7: { mode: 'signal' }, 8: { mode: 'signal', from: 'rho', sigma: 0.1 }, 9: { mode: 'vector', sigma: 0.05, field: 40 },
    10: { mode: 'signal' }, 11: { mode: 'signal' }, 12: { mode: 'signal' },
    // Level 13: the double-pass power over the sweep, and the walk seen as two spots on the camera.
    // The walk has a sign (which spot is which end of the sweep), so the cat's-eye focus is set
    // from it directly, then the power is maximised with the other knobs.
    13: { mode: 'signal', fix: [[2, 'cz']], sigma: 0.05 }
  };
  const BACKLASH = 0.02;   // typical backlash of the mounts (turns), added when a knob reverses
  const FLOOR = 1e-4;      // detector floor, as a fraction of the best reading

  function play(b, opts) {
    opts = opts || {};
    const maxMoves = opts.maxMoves || 400, cfg = b.cfg, lv = b.level, K = b.knobs, n = K.length;
    const spec = Object.assign({}, SPEC[b.levelId] || { mode: 'signal' }, cfg.observe || {});
    const rng = AT.makeRng(1e6 + (b.seed || 1)), dt = cfg.dt;
    let id = 0, reads = 0, probes = 0, t0 = b.state().tick, lost = false;
    const done = () => b.state().done;
    const holding = () => b.state().held > 0;
    const wait = s => { for (let i = 0; i < Math.round(s / dt) && !done(); i++) b.tick(); };
    const moves = () => b.moves();
    const out = () => moves() >= maxMoves || done();

    /* One correction of x turns. When the knob reverses, the typical backlash is added (the
       observer does not know the level's true value, only that Guided mounts have none; the next reading
       corrects the difference). Kept inside the screw's travel. */
    const last = K.map(() => 1), eff = b.state().turns.slice(); // eff: where the observer means each knob to be
    function move(i, x) {
      if (!x) return;
      const k = K[i], at = b.state().turns[i], dir = Math.sign(x);
      x = Math.max(-k.travel + 0.05, Math.min(k.travel - 0.05, eff[i] + x)) - eff[i];
      eff[i] += x;
      let turn = x;
      if (dir !== last[i]) turn += dir * (b.difficulty === 'guided' ? 0 : BACKLASH * AT.mech[AT.mechOf(k.id)].backlash);
      last[i] = dir;
      b.turn(k.id, Math.max(-k.travel, Math.min(k.travel, at + turn)) - at, 'obs' + ++id);
      settle();
    }
    // After a turn: wait until the reading stops changing (mounts that creep), then a short look.
    function settle() {
      if (!lv.settle) { wait(0.2); return; }
      // Read, wait, read again, until two readings agree within the reading error.
      const vec = x => Array.isArray(x) ? x : [x];
      let a = vec(read()), tries = 0;
      do {
        wait(0.3); const c = vec(read());
        const d = Math.max(...c.map((x, j) => Math.abs(x - a[j]))), tol = spec.mode === 'vector' ? 3 * spec.sigma : 3 * noiseOf(c[0]);
        a = c; if (d < tol || lost) break;
      } while (++tries < 8);
    }

    // ---- Readings: what the instruments show, with their reading error ----
    const tolOf = (o, t) => o.tol ? [o.tol, o.tol] : t.r ? [t.r, t.r] : [t.u, t.v];
    // The picture on the instruments before the reading error; only read() uses it.
    function raw() {
      if (spec.mode === 'vector') return b.offsets().flatMap(o => { const s = tolOf(o, cfg.target); return [o.u / s[0], o.v / s[1]]; });
      return [signalTrue()];
    }
    function signalTrue() {
      if (spec.from === 'rho') return -b.offsets().reduce((a, o) => a + (Math.hypot(o.u, o.v) / tolOf(o, cfg.target)[0]) ** 2, 0);
      const p = b.validity().perf, v = p ? p.value : b.truePower() / b.laserPower();
      if (!spec.seen) return v;
      // A position seen on a camera as well: the signal is weighted down by its distance (tolerances).
      const off = b.offsets(), d2 = spec.seen.reduce((a, t) => a + (Math.hypot(off[t].u, off[t].v) / tolOf(off[t], cfg.target)[0]) ** 2, 0);
      return v * Math.exp(-0.5 * d2);
    }
    function read() {
      reads++;
      if (spec.mode === 'vector') {
        const y = raw(), s = spec.sigma;
        // Off the instrument (past the iris plate or the camera chip): found with the card,
        // which shows where the beam is but only coarsely (2 tolerances).
        if (y.some(x => Math.abs(x) > spec.field)) { cardLook(); lost = true; return y.map(x => x + 2 * rng.gauss()); }
        lost = false;
        return y.map(x => x + s * rng.gauss());
      }
      // Signal: averaged over half a second with the detector noise and floor.
      let sum = 0, m = 10, noise = lv.noise || 0;
      for (let i = 0; i < m; i++) {
        b.tick();
        const v = signalTrue();
        sum += spec.from === 'rho' ? v + spec.sigma * rng.gauss() * Math.sqrt(-v + 1e-9) : v * (1 + noise * rng.gauss()) + FLOOR * rng.gauss();
      }
      return sum / m;
    }
    function cardLook() {
      const pl = b.planes;
      b.setCard(Math.max(0.03, Math.min(...pl) - 0.01)); wait(1); b.setCard(null); wait(0.3);
    }

    // ---- Position levels ----
    function playVector() {
      let y = read(), J = null, stall = 0, best = Infinity;
      const m = y.length;
      function probe() {
        J = Array.from({ length: m }, () => new Array(n).fill(0));
        for (let j = 0; j < n && !out(); j++) {
          // Grow the probe until the change stands well clear of the reading error.
          let h = 0.01, y0 = read(), y1, d;
          for (let k = 0; k < 6; k++) {
            move(j, h); probes++; y1 = read();
            d = Math.max(...y1.map((x, r) => Math.abs(x - y0[r])));
            if (d > 10 * (lost ? 2 : spec.sigma) || k === 5) break;
            y0 = y1; h = Math.min(0.5, h * 3);
          }
          for (let r = 0; r < m; r++) J[r][j] = (y1[r] - y0[r]) / h;
        }
        y = read();
      }
      probe();
      // aim: stop turning once every reading is this close (tolerances); halved if the hold
      // still does not start after waiting.
      let aim = 0.3, quiet = 0, gain = 0.8;
      while (!out()) {
        const worst = Math.max(...y.map(Math.abs));
        if (holding()) { wait(0.5); if (holding()) { wait(cfg.hold + 1); if (done()) break; } y = read(); continue; }
        if (worst < aim) {
          wait(1); y = read();
          if (!holding() && ++quiet > 2) { aim = Math.max(0.05, aim / 2); quiet = 0; }
          continue;
        }
        if (worst < best - 0.05) { best = worst; stall = 0; } else if (++stall > 2) { probe(); stall = 0; best = Infinity; continue; }
        let dx = solve(J, y.map(x => -x), gain);
        if (!dx) { probe(); continue; }
        // Trust region: no knob more than 0.5 turn in one step.
        const big = Math.max(...dx.map(Math.abs));
        if (big > 0.5) dx = dx.map(x => x * 0.5 / big);
        const y0 = y, norm = v => Math.hypot(...v);
        dx.forEach((x, j) => { if (Math.abs(x) > 2e-3 && !out()) move(j, x); else dx[j] = 0; });
        y = read();
        if (norm(y) > 1.1 * norm(y0) + 3 * spec.sigma) {
          // Worse: undo the step, learn the slopes again and take shorter steps.
          dx.forEach((x, j) => { if (x && !out()) move(j, -x); });
          gain = Math.max(0.2, gain / 2); y = read(); probe(); stall = 0; best = Infinity;
          continue;
        }
        gain = Math.min(0.8, gain * 1.25);
        broyden(J, dx, y.map((x, r) => x - y0[r]));
      }
    }

    // ---- Signal levels ----
    /* A notebook of readings: every knob setting tried and what the signal read there. A
       quadratic is fitted to the log of the signal around the best setting (a Gaussian overlap
       is exactly a quadratic in log), its top is the next setting to try, inside a box that
       grows after a good step and shrinks after a bad one. Until the notebook has enough points,
       the cross terms are held near zero, so the first steps are knob by knob. */
    function playSignal() {
      const log = spec.from === 'rho' ? (v => v) : (v => Math.log(Math.max(v, FLOOR)));
      const pts = [], at = () => eff.slice();
      const note = v => { pts.push({ x: at(), g: log(v), v }); if (pts.length > 60) pts.shift(); return v; };
      // A signed reading set first with its own knob (secant steps to zero).
      const fixed = new Set();
      function fix(t, id) {
        const j = b.KNOBS.indexOf(id); fixed.add(j);
        const rd = () => { const o = b.offsets()[t]; return o.u / tolOf(o, cfg.target)[0] + spec.sigma * rng.gauss(); };
        let y0 = rd(), h = 0.1;
        move(j, h); let y1 = rd();
        for (let k = 0; k < 12 && Math.abs(y1) > 0.2 && !out(); k++) {
          const sl = (y1 - y0) / h;
          if (!sl) break;
          h = Math.max(-cap[j], Math.min(cap[j], -y1 / sl)); y0 = y1; move(j, h); y1 = rd();
        }
      }
      const cap0 = K.map(k => k.travel / 6), cap = cap0;
      (spec.fix || []).forEach(([t, id]) => fix(t, id));
      let f = read();
      if (spec.from !== 'rho' && f < 5 * FLOOR) f = search(f);
      note(f);
      // Probe each knob both ways, growing the step until the signal visibly changes.
      // The largest step on a knob: a sixth of its travel (0.5 turn on a mirror screw).
      const box = K.map(() => 0.02);
      for (let j = 0; j < n && !out(); j++) {
        if (fixed.has(j)) continue;
        for (let k = 0; k < 5; k++) {
          move(j, box[j]); const fp = note(read());
          move(j, -2 * box[j]); const fm = note(read());
          const ch = Math.max(Math.abs(log(fp) - log(f)), Math.abs(log(fm) - log(f)));
          if (ch > 0.05 || box[j] >= cap[j]) { move(j, box[j]); note(read()); break; }
          move(j, box[j]); box[j] = Math.min(cap[j], box[j] * 2);
        }
      }
      function lineSearch(j, s0) {
        const f0 = note(read());
        move(j, s0); const fp = note(read());
        move(j, -2 * s0); const fm = note(read());
        const [g0, gp, gm] = [f0, fp, fm].map(log), c = (gp + gm - 2 * g0) / 2, gr = (gp - gm) / 2;
        let x = c < 0 ? -gr / (2 * c) : gp > gm ? 2 : -2;
        x = Math.max(-3, Math.min(3, x));
        move(j, (1 + x) * s0); note(read());
      }
      let bad = 0;
      while (!out()) {
        if (holding()) { wait(0.5); if (holding()) { wait(cfg.hold + 1); if (done()) break; } note(read()); continue; }
        const best = pts.reduce((a, p) => p.g > a.g ? p : a);
        const dx = modelStep(pts, best.x, box, log(FLOOR));
        // Go there (from where the knobs are now).
        const now = at();
        dx.forEach((x, j) => { const d = best.x[j] + x - now[j]; if (!fixed.has(j) && Math.abs(d) > 1e-3 && !out()) move(j, d); });
        const v = note(read()), g = log(v);
        if (g > best.g + 2 * noiseOf(v) / Math.max(v, FLOOR)) { bad = 0; box.forEach((x, j) => { if (Math.abs(dx[j]) > 0.8 * x) box[j] = Math.min(cap[j], x * 1.6); }); }
        else {
          box.forEach((x, j) => { box[j] = Math.max(8e-3, x * 0.6); });
          if (++bad > 6) {
            // Stuck: one knob at a time, three readings and a parabola each, then the model again.
            bad = 0;
            for (let j = 0; j < n && !out() && !holding(); j++) lineSearch(j, 0.03);
            box.forEach((x, j) => { box[j] = 0.04; });
          }
        }
      }
    }
    const noiseOf = f => Math.abs(f) * (lv.noise || 0) / Math.sqrt(10) + FLOOR;
    function search(f) {
      for (let span = 0.1; span <= 1.6 && f < 5 * FLOOR && !out(); span *= 2)
        for (let j = 0; j < n && f < 5 * FLOOR && !out(); j++) {
          move(j, span); f = read();
          if (f < 5 * FLOOR) { move(j, -2 * span); f = read(); }
          if (f < 5 * FLOOR) { move(j, span); f = read(); }
        }
      return f;
    }

    if (spec.mode === 'vector') playVector(); else playSignal();
    if (!done() && holding()) wait(cfg.hold + 1);
    return { solved: done(), moves: moves(), time: (b.state().tick - t0) * dt, probes, reads };
  }

  /* The quadratic model of the notebook around x0, in units of the box on each knob: returns the
     step (turns) to the model's top, kept inside the box. */
  function modelStep(pts, x0, box, floorG) {
    const n = x0.length, idx = [];
    for (let j = 0; j < n; j++) for (let k = j; k < n; k++) idx.push([j, k]);
    const P = 1 + n + idx.length, rows = [], rhs = [];
    const use = pts.filter(p => p.g > floorG + 1e-9).slice(-40);
    for (const p of use) {
      const z = p.x.map((x, j) => (x - x0[j]) / box[j]);
      if (Math.max(...z.map(Math.abs)) > 6) continue;
      rows.push([1, ...z, ...idx.map(([j, k]) => (j === k ? 0.5 : 1) * z[j] * z[k])]); rhs.push(p.g);
    }
    // Weak pseudo-readings: no cross terms, a gentle downward curvature, until the data say otherwise.
    // Scaled to the spread of the readings, so they only decide what the data leave open.
    const gs = use.map(p => p.g), spread = Math.max(1e-6, Math.max(...gs) - Math.min(...gs));
    const wC = (rows.length > 2 * P ? 1e-3 : 0.03) * spread;
    idx.forEach(([j, k], q) => { const r = new Array(P).fill(0); r[1 + n + q] = j === k ? 0.01 * spread : wC; rows.push(r); rhs.push(0); });
    const c = solve(rows, rhs, 1);
    if (!c) return new Array(n).fill(0);
    const g = c.slice(1, 1 + n), H = Array.from({ length: n }, () => new Array(n).fill(0));
    idx.forEach(([j, k], q) => { H[j][k] = H[k][j] = c[1 + n + q]; });
    // Make -H positive definite (shift), then the top: -H z = g.
    let mu = 0;
    for (let t = 0; t < 30; t++) {
      const A = H.map((r, j) => r.map((x, k) => -x + (j === k ? mu : 0)));
      if (posDef(A)) { const z = solve(A, g, 1); if (z) {
        const big = Math.max(1, ...z.map(Math.abs));
        return z.map((x, j) => x / big * box[j]);
      } }
      mu = mu ? mu * 3 : 1e-3 + Math.max(...H.map((r, j) => Math.abs(r[j])));
    }
    return g.map((x, j) => Math.sign(x) * box[j]);
  }
  function posDef(A) {
    const n = A.length, L = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let s = A[i][j];
      for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      if (i === j) { if (s <= 1e-12) return false; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j];
    }
    return true;
  }
  // Least squares J dx = r (normal equations with a little damping), scaled by k.
  function solve(J, r, k) {
    const m = J.length, n = J[0].length, A = Array.from({ length: n }, () => new Array(n).fill(0)), v = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) for (let q = 0; q < m; q++) A[i][j] += J[q][i] * J[q][j];
      for (let q = 0; q < m; q++) v[i] += J[q][i] * r[q];
    }
    const tr = A.reduce((a, row, i) => a + row[i], 0) / n || 1;
    for (let i = 0; i < n; i++) A[i][i] += 1e-6 * tr;
    // Gaussian elimination
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let i = c + 1; i < n; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
      if (!A[p][c]) return null;
      [A[c], A[p]] = [A[p], A[c]]; [v[c], v[p]] = [v[p], v[c]];
      for (let i = c + 1; i < n; i++) { const f = A[i][c] / A[c][c]; for (let j = c; j < n; j++) A[i][j] -= f * A[c][j]; v[i] -= f * v[c]; }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) { let s = v[i]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
    return x.every(Number.isFinite) ? x.map(z => z * k) : null;
  }
  // Broyden: correct the estimated slopes by what the last move actually did.
  function broyden(J, dx, dy) {
    const nn = dx.reduce((a, x) => a + x * x, 0);
    if (nn < 1e-10) return;
    for (let r = 0; r < J.length; r++) {
      const pred = J[r].reduce((a, x, j) => a + x * dx[j], 0), e = (dy[r] - pred) / nn;
      for (let j = 0; j < dx.length; j++) J[r][j] += e * dx[j];
    }
  }

  AT.observer = { play, SPEC, modelStep };
})(globalThis);
