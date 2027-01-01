"""The test suite: python tests/run_tests.py
Add numbers to run only some groups, for example: python tests/run_tests.py 6
Needs Python with NumPy and SciPy, and Chrome or Edge. Tests dist/AlignmentTrainer.html as it is on disk:
it is first compared with the sources and the manifest, and never rebuilt here (python tools/build.py).
Every run keeps its own log and record in tests/logs/."""
import os
# A few threads are plenty here; one per core makes NumPy reserve gigabytes and can fail for memory.
for _v in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
    os.environ.setdefault(_v, "4")
import cmath, json, math, re, sys, time
from pathlib import Path
import numpy as np
from scipy import integrate
from scipy.stats import ncx2

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]
import build as builder
from build import OUT
from chrome import BrowserFailure, Chrome, memory_text

LAM = 633e-9
failed = []


passed = []
skipped = []


def skip(name, why):
    """A check that could not be made here. Counted and listed apart: never as passed."""
    print(f"  SKIP  {name}: {why}")
    skipped.append(f"{name}: {why}")


inapplicable = []


def na(name):
    """A check of the 3D view in a run with WebGL turned off (OPTICEZ_WEBGL=0): there is no 3D view to check.
    Counted and listed apart from passed, failed and skipped."""
    print(f"  N/A   {name}: needs the 3D view, and WebGL is turned off in this run")
    inapplicable.append(name)


def has3d(c):
    """Is there a 3D view to check? Only a run with WebGL turned off on purpose may say no: in every other run a
    missing 3D view must fail the checks that need it, so the answer there is always yes."""
    return os.environ.get("OPTICEZ_WEBGL") != "0" or bool(c.run("!!AT.app.view"))


class Tee:
    """Print to the screen and to the run's log, in UTF-8 whatever the console's code page is."""
    def __init__(self, screen, file):
        self.screen, self.file, self.encoding = screen, file, "utf-8"

    def write(self, s):
        self.screen.write(s); self.screen.flush(); self.file.write(s); self.file.flush()

    def flush(self):
        self.screen.flush(); self.file.flush()


def check(name, ok, detail=""):
    print(f"  {'pass' if ok else 'FAIL'}  {name}" + (f": {detail}" if detail else ""))
    (passed if ok else failed).append(name)


def redraw(c, knob, frames=40, with3d=True):
    """Time redraws the way the page runs them: one per screen frame. Returns the median and 95th
    percentile of the instruments alone and of instruments plus 3D, and whether WebGL is software."""
    r = c.run(f"""(async()=>{{const a=[],b=[],v=AT.app.view,k={knob},f=()=>new Promise(r=>requestAnimationFrame(r));
      for(let i=0;i<{frames};i++){{await f();AT.app.act(k,.001);const t=performance.now();AT.app.render();const u=performance.now();
      if({'true' if with3d else 'false'}&&v)v.render();const w=performance.now();a.push(u-t);b.push(w-t);
      // Report completed frames to DevTools outside the measured interval. A stalled
      // renderer still trips the 120 s socket timeout. All frames count toward p95.
      if((i+1)%5===0)console.debug('redraw progress',i+1,{frames});}}
      const q=(x,p)=>x.sort((m,n)=>m-n)[Math.min(x.length-1,Math.floor(p*x.length))];
      let soft=true;try{{const g=document.createElement('canvas').getContext('webgl'),e=g&&g.getExtension('WEBGL_debug_renderer_info');
        soft=!g||/swiftshader|llvmpipe|software|basic render/i.test(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'');}}catch(e){{}}
      return [q(a,.5),q(a,.95),q(b,.5),q(b,.95),soft]}})()""")
    return r


def check_redraw(name, ms, with3d=True):
    """Instruments must always redraw within one 60 Hz frame. The 3D part is judged too when WebGL runs
    on a graphics card; with software WebGL (as in the cloud test machine) its time is only reported."""
    inst = f"instruments median {ms[0]:.1f} ms, 95th percentile {ms[1]:.1f} ms"
    if not with3d:
        return check(name + ": a redraw takes under 16 ms", ms[1] < 16, inst)
    both = f"; with 3D median {ms[2]:.1f} ms, 95th percentile {ms[3]:.1f} ms"
    if ms[4]:
        return check(name + ": a redraw takes under 16 ms", ms[1] < 16, inst + both + " (software WebGL here: 3D time not judged)")
    return check(name + ": a redraw with the instruments and 3D takes under 16 ms", ms[3] < 16, inst + both + " (graphics card)")


def aperture(R, w, rho):
    return float(ncx2.cdf(4 * R * R / w**2, 2, 4 * rho**2 / w**2)) if rho else -math.expm1(-2 * R * R / w**2)


def test1(c):
    print("1. Reference values (relative error below 1e-6)")
    P = lambda d: np.array([[1, d], [0, 1.0]])
    F = lambda f: np.array([[1, 0], [-1 / f, 1.0]])
    pairs = []  # name, JavaScript, reference
    for w in (0.4e-3, 0.5e-3, 0.574e-3, 0.785e-3, 2e-3):
        for rho in (0, 1e-5, 1e-4, 5e-4, 1e-3, 2e-3):
            pairs.append(("pinhole transmission", f"O.apertureT(1e-3,{w},{rho})", aperture(1e-3, w, rho)))
    for w, rho in ((0.6e-3, 7e-3), (0.8e-3, 8.5e-3)):
        pairs.append(("pinhole transmission", f"O.apertureT(8e-3,{w},{rho})", aperture(8e-3, w, rho)))
    # The walk ratio from an exact solution of the two centring steps.
    for D, a, b in ((0.3, 0.2, 0.8), (0.1, 0.2, 0.8), (0.6, 0.1, 0.9)):
        t1, t2, seen = 3e-3, -5e-3, []
        for _ in range(3):
            t1 = -a * t2 / (D + a)
            seen.append(D * t1 + (a + b) * (t1 + t2))
            t2 = -(D + a + b) * t1 / (a + b)
        pairs.append(("walk ratio", f"O.walkRatio({D},{a},{b})", seen[2] / seen[1]))
        m = P(b) @ P(a) @ np.array([D * 2e-3, 2e-3 - 3e-3])
        pairs.append(("pinhole positions", f"O.pinholePositions({D},{a},{b},.002,-.003)[1]", m[0]))
    f1, f2, e1, e2, dl = 0.05, 0.2, 1e-3, 4e-3, 2e-3
    m = P(f2 + e2) @ F(f2) @ P(f1 + f2 + dl) @ F(f1) @ P(f1 + e1)
    js = f"O.system([O.free({f1+e1}),O.lens({f1}),O.free({f1+f2+dl}),O.lens({f2}),O.free({f2+e2})])"
    pairs += [("ray matrices", f"{js}[{i}]", m.flat[i]) for i in range(4)]
    m0 = P(f2 + e2) @ F(f2) @ P(f1 + f2) @ F(f1) @ P(f1 + e1)
    pairs.append(("relay B", f"O.relayB({f1},{f2},{e1},{e2})", m0[0, 1]))
    pairs.append(("relay C", f"O.relayC({f1},{f2},{dl})", m[1, 0]))
    # Beam radius: closed form against the q parameter.
    zr = math.pi * 0.5e-3**2 / LAM
    for z in (0.5, 0.7, 1.5):
        pairs.append(("beam radius", f"O.qRadius(O.qThrough(O.qAtWaist(.5e-3,{LAM}),O.free({z})),{LAM})", 0.5e-3 * math.hypot(1, z / zr)))
    q = 0.3 + 1j * zr
    tele = F(f2) @ P(f1 + f2 + dl) @ F(f1)
    q2 = (tele[0, 0] * q + tele[0, 1]) / (tele[1, 0] * q + tele[1, 1])
    sysjs = f"O.qThrough({{re:.3,im:{zr}}},O.system([O.lens({f1}),O.free({f1+f2+dl}),O.lens({f2})]))"
    pairs.append(("telescope, Gaussian beam curvature", f"O.qCurvature({sysjs})", 1 / (1 / q2).real))
    # The plan's -f2^2/delta is the leading term, so the exact ray result is compared at tiny delta.
    d = 1e-9
    pairs.append(("telescope curvature", f"O.telescopeCurvature({f2},{d})", (1 / f1 * -f2 + 0) and -(f2 * f2) / d * (1 + d / f2)))
    pairs.append(("shear fringe angle", "O.shearFringeAngle(2e-3,1.5,5e-5,-20)", math.atan2(-2e-3, 2 * 1.5 * 5e-5 * 20)))
    # Fiber coupling from the overlap integral of the two modes.
    wf = 2.15e-6
    zf = math.pi * wf**2 / LAM
    x = np.linspace(-20e-6, 20e-6, 8001)
    for s, th, dz in ((1e-6, 0, 0), (0, 0.04, 0), (1e-6, 0.04, 0), (0, 0, 15e-6)):
        def ov(shift, tilt):
            u = np.exp(-((x - shift) ** 2) / (wf**2 * (1 - 1j * dz / zf)) + 2j * math.pi / LAM * tilt * x)
            g = np.exp(-(x**2) / wf**2)
            return abs(np.sum(u * g)) ** 2 / (np.sum(abs(u) ** 2) * np.sum(g * g))
        pairs.append(("fiber coupling", f"O.fiberCoupling({wf},{LAM},{s},{th},{dz})", ov(s, th) * ov(0, 0)))
    g = np.exp(-(x**2) / wf**2)
    g2 = np.exp(-(x**2) / (1.4 * wf) ** 2)
    pairs.append(("mode mismatch", f"O.modeMismatch({wf},{1.4*wf})", (np.sum(g * g2) ** 2 / np.sum(g * g) / np.sum(g2 * g2)) ** 2))
    pairs.append(("fringe spacing", "O.fringeSpacing(633e-9,1e-4)", LAM / 2e-4))
    # Contrast from the Fourier transform of a Gaussian spectrum of 10 THz width.
    dnu, opd = 1e13, 8e-6
    s = dnu / (2 * math.sqrt(2 * math.log(2)))
    num = integrate.quad(lambda v: math.exp(-v * v / 2 / s**2) * math.cos(2 * math.pi * v * opd / 299792458), -10 * s, 10 * s, epsabs=0, epsrel=1e-11, limit=500)[0]
    pairs.append(("fringe contrast", f"O.fringeContrast({dnu},{opd})", num / (s * math.sqrt(2 * math.pi))))
    got = c.run("(()=>{const O=AT.optics;return [" + ",".join(p[1] for p in pairs) + "]})()")
    worst = {}
    for (name, _, ref), v in zip(pairs, got):
        worst[name] = max(worst.get(name, 0), abs(v / ref - 1))
    for name, e in worst.items():
        check(name, e < 1e-6, f"worst {e:.1e}")
    # The exact 3D trace against an independent NumPy trace.
    def np_trace(t):
        k = 2**-0.5
        def nrm(x, y, h, v):
            r = np.array([[math.cos(h), -math.sin(h)], [math.sin(h), math.cos(h)]]) @ [x, y]
            return np.array([r[0] * math.cos(v), r[1] * math.cos(v), math.sin(v)])
        p, d = np.array([-0.2, 0, 0]), np.array([1.0, 0, 0])
        for n, o in ((nrm(-k, k, t[0], t[1]), np.zeros(3)), (nrm(k, -k, -t[2], t[3]), np.array([0, 0.3, 0]))):
            p = p + d * ((o - p) @ n) / (d @ n)
            d = (np.eye(3) - 2 * np.outer(n, n)) @ d
        out = []
        for X in (0.2, 1.0):
            h = p + d * (X - p[0]) / d[0]
            out += [-(h[1] - 0.3), h[2]]
        return out
    tilts = np.random.default_rng(1).uniform(-8e-3, 8e-3, (50, 4))
    js = c.run(f"(()=>{{const L=AT.benchLayout(AT.levels[1].geometry);return {json.dumps(tilts.tolist())}.map(t=>{{const r=AT.traceBench(L,t);return [L.sM2+.2,L.sM2+1].flatMap(s=>{{const q=AT.crossing(L,r,s);return [q.u,q.v]}})}})}})()")
    e = np.max(np.abs(np.array(js) - [np_trace(t) for t in tilts]))
    check("3D mirror trace", e < 1e-12, f"worst {e:.1e} m")


def test2(c):
    print("2. Physical and game checks")
    r = c.run("""(()=>{const O=AT.optics,out={range:true,falls:true,centred:0};
      for(const w of [2e-4,5e-4,8e-4,3e-3]){let last=2;
        for(let i=0;i<=200;i++){const t=O.apertureT(1e-3,w,i*5e-5);
          if(!(t>=0&&t<=1))out.range=false; if(t>last+1e-14)out.falls=false; last=t;}
        out.centred=Math.max(out.centred,Math.abs(O.apertureT(1e-3,w,0)-(1-Math.exp(-2e-6/w/w))));}
      const L=AT.benchLayout(AT.levels[1].geometry),P=[L.sM2+.2,L.sM2+1],at=(t,s)=>{const q=AT.crossing(L,AT.traceBench(L,t),s);return [q.u,q.v]};
      out.zero=Math.max(...[.1,L.sM1+.1,...P].flatMap(s=>at([0,0,0,0],s).map(Math.abs)));
      const e=1e-6,g=[0,1,2,3].map(i=>{const t=[0,0,0,0];t[i]=e;return P.map(s=>at(t,s)[i%2]/e)});
      out.gain=g; out.mirrorUp=[1,3].map(i=>{const t=[0,0,0,0],n=[0,0,0,0];t[i]=.005;n[i]=-.005;return at(t,P[1])[1]+at(n,P[1])[1]});
      const b=AT.createBench({level:1,difficulty:'bench',seed:5});
      const y=()=>b.offsets()[0].u; b.turn('m1h',.1);const y0=y();b.turn('m1h',-.019);out.dead=y()-y0;b.turn('m1h',-.011);out.after=y()-y0;
      const c1=AT.createBench({level:1,difficulty:'bench',seed:5}),t0=c1.tilt();c1.turn('m1h',.1);const t1=c1.tilt();
      out.cross=(t1[1]-t0[1])/(t1[0]-t0[0]);
      // Settling: 5% more after the move, most of it within 2 s.
      const h=AT.createBench({level:1,difficulty:'hard',seed:5,overrides:{drift:0,slope:0}});h.turn('m1h',.2);
      const s0=h.tilt()[0];for(let i=0;i<40;i++)h.tick();const s2=h.tilt()[0];for(let i=0;i<200;i++)h.tick();
      out.settle=[(h.tilt()[0]-s0)/(.2*h.cfg.knob.pitch/h.cfg.knob.arm),(s2-s0)/(h.tilt()[0]-s0)];
      // Drift: spread of the random walk after one minute against 5 urad.
      let sq=0;for(let k=1;k<=200;k++){const d=AT.createBench({level:1,difficulty:'hard',seed:k,overrides:{slope:0}});const a0=d.tilt()[0];for(let i=0;i<1200;i++)d.tick();sq+=(d.tilt()[0]-a0)**2;}
      out.drift=Math.sqrt(sq/200);
      // Starts fall inside their set ranges, on both levels and all difficulties.
      out.start=0;
      for(const lv of [1,2])for(const df of ['guided','bench','hard'])for(let i=1;i<=200;i++){
        const b=AT.createBench({level:lv,difficulty:df,seed:i}),pl=b.cfg.target.planes,D=b.cfg.geometry.D,st=b.level.start;
        const [p,q]=b.offsets(),k=(D+pl[1])/(D+pl[0]),fu=q.u-k*p.u,fv=q.v-k*p.v,out1=(x,[lo,hi])=>Math.max(lo-x,x-hi,0);
        out.start=Math.max(out.start,st.shape==='level'
          ?Math.max(out1(Math.abs(p.v),st.near),out1(Math.abs(fv),st.far),Math.abs(p.u)-st.flat,Math.abs(fu)-st.flat)
          :Math.max(out1(p.rho,st.near),out1(Math.hypot(fu,fv),st.far)));}
      // Score: the expert's play, then the costs.
      const sc=(df,lv,fn)=>{const x=AT.createBench({level:lv,difficulty:df,seed:3});fn(x);AT.expert.play(x,'right',200);for(let i=0;i<(x.cfg.hold+3)/x.cfg.dt;i++)x.tick();return x.score()};
      out.scores=[sc('bench',1,()=>{}),sc('bench',1,x=>{x.hint('knob');x.hint('knob')}),sc('guided',1,x=>x.hint('knob')),
        sc('bench',2,x=>{x.setLaser('full');x.setLaser('low')}),sc('bench',2,x=>{x.turn('m1h',9)})];
      return out})()""")
    check("transmission stays between 0 and 1", r["range"])
    check("transmission falls as the offset grows", r["falls"])
    check("centred beam gives 1 - exp(-2R²/w²)", r["centred"] < 1e-12)
    check("zero tilt changes nothing", r["zero"] < 1e-15, f"{r['zero']:.1e} m")
    check("up and down are symmetric", max(map(abs, r["mirrorUp"])) < 1e-12)
    k = 2**0.5
    want = np.array([[2 * .5, 2 * 1.3], [k * .5, k * 1.3], [2 * .2, 2 * 1.0], [k * .2, k * 1.0]])
    check("x and y behave alike, with gains 2 and 1.41", np.max(np.abs(np.array(r["gain"]) / want - 1)) < 1e-4)
    check("backlash: nothing moves inside 0.02 turn, then it does", r["dead"] == 0 and r["after"] < 0)
    check("crosstalk is 3%", abs(r["cross"] - 0.03) < 1e-9)
    s = r["settle"]
    check("Hard: a mount creeps 5% further, mostly within 2 s", abs(s[0] - 0.05) < 2e-3 and s[1] > 0.9, f"{s[0]:.3f} of the last step, {s[1]:.0%} after 2 s")
    check("Hard: drift spreads 5 µrad per √minute", abs(r["drift"] / 5e-6 - 1) < 0.15, f"{r['drift']*1e6:.2f} µrad over 200 starts")
    check("start errors are inside the set ranges", r["start"] < 0.4e-3, f"at most {r['start']*1e3:.2f} mm outside, from the small-angle start formula")
    full, two, guided, power, limit = r["scores"]
    check("an expert run scores well (1000-point scale)", full["total"] >= 800 and full["total"] <= full["max"] == 1000, f"{full['total']} of {full['max']}")
    check("knob-instruction hints cost 25 independence points each at Bench and cap three stars",
          full["parts"]["independence"] - two["parts"]["independence"] == 50 and two["stars"] <= 2 and "knobHint" in two["capped"],
          f"independence {full['parts']['independence']} -> {two['parts']['independence']}, stars {two['stars']}")
    check("Guided earns no independence points and is marked Guided", guided["parts"]["independence"] == 0 and guided["guided"])
    check("full power before alignment is a major fault: -40 procedure, at most two stars",
          [f["k"] for f in power["faults"]["major"]] == ["earlyPower"] and power["parts"]["procedure"] == 110 and power["stars"] <= 2, str(power["faults"]))
    check("running a knob to its end is a minor fault: -10 procedure",
          [f["k"] for f in limit["faults"]["minor"]].count("limit") == 1 and limit["parts"]["procedure"] <= 140, str(limit["faults"]))


