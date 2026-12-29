"""Test groups added for 1.0.0-rc.5 (checks A to Y of the rc.5 request): Level 12 splitter mark, measurement planes
and handedness; dark instruments that give nothing away; saturation warnings; the Level 6 focal camera; power
rounding; the cavity scan; the simplified feedback window and the Exam allow-list; text size, keyboard, layouts,
WebGL turned off and reduced motion; the performance record, the packages and the unchanged engine.
Imported by run_tests.py, which sets check and skip. Independent values are computed here with NumPy."""
check = skip = None  # set by run_tests.py
import base64, hashlib, json, math, re, subprocess, time
from decimal import Decimal
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "dist" / "AlignmentTrainer.html"
VERSION = re.search(r"app: '([^']+)'", (ROOT / "src" / "engine" / "config.js").read_text(encoding="utf-8")).group(1)

# In the page: an instrument drawn on a fresh canvas by a fresh set of instruments, and what it left for the tests.
HELP = r"""
window.R5 = {
  // A bench of its own, with optics of its choice (the page's bench keeps the person's optics).
  bench(level, diff, seed, optics) { return AT.createBench({ level, difficulty: diff, seed, optics: Object.assign({}, AT.opticsDefault, optics || {}) }); },
  draw(b, size, full, level, focus, bench) {
    const cv = document.createElement('canvas'); cv.style.width = cv.style.height = size + 'px'; document.body.append(cv);
    const B = bench || AT.app.bench, cfg = bench ? bench.cfg : AT.levels[level || B.cfg.id], I = AT.instruments(() => ({ T: AT.T, phase: 0, focus: focus || 0 }));
    const ret = I.draw(cv, b, cfg, 0, false, B.info, full), s = AT.instrumentSignal(), x = cv.getContext('2d');
    const img = x.getImageData(0, 0, cv.width, cv.height).data;
    const out = { ret, s, sat: I.saturated(), dim: I.dim(), leak: I.leakMark(), ell: I.ellipseDrawn(), scope: I.scopeTrace(), w: cv.width, h: cv.height, img };
    cv.remove(); return out;
  },
  hash(d) { let h = 2166136261; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); },
  canvasHash(cv) { return R5.hash(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data); }
};"""


def jones_plate(E, t, G):
    R = np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]])
    return R @ np.diag([1, np.exp(1j * G)]) @ R.T @ E


def stokes(E):
    ex, ey = E
    S0 = abs(ex) ** 2 + abs(ey) ** 2
    S1 = abs(ex) ** 2 - abs(ey) ** 2
    S2 = 2 * (ex * np.conj(ey)).real
    S3 = -2 * (ex * np.conj(ey)).imag
    return S0, S1, S2, S3


def turning(E, n=400):
    """Sense of turning from first principles: the tip of E(t) = Re[E exp(-i w t)] sampled over a period, signed
    area with x right and y up. Positive: counterclockwise. Uses no Stokes parameter."""
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    x = (E[0] * np.exp(-1j * t)).real; y = (E[1] * np.exp(-1j * t)).real
    return 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)


