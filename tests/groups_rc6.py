"""Test groups added for 1.0.0-rc.6 (the fixes asked for after the independent rc.5 review):
51 lines taken out of a feedback report stay out through every edit, preview, save, copy and export;
52 a picture still being read cannot land in another draft, or overwrite a newer choice;
53 the finish is judged on the simulation's own clock, with a separate wall-clock watchdog;
54 the performance record says what it measured;
55 the diagram's labels, measured as rendered, do not collide, at nine screen sizes, WebGL off and on;
56 an active Exam: every kind of report on every level, through the real buttons;
57 version, documents, repository setting, engine and package for the public beta candidate.
Imported by run_tests.py, which sets check and skip. Every export is read from what the real buttons produce
(the Blob handed to the download, the text handed to the clipboard), not from internal objects."""
check = skip = na = has3d = None  # set by run_tests.py
import hashlib, json, re, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "dist" / "AlignmentTrainer.html"
VERSION = re.search(r"app: '([^']+)'", (ROOT / "src" / "engine" / "config.js").read_text(encoding="utf-8")).group(1)
TAG = VERSION.split("-")[-1].replace(".", "")  # rc6

# In the page: the real buttons, with the browser's download and clipboard caught on their way out.
HELP = r"""
window.R6 = {
  $: s => document.querySelector(s),
  click(sel) { const b = document.querySelector(sel); if (!b) throw new Error('no ' + sel); b.click(); },
  type(id, v) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); },
  tick(part, on) { const e = document.querySelector(`[data-part=${part}]`); if (!e.disabled && e.checked !== on) e.click(); },
  line(id, on) { const e = document.querySelector(`[data-line="${id}"]`); if (e && e.checked !== on) e.click(); return !!e; },
  // Catch what Save, Copy, the picture and GitHub hand to the browser.
  catchAll() {
    const got = { blobs: [], clip: [], opened: [] }, o = { cu: URL.createObjectURL, ac: HTMLAnchorElement.prototype.click, wt: navigator.clipboard.writeText, wo: window.open };
    URL.createObjectURL = b => { got.blobs.push(b); return o.cu.call(URL, b); };
    HTMLAnchorElement.prototype.click = function () { got.downloads = (got.downloads || []).concat(this.download); };
    navigator.clipboard.writeText = async t => { got.clip.push(t); };
    window.open = u => { got.opened.push(u); return null; };
    got.stop = () => { URL.createObjectURL = o.cu; HTMLAnchorElement.prototype.click = o.ac; navigator.clipboard.writeText = o.wt; window.open = o.wo; };
    return got;
  },
  async texts(got) { const out = []; for (const b of got.blobs) out.push({ type: b.type, text: b.type.startsWith('image/') ? '[image ' + b.size + ' bytes]' : await b.text() }); return out; },
  wait: ms => new Promise(r => setTimeout(r, ms)),
  // Is a line in an export? JSON: group.key exists; CSV: a row with part,field; text: its label line.
  inJson(t, id) { const [g, k] = id.split('.'); try { const j = JSON.parse(t); return !!(j[g] && k in j[g]); } catch (e) { return 'bad json'; } },
  inCsv(t, id) { const [g, k] = id.split('.'); return t.replace(/^\ufeff/, '').split('\r\n').some(r => r.startsWith(g + ',' + k + ',')); },
  inText(t, label) { return t.split('\n').some(l => l.startsWith('- ' + label + ':') || l === '**' + label + '**'); }
};"""


def setup(c):
    c.run(HELP)


# ---------------------------------------------------------------------------------------------------------------- 51
# A full report: Level 8 Bench, start 43, finished, with every part included and a picture.
FULL = r"""(async (kind, where) => {
  const A = AT.app, F = AT.feedback;
  if (!window.__solved) { A.begin(8, 'bench', 43); AT.expert.play(A.bench, 'right', 400); for (let i = 0; i < 900 && !A.bench.state().done; i++) A.bench.tick(); A.render(); A.closeBanner && A.closeBanner(); window.__solved = 1; }
  if (where === 'progress') { A.openProgress(); document.getElementById('progFeedback').click(); }
  else if (where === 'header') document.getElementById('feedbackBtn').click();
  else F.open();
  R6.click(`#feedback [data-kind=${kind}]`);
  for (const [f] of F.FORMS[kind]) R6.type('fb_' + f, 'typed ' + f + ' words');
  for (const p of ['reproduction', 'performance', 'screenshot']) R6.tick(p, true);
  R6.click('[data-do=shot]');
  R6.click('[data-do=preview]');
  return F.kept().map(x => [F.fid(x), x.label]);
})"""

# Everything the person can get out of the draft now, through the real buttons, on the step it is on.
EXPORTS = r"""(async (via) => {
  const F = AT.feedback, got = R6.catchAll(), o = {};
  try {
    if (F.state.step === 'form') {
      if (via !== 'copy') { R6.click('[data-do=quicksave]'); await R6.wait(20); }
      if (via !== 'save') { R6.click('[data-do=quickcopy]'); await R6.wait(20); }
      if (F.state.step === 'form') { R6.click('[data-do=preview]'); }
    }
    o.preview = [...document.querySelectorAll('.fbLines input')].map(e => [e.dataset.line, e.checked]);
    o.md = document.getElementById('fbText').value;
    if (!via || via === 'all') {
      R6.click('[data-do=json]'); R6.click('[data-do=csv]'); R6.click('[data-do=copy]');
      const png = document.querySelector('[data-do=png]'); o.png = png ? !png.disabled : null;
      // The picture is encoded in the background (canvas.toBlob): wait for it, so that it cannot land in a later case.
      if (png && !png.disabled) { png.click(); for (let i = 0; i < 150 && !got.blobs.some(b => b.type === 'image/png'); i++) await R6.wait(20); }
      await R6.wait(60);
    }
    o.out = await R6.texts(got); o.clip = got.clip;
  } finally { got.stop(); }
  return o;
})"""


def judge(r, fid, label, present):
    """Where the line is (True) or is not (False), in every output there is. Returns a list of problems."""
    bad = []
    pv = dict(r["preview"])
    if fid in pv and pv[fid] != present:
        bad.append(f"preview box {'unticked' if present else 'ticked'}")
    if fid not in pv and present:
        bad.append("not in the preview")
    md_has = any(l.startswith("- " + label + ":") or l == "**" + label + "**" for l in r["md"].split("\n"))
    if md_has != present:
        bad.append("preview text")
    g, k = fid.split(".")
    for o in r["out"]:
        if o["type"] == "application/json":
            j = json.loads(o["text"])
            has = (g in j and k in j[g]) or (g == "reproduction" and "performance" in j and k in j["performance"])
            if has != present:
                bad.append("saved JSON")
            if fid == "screenshot.picture" and not present and "data:image" in o["text"]:
                bad.append("an image is still embedded in the JSON")
        elif o["type"] == "text/csv":
            rows = o["text"].lstrip("\ufeff").split("\r\n")
            has = any(x.startswith(f"{g},{k},") or (g == "reproduction" and x.startswith(f"performance,{k},")) for x in rows)
            if has != present:
                bad.append("saved CSV")
        elif o["type"] == "image/png" and fid == "screenshot.picture" and not present:
            bad.append("a PNG was saved")
    for t in r["clip"]:
        if any(l.startswith("- " + label + ":") or l == "**" + label + "**" for l in t.split("\n")) != present:
            bad.append("copied text")
    if fid == "screenshot.picture" and r.get("png") is not None and r["png"] != present:
        bad.append("'Save the picture' button")
    return bad