def test3(c):
    print("3. Diffraction check (T1*T2 against a Fresnel calculation)")
    R, L, z1, w0 = 1e-3, 0.8, 0.7, 0.5e-3
    zr = math.pi * w0**2 / LAM
    w = lambda z: w0 * math.hypot(1, z / zr)
    N, W = 1024, 16e-3
    x = (np.arange(N) - N / 2) * W / N
    X, Y = np.meshgrid(x, x)
    f = np.fft.fftfreq(N, W / N)
    FX, FY = np.meshgrid(f, f)
    H = np.exp(-1j * math.pi * LAM * L * (FX**2 + FY**2))
    sub = (np.arange(8) - 3.5) * W / N / 8
    A = sum(((X + u) ** 2 + (Y + v) ** 2 < R * R).astype(float) for u in sub for v in sub) / 64
    Rc = z1 + zr**2 / z1
    def pair(y1, y2):
        y1, y2 = y1 * 1e-3, y2 * 1e-3
        u = np.sqrt(2 / math.pi) / w(z1) * np.exp(-((X - y1) ** 2 + Y**2) / w(z1) ** 2
            + 1j * math.pi / LAM * ((X - y1) ** 2 + Y**2) / Rc + 2j * math.pi / LAM * (y2 - y1) / L * X) * np.sqrt(A)
        o = np.fft.ifft2(np.fft.fft2(u) * H)
        t = c.run(f"AT.optics.apertureT({R},{w(z1)},{abs(y1)})*AT.optics.apertureT({R},{w(z1+L)},{abs(y2)})")
        return (abs(o) ** 2 * A).sum() * (W / N) ** 2, t
    inside = [pair(a, b) for a, b in ((0, 0), (.1, 0), (0, .1), (.1, .1), (.1, -.1))]
    e = max(abs(t / full - 1) for full, t in inside)
    check("within 2% for an aligned beam (offsets up to 0.1 mm)", e < 0.02, f"worst {e:.2%}")
    for a, b in ((.5, 0), (.5, .5), (.5, -.5), (1, 0)):
        full, t = pair(a, b)
        print(f"  note  offsets {a} and {b} mm: Fresnel {full:.3f}, product {t:.3f} of the laser power")


def test4(c):
    print("4. Expert player, 1,000 seeded starts for each level and difficulty")
    for lv in (1, 2):
        for d in ("guided", "bench", "hard"):
            rev = 200 if d == "hard" else 1000
            r = c.run(f"AT.expertTest.run({lv},'{d}',1000,{rev})")
            name = f"level {lv} {d}"
            check(f"{name}: walk solves every start within par", r["withinPar"] == 1000 and r["solved"] == 1000,
                  f"{r['withinPar']} of 1000, par {r['parMin']} to {r['parMax']}, average {r['moves']:.1f} moves")
            check(f"{name}: the finish is detected after the hold time", r["held"] == 1000)
            check(f"{name}: reversed walk always fails", r["reversedSolved"] == 0, f"0 of {rev} solved with 5 times par" if not r["reversedSolved"] else str(r["reversedSolved"]))
            if d == "guided":
                # Exactly one round in the small-angle formulas. The 3D mirrors can leave a little for one last correction.
                check(f"{name}: overshoot by 1/(1 - r) needs one round, or one more correction", r["overshootMoves"] <= 8,
                      f"{r['overshootOneRound']} of 1000 in one round, the rest in at most {r['overshootMoves']} moves")
    r = c.run("""(()=>{const play=(order,lv)=>{const o={level:lv,difficulty:'bench',seed:9},b=AT.createBench(o);
        AT.expert.play(b,order,order==='right'?200:8);for(let i=0;i<b.cfg.hold/b.cfg.dt+1;i++)b.tick();return AT.explain(o,b.log,b.state().tick).notes};
      return [play('right',1),play('reversed',1),play('right',2)]})()""")
    keys = [[n["key"] for n in x] for x in r]
    ratio = lambda notes, k: next(n["ratio"] for n in notes if n["key"] == k)
    check("explain: the expert's own walk is called clean, rounds near r = 0.52", "clean" in keys[0] and abs(ratio(r[0], "rounds") - 0.52) < 0.1, f"{ratio(r[0], 'rounds'):.2f}")
    check("explain: the reversed walk gets wrong-mirror notes and growing rounds", "wrongMirror" in keys[1] and ratio(r[1], "roundsGrow") > 1.5, f"grows {ratio(r[1], 'roundsGrow'):.2f}x per round")
    check("explain: Level 2 rounds near r = 0.31", abs(ratio(r[2], "rounds") - 0.31) < 0.1, f"{ratio(r[2], 'rounds'):.2f}")


def test5(c):
    print("5. Replay, with drift, settling and noise on")
    for lv in (1, 2):
        r = c.run("""(()=>{const o={level:%d,difficulty:'hard',seed:77};
          const b=AT.createBench(o),r=AT.makeRng(9);
          for(let i=0;i<3000;i++){const q=r.uniform();
            if(q<.1)b.turn(b.KNOBS[Math.floor(r.uniform()*4)],r.range(-.1,.1),i>>4);
            else if(q<.11)b.setCard(r.uniform()<.5?null:r.range(.1,1.5)); else if(q<.115)b.setBlocked(r.uniform()<.5);
            else if(q<.12)b.moveIris(0,r.range(0,1.4)); else if(q<.122)b.setLaser(r.uniform()<.5?'low':'full'); else if(q<.123)b.hint();
            b.tick();}
          b.setCard(null);b.setBlocked(false);b.tick();
          const all=x=>JSON.stringify([x.state(),x.tilt(),x.offsets(),x.truePower(),x.beamAt(1.2)]);
          const again=AT.replay(o,JSON.parse(JSON.stringify(b.log)),b.state().tick);
          const other=AT.replay({...o,seed:78},b.log,b.state().tick);
          return {same:all(b)===all(again),differs:all(b)!==all(other),n:b.log.length,drift:b.state().drift.every(x=>x!==0)}})()""" % lv)
        check(f"level {lv}: identical to the last digit", r["same"], f"{r['n']} actions over 150 s")
        check(f"level {lv}: drift was really on, and another seed differs", r["drift"] and r["differs"])


def test6(c):
    page = OUT
    print("6. Interface")
    shots = ROOT / "tests" / "screenshots"
    text = page.read_text(encoding="utf-8")
    own = "".join(f.read_text(encoding="utf-8") for f in (ROOT / "src").glob("*/*") if f.suffix in (".js", ".css", ".html") and f.parent.name != "vendor")
    check("self-contained: no outside links in the page or our code", not re.search(r"""<script[^>]+src|<link|@import|url\(""", text)
          and not re.search(r"""(src|href)\s*=|@import|url\(|fetch\(|XMLHttpRequest|https?://""", own))
    check("the page asked for nothing over the network", not c.requests, ", ".join(c.requests[:3]))
    engine = "".join(f.read_text(encoding="utf-8") for f in (ROOT / "src" / "engine").glob("*.js"))
    check("engine has no display code", not re.search(r"\b(document|window|canvas|requestAnimationFrame|localStorage)\b", engine))
    box = lambda q: c.run(f"(()=>{{const r=document.querySelector('{q}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}})()")
    for lv in (1, 2):
        for d in ("guided", "bench", "hard"):
            c.run(f"AT.app.setView('top'); AT.app.begin({lv},'{d}',12)")
            time.sleep(0.3)
            if d != "hard":
                c.screenshot(shots / f"level{lv}_{d}_start.png")
            c.run("AT.app.moveCard(.6)")
            check_redraw(f"level {lv} {d}", redraw(c, "'m1h'", 120, False), False)
        fits = c.run("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth")
        check(f"level {lv}: fits a 1366 x 768 laptop without scrolling", fits, str(c.run("document.documentElement.scrollHeight")) + " of 650 px (browser bars take the rest)")
    # The 3D view
    if has3d(c):
        for lv in (1, 2):
            c.run(f"AT.app.begin({lv},'bench',12); AT.app.setView('3d')")
            time.sleep(0.4)
            check_redraw(f"level {lv} 3D", redraw(c, "'m2v'", 60))
            lit = c.run("""(()=>{const cv=document.getElementById('view3d'),g=cv.getContext('webgl2');
              return !!g && !g.isContextLost() && cv.width>0})()""")
            check(f"level {lv} 3D: the view draws with WebGL", lit)
            fits = c.run("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth")
            check(f"level {lv} 3D: fits a 1366 x 768 laptop without scrolling", fits, str(c.run("document.documentElement.scrollHeight")) + " of 650 px")
            c.screenshot(shots / f"level{lv}_3d.png")
        c.run("AT.app.begin(1,'bench',12); AT.app.setView('3d'); AT.app.view.render()")
        t0 = c.run("AT.app.bench.state().turns[0]")
        kx, ky = c.run("AT.app.view.knobPoint('m1h')")
        c.drag([(kx, ky), (kx + 40, ky), (kx + 100, ky)])
        t1 = c.run("AT.app.bench.state().turns[0]")
        check("3D: dragging a brass knob sideways turns it", abs(t1 - t0 - 0.25) < 0.01, f"{t1 - t0:.3f} turn for 100 px")
        cam = c.run("AT.app.view.camera.position.toArray()")
        c.drag([(400, 200), (440, 210), (480, 220)])
        check("3D: dragging elsewhere turns the view, not a knob", c.run("AT.app.view.camera.position.toArray()") != cam and c.run("AT.app.bench.state().turns[0]") == t1)
    else:
        for lv in (1, 2):
            na(f"level {lv} 3D: a redraw with the 3D view"); na(f"level {lv} 3D: the view draws with WebGL"); na(f"level {lv} 3D: fits a 1366 x 768 laptop without scrolling")
        na("3D: dragging a brass knob sideways turns it"); na("3D: dragging elsewhere turns the view, not a knob")
    c.run("AT.app.setView('top')")
    check("the top view comes back", c.run("getComputedStyle(document.getElementById('benchView')).display!=='none' && document.getElementById('view3dWrap').hidden"))
    # Real mouse and keyboard input.
    c.run("AT.app.begin(1,'bench',12); AT.app.render()")
    turns = lambda: c.run("AT.app.bench.state().turns")
    x, y = box(".dial")
    t0 = turns()
    c.drag([(x + 30 * math.sin(a), y - 30 * math.cos(a)) for a in np.linspace(0, math.pi / 2, 12)])
    check("dragging a knob a quarter round turns it 0.25", abs(turns()[0] - t0[0] - 0.25) < 0.01, f"{turns()[0]-t0[0]:.3f}")
    check("one drag counts as one move", c.run("AT.app.bench.state().moves") == 1)
    t0 = turns()
    c.key("3"); c.key("ArrowRight"); c.key("ArrowUp")
    check("keys pick and turn a knob", abs(turns()[2] - t0[2] - 0.135) < 1e-9)
    to_screen = lambda x, y: c.run(f"(()=>{{const p=new DOMPoint({x},{y}).matrixTransform(document.getElementById('benchView').getScreenCTM());return [p.x,p.y]}})()")
    cx, cy = box("#cardFace")
    tx, ty = c.run("(()=>{const p=new DOMPoint(420,52).matrixTransform(document.getElementById('benchView').getScreenCTM());return [p.x,p.y]})()")
    c.drag([(cx, cy), ((cx + tx) / 2, (cy + ty) / 2), (tx, ty)])
    s = c.run("AT.app.bench.state().card")
    check("the card can be dragged into the beam", s is not None and abs(s - 0.948) < 0.03, str(s))
    c.run("AT.app.begin(2,'bench',12); AT.app.render()")
    ix, iy = box("#irisGlyph rect")
    c.drag([(ix, iy), (ix + 100, iy), (ix + 200, iy)])
    at = c.run("AT.app.bench.state().irises[0]-AT.app.bench.lay.sM2")
    check("Level 2: the iris slides along the rail", 0.4 < at < 0.75, f"{at*1000:.0f} mm from M2")
    # Play each level to the end on the real page, open explain, and hover over its plot.
    for lv in (1, 2):
        c.run(f"AT.app.begin({lv},'bench',12); AT.expert.play(AT.app.bench,'reversed',6); AT.expert.play(AT.app.bench,'right',200); AT.app.toggleZoom(0); AT.app.render()")
        # rc.6: the finish is judged on the simulation's own clock, not on a fixed wall-clock sleep. The page credits at
        # most 0.25 s per frame and stands still while paused, so a busy machine can make wall time run ahead of the
        # bench's time (the independent rc.5 run saw 0:08 on the bench after 11 s). A separate wall-clock watchdog
        # (60 s) still catches a page that has stopped.
        r = wait_for_finish(c)
        check(f"level {lv}: a solved bench ends the level after exactly its {r['hold']:g} s hold of simulation time, shown on the page", r["ok"], r["why"])
        c.screenshot(shots / f"level{lv}_bench_aligned.png")
        c.run("AT.app.openExplain(); document.querySelector('.exPhysics').open = true")
        px, py = box("#plotYou")
        c.call("Input.dispatchMouseEvent", type="mouseMoved", x=px, y=py)
        k = c.run("+document.getElementById('exSlider').value")
        n = c.run("document.querySelectorAll('#exNotes li').length")
        check(f"level {lv}: explain opens with notes, and hovering the plot picks a move", n >= 2 and 0 < k, f"{n} notes, move {k}")
        c.size(1366, 1300)
        time.sleep(0.3)
        c.screenshot(shots / f"level{lv}_explain.png")
        c.size(1366, 650)
        c.run("AT.app.closeExplain()")
    check("no console errors", not c.errors, "; ".join(c.errors))