def test38(c):
    print("38. Level 12: the splitter's leak mark for every extinction ratio, the measurement planes, handedness and the polarimeter's drawing (rc.5, A-D)")
    c.run(HELP)
    # A. The dashed mark is the splitter's own leak, 1/(ER + 1), from the engine, for every extinction ratio offered.
    ers = c.run("AT.opticsChoices.extinction")
    for er in ers:
        r = c.run(f"""(()=>{{const b=R5.bench(12,'bench',42,{{extinction:{er}}}),p=b.face(1,false);
          const d=R5.draw(p,260,false,12,0,b);return {{er:b.cfg.polar.extinction,eps:b.info.eps,leak:d.leak,T:p.T,R:p.R,P:p.power}}}})()""")
        eps = 1 / (er + 1)
        lk = r["leak"] or {}
        check(f"ER {er}: the dashed mark sits at 1/(ER + 1) = {eps:.6g} on the log scale (rc.4 drew 1/ER)",
              r["er"] == er and abs(r["eps"] - eps) < 1e-15 and abs(lk.get("eps", 0) - eps) < 1e-15
              and abs(lk.get("x", 0) - (lk.get("L", 0) + lk.get("Wd", 0) * (math.log10(eps) + 5) / 5)) < 1e-9, json.dumps(r)[:300])
    # Starts made by the engine, for any plates: an independent Jones calculation of both planes and both ports.
    worst = dict(after=0, afterQ=0, ports=0, flip=0, floor=0)
    for er in ers:
        r = c.run(f"""(()=>{{const out=[];for(const s of [1,2,3,4,5,6])for(const d of ['guided','bench','hard']){{const b=R5.bench(12,d,s,{{extinction:{er}}});
          for(let k=0;k<4;k++){{b.turn(b.KNOBS[k%2],0.6*((k*s)%5-2));const e=b.face(0,false),p=b.face(1,false);out.push({{before:e.before,afterQ:e.afterQ,after:e.after,qwp:e.qwp,hwp:e.hwp,T:p.T,R:p.R,P:p.power,eps:b.info.eps}})}}}}return out}})()""")
        for x in r:
            E0 = np.array([math.cos(x["before"]["psi"]) * math.cos(x["before"]["chi"]) - 1j * math.sin(x["before"]["psi"]) * math.sin(x["before"]["chi"]),
                           math.sin(x["before"]["psi"]) * math.cos(x["before"]["chi"]) + 1j * math.cos(x["before"]["psi"]) * math.sin(x["before"]["chi"])])
            E1 = jones_plate(E0, x["qwp"], math.pi / 2); E2 = jones_plate(E1, x["hwp"], math.pi)
            for E, key in ((E1, "afterQ"), (E2, "after")):
                S0, S1, S2, S3 = stokes(E)
                psi, chi = 0.5 * math.atan2(S2, S1), 0.5 * math.asin(max(-1, min(1, S3 / S0)))
                dpsi = abs((x[key]["psi"] - psi + math.pi / 2) % math.pi - math.pi / 2)
                worst[key] = max(worst[key], dpsi if abs(abs(chi) - math.pi / 4) > 1e-3 else 0, abs(x[key]["chi"] - chi))
            T, R = abs(E2[0]) ** 2, abs(E2[1]) ** 2
            e = x["eps"]
            worst["ports"] = max(worst["ports"], abs(x["T"] / x["P"] - ((1 - e) * T + e * R)), abs(x["R"] / x["P"] - (e * T + (1 - e) * R)))
            worst["flip"] = max(worst["flip"], abs(x["afterQ"]["chi"] + x["after"]["chi"]))
            worst["floor"] = max(worst["floor"], max(0, e - x["R"] / x["P"]))
    check("polarimeter plane: after both plates, ψ and χ as an independent Jones calculation (NumPy), 216 settings, within 1e-9 rad",
          worst["after"] < 1e-9, f"{worst['after']:.2e}")
    check("the state between the plates (after λ/4, given in words in Guided) agrees with NumPy within 1e-9 rad", worst["afterQ"] < 1e-9, f"{worst['afterQ']:.2e}")
    check("splitter ports: (1 - ε)T + εR and εT + (1 - ε)R with ε = 1/(ER + 1), within 1e-12", worst["ports"] < 1e-12, f"{worst['ports']:.2e}")
    check("the λ/2 plate reverses the sense of rotation: χ after λ/2 = -χ after λ/4", worst["flip"] < 1e-12, f"{worst['flip']:.2e}")
    check("no setting puts less than the splitter's leak into the rejected port", worst["floor"] < 1e-15, f"{worst['floor']:.2e}")
    # B. Which plane each instrument sees: a card between the plates darkens the polarimeter; one after λ/2 does not.
    r = c.run("""(()=>{const A=AT.app;A.begin(12,'bench',42);const I=A.bench.info,b=A.bench;const lit=s=>{A.moveCard(s);const e=b.face(0,false).power,p=b.face(1,false).power;A.moveCard(null);return [e>0,p>0]};
      return {between:lit((I.sQ+I.sH)/2),after:lit((I.sH+I.sP)/2),sQ:I.sQ,sH:I.sH,sP:I.sP}})()""")
    check("a card between λ/4 and λ/2 darkens the polarimeter and the ports; a card between λ/2 and the splitter leaves the polarimeter lit",
          r["between"] == [False, False] and r["after"] == [True, False], json.dumps(r))
    r = c.run("""(()=>{const T=AT.T;return {goal:T.goal[12],info:T.instInfo(12,AT.levels[12],{eps:1/1001}),read:T.ellipseRead(0.1,0.2),why:T.whyPerf.rejected,diag:T.diagnose[12][0]}})()""")
    check("Guided names two planes apart: between the plates (after λ/4) and at the polarimeter (after λ/2)",
          "Between the plates (after λ/4)" in r["read"] and "At the polarimeter (after λ/2)" in r["read"], r["read"])
    check("the goal separates the plates' errors (1.8° each, 0.3% together) from the splitter's own leak, and does not ask for 0.1% rejected",
          "1.8°" in r["goal"] and "0.3%" in r["goal"] and "leak" in r["goal"] and "within 0.1% rejected" not in r["goal"], r["goal"])
    check("the notes say where the polarimeter stands, which trace is which plane, the convention, and give the leak 1/(ER + 1)",
          "behind the λ/2 plate" in r["info"] and "counterclockwise" in r["info"] and "1/(ER + 1) = 0.10%" in r["info"], r["info"][:300])
    check("the performance message counts only what the plates send across the axis", "splitter" in r["why"] and "not counted" in r["why"], r["why"])
    # The completion criterion itself is the engine's, unchanged: 1 - R_plates >= 1 - 3 x 0.1%.
    r = c.run("AT.levels[12].polar.reject")
    check("the completion threshold is unchanged: 0.1% for each error (the engine's code is checked unchanged in group 50)", r == 0.001, str(r))
    # C, D. Handedness and the drawing: states from NumPy, drawn by the polarimeter, read back from what it drew.
    states = {"H": (1, 0), "V": (0, 1), "+45": (1, 1), "-45": (1, -1), "S3>0 (1, i)": (1, 1j), "S3<0 (1, -i)": (1, -1j),
              "ellipse a": (math.cos(0.3), 0.5j * math.sin(0.3) + 0.2), "ellipse b": (0.8, -0.35 + 0.4j), "ellipse c": (0.3 - 0.2j, 0.9j)}
    bad = []
    for name, (ex, ey) in states.items():
        E = np.array([ex, ey], dtype=complex); E /= np.linalg.norm(E)
        S0, S1, S2, S3 = stokes(E)
        psi, chi = 0.5 * math.atan2(S2, S1), 0.5 * math.asin(max(-1, min(1, S3 / S0)))
        area = turning(E)
        r = c.run(f"""(()=>{{const A=AT.app;A.begin(12,'guided',42);const b=Object.assign({{}},A.bench.face(0,false),{{power:1,after:{{psi:{psi},chi:{chi}}},before:{{psi:0,chi:0}}}});
          const d=R5.draw(b,300,true,12);return {{ell:d.ell}}}})()""")
        e = r["ell"]["after"]; mid = r["ell"]["mid"]; Rr = r["ell"]["R"]
        pts = np.array([[p[0] - mid, mid - p[1]] for p in e["pts"][:-1]]) / Rr  # y up
        drawn_area = 0.5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - np.roll(pts[:, 0], -1) * pts[:, 1])
        # Orientation and axes of the drawn curve against the field's own ellipse.
        t = np.linspace(0, 2 * math.pi, 96, endpoint=False); fx = (E[0] * np.exp(-1j * t)).real; fy = (E[1] * np.exp(-1j * t)).real
        amp = math.sqrt(S0)

        def seg_dist(p):  # distance from a point to the drawn polygon (its segments, not only its corners)
            a, b = pts, np.roll(pts, -1, axis=0); ab = b - a
            t = np.clip(np.sum((p - a) * ab, axis=1) / np.maximum(1e-30, np.sum(ab * ab, axis=1)), 0, 1)
            return np.min(np.hypot(*(a + ab * t[:, None] - p).T))
        far = max(seg_dist(np.array([x, y]) / amp) for x, y in zip(fx, fy))
        # Arrows point the way the drawn curve turns.
        arrows_ok = True
        for x, y, a in e["arrows"]:
            u, v = x - mid, mid - y; du, dv = math.cos(a), -math.sin(a)
            arrows_ok &= (u * dv - v * du) * area > 0
        sense_ok = abs(area) < 1e-9 and abs(drawn_area) < 1e-6 or np.sign(drawn_area) == np.sign(area) == np.sign(S3)
        if not (sense_ok and arrows_ok and far < 0.005 and (len(e["arrows"]) > 0) == (abs(chi) > 0.05)):
            bad.append(f"{name}: S3 {S3:+.3f}, area {area:+.3f}, drawn {drawn_area:+.3f}, far {far:.3f}, arrows {len(e['arrows'])} ok {arrows_ok}")
    check("H, V, ±45°, both circular states and three ellipses: the drawn curve is the field's tip path, it turns counterclockwise exactly when S3 > 0 "
          "(signed area from E(t) = Re[E e^(-iωt)], no Stokes used), and the arrows point that way", not bad, "; ".join(bad))
    # Blocked: an empty dial, no plate marks, the same for every start.
    r = c.run("""(()=>{const A=AT.app,h=[];for(const s of [1,2,3,4,5]){A.begin(12,'bench',s);A.bench.setBlocked(true);const d=R5.draw(A.bench.face(0,false),300,false,12),p=R5.draw(A.bench.face(1,false),300,false,12);h.push([R5.hash(d.img),R5.hash(p.img),!!(d.ell&&d.ell.after)])}A.bench.setBlocked(false);return h})()""")
    check("blocked: the polarimeter and the port meters draw the same picture for every start, with no traces and no plate marks",
          len({x[0] for x in r}) == 1 and len({x[1] for x in r}) == 1 and not any(x[2] for x in r), str(r))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def capture_all(c, lv, diff, seed, enlarge=False):
    # Drawn, then drawn again once the layout has settled (a new level can change the panels' sizes). The power
    # history (#trace) is left out: it is a time series drawn on its own clock and starts empty for every new bench.
    return c.run(f"""(async()=>{{const A=AT.app;A.begin({lv},'{diff}',{seed});A.bench.setBlocked(true);AT.layout.enlarge({'true' if enlarge else 'false'});A.render();
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await new Promise(r=>setTimeout(r,60));A.render();
      const cv=[...document.querySelectorAll('#side canvas, #irisPanel canvas')].filter((e,i,a)=>a.indexOf(e)===i&&e.offsetParent&&e.id!=='trace');
      const out={{pics:cv.map(e=>[e.id,e.width,R5.canvasHash(e),e.getAttribute('aria-label')||'',e.title||'']),texts:['off0','off1','power','meterInfo','scaleMid','scaleTop','stickyRead'].map(i=>{{const e=document.getElementById(i);return e&&e.offsetParent!==null?e.textContent:''}}),
        details:(document.querySelector('.instInfoBox .pop')||{{}}).textContent||''}};
      AT.layout.enlarge(false);A.bench.setBlocked(false);return JSON.stringify(out)}})()""")


