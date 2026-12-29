"""Performance of a built OpticEZ page, measured the same way every time (rc.6 corrections of the rc.5 tool).

    python tools/measure_performance.py [--html PAGE] [--out DIR] [--browser PATH] [--mode gpu|software|nowebgl]
                                        [--repeats N] [--levels 7:high,7:medium,...] [--size 1920x1080]

Paths default to this folder (dist/AlignmentTrainer.html, docs/performance/). Chrome or Edge is driven through
tests/chrome.py (Python standard library only; no Node.js). Each run starts a fresh browser profile, so the first
load is cold; the warm figure is a reload in the same profile.

What the start-up figures describe (rc.6, after the independent rc.5 review): OpticEZ always opens on its default
experiment (Level 1); it has no way to start straight into another experiment, and none is added for benchmarking.
So every figure before "requested experiment" is the DEFAULT START-UP (Level 1) at the requested graphics quality,
whatever level the run is for; the requested level is then loaded and timed separately.

Per run (each run is one fresh browser), times from navigation start unless said otherwise:
  navigation_to_dom_ms          DOMContentLoaded (Navigation Timing)
  navigation_to_load_ms         the load event
  app_initialized_ms            AT.app exists (OpticEZ's scripts have run)
  default_models_ms             the default experiment's 3D models exist (view.modelsReady)
  default_render_submitted_ms   the first 3D render call after that has returned (commands handed to WebGL)
  default_render_completed_ms   a WebGL2 fence placed after that render call has signalled: the GPU finished it
                                (where fences exist; this is not the moment the picture reaches the screen)
  default_animation_frame_ms    two animation-frame callbacks after the models: the rc.5 "first frame" estimate
  controls_present_ms           the knob buttons exist in the DOM
  controls_visible_ms           a knob control is visible (laid out, not hidden) and enabled
  first_input_ms                a real key press (ArrowRight, sent through the browser's input pipeline) reached the
                                page and OpticEZ accepted it: the move count and the knob's turns changed
  first_response_ms             the first animation frame after that key in which the page shows the move (the move
                                counter on screen has changed)
  first_beam_change_ms          the first animation frame after that key in which the instrument picture and the
                                optical state (the beam errors) have both changed; missing for a run where the first
                                turn only takes up the mount's backlash, which moves no beam (recorded in "notes")
  requested_experiment_load_ms  AT.app.begin(level) for the requested level until its models exist and a render has
                                been submitted and completed (fence), measured from the call, not from navigation
  quality_rebuild_ms            the scene rebuilt at the requested quality until a render has completed (fence)
  warm_reload_models_ms         a reload in the same profile, until the default models exist again
  instrument_redraw_ms          one knob step and AT.app.render(), 120 times (the instruments and both bench views)
  js_submit_ms                  CPU time of each 3D render call while the camera turns (8 s)
  gpu_ms                        GPU time of the same frames (EXT_disjoint_timer_query_webgl2, where the browser has it)
  frame_interval_ms             time between animation-frame callbacks over the same 8 s
  js_heap_mb                    performance.memory.usedJSHeapSize: the JavaScript heap only, not the browser's memory
Not measured: when a frame is physically shown on the display (no browser interface gives that).
Level and quality are set before anything is timed (the TIMED section below).

A run whose browser stops answering for 120 s is started again in a fresh browser (at most twice per figure); every
such restart is listed under browser_stalls, and the failed attempt is kept there; figures come from complete runs.

Each figure is given as n, median, p95 and max over the repeated runs (or over the frames of all runs). Nothing here
promises a frame rate: frame intervals depend on the display, the browser's own throttling and the machine.
"""
import argparse, hashlib, json, os, platform, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))

ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
ap.add_argument("--html", default=str(ROOT / "dist" / "AlignmentTrainer.html"))
ap.add_argument("--out", default=str(ROOT / "docs" / "performance"))
ap.add_argument("--browser", default=os.environ.get("BROWSER_PATH", ""))
ap.add_argument("--mode", choices=["gpu", "software", "nowebgl"], default="gpu")
ap.add_argument("--repeats", type=int, default=3)
ap.add_argument("--levels", default="7:high,7:medium,7:low,1:high,8:high,11:high,12:high,13:high")
ap.add_argument("--size", default="1920x1080")
a = ap.parse_args()
if a.browser:
    os.environ["BROWSER_PATH"] = a.browser
os.environ["OPTICEZ_GPU"] = "1" if a.mode == "gpu" else "0"
import chrome  # noqa: E402  (reads OPTICEZ_GPU when a browser starts)

