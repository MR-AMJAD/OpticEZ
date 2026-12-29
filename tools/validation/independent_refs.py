"""Independent reference calculations for the OpticEZ physics engine (review Part G2).

Each check computes a quantity a second way, in Python with NumPy and SciPy, using a different
formulation from the engine (numerical quadrature, FFT, matrix products, library special functions),
and compares it with what the engine returns for the same inputs. The engine is loaded in Node.js
through tests/engine_node.js, or, without Node.js, in headless Chrome or Edge (tests/run_js.py);
nothing here calls an engine function to make the reference.

Usage: python tools/validation/independent_refs.py [--json out.json] [--md out.md]
Exit code 0 when every check is within its stated tolerance.
"""
import atexit, json, math, shutil, subprocess, sys, os, time
import numpy as np
from scipy import stats, special, integrate

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RESULTS = []


def browser(keep=[]):
    """One headless browser with the engine sources, started when first needed."""
    if not keep:
        sys.path.insert(0, os.path.join(ROOT, 'tests'))
        from chrome import Chrome
        from run_js import load_engine
        c = Chrome(); atexit.register(c.close); load_engine(c, ROOT); c.sock.settimeout(1800); keep.append(c)
    return keep[0]


def engine(js):
    """Evaluate a JavaScript expression with the engine loaded as AT; returns the JSON value."""
    code = "const AT=require(%s);const out=(()=>{%s})();process.stdout.write(JSON.stringify(out));" % (
        json.dumps(os.path.join(ROOT, 'tests', 'engine_node.js')), js)
    if not shutil.which('node'):
        return browser().run("(()=>{const out=(()=>{" + js + "})();return JSON.parse(JSON.stringify(out))})()")
    p = subprocess.run(['node', '-e', code], capture_output=True, text=True, timeout=600)
    if p.returncode:
        raise RuntimeError(p.stderr[-2000:])
    return json.loads(p.stdout)


def record(ref_id, what, method, n, worst, tol, unit='relative'):
    ok = bool(np.isfinite(worst) and worst <= tol)
    RESULTS.append(dict(id=ref_id, what=what, method=method, cases=n, worst=float(worst), tol=tol, unit=unit, ok=ok))
    print(f"  {'pass' if ok else 'FAIL'}  {ref_id} {what}: worst {worst:.2e} ({unit}, tolerance {tol:.0e}, {n} cases)")


# ---------------------------------------------------------------- R1 circular aperture
def r1_aperture():
    rng = np.random.default_rng(1)
    cases = [(float(rng.uniform(0.2, 4)), 1.0, float(rng.uniform(0, 5))) for _ in range(300)] + [(1.0, 1.0, 0.0), (3.0, 1.0, 0.0), (0.5, 1.0, 2.0)]
    js = engine("return %s.map(([R,w,r])=>AT.optics.apertureT(R,w,r))" % json.dumps(cases))
    # The intensity exp(-2 r^2/w^2) is a 2D normal with sigma = w/2, so r^2/sigma^2 is noncentral
    # chi-square with 2 degrees of freedom and noncentrality rho^2/sigma^2.
    ref = [stats.ncx2.cdf(4 * R * R / w / w, 2, 4 * r * r / w / w) if r > 0 else stats.chi2.cdf(4 * R * R / w / w, 2) for R, w, r in cases]
    record('R1', 'Gaussian through a circular hole (Levels 1, 2, 10)', 'SciPy noncentral chi-square CDF',
           len(cases), max(abs(a - b) for a, b in zip(js, ref)), 1e-9, 'absolute')


# ---------------------------------------------------------------- R2 fiber coupling, Level 7
def abcd_free(d): return np.array([[1.0, d], [0.0, 1.0]])
def abcd_lens(f): return np.array([[1.0, 0.0], [-1.0 / f, 1.0]])
def q_through(q, m): return (m[0, 0] * q + m[0, 1]) / (m[1, 0] * q + m[1, 1])


def r2_fiber():
    js = engine("""const out=[];for(const o of [{},{coupler:8e-3},{coupler:11e-3,lambda:532e-9}])for(let s=1;s<=4;s++){
      const b=AT.createBench({level:7,difficulty:'bench',seed:s,optics:Object.assign({},AT.opticsDefault,o)});
      const m=AT.fiberModel(b.cfg,b.level,b.lay,AT.makeRng(s),{laserPower:()=>1,st:{blocked:false,card:null}}),tol=b.offsets().map(x=>x.tol);
      const r=AT.makeRng(100+s);for(let k=0;k<6;k++){const v=[0,0,0,0,0].map(()=>r.range(-1,1));
        const sc=k?1:0, vv=[v[0]*2e-4*sc,v[1]*2e-4*sc,v[2]*2e-4*sc,v[3]*2e-4*sc,v[4]*3*m.info.zR*sc+m.info.zStar];
        out.push({v:vv,eta:m.compute(vv).eta,lambda:b.cfg.laser.lambda,w0:b.cfg.laser.waist,sLens:b.lay.sM2+b.cfg.fiber.at,
          f:b.cfg.fiber.f,L:b.cfg.fiber.at,D:b.lay.sM2-b.lay.sM1,wf:b.cfg.fiber.wf});}}return out""")
    worst = 0
    for c in js:
        lam, f, wf, v = c['lambda'], c['f'], c['wf'], c['v']
        k = 2 * np.pi / lam
        # Gaussian q by 2x2 matrix products from the laser waist.
        q = 1j * np.pi * c['w0'] ** 2 / lam
        q = q_through(q, abcd_free(c['sLens'])); q = q_through(q, abcd_lens(f)); q = q_through(q, abcd_free(f + v[4]))
        inv = 1 / q; w = math.sqrt(-lam / (np.pi * inv.imag)); Rinv = inv.real
        # Chief ray (offset, angle) by the same matrices, with the mirror kicks added between them.
        off = []
        for ax in (0, 1):
            ray = abcd_free(c['D']) @ np.array([0.0, v[ax]]); ray[1] += v[ax + 2]
            ray = abcd_free(f + v[4]) @ abcd_lens(f) @ abcd_free(c['L']) @ ray
            off.append(ray)
        # Numerical overlap on a 2D grid of the curved, offset, tilted beam with the fiber mode.
        span = 6 * max(w, wf) + max(abs(off[0][0]), abs(off[1][0]))
        x = np.linspace(-span, span, 801); X, Y = np.meshgrid(x, x)
        dx, dy, tx, ty = off[0][0], off[1][0], off[0][1], off[1][1]
        r2 = (X - dx) ** 2 + (Y - dy) ** 2
        E1 = np.exp(-r2 / w ** 2 - 1j * k * r2 * Rinv / 2 - 1j * k * (tx * X + ty * Y))
        E2 = np.exp(-(X ** 2 + Y ** 2) / wf ** 2)
        eta = abs((E1 * E2).sum()) ** 2 / ((abs(E1) ** 2).sum() * (abs(E2) ** 2).sum())
        worst = max(worst, abs(c['eta'] - eta))
    record('R2', 'Level 7 fiber coupling, curved offset tilted beam (all three couplers, 72 states)',
           'ABCD matrix products + 801x801 numerical complex-field overlap', len(js), worst, 1e-6, 'absolute')