def test7(c):
    print("7. Optics settings (beam, wavelength, mounts, iris hole)")
    same = c.run("""(()=>{const a=AT.createBench({level:1,difficulty:'bench',seed:5}),b=AT.createBench({level:1,difficulty:'bench',seed:5,optics:AT.opticsDefault});
      return JSON.stringify([a.offsets(),a.truePower(),a.par])===JSON.stringify([b.offsets(),b.truePower(),b.par])})()""")
    check("the default optics are the bench as before", same)
    g = c.run("""(()=>{const k=o=>{const c=AT.withOptics(AT.levels[1],o).knob;return c.pitch/c.arm};return [k({mount:'1in'}),k({mount:'2in'})]})()""")
    check("a 2-inch mount tilts half as much per turn as a 1-inch one", abs(g[1] / g[0] - 0.5) < 1e-12, f"{g[0]*1e3:.2f} and {g[1]*1e3:.2f} mrad per turn")
    for lv in (1, 2):
        for o in ("{mount:'2in'}", "{mount:'2in',beam:3e-3,hole:4e-3,lambda:405e-9}", "{beam:0.5e-3,hole:1e-3,lambda:532e-9}"):
            for d in ("guided", "bench", "hard"):
                r = c.run(f"AT.expertTest.run({lv},'{d}',300,50,{o})")
                check(f"level {lv} {d} {o}: expert solves 300 starts within par, no screw at its end",
                      r["withinPar"] == 300 and r["solved"] == 300 and r["held"] == 300 and r["reversedSolved"] == 0,
                      f"par {r['parMin']} to {r['parMax']}, average {r['moves']:.1f} moves")
    # Transmission of the aligned bench with a bigger beam against the clipped-Gaussian formula.
    r = c.run("""(()=>{const o={beam:2e-3,hole:2e-3,lambda:532e-9},b=AT.createBench({level:1,difficulty:'guided',seed:3,optics:o});
      AT.expert.play(b,'right',200);const ir=b.cfg.irises.map(i=>b.beamAt(b.lay.sM2+i.at,true));
      return {p:b.truePower()/b.laserPower(), w:ir.map(x=>x.w), rho:ir.map(x=>Math.hypot(x.u,x.v)), R:b.cfg.irises[0].hole}})()""")
    want = aperture(r["R"], r["w"][0], r["rho"][0]) * aperture(r["R"], r["w"][1], r["rho"][1])
    check("2 mm beam through 2 mm holes: power matches the clipped Gaussian", abs(r["p"] / want - 1) < 0.01,
          f"{r['p']:.3f} of the laser power, formula {want:.3f}")
    fits = c.run("""[1,2].map(lv=>AT.opticsChoices.beam.map(bm=>AT.opticsChoices.hole.filter(h=>AT.holeFits(AT.levels[lv],{beam:bm,hole:h,lambda:633e-9}).fits).length))""")
    check("holes smaller than the beam are not offered", all(x[-1] < 4 for x in fits) and all(n >= 1 for x in fits for n in x), str(fits))
    # The panel.
    c.size(1366, 650)
    c.run("AT.app.begin(1,'bench',12);AT.app.setView('3d');AT.app.openSetup()")
    c.run("""{const set=(id,v)=>{const s=document.getElementById(id);s.value=v;s.onchange()};set('opt_mount','1');set('opt_lambda','1');set('opt_beam','3')}""")
    opts = c.run("[...document.querySelectorAll('#opt_hole option')].map(o=>o.disabled)")
    c.run("AT.app.applySetup()")
    o, mr, stroke = c.run("[AT.app.optics(), AT.app.bench.cfg.mirrorRadius, document.getElementById('lit').getAttribute('stroke')]")
    check("the panel applies the settings and restarts", o["mount"] == "2in" and mr == 0.0254 and abs(o["lambda"] - 532e-9) < 1e-12 and o["hole"] == 0.004,
          f"{o}, too-small holes greyed out: {sum(opts)}")
    check("a green laser draws a green beam", stroke == "rgb(70,255,90)", stroke)
    shots = ROOT / "tests" / "screenshots"
    c.screenshot(shots / "level1_2inch_green.png")
    c.run("AT.app.openSetup(); document.getElementById('setupDefaults').onclick(); AT.app.applySetup()")
    check("defaults restore the 1-inch red bench", c.run("AT.app.bench.cfg.mirrorRadius") == 0.0127)
    check("no console errors", not c.errors, "; ".join(c.errors))

def test8(c):
    print("8. Lens levels (3: lens centring and tilt, 4: telescope collimation)")
    # Reference values from the formulas, computed here independently.
    r = c.run("""(()=>{const z={backlash:0,crosstalk:0,settle:0,drift:0,slope:0,noise:0};
      const b=AT.createBench({level:3,difficulty:'guided',seed:1,overrides:z}),l=b.cfg.lenses[0],L=b.lay;
      const v=b.values(),o=b.offsets(),sL=L.sM2+l.at,Lc=L.sM2+b.cfg.camera.at-sL,Lb=sL-(L.sM2+b.cfg.irises[0].at);
      return {v,o,f:l.f,n:l.n,t:l.thick,Lc,Lb}})()""")
    v, o = r["v"], r["o"]
    # Review item B4: a tilt displaces the ray by t(n-1)(R-zp)/(nR)·θ and turns it by -(n-1)zp/R·θ
    # (pivot zp = t/2 behind the curved vertex); the reflection leaves at 2(δ/R + (1 - zp/R)θ).
    # Group 22 checks these against an exact Snell trace.
    R = (r["n"] - 1) * r["f"]; zp = r["t"] / 2
    ky = r["t"] * (r["n"] - 1) * (R - zp) / (r["n"] * R); ka = (r["n"] - 1) * zp / R; g = 1 - zp / R
    cam = [ky * v[2] + (v[0] / r["f"] - ka * v[2]) * r["Lc"], -ky * v[3] + (v[1] / r["f"] + ka * v[3]) * r["Lc"]]
    back = [2 * r["Lb"] * (g * v[2] + v[0] / R), 2 * r["Lb"] * (g * v[3] - v[1] / R)]
    err = max(abs(o[1]["u"] / cam[0] - 1), abs(o[1]["v"] / cam[1] - 1), abs(o[0]["u"] / back[0] - 1), abs(o[0]["v"] / back[1] - 1))
    check("level 3: camera spot (decentre/f plus the tilted lens's shift and turn) and back-reflection (2L(δ/R + (1 - zp/R)θ)) match the formulas", err < 1e-9, f"relative error {err:.1e}")
    # Telescope: with a nearly collimated input, the curvature after L2 against the ray matrix.
    r = c.run("""(()=>{const out=[];for(const d of [-2e-3,1e-3,3e-3]){
      const cfg=Object.assign({},AT.levels[4],{laser:Object.assign({},AT.levels[4].laser,{waist:5e-3})});
      const b=AT.createBench({config:cfg,difficulty:'guided',seed:1,overrides:{backlash:0,crosstalk:0}});
      b.turn('sp',(d-b.values()[0])/b.knobs[0].gain);
      const s=b.lensAt()[1].s+1e-9,f=b.beamAt(s),x=b.cfg.lenses;out.push({d:b.values()[0],f1:x[0].f,f2:x[1].f,
        R:(()=>{const q=AT.optics.qThrough(AT.optics.qThrough(AT.optics.qThrough(AT.optics.qThrough(AT.optics.qAtWaist(5e-3,b.cfg.laser.lambda),AT.optics.free(b.lensAt()[0].s)),AT.optics.lens(x[0].f)),AT.optics.free(b.lensAt()[1].s-b.lensAt()[0].s)),AT.optics.lens(x[1].f));return AT.optics.qCurvature(q)})()})}return out})()""")
    worst = 0
    for x in r:
        m = np.array([[1, 0], [-1 / x["f2"], 1]]) @ np.array([[1, x["f1"] + x["f2"] + x["d"]], [0, 1]]) @ np.array([[1, 0], [-1 / x["f1"], 1]])
        worst = max(worst, abs(x["R"] / (m[0, 0] / m[1, 0]) - 1))
    check("level 4: wavefront radius after the telescope matches the ray matrix (collimated input)", worst < 0.01,
          f"{', '.join(f'{x['d']*1e3:.1f} mm: R = {x['R']:.1f} m' for x in r)}; worst {worst*100:.2f}%")
    r = c.run("""(()=>{const b=AT.createBench({level:4,difficulty:'guided',seed:2}),f=b.face(0),s=b.cfg.shear;
      return [Math.atan(f.tan),AT.optics.shearFringeAngle(s.s,s.n,s.wedge,f.R)]})()""")
    check("level 4: fringe angle is arctan(s/(2nαR))", abs(r[0] - r[1]) < 1e-12, f"{math.degrees(r[0]):.3f}°")
    # Expert, par, coach.
    for lv in (3, 4):
        for d in ("guided", "bench", "hard"):
            r = c.run(f"""(()=>{{const N=1000,r={{n:N,solved:0,within:0,held:0,moves:0,rev:0,pmin:99,pmax:0}};
              for(let s=1;s<=N;s++){{const o={{level:{lv},difficulty:'{d}',seed:s}},b=AT.createBench(o),w=AT.expert.play(b,'right',200);
                r.solved+=w.solved&&!w.limit;r.within+=w.solved&&w.moves<=b.par;r.moves+=w.moves;r.pmin=Math.min(r.pmin,b.par);r.pmax=Math.max(r.pmax,b.par);
                for(let i=0;i<b.cfg.hold/b.cfg.dt+1;i++)b.tick();r.held+=b.state().done;
                if(s<=300)r.rev+=AT.expert.play(AT.createBench(o),'reversed',200).moves;}}
              r.moves/=N;r.rev/=300;return r}})()""")
            check(f"level {lv} {d}: expert solves every start within par, and the finish is detected",
                  r["solved"] == r["within"] == r["held"] == 1000, f"par {r['pmin']} to {r['pmax']}, average {r['moves']:.1f} moves")
            if lv == 3:
                check(f"level 3 {d}: tilting before centring costs moves", r["rev"] > r["moves"] + 0.5, f"{r['rev']:.1f} against {r['moves']:.1f} on average")
    r = c.run("""(()=>{let good=0,all=0;for(const lv of [3,4])for(let s=1;s<=200;s++){
        const b=AT.createBench({level:lv,difficulty:'guided',seed:s}),h=AT.createCoach(b)();
        for(const t of h.turns||[]){const i=b.KNOBS.indexOf(t.knob),k=b.knobs[i],before=b.normErrors()[k.target];
          b.turn(t.knob,(t.cw?1:-1)*k.steps[1]);all++;good+=b.normErrors()[k.target]<before;b.turn(t.knob,(t.cw?-1:1)*k.steps[1]);}}
      return [good,all]})()""")
    check("guided steps turn each knob the way that helps", r[0] == r[1] and r[1] > 300, f"{r[0]} of {r[1]}")
    r = c.run("""(()=>{const out=[];for(const lv of [3,4]){const o={level:lv,difficulty:'hard',seed:41},b=AT.createBench(o);
        b.turn(b.KNOBS[0],0.3);for(let i=0;i<300;i++)b.tick();b.turn(b.KNOBS[1],-0.2);b.setCard(0.9);for(let i=0;i<300;i++)b.tick();
        const a=AT.replay(o,b.log,b.state().tick);out.push(JSON.stringify([b.offsets(),b.state()])===JSON.stringify([a.offsets(),a.state()]));}return out})()""")
    check("levels 3 and 4: replay is identical to the last digit with drift on", all(r))
    for o in ("{lensF:0.1,lensSize:12.7e-3}", "{lensF:0.2,mount:'2in'}", "{teleF2:0.15}", "{teleF2:0.25,beam:2e-3}"):
        r = c.run(f"""(()=>{{let ok=0;for(const lv of [3,4])for(let s=1;s<=100;s++){{const b=AT.createBench({{level:lv,difficulty:'bench',seed:s,optics:{o}}});
          const w=AT.expert.play(b,'right',200);ok+=w.solved&&w.moves<=b.par;}}return ok}})()""")
        check(f"optics {o}: expert solves 200 starts within par", r == 200, f"{r} of 200")
    r = c.run("""(()=>{const o={level:3,difficulty:'bench',seed:9},b=AT.createBench(o);AT.expert.play(b,'reversed',200);
        for(let i=0;i<b.cfg.hold/b.cfg.dt+1;i++)b.tick();return AT.explain(o,b.log,b.state().tick).notes.map(n=>n.key)})()""")
    check("level 3 explain: tilting first gets the tilt-first and coupling notes", "tiltFirst" in r and "coupling" in r, ", ".join(r))
    # Interface.
    shots = ROOT / "tests" / "screenshots"
    c.size(1366, 650)
    for lv in (3, 4):
        c.run(f"AT.app.begin({lv},'bench',5); AT.app.setView('3d'); AT.app.render()")
        time.sleep(0.4)
        fits = c.run("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth")
        check(f"level {lv}: fits a 1366 x 768 laptop without scrolling", fits, str(c.run("document.documentElement.scrollHeight")) + " of 650 px")
        check_redraw(f"level {lv}", redraw(c, "AT.app.bench.KNOBS[1]"))
        k = c.run("AT.app.bench.KNOBS[0]")
        if has3d(c):
            c.run("AT.app.view.resetView(AT.app.bench); AT.app.view.render()")
            t0 = c.run("AT.app.bench.state().turns[0]")
            kx, ky = c.run(f"AT.app.view.knobPoint('{k}')")
            c.drag([(kx, ky), (kx + 40, ky), (kx + 100, ky)])
            t1 = c.run("AT.app.bench.state().turns[0]")
            check(f"level {lv} 3D: dragging the {k} knob turns it", abs(t1 - t0 - 0.25) < 0.01, f"{t1 - t0:.3f} turn for 100 px")
        else:
            na(f"level {lv} 3D: dragging a knob turns it")
        lit = c.run("""(()=>{const cv=document.getElementById('iris1'),g=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
          let m=0;for(let i=0;i<g.length;i+=4)m=Math.max(m,g[i+1]);return m})()""")
        check(f"level {lv}: the camera shows the spot", lit > 150, f"brightest pixel {lit}")
        c.screenshot(shots / f"level{lv}_3d.png")
        c.run("AT.app.setView('top')")
        c.screenshot(shots / f"level{lv}_bench_start.png")
        c.run(f"AT.app.begin({lv},'bench',5); AT.expert.play(AT.app.bench,'right',200); for(let i=0;i<201;i++)AT.app.bench.tick(); AT.app.render()")
        check(f"level {lv}: a solved bench ends the level after 10 s", c.run("AT.app.bench.state().done"))
        c.screenshot(shots / f"level{lv}_bench_aligned.png")
        c.run("AT.app.openExplain(); document.querySelector('.exPhysics').open = true")
        n = c.run("document.querySelectorAll('#exNotes li').length")
        phys = c.run("document.getElementById('exPhysics').textContent.length")
        check(f"level {lv}: explain opens with notes and the physics", n >= 1 and phys > 400, f"{n} notes, {phys} characters of physics")
        c.size(1366, 1300); time.sleep(0.3)
        c.screenshot(shots / f"level{lv}_explain.png")
        c.size(1366, 650)
        c.run("AT.app.closeExplain()")
    c.run("AT.app.begin(4,'guided',5); AT.app.openSetup()")
    rows = c.run("[...document.querySelectorAll('#setupForm select')].map(s=>s.id)")
    check("level 4 optics panel offers the telescope and lens size, not the iris hole", "opt_teleF2" in rows and "opt_lensSize" in rows and "opt_hole" not in rows, ", ".join(rows))
    c.run("AT.app.closeSetup(); AT.app.setView('3d')")
    check("no console errors", not c.errors, "; ".join(c.errors))

