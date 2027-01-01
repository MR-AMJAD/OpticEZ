/* The browser front end: draws what the engine reports and sends actions to it. */
(function (root) {
  'use strict';
  const AT = root.AT, $ = id => document.getElementById(id), mm = 1e-3;
  // The language: chosen on the progress page, English by default and for anything a language leaves out.
  const LANG_KEY = 'opticez.lang';
  let langCode = 'en';
  try { langCode = localStorage.getItem(LANG_KEY) || 'en'; } catch (e) { /* private mode */ }
  if (!Object.prototype.hasOwnProperty.call(AT.strings, langCode)) langCode = 'en';
  // Keep the object shared with instruments, feedback and layout stable without mutating English.
  const T = AT.T = { ...AT.language(langCode) };
  document.documentElement.lang = T.code || langCode;
  document.documentElement.dir = T.dir || 'ltr';
  const STORE_KEY = 'alignmentTrainer.results';
  let bench, levelId = 1, difficulty = 'bench', coach, dirty = true, selected = 'm1h', zoom = [false, false];
  let lastCard = 0.6, hint = null, noteNow = null, saved = null, ex = null;
  const VIEW_KEY = 'alignmentTrainer.view';
  let view = null, viewMode = 'top';
  const knobUi = {};
  // Level 5: the galvo sweeps once every 1.6 s. Level 6: the focus slider, in waves of defocus.
  // With reduced motion asked for, the galvo stands at the end of its sweep; the streak shows the whole walk.
  const calm = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const scanPhase = () => calm.matches ? 1 : Math.sin(2 * Math.PI * performance.now() / 1600);
  let focusWaves = 0, scanDrawn = 0, meterShown = { at: 0, P: -1, bench: null };

  function labelControls() {
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
    document.querySelectorAll('[data-rt]').forEach(e => { e.textContent = T.rail[e.dataset.rt]; });
    $('levelSel').innerHTML = Object.keys(AT.levels).map(k => `<option value="${k}">${T.levelNames[k]}</option>`).join('');
    $('levelSel').setAttribute('aria-label', T.levelLabel);
    $('difficulty').setAttribute('aria-label', T.difficulty); $('difficulty').title = T.difficultyHelp;
    $('seedIn').title = T.startHelp; $('laser').title = T.laserHelp; $('hint').title = T.hintHelp;
    $('explainBtn').title = T.explainHelp; $('setupBtn').title = T.setupHelp; $('again').title = T.restartHelp;
    $('cardPos').setAttribute('aria-label', T.cardPos); $('railPos').setAttribute('aria-label', T.rail.label);
  }
  labelControls();

  // ---------- Instruments (drawn in instruments.js) ----------
  const inst = AT.instruments(() => ({ T, phase: scanPhase(), focus: focusWaves })), { drawFace, WIDE, CLOSE } = inst;
  // full: figures on the picture that Bench, Hard and the Exam keep to themselves (Guided, or Explain after the attempt).
  const drawInstrument = (canvas, b, cfg, i, zoomed, full) => inst.draw(canvas, b, cfg, i, zoomed, bench.info, full);
  // An interferometer output that only one arm reaches.
  const oneBeam = b => { const W = b.kind === 'mzScreen' ? [b.pA, b.pB] : b.kind === 'fringes' || b.arms ? b.weights : null; return !!W && (W[0] > 0) !== (W[1] > 0); };
  /* What a canvas shows, in words, for people who cannot see it: no more than the picture tells
     (rounded as one reads it off the ticks), so it gives nothing away on Bench and Hard. */
  function describe(canvas, name, b, extra, over) {
    const s = name + ': ' + T.alt(b, extra, oneBeam(b), bench.laserPower()) + (over ? T.altSaturated : '');
    if (canvas.getAttribute('aria-label') !== s) canvas.setAttribute('aria-label', s);
  }
  function drawInstruments(st) {
    const cfg = bench.cfg, guided = difficulty === 'guided';
    [0, 1].forEach(i => {
      const b = bench.face(i, false), sat = drawInstrument($('iris' + i), b, cfg, i, zoom[i], guided), over = inst.saturated();
      let text = '';
      if (b.kind === 'camera') text = b.power > 1e-3 * bench.laserPower() ? T.cam.centroid(b.u, b.v) + T.cam.width(2 * b.w) : T.cam.dark;
      else if (guided && b.kind === 'shear') text = b.power ? T.shearRead(-Math.atan(b.tan) * 180 / Math.PI) : '';
      else if (guided && b.kind === 'back') text = b.power ? T.backRead(b.u, b.v) : '';
      else if (b.kind === 'target') text = !b.power ? T.cam.dark : guided ? T.targetRead(b.u, b.v) : ''; // rc.5: no position without light
      else if (b.kind === 'fiberOut') text = b.power ? '' : T.fiberDark;
      else if (b.kind === 'fringes') text = !b.power ? T.cam.dark : oneBeam(b) ? T.oneBeam : guided ? T.fringeRead(Math.hypot(...b.N), b.V) : '';
      else if (b.kind === 'mzScreen') text = !b.power ? T.cam.dark : oneBeam(b) ? T.oneBeam : guided ? T.mzRead(Math.hypot(...b.shift), Math.hypot(...b.th) * 2 * b.w / b.lambda) : '';
      else if (b.kind === 'filtered') text = !b.power ? T.cam.dark : guided ? T.filterRead(b.T) : '';
      else if (b.kind === 'twoSpots' && b.eta !== undefined) text = !b.power ? T.cam.dark : guided ? T.braggRead(b.eta) : '';
      else if (b.kind === 'twoSpots' && b.ring) text = !b.power ? T.cam.dark : guided ? T.walkRead(Math.hypot((b.spots[0][0] + b.spots[1][0]) / 2, b.spots[0][1]), Math.abs(b.spots[1][0] - b.spots[0][0])) : '';
      else if (b.kind === 'twoSpots') text = !b.power ? T.cam.dark : oneBeam(b) ? T.oneSpot : guided ? T.spotsRead(Math.hypot(...b.spots[1])) : '';
      else if (b.kind === 'scope') text = !b.power ? T.cam.dark : guided ? T.scopeRead(b.orders[0], b.best) : '';
      else if (b.kind === 'cavityMode') text = !b.power ? T.cam.dark : T.modeRead(sat, b.orders[sat]);
      else if (b.kind === 'ellipse') text = !b.power ? T.cam.dark : guided ? T.ellipseRead(b.afterQ.chi, b.after.psi) + '. ' + T.stokesRead(b.after) : '';
      else if (b.kind === 'ports') text = b.power ? '' : T.cam.dark;
      else if (b.kind === 'pupil') text = b.power > 1e-3 * bench.laserPower() ? T.pupilRead(2 * Math.abs(b.sweep), b.tol) : T.cam.dark;
      else if (b.kind === 'aperture') text = b.power > 1e-3 * bench.laserPower() ? T.apertureRead(b.u, b.v, b.through) : T.cam.dark;
      else if (b.kind === 'focus') text = b.power > 1e-3 * bench.laserPower() ? T.focusRead(sat, guided ? Math.hypot(...b.coma) : null) : T.cam.dark;
      if (over) text = T.satRead + (text ? ' ' + text : '');
      $('off' + i).textContent = text;
      describe($('iris' + i), T.irisNames[levelId][i], b, sat, over);
    });
  }

  // ---------- Bench view, to scale ----------
  const X0 = 178, Y1 = 214;
  let SC = 540, Y2 = 52;
  function place(s) { // a point on the nominal path, in drawing units
    const L = bench.lay;
    if (s < L.sM1) return { x: X0 - (L.sM1 - s) * SC, y: Y1, up: false };
    if (s < L.sM2) return { x: X0, y: Y1 - (s - L.sM1) * SC, up: true };
    return { x: X0 + (s - L.sM2) * SC, y: Y2, up: false };
  }
  function nearest(x, y) { // the path position closest to a point, and its distance
    const L = bench.lay, lim = (v, a, b) => Math.max(a, Math.min(b, v));
    const legs = [[0.02, L.sM1 - 0.02, (x - X0) / SC + L.sM1], [L.sM1 + 0.02, L.sM2 - 0.02, (Y1 - y) / SC + L.sM1],
      [L.sM2 + 0.02, L.sEnd - 0.02, (x - X0) / SC + L.sM2]];
    return legs.map(([a, b, v]) => {
      const s = lim(v, a, b), p = place(s);
      return { s, d: Math.hypot(p.x - x, p.y - y) };
    }).sort((a, b) => a.d - b.d)[0];
  }
  const STORE = { x: 520, y: 190 };
  const svgPoint = e => new DOMPoint(e.clientX, e.clientY).matrixTransform($('benchView').getScreenCTM().inverse());
  function dragger(el, move) {
    let on = false;
    el.onpointerdown = e => { on = true; el.setPointerCapture(e.pointerId); e.preventDefault(); };
    el.onpointermove = e => { if (on) move(svgPoint(e)); };
    el.onpointerup = el.onpointercancel = () => { on = false; dirty = true; };
  }
  function buildBench() {
    const L = bench.lay, cfg = bench.cfg, P = T.parts;
    SC = Math.min(612 / cfg.geometry.end, 162 / cfg.geometry.D); Y2 = Y1 - cfg.geometry.D * SC;
    let holes = '';
    for (let y = 12; y < 256; y += 13.5) for (let x = 12; x < 830; x += 13.5) holes += `M${x} ${y}h.01`;
    const irisMark = (x, y, name) => `<path d="M${x} ${y - 22}v17M${x} ${y + 5}v17" stroke="#cfd6d1" stroke-width="5"/><text x="${x}" y="${y + 42}">${name}</text>`;
    const mirror = (y, name, dx, dy, tx = 34) => `<path d="M${X0 - 13} ${y + 13}l26 -26" stroke="#cfd6d1" stroke-width="5" transform="translate(${dx} ${dx})"/><text x="${X0 + tx}" y="${y + dy}">${name}</text>`;
    /* Labels set beside a part (text-anchor in the style, since the sheet's rule outranks the attribute) and short
       leader lines, where a label under its part would run into a neighbour's on a phone (rc.6). */
    const side = (x, y, name, anchor) => `<text x="${x}" y="${y}" style="text-anchor:${anchor}">${name}</text>`;
    const leader = (x, y1, y2) => `<path d="M${x} ${y1}V${y2}" stroke="#6c7772" stroke-width="1"/>`;
    let parts = '';
    cfg.irises.forEach((spec, i) => {
      if (spec.rail) {
        const a = place(L.sM2 + spec.rail[0]), b = place(L.sM2 + spec.rail[1]);
        parts += `<path d="M${a.x - 12} ${Y2 + 30}H${b.x + 12}" stroke="#59635e" stroke-width="6" stroke-linecap="round"/>` +
          `<g id="irisGlyph"><rect x="-16" y="-30" width="32" height="64" fill="transparent"/><path d="M0 -22v17M0 5v17" stroke="#cfd6d1" stroke-width="5"/><rect x="-9" y="26" width="18" height="8" rx="2" fill="#8d9791"/><text y="56">${P.rail}</text></g>`;
      } else {
        const p = place(L.sM2 + spec.at);
        parts += irisMark(p.x, p.y, spec.back ? P.back : P.iris[i]);
      }
    });
    // Lenses (outline of a convex lens, size to the lens), camera and shear plate.
    (cfg.lenses || []).forEach((l, i) => {
      const p = place(L.sM2 + l.at), h = Math.max(12, l.radius * 2200);
      const name = cfg.shear ? P.tele[i] : P.lens[0];
      parts += `<g ${l.moves ? `id="lensGlyph${i}"` : ''} transform="translate(${p.x} ${Y2})"><path d="M0 ${-h}Q9 0 0 ${h}Q-9 0 0 ${-h}Z" fill="#9fc8d8" fill-opacity=".55" stroke="#d8eef5" stroke-width="1.5"/>` +
        `<rect x="-5" y="${h}" width="10" height="${30 - h > 4 ? 30 - h : 4}" fill="#8d9791"/><text y="${Math.max(h, 30) + 22}">${name}</text></g>`;
    });
    if (cfg.fiber) {
      const m = place(L.sM2 + cfg.fiber.at), e = place(L.sEnd);
      parts += `<rect x="${m.x - 4}" y="${Y2 - 9}" width="18" height="18" rx="3" fill="#2b3134" stroke="#8d9791"/>` + side(m.x + 12, Y2 + 42, P.coupler, 'end') +
        `<path d="M${m.x + 14} ${Y2}C${m.x + 60} ${Y2} ${e.x - 20} ${Y2 + 70} ${e.x + 30} ${Y2 + 70}" fill="none" stroke="#f0c34a" stroke-width="2.5"/>` +
        `<rect x="${e.x + 30}" y="${Y2 + 56}" width="26" height="28" rx="3" fill="#454d52"/><text x="${e.x + 43}" y="${Y2 + 108}">${P.meter}</text>`;
    }
    if (cfg.michelson) {
      const mi = cfg.michelson, b = place(L.sM2 + mi.bs), a1 = place(L.sM2 + mi.bs + mi.arm), dy = mi.arm * SC, dz = mi.out * SC;
      parts += `<path class="side" data-beam="arm2" d="M${b.x} ${Y2}V${Y2 + dy}" stroke="#8d9791" stroke-width="1.5" stroke-dasharray="3 6"/><path class="side" data-beam="output" d="M${b.x} ${Y2}V${Y2 - dz}" stroke="#8d9791" stroke-width="1.5" stroke-dasharray="3 6"/>` +
        `<rect x="${b.x - 8}" y="${Y2 - 8}" width="16" height="16" fill="#9fc8d8" fill-opacity=".45" stroke="#d8eef5"/><path d="M${b.x - 8} ${Y2 + 8}L${b.x + 8} ${Y2 - 8}" stroke="#d8eef5"/>` +
        side(b.x - 14, Y2 - 22, P.bs, 'end') +
        `<path d="M${a1.x + 4} ${Y2 - 14}v28" stroke="#cfd6d1" stroke-width="5"/><text x="${a1.x + 4}" y="${Y2 + 32}">${P.arm1}</text>` +
        `<path d="M${b.x - 14} ${Y2 + dy + 4}h28" stroke="#cfd6d1" stroke-width="5"/><rect x="${b.x - 22}" y="${Y2 + dy + 8}" width="44" height="8" rx="2" fill="#59635e"/>` + side(b.x + 28, Y2 + dy + 14, P.arm2, 'start') +
        `<rect x="${b.x - 12}" y="${Y2 - dz - 14}" width="24" height="14" rx="3" fill="#454d52"/>` + side(b.x + 18, Y2 - dz + 5, P.screen, 'start');
    }
    if (cfg.mz) {
      const z = cfg.mz, b1 = place(L.sM2 + z.bs), ma = place(L.sM2 + z.bs + z.side), h = z.side * SC, nr = z.near * SC;
      const bsq = (x, y) => `<rect x="${x - 8}" y="${y - 8}" width="16" height="16" fill="#9fc8d8" fill-opacity=".45" stroke="#d8eef5"/><path d="M${x - 8} ${y - 8}L${x + 8} ${y + 8}" stroke="#d8eef5"/>`;
      const mir = (x, y) => `<path d="M${x - 12} ${y - 12}l24 24" stroke="#cfd6d1" stroke-width="5"/>`;
      const side = (beam, d) => `<path class="side" data-beam="${beam}" d="${d}" stroke="#8d9791" stroke-width="1.5" stroke-dasharray="3 6" fill="none"/>`;
      parts += side('armB', `M${b1.x} ${Y2}V${Y2 + h}H${ma.x}`) + side('armA', `M${ma.x} ${Y2}V${Y2 + h}`) + side('output', `M${ma.x} ${Y2 + h}v${nr}`) +
        bsq(b1.x, Y2) + `<text x="${b1.x}" y="${Y2 - 14}">${P.bs1}</text>` + mir(ma.x, Y2) + `<text x="${ma.x + 30}" y="${Y2 + 4}">${P.ma}</text>` +
        mir(b1.x, Y2 + h) + `<text x="${b1.x - 30}" y="${Y2 + h + 4}">${P.mb}</text>` +
        bsq(ma.x, Y2 + h) + `<text x="${ma.x + 36}" y="${Y2 + h + 4}">${P.bs2}</text>` +
        `<rect x="${ma.x - 14}" y="${Y2 + h + nr - 3}" width="28" height="6" rx="1" fill="#efe9d6"/><text x="${ma.x + 60}" y="${Y2 + h + nr + 4}">${P.nearCard}</text>`;
    }
    if (cfg.cavity) {
      const I = bench.info, l = place(I.sLens), m1 = place(I.sCav), m2 = place(I.sExit), pd = place(L.sM2 + cfg.meter.at);
      const cm = (x, k) => `<path d="M${x} ${Y2 - 14}Q${x + 5 * k} ${Y2} ${x} ${Y2 + 14}" stroke="#d8eef5" stroke-width="3" fill="none"/>`;
      parts += `<g id="lensGlyph0" transform="translate(${l.x} ${Y2})"><path d="M0 -14Q7 0 0 14Q-7 0 0 -14Z" fill="#9fc8d8" fill-opacity=".55" stroke="#d8eef5" stroke-width="1.5"/><rect x="-14" y="16" width="28" height="5" rx="2" fill="#59635e"/><text x="-12" y="48" style="text-anchor:start">${P.mmLens}</text></g>` +
        cm(m1.x, -1) + cm(m2.x, 1) + `<rect x="${m1.x}" y="${Y2 + 16}" width="${m2.x - m1.x}" height="6" fill="#59635e"/><text x="${(m1.x + m2.x) / 2}" y="${Y2 + 45}">${P.cavity}</text>` +
        `<rect x="${pd.x}" y="${Y2 - 10}" width="14" height="20" rx="2" fill="#454d52"/>` + side(pd.x + 14, Y2 - 18, P.photodiode, 'end');
    }
    if (cfg.polar) {
      const I = bench.info, q = place(I.sQ), h = place(I.sH), b = place(I.sP), m = place(I.sMeter);
      const wp = (x, col, t) => `<rect x="${x - 3}" y="${Y2 - 14}" width="6" height="28" fill="${col}" fill-opacity=".7"/><text x="${x}" y="${Y2 - 22}">${t}</text>`;
      parts += wp(q.x, '#9fc8d8', 'λ/4') + wp(h.x, '#e2c77d', 'λ/2') +
        `<rect x="${b.x - 9}" y="${Y2 - 9}" width="18" height="18" fill="#9fc8d8" fill-opacity=".45" stroke="#d8eef5"/><path d="M${b.x - 9} ${Y2 - 9}L${b.x + 9} ${Y2 + 9}" stroke="#d8eef5"/><text x="${b.x}" y="${Y2 - 16}">${P.pbs}</text>` +
        `<path class="side" data-beam="output" d="M${b.x} ${Y2 + 9}V${Y2 + 46}" stroke="#8d9791" stroke-width="1.5" stroke-dasharray="3 5"/><rect x="${b.x - 10}" y="${Y2 + 46}" width="20" height="12" rx="2" fill="#454d52"/>` + `<text x="${b.x - 16}" y="${Y2 + 59}" style="text-anchor:end" textLength="6.1em" lengthAdjust="spacingAndGlyphs">${P.rejected}</text>` +
        `<rect x="${m.x}" y="${Y2 - 17}" width="22" height="34" rx="3" fill="#454d52"/><text x="${m.x + 14}" y="${Y2 + 42}">${P.meter}</text>`;
    }
    if (cfg.aom) {
      const I = bench.info, b = place(L.sM2 + cfg.aom.at - 0.15), q = place(L.sM2 + cfg.aom.at - 0.08), a = place(I.sA);
      parts += `<rect x="${b.x - 9}" y="${Y2 - 9}" width="18" height="18" fill="#9fc8d8" fill-opacity=".45" stroke="#d8eef5"/><path d="M${b.x - 9} ${Y2 + 9}L${b.x + 9} ${Y2 - 9}" stroke="#d8eef5"/><text x="${b.x}" y="${Y2 - 16}">${P.pbs}</text>` +
        `<rect x="${q.x - 3}" y="${Y2 - 14}" width="6" height="28" fill="#9fc8d8" fill-opacity=".7"/><text x="${q.x}" y="${Y2 - 22}">λ/4</text>` +
        `<g id="aomGlyph" transform="translate(${a.x} ${Y2})"><rect x="-12" y="-9" width="24" height="18" fill="#c9cdd0" stroke="#e8ecee"/><rect x="-12" y="-13" width="24" height="4" fill="#d9a441"/><text y="-20">${P.aom}</text></g>` +
        `<g id="lensGlyph0" transform="translate(${place(I.sA + I.f).x} ${Y2})"><path d="M0 -14Q7 0 0 14Q-7 0 0 -14Z" fill="#9fc8d8" fill-opacity=".55" stroke="#d8eef5" stroke-width="1.5"/>` +
        `<path d="M${I.f * SC} -12V12" stroke="#cfd6d1" stroke-width="4"/><rect x="-6" y="18" width="${I.f * SC + 12}" height="5" rx="2" fill="#59635e"/><text x="${I.f * SC / 2}" y="45">${P.catEye}</text></g>` +
        `<path class="side" data-beam="output" d="M${b.x} ${Y2 + 9}V${Y2 + 46}" stroke="#8d9791" stroke-width="1.5" stroke-dasharray="3 5"/><rect x="${b.x - 11}" y="${Y2 + 46}" width="22" height="16" rx="3" fill="#454d52"/><text x="${b.x + 50}" y="${Y2 + 58}">${P.output}</text>`;
    }
    if (cfg.filter) {
      const I = bench.info, l = place(I.sLens), ph = place(I.sPin), co = place(I.sCol), m = place(L.sM2 + cfg.meter.at);
      parts += `<g id="lensGlyph0" transform="translate(${l.x} ${Y2})"><path d="M0 -12Q6 0 0 12Q-6 0 0 -12Z" fill="#9fc8d8" fill-opacity=".55" stroke="#d8eef5" stroke-width="1.5"/><rect x="-10" y="14" width="20" height="6" rx="2" fill="#59635e"/><text y="40">${P.flens}</text></g>` +
        `<path d="M${ph.x + 3} ${Y2 - 16}v13M${ph.x + 3} ${Y2 + 3}v13" stroke="#cfd6d1" stroke-width="3"/><text x="${ph.x + 6}" y="${Y2 - 24}">${P.pinhole}</text>` +
        `<path d="M${co.x} ${Y2 - 16}Q${co.x + 8} ${Y2} ${co.x} ${Y2 + 16}Q${co.x - 8} ${Y2} ${co.x} ${Y2 - 16}Z" fill="#9fc8d8" fill-opacity=".55" stroke="#d8eef5" stroke-width="1.5"/>` + leader(co.x, Y2 + 19, Y2 + 46) + `<text x="${co.x}" y="${Y2 + 68}">${P.collimator}</text>` +
        `<rect x="${m.x}" y="${Y2 - 17}" width="22" height="34" rx="3" fill="#454d52"/><text x="${m.x + 14}" y="${Y2 + 42}">${P.meter}</text>`;
    }
    if (cfg.objective) {
      const m = place(L.sM2 + cfg.objective.at);
      parts += `<g id="objGlyph"><rect x="${m.x - 3}" y="${Y2 - 13}" width="28" height="26" rx="3" fill="#2b3134" stroke="#8d9791"/><path d="M${m.x + 25} ${Y2 - 8}l9 5v6l-9 5z" fill="#8d9791"/><text x="${m.x + 12}" y="${Y2 + 44}">${P.objective}</text></g>`;
    }
    if (cfg.camera) {
      const m = place(L.sM2 + cfg.camera.at);
      parts += `<rect x="${m.x}" y="${Y2 - 19}" width="30" height="38" rx="4" fill="#454d52"/><rect x="${m.x - 2}" y="${Y2 - 8}" width="4" height="16" fill="#2b3134"/><text x="${m.x + 15}" y="${Y2 + 44}">${P.camera}</text>`;
    }
    if (cfg.shear) {
      const m = place(L.sM2 + cfg.shear.at);
      parts += `<path d="M${m.x - 12} ${Y2 + 12}l24 -24" stroke="#b9d7e2" stroke-width="4"/><rect x="${m.x - 16}" y="${Y2 - 36}" width="32" height="7" rx="2" fill="#efe9d6"/>` + (cfg.relay ? leader(m.x, Y2 + 16, Y2 + 64) + `<text x="${m.x}" y="${Y2 + 86}">${P.shear}</text>` : `<text x="${m.x}" y="${Y2 + 44}">${P.shear}</text>`);
    }
    if (cfg.meter && !cfg.fiber && !cfg.filter && !cfg.cavity && !cfg.polar && !cfg.aom) {
      const m = place(L.sM2 + cfg.meter.at);
      parts += `<rect x="${m.x}" y="${Y2 - 17}" width="22" height="34" rx="3" fill="#454d52"/><text x="${m.x + 14}" y="${Y2 + 42}">${P.meter}</text>`;
    }
    const end = place(AT.beamEnd(bench)); // the unlit path, to where light ends
    $('benchView').innerHTML = `<rect width="830" height="256" rx="6" fill="#22272a"/>
      <path d="${holes}" stroke="#121517" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M70 ${Y1}H${X0}V${Y2}H${end.x}" fill="none" stroke="#8d9791" stroke-width="1.5" stroke-dasharray="3 6"/>
      <path id="lit" fill="none" stroke="#ff4a30" stroke-width="2.5"/>
      <rect x="14" y="${Y1 - 13}" width="56" height="26" rx="3" fill="#454d52"/><text x="42" y="${Y1 - 21}">${P.laser}</text>
      ${mirror(Y1, P.m1, 3, 18)}${mirror(Y2, cfg.relay ? P.galvo : P.m2, -3, cfg.relay ? 32 : 24, cfg.meter && !cfg.cavity && !cfg.aom ? 34 : -34)}${parts}
      <rect x="${STORE.x - 27}" y="${STORE.y - 30}" width="54" height="60" rx="5" fill="none" stroke="#59635e" stroke-dasharray="4 4"/>
      <g id="cardGlyph"><rect x="-22" y="-26" width="44" height="52" fill="transparent"/><rect id="cardFace" x="-3" y="-23" width="6" height="46" rx="1" fill="#efe9d6"/><text id="cardName" y="50">${P.card}</text></g>`;
    dragger($('cardGlyph'), p => {
      const n = nearest(p.x, p.y);
      if (n.d < 45) moveCard(n.s);
      else { if (bench.state().card !== null) moveCard(null); showCard(p.x, p.y, false); }
    });
    if ($('irisGlyph')) dragger($('irisGlyph'), p => moveIris((p.x - X0) / SC));
  }
  function showCard(x, y, up) {
    $('cardGlyph').setAttribute('transform', `translate(${x} ${y})`);
    $('cardFace').setAttribute('transform', up ? 'rotate(90)' : '');
  }
  function moveCard(s) { bench.setCard(s); if (s !== null) lastCard = bench.state().card; dirty = true; }
  function moveIris(at) { bench.moveIris(0, at); dirty = true; }
  let topDrawnTo = 0; // how far along the path the top view last drew the beam (tests read it)
  function drawBench(st) {
    const L = bench.lay, cfg = bench.cfg, c = st.card === null ? null : place(st.card);
    showCard(c ? c.x : STORE.x, c ? c.y : STORE.y, c && c.up);
    $('cardName').setAttribute('visibility', c && c.y === Y2 ? 'hidden' : 'visible');
    if ($('irisGlyph')) $('irisGlyph').setAttribute('transform', `translate(${place(st.irises[0]).x} ${Y2})`);
    bench.lensAt().forEach((l, i) => { const g = $('lensGlyph' + i); if (g) g.setAttribute('transform', `translate(${place(l.s).x} ${Y2})`); });
    // Level 13: the AOM drawn turned by its tilt, 20 times larger so the turn shows.
    if ($('aomGlyph')) $('aomGlyph').setAttribute('transform', `translate(${place(bench.info.sA).x} ${Y2}) rotate(${-bench.values()[0] * 20 * 180 / Math.PI})`);
    // The beam is drawn as far as light really goes.
    const end = AT.beamStop(bench, st), colour = `rgb(${AT.beamColour(bench.cfg.laser.lambda)})`;
    topDrawnTo = end;
    // Side arms and outputs (Levels 8, 9, 12, 13) are lit when light really goes there (AT.sideBeams).
    const sides = AT.sideBeams(bench);
    document.querySelectorAll('#benchView .side').forEach(e => {
      const on = sides[e.dataset.beam] && AT.viewOpts.beam !== false;
      e.setAttribute('stroke', on ? colour : '#8d9791'); e.setAttribute('stroke-width', on ? 2.5 : 1.5);
      if (on) e.removeAttribute('stroke-dasharray'); else e.setAttribute('stroke-dasharray', '3 6');
    });
    const p = place(end);
    $('lit').setAttribute('d', `M70 ${Y1}` + (end < L.sM1 ? '' : `H${X0}`) + (end >= L.sM2 ? `V${Y2}` : '') + `L${p.x} ${p.y}`);
    $('lit').setAttribute('visibility', AT.viewOpts.beam === false ? 'hidden' : 'visible');
  }
  // Words for where the card is: between the two landmarks around it.
  function cardPlace(s, st) {
    const L = bench.lay, cfg = bench.cfg, W = T.partsLong;
    const marks = [{ s: 0, n: W.laser }, { s: L.sM1, n: W.m1 }, { s: L.sM2, n: cfg.relay ? W.galvo : W.m2 }];
    cfg.irises.forEach((spec, i) => marks.push({ s: st.irises[i], n: spec.rail ? W.rail : spec.back ? W.back : W.iris[i] }));
    if (cfg.fiber) marks.push({ s: L.sM2 + cfg.fiber.at, n: W.coupler });
    else if (cfg.mz) marks.push({ s: L.sM2 + cfg.mz.bs, n: W.bs1 });
    else if (cfg.cavity) marks.push({ s: bench.lensAt()[0].s, n: W.mmLens }, { s: bench.info.sCav, n: W.cavityIn }, { s: bench.info.sExit, n: W.cavityOut });
    else if (cfg.polar) marks.push({ s: bench.info.sQ, n: W.qwp }, { s: bench.info.sH, n: W.hwp }, { s: bench.info.sP, n: W.pbs });
    else if (cfg.aom) marks.push({ s: bench.info.sA, n: W.aom });
    else if (cfg.filter) marks.push({ s: bench.info.sLens, n: W.flens }, { s: bench.info.sPin, n: W.pinhole }, { s: bench.info.sCol, n: W.collimator });
    else if (cfg.michelson) marks.push({ s: L.sM2 + cfg.michelson.bs, n: W.bs });
    else bench.lensAt().forEach((l, i) => marks.push({ s: l.s, n: cfg.objective ? W.objective : cfg.shear ? W.tele[i] : W.lens[0] }));
    if (cfg.camera) marks.push({ s: L.sM2 + cfg.camera.at, n: W.camera });
    if (cfg.shear) marks.push({ s: L.sM2 + cfg.shear.at, n: W.shear });
    marks.push(cfg.cavity || cfg.polar ? { s: L.sM2 + cfg.meter.at, n: W.meter } : cfg.aom ? { s: bench.requiredEnd(), n: W.catEye } : cfg.mz ? { s: L.sEnd, n: W.ma } : cfg.filter ? { s: L.sM2 + cfg.meter.at, n: W.meter } : cfg.fiber ? { s: bench.requiredEnd(), n: W.fiber } : cfg.michelson ? { s: L.sEnd, n: W.arm1 } : cfg.meter ? { s: L.sM2 + cfg.meter.at, n: W.meter } : cfg.objective ? { s: bench.requiredEnd(), n: W.focus } : { s: L.sEnd, n: W.end });
    marks.sort((a, b) => a.s - b.s);
    const i = marks.findIndex(m => m.s > s);
    return i < 0 ? T.after(marks[marks.length - 1].n) : T.between(marks[i - 1].n, marks[i].n);
  }

  // ---------- Knobs ----------
  function act(knob, delta, gesture) {
    const was = bench.limitNow() === knob;
    bench.turn(knob, delta, gesture); selected = knob; dirty = true;
    if (!was && bench.limitNow() === knob) knock();
  }
  // Step sizes as text: 1/8, 1/100, 1/1000 turn, or whole turns on a micrometer.
  const stepText = x => x >= 1 ? String(x) : '1/' + Math.round(1 / x);
  function buildKnobs() {
    let teeth = '';
    for (let i = 0; i < 40; i++) teeth += `<path d="M0 -46V-41" transform="rotate(${i * 9})"/>`;
    // A fixed scale round the knob: 20 marks a turn, long ones each quarter turn.
    let grads = '';
    for (let i = 0; i < 20; i++) grads += `<path d="M0 -${i % 5 ? 53 : 56}V-49" transform="rotate(${i * 18})"/>`;
    $('knobs').innerHTML = '';
    for (const k of Object.keys(knobUi)) delete knobUi[k];
    $('knobs').classList.toggle('five', bench.KNOBS.length > 4);
    bench.knobs.forEach((spec, ki) => {
      const k = spec.id, el = document.createElement('div'), name = T.knobs[k];
      const col = dir => `<div class="steps">${spec.steps.map((z, i) => `<button data-step="${i}" data-dir="${dir}" aria-label="${T.turnBy(name, stepText(z), dir > 0 ? T.cw : T.ccw)}">${dir > 0 ? '↻' : '↺'} ${stepText(z).replace('1/1000', '1/1k')}</button>`).join('')}</div>`;
      el.className = 'knob';
      el.innerHTML = `<b>${name}</b><div class="row">${col(-1)}<svg class="dial" viewBox="-58 -58 116 116" tabindex="0" role="slider" aria-label="${name}" aria-valuemin="${-spec.travel}" aria-valuemax="${spec.travel}"><g class="scale">${grads}</g><g class="face"><circle r="46" fill="#1c1f23"/><g stroke="#3f464e" stroke-width="2.5">${teeth}</g><circle r="38" fill="#262a2f" stroke="#3a4048"/><circle r="8" fill="#9aa3ab"/><circle r="4" fill="#1a1d20"/><path d="M0 -37V-16" stroke="#f3f6f8" stroke-width="4.5" stroke-linecap="round"/></g></svg>${col(1)}</div><div class="travel"><i></i></div><span class="num"></span>`;
      $('knobs').append(el);
      const dial = el.querySelector('.dial');
      knobUi[k] = { el, dial, face: el.querySelector('.face'), mark: el.querySelector('.travel i'), num: el.querySelector('.num') };
      el.querySelectorAll('button').forEach(b => b.onclick = () => act(k, b.dataset.dir * spec.steps[b.dataset.step]));
      dial.onfocus = () => { selected = k; dirty = true; };
      let last = null, id = 0;
      const angle = e => { const r = dial.getBoundingClientRect(); return Math.atan2(e.clientY - r.y - r.height / 2, e.clientX - r.x - r.width / 2); };
      dial.onpointerdown = e => { last = angle(e); id = 'drag' + bench.state().tick + k; dial.setPointerCapture(e.pointerId); selected = k; dirty = true; };
      dial.onpointermove = e => {
        if (last === null) return;
        const a = angle(e), d = Math.atan2(Math.sin(a - last), Math.cos(a - last));
        last = a;
        if (d) act(k, d / (2 * Math.PI) * (e.shiftKey ? 0.1 : 1), id);
      };
      dial.onpointerup = dial.onpointercancel = () => { last = null; };
    });
  }
  function drawKnobs(st) {
    bench.KNOBS.forEach((k, i) => {
      const u = knobUi[k], t = st.turns[i], stop = st.limit === k;
      u.face.setAttribute('transform', `rotate(${t * 360})`);
      u.mark.style.left = (t / bench.knobs[i].travel + 1) * 50 + '%';
      u.num.textContent = stop ? T.limit : T.turns(t);
      u.num.classList.toggle('stop', stop);
      u.dial.setAttribute('aria-valuenow', t.toFixed(3));
      u.el.classList.toggle('sel', k === selected);
    });
  }

  // ---------- Text ----------
  // Why an aligned bench does not count yet, in words (engine: bench.validity).
  function whyText(reasons) {
    const v = bench.validity();
    return reasons.filter(k => k !== 'aligned').map(k => k === 'performance' && v.perf
      ? T.why.performance + ' ' + (T.whyPerf[v.perf.key] || '') : T.why[k] || '').join(' ');
  }
  function coachText(h) {
    if (h.key === 'invalid') return whyText(h.why);
    if (h.turns) h.turns = T.coach.turnList(h.turns.map(t => T.coach.turn(T.knobs[t.knob], t.cw)));
    const c = T.coachLens[h.key] ? T.coachLens : levelId === 2 && T.coach2[h.key] ? T.coach2 : T.coach;
    return c[h.key](h);
  }
  function note(st) {
    const cfg = bench.cfg;
    if (st.done) {
      // Exam: no score until the questions are answered (it depends on them).
      if (assess && !(quiz && quiz.done)) return T.quiz.pending;
      const s = scoreNow();
      return T.done(s, st.moves, bench.parReal, st.final.time) + (saved ? T.best(saved.best, saved.isNew, saved.count) : '') + T.pressExplain;
    }
    if (hint && performance.now() < hint.until) return hint.text;
    if (st.limit) return T.atEnd(T.knobs[st.limit]);
    if (difficulty === 'guided') return coachText(coach());
    const quiet = (st.tick - st.lastMoveTick) * cfg.dt;
    // Inside the target: say so and count down, so nobody wonders whether it is working.
    if (st.held > 0) return T.holding(Math.max(1, Math.ceil(cfg.hold - st.held)));
    // Aligned, but something else stops the hold (card, block, clipping, settling): say what.
    /* Bench and Hard (review D2): only what the bench itself shows. A card or block in the path
       is visible, so it is named; whether the hidden errors are inside their tolerances, and by how
       much, is not (that is for Guided, a hint, or Explain after the attempt). */
    const seen = (st.why || []).filter(k => k === 'card' || k === 'blocked');
    if (seen.length && st.moves) return whyText(seen);
    const glare = st.laser === 'full' ? ' ' + T.fullGlare : '';
    const quietLong = st.moves && quiet > Math.max(8, cfg.hold);
    if (quietLong) return T.notYetQuiet + glare;
    const goal = T.holdLabel
      ? T.goal[levelId] + ' · ' + T.holdLabel + ' \u2066' + cfg.hold + ' s\u2069'
      : T.goal[levelId].replace(/\b10 (?=seconds\b|s\b)/g, cfg.hold + ' ');
    if (glare && cfg.kind !== 'lens') return goal + glare;
    if (cfg.kind === 'lens') return goal;
    if (cfg.meter) return goal + (st.meter < 0.01 * bench.laserPower() ? ' ' + (T.lostBy[levelId] || T.lost) : '');
    if (cfg.kind === 'lens') return goal;
    const f = bench.beamAt(st.irises[0]);
    return goal + (Math.hypot(f.u, f.v) > cfg.irises[0].plate ? ' ' + T.lostRail : '');
  }

  // ---------- Results kept in this browser ----------
  /* Stored results. Malformed storage (not JSON, not a list, or entries without a level) is
     skipped entry by entry rather than losing everything (review F3). */
  function results() {
    let all;
    try { all = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { return []; }
    return Array.isArray(all) ? all.filter(x => x && typeof x === 'object' && Number.isFinite(+x.level) && Number.isFinite(+x.score)) : [];
  }
  function keep(r) {
    const all = results().concat([r]);
    let failed = false;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(all.slice(-1000))); failed = JSON.parse(localStorage.getItem(STORE_KEY)).length !== Math.min(1000, all.length); }
    catch (e) { failed = true; } // private mode or full: said on the banner, never claimed as saved
    // Results with other optics are a different puzzle. Older results had no optics: the defaults.
    const key = x => JSON.stringify(fitOptics(x.level, x.optics || AT.opticsDefault));
    const same = all.filter(x => x.level === r.level && x.difficulty === r.difficulty && x.seed === r.seed && key(x) === key(r));
    const best = Math.max(...same.map(x => x.score));
    return { best, isNew: r.score === best && same.filter(x => x.score === best).length === 1, count: same.length, failed };
  }

  function render() {
    AT.facetReturn.render(bench);
    const st = bench.state(), cfg = bench.cfg;
    if (st.done && !saved && assess && !(quiz && quiz.done)) { if (!quiz) openQuiz(); }
    else if (st.done && !saved) {
      const s = scoreNow();
      // Scoring version 2 (score.js). A start counts towards Mastery only the first time it is played.
      const firstOnSeed = !results().some(x => x.level === levelId && x.seed === bench.seed);
      saved = keep({ level: levelId, difficulty, seed: bench.seed, optics, score: s.total, max: s.max, moves: st.moves, par: bench.parReal, refPar: bench.par,
        stars: s.stars, time: Math.round(s.time.active), date: new Date().toISOString(), version: s.version, parts: s.parts,
        worst: +s.accuracy.worst.toFixed(3), help: s.independence, faults: s.faults.major.map(f => f.k).concat(s.faults.minor.map(f => f.k)),
        guided: s.guided, mastery: s.masteryAttempt && firstOnSeed, elapsed: Math.round(s.time.elapsed),
        assessment: assess, quiz: quiz ? quiz.right + '/' + quiz.items.length : undefined,
        // Who and which versions (review F1, F2): the trainee chosen when the attempt began.
        trainee: attemptTrainee, versions: AT.VERSION, accuracy: +s.accuracy.frac.toFixed(3), stability: +s.stability.frac.toFixed(3),
        efficiency: +(s.parts.efficiency / AT.scoring.config.weights.efficiency).toFixed(3), practice: s.practice || '',
        counted: s.efficiency.effMoves, travel: +s.efficiency.travel.toFixed(3), excess: +Math.max(0, s.efficiency.travel - s.efficiency.need).toFixed(3), reversals: s.efficiency.reversals });
      dirty = true;
      showBanner(s, st);
    }
    if (dirty) {
      dirty = false;
      const views = cfg.kind === 'lens' ? [] : cfg.meter ? bench.planes.map((_, i) => st.irises[i]) : [st.irises[0]];
      if (cfg.kind === 'lens') drawInstruments(st);
      views.forEach((s, i) => {
        const b = bench.beamAt(s), lit = b.power > 1e-3 * bench.laserPower();
        drawFace($('iris' + i), b, zoom[i] ? CLOSE : WIDE, cfg.irises[i], cfg);
        $('off' + i).textContent = difficulty !== 'guided' ? '' : lit ? T.off(b.u / mm, b.v / mm) : T.noLight;
        describe($('iris' + i), T.irisNames[levelId][i], b);
      });
      const inBeam = st.card !== null;
      // The light falling on the card: the card does not shadow itself, but the block and every aperture before it count.
      const onCard = inBeam ? bench.beamAt(st.card, { card: true }) : null;
      drawFace($('card'), onCard, cfg.cardHalf, null, cfg);
      // In an interferometer the card may stop one arm only.
      const arms = bench.detectors()[0].needs, one = (cfg.mz || cfg.michelson) && arms.some(n => n.free) && !arms.every(n => n.free);
      $('cardText').textContent = inBeam ? `${cardPlace(st.card, st)} ${one ? T.cardOneArm : bench.detectors().every(d => d.needs.every(n => n.free)) ? T.cardAfter : T.cardBlocks}` : T.cardStored;
      if (onCard) describe($('card'), T.cardTitle, onCard); else $('card').setAttribute('aria-label', T.cardTitle + ': ' + T.cardStored);
      $('cardToggle').textContent = inBeam ? T.cardOut : T.cardIn;
      $('cardPos').value = Math.round((inBeam ? st.card : lastCard) * 1000);
      if (!cfg.meter) {
        const at = st.irises[0] - bench.lay.sM2;
        $('railAt').textContent = T.rail.at(at);
        $('railPos').value = Math.round(at * 1000);
      }
      $('block').textContent = st.blocked ? T.unblock : T.block;
      $('block').setAttribute('aria-pressed', st.blocked);
      document.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === st.laser));
      drawBench(st); drawKnobs(st);
      if (view && viewMode === '3d') view.update(bench, st, selected);
      $('moves').textContent = T.movesPar(st.moves, bench.parReal);
      $('explainBtn').disabled = !st.moves || (assess && !saved);
    }
    // The galvo keeps sweeping, so the pupil camera is redrawn about 20 times a second.
    if (cfg.relay && !calm.matches && performance.now() - scanDrawn > 50) {
      scanDrawn = performance.now();
      inst.drawPupil($('iris0'), bench.face(0, false), cfg);
    }
    // Narrow screens: the key reading stays in view at the bottom while the knobs are used (E3).
    $('stickyRead').textContent = (cfg.meter ? $('power').textContent + ' · ' : '') + (st.done ? T.banner.title : st.held > 0 ? T.holding(Math.max(1, Math.ceil(cfg.hold - st.held))) : T.stickyTarget);
    if (cfg.meter) {
      const top = bench.laserPower(), P = st.meter, now = performance.now();
      // The detector floor (1 nW): below it the reading is noise and is shown as such (review E2). The figures
      // change at most five times a second, so they can be read; a jump of more than 2% shows at once.
      if (now - meterShown.at > 200 || Math.abs(P - meterShown.P) > 0.02 * Math.max(P, meterShown.P) || meterShown.bench !== bench) {
        meterShown = { at: now, P, bench };
        $('power').textContent = T.power(P);
        $('meterInfo').textContent = st.blocked ? T.meter.blocked : P < 1e-9 ? T.meter.floor : T.meter.range(AT.siPower(10 ** Math.max(-8, Math.ceil(Math.log10(P) - 1e-9)), 1));
      }
      if (cfg.fiber) {
        // Log scale from 1 nW, as an auto-ranging meter is read across decades.
        const f = Math.log10(Math.max(1e-9, st.meter) / 1e-9) / Math.log10(top / 1e-9);
        $('bar').firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, f))})`;
        $('scaleMid').textContent = AT.siPower(Math.sqrt(top * 1e-9), 2); $('scaleTop').textContent = AT.siPower(top, 1);
        document.querySelector('#meterBox .scale span').textContent = '1 nW';
      } else {
        $('bar').firstElementChild.style.transform = `scaleX(${Math.min(1, st.meter / top)})`;
        $('scaleMid').textContent = AT.siPower(top / 2, 1); $('scaleTop').textContent = AT.siPower(top, 1);
        document.querySelector('#meterBox .scale span').textContent = '0';
      }
    }
    $('clock').textContent = T.clock((st.done ? st.doneTick : st.tick) * cfg.dt);
    const n = note(st);
    if (n !== noteNow) {
      noteNow = n; $('noteText').textContent = n;
      $('note').classList.toggle('done', st.done);
      $('note').classList.toggle('hint', !st.done && !!hint && performance.now() < hint.until);
    }
  }

  // ---------- Explain ----------
  function stateAt(h, k) { return k === 0 ? h.start : h.moves[Math.min(k, h.moves.length) - 1].after; }
  // Small multiples on one shared scale: error after each move, log scale.
  function drawPlot(canvas, h, maxN, k, lo, hi, marks) {
    const norm = bench.cfg.kind === 'lens';
    const cssW = canvas.clientWidth, cssH = canvas.clientHeight, dpr = Math.min(2, root.devicePixelRatio || 1);
    if (!cssW) return;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const c = canvas.getContext('2d'), cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const L = 44, R = 10, Tp = 10, B = 26, w = cssW - L - R, hgt = cssH - Tp - B;
    const X = n => L + (maxN ? n / maxN : 0) * w, Y = e => Tp + (Math.log10(hi) - Math.log10(Math.max(lo, e))) / (Math.log10(hi) - Math.log10(lo)) * hgt;
    canvas._x = { L, w, maxN };
    c.font = '12px "Segoe UI", system-ui, sans-serif'; c.fillStyle = v('--quiet'); c.strokeStyle = v('--grid'); c.lineWidth = 1;
    c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let e = Math.log10(lo); e <= Math.log10(hi) + 1e-9; e++) {
      const y = Math.round(Y(10 ** e)) + 0.5;
      c.beginPath(); c.moveTo(L, y); c.lineTo(L + w, y); c.stroke();
      c.fillText(+(10 ** e * (norm ? 1 : 1000)).toPrecision(1) + '', L - 6, y);
    }
    c.textAlign = 'center'; c.textBaseline = 'top';
    const every = maxN > 40 ? 10 : 5;
    for (let n = 0; n <= maxN; n += every) c.fillText(n, X(n), Tp + hgt + 6);
    // Target line
    const tol = norm ? 1 : AT.tolerance(bench.cfg.target, 1), ty = Y(tol);
    c.strokeStyle = v('--quiet'); c.lineWidth = 1.5; c.setLineDash([6, 4]);
    c.beginPath(); c.moveTo(L, ty); c.lineTo(L + w, ty); c.stroke(); c.setLineDash([]);
    c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText(norm ? T.ex.tolLine : T.ex.target(+(tol * 1000).toFixed(2)), L + w, ty - 3);
    // Cursor
    if (k <= maxN) {
      c.strokeStyle = v('--quiet'); c.lineWidth = 1;
      c.beginPath(); c.moveTo(Math.round(X(k)) + 0.5, Tp); c.lineTo(Math.round(X(k)) + 0.5, Tp + hgt); c.stroke();
    }
    // Moves with a note
    c.fillStyle = v('--ink');
    for (const m of marks) { const x = X(m); c.beginPath(); c.moveTo(x - 4, Tp); c.lineTo(x + 4, Tp); c.lineTo(x, Tp + 6); c.fill(); }
    // Series
    const n = h.moves.length;
    T.ex.series[levelId].forEach((_, i) => {
      const col = v(['--s1', '--s2', '--s3'][i]);
      c.strokeStyle = col; c.lineWidth = 2; c.lineJoin = c.lineCap = 'round';
      c.beginPath();
      for (let j = 0; j <= n; j++) { const x = X(j), y = Y(stateAt(h, j).err[i]); j ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
      const kk = Math.min(k, n), x = X(kk), y = Y(stateAt(h, kk).err[i]);
      c.fillStyle = col; c.strokeStyle = v('--room'); c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); c.stroke();
    });
  }
  function showStep(k) {
    const cfg = bench.cfg, maxN = Math.max(ex.you.moves.length, ex.expert.moves.length);
    k = Math.max(0, Math.min(maxN, k));
    $('exSlider').value = k;
    $('exStepNow').textContent = T.ex.step(k, maxN);
    const all = [ex.you, ex.expert].flatMap(h => [h.start, ...h.moves.map(m => m.after)]).flatMap(s => s.err);
    const hi = 10 ** Math.ceil(Math.log10(Math.max(...all) * 1.05)), lo = cfg.kind === 'lens' ? hi / 1000 : Math.min(1e-5, hi / 1000);
    const marks = ex.notes.filter(n => n.move).map(n => n.move);
    drawPlot($('plotYou'), ex.you, maxN, k, lo, hi, marks);
    drawPlot($('plotPro'), ex.expert, maxN, k, lo, hi, []);
    [['plotYou', ex.you, T.ex.you], ['plotPro', ex.expert, T.ex.expert]].forEach(([id, h, who]) => $(id).setAttribute('aria-label',
      T.ex.plotAlt(who, T.ex.plotTitle[levelId], T.ex.series[levelId], h.start.err, stateAt(h, h.moves.length).err, h.moves.length, cfg.kind === 'lens')));
    const names = T.ex.series[levelId];
    [ex.you, ex.expert].forEach((h, r) => {
      const s = stateAt(h, k);
      s.faces.forEach((f, i) => {
        const o = s.off[i], half = Math.hypot(o.u, o.v) < 1.2 * mm ? CLOSE : WIDE;
        const got = f.kind ? drawInstrument($(`exF${r}${i}`), f, cfg, i, half === CLOSE, true) : undefined;
        if (!f.kind) drawFace($(`exF${r}${i}`), f, half, cfg.irises[Math.min(i, cfg.irises.length - 1)], cfg);
        $(`exC${r}${i}`).textContent = `${r ? T.ex.expert : T.ex.you} · ${names[i]}`;
        describe($(`exF${r}${i}`), `${r ? T.ex.expert : T.ex.you}, ${names[i]}`, f, got);
      });
      $('exRead' + r).textContent = (cfg.kind === 'lens' ? T.ex.readoutNorm : T.ex.readout)(r ? T.ex.expert : T.ex.you, names, s.err, k, h.moves.length);
    });
  }
  function openExplain() {
    const st = bench.state();
    ex = AT.explain({ level: levelId, difficulty, seed: bench.seed, optics }, bench.log, st.tick);
    $('exTitle').textContent = T.ex.title(levelId, T[difficulty], bench.seed);
    $('exScore').textContent = ex.score ? T.ex.score(ex.score) : T.ex.notDone;
    $('exMoves').textContent = T.ex.moves(ex.you.moves.length, ex.expert.moves.length, ex.par);
    $('exPlotTitle').textContent = T.ex.plotTitle[levelId];
    const names = T.ex.series[levelId];
    $('exLegend').innerHTML = names.map((nm, i) => `<span><i style="background:var(--s${i + 1})"></i>${nm}</span>`).join('') + `<span><i class="dash"></i>${bench.cfg.kind === 'lens' ? T.ex.tolLine : T.ex.target(+(AT.tolerance(bench.cfg.target, 1) * 1000).toFixed(2))}</span><span>${bench.cfg.kind === 'lens' ? T.ex.axisNorm : T.ex.axis}</span>`;
    const pts = T.notes.points[levelId];
    $('exNotes').innerHTML = '';
    for (const n of ex.notes) {
      const li = document.createElement('li');
      if (n.move) {
        const b = document.createElement('button');
        b.textContent = T.ex.moveLink(n.move); b.onclick = () => showStep(n.move);
        li.append(b);
      }
      li.append(T.notes[n.key](n, pts));
      $('exNotes').append(li);
    }
    if (!ex.notes.length) $('exNotes').innerHTML = `<li>${T.ex.noNotes}</li>`;
    $('exPhysics').innerHTML = T.physics(levelId, ex.physics);
    $('exMore').innerHTML = moreHtml(st);
    const maxN = Math.max(ex.you.moves.length, ex.expert.moves.length);
    $('exSlider').max = maxN;
    $('explain').hidden = false;
    showStep(ex.you.moves.length);
    $('exClose').focus();
  }
  // Explain extras: the instrument-only expert, the first major mistake, failure diagnosis, questions.
  function moreHtml(st) {
    const M = T.more, t = AT.parTable[levelId] && AT.parTable[levelId][difficulty], G = st.gestures || [];
    let first = null;
    if (st.earlyPower) first = { n: G.filter(g => g.tick < st.earlyPowerTick).length + 1, k: 'earlyPower' };
    G.forEach((g, i) => {
      if (first && first.n <= i + 1) return;
      const after = i + 1 < G.length ? G[i + 1].before : (st.final ? Math.max(...st.final.norm) : g.before);
      const k = g.blocked ? 'blind' : g.before <= 1 && after > 1 ? 'overshoot' : after > 1.5 * g.before + 0.5 ? 'jump' : null;
      if (k) first = { n: i + 1, k };
    });
    const qs = ((T.questions || AT.questions) || {})[levelId] || [];
    return (t ? `<p>${esc(M.observer(t.par, t.time, bench.par))}</p>` : '') +
      `<p>${esc(first ? M.firstMistake(first.n, M.mistakes[first.k]) : M.noMistake)}</p>` +
      `<h3>${esc(M.diagnoseTitle)}</h3><ul>${(T.diagnose[levelId] || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` +
      `<h3>${esc(M.questionsTitle)}</h3>` + qs.map(q => `<details><summary>${esc(q.q)}</summary><p><b>${esc(M.answer)}:</b> ${esc(q.choices[q.answer])}. ${esc(q.why)}</p></details>`).join('');
  }
  function closeExplain() { $('explain').hidden = true; ex = null; $('explainBtn').focus(); }
  $('exClose').textContent = T.ex.close; $('exYouCap').textContent = T.ex.you; $('exProCap').textContent = T.ex.expert;
  $('exStepLabel').textContent = T.ex.stepLabel; $('exNotesTitle').textContent = T.ex.notes; $('exPhysicsTitle').textContent = T.ex.physics;
  $('exClose').onclick = closeExplain;
  $('exSlider').oninput = e => showStep(+e.target.value);
  for (const id of ['plotYou', 'plotPro']) {
    const cv = $(id);
    cv.onpointermove = cv.onpointerdown = e => {
      const g = cv._x; if (!g || !ex) return;
      const r = cv.getBoundingClientRect();
      showStep(Math.round((e.clientX - r.x - g.L) / g.w * g.maxN));
    };
  }
  $('explainBtn').onclick = openExplain;

  // ---------- 3D view ----------
  function setView(mode) {
    viewMode = view ? mode : 'top';
    $('view3dWrap').hidden = viewMode !== '3d'; $('benchView').style.display = viewMode === '3d' ? 'none' : '';
    $('stageBox').classList.toggle('flat', viewMode !== '3d'); // the diagram: its box as tall as the drawing (rc.5)
    $('resetView').hidden = viewMode !== '3d';
    document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === viewMode));
    try { localStorage.setItem(VIEW_KEY, viewMode); } catch (e) { /* private mode */ }
    dirty = true;
  }
  try {
    view = AT.createView3D($('view3d'), { select: k => { selected = k; dirty = true; }, turn: (k, d, id) => act(k, d, id), name: k => T.knobs[k] });
  } catch (e) { view = null; }
  // Without WebGL the diagram is the bench, and a visible line says why (not only a tooltip).
  if (!view) { $('viewSeg').hidden = true; $('benchPanel').title = T.no3d; $('no3dNote').textContent = T.no3d; $('no3dNote').hidden = false; }
  document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => setView(b.dataset.v));
  $('resetView').onclick = () => view.resetView(bench);

  // ---------- Optics settings ----------
  const OPT_KEY = 'alignmentTrainer.optics', C = AT.opticsChoices;
  let OT = T.opt;
  let optics = AT.opticsDefault;
  try { optics = Object.assign({}, AT.opticsDefault, JSON.parse(localStorage.getItem(OPT_KEY)) || {}); } catch (e) { /* private mode */ }
  // The smallest offered hole that the beam fits through, if the chosen one is too small.
  function fitOptics(level, o) {
    o = Object.assign({}, AT.opticsDefault, o);
    const ok = h => AT.holeFits(AT.levels[level], Object.assign({}, o, { hole: h })).fits;
    if (!ok(o.hole)) o.hole = C.hole.find(ok) || C.hole[C.hole.length - 1];
    return o;
  }
  const optLabel = {
    beam: OT.mm, hole: OT.mm, mount: m => OT.mounts[m], lensF: OT.mm, teleF2: OT.mm, lensSize: OT.mm,
    split: OT.splitText, mmLens: x => OT.mmLensText(x, draft), finesse: x => String(x), input: x => OT.inputText[x], extinction: x => x + ' : 1',
    rf: x => Math.round(x / 1e6) + ' MHz', catF: OT.mm, pinhole: x => OT.pinholeText(x, draft), filterF: OT.mm,
    relay: OT.relayText, coupler: x => OT.couplerText(x, draft.beam, draft.lambda), source: x => OT.sourceText[x], objective: x => OT.objText(x, AT.objectives[x]), expand: x => OT.expandText(x, draft.beam * x),
    lambda: x => OT.nm(x, OT.colour[Math.round(x * 1e9)])
  };
  // The settings a level has.
  const optKeys = cfg => ['beam', 'lambda', 'mount'].concat(cfg.irises.length ? ['hole'] : [],
      cfg.cavity ? ['mmLens', 'finesse'] : cfg.polar ? ['input', 'extinction'] : cfg.aom ? ['rf', 'catF'] : cfg.mz ? ['split'] : cfg.filter ? ['pinhole', 'filterF'] : cfg.fiber ? ['coupler'] : cfg.michelson ? ['source'] : cfg.relay ? ['relay', 'lensSize'] : cfg.objective ? ['objective', 'expand'] : cfg.shear ? ['teleF2', 'lensSize'] : cfg.lenses ? ['lensF', 'lensSize'] : []);
  let draft = null;
  function drawSetup() {
    const form = $('setupForm'), cfg = AT.levels[levelId];
    form.innerHTML = '';
    const keys = optKeys(cfg);
    for (const key of keys) {
      const lab = document.createElement('label'), sel = document.createElement('select');
      lab.textContent = OT[key]; lab.htmlFor = sel.id = 'opt_' + key;
      C[key].forEach((v, i) => {
        const o = new Option(optLabel[key](v), i);
        if (key === 'hole' && !AT.holeFits(cfg, Object.assign({}, draft, { hole: v })).fits) {
          o.disabled = true; o.textContent += ` (${OT.tooSmall})`;
        }
        o.selected = v === draft[key];
        sel.add(o);
      });
      sel.onchange = () => { draft[key] = C[key][+sel.value]; draft = fitOptics(levelId, draft); drawSetup(); };
      form.append(lab, sel);
    }
    const c = AT.withOptics(cfg, draft), k = c.knob, perTurn = k.pitch / k.arm;
    const fit = AT.holeFits(cfg, draft), far = (2 * fit.w * 1000).toFixed(1);
    const f = { perTurn: (perTurn * 1000).toFixed(1), range: (perTurn * k.travel * 1000).toFixed(0), mount: draft.mount, far };
    $('setupFacts').textContent = OT.facts(f);
    $('setupHole').textContent = OT.holeNote(f);
  }
  function openSetup() {
    draft = Object.assign({}, optics); drawSetup();
    $('setup').hidden = false; $('setupClose').focus();
  }
  function closeSetup() { $('setup').hidden = true; $('setupBtn').focus(); }
  function applySetup() {
    optics = fitOptics(levelId, draft);
    try { localStorage.setItem(OPT_KEY, JSON.stringify(optics)); } catch (e) { /* private mode */ }
    closeSetup(); begin(levelId, mode(), bench.seed);
  }
  function setupLabels() {
    $('setupTitle').textContent = OT.title; $('setupClose').textContent = OT.close;
    $('setupApply').textContent = OT.apply; $('setupDefaults').textContent = OT.defaults; $('setupNote').textContent = OT.note;
  }
  setupLabels();
  $('setupBtn').onclick = openSetup; $('setupClose').onclick = closeSetup; $('setupApply').onclick = applySetup;
  $('setupDefaults').onclick = () => { draft = fitOptics(levelId, AT.opticsDefault); drawSetup(); };

  // ---------- Session ----------
  /* Assessment (review C6, C9, D1): Hard physics, a 20 s hold, no hints, no Explain until the end,
     the beam drawn only on the instruments, and three questions after the hold. Saved as Hard with
     assessment: true. */
  function meterTitle(cfg) {
    document.querySelector('#meterBox h2').textContent = cfg.fiber ? T.powerFiber : cfg.filter ? T.powerPinhole : cfg.cavity ? T.powerCavity : cfg.polar ? T.powerPort : cfg.aom ? T.powerDouble : T.powerTitle;
  }
  function begin(level, diff, seed) {
    levelId = +level; assess = diff === 'assess'; difficulty = assess ? 'hard' : diff;
    try { attemptTrainee = (localStorage.getItem(NAME_KEY) || '').trim(); } catch (e) { attemptTrainee = ''; }
    optics = fitOptics(levelId, optics);
    bench = AT.createBench({ level: levelId, difficulty, seed, optics, assessment: assess });
    AT.facetReturn.render(bench);
    AT.viewOpts.beam = assess ? false : beamPref;
    quiz = null; $('quiz').hidden = true;
    coach = AT.createCoach(bench);
    dirty = true; zoom = [false, false]; hint = null; saved = null; hintStep = 0; hintAt = -99;
    if (bench.KNOBS.join() !== Object.keys(knobUi).join()) buildKnobs();
    if (!bench.KNOBS.includes(selected)) selected = bench.KNOBS[0];
    buildBench();
    $('lit').setAttribute('stroke', `rgb(${AT.beamColour(optics.lambda)})`);
    if (view) {
      view.build(bench);
      $('viewFocus').innerHTML = view.views(bench).map(([k]) => `<option value="${k}">${esc(T.viewNames[k])}</option>`).join('');
    }
    const cfg = bench.cfg, rail = cfg.irises.some(i => i.rail), lens = cfg.kind === 'lens';
    $('levelSel').value = levelId; $('seedIn').value = seed;
    $('irisTitle').textContent = T.irisTitle[levelId];
    $('instInfo').textContent = T.instInfo(levelId, cfg, bench.info || {});
    T.irisNames[levelId].forEach((n, i) => { $('irisName' + i).textContent = n; });
    $('fig1').hidden = rail; $('railBox').hidden = !rail; $('meterBox').hidden = !cfg.meter;
    document.querySelector('[data-zoom="0"]').hidden = lens && !cfg.irises.length;
    document.querySelector('[data-zoom="1"]').hidden = lens;
    $('irisPanel').classList.toggle('lens', lens); $('irisPanel').classList.toggle('scope', !!cfg.cavity);
    $('focusBox').hidden = !cfg.objective;
    meterTitle(cfg);
    $('meterBox').classList.toggle('fiber', !!cfg.fiber);
    focusWaves = 0; $('focusPos').value = 0; showFocus();
    if (rail) { const r = cfg.irises[0].rail; $('railPos').min = r[0] * 1000; $('railPos').max = r[1] * 1000; }
    $('cardPos').max = Math.round((bench.lay.sEnd - 0.02) * 1000);
    $('hint').hidden = difficulty === 'guided' || assess;
    document.querySelectorAll('[data-d]').forEach(b => b.setAttribute('aria-pressed', b.dataset.d === (assess ? 'assess' : difficulty)));
    document.querySelectorAll('[data-zoom]').forEach(b => { b.textContent = T.closer; });
    if (!$('explain').hidden) closeExplain();
    $('banner').hidden = true;
  }
  function showFocus() {
    const ob = bench.cfg.objective;
    if (ob) $('focusText').textContent = T.focusAt(2 * bench.cfg.laser.lambda * focusWaves / (ob.NA * ob.NA));
  }
  $('focusPos').setAttribute('aria-label', T.focusLabel);
  $('focusPos').oninput = e => { focusWaves = e.target.value / 10; showFocus(); dirty = true; };
  const newSeed = () => 1 + Math.floor(Math.random() * 9999);
  const toggleCard = () => moveCard(bench.state().card === null ? lastCard : null);
  const toggleBlock = () => { bench.setBlocked(!bench.state().blocked); dirty = true; };
  function toggleZoom(i) {
    zoom[i] = !zoom[i]; dirty = true;
    document.querySelector(`[data-zoom="${i}"]`).textContent = zoom[i] ? T.wider : T.closer;
  }
  let hintStep = 0, hintAt = -99;
  function askHint() {
    // What kind of help this is: knob instructions when it names turns, else how to read the bench.
    /* A ladder (review C7): the first press says what to look at; the next ones name the knob and
       the direction (the coach). The ladder starts again after three moves without a hint. */
    const h = coach();
    if (bench.moves() - hintAt >= 3) hintStep = 0;
    hintAt = bench.moves();
    const read = hintStep++ === 0 && T.hintRead[levelId];
    const kind = read ? 'read' : h.turns ? 'direction' : h.key === 'hold' ? 'concept' : 'read';
    bench.hint(kind);
    const cost = difficulty === 'guided' ? 0 : AT.scoring.config.hints[kind];
    hint = { text: T.hintPrefix(cost) + (read ? T.hintRead[levelId] : coachText(h)), until: performance.now() + 15000 };
    dirty = true;
  }
  $('levelSel').onchange = e => begin(e.target.value, mode(), bench.seed);
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => begin(levelId, b.dataset.d, bench.seed));
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { bench.setLaser(b.dataset.p); dirty = true; });
  $('seedIn').onchange = e => { const s = Math.round(+e.target.value); if (s >= 1) begin(levelId, mode(), s); };
  document.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => toggleZoom(+b.dataset.zoom));
  $('iris0').onclick = () => toggleZoom(0); $('iris1').onclick = () => toggleZoom(1);
  $('viewFocus').onchange = e => { if (view) view.focus(bench, e.target.value); };
  $('newStart').onclick = () => begin(levelId, mode(), newSeed());
  $('again').onclick = () => begin(levelId, mode(), bench.seed);
  $('block').onclick = toggleBlock;
  $('hint').onclick = askHint;
  $('cardToggle').onclick = toggleCard;
  $('cardPos').oninput = e => moveCard(e.target.value / 1000);
  $('railPos').oninput = e => moveIris(e.target.value / 1000);
  $('railNear').onclick = () => moveIris(bench.cfg.irises[0].rail[0]);
  $('railFar').onclick = () => moveIris(bench.cfg.irises[0].rail[1]);
  root.addEventListener('resize', () => { dirty = true; if (ex) showStep(+$('exSlider').value); });
  // ---------- Sound: off unless chosen on the progress page ----------
  const SOUND_KEY = 'opticez.sound';
  let soundOn = false, audio = null;
  try { soundOn = localStorage.getItem(SOUND_KEY) === 'on'; } catch (e) { /* private mode */ }
  function beep(notes) {
    if (!soundOn) return;
    try {
      audio = audio || new (root.AudioContext || root.webkitAudioContext)();
      const t0 = audio.currentTime;
      for (const [f, at, len, vol] of notes) {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + 0.01);
        g.gain.exponentialRampToValueAtTime(1e-4, t0 + at + len);
        o.connect(g); g.connect(audio.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.05);
      }
    } catch (e) { /* no audio here */ }
  }
  const chime = () => beep([[660, 0, 0.35, 0.12], [990, 0.12, 0.5, 0.1]]);
  const knock = () => beep([[140, 0, 0.08, 0.15]]);

  // ---------- Assessment questions ----------
  let assess = false, quiz = null, beamPref = true, attemptTrainee = '';
  const mode = () => assess ? 'assess' : difficulty;
  AT.viewOpts = AT.viewOpts || { beam: true };
  try { beamPref = localStorage.getItem('opticez.beam') !== 'off'; } catch (e) { /* private mode */ }
  const scoreNow = () => bench.score(quiz && quiz.done ? { quiz: { right: quiz.right, asked: quiz.items.length } } : undefined);
  function openQuiz() {
    // Three questions from the level's bank, picked and shuffled with this start's number.
    const bank = ((T.questions || AT.questions) || {})[levelId] || [], rng = AT.makeRng(bench.seed * 7 + levelId);
    const order = bank.map((q, i) => ({ i, r: rng.uniform() })).sort((a, b) => a.r - b.r).slice(0, 3);
    const items = order.map(({ i }) => {
      const q = bank[i], idx = q.choices.map((c, k) => ({ k, r: rng.uniform() })).sort((a, b) => a.r - b.r).map(x => x.k);
      return { q, idx, original: AT.questions[levelId][i] };
    });
    quiz = { items, at: 0, right: 0, done: !items.length };
    if (quiz.done) return;
    $('quizTitle').textContent = T.quiz.title;
    $('quiz').hidden = false;
    showQuestion();
  }
  function showQuestion() {
    const it = quiz.items[quiz.at];
    $('quizCount').textContent = T.quiz.count(quiz.at + 1, quiz.items.length);
    $('quizQ').textContent = it.q.q;
    const original = $('quizEnglish');
    original.hidden = !T.questions;
    original.open = false;
    $('quizSource').textContent = T.questions ? it.original.q + '\n' +
      it.idx.map((k,n) => String.fromCharCode(65+n) + '. ' + it.original.choices[k]).join('\n') : '';
    $('quizWhy').textContent = ''; $('quizNext').hidden = true;
    $('quizChoices').innerHTML = it.idx.map((k, n) => `<button data-k="${k}">${esc(String.fromCharCode(65 + n) + '. ' + it.q.choices[k])}</button>`).join('');
    $('quizChoices').querySelector('button').focus({ preventScroll: true });
  }
  $('quizChoices').onclick = e => {
    const b = e.target.closest('button[data-k]');
    if (!b || !$('quizNext').hidden) return;
    const it = quiz.items[quiz.at], ok = +b.dataset.k === it.q.answer;
    if (ok) quiz.right++;
    $('quizChoices').querySelectorAll('button').forEach(x => {
      x.disabled = true; if (+x.dataset.k === it.q.answer) { x.classList.add('right'); x.textContent = '✓ ' + x.textContent; } else if (x === b) { x.classList.add('wrong'); x.textContent = '✗ ' + x.textContent; } // a mark as well as a colour
    });
    $('quizWhy').textContent = (ok ? T.quiz.right : T.quiz.wrong) + ' ' + it.q.why;
    if (T.questions) $('quizSource').textContent += '\n' + it.original.why;
    $('quizNext').textContent = quiz.at + 1 < quiz.items.length ? T.quiz.next : T.quiz.finish;
    $('quizNext').hidden = false; $('quizNext').focus({ preventScroll: true });
  };
  $('quizNext').onclick = () => {
    if (++quiz.at < quiz.items.length) { showQuestion(); return; }
    quiz.done = true; $('quiz').hidden = true; dirty = true;
  };

  // ---------- Aligned banner ----------
  const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const starHtml = n => '★'.repeat(n) + `<span class="off">${'★'.repeat(3 - n)}</span>`;
  let B = T.banner;
  function bannerLabels() {
    $('bannerTitle').textContent = B.title; $('bannerRule').textContent = B.rule;
    $('bannerNext').textContent = B.next; $('bannerAgain').textContent = B.again; $('bannerExplain').textContent = B.explain;
    $('bannerProgress').textContent = B.progress; $('bannerClose').textContent = B.close;
  }
  bannerLabels();
  // The evaluation, explained: each category with what it measured, the reasons for lost points,
  // what the next star needs, a practice suggestion and the history on this level (review C10).
  function scoreHtml(s) {
    const rows = Object.keys(s.parts).map(k => `<tr><th scope="row">${esc(B.parts[k])}</th><td class="num">${s.parts[k]} / ${AT.scoring.config.weights[k]}</td>` +
      `<td class="small">${esc(B.detail[k](s[k], s.faults))}</td></tr>`).join('');
    const faults = s.faults.major.concat(s.faults.minor).map(f => B.faults[f.k]);
    const uniq = [...new Set(faults)].map(t => `${esc(t)}${faults.filter(x => x === t).length > 1 ? ' ×' + faults.filter(x => x === t).length : ''}`);
    const lost = s.lost.map(x => B.lost[x.k] ? B.lost[x.k](x) : '').filter(Boolean);
    const hist = results().filter(r => r.level === levelId && r.difficulty === difficulty && r.version === s.version).slice(-6).map(r => r.score + (r.stars ? '★'.repeat(r.stars) : ''));
    return `<table class="scoreTable"><tbody>${rows}</tbody></table>` +
      (uniq.length ? `<p class="small"><b>${esc(T.banner.faultsTitle)}</b> ${uniq.join('; ')}</p>` : '') +
      (lost.length ? `<ul class="small lostList">${lost.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '') +
      `<p class="small">${esc(B.nextStar(s.next))}${s.practice ? ' ' + esc(B.practice[s.practice]) : ''}</p>` +
      (s.masteryAttempt ? `<p class="small good">${esc(B.mastery)}</p>` : '') +
      (hist.length > 1 ? `<p class="quiet small">${esc(B.history(hist))}</p>` : '');
  }
  function showBanner(s, st) {
    $('bannerStars').innerHTML = starHtml(s.stars);
    $('bannerStars').setAttribute('aria-label', B.stars(s.stars));
    $('bannerLine').textContent = B.line(s, s.efficiency.effMoves, bench.parReal, s.time.active);
    $('bannerScore').innerHTML = scoreHtml(s) + (saved && saved.failed ? `<p class="small warn">${esc(B.saveFailed)}</p>` : '');
    $('bannerNext').hidden = !AT.levels[levelId + 1];
    $('banner').hidden = false;
    ($('bannerNext').hidden ? $('bannerAgain') : $('bannerNext')).focus({ preventScroll: true });
    chime();
  }
  const closeBanner = () => { $('banner').hidden = true; };
  $('bannerNext').onclick = () => begin(levelId + 1, mode(), newSeed());
  $('bannerAgain').onclick = () => begin(levelId, mode(), bench.seed);
  $('bannerExplain').onclick = () => { closeBanner(); openExplain(); };
  $('bannerProgress').onclick = () => { closeBanner(); openProgress(); };
  $('bannerClose').onclick = closeBanner;

  // ---------- Progress page: best stars, export for the instructor, settings, keys ----------
  let P = T.prog;
  const NAME_KEY = 'opticez.name', DIFFS = ['guided', 'bench', 'hard'];
  const MAX = 900; // the maximum under scoring version 1, for old results without one
  // Results from scoring version 1 (stars against par) are kept but never mixed with version 2.
  const current = r => r.version === AT.scoring.config.version;
  const starsOf = r => current(r) ? r.stars : 0;
  const langs = Object.keys(AT.strings);
  const menus = [$('progLang'), $('quickLang')];
  for (const menu of menus) {
    for (const code of langs) {
      const pack = AT.strings[code];
      const opt = new Option(pack.langName + (pack.partial ? ' · ' + pack.partial : ''), code);
      opt.lang = code;
      opt.dir = pack.dir || 'ltr';
      menu.add(opt);
    }
    menu.onchange = () => changeLanguage(menu.value);
  }
  $('progLangBox').hidden = $('quickLang').hidden = langs.length < 2;
  function progressLabels() {
    $('progTitle').textContent = P.title; $('progClose').textContent = P.close; $('progIntro').textContent = P.intro;
    $('progExportTitle').textContent = P.exportTitle; $('progNameLabel').textContent = P.name; $('progExport').textContent = P.export;
    $('progExportHelp').textContent = P.exportHelp; $('progSettingsTitle').textContent = P.settingsTitle;
    document.querySelector('[data-d="assess"]').title = T.assessHelp;
    $('progSoundLabel').textContent = P.sound; $('progBeamLabel').textContent = P.beam;
    $('progBeam').onchange = e => { beamPref = e.target.checked; if (!assess) AT.viewOpts.beam = beamPref; dirty = true;
      try { localStorage.setItem('opticez.beam', beamPref ? 'on' : 'off'); } catch (er) { /* private mode */ } }; $('progLangLabel').textContent = P.language; $('progKeysTitle').textContent = P.keysTitle;
    $('progressBtn').title = T.progressHelp; $('block').title = T.blockHelp;
    $('progKeys').innerHTML = P.keys.map(([k, what]) => `<dt>${esc(k)}</dt><dd>${esc(what)}</dd>`).join('');
    $('repClose').textContent = P.close;
    $('progLangNote').textContent = P.languageNote;
    for (const menu of menus) {
      menu.value = langCode;
      menu.setAttribute('aria-label', P.language);
      menu.title = P.language + ' · ' + P.languageNote;
    }
  }
  progressLabels();
  try { $('progName').value = localStorage.getItem(NAME_KEY) || ''; } catch (e) { /* private mode */ }
  function bestOf() {
    const best = {};
    for (const r of results().filter(current)) {
      const k = r.level + '/' + r.difficulty, n = starsOf(r), b = best[k];
      if (!b || n > b.stars || (n === b.stars && r.score > b.score)) best[k] = { stars: n, score: r.score };
    }
    // Mastery badge: enough mastery attempts on different first-seen starts of the level.
    for (const l of Object.keys(AT.levels)) {
      const seeds = new Set(results().filter(r => current(r) && r.mastery && String(r.level) === l).map(r => r.seed));
      if (seeds.size >= AT.scoring.config.mastery.seeds) best[l + '/mastery'] = seeds.size;
      else if (seeds.size) best[l + '/masteryPart'] = seeds.size;
    }
    return best;
  }
  function progressTable() {
    const best = bestOf(), lv = Object.keys(AT.levels);
    let stars = 0, done = 0;
    const rows = lv.map(l => `<tr><th scope="row">${esc(T.levelNames[l])}${best[l + '/mastery'] ? ` <span class="badge" title="${esc(P.masteryHelp)}">${esc(P.mastery)}</span>`
      : best[l + '/masteryPart'] ? ` <span class="quiet small">${esc(P.masteryPart(best[l + '/masteryPart'], AT.scoring.config.mastery.seeds))}</span>` : ''}</th>` + DIFFS.map(d => {
      const b = best[l + '/' + d];
      if (b) { stars += b.stars; done++; }
      const say = `${T.levelNames[l]}, ${T[d]}: ${b ? P.stars(b.stars) + ', ' + P.best(b.score) : P.none}`;
      return `<td><button data-pl="${l}" data-pd="${d}" aria-label="${esc(say)}">` +
        (b ? `<span class="st">${starHtml(b.stars)}</span> <span class="quiet small">${b.score}</span>` : `<span class="none">${esc(P.none)}</span>`) + '</button></td>';
    }).join('') + '</tr>').join('');
    $('progTable').innerHTML = `<thead><tr><th scope="col">${esc(P.level)}</th>${DIFFS.map(d => `<th scope="col">${esc(T[d])}</th>`).join('')}</tr></thead><tbody>${rows}</tbody>`;
    const old = results().filter(r => !current(r)).length;
    $('progTotal').textContent = P.total(stars, 3 * lv.length * DIFFS.length, done, lv.length * DIFFS.length) + (old ? ' · ' + P.legacy(old) : '');
  }
  function openProgress() {
    progressTable();
    $('progSound').checked = soundOn; fillWho(); $('progBeam').checked = beamPref;
    $('progExportNote').textContent = '';
    $('progress').hidden = false; $('progClose').focus();
  }
  function closeProgress() { $('progress').hidden = true; $('progressBtn').focus(); }
  $('progTable').onclick = e => {
    const b = e.target.closest('button[data-pl]');
    if (b) { $('progress').hidden = true; begin(+b.dataset.pl, b.dataset.pd, newSeed()); }
  };
  $('progressBtn').onclick = openProgress; $('progClose').onclick = closeProgress;
  $('progSound').onchange = e => {
    soundOn = e.target.checked;
    try { localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off'); } catch (err) { /* private mode */ }
    if (soundOn) chime();
  };
  $('progName').oninput = e => { try { localStorage.setItem(NAME_KEY, e.target.value); } catch (err) { /* private mode */ } };
  function changeLanguage(code) {
    if (!langs.includes(code) || code === langCode) return;
    langCode = code;
    try { localStorage.setItem(LANG_KEY, code); } catch (err) { /* session only */ }
    const previous = { parts: T.parts, ui3: T.ui3 };
    const next = AT.language(code);
    for (const k of Object.keys(T)) if (!(k in next)) delete T[k];
    Object.assign(T, next);
    P = T.prog;
    B = T.banner; OT = T.opt;
    setupLabels(); bannerLabels(); reportLabels();
    $('progLv').options[0].textContent = P.lvAll;
    $('progDf').options[0].textContent = P.dfAll;
    $('focusPos').setAttribute('aria-label', T.focusLabel);
    $('instInfo').textContent = T.instInfo(levelId, bench.cfg, bench.info || {});
    document.documentElement.lang = code;
    document.documentElement.dir = T.dir || 'ltr';
    labelControls();
    $('levelSel').value = levelId;
    progressLabels();
    for (const option of $('progLv').options) if (option.value) option.textContent = T.levelNames[option.value];
    for (const option of $('progDf').options) if (option.value) option.textContent = T[option.value];
    if (!$('progress').hidden) {
      progressTable();
      $('progLang').focus({preventScroll: true});
    }
    // Do not call begin(), move a control or replace a running bench.
    buildBench();
    $('lit').setAttribute('stroke', 'rgb(' + AT.beamColour(optics.lambda) + ')');
    for (const spec of bench.knobs) {
      const {el, dial} = knobUi[spec.id], name = T.knobs[spec.id];
      dial.setAttribute('aria-label', name);
      el.querySelector('b').textContent = T.ui3.short[spec.id] || name;
      for (const btn of el.querySelectorAll('[data-dir]'))
        btn.setAttribute('aria-label', T.turnBy(name, stepText(spec.steps[+btn.dataset.step]), +btn.dataset.dir > 0 ? T.cw : T.ccw));
    }
    if (view && view.relabel) view.relabel(previous);
    if (!view) $('benchPanel').title = $('no3dNote').textContent = T.no3d;
    $('irisTitle').textContent = T.irisTitle[levelId];
    T.irisNames[levelId].forEach((n, i) => { $('irisName' + i).textContent = n; });
    document.querySelectorAll('[data-zoom]').forEach(b => { b.textContent = zoom[b.dataset.zoom] ? T.wider : T.closer; });
    meterTitle(bench.cfg);
    AT.facetReturn.render(bench);
    root.dispatchEvent(new Event('opticez-language'));
    dirty = true;
  }
  // Every finished attempt as a CSV file (it opens in Excel), for a lab instructor.
  // The export filters: trainee, level, difficulty, from a date, Exam only (review F2).
  function filtered() {
    const who = $('progWho').value, lv = $('progLv').value, df = $('progDf').value, from = $('progFrom').value, ex = $('progExam').checked;
    return results().filter(r => (who === '*' || (r.trainee || '') === who) && (!lv || String(r.level) === lv) && (!df || r.difficulty === df)
      && (!from || (r.date || '') >= from) && (!ex || r.assessment));
  }
  function exportCsv() {
    const all = filtered(), name = $('progWho').value === '*' ? '' : $('progWho').value;
    if (!all.length) { $('progExportNote').textContent = P.nothing; return null; }
    /* Spreadsheet-safe: a text cell that starts with = + - @ (or a tab or return) gets a leading
       apostrophe so Excel does not run it as a formula; numbers stay numbers. */
    const cell = v => {
      let t = v === undefined || v === null ? '' : String(v);
      if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(t)) t = "'" + t;
      return /[",;\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    };
    const pt = (r, k) => r.parts ? r.parts[k] : '';
    const help = r => r.help ? ['read', 'direction', 'knob', 'solution'].filter(k => r.help[k]).map(k => `${k} ${r.help[k]}`).join(' ') : '';
    const rows = [T.csv].concat(all.map(r => [r.trainee === undefined ? P.legacyName : r.trainee || P.anonymous, r.date, r.level, T.levelNames[r.level] || '', r.difficulty, r.seed, r.score,
      r.max || MAX, r.moves, r.par, starsOf(r), r.time, JSON.stringify(fitOptics(r.level, r.optics || AT.opticsDefault)),
      r.version || 1, pt(r, 'accuracy'), pt(r, 'stability'), pt(r, 'procedure'), pt(r, 'efficiency'), pt(r, 'diagnostic'),
      pt(r, 'independence'), pt(r, 'time'), r.worst ?? '', help(r), (r.faults || []).join(' '), r.mastery ? 'yes' : '',
      r.assessment ? 'yes' : '', r.quiz || '', r.versions ? r.versions.app : '', r.versions ? r.versions.physics : '',
      r.counted ?? '', r.travel ?? '', r.excess ?? '', r.reversals ?? '']));
    return { text: '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n', count: all.length,
      file: `OpticEZ results${name ? ' ' + name.replace(/[\\/:*?"<>|]/g, '') : ''} ${new Date().toISOString().slice(0, 10)}.csv` };
  }
  // Filters and the instructor report (review F2, F3).
  function reportLabels() {
    ['Who', 'Lv', 'Df', 'From', 'Exam'].forEach(k => { $('prog' + k + 'Label').textContent = P[k === 'Exam' ? 'examOnly' : k === 'Who' ? 'who' : k.toLowerCase()]; });
    $('progReport').textContent = P.report; $('repTitle').textContent = P.repTitle; $('repPrint').textContent = P.print; $('repClose').textContent = P.close;
  }
  reportLabels();
  $('progLv').innerHTML = `<option value="">${esc(P.lvAll)}</option>` + Object.keys(AT.levels).map(l => `<option value="${l}">${esc(T.levelNames[l])}</option>`).join('');
  $('progDf').innerHTML = `<option value="">${esc(P.dfAll)}</option>` + DIFFS.map(d => `<option value="${d}">${esc(T[d])}</option>`).join('');
  function fillWho() {
    const names = [...new Set(results().map(r => r.trainee).filter(x => x !== undefined))].sort();
    const keepV = $('progWho').value;
    $('progWho').innerHTML = `<option value="*">${esc(P.allTrainees)}</option>` + names.map(n => `<option value="${esc(n)}">${esc(n || P.anonymous)}</option>`).join('');
    if ([...$('progWho').options].some(o => o.value === keepV)) $('progWho').value = keepV;
  }
  function reportHtml() {
    const all = filtered(), cur = all.filter(current), old = all.length - cur.length, pct = x => Number.isFinite(x) ? Math.round(100 * x) + '%' : '';
    const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
    const rows = [], faults = {}, next = [];
    for (const l of Object.keys(AT.levels)) for (const d of DIFFS) {
      const g = cur.filter(r => String(r.level) === l && r.difficulty === d).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      if (!g.length) continue;
      const assisted = g.filter(r => r.guided || (r.help && (r.help.direction || r.help.knob || r.help.solution)));
      g.forEach(r => (r.faults || []).forEach(f => { faults[f] = (faults[f] || 0) + 1; }));
      const last = g[g.length - 1], seeds = new Set(g.filter(r => r.mastery).map(r => r.seed)).size;
      if (last.practice) next.push(P.repNextItem(`${T.levelNames[l]} (${T[d]})`, T.banner.practice[last.practice]));
      rows.push([T.levelNames[l], T[d] + (g.some(r => r.assessment) ? ' / ' + T.assess : ''), g.length, g.length - assisted.length, assisted.length,
        Math.max(...g.map(r => r.score)), '★'.repeat(Math.max(...g.map(r => r.stars || 0))), pct(mean(g.map(r => r.accuracy).filter(Number.isFinite))),
        pct(mean(g.map(r => r.stability).filter(Number.isFinite))), pct(mean(g.map(r => r.efficiency).filter(Number.isFinite))),
        g.length > 1 ? `${g[0].score} → ${last.score}` : '', seeds >= AT.scoring.config.mastery.seeds ? P.mastery : seeds ? P.masteryPart(seeds, AT.scoring.config.mastery.seeds) : '']);
    }
    const fl = Object.entries(faults).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li>${esc(T.banner.faults[k] || k)}: ${n}</li>`).join('');
    const who = $('progWho').value === '*' ? P.allTrainees : $('progWho').value || P.anonymous;
    return `<p>${esc(P.repIntro(cur.length, who, new Date().toISOString().slice(0, 10)))}</p>` +
      `<table><thead><tr>${P.repHead.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>` +
      rows.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('') + `</tbody></table>` +
      `<h3>${esc(P.repFaults)}</h3>${fl ? `<ul>${fl}</ul>` : `<p>${esc(P.repNone)}</p>`}` +
      `<h3>${esc(P.repNext)}</h3>${next.length ? `<ul>${next.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(P.repNone)}</p>`}` +
      (old ? `<p class="quiet">${esc(P.repLegacy(old))}</p>` : '');
  }
  function openReport() { $('repBody').innerHTML = reportHtml(); $('report').hidden = false; $('repClose').focus(); }
  $('progReport').onclick = openReport;
  $('repClose').onclick = () => { $('report').hidden = true; $('progReport').focus(); };
  $('repPrint').onclick = () => root.print();
  $('progExport').onclick = () => {
    const out = exportCsv();
    if (!out) return;
    const url = URL.createObjectURL(new Blob([out.text], { type: 'text/csv' })), a = document.createElement('a');
    a.setAttribute('href', url); a.download = out.file;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    $('progExportNote').textContent = P.saved(out.count);
  };

  root.addEventListener('keydown', e => {
    if (OVER.some(id => $(id) && !$(id).hidden)) return;
    if (!$('explain').hidden) { if (e.key === 'Escape') closeExplain(); return; }
    if (!$('report').hidden) { if (e.key === 'Escape') $('repClose').click(); return; }
    if (!$('progress').hidden) { if (e.key === 'Escape') closeProgress(); return; }
    if (!$('banner').hidden && e.key === 'Escape') { closeBanner(); e.preventDefault(); return; }
    if (!$('setup').hidden) { if (e.key === 'Escape') closeSetup(); return; }
    if (e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const S = bench.knobs[bench.KNOBS.indexOf(selected)].steps, small = e.shiftKey ? S[2] : S[1];
    const turn = { ArrowRight: small, ArrowLeft: -small, ArrowUp: S[0], ArrowDown: -S[0] }[e.key];
    if (turn) act(selected, turn);
    else if (e.key >= '1' && e.key <= String(bench.KNOBS.length)) { selected = bench.KNOBS[e.key - 1]; knobUi[selected].dial.focus(); dirty = true; }
    else if (e.key === 'c' || e.key === 'C') toggleCard();
    else if (e.key === 'b' || e.key === 'B') toggleBlock();
    else if (e.key === 'l' || e.key === 'L') { bench.setLaser(bench.state().laser === 'low' ? 'full' : 'low'); dirty = true; }
    else if ((e.key === 'h' || e.key === 'H') && difficulty !== 'guided' && !assess) askHint();
    else if ((e.key === 'e' || e.key === 'E') && !$('explainBtn').disabled) openExplain();
    else if (e.key === 'o' || e.key === 'O') openSetup();
    else if ((e.key === 'v' || e.key === 'V') && view) setView(viewMode === '3d' ? 'top' : '3d');
    else if (e.key === 'r' || e.key === 'R') begin(levelId, mode(), bench.seed);
    else if (e.key === 'n' || e.key === 'N') begin(levelId, mode(), newSeed());
    else if (e.key === 'p' || e.key === 'P' || e.key === '?') openProgress();
    else return;
    e.preventDefault();
  });

  // The engine runs on its own fixed clock; drawing follows the screen.
  const OVER = ['feedback', 'about', 'expDlg']; // windows of the other files; they close themselves on Escape
  /* Between two frames at most 0.25 s is credited to the bench. A longer gap (the browser busy, a stall, a hidden tab)
     is not run as one jump: the bench, its clock and the hold timer simply wait, as a frozen screen would. What was
     not credited is counted in clockStats, so that a slow run can be told from a wrong one (rc.6, tests and reports). */
  let before = null, owed = 0;
  const clockStats = { frames: 0, wall_s: 0, credited_s: 0, dropped_s: 0, long_gaps: 0, longest_gap_s: 0 };
  function frame(now) {
    const gap = before === null ? 0 : Math.max(0, (now - before) / 1000), use = Math.min(0.25, gap);
    owed += use; before = now;
    clockStats.frames++; clockStats.wall_s += gap; clockStats.credited_s += use;
    if (gap > 0.25) { clockStats.dropped_s += gap - 0.25; clockStats.long_gaps++; }
    if (gap > clockStats.longest_gap_s) clockStats.longest_gap_s = gap;
    // Reading an explanation, the optics panel or the progress page, or the tab hidden: paused, so
    // that time is not counted (the bench stands still meanwhile).
    const away = !$('explain').hidden || !$('report').hidden || !$('setup').hidden || !$('progress').hidden || OVER.some(id => !$(id).hidden) || document.hidden;
    if (away !== bench.state().paused && !bench.state().done) bench.setPaused(away);
    while (owed >= bench.cfg.dt) { bench.tick(); owed -= bench.cfg.dt; }
    if (bench.level.settle || bench.level.drift || bench.level.slope) dirty = true;
    render();
    if (view && viewMode === '3d') view.render();
    requestAnimationFrame(frame);
  }
  let saidView = null;
  try { saidView = localStorage.getItem(VIEW_KEY); } catch (e) { /* private mode */ }
  begin(1, difficulty, newSeed());
  setView(saidView || '3d');
  requestAnimationFrame(frame);

  /* What a feedback report may use of this attempt (feedback.js), and nothing else: no trainee, no other
     results, no hidden errors. exam: an Exam that is not finished yet, during which nothing measured is given. */
  function context() {
    const st = bench.state(), cfg = bench.cfg, exam = assess && !saved, s = !exam && st.done ? scoreNow() : null, own = {}, was = draft;
    draft = optics; for (const k of optKeys(AT.levels[levelId])) own[k] = optics[k];
    const opticsText = Object.keys(own).map(k => `${OT[k]}: ${optLabel[k](own[k])}`).join('; '); draft = was;
    const hints = bench.log.filter(e => e.type === 'hint').length;
    return { level: levelId, mode: mode(), seed: bench.seed, optics: own, opticsText, exam, moves: st.moves, ticks: st.done ? st.doneTick : st.tick, dt: cfg.dt,
      log: exam ? null : bench.log.filter(e => e.type !== 'pause').map(e => Object.assign({}, e, e.gesture === undefined ? {} : { gesture: String(e.gesture) })),
      performance: exam ? null : { completed: st.done, active_time_s: +(s ? s.time.active : st.tick * cfg.dt).toFixed(1), adjustments: s ? s.efficiency.effMoves : st.moves, hints,
        excess_travel_turns: s ? +Math.max(0, s.efficiency.travel - s.efficiency.need).toFixed(3) : undefined, reversals: s ? s.efficiency.reversals : undefined,
        final_accuracy: s ? +s.accuracy.frac.toFixed(3) : undefined, stability: s ? +s.stability.frac.toFixed(3) : undefined, score: s ? s.total : undefined, stars: s ? s.stars : undefined } };
  }
  // For the interface test.
  AT.app = { clockStats: () => Object.assign({}, clockStats), context, openProgress, closeProgress, exportCsv, openReport, showBanner, closeBanner, get soundOn() { return soundOn; }, openSetup, closeSetup, applySetup, optics: () => optics, setView, get view() { return view; }, begin, act, moveCard, moveIris, toggleZoom, openExplain, closeExplain, showStep, askHint,
    render: () => { dirty = true; render(); }, get bench() { return bench; }, get topDrawnTo() { return topDrawnTo; }, drawInstrument };
})(globalThis);