def test51(c):
    print("51. Lines taken out of a feedback report stay out: preview, edit, Save locally, Copy, JSON, CSV, picture, sections, other experiment, other kind, new draft (rc.6)")
    setup(c)
    F = lambda js: c.run(js)
    lines = F(f"({FULL})('science','api')")
    F("AT.feedback.close()")
    fields = [(i, l) for i, l in lines]
    ids = [i for i, _ in fields]
    need = ["reproduction.seed", "reproduction.difficulty", "reproduction.optics", "reproduction.physics_version", "reproduction.readings", "reproduction.action_log",
            "reproduction.time_s", "performance.active_time_s", "performance.adjustments", "performance.score", "performance.stars", "performance.final_accuracy",
            "performance.stability", "performance.completed", "performance.excess_travel_turns", "performance.reversals", "performance.hints",
            "written.conditions", "written.reference", "written.observed", "screenshot.picture", "about.kind", "about.app_version"]
    check(f"the full report has every line the tests take out ({len(ids)} lines)", all(n in ids for n in need), str([n for n in need if n not in ids]))
    tested = [(i, l) for i, l in fields if i not in ("about.experiment", "about.experiment_name")] + [(i, l) for i, l in fields if i in ("about.experiment", "about.experiment_name")]
    fails = {}
    steps = {
        "A preview again": "R6.click('[data-do=form]');R6.click('[data-do=preview]');",
        "B edit, preview": "R6.click('[data-do=form]');R6.type(F.FORMS.science.map(x=>'fb_'+x[0])[1],'changed words');R6.click('[data-do=preview]');",
        "C edit, Save locally": "R6.click('[data-do=form]');R6.type('fb_expected','changed words');",
        "D edit, Copy": "R6.click('[data-do=form]');R6.type('fb_observed','changed again');",
        "E/F JSON and CSV from the preview": "",
        "G several edits, back and forth": "R6.click('[data-do=form]');R6.type('fb_observed','one');R6.type('fb_conditions','two');R6.click('[data-do=preview]');R6.click('[data-do=form]');R6.type('fb_reference','three');const s=document.getElementById('fb_instrument');s.value=s.options[1].value;s.dispatchEvent(new Event('change',{bubbles:true}));R6.click('[data-do=preview]');",
        "H section off and on again": "R6.click('[data-do=form]');{const g=ID.split('.')[0],p=g==='written'?'written':g==='about'?'reproduction':g;R6.tick(p,false);R6.tick(p,true);if(p==='screenshot'&&!F.state.shot)R6.click('[data-do=shot]');}R6.click('[data-do=preview]');",
        "K another experiment and back": "R6.click('[data-do=form]');{const s=document.getElementById('fb_level');s.value='3';s.dispatchEvent(new Event('change',{bubbles:true}));const t=document.getElementById('fb_level');t.value='8';t.dispatchEvent(new Event('change',{bubbles:true}));for(const p of ['reproduction','performance','screenshot'])R6.tick(p,true);if(!F.state.shot)R6.click('[data-do=shot]');}R6.click('[data-do=preview]');",
        "L another kind": "R6.click('[data-do=form]');R6.click('[data-do=menu]');R6.click('#feedback [data-kind=instrument]');R6.type('fb_what','instrument words');R6.type('fb_conditions','c');R6.click('[data-do=preview]');",
    }
    via = {"C edit, Save locally": "save", "D edit, Copy": "copy"}
    for fid, label in tested:
        for name, js in steps.items():
            if name == "L another kind" and fid in ("about.kind", "written.observed", "written.expected", "written.reference"):
                continue  # these lines are the kind itself, or fields the other form does not have
            r = c.run(f"""(async()=>{{const F=AT.feedback,ID={json.dumps(fid)};await ({FULL})('science','api');
              if(!R6.line(ID,false))return {{missing:1}};{js}const r=await ({EXPORTS})({json.dumps(via.get(name, 'all'))});const st=F.state.off.has(ID);F.close();r.kept=st;return r}})()""")
            if r.get("missing"):
                fails.setdefault(fid, []).append(f"{name}: no such line"); continue
            b = judge(r, fid, label, False)
            if not r["kept"]:
                b.append("forgotten by the draft")
            if b:
                fails.setdefault(fid, []).append(f"{name}: {', '.join(b)}")
    check(f"A-L: each of {len(tested)} lines, taken out in the preview, stays out of the preview, the preview text, Save locally (JSON), Copy, Save as JSON, "
          f"Save as CSV and the picture after: previewing again, editing, saving or copying straight from the form, several edits, a section turned off and on, "
          f"another experiment and back, another kind of report ({sum(len(steps) for _ in tested)} cases less those that do not apply)", not fails, json.dumps(fails)[:900])
    # The seed taken out with the configuration stays out when it comes with the attempt instead.
    r = c.run(f"""(async()=>{{const F=AT.feedback;await ({FULL})('science','api');R6.line('reproduction.seed',false);R6.click('[data-do=form]');R6.tick('reproduction',false);R6.click('[data-do=preview]');
      const r=await ({EXPORTS})('all');F.close();return r}})()""")
    seen = [o["text"] for o in r["out"] if o["type"] != "image/png"] + r["clip"] + [r["md"]]
    check("H2: the start number taken out with the configuration stays out when only the attempt is included (where it would come back as performance.seed)",
          not any(re.search(r'"seed"|,seed,|Start number', t) for t in seen), str([t[:120] for t in seen if "seed" in t][:2]))
    # I. Put back deliberately: the line is in every output again.
    bad = []
    for fid, label in tested:
        r = c.run(f"""(async()=>{{const F=AT.feedback;await ({FULL})('science','api');R6.line({json.dumps(fid)},false);R6.click('[data-do=form]');R6.type('fb_observed','edited');
          R6.click('[data-do=preview]');R6.line({json.dumps(fid)},true);const r=await ({EXPORTS})('all');F.close();return r}})()""")
        b = judge(r, fid, label, True)
        if b:
            bad.append(f"{fid}: {b}")
    check(f"I: a line ticked again in the preview is back in the preview, JSON, CSV and copied text (all {len(tested)} lines)", not bad, "; ".join(bad[:4]))
    # The form says which lines stay out.
    r = c.run(f"""(async()=>{{const F=AT.feedback;await ({FULL})('science','api');R6.line('reproduction.seed',false);R6.line('performance.score',false);R6.click('[data-do=form]');
      const n=document.getElementById('fbOffNote');const t=n?n.textContent:'';F.close();return t}})()""")
    check("the form names the lines taken out and how to put them back", "Start number (seed)" in r and "Score" in r and "tick" in r, r)
    # J. A new draft starts with nothing taken out.
    r = c.run(f"""(async()=>{{const F=AT.feedback;await ({FULL})('science','api');R6.line('reproduction.seed',false);F.close();await ({FULL})('science','api');
      const r=await ({EXPORTS})('all');r.off=F.state.off.size;F.close();return r}})()""")
    check("J: closing the draft and opening a new report starts again with every line in", r["off"] == 0 and not judge(r, "reproduction.seed", "Start number (seed)", True), str(r["off"]))
    # M, N: from the Progress page and from the header, the same rule.
    for where in ("progress", "header"):
        r = c.run(f"""(async()=>{{const F=AT.feedback;await ({FULL})('bug',{json.dumps(where)});R6.line('reproduction.seed',false);R6.line('screenshot.picture',false);R6.click('[data-do=form]');R6.type('fb_what','edited');
          const r=await ({EXPORTS})('save');const r2=await ({EXPORTS})('copy');r.clip=r2.clip;F.close();if({json.dumps(where)}==='progress')AT.app.closeProgress();return r}})()""")
        b = judge(r, "reproduction.seed", "Start number (seed)", False) + judge(r, "screenshot.picture", "Picture", False)
        check(f"{'M' if where == 'progress' else 'N'}: started from {'the Progress page' if where == 'progress' else 'the experiment (header button)'}, lines taken out stay out of Save locally and Copy after an edit", not b, str(b))
    # O. During an Exam the bench parts cannot be chosen; a written line taken out stays out.
    r = c.run(f"""(async()=>{{const A=AT.app,F=AT.feedback;A.begin(8,'assess',43);A.render();F.open('science');R6.type('fb_observed','o');R6.type('fb_expected','e');R6.type('fb_conditions','typed conditions');
      R6.click('[data-do=preview]');R6.line('written.conditions',false);R6.click('[data-do=form]');R6.type('fb_observed','changed');const r=await ({EXPORTS})('all');
      r.disabled=['reproduction','performance','screenshot'].map(p=>document.querySelector(`[data-part=${{p}}]`));F.close();window.__solved=0;return r}})()""")
    b = judge(r, "written.conditions", "Conditions (difficulty, laser power, what you changed)", False)
    check("O: during an Exam, a written line taken out stays out after an edit, in every export", not b, str(b))
    check("no network request, no console errors", not c.requests and not c.errors, "; ".join(c.errors[:3] + c.requests[:3]))