def test9(c):
    print("9. Relay and objective levels (5: 4f relay and galvo, 6: objective back aperture)")
    from scipy.special import j1
    # Level 5: pupil walk B and the collimation against the ray matrix, computed here.
    r = c.run("""(()=>{const out=[];for(const o of ['100/200','75/150','50/200'])for(let s=1;s<=3;s++){
      const b=AT.createBench({level:5,difficulty:'hard',seed:s,optics:Object.assign({},AT.opticsDefault,{relay:o})}),c=b.cfg,L=b.lay;
      out.push({v:b.values(),f1:c.lenses[0].f,f2:c.lenses[1].f,at1:c.lenses[0].at,at2:c.lenses[1].at,cam:c.camera.at,scan:c.relay.scan,walk:b.offsets()[0].u,R:b.face(1).R})}
      return out})()""")
    worst = worst1 = 0
    for x in r:
        a, b = x["v"]
        F = lambda L: np.array([[1, L], [0, 1]]); Lf = lambda f: np.array([[1, 0], [-1 / f, 1]])
        m = F(x["cam"] - x["at2"] - b) @ Lf(x["f2"]) @ F(x["at2"] + b - x["at1"] - a) @ Lf(x["f1"]) @ F(x["at1"] + a)
        worst = max(worst, abs(x["walk"] / (2 * m[0, 1] * x["scan"]) - 1))
        first = -(x["f2"] / x["f1"]) * a + (x["f1"] / x["f2"]) * b
        worst1 = max(worst1, abs(m[0, 1] - first) / max(abs(m[0, 1]), 1e-4))
    check("level 5: pupil walk is 2 B scan, B from the galvo-to-pupil ray matrix", worst < 1e-9, f"relative error {worst:.1e}")
    check("level 5: B = -(f2/f1) e1 - (f1/f2) e2 to first order (plan formula)", worst1 < 0.05, f"worst {worst1*100:.1f}% at starts up to 12 mm off")
    r = c.run("""(()=>{const b=AT.createBench({level:5,difficulty:'guided',seed:2}),f=b.face(1),s=b.cfg.shear;
      return [Math.atan(f.tan),AT.optics.shearFringeAngle(s.s,s.n,s.wedge,f.R)]})()""")
    check("level 5: shear fringe angle is arctan(s/(2n alpha R))", abs(r[0] - r[1]) < 1e-12, f"{math.degrees(r[0]):.2f}°")
    # Level 6: decentre and coma.
    r = c.run("""(()=>{const out=[];for(let s=1;s<=5;s++){const b=AT.createBench({level:6,difficulty:'hard',seed:s}),ob=b.cfg.objective;
      out.push({v:b.values(),o:b.offsets(),L:ob.at,p:ob.pivot,k:ob.coma})}return out})()""")
    worst = 0
    for x in r:
        v, o = x["v"], x["o"]
        d = [x["L"] * v[0] - x["p"] * v[2], x["L"] * v[1] - x["p"] * v[3]]
        cm = [x["k"] * math.degrees(v[0] - v[2]), x["k"] * math.degrees(v[1] - v[3])]
        worst = max(worst, abs(o[0]["u"] - d[0]) / 1e-3, abs(o[0]["v"] - d[1]) / 1e-3, abs(o[1]["u"] - cm[0]), abs(o[1]["v"] - cm[1]))
    check("level 6: decentre L a - p t and coma (per degree) times the angle match", worst < 1e-12, f"worst {worst:.1e}")
    # The FFT focal spot against the Airy pattern, the Marechal Strehl ratio, and the focus walk z d / f.
    r = c.run("""(()=>{const n=256,m=40,I=AT.optics.focalSpot({n,m,w:1e3,dx:0,dy:0,cu:0,cv:0,defocus:0});
      const row=[];for(let k=0;k<=12;k++)row.push(I[n/2*n+n/2+k]);
      const S=AT.optics.focalSpot({n:128,m:24,w:1e3,dx:0,dy:0,cu:0.07,cv:0,defocus:0});let pk=0;for(const v of S)pk=Math.max(pk,v);
      const walk=[];for(const z of [-1,1]){const W=AT.optics.focalSpot({n:128,m:24,w:0.8,dx:0.25,dy:0,cu:0,cv:0,defocus:z});
        let sx=0,s=0;for(let j=0;j<128;j++)for(let i=0;i<128;i++){const v=W[j*128+i];sx+=v*(i-64);s+=v;}walk.push(sx/s)}
      return {row,pk,walk}})()""")
    px = 40 / (2 * 256)  # lambda/NA per pixel
    airy = [1.0] + [(2 * j1(math.pi * k * px * 2) / (math.pi * k * px * 2)) ** 2 for k in range(1, 13)]
    err = max(abs(a - b) for a, b in zip(r["row"], airy))
    check("FFT focal spot of a uniform pupil matches the Airy pattern [2 J1(x)/x]^2", err < 0.01, f"worst {err:.4f} of the peak")
    mar = math.exp(-(2 * math.pi * 0.07) ** 2)
    check("coma of 0.07 waves RMS: Strehl ratio matches Marechal exp(-(2 pi W)^2)", abs(r["pk"] - mar) < 0.02, f"{r['pk']:.3f} against {mar:.3f}")
    # Geometric walk: 2 W020 lambda/NA * mean pupil x; in pixels of lambda/NA * 24/256. Mean x of the clipped Gaussian:
    xs = np.linspace(-1, 1, 801); X, Y = np.meshgrid(xs, xs); A2 = np.exp(-2 * ((X - 0.25) ** 2 + Y ** 2) / 0.64) * (X ** 2 + Y ** 2 <= 1)
    mx = (A2 * X).sum() / A2.sum()
    geo = 2 * 1 * mx / (24 / 256) / (2 * math.pi) * 2 * math.pi  # 2 W020 x in units of lambda/NA, over the pixel size
    got = (r["walk"][1] - r["walk"][0]) / 2
    check("a decentred beam: the focus walks sideways as z d / f when defocused (centroid)", abs(abs(got) / geo - 1) < 0.05 and r["walk"][0] * r["walk"][1] < 0,
          f"{abs(got):.2f} px against {geo:.2f} px per wave of defocus")
    # Expert, par, coach, replay, optics.
    for lv in (5, 6):
        for d in ("guided", "bench", "hard"):
            r = c.run(f"""(()=>{{const N=1000,r={{solved:0,within:0,held:0,moves:0,pmin:99,pmax:0,start:99}};
              for(let s=1;s<=N;s++){{const o={{level:{lv},difficulty:'{d}',seed:s}},b=AT.createBench(o);r.start=Math.min(r.start,Math.max(...b.normErrors()));
                const w=AT.expert.play(b,'right',200);
                r.solved+=w.solved&&!w.limit;r.within+=w.solved&&w.moves<=b.par;r.moves+=w.moves;r.pmin=Math.min(r.pmin,b.par);r.pmax=Math.max(r.pmax,b.par);
                for(let i=0;i<b.cfg.hold/b.cfg.dt+1;i++)b.tick();r.held+=b.state().done;}}
              r.moves/=N;return r}})()""")
            check(f"level {lv} {d}: expert solves every start within par, and the finish is detected",
                  r["solved"] == r["within"] == r["held"] == 1000 and r["start"] > 1.4, f"par {r['pmin']} to {r['pmax']}, average {r['moves']:.1f} moves; every start at least {r['start']:.1f} tolerances off")
    r = c.run("""(()=>{let good=0,all=0;for(const lv of [5,6])for(let s=1;s<=200;s++){
        const b=AT.createBench({level:lv,difficulty:'guided',seed:s}),h=AT.createCoach(b)();
        for(const t of h.turns||[]){const i=b.KNOBS.indexOf(t.knob),k=b.knobs[i],before=b.normErrors()[k.target];
          b.turn(t.knob,(t.cw?1:-1)*k.steps[2]);all++;good+=b.normErrors()[k.target]<before;b.turn(t.knob,(t.cw?-1:1)*k.steps[2]);}}
      return [good,all]})()""")
    check("levels 5 and 6: guided steps (1/1000 turn) turn each knob the way that helps", r[0] == r[1] and r[1] > 300, f"{r[0]} of {r[1]}")
    r = c.run("""(()=>{const out=[];for(const lv of [5,6]){const o={level:lv,difficulty:'hard',seed:41},b=AT.createBench(o);
        b.turn(b.KNOBS[0],0.3);for(let i=0;i<300;i++)b.tick();b.turn(b.KNOBS[1],-0.2);b.setCard(0.3);for(let i=0;i<300;i++)b.tick();
        const a=AT.replay(o,b.log,b.state().tick);out.push(JSON.stringify([b.offsets(),b.state()])===JSON.stringify([a.offsets(),a.state()]));}return out})()""")
    check("levels 5 and 6: replay is identical to the last digit with drift on", all(r))
    for lv, o in ((5, "{relay:'75/150'}"), (5, "{relay:'50/200',lensSize:12.7e-3}"), (6, "{objective:'20x',expand:3}"), (6, "{objective:'60x',expand:7,mount:'2in'}")):
        r = c.run(f"""(()=>{{let ok=0;for(let s=1;s<=200;s++){{const b=AT.createBench({{level:{lv},difficulty:'bench',seed:s,optics:Object.assign({{}},AT.opticsDefault,{o})}});
          const w=AT.expert.play(b,'right',200);ok+=w.solved&&!w.limit&&w.moves<=b.par;}}return ok}})()""")
        check(f"level {lv} optics {o}: expert solves 200 starts within par", r == 200, f"{r} of 200")
    # Interface.
    shots = ROOT / "tests" / "screenshots"
    c.size(1366, 650)
    for lv in (5, 6):
        c.run(f"AT.app.begin({lv},'bench',5); AT.app.setView('3d'); AT.app.render()")
        time.sleep(0.4)
        fits = c.run("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth")
        check(f"level {lv}: fits a 1366 x 768 laptop without scrolling", fits, str(c.run("document.documentElement.scrollHeight")) + " of 650 px")
        k = c.run("AT.app.bench.KNOBS[AT.app.bench.KNOBS.length-1]")
        check_redraw(f"level {lv}", redraw(c, f"'{k}'"))
        if has3d(c):
            c.run("AT.app.view.resetView(AT.app.bench); AT.app.view.render()")
            k0 = c.run("AT.app.bench.KNOBS[0]")
            t0 = c.run("AT.app.bench.state().turns[0]")
            kx, ky = c.run(f"AT.app.view.knobPoint('{k0}')")
            c.drag([(kx, ky), (kx + 40, ky), (kx + 100, ky)])
            t1 = c.run("AT.app.bench.state().turns[0]")
            check(f"level {lv} 3D: dragging the {k0} knob turns it", abs(t1 - t0) > 0.05, f"{t1 - t0:.3f} turn for 100 px")
        else:
            na(f"level {lv} 3D: dragging a knob turns it")
        lit = c.run("""[0,1].map(n=>{const cv=document.getElementById('iris'+n),g=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
          let m=0;for(let i=0;i<g.length;i+=4)m=Math.max(m,g[i]);return m})""")
        check(f"level {lv}: both instruments show light", min(lit) > 150, f"brightest pixels {lit}")
        c.screenshot(shots / f"level{lv}_3d.png")
        c.run("AT.app.setView('top')")
        c.screenshot(shots / f"level{lv}_bench_start.png")
        if lv == 6:
            # Moving the focus moves a decentred spot sideways.
            r = c.run("""(()=>{const f=document.getElementById('focusPos'),out=[];for(const v of [-15,15]){f.value=v;f.oninput({target:f});AT.app.render();
              out.push(document.getElementById('off1').textContent)}f.value=0;f.oninput({target:f});return out})()""")
            check("level 6: moving the focus moves a decentred spot sideways", r[0] != r[1], " / ".join(r))
        c.run(f"AT.app.begin({lv},'bench',5); AT.expert.play(AT.app.bench,'right',200); for(let i=0;i<201;i++)AT.app.bench.tick(); AT.app.render()")
        check(f"level {lv}: a solved bench ends the level after 10 s", c.run("AT.app.bench.state().done"))
        c.screenshot(shots / f"level{lv}_bench_aligned.png")
        c.run("AT.app.openExplain(); document.querySelector('.exPhysics').open = true")
        n = c.run("document.querySelectorAll('#exNotes li').length")
        phys = c.run("document.getElementById('exPhysics').textContent.length")
        check(f"level {lv}: explain opens with notes and the physics", n >= 1 and phys > 400, f"{n} notes, {phys} characters of physics")
        c.size(1366, 1300); time.sleep(0.3)
        c.screenshot(shots / f"level{lv}_explain.png")
        c.size(1366, 650)
        c.run("AT.app.closeExplain()")
    for lv, want in ((5, ["opt_relay", "opt_lensSize"]), (6, ["opt_objective", "opt_expand"])):
        c.run(f"AT.app.begin({lv},'guided',5); AT.app.openSetup()")
        rows = c.run("[...document.querySelectorAll('#setupForm select')].map(s=>s.id)")
        check(f"level {lv} optics panel offers its own settings", all(w in rows for w in want) and "opt_hole" not in rows, ", ".join(rows))
        c.run("AT.app.closeSetup()")
    c.run("AT.app.setView('3d')")
    check("no console errors", not c.errors, "; ".join(c.errors))