def test39(c):
    print("39. Without light no instrument tells the hidden start: pictures, labels, scale, gain, notes and details, all 13 levels and modes (rc.5, E-F)")
    c.run(HELP)
    c.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])  # the galvo stands still
    c.run("AT.app.setView('top')")
    leaks, redone = [], []

    def starts(lv, diff, seeds, enlarge=False):
        # The browser may switch how it draws 2D canvases during a long run (Chrome moves a canvas that is read back
        # often from the graphics card to the processor), which changes anti-aliased text and lines by a few grey
        # levels for every start alike. The first start is therefore captured again at the end: if it no longer
        # matches itself the whole set is captured again (at most twice) and the note says so. A picture that depends
        # on the hidden start differs within one consistent set, so this cannot hide a leak.
        for attempt in range(3):
            caps = [capture_all(c, lv, diff, s, enlarge) for s in seeds]
            if capture_all(c, lv, diff, seeds[0], enlarge) == caps[0]:
                break
            redone.append(f"L{lv} {diff}{' enlarged' if enlarge else ''}")
        return set(caps)
    for lv in range(1, 14):
        for diff in ("guided", "bench", "hard", "assess"):
            seen = starts(lv, diff, (3, 7, 11, 19))
            if len(seen) > 1:
                a, b = [json.loads(x) for x in list(seen)[:2]]
                diffs = ([f"{len(a['pics'])} / {len(b['pics'])} pictures"] if len(a["pics"]) != len(b["pics"]) else []) + \
                    [f"{p[:3]} / {q[:3]}" for p, q in zip(a["pics"], b["pics"]) if p != q] + \
                    [f"text {i}: {p!r} / {q!r}" for i, (p, q) in enumerate(zip(a["texts"], b["texts"])) if p != q] + \
                    (["details differ"] if a["details"] != b["details"] else [])
                leaks.append(f"L{lv} {diff}: {str(diffs)[:400]}")
    check("blocked, four starts each, all 13 levels in Guided, Bench, Hard and Exam: every picture (pixel for pixel), its label and title, the readings, "
          "the meter scale and the instrument details are the same", not leaks,
          "; ".join(leaks[:6]) + (f" (captured again because the browser's drawing changed during the set: {redone})" if redone else ""))
    leaks, redone = [], []
    for lv in range(1, 14):
        seen = starts(lv, "bench", (3, 7, 11), True)
        if len(seen) > 1:
            leaks.append(f"L{lv}")
    check("the same in the enlarged instrument view", not leaks, ", ".join(leaks) + (f" (captured again: {redone})" if redone else ""))
    # Level 11 in detail: no gain, an all-zero signal, nothing computed from the hidden mode.
    r = c.run("""(()=>{const A=AT.app,o=[];for(const s of [1,2,3,4,5,6,7,8]){A.begin(11,'bench',s);A.bench.setBlocked(true);const m=A.bench.face(1,false),d=R5.draw(m,300,false,11),q=R5.draw(A.bench.face(0,false),300,false,11);
      o.push({half:d.s.half,tag:d.s.tag,max:Math.max(...d.s.sig),ret:d.ret===undefined,h:R5.hash(d.img),scope:Math.max(...q.scope.values),hs:R5.hash(q.img)})}A.bench.setBlocked(false);return o})()""")
    check("Level 11 blocked: the mode camera has the TEM00 field for every start, no gain label, an all-zero signal and no mode order (rc.4 sized the field by the hidden order)",
          len({x["half"] for x in r}) == 1 and all(x["tag"] == "" and x["max"] == 0 and x["ret"] for x in r) and len({x["h"] for x in r}) == 1, json.dumps(r[:2]))
    check("Level 11 blocked: the scope trace is flat zero and the same picture for every start", all(x["scope"] == 0 for x in r) and len({x["hs"] for x in r}) == 1, str([x["scope"] for x in r]))
    # Feedback during an Exam: no picture can be taken, so a dark bench cannot be photographed either; checked in group 42.
    c.call("Emulation.setEmulatedMedia", features=[])
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test40(c):
    print("40. Saturation: shown on the picture, in words and in the accessible name, also enlarged, and gone at Low; every camera (rc.5, G)")
    c.run(HELP)
    c.run("AT.app.setView('top')")
    r = c.run("""(()=>{const A=AT.app,T=AT.T,o=[];for(const [d,s] of [['bench',42],['bench',7],['hard',3],['guided',5]])for(const big of [false,true]){A.begin(5,d,s);AT.expert.play(A.bench,'right',400);AT.layout.enlarge(big);
      A.bench.setLaser('full');A.render();const e=document.getElementById('iris0'),full={text:document.getElementById('off0').textContent,aria:e.getAttribute('aria-label'),note:document.getElementById('noteText').textContent};
      const c=e.getContext('2d'),W=e.width,img=c.getImageData(0,0,W,Math.round(W*0.35)).data;let warn=0;for(let i=0;i<img.length;i+=4)if(img[i]>235&&img[i+1]>110&&img[i+1]<170&&img[i+2]>95&&img[i+2]<155)warn++;
      A.bench.setLaser('low');A.render();const low={text:document.getElementById('off0').textContent,aria:e.getAttribute('aria-label')};AT.layout.enlarge(false);o.push({d,s,big,full,warn,low,sat:T.satRead})}return o})()""")
    bad = [x for x in r if not (x["full"]["text"].startswith(x["sat"]) and "saturated" in x["full"]["aria"] and x["warn"] > 20
                                and not x["low"]["text"].startswith(x["sat"]) and "saturated" not in x["low"]["aria"] and "Aligned" not in x["full"]["text"])]
    check("Level 5 pupil camera on Full, four starts and modes, normal and enlarged: the red 'Saturated' on the picture, the warning in words and in its accessible name; at Low all three are gone",
          not bad, json.dumps(bad[:2])[:400])
    # Every camera: the words and the accessible name agree with what was drawn, on Low and on Full.
    r = c.run("""(()=>{const A=AT.app,T=AT.T,o=[];for(let lv=1;lv<=13;lv++)for(const P of ['low','full']){A.begin(lv,'bench',42);AT.expert.play(A.bench,'right',400);A.bench.setLaser(P);
      const I=AT.instruments(()=>({T,phase:1,focus:0}));for(const i of [0,1]){const e=document.getElementById('iris'+i);if(!e.offsetParent)continue;
        const face=A.bench.face(i,false);if(!face.kind)continue; /* Levels 1 and 2: iris views seen by eye, drawn by drawFace, no camera */
        const cv=document.createElement('canvas');cv.style.width=cv.style.height='300px';document.body.append(cv);I.draw(cv,face,A.bench.cfg,i,false,A.bench.info,false);const drawn=I.saturated();cv.remove();
        A.render();o.push([lv,P,i,drawn,document.getElementById('off'+i).textContent.startsWith(T.satRead),/saturated/.test(e.getAttribute('aria-label'))])}A.bench.setLaser('low')}return o})()""")
    bad = [x for x in r if not (x[3] == x[4] == x[5])]
    check("every instrument of all 13 levels, aligned, on Low and Full: 'Saturated' in words and in the accessible name exactly when the picture is beyond its range",
          not bad, str(bad[:6]))
    check("at Low and aligned, no camera is saturated (the exposures are set for Low)", not [x for x in r if x[1] == "low" and x[3] and x[0] != 7], str([x for x in r if x[1] == "low" and x[3]]))
    check("on Full at least the Level 3, 4 and 5 cameras saturate and say so", all(any(x[0] == lv and x[1] == "full" and x[3] for x in r) for lv in (3, 4, 5)))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test41(c):
    print("41. Level 6 focal spot camera: auto exposure and √intensity on the picture, linear sections, shape and not power (rc.5, H)")
    c.run(HELP)
    r = c.run("""(()=>{const A=AT.app;A.begin(6,'bench',42);AT.expert.play(A.bench,'right',400);const b=A.bench.face(1,false),low=A.bench.cfg.laser.power*A.bench.cfg.laser.low,o={};
      for(const [k,p] of [['dim',0.01*low],['low',low],['full',40*low]]){const d=R5.draw(Object.assign({},b,{power:p}),300,false,6);o[k]={max:Math.max(...d.s.sig),tag:d.s.tag,root:d.s.root,sat:d.sat}}
      const z=R5.draw(Object.assign({},b,{power:0}),300,false,6);o.zero={max:Math.max(...z.s.sig),tag:z.s.tag};
      const f0=R5.draw(b,300,false,6,0).ret,f1=R5.draw(b,300,false,6,1).ret,f2=R5.draw(b,300,false,6,2).ret;o.defocus=[f0.peak,f1.peak,f2.peak];
      const comaB=Object.assign({},b,{coma:[0.2,0]}),cm=R5.draw(comaB,300,false,6).ret;o.coma=[cm.peak,cm.x];o.info=AT.T.instInfo(6,AT.levels[6],A.bench.info||{});o.diag=AT.T.diagnose[6][1];return o})()""")
    check("the picture says 'Auto exposure' and '√Intensity', and shows the square root of the intensity", r["low"]["tag"] == "Auto exposure, √Intensity" and r["low"]["root"], json.dumps(r["low"]))
    check("auto exposure: 1%, 100% and 4000% of Low all peak at 92% of the range and never saturate, so the picture shows shape, not power",
          all(abs(r[k]["max"] - 0.92) < 1e-9 and not r[k]["sat"] for k in ("dim", "low", "full")), json.dumps(r)[:300])
    check("no light: an all-zero signal (the labels stay, they are fixed)", r["zero"]["max"] == 0, json.dumps(r["zero"]))
    check("defocus lowers the peak against the ideal focus (1 and 2 waves), coma shifts the spot's centre",
          r["defocus"][0] > r["defocus"][1] > r["defocus"][2] and abs(r["coma"][1]) > 0, json.dumps(r["defocus"] + r["coma"]))
    check("the notes say the focal camera shows shape and width, not power, and the coaching no longer calls a defocused spot 'weak'",
          "not its power" in r["info"] and "weak" not in r["diag"] and "brightness" in r["diag"], r["diag"])
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def si_ref(P, n):
    """The power text, independently: round once to n significant figures, then the prefix (W to pW)."""
    if not P > 0:
        return "0 W"
    from decimal import ROUND_HALF_UP
    d = Decimal(P)  # the exact binary value; halves round up, as JavaScript's toExponential does
    e = d.adjusted(); m = d.scaleb(-e).quantize(Decimal(1).scaleb(-(n - 1)), rounding=ROUND_HALF_UP)
    if m >= 10:
        m, e = m / 10, e + 1
        m = m.quantize(Decimal(1).scaleb(-(n - 1)), rounding=ROUND_HALF_UP)
    k = max(-4, min(0, math.floor(e / 3)))
    v = m * Decimal(10) ** (e - 3 * k)
    return f"{v:.{max(0, n - 1 - (e - 3 * k))}f} {dict(zip(range(0, -5, -1), ['W', 'mW', 'µW', 'nW', 'pW']))[k]}"