PAGE = Path(a.html).resolve()
import re  # noqa: E402
_v = re.search(r'app: ?.([0-9][^"\']*)', PAGE.read_text(encoding="utf-8", errors="replace"))
TAG = _v.group(1).split("-")[-1].replace(".", "") if _v else "page"  # rc6 for 1.0.0-rc.6
W, H = (int(x) for x in a.size.lower().split("x"))
_Popen = subprocess.Popen


def launcher(args, **k):
    # GPU: a visible window, so the browser does not throttle frames of a hidden page. Without WebGL: WebGL and 3D off.
    if a.mode == "gpu":
        args = [x for x in args if x != "--headless=new"] + ["--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"]
    if a.mode == "nowebgl":
        args = args[:-1] + ["--disable-webgl", "--disable-3d-apis"] + args[-1:]
    return _Popen(args, **k)


chrome.subprocess.Popen = launcher

# Marks set by the page itself from the first moment, before OpticEZ's own scripts run.
EARLY = r"""(()=>{const t=window.__perf={};let hooked=false;
  const fence=(gl,key)=>{if(!gl||!gl.fenceSync){t[key]=null;return}const s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();(function p(){const v=gl.getSyncParameter(s,gl.SYNC_STATUS);if(v===gl.SIGNALED){t[key]=performance.now();gl.deleteSync(s)}else setTimeout(p,0)})()};
  addEventListener('keydown',e=>{if(e.key==='ArrowRight'&&!t.key){const A=AT.app,s=A.bench.state();t.key=e.timeStamp;t.keyBefore={moves:s.moves,turns:s.turns.slice(),err:A.bench.normErrors().slice(),img:document.getElementById('iris0').toDataURL(),movesText:document.getElementById('moves').textContent};
    requestAnimationFrame(function r(){if(t.accepted===undefined){const s=AT.app.bench.state();t.accepted=s.moves>t.keyBefore.moves&&s.turns.some((x,i)=>x!==t.keyBefore.turns[i])?performance.now():null}
      const now=performance.now();if(!t.response&&document.getElementById('moves').textContent!==t.keyBefore.movesText)t.response=now;
      if(!t.beam&&document.getElementById('iris0').toDataURL()!==t.keyBefore.img&&AT.app.bench.normErrors().some((x,i)=>x!==t.keyBefore.err[i]))t.beam=now;
      if(!(t.response&&t.beam)&&now-t.key<5000)requestAnimationFrame(r)})}},true);
  (function w(){const A=window.AT&&AT.app;if(A&&!t.app)t.app=performance.now();
  if(A&&A.view&&A.view.modelsReady&&!hooked){hooked=true;t.models=performance.now();const V=A.view,org=V.render;
    V.render=function(){const r=org.apply(this,arguments);if(!t.submitted){t.submitted=performance.now();V.render=org;fence(document.getElementById('view3d').getContext('webgl2'),'completed')}return r};
    requestAnimationFrame(()=>requestAnimationFrame(()=>{t.frame=performance.now()}))}
  if(A&&!t.controls&&document.querySelector('#knobs button'))t.controls=performance.now();
  if(A&&!t.visible){const b=[...document.querySelectorAll('#knobs button, #knobs .dial')].find(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.disabled&&getComputedStyle(e).visibility!=='hidden'});if(b)t.visible=performance.now()}
  if(!((t.frame&&t.completed!==undefined&&t.visible)||(A&&!A.view&&t.visible)))requestAnimationFrame(w)})();})()"""

FRAMES = r"""(async()=>{const A=AT.app,V=A.view;if(!V)return JSON.stringify({});const cv=document.getElementById('view3d'),gl=cv.getContext('webgl2'),ext=gl&&gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const cpu=[],gpu=[],gap=[],open=[];let last=null,on=false;const org=V.render.bind(V);V.controls.autoRotate=true;V.controls.autoRotateSpeed=4;
 V.render=function(){if(!on)return org();let q=null;if(ext){q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);}const t=performance.now();const r=org();cpu.push(performance.now()-t);if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);open.push(q);}
  while(open.length&&gl.getQueryParameter(open[0],gl.QUERY_RESULT_AVAILABLE)){const x=open.shift();if(!gl.getParameter(ext.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(x,gl.QUERY_RESULT)/1e6);gl.deleteQuery(x);}return r;};
 on=true;await new Promise(done=>{const t0=performance.now();const f=t=>{if(last!==null)gap.push(t-last);last=t;t-t0<8000?requestAnimationFrame(f):done();};requestAnimationFrame(f);});on=false;V.render=org;V.controls.autoRotate=false;
 const e=gl.getExtension('WEBGL_debug_renderer_info');return JSON.stringify({cpu,gpu,gap,renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'',canvas:[cv.width,cv.height]})})()"""