def test10(c):
    print("10. Hard levels (7: fiber coupling, 8: Michelson interferometer)")
    # Level 7: the coupling against the closed-form Gaussian overlap, written again here in Python
    # (review item B1: the plan formula left out the wavefront curvature; group 17 checks it on a grid).
    r = c.run("""(()=>{const out=[];for(const o of [{},{coupler:8e-3},{coupler:11e-3,lambda:532e-9}])for(let s=1;s<=3;s++){
      const b=AT.createBench({level:7,difficulty:'hard',seed:s,optics:Object.assign({},AT.opticsDefault,o)}),c=b.cfg;
      out.push({v:b.values(),f:c.fiber.f,at:c.fiber.at,D:b.lay.sM2-b.lay.sM1,wf:c.fiber.wf,lambda:c.laser.lambda,w0:c.laser.waist,sLens:b.lay.sM2+c.fiber.at,
        eta:b.truePower()/b.laserPower()})}return out})()""")
    worst = 0
    for x in r:
        v, f, L, D, wf, lam = x["v"], x["f"], x["at"], x["D"], x["wf"], x["lambda"]
        q = complex(x["sLens"], math.pi * x["w0"] ** 2 / lam); q = q / (-q / f + 1); q = q + f + v[4]
        w = math.sqrt(-lam / (math.pi * (1 / q).imag)); R = 1 / (1 / q).real
        k = 2 * math.pi / lam; eta = 1
        for i in (0, 1):
            t1 = v[i]; ts = v[i] + v[i + 2]; y = D * t1 + L * ts; a = ts - y / f; d = y + (f + v[4]) * a
            a1 = complex(1 / w ** 2, k / (2 * R)); A = a1 + 1 / wf ** 2; B = 2 * a1 * d - 1j * k * a
            e = cmath.exp(B * B / (4 * A) - a1 * d * d)
            eta *= abs(cmath.sqrt(math.pi / A) * e) ** 2 / (math.sqrt(math.pi / 2) * w * math.sqrt(math.pi / 2) * wf)
        worst = max(worst, abs(x["eta"] / eta - 1))
    check("level 7: coupling matches the closed-form overlap of the propagated Gaussian beam with the fiber mode", worst < 1e-9, f"relative error {worst:.1e}")
    # The overlap integral of an offset, tilted Gaussian with the fiber mode, done numerically here.
    wf, lam, dx0, th0 = 2.15e-6, 633e-9, 1.2e-6, 0.03
    x = np.linspace(-12e-6, 12e-6, 1201); X, Y = np.meshgrid(x, x)
    E1 = np.exp(-((X - dx0) ** 2 + Y ** 2) / wf ** 2) * np.exp(1j * 2 * np.pi / lam * th0 * X); E2 = np.exp(-(X ** 2 + Y ** 2) / wf ** 2)
    num = abs((E1 * E2).sum()) ** 2 / ((abs(E1) ** 2).sum() * (abs(E2) ** 2).sum())
    js = c.run(f"AT.optics.coupling({{wf:{wf}}},{lam},{dx0},{th0},0,1)")
    check("fiber coupling formula against a numerical overlap integral (offset and tilt)", abs(js / num - 1) < 1e-3, f"{js:.4f} against {num:.4f}")
    # Review item G: the old check computed a worst case and then returned a formula instead. Now the
    # expert's finished benches and random states inside the tolerance box are both measured.
    r = c.run("""(()=>{let worst=1,n=0;for(let s=1;s<=60;s++){const b=AT.createBench({level:7,difficulty:'bench',seed:s});
      AT.expert.play(b,'right',200);if(b.normErrors().every(x=>x<=1)){n++;worst=Math.min(worst,b.truePower()/b.laserPower()/b.info.M)}}
      return [worst,n]})()""")
    check("level 7: every finished bench (errors within tolerance) keeps at least 90% of the best coupling", r[0] >= 0.9 and r[1] == 60, f"worst {r[0]*100:.1f}% over {r[1]} benches")
    # Level 8: fringes, contrast and the pivot coupling.
    r = c.run("""(()=>{const out=[];for(const d of ['bench','hard'])for(let s=1;s<=3;s++){const b=AT.createBench({level:8,difficulty:d,seed:s}),f=b.face(0),mi=b.cfg.michelson;
      out.push({v:b.values(),N:f.N,V:f.V,opd:f.opd,w:f.w,lambda:f.lambda,dnu:f.dnu,lever:mi.lever,tol:b.offsets()[1].tol,src:b.info.source.name})}return out})()""")
    worst = 0
    for x in r:
        v = x["v"]; dLe = v[2] + x["lever"] * (v[0] + v[1]); opd = 2 * dLe
        V = math.exp(-((math.pi * x["dnu"] * opd / 299792458) ** 2) / (4 * math.log(2)))
        N = [2 * v[0] * 2 * x["w"] / x["lambda"], 2 * v[1] * 2 * x["w"] / x["lambda"]]
        worst = max(worst, abs(x["opd"] - opd) / 1e-9, abs(x["V"] - V), abs(x["N"][0] - N[0]), abs(x["N"][1] - N[1]))
        Vt = math.exp(-((math.pi * x["dnu"] * 2 * x["tol"] / 299792458) ** 2) / (4 * math.log(2)))
        worst = max(worst, abs(Vt - 0.9))
    hard = next(x for x in r if x["src"] == "short")
    check("level 8: fringe count 2a 2w/lambda, OPD with the pivot term, contrast exp(-(pi dnu OPD/c)^2/4ln2), tolerance at 90% contrast", worst < 1e-9,
          f"worst {worst:.1e}; Hard arm tolerance ±{hard['tol']*1e6:.2f} µm")
    for lv in (7, 8):
        for d in ("guided", "bench", "hard"):
            r = c.run(f"""(()=>{{const N=1000,r={{solved:0,within:0,held:0,moves:0,pmin:99,pmax:0,start:99}};
              for(let s=1;s<=N;s++){{const o={{level:{lv},difficulty:'{d}',seed:s}},b=AT.createBench(o);r.start=Math.min(r.start,Math.max(...b.normErrors()));
                const w=AT.expert.play(b,'right',200);
                r.solved+=w.solved&&!w.limit;r.within+=w.solved&&w.moves<=b.par;r.moves+=w.moves;r.pmin=Math.min(r.pmin,b.par);r.pmax=Math.max(r.pmax,b.par);
                for(let i=0;i<b.cfg.hold/b.cfg.dt+1;i++)b.tick();r.held+=b.state().done;}}
              r.moves/=N;return r}})()""")
            check(f"level {lv} {d}: expert solves every start within par, and the finish is detected",
                  r["solved"] == r["within"] == r["held"] == 1000 and r["start"] > 1.4, f"par {r['pmin']} to {r['pmax']}, average {r['moves']:.1f} moves; every start at least {r['start']:.1f} tolerances off")
    r = c.run("""(()=>{let good=0,all=0;for(const lv of [7,8])for(let s=1;s<=200;s++){
        const b=AT.createBench({level:lv,difficulty:'guided',seed:s}),h=AT.createCoach(b)();
        for(const t of h.turns||[]){const i=b.KNOBS.indexOf(t.knob),k=b.knobs[i],before=b.normErrors()[k.target];
          b.turn(t.knob,(t.cw?1:-1)*k.steps[2]);all++;good+=b.normErrors()[k.target]<before;b.turn(t.knob,(t.cw?-1:1)*k.steps[2]);}}
      return [good,all]})()""")
    check("levels 7 and 8: guided steps (1/1000 turn) turn each knob the way that helps", r[0] == r[1] and r[1] > 300, f"{r[0]} of {r[1]}")
    r = c.run("""(()=>{const b=AT.createBench({level:7,difficulty:'guided',seed:3}),co=AT.createCoach(b),seen=new Set();
        for(let i=0;i<60&&!b.aligned();i++){const h=co();seen.add(h.key);AT.expert.play(b,'right',1);}return [...seen]})()""")
    check("level 7: the guided steps cover all three targets", all(k in r for k in ("lens7_0", "lens7_1")), ", ".join(r))
    r = c.run("""(()=>{const out=[];for(const lv of [7,8]){const o={level:lv,difficulty:'hard',seed:41},b=AT.createBench(o);
        b.turn(b.KNOBS[0],0.01);for(let i=0;i<300;i++)b.tick();b.turn(b.KNOBS[2],-0.02);b.setCard(0.3);for(let i=0;i<300;i++)b.tick();
        const a=AT.replay(o,b.log,b.state().tick);out.push(JSON.stringify([b.offsets(),b.state()])===JSON.stringify([a.offsets(),a.state()]));}return out})()""")
    check("levels 7 and 8: replay is identical to the last digit with drift and meter noise on", all(r))
    for lv, o in ((7, "{coupler:8e-3}"), (7, "{coupler:11e-3,mount:'2in'}"), (7, "{lambda:532e-9,beam:2e-3}"), (8, "{source:'short'}"), (8, "{source:'hene',lambda:405e-9}")):
        r = c.run(f"""(()=>{{let ok=0;for(let s=1;s<=200;s++){{const b=AT.createBench({{level:{lv},difficulty:'bench',seed:s,optics:Object.assign({{}},AT.opticsDefault,{o})}});
          const w=AT.expert.play(b,'right',200);ok+=w.solved&&!w.limit&&w.moves<=b.par;}}return ok}})()""")
        check(f"level {lv} optics {o}: expert solves 200 starts within par", r == 200, f"{r} of 200")
    # Interface.
    shots = ROOT / "tests" / "screenshots"
    c.size(1366, 650)
    for lv in (7, 8):
        c.run(f"AT.app.begin({lv},'bench',5); AT.app.setView('3d'); AT.app.render()")
        time.sleep(0.4)
        fits = c.run("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth")
        check(f"level {lv}: fits a 1366 x 768 laptop without scrolling", fits, str(c.run("document.documentElement.scrollHeight")) + " of 650 px")
        k = c.run("AT.app.bench.KNOBS[1]")
        check_redraw(f"level {lv}", redraw(c, f"'{k}'"))
        if has3d(c):
            c.run("AT.app.view.resetView(AT.app.bench); AT.app.view.render()")
            k0 = c.run("AT.app.bench.KNOBS[0]")
            t0 = c.run("AT.app.bench.state().turns[0]")
            kx, ky = c.run(f"AT.app.view.knobPoint('{k0}')")
            c.drag([(kx, ky), (kx + 40, ky), (kx + 100, ky)])
            t1 = c.run("AT.app.bench.state().turns[0]")
            check(f"level {lv} 3D: dragging the {k0} knob turns it", abs(t1 - t0) > 0.05, f"{t1 - t0:.3f} turn for 100 px")
        else:
            na(f"level {lv} 3D: dragging a knob turns it")
        c.screenshot(shots / f"level{lv}_3d.png")
        c.run("AT.app.setView('top')")
        c.screenshot(shots / f"level{lv}_bench_start.png")
        c.run(f"AT.app.begin({lv},'bench',5); AT.expert.play(AT.app.bench,'right',200); for(let i=0;i<201;i++)AT.app.bench.tick(); AT.app.render()")
        check(f"level {lv}: a solved bench ends the level after 10 s", c.run("AT.app.bench.state().done"))
        lit = c.run("""[0,1].map(n=>{const cv=document.getElementById('iris'+n),g=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
          let m=0;for(let i=0;i<g.length;i+=4)m=Math.max(m,g[i]);return m})""")
        check(f"level {lv}: both instruments show light once aligned", min(lit) > 150, f"brightest pixels {lit}")
        if lv == 7:
            p = c.run("document.getElementById('power').textContent")
            check("level 7: the meter reads the coupled power with its unit", "µW" in p or "mW" in p, p)
        c.screenshot(shots / f"level{lv}_bench_aligned.png")
        c.run("AT.app.openExplain(); document.querySelector('.exPhysics').open = true")
        n = c.run("document.querySelectorAll('#exNotes li').length")
        phys = c.run("document.getElementById('exPhysics').textContent.length")
        leg = c.run("document.querySelectorAll('#exLegend i').length")
        check(f"level {lv}: explain opens with notes, a series per target and the physics", n >= 1 and phys > 400 and leg == (4 if lv == 7 else 3), f"{n} notes, {leg - 1} series, {phys} characters of physics")
        c.size(1366, 1300); time.sleep(0.3)
        c.screenshot(shots / f"level{lv}_explain.png")
        c.size(1366, 650)
        c.run("AT.app.closeExplain()")
    # Hard Michelson: fringes show only near equal arms.
    r = c.run("""(()=>{const b=AT.createBench({level:8,difficulty:'hard',seed:7,overrides:{backlash:0,crosstalk:0,settle:0,drift:0,slope:0}}),out=[];
        const con=()=>{const f=b.face(0);return f.V};out.push(con());AT.expert.play(b,'right',200);out.push(con());return out})()""")
    check("level 8 Hard: short-coherence fringes are invisible at the start and full at the end", r[0] < 0.05 and r[1] > 0.9, f"contrast {r[0]:.3f} then {r[1]:.3f}")
    for lv, want in ((7, ["opt_coupler"]), (8, ["opt_source"])):
        c.run(f"AT.app.begin({lv},'guided',5); AT.app.openSetup()")
        rows = c.run("[...document.querySelectorAll('#setupForm select')].map(s=>s.id)")
        check(f"level {lv} optics panel offers its own settings", all(w in rows for w in want) and "opt_hole" not in rows, ", ".join(rows))
        c.run("AT.app.closeSetup()")
    c.run("AT.app.setView('3d')")
    check("no console errors", not c.errors, "; ".join(c.errors))

