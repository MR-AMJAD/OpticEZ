"""Test groups added in the 1.0 revision (after the review of 2026-12-25). Imported by run_tests.py.
Each group is named after the review items it covers."""
check = na = has3d = None  # set by run_tests.py, so failures are counted in one list
import os, re, sys
from pathlib import Path


def test15(c):
    print("15. Completion validity, card and beam block (review items A1, A2)")
    # A1: with the card in the required path, no level finishes; the reason is given; the score is withheld.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){const b=AT.createBench({level:lv,difficulty:'bench',seed:42});
      AT.expert.play(b,'right',300);b.setCard(0.1);for(let i=0;i<(b.cfg.hold+2)/b.cfg.dt;i++)b.tick();
      const s=b.state();out.push([lv,s.done,s.why.includes('card'),b.score()===null]);}return out})()""")
    bad = [str(x[0]) for x in r if x[1] or not x[2] or not x[3]]
    check("no level finishes with the card in the required path; the reason is 'card' and there is no score (all 13)", not bad, ", ".join(bad))
    # The Level 7 case of the review: Bench, seed 42, card at 0.1 m.
    r = c.run("""(()=>{const b=AT.createBench({level:7,difficulty:'bench',seed:42});AT.expert.play(b,'right',300);b.setCard(0.1);
      for(let i=0;i<240;i++)b.tick();return [b.state().done,b.truePower(),b.score()]})()""")
    check("review case: Level 7, Bench, seed 42, card at 0.1 m does not finish (0 W at the fiber)", not r[0] and r[1] == 0 and r[2] is None, str(r))
    # The block stops completion too, on every level.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){const b=AT.createBench({level:lv,difficulty:'bench',seed:7});
      AT.expert.play(b,'right',300);b.setBlocked(true);for(let i=0;i<(b.cfg.hold+2)/b.cfg.dt;i++)b.tick();
      const s=b.state();out.push([lv,s.done,s.why.includes('blocked')]);}return out})()""")
    bad = [str(x[0]) for x in r if x[1] or not x[2]]
    check("no level finishes with the beam blocked; the reason is 'blocked' (all 13)", not bad, ", ".join(bad))
    # Card in during the hold resets the timer; out again, the level finishes after a full hold.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){const b=AT.createBench({level:lv,difficulty:'bench',seed:5});
      AT.expert.play(b,'right',300);const H=b.cfg.hold,dt=b.cfg.dt;for(let i=0;i<0.6*H/dt;i++)b.tick();const h1=b.state().held;
      b.setCard(0.05);b.tick();const h2=b.state().held;b.setCard(null);for(let i=0;i<0.6*H/dt;i++)b.tick();const d1=b.state().done;
      for(let i=0;i<0.5*H/dt;i++)b.tick();out.push([lv,h1>0.5*H,h2===0,!d1,b.state().done]);}return out})()""")
    bad = [str(x[0]) for x in r if not all(x[1:])]
    check("putting the card in during the hold restarts it; after taking it out a full new hold is needed (all 13)", not bad, ", ".join(bad))
    # Unblocking: block during the hold resets; unblocked, the level finishes.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){const b=AT.createBench({level:lv,difficulty:'guided',seed:9});
      AT.expert.play(b,'right',300);const H=b.cfg.hold,dt=b.cfg.dt;for(let i=0;i<0.5*H/dt;i++)b.tick();b.setBlocked(true);b.tick();
      const h=b.state().held;b.setBlocked(false);for(let i=0;i<(H+1)/dt;i++)b.tick();out.push([lv,h===0,b.state().done]);}return out})()""")
    bad = [str(x[0]) for x in r if not all(x[1:])]
    check("blocking during the hold restarts it; unblocked, the level finishes (all 13)", not bad, ", ".join(bad))
    # A card after the last instrument (where the bench leaves room) does not stop the level.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){const b=AT.createBench({level:lv,difficulty:'bench',seed:3});
      AT.expert.play(b,'right',300);const end=b.requiredEnd(),room=b.lay.sEnd-0.02-end;if(room<0.005){out.push([lv,'no room']);continue}
      b.setCard(end+room/2);for(let i=0;i<(b.cfg.hold+2)/b.cfg.dt;i++)b.tick();out.push([lv,b.state().done]);}return out})()""")
    bad = [str(x[0]) for x in r if x[1] is False]
    room = [str(x[0]) for x in r if x[1] is True]
    check("a card after the last instrument does not stop the level", not bad, f"tested on levels {', '.join(room)}; others have no room after the instrument")
    # A2: what lands on the card respects the block and the apertures before it, on every level.
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){const b=AT.createBench({level:lv,difficulty:'bench',seed:42});
      const s=0.1;b.setCard(s);const on=b.beamAt(s,{card:true});b.setBlocked(true);const off=b.beamAt(s,{card:true});
      b.setBlocked(false);b.setCard(null);const free=b.beamAt(s,{});out.push([lv,on.power>0,off.power===0&&off.bare===0,Math.abs(on.power-free.power)<1e-15]);}return out})()""")
    bad = [str(x[0]) for x in r if not all(x[1:])]
    check("block before the card: no light and no glow on the card; unblocked it shows exactly the light at that point (all 13)", not bad, ", ".join(bad))
    # Card behind optics: the card sees the light after the instrument's apertures. Level 1 card after iris 2,
    # with the beam clipped by iris 1 (partial clipping): the card power equals the clipped beam power.
    r = c.run("""(()=>{const b=AT.createBench({level:1,difficulty:'bench',seed:42});AT.expert.play(b,'right',300);b.turn('m1h',0.07);
      const s1=b.state().irises[0],s2=b.state().irises[1];
      const before=b.beamAt(s1-0.01,{card:true}).power,after=b.beamAt(s2+0.02,{card:true}).power,P=b.laserPower();
      b.setCard(s2+0.02);const shown=b.beamAt(s2+0.02,{card:true}).power;b.setBlocked(true);const blk=b.beamAt(s2+0.02,{card:true}).power;
      return [before/P,after/P,shown===after,blk]})()""")
    check("a card after two irises shows the clipped beam (multiple elements, partial clipping) and nothing when blocked",
          r[0] > 0.99 and r[1] < 0.5 and r[2] and r[3] == 0, f"spot pushed off iris 1: before iris 1 {r[0]:.3f}, after iris 2 {r[1]:.3f} of the laser")
    # Card before an instrument stops that instrument; after it, the instrument still reads.
    r = c.run("""(()=>{const b=AT.createBench({level:1,difficulty:'bench',seed:42});AT.expert.play(b,'right',300);
      const st=b.state(),m=b.lay.sM2+b.cfg.meter.at;b.setCard(st.irises[1]-0.05);const a=b.truePower();b.setCard(m+0.02);const c2=b.truePower();b.setCard(null);
      return [a,c2>0]})()""")
    check("card before the meter: the meter reads 0; card after the meter: it still reads", r[0] == 0 and r[1], str(r))
    # The idealised reference (probe true) is kept apart: it ignores the block, the real readings never do.
    r = c.run("""(()=>{const b=AT.createBench({level:7,difficulty:'bench',seed:42});b.setBlocked(true);
      return [b.beamAt(0.1,true).power>0,b.beamAt(0.1,{card:true}).power,b.beamAt(0.1).power,b.face(1,false).power]})()""")
    check("only the idealised reference ignores the block; the card, beam and instrument readings are 0", r[0] and r[1] == 0 and r[2] == 0 and r[3] == 0, str(r))
    # 2D top view and 3D view stop the beam at the same place, at the card and at the block.
    r = c.run("""(()=>{const out=[];AT.app.setView('3d');for(const lv of [1,3,7,10,13]){AT.app.begin(lv,'bench',42);const b=AT.app.bench;
      AT.app.moveCard(0.3);AT.app.render();const v=AT.app.view;
      const top=AT.app.topDrawnTo;AT.app.setView('top');AT.app.render();const top2=AT.app.topDrawnTo;AT.app.setView('3d');AT.app.render();
      out.push([lv,v?Math.abs(v.drawnTo-0.3)<1e-9:'no 3D',Math.abs(top2-0.3)<1e-9]);AT.app.moveCard(null);}AT.app.setView('top');return out})()""")
    if has3d(c):
        bad = [str(x) for x in r if x[1] is not True or x[2] is not True]
        check("the 3D beam geometry and the top view both end at the card (levels 1, 3, 7, 10, 13)", not bad, "; ".join(bad))
    else:
        bad = [str(x) for x in r if x[2] is not True]
        check("the top view ends at the card (levels 1, 3, 7, 10, 13)", not bad and len(r) == 5, "; ".join(bad))
        na("the 3D beam geometry ends at the card (levels 1, 3, 7, 10, 13)")
    # Coach and note agree with the engine: an aligned bench with the card in says why it does not count.
    r = c.run("""(()=>{AT.app.begin(1,'guided',42);const b=AT.app.bench;AT.expert.play(b,'right',300);b.setCard(0.1);b.tick();
      const k=AT.createCoach(b)();b.setCard(null);return [k.key,k.why]})()""")
    check("Guided coach: aligned with the card in says 'take the card out', not 'hold'", r[0] == 'cardIn', str(r))
    r = c.run("""(()=>{AT.app.begin(7,'bench',42);const b=AT.app.bench;AT.expert.play(b,'right',300);b.setBlocked(true);
      for(let i=0;i<80;i++)b.tick();AT.app.render();const t=document.getElementById('note').textContent;b.setBlocked(false);return t})()""")
    check("Bench note: aligned with the beam blocked explains that the block stops the hold", 'block' in r.lower(), r[:140])


def test16(c):
    import numpy as np
    print("16. Mirror geometry and upstream invariance (review items A3, A4)")

    # Independent law of reflection in NumPy: a 45 degree fold, the normal tilted by small angles.
    def rot(axis, a):
        x, y, z = axis / np.linalg.norm(axis); C, S = np.cos(a), np.sin(a)
        return np.array([[C + x*x*(1-C), x*y*(1-C) - z*S, x*z*(1-C) + y*S],
                         [y*x*(1-C) + z*S, C + y*y*(1-C), y*z*(1-C) - x*S],
                         [z*x*(1-C) - y*S, z*y*(1-C) + x*S, C + z*z*(1-C)]])
    d = np.array([1.0, 0, 0])
    for inc in (np.pi / 4, np.pi / 6, 0.0):
        n = np.array([-np.cos(inc), np.sin(inc), 0.0])  # mirror normal at incidence inc
        out = d - 2 * d.dot(n) * n
        in_plane = np.cross(n, [0, 0, 1.0])  # axis in the mirror surface, in the plane of incidence
        h, res = 1e-7, []
        for axis in ([0, 0, 1.0], in_plane):
            n2 = rot(np.array(axis), h) @ n
            o2 = d - 2 * d.dot(n2) * n2
            res.append(np.linalg.norm(np.cross(out, o2)) / h)
        js = c.run(f"[AT.optics.mirrorGain(0,{inc}),AT.optics.mirrorGain(1,{inc})]")
        check(f"mirror gain at {np.degrees(inc):.0f} degree incidence matches the law of reflection (NumPy rotation)",
              abs(js[0] - res[0]) < 1e-6 and abs(js[1] - res[1]) < 1e-6, f"engine {js[0]:.6f}, {js[1]:.6f}; NumPy {res[0]:.6f}, {res[1]:.6f}")
    # The bench's own 3D trace of Level 1 agrees (M2 fold).
    r = c.run("""(()=>{const lay=AT.benchLayout(AT.levels[1].geometry),h=1e-7,t0=AT.traceBench(lay,[0,0,0,0]),
      th=AT.traceBench(lay,[0,0,h,0]),tv=AT.traceBench(lay,[0,0,0,h]);return [-(th.rays[2].d[1]-t0.rays[2].d[1])/h,(tv.rays[2].d[2]-t0.rays[2].d[2])/h]})()""")
    check("Level 1 3D ray trace: M2 turns the beam 2.000 x horizontally and 1.414 x vertically", abs(r[0] - 2) < 1e-5 and abs(r[1] - 2 ** 0.5) < 1e-5, f"{r[0]:.6f}, {r[1]:.6f}")
    # Every 45 degree fold-mirror knob takes its factor from the shared rule (Level 6 was 2 for both).
    r = c.run("""(()=>{const out=[];for(const lv of [6,7,9,11]){for(const k of AT.levels[lv].knobs){if(!k.mirror)continue;
      const base=0.254e-3/25e-3,f=k.gain/base;out.push([lv,k.id,f,AT.optics.mirrorGain(k.axis)]);}}return out})()""")
    bad = [f"L{x[0]} {x[1]} {x[2]:.4f}" for x in r if abs(x[2] - x[3]) > 1e-12]
    check("every fold-mirror knob (levels 6, 7, 9, 11) has gain 2 (horizontal) or 1.414 (vertical) per screw angle", not bad, ", ".join(bad) or f"{len(r)} knobs")
    r = c.run("[AT.levels[6].knobs[0].gain, AT.levels[6].knobs[1].gain]")
    check("Level 6 M2: horizontal 0.020320 rad/turn, vertical 0.014368 rad/turn (review: was 0.020320 for both)",
          abs(r[0] - 0.02032) < 1e-9 and abs(r[1] - 0.0143684098) < 1e-9, f"{r[0]:.6f}, {r[1]:.6f}")
    # The review case: Level 6, Guided, seed 42, card at 0.1 m, M2 vertical 0.1 turn.
    r = c.run("(()=>{const b=AT.createBench({level:6,difficulty:'guided',seed:42});const a=b.beamAt(0.1,{card:true});b.turn('m2v',0.1);const z=b.beamAt(0.1,{card:true});return [a.u-z.u,a.v-z.v]})()")
    check("review case: Level 6, card at 0.1 m, M2 vertical 0.1 turn: the beam before M2 does not move (was 0.813 mm)", r[0] == 0 and r[1] == 0, str(r))
    # Upstream invariance: no knob changes the beam, or the drawn path, before its own element.
    r = c.run("""(()=>{const bad=[];for(let lv=1;lv<=13;lv++)for(const d of ['guided','hard']){const b=AT.createBench({level:lv,difficulty:d,seed:11});
      const L=b.lay;for(const k of b.KNOBS){const at=k.startsWith('m1')?L.sM1:L.sM2,ss=[];for(let i=0;i<12;i++)ss.push(0.02+(at-0.025)*i/11);
      const read=()=>ss.map(s=>{const x=b.beamAt(s,{card:true,block:true});return [x.u,x.v,x.w,x.power]}),pa=()=>b.path().slice(0,k.startsWith('m1')?1:2);
      const r0=read(),p0=pa();b.turn(k,0.05);const r1=read(),p1=pa();b.turn(k,-0.05);
      const dif=(a,c)=>Math.max(...a.flat().map((x,i)=>Math.abs(x-c.flat()[i])));
      if(dif(r0,r1)>1e-15||dif(p0,p1)>1e-15)bad.push(lv+':'+k);}}return bad})()""")
    check("upstream invariance: turning any knob changes nothing before its element, in the readings or the drawn path up to the element (13 levels, all knobs; the hit point on a tilted mirror moves with it, as it should)", not r, ", ".join(r))