# ---------------------------------------------------------------- R3 mirror geometry
def rot(axis, a):
    axis = np.asarray(axis, float) / np.linalg.norm(axis); K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def r3_mirror():
    worst = 0; n = 0
    for inc_deg in (0, 22.5, 45, 60):
        inc = math.radians(inc_deg)
        d = np.array([1.0, 0, 0]); nrm = np.array([-math.cos(inc), math.sin(inc), 0])  # beam in x, plane of incidence x-y
        out0 = d - 2 * d.dot(nrm) * nrm
        # Tilt axes: normal to the plane of incidence (z), and the in-plane axis lying in the surface.
        in_surface = np.cross(nrm, [0, 0, 1.0])
        js = engine("return [AT.optics.mirrorGain(0,%r),AT.optics.mirrorGain(1,%r)]" % (inc, inc))
        for ax_i, ax in enumerate(([0, 0, 1.0], in_surface)):
            h = 1e-6
            n1 = rot(ax, h) @ nrm; n2 = rot(ax, -h) @ nrm
            o1 = d - 2 * d.dot(n1) * n1; o2 = d - 2 * d.dot(n2) * n2
            gain = np.linalg.norm(o1 - o2) / (2 * h)  # numerical derivative of the beam direction
            worst = max(worst, abs(gain / js[ax_i] - 1)); n += 1
    record('R3', 'Beam deflection per mirror tilt, both axes, incidence 0 to 60 degrees',
           'Rodrigues rotation of the mirror normal, vector reflection, central difference', n, worst, 1e-6)
    # Level 1 pinhole crossings and walk ratio by independent ray matrices.
    rng = np.random.default_rng(3); cases = [[float(rng.uniform(0.1, 1)), float(rng.uniform(0.1, 1)), float(rng.uniform(0.1, 1)), float(rng.normal() * 1e-3), float(rng.normal() * 1e-3)] for _ in range(50)]
    js = engine("return %s.map(([D,a,b,t1,t2])=>[AT.optics.pinholePositions(D,a,b,t1,t2),AT.optics.walkRatio(D,a,b)])" % json.dumps(cases))
    worst = 0
    for (D, a, b, t1, t2), (pos, wr) in zip(cases, js):
        ray = abcd_free(D) @ np.array([0.0, t1]); ray[1] += t2
        p1 = (abcd_free(a) @ ray)[0]; p2 = (abcd_free(a + b) @ ray)[0]
        worst = max(worst, abs(pos[0] - p1) / max(1e-9, abs(p1)), abs(pos[1] - p2) / max(1e-9, abs(p2)))
        # Walk ratio: pinhole-2 motion per pinhole-1 motion for M1, divided by the same for M2.
        m1, m1a = abcd_free(a + b) @ abcd_free(D) @ [0, 1.0], abcd_free(a) @ abcd_free(D) @ [0, 1.0]
        m2, m2a = abcd_free(a + b) @ [0, 1.0], abcd_free(a) @ [0, 1.0]
        worst = max(worst, abs(wr / ((m1[0] / m1a[0]) / (m2[0] / m2a[0])) - 1))
    record('R3b', 'Level 1 pinhole crossings and walk ratio for any mirror angles', 'ray-matrix products', len(cases), worst, 1e-9)


# ---------------------------------------------------------------- R4 ABCD chains
def r4_abcd():
    rng = np.random.default_rng(4); chains = []
    for _ in range(100):
        el = []
        for _ in range(int(rng.integers(1, 7))):
            el.append(['free', float(rng.uniform(0.01, 1))] if rng.uniform() < 0.6 else ['lens', float(rng.choice([-1, 1]) * rng.uniform(0.02, 0.5))])
        chains.append(el)
    js = engine("""return %s.map(el=>{const m=AT.optics.system(el.map(([k,v])=>AT.optics[k](v)));
        const q=AT.optics.qThrough(AT.optics.qAtWaist(1e-3,633e-9),m);return [m,q.re,q.im]})""" % json.dumps(chains))
    worst = 0
    for el, (m, qr, qi) in zip(chains, js):
        M = np.eye(2)
        for k, v in el:
            M = (abcd_free(v) if k == 'free' else abcd_lens(v)) @ M
        q = q_through(1j * np.pi * 1e-6 / 633e-9, M)
        worst = max(worst, np.max(np.abs(np.array(m).reshape(2, 2) - M)) / max(1, np.max(np.abs(M))), abs(complex(qr, qi) - q) / abs(q))
    record('R4', 'ABCD system matrices and Gaussian q (Levels 3 to 7, 10, 11)', 'NumPy matrix products, complex q', len(chains), worst, 1e-10)
    # 4f relay: the angle-to-position term C is delta/(f1 f2) (Level 5).
    cases = [[float(a), float(b), float(c)] for a, b, c in rng.uniform([0.05, 0.05, -0.01], [0.3, 0.3, 0.01], (30, 3))]
    js = engine("return %s.map(([f1,f2,d])=>AT.optics.relayC(f1,f2,d))" % json.dumps(cases))
    worst = max(abs((abcd_lens(f2) @ abcd_free(f1 + f2 + d) @ abcd_lens(f1))[1, 0] - j) / abs(j) for (f1, f2, d), j in zip(cases, js))
    record('R4b', 'Level 5 relay power term C = delta/(f1 f2)', 'matrix product lens-gap-lens', len(cases), worst, 1e-9)


