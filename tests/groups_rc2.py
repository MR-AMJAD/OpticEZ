"""Test groups added for 1.0.0-rc.2 (second independent review). Imported by run_tests.py."""
check = skip = None  # set by run_tests.py
import hashlib, json, os, shutil, subprocess, sys, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

HELP = """(()=>{globalThis.G={
  // Pictures as a person sees them: a hash of the pixels, and how many show laser light (coloured, not grey or the white and blue lines).
  // Read through a copy: a canvas that is read directly is moved from the graphics card to the processor
  // after a few reads, and its text and lines then come out slightly different.
  copy(id){const cv=document.getElementById(id),t=G.tmp=G.tmp||document.createElement('canvas');t.width=cv.width;t.height=cv.height;const x=t.getContext('2d',{willReadFrequently:true});x.drawImage(cv,0,0);return x.getImageData(0,0,t.width,t.height).data},
  pic(id){const cv=document.getElementById(id),d=G.copy(id);let h=0,red=0,W=cv.width,H=cv.height;
    for(let i=0;i<d.length;i+=4){h=(h*31+d[i]*65536+d[i+1]*256+d[i+2])|0;if(d[i]-d[i+2]>25)red++;}return {h,red}},
  // Largest difference of one colour value between a picture now and one kept. Up to 2 of 255 counts as the same.
  data:id=>G.copy(id).slice(),
  gap(a,b){let m=a.length===b.length?0:999;for(let i=0;i<a.length&&m<999;i++)m=Math.max(m,Math.abs(a[i]-b[i]));return m},
  two(){return [G.data('iris0'),document.getElementById('fig1').hidden||AT.app.bench.planes.length<2?null:G.data('iris1')]},
  // Everything one state shows, read in one go (the page cannot tick or redraw in between).
  see(){const b=AT.app.bench;AT.app.render();const v=AT.app.view,st=b.state(),W=document.getElementById('benchView');
    return {pics:[G.pic('iris0'),b.planes.length>1&&!document.getElementById('fig1').hidden?G.pic('iris1'):null],alt:[0,1].map(i=>document.getElementById('iris'+i).getAttribute('aria-label')),
      faces:b.planes.map((_,i)=>b.face(i).power),truePower:b.truePower(),detectors:b.detectors(),stop:AT.beamStop(b,st),end:AT.beamEnd(b),top:AT.app.topDrawnTo,side:AT.sideBeams(b),
      top_side:[...W.querySelectorAll('.side')].map(e=>[e.dataset.beam,!e.hasAttribute('stroke-dasharray')]),
      d3:v?{to:v.drawnTo,segs:v.beamDrawn()}:null,ok:b.validity().ok,why:b.validity().reasons}},
  level(lv,seed){AT.app.begin(lv,'bench',seed);const b=AT.app.bench;AT.expert.play(b,'right',400);b.setPaused(true);AT.app.moveCard(null)}};return 1})()"""


