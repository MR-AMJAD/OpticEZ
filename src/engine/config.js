/* Level settings. Everything tunable is here. SI units (m, rad, W, s); knobs in turns.
   Distances along the bench after mirror 2 are measured from M2. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const mm = 1e-3;

  const common = {
    laser: { lambda: 633e-9, waist: 0.5 * mm, power: 1e-3, low: 0.1 }, // low: fraction passed at low power
    mirrorRadius: 12.7 * mm,
    cardHalf: 15 * mm,
    hold: 10,          // s the target must hold to finish
    dt: 0.05,          // simulation tick, s
    knob: { pitch: 0.254 * mm, arm: 25 * mm, travel: 3 },
    steps: { coarse: 1 / 8, fine: 1 / 100, touch: 1 / 1000 },
    meterAverage: 0.3, // s
    settleTime: 0.7,   // time constant, so a creep is over in about 2 s
    /* Scoring: weights and thresholds are in AT.scoring.config (score.js). A level may set
       score.refTime (s of active time for the full time share); otherwise it follows from par. */
    score: {},
    /* The scripted expert stops once every error is under aim x tolerance, leaving room for drift,
       and leaves an axis alone under skip x tolerance. On a mount that settles it waits settleWait s
       before looking again. Par plans the same walk with the small-angle formulas to the stricter
       parAim, so that the real 3D bench, crosstalk and drift still fit inside it. */
    expert: { aim: 0.75, parAim: 0.5, skip: 0.3, settleWait: 3 }
  };
  const effects = {
    guided: { hold: 5, backlash: 0, crosstalk: 0, settle: 0, drift: 0, slope: 0, noise: 0, paidHints: false },
    bench: { hold: 10, backlash: 0.02, crosstalk: 0.03, settle: 0, drift: 0, slope: 0, noise: 0.005, paidHints: true },
    // drift: random walk of each mirror angle, rad per sqrt(minute). slope: steady drift, rad per minute.
    hard: { hold: 15, backlash: 0.02, crosstalk: 0.03, settle: 0.05, drift: 5e-6, slope: 3e-6, noise: 0.005, paidHints: true }
  };
  const iris = at => ({ at, hole: 1 * mm, plate: 8 * mm });

  /* Mechanical profiles by component (review D4). Each difficulty sets a base backlash (turns)
     and crosstalk; the profile scales the backlash for that kind of adjuster, and crosstalk acts
     only between the two screws of a kinematic mount. These are educational defaults chosen to
     be of the right order, NOT measured data for any product:
     - kinematic mirror (and tip/tilt) mount, fine-thread screw (about 0.25 mm pitch) against
       a spring: 0.02 turn is about 5 µm of screw travel;
     - linear stage with micrometer and a preloaded spring (fiber focus, lens rails, pinhole x/y/z,
       arm length): about half that;
     - rotation mount (waveplates, AOM tilt): about 1.5 times, for the gear or cone-drive play.
     Sources for the order of magnitude: manufacturers' adjuster specifications list sensitivities of
     a few µm to sub-µm and do not usually state backlash; values here are to be checked against
     the mounts an institution uses. */
  // Versions stored with every attempt (review F1).
  AT.VERSION = { app: '0.9.0', physics: 3, scoring: 2, levels: 2 };
  AT.mech = {
    mirror: { backlash: 1, name: 'kinematic mount, fine-thread screw' },
    linear: { backlash: 0.5, name: 'linear stage, micrometer with spring preload' },
    rotation: { backlash: 1.5, name: 'rotation mount' }
  };
  AT.mechOf = id => /^(qwp|hwp|aomt)$/.test(id) ? 'rotation'
    : /^(lx|ly|l2x|l2y|sp|l1z|l2z|fz|arm|phx|phy|lz|rz|cz)$/.test(id) ? 'linear' : 'mirror';

  /* start.near: distance of the spot from the near target point.
     start.far: distance it will have at the far point once the near one is centred with M1.
     shape 'level': the beam starts almost straight sideways (within flat) and only its height is off. */
  AT.levels = {
    1: Object.assign({}, common, {
      id: 1,
      geometry: { laserToM1: 0.2, D: 0.3, end: 1.15 },
      irises: [iris(0.2), iris(1.0)],
      meter: { at: 1.1 },
      target: { planes: [0.2, 1.0], r: 0.1 * mm },
      difficulty: {
        guided: Object.assign({ start: { near: [2 * mm, 5 * mm], far: [3 * mm, 5 * mm] } }, effects.guided),
        bench: Object.assign({ start: { near: [4 * mm, 11 * mm], far: [5 * mm, 10 * mm] } }, effects.bench),
        hard: Object.assign({ start: { near: [7 * mm, 14 * mm], far: [8 * mm, 16 * mm] } }, effects.hard)
      }
    }),
    2: Object.assign({}, common, {
      id: 2,
      geometry: { laserToM1: 0.2, D: 0.3, end: 1.4 },
      irises: [Object.assign(iris(0.1), { rail: [0.1, 1.3] })],
      meter: null,
      target: { planes: [0.1, 1.3], u: 0.5 * mm, v: 0.2 * mm },
      difficulty: {
        guided: Object.assign({ start: { shape: 'level', flat: 0.3 * mm, near: [1.5 * mm, 3 * mm], far: [2 * mm, 4 * mm] } }, effects.guided),
        bench: Object.assign({ start: { shape: 'level', flat: 0.3 * mm, near: [2 * mm, 5 * mm], far: [3 * mm, 7 * mm] } }, effects.bench),
        hard: Object.assign({ start: { shape: 'level', flat: 0.3 * mm, near: [4 * mm, 9 * mm], far: [5 * mm, 11 * mm] } }, effects.hard)
      }
    })
  };

  /* Optics the student can change. Typical round values, not any maker's specification.
     A 2-inch mount has about twice the lever arm of a 1-inch one: each turn tilts the mirror
     half as much, so it is finer, but the same screw travel gives only half the tilt range. */
  AT.mounts = {
    '1in': { mirrorRadius: 12.7 * mm, arm: 25 * mm },
    '2in': { mirrorRadius: 25.4 * mm, arm: 50 * mm }
  };
  AT.opticsChoices = {
    beam: [0.5 * mm, 1 * mm, 2 * mm, 3 * mm],      // 1/e2 diameter at the laser
    lambda: [405e-9, 532e-9, 633e-9],
    mount: ['1in', '2in'],
    hole: [1 * mm, 2 * mm, 3 * mm, 4 * mm],        // iris hole diameter
    lensF: [0.1, 0.15, 0.2],                       // Level 3 lens focal length
    teleF2: [0.15, 0.2, 0.25],                     // Level 4 second lens (the first is 50 mm)
    lensSize: [12.7 * mm, 25.4 * mm],              // lens diameter (the adjustable lens)
    relay: ['100/200', '75/150', '50/200'],        // Level 5 lenses f1/f2, mm (not 1:1: there both lenses do the same)
    objective: ['20x', '40x', '60x'],              // Level 6
    expand: [3, 5, 7],                             // Level 6 beam expander before the mirrors
    coupler: [4.5 * mm, 8 * mm, 11 * mm],          // Level 7 fiber coupling lens
    source: ['auto', 'hene', 'short'],             // Level 8: by difficulty, HeNe, short coherence
    split: [0.5, 0.7, 0.9],                        // Level 9: reflected fraction of the beam splitters
    pinhole: [10e-6, 15e-6, 20e-6, 30e-6, 50e-6],  // Level 10 pinhole diameter
    filterF: [8 * mm, 16 * mm, 25 * mm],           // Level 10 focusing lens
    mmLens: [0.3, 0.4, 0.5],                       // Level 11 mode-matching lens
    finesse: [100, 300, 3000],                     // Level 11 cavity finesse
    input: ['fiber', 'linear'],                    // Level 12: light from a fiber (elliptical) or a laser (linear)
    extinction: [100, 1000, 10000],                // Level 12 splitter extinction ratio
    rf: [80e6, 200e6],                             // Level 13 AOM centre frequency
    catF: [0.1, 0.15, 0.25]                        // Level 13 cat's eye lens
  };
  AT.opticsDefault = { beam: 1 * mm, lambda: 633e-9, mount: '1in', hole: 2 * mm, lensF: 0.15, teleF2: 0.2, lensSize: 25.4 * mm,
    relay: '100/200', objective: '40x', expand: 5, coupler: 4.5 * mm, source: 'auto',
    split: 0.5, pinhole: 20e-6, filterF: 16 * mm, mmLens: 0.4, finesse: 300, input: 'fiber', extinction: 1000,
    rf: 80e6, catF: 0.15 };

  /* The level with these optics in place. Returns a new object; the level itself is unchanged. */
  AT.withOptics = (cfg, o) => {
    if (!o) return cfg;
    o = Object.assign({}, AT.opticsDefault, o);
    const m = AT.mounts[o.mount];
    const out = Object.assign({}, cfg, {
      optics: o,
      laser: Object.assign({}, cfg.laser, { lambda: o.lambda, waist: o.beam / 2 }),
      mirrorRadius: m.mirrorRadius,
      knob: Object.assign({}, cfg.knob, { arm: m.arm }),
      irises: cfg.irises.map(i => Object.assign({}, i, { hole: o.hole / 2 })),
      // Mirror knobs on the lens-type levels turn the beam less per turn on a longer lever.
      knobs: cfg.knobs && cfg.knobs.map(k => k.mirror ? Object.assign({}, k, { gain: k.gain * screw.arm / m.arm }) : k)
    });
    if (cfg.fiber) {
      out.fiber = Object.assign({}, cfg.fiber, { f: o.coupler, wf: AT.fibers[Math.round(o.lambda * 1e9)] });
      return out;
    }
    if (cfg.mz) {
      out.mz = Object.assign({}, cfg.mz, { split: o.split });
      return out;
    }
    if (cfg.cavity) {
      out.cavity = Object.assign({}, cfg.cavity, { f: o.mmLens, finesse: o.finesse });
      // The photodiode stands 5 cm behind the exit mirror, wherever the lens puts the cavity.
      const pd = cfg.cavity.at + o.mmLens + cfg.cavity.L + 0.05;
      out.meter = Object.assign({}, cfg.meter, { at: pd });
      out.geometry = Object.assign({}, cfg.geometry, { end: pd + 0.05 });
      return out;
    }
    if (cfg.polar) {
      out.polar = Object.assign({}, cfg.polar, { input: o.input, extinction: o.extinction });
      return out;
    }
    if (cfg.aom) {
      out.aom = Object.assign({}, cfg.aom, { rf: o.rf, f: o.catF });
      out.geometry = Object.assign({}, cfg.geometry, { end: cfg.aom.at + 2 * o.catF + 0.05 });
      return out;
    }
    if (cfg.filter) {
      out.filter = Object.assign({}, cfg.filter, { pinhole: o.pinhole, f: o.filterF });
      return out;
    }
    if (cfg.michelson) {
      out.laser.waist = o.beam / 2 * cfg.michelson.expand;
      out.michelson = Object.assign({}, cfg.michelson, { source: o.source });
      return out;
    }
    if (cfg.relay) {
      const [f1, f2] = o.relay.split('/').map(x => x / 1000);
      out.lenses = [Object.assign({}, cfg.lenses[0], { f: f1, at: f1, radius: o.lensSize / 2 }),
        Object.assign({}, cfg.lenses[1], { f: f2, at: 2 * f1 + f2, radius: o.lensSize / 2 })];
      out.camera = Object.assign({}, cfg.camera, { at: 2 * (f1 + f2) });
      out.shear = Object.assign({}, cfg.shear, { at: 2 * (f1 + f2) - 0.13 });
      out.geometry = Object.assign({}, cfg.geometry, { end: 2 * (f1 + f2) + 0.1 });
      return out;
    }
    if (cfg.objective) {
      out.objective = Object.assign({}, cfg.objective, AT.objectives[o.objective], { name: o.objective, expand: o.expand });
      out.laser.waist = o.beam / 2 * o.expand;
      return out;
    }
    if (cfg.lenses) {
      const L = cfg.lenses.map(l => Object.assign({}, l)), moving = L[L.length - 1];
      moving.radius = o.lensSize / 2;
      if (cfg.shear) {
        // The second lens sits f1 + f2 after the first; the shear plate and camera follow it.
        moving.f = o.teleF2; moving.at = L[0].at + L[0].f + o.teleF2;
        out.shear = Object.assign({}, cfg.shear, { at: moving.at + 0.25 });
        out.camera = Object.assign({}, cfg.camera, { at: moving.at + 0.7 });
        out.geometry = Object.assign({}, cfg.geometry, { end: moving.at + 0.8 });
      } else moving.f = o.lensF;
      out.lenses = L;
    }
    return out;
  };

  /* The iris transmission is a clipped Gaussian with no diffraction, which holds while the hole
     is at least as wide as the beam on it (86 % or more passes when centred). Smaller holes would
     need a diffraction model, so they are not offered yet. Returns the largest beam radius on any
     iris position and whether the hole is wide enough. */
  AT.holeFits = (cfg, o) => {
    const c = AT.withOptics(cfg, o), O = AT.optics, L = c.laser, g = c.geometry;
    const q0 = O.qAtWaist(L.waist, L.lambda);
    let far = 0;
    c.irises.forEach(i => (i.rail || [i.at]).forEach(at => { far = Math.max(far, g.laserToM1 + g.D + at); }));
    const w = O.qRadius(O.qThrough(q0, O.free(far || g.laserToM1 + g.D)), L.lambda);
    return { w, fits: !c.irises.length || c.irises[0].hole >= w * 0.999 };
  };

  /* Lens levels. The mirrors are already aligned and stay fixed; the beam runs straight along
     the last leg. Knobs: gain is the change per turn (m for a screw that pushes, rad for one
     that tilts), travel in turns, pair: the knob it shares a mount with (crosstalk), target and
     axis: the reading it mainly moves, drift: how much of the mount drift (rad per sqrt minute)
     it feels, in its own units per rad. steps: coarse, fine and touch steps, in turns. */
  const screw = { pitch: 0.254 * mm, arm: 25 * mm };
  const lensKnob = (id, pair, target, axis, extra) => Object.assign({
    id, pair, target, axis, gain: screw.pitch, travel: 4, drift: 0.4, steps: [1 / 8, 1 / 100, 1 / 1000]
  }, extra);
  const tiltKnob = (id, pair, target, axis) => lensKnob(id, pair, target, axis,
    { gain: screw.pitch / screw.arm, travel: 3, drift: 1 });
  const bigKnob = (...a) => Object.assign(fold(...a), { travel: 6 });
  const camera = at => ({ at, half: 4 * mm, pixel: 5.2e-6, tol: 0.1 * mm });
  /* A mirror knob on a lens-type level, as beam angle per turn: k = AT.optics.mirrorGain(axis) for a
     45 degree fold mirror (2 horizontal, sqrt 2 vertical), or 1 where the level's value is the mirror
     tilt itself (the Michelson arm mirror, the cat's eye mirror). Scaled with the mount's lever arm by
     withOptics. fold(id, pair, target, axis) is the 45 degree case. */
  const mirrorKnob = (id, pair, target, axis, k) => lensKnob(id, pair, target, axis,
    { gain: k * screw.pitch / screw.arm, travel: 3, drift: k, mirror: true });
  const fold = (id, pair, target, axis) => mirrorKnob(id, pair, target, axis, AT.optics.mirrorGain(axis));

  AT.levels[3] = Object.assign({}, common, {
    id: 3, kind: 'lens',
    geometry: { laserToM1: 0.2, D: 0.3, end: 1.2 },
    // The iris sits upstream of the lens and catches the back-reflection on its rear face.
    irises: [{ at: 0.2, hole: 1 * mm, plate: 8 * mm, back: true }],
    meter: null,
    // Plano-convex, curved side towards the laser. thick: centre thickness.
    lenses: [{ at: 0.35, f: 0.15, n: 1.515, thick: 4 * mm, radius: 12.7 * mm, moves: true }],
    camera: camera(1.1),
    back: { tol: 0.3 * mm, reflect: 0.042 },
    target: { r: 0.1 * mm },
    knobs: [lensKnob('lx', 1, 1, 0), lensKnob('ly', 0, 1, 1), tiltKnob('lh', 3, 0, 0), tiltKnob('lv', 2, 0, 1)],
    walk: [1, 0], // the expert centres the lens on the camera first, then sets the tilt
    difficulty: {
      guided: Object.assign({ start: { decentre: [0.1 * mm, 0.3 * mm], tilt: [3e-3, 8e-3] } }, effects.guided),
      bench: Object.assign({ start: { decentre: [0.2 * mm, 0.5 * mm], tilt: [5e-3, 12e-3] } }, effects.bench),
      hard: Object.assign({ start: { decentre: [0.3 * mm, 0.7 * mm], tilt: [8e-3, 16e-3] } }, effects.hard)
    }
  });

  /* Keplerian telescope: L1 fixed and centred, L2 on a stage along the beam (micrometer,
     0.5 mm per turn) with an x, y mount. A wedged shear plate after L2 shows the collimation. */
  AT.levels[4] = Object.assign({}, common, {
    id: 4, kind: 'lens',
    geometry: { laserToM1: 0.2, D: 0.3, end: 1.15 },
    irises: [],
    meter: null,
    lenses: [{ at: 0.1, f: 0.05, n: 1.515, thick: 3 * mm, radius: 6.35 * mm },
      { at: 0.35, f: 0.2, n: 1.515, thick: 4 * mm, radius: 12.7 * mm, moves: true }],
    shear: { at: 0.6, s: 2 * mm, n: 1.515, wedge: 2.6e-4, tol: Math.tan(2 * Math.PI / 180) },
    camera: camera(1.05),
    target: { r: 0.1 * mm },
    knobs: [lensKnob('sp', -1, 0, 0, { gain: 0.5 * mm, travel: 15, drift: 2, steps: [1, 1 / 10, 1 / 100] }),
      lensKnob('l2x', 2, 1, 0), lensKnob('l2y', 1, 1, 1)],
    walk: [0, 1],
    difficulty: {
      guided: Object.assign({ start: { spacing: [1 * mm, 2.5 * mm], decentre: [0.1 * mm, 0.25 * mm] } }, effects.guided),
      bench: Object.assign({ start: { spacing: [2 * mm, 5 * mm], decentre: [0.15 * mm, 0.4 * mm] } }, effects.bench),
      hard: Object.assign({ start: { spacing: [3 * mm, 6 * mm], decentre: [0.2 * mm, 0.6 * mm] } }, effects.hard)
    }
  });

  /* Level 5: a 4f relay images the galvo (it stands where M2 was) onto the objective pupil.
     Both lenses are on stages with micrometers. The galvo scans the beam +-scan (beam angle);
     the pupil camera shows how far the beam walks over the scan, the shear plate whether the
     relay leaves the beam collimated. Nominal: galvo f1 before L1, lenses f1 + f2 apart,
     pupil f2 after L2. */
  const stageKnob = (id, target) => lensKnob(id, -1, target, 0, { gain: 0.5 * mm, travel: 30, drift: 2, steps: [1, 1 / 10, 1 / 100] });
  AT.levels[5] = Object.assign({}, common, {
    id: 5, kind: 'lens', task: 'relay',
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.7 },
    irises: [], meter: null,
    relay: { scan: 35e-3, pupil: 8 * mm, tol: 0.02 },
    lenses: [{ at: 0.1, f: 0.1, n: 1.515, thick: 4 * mm, radius: 12.7 * mm, moves: true },
      { at: 0.4, f: 0.2, n: 1.515, thick: 4 * mm, radius: 12.7 * mm, moves: true }],
    shear: { at: 0.47, s: 1 * mm, n: 1.515, wedge: 2.6e-4, tol: Math.tan(2 * Math.PI / 180) },
    camera: { at: 0.6, half: 5 * mm, pixel: 5.2e-6, tol: 0.02 },
    target: { r: 0.1 * mm },
    knobs: [stageKnob('l1z', 0), stageKnob('l2z', 1)],
    walk: [0, 1], // L1 sets where the galvo is imaged, L2 then restores the collimation
    difficulty: {
      guided: Object.assign({ start: { lens: [2 * mm, 5 * mm] } }, effects.guided),
      bench: Object.assign({ start: { lens: [3 * mm, 8 * mm] } }, effects.bench),
      hard: Object.assign({ start: { lens: [5 * mm, 12 * mm] } }, effects.hard)
    }
  });

  /* Level 6: an objective. M1 is aligned and fixed; M2 steers the beam (already expanded to fill
     the back aperture) onto the objective, which sits in a tip/tilt mount. Decentre on the back
     aperture makes the focus walk sideways as it is defocused (z d / f); an angle between beam
     and objective axis adds coma, a set amount per degree (a property of the objective design,
     so a level setting, not a law). */
  AT.objectives = {
    '20x': { f: 10 * mm, NA: 0.4, coma: 0.3 },
    '40x': { f: 5 * mm, NA: 0.65, coma: 0.5 },
    '60x': { f: 3.33 * mm, NA: 0.85, coma: 0.8 }
  };
  AT.levels[6] = Object.assign({}, common, {
    id: 6, kind: 'lens', task: 'objective',
    // The beam reaches the mirrors already expanded 5 times (the expander is not part of the task).
    laser: Object.assign({}, common.laser, { waist: 2.5 * mm }),
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.55 },
    irises: [], meter: null, lenses: [],
    objective: Object.assign({ at: 0.4, name: '40x', expand: 5, pivot: 30 * mm, parfocal: 45 * mm, decentreTol: 0.1 * mm, comaTol: 1 / 14 }, AT.objectives['40x']),
    target: { r: 0.1 * mm },
    knobs: [
      // M2 is a 45 degree fold: 2 x its tilt horizontally, sqrt 2 x vertically (was 2 for both: review A3).
      fold('m2h', 1, 0, 0), fold('m2v', 0, 0, 1),
      tiltKnob('oh', 3, 1, 0), tiltKnob('ov', 2, 1, 1)],
    walk: [0, 1], // centre on the back aperture with M2, then tilt the objective to remove the coma
    difficulty: {
      guided: Object.assign({ start: { decentre: [0.3 * mm, 0.8 * mm], tilt: [3e-3, 6e-3] } }, effects.guided),
      bench: Object.assign({ start: { decentre: [0.5 * mm, 1.5 * mm], tilt: [4e-3, 10e-3] } }, effects.bench),
      hard: Object.assign({ start: { decentre: [0.8 * mm, 2 * mm], tilt: [6e-3, 14e-3] } }, effects.hard)
    }
  });

  /* Level 7: fiber coupling. Both mirrors steer the beam into an aspheric lens (focal length f)
     that focuses it onto a single-mode fiber on a focus stage. The coupling is the exact overlap of
     the propagated Gaussian beam (complex q) with the fiber's mode at the facet (hard.js), so the
     size and curvature mismatch, offset, angle and their cross terms all count. The goal is 90% of
     the best these optics allow; the tolerances are solved on that overlap (each error alone costs
     the same share as frac of its 1/e value in the plan formula, and the worst mix keeps 90%). */
  AT.fibers = { 405: 1.4e-6, 532: 1.75e-6, 633: 2.15e-6 }; // mode field radius of a fiber single-mode at that wavelength
  AT.levels[7] = Object.assign({}, common, {
    id: 7, kind: 'lens', task: 'fiber',
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.45 },
    irises: [], lenses: [],
    fiber: { at: 0.35, f: 4.5 * mm, wf: 2.15e-6, frac: 0.18, target: 0.06 },
    meter: { at: 0.45 },
    target: { r: 0.1 * mm },
    knobs: [fold('m1h', 1, 1, 0), fold('m1v', 0, 1, 1), fold('m2h', 3, 0, 0), fold('m2v', 2, 0, 1),
      lensKnob('fz', -1, 2, 0, { gain: screw.pitch, travel: 3, drift: 0.2, steps: [1 / 8, 1 / 100, 1 / 1000] })],
    walk: [0, 1, 2], // spot onto the core with M2, angle with M1 (walking the beam), then focus
    // Start: each error in units of its 1/e value (spot offset, angle, focus).
    difficulty: {
      guided: Object.assign({ start: { a: [0.8, 1.3], b: [0.8, 1.3], c: [0.5, 1.2] } }, effects.guided),
      bench: Object.assign({ start: { a: [1.2, 1.9], b: [1.2, 1.9], c: [1, 2] } }, effects.bench),
      hard: Object.assign({ start: { a: [1.8, 2.6], b: [1.8, 2.6], c: [1.5, 3] } }, effects.hard)
    }
  });

  /* Level 8: Michelson interferometer. M1 and M2 are aligned and fixed. A beam splitter sends
     the beam (expanded 4 times) to a fixed mirror (arm 1, straight on) and to a mirror on a tip/tilt
     mount and a fine stage (arm 2, to the side). A tilt a of that mirror gives fringes lambda/(2a)
     apart; the path difference 2 dL sets the contrast through the source's coherence. The mount
     pivots at a corner, so tilting it also moves the mirror centre by half the lever arm per radian. */
  AT.sources = { hene: { dnu: 1.5e9 }, short: { dlambda: 20e-9 } };
  AT.levels[8] = Object.assign({}, common, {
    id: 8, kind: 'lens', task: 'michelson',
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.45 },
    laser: Object.assign({}, common.laser, { waist: 2 * mm }),
    irises: [], lenses: [], meter: null,
    michelson: { bs: 0.3, arm: 0.15, out: 0.06, far: 1.0, expand: 4, fringes: 0.5, contrast: 0.9, lever: 12.5 * mm },
    target: { r: 0.1 * mm },
    knobs: [mirrorKnob('mh', 1, 0, 0, 1), mirrorKnob('mv', 0, 0, 1, 1),
      // A fine-thread (differential) screw on the arm stage: 50 um per turn.
      lensKnob('arm', -1, 1, 0, { gain: 50e-6, travel: 10, drift: 0.05, steps: [1 / 10, 1 / 100, 1 / 1000] })],
    walk: [0, 1], // remove the tilt fringes, then find the contrast peak
    // Start: mirror tilt (rad) and arm mismatch (m). Hard uses the short-coherence source.
    difficulty: {
      guided: Object.assign({ start: { tilt: [0.12e-3, 0.3e-3], arm: [0.02 * mm, 0.2 * mm] }, source: 'hene' }, effects.guided),
      bench: Object.assign({ start: { tilt: [0.3e-3, 0.9e-3], arm: [0.02 * mm, 0.2 * mm] }, source: 'hene' }, effects.bench),
      hard: Object.assign({ start: { tilt: [0.4e-3, 1.2e-3], arm: [15e-6, 50e-6] }, source: 'short' }, effects.hard)
    }
  });

  /* Level 9: Mach-Zehnder. M1 and M2 are aligned and fixed. BS1 splits the beam: arm A goes
     straight to mirror MA and turns to BS2; arm B turns to mirror MB and on to BS2. Arm B is steered
     by MB (on a kinematic mount, d before BS2) and by BS2 itself (also in a kinematic mount; it
     reflects arm B). The two output beams must lie on top of each other at a near card (a after BS2)
     and a far one (b): a beam walk, like Level 1, with fringes once they overlap. */
  AT.levels[9] = Object.assign({}, common, {
    id: 9, kind: 'lens', task: 'mz',
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.3 },
    irises: [], lenses: [], meter: null,
    mz: { bs: 0.1, side: 0.2, near: 0.1, far: 1.0, split: 0.5, nearTol: 0.05 * mm, farTol: 0.3 * mm },
    target: { r: 0.1 * mm },
    // Six turns of travel: on 2-inch mounts (half the tilt per turn) Hard starts still fit.
    knobs: [bigKnob('mbh', 1, 0, 0), bigKnob('mbv', 0, 0, 1), bigKnob('bsh', 3, 1, 0), bigKnob('bsv', 2, 1, 1)],
    walk: [0, 1], // MB onto the near card, BS2 onto the far one, repeat
    difficulty: {
      guided: Object.assign({ start: { near: [0.3 * mm, 0.8 * mm], far: [1 * mm, 3 * mm] } }, effects.guided),
      bench: Object.assign({ start: { near: [0.6 * mm, 1.5 * mm], far: [2 * mm, 6 * mm] } }, effects.bench),
      hard: Object.assign({ start: { near: [1 * mm, 2.5 * mm], far: [4 * mm, 10 * mm] } }, effects.hard)
    }
  });

  /* Level 10: spatial filter. A lens on a focus screw focuses the beam onto a pinhole on an x, y
     stage; a second lens re-collimates it. The input beam carries fine ripples (dust, scratches):
     the lens sends them away from the focus, where the pinhole stops them. The beam is a little off
     the lens axis (inAngle), so moving the focus also moves the spot sideways. The output is
     calculated by FFT (AT.optics.spatialFilter); the power through the pinhole, which sets the
     tolerances and the score, by the Gaussian aperture formula. */
  AT.levels[10] = Object.assign({}, common, {
    id: 10, kind: 'lens', task: 'filter',
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.55 },
    irises: [], lenses: [],
    filter: { at: 0.2, f: 16 * mm, pinhole: 20e-6, f2: 0.1, inAngle: [4e-3, -2e-3], frac: 0.95 },
    meter: { at: 0.5 },
    target: { r: 0.1 * mm },
    knobs: [lensKnob('phx', 1, 0, 0, { gain: screw.pitch, travel: 5, drift: 0.05 }),
      lensKnob('phy', 0, 0, 1, { gain: screw.pitch, travel: 5, drift: 0.05 }),
      lensKnob('lz', -1, 1, 0, { gain: screw.pitch, travel: 6, drift: 0.2, steps: [1 / 8, 1 / 100, 1 / 1000] })],
    walk: [0, 1], // centre the pinhole on the spot, then bring the focus in, repeat
    // Start: pinhole offset in focused-spot radii, focus error in Rayleigh ranges.
    difficulty: {
      guided: Object.assign({ start: { a: [2, 3.5], c: [2, 3.5] } }, effects.guided),
      bench: Object.assign({ start: { a: [3.5, 6], c: [3.5, 6] } }, effects.bench),
      hard: Object.assign({ start: { a: [6, 10], c: [6, 10] } }, effects.hard)
    }
  });

  /* Level 11: Fabry-Perot cavity mode matching. M1 and M2 steer the beam into a cavity of two
     curved mirrors (radius R, length L), and a mode-matching lens on a rail puts the beam's waist at
     the cavity's centre. The cavity is scanned with a piezo: the transmission shows a peak for each
     transverse mode order, spaced by arccos(1 - L/R)/pi of a free spectral range. The beam's power
     in the fundamental mode is the fiber-coupling formula with the cavity waist as the "fiber":
     offset, angle and waist position each judged at 0.18 of the 1/e value (at least 90% in TEM00). */
  AT.levels[11] = Object.assign({}, common, {
    id: 11, kind: 'lens', task: 'cavity',
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.8 },
    irises: [], lenses: [],
    // fiber: the fiber model's settings, with the cavity waist in place of the fiber mode.
    cavity: { at: 0.2, f: 0.4, L: 0.1, R: 0.25, finesse: 300, frac: 0.18, scan: 1.25, first: 0.1 },
    meter: { at: 0.75 },
    target: { r: 0.1 * mm },
    knobs: [fold('m1h', 1, 1, 0), fold('m1v', 0, 1, 1), fold('m2h', 3, 0, 0), fold('m2v', 2, 0, 1),
      // A rail carriage with a rack and pinion: 25 mm per turn.
      lensKnob('rz', -1, 2, 0, { gain: 25 * mm, travel: 10, drift: 0, steps: [1 / 8, 1 / 100, 1 / 1000] })],
    walk: [0, 2], joint: { 0: [0, 1] }, // walk both mirrors together for position and angle, then the rail
    // Start: offset and angle in their 1/e values, the waist position in 2 zR (the cavity's zR is about 10 cm).
    difficulty: {
      guided: Object.assign({ start: { a: [0.5, 0.8], b: [0.5, 0.8], c: [0.3, 0.5] } }, effects.guided),
      bench: Object.assign({ start: { a: [0.8, 1.2], b: [0.8, 1.2], c: [0.4, 0.7] } }, effects.bench),
      hard: Object.assign({ start: { a: [1.1, 1.6], b: [1.1, 1.6], c: [0.5, 0.9] } }, effects.hard)
    }
  });

  /* Level 12: polarisation. The beam leaves a fiber elliptically polarised (azimuth and
     ellipticity differ every start). A quarter-wave plate turns it linear when its fast axis lies
     on the ellipse's major axis; a half-wave plate then turns that line onto the polarising beam
     splitter's transmission axis. Each knob is the fine screw of a rotation mount, 5 degrees per
     turn. Tolerance: each error alone may send 0.1% of the power to the rejected port. */
  AT.levels[12] = Object.assign({}, common, {
    id: 12, kind: 'lens', task: 'polar',
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.5 },
    irises: [], lenses: [],
    polar: { qwp: 0.12, hwp: 0.2, pbs: 0.3, reject: 0.001, ellipticity: [10, 30], extinction: 1000, input: 'fiber' },
    meter: { at: 0.45 },
    target: { r: 0.1 * mm },
    knobs: [lensKnob('qwp', -1, 0, 0, { gain: 5 * Math.PI / 180, travel: 36, drift: 0.2 }),
      lensKnob('hwp', -1, 1, 0, { gain: 5 * Math.PI / 180, travel: 36, drift: 0.2 })],
    walk: [0, 1],
    // Start: each error in tolerances.
    difficulty: {
      guided: Object.assign({ start: { a: [3, 6], b: [3, 6] } }, effects.guided),
      bench: Object.assign({ start: { a: [6, 10], b: [6, 10] } }, effects.bench),
      hard: Object.assign({ start: { a: [10, 15], b: [10, 15] } }, effects.hard)
    }
  });

  /* Level 13: AOM double pass. The beam passes an acousto-optic modulator; the first order goes
     through a lens to a mirror at its focus (a cat's eye) and comes back through the AOM, where it
     is diffracted again: twice the frequency shift, and a direction that does not change when the
     RF frequency is tuned, as long as the lens is one focal length from the AOM. A quarter-wave
     plate passed twice turns the polarisation, so the splitter in front sends the return out.
     Knobs: AOM rotation (Bragg angle), cat's eye mirror tip and tilt (return offset), and the rail
     carrying lens and mirror (distance to the AOM: the output walk while the RF is swept). */
  AT.levels[13] = Object.assign({}, common, {
    id: 13, kind: 'lens', task: 'aom',
    geometry: { laserToM1: 0.2, D: 0.3, end: 0.6 },
    irises: [], lenses: [],
    aom: { at: 0.25, f: 0.15, rf: 80e6, sweep: 10e6, v: 4200, length: 10 * mm, eta: 0.85, frac: 0.95,
      walk: 0.1, card: 0.3, out: 0.12 },
    meter: { at: 0.1 }, // the output leaves the splitter (0.1 m after M2) sideways
    target: { r: 0.1 * mm },
    knobs: [lensKnob('aomt', -1, 0, 0, { gain: screw.pitch / screw.arm, travel: 5, drift: 1 }),
      mirrorKnob('cmh', 2, 1, 0, 1), mirrorKnob('cmv', 1, 1, 1, 1),
      lensKnob('cz', -1, 2, 0, { gain: 5 * mm, travel: 20, drift: 0, steps: [1 / 8, 1 / 100, 1 / 1000] })],
    walk: [0, 1, 2],
    // Start in tolerances; the AOM tilt stays inside the first zero of the Bragg curve (about 6).
    difficulty: {
      guided: Object.assign({ start: { a: [1.5, 2.5], b: [2, 4], c: [2, 4] } }, effects.guided),
      bench: Object.assign({ start: { a: [2.5, 4], b: [4, 7], c: [4, 7] } }, effects.bench),
      hard: Object.assign({ start: { a: [4, 5.5], b: [7, 12], c: [7, 12] } }, effects.hard)
    }
  });


  // Error at one target point as a fraction of its tolerance; 1 is the edge.
  AT.tolerance = (target, axis) => target.r || (axis ? target.v : target.u);
  AT.normError = (target, o) => o.tol ? Math.hypot(o.u, o.v) / o.tol : target.r ? Math.hypot(o.u, o.v) / target.r
    : Math.max(Math.abs(o.u) / target.u, Math.abs(o.v) / target.v);
  // The distance plotted and reported: from the centre, or the height error on Level 2.
  AT.plotError = (target, o) => o.tol ? Math.hypot(o.u, o.v) / o.tol : target.r ? Math.hypot(o.u, o.v) : Math.abs(o.v);
})(globalThis);