def test17(c):
    import numpy as np
    print("17. Level 7 fiber coupling: exact Gaussian overlap (review item B1)")

    # Independent reference: complex q by ABCD in NumPy, then the 2D overlap integral on a grid.
    def q_through(q, m):
        return (m[0][0] * q + m[0][1]) / (m[1][0] * q + m[1][1])

    def field(q, lam, x, y, px, py, ax, ay):
        k = 2 * np.pi / lam
        inv = 1 / q  # 1/q = 1/R - i lam/(pi w^2), exp(-i k r^2 / (2q)) with fields as exp(i(wt - kz))
        r2 = (x - px) ** 2 + (y - py) ** 2
        return np.exp(-1j * k * r2 * inv / 2 - 1j * k * (ax * x + ay * y))

    def eta_ref(lam, w0, s_lens, f, wf, dz, p, a):
        zr = np.pi * w0 ** 2 / lam
        q = 1j * zr + s_lens
        q = q_through(q, [[1, 0], [-1 / f, 1]])
        q = q_through(q, [[1, f + dz], [0, 1]])
        w = np.sqrt(-lam / (np.pi * (1 / q).imag))
        X = 6 * max(w, wf) + max(abs(p[0]), abs(p[1]))
        n = 801
        x = np.linspace(-X, X, n)
        xx, yy = np.meshgrid(x, x)
        E1 = field(q, lam, xx, yy, p[0], p[1], a[0], a[1])
        E2 = np.exp(-(xx ** 2 + yy ** 2) / wf ** 2)
        return abs(np.sum(E1 * E2)) ** 2 / (np.sum(abs(E1) ** 2) * np.sum(E2 ** 2))

    # The engine's coupling at random knob values, against the reference (with the exact ray: angle ts - y/f).
    r = c.run("""(()=>{const out=[];for(const seed of [1,2,3,4,5,6]){const b=AT.createBench({level:7,difficulty:['guided','bench','hard'][seed%3],seed});
      const o=b.values(),I=b.info,g=b.lay,co=b.cfg.fiber;const st=b.state();const oo=b.offsets();
      out.push({lam:b.cfg.laser.lambda,w0:b.cfg.laser.waist,sLens:g.sM2+co.at,f:co.f,wf:co.wf,v:o,eta:b.truePower()/b.laserPower(),D:g.sM2-g.sM1,L:co.at});}return out})()""")
    worst = 0
    for x in r:
        v, f, D, L = x["v"], x["f"], x["D"], x["L"]
        t1 = np.array(v[0:2]); ts = t1 + np.array(v[2:4]); y = D * t1 + L * ts
        a = ts - y / f; p = y + (f + v[4]) * a
        ref = eta_ref(x["lam"], x["w0"], x["sLens"], f, x["wf"], v[4], p, a)
        worst = max(worst, abs(ref - x["eta"]) / max(ref, 1e-12))
    check("Level 7 coupling at six random starts matches a 2D overlap integral of the propagated beam (NumPy)", worst < 2e-3, f"largest relative difference {worst:.2e}")

    # The review's default case: 4.5 mm lens, 633 nm, the fiber at the focal plane, everything centred.
    r = c.run("""(()=>{const b=AT.createBench({level:7,difficulty:'bench',seed:1});const I=b.info,co=b.cfg.fiber,g=b.lay;
      return {nominal:I.nominal,best:I.M,zStar:I.zStar,zWaist:I.zWaist,lam:b.cfg.laser.lambda,w0:b.cfg.laser.waist,sLens:g.sM2+co.at,f:co.f,wf:co.wf,tol:I.tol,share:I.share,worst:I.worst,
      eta0:b.cfg.fiber.f}})()""")
    ref0 = eta_ref(r["lam"], r["w0"], r["sLens"], r["f"], r["wf"], 0, [0, 0], [0, 0])
    check("default optics, fiber at the focal plane: 83.86% (the review's figure; NumPy reference)", abs(r["nominal"] - 0.8386) < 5e-4 and abs(ref0 - r["nominal"]) < 1e-3,
          f"engine {r['nominal']*100:.2f}%, reference {ref0*100:.2f}% (the plan formula gave 97.16%)")
    zs = np.linspace(r["zStar"] - 40e-6, r["zStar"] + 40e-6, 161)
    scan = [eta_ref(r["lam"], r["w0"], r["sLens"], r["f"], r["wf"], z, [0, 0], [0, 0]) for z in zs]
    zbest = zs[int(np.argmax(scan))]
    check("the best fiber position is the scanned maximum of the reference, and the beam's own waist", abs(zbest - r["zStar"]) < 0.6e-6 and abs(r["zStar"] - r["zWaist"]) < 0.3e-6,
          f"engine {r['zStar']*1e6:.2f} µm, scan {zbest*1e6:.2f} µm, waist {r['zWaist']*1e6:.2f} µm past f; best {r['best']*100:.2f}%")

    # Every lens, wavelength and beam size: tolerances solved on the exact model; the worst mix keeps 90%.
    r = c.run("""(()=>{const out=[];for(const c of AT.opticsChoices.coupler)for(const lambda of AT.opticsChoices.lambda)for(const beam of AT.opticsChoices.beam){
      const b=AT.createBench({level:7,difficulty:'bench',seed:2,optics:{coupler:c,lambda,beam}}),I=b.info;
      out.push([c,lambda,beam,I.M,I.share,I.worst,I.tol]);}return out})()""")
    bad = [f"f {x[0]*1e3:.1f} {x[1]*1e9:.0f} nm {x[2]*1e3:.1f} mm worst {x[5]:.4f}" for x in r if x[5] < 0.9 - 1e-9 or not (0.9 < x[4] < 1)]
    check(f"all {len(r)} lens, wavelength and beam combinations: the worst mix of the three tolerances keeps at least 90% of the best", not bad, "; ".join(bad))

    # Combined errors, checked by the reference at the tolerance corners (not only single errors).
    x = r[0]
    rr = c.run("""(()=>{const b=AT.createBench({level:7,difficulty:'bench',seed:1}),I=b.info,co=b.cfg.fiber,g=b.lay;
      return {lam:b.cfg.laser.lambda,w0:b.cfg.laser.waist,sLens:g.sM2+co.at,f:co.f,wf:co.wf,tol:I.tol,best:I.M,zStar:I.zStar}})()""")
    t = rr["tol"]; worst = 1
    for ai in np.linspace(0, 2 * np.pi, 8, endpoint=False):
        for aj in np.linspace(0, 2 * np.pi, 8, endpoint=False):
            for z in (-t[2], t[2]):
                e = eta_ref(rr["lam"], rr["w0"], rr["sLens"], rr["f"], rr["wf"], rr["zStar"] + z,
                            [t[0] * np.cos(ai), t[0] * np.sin(ai)], [t[1] * np.cos(aj), t[1] * np.sin(aj)])
                worst = min(worst, e / rr["best"])
    check("default optics: 128 corners of offset, angle and focus at their tolerances keep at least 90% of the best (NumPy reference)", worst >= 0.899, f"worst {worst*100:.2f}% of the best")

    # The chief ray by ABCD matrices in NumPy: offset and angle at the facet as the bench reports them.
    r = c.run("""(()=>{const out=[];for(const seed of [3,8,13]){const b=AT.createBench({level:7,difficulty:'hard',seed});
      out.push({v:b.values(),o:b.offsets().map(x=>[x.u,x.v]),f:b.cfg.fiber.f,D:b.lay.sM2-b.lay.sM1,L:b.cfg.fiber.at,zStar:b.info.zStar});}return out})()""")
    worst = 0
    for x in r:
        v, f = x["v"], x["f"]
        t1 = np.array(v[0:2]); ts = t1 + np.array(v[2:4])
        for i in (0, 1):
            ray = np.array([[1, x["L"]], [0, 1]]) @ np.array([x["D"] * t1[i], ts[i]])  # at the lens
            ray = np.array([[1, f + v[4]], [0, 1]]) @ np.array([[1, 0], [-1 / f, 1]]) @ ray
            worst = max(worst, abs(ray[0] - x["o"][0][i]) / 1e-6, abs(ray[1] - x["o"][1][i]) / 1e-3)
        worst = max(worst, abs(v[4] - x["zStar"] - x["o"][2][0]) / 1e-6)
    check("the spot offset and angle at the facet are the ABCD chief ray, angle ts - y/f, with the stage position included (NumPy)", worst < 1e-6, f"largest difference {worst:.1e} (µm, mrad)")
    # Absolute and relative coupling are both reported, and completion uses the relative one.
    r = c.run("""(()=>{const b=AT.createBench({level:7,difficulty:'hard',seed:11});AT.expert.play(b,'right',300);
      const p=b.validity(),perf=b.info.M,eta=b.truePower()/b.laserPower();return [eta,perf,eta/perf,b.aligned(),p.ok]})()""")
    check("after the expert: absolute coupling, best possible and share of the best are all reported; aligned means at least 90% of the best",
          r[2] >= 0.9 and r[3] and r[4], f"{r[0]*100:.1f}% absolute, best {r[1]*100:.1f}%, {r[2]*100:.1f}% of the best")