REDRAW = r"""(async()=>{const A=AT.app,k=A.bench.KNOBS[0],f=()=>new Promise(r=>requestAnimationFrame(r)),a=[];
 for(let i=0;i<120;i++){await f();A.act(k,(i%2?1:-1)*.002);const t=performance.now();A.render();a.push(performance.now()-t);}return JSON.stringify(a)})()"""


def wait(c, expr, limit=60, step=0.05):
    end = time.time() + limit
    while time.time() < end:
        v = c.run(expr)
        if v:
            return v
        time.sleep(step)
    return None


def stats(xs):
    xs = sorted(x for x in xs if x is not None)
    if not xs:
        return None
    q = lambda p: round(xs[min(len(xs) - 1, int(p * len(xs)))], 3)
    return {"n": len(xs), "median": q(0.5), "p95": q(0.95), "max": round(xs[-1], 3)}


FENCE = "(gl=>new Promise(res=>{if(!gl||!gl.fenceSync)return res(null);const s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();(function p(){if(gl.getSyncParameter(s,gl.SYNC_STATUS)===gl.SIGNALED){gl.deleteSync(s);res(performance.now())}else setTimeout(p,0)})()}))(document.getElementById('view3d').getContext('webgl2'))"


def one(lv, quality):
    c = chrome.Chrome(W, H)
    try:
        # The quality is chosen before OpticEZ's scripts run (scene.js keeps an AT.view3dOptions it finds), so the first
        # scene is already built at it. The experiment is the default one (Level 1): OpticEZ cannot open on another.
        c.call("Page.addScriptToEvaluateOnNewDocument", source=f"window.AT=window.AT||{{}};AT.view3dOptions={{quality:'{quality}'}};" + EARLY)
        # TIMED section begins: a fresh profile, a cold load with the quality already chosen.
        c.call("Page.navigate", url=PAGE.as_uri())
        # The first real input, as soon as a control is visible: a key press through the browser's input pipeline.
        wait(c, "window.__perf&&window.__perf.visible?1:0", 60, 0.005)
        c.call("Input.dispatchKeyEvent", type="rawKeyDown", key="ArrowRight", code="ArrowRight", windowsVirtualKeyCode=39)
        c.call("Input.dispatchKeyEvent", type="keyUp", key="ArrowRight", code="ArrowRight", windowsVirtualKeyCode=39)
        wait(c, "window.__perf&&(window.__perf.frame&&window.__perf.completed!==undefined||(window.AT&&AT.app&&!AT.app.view&&window.__perf.visible))?1:0")
        wait(c, "window.__perf&&window.__perf.response?1:0", 10)
        wait(c, "performance.getEntriesByType('navigation')[0].loadEventEnd>0?1:0", 30)
        nav = c.run("(()=>{const n=performance.getEntriesByType('navigation')[0];return [n.domContentLoadedEventEnd,n.loadEventEnd]})()")
        p = c.run("(()=>{const t=Object.assign({},window.__perf);delete t.keyBefore;return t})()")
        r = {"navigation_to_dom_ms": nav[0], "navigation_to_load_ms": nav[1], "app_initialized_ms": p.get("app"), "default_models_ms": p.get("models"),
             "default_render_submitted_ms": p.get("submitted"), "default_render_completed_ms": p.get("completed"), "default_animation_frame_ms": p.get("frame"),
             "controls_present_ms": p.get("controls"), "controls_visible_ms": p.get("visible"),
             "first_input_ms": p.get("key") if p.get("accepted") else None, "first_response_ms": p.get("response"),
             "first_beam_change_ms": p.get("beam")}
        notes = []
        problems = [] if p.get("accepted") and p.get("response") else [f"first input accepted={bool(p.get('accepted'))}, response={p.get('response')}"]
        if p.get("accepted") and not p.get("beam"):
            notes.append("the first key turn moved no beam within 5 s (mount backlash or a screw end): first_beam_change_ms not recorded for this run")
        # The requested experiment, then the quality (set again, timed: the scene is rebuilt for it).
        r["requested_experiment_load_ms"] = c.run(f"""(async()=>{{const A=AT.app,t=performance.now();A.begin({lv},'bench',42);A.setView(A.view?'3d':'top');A.render();
          if(!A.view)return performance.now()-t;while(!A.view.modelsReady)await new Promise(r=>requestAnimationFrame(r));A.view.render();const done={FENCE};return (await done||performance.now())-t}})()""")
        r["quality_rebuild_ms"] = c.run(f"""(async()=>{{const V=AT.app.view;if(!V)return null;const t=performance.now();V.setOption('quality','{quality}');V.render();const done={FENCE};return (await done||performance.now())-t}})()""")
        time.sleep(1.0)
        fr = json.loads(c.run(FRAMES) or "{}")
        time.sleep(0.3)
        redraw = json.loads(c.run(REDRAW))
        heap = c.run("performance.memory?performance.memory.usedJSHeapSize/1048576:null")
        stats3d = c.run("AT.app.view?AT.app.view.stats():null")
        c.run("location.reload()"); time.sleep(0.2)
        wait(c, "window.__perf&&(window.__perf.models||(window.AT&&AT.app&&!AT.app.view&&window.__perf.controls))?1:0")
        r["warm_reload_models_ms"] = c.run("window.__perf.models||window.__perf.controls")
        return dict(single=r, cpu=fr.get("cpu", []), gpu=fr.get("gpu", []), gap=fr.get("gap", []), redraw=redraw, heap=heap, renderer=fr.get("renderer", ""),
                    canvas=fr.get("canvas"), scene=stats3d, version=c.version(), errors=c.errors[:3] + problems, notes=notes, dpr=c.run("devicePixelRatio"), screen=c.run("[screen.width,screen.height,innerWidth,innerHeight]"))
    finally:
        c.close()


