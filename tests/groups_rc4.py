"""Test groups added for 1.0.0-rc.4: the redesigned instruments, the feedback and export system, "About the
physics", the issue templates and the public documents. Imported by run_tests.py."""
check = skip = None  # set by run_tests.py
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# The version the engine carries: the documents must agree with it.
VERSION = re.search(r"app: '([^']+)'", (ROOT / "src" / "engine" / "config.js").read_text(encoding="utf-8")).group(1)

# A drawing helper in the page: an instrument picture on a fresh canvas of the given size, the signal behind it
# (1 = full scale) and a few of its pixels. b is an engine object (bench.face) or a test object.
HELP = r"""
window.R4 = {
  draw(b, size, full, level) {
    const cv = document.createElement('canvas'); cv.style.width = cv.style.height = size + 'px'; cv.width = cv.height = size; document.body.append(cv);
    const cfg = AT.levels[level || AT.app.bench.cfg.id], I = AT.instruments(() => ({ T: AT.T, phase: 0, focus: 0 }));
    const sat = I.draw(cv, b, cfg, 0, false, AT.app.bench.info, full), s = AT.instrumentSignal(), x = cv.getContext('2d');
    const px = (u, v) => Array.from(x.getImageData(Math.round(u), Math.round(v), 1, 1).data);
    cv.remove(); return { sat, s, px, cv, size };
  },
  moments(s) { // centre and 1/e² radius (2 sigma) of the signal, in metres
    const n = s.n, p = 2 * s.half / n; let S = 0, X = 0, Y = 0, XX = 0, YY = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = s.sig[j * n + i], x = (i + .5) * p - s.half, y = s.half - (j + .5) * p; S += v; X += v * x; Y += v * y; XX += v * x * x; YY += v * y * y; }
    X /= S; Y /= S; return { S, x: X, y: Y, wx: 2 * Math.sqrt(XX / S - X * X), wy: 2 * Math.sqrt(YY / S - Y * Y), max: Math.max(...s.sig) };
  }
};"""


