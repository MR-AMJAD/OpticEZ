/* The 1000-point evaluation (review Part C). Everything here reads only what the session recorded
   (bench.state() and the level); nothing changes the physics. All weights and thresholds are in
   AT.scoring.config, so they can be recalibrated without touching the code.

   Scoring version 2. Results saved under version 1 (moves against par, 900 points) are kept
   apart and never mixed with these.

   Categories and what each one measures:
   accuracy     300  final normalized errors (RMS and worst, so one bad axis is not averaged away)
                     and, where the level has one, the optical performance relative to its best
   stability    200  the hold period: excursion of the worst error, margin to the tolerance edge,
                     and repeated drops out of tolerance. Uses the true optical state, not the noisy
                     meter, so detector noise costs nothing.
   procedure    150  events: full power before alignment (major), screw-end collisions, knocking an
                     aligned axis back out, adjusting blind with the beam blocked, turning a knob
                     again while its mount is still creeping (minor)
   efficiency   150  meaningful adjustments against par (a drag that reverses or runs past one turn
                     counts as more than one) and useful knob travel against total travel
   diagnostic   100  Assessment: the answers to the level's questions. Otherwise measured: the share
                     of adjustments that brought their own target (or the worst error) closer
   independence  50  graded help: concept 0, instrument reading 5, direction 15, knob instruction 25,
                     full solution 50. Guided mode shows the coach all the time, so it earns none.
   time          50  active time (paused time and the hold excluded) against the level's reference
   Par and the reference time come from the observation-based expert (par_table.js, observer.js). */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

  const config = {
    version: 2,
    weights: { accuracy: 300, stability: 200, procedure: 150, efficiency: 150, diagnostic: 100, independence: 50, time: 50 },
    accuracy: { rms: 0.5, worst: 0.5, power: 2, performanceShare: 0.25 },
    stability: { excursionScale: 0.5, marginScale: 0.5, excursionShare: 0.4, breakCost: 0.1, breakAfter: 1 },
    procedure: { major: 40, minor: 10, freeOvershoots: 2, freeCreepTurns: 3, limitCap: 3 },
    efficiency: { moveShare: 0.6, freeTurnsPerGesture: 1 },
    diagnostic: { productiveZero: 0.3, productiveFull: 0.8 },
    hints: { concept: 0, read: 5, direction: 15, knob: 25, solution: 50 },
    time: { base: 20, perMove: 8, zeroAt: 4 },
    stars: [500, 750, 900],
    threeStar: { worst: 0.5, stability: 0.8 },
    mastery: { total: 950, accuracy: 0.9, stability: 0.9, seeds: 3 },
    // Knob instructions beyond this many cap the attempt at one star.
    manyHints: 5
  };

  const HELP = ['concept', 'read', 'direction', 'knob', 'solution'];

  /* Build the evaluation. b: a bench (done). extra: { quiz: {right, asked} } in Assessment. */
  function evaluate(b, extra) {
    const st = b.state(), cfg = config, W = cfg.weights;
    if (!st.done) return null;
    extra = extra || {};
    const f = st.final, lost = [], faults = { major: [], minor: [] };
    const out = { version: cfg.version, parts: {}, max: Object.values(W).reduce((a, x) => a + x, 0), lost, faults };
    const put = (k, frac) => { out.parts[k] = Math.round(W[k] * clamp(frac)); return out.parts[k]; };

    // Accuracy
    const n = f.norm, rms = Math.sqrt(n.reduce((a, x) => a + x * x, 0) / n.length), worst = Math.max(...n);
    const A = cfg.accuracy, E = A.rms * rms + A.worst * worst;
    let acc = 1 - Math.pow(clamp(E), A.power), perfFrac = null;
    if (f.perf && f.perfBest !== undefined) {
      perfFrac = clamp((f.perf.value - f.perf.min) / Math.max(1e-12, f.perfBest - f.perf.min));
      acc = (1 - A.performanceShare) * acc + A.performanceShare * perfFrac;
    }
    put('accuracy', acc);
    out.accuracy = { rms, worst, perfFrac, perf: f.perf ? f.perf.value : null, perfBest: f.perfBest ?? null, frac: clamp(acc) };
    if (worst > 0.5) lost.push({ k: 'worst', worst, axis: n.indexOf(worst) });
    else if (E > 0.25) lost.push({ k: 'rms', rms });
    if (perfFrac !== null && perfFrac < 0.6) lost.push({ k: 'perf', perfFrac });

    // Stability
    const S = cfg.stability, h = st.holdStats;
    const mean = h.n ? h.sum / h.n : worst, peak = h.n ? h.peak : worst;
    const exc = clamp((peak - mean) / S.excursionScale), margin = clamp((1 - peak) / S.marginScale);
    const stab = S.excursionShare * (1 - exc) + (1 - S.excursionShare) * margin - S.breakCost * st.breaks;
    put('stability', stab);
    out.stability = { mean, peak, excursion: peak - mean, margin: 1 - peak, breaks: st.breaks, samples: h.n, frac: clamp(stab) };
    if (1 - peak < 0.25) lost.push({ k: 'edge', peak });
    if (peak - mean > 0.2) lost.push({ k: 'wobble', exc: peak - mean });
    if (st.breaks) lost.push({ k: 'breaks', n: st.breaks });

    // Procedure: event based. Repeating a diagnostic action earns nothing; mistakes cost.
    const P = cfg.procedure, G = st.gestures;
    if (st.earlyPower) faults.major.push({ k: 'earlyPower' });
    const limits = Math.min(P.limitCap, st.limitHits);
    for (let i = 0; i < limits; i++) faults.minor.push({ k: 'limit' });
    const overshoot = G.filter((g, i) => g.before <= 1 && after(G, i, worst) > 1).length;
    for (let i = P.freeOvershoots; i < overshoot; i++) faults.minor.push({ k: 'overshoot' });
    const blind = G.filter(g => g.blocked).length;
    if (blind) faults.minor.push({ k: 'blind', n: blind });
    const creep = G.filter(g => g.creeping).length;
    for (let i = P.freeCreepTurns; i < creep; i++) faults.minor.push({ k: 'creep' });
    put('procedure', 1 - (P.major * faults.major.length + P.minor * faults.minor.length) / W.procedure);
    out.procedure = { overshoot, blind, creep, limits: st.limitHits };

    // Efficiency
    // Par: the observation-based expert's (realistic), else the reference expert's plan.
    const Ef = cfg.efficiency, par = Math.max(1, b.parReal || b.par);
    const effMoves = G.reduce((a, g) => a + 1 + g.rev + Math.floor(g.size / Ef.freeTurnsPerGesture), 0);
    const total = G.reduce((a, g) => a + g.size, 0);
    const need = st.turns.reduce((a, x, i) => a + Math.abs(x - st.startTurns[i]), 0);
    const travel = total ? clamp(need / total) : 1;
    const mv = clamp(par / Math.max(1, effMoves));
    put('efficiency', Ef.moveShare * mv + (1 - Ef.moveShare) * travel);
    const reversals = G.reduce((a, g, i) => a + (G.slice(0, i).reverse().find(x => x.knob === g.knob)?.dir === -g.dir ? 1 : 0), 0);
    out.efficiency = { moves: st.moves, effMoves, par, refPar: b.par, travel: total, need, travelFrac: travel, reversals };
    if (mv < 0.7) lost.push({ k: 'moves', effMoves, par });
    if (travel < 0.5) lost.push({ k: 'travel', travel });

    // Diagnostic reasoning
    const D = cfg.diagnostic;
    if (extra.quiz && extra.quiz.asked) {
      put('diagnostic', extra.quiz.right / extra.quiz.asked);
      out.diagnostic = { source: 'quiz', right: extra.quiz.right, asked: extra.quiz.asked };
    } else {
      // Productive: the target this knob mainly sets got closer, or the worst error fell.
      const counted = G.map((g, i) => {
        const e = i + 1 < G.length ? G[i + 1].errs : n, t = g.target ?? 0;
        return e[t] < g.errs[t] || Math.max(...e) < g.before;
      });
      const p = counted.length ? counted.filter(Boolean).length / counted.length : 1;
      put('diagnostic', (p - D.productiveZero) / (D.productiveFull - D.productiveZero));
      out.diagnostic = { source: 'adjustments', productive: p, gestures: counted.length };
      if (p < 0.6) lost.push({ k: 'productive', p });
    }

    // Independence
    const H = cfg.hints, used = st.help;
    let ind;
    if (b.difficulty === 'guided') { ind = 0; lost.push({ k: 'guided' }); }
    else ind = 1 - HELP.reduce((a, k) => a + H[k] * (used[k] || 0), 0) / W.independence;
    put('independence', ind);
    out.independence = Object.assign({ guided: b.difficulty === 'guided' }, used);
    if (b.difficulty !== 'guided' && HELP.some(k => k !== 'concept' && used[k])) lost.push({ k: 'help', used });

    // Time
    /* Reference time: the larger of the observation-based expert's median and 20 s + 8 s per move
       of the reference plan (the observer does not stop to think, so its time alone is too short
       for a person). To be replaced by measured trainee times (play-test protocol). */
    const T = cfg.time, ref = b.cfg.score.refTime || Math.max(b.refTime || 0, T.base + T.perMove * Math.max(1, b.par)), active = f.active;
    put('time', active <= ref ? 1 : 1 - (active - ref) / ((T.zeroAt - 1) * ref));
    out.time = { active, elapsed: f.elapsed, ref, paused: f.paused };
    if (active > 1.5 * ref) lost.push({ k: 'slow', active, ref });

    out.total = Object.values(out.parts).reduce((a, x) => a + x, 0);

    // Stars, with the extra conditions for three, and caps for help and faults.
    const why = [];
    let stars = cfg.stars.filter(x => out.total >= x).length;
    if (stars === 3) {
      if (worst > cfg.threeStar.worst) why.push('worst');
      if (out.stability.frac < cfg.threeStar.stability) why.push('stability');
      if (st.limitHits) why.push('limit');
    }
    if (faults.major.length) why.push('major');
    // Direct help (which knob, which way, or how far) caps three stars; much of it caps at one.
    const direct = (used.knob || 0) + (used.direction || 0);
    if (direct) why.push(direct > cfg.manyHints ? 'manyHints' : 'knobHint');
    if (used.solution) why.push('solution');
    let cap = 3;
    if (why.length) cap = 2;
    if (why.includes('manyHints')) cap = 1;
    if (why.includes('solution')) cap = 0;
    stars = Math.min(stars, cap);
    out.stars = stars; out.capped = why;
    out.guided = b.difficulty === 'guided';
    // A mastery attempt; the badge needs this on enough different, first-seen seeds (the app counts).
    const M = cfg.mastery;
    out.masteryAttempt = out.total >= M.total && (b.difficulty === 'hard' || !!b.assessment) && !faults.major.length
      && !used.direction && !used.knob && !used.solution && out.accuracy.frac >= M.accuracy && out.stability.frac >= M.stability;
    out.next = nextStar(out, cfg);
    out.practice = practice(out);
    return out;
  }
  // Worst error after gesture i: at the start of the next gesture, or at the end.
  const after = (G, i, end) => i + 1 < G.length ? G[i + 1].before : end;

  // What the next star needs: points and the conditions that hold it back.
  function nextStar(o, cfg) {
    if (o.stars >= 3) return null;
    const want = cfg.stars[o.stars], points = Math.max(0, want - o.total);
    return { stars: o.stars + 1, points, blocks: o.capped };
  }
  // The weakest category, as a share of its weight, picks the suggested practice.
  function practice(o) {
    let best = null;
    for (const [k, v] of Object.entries(o.parts)) {
      const s = v / config.weights[k];
      if (k !== 'independence' && (!best || s < best.s)) best = { k, s };
    }
    return best && best.s < 0.85 ? best.k : null;
  }
  const starsFor = total => config.stars.filter(x => total >= x).length;

  AT.scoring = { config, evaluate, starsFor, HELP };
})(globalThis);
