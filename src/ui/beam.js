/* Shared by the 2D and 3D views: how far light goes along the bench, which side beams are lit, and
   the display colour of a laser line. (The 3D view itself is in scene.js.) */
(function (root) {
  'use strict';
  /* How far along the bench light really goes: to the card or the beam block if they are in, else
     to the end of the bench, or to the first place where an optic clips nearly all of it (an iris
     plate or a mirror edge the beam misses). Both views draw the beam this far, on its true path. */
  const AT0 = root.AT = root.AT || {};
  AT0.beamStop = (bench, st) => {
    const L = bench.lay, P = bench.laserPower();
    if (st.blocked) return 0.01;
    let cap = AT0.beamEnd(bench);
    if (st.card !== null) cap = Math.min(cap, st.card);
    // Card and block are handled above; apertures (iris plates, mirror edges, lens rims) count here.
    for (let i = 1; i <= 80; i++) {
      const s = L.sM1 + (cap - L.sM1) * i / 80, b = bench.beamAt(s, { card: true, block: true });
      if (!(b.power >= 0.01 * P)) return s;
    }
    return cap;
  };
  /* Where the light the level uses ends: the engine's required end (last instrument, the fiber, the
     objective focus, the cat's eye mirror), or a beam dump after the Level 2 rail. */
  AT0.beamEnd = bench => {
    const L = bench.lay, cfg = bench.cfg;
    if (cfg.irises.length && cfg.irises[0].rail) return L.sM2 + cfg.irises[0].rail[1] + 0.05;
    if (cfg.aom) return bench.lensAt()[0].s + bench.info.f;
    return bench.requiredEnd();
  };
  /* Which side beams carry light (more than 1% of the laser, as beamStop): the arms that leave the
     bench and the outputs. Read from the engine's instruments, so both views agree with the readings. */
  AT0.sideBeams = bench => {
    const cfg = bench.cfg, lit = p => p >= 0.01 * bench.laserPower(), need = () => bench.detectors()[0].needs;
    if (cfg.michelson) { const f = bench.face(0); return { arm2: need()[1].free, output: lit(f.power) }; }
    if (cfg.mz) { const f = bench.face(0); return { armA: need()[0].free, armB: need()[1].free, output: lit(f.power) }; }
    if (cfg.polar) return { output: lit(bench.face(1).R) };
    if (cfg.aom) return { output: lit(bench.truePower()) };
    return {};
  };
  const AT = root.AT = root.AT || {};
  /* Display colour of a laser line, 0 to 255 each (shared with the 2D views). */
  AT.beamColour = lambda => lambda < 450e-9 ? [150, 80, 255] : lambda < 560e-9 ? [70, 255, 90] : [255, 58, 38];
})(globalThis);