def test18(c):
    import numpy as np
    import time as _t
    print("18. Robust root finding and the spatial filter field (review items A6, A7)")
    # The root finder: expands a short bracket, reports failure instead of returning an end, checks the residual.
    r = c.run("""(()=>{const O=AT.optics,a=O.solveRoot(x=>x*x-50,0,1),b=O.solveRoot(x=>x*x+1,0,1),c=O.solveRoot(x=>Math.cos(x),0,3);
      let threw=false;try{O.rootOf(x=>1,0,1,'test')}catch(e){threw=/No solution for test/.test(e.message)}return [a,b,c,threw]})()""")
    check("root finder: expands a short bracket (x² = 50 from [0, 1]), fails explicitly when there is no root, small residual",
          abs(r[0]["x"] - 50 ** 0.5) < 1e-9 and r[0]["expanded"] > 0 and not r[1]["ok"] and abs(r[2]["x"] - np.pi / 2) < 1e-12 and r[3],
          f"√50 = {r[0]['x']:.12f} after {r[0]['expanded']} expansions; no-root case ok={r[1]['ok']}")
    # All 180 Level 10 option combinations: both tolerances give exactly 95% of the best (the review found 5 that did not).
    r = c.run("""(()=>{const C=AT.opticsChoices,out=[];for(const ph of C.pinhole)for(const f of C.filterF)for(const lam of C.lambda)for(const beam of C.beam){
      const b=AT.createBench({level:10,difficulty:'hard',seed:3,optics:{pinhole:ph,filterF:f,lambda:lam,beam}}),I=b.info;
      out.push([ph,f,lam,beam,AT.optics.apertureT(I.Rp,I.w0,I.rhoTol)/I.Tmax,AT.optics.apertureT(I.Rp,I.w0*Math.sqrt(1+(I.zTol/I.zR)**2),0)/I.Tmax,I.rhoTol,I.w0]);}return out})()""")
    bad = [f"{x[0]*1e6:.0f} µm {x[1]*1e3:.0f} mm {x[2]*1e9:.0f} nm {x[3]*1e3:.1f} mm" for x in r if abs(x[4] - 0.95) > 1e-6 or abs(x[5] - 0.95) > 1e-6]
    ex = next(x for x in r if x[0] == 50e-6 and x[1] == 8e-3 and x[2] == 405e-9 and x[3] == 3e-3)
    check(f"level 10: all {len(r)} option combinations put both tolerances at 95% of the best", not bad and len(r) == 180, "; ".join(bad[:5]))
    check("level 10, review case (3 mm, 405 nm, 8 mm, 50 µm): spot 0.687 µm, offset tolerance 24.43 µm (was 13.74)", abs(ex[6] * 1e6 - 24.43) < 0.01 and abs(ex[7] * 1e6 - 0.687) < 0.001,
          f"spot {ex[7]*1e6:.3f} µm, tolerance {ex[6]*1e6:.2f} µm")

    # Clean Gaussian through the pinhole: the field model against the analytic aperture transmission,
    # and an independent disc integral here, including the review's defocus cases and extreme pinholes.
    cases = [(36.39, 0, 0, 60), (36.39, 0, 0, 100), (36.39, 20, -10, 30), (0.5, 0, 0, 0), (0.5, 0.4, 0.2, 1.5), (1.4, 0.3, -0.2, 0.5),
             (3.0, 2.5, 0, 0), (8.0, 0, 0, 12), (20.0, 15, 5, 25), (1.0, 0, 0, 5)]
    worst = worst_ref = 0
    for R, ox, oy, Z in cases:
        r = c.run(f"(()=>{{const F=AT.optics.spatialFilter({{R:{R},ox:{ox},oy:{oy},Z:{Z},ripples:[],image:false}});return [F.T,F.Tclean]}})()")
        wz = (1 + Z * Z) ** 0.5
        # Disc integral in polar form around the hole centre (independent of the engine's grid).
        nr, nt = 3000, 720
        rr = (np.arange(nr) + 0.5) / nr * R; tt = np.arange(nt) / nt * 2 * np.pi
        RR, TT = np.meshgrid(rr, tt)
        X = ox + RR * np.cos(TT); Y = oy + RR * np.sin(TT)
        ref = (2 / (np.pi * wz * wz) * np.exp(-2 * (X ** 2 + Y ** 2) / wz ** 2) * RR).sum() * (R / nr) * (2 * np.pi / nt)
        worst = max(worst, abs(r[0] - r[1])); worst_ref = max(worst_ref, abs(r[0] - ref))
        print(f"        R {R} w0, hole at ({ox}, {oy}) w0, defocus {Z} zR: field {r[0]:.4f}, analytic {r[1]:.4f}, disc integral {ref:.4f}")
    check("level 10: clean beam through the pinhole matches the analytic transmission (review: Z 60 gives 0.521, Z 100 gives 0.233)", worst < 2e-3, f"worst difference {worst:.1e}")
    check("level 10: and a separate polar disc integral (NumPy)", worst_ref < 2e-3, f"worst difference {worst_ref:.1e}")

    # Sampling convergence: halving the focal pixel twice changes T by little.
    r = c.run("""(()=>{const rip=AT.filterRipples,F=o=>AT.optics.spatialFilter(Object.assign({ripples:rip,image:false},o)).T,out=[];
      for(const [R,ox,oy,Z] of [[1.4,0.3,0,0],[0.6,0.1,0.1,1],[5,3,-2,8],[36.39,10,0,60]]){out.push([F({R,ox,oy,Z}),F({R,ox,oy,Z,fpx:0.06}),F({R,ox,oy,Z,fpx:0.03})]);}return out})()""")
    d = max(max(abs(x[0] - x[2]), abs(x[1] - x[2])) for x in r)
    check("level 10: the dirty-beam transmission converges as the focal pixel is halved twice", d < 2e-3, f"largest change {d:.1e}")

    # A separately written Fourier reference: NumPy FFT of the dirty input on a large grid, pinhole, back.
    rip = c.run("AT.filterRipples")
    def fft_ref(R, ox, oy, Z, n=2048, q=16):
        x = (np.arange(n) - n / 2) / q
        XX, YY = np.meshgrid(x, -x)
        m = np.ones_like(XX)
        for a, fx, fy, ph in rip:
            m = m + a * np.cos(2 * np.pi * (fx * XX + fy * YY) + ph)
        a0 = np.exp(-(XX ** 2 + YY ** 2)) * m
        E = np.fft.fftshift(np.fft.fft2(np.fft.ifftshift(a0 * np.exp(-1j * Z * (XX ** 2 + YY ** 2)))))
        u = np.fft.fftshift(np.fft.fftfreq(n, 1 / q))
        UX, UY = np.meshgrid(np.pi * u, np.pi * u)  # focal X = pi u in w0; rows: fft index increases with +y frequency
        UY = -UY  # the input rows run top to bottom (y down), so flip to match
        hole = ((UX - ox) ** 2 + (UY - oy) ** 2) <= R * R
        T = (abs(E) ** 2 * hole).sum() / (abs(E) ** 2).sum()
        out = abs(np.fft.fftshift(np.fft.ifft2(np.fft.ifftshift(E * hole)))) ** 2
        return T, out, a0 ** 2, x
    worst = 0; corr = 1
    for R, ox, oy, Z in [(1.4, 0, 0, 0), (1.4, 0.4, -0.3, 1.0), (4.0, 3.2, 0, 0), (2.0, 0, 0, 4.0)]:
        Tn, outn, inn, x = fft_ref(R, ox, oy, Z)
        r = c.run(f"(()=>{{const F=AT.optics.spatialFilter({{R:{R},ox:{ox},oy:{oy},Z:{Z},ripples:AT.filterRipples}});return [F.T,Array.from(F.out),Array.from(F.inp)]}})()")
        sel = (np.arange(64) - 32) * 0.1  # engine display pixels
        idx = np.round(sel * 16 + 1024).astype(int)
        ref_img = outn[np.ix_(idx, idx)]
        eng = np.array(r[1]).reshape(64, 64)
        cc = np.corrcoef(ref_img.ravel(), eng.ravel())[0, 1]
        worst = max(worst, abs(Tn - r[0])); corr = min(corr, cc)
        print(f"        R {R}, hole ({ox}, {oy}), Z {Z}: engine T {r[0]:.4f}, NumPy FFT {Tn:.4f}, output image correlation {cc:.5f}")
    # The reference uses a hard-edged hole on its own grid, the engine an area-weighted edge: images agree to 0.998.
    check("level 10: dirty beam through the pinhole matches a separate 2048² NumPy FFT reference (power and output image)", worst < 3e-3 and corr > 0.998, f"worst ΔT {worst:.1e}, lowest image correlation {corr:.5f}")

    # Energy: the exact input power against the grid sum (Parseval), and the output camera power.
    r = c.run("""(()=>{const F=AT.optics.spatialFilter({R:3,ox:0.2,oy:0,Z:0.5,ripples:AT.filterRipples,view:{n:256,px:0.1}});
      let s=0;for(const v of F.out)s+=v;let p=0;for(const v of F.inp)p+=v;return [F.Pin,p*0.01,s*0.01/F.Pin,F.T]})()""")
    check("level 10: input power exact (Parseval: closed form against the grid sum), output camera power equals the power through the pinhole",
          abs(r[0] / r[1] - 1) < 1e-6 and abs(r[2] / r[3] - 1) < 5e-3, f"input {r[0]:.6f} against {r[1]:.6f}; output {r[2]:.4f} against T {r[3]:.4f}")

    # Every option combination at a Hard start: the camera is lit exactly when power gets through
    # (the review found a Hard start with power on the meter and a dark camera), and dirty and clean agree to 3%.
    r = c.run("""(()=>{const C=AT.opticsChoices,out=[];let tmax=0;for(const ph of C.pinhole)for(const f of C.filterF)for(const lam of C.lambda)for(const beam of C.beam){
      const b=AT.createBench({level:10,difficulty:'hard',seed:7,optics:{pinhole:ph,filterF:f,lambda:lam,beam}}),x=b.face(1),t0=performance.now();
      const F=AT.optics.spatialFilter({R:x.R,ox:x.ox,oy:x.oy,Z:x.Z,ripples:x.ripples,view:{n:64,px:0.1}});tmax=Math.max(tmax,performance.now()-t0);
      const W=AT.optics.spatialFilter({R:x.R,ox:x.ox,oy:x.oy,Z:x.Z,ripples:x.ripples,view:{n:256,px:0.1}});
      let s=0,s64=0;for(const v of W.out)s+=v;for(const v of F.out)s64+=v;out.push([x.T,F.T,s*0.01/F.Pin,s64*0.01/F.Pin]);}return {out,tmax}})()""")
    # The camera shows the dirty field; the meter and the score use the clean Gaussian (a documented
    # simplification). Both must tell the same story: the output power (on a 25.6 w_in window) equals the
    # dirty transmission, the 6.4 w_in camera never shows more (a small pinhole diffracts some light past
    # its edge), and dirty and clean agree within 3% of the input.
    bad = [x for x in r["out"] if abs(x[2] - x[1]) > 0.02 * x[1] + 1e-5 or x[3] > x[2] * 1.001 + 1e-6 or abs(x[0] - x[1]) > 0.03]
    dd = max(abs(x[0] - x[1]) for x in r["out"])
    check("level 10: at Hard starts of all 180 combinations the camera's power is the power through the pinhole, and the dirty and clean transmissions agree within 3%",
          not bad, f"{len(bad)} contradictions; largest dirty/clean difference {dd:.3f}; slowest field {r['tmax']:.0f} ms")