# ---------------------------------------------------------------- R5 spatial filter by FFT
def r5_filter():
    ripples = engine("return AT.filterRipples")
    cases = []
    for R in (1.0, 2.0, 3.5):
        for (ox, oy, Z) in ((0, 0, 0), (0.6, -0.3, 0), (0, 0, 1.5), (1.0, 0.5, 2.5), (-0.4, 1.2, 4.0), (2.5, 0, 0.5)):
            cases.append(dict(R=R, ox=ox, oy=oy, Z=Z))
    js = engine("return %s.map(o=>{const r=AT.optics.spatialFilter(Object.assign({ripples:AT.filterRipples,image:false},o));return [r.T,r.Tclean]})" % json.dumps(cases))

    def fft_T(o, N, dx, rip):
        x = (np.arange(N) - N / 2) * dx; X, Y = np.meshgrid(x, x)
        a = np.ones_like(X, dtype=complex)
        if rip:
            a = a + sum(amp * np.cos(2 * np.pi * (fx * X + fy * Y) + ph) for amp, fx, fy, ph in ripples)
        a = a * np.exp(-(1 + 1j * o['Z']) * (X ** 2 + Y ** 2))
        E = np.fft.fftshift(np.fft.fft2(np.fft.ifftshift(a)))
        u = np.fft.fftshift(np.fft.fftfreq(N, dx)); U, V = np.meshgrid(np.pi * u, np.pi * u)
        P = abs(E) ** 2
        return P[(U - o['ox']) ** 2 + (V - o['oy']) ** 2 <= o['R'] ** 2].sum() / P.sum()

    worst = worst_clean = conv = 0
    for o, (T, Tc) in zip(cases, js):
        t1 = fft_T(o, 1024, 1 / 16, True); t2 = fft_T(o, 2048, 1 / 16, True) if o['Z'] == 4.0 else t1
        conv = max(conv, abs(t1 - t2))
        worst = max(worst, abs(T - t1)); worst_clean = max(worst_clean, abs(Tc - fft_T(o, 1024, 1 / 16, False)))
    record('R5', 'Level 10 power through the pinhole, rippled beam, offset and defocus', 'NumPy 2D FFT of the input field (1024^2), hard circular mask',
           len(cases), worst, 5e-3, 'absolute')
    record('R5b', 'Level 10 clean-beam reference Tclean', 'same FFT without ripples', len(cases), worst_clean, 5e-3, 'absolute')
    record('R5c', 'FFT convergence of R5 (focal pixel halved: 2048^2 at the same input step)', 'grid refinement', 3, conv, 2e-3, 'absolute')


# ---------------------------------------------------------------- R6 Jones calculus, Level 12
def r6_jones():
    js = engine("""const out=[];for(let s=1;s<=6;s++)for(const inp of ['fiber','laser']){const b=AT.createBench({level:12,difficulty:'bench',seed:s,optics:Object.assign({},AT.opticsDefault,{input:inp})});
      const m=AT.polarModel(b.cfg,b.level,b.lay,AT.makeRng(s),{laserPower:()=>1,st:{blocked:false,card:null}}),r=AT.makeRng(50+s);
      for(let k=0;k<5;k++){const v=[r.range(-1.6,1.6),r.range(-1.6,1.6)],o=m.compute(v);
        out.push({v,T:o.T,R:o.R,psi0:m.info.psi0,chi0:m.info.chi0,eps:m.info.eps,pt:(1-m.info.eps)*o.T+m.info.eps*o.R,pr:m.info.eps*o.T+(1-m.info.eps)*o.R});}}return out""")

    def plate(t, G):
        c, s = math.cos(t), math.sin(t); Rm = np.array([[c, s], [-s, c]])
        return Rm.T @ np.diag([1, np.exp(1j * G)]) @ Rm  # textbook retarder, fast axis at t

    worst = energy = 0
    for c in js:
        p, x = c['psi0'], c['chi0']
        E = np.array([[math.cos(p), -math.sin(p)], [math.sin(p), math.cos(p)]]) @ np.array([math.cos(x), 1j * math.sin(x)])
        E = plate(c['v'][1], np.pi) @ plate(c['v'][0], np.pi / 2) @ E
        worst = max(worst, abs(c['T'] - abs(E[0]) ** 2), abs(c['R'] - abs(E[1]) ** 2))
        energy = max(energy, abs(c['pt'] + c['pr'] - 1))
    record('R6', 'Level 12 quarter- and half-wave plates on any input polarisation', 'NumPy Jones matrices R(-t) diag(1, e^iG) R(t)', len(js), worst, 1e-12, 'absolute')
    record('R6b', 'Level 12 energy: the two PBS ports sum to the input', 'sum of port powers', len(js), energy, 1e-12, 'absolute')


# ---------------------------------------------------------------- R7 Hermite-Gauss, Level 11
def r7_hg():
    lam = 1064e-9; k = 2 * np.pi / lam; wm = 300e-6
    rng = np.random.default_rng(7); cases = []
    for _ in range(24):
        w = wm * float(rng.uniform(0.6, 1.6)); R = float(rng.choice([1, -1]) * rng.uniform(0.3, 5))
        cases.append([w, R, float(rng.normal() * 0.5 * wm), float(rng.normal() * 0.5 * lam / (np.pi * wm)),
                      float(rng.normal() * 0.5 * wm), float(rng.normal() * 0.5 * lam / (np.pi * wm))])
    js = engine("""return %s.map(([w,R,dx,tx,dy,ty])=>{const a=AT.cavityHG(w,R,%r,dx,tx,%r,12),b=AT.cavityHG(w,R,%r,dy,ty,%r,12);
        return {px:a.p,py:b.p,ord:AT.cavityOrders(a.p,b.p,10).orders}})""" % (json.dumps(cases), wm, lam, wm, lam))
    x = np.linspace(-8 * wm, 8 * wm, 1601); h = x[1] - x[0]
    modes = [special.eval_hermite(n, math.sqrt(2) * x / wm) * np.exp(-x ** 2 / wm ** 2) for n in range(13)]
    modes = [m / math.sqrt((m ** 2).sum() * h) for m in modes]
    worst1 = worst2 = 0
    for (w, R, dx, tx, dy, ty), e in zip(cases, js):
        p = []
        for d, t in ((dx, tx), (dy, ty)):
            E = np.exp(-(x - d) ** 2 / w ** 2 - 1j * k * (x - d) ** 2 / (2 * R) - 1j * k * t * x)
            E = E / math.sqrt((abs(E) ** 2).sum() * h)
            p.append(np.array([abs((E * m).sum() * h) ** 2 for m in modes]))
        worst1 = max(worst1, np.max(abs(p[0] - e['px'])), np.max(abs(p[1] - e['py'])))
        ords = [sum(p[0][n] * p[1][N - n] for n in range(N + 1)) for N in range(11)]
        worst2 = max(worst2, max(abs(a - b) for a, b in zip(ords, e['ord'])))
    record('R7', 'Level 11 HG mode powers with mismatch, curvature, offset and tilt together (per axis, n <= 12)',
           'numerical projection on SciPy Hermite polynomials (1601 points)', len(cases), worst1, 1e-8, 'absolute')
    record('R7b', 'Level 11 transverse-order powers N = n + m (both axes misaligned and mismatched)', '2D product of the projections', len(cases), worst2, 1e-8, 'absolute')