# ---------------------------------------------------------------------------------------------------------------- 52
# Picture files read in a controlled order: createImageBitmap is replaced by one whose answers the test releases.
DECODE = r"""(()=>{
  window.D6 = { q: [], closed: 0, real: window.__realCIB || (window.__realCIB = createImageBitmap) };
  createImageBitmap = file => new Promise((res, rej) => D6.q.push({ name: file.name, res, rej }));
  D6.bitmap = (color, w, h) => { const cv = document.createElement('canvas'); cv.width = w || 40; cv.height = h || 30; const x = cv.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, cv.width, cv.height); cv.close = () => { D6.closed++; }; return cv; };
  D6.give = (name, color, w, h) => { const i = D6.q.findIndex(x => x.name === name); const d = D6.q.splice(i, 1)[0]; d.res(D6.bitmap(color, w, h)); return new Promise(r => setTimeout(r, 30)); };
  D6.fail = name => { const i = D6.q.findIndex(x => x.name === name); const d = D6.q.splice(i, 1)[0]; d.rej(new Error('not a picture')); return new Promise(r => setTimeout(r, 30)); };
  D6.choose = name => { const inp = document.getElementById('fbFile'); const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' })); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); };
  D6.color = () => { const s = AT.feedback.state; if (!s || !s.shot) return null; const p = s.shot.getContext('2d').getImageData(1, 1, 1, 1).data; return p[0] > 200 ? 'red' : p[2] > 200 ? 'blue' : p[1] > 200 ? 'green' : 'other'; };
  D6.form = () => { AT.feedback.open('general'); R6.type('fb_what', 'words'); R6.tick('screenshot', true); };
  D6.restore = () => { createImageBitmap = D6.real; };
  return 1; })()"""


def test52(c):
    print("52. A picture still being read belongs to its draft and its request: late, old, removed, turned-off and closed-window results are dropped (rc.6)")
    setup(c)
    c.run("(()=>{const A=AT.app;A.begin(3,'bench',42);A.render();return 1})()")
    c.run(DECODE)
    cases = {
        "A then B, B read first, A last: only B is kept": "D6.form();D6.choose('A');D6.choose('B');await D6.give('B','blue');await D6.give('A','red');return D6.color()==='blue'",
        "A then B, A read first, B last: B is kept": "D6.form();D6.choose('A');D6.choose('B');await D6.give('A','red');await D6.give('B','blue');return D6.color()==='blue'",
        "a picture removed while a newer file is still being read: nothing comes back": "D6.form();D6.choose('A');await D6.give('A','red');D6.choose('B');R6.click('[data-do=noshot]');await D6.give('B','blue');return D6.color()===null",
        "a file chosen, then a picture of the instruments taken: the picture of the instruments stays": "D6.form();D6.choose('A');R6.click('[data-do=shot]');const s=AT.feedback.state.shot;await D6.give('A','red');return AT.feedback.state.shot===s",
        "a file chosen, the window closed and a new report opened: the new draft has no picture": "D6.form();D6.choose('A');AT.feedback.close();D6.form();await D6.give('A','red');return D6.color()===null&&!AT.feedback.state.shot",
        "a file chosen, then the screenshot turned off: nothing is added, nor when it is turned on again": "D6.form();D6.choose('A');R6.tick('screenshot',false);await D6.give('A','red');R6.tick('screenshot',true);return D6.color()===null",
        "a file chosen, then another experiment chosen: dropped": "D6.form();D6.choose('A');const s=document.getElementById('fb_level');s.value='5';s.dispatchEvent(new Event('change',{bubbles:true}));await D6.give('A','red');return D6.color()===null",
        "a file chosen, then another kind of report: dropped": "D6.form();D6.choose('A');R6.click('[data-do=menu]');R6.click('#feedback [data-kind=usability]');R6.type('fb_what','w');R6.tick('screenshot',true);await D6.give('A','red');return D6.color()===null",
        "a picture of the bench, then another experiment: the bench picture shows the old one and is dropped": "D6.form();R6.click('[data-do=shot]');const s=document.getElementById('fb_level');s.value='5';s.dispatchEvent(new Event('change',{bubbles:true}));return !AT.feedback.state.shot",
        # rc.6 kept the earlier picture here. rc.6.1 lets it go when the new file is chosen, on purpose: the old picture must never pass for the new one.
        "a file that is not a picture: a message, and the earlier picture is gone, as the message says": "D6.form();D6.choose('A');await D6.give('A','lime');const had=D6.color();D6.choose('X');await D6.fail('X');return had==='green'&&D6.color()===null&&document.getElementById('fbShotState').textContent===AT.T.fb.shotState.failed&&/no picture now/.test(AT.T.fb.shotState.failed)",
        "an unreadable file in a closed draft changes nothing in the next one": "D6.form();D6.choose('X');AT.feedback.close();D6.form();await D6.fail('X');return D6.color()===null&&document.getElementById('fbShotState').textContent===''",
        "a picture taken out in the preview stays out when a new file arrives": "D6.form();D6.choose('A');await D6.give('A','red');R6.click('[data-do=preview]');R6.line('screenshot.picture',false);R6.click('[data-do=form]');D6.choose('B');await D6.give('B','blue');const k=AT.feedback.kept();return !k.some(x=>x.key==='picture')&&!AT.feedback.json(k).includes('data:image')",
        "20 open-choose-close cycles, then all read: the last draft has no picture and every decoded image is released": "const c0=D6.closed;for(let i=0;i<20;i++){D6.form();D6.choose('C'+i);AT.feedback.close();}D6.form();for(let i=19;i>=0;i--)await D6.give('C'+i,'red');return D6.color()===null&&D6.closed-c0===20",
        "a large picture is redrawn on a new canvas no larger than 1600 px (no file data kept)": "D6.form();D6.choose('L');await D6.give('L','red',4000,1000);const s=AT.feedback.state.shot;return s instanceof HTMLCanvasElement&&s.width===1600&&s.height===400&&!('close' in s)",
        "every kept or dropped decoded image is released": "const c0=D6.closed;D6.form();D6.choose('A');D6.choose('B');await D6.give('A','red');await D6.give('B','blue');return D6.closed-c0===2",
    }
    for name, js in cases.items():
        r = c.run(f"(async()=>{{try{{const ok={'await (async()=>{' + js + '})()'};return {{ok}}}}finally{{AT.feedback.close();}}}})()")
        check(name, r["ok"] is True, json.dumps(r))
    # A pending file from an ordinary report cannot reach a report made during an Exam.
    r = c.run("""(async()=>{D6.form();D6.choose('A');AT.feedback.close();const A=AT.app;A.begin(8,'assess',7);A.render();AT.feedback.open('general');R6.type('fb_what','w');
      const can=[!!document.getElementById('fbFile'),!!document.querySelector('[data-do=shot]'),document.querySelector('[data-part=screenshot]').disabled];await D6.give('A','red');
      const k=AT.feedback.kept();AT.feedback.close();A.begin(3,'bench',42);A.render();return {can,pic:k.some(x=>x.key==='picture'),shot:false}})()""")
    check("during an Exam no picture can be taken or chosen, and a file still being read from an earlier report is not added", r["can"] == [False, False, True] and not r["pic"], json.dumps(r))
    # The real browser decoder, once: a real PNG file goes through and comes out as a new canvas.
    c.run("D6.restore()")
    r = c.run("""(async()=>{const cv=document.createElement('canvas');cv.width=30;cv.height=20;cv.getContext('2d').fillStyle='#00f';cv.getContext('2d').fillRect(0,0,30,20);
      const b=await new Promise(r=>cv.toBlob(r,'image/png'));D6.form();const inp=document.getElementById('fbFile'),dt=new DataTransfer();dt.items.add(new File([b],'real.png',{type:'image/png'}));inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));
      for(let i=0;i<50&&!AT.feedback.state.shot;i++)await new Promise(r=>setTimeout(r,20));const s=AT.feedback.state.shot,o={w:s&&s.width,h:s&&s.height,c:D6.color()};AT.feedback.close();return o})()""")
    check("a real PNG file, read by the browser's own decoder, is added as a new 30 x 20 canvas", r == {"w": 30, "h": 20, "c": "blue"}, json.dumps(r))
    check("no network request, no console errors", not c.requests and not c.errors, "; ".join(c.errors[:3] + c.requests[:3]))


