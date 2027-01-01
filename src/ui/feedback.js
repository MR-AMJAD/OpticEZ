/* The Feedback window: a report the person writes, looks over and saves or copies. OpticEZ sends nothing.
   Steps: menu, form (one of eight kinds, or the questionnaire) with what to include, then a local file, the
   clipboard, or (only if owner_settings.js names a repository) the empty issue form on GitHub in a new tab.
   There is no agreement to tick: the person chooses what goes in, and the preview shows all of it.

   What may go in is an allow-list: build() writes every line itself. Trainee names, other results, paths and
   browser details are not read, except the trainee name, which is looked for so that it can be taken out.
   While an Exam runs a report holds the application version, the experiment, the kind of report and the
   person's own words, nothing else. Everything taken from the bench comes from one snapshot, made when the
   window opens (the bench is paused while it is open). Lines the person takes out stay out for the whole draft.
   A report is made only when no picture is being read, and what the preview shows is what every export of it holds. */
(function (root) {
  'use strict';
  const AT = root.AT, A = AT.app, T = AT.T, $ = id => document.getElementById(id);
  let F = T.fb;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const KINDS = Object.keys(F.cats), MAX = 4000;
  // The form behind each kind: [field, needed]. Fields not in this list do not exist.
  const FORMS = {
    science: [['observed', 1], ['expected', 1], ['conditions', 0], ['reference', 0]], bug: [['what', 1], ['should', 0], ['steps', 0], ['where', 0]], instrument: [['what', 1], ['should', 0], ['conditions', 0]],
    usability: [['what', 1], ['should', 0], ['where', 0]], education: [['what', 1], ['should', 0]], access: [['what', 1], ['should', 0], ['where', 0]], feature: [['idea', 1], ['why', 0]], general: [['what', 1]]
  };
  const TEMPLATE = { science: 'scientific_error.yml', bug: 'bug_report.yml', instrument: 'scientific_error.yml', usability: 'bug_report.yml', education: 'educational_feedback.yml', access: 'bug_report.yml', feature: 'feature_request.yml', general: 'educational_feedback.yml', questionnaire: 'educational_feedback.yml' };
  // What a report can include; only the person's own words are in at first.
  const PARTS = ['written', 'reproduction', 'performance', 'screenshot'], BENCH = PARTS.slice(1);

  // ---------- The window ----------
  const box = document.createElement('div');
  box.id = 'feedback'; box.className = 'overlay'; box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'fbTitle');
  box.innerHTML = `<div class="sheet fbSheet"><div class="exHead"><h2 id="fbTitle" tabindex="-1"></h2><button id="fbClose">${esc(F.close)}</button></div><div id="fbBody"></div></div>`;
  document.body.append(box);
  const body = $('fbBody');
  let S = null, from = null, back = null; // the answers so far, who opened the window, and what lay under it
  /* The bench as it is when the window opens: drawn once more first, so the readings belong to the experiment
     that is on the bench now (begin() draws only at the next frame). */
  function snapshot() {
    if (A.render) A.render();
    const cx = A.context();
    return { cx, exam: !!cx.exam, readings: readings(cx.level), meter: $('meterBox').hidden ? '' : $('power').textContent };
  }
  /* One draft lives from opening the window to closing it. Its id ties a picture that is still being read to it;
     shotReq counts picture requests, so that a late result of an older one, or of one whose picture was removed
     or turned off since, is thrown away (rc.6). off: the lines the person took out in the preview. It is kept for
     the whole draft, whatever is edited, rebuilt, previewed, saved or copied, and only the person can put a line
     back, by ticking it again (rc.6: rc.5 forgot it when the report was rebuilt). offNames: their names, for the form. */
  /* The picture of a draft has one state, set only by setShot(): 'none', 'loading' (a file is being read), 'ready' (shot
     holds it), 'failed' or 'removed' (taken out or cancelled). While it is 'loading' no report can be previewed, saved or
     copied. Every change counts shotReq up, so whatever was still being read before it is dropped when it arrives (rc.6.1). */
  let drafts = 0;
  const fresh = () => { const snap = snapshot(); return { id: ++drafts, step: 'menu', kind: null, level: snap.cx.level, text: {}, instrument: '', answers: {}, included: { written: true, reproduction: false, performance: false, screenshot: false }, shot: null, shotFrom: null, shotReq: 0, shotState: 'none', off: new Set(), offNames: {}, data: null, snap }; };

  const loading = () => !!S && S.shotState === 'loading';
  function setShot(state, cv, source) {
    // A picture that is let go gives its memory back at once. A preview never holds one: it is left before this can happen.
    if (S.shot && S.shot !== cv) S.shot.width = S.shot.height = 0;
    S.shotReq++; S.shotState = state; S.shot = cv || null; S.shotFrom = cv ? source : null;
    return S.shotReq;
  }
  const stopLoading = () => { if (loading()) setShot('removed'); };
  function open(kind, opener) {
    from = opener || document.activeElement; S = fresh();
    back = ['progress', 'expDlg', 'about'].filter(id => $(id) && !$(id).hidden); back.forEach(id => { $(id).inert = true; });
    document.querySelector('header').inert = document.querySelector('main').inert = true;
    box.hidden = false; box.scrollTop = 0; if (kind) start(kind); else draw();
  }
  function close() {
    if (S) setShot('none');
    box.hidden = true; S = null; body.innerHTML = '';
    document.querySelector('header').inert = document.querySelector('main').inert = false; back.forEach(id => { $(id).inert = false; });
    if (from && from.isConnected && from.offsetParent !== null) from.focus(); else $('feedbackBtn').focus();
  }
  function start(kind) { stopLoading(); S.kind = kind; S.step = 'form'; S.data = null; draw(); }

  // ---------- Drawing the steps ----------
  const area = (id, label, needed, value, ph) => `<label class="fbField"><span>${esc(label)} <small>${needed ? F.required : F.optional}</small></span><textarea id="fb_${id}" data-f="${id}" rows="${id === 'steps' ? 4 : 3}" maxlength="${MAX}"${needed ? ' aria-required="true"' : ''}${ph ? ` placeholder="${esc(ph)}"` : ''}>${esc(value || '')}</textarea></label>`;
  function draw() {
    const heads = { menu: F.title, form: S.kind === 'questionnaire' ? F.q.title : S.kind && F.cats[S.kind][0], preview: F.previewTitle };
    $('fbTitle').textContent = heads[S.step];
    body.innerHTML = { menu, form, preview }[S.step]();
    if (S.step === 'preview') { showText(); showPicture(); }
    if (S.step === 'form') drawShot();
    box.scrollTop = 0; $('fbTitle').focus({ preventScroll: true });
  }
  function menu() {
    const cx = S.snap.cx;
    return `<p>${esc(F.intro)}</p>${S.snap.exam ? `<p class="fbNote">${esc(F.exam)}</p>` : ''}<h3>${esc(F.choose)}</h3><div class="fbCats">` +
      KINDS.map(k => `<button data-kind="${k}"><b>${esc(F.cats[k][0])}</b><small>${esc(F.cats[k][1])}</small></button>`).join('') +
      `</div><button data-kind="questionnaire" class="fbQuiz"><b>${esc(F.questionnaire)}</b><small>${esc(F.questionnaireHelp)}</small></button><p class="quiet">${esc(F.privacy)} ${esc(F.paused)}</p>`;
  }
  function instruments(level) {
    const cfg = AT.levels[level];
    return T.irisNames[level].concat(cfg.meter ? [F.instruments.meter] : [], [F.instruments.card, F.instruments.bench, F.instruments.score, F.instruments.other]);
  }
  const select = (id, label, items, value) => `<label class="fbField"><span>${esc(label)}</span><select id="fb_${id}" data-s="${id}">${items.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  function form() {
    const q = S.kind === 'questionnaire', cx = S.snap.cx; let h = '';
    if (q) {
      h += `<p>${esc(F.q.note)}</p>` + Object.keys(F.q).filter(k => Array.isArray(F.q[k])).map((k, i) => {
        const [text, opts] = F.q[k];
        if (!opts) return area(k, `${i + 1}. ${text}`, 0, S.answers[k]);
        return `<fieldset class="fbQ"><legend>${i + 1}. ${esc(text)}</legend>${opts.map(([v, t]) => `<label><input type="radio" name="fbq_${k}" data-q="${k}" value="${esc(v)}"${S.answers[k] === v ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</fieldset>` +
          (k === 'incorrect' ? `<div id="fbOffer" class="fbNote"${S.answers.incorrect === 'yes' ? '' : ' hidden'}><p>${esc(F.offerScience)}</p><button data-do="science">${esc(F.offerButton)}</button></div>` : '');
      }).join('');
    } else {
      h += `<div class="fbRow">${select('level', F.f.experiment, Object.keys(AT.levels).map(l => [l, T.levelNames[l]]), S.level)}` +
        (/^(science|instrument|bug)$/.test(S.kind) ? select('instrument', F.f.instrument, [['', F.instrumentNone]].concat(instruments(S.level).map(n => [n, n])), S.instrument) : '') + '</div>';
      h += FORMS[S.kind].map(([f, need]) => area(f, F.f[f], need, S.text[f], F.ph[f])).join('');
    }
    // What to include: the person's own words are in at first, the rest only when chosen. During an Exam
    // nothing from the bench can be chosen.
    const other = !q && +S.level !== cx.level, exam = S.snap.exam;
    const no = { reproduction: exam ? F.examOff : other ? F.otherLevel : '', performance: exam ? F.examOff : other ? F.otherLevel : cx.moves ? '' : F.perfNone, screenshot: exam ? F.examOff : '' };
    h += `<h3>${esc(F.includeTitle)}</h3><div class="fbInclude">` + PARTS.map(p => {
      if (no[p]) S.included[p] = false;
      const [name, what] = F.include[p];
      return `<label${no[p] ? ' class="off"' : ''}><input type="checkbox" data-part="${p}"${S.included[p] ? ' checked' : ''}${no[p] ? ' disabled' : ''}><span><b>${esc(name)}</b><small>${esc(no[p] || what)}</small></span></label>`;
    }).join('') + `</div><div id="fbShot" hidden></div><p id="fbShotState" class="quiet" role="status"></p>${offNote()}<p class="quiet">${esc(F.stays)}</p><p id="fbError" class="fbError" role="alert"></p>` +
      `<div class="fbButtons"><button data-do="menu">${esc(F.back)}</button><button data-do="preview" class="primary">${esc(F.next)}</button><button data-do="quicksave">${esc(F.saveLocal)}</button><button data-do="quickcopy">${esc(F.copyShort)}</button></div><p id="fbDone" role="status"></p>`;
    return h;
  }
  function drawShot() {
    const el = $('fbShot'); if (!el) return;
    // While a picture is being read no report can be made, so none can go out without it or with another one.
    body.querySelectorAll('[data-do=preview],[data-do=quicksave],[data-do=quickcopy]').forEach(b => { b.disabled = loading(); });
    el.hidden = !S.included.screenshot || S.snap.exam;
    $('fbShotState').textContent = el.hidden ? '' : F.shotState[S.shotState] || '';
    if (el.hidden) { el.innerHTML = ''; return; }
    const focused = el.contains(document.activeElement);
    el.innerHTML = `<div class="fbButtons"><button data-do="shot">${esc(F.shotNow)}</button><label class="fbFile">${esc(F.shotFile)}<input type="file" id="fbFile" accept="image/png,image/jpeg,image/webp"></label>${S.shot || loading() ? `<button data-do="noshot">${esc(loading() ? F.shotCancel : F.shotDrop)}</button>` : ''}</div><p class="quiet">${esc(F.shotNote)}</p>`;
    if (S.shot) el.append(named(S.shot));
    if (focused) (el.querySelector('[data-do=noshot]') || $('fbFile')).focus({ preventScroll: true });
  }
  const named = cv => { cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', F.include.screenshot[0]); return cv; };
  // The preview shows the picture itself under its line: the same canvas that the JSON and the PNG are made from.
  function showPicture() {
    const x = S.data.find(l => l.key === 'picture'); if (!x) return;
    body.querySelector(`[data-line="${x.id}"]`).closest('label').querySelector('.fbVal').after(named(x.value));
  }
  /* The picture: the instruments as they stand on the page (and the bench view, when it is the 3D one), on a
     new canvas. A chosen file is drawn on a new canvas too, so nothing of the file but its pixels is kept. */
  function shoot() {
    if (S.snap.exam) return;
    const shown = ['iris0', 'iris1', 'trace'].map($).filter(c => c.offsetParent !== null && c.width > 2), v3 = $('view3d'), W = 1200, cv = document.createElement('canvas'), c = cv.getContext('2d');
    const bench = A.view && v3.offsetParent !== null && v3.width > 2, hb = bench ? Math.round(W * v3.height / v3.width) : 0;
    const gap = 12, cell = Math.floor((W - gap * (shown.length + 1)) / Math.max(1, shown.length)), hi = Math.max(0, ...shown.map(s => Math.round(cell * s.height / s.width)));
    cv.width = W; cv.height = hb + hi + 2 * gap + 34; c.fillStyle = '#0a1017'; c.fillRect(0, 0, W, cv.height);
    if (bench) { A.view.draw(); c.drawImage(v3, 0, 0, W, hb); }
    shown.forEach((s, i) => c.drawImage(s, gap + i * (cell + gap), hb + gap, cell, Math.round(cell * s.height / s.width)));
    c.fillStyle = '#dce8f0'; c.font = '18px "Segoe UI", system-ui, sans-serif'; c.fillText(`${T.levelNames[S.snap.cx.level]}${S.snap.meter ? '   ' + S.snap.meter : ''}   OpticEZ ${AT.VERSION.app}`, gap, cv.height - 14);
    setShot('ready', cv, 'bench');
  }
  /* A chosen file is read by the browser in the background. The result belongs to the draft and the request that
     asked for it: it is used only if that draft is still the open one, no newer picture was asked for, the picture
     was not removed or turned off meanwhile, and no Exam runs. Anything else is dropped, and the decoded image is
     released either way (rc.6). Choosing a file lets the picture before it go at once, so the old one can never be
     sent as if it were the new one, also when the new one cannot be read (rc.6.1). */
  async function pick(file) {
    const draft = S;
    if (!draft || draft.snap.exam || !draft.included.screenshot) return;
    const req = setShot('loading'), mine = () => S === draft && draft.shotReq === req && draft.shotState === 'loading' && draft.step === 'form' && draft.included.screenshot && !draft.snap.exam && !box.hidden;
    let im = null; drawShot();
    try {
      im = await root.createImageBitmap(file);
      if (!mine()) return;
      const k = Math.min(1, 1600 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      setShot('ready', cv, 'file'); drawShot();
    } catch (e) { if (mine()) { setShot('failed'); drawShot(); } } finally { if (im && im.close) im.close(); }
  }
  // Lines taken out in the preview, named on the form so that the person sees they stay out.
  function offNote() {
    if (!S.off.size) return '';
    return `<p class="fbNote" id="fbOffNote">${esc(F.offNote([...S.off].map(id => S.offNames[id] || F.line[id] || id)))}</p>`;
  }

  // ---------- The report: lines from the allow-list, in groups ----------
  function readings(level) {
    const o = {}; T.irisNames[level].forEach((n, i) => { const t = [$('iris' + i).getAttribute('aria-label') || n, $('off' + i).textContent].filter(Boolean).join('. '); if ($('iris' + i).offsetParent !== null) o[i + 1] = t; });
    if (!$('meterBox').hidden) o[F.instruments.meter] = $('power').textContent;
    return o;
  }
  function build() {
    const cx = S.snap.cx, exam = S.snap.exam, q = S.kind === 'questionnaire', L = [], add = (group, key, value, label) => { if (value !== undefined && value !== null && value !== '') L.push({ id: `${group}.${key}`, group, key, value, label: label || F.line[`${group}.${key}`] || key }); };
    add('about', 'kind', q ? F.kindNames.questionnaire : F.cats[S.kind][0]); add('about', 'app_version', AT.VERSION.app);
    const level = q ? cx.level : +S.level; add('about', 'experiment', level); add('about', 'experiment_name', T.levelNames[level]);
    if (q) add('about', 'note', F.selfReport);
    if (S.included.written) {
      if (q) for (const k of Object.keys(F.q).filter(k => Array.isArray(F.q[k]))) add('written', k, (S.answers[k] || '').trim(), F.q[k][0]);
      else { add('written', 'instrument', S.instrument, F.f.instrument); for (const [f] of FORMS[S.kind]) add('written', f, (S.text[f] || '').trim(), F.f[f]); }
    }
    if (exam) return L; // An Exam is running: nothing from the bench, whatever was chosen.
    if (S.included.reproduction && +S.level === cx.level) {
      add('reproduction', 'difficulty', cx.mode); add('reproduction', 'seed', cx.seed); add('reproduction', 'optics', cx.optics); add('reproduction', 'physics_version', AT.VERSION.physics);
      add('reproduction', 'readings', S.snap.readings); add('reproduction', 'time_s', +(cx.ticks * cx.dt).toFixed(2));
      add('reproduction', 'action_log', { dt_s: cx.dt, end_tick: cx.ticks, actions: cx.log });
    }
    if (S.included.performance && +S.level === cx.level) {
      const p = cx.performance;
      if (!S.included.reproduction) { add('performance', 'difficulty', cx.mode); add('performance', 'seed', cx.seed); add('performance', 'optics', cx.optics); }
      for (const k of ['completed', 'active_time_s', 'adjustments', 'excess_travel_turns', 'reversals', 'hints', 'final_accuracy', 'stability', 'score', 'stars']) add('performance', k, p[k]);
    }
    if (S.included.screenshot && S.shot) add('screenshot', 'picture', S.shot);
    return L;
  }
  /* A line's own name for taking it out. The difficulty, start and optics are one piece of information whether they
     come with the configuration or with the attempt, so taking one out takes it out of both places. */
  const fid = x => x.group === 'performance' && /^(difficulty|seed|optics)$/.test(x.key) ? 'reproduction.' + x.key : x.id;
  /* The report as it stands. take() copies the lines out of the answers, the choices and the picture and freezes them.
     Opening the preview takes such a copy, S.data, and until the preview is left everything made from it (its lines, its
     text, JSON, CSV, the copied text, the picture) comes from that one copy and nothing is built again (rc.6.1). Saving
     or copying straight from the form takes one copy and uses it. kept() is the copy less the lines taken out (rc.6). */
  const freeze = v => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
  const take = () => Object.freeze(build().map(x => Object.freeze(Object.assign({}, x, x.key === 'picture' ? {} : { value: freeze(structuredClone(x.value)) }))));
  const kept = () => (S.step === 'preview' ? S.data : take()).filter(x => !S.off.has(fid(x)));
  function toPreview() { S.data = take(); S.step = 'preview'; draw(); }
  const show = x => x.key === 'picture' ? F.picture(x.value.width, x.value.height) : x.key === 'action_log' ? F.actions(x.value.actions.length) : typeof x.value === 'object' ? Object.entries(x.value).map(([k, v]) => `${k}: ${v}`).join('; ') : String(x.value);
  function preview() {
    const groups = [...new Set(S.data.map(x => x.group))], gh = repository();
    return `<p>${esc(F.previewNote)}</p><div id="fbWarn"></div><div class="fbLines">` + groups.map(g => S.data.filter(x => x.group === g).map(x =>
      `<label><input type="checkbox" data-line="${esc(fid(x))}"${S.off.has(fid(x)) ? '' : ' checked'}><span><b>${esc(x.label)}</b><span class="fbVal">${esc(show(x))}</span></span></label>`).join('')).join('<hr>') +
      `</div><details class="fbRaw"><summary>${esc(F.raw)}</summary><textarea id="fbText" readonly rows="12" aria-label="${esc(F.raw)}"></textarea></details>
      <div class="fbButtons"><button data-do="form">${esc(F.edit)}</button><button data-do="json" data-out class="primary">${esc(F.json)}</button><button data-do="csv" data-out>${esc(F.csv)}</button>${S.data.some(x => x.key === 'picture') ? `<button data-do="png" data-pic>${esc(F.png)}</button>` : ''}<button data-do="copy" data-out>${esc(F.copy)}</button></div>
      <p id="fbDone" role="status"></p>` + (gh ? `<section class="fbGh"><h3>${esc(F.ghTitle)}</h3><p>${esc(F.ghNote)}</p><button data-do="github" data-out>${esc(F.gh)}</button></section>` : `<p class="quiet">${esc(F.where)}</p>`);
  }
  function showText() {
    const list = kept(), own = list.some(x => x.group !== 'about');
    $('fbText').value = markdown(list);
    body.querySelectorAll('[data-out]').forEach(b => { b.disabled = !own; }); const pic = body.querySelector('[data-pic]'); if (pic) pic.disabled = !list.some(x => x.key === 'picture');
    if (!own) $('fbDone').textContent = F.noneLeft; else if ($('fbDone').textContent === F.noneLeft) $('fbDone').textContent = '';
    const found = scan(list);
    $('fbWarn').innerHTML = found.length ? `<div class="fbNote"><b>${esc(F.privacyTitle)}</b> ${found.map(f => `${esc(F.kinds[f.kind])} <code>${esc(f.text)}</code>`).join(', ')} <button data-do="clean">${esc(F.privacyFix)}</button></div>` : '';
  }

  // ---------- Personal details in what was typed ----------
  const PERSONAL = [['email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g], ['path', /(?:[A-Za-z]:[\\/]|\\\\)[^\s"'<>|]*(?: [^\s"'<>|\\/]+[\\/][^\s"'<>|]*)*(?: [^\s"'<>|\\/,;]+\.\w{1,5}\b)?|(?:file:\/\/|~\/|\/(?:home|Users|root)\/)[^\s"'<>]+/g], ['phone', /(?<![\w.])\+?\d[\d ()-]{8,}\d(?![\w.])/g]];
  const trainee = () => { let n = ''; try { n = (localStorage.getItem('opticez.name') || '').trim(); } catch (e) { /* private mode */ } return n.length > 2 ? n : ''; };
  function rules() { const n = trainee(); return PERSONAL.concat(n ? [['name', new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')]] : []); }
  function scan(list) { const out = []; for (const x of list) if (x.group === 'written') for (const [kind, re] of rules()) for (const m of String(x.value).match(re) || []) if (!out.some(o => o.text === m)) out.push({ kind, text: m }); return out; }
  const clean = s => rules().reduce((t, [, re]) => t.replace(re, F.removed), s);

  // ---------- The three forms of the same lines ----------
  function json(list) {
    const o = { schema: 'opticez-feedback/1' };
    for (const x of list) (o[x.group] = o[x.group] || {})[x.key] = x.key === 'picture' ? x.value.toDataURL('image/png') : x.value;
    return JSON.stringify(o, null, 2) + '\n';
  }
  function csv(list) {
    // Spreadsheet-safe, as the results export: text that starts like a formula gets an apostrophe.
    const cell = v => { let t = typeof v === 'object' ? JSON.stringify(v) : String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",;\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    return '\ufeff' + [['part', 'field', 'description', 'value']].concat(list.map(x => [x.group, x.key, x.label, x.key === 'picture' ? show(x) : x.value])).map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
  }
  function markdown(list) {
    // Typed text is quoted line by line, so it cannot change the shape of the report or call anyone (@name).
    // An @ is escaped with a visible backslash (no hidden characters), so the copied text is what the preview shows.
    const quote = v => String(v).split(/\r?\n/).map(l => '> ' + l.replace(/([\\`*_{}[\]<>#|@])/g, '\\$1')).join('\n');
    return `## ${F.reportTitle}\n\n` + list.map((x, i) => { const gap = i && list[i - 1].group !== x.group ? '\n' : ''; return x.group === 'written' ? `\n**${x.label}**\n\n${quote(x.value)}\n` : x.key === 'action_log' ? `\n**${x.label}**\n\n\`\`\`json\n${JSON.stringify(x.value)}\n\`\`\`\n` : `${gap || (i && (list[i - 1].group === 'written' || list[i - 1].key === 'action_log')) ? '\n' : ''}- ${x.label}: ${show(x)}\n`; }).join('') ;
  }
  function save(blob, name) {
    if (!$('fbDone')) return;
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.setAttribute('href', url); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    $('fbDone').textContent = F.savedAs(name);
  }
  async function copy(list) {
    const text = markdown(list); let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      // The browser refused: the text is put in a text box, selected, and copied the old way.
      let t = $('fbText'), tmp = null;
      if (t) t.closest('details').open = true; else { tmp = t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); box.querySelector('.sheet').append(t); }
      t.focus(); t.select(); try { ok = document.execCommand('copy'); } catch (er) { ok = false; }
      if (tmp) tmp.remove();
    }
    if (S && $('fbDone')) $('fbDone').textContent = ok ? F.copied : F.copyFail;
    return ok;
  }
  // owner/name only: whatever is set, the button can lead nowhere but to that project's issue form on GitHub.
  function repository() { const r = AT.owner && AT.owner.repository; return typeof r === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/.test(r) ? r : ''; }
  const issueUrl = kind => repository() && ['https:', '', 'github.com', repository(), 'issues', `new?template=${TEMPLATE[kind]}`].join('/');

  // ---------- Checking and events ----------
  function problems() {
    if (S.kind === 'questionnaire') return !PARTS.some(p => S.included[p]) ? F.emptyReport : S.included.written && !Object.values(S.answers).some(v => v && v.trim()) && !BENCH.some(p => S.included[p]) ? F.emptyQuiz : '';
    const miss = FORMS[S.kind].filter(([f, need]) => need && !(S.text[f] || '').trim());
    body.querySelectorAll('textarea[data-f]').forEach(t => t.setAttribute('aria-invalid', S.included.written && miss.some(([f]) => f === t.dataset.f)));
    if (S.included.written && miss.length) { $('fb_' + miss[0][0]).focus(); return F.missing(miss.map(([f]) => F.f[f].replace(/\?$/, ''))); }
    return PARTS.some(p => S.included[p] && (p !== 'screenshot' || S.shot)) ? '' : F.emptyReport;
  }
  const DO = {
    menu: () => { stopLoading(); S.step = 'menu'; draw(); }, form: () => { S.step = 'form'; S.data = null; draw(); }, science: () => { S.answers.incorrect = 'yes'; S.level = S.snap.cx.level; start('science'); },
    preview: () => { if (loading()) return; const p = problems(); $('fbError').textContent = p; if (!p) toPreview(); },
    /* Save or copy straight from the form: the same lines as the preview. If the words look as if they hold an
       e-mail address, a path, a phone number or the trainee name, the preview opens instead, with its warning. */
    quicksave: () => quick(saveJson), quickcopy: () => quick(copy),
    shot: () => { shoot(); drawShot(); }, noshot: () => { setShot('removed'); drawShot(); },
    clean: () => { for (const k of Object.keys(S.text)) S.text[k] = clean(S.text[k]); for (const k of Object.keys(S.answers)) S.answers[k] = clean(S.answers[k]); S.data = Object.freeze(S.data.map(x => x.group === 'written' ? Object.freeze(Object.assign({}, x, { value: clean(x.value) })) : x)); draw(); $('fbDone').textContent = F.privacyDone; },
    json: () => saveJson(kept()), csv: () => save(new Blob([csv(kept())], { type: 'text/csv' }), 'opticez_feedback.csv'),
    png: () => { const p = kept().find(x => x.key === 'picture'); if (p) p.value.toBlob(b => save(b, 'opticez_picture.png'), 'image/png'); }, copy: () => { copy(kept()); },
    github: () => { const u = issueUrl(S.kind); if (u) root.open(u, '_blank', 'noopener,noreferrer'); }
  };
  const saveJson = list => save(new Blob([json(list)], { type: 'application/json' }), 'opticez_feedback.json');
  function quick(go) {
    if (loading()) return;
    const p = problems(); $('fbError').textContent = p; if (p) return;
    const list = kept();
    if (scan(list).length) toPreview(); else go(list);
  }
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.kind) start(b.dataset.kind); else if (b.dataset.do) DO[b.dataset.do](); });
  box.addEventListener('input', e => { const t = e.target; if (t.dataset.f) { if (S.kind === 'questionnaire') S.answers[t.dataset.f] = t.value; else S.text[t.dataset.f] = t.value; } });
  box.addEventListener('change', e => {
    const t = e.target;
    // Another experiment: a picture still being read is dropped, and so is a picture taken of the bench, which shows the old one.
    if (t.dataset.s === 'level') { S.level = +t.value; S.instrument = ''; stopLoading(); if (S.shotFrom === 'bench' && S.level !== S.snap.cx.level) setShot('removed'); draw(); $('fb_level').focus(); }
    else if (t.dataset.s) S[t.dataset.s] = t.value;
    else if (t.dataset.q) { S.answers[t.dataset.q] = t.value; if (t.dataset.q === 'incorrect') $('fbOffer').hidden = t.value !== 'yes'; }
    else if (t.dataset.part) { S.included[t.dataset.part] = t.checked; if (t.dataset.part === 'screenshot') { stopLoading(); drawShot(); } }
    else if (t.dataset.line) { const id = t.dataset.line; if (t.checked) { S.off.delete(id); delete S.offNames[id]; } else { S.off.add(id); S.offNames[id] = t.closest('label').querySelector('b').textContent; } showText(); }
    else if (t.id === 'fbFile' && t.files[0]) pick(t.files[0]);
  });
  AT.trapFocus = (el, shut) => el.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); shut(); return; }
    if (e.key !== 'Tab') return;
    const all = [...el.querySelectorAll('button,select,textarea,input,summary,a[href]')].filter(x => !x.disabled && x.offsetParent !== null), i = all.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
  });
  AT.trapFocus(box, close);
  $('fbClose').onclick = close;
  function refreshLabels() {
    F = T.fb;
    $('fbClose').textContent = F.close;
    document.querySelectorAll('[data-feedback]').forEach(b => { b.textContent = b.dataset.feedback === 'questionnaire' ? F.bannerLink : F.button; b.title = F.buttonHelp; b.onclick = () => open(b.dataset.feedback || null, b); });
  }
  refreshLabels();
  root.addEventListener('opticez-language', refreshLabels);
  // For the tests: the same functions the buttons use.
  AT.feedback = { open, close, get state() { return S; }, build, kept, fid, json, csv, markdown, scan, clean, repository, issueUrl, FORMS, KINDS, PARTS };
})(globalThis);
/* The questionnaire link under a finished level's result is offered once per visit: after the first result banner
   has closed it is not shown again (it stays in the Feedback window). */
(function () {
  'use strict';
  const banner = document.getElementById('banner'), link = document.getElementById('bannerFeedback');
  if (!banner || !link) return;
  let seen = false;
  new MutationObserver(() => { if (!banner.hidden) seen = true; else if (seen) link.hidden = true; }).observe(banner, { attributes: true, attributeFilter: ['hidden'] });
})();