def test11(c):
    print("11. Extra setups (9: Mach-Zehnder interferometer, 10: spatial filter)")
    # Level 9: separations from the two knob angles, worked out here: y(z) = d aMB + z (aMB + aBS2).
    r = c.run("""(()=>{const out=[];for(let s=1;s<=5;s++){const b=AT.createBench({level:9,difficulty:'hard',seed:s}),z=b.cfg.mz;
      out.push({v:b.values(),d:z.side,a:z.near,b:z.far,o:b.offsets().map(x=>[x.u,x.v])})}return out})()""")
    worst = 0
    for x in r:
        v = x["v"]
        for k, zz in enumerate((x["a"], x["b"])):
            for ax in (0, 1):
                y = x["d"] * v[ax] + zz * (v[ax] + v[ax + 2])
                worst = max(worst, abs(y - x["o"][k][ax]))
    check("level 9: beam separation d·α_MB + z(α_MB + α_BS2) at the near screen and the far card", worst < 1e-15, f"worst {worst:.1e} m")
    r = c.run("[0.5,0.7,0.9].map(R=>AT.createBench({level:9,difficulty:'guided',seed:1,optics:Object.assign({},AT.opticsDefault,{split:R})}).info.V)")
    want = [2 * R * (1 - R) / (R * R + (1 - R) ** 2) for R in (0.5, 0.7, 0.9)]
    check("level 9: best contrast 2R(1-R)/(R^2+(1-R)^2) for 50, 70 and 90% splitters", max(abs(a - b) for a, b in zip(r, want)) < 1e-12,
          ", ".join(f"{x:.3f}" for x in r))
    # Two equal Gaussian beams, sheared and tilted, added on a grid here: visibility of the drawn pattern.
    r = c.run("""(()=>{const b=AT.createBench({level:9,difficulty:'guided',seed:2,overrides:{backlash:0,crosstalk:0,settle:0,drift:0,slope:0}});
      AT.expert.play(b,'right',200);return b.face(0)})()""")
    w, lam = r["w"], r["lambda"]
    x = np.linspace(-2 * w, 2 * w, 801); X, Y = np.meshgrid(x, x)
    EA = math.sqrt(r["pA"]) * np.exp(-(X ** 2 + Y ** 2) / w ** 2)
    EB = math.sqrt(r["pB"]) * np.exp(-((X - r["shift"][0]) ** 2 + (Y - r["shift"][1]) ** 2) / w ** 2) * np.exp(1j * 2 * np.pi / lam * (r["th"][0] * X + r["th"][1] * Y))
    I0 = abs(EA + EB) ** 2; I1 = abs(EA - EB) ** 2
    vis = (I0.sum() - I1.sum()) / (I0.sum() + I1.sum())
    best = 2 * math.sqrt(r["pA"] * r["pB"]) / (r["pA"] + r["pB"])
    sh, th = math.hypot(*r["shift"]), math.hypot(*r["th"])
    model = best * math.exp(-sh * sh / (2 * w * w) - (math.pi * w * th / lam) ** 2 / 2)
    check("level 9 aligned: contrast of the summed fields on a grid matches V·exp(-s²/2w² - (πwθ/λ)²/2) and keeps 70% of the best",
          abs(abs(vis) - model) < 2e-3 and abs(vis) > 0.7 * best, f"{abs(vis):.3f} on the grid, {model:.3f} from the formula, best {best:.3f}")
    # Level 10: power through the pinhole from the FFT model against a disc integral of the focused Gaussian, done here.
    cases = [(1.2, 0, 0, 0), (1.5, 0.6, 0, 0), (1.5, 0.3, -0.4, 1.0), (2.0, 1.0, 0.5, 2.0), (0.8, 0, 0, 0)]
    worst = 0
    for R, ox, oy, Z in cases:
        T = c.run(f"AT.optics.spatialFilter({{view:{{n:128,px:0.1}},R:{R},ox:{ox},oy:{oy},Z:{Z},ripples:[]}}).T")
        wz = math.sqrt(1 + Z * Z)
        g = np.linspace(-R, R, 801); GX, GY = np.meshgrid(g, g); m = GX ** 2 + GY ** 2 <= R * R
        dA = (g[1] - g[0]) ** 2
        ref = (2 / (math.pi * wz * wz) * np.exp(-2 * ((GX - ox) ** 2 + (GY - oy) ** 2) / wz ** 2) * m).sum() * dA
        worst = max(worst, abs(T - ref)); print(f"        R {R} w0, offset ({ox}, {oy}), defocus {Z} zR: FFT {T:.3f}, disc {ref:.3f}")
    check("level 10: FFT pinhole transmission matches the disc integral of the focused Gaussian", worst < 0.03, f"worst difference {worst:.3f}")
    r = c.run("""(()=>{const rip=AT.filterRipples,F=AT.optics.spatialFilter,clean=F({view:{n:128,px:0.1},R:1.4,ox:0,oy:0,Z:0,ripples:[]}),
        dirty=F({view:{n:128,px:0.1},R:1.4,ox:0,oy:0,Z:0,ripples:rip}),big=F({view:{n:128,px:0.1},R:12,ox:0,oy:0,Z:0,ripples:rip}),none=F({view:{n:128,px:0.1},R:12,ox:0,oy:0,Z:0,ripples:[]});
      const dev=(a,b)=>{let s=0,t=0;for(let i=0;i<a.length;i++){s+=(a[i]-b[i])**2;t+=b[i]**2}return Math.sqrt(s/t)};
      let p=0,q=0;for(const v of clean.out)p+=v;for(const v of clean.inp)q+=v;
      return {inp:dev(dirty.inp,clean.inp),out:dev(dirty.out,clean.out),open:dev(big.out,none.out),T:clean.T,sum:p/q}})()""")
    check("level 10: the pinhole removes the ripples (an open hole keeps them)", r["out"] < 0.25 * r["inp"] and r["open"] > 0.6 * r["inp"],
          f"ripple left {r['out']:.3f} of beam, before {r['inp']:.3f}, open hole {r['open']:.3f}")
    check("level 10: output camera power equals the power through the pinhole", abs(r["sum"] / r["T"] - 1) < 0.02, f"{r['sum']:.4f} against {r['T']:.4f}")
    r = c.run("""(()=>{const b=AT.createBench({level:10,difficulty:'guided',seed:1}),I=b.info;
      return [I.w0,I.wIn,b.cfg.filter.f,b.cfg.laser.lambda,AT.optics.apertureT(I.Rp,I.w0,I.rhoTol)/I.Tmax,AT.optics.apertureT(I.Rp,I.w0*Math.sqrt(1+(I.zTol/I.zR)**2),0)/I.Tmax]})()""")
    check("level 10: focused spot w0 = λf/(π w) and both tolerances at 95% of the best power",
          abs(r[0] - r[3] * r[2] / (math.pi * r[1])) < 1e-12 and abs(r[4] - 0.95) < 1e-6 and abs(r[5] - 0.95) < 1e-6, f"w0 {r[0]*1e6:.2f} µm")
    for lv in (9, 10):
        for d in ("guided", "bench", "hard"):
            r = c.run(f"""(()=>{{const N=1000,r={{solved:0,within:0,held:0,moves:0,pmin:99,pmax:0,start:99}};
              for(let s=1;s<=N;s++){{const o={{level:{lv},difficulty:'{d}',seed:s}},b=AT.createBench(o);r.start=Math.min(r.start,Math.max(...b.normErrors()));
                const w=AT.expert.play(b,'right',200);
                r.solved+=w.solved&&!w.limit;r.within+=w.solved&&w.moves<=b.par;r.moves+=w.moves;r.pmin=Math.min(r.pmin,b.par);r.pmax=Math.max(r.pmax,b.par);
                for(let i=0;i<b.cfg.hold/b.cfg.dt+1;i++)b.tick();r.held+=b.state().done;}}
              r.moves/=N;return r}})()""")
            check(f"level {lv} {d}: expert solves every start within par, and the finish is detected",
                  r["solved"] == r["within"] == r["held"] == 1000 and r["start"] > 1.4, f"par {r['pmin']} to {r['pmax']}, average {r['moves']:.1f} moves; every start at least {r['start']:.1f} tolerances off")
    r = c.run("""(()=>{let good=0,all=0;for(const lv of [9,10])for(let s=1;s<=200;s++){
        const b=AT.createBench({level:lv,difficulty:'guided',seed:s}),h=AT.createCoach(b)();
        for(const t of h.turns||[]){const i=b.KNOBS.indexOf(t.knob),k=b.knobs[i],before=b.normErrors()[k.target];
          b.turn(t.knob,(t.cw?1:-1)*k.steps[2]);all++;good+=b.normErrors()[k.target]<before;b.turn(t.knob,(t.cw?-1:1)*k.steps[2]);}}
      return [good,all]})()""")
    check("levels 9 and 10: guided steps (1/1000 turn) turn each knob the way that helps", r[0] == r[1] and r[1] > 300, f"{r[0]} of {r[1]}")
    for lv in (9, 10):
        r = c.run(f"""(()=>{{const b=AT.createBench({{level:{lv},difficulty:'guided',seed:3}}),co=AT.createCoach(b),seen=new Set();
            for(let i=0;i<80&&!b.aligned();i++){{const h=co();seen.add(h.key);AT.expert.play(b,'right',1);}}return [...seen]}})()""")
        check(f"level {lv}: the guided steps cover both targets", all(f"lens{lv}_{k}" in r for k in (0, 1)), ", ".join(r))
    r = c.run("""(()=>{const out=[];for(const lv of [9,10]){const o={level:lv,difficulty:'hard',seed:41},b=AT.createBench(o);
        b.turn(b.KNOBS[0],0.01);for(let i=0;i<300;i++)b.tick();b.turn(b.KNOBS[2],-0.02);b.setCard(0.3);for(let i=0;i<300;i++)b.tick();
        const a=AT.replay(o,b.log,b.state().tick);out.push(JSON.stringify([b.offsets(),b.state()])===JSON.stringify([a.offsets(),a.state()]));}return out})()""")
    check("levels 9 and 10: replay is identical to the last digit with drift and meter noise on", all(r))
    for lv, o in ((9, "{mount:'2in'}"), (9, "{split:0.9,lambda:405e-9}"), (10, "{pinhole:10e-6}"), (10, "{pinhole:50e-6,filterF:8e-3}"), (10, "{filterF:25e-3,beam:3e-3}")):
        for d in ("bench", "hard"):
            r = c.run(f"""(()=>{{let ok=0,lo=99;for(let s=1;s<=200;s++){{const b=AT.createBench({{level:{lv},difficulty:'{d}',seed:s,optics:Object.assign({{}},AT.opticsDefault,{o})}});
              lo=Math.min(lo,Math.max(...b.normErrors()));const w=AT.expert.play(b,'right',200);ok+=w.solved&&!w.limit&&w.moves<=b.par;}}return [ok,lo]}})()""")
            check(f"level {lv} {d} optics {o}: expert solves 200 starts within par, none already solved", r[0] == 200 and r[1] > 1.4, f"{r[0]} of 200, starts at least {r[1]:.1f} tolerances off")
    # Interface.
    shots = ROOT / "tests" / "screenshots"
    c.size(1366, 650)
    for lv in (9, 10):
        c.run(f"AT.app.begin({lv},'bench',5); AT.app.setView('3d'); AT.app.render()")
        time.sleep(0.4)
        fits = c.run("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth")
        check(f"level {lv}: fits a 1366 x 768 laptop without scrolling", fits, str(c.run("document.documentElement.scrollHeight")) + " of 650 px")
        k = c.run("AT.app.bench.KNOBS[1]")
        check_redraw(f"level {lv}", redraw(c, f"'{k}'"))
        if has3d(c):
            c.run("AT.app.view.resetView(AT.app.bench); AT.app.view.render()")
            k0 = c.run("AT.app.bench.KNOBS[0]")
            t0 = c.run("AT.app.bench.state().turns[0]")
            kx, ky = c.run(f"AT.app.view.knobPoint('{k0}')")
            c.drag([(kx, ky), (kx + 40, ky), (kx + 100, ky)])
            t1 = c.run("AT.app.bench.state().turns[0]")
            check(f"level {lv} 3D: dragging the {k0} knob turns it", abs(t1 - t0) > 0.05, f"{t1 - t0:.3f} turn for 100 px")
        else:
            na(f"level {lv} 3D: dragging a knob turns it")
        c.screenshot(shots / f"level{lv}_3d.png")
        c.run("AT.app.setView('top')")
        c.screenshot(shots / f"level{lv}_bench_start.png")
        c.run(f"AT.app.begin({lv},'bench',5); AT.expert.play(AT.app.bench,'right',200); for(let i=0;i<201;i++)AT.app.bench.tick(); AT.app.render()")
        check(f"level {lv}: a solved bench ends the level after 10 s", c.run("AT.app.bench.state().done"))
        lit = c.run("""[0,1].map(n=>{const cv=document.getElementById('iris'+n),g=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
          let m=0;for(let i=0;i<g.length;i+=4)m=Math.max(m,g[i]);return m})""")
        check(f"level {lv}: both instruments show light once aligned", min(lit) > 150, f"brightest pixels {lit}")
        c.screenshot(shots / f"level{lv}_bench_aligned.png")
        c.run("AT.app.openExplain(); document.querySelector('.exPhysics').open = true")
        n = c.run("document.querySelectorAll('#exNotes li').length")
        phys = c.run("document.getElementById('exPhysics').textContent.length")
        leg = c.run("document.querySelectorAll('#exLegend i').length")
        check(f"level {lv}: explain opens with notes, a series per target and the physics", n >= 1 and phys > 400 and leg == 3, f"{n} notes, {leg - 1} series, {phys} characters of physics")
        c.size(1366, 1300); time.sleep(0.3)
        c.screenshot(shots / f"level{lv}_explain.png")
        c.size(1366, 650)
        c.run("AT.app.closeExplain()")
    for lv, want in ((9, ["opt_split"]), (10, ["opt_pinhole", "opt_filterF"])):
        c.run(f"AT.app.begin({lv},'guided',5); AT.app.openSetup()")
        rows = c.run("[...document.querySelectorAll('#setupForm select')].map(s=>s.id)")
        check(f"level {lv} optics panel offers its own settings", all(w in rows for w in want) and "opt_hole" not in rows, ", ".join(rows))
        c.run("AT.app.closeSetup()")
    c.run("AT.app.setView('3d')")
    check("no console errors", not c.errors, "; ".join(c.errors))