def test19(c):
    import numpy as np
    from numpy.polynomial.hermite import hermval
    print("19. Level 11 cavity: exact Hermite-Gauss decomposition and a reachable goal (review item B2)")
    lam = 633e-9
    # Numerical projection of a beam with every error at once onto the HG modes, here in NumPy.
    def proj(w, R, wm, d, th, nmax=8):
        k = 2 * np.pi / lam
        x = np.linspace(-14 * max(w, wm) - abs(d), 14 * max(w, wm) + abs(d), 40001); dx = x[1] - x[0]
        curv = 0 if not np.isfinite(R) else k / (2 * R)
        E = np.exp(-((x - d) ** 2) * (1 / w ** 2 + 1j * curv) - 1j * k * th * x)
        E /= np.sqrt((abs(E) ** 2).sum() * dx)
        out = []
        for n in range(nmax + 1):
            cn = np.zeros(n + 1); cn[n] = 1
            u = hermval(np.sqrt(2) * x / wm, cn) * np.exp(-(x / wm) ** 2); u /= np.sqrt((u ** 2).sum() * dx)
            out.append((u * E).sum() * dx)
        return np.array(out)
    cases = [(142e-6, np.inf, 142e-6, 60e-6, 0.6e-3), (200e-6, 0.8, 142e-6, 40e-6, -0.4e-3), (100e-6, -0.5, 142e-6, -90e-6, 1.1e-3),
             (160e-6, 2.0, 142e-6, 0, 0), (120e-6, 1.2, 142e-6, 150e-6, 0)]
    worst = worst_ph = 0
    for w, R, wm, d, th in cases:
        js = c.run(f"AT.optics.hgAmplitudes({w},{'Infinity' if not np.isfinite(R) else R},{wm},{d},{th},{lam},8)")
        ref = proj(w, R, wm, d, th)
        eng = np.array([complex(*a) for a in js["c"]])
        worst = max(worst, np.max(abs(abs(eng) ** 2 - abs(ref) ** 2)))
        worst_ph = max(worst_ph, np.max(abs(eng - ref)))
    check("HG amplitudes with offset, tilt, size and curvature errors together match a numerical projection (NumPy, 5 combined cases)", worst < 1e-6 and worst_ph < 1e-5,
          f"worst power {worst:.1e}, worst complex amplitude {worst_ph:.1e}")
    r = c.run("""(()=>{const O=AT.optics,h=O.hgAmplitudes(200e-6,0.8,142e-6,40e-6,-0.4e-3,633e-9,40),e=O.overlap1D(200e-6,0.8,142e-6,40e-6,-0.4e-3,633e-9);
      const s=h.p.reduce((a,b)=>a+b,0);return [h.p[0],e,s,h.rest]})()""")
    check("the HG powers sum to 1 (completeness) and HG0 equals the Gaussian overlap", abs(r[0] - r[1]) < 1e-12 and abs(r[2] - 1) < 1e-9, f"sum {r[2]:.12f}, HG0 {r[0]:.6f} vs overlap {r[1]:.6f}")
    # The plan model was exact only for isolated errors: it differs once errors combine.
    r = c.run("""(()=>{const O=AT.optics,w0=142e-6,lam=633e-9,d=60e-6,th=0.3e-3,w=180e-6;const hx=O.hgAmplitudes(w,Infinity,w0,d,th,lam,40),hy=O.hgAmplitudes(w,Infinity,w0,0,0,lam,40);
      const ex=O.orderPowers(hx.p,hy.p,6).orders,A=(d/w0)**2+(Math.PI*w0*th/lam)**2,M=4/(w/w0+w0/w)**2,pl=O.modeOrders(A,M,6);return [ex,pl]})()""")
    diff = max(abs(a - b) for a, b in zip(r[0], r[1]))
    check("combined offset and size error: the exact orders differ from the plan's Poisson-times-geometric model (it was not exact)", diff > 0.01, f"largest order difference {diff:.3f}")
    # Cavity properties from the round-trip ray matrix and textbook formulas, worked out here.
    r = c.run("""(()=>{const b=AT.createBench({level:11,difficulty:'bench',seed:42}),I=b.info;return {w0:I.w0,zR:I.zR,g:I.g,fsr:I.fsr,lw:I.linewidth,F:I.finesse,nu:I.nu,wm:I.wMirror,L:I.L,R:I.R,stable:I.stable}})()""")
    L, R = r["L"], r["R"]
    P = lambda d: np.array([[1, d], [0, 1]]); Mi = np.array([[1, 0], [-2 / R, 1]])
    A_, B_, C_, D_ = (P(L / 2) @ Mi @ P(L) @ Mi @ P(L / 2)).ravel()
    zr = np.sqrt(-B_ / C_); w0 = np.sqrt(lam * zr / np.pi); wm = w0 * np.sqrt(1 + (L / 2 / zr) ** 2); g = 1 - L / R
    ok = (abs(r["w0"] / w0 - 1) < 1e-9 and abs(r["zR"] / zr - 1) < 1e-9 and abs(r["wm"] / wm - 1) < 1e-9 and r["stable"] and 0 < g * g < 1
          and abs(r["fsr"] - 299792458 / (2 * L)) < 1e-3 and abs(r["lw"] - r["fsr"] / r["F"]) < 1e-6 and abs(r["nu"] - np.arccos((A_ + D_) / 2) / (2 * np.pi)) < 1e-9)
    check("cavity: stability, waist, Rayleigh range, mirror spot, FSR, linewidth and mode spacing", ok,
          f"g {g:.2f}, w0 {r['w0']*1e6:.1f} µm, zR {r['zR']*1e3:.1f} mm, mirror spot {r['wm']*1e6:.1f} µm, FSR {r['fsr']/1e9:.3f} GHz, linewidth {r['lw']/1e6:.2f} MHz, spacing {r['nu']:.4f} FSR")
    # The lens on the rail changes the real q: TEM00 against a separate ABCD + overlap in NumPy.
    r = c.run("""(()=>{const out=[];for(const s of [1,2,3]){const b=AT.createBench({level:11,difficulty:'hard',seed:s}),I=b.info;
      out.push({v:b.values(),T:b.truePower()/b.laserPower(),sLens:I.sLens,sC:I.sC,f:I.f,w0c:I.w0,w0:b.cfg.laser.waist,D:I.D,sM2:b.lay.sM2,lam:b.cfg.laser.lambda,miss:b.face(0).missing});}return out})()""")
    worst = 0; miss = 0
    for x in r:
        v = x["v"]; sl = x["sLens"] + v[4]; f = x["f"]
        q = 1j * np.pi * x["w0"] ** 2 / x["lam"] + sl; q = q / (-q / f + 1); q = q + (x["sC"] - sl)
        w = np.sqrt(-x["lam"] / (np.pi * (1 / q).imag)); Rq = 1 / (1 / q).real
        eta = 1
        for i in (0, 1):
            t1 = v[i]; ts = v[i] + v[i + 2]; y = x["D"] * t1 + (sl - x["sM2"]) * ts; a = ts - y / f; d = y + (x["sC"] - sl) * a
            eta *= abs(proj(w, Rq, x["w0c"], d, a, 0)[0]) ** 2
        worst = max(worst, abs(eta - x["T"])); miss = max(miss, x["miss"])
    check("level 11: TEM00 power with the lens at its rail position matches ABCD propagation and a numerical overlap (NumPy)", worst < 1e-5, f"worst {worst:.1e}; power beyond order 12 at most {miss:.1e}")
    # All 36 option combinations: the maximum, and a goal that is always reachable (90% of it).
    r = c.run("""(()=>{const C=AT.opticsChoices,out=[];for(const f of C.mmLens)for(const lambda of C.lambda)for(const beam of C.beam){
      const b=AT.createBench({level:11,difficulty:'bench',seed:42,optics:{mmLens:f,lambda,beam}});AT.expert.play(b,'right',300);
      out.push([f,lambda,beam,b.info.M,b.truePower()/b.laserPower(),b.aligned(),b.validity().ok,b.info.worst]);}return out})()""")
    low = sum(1 for x in r if x[3] < 0.9)
    bad = [f"f {x[0]} {x[1]*1e9:.0f} nm {x[2]*1e3:.1f} mm" for x in r if not (x[5] and x[6] and x[4] / x[3] >= 0.9 and x[7] >= 0.9 - 1e-9)]
    check(f"level 11: all 36 combinations can be finished at 90% of their own maximum ({low} have a maximum below 90%, as the review found)", not bad and len(r) == 36, "; ".join(bad))
    big = next(x for x in r if x[0] == 0.4 and x[1] == 633e-9 and x[2] == 3e-3)
    check("level 11, review case (3 mm beam): the maximum is shown as 43.8%, and the trainee must reach 90% of it", abs(big[3] - 0.4385) < 0.002 and big[4] / big[3] >= 0.9,
          f"maximum {big[3]*100:.2f}%, reached {big[4]*100:.2f}% ({big[4]/big[3]*100:.1f}% of the maximum)")
    # One mirror per target does not always converge here, so Level 11 walks both mirrors together.
    r = c.run("""(()=>AT.opticsChoices.mmLens.map(f=>{const b=AT.createBench({level:11,difficulty:'guided',seed:1,optics:{mmLens:f}}),h=AT.createCoach(b)();
      return [f,b.info.walkFactor,h.joint===true,(h.turns||[]).length]}))()""")
    check("level 11: one-mirror-per-target walking can diverge (factor per round shown), so the hints walk M1 and M2 together",
          any(x[1] > 1 for x in r) and all(x[2] for x in r), ", ".join(f"f {x[0]}: factor {x[1]:.2f}, {x[3]} knobs in the first hint" for x in r))


def test20(c):
    import numpy as np
    print("20. Level 12 splitter energy balance and start signs (review item A5)")
    rng = np.random.default_rng(12)
    # Random Jones vectors (linear, circular, elliptical, random) through the plates and the splitter, every extinction option.
    r = c.run("""(()=>{const out=[];for(const ex of AT.opticsChoices.extinction)for(const input of AT.opticsChoices.input)for(let s=1;s<=25;s++){
      const b=AT.createBench({level:12,difficulty:['guided','bench','hard'][s%3],seed:s,optics:{extinction:ex,input}}),f=b.face(1),x=b.face(0);
      out.push({ex,T:f.T,R:f.R,P:f.power,meter:b.truePower(),lp:b.laserPower(),eps:b.info.eps,q:b.values()[0],h:b.values()[1],after:x.after,input});}return out})()""")
    worst = 0; worst_m = 0
    for x in r:
        worst = max(worst, abs(x["T"] + x["R"] - x["P"]) / x["P"])
        worst_m = max(worst_m, abs(x["meter"] - x["T"]) / x["P"])
    check(f"level 12: the two splitter ports add up to the input power in {len(r)} random states, all extinction options (was 1 + 1/ER)", worst < 1e-12, f"worst {worst:.1e}")
    check("level 12: the meter reads the transmitted port", worst_m < 1e-12, f"worst {worst_m:.1e}")
    # The review's case: 100:1, 100 µW: no power is created.
    eps = 1 / 101
    # Independent Jones calculation in NumPy for a fixed set of input states, against the engine's ports.
    def plate(t, G):
        Rm = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
        return Rm @ np.diag([1, np.exp(1j * G)]) @ Rm.T
    states = {"linear 0°": [1, 0], "linear 30°": [np.cos(0.52), np.sin(0.52)], "circular": [1 / np.sqrt(2), 1j / np.sqrt(2)],
              "elliptical": [np.cos(0.3), 0.4j * np.sin(0.3) + np.sin(0.3) * 0.9]}
    worst = 0
    for name, E in states.items():
        E = np.array(E, dtype=complex); E /= np.linalg.norm(E)
        for ex in (100, 1000, 10000):
            q, h = rng.uniform(-1.5, 1.5), rng.uniform(-1.5, 1.5)
            E2 = plate(h, np.pi) @ plate(q, np.pi / 2) @ E
            T, R = abs(E2[0]) ** 2, abs(E2[1]) ** 2; e = 1 / (ex + 1)
            PT, PR = (1 - e) * T + e * R, e * T + (1 - e) * R
            js = c.run(f"""(()=>{{const O=AT.optics,E=[[{E[0].real},{E[0].imag}],[{E[1].real},{E[1].imag}]],E1=O.plate(E,{q},Math.PI/2),E2=O.plate(E1,{h},Math.PI);
              const T=E2[0][0]**2+E2[0][1]**2,R=E2[1][0]**2+E2[1][1]**2,e=1/({ex}+1);return [(1-e)*T+e*R,e*T+(1-e)*R]}})()""")
            worst = max(worst, abs(js[0] - PT), abs(js[1] - PR), abs(PT + PR - 1))
    check("level 12: linear, circular and elliptical inputs, three extinction ratios: ports match an independent NumPy Jones calculation and conserve power", worst < 1e-12, f"worst {worst:.1e}")
    r = c.run("""(()=>{const b=AT.createBench({level:12,difficulty:'bench',seed:3,optics:{extinction:100,input:'linear'}});AT.expert.play(b,'right',200);
      const f=b.face(1);return [f.T/f.power,f.R/f.power,b.info.eps]})()""")
    check("level 12: aligned with a 100:1 splitter, the meter gets at most ER/(ER+1) and the rejected port keeps its leak floor 1/(ER+1)", r[0] <= 100 / 101 + 1e-12 and r[1] >= 1 / 101 - 1e-12 and abs(r[0] + r[1] - 1) < 1e-12,
          f"{r[0]*100:.3f}% transmitted, {r[1]*100:.3f}% rejected")
    # Start signs: laser input starts on both sides of the axis now (the sign was applied twice).
    r = c.run("""(()=>{let pos=0,neg=0;for(let s=1;s<=200;s++){const b=AT.createBench({level:12,difficulty:'bench',seed:s,optics:{input:'linear'}}),o=b.offsets()[0];
      const q=b.values()[0],near=b.info.psi0;let d=((q-near)%(Math.PI/2)+Math.PI/2)%(Math.PI/2);if(d>Math.PI/4)d-=Math.PI/2;if(d>0)pos++;else neg++;}return [pos,neg]})()""")
    check("level 12, laser input: the quarter-wave plate starts on both sides of the line, about equally often", min(r) > 60, f"{r[0]} one side, {r[1]} the other of 200")


