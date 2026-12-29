"""Compare the engines of two or more built OpticEZ pages, number for number:

    python tools/engine_compare.py OUT.json PAGE.html [PAGE.html ...]

For each page, in Chrome or Edge (tests/chrome.py; BROWSER_PATH picks the browser): the rc.3 root-solver evidence,
every root the engine finds on 1,404 benches (every optics choice of Levels 7, 10, 11, 12 and 13 on Guided, Bench
and Hard), and on all 13 levels x 3 difficulties x seeds 1 to 12 (468 benches) the start, the tolerances, what every
instrument receives, then the same after the scripted expert has played and 200 more ticks, with completion and
score. Two pages agree when their SHA-256 digests of all this are equal; OUT.json keeps the numbers themselves.
Paths come from the arguments; nothing here depends on where this folder lies. No Node.js is needed."""
import os, sys, time, json, hashlib
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tests"))
from chrome import Chrome
JS = r"""(()=>{
const O = AT.optics, C = AT.opticsChoices;
// 1. The rc.3 solver evidence (the before-and-after script kept with the review notes), run in the page.
const f1 = x => 1e9 * (x - 0.5) + (x < 0.5 ? -1 : 1), show = r => JSON.stringify(Object.assign({}, r, { x: String(r.x), residual: String(r.residual) }));
const out = { counter: [show(O.solveRoot(f1, 0, 1)), show(O.solveRoot(x => x, -1e308, 1e308))] };
const org = O.rootOf, calls = {}, xs = []; let evals = 0;
O.rootOf = (fn, lo, hi, what, opts) => { let n = 0; const x = org(z => { n++; return fn(z); }, lo, hi, what, opts), r = Math.abs(fn(x)), c = calls[what] = calls[what] || { calls: 0, worstResidual: 0, mostEvaluations: 0 };
  c.calls++; c.worstResidual = Math.max(c.worstResidual, r); c.mostEvaluations = Math.max(c.mostEvaluations, n); evals += n; xs.push(x); return x; };
const keys = { 7: ['coupler'], 10: ['pinhole', 'filterF'], 11: ['mmLens', 'finesse'], 12: ['input', 'extinction'], 13: ['rf', 'catF'] };
function* combos(k, i = 0, o = {}) { if (i === k.length) { yield Object.assign({}, o); return; } for (const v of C[k[i]]) { o[k[i]] = v; yield* combos(k, i + 1, o); } }
const tol = []; let n = 0;
for (const lv of Object.keys(keys)) for (const c of combos(['beam', 'lambda'].concat(keys[lv]))) for (const d of ['guided', 'bench', 'hard']) {
  const b = AT.createBench({ level: +lv, difficulty: d, seed: 1 + n++ % 7, optics: Object.assign({}, AT.opticsDefault, c) });
  tol.push(b.offsets().map(o => [o.tol, o.tolU, o.tolV]), b.values());
}
O.rootOf = org;
out.solver = { benches: n, roots: xs.length, evals, calls, data: JSON.stringify([xs, tol]) };
// 2. Every level, difficulty and seeds 1 to 12 with the default optics: start, tolerances, what each instrument
// receives, and the same after the reference expert has played (deterministic), with 200 ticks of drift and meter.
const clean = v => JSON.parse(JSON.stringify(v, (k, x) => typeof x === 'number' && !isFinite(x) ? String(x) : x instanceof Float32Array || x instanceof Float64Array ? Array.from(x) : x));
const benches = [];
for (let lv = 1; lv <= 13; lv++) for (const d of ['guided', 'bench', 'hard']) for (let s = 1; s <= 12; s++) {
  const b = AT.createBench({ level: lv, difficulty: d, seed: s, optics: AT.opticsDefault }), faces = () => b.planes.map((p, i) => clean(b.face(i, false)));
  const e = { lv, d, s, par: b.par, parReal: b.parReal, offsets: clean(b.offsets()), values: clean(b.values ? b.values() : null), faces: faces() };
  AT.expert.play(b, 'right', 400); for (let t = 0; t < 200; t++) b.tick();
  e.after = { offsets: clean(b.offsets()), faces: faces(), state: clean(b.state()), score: b.state().done ? clean(b.score({})) : null };
  benches.push(e);
}
out.benches = JSON.stringify(benches);
out.app = AT.VERSION;
return out;
})()"""
res = {}
for h in sys.argv[2:]:
    c = Chrome(800, 600)
    try:
        c.open(Path(h)); time.sleep(1)
        r = c.run(JS)
        if c.errors: print("errors", c.errors[:3])
    finally:
        c.close()
    for k in ("data",):
        r["solver"]["sha256"] = hashlib.sha256(r["solver"].pop("data").encode()).hexdigest()
    r["benches_sha256"] = hashlib.sha256(r["benches"].encode()).hexdigest(); r["html_sha256"] = hashlib.sha256(Path(h).read_bytes()).hexdigest(); res[Path(h).name + " " + r["html_sha256"][:12]] = r
    print(h, r["app"], r["solver"]["benches"], r["solver"]["roots"], r["solver"]["evals"], r["solver"]["sha256"][:16], r["benches_sha256"][:16])
Path(sys.argv[1]).write_text(json.dumps(res, indent=1), encoding="utf-8")