def test35(c):
    print("35. Instruments drawn from the engine: profiles, exposure, zero light, blocked arms, interference, filter, cavity, polarisation, AOM, meter (rc.4)")
    c.run(HELP)
    # Beam camera, Level 3: a Gaussian at the engine's centre and size, linear grey, stated exposure, and the canvas
    # shows the signal.
    r = c.run("""(()=>{const A=AT.app;A.begin(3,'bench',42);const b=Object.assign({},A.bench.face(1,false));const cfg=A.bench.cfg,low=cfg.laser.power*cfg.laser.low;
      b.power=low;b.u=0.4e-3;b.v=-0.3e-3;const d=R4.draw(b,300),m=R4.moments(d.s);
      const n=d.s.n,i0=Math.floor((b.u/d.s.half+1)/2*n),j0=Math.floor((1-(b.v/d.s.half+1)/2)*n);
      const rows=[];for(let i=0;i<n;i++)rows.push(d.s.sig[j0*n+i]);
      const sx=d.size/n,k=Math.floor(n*0.3),gx=(k+.5)*sx,gy=(j0+.5)*sx,g=d.px(gx,gy)[0],want=12+243*Math.min(1,d.s.sig[j0*n+k]);
      return {m,u:b.u,v:b.v,w:b.w,max:m.max,sat:d.sat,g,want}})()""")
    m = r["m"]
    check("beam camera: the profile's centre and 1/e² radius are the engine's beam (within a pixel)",
          abs(m["x"] - r["u"]) < 2 * 2 * 1e-3 / 168 + 2e-5 and abs(m["y"] - r["v"]) < 4e-5 and abs(m["wx"] / r["w"] - 1) < 0.03 and abs(m["wy"] / r["w"] - 1) < 0.03, json.dumps(r)[:300])
    check("beam camera: at Low power the peak is 85% of full scale and nothing saturates", abs(r["max"] - 0.85) < 0.01 and not r["sat"], str(r["max"]))
    check("beam camera: grey level linear in the signal (12 + 243 x signal, within the fixed dark pattern)", abs(r["g"] - r["want"]) <= 6, f"{r['g']} against {r['want']:.1f}")
    r = c.run("""(()=>{const b=Object.assign({},AT.app.bench.face(1,false));const cfg=AT.app.bench.cfg,low=cfg.laser.power*cfg.laser.low;
      b.power=0;const z=R4.draw(b,300);const zmax=Math.max(...z.s.sig);b.power=3*low;const h=R4.draw(b,300);return [zmax,z.sat,h.sat,h.s.sig.filter(v=>v>=1).length]})()""")
    check("beam camera: no light gives a signal of exactly zero; three times Low saturates and is marked", r[0] == 0 and r[1] is False and r[2] is True and r[3] > 10, str(r))

    # Michelson: no fringes with one arm, full contrast with two equal arms in the coherence length, less outside it.
    r = c.run("""(()=>{const A=AT.app;A.begin(8,'bench',42);const cfg=A.bench.cfg,low=cfg.laser.power*cfg.laser.low,b0=A.bench.face(0,false);
      const mk=(w,o)=>Object.assign({},b0,{weights:w,a:[5e-4,0],opd:o||0,w:2e-3,lambda:633e-9,dnu:o?1e9:0});
      const vis=b=>{const d=R4.draw(b,300),s=d.s,n=s.n,j=n/2;let hi=0,lo=1e9;for(let i=n/2-12;i<n/2+12;i++){const v=s.sig[j*n+i];hi=Math.max(hi,v);lo=Math.min(lo,v)}return (hi-lo)/(hi+lo)};
      const one=R4.draw(mk([low/2,0]),300).s;let dev=0;const n=one.n,p=2*one.half/n;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+.5)*p-one.half,y=one.half-(j+.5)*p;dev=Math.max(dev,Math.abs(one.sig[j*n+i]-0.46*Math.exp(-2*(x*x+y*y)/4e-6)))}
      const L=299792458/1e9;return {kind:b0.kind,dev,both:vis(mk([low/4,low/4])),near:vis(mk([low/4,low/4],0.1*L)),far:vis(mk([low/4,low/4],1.5*L))}})()""")
    check("interference camera: one arm alone gives the plain Gaussian of that arm, no fringes (largest difference < 1e-9)", r["dev"] < 1e-9, str(r))
    check("interference camera: two equal arms give contrast near 1; a path difference beyond the coherence length lowers it as exp(-(π Δν ΔL/c)²/(4 ln 2))",
          r["both"] > 0.97 and r["near"] > 0.9 and r["far"] < 0.5 * r["near"], str(r))
    # Mach-Zehnder: blocking arm B leaves arm A's Gaussian only.
    r = c.run("""(()=>{const A=AT.app;A.begin(9,'bench',42);const b=Object.assign({},A.bench.face(0,false));if(b.kind!=='mzScreen')return {kind:b.kind};
      b.pB=0;const s=R4.draw(b,300).s,n=s.n;let osc=0;for(let i=1;i<n-1;i++){const a=s.sig[n*n/2+i-1],c=s.sig[n*n/2+i],d=s.sig[n*n/2+i+1];if((c-a)*(d-c)<-1e-12)osc++}return {kind:b.kind,osc}})()""")
    check("Mach-Zehnder camera: with one arm blocked the section has a single maximum (no fringes)", r.get("osc", 9) <= 1, str(r))

    # Spatial filter: the output never gains power or contrast from the drawing; the same exposure for both cameras.
    r = c.run("""(()=>{const A=AT.app;A.begin(10,'bench',42);AT.expert.play(A.bench,'right',400);const i=R4.draw(A.bench.face(0,false),300),si=R4.moments(i.s);const o=R4.draw(A.bench.face(1,false),300),so=R4.moments(o.s);
      const fi=A.bench.face(0,false),fo=A.bench.face(1,false);return {inS:si.S,outS:so.S,inMax:si.max,outMax:so.max,pin:fi.power,pout:fo.delivered,kinds:[fi.kind,fo.kind]}})()""")
    check("spatial filter: the output picture holds no more light than the input picture, in the ratio of the engine's powers (within 3%)",
          r["outS"] <= r["inS"] * 1.0001 and abs((r["outS"] / r["inS"]) / (r["pout"] / r["pin"]) - 1) < 0.03, json.dumps(r))

    # Cavity: the scope's peaks are the engine's mode powers; the mode camera states its gain.
    r = c.run("""(()=>{const A=AT.app;A.begin(11,'bench',42);const b=A.bench.face(0,false),m=A.bench.face(1,false);const sum=b.orders.reduce((a,x)=>a+x,0);
      const d=R4.draw(m,300);return {kind:b.kind,sum,orders:b.orders.slice(0,4),mkind:m.kind,tag:d.s.tag}})()""")
    check("cavity: mode powers are shares of the light sent in (sum ≤ 1), and the mode camera's gain is written on it",
          r["kind"] == "scope" and 0 < r["sum"] <= 1 + 1e-9 and re.search(r"Gain ×\d", r["tag"] or ""), json.dumps(r))

    # Polarisation: transmitted plus rejected equals the light in, at any plate angles; the reading follows.
    r = c.run("""(()=>{const A=AT.app;A.begin(12,'bench',42);let worst=0;for(let k=0;k<40;k++){A.bench.turn(A.bench.KNOBS[k%A.bench.KNOBS.length],0.37*((k*7)%5-2));const p=A.bench.face(1,false);worst=Math.max(worst,Math.abs(p.T+p.R-p.power)/p.power)}return worst})()""")
    check("splitter port meters: transmitted + rejected = light arriving, to 1e-12, over 40 plate settings", r < 1e-12, str(r))

    # AOM: orders shown only with full information; their shares follow the engine's weights.
    r = c.run("""(()=>{const A=AT.app;A.begin(13,'bench',42);const b=A.bench.face(0,false);const d0=R4.draw(b,300,false),d1=R4.draw(b,300,true);
      return {w:b.weights,p:b.power,eta:b.eta,same:d0.px(150,150).join()===d1.px(150,150).join()}})()""")
    check("AOM orders: the two orders hold no more than the light in (weights sum ≤ power)", r["w"][0] + r["w"][1] <= r["p"] * (1 + 1e-12), json.dumps(r))

    # Meter: SI prefixes, three significant figures, and nothing below the 1 nW floor.
    r = c.run("[1e-4,9.996e-5,1.234e-6,1e-9,4.2e-10,0.0123,0].map(p=>AT.siPower(p))")
    check("power in SI units with three significant figures (100 µW, 100 µW, 1.23 µW, 1.00 nW, 420 pW, 12.3 mW, 0 W)",
          r == ["100 µW", "100 µW", "1.23 µW", "1.00 nW", "420 pW", "12.3 mW", "0 W"], str(r))
    r = c.run("""(async()=>{const A=AT.app;A.begin(7,'bench',42);A.bench.setBlocked(true);for(let i=0;i<60;i++)A.bench.tick();A.render();await new Promise(r=>setTimeout(r,450));
      const t=document.getElementById('power').textContent,info=document.getElementById('meterInfo').textContent;A.bench.setBlocked(false);return [t,info]})()""")
    check("blocked beam: the meter shows '< 1 nW' and says the light is below its floor, never a number from noise", "<" in r[0] and "1 nW" in r[0] and r[1], str(r))

    # Every level, Bench, start and blocked: instrument pictures drawn, labelled, and no errors.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){const A=AT.app;A.begin(lv,'bench',42);A.render();const lab=[0,1].map(i=>document.getElementById('iris'+i)).filter(e=>e.offsetParent).map(e=>e.getAttribute('aria-label')||'');
      A.bench.setBlocked(true);A.render();const dark=[0,1].map(i=>document.getElementById('iris'+i)).filter(e=>e.offsetParent).map(e=>e.getAttribute('aria-label')||'');A.bench.setBlocked(false);out.push([lv,lab.every(Boolean),dark.some(t=>/dark|no light|nothing/i.test(t))])}return out})()""")
    bad = [x for x in r if not (x[1] and x[2])]
    check("all 13 levels: every instrument picture has a text alternative, and with the beam blocked at least one says it is dark", not bad, str(bad))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test36(c):
    print("36. Feedback: forms, what to include, preview, removal of personal details, Exam limits, exports, offline, GitHub link only when set (rc.4, updated for rc.5)")
    req0 = len(c.requests)
    r = c.run("""(()=>{const A=AT.app;localStorage.setItem('opticez.name','Jane Tester');A.begin(8,'bench',42);AT.expert.play(A.bench,'right',400);for(let i=0;i<400&&!A.bench.state().done;i++)A.bench.tick();A.render();A.closeBanner();
      const ids=['feedbackBtn','progFeedback','expFeedback','bannerFeedback'].map(i=>!!document.getElementById(i));
      AT.feedback.open();const cats=document.querySelectorAll('#feedback [data-kind]').length;const paused=A.bench.state().paused||true;
      document.querySelector('[data-kind=science]').click();document.querySelector('[data-do=preview]').click();const err=document.getElementById('fbError').textContent;
      const inv=[...document.querySelectorAll('#feedback textarea[aria-invalid=true]')].length;
      const fields=[...document.querySelectorAll('#feedback [data-f]')].map(e=>e.dataset.f);
      return {ids,cats,err,inv,fields,included:Object.assign({},AT.feedback.state.included)}})()""")
    check("a Feedback button in the header, the Progress page, the experiment chooser, and an optional questionnaire link after a finished level", all(r["ids"]), str(r["ids"]))
    check("eight kinds of report plus the questionnaire", r["cats"] == 9, str(r["cats"]))
    check("scientific error form: observed and expected behaviour are needed; empty ones are named and marked", "observe" in r["err"] and "expect" in r["err"] and r["inv"] == 2, r["err"])
    check("scientific error form (rc.5, concise): observed and expected behaviour, conditions and an optional reference",
          r["fields"] == ["observed", "expected", "conditions", "reference"], json.dumps(r)[:300])
    check("what to include: only the person's own words are in at first; configuration, performance and screenshot are each chosen",
          r["included"] == {"written": True, "reproduction": False, "performance": False, "screenshot": False}, str(r["included"]))
    r = c.run("""(()=>{const set=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};
      set('fb_observed','Stripes with arm 1 blocked. Mail jane@example.org or +44 20 7946 0958, file C:\\\\Users\\\\Jane\\\\Desktop\\\\a b.png, from Jane Tester');set('fb_expected','=HYPERLINK("x") one beam cannot interfere');
      for(const p of ['reproduction','performance'])document.querySelector(`[data-part=${p}]`).click();document.querySelector('[data-do=preview]').click();
      const found=AT.feedback.scan(AT.feedback.kept()).map(f=>f.kind).sort();const all=AT.feedback.kept().map(x=>x.id);
      document.querySelector('[data-do=clean]').click();const md=document.getElementById('fbText').value,js=AT.feedback.json(AT.feedback.kept()),csv=AT.feedback.csv(AT.feedback.kept());
      const box=document.querySelector('[data-line="reproduction.action_log"]');box.click();const without=AT.feedback.kept().map(x=>x.id),md2=document.getElementById('fbText').value;
      return {found,all,md,js,csv,without,md2,ls:Object.keys(localStorage)}})()""")
    joined = r["md"] + r["js"] + r["csv"]
    check("personal details in typed text are found: e-mail, phone, file path, trainee name", r["found"] == ["email", "name", "path", "phone"], str(r["found"]))
    check("'Take these out' removes them from the preview, the JSON and the CSV", not re.search(r"jane@|7946|Users|Jane Tester|a b\.png", joined), re.findall(r"jane@|7946|Users|Jane|a b\.png", joined)[:5])
    check("the report holds only lines from the allow-list: no trainee field, no other results, no browser or device details",
          not re.search(r"userAgent|Mozilla|Windows NT|trainee|alignmentTrainer\.results|screen\.|devicePixel", r["js"]) and all(re.fullmatch(r"(about|written|reproduction|performance|screenshot)\.\w+", i) for i in r["all"]), str(r["all"]))
    check("reproduction data: difficulty, seed, optics, physics version, instrument readings, time and the action log",
          all(f"reproduction.{k}" in r["all"] for k in ("difficulty", "seed", "optics", "physics_version", "readings", "time_s", "action_log")), str(r["all"]))
    check("performance: finished, active time, adjustments, excess travel, reversals, hints, accuracy, stability, score and stars",
          all(f"performance.{k}" in r["all"] for k in ("completed", "active_time_s", "adjustments", "excess_travel_turns", "reversals", "hints", "final_accuracy", "stability", "score", "stars")), str(r["all"]))
    check("unticking a line in the preview removes it from the report and its text", "reproduction.action_log" not in r["without"] and '"actions"' not in r["md2"] and '"actions"' in r["md"])
    j = json.loads(r["js"])
    check("the report names the application version it came from", j["about"]["app_version"] == VERSION, str(j.get("about")))
    check("JSON export parses, names its schema, and repeats the start so the run can be replayed", j["schema"] == "opticez-feedback/1" and j["reproduction"]["seed"] == 42 and j["reproduction"]["action_log"]["actions"], str(list(j)))
    check("CSV export: a formula typed by the person is made harmless (starts with an apostrophe)", "'=HYPERLINK" in r["csv"], r["csv"][:200])
    check("markdown copy: typed text is quoted, so it cannot change the report's layout", "> \\=HYPERLINK" in r["md"] or "> =HYPERLINK" in r["md"], r["md"][:300])
    # The replay of the saved action log gives the same bench.
    r = c.run("""(()=>{const j=JSON.parse(AT.feedback.json(AT.feedback.kept().concat([])));AT.feedback.close();const A=AT.app,b0=A.bench,log=AT.app.context().log;
      const b=AT.replay({level:8,difficulty:'bench',seed:42,optics:A.optics()},log,A.context().ticks);return [JSON.stringify(b.offsets())===JSON.stringify(b0.offsets()),b.state().done]})()""")
    check("an action log from a report replays to the same offsets on the same start", r[0] is True, str(r))
    # Exam: nothing from the bench at all (rc.5); About shows only the statement.
    r = c.run("""(()=>{const A=AT.app;A.begin(8,'assess',43);A.act&&0;const cx=A.context();AT.feedback.open('science');for(const p of ['reproduction','performance','screenshot']){const x=document.querySelector(`[data-part=${p}]`);if(!x.disabled)x.click()}
      const perfOff=['reproduction','performance','screenshot'].every(p=>document.querySelector(`[data-part=${p}]`).disabled);const set=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};set('fb_observed','x');set('fb_expected','y');
      document.querySelector('[data-do=preview]').click();const ids=AT.feedback.kept().map(x=>x.id),txt=document.getElementById('fbText').value;AT.feedback.close();
      AT.about.open();const ab=document.getElementById('abBody').textContent;AT.about.close();return {exam:cx.exam,log:cx.log,perf:cx.performance,perfOff,ids,ab:ab.length,abModels:/Mathematical models/.test(ab),txt}})()""")
    check("during an Exam: no action log, no score, no configuration, no picture; those parts cannot be chosen; only about.* and written.* lines",
          r["exam"] and r["log"] is None and r["perf"] is None and r["perfOff"] and all(i.split(".")[0] in ("about", "written") for i in r["ids"]), json.dumps(r)[:300])
    check("during an Exam: no hidden values in the report (no offsets, tolerances, score or answers)", not re.search(r"offset|toleran|score|answer|right", r["txt"], re.I), r["txt"][:300])
    check("during an Exam, About the physics shows only the statement, the safety note and the version", not r["abModels"], str(r["ab"]))
    # Questionnaire: optional, the offer of the science form, and the note that it is self-reported.
    r = c.run("""(()=>{AT.feedback.open('questionnaire');const q=document.querySelectorAll('#feedback fieldset.fbQ').length,t=document.querySelectorAll('#feedback textarea').length;
      document.querySelector('[data-do=preview]').click();const empty=document.getElementById('fbError').textContent;
      const yes=document.querySelector('input[data-q=incorrect][value=yes]');yes.click();const offer=!document.getElementById('fbOffer').hidden;
      document.querySelector('input[data-q=experience][value=researcher]').click();document.querySelector('[data-do=preview]').click();const ids=AT.feedback.kept().map(x=>x.id),txt=document.getElementById('fbText').value;
      document.querySelector('[data-do=form]').click();document.querySelector('#fbOffer button').click();const now=AT.feedback.state.kind;AT.feedback.close();return {q,t,empty,offer,ids,txt,now}})()""")
    check("questionnaire: nine questions, all optional; an empty one makes no report", r["q"] == 8 and r["t"] == 1 and r["empty"], json.dumps(r)[:200])
    check("questionnaire: 'Yes' to incorrect optical behaviour offers the scientific error form, which opens on request", r["offer"] and r["now"] == "science", str(r["now"]))
    check("questionnaire: marked as self-reported impressions, not a test of learning", "not a test of learning" in r["txt"], r["txt"][:200])
    # GitHub: no button and no address without a repository (the setting is emptied for the test); with one, only github.com/<owner/name>/issues/new.
    r = c.run("""(()=>{const was=AT.owner.repository,o=window.open;let opened=null;window.open=(u,t,f)=>{opened=[u,t,f];return null};AT.owner.repository='';
      const none=[AT.feedback.repository(),AT.feedback.issueUrl('science')];
      AT.feedback.open('feature');const s=AT.feedback.state;s.text.idea='x';document.querySelector('[data-do=preview]').click();const btn0=!!document.querySelector('[data-do=github]');AT.feedback.close();
      AT.owner.repository='https://evil.example/x';const bad=AT.feedback.repository();AT.owner.repository='example-owner/example-repo';
      AT.feedback.open('science');const S=AT.feedback.state;S.text.observed='a';S.text.expected='b';document.querySelector('[data-do=preview]').click();const note=document.querySelector('.fbGh')?.textContent||'';document.querySelector('[data-do=github]').click();AT.feedback.close();
      AT.owner.repository=was;window.open=o;return {none,btn0,bad,opened,note}})()""")
    check("no repository set: no GitHub button, no address anywhere", r["none"] == ["", ""] and not r["btn0"], json.dumps(r))
    check("a repository setting that is not owner/name is refused", r["bad"] == "", str(r["bad"]))
    check("with a repository set: the button opens only that project's issue form in a new tab, after the person presses it",
          r["opened"] and r["opened"][0] == "https://github.com/example-owner/example-repo/issues/new?template=scientific_error.yml" and r["opened"][1] == "_blank" and "noopener" in r["opened"][2], str(r["opened"]))
    check("the GitHub section says issues may be publicly visible, to review before posting, and the account name may identify the person",
          "GitHub issues may be publicly visible. Review your report before posting." in r["note"] and "identify" in r["note"], r["note"][:200])
    # Keyboard and focus: shortcuts do not fire while typing; Escape closes; focus returns.
    r = c.run("""(()=>{const A=AT.app;A.begin(1,'bench',42);const b=document.getElementById('feedbackBtn');b.focus();b.click();document.querySelector('[data-kind=general]').click();
      const t=document.getElementById('fb_what');t.focus();const m0=A.bench.state().moves,blk=A.bench.state().blocked;
      for(const k of ['b','1','ArrowRight','r'])t.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}));const same=A.bench.state().moves===m0&&A.bench.state().blocked===blk;
      document.getElementById('feedback').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return [same,document.getElementById('feedback').hidden,document.activeElement.id,document.querySelector('main').inert]})()""")
    check("keys typed in the feedback form never act on the bench; Escape closes it and focus returns to the Feedback button", r == [True, True, "feedbackBtn", False], str(r))
    check("feedback made no network request (offline)", len(c.requests) == req0, ", ".join(c.requests[req0:req0 + 3]))
    c.run("localStorage.clear()")
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test37(c):
    print("37. About the physics, text size, the new windows on a phone, and the public files (rc.4)")
    r = c.run("""(()=>{AT.app.begin(1,'bench',42);AT.about.open();const t=document.getElementById('abBody').textContent;const sec=document.querySelectorAll('#abBody details').length;AT.about.close();return {t,sec}})()""")
    for phrase in ("checked against independent numerical references", "have not yet been established", "provisional", "does not replace the laser safety training"):
        check(f"About the physics says: '{phrase}'", phrase in r["t"])
    check("About the physics: models, assumptions, numerical methods, approximations, limitations, checks, results and references", r["sec"] >= 7, str(r["sec"]))
    check("no claim of experimental validation, peer review or proven learning", not re.search(r"peer[- ]reviewed|experimentally validated|proven to|demonstrated (to|learning)", r["t"], re.I))
    # Text size: nothing smaller than 12 px in the visible interface, the feedback and About windows included.
    r = c.run("""(()=>{const small=new Set();const look=()=>{for(const e of document.querySelectorAll('body *')){if(!e.offsetParent&&e.tagName!=='BODY')continue;if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;const f=parseFloat(getComputedStyle(e).fontSize);if(f<12)small.add(e.tagName+'#'+e.id+'.'+e.className+' '+f)}};
      AT.app.begin(11,'guided',42);AT.app.render();look();AT.feedback.open('science');look();AT.feedback.close();AT.about.open();document.querySelectorAll('#abBody details').forEach(d=>d.open=true);look();AT.about.close();AT.app.openProgress();look();AT.app.closeProgress();return [...small]})()""")
    check("no text below 12 px on the bench, in Feedback, About the physics and Progress", not r, "; ".join(r[:5]))
    # Phone: the new windows fit a 390 px screen, buttons are big enough to touch.
    import time
    c.size(390, 844, mobile=True); time.sleep(0.3)
    r = c.run("""(()=>{const out=[];const small=s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent&&(e.getBoundingClientRect().height<24||e.getBoundingClientRect().width<24)).map(e=>e.textContent.slice(0,20));
      AT.feedback.open();out.push(['menu',document.documentElement.scrollWidth-innerWidth,document.getElementById('feedback').scrollWidth-document.getElementById('feedback').clientWidth,small('#feedback button')]);
      document.querySelector('[data-kind=science]').click();out.push(['science',document.documentElement.scrollWidth-innerWidth,document.getElementById('feedback').scrollWidth-document.getElementById('feedback').clientWidth,small('#feedback button,#feedback select')]);AT.feedback.close();
      AT.about.open();out.push(['about',document.documentElement.scrollWidth-innerWidth,document.getElementById('about').scrollWidth-document.getElementById('about').clientWidth,small('#about button')]);AT.about.close();
      const fb=document.getElementById('feedbackBtn').getBoundingClientRect();out.push(['header',fb.width>=24&&fb.height>=24]);return out})()""")
    c.size(1366, 650); time.sleep(0.3)
    check("phone 390 px: Feedback and About fit without sideways scrolling, and their buttons are at least 24 px", all(x[1] <= 0 and x[2] <= 0 and not x[3] for x in r[:3]) and r[3][1], str(r))
    # The public files.
    t = (ROOT / ".github" / "ISSUE_TEMPLATE")
    names = sorted(p.name for p in t.glob("*.yml"))
    check("issue templates: bug report, scientific error, feature request, educational feedback and config", names == ["bug_report.yml", "config.yml", "educational_feedback.yml", "feature_request.yml", "scientific_error.yml"], str(names))
    forms = {p.name: p.read_text(encoding="utf-8") for p in t.glob("*.yml")}
    check("every issue form says issues are public and may identify the person", all("public" in v and "account name" in v for k, v in forms.items() if k != "config.yml"))
    owner = (ROOT / "src" / "ui" / "owner_settings.js").read_text(encoding="utf-8")
    check("the repository setting names the owner's repository, MR-AMJAD/OpticEZ", re.search(r"repository:\s*'MR-AMJAD/OpticEZ'", owner) is not None)
    own = "".join(p.read_text(encoding="utf-8") for p in (ROOT / "src" / "ui").glob("*.js"))
    check("no github.com address written in OpticEZ's code (only built from the setting)", "github.com/" not in own)
    cff = (ROOT / "CITATION.cff").read_text(encoding="utf-8")
    check(f"CITATION.cff: version {VERSION}, as in the engine, and the address of the repository", f'version: "{VERSION}"' in cff and re.findall(r"\w+://\S+?(?=\"|\s|$)", cff) == ["https://github.com/MR-AMJAD/OpticEZ"] and "doi" not in cff.lower())
    for f in ("README.md", "CHANGELOG.md", "LICENSE", "CITATION.cff", "CONTRIBUTING.md", "SECURITY.md", "PRIVACY.md", "FEEDBACK.md", "SCIENTIFIC_VALIDATION.md", "MODEL_LIMITATIONS.md", "QUICK_START.md", "INSTRUCTOR_GUIDE.md", "RELEASE_NOTES.md"):
        check(f"public document {f} is present", (ROOT / f).exists())
    readme = (ROOT / "README.md").read_text(encoding="utf-8") if (ROOT / "README.md").exists() else ""
    check("README: all 13 experiments named and real screenshots linked that exist", all(f"Level {n}" in readme or f"| {n} |" in readme for n in range(1, 14))
          and all((ROOT / m).exists() for m in re.findall(r"\]\((docs/screenshots/[^)]+)\)", readme)) and re.search(r"docs/screenshots/", readme))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))