def test31(c):
    print("31. The card in the beam, as the page draws it: instrument pictures, meter, top view, 3D view, completion (rc.2, review of rc.1)")
    c.size(1366, 800)
    c.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])  # stills the galvo, so pictures can be compared
    time.sleep(0.3)  # the page learns of it with its next frame
    c.run("localStorage.clear();AT.app.setView('3d')"); c.run(HELP)
    # Between every two places where some instrument's light has its end: which pictures go dark or stay.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){G.level(lv,501);const b=AT.app.bench;G.see();const free=G.see(),F=G.two();b.setBlocked(true);G.see();const N=G.two();b.setBlocked(false);G.see();const cmp=()=>G.two().map((p,i)=>p&&{free:G.gap(p,F[i]),none:G.gap(p,N[i])});
        const ends=[...new Set(free.detectors.flatMap(d=>d.needs.map(n=>n.to)))].sort((x,y)=>x-y),cards=[];
        // Halfway between the ends, and 0.2 mm before and after each.
        ends.forEach((s,i)=>{cards.push(((i?ends[i-1]:b.lay.sM2)+s)/2,s-2e-4,s+2e-4)});
        const rows=[];for(const s of cards){if(s>b.lay.sEnd-0.02)continue;AT.app.moveCard(s);const x=G.see();x.cmp=cmp();rows.push({s,x})}
        AT.app.moveCard(null);const back=G.see();back.cmp=cmp();out.push({lv,free,rows,back})}return out})()""")
    bad, dark, same, n = [], 0, 0, 0
    for L in r:
        lv, free = L["lv"], L["free"]
        if any(p and p["free"] > 2 for p in L["back"]["cmp"]):
            bad.append(f"L{lv}: pictures not restored")
        for row in L["rows"]:
            s, x = row["s"], row["x"]
            for i, p in enumerate(x["cmp"]):
                if p is None:
                    continue
                need = [q["to"] >= s + 1e-9 for q in free["detectors"][i]["needs"]]; n += 1  # True: this branch is stopped
                if not any(need):
                    same += 1
                    if p["free"] > 2:
                        bad.append(f"L{lv} card {s:.4f}: picture {i} changed, though its light is free")
                elif all(need):
                    dark += 1
                    # Exactly the picture that the beam block at the laser gives: no light at all.
                    if p["free"] <= 10 or p["none"] > 2 or "dark" not in x["alt"][i]:
                        bad.append(f"L{lv} card {s:.4f}: picture {i} is not the dark picture ('{x['alt'][i]}')")
                elif p["free"] <= 10 or p["none"] <= 10:
                    bad.append(f"L{lv} card {s:.4f}: picture {i} should show the light of one branch")
            cut = any(q["to"] > s + 1e-9 for d in free["detectors"] for q in d["needs"])
            if ("card" in x["why"]) != cut or (cut and x["ok"]):
                bad.append(f"L{lv} card {s:.4f}: completion rule {x['why']}, stopped {cut}")
    check("every instrument picture goes dark exactly when all its light is stopped, stays the same picture when none is, and changes when one branch is", not bad, f"{n} pictures on 13 levels: {dark} dark, {same} unchanged, {n - dark - same} with one branch left" + ("; " + "; ".join(bad[:5]) if bad else ""))
    bad, n = [], 0
    for L in r:
        for row in [dict(s=None, x=L["free"])] + L["rows"]:
            s, x, lv = row["s"], row["x"], L["lv"]; n += 1
            lim = x["end"] if s is None else min(s, x["end"])
            if x["top"] > lim + 1e-9 or abs(x["top"] - x["stop"]) > 1e-9:
                bad.append(f"L{lv} card {s}: top view to {x['top']:.4f}, light to {x['stop']:.4f}")
            if x["d3"] and abs(x["d3"]["to"] - x["stop"]) > 1e-9:
                bad.append(f"L{lv} card {s}: 3D to {x['d3']['to']}, light to {x['stop']:.4f}")
            for k, on in x["top_side"]:
                if on != bool(x["side"][k]):
                    bad.append(f"L{lv} card {s}: top view {k} {on}, engine {x['side'][k]}")
            if x["d3"]:
                have = {q["i"] for q in x["d3"]["segs"] if q["i"] >= 6 and sum((a - b) ** 2 for a, b in zip(q["a"], q["b"])) > 1e-8}
                want = {8: {6: "arm2", 7: "output"}, 9: {6: "armB", 7: "armB", 8: "armA", 9: "output"}, 12: {6: "output"}, 13: {6: "output"}}.get(lv, {})
                if have != {i for i, k in want.items() if x["side"][k]}:
                    bad.append(f"L{lv} card {s}: 3D side beams {sorted(have)}, engine {x['side']}")
    if not has3d(c):
        na("the 3D view draws the light exactly as far as the engine carries it")
    check(("top view and 3D view draw" if has3d(c) else "the top view draws") + " the light exactly as far as the engine carries it, never past the card, and light the side arms and outputs only when light goes there", not bad, f"{n} states" + ("; " + "; ".join(bad[:5]) if bad else ""))
    if has3d(c):
        # 3D pixels on all 13 levels: the beam is there before the card and not behind it.
        r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){G.level(lv,501);const b=AT.app.bench,v=AT.app.view,E=b.ends(),P=b.path(),end=AT.beamEnd(b);
            const at=s=>{let i=E.findIndex((e,k)=>k+1<E.length&&s<E[k+1]);if(i<0)i=E.length-2;const f=(s-E[i])/(E[i+1]-E[i]);const p=P[i].map((x,k)=>x+(P[i+1][k]-x)*f);return [p[0],p[2]+0.1,-p[1]]};
            const card=b.lay.sM2+0.45*(end-b.lay.sM2),pts=[];for(let s=0.08;s<end-0.01;s+=0.02)pts.push(s);
            const look=()=>{AT.app.render();const on=v.snapshot(pts.map(at));AT.viewOpts.beam=false;AT.app.render();const off=v.snapshot(pts.map(at));AT.viewOpts.beam=true;AT.app.render();
              return on.at.map(([x,y,z])=>{if(x<3||y<3||x>=on.w-3||y>=on.h-3||z>1)return null;let d=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const k=4*((y+j)*on.w+x+i);d=Math.max(d,on.px[k]-off.px[k]-on.px[k+2]+off.px[k+2])}return d})};
            const open=look();AT.app.moveCard(card);const shut=look();AT.app.moveCard(null);let before=0,lost=0,behind=0,ghost=0;
            // Red minus blue is judged: hiding the beam also straightens the drawn tilt of mounts, whose grey edges then move.
            // Points that show the beam without the card (not hidden inside a mount) are the ones to judge.
            pts.forEach((s,i)=>{if(open[i]===null||open[i]<=30)return;if(s<card-0.03){before++;if(shut[i]<=30)lost++}else if(s>card+0.05){behind++;if(shut[i]>30)ghost++}});out.push([lv,before,lost,behind,ghost])}return out})()""")
        bad = [x for x in r if x[1] < 5 or x[2] or x[3] < 1 or x[4]]
        check("3D render, all 13 levels: with the card in, the beam's pixels are drawn before the card and none behind it (points every 2 cm, compared with the beam hidden)", not bad,
              ", ".join(f"L{x[0]} {x[1] - x[2]}/{x[1]} before, {x[4]}/{x[3]} behind" for x in r))
    else:
        na("3D render, all 13 levels: with the card in, the beam's pixels are drawn before the card and none behind it")
    # Level 7 with the real controls: the optics panel, the slider, and the card dragged with the mouse
    # into the 45 um between the stage's zero and the facet, where rc.1 finished the level in the dark.
    c.run("""(()=>{AT.app.begin(7,'bench',501);AT.app.openSetup();document.getElementById('setupDefaults').onclick();const e=document.getElementById('opt_coupler');e.value='2';e.onchange();AT.app.applySetup();
      AT.app.begin(7,'bench',501);AT.app.setView('top');AT.expert.play(AT.app.bench,'right',400);AT.app.moveCard(null);AT.app.render()})()""")
    r = c.run("""(()=>{const s=document.getElementById('cardPos');s.value=860;s.dispatchEvent(new Event('input',{bubbles:true}));const b=AT.app.bench;for(let i=0;i<14/b.cfg.dt;i++)b.tick();AT.app.render();
      return [b.state().card,b.truePower(),b.state().done,b.state().held,document.getElementById('noteText').textContent,b.requiredEnd(),b.cfg.fiber.f]})()""")
    check("Level 7, card slider just before the fiber: no light, no completion, the hold starts again, and the note names the card", abs(r[0] - 0.86) < 1e-9 and r[1] == 0 and not r[2] and r[3] == 0 and "card" in r[4], str(r))
    facet = r[5]
    pos = c.run(f"""(()=>{{AT.app.moveCard(0.8);AT.app.render();const m=document.getElementById('benchView').getScreenCTM(),g=document.getElementById('cardGlyph').getAttribute('transform').match(/[\\d.]+/g).map(Number);
      const q=new DOMPoint(g[0],g[1]).matrixTransform(m);AT.app.moveCard(0.7);AT.app.render();const h=document.getElementById('cardGlyph').getAttribute('transform').match(/[\\d.]+/g).map(Number),z=new DOMPoint(h[0],h[1]).matrixTransform(m);
      AT.app.moveCard(0.8);AT.app.render();return [q.x,q.y,(q.x-z.x)/0.1]}})()""")
    want = (0.861 + facet) / 2
    c.drag([(pos[0], pos[1]), (pos[0] + 5, pos[1]), (pos[0] + (want - 0.8) * pos[2], pos[1])]); time.sleep(0.1)
    r = c.run("""(()=>{const b=AT.app.bench,s=b.state().card;const ok0=b.validity().reasons;for(let i=0;i<14/b.cfg.dt;i++)b.tick();AT.app.render();return [s,b.truePower(),b.state().done,ok0,document.getElementById('banner').hidden,b.score()]})()""")
    check("Level 7, card dragged with the mouse to the gap between the stage's zero (0.861000 m) and the facet: dark, not finished, no banner, no score", 0.861 - 1e-6 < r[0] < facet and r[1] == 0 and not r[2] and r[3] == ["card"] and r[4] and r[5] is None, f"card at {r[0]:.6f} m, facet {facet:.6f} m, power {r[1]}, done {r[2]}")
    r = c.run("""(()=>{const s=document.getElementById('cardPos');s.value=865;s.dispatchEvent(new Event('input',{bubbles:true}));const b=AT.app.bench;for(let i=0;i<14/b.cfg.dt;i++)b.tick();AT.app.render();const o=[b.state().card,b.truePower(),b.state().done,document.getElementById('cardText').textContent];AT.app.closeBanner();return o})()""")
    check("Level 7, card behind the fiber: light arrives and the level finishes normally", r[1] > 0 and r[2] is True and "behind" in r[3], str(r))
    c.run("AT.app.openSetup();document.getElementById('setupDefaults').onclick();AT.app.applySetup();localStorage.clear();AT.app.setView('3d')")
    c.call("Emulation.setEmulatedMedia", features=[])
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test32(c):
    print("32. Build checks: outdated or changed files are found before any rebuild, and nothing is overwritten (rc.2)")
    import build
    top = Path(tempfile.mkdtemp(prefix="opticezbuild"))
    snap = lambda d: {str(f.relative_to(d)): hashlib.sha256(f.read_bytes()).hexdigest() for f in d.rglob("*") if f.is_file() and "__pycache__" not in f.parts}

    def copy(name):
        d = top / name
        shutil.copytree(ROOT / "src", d / "src"); (d / "docs").mkdir(); (d / "tools").mkdir()
        shutil.copytree(ROOT / "dist", d / "dist"); shutil.copy(ROOT / "docs" / "BUILD_MANIFEST.json", d / "docs"); shutil.copy(ROOT / "LICENSE", d)
        for f in ("build.py", "verify_build.py"):
            shutil.copy(ROOT / "tools" / f, d / "tools")
        return d

    def sub(f, a, b):
        t = f.read_text(encoding="utf-8"); assert a in t, a
        with open(f, "w", encoding="utf-8", newline="") as o:
            o.write(t.replace(a, b, 1))
    ver = json.loads((ROOT / "docs" / "BUILD_MANIFEST.json").read_text(encoding="utf-8"))["version"]
    page, man, cfg = "dist/AlignmentTrainer.html", "docs/BUILD_MANIFEST.json", "src/engine/config.js"

    def old_page(d):  # an older page with a manifest that fits it: only a new build can tell
        sub(d / page, "</html>", "<!-- older --></html>")
        m = json.loads((d / man).read_text(encoding="utf-8")); b = (d / page).read_bytes()
        m["output"].update(bytes=len(b), sha256=hashlib.sha256(b).hexdigest())
        (d / man).write_text(json.dumps(m, indent=1) + "\n", encoding="utf-8", newline="\n")
    cases = {
        "untouched copy": (lambda d: None, None),
        "page changed": (lambda d: sub(d / page, "</html>", " </html>"), "not the file the manifest describes"),
        "older page with its own manifest": (old_page, "outdated: a new build"),
        "manifest: one source hash changed": (lambda d: sub(d / man, '"inputs": [\n  {\n   "file": "src/vendor/three.min.js",\n   "sha256": "', '"inputs": [\n  {\n   "file": "src/vendor/three.min.js",\n   "sha256": "0'), "changed since the build"),
        "manifest unreadable": (lambda d: (d / man).write_text("{", encoding="utf-8"), "cannot be read"),
        "manifest missing": (lambda d: (d / man).unlink(), "is missing"),
        "source changed after the build": (lambda d: sub(d / "src/engine/hard.js", "'use strict';", "'use strict'; "), "src/engine/hard.js has changed"),
        "version differs in the sources": (lambda d: sub(d / cfg, f"app: '{ver}'", "app: '9.9.9'"), "version: the sources say 9.9.9"),
        "version differs in the manifest": (lambda d: sub(d / man, f'"version": "{ver}"', '"version": "0.0.1"'), "the manifest 0.0.1"),
    }
    for name, (spoil, words) in cases.items():
        d = copy(name.replace(" ", "_").replace(":", "")); spoil(d); before = snap(d)
        p = subprocess.run([sys.executable, str(d / "tools" / "verify_build.py")], capture_output=True, encoding="utf-8", errors="replace", timeout=120)
        text = p.stdout.strip(); kept = snap(d) == before
        ok = (p.returncode == 0 if words is None else p.returncode == 1 and words in text) and kept
        check(f"build check, {name}: {'accepted' if words is None else 'reported'}, and no file touched", ok, (text.splitlines()[-1].strip() if text else p.stderr[-200:]) + ("" if kept else "; FILES CHANGED"))
    # A build to another place leaves the project's own page alone.
    b0 = [hashlib.sha256((ROOT / f).read_bytes()).hexdigest() for f in (page, man)]
    out = build.build(top / "elsewhere" / "p.html", top / "elsewhere" / "m.json")
    b1 = [hashlib.sha256((ROOT / f).read_bytes()).hexdigest() for f in (page, man)]
    check("a build into another folder gives the same bytes and leaves dist/ and the manifest alone", b0 == b1 and hashlib.sha256(out.read_bytes()).hexdigest() == b0[0], b0[0][:16])
    # The harness itself: a browser that does not start is a machine failure with a reason; output is
    # UTF-8 on a console with an old code page.
    from chrome import BrowserFailure, Chrome
    keep = os.environ.get("BROWSER_PATH"); os.environ["BROWSER_PATH"] = sys.executable
    try:
        Chrome().close(); said = "started"
    except BrowserFailure as e:
        said = str(e)
    finally:
        os.environ.pop("BROWSER_PATH") if keep is None else os.environ.update(BROWSER_PATH=keep)
    check("a browser that does not start is reported as such, with the free memory and its last words", "ended at once" in said and ("memory" in said), said[:200])
    p = subprocess.run([sys.executable, "-c", "import sys,io;sys.path[:0]=['tests','tools'];import run_tests as t;sys.stdout.reconfigure(encoding='utf-8',errors='replace');f=io.StringIO();sys.stdout=t.Tee(sys.stdout,f);print('λ/4 µm ✓');sys.stdout.flush();assert 'λ/4 µm ✓' in f.getvalue()"],
                       capture_output=True, cwd=ROOT, env=dict(os.environ, PYTHONIOENCODING="cp1252", PYTHONUTF8="0"), timeout=120)
    check("log and redirected output are UTF-8 on a Windows code page", p.returncode == 0 and "λ/4 µm ✓" in p.stdout.decode("utf-8", "replace"), (p.stdout + p.stderr)[-160:].decode("utf-8", "replace").strip())
    shutil.rmtree(top, ignore_errors=True)