def test42(c):
    print("42. Power in SI units: rounding, boundaries, promotions, every number of figures; the same text in the meter, the pictures and the report (rc.5, K)")
    values = [0, 1e-13, 4.2e-13, 9.99e-13, 1e-12, 4.2e-10, 9.99e-10, 9.995e-10, 1e-9, 1.234e-9, 9.96e-9, 99.9e-9, 996e-9, 999e-9, 999.4e-9, 999.6e-9,
              1e-6, 9.96e-6, 9.994e-6, 99.9e-6, 99.96e-6, 999e-6, 999.7e-6, 1e-3, 0.0123, 0.5, 0.9996, 1.5, 12.3]
    values += [x * 10 ** e for e in range(-13, 1) for x in (1, 1.0049, 2.5, 9.9, 9.949, 9.951, 99.4, 99.95, 999.49, 999.51)]
    got = c.run(f"(()=>{{const v={json.dumps(values)};const o={{}};for(const n of [1,2,3,4])o[n]=v.map(p=>AT.siPower(p,n));return o}})()")
    bad = [(p, n, got[str(n)][i], si_ref(p, n)) for n in (1, 2, 3, 4) for i, p in enumerate(values) if got[str(n)][i] != si_ref(p, n)]
    check(f"{len(values) * 4} values from 0 to 999.5 W at 1 to 4 figures: rounded once, then the prefix (independent Python reference)", not bad, str(bad[:5]))
    check("996 nW stays '996 nW' and 9.96 µW stays '9.96 µW' (rc.4 rounded these up early, to '1.00 µW' and '10.0 µW')",
          got["3"][values.index(996e-9)] == "996 nW" and got["3"][values.index(9.96e-6)] == "9.96 µW", str([got["3"][values.index(996e-9)], got["3"][values.index(9.96e-6)]]))
    check("genuine promotions: 999.6 nW gives '1.00 µW', 99.96 µW gives '100 µW', 999.7 µW gives '1.00 mW'",
          [got["3"][values.index(v)] for v in (999.6e-9, 99.96e-6, 999.7e-6)] == ["1.00 µW", "100 µW", "1.00 mW"], str([got["3"][values.index(v)] for v in (999.6e-9, 99.96e-6, 999.7e-6)]))
    check("below 1 pW the prefix stays pW; zero is '0 W'", got["3"][values.index(1e-13)] == "0.100 pW" and got["3"][0] == "0 W", str(got["3"][:3]))
    r = c.run("""(()=>{const T=AT.T,v=[2e-9,996e-9,9.96e-6,1.2345e-4,4.99e-3];return {power:v.map(T.power),si:v.map(p=>AT.siPower(p)),floor:T.power(5e-10)}})()""")
    check("the meter's text is the same formatter above its 1 nW floor, and '< 1 nW' below it", r["power"] == r["si"] and r["floor"] == "< 1 nW", json.dumps(r))
    r = c.run("""(()=>{const A=AT.app;A.begin(12,'guided',42);AT.expert.play(A.bench,'right',400);A.render();const p=A.bench.face(1,false);const t=document.getElementById('iris1').getAttribute('aria-label');
      AT.feedback.open('instrument');document.querySelector('[data-part=reproduction]').click();const s=AT.feedback.state;s.text.what='x';document.querySelector('[data-do=preview]').click();
      const rd=AT.feedback.kept().find(x=>x.key==='readings');const m=document.getElementById('power').textContent;AT.feedback.close();return {meter:m,reading:rd&&rd.value,si:AT.T.power(p.T)}})()""")
    check("the report's readings carry the meter text exactly as the page shows it", r["reading"] and r["reading"].get("Power meter") == r["meter"], json.dumps(r)[:300])
    # Found on the rc.5 screenshots: the name and the note of each 'What to include' line ran together ("My written
    # feedbackThe answers ..."), because the style still named the rc.4 consent box. Each note must start below its name.
    r = c.run("""(()=>{AT.app.begin(8,'bench',42);AT.feedback.open('science');const o=[...document.querySelectorAll('.fbInclude label')].map(l=>{const b=l.querySelector('b').getBoundingClientRect(),m=l.querySelector('small').getBoundingClientRect();
      return [l.querySelector('b').textContent,Math.round(m.top-b.bottom),getComputedStyle(l.querySelector('small')).display]});AT.feedback.close();return o})()""")
    check("'What to include': each line's note sits below its name, not run on after it", len(r) == 4 and all(x[1] >= 0 for x in r), json.dumps(r))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test43(c):
    print("43. Cavity scan: rendered peak positions and widths against the cavity's FSR, Gouy spacing and finesse; the Lorentzian approximation stated (rc.5, J)")
    c.run(HELP)
    out = []
    for F in c.run("AT.opticsChoices.finesse"):
        r = c.run(f"""(()=>{{const B=R5.bench(11,'bench',42,{{finesse:{F}}});const b=B.face(0,false),cv=B.cfg.cavity,info=B.info;
          const syn=Object.assign({{}},b,{{orders:[0.6,0.25,0.1,0.05],power:b.bare}});const d=R5.draw(syn,520,false,11,0,B);return {{F:b.finesse,spacing:b.spacing,first:b.first,scan:b.scan,L:cv.L,R:cv.R,fsr:info.fsr,lw:info.linewidth,trace:d.scope}}}})()""")
        out.append(r)
    bad = []
    for r in out:
        g = 1 - r["L"] / r["R"]
        gouy = math.acos(math.sqrt(g * g)) / math.pi  # two equal mirrors
        fsr = 299792458 / (2 * r["L"])
        if abs(r["spacing"] - gouy) > 1e-12 or abs(r["fsr"] / fsr - 1) > 1e-9 or abs(r["lw"] / (fsr / r["F"]) - 1) > 1e-6:
            bad.append(f"F {r['F']}: spacing {r['spacing']} vs {gouy}, FSR {r['fsr']} vs {fsr}, linewidth {r['lw']}")
        t = r["trace"]; v = np.array(t["values"]); col = t["col"]; x = np.arange(len(v)) * col
        # Independent trace: the same sum of Lorentzians, written here, column maxima.
        ref = np.zeros_like(v); hw = 1 / (2 * r["F"])
        for n, p in enumerate([0.6, 0.25, 0.1, 0.05]):
            for k in range(-1, 4):  # one range beyond either end of the scan, as documented
                xp = (r["first"] + n * r["spacing"]) % 1 + k
                if xp > r["scan"] + 1:
                    continue
                d = np.maximum(0, np.abs(x - xp) - col / 2); ref += p / (1 + (d / hw) ** 2)
        if np.max(np.abs(ref - v)) > 1e-12:
            bad.append(f"F {r['F']}: trace differs from the Lorentzian sum by {np.max(np.abs(ref - v)):.2e}")
        # Rendered peak positions: the TEM00 peaks inside the scan at first + k, within a column.
        for k in range(0, 2):
            xp = r["first"] % 1 + k
            if 0 <= xp <= r["scan"]:
                i = int(round(xp / col)); lo, hi = max(0, i - 3), min(len(v), i + 4)
                j = lo + int(np.argmax(v[lo:hi]))
                if abs(x[j] - xp) > col:
                    bad.append(f"F {r['F']}: TEM00 peak drawn at {x[j]:.4f}, expected {xp:.4f}")
        # Width: where the trace is resolved (F = 100, half width 0.005 FSR = several columns), the half maximum
        # is at the Lorentzian's half width.
        if hw > 4 * col:
            xp = r["first"] % 1; i = int(round(xp / col)); half = v[i] / 2
            right = i + int(np.argmax(v[i:] < half))
            if abs((x[right] - xp) - hw) > 1.5 * col:
                bad.append(f"F {r['F']}: half width {x[right] - xp:.5f}, expected {hw:.5f}")
    check("FSR c/2L, Gouy spacing arccos(g)/π, linewidth FSR/F; the drawn trace is the Lorentzian sum (independent NumPy), peaks at their resonances within a column, "
          "resolved widths at 1/(2F)", not bad, "; ".join(bad[:4]))
    # The approximation, quantified: Airy against Lorentzian at the finesse values offered.
    worst = {}
    for F in (100, 300, 3000):
        d = np.linspace(-0.5, 0.5, 20001); Fc = (2 * F / math.pi) ** 2
        airy = 1 / (1 + Fc * np.sin(math.pi * d) ** 2); lor = 1 / (1 + (d * 2 * F) ** 2)
        near = np.abs(d) <= 2 / (2 * F)
        worst[F] = (float(np.max(np.abs(airy - lor)[near])), float(np.max(np.abs(airy - lor))))
    check("Lorentzian against the exact Airy line: within 0.2% of the peak inside two half widths, and at most a few % of the peak anywhere, for F = 100, 300, 3000",
          all(w[0] < 2e-3 and w[1] < 0.05 for w in worst.values()), json.dumps(worst))
    r = c.run("AT.T.instInfo(11,AT.levels[11],{fsr:1.5e9,linewidth:5e6})")
    check("the cavity notes say each order is drawn as a Lorentzian, the Airy line near its top", "Lorentzian" in r and "Airy" in r, r[:200])
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