# ---------------------------------------------------------------- R8 focal spot, Level 6
def r8_focal():
    cases = [dict(dx=0, dy=0, w=2, cu=0, cv=0, defocus=d) for d in (0, 0.05, 0.1, 0.2)] + [dict(dx=0.1, dy=-0.1, w=0.8, cu=0.05, cv=0, defocus=0), dict(dx=0, dy=0, w=0.8, cu=0, cv=0.1, defocus=0.05)]
    js = engine("return %s.map(o=>{const n=256,a=AT.optics.focalSpot(Object.assign({n,m:64},o));let mx=0,s=0;for(const v of a){mx=Math.max(mx,v);s+=v}return [mx,s]})" % json.dumps(cases))
    worst = 0
    for o, (peak, tot) in zip(cases, js):
        # Independent: peak of the focal intensity as the maximum over a fine image grid of the pupil
        # integral, sampled 4x finer than the engine, normalised the same way (by the pupil area).
        m = 256; n = 1024; g = (np.arange(n) - n / 2 + 0.5) / (m / 2); X, Y = np.meshgrid(g, -g)
        p2 = X ** 2 + Y ** 2; inside = p2 <= 1; rho = np.sqrt(p2); z = math.sqrt(8) * (3 * rho * p2 - 2 * rho)
        c = np.divide(X, rho, out=np.zeros_like(X), where=rho > 0); s = np.divide(Y, rho, out=np.zeros_like(Y), where=rho > 0)
        a = np.exp(-((X - o['dx']) ** 2 + (Y - o['dy']) ** 2) / o['w'] ** 2) * np.exp(2j * np.pi * (z * (o['cu'] * c + o['cv'] * s) + o['defocus'] * p2)) * inside
        F = abs(np.fft.fft2(a)) ** 2 / inside.sum() ** 2
        worst = max(worst, abs(peak / F.max() - 1))
    record('R8', 'Level 6 focal-spot peak (Strehl) with defocus and coma', 'NumPy FFT of a 4x finer pupil (256 px across)', len(cases), worst, 2e-2)


# ---------------------------------------------------------------- R9 AOM Bragg, Level 13
def r9_bragg():
    cases = [[float(L), float(d), float(F)] for L in (2e-3, 5e-3) for d in (0, 1e-4, 3e-4, -2e-4) for F in (80e6, 110e6)]
    js = engine("return %s.map(([L,d,F])=>AT.aomBragg({eta:0.8,length:L,v:4200,rf:F},d,F))" % json.dumps(cases))
    # Coupled-wave mismatch, written from the phase mismatch: Delta k L / 2 = pi L d / Lambda.
    ref = [0.8 * (np.sinc(L * d / (4200 / F))) ** 2 for L, d, F in cases]
    record('R9', 'Level 13 Bragg efficiency against angular mismatch', 'NumPy sinc of the phase mismatch', len(cases), max(abs(a - b) for a, b in zip(js, ref)), 1e-12, 'absolute')


# ================================================================ added for 1.0.0-rc.2
C0 = 299792458.0
MODEL = """const ENV=(card,blocked)=>({laserPower:()=>1,st:{blocked:!!blocked,card:card===undefined?null:card}});
  const mk=(fn,level,o,env,s=1)=>{const b=AT.createBench({level,difficulty:'bench',seed:s,optics:Object.assign({},AT.opticsDefault,o)});return {b,m:AT[fn](b.cfg,b.level,b.lay,AT.makeRng(s),env)}};
"""