KEYS = {"Tab": 9, "Escape": 27, "Enter": 13, " ": 32, "ArrowLeft": 37, "ArrowUp": 38, "ArrowRight": 39, "ArrowDown": 40}


def press(c, key, shift=False):
    p = dict(key=key, code="Space" if key == " " else key if len(key) > 1 else ("Digit" if key.isdigit() else "Key") + key.upper(),
             windowsVirtualKeyCode=KEYS.get(key, ord(key.upper()[0])), modifiers=8 if shift else 0)
    text = {"Enter": "\r", " ": " "}.get(key, key if len(key) == 1 else None)
    c.call("Input.dispatchKeyEvent", type="keyDown" if text else "rawKeyDown", **p, **(dict(text=text) if text else {}))
    c.call("Input.dispatchKeyEvent", type="keyUp", **p)


def test33(c):
    print("33. Accessibility and touch: descriptions of the pictures, keyboard only, focus, reduced motion, phone (rc.2)")
    c.size(1366, 900); c.run(HELP); c.run("localStorage.clear();AT.app.setView('3d')")
    # Descriptions: on every level each picture has one, it says what is shown, and it changes with it.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){AT.app.begin(lv,'bench',501);AT.app.bench.setPaused(true);AT.app.moveCard(null);const a=G.see().alt;G.level(lv,501);const z=G.see().alt;AT.app.bench.setBlocked(true);const k=G.see().alt;AT.app.bench.setBlocked(false);
        out.push({lv,names:[...document.querySelectorAll('#irisPanel figcaption span')].map(x=>x.textContent),start:a,solved:z,blocked:k,two:!document.getElementById('fig1').hidden});}return out})()""")
    bad = []
    for L in r:
        for i in range(2 if L["two"] else 1):
            a, z, k = L["start"][i], L["solved"][i], L["blocked"][i]
            if not a or not a.startswith(L["names"][i] + ": ") or len(a) < len(L["names"][i]) + 6 or "undefined" in a + z or "NaN" in a + z or "dark" not in k:
                bad.append(f"L{L['lv']} {i}: {a} | {z} | {k}")
        if L["start"][:1 + L["two"]] == L["solved"][:1 + L["two"]]:
            bad.append(f"L{L['lv']}: same description before and after aligning: {L['start']}")
    check("every instrument picture on every level has a description that names it, says what is seen, follows the alignment, and says dark when blocked", not bad, "; ".join(bad[:4]) or "; ".join(f"L{L['lv']}: {L['start'][0]}" for L in r if L["lv"] in (1, 8, 11)))
    import re
    nums = [float(x) for L in r if L["lv"] in (1, 2, 3) for a in L["start"] if a for x in re.findall(r"([\d.]+) mm", a)]
    check("descriptions are rounded as one reads the picture (0.25 mm), so they give no hidden reading away", nums and all(abs(x / 0.25 - round(x / 0.25)) < 1e-9 for x in nums), str(nums[:8]))
    # Keyboard only: Tab reaches the controls, each with a visible focus mark.
    c.run("AT.app.begin(1,'bench',501);document.activeElement.blur();0"); seen, nofocus = [], []
    for _ in range(120):  # once round, wherever the browser starts
        press(c, "Tab")
        x = c.run("""(()=>{const e=document.activeElement,s=getComputedStyle(e);if(!e||e===document.body)return null;return [e.id||e.className.baseVal||e.className||e.tagName+':'+(e.dataset?Object.keys(e.dataset).join():''),e.tagName,s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2||s.boxShadow!=='none']})()""")
        if x is None:
            continue
        seen.append(x[0]); nofocus += [] if x[2] else [x[0]]
    want = {"levelSel", "seedIn", "block", "hint", "setupBtn", "explainBtn", "cardToggle", "cardPos", "dial"}
    have = set(seen); ids = set(c.run("[...document.querySelectorAll('button,input,select')].filter(e=>e.offsetParent&&!e.disabled).map(e=>e.id).filter(Boolean)"))
    check("Tab reaches every visible control with an id, the dials and the step buttons", ids <= have and "dial" in have, f"{len(seen)} stops; not reached: {sorted(ids - have)}")
    check("every control shows a visible focus mark when reached by keyboard", not nofocus and seen, f"without: {nofocus[:6]}")
    # A level worked with keys alone, following the expert's turns through 1-5 and the arrows.
    r0 = c.run("(()=>{AT.app.begin(12,'bench',501);document.activeElement.blur();const b=AT.app.bench;return [b.KNOBS,b.state().turns]})()")
    press(c, "2"); press(c, "ArrowRight"); press(c, "ArrowUp"); press(c, "ArrowLeft", shift=True)
    t = c.run("[AT.app.bench.state().turns,AT.app.bench.knobs[1].steps,document.activeElement.className.baseVal]")
    want = r0[1][1] + t[1][1] + t[1][0] - t[1][2]
    check("keys 1 to 5 pick a knob and move the focus to it; the arrows turn it by the fine, coarse and touch steps", abs(t[0][1] - want) < 1e-9 and t[0][0] == r0[1][0] and t[2] == "dial", f"{t[0][1]:.4f}, expected {want:.4f}")
    press(c, "c"); a = c.run("AT.app.bench.state().card"); press(c, "c"); press(c, "b"); b = c.run("[AT.app.bench.state().card,AT.app.bench.state().blocked]"); press(c, "b")
    press(c, "p"); o = c.run("!document.getElementById('progress').hidden"); press(c, "Escape"); z = c.run("[document.getElementById('progress').hidden,document.activeElement!==document.body]")
    check("keys C, B, P and Escape work the card, the block and the progress page, and closing gives the focus back", a is not None and b == [None, True] and o and z == [True, True], str([a, b, o, z]))
    solved = c.run("""(()=>{const e=AT.createBench({level:12,difficulty:'bench',seed:501});AT.expert.play(e,'right',400);AT.app.begin(12,'bench',501);document.activeElement.blur();return e.state().turns.map((x,i)=>x-AT.app.bench.state().turns[i])})()""")
    steps = c.run("AT.app.bench.knobs.map(k=>k.steps)")
    for i, d in enumerate(solved):
        press(c, str(i + 1)); sign = 1 if d > 0 else -1; d = abs(d)
        for size, key, sh in ((steps[i][0], "ArrowUp" if sign > 0 else "ArrowDown", False), (steps[i][1], "ArrowRight" if sign > 0 else "ArrowLeft", False), (steps[i][2], "ArrowRight" if sign > 0 else "ArrowLeft", True)):
            k = int(d / size + 1e-9); d -= k * size
            for _ in range(k):
                press(c, key, sh)
    r = c.run("(()=>{const b=AT.app.bench;for(let i=0;i<14/b.cfg.dt;i++)b.tick();AT.app.render();return [b.state().done,b.normErrors(),document.getElementById('banner').hidden]})()")
    press(c, "Escape"); hid = c.run("document.getElementById('banner').hidden")
    check("Level 12 can be finished with the keyboard alone, and Escape closes the result", r[0] is True and r[2] is False and hid, str(r))
    # Reduced motion.
    c.run("AT.app.begin(5,'bench',501);0"); shots = []
    for v in ("reduce", "no-preference"):
        c.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": v}])
        # Wait for the media change to reach the compositor, including slow software WebGL.
        c.run("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")
        check("the browser applied motion preference " + v, c.run("matchMedia('(prefers-reduced-motion: " + v + ")').matches"))
        h = []
        for _ in range(5):
            h.append(c.run("G.pic('iris0').h")); time.sleep(0.13)
        shots.append(len(set(h)))
    run = c.run("(()=>{const e=[...document.querySelectorAll('*')];return e.filter(x=>getComputedStyle(x).animationName!=='none').length})()")
    c.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])
    anim = c.run("[...document.querySelectorAll('*')].filter(x=>{const s=getComputedStyle(x);return s.animationName!=='none'||s.transitionDuration.split(',').some(t=>parseFloat(t)>0)}).length")
    c.call("Emulation.setEmulatedMedia", features=[])
    check("with reduced motion the galvo picture of Level 5 stands still and no element animates; without it the galvo sweeps", shots[0] == 1 and shots[1] > 2 and anim == 0, f"different frames of 5: {shots}; animated elements {run} -> {anim}")
    # Phone: real touch events on a dial, a step button and the card slider.
    c.size(390, 844, mobile=True); c.call("Emulation.setTouchEmulationEnabled", enabled=True, maxTouchPoints=5); time.sleep(0.2)
    wide = c.run("(()=>{const out=[];for(let lv=1;lv<=13;lv++){AT.app.begin(lv,'bench',501);AT.app.render();const w=document.documentElement.scrollWidth;if(w>innerWidth+1)out.push([lv,w])}return out})()")
    check("phone, 390 px wide: no level needs sideways scrolling", not wide, str(wide))
    c.run("AT.app.begin(1,'bench',501);document.querySelector('.dial').scrollIntoView({block:'center'});0"); time.sleep(0.2)

    def touch(points):
        c.call("Input.dispatchTouchEvent", type="touchStart", touchPoints=[dict(x=points[0][0], y=points[0][1])])
        for x, y in points[1:]:
            c.call("Input.dispatchTouchEvent", type="touchMove", touchPoints=[dict(x=x, y=y)])
        c.call("Input.dispatchTouchEvent", type="touchEnd", touchPoints=[])
    x, y, w = c.run("(()=>{const r=document.querySelector('.dial').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width]})()")
    import math
    t0, y0 = c.run("[AT.app.bench.state().turns[0],scrollY]")
    touch([(x + 0.3 * w * math.cos(a), y + 0.3 * w * math.sin(a)) for a in [k * math.pi / 16 for k in range(9)]])
    t1, y1, m = c.run("[AT.app.bench.state().turns[0],scrollY,AT.app.bench.moves()]")
    check("phone: a quarter turn of a finger on a dial turns the knob a quarter turn, as one move, and does not scroll the page", abs(abs(t1 - t0) - 0.25) < 0.02 and y1 == y0 and m == 1, f"{t1 - t0:+.3f} turn, {m} move, scroll {y1 - y0}")
    small = c.run("[...document.querySelectorAll('button,.dial,select')].filter(e=>e.offsetParent).map(e=>[e.id||e.textContent.trim().slice(0,12),e.getBoundingClientRect()]).filter(([n,r])=>Math.min(r.width,r.height)<24).map(([n,r])=>[n,Math.round(r.width),Math.round(r.height)])")
    check("phone: every button and dial is at least 24 px in both directions (WCAG 2.2 target size, minimum)", not small, str(small[:6]))
    c.run("document.getElementById('cardToggle').scrollIntoView({block:'center'});0"); time.sleep(0.1)
    x, y = c.run("(()=>{const r=document.getElementById('cardToggle').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    touch([(x, y)]); time.sleep(0.4); k = c.run("AT.app.bench.state().card")
    check("phone: a tap puts the card in", k is not None, str(k))
    c.call("Emulation.setTouchEmulationEnabled", enabled=False); c.size(1366, 650)
    # Feedback that does not rest on colour, and announced notes.
    r = c.run("""(()=>{AT.app.begin(1,'bench',501);const note=document.getElementById('note'),live=note.getAttribute('aria-live')||document.getElementById('noteText').getAttribute('aria-live');G.level(1,501);AT.app.bench.setPaused(false);const b=AT.app.bench;for(let i=0;i<3/b.cfg.dt;i++)b.tick();AT.app.render();const hold=document.getElementById('noteText').textContent;
      for(let i=0;i<12/b.cfg.dt;i++)b.tick();AT.app.render();const t=document.getElementById('banner').textContent,s=document.getElementById('bannerStars').getAttribute('aria-label');AT.app.closeBanner();localStorage.clear();return [live,hold,t.length>40,s]})()""")
    check("progress in the hold, the result and the stars are said in words, in a region that screen readers announce", bool(r[0]) and any(k.isdigit() for k in r[1]) and r[2] and bool(r[3]), str(r))
    # The licences can be read in the page itself.
    r = c.run("""(()=>{AT.app.openProgress();const d=document.querySelector('details.licences');d.open=true;const p=document.getElementById('licText'),q=p.getBoundingClientRect(),t=p.innerText;const o=[q.width,q.height,t.includes('MIT License')&&t.includes('MR-AMJAD'),t.includes('three.js authors'),t.includes('<!--')];d.open=false;AT.app.closeProgress();return o})()""")
    check("the MIT licence and the three.js notice open and are readable on the Progress page", r[0] > 200 and r[1] > 40 and r[2] and r[3] and not r[4], str(r))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))
