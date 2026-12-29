/* The instruments: cameras, screens, the oscilloscope, the polarimeter and the port meters. Every picture is
   drawn from what the engine gives for that instrument (bench.face). The engine gives beam positions, sizes, powers,
   mode amplitudes and polarisation states; turning these into pixels (the focal pattern of Level 6, the fringes of
   Levels 8 and 9, the scan of Level 11, exposure, gain, the dark pattern) is done here and is a display choice.

   Four rules hold for all of them.
   1. A beam camera's grey level is proportional to the light on it (linear); a pixel at the end of its range is
      flagged red and the picture says "Saturated". Exposures differ: most are fixed for Low laser power, the focal
      spot (Level 6) is exposed to its brightest pixel and shows the square root of the intensity, the mode camera
      (Level 11) has a stepped gain. The last two say so on the picture.
   2. The curves along the left and bottom edge of a camera are sections through the same pixels: through the
      measured centroid (the yellow cross) where a camera draws one, else central, along the crosshair.
   3. No light gives the dark picture: the sensor's fixed dark pattern, flat sections, fixed reference marks.
   4. A dark picture is the same for every hidden start: its field, marks, notes and gain come only from the chosen
      optics, never from where the beam would be. A picture whose peak is under one grey step counts as dark. */
(function (root) {
  'use strict';
  const AT = root.AT, mm = 1e-3;
  const N = 168; // pixels across a calculated picture
  const WIDE = 9 * mm, CLOSE = 1.6 * mm;
  const UI = '12px "Segoe UI", system-ui, sans-serif', MONO = '12px Consolas, "Cascadia Mono", monospace';
  const INK = '#dce8f0', LINE = 'rgba(150,205,225,.55)', SAT = [235, 40, 40], TRACE = '#6ef29a', PLATE = { qwp: '#7fd3e6', hwp: '#f0c96a' };

  // A fixed grain for the speckle seen on a rough surface, and for a sensor's dark pattern.
  const grain = new Float32Array(N * N);
  (function () {
    const r = AT.makeRng(7), raw = Float32Array.from(grain, () => -Math.log(1 - r.uniform()));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const x1 = (x + 1) % N, y1 = ((y + 1) % N) * N;
      grain[y * N + x] = 0.45 + 0.55 * (raw[y * N + x] + raw[y * N + x1] + raw[y1 + x] + raw[y1 + x1]) / 4;
    }
  })();
  const sheets = {};
  function sheet(n) { // an off-screen picture of n x n pixels
    if (!sheets[n]) { const cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'); sheets[n] = { cv, c, im: c.createImageData(n, n), sig: new Float64Array(n * n) }; }
    return sheets[n];
  }
  const gx = new Float64Array(N), gy = new Float64Array(N);
  const ax = new Float64Array(N), bx = new Float64Array(N), cx = new Float64Array(N), sx = new Float64Array(N), cy = new Float64Array(N), sy = new Float64Array(N);

  // The canvas at the screen's own resolution, drawn in CSS pixels.
  function fit(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight || w, dpr = Math.min(2, root.devicePixelRatio || 1), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (!W) return null;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.setLineDash([]);
    return { c, w, h, size: w, mid: w / 2 };
  }
  // Text on a dark plate, so it reads on any picture. Returns its width.
  function label(c, text, x, y, align, colour, font) {
    c.font = font || UI; c.textBaseline = 'middle';
    const w = c.measureText(text).width, x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    c.fillStyle = 'rgba(7,12,17,.72)'; c.fillRect(x0 - 4, y - 9, w + 8, 18);
    c.fillStyle = colour || INK; c.textAlign = 'left'; c.fillText(text, x0, y + 0.5); c.textBaseline = 'alphabetic';
    return w + 8;
  }
  // A round length near a third of the picture, with its unit.
  function round(half) {
    const t = 0.62 * half, e = 10 ** Math.floor(Math.log10(t)), m = t / e;
    return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * e;
  }
  const len = x => x >= 0.9995e-3 ? `${+(x * 1e3).toPrecision(2)} mm` : x >= 0.9995e-6 ? `${+(x * 1e6).toPrecision(2)} µm` : `${+(x * 1e9).toPrecision(2)} nm`;
  function scaleBar(c, size, half, y) {
    const L = round(half), px = L / half * size / 2, x = size - 9;
    c.strokeStyle = '#f2f7fa'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - px, y); c.lineTo(x, y); c.moveTo(x - px, y - 4); c.lineTo(x - px, y + 4); c.moveTo(x, y - 4); c.lineTo(x, y + 4); c.stroke();
    label(c, len(L), x - px / 2, y + 14, 'center');
  }
  // Fine crosshair with ticks: every fifth one longer.
  function reticle(c, size, half, step, colour) {
    const mid = size / 2, s = mid / half;
    c.strokeStyle = colour || LINE; c.lineWidth = 1; c.beginPath();
    c.moveTo(0, mid); c.lineTo(size, mid); c.moveTo(mid, 0); c.lineTo(mid, size);
    for (let i = 1; i * step < half; i++) for (const q of [-i, i]) {
      const p = mid + q * step * s, l = i % 5 ? 2.5 : 5.5;
      c.moveTo(p, mid - l); c.lineTo(p, mid + l); c.moveTo(mid - l, p); c.lineTo(mid + l, p);
    }
    c.stroke();
  }

  /* A camera. sig: n x n shares of the sensor's full scale, row 0 at the top. o: half (m, half the field),
     colour of the light, cut [u, v] (where the sections run; the centre if left out), root (show the
     square root), tag (exposure note). Returns the frame, and whether a pixel is saturated. */
  const DIM = 1 / 243; // one grey step, as a share of full scale
  let last = null; // the last sensor picture, as signal (1 = full scale), for the tests
  let clipped = false; // whether the last instrument drawn showed light beyond its range
  AT.instrumentSignal = () => last;
  function sensor(canvas, n, o) {
    const S = sheet(n), sig = S.sig, d = S.im.data; let sat = false;
    for (let k = 0, q = 0; k < n * n; k++, q += 4) {
      const raw = sig[k], I = (o.root ? Math.sqrt(Math.max(0, raw)) : raw) + 0.012 * grain[k % (N * N)];
      if (raw >= 1) { sat = true; d[q] = SAT[0]; d[q + 1] = SAT[1]; d[q + 2] = SAT[2]; } else { const g = 12 + 243 * Math.min(1, I); d[q] = d[q + 1] = d[q + 2] = g; }
      d[q + 3] = 255;
    }
    S.c.putImageData(S.im, 0, 0);
    last = { n, sig: S.sig, half: o.half, sat, root: !!o.root, tag: [].concat(o.tag || []).join(', ') };
    clipped = clipped || sat;
    const f = fit(canvas); if (!f) return { sat };
    const { c, size, mid } = f, half = o.half, sc = mid / half;
    c.drawImage(S.cv, 0, 0, size, size);
    reticle(c, size, half, round(half) / 5);
    // Sections through the pixels, up to a fifth of the picture for full scale.
    const cut = o.cut || [0, 0], at = x => Math.max(0, Math.min(n - 1, Math.floor((x / half + 1) / 2 * n)));
    const row = at(-cut[1]), col = at(cut[0]), H = 0.2 * size, C = o.colour, lim = v => Math.min(1, Math.max(0, v)) * H + 1.5;
    c.fillStyle = `rgba(${C},.30)`; c.strokeStyle = `rgb(${C})`; c.lineWidth = 1.4;
    let any = false; for (let k = 0; k < n * n && !any; k++) any = sig[k] > 0;
    if (any) for (const down of [false, true]) {
      const p = i => { const t = (i + 0.5) / n * size, v = lim(down ? sig[i * n + col] : sig[row * n + i]); return down ? [v, t] : [t, size - v]; };
      c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(...p(i)); c.stroke();
      if (down) { c.lineTo(0, size); c.lineTo(0, 0); } else { c.lineTo(size, size); c.lineTo(0, size); } c.fill();
    }
    f.sc = sc; f.sat = sat; f.half = half; f.root = o.root;
    return f;
  }
  // What goes on top of the picture, after the instrument's own marks: scale bar, saturation, exposure notes. o.top:
  // where the notes start, for an instrument with something of its own along the top edge.
  function finish(f, o) {
    if (!f.c) return;
    const { c, size } = f;
    if (size < 120) return; // the small pictures of Explain
    // From 230 px up there is room for the grey scale: what a grey level means, in percent of full scale.
    if (size >= 230) {
      const x = size - 15, y0 = 34, h = 0.36 * size, g = c.createLinearGradient(0, y0 + h, 0, y0);
      for (let i = 0; i <= 8; i++) { const v = i / 8, k = Math.round(12 + 243 * (f.root ? Math.sqrt(v) : v)); g.addColorStop(v, `rgb(${k},${k},${k})`); }
      c.fillStyle = g; c.fillRect(x, y0, 7, h); c.strokeStyle = 'rgba(220,232,240,.6)'; c.lineWidth = 1; c.strokeRect(x - 0.5, y0 - 0.5, 8, h + 1);
      for (const [v, t] of [[1, '100%'], [0.5, '50%'], [0, '0']]) label(c, t, x - 7, y0 + h * (1 - v), 'right', INK, MONO);
    }
    scaleBar(c, size, f.half, size - 0.2 * size - 26);
    let y = o.top || 14;
    if (f.sat) { label(c, o.T.ins.saturated, 9, y, 'left', '#ff8d7d'); y += 21; }
    for (const t of [].concat(o.tag || [])) { label(c, t, 9, y, 'left'); y += 21; }
  }

  /* A face seen by eye. An iris (spec given) has a plate with a hole; light in the hole is what gets through.
     Without a spec it is a plain card. Bright light saturates, as it does to the eye. The target mark shows
     when zoomed in. beam.linear: brightness proportional to the light (the far cards), up to full colour at 1 and
     then paler up to GLARE, where the picture can show no more and is marked as saturated. */
  const GLARE = 1.6;
  function drawFace(canvas, beam, half, spec, cfg) {
    const S = sheet(N), px = 2 * half / N, d = S.im.data, BC = AT.beamColour(cfg.laser.lambda);
    let amp = !beam ? 0 : beam.amp !== undefined ? beam.amp : 8 * beam.bare / cfg.laser.power * (cfg.laser.waist / beam.w) ** 2;
    /* Zoomed in on an iris, the view is exposed like a camera looking at the iris: the spot never
       saturates, so its centre can be judged at full laser power too. At full power the plain view
       glares and the spot looks as big as the hole, as it does to the eye. */
    const contour = !!(spec && half <= CLOSE && beam && !beam.second), lin = beam && beam.linear;
    if (contour) amp = Math.min(amp, 1.2);
    const at = i => (i + 0.5) * px - half;
    let over = false;
    // beam.second: a second spot of the same size (the two arms of an interferometer, two orders).
    const two = beam && beam.second;
    if (amp) for (let i = 0; i < N; i++) {
      gx[i] = Math.exp(-2 * ((at(i) - beam.u) / beam.w) ** 2);
      gy[i] = Math.exp(-2 * ((-at(i) - beam.v) / beam.w) ** 2);
      if (two) { ax[i] = Math.exp(-2 * ((at(i) - two[0]) / beam.w) ** 2); bx[i] = Math.exp(-2 * ((-at(i) - two[1]) / beam.w) ** 2); }
    }
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) {
      const x = at(i), y = -at(j);
      let r = 30, g = 34, b = 39, rough = true; // a dark, low-glare card
      if (spec) {
        const c = Math.sqrt(x * x + y * y);
        rough = c > spec.hole;
        if (!rough) { r = 7; g = 8; b = 9; }
        else if (c < spec.plate) { r = 40; g = 46; b = 53; }
        else { d[k] = 13; d[k + 1] = 17; d[k + 2] = 22; d[k + 3] = 255; continue; }
      }
      let I = amp ? amp * ((beam.firstK ?? 1) * gx[i] * gy[j] + (two ? (beam.secondK ?? 1) * ax[i] * bx[j] : 0)) : 0;
      if (I > 0.002) {
        for (const m of beam.masks) {
          const e = (m.r - Math.hypot(x - m.u, y - m.v)) / (2 * m.blur) + 0.5;
          I *= e < 0 ? 0 : e > 1 ? 1 : e;
        }
        if (rough) I *= lin ? 0.75 + 0.25 * grain[j * N + i] : grain[j * N + i];
        if (lin && I >= GLARE) over = true;
        const t = lin ? Math.min(1, I) : 1 - Math.exp(-I), hot = lin ? Math.min(0.6, Math.max(0, I - 1)) : t * t * t * 0.6;
        r += (BC[0] + (255 - BC[0]) * hot - r) * t; g += (BC[1] + (255 - BC[1]) * hot - g) * t; b += (BC[2] + (255 - BC[2]) * hot - b) * t;
        // Zoomed in: a thin line where the spot is at half its peak, as a beam profiler draws it.
        if (contour && Math.abs(gx[i] * gy[j] - 0.5) < 0.035 && I > 0.05) { r = 235; g = 238; b = 232; }
      }
      d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
    }
    S.c.putImageData(S.im, 0, 0); clipped = clipped || over;
    const f = fit(canvas); if (!f) return f;
    const { c, size, mid } = f, s = mid / half, fine = half < 2 * mm;
    c.drawImage(S.cv, 0, 0, size, size);
    reticle(c, size, half, fine ? 0.1 * mm : 1 * mm, 'rgba(220,229,236,.42)');
    if (spec) {
      c.strokeStyle = '#a9b5be'; c.beginPath(); c.arc(mid, mid, spec.hole * s, 0, 7); c.stroke();
      if (fine) {
        const t = spec.ring ? { r: spec.ring } : cfg.target;
        c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath();
        if (t.r) c.arc(mid, mid, t.r * s, 0, 7); else c.rect(mid - t.u * s, mid - t.v * s, 2 * t.u * s, 2 * t.v * s);
        c.stroke();
      }
    }
    if (size > 120) scaleBar(c, size, half, size - 28);
    f.half = half; f.sc = s; f.sat = over;
    return f;
  }

  /* env(): what the page adds that the engine does not know: T (words), phase (where the galvo is in its
     sweep, -1 to 1), focus (the focus slider, in waves of defocus). full: figures that Bench, Hard and the
     Exam keep to themselves may be written on the picture (Guided, and Explain after the attempt). */
  AT.instruments = env => {
    const words = () => env().T;
    // For the tests: where the last splitter picture put its dashed mark, what the last polarimeter drew (canvas
    // pixels, y down) and the last scope trace (one value per column, as a share of the light sent in).
    let leakMark = null, ellipseDrawn = null, scopeTrace = null;
    /* Beam profiler (Levels 3, 4 and, through the aperture, 6): exposed so that the beam at Low nearly fills
       the range. Yellow cross: the centroid. Circle: the target at the reference cross. */
    function drawCamera(canvas, b, cfg, over) {
      const half = b.spec.half, px = 2 * half / N, low = cfg.laser.power * cfg.laser.low, k = 0.85 * b.power / low, sig = sheet(N).sig;
      for (let i = 0; i < N; i++) {
        const x = (i + 0.5) * px - half;
        gx[i] = Math.exp(-2 * (x - b.u) ** 2 / (b.w * b.w)); gy[i] = k * Math.exp(-2 * (-x - b.v) ** 2 / (b.w * b.w));
      }
      for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) sig[q] = gy[j] * gx[i];
      const lit = b.power > 1e-3 * low, o = { T: words(), half, colour: AT.beamColour(cfg.laser.lambda), cut: lit ? [b.u, b.v] : null };
      const f = sensor(canvas, N, o); if (!f.c) return f.sat;
      const { c, mid, sc } = f;
      if (over) over(f);
      c.strokeStyle = 'rgba(127,211,230,.95)'; c.lineWidth = 1.2; c.beginPath(); c.arc(mid, mid, Math.max(2.5, b.spec.tol * sc), 0, 7); c.stroke();
      if (lit) {
        const x = mid + b.u * sc, y = mid - b.v * sc;
        c.strokeStyle = '#ffd34d'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke();
      }
      finish(f, o);
      return f.sat;
    }
    /* The shear plate's ground-glass screen (Levels 4 and 5), seen by eye: two copies of the beam, sheared
       sideways by s, interfere where they overlap. Phase difference k(s x / R + 2 n alpha y): straight
       fringes, along the reference line when the wavefront is flat (R infinite), turned by
       arctan(s / (2 n alpha R)) otherwise. */
    function drawShear(canvas, b, cfg) {
      const S = sheet(N), sh = b.spec, half = 6 * mm, px = 2 * half / N, d = S.im.data, C = AT.beamColour(cfg.laser.lambda);
      const kx = 2 * Math.PI / b.lambda * sh.s / b.R || 0, ky = 2 * Math.PI / b.lambda * 2 * sh.n * sh.wedge;
      const low = cfg.laser.power * cfg.laser.low, k = b.power / low * 0.3, w2 = b.w * b.w;
      let over = false;
      // Separable: each copy is a product of x and y Gaussians, and cos(a + b) = cos a cos b - sin a sin b.
      for (let i = 0; i < N; i++) {
        const x = (i + 0.5) * px - half, y = -x;
        ax[i] = Math.exp(-2 * (x + sh.s / 2) ** 2 / w2); bx[i] = Math.exp(-2 * (x - sh.s / 2) ** 2 / w2);
        cx[i] = Math.cos(kx * x); sx[i] = Math.sin(kx * x);
        gy[i] = k * Math.exp(-2 * y * y / w2); cy[i] = Math.cos(ky * y); sy[i] = Math.sin(ky * y);
      }
      for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q += 4) {
        const I = gy[j] * (ax[i] + bx[i] + 2 * Math.sqrt(ax[i] * bx[i]) * (cx[i] * cy[j] - sx[i] * sy[j])) * (0.75 + 0.25 * grain[j * N + i]);
        if (I >= GLARE) over = true;
        const t = Math.min(1, I), hot = Math.min(0.6, Math.max(0, I - 1));
        d[q] = 26 + (C[0] + (255 - C[0]) * hot - 26) * t; d[q + 1] = 30 + (C[1] + (255 - C[1]) * hot - 30) * t;
        d[q + 2] = 35 + (C[2] + (255 - C[2]) * hot - 35) * t; d[q + 3] = 255;
      }
      S.c.putImageData(S.im, 0, 0); clipped = clipped || over;
      const f = fit(canvas); if (!f) return;
      const { c, size, mid } = f;
      c.drawImage(S.cv, 0, 0, size, size);
      c.strokeStyle = 'rgba(5,9,13,.85)'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(6, mid); c.lineTo(size - 6, mid); c.stroke();
      c.strokeStyle = '#eef5f9'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(6, mid); c.lineTo(size - 6, mid); c.stroke();
      label(c, words().shearLine, 9, 14, 'left');
      if (over && size >= 120) label(c, words().ins.saturated, 9, 35, 'left', '#ff8d7d');
      scaleBar(c, size, half, size - 28);
    }
    // The back-reflection iris, seen from the lens: a faint, wide disc on the plate.
    function drawBack(canvas, b, half, cfg) {
      const ref = cfg.back.reflect * cfg.laser.power * cfg.laser.low;
      drawFace(canvas, Object.assign({}, b, { amp: b.power ? 1.7 * Math.sqrt(b.power / ref) : 0 }), half, Object.assign({ ring: cfg.back.tol }, b.spec), cfg);
    }
    /* Level 5, the pupil camera: a camera in the objective pupil plane. The galvo sweeps the beam to and fro;
       the camera shows the faint streak the beam leaves over a sweep and the spot where it is now. The bar at
       the top shows the galvo angle now, so the spot can be seen to move with it or against it. Dashed: the
       pupil, and the 2% walk allowed. */
    function drawPupil(canvas, b, cfg) {
      const phase = env().phase, half = b.spec.half, px = 2 * half / N, low = cfg.laser.power * cfg.laser.low, sig = sheet(N).sig;
      const k = b.power / low * 0.85, w2 = b.w * b.w, now = b.sweep * phase, K = 24;
      for (let i = 0; i < N; i++) {
        const x = (i + 0.5) * px - half;
        let avg = 0;
        for (let q = 0; q < K; q++) avg += Math.exp(-2 * (x - b.sweep * Math.sin(2 * Math.PI * (q + 0.5) / K)) ** 2 / w2);
        gx[i] = 0.3 * avg / K + 0.7 * Math.exp(-2 * (x - now) ** 2 / w2);
        gy[i] = k * Math.exp(-2 * x * x / w2);
      }
      for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) sig[q] = gy[j] * gx[i];
      const o = { T: words(), half, colour: AT.beamColour(cfg.laser.lambda), top: 50 }, f = sensor(canvas, N, o); if (!f.c) return; // the galvo bar and its name are above
      const { c, size, mid, sc } = f;
      c.strokeStyle = 'rgba(127,211,230,.95)'; c.lineWidth = 1.2; c.setLineDash([4, 3]);
      c.beginPath(); c.arc(mid, mid, b.pupil / 2 * sc, 0, 7); c.stroke();
      const t = b.tol / 2 * sc;
      c.beginPath(); c.moveTo(mid - t, mid - 16); c.lineTo(mid - t, mid + 16); c.moveTo(mid + t, mid - 16); c.lineTo(mid + t, mid + 16); c.stroke(); c.setLineDash([]);
      // The galvo angle now.
      const G = 0.3 * size, gxm = size < 230 ? mid : mid - 12;
      c.fillStyle = 'rgba(7,12,17,.72)'; c.fillRect(gxm - G - 6, 5, 2 * G + 12, 14); c.fillStyle = 'rgba(220,232,240,.35)'; c.fillRect(gxm - G, 11, 2 * G, 2); c.fillRect(gxm - 0.5, 8, 1, 8);
      c.fillStyle = '#ffd34d'; c.fillRect(gxm + phase * G - 2.5, 7, 5, 10);
      finish(f, o);
      label(c, words().galvoNow, gxm, 29, 'center');
    }
    /* Level 6, the back aperture: a camera looking at the back of the objective. The aperture is the clear
       circle; light outside it falls on the housing. */
    function drawAperture(canvas, b, cfg) {
      const half = 1.5 * b.aperture;
      return drawCamera(canvas, Object.assign({}, b, { spec: { half, tol: b.spec.decentreTol } }), cfg, f => {
        const { c, size, mid } = f, r = b.aperture * f.sc;
        c.fillStyle = 'rgba(38,46,55,.55)'; c.beginPath(); c.rect(0, 0, size, size); c.arc(mid, mid, r, 0, 2 * Math.PI, true); c.fill();
        c.strokeStyle = '#d3dde4'; c.lineWidth = 2; c.beginPath(); c.arc(mid, mid, r, 0, 7); c.stroke();
      });
    }
    /* Level 6, the focal spot: the intensity at the focus, from an FFT of the field in the back aperture
       (AT.optics.focalSpot), shown 64 of 128 pixels across, exposed to its brightest pixel. The picture shows
       the square root of the intensity, so that the tail of a comatic spot can be seen; the sections are
       linear, and central (along the objective's axis). Both are relative to the brightest pixel, so the picture
       tells the shape of the spot and nothing about its power; both facts are written on it. Moving the focus slider adds defocus. The cross marks where the focus should be; a decentred
       beam walks off it as the focus moves. */
    const FN = 128, FM = 24, FC = 64, spotCache = new Map();
    function focalSpot(o) {
      const key = JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v);
      if (!spotCache.has(key)) {
        if (spotCache.size > 60) spotCache.clear();
        spotCache.set(key, AT.optics.focalSpot(Object.assign({ n: FN, m: FM }, o)));
      }
      return spotCache.get(key);
    }
    function focusOf(b) {
      const I = focalSpot({ w: b.w, dx: b.dx, dy: b.dy, cu: b.coma[0], cv: b.coma[1], defocus: env().focus });
      const ref = focalSpot({ w: b.w, dx: 0, dy: 0, cu: 0, cv: 0, defocus: 0 })[FN / 2 * FN + FN / 2];
      let peak = 0, sx = 0, sy = 0, sum = 0;
      for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
        const v = I[j * FN + i]; if (v > peak) peak = v;
        sum += v; sx += v * (i - FN / 2); sy += v * (FN / 2 - j);
      }
      const px = b.lambda / b.spec.NA * FM / (2 * FN); // focal plane pixel (m)
      return { I, ref, peak: peak / ref, x: sx / sum * px, y: sy / sum * px, px };
    }
    function drawFocus(canvas, b, cfg) {
      const F = focusOf(b), s0 = (FN - FC) / 2, sig = sheet(FC).sig, lit = b.power > 0 ? 0.92 / (F.peak * F.ref) : 0;
      for (let j = 0, q = 0; j < FC; j++) for (let i = 0; i < FC; i++, q++) sig[q] = Math.max(0, F.I[(j + s0) * FN + i + s0] * lit);
      // Pixel i holds the light at (i - FC/2) px, so the axis runs through the middle of pixel FC/2.
      const o = { T: words(), half: FC / 2 * F.px, colour: AT.beamColour(cfg.laser.lambda), root: true, tag: words().ins.focusTag };
      finish(sensor(canvas, FC, o), o);
      return F;
    }
    /* Level 7: a cap with a cross on the coupling lens, to see where the beam meets the lens. The ring is how
       far off centre the beam may be for the fiber angle to be in tolerance. */
    function drawTarget(canvas, b, cfg) {
      const f = drawFace(canvas, b, 4 * mm, null, cfg); if (!f) return;
      const { c, mid, sc } = f;
      c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(mid, mid, Math.max(2, b.tol * sc), 0, 2 * Math.PI); c.stroke();
    }
    // Level 7: the far end of the fiber shines on a card; the spot is as bright as the coupled power.
    function drawFiberOut(canvas, b, cfg) {
      const low = cfg.laser.power * cfg.laser.low;
      drawFace(canvas, Object.assign({}, b, { amp: b.power ? 5 * b.power / low : 0 }), 8 * mm, null, cfg);
    }
    const sinc = x => Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x;
    /* Level 8, the interference camera. Both beams have the same Gaussian profile; their path difference is
       OPD + 2(a_x x + a_y y), so straight fringes lambda/(2a) apart, with the contrast V(OPD) of the source at
       each point. Fringes finer than the pixels average out in each pixel. Each arm comes at its own power:
       with one arm stopped the other beam is left alone, at a quarter of the brightest fringe. */
    function drawFringes(canvas, b, cfg) {
      const half = 6 * mm, px = 2 * half / N, low = cfg.laser.power * cfg.laser.low, w2 = b.w * b.w, sig = sheet(N).sig;
      const J = b.weights.map(p => p / low * 0.92), sum = J[0] + J[1], cross = 2 * Math.sqrt(J[0] * J[1]);
      const fx = 2 * b.a[0] / b.lambda, fy = 2 * b.a[1] / b.lambda, wash = sinc(Math.PI * fx * px) * sinc(Math.PI * fy * px);
      const cc = (Math.PI * b.dnu / 299792458) ** 2 / (4 * Math.LN2);
      for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) {
        const x = (i + 0.5) * px - half, y = half - (j + 0.5) * px, opd = b.opd + 2 * (b.a[0] * x + b.a[1] * y);
        sig[q] = Math.exp(-2 * (x * x + y * y) / w2) * (sum + cross * wash * Math.exp(-cc * opd * opd) * Math.cos(2 * Math.PI * opd / b.lambda));
      }
      const o = { T: words(), half, colour: AT.beamColour(b.lambda) };
      finish(sensor(canvas, N, o), o);
    }
    /* Level 9, the interference camera after BS2. Arm A centred, arm B shifted and tilted: the two fields add,
       I = IA + IB + 2 sqrt(IA IB) cos(phase), the phase growing across the picture with the tilt. */
    function drawMz(canvas, b, cfg) {
      const half = 3 * mm, px = 2 * half / N, w2 = b.w * b.w, sig = sheet(N).sig;
      const low = cfg.laser.power * cfg.laser.low, k = 0.92 / low, kx = 2 * Math.PI * b.th[0] / b.lambda, ky = 2 * Math.PI * b.th[1] / b.lambda;
      const wash = sinc(kx * px / 2) * sinc(ky * px / 2);
      for (let i = 0; i < N; i++) {
        const x = (i + 0.5) * px - half;
        ax[i] = Math.exp(-2 * x * x / w2); bx[i] = Math.exp(-2 * (x - b.shift[0]) ** 2 / w2);
        gy[i] = Math.exp(-2 * x * x / w2); gx[i] = Math.exp(-2 * (-x - b.shift[1]) ** 2 / w2);
        cx[i] = Math.cos(kx * x); sx[i] = Math.sin(kx * x); cy[i] = Math.cos(-ky * x); sy[i] = Math.sin(-ky * x);
      }
      const c0 = Math.cos(b.phase), s0 = Math.sin(b.phase);
      for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) {
        const IA = b.pA * ax[i] * gy[j], IB = b.pB * bx[i] * gx[j];
        // cos(kx x + ky y + phase), expanded so each factor depends on one axis.
        const cxy = cx[i] * cy[j] - sx[i] * sy[j], sxy = sx[i] * cy[j] + cx[i] * sy[j];
        sig[q] = k * (IA + IB + 2 * wash * Math.sqrt(IA * IB) * (cxy * c0 - sxy * s0));
      }
      const o = { T: words(), half, colour: AT.beamColour(b.lambda) };
      finish(sensor(canvas, N, o), o);
    }
    /* Two spots on a card seen by eye, brightness proportional to the light in each: the far cards of the
       interferometers (the sum of the two beams, averaged over their phase) and the AOM's first pass. */
    function drawTwoSpots(canvas, b, cfg, full) {
      const low = cfg.laser.power * cfg.laser.low, W = b.weights || [b.power, b.power], top = Math.max(W[0], W[1]);
      if (b.ring) return drawSweep(canvas, b, cfg, W, low, full);
      // Two arms of a quarter of the laser each: exposed for their sum, so spots lying on each other stay in range.
      const amp = b.power && top > 0 ? 0.92 * top / (b.arms ? low / 2 : low) : 0, half = b.half || 15 * mm;
      const f = drawFace(canvas, { u: b.spots[0][0], v: b.spots[0][1], second: b.spots[1], firstK: top ? W[0] / top : 0, secondK: top ? W[1] / top : 0, w: b.w, amp, linear: true, masks: [] }, half, null, cfg);
      if (!f) return;
      if (f.sat && f.size >= 120) label(f.c, words().ins.saturated, 9, b.eta === undefined ? 14 : 0.2 * f.size + 18, 'left', '#ff8d7d');
      if (b.eta === undefined) return;
      /* The names of the orders are fixed marks: they stand where each order falls for this wavelength and RF, lit
         or not. The name of an order that gets no light is grey. */
      const name = (p, i) => label(f.c, words().ins.orders[i], Math.max(30, Math.min(f.size - 30, f.mid + p[0] * f.sc)), f.mid + Math.max(24, b.w * f.sc * 1.5), 'center', W[i] > DIM * low ? INK : '#8496a3');
      if (!(b.power > 0)) { b.spots.forEach(name); return; }
      // The diffraction orders: a section through both spots, and their names.
      const { c, size, mid, sc } = f, H = 0.2 * size, C = AT.beamColour(cfg.laser.lambda), I = b.power / low;
      c.fillStyle = `rgba(${C},.30)`; c.strokeStyle = `rgb(${C})`; c.lineWidth = 1.4; c.beginPath();
      for (let x = 0; x <= size; x++) {
        const u = (x - mid) / sc; let v = 0;
        b.spots.forEach((p, i) => { v += W[i] / low * Math.exp(-2 * ((u - p[0]) / b.w) ** 2); });
        c.lineTo(x, 2 + H - Math.min(1, v) * H + 1);
      }
      c.stroke(); c.lineTo(size, H + 4); c.lineTo(0, H + 4); c.fill();
      b.spots.forEach((p, i) => { const x = Math.max(30, Math.min(size - 30, mid + p[0] * sc)); name(p, i);
        if (full && I > 0) label(c, (100 * W[i] / b.power).toFixed(1) + '%', x, mid + Math.max(24, b.w * sc * 1.5) + 19, 'center', INK, MONO); });
    }
    /* Level 13, the output camera, one exposure at each end of the RF sweep: each spot at its own place and
       power (a double exposure adds). Ring: where the output must sit (the fiber after the double pass).
       The engine makes the field wide enough for this start's spots, so while nothing can be seen the picture
       uses a field that follows from the ring alone: the scale bar must not tell how far off the start is. */
    function drawSweep(canvas, b, cfg, W, low, full) {
      const lit = b.power > 0, k = W.map(p => lit ? 0.62 * p / low : 0), half = Math.max(...k) >= DIM ? b.half : Math.max(1.5 * mm, 1.6 * b.ring);
      const px = 2 * half / N, sig = sheet(N).sig, w2 = b.w * b.w, g = (t, m) => Math.exp(-2 * (t - m) ** 2 / w2), [P, Q] = b.spots;
      for (let i = 0; i < N; i++) { const x = (i + 0.5) * px - half; ax[i] = g(x, P[0]); bx[i] = g(x, Q[0]); gy[i] = k[0] * g(-x, P[1]); gx[i] = k[1] * g(-x, Q[1]); }
      for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) sig[q] = ax[i] * gy[j] + bx[i] * gx[j];
      const F = b.sweep.map(s => Math.round(s.F / 1e6)), o = { T: words(), half, colour: AT.beamColour(cfg.laser.lambda), tag: words().ins.sweepTag(F[0], F[2]) };
      const f = sensor(canvas, N, o); if (!f.c) return;
      const { c, size, mid, sc } = f;
      c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(mid, mid, b.ring * sc, 0, 2 * Math.PI); c.stroke();
      finish(f, o);
      if (full && half === b.half && lit) b.spots.forEach((p, i) => label(c, `${F[2 * i]} MHz`, Math.max(30, Math.min(size - 30, mid + p[0] * sc)), Math.max(40, Math.min(size - 60, mid - p[1] * sc + (i ? 1 : -1) * (b.w * sc + 13))), 'center'));
    }
    /* Level 11: the oscilloscope on the photodiode behind the cavity while the piezo scans its length over 1.25
       free spectral ranges, drawn against the frequency the scan stands for. Each transverse mode order N is a
       peak at first + N spacing, its height the beam's power in that order as a share of the light sent in.
       This is a picture of the resonances, not an exact detector trace: each peak is a Lorentzian of half width
       1/(2F) of a range (the exact Airy line is Lorentzian near its top); the orders add as powers; orders under
       0.01% are left out; each column shows the highest point of each line inside it, so lines narrower than a
       pixel keep their height (a real trace would average them). Peaks one range beyond either end are included,
       so a line just outside the scan still shows its flank. */
    function drawScope(canvas, b, cfg, info) {
      const f = fit(canvas); if (!f) return;
      const { c, w, h } = f, L = 40, R = w - 10, top = 26, bot = h - 38, Wd = R - L, Hd = bot - top, col = b.scan / Wd, X = x => L + x / col, lab = words().scope;
      c.fillStyle = '#071014'; c.fillRect(0, 0, w, h); c.fillStyle = '#0a171b'; c.fillRect(L, top, Wd, Hd);
      c.strokeStyle = 'rgba(120,190,170,.20)'; c.lineWidth = 1; c.beginPath();
      for (let i = 0; i <= 10; i++) { const x = Math.round(L + Wd * i / 10) + 0.5; c.moveTo(x, top); c.lineTo(x, bot); }
      for (let j = 0; j <= 4; j++) { const y = Math.round(top + Hd * j / 4) + 0.5; c.moveTo(L, y); c.lineTo(R, y); }
      c.stroke();
      const rel = b.power > 0 ? b.power / b.bare : 0, hw = 1 / (2 * b.finesse), peaks = [];
      b.orders.forEach((p, n) => { for (let x = (b.first + n * b.spacing) % 1 - 1; x <= b.scan + 1; x += 1) if (p > 1e-4) peaks.push({ x, h: p * rel, n }); });
      const Y = y => bot - Math.min(1.02, y) * Hd, trace = [];
      c.strokeStyle = TRACE; c.lineWidth = 1.5; c.lineJoin = 'round'; c.beginPath();
      for (let i = 0; i <= Wd; i++) {
        const x = i * col; let y = 0;
        for (const p of peaks) { const d = Math.max(0, Math.abs(x - p.x) - col / 2); y += p.h / (1 + (d / hw) ** 2); }
        trace.push(y); c.lineTo(L + i, Y(y) - 0.5);
      }
      c.stroke(); scopeTrace = { col, values: trace, peaks, hw, L, Wd };
      // Names of the peaks, the tallest first; one that would cover another is left out.
      const used = []; c.font = UI;
      for (const p of peaks.filter(p => p.h > 0.04 && p.x >= 0 && p.x <= b.scan).sort((a, q) => q.h - a.h)) {
        const text = p.n ? `N=${p.n}` : 'TEM00', half = c.measureText(text).width / 2 + 5, x = Math.max(L + half, Math.min(R - half, X(p.x))), y = Math.max(top + 10, Y(p.h) - 11);
        if (used.some(u => Math.abs(u.x - x) < u.half + half && Math.abs(u.y - y) < 19)) continue;
        used.push({ x, y, half }); label(c, text, x, y, 'center');
      }
      // Axes: transmission as a share of the light sent in; frequency along the scan, one free spectral range marked.
      const fsr = info && info.fsr, unit = fsr >= 1e9 ? ['GHz', 1e9] : ['MHz', 1e6];
      c.fillStyle = '#b9c9d6'; c.font = MONO; c.textBaseline = 'middle'; c.textAlign = 'right';
      for (const [v, t] of [[1, '100%'], [0.5, '50%'], [0, '0%']]) c.fillText(t, L - 5, Y(v));
      c.textAlign = 'center';
      if (fsr) for (const k of w < 260 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]) c.fillText((k * fsr / unit[1]).toFixed(unit[1] > 5e8 ? 2 : 0), X(k), bot + 10);
      c.font = UI; c.fillText(lab.axis(unit[0], w < 300), L + Wd / 2, h - 11); c.textAlign = 'left'; c.fillText(w < 300 ? lab.yShort : lab.y, 6, 12);
      c.strokeStyle = 'rgba(185,201,214,.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X(1) + 0.5, 18); c.lineTo(X(1) + 0.5, bot); c.setLineDash([3, 4]); c.stroke(); c.setLineDash([]);
      c.textAlign = 'right'; c.fillText(lab.fsr, X(1) + 14, 11); c.textBaseline = 'alphabetic';
    }
    /* Level 11: the camera behind the cavity with the scan parked on the tallest peak: the mode pattern of that
       order N. All HG(m, n) with m + n = N resonate together, so the camera sees their coherent sum, with the
       exact complex amplitudes of the beam in each mode (cx, cy from the engine). The gain doubles until the
       picture is bright enough to see; the factor is written on it. The field grows with the order on show. Without
       light there is no order on show: the field is that of TEM00, there is no gain, and the strongest order is not
       even looked for (rc.4 took the dark picture's scale from it, which gave the hidden order away). */
    const hermite = (m, x) => { let a = 1, b = 2 * x; if (!m) return 1; for (let k = 1; k < m; k++) [a, b] = [b, 2 * x * b - 2 * k * a]; return b; };
    const factorial = n => { let f = 1; for (let k = 2; k <= n; k++) f *= k; return f; };
    function cavityPeak(b) { let n = 0; b.orders.forEach((p, k) => { if (p > b.orders[n]) n = k; }); return n; }
    function drawCavityMode(canvas, b, cfg) {
      const sig = sheet(N).sig, low = cfg.laser.power * cfg.laser.low;
      if (!(b.power > 0)) {
        const o = { T: words(), half: 2.6 * b.w, colour: AT.beamColour(cfg.laser.lambda) };
        sig.fill(0); finish(sensor(canvas, N, o), o); return undefined;
      }
      const n0 = cavityPeak(b), h = 2.6 + 1.1 * Math.sqrt(n0), px = 2 * h / N;
      // u_m(x) at each pixel column / row (x in w0), normalised HG functions; TEM00 peaks at 1 for all the light.
      const u = (m, x) => hermite(m, Math.SQRT2 * x) * Math.exp(-x * x) / Math.sqrt(2 ** m * factorial(m)), ux = [], uy = [];
      for (let i = 0; i < N; i++) { const x = (i + 0.5) * px - h; ux.push([]); uy.push([]); for (let m = 0; m <= n0; m++) { ux[i].push(u(m, x)); uy[i].push(u(m, -x)); } }
      const lit = 0.92 * b.power / low; let top = 0;
      for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) {
        let re = 0, im = 0;
        for (let m = 0; m <= n0; m++) {
          const a = b.cx[m], c2 = b.cy[n0 - m], v = ux[i][m] * uy[j][n0 - m];
          re += (a[0] * c2[0] - a[1] * c2[1]) * v; im += (a[0] * c2[1] + a[1] * c2[0]) * v;
        }
        sig[q] = (re * re + im * im) * lit; if (sig[q] > top) top = sig[q];
      }
      let gain = 1; while (top > 0 && top * gain < 0.45 && gain < 1024) gain *= 2;
      if (gain > 1) for (let q = 0; q < N * N; q++) sig[q] *= gain;
      const o = { T: words(), half: h * b.w, colour: AT.beamColour(cfg.laser.lambda), tag: words().ins.gain(gain) };
      finish(sensor(canvas, N, o), o);
      return n0;
    }
    /* Level 12: a polarimeter behind the half-wave plate, before the splitter. Bright: the ellipse the field traces
       there, after both plates. Faint, for comparison: the light sent into the first plate. The state between the two
       plates is not drawn; Guided gives its ellipticity in words. Axes in units of the field's amplitude; zero
       degrees is the splitter's transmission axis; marks on the rim show each plate's fast axis.
       Convention: E(t) = Re[(Ex, Ey) exp(-i w t)], drawn looking along the beam (the light goes away from the
       viewer), x right, y up. With S3 = -2 Im(Ex Ey*) = S0 sin 2chi, S3 > 0 turns counterclockwise as drawn; someone
       looking into the beam sees the same light turn clockwise. Without light: the empty dial, no plate marks,
       because the plates' angles would tell the hidden input state. */
    function drawEllipse(canvas, b, cfg) {
      const f = fit(canvas); if (!f) return;
      const { c, size, mid } = f, R = size * 0.31, BC = AT.beamColour(cfg.laser.lambda), lab = words().polar, P = (a, r) => [mid + r * Math.cos(a), mid - r * Math.sin(a)];
      c.fillStyle = '#0a1218'; c.fillRect(0, 0, size, size);
      c.strokeStyle = 'rgba(150,190,205,.16)'; c.lineWidth = 1; c.beginPath(); for (const k of [-1, -0.5, 0.5, 1]) { c.moveTo(mid + k * R, mid - R); c.lineTo(mid + k * R, mid + R); c.moveTo(mid - R, mid + k * R); c.lineTo(mid + R, mid + k * R); } c.stroke();
      c.strokeStyle = 'rgba(190,212,224,.45)'; c.beginPath(); c.arc(mid, mid, R + 3, 0, 7); c.stroke();
      c.beginPath(); for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; c.moveTo(...P(a, R + 3)); c.lineTo(...P(a, R + (k % 3 ? 6 : 10))); } c.stroke();
      c.strokeStyle = 'rgba(220,232,240,.75)'; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(mid - R - 3, mid); c.lineTo(mid + R + 3, mid); c.stroke(); c.setLineDash([]);
      c.strokeStyle = 'rgba(220,232,240,.3)'; c.beginPath(); c.moveTo(mid, mid - R - 3); c.lineTo(mid, mid + R + 3); c.stroke();
      c.fillStyle = '#b9c9d6'; c.font = MONO; c.textBaseline = 'middle'; c.textAlign = 'center';
      for (const [d, t] of [[0, '0°'], [45, '45°'], [90, '90°'], [135, '135°']]) c.fillText(t, ...P(d * Math.PI / 180, R + (d % 90 ? 26 : 22)));
      const at = (e, t) => { const a = Math.cos(e.chi) * Math.cos(t), q = Math.sin(e.chi) * Math.sin(t); return [mid + R * (a * Math.cos(e.psi) - q * Math.sin(e.psi)), mid - R * (a * Math.sin(e.psi) + q * Math.cos(e.psi))]; };
      const trace = (e, alpha, wid) => {
        c.strokeStyle = `rgba(${BC},${alpha})`; c.lineWidth = wid; c.beginPath();
        const pts = []; for (let k = 0; k <= 96; k++) { pts.push(at(e, k / 96 * 2 * Math.PI)); c.lineTo(...pts[k]); }
        c.stroke(); drawn[alpha === 1 ? 'after' : 'before'] = { pts, arrows: [] };
        // An arrow for the direction of turning, where the ellipse is open enough to have one.
        if (Math.abs(e.chi) > 0.05) for (const t of [Math.PI / 2, 1.5 * Math.PI]) {
          const [x, y] = at(e, t), [x1, y1] = at(e, t + 0.05), a = Math.atan2(y1 - y, x1 - x), s = 4 + wid;
          drawn[alpha === 1 ? 'after' : 'before'].arrows.push([x, y, a]);
          c.fillStyle = c.strokeStyle; c.beginPath(); c.moveTo(x + s * Math.cos(a), y + s * Math.sin(a)); c.lineTo(x + s * Math.cos(a + 2.4), y + s * Math.sin(a + 2.4)); c.lineTo(x + s * Math.cos(a - 2.4), y + s * Math.sin(a - 2.4)); c.fill();
        }
      };
      const drawn = ellipseDrawn = { mid, R, size };
      if (b.power) { trace(b.before, 0.4, 1.4); trace(b.after, 1, 2.6); }
      c.textAlign = 'left'; c.font = '600 13px "Segoe UI", system-ui, sans-serif';
      [[b.qwp, PLATE.qwp, 'λ/4', 0], [b.hwp, PLATE.hwp, 'λ/2', 1]].forEach(([t, colour, name, row]) => {
        c.strokeStyle = colour; c.lineWidth = 3.5; c.beginPath();
        if (b.power) for (const s of [t, t + Math.PI]) { c.moveTo(...P(s, R - (row ? 9 : 2))); c.lineTo(...P(s, R + (row ? 3 : 10))); }
        c.stroke(); c.fillStyle = colour; c.fillRect(row ? size - 20 : 9, 14, 11, 3.5); c.textAlign = row ? 'right' : 'left'; c.fillText(name, row ? size - 25 : 25, 16);
      });
      c.textAlign = 'left'; c.font = UI; c.fillStyle = '#b9c9d6'; c.fillText(lab.axis, 9, size - 11);
      if (size >= 230) [[lab.before, 0.4, 1.4], [lab.after, 1, 2.6]].forEach(([t, alpha, wid], i) => { // which trace is which plane
        const y = size - 45 + 17 * i; c.strokeStyle = `rgba(${BC},${alpha})`; c.lineWidth = wid; c.beginPath(); c.moveTo(9, y); c.lineTo(27, y); c.stroke(); c.fillText(t, 33, y);
      });
      c.textBaseline = 'alphabetic';
    }
    /* Level 12: the two splitter ports on power meters, each with its share of the light at the splitter, the
       rejected one on a log scale (0.001% to 100%), because the last per mille is what the alignment is about.
       Below them the sum of the two readings, which is all the light that reaches a meter. */
    function drawPorts(canvas, b, cfg, info) {
      const f = fit(canvas); if (!f) return;
      const { c, size } = f, T = words(), lab = T.polar, all = b.power || 1, C = AT.beamColour(cfg.laser.lambda), L = 12, Wd = size - 24, u = size / 190;
      c.fillStyle = '#0a1218'; c.fillRect(0, 0, size, size);
      const pct = x => !b.power ? '0%' : x >= 0.1 ? (x * 100).toFixed(1) + '%' : (x * 100).toFixed(3) + '%';
      const port = (y, P, log, name) => {
        const s = P / all, k = log ? Math.max(0, Math.min(1, (Math.log10(Math.max(s, 1e-5)) + 5) / 5)) : s;
        c.textBaseline = 'middle'; c.font = UI; c.fillStyle = '#b9c9d6'; c.textAlign = 'left'; c.fillText(name, L, y);
        c.fillStyle = '#eaf4f9'; c.font = `600 ${Math.max(12, Math.min(20, 14 * u))}px Consolas, "Cascadia Mono", monospace`; c.fillText(P > 0 ? T.power(P) : T.power(0), L, y + 18 * u); c.textAlign = 'right'; c.fillText(pct(s), L + Wd, y + 18 * u);
        const yb = y + 29 * u; c.fillStyle = '#1c2a35'; c.fillRect(L, yb, Wd, 8); c.fillStyle = `rgb(${C})`; if (b.power) c.fillRect(L, yb, Wd * k, 8);
        c.font = MONO; c.fillStyle = '#a3b3c3'; c.textAlign = 'center';
        const ticks = log ? [[0.2, '0.01%'], [0.6, '1%'], [0.98, '100%']] : [[0.02, '0'], [0.5, '50%'], [0.94, '100%']];
        for (const [x, t] of ticks) { const w = c.measureText(t).width / 2; c.fillText(t, Math.max(L + w, Math.min(L + Wd - w, L + Wd * (log ? (x > 0.9 ? 1 : x) : x > 0.9 ? 1 : x < 0.1 ? 0 : x))), yb + 17); }
        if (log) { // The splitter's own leak, 1/(ER + 1) of the light, from the engine (info.eps): no alignment gets below it.
          const x = L + Wd * (Math.log10(info.eps) + 5) / 5; leakMark = { eps: info.eps, x, L, Wd };
          c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.setLineDash([3, 2]); c.beginPath(); c.moveTo(x, yb - 4); c.lineTo(x, yb + 11); c.stroke(); c.setLineDash([]);
        }
      };
      port(14 * u, b.T, false, lab.through); port(83 * u, b.R, true, lab.rejected);
      c.strokeStyle = '#22333f'; c.lineWidth = 1; c.beginPath(); c.moveTo(L, 153 * u); c.lineTo(L + Wd, 153 * u); c.stroke();
      c.font = UI; c.fillStyle = '#b9c9d6'; c.textAlign = 'left'; c.fillText(lab.sum, L, 170 * u); c.font = MONO; c.fillStyle = INK; c.textAlign = 'right'; c.fillText(T.power(b.T + b.R), L + Wd, 170 * u); c.textBaseline = 'alphabetic';
    }
    /* Level 10 cameras: the input beam with its ripples, and the beam after the pinhole, from
       AT.optics.spatialFilter (the exact focal field of the rippled Gaussian, clipped by the pinhole and
       transformed back). 64 pixels across 6.4 beam radii. Both cameras have the same exposure for the same
       beam: a clean beam that kept all its power would peak at 62% on either. So what the pinhole takes away
       shows as a dimmer picture; nothing is scaled up. */
    const SCW = 64, SPX = 0.1, SVIEW = { n: SCW, px: SPX }, sfCache = new Map();
    let sfInput = null, sfFor = null;
    function filterOf(b) {
      const key = [b.R, b.ox, b.oy, b.Z].map(x => x.toFixed(4)).join();
      if (!sfCache.has(key)) {
        if (sfCache.size > 40) sfCache.clear();
        sfCache.set(key, AT.optics.spatialFilter({ view: SVIEW, R: b.R, ox: b.ox, oy: b.oy, Z: b.Z, ripples: b.ripples }));
      }
      return sfCache.get(key);
    }
    function drawFiltered(canvas, b, cfg, info) {
      if (b.kind === 'dirty' && sfFor !== b.ripples) { sfInput = AT.optics.filterInput(b.ripples, SVIEW); sfFor = b.ripples; }
      const I = b.kind === 'dirty' ? sfInput : filterOf(b).out, sig = sheet(SCW).sig, lit = b.power / (cfg.laser.power * cfg.laser.low) * 0.62;
      for (let q = 0; q < SCW * SCW; q++) sig[q] = I[q] * lit;
      const w = b.kind === 'dirty' && info ? info.wIn : b.w, o = { T: words(), half: SCW / 2 * SPX * w, colour: AT.beamColour(cfg.laser.lambda) };
      finish(sensor(canvas, SCW, o), o);
    }
    // One instrument. info: bench.info; full: see above. Returns what its text needs; saturated() and dim() tell
    // afterwards whether it showed light beyond its range, or a camera picture too dark to see.
    function draw(canvas, b, cfg, i, zoomed, info, full) {
      last = null; clipped = false;
      switch (b.kind) {
        case 'camera': return drawCamera(canvas, b, cfg);
        case 'target': return drawTarget(canvas, b, cfg);
        case 'fiberOut': return drawFiberOut(canvas, b, cfg);
        case 'fringes': return drawFringes(canvas, b, cfg);
        case 'twoSpots': return drawTwoSpots(canvas, b, cfg, full);
        case 'mzScreen': return drawMz(canvas, b, cfg);
        case 'scope': return drawScope(canvas, b, cfg, info);
        case 'cavityMode': return drawCavityMode(canvas, b, cfg);
        case 'ellipse': return drawEllipse(canvas, b, cfg);
        case 'ports': return drawPorts(canvas, b, cfg, info);
        case 'dirty': case 'filtered': return drawFiltered(canvas, b, cfg, info);
        case 'pupil': return drawPupil(canvas, b, cfg);
        case 'aperture': return drawAperture(canvas, b, cfg);
        case 'focus': return drawFocus(canvas, b, cfg);
        case 'shear': return drawShear(canvas, b, cfg);
        default: return drawBack(canvas, b, zoomed ? CLOSE : WIDE, cfg);
      }
    }
    const dim = () => !!last && last.sig.every(v => v < DIM);
    return { draw, drawFace, drawPupil, saturated: () => clipped, dim, leakMark: () => leakMark, ellipseDrawn: () => ellipseDrawn, scopeTrace: () => scopeTrace, WIDE, CLOSE };
  };

  /* A power with an SI prefix and n significant figures (three: the resolution its 0.5% noise and 0.3 s averaging
     support). The value is rounded once, in decimal; the prefix and the number of decimals then follow from the
     rounded value, so 996 nW stays 996 nW and 999.6 nW becomes 1.00 µW. Below 1 pW the prefix stays p. */
  AT.siPower = (P, digits) => {
    const n = digits || 3; if (!(P > 0)) return '0 W';
    const r = P.toExponential(n - 1), e = +r.split('e')[1], k = Math.max(-4, Math.min(0, Math.floor(e / 3)));
    return `${(+r / 10 ** (3 * k)).toFixed(Math.max(0, n - 1 - (e - 3 * k)))} ${{ 0: 'W', '-1': 'mW', '-2': 'µW', '-3': 'nW', '-4': 'pW' }[k]}`;
  };
})(globalThis);