# ---------------------------------------------------------------------------------------------------------------- 53
def follow(c, watchdog=60.0):
    """The live page after an alignment: polls the bench's own clock until it finishes. The wall clock is only a watchdog."""
    s0 = c.run("(()=>{const s=AT.app.bench.state(),c=AT.app.bench.cfg;return {last:s.lastMoveTick,hold:c.hold,dt:c.dt,clock:AT.app.clockStats()}})()")
    t0, bad, n = time.monotonic(), [], 0
    while True:
        s = c.run("(()=>{const s=AT.app.bench.state();return {tick:s.tick,held:s.held,done:s.done,doneTick:s.doneTick,last:s.lastMoveTick,pausedTicks:s.pausedTicks,note:document.getElementById('note').classList.contains('done'),banner:!document.getElementById('banner').hidden,clock:document.getElementById('clock').textContent}})()")
        n += 1
        if not s["done"] and (s["held"] >= s0["hold"] - 1e-9 or abs(s["held"] - (s["tick"] - s["last"]) * s0["dt"]) > 1e-6):
            bad.append(f"tick {s['tick']}: held {s['held']:.3f}")
        if s["done"] and s["note"]:
            break
        if time.monotonic() - t0 > watchdog:
            return dict(ok=False, why=f"WATCHDOG after {watchdog:g} s wall: {s}, frame clock {c.run('AT.app.clockStats()')}")
        time.sleep(0.15)
    cl = c.run("AT.app.clockStats()")
    ticks, need = s["doneTick"] - s["last"], round(s0["hold"] / s0["dt"])
    shown = c.run(f"AT.T.clock({s['doneTick']}*AT.app.bench.cfg.dt)")
    return dict(ok=ticks == need and not bad and s["clock"] == shown and s["banner"], ticks=ticks, need=need, wall=round(time.monotonic() - t0, 2), samples=n, paused=s["pausedTicks"],
                dropped=round(cl["dropped_s"] - s0["clock"]["dropped_s"], 2), gaps=cl["long_gaps"] - s0["clock"]["long_gaps"], clock=s["clock"], bad=bad[:3])