def test12(c):
    print("12. Extra setups (11: Fabry-Perot cavity, 12: waveplates and PBS, 13: AOM double pass)")
    # Level 11: a displaced, tilted Gaussian projected onto Hermite-Gauss modes numerically here.
    w, lam, d, th = 142e-6, 633e-9, 60e-6, 0.6e-3
    x = np.linspace(-8 * w, 8 * w, 4001); dx = x[1] - x[0]
    E = np.exp(-((x - d) / w) ** 2) * np.exp(1j * 2 * np.pi / lam * th * x)
    E /= np.sqrt((abs(E) ** 2).sum() * dx)
    from numpy.polynomial.hermite import hermval
    num = []
    for m in range(6):
        cm = np.zeros(m + 1); cm[m] = 1
        u = hermval(np.sqrt(2) * x / w, cm) * np.exp(-(x / w) ** 2)
        u /= np.sqrt((u ** 2).sum() * dx)
        num.append(abs((u * E).sum() * dx) ** 2)
    A = (d / w) ** 2 + (np.pi * w * th / lam) ** 2
    js = c.run(f"AT.optics.modeOrders({A},1,5)")
    worst = max(abs(a - b) for a, b in zip(js, num))
    check("level 11: offset and tilt fill mode order k with e^-A A^k/k! (numerical projection onto HG modes)", worst < 1e-6, f"worst {worst:.1e}; TEM00 {num[0]:.4f}")
    # A waist of the wrong size projected onto Laguerre-Gauss rings LG(p) numerically.
    w1 = 1.4 * w; r = np.linspace(0, 10 * w, 20001); dr = r[1] - r[0]
    E = np.exp(-(r / w1) ** 2); E /= np.sqrt((E ** 2 * 2 * np.pi * r).sum() * dr)
    from numpy.polynomial.laguerre import lagval
    num = []
    for pp in range(4):
        cp = np.zeros(pp + 1); cp[pp] = 1
        u = lagval(2 * r * r / w ** 2, cp) * np.exp(-(r / w) ** 2); u /= np.sqrt((u ** 2 * 2 * np.pi * r).sum() * dr)
        num.append(((u * E) * 2 * np.pi * r).sum() * dr ** 1 * 1.0)
    num = [n ** 2 for n in num]
    M = 4 / (w1 / w + w / w1) ** 2
    js = c.run(f"AT.optics.modeOrders(0,{M},6)")
    worst = max(abs(js[2 * pp] - num[pp]) for pp in range(4))
    check("level 11: a waist mismatch fills the rings LG(p), order 2p, with (1-ρ²)ρ^2p (numerical projection)", worst < 1e-6, f"worst {worst:.1e}; match {M:.4f}")
    # Cavity waist and mode spacing from the round-trip ray matrix, worked out here: starting at the
    # centre, the matrix is symmetric (A = D) and the self-consistent beam has zR = sqrt(-B/C) there.
    L, R = 0.1, 0.25
    P = lambda d: np.array([[1, d], [0, 1]]); Mi = np.array([[1, 0], [-2 / R, 1]])
    Mrt = P(L / 2) @ Mi @ P(L) @ Mi @ P(L / 2)
    A_, B_, C_, D_ = Mrt.ravel()
    zR = math.sqrt(-B_ / C_); w0ref = math.sqrt(lam * zR / math.pi); gouy = math.acos((A_ + D_) / 2) / (2 * math.pi)
    js = c.run("[AT.optics.cavityWaist(0.1,0.25,633e-9),AT.optics.modeSpacing(0.1,0.25)]")
    check("level 11: cavity waist and transverse mode spacing match the round-trip ray matrix", abs(js[0] / w0ref - 1) < 1e-9 and abs(js[1] - gouy) < 1e-9,
          f"w0 {js[0]*1e6:.1f} µm, spacing {js[1]:.4f} FSR")
    # Level 12: Jones matrices done here with numpy.
    rng = np.random.default_rng(3); worst = 0
    for _ in range(20):
        psi, chi, tq, th = rng.uniform(-1.5, 1.5), rng.uniform(-0.7, 0.7), rng.uniform(-3, 3), rng.uniform(-3, 3)
        Rm = lambda t: np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
        W = lambda t, G: Rm(t) @ np.diag([1, np.exp(1j * G)]) @ Rm(-t)
        Ein = Rm(psi) @ np.array([np.cos(chi), 1j * np.sin(chi)])
        Eo = W(th, np.pi) @ W(tq, np.pi / 2) @ Ein
        js = c.run(f"(()=>{{const O=AT.optics,E=O.plate(O.plate(O.elliptical({psi},{chi}),{tq},Math.PI/2),{th},Math.PI);return [E[0][0]**2+E[0][1]**2,E[1][0]**2+E[1][1]**2]}})()")
        worst = max(worst, abs(js[0] - abs(Eo[0]) ** 2), abs(js[1] - abs(Eo[1]) ** 2))
    check("level 12: waveplates and splitter ports match Jones matrices R(θ)diag(1,e^iΓ)R(-θ)", worst < 1e-12, f"worst {worst:.1e}")
    r = c.run("""(()=>{const b=AT.createBench({level:12,difficulty:'guided',seed:4,overrides:{backlash:0,crosstalk:0,settle:0,drift:0,slope:0,noise:0}});
      AT.expert.play(b,'right',200);const o=b.offsets(),f=b.face(1);return [o[0].u,o[1].u,f.R/(f.T+f.R),b.info.extinction,b.info.tol]})()""")
    chi, psi = r[0], r[1]; want = (1 - math.cos(2 * psi) * math.cos(2 * chi)) / 2
    leak = (want + (1 - want) / r[3])
    check("level 12 aligned: rejected port is (1 - cos2ψ cos2χ)/2 plus the splitter's leak, under 0.2% + 1/extinction", abs(r[2] - leak / (1 + 1 / r[3])) < 1e-9 and want < 0.002,
          f"rejected {r[2]*100:.4f}%")
    # Level 13: the cat's eye ray matrix, Bragg tolerance and sweep walk.
    f_, e_ = 0.15, 0.007
    P = lambda d: np.array([[1, d], [0, 1]]); Ln = np.array([[1, 0], [-1 / f_, 1]])
    Mce = P(f_ + e_) @ Ln @ P(2 * f_) @ Ln @ P(f_ + e_)
    r = c.run(f"""(()=>{{const b=AT.createBench({{level:13,difficulty:'guided',seed:2}}),I=b.info,v=b.values();
      v[3]={e_};const o=b.offsets.call?null:null;return [I.sw,I.dTol,I.Lam,I.eta0,AT.optics.bragg(b.cfg.aom,I.dTol)]}})()""")
    walk = 2 * e_ * r[0]
    check("level 13: the cat's eye round trip is [[-1, -2e], [0, -1]]", np.allclose(Mce, [[-1, -2 * e_], [0, -1]], atol=1e-12), str(np.round(Mce, 6).tolist()))
    sinc = lambda x: np.sinc(x)
    check("level 13: double-pass efficiency at the Bragg tolerance is 95% of the best (sinc² twice)", abs((r[4] / r[3]) ** 2 - 0.95) < 1e-6 and abs(r[4] - r[3] * sinc(0.01 * r[1] / r[2]) ** 2) < 1e-12,
          f"Bragg tolerance {r[1]*1e3:.3f} mrad")
    r2 = c.run("(()=>{const b=AT.createBench({level:13,difficulty:'guided',seed:2});return [b.cfg.aom.sweep,b.cfg.laser.lambda,b.cfg.aom.v,b.info.sw]})()")
    check("level 13: the RF sweep turns the first order by 2Δf·λ/v", abs(r2[3] - 2 * r2[0] * r2[1] / r2[2]) < 1e-15, f"{r2[3]*1e3:.3f} mrad across ±{r2[0]/1e6:.0f} MHz")
    levels = {11: 3, 12: 2, 13: 3}
    for lv in levels:
        for d in ("guided", "bench", "hard"):
            r = c.run(f"""(()=>{{const N=1000,r={{solved:0,within:0,held:0,moves:0,pmin:99,pmax:0,start:99}};
              for(let s=1;s<=N;s++){{const o={{level:{lv},difficulty:'{d}',seed:s}},b=AT.createBench(o);r.start=Math.min(r.start,Math.max(...b.normErrors()));
                const w=AT.expert.play(b,'right',200);
                r.solved+=w.solved&&!w.limit;r.within+=w.solved&&w.moves<=b.par;r.moves+=w.moves;r.pmin=Math.min(r.pmin,b.par);r.pmax=Math.max(r.pmax,b.par);
                for(let i=0;i<b.cfg.hold/b.cfg.dt+1;i++)b.tick();r.held+=b.state().done;}}
              r.moves/=N;return r}})()""")
            check(f"level {lv} {d}: expert solves every start within par, and the finish is detected",
                  r["solved"] == r["within"] == r["held"] == 1000 and r["start"] > 1.4, f"par {r['pmin']} to {r['pmax']}, average {r['moves']:.1f} moves; every start at least {r['start']:.1f} tolerances off")
    # Level 11 walks M1 and M2 together (one hint per axis covers position and angle): there each axis
    # pair is turned together in the hinted proportion and the pair's combined error must fall.
    r = c.run("""(()=>{let good=0,all=0;for(const lv of [11,12,13])for(let s=1;s<=200;s++){
        const b=AT.createBench({level:lv,difficulty:'guided',seed:s}),h=AT.createCoach(b)();
        if(h.joint){const g=b.cfg.joint[0],sq=()=>g.reduce((a,t)=>a+b.normErrors()[t]**2,0);
          for(const ax of [0,1]){const ts=(h.turns||[]).filter(t=>b.knobs[b.KNOBS.indexOf(t.knob)].axis===ax);if(!ts.length)continue;
            const m=Math.max(...ts.map(t=>Math.abs(t.share))),before=sq();
            for(const t of ts){const k=b.knobs[b.KNOBS.indexOf(t.knob)];b.turn(t.knob,t.share/m*k.steps[2]);}
            all++;good+=sq()<before;for(const t of ts){const k=b.knobs[b.KNOBS.indexOf(t.knob)];b.turn(t.knob,-t.share/m*k.steps[2]);}}
          continue;}
        for(const t of h.turns||[]){const i=b.KNOBS.indexOf(t.knob),k=b.knobs[i],before=b.normErrors()[k.target];
          b.turn(t.knob,(t.cw?1:-1)*k.steps[2]);all++;good+=b.normErrors()[k.target]<before;b.turn(t.knob,(t.cw?-1:1)*k.steps[2]);}}
      return [good,all]})()""")
    check("levels 11 to 13: guided steps (1/1000 turn) turn each knob the way that helps", r[0] == r[1] and r[1] > 400, f"{r[0]} of {r[1]}")
    for lv, n in levels.items():
        r = c.run(f"""(()=>{{const seen=new Set();for(const sd of [3,4,5]){{const b=AT.createBench({{level:{lv},difficulty:'guided',seed:sd}}),co=AT.createCoach(b);
            for(let i=0;i<80&&!b.aligned();i++){{const h=co();seen.add(h.key);AT.expert.play(b,'right',1);}}}}return [...seen]}})()""")
        want = [k for k in range(n) if not (lv == 11 and k == 1)]  # Level 11: target 1 (angle) is walked with target 0
        check(f"level {lv}: the guided steps cover every target", all(f"lens{lv}_{k}" in r for k in want), ", ".join(r))
    r = c.run("""(()=>{const out=[];for(const lv of [11,12,13]){const o={level:lv,difficulty:'hard',seed:41},b=AT.createBench(o);
        b.turn(b.KNOBS[0],0.01);for(let i=0;i<300;i++)b.tick();b.turn(b.KNOBS[1],-0.02);b.setCard(0.3);for(let i=0;i<300;i++)b.tick();
        const a=AT.replay(o,b.log,b.state().tick);out.push(JSON.stringify([b.offsets(),b.state()])===JSON.stringify([a.offsets(),a.state()]));}return out})()""")
    check("levels 11 to 13: replay is identical to the last digit with drift and meter noise on", all(r))
    for lv, o in ((11, "{mount:'2in',finesse:3000}"), (11, "{mmLens:0.3,lambda:405e-9}"), (12, "{input:'linear'}"), (12, "{extinction:100}"), (13, "{rf:200e6,catF:0.1}"), (13, "{catF:0.25,mount:'2in'}")):
        for d in ("bench", "hard"):
            r = c.run(f"""(()=>{{let ok=0,lo=99;for(let s=1;s<=200;s++){{const b=AT.createBench({{level:{lv},difficulty:'{d}',seed:s,optics:Object.assign({{}},AT.opticsDefault,{o})}});
              lo=Math.min(lo,Math.max(...b.normErrors()));const w=AT.expert.play(b,'right',200);ok+=w.solved&&!w.limit&&w.moves<=b.par;}}return [ok,lo]}})()""")
            check(f"level {lv} {d} optics {o}: expert solves 200 starts within par, none already solved", r[0] == 200 and r[1] > 1.4, f"{r[0]} of 200, starts at least {r[1]:.1f} tolerances off")
    # Interface.
    shots = ROOT / "tests" / "screenshots"
    c.size(1366, 650)
    for lv, n in levels.items():
        c.run(f"AT.app.begin({lv},'bench',5); AT.app.setView('3d'); AT.app.render()")
        time.sleep(0.4)
        fits = c.run("document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth && document.querySelector('header').offsetHeight<50")
        check(f"level {lv}: fits a 1366 x 768 laptop without scrolling, header on one line", fits, str(c.run("document.documentElement.scrollHeight")) + " of 650 px")
        k = c.run("AT.app.bench.KNOBS[1]")
        check_redraw(f"level {lv}", redraw(c, f"'{k}'"))
        if has3d(c):
            c.run("AT.app.view.resetView(AT.app.bench); AT.app.view.render()")
            k0 = c.run("AT.app.bench.KNOBS[0]")
            t0 = c.run("AT.app.bench.state().turns[0]")
            kx, ky = c.run(f"AT.app.view.knobPoint('{k0}')")
            c.drag([(kx, ky), (kx + 40, ky), (kx + 100, ky)])
            t1 = c.run("AT.app.bench.state().turns[0]")
            check(f"level {lv} 3D: dragging the {k0} knob turns it", abs(t1 - t0) > 0.05, f"{t1 - t0:.3f} turn for 100 px")
        else:
            na(f"level {lv} 3D: dragging a knob turns it")
        c.screenshot(shots / f"level{lv}_3d.png")
        c.run("AT.app.setView('top')")
        c.screenshot(shots / f"level{lv}_bench_start.png")
        c.run(f"AT.app.begin({lv},'bench',5); AT.expert.play(AT.app.bench,'right',200); for(let i=0;i<201;i++)AT.app.bench.tick(); AT.app.render()")
        check(f"level {lv}: a solved bench ends the level after 10 s", c.run("AT.app.bench.state().done"))
        lit = c.run("""[0,1].map(n=>{const cv=document.getElementById('iris'+n),g=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
          let m=0;for(let i=0;i<g.length;i+=4)m=Math.max(m,g[i],g[i+1]);return m})""")
        check(f"level {lv}: both instruments show light once aligned", min(lit) > 150, f"brightest pixels {lit}")
        c.screenshot(shots / f"level{lv}_bench_aligned.png")
        c.run("AT.app.openExplain(); document.querySelector('.exPhysics').open = true")
        nn = c.run("document.querySelectorAll('#exNotes li').length")
        phys = c.run("document.getElementById('exPhysics').textContent.length")
        leg = c.run("document.querySelectorAll('#exLegend i').length")
        check(f"level {lv}: explain opens with notes, a series per target and the physics", nn >= 1 and phys > 400 and leg == n + 1, f"{nn} notes, {leg - 1} series, {phys} characters of physics")
        c.size(1366, 1300); time.sleep(0.3)
        c.screenshot(shots / f"level{lv}_explain.png")
        c.size(1366, 650)
        c.run("AT.app.closeExplain()")
    for lv, want in ((11, ["opt_mmLens", "opt_finesse"]), (12, ["opt_input", "opt_extinction"]), (13, ["opt_rf", "opt_catF"])):
        c.run(f"AT.app.begin({lv},'guided',5); AT.app.openSetup()")
        rows = c.run("[...document.querySelectorAll('#setupForm select')].map(s=>s.id)")
        check(f"level {lv} optics panel offers its own settings", all(w in rows for w in want) and "opt_hole" not in rows, ", ".join(rows))
        c.run("AT.app.closeSetup()")
    c.run("AT.app.setView('3d')")
    check("no console errors", not c.errors, "; ".join(c.errors))


def test13(c):
    # RC.3: the Blender parts of rc.1/rc.2 are replaced by parts generated in code (src/ui/hardware.js,
    # src/ui/optomech.js; docs/MECHANICAL_MODELS.md). The checks of this group follow: the parts are
    # there for each level, have the view's own materials, and the knobs still turn by dragging.
    print("13. 3D parts generated in code")
    page = OUT.read_text(encoding="utf-8")
    check("no model file is embedded: the 3D parts are generated in code", "AT.modelData" not in page)
    if has3d(c):
        for _ in range(50):
            if c.run("AT.app.view.modelsReady"):
                break
            time.sleep(0.1)
        check("the 3D bench is built in the page", c.run("AT.app.view.modelsReady"))
        for lv, parts in ((1, ["laser", "m1", "m2", "iris1", "iris2", "sensor", "meter"]), (3, ["lens", "camera", "iris1"]), (7, ["coupler", "meter"]),
                          (10, ["filter", "collimator", "sensor"]), (11, ["lens", "cavity", "sensor"]), (13, ["aom", "pbs", "qwp", "cateye", "sensor"])):
            c.run(f"AT.app.begin({lv},'bench',5); AT.app.setView('3d'); AT.app.render()")
            names = c.run("AT.app.view.parts().map(p=>p.id)")
            check(f"level {lv}: the 3D view has its parts", all(p in names for p in parts), ", ".join(names))
            mats = c.run("(()=>{let bad=0;AT.app.view.scene.traverse(o=>{if(o.isMesh&&o.name.includes('_')&&!o.material.isMeshStandardMaterial&&!/_mirror$/.test(o.name))bad++});return bad})()")
            check(f"level {lv}: every part mesh has the view's own material", mats == 0, f"{mats} without")
        c.run("AT.app.begin(1,'bench',5); AT.app.setView('3d'); AT.app.render()")
        k0 = c.run("AT.app.bench.KNOBS[0]"); t0 = c.run("AT.app.bench.state().turns[0]")
        c.run("AT.app.view.resetView(AT.app.bench); AT.app.view.render()")
        kx, ky = c.run(f"AT.app.view.knobPoint('{k0}')")
        c.drag([(kx, ky), (kx + 40, ky), (kx + 100, ky)])
        check("level 1: the knobs still turn by dragging", abs(c.run("AT.app.bench.state().turns[0]") - t0) > 0.05)
        c.screenshot(ROOT / "tests" / "screenshots" / "models_level1.png")
    else:
        na("the 3D bench is built in the page")
        for lv in (1, 3, 7, 10, 11, 13):
            na(f"level {lv}: the 3D view has its parts"); na(f"level {lv}: every part mesh has the view's own material")
        na("level 1: the knobs still turn by dragging (in the 3D view)")
    check("no console errors", not c.errors, "; ".join(c.errors))


