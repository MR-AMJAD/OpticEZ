"""What the page really draws with the card in the beam: pixels of both instrument canvases, the texts
beside them, the meter, and the lit beam lines of the top view and the 3D view.
  python tests/render_state.py page.html out.json [screenshot_folder]
Used for the before and after evidence of 1.0.0-rc.2 and by test group 31."""
import json, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

CASES = [(6, .92), (7, .861), (8, .875), (9, .7), (10, .86), (11, .975), (11, 1.15), (12, .75), (12, .85), (13, .825), (13, 1.0)]

# Setup-panel choices (index in the list): Level 7 with the 11 mm coupler, the review's case.
OPTICS = {7: {'coupler': 2}}

JS = """(()=>{globalThis.RS={
  // Light in a canvas: the number of pixels clearly in the laser's colour or bright grey, without the overlays' white and blue lines.
  light(id){const cv=document.getElementById(id);if(!cv.width)return null;const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let red=0,trace=0,sum=0,n=0;const W=cv.width,H=cv.height;
    for(let i=0;i<d.length;i+=4){const x=d[i]-d[i+2];if(x>25)red++;const y=Math.floor(i/4/W);if(y<0.85*H&&d[i+1]>200&&d[i+1]-d[i]>60)trace++;sum+=d[i];n++}return {laserPixels:red,tracePixels:trace,meanRed:+(sum/n).toFixed(2)}},
  hash(id){const cv=document.getElementById(id),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let h=0;for(let i=0;i<d.length;i++)h=(h*31+d[i])|0;return h},
  settle(){const b=AT.app.bench;for(let i=0;i<Math.ceil(3/b.cfg.dt);i++)b.tick()},
  read(){const b=AT.app.bench;AT.app.moveIris&&0;AT.app.render();const v=AT.app.view,st=b.state(),sides=[...document.querySelectorAll('#benchView .side')].map(e=>({d:e.getAttribute('d'),lit:!e.hasAttribute('stroke-dasharray')}));
    return {card:st.card,done:st.done,why:b.validity().reasons,truePower:b.truePower()*1e6,meterShown:b.cfg.meter?document.getElementById('power').textContent:null,
      canvas:[RS.light('iris0'),RS.light('iris1')],text:[0,1].map(i=>document.getElementById('off'+i).textContent),
      top:{drawnTo:AT.app.topDrawnTo,sides},view3d:v?{drawnTo:v.drawnTo,segments:v.beamDrawn().map(s=>({i:s.i,a:s.a.map(x=>+x.toFixed(4)),b:s.b.map(x=>+x.toFixed(4))}))}:null}},
  begin(lv,optics,seed=501){AT.app.begin(lv,'bench',seed);
    // Optics through the real panel, as a trainee sets them; then the same start again.
    AT.app.openSetup();document.getElementById('setupDefaults').onclick();for(const [k,i] of Object.entries(optics||{})){const e=document.getElementById('opt_'+k);e.value=String(i);e.onchange()}AT.app.applySetup();AT.app.begin(lv,'bench',seed);AT.expert.play(AT.app.bench,'right',400);AT.app.moveCard(null);AT.app.render()}};return 1})()"""


def states(c, shots=None, cases=CASES):
    c.run(JS); out = []
    c.run("AT.app.setView('3d')"); time.sleep(0.5)
    for lv, s in cases:
        c.run(f"RS.begin({lv},{json.dumps(OPTICS.get(lv, {}))})")
        c.run("RS.settle()"); before = c.run("RS.read()")
        c.run(f"AT.app.moveCard({s})"); c.run("RS.settle()"); after = c.run("RS.read()")
        out.append(dict(level=lv, card=s, before=before, after=after))
        if shots:
            for mode in ("3d", "top"):
                c.run(f"AT.app.setView('{mode}');AT.app.render()"); time.sleep(0.25)
                c.screenshot(Path(shots) / f"L{lv}_card_{s}_{mode}.png")
            c.run("AT.app.setView('3d')")
    return out


if __name__ == "__main__":
    from chrome import Chrome
    c = Chrome(1366, 800)
    try:
        c.open(sys.argv[1])
        if len(sys.argv) > 3:
            Path(sys.argv[3]).mkdir(parents=True, exist_ok=True)
        r = states(c, sys.argv[3] if len(sys.argv) > 3 else None)
        errors = c.errors
    finally:
        c.close()
    Path(sys.argv[2]).write_text(json.dumps(dict(cases=r, console_errors=errors), indent=1, ensure_ascii=False), encoding="utf-8")
    for x in r:
        b, a = x["before"], x["after"]
        print(f"L{x['level']} card {x['card']}: canvas {[((q or {}).get('laserPixels'), (q or {}).get('tracePixels')) for q in b['canvas']]} -> {[((q or {}).get('laserPixels'), (q or {}).get('tracePixels')) for q in a['canvas']]}, power {b['truePower']:.3f} -> {a['truePower']:.3f} uW,"
              f" 3D to {a['view3d']['drawnTo'] if a['view3d'] else None}, segs {[s['i'] for s in a['view3d']['segments']] if a['view3d'] else None}, top to {a['top']['drawnTo']}, sides {[s['lit'] for s in a['top']['sides']]}, text {a['text']}, why {a['why']}")
    print("console errors:", errors)