def test53(c):
    print("53. The finish on the simulation's clock: exact hold, no early finish, resets, pauses, stalls, dialogs, hidden page, restarts, with a wall-clock watchdog (rc.6)")
    # Engine clock, driven tick by tick: every level, Guided and Bench (Hard drifts on purpose, so its hold can break).
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++)for(const d of ['guided','bench']){const b=AT.createBench({level:lv,difficulty:d,seed:12,optics:AT.opticsDefault});AT.expert.play(b,'right',600);
      const s=b.state(),need=Math.round(b.cfg.hold/b.cfg.dt);let early=false;for(let i=0;i<need-1;i++){b.tick();if(b.state().done)early=true;}const before=b.state();b.tick();const after=b.state();
      out.push({lv,d,need,early,heldBefore:before.held,done:after.done,at:after.doneTick-s.lastMoveTick,valid:s.done||true})}return out})()""")
    bad = [x for x in r if x["early"] or x["done"] is not True or x["at"] != x["need"]]
    check(f"every level, Guided and Bench, after the expert's alignment: not finished after hold/dt - 1 ticks, finished at exactly hold/dt ticks ({len(r)} benches)", not bad, json.dumps(bad[:3]))
    r = c.run("""(()=>{const b=AT.createBench({level:2,difficulty:'bench',seed:12,optics:AT.opticsDefault});AT.expert.play(b,'right',600);const k=b.KNOBS[0];
      for(let i=0;i<100;i++)b.tick();const mid=b.state().held;b.turn(k,0.5);for(let i=0;i<5;i++)b.tick();const broke=b.state();AT.expert.play(b,'right',600);const last=b.state().lastMoveTick;
      for(let i=0;i<199;i++)b.tick();const s199=b.state();b.tick();const s200=b.state();
      b.setPaused(true);return {mid,brokeHeld:broke.held,brokeDone:broke.done,last,d199:s199.done,d200:s200.done,at:s200.doneTick-last}})()""")
    check("a misalignment during the hold resets it; after realigning, the hold counts again from the last move and finishes 200 ticks later", abs(r["mid"] - 5) < 1e-9 and r["brokeHeld"] == 0 and not r["brokeDone"] and not r["d199"] and r["d200"] and r["at"] == 200, json.dumps(r))
    r = c.run("""(()=>{const b=AT.createBench({level:2,difficulty:'bench',seed:12,optics:AT.opticsDefault});AT.expert.play(b,'right',600);const s0=b.state();for(let i=0;i<60;i++)b.tick();
      b.setPaused(true);for(let i=0;i<500;i++)b.tick();const p=b.state();b.setPaused(false);for(let i=0;i<139;i++)b.tick();const q=b.state();b.tick();const e=b.state();
      return {heldPaused:p.held,tickPaused:p.tick-s0.tick,pausedTicks:p.pausedTicks,q:q.done,e:e.done,active:e.doneTick-s0.lastMoveTick}})()""")
    check("pausing does not advance the hold (500 paused ticks: held stays 3 s, the bench clock stays); after resuming it finishes after 200 active ticks", abs(r["heldPaused"] - 3) < 1e-9 and r["tickPaused"] == 60 and r["pausedTicks"] >= 500 and not r["q"] and r["e"] and r["active"] == 200, json.dumps(r))
    # The live page, through its own frame loop.
    def live(lv, during=None, after=None, label=""):
        c.run(f"(()=>{{const A=AT.app;A.begin({lv},'bench',12);AT.expert.play(A.bench,'right',600);A.render();return 1}})()")
        if during:
            c.run(during)
        res = follow(c)
        if after:
            c.run(after)
        return res
    r = live(2)
    check(f"live page, Level 2: finishes exactly 200 ticks (10 s of bench time) after the last move, never before; the clock shows the bench time and the result appears", r["ok"], json.dumps(r))
    # Deliberate stalls: the page's main thread is kept busy for 400 ms every 700 ms while it holds.
    stall = "window.__stall=setInterval(()=>{const t=performance.now();while(performance.now()-t<400);},700);1"
    r = live(2, stall, "clearInterval(window.__stall);1")
    check(f"with the browser stalled 400 ms in every 700 ms: still exactly 200 ticks; the frame time not credited is counted (dropped {r.get('dropped')} s in {r.get('gaps')} long gaps), wall time {r.get('wall')} s",
          r["ok"] and r["gaps"] > 0 and r["dropped"] > 0, json.dumps(r))
    # An explanation window open during the hold: the bench pauses.
    r = live(2, "setTimeout(()=>AT.app.openSetup(),1500);setTimeout(()=>AT.app.closeSetup(),3500);1")
    check("a window opened for 2 s during the hold pauses the bench: still exactly 200 active ticks, with paused ticks counted", r["ok"] and r["paused"] > 0, json.dumps(r))
    # A hidden page (document.hidden emulated in the page; the frame loop reads it every frame).
    r = live(2, "setTimeout(()=>Object.defineProperty(document,'hidden',{get:()=>true,configurable:true}),1500);setTimeout(()=>{delete document.hidden},3500);1")
    check("a hidden page (emulated for 2 s) pauses the bench: still exactly 200 active ticks, paused ticks counted", r["ok"] and r["paused"] > 0, json.dumps(r))
    # Background and foreground through the browser itself, where it can: the page frozen and woken by the browser.
    try:
        c.run(f"(()=>{{const A=AT.app;A.begin(2,'bench',12);AT.expert.play(A.bench,'right',600);A.render();return 1}})()")
        time.sleep(1.0); s0 = c.run("AT.app.clockStats()"); t0 = c.run("AT.app.bench.state().tick")
        c.call("Page.setWebLifecycleState", state="frozen"); time.sleep(2.0); c.call("Page.setWebLifecycleState", state="active")
        # Headless Chrome leaves a woken page hidden (no animation frames) until it is given the focus again, as a
        # person would by coming back to the tab; the bench stands still meanwhile.
        time.sleep(1.0); hidden = c.run("document.hidden"); c.call("Emulation.setFocusEmulationEnabled", enabled=True)
        r = follow(c); r["hidden_after_wake"] = hidden
        s1 = c.run("AT.app.clockStats()"); away = round(s1["dropped_s"] - s0["dropped_s"], 2)
        r["dropped_from_freeze_on"] = away; r["tick_before_freeze"] = t0
        check(f"the page frozen for 2 s by the browser (Page.setWebLifecycleState), woken and brought back to the foreground: still exactly 200 ticks after the last move; the time away is not credited ({away} s not credited from the freeze on)",
              r["ok"] and away > 1.0, json.dumps(r))
    except RuntimeError as e:
        skip(f"page frozen by the browser: this browser does not offer it ({str(e)[:80]})")
    # Restarts in a row, then a normal finish.
    r = c.run("""(()=>{const A=AT.app,o=[];for(let i=0;i<6;i++){A.begin(2,'bench',12);AT.expert.play(A.bench,'right',600);for(let k=0;k<50;k++)A.bench.tick();A.begin(2,'bench',12);const s=A.bench.state();o.push([s.tick,s.held,s.done]);}return o})()""")
    check("six restarts in a row each start at tick 0 with no hold and not finished", all(x == [0, 0, False] for x in r), str(r))
    r = live(9)
    check("after the restarts, a live Level 9 still finishes exactly at its hold", r["ok"], json.dumps(r))
    # The 250 ms cap, as a person sees it: frames after a 2 s gap credit 0.25 s, not 2 s.
    r = c.run("""(async()=>{const A=AT.app;A.begin(1,'bench',3);A.render();await new Promise(r=>setTimeout(r,300));const s0=A.bench.state().tick,c0=AT.app.clockStats();const t=performance.now();while(performance.now()-t<2000);
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const c1=AT.app.clockStats();return {ticks:A.bench.state().tick-s0,dropped:c1.dropped_s-c0.dropped_s}})()""")
    check("a 2 s freeze of the page moves the bench by at most about 0.25 s (5 ticks) plus the frames after it, and the rest is counted as not credited", r["ticks"] <= 12 and r["dropped"] > 1.5, json.dumps(r))
    # And without WebGL: the same live finish in a browser with WebGL and 3D turned off.
    import chrome as chrome_mod
    P = chrome_mod.subprocess.Popen
    chrome_mod.subprocess.Popen = lambda args, **k: P(args[:-1] + ["--disable-webgl", "--disable-3d-apis"] + args[-1:], **k)
    try:
        b = chrome_mod.Chrome(1366, 768)
    finally:
        chrome_mod.subprocess.Popen = P
    try:
        b.open(PAGE); time.sleep(1); b.run((ROOT / "tests" / "expert.js").read_text(encoding="utf-8"))
        b.run("(()=>{const A=AT.app;A.begin(2,'bench',12);AT.expert.play(A.bench,'right',600);A.render();return 1})()")
        r = follow(b); r["view"] = b.run("!!AT.app.view"); r["errors"] = b.errors[:2]
    finally:
        b.close()
    check("WebGL turned off: the live page finishes exactly at its hold too", r["ok"] and not r["view"] and not r["errors"], json.dumps(r))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


# ---------------------------------------------------------------------------------------------------------------- 54
def test54(c):
    print("54. The performance record says what it measured: default start-up, controls present, visible and used, render submitted and completed (rc.6)")
    sha = hashlib.sha256(PAGE.read_bytes()).hexdigest()
    tool = (ROOT / "tools" / "measure_performance.py").read_text(encoding="utf-8")
    check("the tool sends a real key press through the browser's input pipeline and waits for the page's own response", "Input.dispatchKeyEvent" in tool and "first_response_ms" in tool and "accepted" in tool)
    check("the tool places a WebGL fence after the first render and does not claim display presentation", "fenceSync" in tool and "SYNC_GPU_COMMANDS_COMPLETE" in tool and re.search(r"Not measured: when a frame is physically shown", tool))
    check("the tool states that OpticEZ always starts on its default experiment and times the requested one separately", "always opens on its default" in tool and "requested_experiment_load_ms" in tool)
    files = sorted((ROOT / "docs" / "performance").glob(f"{TAG}_performance_*.json"))
    names = {f.name for f in files}
    need = {f"{TAG}_performance_chrome_gpu.json", f"{TAG}_performance_edge_gpu.json", f"{TAG}_performance_chrome_software.json", f"{TAG}_performance_chrome_nowebgl.json"}
    check(f"records for Chrome GPU, Edge GPU, Chrome software WebGL and Chrome without WebGL", need <= names, str(sorted(names)))
    bad = []
    for f in files:
        d = json.loads(f.read_text(encoding="utf-8"))
        if d.get("html_sha256") != sha:
            bad.append(f"{f.name}: page {str(d.get('html_sha256'))[:12]}, not this build"); continue
        if "default start-up" not in d.get("definitions", ""):
            bad.append(f"{f.name}: no definitions")
        for k, run in d["runs"].items():
            t = {n: v["median"] for n, v in run["timings"].items()}
            if run.get("errors"):
                bad.append(f"{f.name} {k}: {run['errors'][:1]}")
            order = ["controls_present_ms", "controls_visible_ms", "first_input_ms", "first_response_ms"]
            got = [t.get(x) for x in order]
            if None in got or any(a > b + 0.5 for a, b in zip(got, got[1:])):
                bad.append(f"{f.name} {k}: controls present/visible/input/response {got}")
            if d["mode"] != "nowebgl" and not (t.get("default_models_ms") and t.get("default_render_submitted_ms") and t["default_render_submitted_ms"] >= t["default_models_ms"]):
                bad.append(f"{f.name} {k}: render submitted before models")
            if d["mode"] != "nowebgl" and t.get("default_render_completed_ms") and t["default_render_completed_ms"] < t["default_render_submitted_ms"]:
                bad.append(f"{f.name} {k}: render completed before submitted")
            if "controls_usable_ms" in t or "first_3d_frame_ms" in t:
                bad.append(f"{f.name} {k}: an rc.5 name that claimed more than it measured")
    check("every record is of this build; controls present <= visible <= first accepted input <= first response; render submitted after the models and completed after it; no failed run hidden", not bad, "; ".join(bad[:4]))
    doc = (ROOT / "docs" / "PERFORMANCE.md").read_text(encoding="utf-8")
    check("docs/PERFORMANCE.md uses the same names, says 'default start-up' and does not promise 60 fps on every device",
          "default start-up" in doc and "first_response_ms" in doc and "controls_present_ms" in doc and not re.search(r"guarantee[sd]? 60|60 fps on every", doc, re.I))


# ---------------------------------------------------------------------------------------------------------------- 55
LABELS = r"""(()=>{
 const sv=document.getElementById('benchView'); if(!sv||!sv.getBoundingClientRect().width) return {hidden:true};
 const R=e=>{const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}};
 const inter=(a,b,m)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l)-m)*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t)-m)>0;
 const box=R(sv), ctm=sv.getScreenCTM();
 const texts=[...sv.querySelectorAll('text')].filter(t=>t.textContent.trim()&&getComputedStyle(t).display!=='none').map(t=>{const r=R(t);return {name:t.textContent.trim(),fs:parseFloat(getComputedStyle(t).fontSize)*ctm.a,...r,t:r.t+0.12*r.h,b:r.b-0.12*r.h}});
 const out={pageScroll:document.documentElement.scrollWidth-innerWidth,overlaps:[],clipped:[],onParts:[],onBeam:[],onControls:[],small:Math.min(...texts.map(t=>t.fs)),n:texts.length};
 for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++)if(inter(texts[i],texts[j],1))out.overlaps.push(texts[i].name+' / '+texts[j].name);
 for(const t of texts)if(t.l<box.l-0.5||t.r>box.r+0.5||t.t<box.t-0.5||t.b>box.b+0.5)out.clipped.push(t.name);
 const parts=[...sv.querySelectorAll('rect,path')].filter(e=>{const f=e.getAttribute('fill'),s=e.getAttribute('stroke');if(e===sv.firstElementChild)return false;if(e.getAttribute('stroke-dasharray')||e.classList.contains('side')||e.id==='lit')return false;if(f==='transparent'||(f==='none'&&!s))return false;if(s==='#121517')return false;const r=e.getBoundingClientRect();return r.width<box.w*0.5&&r.height<box.h*0.5}).map(e=>({tag:e.tagName,...R(e)}));
 for(const t of texts)for(const p of parts)if(inter(t,p,1))out.onParts.push(t.name);
 const pts=[];for(const b of sv.querySelectorAll('path[stroke-dasharray],path.side,#lit')){let L=0;try{L=b.getTotalLength()}catch(e){}for(let s=0;s<=L;s+=2){const q=b.getPointAtLength(s),p=new DOMPoint(q.x,q.y).matrixTransform(b.getScreenCTM());pts.push(p)}}
 for(const t of texts)if(pts.some(p=>p.x>t.l+1&&p.x<t.r-1&&p.y>t.t+1&&p.y<t.b-1))out.onBeam.push(t.name);
 const ctl=[...document.querySelectorAll('#stageBox button, #stageBox select, #stageBox input')].filter(e=>e.offsetParent).map(e=>({n:e.textContent.trim()||e.id,...R(e)}));
 for(const t of texts)for(const k of ctl)if(inter(t,k,0))out.onControls.push(t.name+' under '+k.n);
 return out})()"""
LSIZES = [(320, 568, True, 1), (360, 800, True, 1), (390, 844, True, 1), (430, 932, True, 1), (768, 1024, True, 1), (1024, 768, False, 1), (1366, 768, False, 1), (1920, 1080, False, 1), (683, 384, False, 2)]


def labels(b, top=False):
    bad, small = [], {}
    for w, h, m, d in LSIZES:
        b.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=d, mobile=m); time.sleep(0.4)
        for lv in range(1, 14):
            b.run(f"AT.app.begin({lv},'bench',42);{'AT.app.setView(' + chr(39) + 'top' + chr(39) + ');' if top else ''}AT.app.render();1")
            r = b.run(LABELS)
            if r.get("hidden"):
                bad.append(f"{w}x{h} L{lv}: diagram not shown"); continue
            small[f"{w}x{h}"] = round(min(small.get(f"{w}x{h}", 99), r["small"]), 2)
            found = {k: r[k] for k in ("overlaps", "clipped", "onParts", "onBeam", "onControls") if r[k]}
            if found or r["pageScroll"] > 0 or r["small"] < 12:
                bad.append(f"{w}x{h}{'@2x' if d == 2 else ''} L{lv}: {json.dumps(found)[:160]} scroll {r['pageScroll']} smallest {r['small']:.2f}")
    b.call("Emulation.setDeviceMetricsOverride", width=1366, height=650, deviceScaleFactor=1, mobile=False)
    return bad, small


def test55(c):
    print("55. The diagram's labels as rendered: no label on another, on a part, on the beam or under a control, none cut off, none below 12 px, no page scrolling sideways (rc.6)")
    import chrome as chrome_mod
    P = chrome_mod.subprocess.Popen
    chrome_mod.subprocess.Popen = lambda args, **k: P(args[:-1] + ["--disable-webgl", "--disable-3d-apis"] + args[-1:], **k)
    try:
        b = chrome_mod.Chrome(1366, 768)
    finally:
        chrome_mod.subprocess.Popen = P
    try:
        b.open(PAGE); time.sleep(1)
        bad, small = labels(b)
        b12 = b.run("""(()=>{AT.app.begin(12,'bench',42);AT.app.render();const t=[...document.querySelectorAll('#benchView text')];const f=n=>t.find(x=>x.textContent===n).getBoundingClientRect();const a=f('Rejected port'),m=f('Meter');
          const d=[...document.querySelectorAll('#benchView rect')].find(r=>r.getAttribute('height')==='12').getBoundingClientRect();return {gapX:m.left-a.right,dumpRight:d.left-a.right,dumpY:Math.abs((a.top+a.bottom)/2-(d.top+d.bottom)/2)}})()""")
        b.call("Emulation.setDeviceMetricsOverride", width=360, height=800, deviceScaleFactor=1, mobile=True); time.sleep(0.4)
        sel = b.run("""(async()=>{const out=[];for(const lv of [1,12,13]){AT.app.begin(lv,'bench',42);AT.app.render();await new Promise(r=>setTimeout(r,300));const e=document.getElementById('expBtn'),n=document.getElementById('expName');
          const head=document.getElementById('benchTitle');out.push({lv,full:n.textContent,title:e.title,acc:e.textContent,cut:n.scrollWidth>n.clientWidth,h:Math.round(document.querySelector('header').getBoundingClientRect().height),head:head.textContent,headShown:!!head.offsetParent&&head.getBoundingClientRect().width>0})}return out})()""")
        errors = b.errors[:3]
    finally:
        b.close()
    check("WebGL off (the diagram is the bench view): all 13 levels at 320x568, 360x800, 390x844, 430x932, 768x1024, 1024x768, 1366x768, 1920x1080 and 683x384 at "
          "device pixel ratio 2 (the 200% zoom emulation): no collisions, nothing cut off, no sideways page scroll, no label below 12 rendered px", not bad, "; ".join(bad[:4]))
    check(f"smallest rendered label per size, WebGL off: {json.dumps(small)}", min(small.values()) >= 12)
    check("Level 12: 'Rejected port' sits beside its dump, level with it, apart from 'Meter' (the rc.5 phone diagram had them touching)",
          b12["gapX"] > 4 and 0 < b12["dumpRight"] < 20 and b12["dumpY"] < 8, json.dumps(b12))
    check("on a 360 px phone the experiment button may cut its text, but its accessible name and tooltip hold the whole name and the bench heading shows it",
          all(x["full"].startswith(f"Level {x['lv']}:") and x["title"] == x["full"] and x["full"] in x["acc"] and x["head"] and x["headShown"] and x["head"] in x["full"] for x in sel), json.dumps(sel)[:400])
    bad, small = labels(c, top=True)
    check(("WebGL on, top view chosen" if has3d(c) else "WebGL off, the diagram once more in this run's own browser") + ": the same checks at the same sizes", not bad, "; ".join(bad[:4]))
    c.run("AT.app.setView(AT.app.view?'3d':'top');1")
    check("no console errors", not c.errors and not errors, "; ".join(c.errors[:3] + errors))


# ---------------------------------------------------------------------------------------------------------------- 56
EXAM_ALLOWED = {"schema", "about.kind", "about.app_version", "about.experiment", "about.experiment_name", "about.note"}


def test56(c):
    print("56. An active Exam: all 9 kinds of report on all 13 levels (117 reports), each through Preview, Save as JSON, Save as CSV, Copy, Save locally and the form's Copy (rc.6)")
    setup(c)
    kinds = c.run("AT.feedback.KINDS.concat(['questionnaire'])")
    bad, n, outs = [], 0, 0
    secret = re.compile(r"\b13579\b|seed|start number|offset|toleran|score|stars|action|readings|optics|time_s|picture|data:image|active_time|accuracy|stability|adjustments|reversals|hint|physics_version|\bmm\b|µW|nW|mrad", re.I)
    for lv in range(1, 14):
        c.run(f"(()=>{{const A=AT.app;A.begin({lv},'assess',13579);AT.expert.play(A.bench,'right',3);A.render();return 1}})()")
        for kind in kinds:
            r = c.run(f"""(async()=>{{const F=AT.feedback,A=AT.app;if(!A.context().exam)return {{notExam:1}};F.open({json.dumps(kind)});
              const forms=F.FORMS[{json.dumps(kind)}]||[];for(const [f] of forms)R6.type('fb_'+f,'my words for '+f);if({json.dumps(kind)}==='questionnaire')R6.type('fb_improve','my words');
              const parts=['reproduction','performance','screenshot'].map(p=>{{const e=document.querySelector(`[data-part=${{p}}]`);const d=e.disabled;e.click();return d&&!e.checked}});
              const pic=[!!document.getElementById('fbFile'),!!document.querySelector('[data-do=shot]')];
              const got=R6.catchAll();try{{R6.click('[data-do=quicksave]');R6.click('[data-do=quickcopy]');await R6.wait(20);if(F.state.step==='form')R6.click('[data-do=preview]');
                const md=document.getElementById('fbText').value,lines=[...document.querySelectorAll('.fbLines input')].map(e=>e.dataset.line);R6.click('[data-do=json]');R6.click('[data-do=csv]');R6.click('[data-do=copy]');await R6.wait(40);
                const out=await R6.texts(got);return {{parts,pic,md,lines,out,clip:got.clip,name:AT.T.levelNames[{lv}],png:!!document.querySelector('[data-do=png]')}}}}finally{{got.stop();F.close();}}}})()""")
            n += 1
            if r.get("notExam"):
                bad.append(f"L{lv}: not an Exam"); break
            where = f"L{lv} {kind}"
            if not all(r["parts"]) or any(r["pic"]) or r["png"]:
                bad.append(f"{where}: a bench part or picture could be chosen {r['parts']} {r['pic']}")
            labels = c.run("(W=>[W.f.conditions,W.cats.education[0],W.cats.education[1],W.f.experiment])(AT.strings.en.fb)")
            for o in r["out"]:
                outs += 1
                if o["type"] == "application/json":
                    j = json.loads(o["text"])
                    keys = {f"{g}.{k}" for g, v in j.items() if g != "schema" for k in v} | ({"schema"} if "schema" in j else set())
                    extra = {k for k in keys if k not in EXAM_ALLOWED and not k.startswith("written.")}
                    if extra or j["about"].get("experiment") != lv or j["about"].get("experiment_name") != r["name"] or j["about"].get("app_version") != VERSION:
                        bad.append(f"{where} JSON: {sorted(extra)} {j['about']}")
                    if kind != "questionnaire" and "note" in j["about"]:
                        bad.append(f"{where}: a note on a report that is not the questionnaire")
                elif o["type"] == "text/csv":
                    rows = [x.split(",")[0] + "." + x.split(",")[1] for x in o["text"].lstrip("\ufeff").strip().split("\r\n")[1:]]
                    extra = [x for x in rows if x not in EXAM_ALLOWED and not x.startswith("written.")]
                    if extra:
                        bad.append(f"{where} CSV: {extra[:3]}")
                else:
                    bad.append(f"{where}: an export of type {o['type']}")
            words = "\n".join([r["md"]] + r["clip"] + [o["text"] for o in r["out"]])
            for lab in labels:
                words = words.replace(lab, "").replace(lab.replace('"', '""'), "")
            words = re.sub(r"my words for \w+", "", words)
            if secret.search(words):
                bad.append(f"{where}: {secret.findall(words)[:4]}")
            if [x for x in r["lines"] if x not in EXAM_ALLOWED and not x.startswith("written.")]:
                bad.append(f"{where}: preview lines {r['lines']}")
            if len([o for o in r["out"] if o["type"] == "application/json"]) != 2 or len([o for o in r["out"] if o["type"] == "text/csv"]) != 1 or len(r["clip"]) != 2:
                bad.append(f"{where}: exports caught {[o['type'] for o in r['out']]}, {len(r['clip'])} copies")
    check(f"Exam, {n} reports (13 levels x {len(kinds)} kinds; every combination the window offers), {outs} saved files and every copied text: JSON keys and CSV rows only "
          "schema, kind, version, experiment number and name, the questionnaire's fixed note, and the person's words; no seed, settings, readings, offsets, tolerances, "
          "time, actions, score, stars, accuracy or picture anywhere; no bench part, picture or 'Save the picture' offered", not bad and n == 117, "; ".join(bad[:5]))
    # From an ordinary report to an Exam: nothing comes along.
    r = c.run("""(async()=>{const A=AT.app,F=AT.feedback;A.begin(8,'bench',42);AT.expert.play(A.bench,'right',50);A.render();F.open('science');R6.type('fb_observed','o');R6.type('fb_expected','e');
      for(const p of ['reproduction','performance','screenshot'])R6.tick(p,true);R6.click('[data-do=shot]');R6.click('[data-do=preview]');R6.line('written.expected',false);F.close();
      A.begin(8,'assess',42);A.render();F.open('science');const s=F.state,o={inc:Object.assign({},s.included),shot:!!s.shot,off:s.off.size,exam:s.snap.exam,readings:Object.keys(s.snap.readings||{}).length};
      R6.type('fb_observed','o');R6.type('fb_expected','e');R6.click('[data-do=preview]');o.lines=F.kept().map(x=>x.id);F.close();A.begin(8,'bench',42);A.render();return o})()""")
    check("an ordinary report with configuration, attempt and picture, then an Exam on the same level: the Exam's report starts empty (no picture, no parts, nothing carried over) and holds only the allowed lines",
          r["exam"] and r["inc"] == {"written": True, "reproduction": False, "performance": False, "screenshot": False} and not r["shot"] and r["off"] == 0
          and all(x in EXAM_ALLOWED or x.startswith("written.") for x in r["lines"]), json.dumps(r))
    r = c.run("""(()=>{const A=AT.app;A.begin(12,'bench',42);A.render();AT.about.open();const n=document.getElementById('about').textContent.length;AT.about.close();
      A.begin(12,'assess',42);A.render();AT.about.open();const e=document.getElementById('about').textContent;const m=e.length;AT.about.close();A.begin(1,'bench',42);A.render();return {n,m,tol:/toleran|within 1\\.8/i.test(e)}})()""")
    check("'About the physics' stays reduced during an Exam (shorter, no tolerances)", r["m"] < r["n"] and not r["tol"], json.dumps(r))
    check("no network request, no console errors", not c.requests and not c.errors, "; ".join(c.errors[:3] + c.requests[:3]))


# ---------------------------------------------------------------------------------------------------------------- 57
def test57(c):
    print("57. The public beta candidate: version, documents, repository setting, engine against rc.5, package lists (rc.6)")
    setup(c)
    check(f"the application calls itself {VERSION}, not a beta or a release candidate", VERSION == "0.9.0" and c.run("AT.VERSION.app") == VERSION and not re.search(r"beta\.1|OpticEZ 1\.0\.0", c.run("document.body.textContent")))
    cff = (ROOT / "CITATION.cff").read_text(encoding="utf-8")
    check("CITATION.cff names this version and the repository", f'version: "{VERSION}"' in cff and 'repository-code: "https://github.com/MR-AMJAD/OpticEZ"' in cff, re.findall(r"version.*", cff)[:2])
    for f in ("README.md", "CHANGELOG.md", "RELEASE_NOTES.md", "SCIENTIFIC_VALIDATION.md", "KNOWN_LIMITATIONS.md", "PRIVACY.md", "FEEDBACK.md", "QUICK_START.md", "INSTRUCTOR_GUIDE.md", "MODEL_LIMITATIONS.md"):
        t = (ROOT / f).read_text(encoding="utf-8") if (ROOT / f).exists() else ""
        check(f"{f} names {VERSION}", VERSION in t)
    every = "\n".join((ROOT / f).read_text(encoding="utf-8") for f in ("README.md", "SCIENTIFIC_VALIDATION.md", "KNOWN_LIMITATIONS.md", "MODEL_LIMITATIONS.md", "RELEASE_NOTES.md"))
    every = re.sub(r"\s*\n[>\s]*", " ", every)  # one line: statements may be wrapped, also inside a "> " quote
    for what, pat in (("not compared with a physical bench", r"not (yet )?been (experimentally )?compared with a (complete )?physical"), ("learning effectiveness not established", r"learning effectiveness has not (yet )?been established"),
                      ("scores provisional", r"provisional"), ("AI-assisted review is not peer review", r"not (academic )?peer review"), ("no replacement for laser safety training", r"laser safety training"),
                      ("expert solvability is not human usability", r"solvability does not (establish|show) human usability")):
        check(f"the public documents state: {what}", re.search(pat, every, re.I) is not None)
    check("no marketing claims in the public documents", not re.search(r"scientifically proven|guaranteed laboratory|fully experimentally validated|proven to improve|equivalent to professional", every, re.I))
    own = (ROOT / "src" / "ui" / "owner_settings.js").read_text(encoding="utf-8")
    check("owner_settings.js: the repository is MR-AMJAD/OpticEZ", re.search(r"repository:\s*'MR-AMJAD/OpticEZ'", own) is not None, " ".join(re.findall(r"repository:\s*'[^'\n]*'", own)))
    r = c.run("""(async()=>{const F=AT.feedback,o={},own=AT.owner.repository;AT.owner.repository='';AT.app.begin(1,'bench',42);AT.app.render();F.open('general');R6.type('fb_what','w');R6.click('[data-do=preview]');o.emptyBtn=!!document.querySelector('[data-do=github]');o.where=document.getElementById('fbBody').textContent.includes(AT.T.fb.where);F.close();
      const was=own;AT.owner.repository='example-owner/example-repo';const got=R6.catchAll();try{F.open('science');R6.type('fb_observed','o');R6.type('fb_expected','e');R6.click('[data-do=preview]');o.btn=!!document.querySelector('[data-do=github]');o.before=got.opened.length;
      o.note=document.getElementById('fbBody').textContent.includes('GitHub issues may be publicly visible');R6.click('[data-do=github]');o.opened=got.opened.slice();o.blobs=got.blobs.length;o.clip=got.clip.length}finally{got.stop();F.close();AT.owner.repository=was}
      for(const bad of ['https://evil.example/x','a/b/c','../x','owner']){AT.owner.repository=bad;o['rej_'+bad]=F.repository()}AT.owner.repository=was;return o})()""")
    check("with no repository set there is no GitHub button and the window says where to send the report instead", not r["emptyBtn"] and r["where"], json.dumps(r))
    check("with a temporary test setting the button appears with the public-visibility note, opens nothing until pressed, then only the empty issue form; no file or text goes with it",
          r["btn"] and r["note"] and r["before"] == 0 and r["opened"] == ["https://github.com/example-owner/example-repo/issues/new?template=scientific_error.yml"] and r["blobs"] == 0 and r["clip"] == 0, json.dumps(r))
    check("anything but owner/name is refused as a repository", all(r[k] == "" for k in r if k.startswith("rej_")), json.dumps(r))
    ref = {}
    for line in (ROOT / "tests" / "reference" / "engine_rc5_sha256.txt").read_text(encoding="utf-8").splitlines():
        if line.strip():
            h, name = line.split(None, 1); ref[name.strip()] = h
    diff = []
    for f in sorted((ROOT / "src" / "engine").glob("*.js")):
        data = f.read_bytes()
        if f.name == "config.js":
            data = data.replace(f"app: '{VERSION}'".encode(), b"app: '1.0.0-rc.5'")
        if hashlib.sha256(data).hexdigest() != ref.get(f.name):
            diff.append(f.name)
    check(f"engine: all {len(ref)} files byte for byte as in rc.5, apart from the version text in config.js", not diff and len(ref) == 15 == len(list((ROOT / "src" / "engine").glob("*.js"))), str(diff))
    # rc.6.1: the same against rc.6, the release the independent review verified.
    ref6 = dict(reversed(l.split(None, 1)) for l in (ROOT / "tests" / "reference" / "engine_rc6_sha256.txt").read_text(encoding="utf-8").splitlines() if l.strip())
    now = {f.name: hashlib.sha256(f.read_bytes().replace(f"app: '{VERSION}'".encode(), b"app: '1.0.0-rc.6'") if f.name == "config.js" else f.read_bytes()).hexdigest() for f in (ROOT / "src" / "engine").glob("*.js")}
    check(f"engine: all {len(ref6)} files byte for byte as in rc.6, apart from the version text in config.js", now == ref6 and len(ref6) == 15, str([k for k in ref6 if now.get(k) != ref6[k]]))
    check("physics, scoring and level versions unchanged (3, 2, 2)", c.run("[AT.VERSION.physics,AT.VERSION.scoring,AT.VERSION.levels]") == [3, 2, 2])
    import yaml
    forms = sorted((ROOT / ".github" / "ISSUE_TEMPLATE").glob("*.yml"))
    bad = []
    for f in forms:
        y = yaml.safe_load(f.read_text(encoding="utf-8"))
        if f.name == "config.yml":
            if y.get("blank_issues_enabled") is not False:
                bad.append("config: blank issues")
            continue
        if not (y.get("name") and y.get("description") and isinstance(y.get("body"), list)):
            bad.append(f"{f.name}: name/description/body")
            continue
        ids = [b.get("id") for b in y["body"] if b.get("type") != "markdown"]
        if len(ids) != len(set(ids)) or None in ids:
            bad.append(f"{f.name}: ids {ids}")
        for b in y["body"]:
            if b.get("type") not in ("markdown", "textarea", "input", "dropdown", "checkboxes"):
                bad.append(f"{f.name}: type {b.get('type')}")
            if re.search(r"e-?mail|phone number|(home|postal|street|ip) address|full name|your name|student (id|number)|your (university|school|employer)", json.dumps(b.get("attributes", {})), re.I) and b.get("type") != "markdown":
                bad.append(f"{f.name}: asks for personal data: {b.get('id')}")
    check(f"the {len(forms) - 1} GitHub issue forms and config.yml (no blank issues) parse as YAML, have the fields GitHub needs, unique ids, and ask for no personal data", len(forms) >= 5 and not bad, "; ".join(bad[:4]))
    mk = (ROOT / "tools" / "make_packages.py").read_text(encoding="utf-8")
    for f in ("tests/groups_rc6.py", "tests/groups_rc6_1.py", "tests/reference/", "tools/measure_performance.py", "docs/PUBLICATION_GUIDE.md", "CONTRIBUTING.md", "SECURITY.md", "THIRD_PARTY_NOTICES.md", "LICENSE"):
        check(f"the public package lists {f}, and it exists", (f'"{f}"' in mk or f.rstrip('/') + '/"' in mk) and (ROOT / f).exists())
    tp = (ROOT / "THIRD_PARTY_NOTICES.md").read_text(encoding="utf-8")
    three = re.search(r"three\.js r(\d+)", (ROOT / "src" / "vendor" / "three.min.js").read_text(encoding="utf-8", errors="replace")[:500])
    check("THIRD_PARTY_NOTICES.md names three.js, its MIT licence and the bundled revision; the licence file is there", "three.js" in tp and "MIT" in tp and (ROOT / "src" / "vendor" / "three-LICENSE.txt").exists() and three is not None and "r" + three.group(1) in tp, three.group(1) if three else "no revision found")
    check("no network request, no console errors", not c.requests and not c.errors, "; ".join(c.errors[:3] + c.requests[:3]))