ALLOWED_EXAM = {"about.kind", "about.app_version", "about.experiment", "about.experiment_name", "about.note"}


def fill_and_preview(c, kind):
    return c.run(f"""(()=>{{const F=AT.feedback;F.open('{kind}');const s=F.state;const forms=F.FORMS['{kind}']||[];for(const [f] of forms)s.text[f]='typed {kind} '+f;
      if('{kind}'==='questionnaire'){{s.answers.improve='typed improve';}}
      const parts=['reproduction','performance','screenshot'].map(p=>{{const x=document.querySelector(`[data-part=${{p}}]`);const off=x.disabled;if(!off)x.click();return [p,off,x.closest('label').textContent]}});
      const shot=!!document.querySelector('[data-do=shot]');document.querySelector('[data-do=preview]').click();const k=F.kept();
      const md=document.getElementById('fbText').value,js=F.json(k),csv=F.csv(k);let opened=null;const was=AT.owner.repository,o=window.open;AT.owner.repository='example-owner/example-repo';window.open=u=>{{opened=u;return null}};
      F.close();F.open('{kind}');const s2=F.state;for(const [f] of forms)s2.text[f]='x';if('{kind}'==='questionnaire')s2.answers.improve='x';document.querySelector('[data-do=preview]').click();const gh=document.querySelector('[data-do=github]');if(gh)gh.click();F.close();
      AT.owner.repository=was;window.open=o;return {{ids:k.map(x=>x.id),vals:k.map(x=>[x.id,typeof x.value==='object'?'object':String(x.value)]),parts,shot,md,js,csv,opened}}}})()""")