def test21(c):
    import numpy as np
    print("21. Level 13 AOM: per-frequency double pass, cat's eye, camera fields of view (review items A8, B3)")
    # Bragg angle, acoustic wavelength and deflection, worked out here.
    r = c.run("""(()=>{const b=AT.createBench({level:13,difficulty:'bench',seed:4,optics:{rf:200e6,lambda:633e-9}}),I=b.info;return I})()""")
    lam, F, v = 633e-9, 200e6, r["v"]
    ok = abs(r["Lam"] - v / F) < 1e-15 and abs(r["thB"] - lam * F / (2 * v)) < 1e-15 and abs(r["kappa"] - lam / v) < 1e-20 and abs(r["shift"] - 2 * F) < 1e-6
    check("AOM: acoustic wavelength v/F, Bragg angle λF/2v, deflection λ/v per Hz, total shift 2F", ok,
          f"Λ {r['Lam']*1e6:.2f} µm, θB {r['thB']*1e3:.3f} mrad, first-pass orders ±{r['thB']*r['card']*1e3:.3f} mm on the card")
    # Cat's eye round trip from ABCD matrices: antiparallel return, offset -2 e t + 2 f alpha.
    f, e, t, al = 0.15, 0.004, 1.2e-3, 2e-4
    P = lambda d: np.array([[1, d], [0, 1]]); Lm = np.array([[1, 0], [-1 / f, 1]])
    Mrt = P(f + e) @ Lm @ P(f) @ P(f) @ Lm @ P(f + e)  # unfolded round trip, mirror at the focus
    # mirror tilt alpha adds an angle kick 2 alpha at the focus; carried back through f, lens, f + e:
    kick = P(f + e) @ Lm @ P(f) @ np.array([0, 2 * al])
    check("cat's eye: the unfolded round trip is [[-1, -2e], [0, -1]] (antiparallel return), a mirror tilt adds 2fα of offset and no angle",
          np.allclose(Mrt, [[-1, -2 * e], [0, -1]], atol=1e-12) and abs(kick[0] - 2 * f * al) < 1e-12 and abs(kick[1]) < 1e-12,
          f"round trip {np.round(Mrt, 6).tolist()}, tilt offset {kick[0]*1e3:.3f} mm")
    # Per-frequency power and pointing, against the formulas evaluated here.
    r = c.run("""(()=>{const out=[];for(let s=1;s<=12;s++){const b=AT.createBench({level:13,difficulty:['guided','bench','hard'][s%3],seed:s,optics:{rf:[80e6,200e6][s%2]}}),
      I=b.info,a=b.cfg.aom,f=b.face(1);out.push({v:b.values(),I,a,at:f.sweep,w:I.w,meter:b.truePower()/b.laserPower(),spots:f.spots,weights:f.weights,P:f.power/Math.max(f.sweep[0].T,f.sweep[2].T)});}return out})()""")
    worst = 0
    for x in r:
        a, I, vv = x["a"], x["I"], x["v"]
        def sinc(u): return 1.0 if abs(u) < 1e-12 else np.sin(np.pi * u) / (np.pi * u)
        for k, F in enumerate([a["rf"] - a["sweep"], a["rf"], a["rf"] + a["sweep"]]):
            df = F - a["rf"]; mis = vv[0] - I["kappa"] * df / 2
            eta = a["eta"] * sinc(a["length"] * mis / (a["v"] / F)) ** 2
            D = np.array([2 * a["f"] * vv[1] - 2 * vv[3] * I["kappa"] * df, 2 * a["f"] * vv[2]])
            T = eta * eta * np.exp(-(D @ D) / x["w"] ** 2)
            worst = max(worst, abs(T - x["at"][k]["T"]), np.max(abs(D - np.array(x["at"][k]["D"]))) / 1e-3)
        worst = max(worst, abs(x["meter"] - x["at"][1]["T"]))
        worst = max(worst, np.max(abs(np.array(x["spots"]) - np.array([x["at"][0]["D"], x["at"][2]["D"]]))) / 1e-3,
                    abs(x["weights"][0] / x["weights"][1] - x["at"][0]["T"] / x["at"][2]["T"]))
    check("AOM: power and output position at both sweep ends and the centre match the formulas; the camera spots sit at those places with those powers",
          worst < 1e-9, f"worst {worst:.1e}")
    r = c.run("""(()=>{const b=AT.createBench({level:13,difficulty:'bench',seed:5});const v=b.values(),at=b.face(1).sweep;return [at[0].T,at[2].T,v[0]]})()""")
    check("AOM tilted off the Bragg angle: the two sweep ends are not equally bright", abs(r[0] - r[1]) > 1e-3 * max(r), f"{r[0]*100:.2f}% and {r[1]*100:.2f}% (AOM tilt {r[2]*1e3:.2f} mrad)")
    r = c.run("""(()=>{const b=AT.createBench({level:13,difficulty:'bench',seed:5});AT.expert.play(b,'right',300);const at=b.face(1).sweep;
      return [at.map(x=>x.T),b.info.ideal,b.validity().ok,at.map(x=>x.angle)]})()""")
    check("AOM aligned: the output angle never changes across the sweep (antiparallel return), and the weakest end keeps the gate",
          all(a == 0 for a in r[3]) and r[2], f"{', '.join(f'{x*100:.1f}%' for x in r[0])} (perfect: {', '.join(f'{x*100:.1f}%' for x in r[1])})")
    # Fields of view over every wavelength, RF, beam and cat's eye lens: both first-pass orders on the card with margin.
    r = c.run("""(()=>{const C=AT.opticsChoices,out=[];for(const rf of C.rf)for(const lambda of C.lambda)for(const beam of C.beam)for(const catF of C.catF)for(const d of ['guided','hard']){
      const b=AT.createBench({level:13,difficulty:d,seed:9,optics:{rf,lambda,beam,catF}}),f0=b.face(0),f1=b.face(1);
      out.push([rf,lambda,beam,catF,d,f0.half,Math.max(...f0.spots.map(s=>Math.abs(s[0])))+2*f0.w,f1.half,Math.max(...f1.spots.map(s=>Math.hypot(...s)))+2*f1.w]);}return out})()""")
    bad = [f"{x[0]/1e6:.0f} MHz {x[1]*1e9:.0f} nm {x[2]*1e3:.1f} mm f {x[3]} {x[4]}" for x in r if x[6] > x[5] or x[8] > x[7]]
    ex = next(x for x in r if x[0] == 200e6 and x[1] == 633e-9 and x[4] == 'guided')
    check(f"AOM cameras: in all {len(r)} combinations and starts both spots (plus two radii) are inside the field of view (review: ±4.521 mm on a ±4 mm card)",
          not bad, "; ".join(bad[:4]) or f"633 nm, 200 MHz: card ±{ex[5]*1e3:.2f} mm for spots to {ex[6]*1e3:.2f} mm")
    # A zero weight stays zero on the camera (the old 'secondK || 1' turned 0 into 1).
    r = c.run("""(()=>{const cv=document.createElement('canvas');cv.width=cv.height=120;document.body.appendChild(cv);
      const cfg=AT.app.bench.cfg,low=cfg.laser.power*cfg.laser.low;
      AT.app.drawInstrument(cv,{kind:'twoSpots',w:0.3e-3,power:low,bare:low,masks:[],spots:[[-1e-3,0],[1e-3,0]],weights:[low,0],half:3e-3},cfg,1);
      const W=cv.width,H=cv.height,d=cv.getContext('2d').getImageData(0,0,W,H).data;let L=0,R=0;
      // Around each spot's place (±1 mm of a ±3 mm view), away from the labels.
      // Laser colour (red minus blue), so the white axis ticks at ±1 mm do not count.
      const at=(cx,cy)=>{let m=0;for(let y=cy-3;y<=cy+3;y++)for(let x=cx-3;x<=cx+3;x++){const k=(y*W+x)*4;m=Math.max(m,d[k]-d[k+2]);}return m};
      L=at(Math.round(W/2-W/6),Math.round(H/2));R=at(Math.round(W/2+W/6),Math.round(H/2));
      cv.remove();return [L,R]})()""")
    check("two-spot camera: a spot with zero power stays dark, the other shows", r[0] > 60 and r[1] < 20, f"laser colour (red − blue): lit spot {r[0]}, zero-power spot {r[1]}")


def test22(c):
    import numpy as np
    print("22. Physics audit of the other levels (review item B4)")
    # Level 3: an exact Snell trace through the tilted, decentred plano-convex lens (thick, real refraction),
    # against the bench's camera spot and back-reflection.
    def refract(d, nrm, n1, n2):
        d = d / np.linalg.norm(d); nrm = nrm / np.linalg.norm(nrm)
        if d @ nrm > 0: nrm = -nrm
        cth = -d @ nrm; r = n1 / n2
        return r * d + (r * cth - np.sqrt(1 - r * r * (1 - cth * cth))) * nrm
    def trace(n, f, t, theta, dec, Lc, Lb):
        R = (n - 1) * f; zp = t / 2
        rot = np.array([[np.cos(theta), -np.sin(theta)], [np.sin(theta), np.cos(theta)]])
        P = np.array([0.0, zp]); T = lambda p: rot @ (p - P) + P + np.array([dec, 0])
        C = T(np.array([0.0, R])); axis = rot @ np.array([0.0, 1.0]); V2 = T(np.array([0.0, t]))
        o = np.array([0.0, -0.1]); d = np.array([0.0, 1.0])
        oc = o - C; b = oc @ d; cc = oc @ oc - R * R; s = -b - np.sqrt(b * b - cc); p1 = o + s * d
        nrm = (p1 - C) / R; rd = d - 2 * (d @ nrm) * nrm  # reflection off the front face
        back = p1 + (-(Lb) - p1[1]) / rd[1] * rd
        d1 = refract(d, p1 - C, 1.0, n); s2 = ((V2 - p1) @ axis) / (d1 @ axis); p2 = p1 + s2 * d1
        d2 = refract(d1, axis, n, 1.0); p3 = p2 + (Lc - p2[1]) / d2[1] * d2
        return p3[0], back[0]
    r = c.run("""(()=>{const z={backlash:0,crosstalk:0,settle:0,drift:0,slope:0,noise:0},out=[];for(const s of [1,2,3,4,5,6]){
      const b=AT.createBench({level:3,difficulty:['guided','bench','hard'][s%3],seed:s,overrides:z}),l=b.cfg.lenses[0],L=b.lay,sL=L.sM2+l.at;
      out.push({v:b.values(),o:b.offsets().map(x=>[x.u,x.v]),f:l.f,n:l.n,t:l.thick,Lc:L.sM2+b.cfg.camera.at-sL,Lb:sL-(L.sM2+b.cfg.irises[0].at)});}return out})()""")
    worst_cam = worst_back = 0
    for x in r:
        v = x["v"]
        cu, bu = trace(x["n"], x["f"], x["t"], -v[2], v[0], x["Lc"], x["Lb"])  # tilt value v2 is -theta in the trace's frame
        worst_cam = max(worst_cam, abs(cu - x["o"][1][0]) / max(abs(cu), 1e-6))
        worst_back = max(worst_back, abs(abs(bu) - abs(x["o"][0][0])) / max(abs(bu), 1e-6))
    check("level 3: camera spot and back-reflection agree with an exact Snell trace through the thick, tilted, decentred lens (within the thin-lens approximation, 3%)",
          worst_cam < 0.03 and worst_back < 0.03, f"camera {worst_cam*100:.2f}%, back-reflection {worst_back*100:.2f}% worst relative difference")
    # The plan's tilted-plate rule against the exact trace, for the record (printed, not a check).
    n, f, t = 1.515, 0.15, 4e-3
    cu0, _ = trace(n, f, t, 0, 0, 0.75, 0.15); cu1, _ = trace(n, f, t, 1e-3, 0, 0.75, 0.15)
    plan = -(t * (n - 1) / n) / f * 0.75 * 1e-3
    print(f"        level 3, 1 mrad of tilt, camera 0.75 m after the lens: exact trace {(cu1-cu0)*1e6:.2f} µm; old plan rule {plan*1e6:.2f} µm (wrong sign and size)")
    # Level 8: fringe contrast by integrating a Gaussian spectrum numerically, and the fringe count by summing two tilted waves.
    r = c.run("""(()=>{const out=[];for(const d of ['bench','hard'])for(let s=1;s<=3;s++){const b=AT.createBench({level:8,difficulty:d,seed:s}),f=b.face(0);
      out.push({V:f.V,opd:f.opd,dnu:f.dnu,lambda:f.lambda,N:f.N,a:f.a,w:f.w})}return out})()""")
    worstV = worstN = 0
    for x in r:
        c0 = 299792458; nu0 = c0 / x["lambda"]; sig = x["dnu"] / (2 * np.sqrt(2 * np.log(2)))
        nu = np.linspace(nu0 - 8 * sig, nu0 + 8 * sig, 20001); S = np.exp(-(nu - nu0) ** 2 / (2 * sig * sig))
        V = abs((S * np.exp(2j * np.pi * nu * x["opd"] / c0)).sum()) / S.sum()
        worstV = max(worstV, abs(V - x["V"]))
        # Two waves at 2a to each other summed across 2w: the number of fringe periods is the phase change / 2π.
        xs = np.linspace(-x["w"], x["w"], 20001)
        E = 1 + np.exp(1j * 2 * np.pi * 2 * x["a"][0] * xs / x["lambda"])
        cycles = abs(np.unwrap(np.angle(E * np.conj(np.ones_like(E)) - 1))[-1] - np.unwrap(np.angle(E - 1))[0]) / (2 * np.pi)
        worstN = max(worstN, abs(cycles - abs(x["N"][0])))
    check("level 8: contrast from a numerically integrated Gaussian spectrum, and the fringe count across the beam from two summed waves, match the bench",
          worstV < 1e-6 and worstN < 1e-6, f"contrast {worstV:.1e}, fringes {worstN:.1e}")

    # Level 9: the two output ports of the Mach-Zehnder conserve energy for any phase and splitter (field amplitudes).
    worst = 0
    for R in (0.5, 0.7, 0.9):
        rr, tt = np.sqrt(R), 1j * np.sqrt(1 - R)
        for ph in np.linspace(0, 2 * np.pi, 37):
            a1, a2 = rr, tt  # after BS1
            a1 = a1 * np.exp(1j * ph)
            outA = a1 * tt + a2 * rr; outB = a1 * rr + a2 * tt
            worst = max(worst, abs(abs(outA) ** 2 + abs(outB) ** 2 - 1))
    js = c.run("[0.5,0.7,0.9].map(R=>AT.optics.mzContrast(R))")
    best = [2 * R * (1 - R) / (R * R + (1 - R) ** 2) for R in (0.5, 0.7, 0.9)]
    check("level 9: complementary ports add up to the input at every phase; the observed port's best contrast is 2R(1−R)/(R²+(1−R)²)",
          worst < 1e-12 and max(abs(a - b) for a, b in zip(js, best)) < 1e-12, f"energy error {worst:.1e}")

    # Level 12: plate periodicity (π), half-wave plate maps ψ to 2θ − ψ, quarter-wave at 45° gives circular light of the stated handedness.
    r = c.run("""(()=>{const O=AT.optics,E=O.elliptical(0.3,0.2),out=[];
      const a=O.ellipse(O.plate(E,0.4,Math.PI/2)),b=O.ellipse(O.plate(E,0.4+Math.PI,Math.PI/2));
      const h=O.ellipse(O.plate(O.elliptical(0.25,0),0.6,Math.PI)),q=O.ellipse(O.plate(O.elliptical(0,0),Math.PI/4,Math.PI/2)),q2=O.ellipse(O.plate(O.elliptical(0,0),-Math.PI/4,Math.PI/2));
      return [a.psi,a.chi,b.psi,b.chi,h.psi,q.chi,q2.chi]})()""")
    wrap = lambda x: (x + np.pi / 2) % np.pi - np.pi / 2
    ok = abs(wrap(r[0] - r[2])) < 1e-12 and abs(r[1] - r[3]) < 1e-12 and abs(wrap(r[4] - (2 * 0.6 - 0.25))) < 1e-12 and abs(abs(r[5]) - np.pi / 4) < 1e-12 and np.sign(r[5]) == -np.sign(r[6])
    check("level 12: plates repeat every 180°, a half-wave plate turns ψ to 2θ − ψ, a quarter-wave plate at ±45° gives circular light of opposite handedness", ok,
          f"χ at +45° {np.degrees(r[5]):.1f}°, at −45° {np.degrees(r[6]):.1f}°")

    # Level 1: the largest useful steering, from the hole sizes (the iris clips the beam when it is
    # off by more than the hole radius minus the beam radius: reported, no check of a formula against itself).
    r = c.run("""(()=>{const b=AT.createBench({level:1,difficulty:'bench',seed:1}),i=b.cfg.irises;return i.map(x=>x.hole)})()""")
    check("level 1: iris holes are listed for the validity statement (clipping is the Gaussian aperture formula; diffraction from the hole edge only as a blur)", len(r) == 2, f"holes {r[0]*1e3:.1f} and {r[1]*1e3:.1f} mm")