# ---------------------------------------------------------------- R10 two-beam visibility, Levels 8 and 9
def r10_visibility():
    """Fields through 50:50 splitters written out, the phase of one arm scanned through a full turn, and
    the coherence of the source as a sum over its spectrum; the contrast is read off the fringes."""
    js = engine(MODEL + """const out=[];for(const source of ['hene','short'])for(const lambda of AT.opticsChoices.lambda){const env=ENV(),{b,m}=mk('michelsonModel',8,{source,lambda},env);
      for(const u of [0,0.3,-0.7,1,1.6])for(const [name,c] of [['none',null],['arm 1',(m.info.sBS+m.info.sArm)/2],['both',m.info.sBS-0.02]]){env.st.card=c;const f=m.face(m.compute([0,0,u*m.info.armTol]),0,false);
        out.push({dnu:m.info.source.dnu,opd:2*u*m.info.armTol,card:name,V:f.V,power:f.power,far:m.face(m.compute([0,0,0]),1,false).power})}}return out""")
    ph = np.linspace(0, 2 * np.pi, 3601); wV = wP = 0
    for c in js:
        nu = np.linspace(-4 * c['dnu'], 4 * c['dnu'], 8001); S = 2.0 ** (-(2 * nu / c['dnu']) ** 2)  # FWHM dnu
        g = (S * np.exp(2j * np.pi * nu * c['opd'] / C0)).sum() / S.sum()
        a1 = 0 if c['card'] != 'none' else 0.5; a2 = 0 if c['card'] == 'both' else 0.5  # t r = r t = 1/2 of the field
        I = a1 ** 2 + a2 ** 2 + 2 * a1 * a2 * (g * np.exp(1j * ph)).real
        V = (I.max() - I.min()) / (I.max() + I.min()) if I.max() > 0 else 0.0
        wV = max(wV, abs(V - c['V'])); wP = max(wP, abs(a1 ** 2 + a2 ** 2 - c['power']), abs(c['far'] - c['power']))
    record('R10', 'Level 8 fringe contrast with both arms, one arm and no arm, every source and wavelength', 'spectrum summed, one arm phase scanned, (max - min)/(max + min)', len(js), wV, 1e-6, 'absolute')
    record('R10b', 'Level 8 power on the screen and on the far card with both, one and no arm', 'field amplitudes 1/2 per arm, squared', len(js), wP, 1e-12, 'absolute')
    rng = np.random.default_rng(10); cs = [[float(a), float(b), float(g)] for a, b, g in rng.uniform(0, 1, (60, 3))] + [[0.0, 0.4, 0.9], [0.0, 0.0, 1.0]]
    e = engine("return %s.map(([a,b,g])=>{const r=AT.optics.twoBeam(a,b,g);return [r.V,r.max,r.min,r.mean]})" % json.dumps(cs)); w = 0
    for (a, b, g), r in zip(cs, e):
        I = a + b + 2 * math.sqrt(a * b) * g * np.cos(ph); V = (I.max() - I.min()) / (I.max() + I.min()) if I.max() > 0 else 0.0
        w = max(w, abs(V - r[0]), abs(I.max() - r[1]), abs(I.min() - r[2]), abs(I[:-1].mean() - r[3]))
    record('R10c', 'Contrast of two beams of any powers and coherence', 'phase scan', len(cs), w, 1e-6, 'absolute')


# ---------------------------------------------------------------- R11 Mach-Zehnder power, Level 9
def r11_mach_zehnder():
    """Two unitary 2x2 splitter matrices. Every arm blocked or free, every offered splitting ratio."""
    js = engine(MODEL + """const out=[];for(const split of AT.opticsChoices.split){const env=ENV(),{m}=mk('mzModel',9,{split},env),i=m.info;
      for(const [name,c] of [['none',null],['A',(i.sBS1+i.sMA)/2],['both',i.sBS1-0.02]]){env.st.card=c;const o=m.compute([0,0,0,0]),n=m.face(o,0,false),f=m.face(o,1,false);
        out.push({R:split,card:name,pA:n.pA,pB:n.pB,other:n.other,V:n.V,far:f.weights})}}return out""")
    w = wV = energy = 0; ph = np.linspace(0, 2 * np.pi, 3601)
    for c in js:
        r, t = math.sqrt(c['R']), math.sqrt(1 - c['R']); BS = np.array([[t, 1j * r], [1j * r, t]])
        arms = BS @ np.array([1.0, 0.0])
        if c['card'] != 'none': arms = arms * np.array([0, 1])   # arm A, passed by BS1, is stopped
        if c['card'] == 'both': arms = arms * 0
        A = BS @ (arms * [1, 0]); B = BS @ (arms * [0, 1])       # what each arm sends to each output
        # The watched output is the one arm A passes and arm B is reflected into.
        w = max(w, abs(c['pA'] - abs(A[0]) ** 2), abs(c['pB'] - abs(B[0]) ** 2), abs(c['other'][0] - abs(A[1]) ** 2), abs(c['other'][1] - abs(B[1]) ** 2), abs(c['far'][0] - c['pA']), abs(c['far'][1] - c['pB']))
        energy = max(energy, abs(c['pA'] + c['pB'] + sum(c['other']) - (abs(arms) ** 2).sum()))
        outs = np.array([abs(A[k] + B[k] * np.exp(1j * ph)) ** 2 for k in (0, 1)])
        energy = max(energy, np.max(abs(outs.sum(0) - (abs(arms) ** 2).sum())))   # the two ports, at any phase
        I = outs[0]; wV = max(wV, abs(((I.max() - I.min()) / (I.max() + I.min()) if I.max() > 0 else 0) - c['V']))
    record('R11', 'Level 9 power of each arm at both outputs, every splitter, arms free or blocked', 'unitary 2x2 splitter matrices', len(js), w, 1e-12, 'absolute')
    record('R11b', 'Level 9 energy: both outputs together carry what the free arms bring, at every phase', 'sum over ports', len(js), energy, 1e-12, 'absolute')
    record('R11c', 'Level 9 fringe contrast with unequal and blocked arms', 'phase scan of the matrix result', len(js), wV, 1e-6, 'absolute')


# ---------------------------------------------------------------- R12 fiber facet, Level 7
def r12_facet():
    """The facet's place added up from the bench's distances; a card is before it or not."""
    js = engine(MODEL + """const out=[];for(const coupler of AT.opticsChoices.coupler)for(const lambda of AT.opticsChoices.lambda){const env=ENV(),{b,m}=mk('fiberModel',7,{coupler,lambda},env),g=b.cfg.geometry;
      for(const dz of [-9e-5,-2e-5,0,2e-5,9e-5])for(const off of [-1e-3,-1e-5,-1e-7,1e-7,1e-5,1e-3])for(const from of ['zero','facet']){const base=g.laserToM1+g.D+b.cfg.fiber.at+coupler,card=base+(from==='facet'?dz:0)+off;env.st.card=card;
        const o=m.compute([0,0,0,0,dz]);out.push({base,dz,card,eta:o.eta,P:m.truePower(o),face:m.face(o,1,false).power,need:m.requiredEnd(o)})}}return out""")
    bad = sum((c['P'] > 0) != (c['card'] > c['base'] + c['dz']) or abs(c['P'] - (c['eta'] if c['card'] > c['base'] + c['dz'] else 0)) > 1e-15 or c['face'] != c['P'] for c in js)
    record('R12', 'Level 7: light in the fiber exactly when the card is behind the facet where it is now (stage both ways)', 'distances added up by hand', len(js), bad, 0, 'wrong cases')
    record('R12b', 'Level 7: the completion rule asks for the way free to that facet', 'same', len(js), max(abs(c['need'] - c['base'] - c['dz']) for c in js), 1e-12, 'm')
    # The whole game on a mastered bench: 40 random card places per start, hold run out at each.
    r = engine("""const out=[],r=AT.makeRng(12);for(let s=501;s<507;s++)for(const coupler of AT.opticsChoices.coupler){const o=Object.assign({},AT.opticsDefault,{coupler});
      for(let k=0;k<6;k++){const b=AT.createBench({level:7,difficulty:'guided',seed:s,optics:o});b.setCard(0.05);AT.expert.play(b,'right',400);const facet=b.cfg.geometry.laserToM1+b.cfg.geometry.D+b.cfg.fiber.at+coupler+b.values()[4],c=facet+(k<3?-1:1)*Math.pow(10,-r.range(2,6));
        b.setCard(c);for(let i=0;i<(b.cfg.hold+2)/b.cfg.dt;i++)b.tick();out.push([c-facet,b.state().done])}}return out""")
    record('R12c', 'Level 7 played to the end: finished exactly when the card is behind the facet (1 um to 1 cm away)', 'sign of card minus facet', len(r), sum(d != (x > 0) for x, d in r), 0, 'wrong cases')


