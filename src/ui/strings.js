/* Every word on the screen, so other languages can be added next to `en`. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const mmText = (x, d = 2) => (x * 1000).toFixed(d);
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const knobs = { m1h: 'M1 horizontal', m1v: 'M1 vertical', m2h: 'M2 horizontal', m2v: 'M2 vertical',
    lx: 'Lens x', ly: 'Lens y', lh: 'Lens tilt, horizontal', lv: 'Lens tilt, vertical',
    sp: 'L2 spacing', l2x: 'L2 x', l2y: 'L2 y', l1z: 'L1 stage', l2z: 'L2 stage',
    oh: 'Objective tilt, horizontal', ov: 'Objective tilt, vertical', fz: 'Fiber focus',
    mh: 'Arm 2 mirror, horizontal', mv: 'Arm 2 mirror, vertical', arm: 'Arm 2 length',
    mbh: 'MB horizontal', mbv: 'MB vertical', bsh: 'BS2 horizontal', bsv: 'BS2 vertical',
    phx: 'Pinhole x', phy: 'Pinhole y', lz: 'Lens focus', rz: 'Lens rail',
    qwp: 'λ/4 plate rotation', hwp: 'λ/2 plate rotation', aomt: 'AOM rotation', cmh: 'Cat\'s eye mirror, horizontal', cmv: 'Cat\'s eye mirror, vertical', cz: 'Cat\'s eye rail' };
  // Power with its own unit, as an auto-ranging meter shows it.
  const deg = x => (x * 180 / Math.PI).toFixed(1);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  // Scoring words used in several texts (score.js categories, star tiers, help kinds, star caps).
  const B_TIER = ['completed practice, no star yet', 'basic alignment', 'competent alignment', 'excellent alignment'];
  const HELPN = { read: 'instrument hints', direction: 'direction hints', knob: 'knob instructions', solution: 'solution shown' };
  const B_PARTS = { accuracy: 'Final accuracy', stability: 'Stability in the hold', procedure: 'Procedure', efficiency: 'Movement efficiency',
    diagnostic: 'Diagnostic reasoning', independence: 'Independence', time: 'Time' };
  const B_CAPS = { worst: 'the worst error must be under 0.5 of its tolerance', stability: 'the hold must be steadier', limit: 'no screw-end hits',
    major: 'no major fault', knobHint: 'no hints that name a knob or direction', manyHints: 'more than 5 hints that name a knob or direction cap the attempt at one star',
    solution: 'the solution was shown, so the attempt earns no star' };

  AT.strings = {
    en: {
      app: 'OpticEZ', tagline: 'optical alignment made easier to learn',
      levelNames: { 1: 'Level 1: Two-pinhole beam walk', 2: 'Level 2: Height and levelling', 3: 'Level 3: Lens centring and tilt', 4: 'Level 4: Telescope collimation',
        5: 'Level 5: 4f relay', 6: 'Level 6: Objective aperture',
        7: 'Level 7: Fiber coupling', 8: 'Level 8: Michelson interferometer',
        9: 'Level 9: Mach-Zehnder', 10: 'Level 10: Spatial filter',
        11: 'Level 11: Fabry-Perot cavity', 12: 'Level 12: Waveplates and PBS', 13: 'Level 13: AOM double pass' },
      levelLabel: 'Level', difficulty: 'Difficulty', guided: 'Guided', bench: 'Bench', hard: 'Hard', assess: 'Exam',
      assessHelp: 'Exam (assessment): Hard bench, 20 s hold, no hints, beam shown only on the instruments, three questions at the end.',
      quiz: { pending: 'Held. Answer the questions; your score follows them.', title: 'Exam questions', count: (i, n) => `Question ${i} of ${n}`, right: 'Right.', wrong: 'Not quite.',
        next: 'Next question', finish: 'See the score' },
      difficultyHelp: 'Guided: ideal knobs with step-by-step hints. Bench: backlash and crosstalk, instruments only. Hard: the mounts also settle and drift, and the start is further off.',
      startLabel: 'Start', startHelp: 'Start number. The same number gives the same puzzle, so two people can compare scores.',
      movesPar: (m, p) => `${m} / par ${p}`,
      laserLabel: 'Laser', low: 'Low', full: 'Full',
      laserHelp: 'Align at low power (0.1 mW). Switching to full power (1 mW) before the beam is aligned costs 50 points.',
      block: 'Block', unblock: 'Unblock', blockHelp: 'Block or unblock the laser beam (key B).', hint: 'Hint', hintHelp: 'Shows the next step. Costs 50 points at Bench and Hard.',
      explain: 'Explain', explainHelp: 'Replay your attempt next to the expert, with notes and the physics.',
      restart: 'Restart', restartHelp: 'Play the same start again', newStart: 'New start',
      setup: 'Optics', setupHelp: 'Change the beam, the mirror mounts and the irises.',
      langName: 'English',
      progress: 'Progress', progressHelp: 'Your best stars on every level, sound, export for your instructor, language and keys (P).',
      banner: {
        title: 'Aligned!', stars: n => `${n} of 3 stars`,
        line: (s, moves, par, time) => `Score ${s.total} of ${s.max} · ${B_TIER[s.stars]}${s.guided ? ' (Guided)' : ''} · ${plural(moves, 'move', 'moves')}, par ${par} · ${clock(time)} active`,
        rule: 'Stars: 500 one, 750 two, 900 three (three also needs the worst error under half its tolerance, a steady hold, no screw-end hits, no major fault and no knob instructions). Guided stars are kept apart from independent ones.',
        parts: B_PARTS, tiers: B_TIER,
        detail: {
          accuracy: a => `RMS ${a.rms.toFixed(2)}, worst ${a.worst.toFixed(2)} of tolerance` + (a.perfFrac !== null ? ` · performance ${(100 * a.perf).toFixed(1)}% (${Math.round(100 * a.perfFrac)}% of the way from the pass mark to the best)` : ''),
          stability: x => x.samples ? `worst error ${x.mean.toFixed(2)} on average, peak ${x.peak.toFixed(2)}` + (x.breaks ? ` · dropped out ${plural(x.breaks, 'time', 'times')}` : '') : 'no hold samples',
          procedure: (x, f) => f.major.length + f.minor.length ? `${plural(f.major.length, 'major fault', 'major faults')}, ${plural(f.minor.length, 'minor', 'minor')}` : 'no faults',
          efficiency: x => `${x.effMoves} counted adjustments (par ${x.par}, from simulated players only) · ${x.travel.toFixed(2)} turns of knob travel, ${Math.max(0, x.travel - x.need).toFixed(2)} more than needed · ${plural(x.reversals, 'reversal', 'reversals')}`,
          diagnostic: x => x.source === 'quiz' ? `${x.right} of ${x.asked} questions right` : `measured: ${Math.round(100 * x.productive)}% of adjustments brought their target closer (questions are in the Exam)`,
          independence: x => x.guided ? 'Guided shows the coach all the time' : ['read', 'direction', 'knob', 'solution'].filter(k => x[k]).map(k => `${x[k]} ${HELPN[k]}`).join(', ') || 'no help asked',
          time: x => `${clock(x.active)} active against ${clock(x.ref)}` + (x.paused >= 1 ? ` (${clock(x.paused)} paused, not counted)` : '')
        },
        lost: {
          worst: x => `One target ended at ${x.worst.toFixed(2)} of its tolerance: bring the worst axis well inside, not just in.`,
          rms: x => `The targets ended in, but not well centred (RMS ${x.rms.toFixed(2)} of tolerance).`,
          perf: () => 'The optical performance is only just above the pass mark: there is more to gain.',
          edge: x => `During the hold the worst error came within ${Math.round(100 * (1 - x.peak))}% of the edge.`,
          wobble: () => 'The alignment moved during the hold: let the mounts settle before letting go.',
          breaks: x => `The alignment dropped out of tolerance ${plural(x.n, 'time', 'times')} while holding.`,
          moves: x => `${x.effMoves} counted adjustments against par ${x.par}: plan each turn from what the instruments show.`,
          travel: () => 'Much of the knob travel was undone again: take smaller steps near the optimum.',
          productive: () => 'Many adjustments did not bring their target closer: check which knob moves which reading first.',
          guided: () => 'Guided mode earns no independence points.',
          help: () => 'Hints that tell you which knob to turn cost independence.',
          slow: () => 'Slower than the reference time (time has only a small weight).'
        },
        faults: { earlyPower: 'Full laser power before the beam was aligned (major)', limit: 'A knob ran to the end of its screw',
          overshoot: 'An aligned axis was knocked back out of tolerance', blind: 'Knobs turned while the beam was blocked',
          creep: 'A knob turned again while its mount was still creeping' },
        caps: B_CAPS,
        nextStar: n => n ? (n.points ? `Next star: ${n.points} more points` : 'Next star: the points are there') + (n.blocks.length ? `; also ${n.blocks.map(k => B_CAPS[k]).join('; ')}.` : '.') : 'Top rating.',
        practice: { accuracy: 'Practise: finish with the fine step (1/100 or Shift for 1/1000) until every reading is well inside.',
          stability: 'Practise: after the last turn, wait and watch the readings before the hold starts.',
          procedure: 'Practise: start on Low power, keep the beam unblocked while turning, and stop turning near the screw ends.',
          efficiency: 'Practise: decide the direction from the instrument before turning, then turn once.',
          diagnostic: 'Practise: use Explain to see which knob moves which target.', time: 'Practise: the same start again (Play again).' },
        history: list => `This level and difficulty: ${list.join(', ')}`,
        faultsTitle: 'Faults:',
        saveFailed: 'This result could not be saved: the browser storage is unavailable or full.',
        mastery: 'Mastery attempt: counts towards the badge on a new start.',
        next: 'Next level', again: 'Play again', explain: 'Explain', progress: 'Progress', close: 'Close'
      },
      prog: {
        title: 'Your progress', close: 'Close',
        intro: 'Best stars for each level and difficulty, kept in this browser only. Choose a cell to play it with a new start.',
        level: 'Level', none: 'not yet', stars: n => `${n} of 3 stars`, best: s => `best ${s}`,
        mastery: 'Mastery', masteryHelp: 'Scored 950 or more on Hard (or in the Exam), with no direct hints and no major fault, on three different starts played for the first time.',
        masteryPart: (n, of) => `mastery ${n} of ${of}`,
        legacy: n => `${plural(n, 'result', 'results')} from the older scoring kept, not counted`,
        who: 'Trainee', allTrainees: 'Everyone', anonymous: 'Anonymous', legacyName: '(before profiles)', lvAll: 'All levels', dfAll: 'All',
        lv: 'Level', df: 'Difficulty', from: 'From', examOnly: 'Exams only', report: 'Instructor report',
        repTitle: 'OpticEZ instructor report', print: 'Print', close: 'Close',
        repIntro: (n, who, date) => `${plural(n, 'attempt', 'attempts')} · ${who} · made ${date}. Scores are version 2 (1000 points); older attempts are listed apart.`,
        repHead: ['Level', 'Difficulty', 'Attempts', 'Independent', 'Assisted', 'Best', 'Stars', 'Accuracy', 'Stability', 'Efficiency', 'First → last', 'Mastery'],
        repFaults: 'Most common mistakes', repNext: 'Recommended next exercises', repNone: 'None recorded.', repLegacy: n => `${plural(n, 'older attempt', 'older attempts')} (version 1 scoring) not included.`,
        repNextItem: (lv, k) => `${lv}: ${k}`,
        total: (n, of, done, cells) => `${n} of ${of} stars · ${done} of ${cells} finished`,
        exportTitle: 'For your instructor', name: 'Trainee on this browser (saved with each new attempt; blank for anonymous)',
        export: 'Export CSV', exportHelp: 'Saves a CSV file (opens in Excel) with every finished attempt: date, level, difficulty, start number, optics, score, moves, par, stars and time.',
        nothing: 'Nothing to export yet: finish a level first.', saved: n => `Saved ${plural(n, 'result', 'results')}.`,
        settingsTitle: 'Settings', sound: 'Sound when the beam is aligned and when a knob hits its end', beam: 'Draw the beam path (a teaching aid: real beams are not visible in air; never shown in the Exam)', language: 'Language',
        languageNote: 'Switch languages without restarting. Preview languages still contain some English.',
        keysTitle: 'Keyboard',
        keys: [['1 to 5', 'pick a knob'], ['← →', 'turn 1/100'], ['↑ ↓', 'turn 1/8'], ['Shift ← →', 'turn 1/1000'],
          ['C', 'card in or out'], ['B', 'block or unblock the beam'], ['L', 'laser low or full'], ['H', 'hint'],
          ['E', 'explain'], ['O', 'optics'], ['V', '3D or top view'], ['R', 'restart this start'], ['N', 'new start'],
          ['P', 'this page'], ['Esc', 'close a window'], ['Tab', 'move between buttons; Enter or Space presses']]
      },
      csv: ['name', 'date', 'level', 'level name', 'difficulty', 'start', 'score', 'max', 'moves', 'par', 'stars', 'time (s)', 'optics',
        'scoring version', 'accuracy', 'stability', 'procedure', 'efficiency', 'diagnostic', 'independence', 'time points',
        'worst error', 'hints', 'faults', 'mastery attempt', 'exam', 'exam questions right', 'app version', 'physics version',
        'counted adjustments', 'knob travel (turns)', 'excess travel (turns)', 'reversals'],
      opt: {
        title: 'Optics on the bench', close: 'Close', apply: 'Apply and restart', defaults: 'Defaults',
        note: 'Applying starts this start number again with the new optics. Scores are kept per setting.',
        beam: 'Beam diameter at the laser (1/e²)', lambda: 'Wavelength', mount: 'Mirror mounts', hole: 'Iris hole diameter',
        lensF: 'Lens focal length', teleF2: 'Telescope: L1 50 mm and L2', lensSize: 'Lens diameter',
        relay: 'Relay lenses', objective: 'Objective', expand: 'Beam expander before the mirrors',
        relayText: x => { const [a, b] = x.split('/'); return `f₁ ${a} mm, f₂ ${b} mm (${+(b / a).toFixed(1)}×)`; },
        objText: (x, o) => `${x}, f ${+(o.f * 1000).toFixed(1)} mm, NA ${o.NA}`,
        expandText: (x, d) => `${x}× (beam ${+(d * 1000).toFixed(1)} mm)`,
        coupler: 'Fiber coupling lens', source: 'Michelson source',
        couplerText: (f, beam, lambda) => {
          // The exact best coupling on the Level 7 bench with this lens, beam and fiber (hard.js).
          const g = AT.levels[7].geometry, sLens = g.laserToM1 + g.D + AT.levels[7].fiber.at, wf = AT.fibers[Math.round(lambda * 1e9)];
          const F = AT.optics.fiberOptics(lambda, beam / 2, sLens, f, wf), ws = F.at(F.zStar).w;
          return `f ${+(f * 1000).toFixed(1)} mm (spot ${(2 * ws * 1e6).toFixed(1)} µm, fiber mode ${(2 * wf * 1e6).toFixed(1)} µm: up to ${Math.round(F.best * 100)}%)`;
        },
        split: 'Beam splitters (reflected : transmitted)', pinhole: 'Pinhole diameter', filterF: 'Focusing lens',
        splitText: r => `${Math.round(r * 100)} : ${Math.round((1 - r) * 100)} (best contrast ${Math.round(2 * r * (1 - r) / (r * r + (1 - r) * (1 - r)) * 100)}%)`,
        pinholeText: (d, o) => {
          const w0 = o.lambda * o.filterF / (Math.PI * o.beam / 2), ratio = d / (2 * w0);
          return `${Math.round(d * 1e6)} µm (${ratio.toFixed(1)} × the ${(2 * w0 * 1e6).toFixed(1)} µm spot${ratio < 1.2 ? ': clips the beam, rings' : ratio > 2.5 ? ': lets ripples through' : ''})`;
        },
        mmLens: 'Mode-matching lens', finesse: 'Cavity finesse', input: 'Light into the plates', extinction: 'Splitter extinction',
        rf: 'AOM centre frequency', catF: 'Cat\'s eye lens',
        mmLensText: (f, o) => {
          // The exact best TEM00 share on the Level 11 bench with this lens and beam (more.js).
          const b = AT.createBench({ level: 11, difficulty: 'guided', seed: 1, optics: Object.assign({}, o, { mmLens: f }) }), I = b.info;
          return `f ${Math.round(f * 1000)} mm (waist ${(I.ws * 1e6).toFixed(0)} µm for the cavity's ${(I.w0 * 1e6).toFixed(0)} µm: at best ${Math.round(I.M * 100)}% in TEM00)`;
        },
        inputText: { fiber: 'From a fiber: elliptical', linear: 'From a laser: linear' },
        sourceText: { auto: 'By difficulty: HeNe, short coherence on Hard', hene: 'HeNe laser (coherence about 20 cm)', short: 'Short coherence, 20 nm wide (about 10 µm)' },
        mm: x => `${+(x * 1000).toFixed(1)} mm`,
        colour: { 405: 'violet', 532: 'green', 633: 'red' }, nm: (x, c) => `${Math.round(x * 1e9)} nm (${c})`,
        mounts: { '1in': '1 inch', '2in': '2 inch' },
        tooSmall: 'smaller than the beam',
        facts: f => `One turn tilts each mirror ${f.perTurn} mrad. The screws reach ±${f.range} mrad, so ${f.mount === '2in'
          ? 'a 2-inch mount is twice as fine per turn but has half the range of a 1-inch one: a start far off can run a screw to its end.'
          : 'there is room for most starts; a 2-inch mount would be twice as fine and have half the range.'} At the far end the beam is ${f.far} mm across.`,
        holeNote: f => `Holes smaller than the beam (${f.far} mm across at the far end) are not offered yet: light through them spreads by diffraction, which needs a slower model that comes later.`
      },
      benchTitle: 'Bench diagram', bench3d: 'Bench', view3d: '3D bench', viewTop: 'Diagram', resetView: 'Reset',
      help3d: 'Drag to look around, scroll or pinch to zoom, right-drag to pan. Drag a black adjuster knob sideways to turn it; Shift turns ten times finer.',
      no3d: 'The 3D view needs WebGL, which this browser has turned off, so the top view is shown.',
      irisTitle: { 1: 'Irises, looking along the beam', 2: 'Iris on the rail, looking along the beam', 3: 'Instruments', 4: 'Instruments', 5: 'Instruments', 6: 'Instruments', 7: 'Instruments', 8: 'Instruments', 9: 'Instruments', 10: 'Instruments', 11: 'Instruments', 12: 'Instruments', 13: 'Instruments' },
      irisNames: { 1: ['Iris 1 (near)', 'Iris 2 (far)'], 2: ['Iris'], 3: ['Back-reflection iris', 'Beam camera'], 4: ['Shear plate screen', 'Beam camera'],
        5: ['Pupil camera', 'Shear plate screen'], 6: ['Back aperture camera', 'Focal spot camera'],
        7: ['Cap on the coupling lens', 'Card at the fiber end'], 8: ['Interference camera', 'Far card, 1 m away'],
        9: ['Camera 10 cm after BS2', 'Far card, 1 m after BS2'], 10: ['Input camera', 'Output camera'],
        11: ['Cavity scan', 'Mode camera'], 12: ['Polarimeter', 'Splitter port meters'],
        13: ['Orders after one pass', 'Output camera, RF swept'] },
      scope: { axis: (u, short) => short ? `Scan (${u})` : `Cavity scan as frequency (${u})`, fsr: '1 FSR', y: 'Transmission', yShort: 'T' },
      polar: { axis: '0° = splitter axis', through: 'Transmitted port', rejected: 'Rejected port, log', sum: 'Both ports', before: 'Into the λ/4 plate', after: 'Here, after λ/2', leak: 'splitter leak' },
      scopeRead: (p, best) => `${(p * 100).toFixed(1)}% of the light in the TEM00 peak (${Math.round(p / best * 100)}% of the ${(best * 100).toFixed(1)}% these optics allow)`,
      modeRead: (n, p) => n ? `Tallest peak: mode order ${n} (${(p * 100).toFixed(1)}%)` : `Tallest peak: TEM00 (${(p * 100).toFixed(1)}%)`,
      // Two planes: between the plates (after λ/4, not drawn) and the polarimeter's own (after λ/2).
      ellipseRead: (chi, psi) => `Between the plates (after λ/4): ellipticity ${deg(chi)}°. At the polarimeter (after λ/2): major axis ${deg(psi)}° from the splitter axis`,
      // Normalised Stokes parameters at the polarimeter, after both plates (Guided, and Explain). S3 > 0 turns counterclockwise as drawn.
      stokesRead: e => { const n = x => (x < 0 ? '\u2212' : '+') + Math.abs(x).toFixed(2); return `Stokes there S\u2081 ${n(Math.cos(2 * e.chi) * Math.cos(2 * e.psi))}, S\u2082 ${n(Math.cos(2 * e.chi) * Math.sin(2 * e.psi))}, S\u2083 ${n(Math.sin(2 * e.chi))}`; },
      braggRead: e => `${(e * 100).toFixed(1)}% in the first order`,
      walkRead: (y, s) => `Output ${(y * 1000).toFixed(3)} mm off centre; walks ${(s * 1000).toFixed(3)} mm across the sweep`,
      powerCavity: 'Transmitted, locked on TEM00', powerPort: 'Power in the transmitted port', powerDouble: 'Double-pass output power',
      mzRead: (d, n) => `Beams ${(d * 1000).toFixed(3)} mm apart here; ${n.toFixed(1)} fringes across the beam`,
      filterRead: t => `${(t * 100).toFixed(1)}% through the pinhole`,
      powerPinhole: 'Power after the pinhole',
      targetRead: (u, v) => `Beam ${Math.abs(u * 1000).toFixed(2)} mm ${u < 0 ? 'left' : 'right'}, ${Math.abs(v * 1000).toFixed(2)} mm ${v < 0 ? 'down' : 'up'} of the cross`,
      fiberDark: 'No light comes out of the fiber yet. Watch the meter: it reads down to nanowatts.',
      fringeRead: (n, V) => `${n.toFixed(1)} fringes across the beam; contrast ${Math.round(V * 100)}%`,
      spotsRead: d => `Spots ${(d * 1000).toFixed(2)} mm apart`,
      powerFiber: 'Power out of the fiber',
      galvoNow: 'galvo angle now',
      pupilRead: (walk, tol) => `Spot walks ${mmText(walk, 3)} mm over the scan (goal: under ${mmText(tol)} mm)`,
      apertureRead: (u, v, T) => `Beam centre ${Math.abs(u * 1000).toFixed(2)} mm ${u < 0 ? 'left' : 'right'}, ${Math.abs(v * 1000).toFixed(2)} mm ${v < 0 ? 'down' : 'up'} of the aperture centre; ${Math.round(T * 100)}% passes`,
      focusRead: (F, coma) => `Peak ${Math.round(F.peak * 100)}% of the ideal focus; spot centre ${(F.x * 1e6).toFixed(2)}, ${(F.y * 1e6).toFixed(2)} µm` + (coma === null ? '' : `; coma ${coma.toFixed(3)} λ RMS (goal under ${(1 / 14).toFixed(3)})`),
      focusAt: dz => `Focus ${dz >= 0 ? '+' : '−'}${Math.abs(dz * 1e6).toFixed(1)} µm`,
      satRead: 'Saturated: part of the picture is beyond the camera\u2019s range, so it is not to scale; switch the laser to Low.',
      altSaturated: '; saturated, part of the picture is beyond its range',
      /* The pictures in words (screen readers): what a person sees, rounded as it can be read off. */
      alt: (b, extra, one, P) => {
        const step = (x, d) => Math.round(x / d) * d, dark = !(b.power > 1e-3 * P) && b.kind !== 'fiberOut' || !b.power;
        const place = (u, v) => {
          const x = step(u * 1000, 0.25), y = step(v * 1000, 0.25);
          return !x && !y ? 'at the centre' : [x ? `${Math.abs(x)} mm ${x < 0 ? 'left' : 'right'}` : '', y ? `${Math.abs(y)} mm ${y < 0 ? 'below' : 'above'}` : ''].filter(Boolean).join(' and ') + ' of centre';
        };
        const pc = x => `${step(x * 100, 5)}%`, turnOf = a => step(a * 180 / Math.PI, 5);
        if (dark) return 'dark, no light';
        if (one) return b.kind === 'twoSpots' ? 'one spot, from one arm only' : 'one smooth beam from one arm, no fringes';
        switch (b.kind) {
          case 'back': return `reflected spot ${place(b.u, b.v)}`;
          case 'shear': { const a = turnOf(-Math.atan(b.tan)); return a ? `straight fringes, turned about ${Math.abs(a)}° ${a < 0 ? 'clockwise' : 'counterclockwise'} from the reference line` : 'straight fringes along the reference line'; }
          case 'pupil': { const s = step(2 * Math.abs(b.sweep) * 1000, 0.1); return s ? `the spot sweeps over about ${s.toFixed(1)} mm` : 'the spot stands still during the scan'; }
          case 'focus': { const c = Math.hypot(...b.coma); return `focal spot, peak about ${pc(extra && extra.peak || 0)} of the ideal${c > 0.05 ? `, with a tail towards the ${Math.abs(b.coma[0]) > Math.abs(b.coma[1]) ? (b.coma[0] > 0 ? 'right' : 'left') : (b.coma[1] > 0 ? 'top' : 'bottom')}` : ', round'}`; }
          case 'fiberOut': return b.power > 0.5 * P ? 'bright round spot' : b.power > 0.05 * P ? 'round spot' : b.power > 1e-3 * P ? 'faint round spot' : 'nearly dark';
          case 'fringes': { const n = Math.hypot(...b.N), hi = b.V > 0.7 ? 'clear' : b.V > 0.2 ? 'weak' : 'hardly any'; return n < 0.5 ? `one broad fringe, ${hi} contrast` : `about ${n < 5 ? n.toFixed(0) : step(n, 5)} straight fringes, ${hi} contrast`; }
          case 'mzScreen': { const d = step(Math.hypot(...b.shift) * 1000, 0.1); return d ? `two beams about ${d.toFixed(1)} mm apart, with fringes where they overlap` : 'two beams on top of each other, with fringes'; }
          case 'twoSpots': {
            if (b.eta !== undefined) return `two spots, straight-through ${pc(1 - b.eta)} and first order ${pc(b.eta)} of the light`;
            const [p, q] = b.spots, d = step(Math.hypot(p[0] - q[0], p[1] - q[1]) * 1000, 0.25), m = place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
            return (d ? `two spots about ${d} mm apart` : 'the two spots lie on each other') + (b.ring ? `, ${m}` : '');
          }
          case 'scope': return 'peaks: ' + b.orders.map((p, n) => [n, p]).filter(x => x[1] > 0.04).map(([n, p]) => `${n ? 'order ' + n : 'TEM00'} ${pc(p)}`).join(', ');
          case 'cavityMode': return extra ? `mode pattern of order ${extra}` : 'one round spot, the TEM00 mode';
          case 'ellipse': { const c = Math.abs(b.after.chi) * 180 / Math.PI; return `${c < 2 ? 'a line' : c < 35 ? 'an ellipse' : 'nearly a circle'} at about ${turnOf(b.after.psi)}° to the splitter axis; λ/4 plate at ${turnOf(b.qwp)}°, λ/2 plate at ${turnOf(b.hwp)}°`; }
          case 'ports': return `transmitted ${(b.T / b.power * 100).toFixed(1)}%, rejected ${(b.R / b.power * 100).toFixed(3)}%`;
          case 'dirty': return 'beam with ripples and streaks';
          case 'filtered': return `beam after the pinhole, about ${pc(b.T)} of the light`;
          default: return `spot ${place(b.u, b.v)}`;
        }
      },
      focusLabel: 'Move the focus along the axis',
      cam: {
        centroid: (u, v) => `Centroid ${Math.abs(u * 1000).toFixed(3)} mm ${u < 0 ? 'left' : 'right'}, ${Math.abs(v * 1000).toFixed(3)} mm ${v < 0 ? 'down' : 'up'} of the reference`,
        width: w => `, beam ${(w * 1000).toFixed(2)} mm across`,
        dark: 'No light on the camera',
        ref: 'reference', saturated: 'saturated'
      },
      shearRead: a => `Fringes ${Math.abs(a).toFixed(1)}° ${a < 0 ? 'clockwise' : 'counterclockwise'} from the line`,
      backRead: (u, v) => `Back-reflection ${Math.abs(u * 1000).toFixed(2)} mm ${u < 0 ? 'left' : 'right'}, ${Math.abs(v * 1000).toFixed(2)} mm ${v < 0 ? 'down' : 'up'} of the hole`,
      shearLine: 'reference line',
      rail: {
        title: 'Iris position on the rail', near: 'Near end', far: 'Far end',
        at: x => `${Math.round(x * 1000)} mm from M2`, label: 'Iris position along the rail',
        note: 'The hole is at the target height. Check the beam with the iris at both ends of the rail.'
      },
      closer: 'Zoom in', wider: 'Zoom out', ticks: { fine: '0.1 mm ticks', coarse: '1 mm ticks' },
      cardTitle: 'Card', cardIn: 'Put card in', cardOut: 'Take card out', cardPos: 'Card position along the beam',
      cardStored: 'Drag the card into the beam to see the spot there.',
      cardBlocks: 'The card stops the beam, so everything after it is dark.',
      cardOneArm: 'The card stops one arm; the light of the other arm still reaches the instruments.',
      cardAfter: 'The card is behind the last instrument, so every instrument still gets its light.',
      oneBeam: 'Light from one arm only, so no fringes', oneSpot: 'One spot: light from one arm only',
      between: (a, b) => `Between ${a} and ${b}.`, after: a => `After ${a}.`,
      partsLong: { laser: 'the laser', m1: 'mirror 1', m2: 'mirror 2', iris: ['iris 1', 'iris 2'], rail: 'the iris', meter: 'the meter', end: 'the end of the rail',
        lens: ['the lens'], tele: ['lens 1', 'lens 2'], camera: 'the camera', shear: 'the shear plate', back: 'the iris',
        galvo: 'the galvo', objective: 'the objective', focus: 'the focus', coupler: 'the coupling lens', fiber: 'the fiber',
        bs: 'the beam splitter', arm1: 'the arm 1 mirror', bs1: 'the first beam splitter', ma: 'mirror MA',
        flens: 'the focusing lens', pinhole: 'the pinhole', collimator: 'the collimating lens',
        mmLens: 'the mode-matching lens', cavity: 'the cavity', cavityIn: 'the cavity\'s first mirror', cavityOut: 'the cavity\'s second mirror', qwp: 'the quarter-wave plate', hwp: 'the half-wave plate', pbs: 'the polarising splitter',
        aom: 'the AOM', catEye: 'the cat\'s eye' },
      parts: { laser: 'Laser', m1: 'M1', m2: 'M2', iris: ['Iris 1', 'Iris 2'], rail: 'Iris', meter: 'Meter', card: 'Card',
        lens: ['Lens'], tele: ['L1', 'L2'], camera: 'Camera', shear: 'Shear plate', back: 'Iris',
        galvo: 'Galvo', objective: 'Objective', coupler: 'Coupler', bs: 'Beam splitter', arm1: 'Arm 1', arm2: 'Arm 2 (stage)', screen: 'Camera',
        bs1: 'BS1', bs2: 'BS2', ma: 'MA', mb: 'MB', nearCard: 'Camera', flens: 'Lens', pinhole: 'Pinhole', collimator: 'Collimator',
        mmLens: 'Mode-matching lens', cavity: 'Cavity', photodiode: 'Photodiode', pbs: 'PBS', rejected: 'Rejected port', aom: 'AOM', catEye: 'Cat\'s eye', output: 'Output', qwp: 'λ/4', hwp: 'λ/2' },
      powerTitle: 'Power after iris 2', knobs,
      steps: { coarse: '1/8', fine: '1/100', touch: '1/1000' },
      cw: 'clockwise', ccw: 'counterclockwise', turnBy: (knob, step, dir) => `${knob}: ${step} turn ${dir}`,
      turns: x => `${x < 0 ? '−' : '+'}${Math.abs(x).toFixed(3)} turns`,
      limit: 'End of the screw',
      keys: 'Drag a knob round, or use keys: 1 to 5 pick a knob, ← → 1/100 turn, ↑ ↓ 1/8, Shift ← → 1/1000. C card, B block. P shows all keys.',
      off: (u, v) => `${Math.abs(u).toFixed(2)} mm ${u < 0 ? 'left' : 'right'}, ${Math.abs(v).toFixed(2)} mm ${v < 0 ? 'down' : 'up'}`,
      noLight: 'Too little light to read',
      goal: {
        1: 'Centre the beam on both irises to within 0.1 mm (the small ring when zoomed in), then leave the knobs alone for 10 seconds.',
        2: 'Bring the beam to the height of the iris hole at both ends of the rail, within 0.2 mm up or down and 0.5 mm sideways (the box when zoomed in), then leave the knobs alone for 10 seconds.',
        3: 'The lens must not steer the beam. Centre it until the camera spot is within 0.1 mm of the reference (where the beam landed before the lens went in), and tilt it until its back-reflection is centred on the iris hole within 0.3 mm. Then leave the knobs alone for 10 seconds.',
        4: 'Set the spacing of L2 until the shear plate fringes run within 2° of the reference line (collimated), and centre L2 until the camera spot is within 0.1 mm of the reference. Then leave the knobs alone for 10 seconds.',
        5: 'Image the galvo onto the objective pupil: move the two lens stages until the spot stays still on the pupil camera while the galvo scans (walk under 2% of the pupil), with the shear plate fringes within 2° of the line (collimated). Then leave the knobs alone for 10 seconds.',
        9: 'Lay arm B on top of arm A: within 0.05 mm on the camera 10 cm after BS2 (use MB) and 0.3 mm on the card 1 m away (use BS2), a beam walk like Level 1. Hold for 10 seconds.',
        11: 'Match the beam to the cavity: walk it onto the axis with M1 and M2 together, then slide the lens rail, until TEM00 holds 90% of the most these optics allow. Hold for 10 s.',
        12: 'Make the light pass the polarising splitter: turn the λ/4 plate until the light is linear, then the λ/2 plate to put it on the transmission axis. Done when the ellipticity and the line\u2019s angle are each within 1.8° (an error that size alone would send 0.1% of the light across the axis), the plates together send at most 0.3% across it, and you hold for 10 s. The rejected port also gets the splitter\u2019s own leak, which no alignment removes.',
        13: 'Set up the double pass: rotate the AOM for the most first-order light, tilt the cat\'s eye mirror to bring the output into the circle, and move the cat\'s eye rail until the output stops walking as the RF is swept. Hold for 10 s.',
        10: 'Clean up the beam: centre the pinhole on the focused spot and focus the lens onto it, with separate centring and focus tolerances each set at 95% of peak power. Combined transmission must reach at least 90% of peak. Centre first while out of focus, then close in. Hold for 10 seconds.',
        7: 'Couple the beam into the single-mode fiber: at least 90% of the best this lens and beam can give. Walk the beam with M1 and M2 while you watch the meter, then set the fiber focus. Then leave the knobs alone for 10 seconds.',
        8: 'Tilt the arm 2 mirror until less than half a fringe is left across the beam, and set the arm 2 length to the contrast peak (within 90% of the best contrast). With the short-coherence source, fringes only show within a few micrometres: search slowly. Then leave the knobs alone for 10 seconds.',
        6: 'Centre the beam on the back aperture to within 0.1 mm with M2, and tilt the objective until the coma is under λ/14 RMS: the focal spot is round and moves straight up and down the axis as you move the focus. Then leave the knobs alone for 10 seconds.'
      },
      lost: 'The meter reads nothing until light passes both irises. If a spot is missing, follow the beam with the card.',
      lostBy: {
        7: 'Almost no light reaches the fiber yet. Leave the focus alone until the meter shows something: find the light with small M2 steps first (the 1/1000 step), then walk with M1.',
        10: 'Little light passes the pinhole yet. Centre the pinhole on the spot first, with the lens a little out of focus, then bring the focus in.',
        11: 'Little light reaches the photodiode yet. Steer onto the cavity axis with M2 and M1 first; the lens rail comes last.'
      },
      lostRail: 'If the spot is missing, follow the beam with the card.',
      notYet: 'Ten seconds passed and the beam is not yet inside the target at both points. Zoom in and compare the spot with the target mark.',
      atEnd: name => `${name} is at the end of its screw and cannot go further this way. Turn it back: the aligned setting is always within reach, and each move that hits the end costs 20 points.`,
      holding: left => `Inside the target. Hands off: ${left} s to go.`,
      /* Why an aligned bench does not count yet (engine: bench.validity, review item A1). The hold
         timer restarts whenever one of these is true. */
      why: {
        blocked: 'The beam block is in: no light reaches the instruments. Take it out; the 10 s hold starts again then.',
        card: 'The card is in the beam before the last instrument, so light that the level needs is missing. Take the card out (or move it past the instrument); the 10 s hold starts again then.',
        light: 'Too little light reaches the last instrument: something clips the beam. Follow it with the card.',
        performance: 'The targets are inside, but the optical result is not good enough yet. Keep improving it.',
        settling: 'The mount is still settling after the last turn. Wait a moment.',
        numeric: 'The simulation reached an invalid state. Press Restart.'
      },
      whyPerf: {
        meter: 'Less than 90% of the best power reaches the meter.',
        coupling: 'The coupling is below 90% of the best these optics allow.',
        pinhole: 'Less than 90% of the best power passes the pinhole.',
        tem00: 'Less than 90% of the achievable TEM00 power.',
        rejected: 'The plates still send more than 0.3% of the light across the splitter axis (the splitter\u2019s own leak is not counted).',
        doublePass: 'The double-pass power is below 80% of the best.'
      },
      outMm: (name, d) => `${name} is ${(d * 1000).toFixed(2)} mm off`,
      outTol: (name, x) => `${name} is ${x.toFixed(1)} times its tolerance`,
      notYetAt: list => `Not finished: ${list.join(' and ')}. The target is the small ring when zoomed in.`,
      // First hint press (Bench, Hard): what to look at, without naming a knob or a direction.
      hintRead: {
        1: 'Zoom in on each iris: the beam centre is inside the half-power outline. Fix iris 1 first, then iris 2, and repeat.',
        2: 'Slide the rail iris to the near end and then the far end: equal height at both means level and at the right height.',
        3: 'The camera spot shows decentre; the back-reflection on the iris card shows tilt. Centre first, then square the lens.',
        4: 'Shear-plate fringes along the line mean collimated; the camera shows pointing. Spacing first, then the lens across.',
        5: 'Watch the pupil camera during the scan (the streak) and the shear plate (collimation).',
        6: 'The back-aperture camera shows where the beam enters; the focus spot shows its angle (coma tail).',
        7: 'Only the meter sees the fiber: make small steps, keep what raises it, and walk the two mirrors together.',
        8: 'Count the fringes across the beam (tilt) and watch the contrast (arm length).',
        9: 'Compare the two spots on the near camera and on the far card: both must overlap.',
        10: 'The meter after the pinhole is the guide: centre the hole on the focus, then refine the focus.',
        11: 'Odd mode orders on the scan mean misalignment; even orders mean waist mismatch (the lens on the rail).',
        12: 'Watch the rejected-port meter: the quarter-wave plate makes the light linear, the half-wave plate turns it.',
        13: 'Sweep the RF and watch the two spots at the ends of the sweep and the double-pass power.'
      },
      // Explain, after the attempt (review D5, D6).
      more: {
        observer: (par, time, ref) => `An expert who uses only the instruments (no hidden values) needs about ${par} adjustments and ${clock(time)} of active time here; the hidden-state reference plan needs ${ref}.`,
        firstMistake: (n, k) => `First major mistake: move ${n}, ${k}.`,
        mistakes: { earlyPower: 'full laser power before the beam was aligned', overshoot: 'a turn that knocked an aligned target back out',
          blind: 'turning knobs with the beam blocked', jump: 'a turn that made the worst error much larger' },
        noMistake: 'No major mistake found in this attempt.',
        diagnoseTitle: 'If it will not align', questionsTitle: 'Questions an interviewer might ask', answer: 'Answer'
      },
      diagnose: {
        1: ['No light on iris 2: the card at iris 1, then iris 2, shows where the beam is; walk it in from there.', 'Power on the meter low though both spots look centred: clipping on a hole edge; zoom in.', 'Walk getting worse each round: the mirrors are used the wrong way round.'],
        2: ['Height right near, wrong far: an angle error; set the far end with M2.', 'Rail iris shows no light: the beam is above or below the plate; use the card.'],
        3: ['Back-reflection not on the iris card: a large tilt; square the lens roughly first.', 'Spot moves when you tilt: expected (tilt shifts the beam a little); iterate.'],
        4: ['Fringes do not straighten over the whole spacing travel: check which lens is moving.', 'Beam leaves the camera: steer with the second lens before collimating.'],
        5: ['Streak never shrinks: the galvo is not one focal length before L1; move L1, then re-collimate with L2.'],
        6: ['Power drops at the back aperture: decentre (clipping). A tail on the focus: angle (coma).', 'Focus looks round but wide, with rings: defocus; use the focus slider before judging. The focal camera adjusts its exposure, so judge shape and width, not brightness.'],
        7: ['No signal at all: confirm the beam hits the coupler near centre (card), then search slowly.', 'Coupling stuck well below the goal: position and angle mixed; walk both mirrors.', 'Best coupling is low however you align: mode-size mismatch (lens choice); the goal is 90% of that best.', 'Meter jumps between ranges: it auto-ranges; read the unit.'],
        8: ['Fringes visible but low contrast: arm length outside the coherence length (Hard).', 'Many fringes, then none: tilt too large; reduce it first.'],
        9: ['Good overlap near, bad far: an angle difference.', 'Visibility below the maximum though aligned: the splitter ratio limits it.'],
        10: ['No light after the pinhole: defocus to enlarge the spot, find it, then refocus.', 'Rings on the output: off focus or off centre.'],
        11: ['Odd orders strong: misalignment (walk both mirrors). Even orders strong: waist size or position (lens on the rail).', 'TEM00 cannot pass the maximum shown: the lens choice limits mode matching.'],
        12: ['The rejected port stays at or above the dashed mark: that is the splitter\u2019s own leak, 1/(ER + 1) of the light; the goal does not ask you to go below it.', 'Light stays elliptical: the quarter-wave plate axis is not on the ellipse.'],
        13: ["Aligned at the centre frequency but power falls at the sweep ends: the cat's eye is not at focus (the two spots separate).", 'Low single-pass efficiency: Bragg angle (AOM tilt).']
      },
      viewNames: { overview: 'Whole bench', top: 'Top', side: 'Side', mirrors: 'Mirror mounts', component: 'Key component', rear: 'Adjustment screws (rear)', lens: 'Lens close-up', fiber: 'Fiber close-up', instruments: 'Instrument', laser: 'Laser' },
      ui3: {
        names: { sensor: 'Power sensor', end: 'Beam stop', slide: 'Sample slide', filter: 'Spatial filter', through: 'Transmitted port' },
        detail: { lens: 'Coupling lens', ring: 'Retaining ring', facet: 'Fiber facet', connector: 'FC/PC connector', focus: 'Focus screw', slide: 'Focus slide',
          plano: 'Plano-convex lens', cell: 'Lens cell', xscrew: 'Horizontal screw', yscrew: 'Vertical screw', aperture: 'Back aperture', frontLens: 'Front lens',
          adapter: 'Thread adapter', inMirror: 'Input mirror', outMirror: 'Output mirror', piezo: 'Piezo ring', spacer: 'Invar rods', axis: 'Fast axis', worm: 'Worm drive',
          crystal: 'TeO\u2082 crystal', rf: 'RF input', tilt: 'Tilt screw', front: 'Front plate', mirror: 'Mirror', back: 'Fixed plate', h: 'H screw', v: 'V screw', pivot: 'Pivot ball' },
        cutaway: 'See-through housing (teaching aid)', cutawayOff: 'Not available in the Exam', magnify: 'Movement \u00d73 (teaching aid)', labels: 'Labels',
        quality: 'Picture quality', qualities: { high: 'High', medium: 'Medium', low: 'Low' }, air: 'Beam in air', airs: { teaching: 'Shown (teaching)', real: 'Hidden, as in a real lab' },
        enlarge: 'Enlarge', smaller: 'Normal size', fullscreen: 'Fullscreen', leaveFull: 'Leave fullscreen', reset: 'Reset view', view: 'View', display: 'Display', close: 'Close', done: 'Done',
        magBadge: 'Movement drawn \u00d73', airBadge: 'Beam hidden in air', cutBadge: 'See-through housing',
        experiment: 'Experiment', experiments: 'Experiments', moves: 'Moves', time: 'Time', adjust: 'Adjustments', step: 'Step', laser: 'Laser', closeup: 'Close-up\u2026', parts: 'Parts',
        knobNote: 'Grouped by mount; mirror screws as seen from behind', select: 'Select a part on the bench to see its controls.', openClose: 'Close-up',
        traceAxis: ['\u221230 s', 'now'],
        short: { m1h: 'Horizontal', m1v: 'Vertical', m2h: 'Horizontal', m2v: 'Vertical', lx: 'Horizontal shift', ly: 'Vertical shift', lh: 'Tilt, horizontal', lv: 'Tilt, vertical',
          sp: 'Spacing (stage)', l2x: 'Horizontal shift', l2y: 'Vertical shift', l1z: 'Position (stage)', l2z: 'Position (stage)', oh: 'Tilt, horizontal', ov: 'Tilt, vertical', fz: 'Axial focus',
          mh: 'Horizontal', mv: 'Vertical', arm: 'Arm length (stage)', mbh: 'Horizontal', mbv: 'Vertical', bsh: 'Horizontal', bsv: 'Vertical', phx: 'Horizontal', phy: 'Vertical', lz: 'Lens focus',
          rz: 'Lens position (rail)', qwp: 'Rotation', hwp: 'Rotation', aomt: 'Bragg tilt', cmh: 'Horizontal', cmv: 'Vertical', cz: 'Rail position' },
        groups: { m1: 'Mirror 1', m2: 'Mirror 2', coupler: 'Fiber coupler', lens: 'Lens mount', lens1: 'Lens 1', lens2: 'Lens 2', objective: 'Objective mount', arm2: 'Arm 2 mirror', mb: 'Mirror MB', bs2: 'Beam splitter BS2',
          filter: 'Spatial filter', cavity: 'Cavity', qwp: 'Quarter-wave plate', hwp: 'Half-wave plate', aom: 'AOM', cateye: 'Cat\u2019s eye' },
        tips: { laser: 'Use Low, Full and Block in the Laser panel.', mount: 'Two screws behind the mirror: H swings the beam left and right, V up and down.', coupler: 'The screw on the side slides the fiber along the beam.',
          meter: 'Shows the same reading as the Power panel.', stage: 'The micrometer moves the carriage along the beam.', rail: 'The knob on the carriage drives it along the rail.', xy: 'Two screws move the optic across the beam.',
          rotation: 'The worm screw turns the plate; the scale shows its angle.', fixed: 'Fixed in this experiment.', aom: 'The tilt screw turns the crystal about the vertical axis.' },
        purpose: { 1: 'Walk a beam through two irises with two mirrors.', 2: 'Set the beam level and at the right height along a rail.', 3: 'Centre and square a lens so it does not steer the beam.',
          4: 'Collimate a beam expander with a shear plate.', 5: 'Set the spacings of a 4f relay so the galvo pivot is imaged.', 6: 'Fill an objective\u2019s back aperture, centred and square.',
          7: 'Couple a laser into a single-mode fiber.', 8: 'Overlap the arms of a Michelson interferometer.', 9: 'Overlap both outputs of a Mach-Zehnder near and far.',
          10: 'Focus through a pinhole to clean the beam.', 11: 'Mode-match a laser into a Fabry-Perot cavity.', 12: 'Set two waveplates for a given polarisation.', 13: 'Align an AOM in a cat\u2019s eye double pass.' }
      },
      instInfoTitle: 'Details',
      power: P => P < 1e-9 ? '< 1 nW' : AT.siPower(P),
      meter: { blocked: 'Beam blocked at the laser', floor: 'No light above the 1 nW noise floor', range: r => `Auto range, full scale ${r}` },
      ins: { saturated: 'Saturated', focusTag: ['Auto exposure', '\u221aIntensity'], orders: ['0 order', '+1 order'], gain: n => n > 1 ? `Gain \u00d7${n}` : 'Gain \u00d71', sweepTag: (a, b) => `RF ${a} and ${b} MHz` },
      stickyTarget: 'Not on target yet',
      // What each instrument is, how it is exposed and what its marks mean (review E2; rc.4: one text per level).
      instInfo: (lv, cfg, I) => {
        // Kept to what each picture does (rc.5): exposures, sections and normalisations differ from level to level.
        const cam = (cross, what) => `Cameras: grey level proportional to the light (12 to 255 for 0 to 100% of the range), a fixed dark pattern of about 1%; a pixel beyond the range turns red and the picture says Saturated. ${what} The coloured curves are sections through the same pixels, ${cross ? 'through the yellow cross, the centre of the drawn spot' : 'central, along the crosshair'}. Without light only the dark pattern and the fixed marks are left. `;
        const fixed = 'Exposure fixed, set for Low laser power: on Full a beam saturates.';
        const eye = 'as the eye sees it: strong light saturates';
        const meter = cfg.meter ? (cfg.fiber ? 'Power meter: auto range, bar and history from 1 nW to the laser power. ' : 'Power meter: auto range, bar from zero to the laser power. ') + 'Three figures; reading noise 0.5% on Bench and Hard, averaged over 0.3 s; detector floor 1 nW.' : '';
        const iris = `Iris views: 18 mm across, zoomed 3.2 mm, ${eye}; the zoomed view has a capped exposure (brightness not to scale) and a line at half the peak.`;
        const text = {
          1: iris, 2: iris,
          3: cam(true, fixed) + `Camera field ${(2 * cfg.camera?.half * 1000).toFixed(0)} mm, ${(cfg.camera?.pixel * 1e6).toFixed(1)} \u00b5m pixels. ` + iris + ' The back-reflection is drawn brighter than it is, so it can be seen.',
          4: cam(true, fixed) + 'Shear plate: a ground-glass screen, brightness proportional to the light.',
          5: cam(false, fixed) + 'Pupil camera: the streak is one galvo sweep, the spot where the beam is now; the bar along the top is the galvo angle. Shear plate: a ground-glass screen, brightness proportional to the light.',
          6: cam(true, fixed + ' This is the back aperture camera.') + 'Focal spot camera: auto exposure, scaled to its own brightest pixel, and the picture shows the square root of the intensity so that weak tails can be seen; its sections are linear and central. So it shows the shape and width of the spot, not its power: a weak beam looks as bright as a strong one. The power is on the meter.',
          7: `Cap and card, ${eye}.`,
          8: cam(false, fixed) + 'Interference camera: the two beams\u2019 fields added, with the source\u2019s coherence at each point and fringes finer than a pixel averaged in it; with one arm blocked the other is left alone, at a quarter of the brightest fringe. Far card: the light of the two beams added, averaged over their phase, exposed for both arms together; fringes on the card are not drawn.',
          9: cam(false, fixed) + 'With one arm blocked one smooth beam is left. Far card: the light of the two beams added, averaged over their phase, exposed for both arms together; fringes on the card are not drawn.',
          10: cam(false, fixed) + 'Each camera\u2019s field is scaled to its own beam size (input and output beams differ), and its exposure to the same: a clean beam that kept all the light would peak at 62% on either, so light lost at the pinhole shows as a dimmer output picture. The power is counted once, at the pinhole.',
          11: `Scope: photodiode signal as a share of the light sent in, against the scan written as a frequency; one free spectral range c/2L = ${I.fsr ? (I.fsr / 1e9).toFixed(2) : ''} GHz, linewidth ${I.linewidth ? (I.linewidth / 1e6).toFixed(1) : ''} MHz. Each mode order is drawn as a Lorentzian peak of the cavity\u2019s linewidth, which is the Airy line near its top; far from a peak the real line is slightly higher, by at most 0.015% of the peak at a finesse of 100. Mode camera: the scan parked on the tallest peak, linear, central sections; the gain doubles until the picture is bright enough and is written on it. Blocked, the scope is flat and the mode camera shows only its dark pattern, with no gain.`,
          12: `Polarimeter, behind the \u03bb/2 plate: bright, the path of the field\u2019s tip there, after both plates; faint, the light going into the \u03bb/4 plate (the state between the plates is not drawn). Looking along the beam, x right and y up, 0\u00b0 on the splitter\u2019s transmission axis; S\u2083 > 0 turns counterclockwise as drawn. Port meters, at the splitter: each port\u2019s power and share of the light arriving; the dashed mark on the rejected port is the splitter\u2019s own leak, 1/(ER + 1) = ${I.eps ? (I.eps * 100).toPrecision(2) : ''}% of the light for this splitter.`,
          13: cam(false, fixed) + 'First pass: a card, brightness proportional to the light, with a section through both orders; the order names are fixed marks where each order falls, grey while it gets no light. Output: one exposure at each end of the RF sweep on the same picture. The meter reads the output at the centre frequency.'
        }[lv];
        return text + ' ' + meter;
      },
      notYetQuiet: 'Not finished yet. The hold starts by itself once every instrument reading is on its target; a hint (H) says more, at a cost.',
      fullGlare: 'The laser is on Full, so the spot glares and looks as big as the hole: judge it zoomed in, or switch to Low.',
      hintPrefix: cost => cost ? `Hint (−${cost} independence points): ` : 'Hint: ',
      done: (s, moves, par, time) => `Aligned in ${plural(moves, 'move', 'moves')} (par ${par}) and ${clock(time)}. Score ${s.total} of ${s.max}, ${plural(s.stars, 'star', 'stars')}: ` +
        Object.keys(s.parts).map(k => `${B_PARTS[k].toLowerCase()} ${s.parts[k]}`).join(', ') + '.',
      best: (best, isNew, count) => count > 1 ? (isNew ? ` New best for this start.` : ` Your best for this start is ${best}.`) : '',
      pressExplain: ' Press Explain to compare with the expert.',
      clock,
      coach: {
        blocked: () => 'The beam is blocked. Unblock it to see the spots.',
        cardIn: () => 'The card is in the beam. Take it out when you want light on the irises again.',
        invalid: () => '', // app.js writes it from T.why
        hold: h => `Both points are inside the target. Hands off for ${h.left} s.`,
        lowPower: () => 'Switch the laser back to Low while you align. Full power is for after the beam is aligned.',
        nearFirst: h => `Centre the spot on iris 1 using mirror 1. ${h.turns}`,
        farFirst: h => `Now centre the spot on iris 2 using mirror 2. ${h.turns} Iris 1 will drift off a little, which is expected.`,
        near: h => `Round ${h.round}: back to iris 1 with mirror 1. ${h.turns} The error should be about half what it was last time.`,
        far: h => `Round ${h.round}: iris 2 again with mirror 2. ${h.turns} Going past the centre by about as much again saves rounds.`,
        lost: h => `Iris 1 is cutting off the light to iris 2. Recentre iris 1 with mirror 1, then carry on. ${h.turns}`,
        done: () => '',
        turn: (knob, cw) => `${knob} ${cw ? 'clockwise' : 'counterclockwise'}`,
        turnList: list => list.length ? `Turn ${list.join(' and ')}.` : ''
      },
      // Guided steps on the lens levels: key lens<level>_<target>.
      coachLens: {
        lens3_1: h => `${h.again ? `Round ${h.round}: the tilt moved the spot a little, so centre the lens again` : 'First centre the lens on the camera: move it until the spot sits on the reference'}. ${h.turns}`,
        lens3_0: h => `${h.again ? `Round ${h.round}: now the tilt again` : 'Now tilt the lens until its back-reflection is centred on the iris hole'}. ${h.turns} The spot on the camera hardly moves when you tilt, but a little.`,
        lens4_0: h => `${h.again ? `Round ${h.round}: check the fringes again` : 'Set the spacing of L2 until the fringes run along the reference line'}. ${h.turns} Fringes turning the other way mean you went past.`,
        lens4_1: h => `${h.again ? `Round ${h.round}: centre L2 again` : 'Now centre L2 so the camera spot sits on the reference'}. ${h.turns} This tilts the beam, not its collimation.`,
        lens5_0: h => `${h.again ? `Round ${h.round}: the spacing change moved the image of the galvo, so steady the spot again` : 'Move L1 until the spot on the pupil camera stays still while the galvo scans'}. ${h.turns} Then the galvo is imaged onto the pupil.`,
        lens5_1: h => `${h.again ? `Round ${h.round}: collimate again with L2` : 'Now move L2 until the shear plate fringes run along the line'}. ${h.turns} This changes the spacing, so check the pupil camera after.`,
        lens7_0: h => `${h.again ? `Round ${h.round}: the M1 move pushed the spot off the core, bring it back with M2` : 'Put the focused spot on the fiber core with M2: turn for the most power'}. ${h.turns}`,
        lens7_1: h => `${h.again ? `Round ${h.round}: walk again with M1` : 'Now walk the beam: M1 changes the angle into the fiber'}. ${h.turns} Then win the power back with M2; keep the step that ends higher.`,
        lens7_2: h => `${h.again ? `Round ${h.round}: check the focus again` : 'Now set the fiber focus for the most power'}. ${h.turns}`,
        lens8_0: h => `${h.again ? `Round ${h.round}: square the mirror again` : 'Tilt the arm 2 mirror until the two spots on the far card meet and the fringes spread out'}. ${h.turns}`,
        lens8_1: h => `${h.again ? `Round ${h.round}: the tilt changed the arm length, find the peak again` : 'Now move the arm 2 stage to the best fringe contrast'}. ${h.turns} With a short-coherence source the fringes appear only near equal arms.`,
        lens9_0: h => `${h.again ? `Round ${h.round}: BS2 moved the near spot, bring arm B back onto arm A with MB` : 'Bring arm B onto arm A on the near camera with MB'}. ${h.turns}`,
        lens9_1: h => `${h.again ? `Round ${h.round}: now the far card again with BS2` : 'Now lay them together on the far card with BS2'}. ${h.turns} This walks the near spot a little, so check the camera after.`,
        lens10_0: h => `${h.again ? `Round ${h.round}: the focus moved the spot sideways, centre the pinhole again` : 'Centre the pinhole on the spot: turn for the most power'}. ${h.turns}`,
        lens10_1: h => `${h.again ? `Round ${h.round}: bring the focus in further` : 'Now move the lens to focus on the pinhole: more power, and the ripples disappear'}. ${h.turns}`,
        lens11_0: h => `${h.again ? `Round ${h.round}: walk the beam back onto the axis` : 'Walk the beam onto the cavity axis: turn M1 and M2 of the same axis together, as shown, so the position and the angle at the cavity are fixed at once (the order 1 and 3 peaks shrink)'}. ${h.turns}`,
        lens11_1: h => `${h.again ? `Round ${h.round}: angle again` : 'Now the angle'}. ${h.turns}`,
        lens11_2: h => `${h.again ? `Round ${h.round}: the waist again with the rail` : 'Slide the lens rail: the order 2 peak (the rings) shrinks when the waist is in the cavity'}. ${h.turns}`,
        lens12_0: h => `${h.again ? `Round ${h.round}: the λ/4 plate again` : 'Turn the λ/4 plate until the ellipse closes to a line'}. ${h.turns}`,
        lens12_1: h => `${h.again ? `Round ${h.round}: the λ/2 plate again` : 'Turn the λ/2 plate to lay the line on the dashed axis: the rejected port drops'}. ${h.turns}`,
        lens13_0: h => `${h.again ? `Round ${h.round}: the Bragg angle again` : 'Rotate the AOM until most light is in the first order'}. ${h.turns}`,
        lens13_1: h => `${h.again ? `Round ${h.round}: bring the output back into the circle` : 'Tilt the cat\'s eye mirror to bring the output into the circle'}. ${h.turns}`,
        lens13_2: h => `${h.again ? `Round ${h.round}: the rail again` : 'Move the cat\'s eye rail until the two exposures (RF low and high) land on each other'}. ${h.turns}`,
        lens6_0: h => `${h.again ? `Round ${h.round}: the tilt moved the aperture a little, centre again` : 'Centre the beam on the back aperture with M2'}. ${h.turns} A full, centred aperture gives the smallest spot.`,
        lens6_1: h => `${h.again ? `Round ${h.round}: tilt the objective again` : 'Now tilt the objective until the focal spot is round, without a tail'}. ${h.turns} Move the focus slider: the spot should grow evenly, not lean to one side.`
      },
      coach2: {
        slideNear: () => 'Slide the iris to the near end of the rail.',
        slideFar: () => 'Now slide the iris to the far end of the rail.',
        nearFirst: h => `Set the height at the near end with mirror 1. ${h.turns}`,
        farFirst: h => `Now set the height at the far end with mirror 2. ${h.turns} The near end will move a little, which is expected.`,
        near: h => `Round ${h.round}: back to the near end with mirror 1. ${h.turns} The error should be about a third of last time.`,
        far: h => `Round ${h.round}: the far end again with mirror 2. ${h.turns} Going past the target by about half as much again saves rounds.`
      },
      ex: {
        title: (level, diff, seed) => `Explain: level ${level}, ${diff}, start ${seed}`,
        close: 'Close', you: 'You', expert: 'Expert',
        plotAlt: (who, title, names, e0, e1, n, norm) => `${who}. ${title}: ` + names.map((x, i) => `${x} from ${norm ? e0[i].toPrecision(2) : (e0[i] * 1000).toPrecision(2) + ' mm'} to ${norm ? e1[i].toPrecision(2) : (e1[i] * 1000).toPrecision(2) + ' mm'}`).join(', ') + ` in ${plural(n, 'move', 'moves')}`,
        score: s => `Score ${s.total} of ${s.max}. Accuracy ${s.accuracy} · Moves ${s.moves} · Time ${s.time}` +
          (s.hints ? ` · Hints −${s.hints}` : '') + (s.habits ? ` · Habits −${s.habits}` : ''),
        notDone: 'The level is not finished yet, so this is the attempt so far and there is no score.',
        moves: (you, pro, par) => `You: ${plural(you, 'move', 'moves')}. Expert: ${plural(pro, 'move', 'moves')}. Par: ${par}.`,
        plotTitle: { 1: 'Distance of the beam from each iris centre after every move', 2: 'Height error at the near and far end after every move',
          3: 'Back-reflection and camera error after every move, in tolerances', 4: 'Fringe angle and camera error after every move, in tolerances',
          5: 'Pupil walk and fringe angle after every move, in tolerances', 6: 'Decentre on the aperture and coma after every move, in tolerances',
          7: 'Spot offset, angle and focus at the fiber after every move, in tolerances',
          9: 'Arm separation at the near camera and the far card after every move, in tolerances', 10: 'Pinhole offset and focus error after every move, in tolerances',
          11: 'Offset, angle and waist position at the cavity after every move, in tolerances', 12: 'Ellipticity and line angle after every move, in tolerances',
          13: 'Bragg angle, output offset and sweep walk after every move, in tolerances', 8: 'Fringes across the beam and arm mismatch after every move, in tolerances' },
        axis: 'mm, log scale; across: move number',
        axisNorm: 'times the tolerance, log scale; across: move number',
        series: { 1: ['Iris 1', 'Iris 2'], 2: ['Near end', 'Far end'], 3: ['Back-reflection', 'Camera'], 4: ['Fringes', 'Camera'], 5: ['Pupil walk', 'Fringes'], 6: ['Decentre', 'Coma'], 7: ['Spot offset', 'Angle', 'Focus'], 9: ['Near camera', 'Far card'], 10: ['Pinhole offset', 'Focus'], 11: ['Offset', 'Angle', 'Waist'], 12: ['Ellipticity', 'Line angle'], 13: ['Bragg', 'Offset', 'Walk'], 8: ['Tilt fringes', 'Arm mismatch'] },
        tolLine: 'tolerance',
        readoutNorm: (side, names, e, k, n) => `${side}${k > n ? ` (${n} moves)` : ''}: ${names.map((x, i) => `${x} ${e[i].toFixed(2)}`).join(', ')} times the tolerance`,
        target: v => `target ${v} mm`,
        step: (k, n) => k ? `After move ${k}` + (n ? ` of ${n}` : '') : 'At the start',
        stepLabel: 'Move to show, for you and the expert',
        noMore: n => `finished in ${n}`,
        readout: (side, names, e, k, n) => `${side}${k > n ? ` (${n} moves)` : ''}: ${names[0]} ${mmText(e[0])} mm, ${names[1]} ${mmText(e[1])} mm`,
        notes: 'Notes', physics: 'Show the physics', noNotes: 'No moves yet.',
        moveLink: n => `Move ${n}`
      },
      notes: {
        points: { 1: ['iris 1', 'iris 2'], 2: ['the near end', 'the far end'], 3: ['the back-reflection', 'the camera spot'], 4: ['the fringe angle', 'the camera spot'],
          5: ['the pupil walk', 'the fringe angle'], 6: ['the decentre on the aperture', 'the coma'],
          7: ['the spot offset', 'the angle into the fiber', 'the focus'], 9: ['the near camera', 'the far card'], 10: ['the pinhole offset', 'the focus'], 11: ['the offset', 'the angle', 'the waist position'], 12: ['the ellipticity', 'the line angle'], 13: ['the Bragg angle', 'the output offset', 'the sweep walk'], 8: ['the tilt fringes', 'the arm mismatch'] },
        cleanLens: () => 'Clean: no move made its own reading worse, and you finished within par.',
        tiltFirst: () => 'You started with the tilt. The back-reflection also depends on where the lens sits, because its curved face tilts as it slides, so centring afterwards moved the reflection again. Centre first, then tilt.',
        coupling: n => `Centring the lens moved the back-reflection from ${mmText(n.from)} to ${mmText(n.to)} mm: sliding the lens tilts its curved front face under the beam. That is why the tilt comes after the centring.`,
        wrongWay: (n, p) => `${knobs[n.knob]} made ${p[n.point]} worse, from ${n.from.toFixed(1)} to ${n.to.toFixed(1)} times the tolerance. Check which way the reading moves for a small turn before a big one.`,
        clean: () => 'Clean walk: every move used the right mirror, and you finished within par.',
        rounds: n => `Each round left about ${Math.round(n.ratio * 100)}% of the error of the round before (${n.list.map(x => mmText(x)).join(' → ')} mm). The formula predicts r = ${n.r.toFixed(2)}.`,
        roundsGrow: n => `The error grew about ${n.ratio.toFixed(1)}× each round (${n.list.map(x => mmText(x)).join(' → ')} mm). That happens when the mirrors are used the wrong way round: mirror 1 should set the near point and mirror 2 the far one. The formula predicts 1/r = ${(1 / n.r).toFixed(2)}× per round.`,
        wrongMirror: (n, p) => `${knobs[n.knob]} was used to bring ${p[1 - n.point]} closer, but mirror ${n.point + 1} belongs with ${p[n.point]}: the error there grew from ${mmText(n.from)} to ${mmText(n.to)} mm (${n.factor.toFixed(1)}×).`,
        wrongMore: n => `${plural(n.count, 'more move', 'more moves')} from here on did the same.`,
        backlash: n => `This move reversed ${knobs[n.knob]}. The first ${n.size} turn only took up the backlash, so the mirror moved less than the knob. Approach the final position from one side.`,
        centred: n => `This move put the spot right on the far target. Turning about ${n.factor.toFixed(1)} times as far, past it, would have finished in fewer rounds.`,
        limit: n => `${knobs[n.knob]} reached the end of its screw (−20 points). The other mirror has to take over that axis.`,
        earlyPower: n => `You switched the laser to full power at ${clock(n.time)}, before the beam was aligned (−50 points).`,
        hints: n => `You used ${plural(n.count, 'hint', 'hints')}` + (n.paid ? ` (−${50 * n.count} points).` : '.')
      },
      physics: (lv, p) => {
        const f = (x, d = 2) => x.toFixed(d), um = x => Math.round(x * 1e6);
        if (lv === 3) {
          const o = p.offsets, per = p.perTurn, mov = per[0] / 100 * p.Lc / p.f, tl = per[2] / 100;
          return `<h4>A decentred lens steers the beam</h4><p>A lens of focal length f decentred by δ bends the beam by δ/f. Here f = ${Math.round(p.f * 1e3)} mm and the camera is L = ${Math.round(p.Lc * 1e3)} mm after the lens, so the spot moves by δL/f = ${f(p.Lc / p.f, 1)} δ. One 1/100 turn of the lens x or y screw (${f(per[0] / 100 * 1e6, 1)} µm) moves the spot ${um(mov)} µm. The tolerance of 0.1 mm on the camera is ${um(1e-4 * p.f / p.Lc)} µm of decentre.</p>` +
            `<h4>The back-reflection</h4><p>A lens tilted by β reflects part of the light (about 4% from its curved front face) back at 2β, which lands 2βL from the iris hole, L = ${Math.round(p.Lb * 1e3)} mm upstream. One 1/100 turn of a tilt screw (${f(tl * 1e3, 3)} mrad) moves it ${f(2 * tl * p.Lb * 1e3)} mm. The curved face (radius R = (n − 1)f = ${Math.round(p.Rs * 1e3)} mm for n = ${p.n}) tilts by δ/R when the lens slides, adding 2δ/R: 0.1 mm of decentre moves the reflection ${f(2 * 1e-4 / p.Rs * p.Lb * 1e3)} mm. The face also acts as a convex mirror (focal length −R/2), so the reflection spreads to about ${f(p.backWidth * 1e3, 1)} mm across on the iris.</p>` +
            `<h4>Why it takes rounds</h4><p>A tilted lens of thickness t also moves the beam: traced through both faces, a tilt θ about the middle of the lens shifts it sideways by t(n − 1)(R − t/2)/(nR)·θ = ${f(p.kappa * 1e3, 2)} mm per rad and turns it by (n − 1)(t/2)/R·θ = ${f(p.turn * 1e3, 1)} mrad per rad, so each tilt nudges the camera spot by ${f(Math.abs(p.camPerTilt) * 1e3, 1)} µm per mrad. Centre, tilt, check the camera again.</p>` +
            `<h4>At the end</h4><p>Camera spot ${mmText(o[1].rho, 3)} mm from the reference (beam ${f(p.camWidth * 1e3, 1)} mm across); back-reflection ${mmText(o[0].rho)} mm from the hole; lens decentre ${um(Math.hypot(p.decentre.u, p.decentre.v))} µm, tilt ${f(Math.hypot(...p.tilt) * 1e3, 2)} mrad.</p>`;
        }
        if (lv === 5) {
          const o = p.offsets, R = Math.abs(p.R) > 1e4 ? 'more than 10 km' : `${f(p.R, 0)} m`;
          return `<h4>Imaging the galvo onto the pupil</h4><p>A galvo tilts the beam by θ about one point. If the relay images that point onto the objective pupil, the beam pivots in the pupil and does not walk across it. The relay here is f₁ = ${Math.round(p.f1 * 1e3)} mm and f₂ = ${Math.round(p.f2 * 1e3)} mm (magnification ${f(p.mag, 1)}): galvo f₁ before L1, lenses f₁ + f₂ apart, pupil f₂ after L2. From galvo to pupil the ray matrix is [A B; C D], and the beam lands at height Bθ. With L1 ε₁ too far from the galvo and the pupil ε₂ too far after L2, B = −(f₂/f₁)ε₁ − (f₁/f₂)ε₂ and C = Δ/(f₁f₂) for a spacing error Δ.</p>` +
            `<h4>The two stages</h4><p>Moving L1 by a changes ε₁ by a and Δ by −a; moving L2 by b changes ε₂ by −b and Δ by b. So B = −(f₂/f₁)a + (f₁/f₂)b and Δ = b − a. L1 sets the walk ${f(p.mag * p.mag, 1)} times as strongly as L2 does, and L2 then restores the collimation. Each round shrinks the error by (f₁/f₂)² = ${f(1 / (p.mag * p.mag), 2)}. In a 1:1 relay the two stages do the same thing, which is why it is not offered.</p>` +
            `<h4>Tolerance</h4><p>The galvo scans ±${f(p.scan * 1e3, 0)} mrad. A walk under 2% of the ${f(p.pupil * 1e3, 0)} mm pupil (${f(p.tol * 1e3, 2)} mm over the scan) needs |B| below ${f(p.Btol * 1e3, 2)} mm per rad, so L1 within about ${f(p.Btol / p.mag * 1e3, 2)} mm. Collimation within 2° on the shear plate needs the spacing within about ${f(p.dTol * 1e3, 2)} mm.</p>` +
            `<h4>At the end</h4><p>B = ${f(p.B * 1e3, 2)} mm per rad, walk ${mmText(Math.abs(o[0].u), 3)} mm over the scan; L1 ${f(p.a * 1e3, 2)} mm and L2 ${f(p.b * 1e3, 2)} mm from nominal (Δ = ${f((p.b - p.a) * 1e3, 2)} mm); fringes ${deg(Math.abs(p.angle))}° from the line, R = ${R}.</p>`;
        }
        if (lv === 9) {
          const o = p.offsets;
          return `<h4>Two arms, one beam</h4><p>BS1 splits the beam; arm A goes by mirror MA and arm B by mirror MB, and BS2 joins them. Fringes are only wide and steady when the two output beams lie exactly on top of each other: same position and same direction. Arm B is steered by MB, ${Math.round(p.d * 1e3)} mm before BS2, and by BS2 itself. At a distance z after BS2 the beams are y(z) = d·α_MB + z(α_MB + α_BS2) apart.</p>` +
            `<h4>A beam walk again</h4><p>With the near camera at a = ${Math.round(p.a * 1e3)} mm and the far card at b = ${f(p.b, 1)} m, MB fixes the near camera and BS2 the far card, as M1 and M2 do in Level 1. BS2 moves the near spot by a/b of what it moves the far one, so each round leaves about ${Math.round(p.r * 100)}% of the near error; using them the other way round makes it grow. Tilted beams cross at θ and make fringes λ/θ apart: under one fringe across the ${f(2 * p.w * 1e3, 1)} mm beam needs θ under ${f(p.lambda / (2 * p.w) * 1e3, 2)} mrad, about ${f(p.lambda / (2 * p.w) * p.b * 1e3, 2)} mm on the far card.</p>` +
            `<h4>Contrast</h4><p>Splitters reflecting R send (1 − R)² and R² of the light into the two output beams, so the best contrast is 2R(1 − R)/(R² + (1 − R)²) = ${Math.round(p.V * 100)}% here. Shear (beams side by side) lowers it further, because the beams only overlap partly.</p>` +
            `<h4>At the end</h4><p>Beams ${mmText(o[0].rho, 3)} mm apart on the near camera and ${mmText(o[1].rho)} mm on the far card.</p>`;
        }
        if (lv === 11) {
          const o = p.offsets, um = x => (x * 1e6).toFixed(0), mm = x => (x * 1e3).toFixed(1);
          return `<h4>Modes of a cavity</h4><p>Two mirrors of radius ${Math.round(p.R * 1e3)} mm, ${Math.round(p.L * 1e3)} mm apart (g = 1 − L/R = ${f(p.g, 2)}, stable because 0 < g² < 1), hold a Gaussian mode with a waist of ${um(p.w0)} µm at the centre (w₀² = (λ/π)√(L(2R − L))/2), Rayleigh range ${mm(p.zR)} mm and ${um(p.wMirror)} µm on the mirrors. The free spectral range is c/2L = ${f(p.fsr / 1e9, 2)} GHz; with finesse ${p.finesse} each peak is ${f(p.linewidth / 1e6, 2)} MHz wide. Higher modes HG(m, n) resonate at other lengths: order N = m + n is shifted by N·arccos(g)/π = N × ${p.nu.toFixed(3)} of a free spectral range, so scanning the length shows one peak per order.</p>` +
            `<h4>What fills which peak</h4><p>The simulator carries the laser's complex beam parameter q through the lens at its rail position to the cavity centre, and splits the beam there exactly into the cavity's Hermite-Gauss modes (offset, angle, waist size, waist position and their mixtures together). An offset or angle mostly feeds the odd orders, a waist of the wrong size or place the even ones (rings), but combined errors mix. The peaks shown are orders 0 to 12; what lies beyond is ${f(p.missing * 100, 2)}% here.</p>` +
            `<h4>The best these optics can do</h4><p>With the ${Math.round(p.f * 1e3)} mm lens the best rail position gives a ${um(p.ws)} µm waist for the cavity's ${um(p.w0)} µm, so at most ${f(p.M * 100, 1)}% can be in TEM00. The goal is 90% of that, so it can always be reached; but if the maximum is low, a better lens or beam size is the real fix. A lens that makes the waist closer to ${um(p.w0)} µm raises it: pick another in the Optics panel, which shows the maximum for each.</p>` +
            `<h4>Tolerances</h4><p>Offset within ${um(o[0].tol)} µm, angle within ${f(o[1].tol * 1e3, 2)} mrad and the lens within ${mm(o[2].tol)} mm of its best place, each costing ${f((1 - p.share) * 100, 1)}% of the best alone, and the worst mix of all three still keeps 90%. The finesse sets only how narrow the peaks are.</p>` +
            `<h4>At the end</h4><p>${f(p.T * 100, 1)}% of the light in TEM00, which is ${f(p.T / p.M * 100, 1)}% of the ${f(p.M * 100, 1)}% these optics allow.</p>`;
        }
        if (lv === 12) {
          const o = p.offsets, dg = x => (x * 180 / Math.PI).toFixed(1);
          return `<h4>Waveplates</h4><p>A waveplate delays the light along its slow axis: a quarter-wave plate by λ/4, a half-wave plate by λ/2. A quarter-wave plate with its fast or slow axis on the major axis of an ellipse turns it into a line; a half-wave plate at angle θ turns a line at ψ to 2θ − ψ. So the order is fixed: first λ/4 (it changes the ellipticity and the angle), then λ/2 (it changes only the angle). The calculation multiplies Jones matrices R(θ)·diag(1, e^(iΓ))·R(−θ).</p>` +
            `<h4>Where it is seen</h4><p>The polarimeter stands behind the λ/2 plate, so it shows the light after both plates; the faint trace is the light going into the λ/4 plate. The state between the plates is not drawn. The field is E(t) = Re[(Ex, Ey)·e^(−iωt)], drawn looking along the beam with x to the right and y up; S₃ = −2 Im(Ex·Ey*) = sin 2χ, and S₃ > 0 turns counterclockwise as drawn (clockwise for someone looking into the beam). The λ/2 plate reverses the sense of rotation.</p>` +
            `<h4>The light here</h4><p>${p.input === 'fiber' ? `It leaves the fiber as an ellipse at ${dg(p.psi0)}° with ellipticity ${dg(p.chi0)}°: a fiber's stress birefringence does that, and it drifts with temperature, which is why this is done often.` : 'It comes straight from a laser, already linear: the λ/4 plate just has to sit on the line (or across it).'}</p>` +
            `<h4>Tolerances</h4><p>The rejected port gets sin²(error) of the light for an angle error, and sin²χ for an ellipticity χ, so each error is kept under ${dg(p.tol)}° (0.1% each), and the two together may send at most 0.3% across the axis. These are the plates' own errors: the goal does not use the rejected meter's reading, which also holds the splitter's leak. The splitter has an extinction ratio of ${p.extinction} : 1: each port passes 1/(${p.extinction} + 1) = ${f(p.eps * 100, 3)}% of the light meant for the other one, so even perfect plates send ${f(p.eps * 100, 3)}% to the rejected port (the dashed mark on its meter) and at most ${f((1 - p.eps) * 100, 3)}% to the meter. The two ports always add up to the light that arrives: the splitter is taken as lossless.</p>` +
            `<h4>At the end</h4><p>Ellipticity ${dg(Math.abs(o[0].u))}°, line ${dg(Math.abs(o[1].u))}° off the axis; ${f(p.T * 100, 2)}% transmitted.</p>`;
        }
        if (lv === 13) {
          const o = p.offsets;
          return `<h4>Bragg diffraction</h4><p>The sound wave in the crystal (${Math.round(p.rf / 1e6)} MHz at ${4200} m/s: Λ = ${f(p.Lam * 1e6, 1)} µm) is a moving grating. Light entering at the Bragg angle λ/2Λ = ${f(p.thB * 1e3, 2)} mrad goes into the first order, shifted by the RF frequency. Off that angle by δ the efficiency falls as sinc²(Lδ/Λ), zero at Λ/L = ${f(p.Lam / p.length * 1e3, 2)} mrad for a ${Math.round(p.length * 1e3)} mm crystal.</p>` +
            `<h4>The cat's eye</h4><p>A lens one focal length from the AOM, and a mirror at its focus, send every ray back to where it left the AOM, whatever its angle: the round trip is the ray matrix [[−1, −2e], [0, −1]], e being how much further than f the lens is. The return is diffracted again: twice the shift, and the direction set by the first pass cancels. When the RF is tuned, the first-order angle changes by λΔf/v; with e ≠ 0 the output moves 2e times that. Here a ±${Math.round(p.sweep / 1e6)} MHz sweep moves it ${f(2 * p.sw * 1e3, 2)} mm per metre of e. A mirror tilt α moves the output by 2fα.</p>` +
            `<h4>Across the sweep</h4><p>The AOM is set for ${Math.round(p.rf / 1e6)} MHz. At the ends of the ±${Math.round(p.sweep / 1e6)} MHz sweep the Bragg angle moves by λΔf/2v = ${f(p.kappa * p.sweep / 2 * 1e3, 3)} mrad, so even a perfect setup loses there: the double pass gives ${p.ideal.map(x => f(x * 100, 1) + '%').join(', ')} at ${Math.round((p.rf - p.sweep) / 1e6)}, ${Math.round(p.rf / 1e6)} and ${Math.round((p.rf + p.sweep) / 1e6)} MHz. A tilt of the AOM makes the two ends unequal. The output camera shows both ends, each at its own power and place; the output always leaves parallel to the input (the cat's eye returns it antiparallel), only its position can move. Total frequency shift ${Math.round(p.shift / 1e6)} MHz.</p>` +
            `<h4>Tolerances</h4><p>Each error alone may cost 5% of the double-pass power at the centre: Bragg angle within ${f(o[0].tol * 1e3, 2)} mrad, output within ${f(o[1].tol * 1e3, 2)} mm, and a walk under ${f(o[2].tol * 1e3, 3)} mm across the sweep (e within ${f(p.eTol * 1e3, 1)} mm). The output is fiber-coupled, so a shift of the output costs exp(−shift²/w²). To finish, the weakest end of the sweep must keep at least ${f(p.gate * 100, 1)}% of what a perfect setup gives there (the worst case inside all tolerances). The quarter-wave plate passed twice turns the polarisation by 90°, so the splitter sends the return out.</p>` +
            `<h4>At the end</h4><p>Double-pass efficiency ${p.at ? p.at.map(x => f(x.T * 100, 1) + '%').join(', ') : f(p.T * 100, 1) + '%'} at the low end, centre and high end (a perfect setup: ${p.ideal.map(x => f(x * 100, 1) + '%').join(', ')}).</p>`;
        }
        if (lv === 10) {
          const o = p.offsets, um = x => (x * 1e6).toFixed(1);
          return `<h4>What the pinhole does</h4><p>A lens of focal length f turns directions into positions: a clean Gaussian beam of radius w = ${f(p.wIn * 1e3, 2)} mm focuses to a spot of radius w₀ = λf/(πw) = ${um(p.w0)} µm, while ripples of period Λ on the beam (dust, scratches) go off at the angle λ/Λ and land fλ/Λ from the focus. The ripples here have periods of 0.3 to 1 beam radius, so they land 3 to 10 spot radii away. A pinhole of ${um(2 * p.Rp)} µm (${f(p.Rp / p.w0, 1)} w₀ in radius) passes the spot and stops them; the second lens makes the beam parallel again.</p>` +
            `<h4>Why it is calculated with Fourier optics</h4><p>The output is the field through the pinhole carried by the second lens, which is a Fourier transform. The ripples are waves across the beam, so the focal field is exactly a sum of shifted, defocused Gaussian spots; the simulator adds them inside the pinhole and transforms what passes back to the camera. A pinhole close to the spot size clips the Gaussian and adds rings; a big one lets low ripples through. The power through it is the Gaussian aperture formula, the same one as the irises of Level 1: centred and in focus ${f(p.Tmax * 100, 1)}%.</p>` +
            `<h4>Tolerances</h4><p>Each error alone may cost 5% of the best power: the pinhole within ${um(p.rhoTol)} µm of the spot, and the focus within ${um(p.zTol)} µm (the Rayleigh range is πw₀²/λ = ${um(p.zR)} µm). Out of focus the spot is bigger, more light misses the pinhole, but it is also easier to find: start out of focus, centre, then close in. The beam meets the lens slightly off its axis, so focusing also moves the spot sideways a little: centre again after each focus step.</p>` +
            `<h4>At the end</h4><p>Pinhole ${um(o[0].rho)} µm from the spot, focus ${um(Math.abs(o[1].u))} µm off; ${f(p.T * 100, 1)}% through (${f(p.T / p.Tmax * 100, 1)}% of the best).</p>`;
        }
        if (lv === 7) {
          const o = p.offsets, um = x => (x * 1e6).toFixed(2);
          return `<h4>Coupling into a single-mode fiber</h4><p>The fiber only accepts light that matches its mode, a Gaussian waist of radius w_f = ${um(p.wf)} µm at the facet. The coupled share is the overlap of the two fields, η = |∫E_beam E_mode*|² / (∫|E_beam|² ∫|E_mode|²). The simulator works it out exactly for a Gaussian beam: the laser's complex beam parameter q is carried through the ${f(p.f * 1e3, 1)} mm lens to the facet, so η includes the spot size, the wavefront curvature, the offset, the angle and how they combine. For a centred, straight beam it is η = 4 / [(w/w_f + w_f/w)² + (πww_f/λ)²/R²], with w the beam radius and R its wavefront radius at the facet.</p>` +
            `<h4>The best these optics can do</h4><p>The beam reaches the lens ${f(2 * p.wLens * 1e3, 2)} mm across and still slightly diverging, so its focus lies ${um(p.zWaist)} µm beyond the focal plane. With the fiber at the focal plane it would couple ${f(p.nominal * 100, 1)}%; at the best stage position (${um(p.zStar)} µm further) it couples ${f(p.M * 100, 1)}%, with a ${um(2 * p.wFocus)} µm spot for the ${um(2 * p.wf)} µm mode. That is the most these optics allow, so the goal is 90% of it. The meter shows the absolute share; the coach also gives it as a share of the best.</p>` +
            `<h4>Why it is the hard level</h4><p>The tolerances come from the same overlap: each error alone may cost ${f((1 - p.share) * 100, 1)}% of the best, which is ${um(p.tol[0])} µm of offset, ${f(p.tol[1] * 1e3, 1)} mrad of angle or ${um(p.tol[2])} µm of focus, and the worst mix of all three within them still keeps 90%. The angle into the fiber comes from where the beam meets the lens: a beam ${f(p.tol[1] * p.f * 1e3, 3)} mm off the lens centre arrives ${f(p.tol[1] * 1e3, 1)} mrad tilted. One 1/100 turn of M2 horizontal turns the beam ${f(p.perTurn[2] / 100 * 1e3, 2)} mrad, which moves the spot about ${um(p.perTurn[2] / 100 * p.f)} µm. Moving the focus stage while the beam comes in at an angle also moves the spot across the core.</p>` +
            `<h4>Walking the beam</h4><p>M2, ${Math.round(p.L * 1e3)} mm before the lens, moves the spot on the core. M1, ${Math.round(p.D * 1e3)} mm further back, changes where the beam meets the lens, but also moves the spot, so after each M1 step M2 wins the power back. If the power after that is higher, M1 went the right way. Each M1 + M2 round removes about ${Math.round(p.D / (p.D + p.L) * 100)}% of the angle error.</p>` +
            `<h4>At the end</h4><p>Coupled ${f(p.eta * 100, 1)}% (${f(p.eta / p.M * 100, 1)}% of the best possible): spot offset ${um(o[0].rho)} µm, angle ${f(o[1].rho * 1e3, 1)} mrad, focus ${um(Math.abs(o[2].u))} µm from the best.</p>`;
        }
        if (lv === 8) {
          const o = p.offsets, s = p.source;
          return `<h4>Tilt fringes</h4><p>A mirror tilted by α turns its beam by 2α, so the two beams cross at 2α and make straight fringes λ/(2α) apart. A beam ${f(2 * p.w * 1e3, 1)} mm across shows 2α·D/λ fringes: under half a fringe needs α below ${f(p.alphaTol * 1e6, 0)} µrad. On the card ${f(p.far, 1)} m away the two spots are 2α × ${f(p.far, 1)} m apart, which is how you find them first when there are too many fringes to see.</p>` +
            `<h4>Contrast and arm length</h4><p>Fringe contrast falls with the path difference OPD = 2ΔL. For a source with a Gaussian spectrum of width Δν, V = exp[−(πΔν·OPD/c)²/(4 ln 2)]. ${s.name === 'short' ? `This source is ${f(s.dlambda * 1e9, 0)} nm wide (Δν = ${f(s.dnu / 1e12, 1)} THz), so the contrast is above 90% only within ±${f(p.armTol * 1e6, 2)} µm of equal arms: a white-light search.` : `A HeNe (Δν about ${f(s.dnu / 1e9, 1)} GHz) keeps 90% contrast within ±${f(p.armTol * 1e3, 1)} mm of equal arms, so the arm length is easy; the Hard version uses a short-coherence source.`} The stage moves ${f(p.perTurn[2] * 1e6, 0)} µm per turn; each λ/2 = ${f(p.lambda / 2 * 1e9, 0)} nm moves the fringes by one.</p>` +
            `<h4>Why the tilt moves the arm</h4><p>The mount pivots at a corner, so tilting the mirror by α also moves its centre about ${f(p.lever * 1e3, 1)} mm × α along the beam: 1 mrad changes the arm by ${f(p.lever * 1e3, 1)} µm. With a short-coherence source that is enough to lose the fringes, so square the mirror first, then find the contrast peak again.</p>` +
            `<h4>At the end</h4><p>${f(o[0].rho, 2)} fringes across the beam, arms equal within ${f(Math.abs(o[1].u) * 1e6, 2)} µm, contrast ${Math.round(p.V * 100)}%.</p>`;
        }
        if (lv === 6) {
          const o = p.offsets;
          return `<h4>Filling the back aperture</h4><p>The objective (${p.name}, f = ${f(p.f * 1e3, 2)} mm, NA ${p.NA}) focuses what passes its back aperture, ${f(2 * p.aperture * 1e3, 1)} mm across. The beam arrives ${f(2 * p.w * 1e3, 1)} mm across (1/e²), so it fills the aperture well. A beam off centre by d is clipped on one side, and the light it sends to the focus comes in at an angle: as the focus moves along the axis by z, the spot walks sideways by zd/f. With d = 1 mm that is ${f(1e-3 / p.f, 2)} µm per µm of focus.</p>` +
            `<h4>Tilt and coma</h4><p>An objective is designed for light along its axis. A beam at an angle φ to the axis gives coma, here about ${p.comaPerDeg} λ RMS per degree for this objective (a property of its design, set by the level). Under λ/14 RMS (the Maréchal criterion, Strehl about 0.8) the spot looks perfect: that needs φ under ${f(1 / 14 / p.comaPerDeg, 2)}°.</p>` +
            `<h4>Why it takes rounds</h4><p>M2, ${f(p.L * 1e3, 0)} mm before the aperture, moves the beam on the aperture by ${f(p.L * 1e3, 0)} mm per rad and changes its angle. The objective pivots ${f(p.pivot * 1e3, 0)} mm behind its aperture, so tilting it to remove the coma also shifts the aperture a little. Centre with M2, tilt the objective, centre again.</p>` +
            `<h4>The focal spot</h4><p>The picture is the intensity at the focus, calculated as the squared Fourier transform of the field in the back aperture (a 128 × 128 FFT): the beam's Gaussian profile, the aperture edge, the coma, and the defocus from the slider. One µm is shown by the scale bar; λ/NA = ${f(p.lambda / p.NA * 1e6, 2)} µm. The camera's peak is given against the ideal focus of this beam (centred, no aberration), so it is not a Strehl ratio. This is scalar, paraxial Fourier optics: for NA above about 0.6 the real focus also depends on polarisation and the vector nature of light (Richards-Wolf), which it leaves out, so the spot shape is indicative there.</p>` +
            `<h4>At the end</h4><p>Decentre ${mmText(o[0].rho, 3)} mm, coma ${f(o[1].rho, 3)} λ RMS (Maréchal estimate of the Strehl ratio for this coma alone: ${f(Math.exp(-((2 * Math.PI * o[1].rho) ** 2)), 2)}; the camera's peak also includes the beam's fill and decentre, so it is not a Strehl ratio), beam ${f(p.phi * 1e3, 2)} mrad from the objective axis.</p>`;
        }
        if (lv === 4) {
          const o = p.offsets, R = Math.abs(p.R) > 1e4 ? 'more than 10 km' : `${f(p.R, 0)} m`;
          return `<h4>Telescope spacing</h4><p>Lenses f₁ = ${Math.round(p.f1 * 1e3)} mm and f₂ = ${Math.round(p.f2 * 1e3)} mm, f₁ + f₂ apart, expand the beam ${f(p.mag, 1)} times and leave it collimated. A spacing error Δ leaves a wavefront radius R ≈ −f₂²/Δ: 1 mm gives about ${f(p.f2 * p.f2 / 1e-3, 0)} m. The laser beam is itself not perfectly collimated, so the best spacing is a little off f₁ + f₂; the shear plate finds it either way.</p>` +
            `<h4>The shear plate</h4><p>A wedged plate (wedge α = ${f(p.wedge * 1e6, 0)} µrad, n = ${p.nShear}) reflects two copies of the beam, sheared by s = ${f(p.s * 1e3, 1)} mm. Where they overlap they make fringes ${f(p.fringe * 1e3, 2)} mm apart, along the reference line when the beam is collimated. A curved wavefront turns them by φ = arctan(s/(2nαR)). Within 2° needs |R| above ${f(p.s / (2 * p.nShear * p.wedge * Math.tan(2 * Math.PI / 180)), 0)} m, a spacing within about ${f(p.dTol * 1e3, 2)} mm.</p>` +
            `<h4>Pointing</h4><p>Decentring L2 by δ tilts the output by δ/f₂ without changing its collimation, so the camera ${Math.round(p.Lc * 1e3)} mm on sees δ × ${f(p.Lc / p.f2, 1)}.</p>` +
            `<h4>At the end</h4><p>Fringes ${deg(Math.abs(p.angle))}° from the line, R = ${R}; L2 ${f(p.spacing * 1e3, 2)} mm from f₁ + f₂; camera spot ${mmText(o[1].rho, 3)} mm from the reference; beam ${f(p.beamWidth * 1e3, 1)} mm across at the shear plate.</p>`;
        }
        const knob = `<h4>Knobs</h4><p>Turning a screw of pitch p by N turns on a lever ℓ tilts the mirror by α = pN/ℓ = 0.254 mm / 25 mm = ${f(p.mirrorPerTurn * 1e3, 1)} mrad per turn. At 45° the beam turns by 2α = ${f(p.gains[0] * 1e3, 1)} mrad per turn horizontally but only 1.41α = ${f(p.gains[1] * 1e3, 1)} mrad vertically, so the two knobs of one mount do not act equally.</p>` +
          `<p>One 1/100 turn moves the spot at the far point by ${f(p.far[0][0] * 1e3)} mm (M1) or ${f(p.far[1][0] * 1e3)} mm (M2) sideways, and ${f(p.far[0][1] * 1e3)} or ${f(p.far[1][1] * 1e3)} mm up or down.</p>`;
        const rounds = p.rounds.length >= 2 ? ` Your rounds left ${p.rounds.map(x => mmText(x)).join(' → ')} mm.` : '';
        const order = `<h4>Why the order matters</h4><p>Setting the near point (a = ${Math.round(p.a * 1e3)} mm after M2) with M1, then the far point (a + b = ${Math.round((p.a + p.b) * 1e3)} mm) with M2, leaves r = a(D + a + b) / ((D + a)(a + b)) = ${f(p.r)} of the error after each round, with D = ${Math.round(p.D * 1e3)} mm between the mirrors. The other way round multiplies it by 1/r = ${f(p.reverse)}. Going past the far target by 1/(1 − r) = ${f(p.overshoot)} times the error solves it in one round.${rounds}</p>`;
        if (lv === 1) {
          const o = p.offsets;
          return knob + `<h4>Where the beam lands</h4><p>With beam angles θ₁ and θ₂ added by the mirrors, y₁ = Dθ₁ + a(θ₁ + θ₂) at iris 1 and y₂ = Dθ₁ + (a + b)(θ₁ + θ₂) at iris 2.</p>` + order +
            `<h4>Power through the irises</h4><p>A Gaussian beam of radius w, ρ off the centre of a hole of radius R, passes T = 1 − Q₁(2ρ/w, 2R/w); centred, T = 1 − exp(−2R²/w²). Here R = ${mmText(p.hole, 1)} mm. At the end: iris 1 ρ = ${mmText(o[0].rho)} mm, w = ${mmText(p.w[0])} mm, T₁ = ${f(p.T[0], 3)}; iris 2 ρ = ${mmText(o[1].rho)} mm, w = ${mmText(p.w[1])} mm, T₂ = ${f(p.T[1], 3)}. So P = P₀T₁T₂ = ${f(p.T[0] * p.T[1], 3)} of the laser power. This product ignores diffraction at iris 1, which is within 1% here because the Fresnel number R²/(λb) is 2.</p>`;
        }
        const o = p.offsets;
        return knob + `<h4>Height along the rail</h4><p>The beam height at rail position z is h(z) = h₀ + θz. At the end it was ${mmText(o[0].v)} mm at the near end and ${mmText(o[1].v)} mm at the far end, so the slope was θ = ${um(p.slope)} µrad (${f(p.slope * 1e3, 3)} mm per metre). The goal is θ = 0 at the target height.</p>` + order;
      }
    }
  };

  /* Languages. Each language is an object like `en`, in its own file in src/ui/lang (see the README
     there). Anything a language leaves out is taken from English, so a partial translation works. */
  function merge(base, over) {
    if (!over || typeof over !== 'object' || Array.isArray(over)) return over === undefined ? base : over;
    const out = Object.assign({}, base);
    for (const k of Object.keys(over))
      out[k] = base && typeof base[k] === 'object' && !Array.isArray(base[k]) ? merge(base[k], over[k]) : over[k];
    return out;
  }
  AT.language = code => {
    if (code === 'en' || !AT.strings[code]) return AT.strings.en;
    const loc = merge(AT.strings.en, AT.strings[code]);
    if (loc.turnUnit) {
      loc.turns = x => (x < 0 ? '−' : '+') + Math.abs(x).toFixed(3) + ' ' + loc.turnUnit;
      loc.turnBy = (name, step, direction) => [name, step, direction].join(' · ');
    }
    if (loc.holdLabel) loc.holding = left => loc.holdLabel + ' \u2066' + left + ' s\u2069';
    return loc;
  };
})(globalThis);