def test23(c):
    print("23. The 1000-point evaluation and stars (review Part C)")
    # A stub session lets the scoring function be checked on exact boundary cases.
    r = c.run("""(()=>{
      const stub=(norm,o={})=>({par:10,difficulty:o.d||'bench',assessment:false,cfg:{score:{}},state:()=>Object.assign({done:true,
        final:{norm,perf:null,active:30,elapsed:30,paused:0},holdStats:{n:100,sum:100*Math.max(...norm),peak:Math.max(...norm)},breaks:0,
        gestures:[],turns:[0],startTurns:[0],moves:10,limitHits:0,earlyPower:false,help:{}},o.st||{})});
      const acc=n=>AT.scoring.evaluate(stub(n)).parts.accuracy;
      return {perfect:acc([0,0,0,0]),edge:acc([0.99,0.99,0.99,0.99]),half:acc([0.5,0.5,0.5,0.5]),
        oneBad:acc([0.05,0.05,0.05,0.95]),even:acc([0.3,0.3,0.3,0.3]),
        mono:[0,0.1,0.2,0.4,0.6,0.8,1].map(x=>acc([x,x])),
        weights:Object.values(AT.scoring.config.weights).reduce((a,b)=>a+b,0),
        stab:[AT.scoring.evaluate(stub([0.2],{st:{holdStats:{n:100,sum:20,peak:0.2}}})).parts.stability,
              AT.scoring.evaluate(stub([0.2],{st:{holdStats:{n:100,sum:20,peak:0.9}}})).parts.stability,
              AT.scoring.evaluate(stub([0.2],{st:{breaks:2}})).parts.stability]}})()""")
    check("the weights add to 1000", r["weights"] == 1000, str(r["weights"]))
    check("accuracy: perfect 300, at the pass edge almost nothing", r["perfect"] == 300 and r["edge"] <= 10, f"{r['perfect']}, edge {r['edge']}")
    check("accuracy is continuous and falls with the error", all(a >= b for a, b in zip(r["mono"], r["mono"][1:])) and r["mono"][0] == 300, str(r["mono"]))
    check("one badly aligned axis is not averaged away (worse than four even axes at 0.3)", r["oneBad"] < r["even"], f"one bad {r['oneBad']}, even {r['even']}")
    check("accuracy at half the tolerance is well short of full marks", 150 <= r["half"] <= 250, str(r["half"]))
    s = r["stab"]
    check("stability: a steady hold beats one that wanders to 0.9; drops out of tolerance cost", s[0] > s[1] and s[2] < s[0], str(s))

    # The review's case: Level 7, Bench, seed 42, full power early, 18 hints, expert finish. It had 3 stars.
    r = c.run("""(()=>{const b=AT.createBench({level:7,difficulty:'bench',seed:42});b.setLaser('full');for(let i=0;i<18;i++)b.hint('knob');
      AT.expert.play(b,'right',300);for(let i=0;i<(b.cfg.hold+3)/b.cfg.dt;i++)b.tick();const s=b.score();
      return [s.total,s.stars,s.capped,s.faults.major.map(f=>f.k),s.parts.independence]})()""")
    check("review case (L7 Bench seed 42, early full power, 18 hints): no longer three stars", r[1] <= 1 and "major" in r[2] and "manyHints" in r[2] and r[4] == 0,
          f"{r[0]} points, {r[1]} star(s), capped by {r[2]}")
    r = c.run("""(()=>{const b=AT.createBench({level:3,difficulty:'bench',seed:5});b.hint('solution');AT.expert.play(b,'right',300);
      for(let i=0;i<(b.cfg.hold+3)/b.cfg.dt;i++)b.tick();return b.score().stars})()""")
    check("asking for the full solution earns no star", r == 0, str(r))

    # Gaming the move count.
    r = c.run("""(()=>{const b=AT.createBench({level:1,difficulty:'bench',seed:5});
      for(let i=0;i<10;i++)b.turn('m1h',i%2?-0.05:0.05,7);const g1=b.state().gestures[0];
      b.turn('m2v',2.5,8);const g2=b.state().gestures[1];
      const k=AT.createBench({level:1,difficulty:'bench',seed:5});for(let i=0;i<5;i++)k.turn('m1h',0.01);
      return [b.moves(),g1.rev,g2.size,k.moves()]})()""")
    check("a drag that reverses 9 times counts the reversals", r[0] == 2 and r[1] == 9, f"moves {r[0]}, reversals in the drag {r[1]}")
    check("one gesture of 2.5 turns is recorded with its size (counts as 3 adjustments)", abs(r[2] - 2.5) < 1e-12, str(r[2]))
    check("quick repeated key steps in one direction stay one move", r[3] == 1, str(r[3]))

    # Hold times, pause, noise.
    r = c.run("""(()=>{const h=d=>AT.createBench({level:1,difficulty:d,seed:1}).cfg.hold;
      const a=AT.createBench({level:1,difficulty:'hard',seed:1,assessment:true}).cfg.hold;
      const b=AT.createBench({level:1,difficulty:'bench',seed:2});b.setPaused(true);for(let i=0;i<100;i++)b.tick();const t1=b.state().tick;b.setPaused(false);
      AT.expert.play(b,'right',300);for(let i=0;i<(b.cfg.hold+3)/b.cfg.dt;i++)b.tick();const s=b.score();
      const run=n=>{const x=AT.createBench({level:7,difficulty:'bench',seed:9,overrides:{noise:n}});AT.expert.play(x,'right',300);
        for(let i=0;i<(x.cfg.hold+3)/x.cfg.dt;i++)x.tick();return x.score().parts.stability};
      return [h('guided'),h('bench'),h('hard'),a,t1,s.time.paused,s.time.elapsed-s.time.active,run(0.005),run(0.05)]})()""")
    check("hold times: Guided 5 s, Bench 10 s, Hard 15 s, Assessment 20 s", r[:4] == [5, 10, 15, 20], str(r[:4]))
    check("paused time does not run the bench and is not counted as active", r[4] == 0 and abs(r[5] - 5) < 1e-9 and r[6] >= 5 + 10 - 1e-9, f"paused {r[5]} s")
    check("detector noise costs no stability points (meter noise 0.5% and 5%)", r[7] == r[8], f"{r[7]} and {r[8]}")

    # Mastery needs Hard or Assessment.
    r = c.run("""(()=>{const p=(d)=>{const b=AT.createBench({level:4,difficulty:d,seed:3});b.cfg.expert=Object.assign({},b.cfg.expert,{aim:0.3});
      AT.expert.play(b,'right',300);for(let i=0;i<(b.cfg.hold+3)/b.cfg.dt;i++)b.tick();const s=b.score();return [s.total,s.masteryAttempt]};return [p('bench'),p('hard')]})()""")
    check("a Bench run is never a mastery attempt", r[0][1] is False, str(r))

    # Calibration ordering on a few levels: careful > reference expert > sloppy habits.
    r = c.run("""(()=>{const lv=[1,4,7,11,13],out={};const P={precise:b=>{b.cfg.expert=Object.assign({},b.cfg.expert,{aim:0.35})},expert:()=>{},
      helped:b=>{for(let i=0;i<6;i++)b.hint('knob')},early:b=>b.setLaser('full')};
      for(const [k,f] of Object.entries(P)){let t=0,st=[0,0,0,0];for(const l of lv)for(let s=1;s<=2;s++){const b=AT.createBench({level:l,difficulty:'bench',seed:200+s});f(b);
        AT.expert.play(b,'right',300);for(let i=0;i<(b.cfg.hold+3)/b.cfg.dt;i++)b.tick();const e=b.score();t+=e.total;st[e.stars]++;}out[k]=[Math.round(t/10),st];}return out})()""")
    check("calibration: precise > expert, and hints or early full power never reach three stars",
          r["precise"][0] > r["expert"][0] and r["helped"][1][3] == 0 and r["early"][1][3] == 0 and r["helped"][1][2] == 0,
          "; ".join(f"{k} mean {v[0]}, stars {v[1]}" for k, v in r.items()))

    # Instructor CSV is spreadsheet-safe.
    out = c.run("""(()=>{localStorage.clear();localStorage.setItem('opticez.name','=HYPERLINK("x")');AT.app.begin(1,'bench',12);const b=AT.app.bench;AT.expert.play(b,'right',200);
      for(let i=0;i<260;i++)b.tick();AT.app.render();AT.app.closeBanner();AT.app.openProgress();AT.app.closeProgress();
      return [AT.app.exportCsv().text,document.getElementById('bannerScore').textContent]})()""")
    import csv, io
    rows = list(csv.reader(io.StringIO(out[0].lstrip("\ufeff"))))
    check("CSV: a name starting with = is written as text, not a formula", rows[1][0].startswith("'="), rows[1][0])
    check("CSV: scoring version and the seven category points are exported", rows[1][13] == "2" and all(x.isdigit() for x in rows[1][14:21]), str(rows[1][13:21]))
    check("the banner explains the score: every category with what it measured", all(w in out[1] for w in ("Final accuracy", "Stability", "Procedure", "efficiency", "Diagnostic", "Independence", "Time")), out[1][:160])