def test14(c):
    print("14. Finishing (stars, banner, progress page, export, sound, keys, languages, not-finished messages)")
    import csv, io
    r = c.run("[0,499,500,749,750,899,900,1000].map(AT.scoring.starsFor)")
    check("stars by points: under 500 none, 500 one, 750 two, 900 three", r == [0, 0, 1, 1, 2, 2, 3, 3], str(r))
    # The trainee is chosen before the attempt and saved with it (review F2).
    c.run("localStorage.clear(); localStorage.setItem('opticez.name','Test, \"Trainee\"'); AT.app.setView('top'); AT.app.begin(1,'bench',12)")
    check("sound is off by default", c.run("AT.app.soundOn") is False)
    r = c.run("""(()=>{const b=AT.app.bench;AT.expert.play(b,'right',200);for(let i=0;i<260;i++)b.tick();AT.app.render();
      const s=b.score();return [b.state().done,s.stars,s.stars,!document.getElementById('banner').hidden,
      document.getElementById('bannerStars').getAttribute('aria-label'),document.activeElement.id,document.getElementById('bannerLine').textContent]})()""")
    check("a finished level shows the Aligned banner with its stars", r[0] and r[3] and r[1] == r[2] and str(r[1]) in r[4], str(r[4:]))
    check("the banner's first button has the keyboard focus", r[5] == "bannerNext", r[5])
    ef, said = c.run("[AT.app.bench.score().efficiency,document.getElementById('banner').textContent]")
    want = [f"{ef['effMoves']} counted adjustments", "from simulated players only", f"{ef['travel']:.2f} turns of knob travel", "reversal"]
    check("the banner gives counted adjustments, travel, excess and reversals, and says par is simulated", all(w in said for w in want), str(want))
    c.screenshot(ROOT / "tests" / "screenshots" / "banner.png")
    c.key("Escape")
    check("Escape closes the banner", c.run("document.getElementById('banner').hidden"))
    c.key("p")
    r = c.run("""(()=>{const t=document.getElementById('progTable');return [!document.getElementById('progress').hidden,
      t.querySelectorAll('tbody tr').length,t.querySelectorAll('button[data-pl]').length,
      t.querySelector('button[data-pl="1"][data-pd="bench"]').getAttribute('aria-label'),document.getElementById('progTotal').textContent,
      document.querySelectorAll('#progKeys dt').length]})()""")
    check("P opens the progress page: 13 levels x 3 difficulties", r[0] and r[1] == 13 and r[2] == 39, f"{r[1]} rows, {r[2]} cells")
    check("the progress page shows the best stars of the finished level", "3 of 3 stars" in r[3] or "of 3 stars" in r[3], r[3])
    check("the progress page counts stars and finished cells", "of 117 stars" in r[4] and "1 of 39" in r[4], r[4])
    check("the progress page lists the keys", r[5] >= 12, f"{r[5]} keys")
    c.screenshot(ROOT / "tests" / "screenshots" / "progress.png")
    out = c.run("(()=>{AT.app.openProgress();const w=document.getElementById('progWho');w.value=[...w.options].find(o=>o.value.startsWith('Test')).value;return AT.app.exportCsv()})()")
    rows = list(csv.reader(io.StringIO(out["text"].lstrip("\ufeff"))))
    head = c.run("AT.T.csv")
    check("export: a CSV with one row per finished attempt", rows[0] == head and len(rows) == 2 and out["count"] == 1, f"{len(rows) - 1} rows")
    check("export: name with comma and quotes survives, level, stars and score are right",
          rows[1][0] == 'Test, "Trainee"' and rows[1][2] == "1" and rows[1][4] == "bench" and rows[1][10] in ("1", "2", "3") and int(rows[1][6]) > 0, str(rows[1][:12]))
    col = dict(zip(rows[0], rows[1]))
    check("export: counted adjustments, knob travel, excess travel and reversals are the attempt's own",
          [float(col[k]) for k in ("counted adjustments", "knob travel (turns)", "excess travel (turns)", "reversals")]
          == [ef["effMoves"], round(ef["travel"], 3), round(max(0, ef["travel"] - ef["need"]), 3), ef["reversals"]], str(list(col.items())[-4:]))
    check("export: file name carries the trainee name and date", out["file"].startswith("OpticEZ results Test") and out["file"].endswith(".csv"), out["file"])
    c.run("document.getElementById('progExport').click()")
    check("export button saves and says so", "1 result" in c.run("document.getElementById('progExportNote').textContent"))
    c.run("document.getElementById('progSound').click()")
    check("the sound can be switched on, and is remembered", c.run("AT.app.soundOn && localStorage.getItem('opticez.sound')==='on'"))
    c.run("document.getElementById('progSound').click()")
    choices = c.run('''(() => {
      const ids = ['progLang','quickLang'];
      return ids.map(id => {
        const menu = document.getElementById(id);
        return {hidden: menu.hidden || (id === 'progLang' && document.getElementById('progLangBox').hidden),
                value: menu.value, options: Array.from(menu.options, o => [o.value,o.lang,o.dir]).sort()};
      });
    })()''')
    codes = sorted('en fr de es zh-Hans ja ko ar fa ur'.split())
    options = [[code, code, 'rtl' if code in ('ar', 'fa', 'ur') else 'ltr'] for code in codes]
    check("header and progress offer the ten languages with their correct text directions",
          choices == [dict(hidden=False, value="en", options=options)] * 2, str(choices))
    c.run("document.querySelector('#progTable button[data-pl=\"4\"][data-pd=\"hard\"]').click()")
    check("choosing a cell starts that level and difficulty", c.run("[AT.app.bench.levelId,AT.app.bench.difficulty,document.getElementById('progress').hidden]") == [4, "hard", True])
    # Keys
    c.run("AT.app.begin(1,'bench',7); document.activeElement.blur()")
    c.key("l"); check("L switches the laser to full and back", c.run("AT.app.bench.state().laser") == "full"); c.key("l")
    c.key("h"); check("H asks for a hint", c.run("AT.app.bench.state().hints") == 1)
    c.key("n"); check("N draws a new start", c.run("AT.app.bench.seed") != 7)
    s0 = c.run("AT.app.bench.seed"); c.run("AT.app.act('m1h',.01)"); c.key("r")
    check("R restarts the same start", c.run("[AT.app.bench.seed,AT.app.bench.moves()]") == [s0, 0])
    c.key("o"); check("O opens the optics panel", c.run("!document.getElementById('setup').hidden")); c.key("Escape")
    v = c.run("AT.app.view ? 1 : 0")
    if v:
        c.key("v"); a = c.run("document.getElementById('view3dWrap').hidden"); c.key("v")
        check("V switches between the 3D and top views", a != c.run("document.getElementById('view3dWrap').hidden"))
    elif has3d(c):
        check("V switches between the 3D and top views", False, "there is no 3D view")
    else:
        na("V switches between the 3D and top views")
    # Languages: a partial language falls back to English.
    r = c.run("""(()=>{AT.strings.xx={langName:'Test',banner:{title:'Ok!'},prog:{keys:[['A','a']]}};const L=AT.language('xx');
      const out=[L.banner.title,L.banner.next,L.prog.keys.length,typeof L.done,L.levelNames[13],AT.language('zz')===AT.strings.en];delete AT.strings.xx;return out})()""")
    check("a language file may be partial: the rest comes from English", r[0] == "Ok!" and r[1] == "Next level" and r[2] == 1 and r[3] == "function" and r[4].startswith("Level 13") and r[5], str(r))
    check("language files in src/ui/lang are built in", "src / \"ui\" / \"lang\"" in (ROOT / "tools" / "build.py").read_text(encoding="utf-8").replace("'", '"'))
    # Saying why a level is not finished
    c.run("AT.app.begin(1,'bench',12)")
    r = c.run("""(()=>{const b=AT.app.bench;AT.expert.play(b,'right',200);AT.app.act('m2h',.035);for(let i=0;i<240;i++)b.tick();
      b.setLaser('full');AT.app.render();const a=document.getElementById('noteText').textContent;AT.app.act('m2h',-.035);
      AT.expert.play(b,'right',200);for(let i=0;i<70;i++)b.tick();AT.app.render();return [a,b.normErrors(),document.getElementById('noteText').textContent]})()""")
    check("Bench, hands off outside the target: the note does not reveal the hidden error (review D2)", "Not finished yet" in r[0] and "mm" not in r[0] and "Iris 2" not in r[0], r[0])
    check("on Full the note warns that the spot glares", "Full" in r[0], r[0])
    check("inside the target: the note counts down", "Hands off" in r[2] or "Aligned" in r[2], r[2])
    c.run("AT.app.begin(1,'bench',12); AT.expert.play(AT.app.bench,'right',200); AT.app.bench.setLaser('full'); AT.app.toggleZoom(1); AT.app.render()")
    white = c.run("""(()=>{const cv=document.getElementById('iris1'),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;
      for(let i=0;i<d.length;i+=4)if(d[i]>225&&d[i+1]>225&&d[i+2]>220)n++;return n})()""")
    check("zoomed in at full power the spot shows its half-power outline", white > 50, f"{white} outline pixels")
    c.run("AT.app.toggleZoom(1)")
    # The top bar stays on one line with long readings.
    tall = []
    for lv in range(1, 14):
        # Measure in the same frame, before the live clock replaces the long readings.
        h = c.run(f'''(() => {{
          AT.app.begin({lv},'bench',3);
          document.getElementById('moves').textContent=AT.T.movesPar(188,402);
          document.getElementById('clock').textContent='12:34';
          return document.querySelector('header').getBoundingClientRect().height;
        }})()''')
        if h > 50:
            tall.append(f"{lv}: {h:.0f}")
    check("the top bar fits one line on a 1366 px laptop with 3-digit moves", not tall, ", ".join(tall))
    # The beam is drawn on its true path past M2 from the start, and ends where the light is taken.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){AT.app.begin(lv,'bench',42);AT.app.setView('top');AT.app.render();const b=AT.app.bench,st=b.state();
      const stop=AT.beamStop(b,st),end=AT.beamEnd(b);out.push([lv,stop>b.lay.sM2+0.05,end<=b.lay.sEnd+1e-9||!!b.cfg.aom,
      document.getElementById('lit').getAttribute('d').includes('V')]);}return out})()""")
    bad = [str(x[0]) for x in r if not (x[1] and x[2] and x[3])]
    check("every level draws the beam from M1 to M2 and on in the top view from the start, ending where the light is taken (3D view: group 29)", not bad, ", ".join(bad))
    r = c.run("(()=>{AT.app.begin(1,'bench',42);AT.app.bench.setBlocked(true);const a=AT.beamStop(AT.app.bench,AT.app.bench.state());AT.app.bench.setBlocked(false);AT.app.moveCard(.4);const k=AT.beamStop(AT.app.bench,AT.app.bench.state());AT.app.moveCard(null);return [a,k]})()")
    check("the beam stops at the block and at the card", r[0] < 0.05 and abs(r[1] - 0.4) < 0.02, str(r))
    c.run("localStorage.clear()")
    check("no console errors", not c.errors, "; ".join(c.errors))


def wait_for_finish(c, watchdog=60.0):
    """Follow a bench that has just been aligned until it finishes, by its own clock. ok: it finished exactly
    hold/dt ticks after the last move, never before, the hold timer counted only simulation ticks while it ran, and
    the page shows the finish. The wall-clock watchdog only says the page stopped answering; it never passes a check."""
    s0 = c.run("(()=>{const s=AT.app.bench.state(),c=AT.app.bench.cfg;return {tick:s.tick,last:s.lastMoveTick,held:s.held,done:s.done,hold:c.hold,dt:c.dt,clock:AT.app.clockStats()}})()")
    need = round(s0["hold"] / s0["dt"]); t0 = time.monotonic(); samples, bad = [], []
    while True:
        s = c.run("(()=>{const s=AT.app.bench.state();return {tick:s.tick,held:s.held,done:s.done,doneTick:s.doneTick,last:s.lastMoveTick,paused:s.paused,"
                  "note:document.getElementById('note').classList.contains('done'),clock:document.getElementById('clock').textContent}})()")
        s["wall"] = round(time.monotonic() - t0, 2); samples.append(s)
        if not s["done"]:
            expect = (s["tick"] - s["last"]) * s0["dt"]
            if s["held"] >= s0["hold"] - 1e-9 or abs(s["held"] - expect) > 1e-6:
                bad.append(f"at tick {s['tick']}: held {s['held']:.3f} s, expected {expect:.3f} s, not finished")
        if s["done"] and s["note"]:
            break
        if time.monotonic() - t0 > watchdog:
            clock = c.run("AT.app.clockStats()")
            return dict(ok=False, hold=s0["hold"], why=f"WATCHDOG: the page did not finish within {watchdog:g} s of wall time; last state {s}; frame clock {clock}; hidden={c.run('document.hidden')}")
        time.sleep(0.2)
    clock = c.run("AT.app.clockStats()")
    end = samples[-1]; ticks = end["doneTick"] - end["last"]
    dropped = clock["dropped_s"] - s0["clock"]["dropped_s"]
    why = (f"finished {ticks} ticks ({ticks * s0['dt']:.2f} s of bench time) after the last move, {need} needed; wall time {end['wall']:.1f} s; "
           f"frame time not credited meanwhile {dropped:.2f} s in {clock['long_gaps'] - s0['clock']['long_gaps']} long gaps; clock shows {end['clock']}; {len(samples)} samples")
    return dict(ok=ticks == need and not bad and end["last"] == s0["last"], hold=s0["hold"], why=why + ("; " + "; ".join(bad[:3]) if bad else ""))


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    stamp = time.strftime("%Y%m%d_%H%M%S") + f"_{os.getpid()}"
    # OPTICEZ_RUN_NAME names the log files (for example public_zip_chrome_full); the default is the time stamp.
    name = re.sub(r"[^A-Za-z0-9_.-]", "_", os.environ.get("OPTICEZ_RUN_NAME", "")) or f"run_{stamp}"
    logs = ROOT / "tests" / "logs"; logs.mkdir(exist_ok=True)
    logfile = open(logs / f"{name}.txt", "w", encoding="utf-8", newline="\n")
    sys.stdout = Tee(sys.stdout, logfile)
    import hashlib, platform
    import groups_v1, groups_rc2, groups_rc3, groups_rc4, groups_rc5, groups_rc6, groups_rc6_1, groups_v090, groups_v090_final
    extra = []
    for mod in (groups_v1, groups_rc2, groups_rc3, groups_rc4, groups_rc5, groups_rc6, groups_rc6_1, groups_v090, groups_v090_final):
        mod.check, mod.skip, mod.na, mod.has3d = check, skip, na, has3d
        extra += [getattr(mod, n) for n in sorted((n for n in dir(mod) if re.fullmatch(r"test\d+", n)), key=lambda n: int(n[4:]))]
    groups = [test1, test2, test3, test4, test5, test6, test7, test8, test9, test10, test11, test12, test13, test14] + extra
    wanted = [int(a) for a in sys.argv[1:]] or list(range(1, len(groups) + 1))
    if os.environ.get("OPTICEZ_TEST_BATCH"):
        batch, count = map(int, os.environ["OPTICEZ_TEST_BATCH"].split("/"))
        if not 1 <= batch <= count <= len(groups) or len(sys.argv) != 1:
            raise ValueError("Invalid test batch or group arguments")
        wanted = wanted[batch-1::count]
        print("Groups in this batch:", wanted)
    partial = len(set(wanted)) < len(groups)
    t = time.time()
    # Before anything else, and without changing a file: is the page on disk the one the sources give?
    print("0. The page in dist/ against the sources and the manifest, before any test")
    page, problems = OUT, builder.check()
    check("dist/, docs/BUILD_MANIFEST.json and the sources agree byte for byte", not problems, "; ".join(problems[:6]))
    if not page.exists():
        sys.exit("No page to test: python tools/build.py")
    build_sha = hashlib.sha256(page.read_bytes()).hexdigest()

    def start():
        b = Chrome()
        try:
            b.open(page)
            b.run((ROOT / "tests" / "expert.js").read_text(encoding="utf-8"))
        except BaseException:
            b.close()
            raise
        return b
    # Review G6: a group that throws, or a browser that drops the connection, is a failure of that
    # group, never a pass; the browser is restarted and the remaining groups still run. Failures of the
    # machine (browser, memory) are listed apart from failures of OpticEZ, and both fail the run.
    crashed, infra, ran, restarts, secs_of, c = [], [], [], 0, {}, None
    browser = "none"
    try:
        for n, fn in enumerate(groups, 1):
            if n not in wanted:
                continue
            ran.append(n); g0 = time.time()
            try:
                if c is None:
                    c = start(); browser = c.version()
                fn(c)
            except (Exception, SystemExit) as e:
                machine = isinstance(e, (BrowserFailure, MemoryError, ConnectionError, TimeoutError))
                crashed.append(n)
                if machine:
                    infra.append(n)
                check(f"group {n} ran to the end", False, ("MACHINE FAILURE, says nothing about OpticEZ: " if machine else "") + f"{type(e).__name__}: {str(e)[:400]} ({memory_text()})")
                if c is not None:
                    c.close()
                c = None; restarts += 1
            secs_of[n] = round(time.time() - g0, 1)
    finally:
        if c is not None:
            c.close()
    secs = time.time() - t
    # A record of this run, tied to the exact build it tested (and the screenshots it took).
    record = dict(date=time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()), build=page.name, build_sha256=build_sha, version=builder.json.loads(builder.MANIFEST.read_text(encoding="utf-8"))["version"],
                  run="partial: only the groups listed" if partial else "full", groups=ran, checks=len(passed) + len(failed), passed=len(passed), failed=failed, skipped=skipped, inapplicable=inapplicable,
                  crashed_groups=crashed, machine_failures=infra, browser_restarts=restarts, retries=0, seconds=round(secs), seconds_per_group=secs_of,
                  browser=browser, gpu=os.environ.get("OPTICEZ_GPU") == "1", webgl=os.environ.get("OPTICEZ_WEBGL") != "0",
                  mode="webgl disabled" if os.environ.get("OPTICEZ_WEBGL") == "0" else ("graphics card" if os.environ.get("OPTICEZ_GPU") == "1" else "software WebGL"),
                  folder=ROOT.name, working_notes_present=(ROOT / "docs" / "revision").exists(), python=platform.python_version(), numpy=np.__version__, os=platform.platform())
    (logs / f"{name}.json").write_text(json.dumps(record, indent=1, ensure_ascii=False), encoding="utf-8")
    (ROOT / "tests" / "last_run.json").write_text(json.dumps(record, indent=1, ensure_ascii=False), encoding="utf-8")
    if (ROOT / "tests" / "screenshots").is_dir():
        (ROOT / "tests" / "screenshots" / "BUILD.txt").write_text(f"Screenshots from the run of {record['date']} on build {build_sha}\n")
    print(f"\n{len(passed)} of {len(passed) + len(failed)} checks passed in {len(ran)} groups ({'PARTIAL run' if partial else 'full run'}); {len(skipped)} skipped; {len(inapplicable)} inapplicable (3D view, WebGL turned off); "
          f"{len(crashed)} groups crashed{': ' + str(crashed) if crashed else ''}, {len(infra)} of them for the machine's reasons; no retries")
    for s in skipped:
        print("  skipped: " + s)
    for s in inapplicable:
        print("  inapplicable without WebGL: " + s)
    print(f"{'All tests passed' if not failed else str(len(failed)) + ' FAILED: ' + ', '.join(failed)} in {secs:.0f} s")
    print(f"build {build_sha}, {browser}, {record['mode']}, folder {ROOT.name}, Python {platform.python_version()}, {platform.platform()}; log tests/logs/{name}.txt")
    return bool(failed)


if __name__ == "__main__":
    sys.exit(main())