def test44(c):
    print("44. During an Exam a report holds the version, the experiment, the kind and the person's words only: all kinds, all 13 levels, every export (rc.5, M)")
    kinds = c.run("AT.feedback.KINDS.concat(['questionnaire'])")
    bad = []
    for lv in range(1, 14):
        c.run(f"(()=>{{const A=AT.app;A.begin({lv},'assess',98765);AT.expert.play(A.bench,'right',3);A.render();return 1}})()")
        names = c.run(f"[AT.T.levelNames[{lv}],AT.app.context().exam]")
        if not names[1]:
            bad.append(f"L{lv}: not an Exam"); continue
        for kind in (kinds if lv in (1, 8, 12) else ["science", "questionnaire"]):
            r = fill_and_preview(c, kind)
            ids = set(r["ids"])
            extra = [i for i in ids if not (i in ALLOWED_EXAM or i.startswith("written."))]
            vals = dict(r["vals"])
            joined = r["md"] + r["js"] + r["csv"]
            # The form's own labels name these words ("Conditions (difficulty, ...)", "Educational difficulty"); they are
            # printed text the person sees, not values from the bench, so they are taken out before the search.
            for label in c.run("(W=>[W.f.conditions, W.cats.education[0], W.cats.education[1]])(AT.strings.en.fb)"):
                joined = joined.replace(label, "").replace(label.replace('"', '""'), "")
            if extra or vals.get("about.app_version") != VERSION or vals.get("about.experiment") != str(lv) or vals.get("about.experiment_name") != names[0]:
                bad.append(f"L{lv} {kind}: lines {sorted(ids)[:8]}")
            if not all(p[1] and "Technical details are unavailable during an active Exam." in p[2] for p in r["parts"]) or r["shot"]:
                bad.append(f"L{lv} {kind}: a bench part could be chosen {r['parts']}")
            if re.search(r"98765|seed|offset|toleran|score|stars|action|readings|optics|difficulty|time_s|picture|data:image", joined, re.I):
                bad.append(f"L{lv} {kind}: hidden data in an export: {re.findall(r'98765|seed|offset|toleran|score|stars|action|readings|optics|difficulty|time_s|picture|data:image', joined, re.I)[:4]}")
            j = json.loads(r["js"])
            if set(j) - {"schema", "about", "written"}:
                bad.append(f"L{lv} {kind}: JSON parts {list(j)}")
            if r["opened"] and "?" in r["opened"] and not re.fullmatch(r"https://github\.com/example-owner/example-repo/issues/new\?template=[a-z_]+\.yml", r["opened"]):
                bad.append(f"L{lv} {kind}: GitHub link carries more than the template: {r['opened']}")
    check("Exam, all 13 levels (all kinds on Levels 1, 8 and 12): only the allowed lines; configuration, attempt and screenshot are disabled with the stated reason; "
          "no seed, start, optics, offsets, tolerances, readings, time, actions, score or picture in the preview, JSON, CSV or copied text; the GitHub link holds only the form's name",
          not bad, "; ".join(bad[:5]))
    # After the Exam: the normal choices come back.
    # An Exam ends when the bench is done and its three questions are answered (then the result is saved).
    r = c.run("""(()=>{const A=AT.app;A.begin(8,'assess',42);AT.expert.play(A.bench,'right',400);for(let i=0;i<900&&!A.bench.state().done;i++)A.bench.tick();A.render();
      for(let k=0;k<3;k++){const bs=[...document.querySelectorAll('#quizChoices button')];if(!bs.length)break;bs[0].click();document.getElementById('quizNext').click();}A.render();A.closeBanner&&A.closeBanner();const ex=A.context().exam;
      AT.feedback.open('science');const off=['reproduction','performance','screenshot'].map(p=>document.querySelector(`[data-part=${p}]`).disabled);AT.feedback.close();return {done:A.bench.state().done,ex,off}})()""")
    check("after the Exam is finished the configuration, the attempt and the screenshot can be included again", r["done"] and not r["ex"] and r["off"] == [False, False, False], json.dumps(r))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test45(c):
    print("45. One snapshot: the report's readings belong to the experiment on the bench, even right after a switch; preview, JSON, CSV, clipboard and picture agree (rc.5, N-O)")
    r = c.run("""(()=>{const A=AT.app;A.begin(3,'bench',42);A.render();A.begin(8,'bench',42);/* no render: the page still shows Level 3 until the next frame */
      AT.feedback.open('instrument');document.querySelector('[data-part=reproduction]').click();const s=AT.feedback.state;s.text.what='x';document.querySelector('[data-do=preview]').click();
      const rd=AT.feedback.kept().find(x=>x.key==='readings').value;AT.feedback.close();A.render();const now=[0,1].map(i=>document.getElementById('iris'+i).getAttribute('aria-label'));return {rd,names:AT.T.irisNames[8],now}})()""")
    vals = [r["rd"].get("1", ""), r["rd"].get("2", "")]
    check("readings right after switching from Level 3 to Level 8 are Level 8's, as the page shows them once drawn", all(v.startswith(n) for v, n in zip(vals, r["names"])) and vals[0].startswith(r["now"][0].split(".")[0]), json.dumps(r)[:300])
    r = c.run("""(async()=>{const A=AT.app;A.begin(8,'bench',42);AT.expert.play(A.bench,'right',400);A.render();let clip=null;const was=navigator.clipboard.writeText;navigator.clipboard.writeText=async t=>{clip=t};
      const saved=[];const cu=URL.createObjectURL;URL.createObjectURL=b=>{saved.push(b);return cu(b)};
      AT.feedback.open('science');const s=AT.feedback.state;s.text.observed='Observed @maintainer *bold* line\\nsecond';s.text.expected='Expected';for(const p of ['reproduction','performance','screenshot'])document.querySelector(`[data-part=${p}]`).click();
      document.querySelector('[data-do=shot]').click();document.querySelector('[data-do=quicksave]').click();await new Promise(r=>setTimeout(r,50));const quick=saved.length?await saved[0].text():'';
      document.querySelector('[data-do=preview]').click();const box=document.querySelector('[data-line="reproduction.time_s"]');box.click();
      const k=AT.feedback.kept(),md=document.getElementById('fbText').value;document.querySelector('[data-do=copy]').click();await new Promise(r=>setTimeout(r,50));
      const lines=[...document.querySelectorAll('.fbLines input:checked')].map(e=>e.dataset.line);const js=AT.feedback.json(k),csv=AT.feedback.csv(k);
      const pic=k.find(x=>x.key==='picture');const url=pic.value.toDataURL('image/png');navigator.clipboard.writeText=was;URL.createObjectURL=cu;AT.feedback.close();
      return {ids:k.map(x=>x.id),lines,md,clip,js,csv,url,quickHasTime:/time_s/.test(quick),quickOk:quick.startsWith('{')}})()""")
    j = json.loads(r["js"])
    flat = [f"{g}.{k}" for g, v in j.items() if g != "schema" for k in v]
    rows = [ln.split(",")[0] + "." + ln.split(",")[1] for ln in r["csv"].lstrip("\ufeff").strip().split("\r\n")[1:]] if r["csv"] else []
    check("the ticked lines of the preview, the JSON fields and the CSV rows are the same list, in the same order", r["lines"] == r["ids"] == flat == rows, str([r["lines"][:4], flat[:4], rows[:4]]))
    check("the copied text is exactly the text shown in the preview", r["clip"] == r["md"], (r["clip"] or "")[:200])
    check("no hidden characters in the text: an @ is escaped with a visible backslash, never a zero-width space", "\u200b" not in r["md"] and "\\@maintainer" in r["md"], r["md"][:300])
    check("the picture in the JSON is the picture in the report", j["screenshot"]["picture"] == r["url"] and r["url"].startswith("data:image/png;base64,"))
    check("a line unticked in the preview is gone from the JSON, the CSV and the text", "reproduction.time_s" not in flat and "reproduction.time_s" not in rows and "Time on the bench" not in r["md"], str([x for x in rows if "time_s" in x]))
    check("'Save locally' on the form saves the same JSON the preview would (all lines, before any is unticked)", r["quickOk"] and r["quickHasTime"])
    # rc.5 took the version, difficulty, start and optics off the scientific form itself (group 36): with the
    # configuration included they must be in the report, as the bench has them.
    r = c.run("""(()=>{const A=AT.app;A.begin(8,'bench',42);A.render();const cx=A.context();AT.feedback.open('science');const s=AT.feedback.state;s.text.observed='o';s.text.expected='e';
      document.querySelector('[data-part=reproduction]').click();document.querySelector('[data-do=preview]').click();const k=AT.feedback.kept();AT.feedback.close();
      const v=id=>{const x=k.find(y=>y.id===id);return x?x.value:null};return {d:v('reproduction.difficulty'),s:v('reproduction.seed'),o:v('reproduction.optics'),a:v('about.app_version'),cx:{mode:cx.mode,seed:cx.seed,optics:cx.optics}}})()""")
    check("with the configuration included, the report has the difficulty, start, optics and version of the bench on screen",
          r["d"] == r["cx"]["mode"] == "bench" and r["s"] == 42 and r["o"] == r["cx"]["optics"] and r["o"] and r["a"] == c.run("AT.VERSION.app"), json.dumps(r)[:300])
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test46(c):
    print("46. No agreement to tick, no prompt at start, parts off by default, nothing sent, no unrelated trainee data (rc.5, P-S)")
    req0 = len(c.requests)
    own = "".join(p.read_text(encoding="utf-8") for p in (ROOT / "src" / "ui").glob("*.js"))
    check("the interface code has no consent dialog, consent record or 'I agree' text left", not re.search(r"consent|I agree|agree to", own, re.I), str(re.findall(r".{30}(?:consent|I agree|agree to).{30}", own, re.I)[:3]))
    r = c.run("""(()=>{const open=[...document.querySelectorAll('.overlay,[role=dialog]')].filter(e=>!e.hidden&&e.offsetParent!==null).map(e=>e.id);
      const T=AT.T.fb,words=JSON.stringify(T);const o={};for(const k of AT.feedback.KINDS.concat(['questionnaire'])){AT.feedback.open(k);o[k]={inc:Object.assign({},AT.feedback.state.included),boxes:document.querySelectorAll('#feedback input[type=checkbox]').length,head:[...document.querySelectorAll('#feedback h3')].map(h=>h.textContent),stays:document.getElementById('fbBody').textContent.includes(T.stays),
        buttons:[...document.querySelectorAll('#feedback .fbButtons button')].map(b=>b.textContent)};AT.feedback.close()}
      return {open,agree:/agree|consent/i.test(words),o,cats:AT.feedback.KINDS.map(k=>T.cats[k][0]),quiz:T.q.note}})()""")
    check("on opening OpticEZ no dialog is shown", not r["open"], str(r["open"]))
    check("the feedback words have no consent or agreement", not r["agree"])
    bad = [k for k, v in r["o"].items() if not (v["inc"] == {"written": True, "reproduction": False, "performance": False, "screenshot": False} and v["boxes"] == 4
                                                and "What to include in your report" in v["head"] and v["stays"] and v["buttons"][1:] == ["Preview report", "Save locally", "Copy"])]
    check("every kind and the questionnaire: 'What to include in your report', four choices with only the written feedback on, "
          "'Your report stays on your computer until you choose to share it.', and Preview report, Save locally, Copy", not bad, json.dumps({k: r["o"][k] for k in bad[:2]})[:400])
    check("the eight kinds of report asked for", r["cats"] == ["Scientific or physics error", "Incorrect instrument behavior", "Software bug", "Usability problem", "Educational difficulty",
                                                              "Visual or accessibility issue", "Feature suggestion", "General feedback"], str(r["cats"]))
    check("the questionnaire is optional and says it does not measure learning", "Your impressions help improve OpticEZ. This questionnaire does not measure learning outcomes." in r["quiz"], r["quiz"])
    # Unrelated data on the computer: results of other levels, a trainee name, an instructor record.
    r = c.run("""(()=>{localStorage.setItem('opticez.name','Zelda Quist');localStorage.setItem('alignmentTrainer.results',JSON.stringify([{name:'Other Person',level:3,score:777}]));localStorage.setItem('opticez.instructor','Instructor Record 4242');
      const A=AT.app;A.begin(8,'bench',42);AT.expert.play(A.bench,'right',400);for(let i=0;i<400&&!A.bench.state().done;i++)A.bench.tick();A.render();A.closeBanner();
      AT.feedback.open('general');AT.feedback.state.text.what='plain words';for(const p of ['reproduction','performance','screenshot'])document.querySelector(`[data-part=${p}]`).click();document.querySelector('[data-do=shot]').click();
      document.querySelector('[data-do=preview]').click();const k=AT.feedback.kept();const t=AT.feedback.json(k)+AT.feedback.csv(k)+document.getElementById('fbText').value;AT.feedback.close();localStorage.clear();return t})()""")
    r = re.sub(r"data:image/png;base64,[A-Za-z0-9+/=]+", "", r)  # the picture's own bytes are not text
    check("a full report (all parts) holds no trainee name, other person's result or instructor record from this computer", not re.search(r"Zelda|Quist|Other Person|777|Instructor Record|4242", r), str(re.findall(r"Zelda|Other Person|777|4242", r)[:3]))
    privacy = c.run("AT.T.fb.privacy")
    check("the feedback window carries the privacy statement asked for",
          privacy == "OpticEZ does not automatically add your name, unrelated results, instructor records or device identifiers to a feedback report. Information you type or include in an image may contain personal details. Review your report before sharing it.")
    check("no network request during all of this", len(c.requests) == req0, ", ".join(c.requests[req0:req0 + 3]))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