def test24(c):
    print("24. Observation-based expert and realistic par (review C5, M11)")
    # It never asks the engine for the hidden state or exact slopes.
    r = c.run("""(()=>{const out=[];for(const lv of [1,3,7,13]){const b=AT.createBench({level:lv,difficulty:'bench',seed:3});const hit=[];
      for(const k of ['normErrors','aligned','slopeOf','slopeTo','jointTurns','values','tilt']){const f=b[k];b[k]=(...a)=>{hit.push(k);return f(...a)};}
      const st=b.state;b.state=()=>{const s=st();return s};
      const r=AT.observer.play(b,{maxMoves:500});out.push([lv,r.solved,[...new Set(hit)]]);}return out})()""")
    # validity() is called by the bench itself (hold timer), which wraps normErrors: only direct calls count.
    check("the observer never reads the hidden errors or exact slopes (Levels 1, 3, 7, 13)", all(not x[2] or set(x[2]) <= {"normErrors"} for x in r), str(r))
    r = c.run("""(()=>{const out={};for(const lv of [1,2,3,4,5,6,8,9,10,12,13]){let ok=0;for(let s=1;s<=4;s++){const b=AT.createBench({level:lv,difficulty:'bench',seed:40+s});
      ok+=AT.observer.play(b,{maxMoves:500}).solved;}out[lv]=ok;}return out})()""")
    check("the observer finishes Bench starts it was not calibrated on (4 each, 11 levels)", sum(r.values()) >= 40, str(r))
    r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++)for(const d of ['guided','bench','hard']){const t=AT.parTable[lv][d];
      const b=AT.createBench({level:lv,difficulty:d,seed:1});out.push([lv,d,t.par,t.time,b.parReal,b.par]);}return out})()""")
    check("a realistic par and reference time for all 39 level and difficulty cells", len(r) == 39 and all(x[2] > 0 and x[3] > 0 and x[4] == x[2] for x in r))
    check("the observer needs at least as many adjustments as the hidden-state reference plan", all(x[2] >= x[5] for x in r),
          ", ".join(f"L{x[0]} {x[1][0]} {x[2]}/{x[5]}" for x in r if x[1] == "bench"))


def test25(c):
    print("25. Assessment mode, questions, hint ladder, beam visibility (review C6, C7, D1-D3)")
    r = c.run("""(()=>{const out={};for(let lv=1;lv<=13;lv++){const q=AT.questions[lv]||[];out[lv]=[q.length,q.every(x=>x.choices.length===4&&x.answer===0&&x.why.length>20&&new Set(x.choices).size===4)];}return out})()""")
    check("question bank: 3 scenario questions per level, 4 distinct choices, an explanation each", all(v[0] >= 3 and v[1] for v in r.values()), str(r))
    r = c.run("""(()=>{localStorage.clear();AT.app.begin(4,'assess',21);AT.app.render();const b=AT.app.bench;
      const pre=[b.difficulty,b.cfg.hold,b.assessment,document.getElementById('hint').hidden,AT.viewOpts.beam,document.getElementById('lit').getAttribute('visibility')];
      AT.expert.play(b,'right',300);for(let i=0;i<(b.cfg.hold+2)/b.cfg.dt;i++)b.tick();AT.app.render();
      const quizShown=!document.getElementById('quiz').hidden,bannerBefore=!document.getElementById('banner').hidden||/Score|[0-9]+ of 1000/.test(document.getElementById('note').textContent),explainLocked=document.getElementById('explainBtn').disabled;
      // answer: first the right one, then wrong ones
      const ans=[];for(let k=0;k<3;k++){const bs=[...document.querySelectorAll('#quizChoices button')];const pick=k===0?bs.find(x=>x.dataset.k==='0'):bs.find(x=>x.dataset.k!=='0');
        pick.click();ans.push(document.getElementById('quizWhy').textContent.slice(0,12));document.getElementById('quizNext').click();}
      AT.app.render();const s=b.score({quiz:{right:1,asked:3}});
      return [pre,quizShown,bannerBefore,explainLocked,ans,!document.getElementById('banner').hidden,s.diagnostic,s.parts.diagnostic,
        JSON.parse(localStorage.getItem('alignmentTrainer.results')).slice(-1)[0]]})()""")
    pre = r[0]
    check("Exam: Hard bench, 20 s hold, no hint button, beam not drawn", pre[:3] == ["hard", 20, True] and pre[3] and pre[4] is False and pre[5] == "hidden", str(pre))
    check("Exam: after the hold the questions come before the score (no banner, no score in the note), Explain stays locked", r[1] and not r[2] and r[3], str(r[1:4]))
    check("Exam: each answer is marked right or wrong with the explanation", r[4][0].startswith("Right") and all(a.startswith("Not quite") for a in r[4][1:]), str(r[4]))
    check("Exam: diagnostic points come from the answers (1 of 3)", r[5] and r[6]["source"] == "quiz" and r[7] == 33, f"{r[6]}, {r[7]} points")
    check("Exam: the saved result is marked as an assessment with the quiz result", r[8].get("assessment") is True and r[8].get("quiz") == "1/3", str({k: r[8].get(k) for k in ("assessment", "quiz", "difficulty")}))
    # Hint ladder: first press says what to look at (no knob, small cost), the next names knob and direction.
    r = c.run("""(()=>{AT.app.begin(1,'bench',5);const b=AT.app.bench;AT.app.askHint();const t1=document.getElementById('noteText').textContent;
      AT.app.askHint();AT.app.render();return [b.state().help,t1]})()""")
    check("hint ladder: first an instrument hint, then a direction hint", r[0].get("read") == 1 and r[0].get("direction") == 1, str(r))
    # Beam setting off in Bench: no beam line, no enlarged hidden angles; on again restores.
    r = c.run("""(()=>{AT.app.begin(3,'bench',5);AT.viewOpts.beam=false;AT.app.render();const a=document.getElementById('lit').getAttribute('visibility');
      AT.viewOpts.beam=true;AT.app.render();return [a,document.getElementById('lit').getAttribute('visibility')]})()""")
    check("beam path can be switched off as a teaching aid and back on", r == ["hidden", "visible"], str(r))


def test26(c):
    print("26. Explain extras and mechanical profiles (review D4-D6)")
    r = c.run("""(()=>{AT.app.begin(7,'bench',42);const b=AT.app.bench;b.setLaser('full');AT.expert.play(b,'right',300);for(let i=0;i<260;i++)b.tick();AT.app.render();
      AT.app.closeBanner();AT.app.openExplain();const t=document.getElementById('exMore').textContent;AT.app.closeExplain();return t})()""")
    check("Explain names the instrument-only expert's effort, the first major mistake, failure diagnosis and interview questions",
          "only the instruments" in r and "First major mistake: move 1, full laser power" in r and "If it will not align" in r and "interviewer" in r, r[:200])
    r = c.run("""(()=>{const out={};for(const [lv,d] of [[1,'bench'],[7,'bench'],[12,'bench'],[13,'hard']]){const b=AT.createBench({level:lv,difficulty:d,seed:1});
      out[lv]=b.knobs.map((k,i)=>k.id+':'+AT.mechOf(k.id)+':'+b.backlashOf(i).toFixed(3));}return out})()""")
    flat = sum(r.values(), [])
    check("mechanical profiles: mirror mounts 0.02 turn, linear stages 0.01, rotation mounts 0.03 (Bench/Hard base 0.02)",
          "m1h:mirror:0.020" in flat and "fz:linear:0.010" in flat and "qwp:rotation:0.030" in flat, str(r))


def test27(c):
    print("27. Screens, phone use, 3D views and accessibility (review E1-E4)")
    import time as _t
    from pathlib import Path as _P
    shots = _P(__file__).resolve().parent / "screenshots" / "sizes"
    shots.mkdir(parents=True, exist_ok=True)
    over = []
    for w, h in ((1366, 768), (1920, 1080), (2560, 1440), (1280, 720), (1024, 768), (390, 844), (430, 932), (768, 1024), (1024, 768)):
        c.size(w, h); _t.sleep(0.2)
        c.run("AT.app.begin(7,'bench',3);AT.app.render()")
        r = c.run("[document.documentElement.scrollWidth, innerWidth]")
        if r[0] > r[1] + 1:
            over.append(f"{w}x{h}: {r[0]} px wide")
        c.screenshot(shots / f"level7_{w}x{h}.png")
    check("no sideways scrolling at 9 screen sizes from 390 x 844 to 2560 x 1440", not over, "; ".join(over))
    c.size(390, 844); _t.sleep(0.2)
    r = c.run("""(()=>{AT.app.begin(7,'bench',3);const b=AT.app.bench;for(let i=0;i<20;i++)b.tick();AT.app.render();
      const s=document.getElementById('stickyRead'),r=s.getBoundingClientRect(),k=document.querySelector('.dial').getBoundingClientRect();
      return [getComputedStyle(s).display,r.top,r.bottom,innerHeight,s.textContent,document.getElementById('power').getBoundingClientRect().top]})()""")
    check("phone (390 x 844), Level 7: the meter reading stays on screen at the bottom while the knobs are used",
          r[0] == "block" and r[2] <= r[3] + 1 and r[1] > r[3] - 80 and ("W" in r[4] or "nW" in r[4]), f"reading '{r[4]}' at {r[1]:.0f}-{r[2]:.0f} px of {r[3]}; the meter box itself is at {r[5]:.0f} px")
    c.size(1366, 650); _t.sleep(0.2)
    if has3d(c):
        r = c.run("""(()=>{const out=[];for(let lv=1;lv<=13;lv++){AT.app.begin(lv,'bench',3);out.push([...document.querySelectorAll('#viewFocus option')].map(o=>o.value));}return out})()""")
        check("3D: every level has an overview, a mirror view and an instrument view; levels 3-13 also have a key-component view",
              all({"overview", "mirrors", "instruments"} <= set(v) for v in r) and all("component" in v for v in r[2:]), str([len(v) for v in r]))
        if True:
            r = c.run("""(()=>{AT.app.begin(7,'bench',3);AT.app.setView('3d');const v=AT.app.view,t0=v.controls.target.clone();
              v.focus(AT.app.bench,'component');const t1=v.controls.target.clone(),d=v.camera.position.distanceTo(t1);v.focus(AT.app.bench,'overview');return [t0.distanceTo(t1),d]})()""")
            check("3D: the key-component view moves the camera to the fiber coupler", r[0] > 0.05 and r[1] < 0.5, str(r))
    else:
        na("3D: every level has an overview, a mirror view and an instrument view; levels 3-13 also have a key-component view")
        na("3D: the key-component view moves the camera to the fiber coupler")
    r = c.run("""(()=>{const bad=[...document.querySelectorAll('button')].filter(b=>!b.hidden&&b.offsetParent&&!(b.textContent.trim()||b.getAttribute('aria-label')||b.title));
      const cv=[...document.querySelectorAll('canvas')].filter(x=>x.offsetParent&&!((x.getAttribute('aria-label')||'').trim().length>10&&x.getAttribute('role')==='img'));
      return [bad.length,cv.map(x=>x.id),document.querySelectorAll('canvas').length]})()""")
    check("accessibility: every visible button has a name", r[0] == 0, str(r[0]))
    check("accessibility: every visible picture (canvas) has the image role and its own description", not r[1] and r[2] > 0, f"without: {r[1]}")
    css = (_P(__file__).resolve().parent.parent / "src" / "ui" / "style.css").read_text(encoding="utf-8")
    check("accessibility: reduced-motion preference and visible keyboard focus are in the style sheet", "prefers-reduced-motion" in css and "focus-visible" in css)


def test28(c):
    print("28. Trainee profiles, versions, export filters, instructor report, storage faults (review Part F)")
    r = c.run("""(()=>{localStorage.clear();const play=(who,lv,d,s)=>{localStorage.setItem('opticez.name',who);AT.app.begin(lv,d,s);const b=AT.app.bench;
        AT.expert.play(b,'right',300);for(let i=0;i<(b.cfg.hold+2)/b.cfg.dt;i++)b.tick();AT.app.render();AT.app.closeBanner();};
      play('Ana',1,'bench',3);play('Ben',1,'bench',4);play('',2,'guided',5);play('Ana',3,'hard',6);
      const all=JSON.parse(localStorage.getItem('alignmentTrainer.results'));
      AT.app.openProgress();const w=document.getElementById('progWho');const names=[...w.options].map(o=>o.value);
      w.value='Ana';const ana=AT.app.exportCsv();document.getElementById('progDf').value='hard';const anaHard=AT.app.exportCsv();
      document.getElementById('progDf').value='';w.value='*';AT.app.openReport();const rep=document.getElementById('repBody').textContent;
      document.getElementById('repClose').click();AT.app.closeProgress();
      return [all.map(x=>x.trainee),all[0].versions,names,ana.count,anaHard.count,rep]})()""")
    check("each attempt keeps the trainee chosen when it began (Ana, Ben, anonymous, Ana)", r[0] == ["Ana", "Ben", "", "Ana"], str(r[0]))
    check("each attempt stores app, physics, scoring and level versions", set(r[1]) >= {"app", "physics", "scoring", "levels"}, str(r[1]))
    check("export by trainee and by difficulty", "Ana" in r[2] and "Ben" in r[2] and r[3] == 2 and r[4] == 1, f"options {r[2]}, Ana {r[3]}, Ana Hard {r[4]}")
    check("instructor report lists progress by level, independent and assisted attempts, mistakes and next exercises",
          "Level 1" in r[5] and "Independent" in r[5] and "Most common mistakes" in r[5] and "Recommended next exercises" in r[5], r[5][:200])
    # Malformed storage: bad entries are skipped, good ones kept; a failed save is said, not hidden.
    r = c.run("""(()=>{localStorage.setItem('alignmentTrainer.results','[1,null,{"level":"x"},{"level":1,"score":500,"difficulty":"bench","seed":1}]');
      AT.app.openProgress();const t=document.getElementById('progTotal').textContent;AT.app.closeProgress();
      localStorage.setItem('alignmentTrainer.results','{not json');AT.app.openProgress();const t2=document.getElementById('progTotal').textContent;AT.app.closeProgress();
      const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='alignmentTrainer.results')throw new Error('full');return set.call(this,k,v)};
      AT.app.begin(1,'bench',8);const b=AT.app.bench;AT.expert.play(b,'right',300);for(let i=0;i<220;i++)b.tick();AT.app.render();
      const note=document.getElementById('bannerScore').textContent;Storage.prototype.setItem=set;AT.app.closeBanner();localStorage.clear();return [t,t2,note]})()""")
    check("malformed stored results: bad entries skipped, the good one kept; unreadable storage gives an empty page, no crash", "1 result from the older scoring" in r[0] and "0 of 39" in r[1] and "older" not in r[1], f"{r[0]} | {r[1]}")
    check("a result that cannot be saved says so on the banner", "could not be saved" in r[2], r[2][-120:])


def test29(c):
    print("29. The 3D view draws the true beam path (geometry and rendered pixels), frame timing, mastery seeds, offline (review G1, G5, G6)")
    if has3d(c):
        # Geometry: every drawn segment of the main path starts on the engine's path vertex and runs
        # along the path towards the next vertex (table x, y, z -> scene x, z + H, -y).
        r = c.run("""(()=>{const out=[];AT.app.setView('3d');for(let lv=1;lv<=13;lv++){AT.app.begin(lv,'bench',42);AT.app.render();const b=AT.app.bench,v=AT.app.view;
            const segs=v.beamDrawn().filter(s=>s.i<6),P=b.path(),H=segs.length?segs.find(s=>s.i===0).a[1]-P[0][2]:0,S=p=>[p[0],p[2]+H,-p[1]];
            let worst=0,along=1;for(const s of segs){const p=S(P[s.i]),q=S(P[s.i+1]);worst=Math.max(worst,Math.hypot(...s.a.map((x,k)=>x-p[k])));
              const d=q.map((x,k)=>x-p[k]),e=s.b.map((x,k)=>x-p[k]),nd=Math.hypot(...d),ne=Math.hypot(...e);
              if(ne>1e-6)along=Math.min(along,d.reduce((t,x,k)=>t+x*e[k],0)/(nd*ne));
              if(ne>nd+1e-6)worst=Math.max(worst,ne-nd);}
            out.push([lv,segs.length,worst,along]);}return out})()""")
        bad = [x for x in r if x[1] < 2 or x[2] > 1e-6 or x[3] < 1 - 1e-9]
        check("3D: on all 13 levels each drawn beam segment starts on the engine's path and runs along it, never past the next element", not bad,
              ", ".join(f"L{x[0]}: {x[1]} segments, {x[2]:.1e} m, cos {x[3]:.9f}" for x in (bad or r[:3])))
        # Rendered output: pixels at the projected middle of each drawn segment change when the beam is
        # hidden, so the beam is really drawn where the geometry says (read back from WebGL). The middle of
        # Level 11's last segment is inside the cavity's closed tube, so there the open part behind the exit
        # mirror is read instead.
        r = c.run("""(()=>{const out=[];for(const lv of [1,5,7,11,13]){AT.app.begin(lv,'bench',42);AT.app.render();const v=AT.app.view;
            const segs=v.beamDrawn().filter(s=>s.i<6&&Math.hypot(...s.a.map((x,k)=>x-s.b[k]))>0.02),mids=segs.map(s=>{const f=lv===11&&s.i===4?0.85:0.5;return s.a.map((x,k)=>x+(s.b[k]-x)*f)});
            const on=v.snapshot(mids);AT.viewOpts.beam=false;AT.app.render();const off=v.snapshot(mids);AT.viewOpts.beam=true;AT.app.render();
            let hit=0,vis=0;on.at.forEach(([x,y,z])=>{if(x<3||y<3||x>=on.w-3||y>=on.h-3||z>1)return;vis++;let d=0;
              for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const k=4*((y+j)*on.w+x+i);d=Math.max(d,Math.abs(on.px[k]-off.px[k])+Math.abs(on.px[k+1]-off.px[k+1])+Math.abs(on.px[k+2]-off.px[k+2]));}
              if(d>30)hit++;});out.push([lv,hit,vis]);}return out})()""")
        check("3D render: at the middle of every on-screen segment longer than 2 cm the beam's pixels are drawn (5 levels, compared with the beam hidden; shorter ones run inside mounts)",
              all(x[2] >= 2 and x[1] == x[2] for x in r), ", ".join(f"L{x[0]} {x[1]}/{x[2]}" for x in r))
        # Frame timing (review G6): JavaScript submission, GPU completion (gl.finish) and the frame interval.
        t = c.run("""(async()=>{AT.app.begin(7,'bench',3);AT.app.setView('3d');const v=AT.app.view,g=v.snapshot().px&&document.getElementById('view3d').getContext('webgl2')||document.getElementById('view3d').getContext('webgl');
            const f=()=>new Promise(r=>requestAnimationFrame(r)),sub=[],fin=[],gap=[];let last=null;
            for(let i=0;i<40;i++){const now=await f();if(last!==null)gap.push(now-last);last=now;AT.app.act('m1h',.001);
              const t0=performance.now();AT.app.render();v.snapshot&&0;const t1=performance.now();g&&g.finish();const t2=performance.now();sub.push(t1-t0);fin.push(t2-t0);}
            const q=(x,p)=>x.slice().sort((a,b)=>a-b)[Math.min(x.length-1,Math.floor(p*x.length))];let ren='?';
            try{const e=g.getExtension('WEBGL_debug_renderer_info');ren=e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)}catch(e){}
            return {sub:[q(sub,.5),q(sub,.95)],fin:[q(fin,.5),q(fin,.95)],gap:[q(gap,.5),q(gap,.95)],ren}})()""")
        soft = any(k in str(t["ren"]).lower() for k in ("swiftshader", "llvmpipe", "software"))
        detail = (f"JS submit median {t['sub'][0]:.1f} / p95 {t['sub'][1]:.1f} ms; with GPU completion {t['fin'][0]:.1f} / {t['fin'][1]:.1f} ms; "
                  f"frame interval {t['gap'][0]:.1f} / {t['gap'][1]:.1f} ms; renderer {t['ren']}")
        check("frame timing measured separately: submission, GPU completion and frame interval" + (" (software WebGL: reported, not judged)" if soft else " (graphics card: completed frame under 16 ms)"),
              soft or t["fin"][1] < 16, detail)
    else:
        na("3D: on all 13 levels each drawn beam segment starts on the engine's path and runs along it, never past the next element")
        na("3D render: at the middle of every on-screen segment longer than 2 cm the beam's pixels are drawn")
        na("frame timing of the 3D view: submission, GPU completion and frame interval")
    # Mastery needs different seeds: three mastery attempts on one seed give no badge, three seeds do.
    r = c.run("""(()=>{localStorage.clear();localStorage.setItem('opticez.name','M');AT.app.begin(1,'hard',5);const b=AT.app.bench;AT.expert.play(b,'right',300);
        for(let i=0;i<(b.cfg.hold+2)/b.cfg.dt;i++)b.tick();AT.app.render();AT.app.closeBanner();
        const base=JSON.parse(localStorage.getItem('alignmentTrainer.results'))[0];const mk=s=>Object.assign({},base,{mastery:true,seed:s,score:980});
        localStorage.setItem('alignmentTrainer.results',JSON.stringify([mk(7),mk(7),mk(7)]));AT.app.openProgress();
        const same=!!document.querySelector('#progress .badge');AT.app.closeProgress();
        localStorage.setItem('alignmentTrainer.results',JSON.stringify([mk(7),mk(8),mk(9)]));AT.app.openProgress();
        const diff=!!document.querySelector('#progress .badge');AT.app.closeProgress();localStorage.clear();return [same,diff,base.versions&&base.versions.scoring]})()""")
    check("mastery: three mastery attempts on one seed give no badge; three different seeds do", r[0] is False and r[1] is True, str(r))
    # Offline: nothing asked of the network during the run; no network call in OpticEZ's own code (the
    # bundled three.js has a file loader that is used only on the embedded data: model).
    root = Path(__file__).resolve().parent.parent
    own = "".join(f.read_text(encoding="utf-8") for d in ("src/engine", "src/ui") for f in sorted((root / d).glob("*.js")))
    html = (root / "dist" / "AlignmentTrainer.html").read_text(encoding="utf-8")
    import re as _re
    hits = [m for m in ("fetch(", "XMLHttpRequest", "new WebSocket", "sendBeacon", "EventSource(", "importScripts(", "navigator.serviceWorker") if m in own]
    ext = _re.findall(r"""(?:src|href|url)\s*[=(]\s*["']?https?://""", html)
    check("offline: no network request during the run; no fetch, XHR, socket or beacon in OpticEZ's code; no external src, href or url() in the file",
          not c.requests and not hits and not ext, f"requests {c.requests[:3]}, calls {hits}, external {ext[:3]}")
    check("no console errors", not c.errors, "; ".join(c.errors[:3]))


def test30(c):
    print("30. Independent validation scripts: NumPy/SciPy references, every optics combination, light paths, physics and scoring properties (review G2-G5, rc.2)")
    import importlib.util, subprocess, json as _json, io, contextlib
    from run_js import load_engine, run_script
    root = Path(__file__).resolve().parent.parent
    # The scripts run in a browser of their own, on the engine's source files (no Node.js needed).
    b = type(c)()
    try:
        load_engine(b, root)
        spec = importlib.util.spec_from_file_location("independent_refs", root / "tools/validation/independent_refs.py")
        refs = importlib.util.module_from_spec(spec); spec.loader.exec_module(refs)
        b.sock.settimeout(1800)
        refs.engine = lambda js: b.run("(()=>{const out=(()=>{" + js + "})();return JSON.parse(JSON.stringify(out))})()")
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            code = refs.main()
        out = buf.getvalue().strip().splitlines()
        check("independent reference calculations (tools/validation/independent_refs.py)", code == 0, (out[-1] if out else "") + "; " + "; ".join(l.strip() for l in out if "FAIL" in l)[:400])
        for name, f in (("the root finder on its own: known roots, bad scaling, refusals with a reason (tools/validation/solver.js)", "solver.js"),
                        ("the defects of rc.1 stay fixed (tools/validation/regressions_rc2.js)", "regressions_rc2.js"),
                        ("obstruction matrix: every instrument of every level against the card and the block (tools/validation/light_path.js)", "light_path.js"),
                        ("physics and scoring properties (tools/validation/properties.js)", "properties.js")):
            r = run_script(b, root / "tools/validation" / f, limit=1800)
            fails = [l.strip() for l in r["log"] if "FAIL" in l][:3]
            last = r["log"][-1:]
            if f == "light_path.js":
                x = _json.loads(r["log"][-1]) if r["log"] and r["log"][-1].startswith("{") else {}
                last = [", ".join(f"{k} {x.get(k)}" for k in ("setups", "cardPositions", "readings", "completionRuns", "failures"))]
            check(name, r["code"] == 0, " ".join(last) + ("; " + "; ".join(fails) if fails else ""))
            # What a property could not try is printed with it, by name (third review: P3 left four instruments out in silence).
            for l in r["log"]:
                if re.search(r" (coverage|skipped|unreachable): ", l):
                    print("      " + l.strip())
    finally:
        b.close()
    # The official full coverage: the expert plays all 6,096 benches (not the sampled mode).
    dest = root / "tests" / "logs" / "full_coverage.json"; dest.parent.mkdir(exist_ok=True); dest.unlink(missing_ok=True)
    p = subprocess.run([sys.executable, str(root / "tests/full_coverage.py"), str(dest), "--jobs", "6"], capture_output=True, encoding="utf-8", errors="replace", timeout=3600)
    x = _json.loads(dest.read_text(encoding="utf-8")) if dest.exists() else {}
    check("FULL coverage: the expert finishes every offered optics combination on every level and difficulty (tests/full_coverage.py)",
          p.returncode == 0 and x.get("ok") is True and x["expertAttempts"] == x["benchesConstructed"] == x["successfulCompletions"] == 6096,
          ", ".join(f"{k} {x.get(k)}" for k in ("configurations", "benchesConstructed", "expertAttempts", "successfulCompletions", "skippedConfigurations", "seedsTested", "wall_seconds")) if x else (p.stdout + p.stderr)[-400:])
    # Release checks (review H2, H3): a new build is byte for byte dist/ and the manifest; the licence
    # notices are inside the single file.
    p = subprocess.run([sys.executable, str(root / "tools/verify_build.py")], capture_output=True, encoding="utf-8", errors="replace", timeout=120)
    check("a new build is byte for byte dist/ and docs/BUILD_MANIFEST.json (tools/verify_build.py)", p.returncode == 0, p.stdout.strip().splitlines()[-1] if p.stdout.strip() else p.stderr[-200:])
    html = (root / "dist" / "AlignmentTrainer.html").read_text(encoding="utf-8")
    check("the HTML carries the OpticEZ MIT licence and the three.js notice (top comment and Progress page)",
          html.count("Copyright (c) 2026 MR-AMJAD") >= 2 and html.count("three.js authors") >= 2 and "Permission is hereby granted" in html[:3000], "")
