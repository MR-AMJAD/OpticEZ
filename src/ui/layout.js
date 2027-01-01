/* RC.3 page arrangement over app.js: the experiment chooser, camera buttons and close-ups, display
   options, the adjustment screws grouped by mount, the link between a screw on the bench and its control,
   and the power history. It reads what the app and the 3D view already show and changes no reading. */
(function (root) {
  'use strict';
  const AT = root.AT, A = AT.app, $ = id => document.getElementById(id), T = AT.T, O = AT.view3dOptions;
  let U = T.ui3;
  const V = () => A.view, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  document.querySelectorAll('[data-x]').forEach(e => { e.textContent = U[e.dataset.x]; });
  $('optQ').innerHTML = Object.entries(U.qualities).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  $('optAir').innerHTML = Object.entries(U.airs).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  $('knobNote').textContent = U.knobNote;

  // ---------- Cameras: three fixed views as buttons, the close-ups in one list ----------
  document.querySelectorAll('#cams [data-c]').forEach(b => { b.textContent = T.viewNames[b.dataset.c]; b.onclick = () => { if (V()) V().go(b.dataset.c); }; });
  function closeUps() {
    const sel = $('viewFocus'); if (!V() || sel.querySelector('optgroup')) return; // already arranged (also stops the observer seeing its own change)
    const keep = [...sel.options].map(o => o.value).filter(Boolean), parts = V().parts();
    sel.innerHTML = `<option value="" disabled>${U.closeup}</option>` + keep.map(k => `<option value="${k}">${esc(T.viewNames[k] || k)}</option>`).join('')
      + `<optgroup label="${U.parts}">${parts.map(p => `<option value="part:${p.id}">${esc(U.groups[p.id] || p.name)}</option>`).join('')}</optgroup>`;
    sel.value = '';
  }
  new MutationObserver(closeUps).observe($('viewFocus'), { childList: true });
  $('viewFocus').onchange = e => { if (V() && e.target.value) V().go(e.target.value); };
  $('view3d').addEventListener('camera', e => {
    document.querySelectorAll('#cams [data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === e.detail));
    const sel = $('viewFocus'); sel.value = [...sel.options].some(o => o.value === e.detail) && !/^(overview|top|side)$/.test(e.detail) ? e.detail : '';
  });

  // The how-to line goes once the bench has been used.
  ['pointerdown', 'wheel'].forEach(k => $('view3d').addEventListener(k, () => { const h = document.querySelector('.help3d'); if (h) h.classList.add('gone'); }, { once: true, passive: true }));

  // ---------- Larger instruments: more room for the pictures, less for the bench ----------
  const enlarge = on => { document.querySelector('main').classList.toggle('big', on); $('enlargeBtn').setAttribute('aria-pressed', on); $('enlargeBtn').textContent = on ? U.smaller : U.enlarge; root.dispatchEvent(new Event('resize')); };
  $('enlargeBtn').onclick = () => enlarge($('enlargeBtn').getAttribute('aria-pressed') !== 'true'); enlarge(false);

  // ---------- Display options ----------
  const allowCut = () => !V() || V().cutawayAllowed;
  function badges() { $('magBadge').hidden = !O.magnify; $('airBadge').hidden = O.air === 'teaching'; $('cutBadge').hidden = !(O.cutaway && allowCut()); $('optCut').disabled = !allowCut(); $('optCut').title = allowCut() ? '' : U.cutawayOff; }
  ['magBadge', 'airBadge', 'cutBadge'].forEach(k => { $(k).textContent = U[k]; });
  const opt = (k, v) => { if (V()) V().setOption(k, v); else O[k] = v; badges(); };
  $('optQ').value = O.quality; $('optQ').onchange = e => opt('quality', e.target.value);
  $('optAir').value = O.air; $('optAir').onchange = e => opt('air', e.target.value);
  $('optMag').checked = O.magnify; $('optMag').onchange = e => opt('magnify', e.target.checked);
  $('optCut').checked = O.cutaway; $('optCut').onchange = e => opt('cutaway', e.target.checked);
  $('optLab').checked = O.labels; $('optLab').onchange = e => opt('labels', e.target.checked);
  $('fullBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else $('benchPanel').requestFullscreen(); };
  document.addEventListener('fullscreenchange', () => { $('fullBtn').textContent = document.fullscreenElement ? U.leaveFull : U.fullscreen; });

  // ---------- Adjustments: one block per mount; a screw and its control light up together ----------
  const STEPS = ['1/8', '1/100', '1/1000'];
  $('stepSeg').setAttribute('aria-label', U.step);
  $('stepSeg').innerHTML = STEPS.map((s, i) => `<button data-s="${i}" class="num">${s}</button>`).join('');
  const setStep = i => { $('knobs').dataset.step = i; $('stepSeg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === String(i))); };
  $('stepSeg').onclick = e => { if (e.target.dataset.s) setStep(e.target.dataset.s); }; setStep(1);
  const guess = k => /^m1/.test(k) ? 'm1' : /^m2/.test(k) ? 'm2' : k;
  function arrange() {
    const box = $('knobs'), ks = [...box.children].filter(e => e.classList.contains('knob')); if (!ks.length) return;
    const b = A.bench, groups = new Map();
    b.KNOBS.forEach((k, i) => { const p = V() ? V().partOf(k) || guess(k) : guess(k); if (!groups.has(p)) groups.set(p, []); groups.get(p).push([k, ks[i]]); });
    for (const [p, list] of groups) {
      const m = document.createElement('div'), g = document.createElement('div'); m.className = 'mountBox'; m.dataset.part = p;
      m.innerHTML = `<h3>${esc(U.groups[p] || p)}</h3>`; g.className = 'mountGrid'; g.style.gridTemplateColumns = `repeat(${Math.min(3, list.length)}, minmax(0,1fr))`; m.style.gridColumn = list.length > 2 ? 'span 2' : '';
      list.forEach(([k, el]) => { el.dataset.k = k; const n = el.querySelector('b'); if (n) n.textContent = U.short[k] || T.knobs[k];
        el.onmouseenter = el.onfocusin = () => V() && V().hover(k); el.onmouseleave = el.onfocusout = () => V() && V().hover(null); g.append(el); });
      m.append(g); box.append(m);
    }
    box.style.setProperty('--groups', groups.size);
  }
  new MutationObserver(m => { if (m.some(r => [...r.addedNodes].some(n => n.classList && n.classList.contains('knob')))) arrange(); }).observe($('knobs'), { childList: true });
  $('view3d').addEventListener('knobhover', e => document.querySelectorAll('#knobs .knob').forEach(el => el.classList.toggle('hot', el.dataset.k === e.detail)));

  // ---------- A part chosen on the bench shows its controls ----------
  function tip(id) {
    const ks = A.bench.KNOBS.filter(k => V() && V().partOf(k) === id);
    if (id === 'laser') return U.tips.laser; if (id === 'meter' || id === 'sensor') return U.tips.meter;
    if (!ks.length) return U.tips.fixed;
    if (id === 'coupler') return U.tips.coupler; if (/qwp|hwp/.test(id)) return U.tips.rotation; if (id === 'aom') return U.tips.aom;
    if (ks.some(k => /h$|v$/.test(k))) return U.tips.mount; if (ks.some(k => /rz|cz/.test(k))) return U.tips.rail; if (ks.some(k => /z$|sp|arm/.test(k))) return U.tips.stage; return U.tips.xy;
  }
  $('view3d').addEventListener('part', e => {
    const p = e.detail; document.querySelectorAll('.mountBox').forEach(b => b.classList.toggle('sel', b.dataset.part === p));
    $('partChip').hidden = !p; if (!p) return;
    const info = V().parts().find(x => x.id === p), name = U.groups[p] || info.name, ks = info.knobs.map(k => U.short[k] || T.knobs[k]);
    $('partChip').innerHTML = `<b>${esc(name)}</b><div class="quiet">${esc(tip(p))}</div>${ks.length ? `<div class="small">${esc(ks.join(' \u00b7 '))}</div>` : ''}<button data-close>${U.openClose}</button><button data-x>${U.done}</button>`;
  });
  $('partChip').onclick = e => { if ('x' in e.target.dataset) V().select(null); else if ('close' in e.target.dataset) V().go('part:' + V().selectedPart); };

  // A long task line shows two lines on short screens; a click shows all of it.
  $('noteText').onclick = () => $('note').classList.toggle('open');

  // ---------- Experiments ----------
  const LV = Object.keys(AT.levels);
  function grid() {
    const now = $('levelSel').value;
    $('expGrid').innerHTML = LV.map(l => `<button data-l="${l}"${l === now ? ' class="now" aria-current="true"' : ''}><b>${esc(T.levelNames[l])}</b><small>${esc(U.purpose[l] || '')}</small></button>`).join('');
  }
  $('expBtn').onclick = () => { grid(); $('expDlg').hidden = false; ($('expGrid').querySelector('.now') || $('expClose')).focus(); };
  const shut = () => { $('expDlg').hidden = true; $('expBtn').focus(); };
  $('expClose').onclick = shut;
  $('expGrid').onclick = e => { const b = e.target.closest('button'); if (!b) return; shut(); if (b.dataset.l !== $('levelSel').value) { $('levelSel').value = b.dataset.l; $('levelSel').dispatchEvent(new Event('change')); } };
  $('expDlg').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } });

  // ---------- The reading over the last 30 s, on a labelled axis ----------
  const hist = []; let from = null, level = null, scale = 'log';
  const setScale = s => { scale = s; $('traceScale').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === s)); };
  $('traceScale').onclick = e => { if (e.target.dataset.s) setScale(e.target.dataset.s); }; setScale('log');
  function trace(b, st) {
    const c = $('trace'), w = c.clientWidth, h = c.clientHeight, d = Math.min(2, root.devicePixelRatio || 1); if (!w || !h) return;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    // Real units on both axes: watts from the detector floor (1 nW) or from zero up to the laser power, seconds back from now.
    const g = c.getContext('2d'), top = b.laserPower(), L = 58, B = 20, R = 8, pw = w - L - R, ph = h - B - 12, lo = 1e-9, log = scale === 'log', dec = Math.log10(top / lo);
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.font = '12px Consolas, "Cascadia Mono", monospace'; g.textBaseline = 'middle';
    const yOf = p => 8 + ph * (log ? Math.min(1, Math.max(0, Math.log10(top / Math.max(p, lo)) / dec)) : 1 - Math.min(1, Math.max(0, p / top)));
    const xOf = s => L + pw * (1 + s / 30), ticks = [];
    if (log) for (let e = 0; e <= dec + 0.01; e++) { const p = top / 10 ** e; ticks.push([p, dec < 4 || Math.round(dec - e) % 2 === 1 || e === 0 || Math.round(dec - e) === 0]); }
    else for (let k = 0; k <= 4; k++) ticks.push([top * k / 4, k % 2 === 0]);
    let last = -99; g.lineWidth = 1; g.textAlign = 'right';
    for (const [p, named] of log ? ticks : ticks.reverse()) { const y = Math.round(yOf(p)) + 0.5; g.strokeStyle = '#1b323d'; g.beginPath(); g.moveTo(L, y); g.lineTo(w - R, y); g.stroke();
      if (named && y - last >= 15) { g.fillStyle = '#a3b8c4'; g.fillText(p ? AT.siPower(p, 1) : '0', L - 5, y); last = y; } }
    for (const s of [-30, -20, -10, 0]) { const x = Math.round(xOf(s)) + 0.5; g.strokeStyle = '#1b323d'; g.beginPath(); g.moveTo(x, 8); g.lineTo(x, 8 + ph); g.stroke();
      g.fillStyle = '#a3b8c4'; g.textAlign = s === 0 ? 'right' : s === -30 ? 'left' : 'center'; g.fillText(s ? `\u2212${-s} s` : U.traceAxis[1], s === 0 ? w - 2 : s === -30 ? L - 4 : x, h - 8); }
    g.strokeStyle = '#8fe0f0'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath();
    hist.forEach((p, i) => { const x = L + pw * (300 - hist.length + i) / 299, y = yOf(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  }
  function experimentTitle(l) {
    level = l; $('expName').textContent = T.levelNames[l]; $('expBtn').title = T.levelNames[l]; $('benchTitle').textContent = T.levelNames[l].replace(/^[^:]*:\s*/, ''); $('objective').textContent = U.purpose[l] || '';
  }
  root.addEventListener('opticez-language', () => {
    U = T.ui3;
    for (const m of $('knobs').querySelectorAll('.mountBox'))
      m.querySelector('h3').textContent = U.groups[m.dataset.part] || m.dataset.part;
    for (const opt of $('optAir').options) opt.textContent = U.airs[opt.value];
    $('knobNote').textContent = U.knobNote;
    const focus = $('viewFocus');
    if (focus.querySelector('optgroup')) {
      focus.querySelector('optgroup').label = U.parts;
      const names = new Map(V().parts().map(p => [p.id,p.name]));
      for (const opt of focus.options) {
        const k = opt.value;
        opt.textContent = !k ? U.closeup : k.startsWith('part:') ? U.groups[k.slice(5)] || names.get(k.slice(5)) || opt.textContent : T.viewNames[k] || k;
      }
    }
    document.querySelectorAll('[data-x]').forEach(e => {
      if (e.dataset.x) e.textContent = U[e.dataset.x];
    });
    for (const opt of $('optQ').options) opt.textContent = U.qualities[opt.value];
    document.querySelectorAll('#cams [data-c]').forEach(b => { b.textContent = T.viewNames[b.dataset.c]; });
    $('stepSeg').setAttribute('aria-label', U.step);
    $('fullBtn').textContent = document.fullscreenElement ? U.leaveFull : U.fullscreen;
    $('enlargeBtn').textContent = $('enlargeBtn').getAttribute('aria-pressed') === 'true' ? U.smaller : U.enlarge;
    experimentTitle($('levelSel').value);
    if (!$('expDlg').hidden) grid();
    root.dispatchEvent(new Event('resize'));
  });
  function tick() {
    const b = A.bench; if (!b) return; const st = b.state();
    if (b !== from) { from = b; hist.length = 0; const l = $('levelSel').value; if (l !== level) { experimentTitle(l); } badges(); }
    if (!st.paused && b.cfg.meter && !$('meterBox').hidden ) { if (st.tick * b.cfg.dt > 1) hist.push(Math.max(1e-12, st.meter)); if (hist.length > 300) hist.shift(); trace(b, st); } // the first second is the meter settling
  }
  setInterval(tick, 100);
  tick(); arrange(); closeUps(); badges();
  AT.layout = { setStep, arrange, opt, enlarge };
})(globalThis);