SIZES = [(1366, 768, False), (1536, 864, False), (1920, 1080, False), (2560, 1440, False), (768, 1024, True), (390, 844, True), (360, 800, True)]
LAYOUT = r"""(()=>{const A=AT.app,o=[];for(let lv=1;lv<=13;lv++){A.begin(lv,'bench',42);A.render();
  const sx=document.documentElement.scrollWidth-innerWidth;const box=s=>{const e=document.querySelector(s);if(!e||e.offsetParent===null)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]};
  const bs=['#benchPanel','#knobPanel','#side'].map(box).filter(Boolean),over=[];for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i],b=bs[j];const w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]);if(w>2&&h>2)over.push([i,j])}
  const clipped=[...document.querySelectorAll('#side canvas,#knobs .knob,#note')].filter(e=>e.offsetParent).filter(e=>{const r=e.getBoundingClientRect();return r.width<10||r.right>innerWidth+1||r.left<-1}).length;
  const svg=document.getElementById('benchView');A.setView('top');A.render();const ctm=svg.getScreenCTM();let small=99;if(ctm&&svg.getBoundingClientRect().width>0)for(const t of svg.querySelectorAll('text')){if(!t.textContent.trim())continue;small=Math.min(small,parseFloat(getComputedStyle(t).fontSize)*ctm.a)}
  const sb=document.getElementById('stageBox').getBoundingClientRect(),sv=svg.getBoundingClientRect(),empty=sb.height-sv.height;
  const tiny=new Set();for(const e of document.querySelectorAll('body *')){if(!e.offsetParent)continue;if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;if(e.closest('svg'))continue;const f=parseFloat(getComputedStyle(e).fontSize);if(f<12)tiny.add(e.tagName+'#'+e.id+' '+f)}
  const canv=[...document.querySelectorAll('canvas')].filter(e=>e.offsetParent&&e.id!=='view3d').filter(e=>Math.abs(e.width-Math.round(e.clientWidth*Math.min(2,devicePixelRatio)))>1).map(e=>e.id);
  A.setView(A.view?'3d':'top');o.push({lv,sx,over,clipped,small:+small.toFixed(2),empty:Math.round(empty),tiny:[...tiny],canv})}return o})()"""


def test47(c):
    print("47. Text size counted as rendered (SVG, canvas, device pixels), layouts of all 13 levels at seven screen sizes, an emulated 200% zoom (rc.5, T and V)")
    bad, worst = [], {}
    for w, h, mobile in SIZES + [(683, 384, False)]:
        dpr = 2 if (w, h) == (683, 384) else 1
        c.call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=dpr, mobile=mobile); time.sleep(0.4)
        # The 30 s trace is redrawn, at the new size, by the page's own 100 ms update, not by render(). Under software
        # WebGL that update can come later than 0.4 s after a resize, so wait (at most 3 s) until the page has had it;
        # the size each canvas must have is unchanged, and LAYOUT still judges every canvas.
        for _ in range(30):
            if c.run("(()=>{const e=document.getElementById('trace');return !e.offsetParent||e.width===Math.round(e.clientWidth*Math.min(2,devicePixelRatio))})()"):
                break
            time.sleep(0.1)
        for x in c.run(LAYOUT):
            worst[f"{w}x{h}"] = min(worst.get(f"{w}x{h}", 99), x["small"])
            if x["sx"] > 0 or x["over"] or x["clipped"] or x["small"] < 12 or x["tiny"] or x["canv"]:
                bad.append(f"{w}x{h} L{x['lv']}: {json.dumps({k: v for k, v in x.items() if k != 'lv' and v})[:160]}")
            if w < 1181 and x["empty"] > 40:
                bad.append(f"{w}x{h} L{x['lv']}: {x['empty']} px of empty band around the diagram")
    c.size(1366, 650)
    check("1366x768, 1536x864, 1920x1080, 2560x1440, tablet 768x1024, phones 390x844 and 360x800, and 683x384 at device pixel ratio 2 (what 200% zoom of 1366x768 gives; an emulation, "
          "not the browser's zoom command): all 13 levels without sideways scrolling, overlapping panels or cut instruments; no text below 12 rendered px, the diagram's SVG text "
          "counted with its scale; canvases drawn at their own pixel size", not bad, "; ".join(bad[:5]))
    check(f"smallest rendered diagram text per screen: {json.dumps(worst)}", min(worst.values()) >= 12, json.dumps(worst))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def key(c, k, code, vk, shift=False, text=None):
    mods = 8 if shift else 0
    c.call("Input.dispatchKeyEvent", type="rawKeyDown", key=k, code=code, windowsVirtualKeyCode=vk, modifiers=mods)
    if text:
        c.call("Input.dispatchKeyEvent", type="char", key=k, text=text, modifiers=mods)
    c.call("Input.dispatchKeyEvent", type="keyUp", key=k, code=code, windowsVirtualKeyCode=vk, modifiers=mods)


def test48(c):
    print("48. The keyboard, with real key presses: Tab and Shift+Tab, Enter, Space, Escape, arrows, focus kept in a window and given back (rc.5, U)")
    c.run("(()=>{AT.app.begin(1,'bench',42);AT.app.render();document.activeElement&&document.activeElement.blur();return 1})()")
    seen = []
    for _ in range(90):  # enough to go round the whole page once, whatever the start point
        key(c, "Tab", "Tab", 9); seen.append(c.run("(e=>e.id||e.dataset.knob||e.getAttribute('aria-label')||e.textContent.trim().slice(0,20)||e.tagName)(document.activeElement)"))
    need = ["feedbackBtn", "aboutBtn", "expBtn", "hint", "fullBtn", "enlargeBtn"]
    check("Tab reaches the header, the bench, the knobs and the instruments' controls", len(set(seen)) > 25 and all(n in seen for n in need), str([n for n in need if n not in seen]) + " " + str(sorted(set(seen))[:40]))
    c.run("document.getElementById('feedbackBtn').focus()")
    key(c, "Enter", "Enter", 13, text="\r")
    op = c.run("!document.getElementById('feedback').hidden")
    inside = []
    for _ in range(25):
        key(c, "Tab", "Tab", 9); inside.append(c.run("!!document.activeElement.closest('#feedback')"))
    for _ in range(8):
        key(c, "Tab", "Tab", 9, shift=True); inside.append(c.run("!!document.activeElement.closest('#feedback')"))
    check("Enter on Feedback opens the window; Tab and Shift+Tab stay inside it", op and all(inside), str(inside))
    c.run("document.querySelector('#feedback [data-kind=general]').focus()")
    key(c, "Enter", "Enter", 13, text="\r")
    form = c.run("!!document.getElementById('fb_what')")
    c.run("document.querySelector('[data-part=reproduction]').focus()")
    key(c, " ", "Space", 32, text=" ")
    ticked = c.run("AT.feedback.state.included.reproduction")
    c.run("document.getElementById('fb_what').focus()")
    for ch in "b1r":
        key(c, ch, "Key" + ch.upper() if ch.isalpha() else "Digit1", ord(ch.upper()), text=ch)
    typed = c.run("[document.getElementById('fb_what').value,AT.app.bench.state().blocked]")
    key(c, "Escape", "Escape", 27)
    back = c.run("[document.getElementById('feedback').hidden,document.activeElement.id]")
    check("Enter picks a kind, Space ticks a choice, typed letters go into the text and never act on the bench, Escape closes and gives the focus back",
          form and ticked and typed == ["b1r", False] and back == [True, "feedbackBtn"], str([form, ticked, typed, back]))
    r = c.run("(()=>{AT.app.begin(1,'bench',42);AT.app.render();document.activeElement.blur();return AT.app.bench.state().moves})()")
    key(c, "ArrowRight", "ArrowRight", 39); time.sleep(0.2)
    r2 = c.run("AT.app.bench.state().moves")
    check("an arrow key on the bench turns the selected knob", r2 > r, f"{r} -> {r2}")
    for k, code, vk in (("p", "KeyP", 80),):
        key(c, k, code, vk, text=k)
    prog = c.run("!document.getElementById('progress').hidden")
    key(c, "Escape", "Escape", 27)
    check("P opens Progress and Escape closes it", prog and c.run("document.getElementById('progress').hidden"))
    check("every instrument picture, knob and button has an accessible name", c.run("""(()=>{AT.app.begin(12,'bench',42);AT.app.render();const no=[...document.querySelectorAll('button,canvas,select,input')].filter(e=>e.offsetParent).filter(e=>!(e.getAttribute('aria-label')||e.textContent.trim()||e.title||(e.labels&&e.labels.length))).map(e=>e.id||e.className);return no.length===0})()"""))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def reopen(c):
    c.open(PAGE); time.sleep(1.2)
    c.run((ROOT / "tests" / "expert.js").read_text(encoding="utf-8")); c.run(HELP)