def main():
    sha = hashlib.sha256(PAGE.read_bytes()).hexdigest()
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    rec = {"html": PAGE.name, "html_sha256": sha, "mode": a.mode, "gpu": a.mode == "gpu", "resolution": [W, H], "repeats": a.repeats,
           "os": platform.platform(), "python": platform.python_version(), "date": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
           "competing_load": "none started by this script; other programs on the machine were not controlled", "browser_stalls": [], "runs": {},
           "definitions": "default start-up figures are Level 1 (OpticEZ always opens there) at the requested quality; requested_experiment_load_ms and quality_rebuild_ms are timed from their own call; no figure measures physical display presentation",
           "screen": None}
    for item in a.levels.split(","):
        lv, q = item.split(":"); lv = int(lv)
        rs = []
        while len(rs) < a.repeats:
            try:
                rs.append(one(lv, q))
            except chrome.BrowserFailure as e:
                # A browser that stops answering (seen now and then with the graphics card under other load) is not
                # a measurement: the run is started again in a fresh browser, at most twice per figure, and counted.
                rec["browser_stalls"].append({"run": f"L{lv} {q}", "after_runs": len(rs), "error": str(e)[:200]})
                if sum(1 for x in rec["browser_stalls"] if x["run"] == f"L{lv} {q}") > 2:
                    raise
        if not rs:
            continue
        t = {k: stats([x["single"][k] for x in rs]) for k in rs[0]["single"]}
        t.update(instrument_redraw_ms=stats(sum((x["redraw"] for x in rs), [])), js_submit_ms=stats(sum((x["cpu"] for x in rs), [])),
                 gpu_ms=stats(sum((x["gpu"] for x in rs), [])), frame_interval_ms=stats(sum((x["gap"] for x in rs), [])), js_heap_mb=stats([x["heap"] for x in rs]))
        gaps = sum((x["gap"] for x in rs), [])
        hist = {"<=17": 0, "17-20": 0, "20-34": 0, ">34": 0}
        for g in gaps:
            hist["<=17" if g <= 17 else "17-20" if g <= 20 else "20-34" if g <= 34 else ">34"] += 1
        rec["runs"][f"L{lv} {q}"] = {"level": lv, "quality": q, "timings": {k: v for k, v in t.items() if v}, "frame_histogram": hist,
                                     "renderer": rs[0]["renderer"], "canvas": rs[0]["canvas"], "dpr": rs[0]["dpr"], "scene": rs[0]["scene"], "errors": sum((x["errors"] for x in rs), []), "notes": sum((x["notes"] for x in rs), [])}
        rec["browser"] = rs[0]["version"]; rec["renderer"] = rec.get("renderer") or rs[0]["renderer"]; rec["screen"] = rec["screen"] or rs[0].get("screen")
        print(f"L{lv} {q}", json.dumps(rec["runs"][f"L{lv} {q}"]["timings"])[:400], flush=True)
    name = "edge" if "edge" in rec.get("browser", "").lower() or "msedge" in os.environ.get("BROWSER_PATH", "").lower() else "chrome"
    f = out / f"{TAG}_performance_{name}_{a.mode}.json"
    f.write_text(json.dumps(rec, indent=1), encoding="utf-8"); print(f)


main()