# ---------------------------------------------------------------- R13 cavity fields, Level 11
def r13_cavity():
    """The field in an ideal symmetric two-mirror cavity as the sum of its round trips."""
    js = engine(MODEL + """const out=[];for(const finesse of AT.opticsChoices.finesse){const env=ENV(),{b,m}=mk('cavityModel',11,{finesse},env),i=m.info;for(const v of [[0,0,0,0,i.dStar],[1e-4,-5e-5,0,1e-4,i.dStar+0.02]]){const o=m.compute(v);
      for(const [name,c] of [['none',null],['before',i.sCav-0.01],['inside',i.sC],['behind',i.sExit+0.02]]){env.st.card=c;const f=[0,1].map(k=>m.face(o,k,false));
        out.push({F:finesse,name,eta:o.orders[0],meter:m.truePower(o),scope:f[0].power,mode:f[1].power,fields:f[0].fields,leak:name==='inside'?m.beamAt(o,c,{card:true}).power:0})}}}return out""")
    w = leak = 0
    for c in js:
        r = ((-math.pi + math.sqrt(math.pi ** 2 + 4 * c['F'] ** 2)) / (2 * c['F'])) ** 2  # F = pi sqrt(r)/(1 - r), solved for sqrt(r)
        n = np.arange(int(40 / (1 - r))); trans = abs(((1 - r) * r ** n).sum()) ** 2     # on resonance, all round trips in phase
        inc = 0 if c['name'] == 'before' else 1; T = 0 if c['name'] == 'inside' else trans * c['eta'] * inc
        det = 0 if c['name'] in ('before', 'inside', 'behind') else T
        w = max(w, abs(c['meter'] - det), abs(c['fields']['incident'] - inc), abs(c['fields']['transmitted'] - T), abs(c['fields']['detected'] - det), abs(c['scope'] - (1 if c['name'] == 'none' else 0)), abs(c['mode'] - c['scope']))
        if c['name'] == 'inside': leak = max(leak, abs(c['leak'] / (1 - r) - 1))
    record('R13', 'Level 11 incident, transmitted and detected light with the card before, inside and behind the cavity', 'sum over round trips of an ideal symmetric cavity', len(js), w, 1e-12, 'absolute')
    record('R13b', 'Level 11 light on a card inside the cavity (one pass of the entrance mirror, pi/F)', '1 - r from F = pi sqrt(r)/(1 - r)', len(js) // 4, leak, 2e-2)


# ---------------------------------------------------------------- R14 spatial filter delivery, Level 10
def r14_delivery():
    js = engine(MODEL + """const out=[],r=AT.makeRng(14);for(const pinhole of AT.opticsChoices.pinhole)for(const filterF of AT.opticsChoices.filterF)for(const lambda of [405e-9,633e-9]){const env=ENV(),{b,m}=mk('filterModel',10,{pinhole,filterF,lambda},env),i=m.info,g=b.cfg.geometry;
      for(let k=0;k<3;k++){const dz=k?r.range(-3,3)*i.zR:0,v=[k?r.range(-1,1)*i.Rp:0,k?r.range(-1,1)*i.Rp:0,dz],o=m.compute(v),sM=b.lay.sM2+b.cfg.meter.at,places=[i.sLens+dz-1e-3,i.sLens+dz+1e-3,i.sPin-1e-3,i.sPin+1e-3,i.sCol-1e-3,i.sCol+1e-3,sM-1e-3,sM+1e-3];
        env.st.card=null;const w=[i.sLens+dz-1e-6,i.sPin,i.sCol+0.05].map(s=>m.beamAt(o,s,false).w);
        for(const c of [null,...places]){env.st.card=c;out.push({c,sM,sL:i.sLens+dz,rel:o.rel,Rp:i.Rp,lambda,f:filterF,f2:b.cfg.filter.f2,waist:b.cfg.laser.waist,sL0:i.sLens,dz,w,P:m.truePower(o),cam:m.face(o,1,false).delivered,inp:m.face(o,0,false).power})}}}return out""")
    w = wr = wc = shift = 0
    for c in js:
        q = q_through(1j * np.pi * c['waist'] ** 2 / c['lambda'], abcd_free(c['sL0']))
        rad = lambda q: math.sqrt(-c['lambda'] / (np.pi * (1 / q).imag))
        w0 = c['lambda'] * c['f'] / (np.pi * rad(q)); wz = w0 * math.hypot(1, c['dz'] / (np.pi * w0 ** 2 / c['lambda']))
        T = stats.ncx2.cdf(4 * c['Rp'] ** 2 / wz ** 2, 2, max(1e-300, 4 * (c['rel'][0] ** 2 + c['rel'][1] ** 2) / wz ** 2))
        free = c['c'] is None or c['c'] > c['sM']; lit = c['c'] is None or c['c'] > c['sL']
        w = max(w, abs(c['P'] - T * free), abs(c['cam'] - T * free), abs(c['inp'] - lit))
        if c['c'] is None:
            # Radii by ABCD through both lenses. The engine's stage reads zero where the focus is on the
            # pinhole; the real focus lies a little behind f (the laser's beam still diverges at the lens),
            # so the lens stands that much further back here, and dz moves it from there.
            ql = q_through(1j * np.pi * c['waist'] ** 2 / c['lambda'], abcd_free(c['sL0'] + c['dz'])); qf = q_through(q_through(ql, abcd_lens(c['f'])), abcd_free(c['f']))
            shift = max(shift, abs(qf.real)); qp = 1j * qf.imag - c['dz']
            wr = max(wr, abs(c['w'][1] / rad(qp) - 1))
            if c['dz'] == 0: wc = max(wc, abs(c['w'][2] / rad(q_through(q_through(qp, abcd_free(c['f2'])), abcd_lens(c['f2']))) - 1))
    record('R14', 'Level 10 power delivered to the meter and the output camera, card before and behind every part', 'noncentral chi-square CDF times the free way', len(js), w, 1e-9, 'absolute')
    record('R14b', 'Level 10 beam radius at the pinhole against the focus error (engine: a collimated beam on the lens)', 'ABCD through the lens, focus error from the true focus', len(js) // 9, wr, 2e-2)
    record('R14c', 'Level 10 collimated radius at the output', 'ABCD through both lenses', len(js) // 27, wc, 2e-2)
    NOTES.append(f"Level 10 model form: the engine puts the focus exactly one focal length behind the lens; for the diverging laser beam it lies up to {shift * 1e6:.0f} um further on. The focus stage's zero is defined at the focus, so only the drawn lens position differs.")


# ---------------------------------------------------------------- R15 AOM double pass, Level 13
def r15_double_pass():
    js = engine(MODEL + """const out=[],r=AT.makeRng(15);for(const rf of AT.opticsChoices.rf)for(const catF of AT.opticsChoices.catF)for(const lambda of AT.opticsChoices.lambda){const env=ENV(),{b,m}=mk('aomModel',13,{rf,catF,lambda},env),i=m.info;
      for(let k=0;k<6;k++){const a=2*Math.PI*r.uniform(),q=k?1:0,v=[q*r.range(-1,1)*i.dTol,q*Math.cos(a)*i.yTol/(2*i.f),q*Math.sin(a)*i.yTol/(2*i.f),q*r.range(-1,1)*i.eTol],o=m.compute(v),dense=[];
        for(let j=0;j<=400;j++){const F=rf-i.sweep+2*i.sweep*j/400,df=F-rf,eta=AT.aomBragg(b.cfg.aom,v[0]-i.kappa*df/2,F),D=[2*i.f*v[1]-2*v[3]*i.kappa*df,2*i.f*v[2]];dense.push(eta*eta*Math.exp(-(D[0]**2+D[1]**2)/(i.w*i.w)))}
        out.push({v,at:o.at,dense,rf,sweep:i.sweep,f:catF,lambda,w:i.w,L:i.length,vs:i.v,eta0:i.eta0,Tmin:o.Tmin,P:m.truePower(o)})}}return out""")
    wd = wt = we = 0; miss = full = -1.0; n = 0
    for c in js:
        f, (d, ax, ay, e) = c['f'], c['v']; kap = c['lambda'] / c['vs']
        def T(F, coupled=False):
            df = F - c['rf']; t = kap * df
            # Out: AOM to lens f + e, lens, f to the mirror tilted by the angle ax (adds 2 ax), and back.
            ray = abcd_free(f) @ abcd_lens(f) @ abcd_free(f + e) @ np.array([0.0, t]); ray[1] += 2 * ax
            ray = abcd_free(f + e) @ abcd_lens(f) @ abcd_free(f) @ ray
            y = 2 * ay * f
            # Bragg: the wave scattered along the crystal, summed with its phase mismatch.
            z = (np.arange(4000) + 0.5) / 4000 * c['L']; dk = 2 * np.pi * (d - t / 2) / (c['vs'] / F)
            if coupled:
                g = math.asin(math.sqrt(c['eta0'])); x = dk * c['L'] / 2; s = math.hypot(g, x); eta = (g * math.sin(s) / s) ** 2
            else: eta = c['eta0'] * abs(np.exp(1j * dk * z).mean()) ** 2
            # Two equal beams, one displaced: the overlap of their fields, squared, by quadrature.
            X = np.linspace(-6, 6, 1201) * c['w']; ov = lambda s: (np.exp(-(X ** 2 + (X - s) ** 2) / c['w'] ** 2).sum() / np.exp(-2 * X ** 2 / c['w'] ** 2).sum()) ** 2
            return ray, eta, eta ** 2 * ov(ray[0]) * ov(y)
        ref = [T(a['F']) for a in c['at']]
        for a, (ray, eta, t2) in zip(c['at'], ref):
            wd = max(wd, abs(a['D'][0] - ray[0]) / c['w'], abs(ray[1] + kap * (a['F'] - c['rf']))); we = max(we, abs(a['eta'] - eta)); wt = max(wt, abs(a['T'] - t2)); n += 1
        wt = max(wt, abs(c['P'] - ref[1][2]))
        miss = max(miss, 1 - min(c['dense']) / c['Tmin'])
        ex = [T(a['F'], True)[2] for a in c['at']]; full = max(full, max(abs(x - r[2]) for x, r in zip(ex, ref)))
    record('R15', 'Level 13 output displacement (beam radii) and direction (rad) over the sweep', 'ray matrices out to the tilted mirror and back', n, wd, 1e-9, 'absolute')
    record('R15b', 'Level 13 efficiency of one pass over the sweep', 'phase-mismatched waves summed along the crystal', n, we, 1e-6, 'absolute')
    record('R15c', 'Level 13 double-pass power', 'efficiency squared times the displaced-beam overlap by quadrature', n, wt, 1e-6, 'absolute')
    record('R15d', 'Level 13 dense sweep, 401 frequencies: how far the power falls below the weakest of centre and both ends', 'dense frequency scan', len(js), max(0.0, miss), 1e-9)
    NOTES.append(f"Level 13 model form: the engine's weak-interaction efficiency eta0 sinc^2 against the full coupled-wave solution (Kogelnik) changes the double-pass power by at most {full:.3f} of the input inside the tolerances over the sweep. This is a limit of the model, not a numerical error.")


# ---------------------------------------------------------------- R16 the tolerances, after the new root finder
def r16_tolerances():
    """Every tolerance that has a formula of its own, for every offered optics, by SciPy's brentq."""
    from scipy.optimize import brentq
    js = engine("""const out=[],C=AT.opticsChoices,go=(level,o)=>AT.createBench({level,difficulty:'bench',seed:1,optics:Object.assign({},AT.opticsDefault,o)});
      for(const lambda of C.lambda)for(const beam of C.beam){for(const pinhole of C.pinhole)for(const filterF of C.filterF){const b=go(10,{lambda,beam,pinhole,filterF}),i=b.info;out.push({k:10,frac:b.cfg.filter.frac,w0:i.w0,zR:i.zR,Rp:i.Rp,t:[i.rhoTol,i.zTol]})}
        for(const rf of C.rf){const b=go(13,{lambda,beam,rf}),i=b.info;out.push({k:13,frac:b.cfg.aom.frac,Lam:i.Lam,L:i.length,t:[i.dTol]})}
        for(const coupler of C.coupler){const b=go(7,{lambda,beam,coupler}),i=b.info;out.push({k:7,lambda,wf:b.cfg.fiber.wf,f:b.cfg.fiber.f,share:i.share,worst:i.worst,zStar:i.zStar,sLens:b.lay.sM2+b.cfg.fiber.at,w0:b.cfg.laser.waist,t:i.tol})}}return out""")
    w = 0; n = 0; low = 1
    for c in js:
        if c['k'] == 10:
            T = lambda r, w: stats.ncx2.cdf(4 * c['Rp'] ** 2 / w ** 2, 2, 4 * r * r / w ** 2) if r > 0 else 1 - math.exp(-2 * c['Rp'] ** 2 / w ** 2)
            goal = c['frac'] * T(0, c['w0'])
            ref = [brentq(lambda r: T(r, c['w0']) - goal, 0, c['Rp'] + 8 * c['w0'], xtol=1e-16, rtol=1e-13), brentq(lambda z: T(0, c['w0'] * math.hypot(1, z / c['zR'])) - goal, 0, 1e4 * c['zR'], xtol=1e-16, rtol=1e-13)]
        elif c['k'] == 13:
            ref = [brentq(lambda d: np.sinc(c['L'] * d / c['Lam']) ** 4 - c['frac'], 0, c['Lam'] / c['L'], xtol=1e-16, rtol=1e-13)]
        else:  # closed-form overlap in one axis from the complex q (Gaussian integral), other axis unmoved
            lam, k, wf = c['lambda'], 2 * np.pi / c['lambda'], c['wf']
            def eta(d, t, dz):
                q = q_through(q_through(1j * np.pi * c['w0'] ** 2 / lam, abcd_free(c['sLens'])), abcd_free(c['f'] + c['zStar'] + dz) @ abcd_lens(c['f']))
                a = 1j * k / (2 * q); a2 = 1 / wf ** 2  # field exp(-i k x^2/(2q)) has Re(a) = 1/w^2
                ov = lambda d, t: abs(np.sqrt(np.pi / (a + a2)) * np.exp((2 * a * d - 1j * k * t) ** 2 / (4 * (a + a2)) - a * d * d)) ** 2 / (np.pi / 2 / math.sqrt(a.real * a2))
                return ov(d, t) * ov(0, 0)
            m = eta(0, 0, 0); zR = np.pi * wf ** 2 / lam
            ref = [brentq(lambda d: eta(d, 0, 0) / m - c['share'], 0, 3 * wf, xtol=1e-18, rtol=1e-13), brentq(lambda t: eta(0, t, 0) / m - c['share'], 0, 3 * lam / (np.pi * wf), xtol=1e-18, rtol=1e-13),
                   min(brentq(lambda z: eta(0, 0, s * z) / m - c['share'], 0, 4 * zR, xtol=1e-18, rtol=1e-13) for s in (1, -1))]
            low = min(low, c['worst'])
        w = max(w, max(abs(a / b - 1) for a, b in zip(c['t'], ref))); n += len(ref)
    record('R16', 'Tolerances of Levels 7, 10 and 13 for every beam, wavelength and optic', 'the same condition solved with SciPy brentq on an independent formula', n, w, 1e-6)
    record('R16b', 'Level 7: the worst mix of the three tolerances keeps at least 90% of the best', 'shortfall below 0.9', len(js), max(0.0, 0.9 - low), 1e-9, 'absolute')


NOTES = []


def main():
    t0 = time.time()
    print("Independent reference calculations (Python %s, NumPy %s, SciPy %s)" % (sys.version.split()[0], np.__version__, __import__('scipy').__version__))
    for f in (r1_aperture, r2_fiber, r3_mirror, r4_abcd, r5_filter, r6_jones, r7_hg, r8_focal, r9_bragg,
              r10_visibility, r11_mach_zehnder, r12_facet, r13_cavity, r14_delivery, r15_double_pass, r16_tolerances):
        try:
            f()
        except Exception as e:  # a crashed reference is a failure, never a pass
            RESULTS.append(dict(id=f.__name__, what='crashed', method=str(e)[:300], cases=0, worst=float('nan'), tol=0, unit='', ok=False))
            print(f"  FAIL  {f.__name__} crashed: {e}")
    bad = [r for r in RESULTS if not r['ok']]
    for t in NOTES:
        print("  note  " + t)
    print(f"{len(RESULTS) - len(bad)} of {len(RESULTS)} reference checks pass in {time.time() - t0:.0f} s")
    args = sys.argv[1:]
    if '--json' in args:
        json.dump(dict(results=RESULTS, notes=NOTES, python=sys.version.split()[0], numpy=np.__version__), open(args[args.index('--json') + 1], 'w'), indent=1)
    if '--md' in args:
        with open(args[args.index('--md') + 1], 'w') as fh:
            fh.write("| Id | Quantity | Independent method | Cases | Worst difference | Tolerance | Result |\n|---|---|---|---|---|---|---|\n")
            for r in RESULTS:
                fh.write(f"| {r['id']} | {r['what']} | {r['method']} | {r['cases']} | {r['worst']:.2e} ({r['unit']}) | {r['tol']:.0e} | {'pass' if r['ok'] else 'FAIL'} |\n")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