def test49(c):
    print("49. Reduced motion, and the page with WebGL turned off (rc.5, W-X)")
    c.call("Emulation.setEmulatedMedia", features=[{"name": "prefers-reduced-motion", "value": "reduce"}])
    reopen(c)
    r = c.run("""(async()=>{const A=AT.app;A.begin(5,'bench',42);AT.expert.play(A.bench,'right',400);A.render();const h=()=>{const e=document.getElementById('iris0');return e.toDataURL()};const a=h();await new Promise(r=>setTimeout(r,700));A.render();const b=h();
      const tr=getComputedStyle(document.querySelector('button')).transitionDuration;return {same:a===b,tr,damp:A.view?A.view.controls.enableDamping:false}})()""")
    check("reduced motion: the galvo picture stands still, no transitions, no camera damping in 3D", r["same"] and r["tr"] in ("0s", "") and r["damp"] is False, json.dumps(r))
    c.call("Emulation.setEmulatedMedia", features=[])
    reopen(c)
    # WebGL off: a second browser started with WebGL and 3D turned off.
    import chrome as chrome_mod
    P = chrome_mod.subprocess.Popen
    chrome_mod.subprocess.Popen = lambda args, **k: P(args[:-1] + ["--disable-webgl", "--disable-3d-apis"] + args[-1:], **k)
    try:
        b = chrome_mod.Chrome(1366, 768)
    finally:
        chrome_mod.subprocess.Popen = P
    try:
        reopen(b)
        r = b.run("""(()=>{const A=AT.app,o={view:!!A.view,gl:!!document.createElement('canvas').getContext('webgl')};const n=document.getElementById('no3dNote');o.note=n&&!n.hidden&&n.offsetParent!==null?n.textContent:'';
          o.levels=[];for(let lv=1;lv<=13;lv++){A.begin(lv,'bench',42);AT.expert.play(A.bench,'right',3);A.render();const s=document.getElementById('benchView'),r=s.getBoundingClientRect(),ctm=s.getScreenCTM();let small=99;for(const t of s.querySelectorAll('text'))if(t.textContent.trim())small=Math.min(small,parseFloat(getComputedStyle(t).fontSize)*ctm.a);
            o.levels.push([lv,Math.round(r.height),+small.toFixed(1),[0,1].map(i=>document.getElementById('iris'+i)).filter(e=>e.offsetParent).every(e=>(e.getAttribute('aria-label')||'').length>5)])}return o})()""")
        r["errors"] = b.errors[:3]
    finally:
        b.close()
    bad = [x for x in r["levels"] if not (x[1] > 150 and x[2] >= 12 and x[3])]
    check("WebGL turned off: no 3D view, a visible note says why, the diagram shows every level at a readable size and the instruments still work",
          not r["view"] and not r["gl"] and "WebGL" in r["note"] and not bad and not r["errors"], json.dumps({"bad": bad, "errors": r["errors"], "note": r["note"], "view": r["view"]}))
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test50(c):
    print("50. Performance record, packages, portable tools and the unchanged engine (rc.5, Y and the package checks)")
    build_sha = hashlib.sha256((ROOT / "dist" / "AlignmentTrainer.html").read_bytes()).hexdigest()
    # rc.6: the records of the version under test (rc6_performance_*.json for rc.6), not only rc.5's.
    tag = VERSION.split("-")[-1].replace(".", "")
    perf = sorted((ROOT / "docs" / "performance").glob(f"{tag}_performance_*.json")) if (ROOT / "docs" / "performance").is_dir() else []
    ok, why = bool(perf), f"no {tag} performance record in docs/performance"
    for p in perf:
        d = json.loads(p.read_text(encoding="utf-8"))
        runs = d.get("runs", {})
        need = all(all(k in v for k in ("n", "median", "p95", "max")) for r in runs.values() for v in r.get("timings", {}).values())
        if d.get("html_sha256") != build_sha or not runs or not need or not d.get("browser") or "gpu" not in d or not d.get("os"):
            ok, why = False, f"{p.name}: sha {str(d.get('html_sha256'))[:12]} against {build_sha[:12]}, {len(runs)} runs, fields complete: {need}"
    check("performance records exist for the tested build (its SHA-256), each timing with n, median, p95 and max, and the browser, GPU and OS named", ok, why)
    tool = (ROOT / "tools" / "measure_performance.py")
    t = tool.read_text(encoding="utf-8") if tool.exists() else ""
    check("the performance tool takes its paths from its own place or its arguments and sets level and quality before it times", t and "OpticEZ_rc4" not in t and "__file__" in t and -1 < t.find("AT.view3dOptions={{quality") < t.find("TIMED section begins"), tool.name)
    mk = (ROOT / "tools" / "make_packages.py").read_text(encoding="utf-8")
    for f in ("KNOWN_LIMITATIONS.md", "tests/groups_rc5.py", "tools/measure_performance.py", "tools/engine_compare.py", "tools/verify_release.py"):
        check(f"the public package lists {f}, and it exists", f'"{f}"' in mk and (ROOT / f).exists())
    for p in ("tools/engine_compare.py", "tools/verify_release.py", "tools/measure_performance.py", "tools/review_checks.py"):
        s = (ROOT / p).read_text(encoding="utf-8") if (ROOT / p).exists() else ""
        check(f"{p}: no developer path and no Node.js needed", s and not re.search(r"[A-Za-z]:[\\/]|/Users/|OpticEZ_rc\d|\bnode\b", s), p)
    # The engine: the same files as rc.4 but for the version text.
    ref = {}
    for line in (ROOT / "tests" / "reference" / "engine_rc4_sha256.txt").read_text(encoding="utf-8").splitlines():
        if line.strip():
            h, name = line.split(None, 1); ref[name.strip()] = h
    diff = []
    for f in sorted((ROOT / "src" / "engine").glob("*.js")):
        data = f.read_bytes()
        if f.name == "config.js":
            data = data.replace(f"app: '{VERSION}'".encode(), b"app: '1.0.0-rc.4'")
        if hashlib.sha256(data).hexdigest() != ref.get(f.name):
            diff.append(f.name)
    check(f"engine: all {len(ref)} files byte for byte as in rc.4, apart from the version text in config.js", not diff and len(ref) == len(list((ROOT / "src" / "engine").glob("*.js"))), str(diff))
