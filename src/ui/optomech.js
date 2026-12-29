/* Generic optomechanics for the experiments beyond mirror steering: irises, lens cells, translation
   and rotation mounts, stages, rails, cameras, shear plate, galvo, objective, spatial filter, cavity,
   AOM, screens and detectors. Original procedural geometry in millimetres; sizes and the public
   engineering references they follow are in docs/MECHANICAL_MODELS.md.
   Local frame of every part: origin on the beam axis, +z towards the incoming light, +x to the
   engine's "right" (u), +y up. A screw's own frame: handle at -z, tip at +z, so a clockwise turn seen
   from the handle is +rotation about z. Drive 'push': the screw advances one pitch and pushes the part
   away from the handle. Drive 'lead': the screw only turns and its nut comes towards the handle. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  AT.createOptomech = function (T3, M, q, HW) {
    const PI = Math.PI, TAU = 2 * PI, S = q.seg, mm = 1e-3;
    const { part, turned, rod, tube, plate, rect, rounded, hole, box, knurled, socket, adjuster, bushing, capScrew } = HW;
    const V3 = (x, y, z) => new T3.Vector3(x, y, z);
    const alongX = g => { g.rotateY(PI / 2); return g; }, alongYdown = g => { g.rotateX(PI / 2); return g; };

    // Put a screw (built handle at -z) at a point, its handle pointing along out.
    function seat(g, pos, out) {
      const h = new T3.Group(); h.position.set(pos[0] * mm, pos[1] * mm, pos[2] * mm);
      h.quaternion.setFromUnitVectors(V3(0, 0, -1), V3(...out).normalize()); h.add(g); return h;
    }
    const fine = (tip = 12) => adjuster(tip, 0, -1).bake('screw');
    // Micrometer head: a graduated thimble that turns and advances over its barrel.
    function micrometer(reach) {
      const t = part();
      t.add(turned([[0, -30], [5.2, -30], [6, -29.2], [6, -8], [5.1, -3.2], [4.9, -3.2]], 'z'), 'knob');
      t.add(knurled(6.25, 0, 9), 'knob', [0, 0, -24]);
      for (let i = 0; i < 25; i++) { const a = i / 25 * TAU, l = i % 5 ? 1.5 : 2.6; t.add(new T3.BoxGeometry(0.24, 0.12, l), 'white', [Math.sin(a) * (5.58), Math.cos(a) * 5.58, -4.4 - l / 2 + 0.5], [0, 0, -a]); }
      socket(t, 2.6, 2, -30.1, -1); t.add(rod(0.7, -0.12, 0.14, 0.05, 'z', 16), 'white', [0, 4.2, -30]);
      t.add(turned([[0, -2], [2.6, -2], [2.6, reach - 1.4], [1.9, reach], [0, reach]], 'z'), 'polished');
      const b = part();
      b.add(tube(4.85, 2.7, -14, 6, 0.2, 'z'), 'steel');
      for (let i = 0; i < 12; i++) b.add(new T3.BoxGeometry(i % 5 ? 1.6 : 2.8, 0.1, 0.16), 'dark', [0, 4.86, -8 + i]);
      return { screw: t.bake('screw'), barrel: b.bake('barrel') };
    }

    // ---------- Lenses with their true curvature ----------
    /* A plano-convex singlet of the engine's focal length: front radius (n - 1) f, curved side towards the
       light, its middle at z = 0, in a cell with a retaining ring that has two spanner slots. */
    function lens(p, { R, f, n = 1.515, thick = 4 }) {
      const Rc = (n - 1) * f, r = R - 0.15, sag = x => Rc - Math.sqrt(Math.max(0, Rc * Rc - x * x)), top = thick / 2, pts = [];
      for (let i = S * 0.6 | 0, k = i; k >= 0; k--) pts.push([r * k / i, top - sag(r * k / i)]);
      p.add(turned([[0, -top], [r - 0.25, -top], [r, -top + 0.25], ...pts], 'z', S * 2), 'glass');
      return { edge: top - sag(r) };
    }
    const slots = (p, r0, r1, z) => { for (const a of [0, PI]) p.add(plate(rect(r1 - r0 + 0.5, 1.5, 0.2, (r0 + r1) / 2, 0), z - 0.35, z + 0.03, 0), 'dark', [0, 0, 0], [0, 0, a]); };
    function cell(p, spec, OD, zb = -5, zf = 4) {
      const { edge } = lens(p, spec), R = spec.R;
      p.add(turned([[R - 1.1, zb], [OD - 0.4, zb], [OD, zb + 0.4], [OD, zf - 0.4], [OD - 0.4, zf], [R + 0.5, zf], [R + 0.5, edge + 0.1], [R + 0.05, edge], [R + 0.05, -(spec.thick || 4) / 2], [R - 1.1, -(spec.thick || 4) / 2 - 0.1], [R - 1.1, zb]], 'z', S * 1.5), 'black');
      p.add(tube(R + 0.45, R - 1.3, edge + 0.05, Math.max(edge + 1.6, zf - 0.7), 0.2, 'z', S * 1.5), 'grey');
      slots(p, R - 1.2, R + 0.4, Math.max(edge + 1.6, zf - 0.7));
    }
    function lensHolder(spec) {
      const p = part(), OD = spec.R + 4;
      cell(p, spec, OD);
      p.add(rod(6.4, -OD - 5, -OD + 1.2, 0.4), 'black', [0, 0, -0.5]);
      const s = part(); socket(s, 1.7, 1.6, 0, -1); // the locking setscrew on top
      const g = p.bake('lens'); g.add(seat(s.bake('set'), [0, OD + 0.05, 1.5], [0, 1, 0]));
      return { fixed: [g], foot: -OD - 5, top: OD };
    }

    // ---------- Two-axis translation mount: a cell floating in a square frame ----------
    function xyMount({ bore, half, inside, z0 = -6, z1 = 6 }) {
      const st = part(), fl = part(), s = hole(rect(2 * half, 2 * half, 3), 0, 0, bore);
      st.add(plate(s, z0, z1, 0.6), 'black');
      st.add(tube(bore + 0.9, bore + 0.1, z1 - 0.1, z1 + 0.25, 0.08, 'z', S * 1.5), 'grey');
      // Bushings for the two lead screws, the spring caps opposite, and the locking screws of the frame.
      st.add(alongX(tube(4.4, 3.05, half - 0.4, half + 1.2, 0.3, 'z')), 'bronze');
      const by = tube(4.4, 3.05, half - 0.4, half + 1.2, 0.3); st.add(by, 'bronze');
      st.add(alongX(rod(3.1, -half - 0.8, -half + 0.4, 0.25, 'z')), 'steel');
      for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { st.add(tube(2, 1.05, z1 - 0.2, z1 + 0.05, 0.08, 'z', 24), 'steel', [x * (half - 3.4), y * (half - 3.4), 0]); st.add(rod(1.1, z1 - 0.3, z1 - 0.1, 0.02, 'z', 18), 'dark', [x * (half - 3.4), y * (half - 3.4), 0]); }
      inside(fl);
      const X = fine(3), Y = fine(3);
      return { fixed: [st.bake('frame')], floating: fl.bake('floating'), X, Y, seats: [seat(X, [half, 0, 0], [1, 0, 0]), seat(Y, [0, half, 0], [0, 1, 0])], foot: -half, top: half };
    }

    // ---------- Stages and rails (standing on the table; y from the table top) ----------
    /* Linear stage: base, carriage on crossed-roller ways, micrometer on the +x side with its handle
       towards the light: clockwise pushes the carriage along the beam. Returns pieces in table height. */
    function stage({ len = 64, w = 56, travel = 8 }) {
      const b = part(), c = part(), L = len, x = w / 2 + 9, y = 17;
      b.add(plate(rect(w, L + 14, 2.5), 0, 9.5, 0.6), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      for (const k of [-1, 1]) { b.add(new T3.BoxGeometry(3.4, 5, L + 6), 'steel', [k * (w / 2 - 6), 11.6, 0]); capScrew(b, [k * (w / 2 - 14), 5, (L + 14) / 2 - 5], 2.6); }
      c.add(plate(rect(w - 15.6, L, 2), 10.4, 21, 0.6), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      c.add(plate(rect(w - 2, L, 2), 14.6, 21, 0.6), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      for (const k of [-1, 1]) for (const j of [-1, 1]) { c.add(rod(1.6, 20.9, 21.05, 0.02, 'y', 18), 'dark', [k * (w / 2 - 8), 0, j * (L / 2 - 7)]); }
      // The bracket of the micrometer on the base, the anvil on the carriage.
      const zb = L / 2 + 3 + travel * 0;
      b.add(plate(rect(18, 21, 2, x, 12.5), zb, zb + 8, 0.5), 'black'); b.add(new T3.BoxGeometry(12, 8, 8), 'black', [w / 2 + 2, 5.4, zb + 4]);
      c.add(plate(rect(14, 11, 1.5, x - 3, y), 2, 9, 0.5), 'black'); c.add(rod(2.6, 8.9, 9.6, 0.15, 'z'), 'polished', [x, y, 0]);
      const m = micrometer(zb + 8 - 9.6), hold = seat(m.screw, [x, y, zb + 8], [0, 0, 1]), bar = seat(m.barrel, [x, y, zb + 8], [0, 0, 1]);
      const sp = part(); for (let i = 0; i < 9; i++) sp.add(new T3.TorusGeometry(1.7, 0.28, 8, 18), 'polished', [x - 3, y - 7.6, zb - 2 - i * 1.7]);
      return { base: [b.bake('base'), bar, sp.bake('spring')], carriage: c.bake('carriage'), screw: m.screw, seat: hold, deck: 21 };
    }
    // Dovetail rail with a rack, along z from -len/2 to len/2, and its carriage with a pinion knob on the +x side.
    function rail(len) {
      const p = part(), s = rounded([[-20, 0, 1], [20, 0, 1], [20, 4, 1], [13, 7, 0.4], [18, 13, 0.6], [-18, 13, 0.6], [-13, 7, 0.4], [-20, 4, 1]]);
      p.add(plate(s, -len / 2, len / 2, 0.4), 'black');
      p.add(new T3.BoxGeometry(1.4, 2.4, len - 8), 'thread', [15.8, 9.6, 0]);
      const n = Math.max(2, Math.round(len / 160) + 1);
      for (let i = 0; i < n; i++) { const z = -len / 2 + 14 + (len - 28) * i / (n - 1); p.add(rod(5.4, 12.9, 13.12, 0.05), 'dark', [0, 0, z]); p.add(rod(3.6, 13.0, 13.25, 0.05), 'blacksteel', [0, 0, z]); }
      for (let z = -len / 2 + 5, k = 0; z < len / 2 - 4; z += 5, k++) p.add(new T3.BoxGeometry(k % 2 ? 1.8 : 3.4, 0.06, 0.3), 'white', [-16 + (k % 2 ? 0 : 0.8), 13.02, z]);
      return p.bake('rail');
    }
    function carriage(len = 40, geared = true) {
      const p = part(), s = rounded([[-26, 5, 1], [-21, 5, 0.5], [-15.6, 8.6, 0.4], [-19.5, 13.6, 0.4], [19.5, 13.6, 0.4], [15.6, 8.6, 0.4], [21, 5, 0.5], [26, 5, 1], [26, 24, 2], [-26, 24, 2]]);
      p.add(plate(s, -len / 2, len / 2, 0.6), 'black');
      const lk = part(); lk.add(knurled(5, 0, 7, 28, 0.45), 'knob', [0, 0, -7]); lk.add(rod(2.2, -4, 0, 0.2, 'z'), 'steel');
      const g = p.bake('carriage'); g.add(seat(lk.bake('lock'), [-26, 15, 0], [-1, 0, 0]));
      let screw = null;
      if (geared) {
        const k = part(); k.add(knurled(9.5, 2.6, 11, q.teeth, 0.5), 'knob', [0, 0, -11.5]); k.add(rod(4, -6.2, 0, 0.3, 'z'), 'steel'); socket(k, 2.6, 2.2, -15.6, -1);
        k.add(rod(0.8, -0.12, 0.14, 0.05, 'z', 16), 'white', [0, 7, -17]); screw = k.bake('screw'); g.add(seat(screw, [26, 13, 0], [1, 0, 0]));
      }
      return { group: g, screw, deck: 24 };
    }
    // A post and holder standing on a stage or carriage (deck height y0), its top at the given height.
    function postOn(top, y0) {
      const p = part(), hh = Math.min(top - 9, y0 + 46);
      p.add(turned([[0, y0 + 6], [5.75, y0 + 6], [6.35, y0 + 6.6], [6.35, top - 3], [4.8, top], [0, top]]), 'steelpost');
      p.add(turned([[0, y0], [15, y0], [15.4, y0 + 0.4], [15.4, y0 + 4.6], [15, y0 + 5], [12.5, y0 + 5.2], [12.5, hh - 0.9], [11.6, hh], [6.9, hh], [6.5, hh - 0.4], [6.5, hh - 12]]), 'black');
      p.add(alongX(rod(5, 11.3, 14.2, 0.4, 'z')), 'black', [0, hh - 9, 0], [0, PI * 0.75, 0]);
      p.add(alongX(knurled(6.2, 2.4, 7.5, 30, 0.5)), 'knob', [Math.cos(PI * 0.75) * 19.5, hh - 9, -Math.sin(PI * 0.75) * 19.5], [0, PI * 0.75, 0]);
      return p.bake('post');
    }

    // ---------- Iris diaphragm ----------
    function iris(holeR) {
      const p = part(), R = 18;
      p.add(tube(R, 12.8, -4.5, 4.5, 0.6, 'z', S * 1.5), 'black');
      p.add(tube(15.4, 12.6, 3.6, 5.1, 0.3, 'z', S * 1.5), 'grey');
      const n = 10, a0 = 2.35;
      for (let i = 0; i < n; i++) { // overlapping crescent leaves; together they leave the engine's hole
        const s = new T3.Shape(), k = 14; s.absarc(0, 0, 13, 0, a0, false); s.lineTo(holeR * Math.cos(a0 + 0.9), holeR * Math.sin(a0 + 0.9));
        for (let j = 1; j <= k; j++) { const t = a0 + 0.9 - (a0 + 0.9) * j / k; s.lineTo(holeR * Math.cos(t), holeR * Math.sin(t)); }
        s.closePath(); p.add(plate(s, 0, 0.09, 0), 'leaf', [0, 0, 0.6 - i * 0.1], [0.004, 0, i / n * TAU]);
      }
      const lever = rod(1.3, R - 1, R + 11, 0.4); p.add(lever, 'steel', [0, 0, 1.2], [0, 0, -0.9]); p.add(rod(2.4, R + 8, R + 14, 0.7), 'knob', [0, 0, 1.2], [0, 0, -0.9]);
      p.add(rod(6.2, -R - 4, -R + 1, 0.4), 'black');
      return { fixed: [p.bake('iris')], foot: -R - 4, top: R };
    }

    // ---------- Detectors and screens ----------
    function sensorHead() {
      const p = part();
      p.add(turned([[5.2, 0.4], [6.4, 1.4], [14.4, 1.4], [15.2, 0.6], [15.2, -11], [14.2, -12], [0, -12]], 'z', S * 1.5), 'black');
      p.add(new T3.CylinderGeometry(5.3, 5.3, 0.1, S), 'sensor', [0, 0, 0], [PI / 2, 0, 0]);
      p.add(tube(6.5, 5.1, 0.2, 1.7, 0.2, 'z', S), 'steel');
      p.add(rod(6, -21, -14, 0.4), 'black', [0, 0, -5.5]);
      const cb = alongX(rod(2.6, 13, 21, 0.4, 'z')); p.add(cb, 'boot', [0, 0, -6]);
      return { fixed: [p.bake('sensor')], foot: -21, top: 15.2, back: -5.5, plug: [21, 0, -6] };
    }
    function camera() {
      const p = part(), W = 34;
      p.add(plate(rect(W, W, 3), -14, -6, 0.6), 'black');
      for (let i = 0; i < 6; i++) p.add(plate(rect(W - 1.2, W - 1.2, 2.5), -18.4 - i * 4.4, -15.4 - i * 4.4, 0.3), 'black');
      p.add(plate(rect(W - 5, W - 5, 2), -44, -13, 0.2), 'blacksteel'); p.add(plate(rect(W, W, 3), -47, -42, 0.6), 'black');
      p.add(tube(15, 12.4, -6.2, 3.4, 0.35, 'z', S * 1.5), 'steel'); p.add(tube(12.5, 9.2, -5, -1.2, 0.2, 'z', S * 1.5), 'dark');
      p.add(new T3.BoxGeometry(8.6, 8.6, 0.3), 'sensor', [0, 0, -0.9]); p.add(plate(hole(rect(17, 17, 1), 0, 0, 6.3), -1.6, -0.6, 0.1), 'dark');
      p.add(plate(rect(13, 7, 1), -51, -46.6, 0.4), 'grey', [0, -4, 0]); p.add(rod(0.9, -47.3, -47.1, 0.03, 'z', 14), 'white', [9, 9, 0]);
      p.add(plate(rect(16, 5, 1), 8, 24, 0.4), 'black', [0, 0, 0], [PI, 0, 0]); 
      p.add(rod(6, -W / 2 - 4, -W / 2 + 0.4, 0.3), 'black', [0, 0, -22]);
      return { fixed: [p.bake('camera')], foot: -W / 2 - 4, top: W / 2, back: -22, plug: [0, -4, -51] };
    }
    // White screen with a printed cross and millimetre marks, in a clamp on a post.
    function screen(size = 46) {
      const p = part();
      p.add(plate(rect(size, size, 1.5), -1.6, 0, 0.2), 'card');
      for (const [w, h] of [[size - 4, 0.22], [0.22, size - 4]]) p.add(new T3.BoxGeometry(w, h, 0.03), 'mark', [0, 0, 0.02]);
      for (let i = -4; i <= 4; i++) if (i) { p.add(new T3.BoxGeometry(0.2, 2.4, 0.03), 'mark', [i * 4, 0, 0.02]); p.add(new T3.BoxGeometry(2.4, 0.2, 0.03), 'mark', [0, i * 4, 0.02]); }
      p.add(plate(rect(18, 9, 1.2, 0, -size / 2 - 1), -5, 2.4, 0.4), 'black'); p.add(rod(1.6, 2.3, 3.6, 0.2, 'z', 18), 'steel', [-5, -size / 2 - 1, 0]); p.add(rod(1.6, 2.3, 3.6, 0.2, 'z', 18), 'steel', [5, -size / 2 - 1, 0]);
      return { fixed: [p.bake('screen')], foot: -size / 2 - 5.4, top: size / 2, back: -1.3 };
    }
    // Wedged shear plate at 45 degrees in an open box, its screen on top.
    function shearPlate() {
      const p = part(), W = 44, face = () => hole(rect(W, W, 2.5), 0, 0, 9);
      p.add(plate(face(), 17, 21, 0.5), 'black'); p.add(plate(face(), -21, -17, 0.5), 'black');
      p.add(plate(rect(W, 38, 1), -W / 2, -W / 2 + 4, 0.4), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      p.add(plate(rect(38, W, 1), -W / 2, -W / 2 + 3.4, 0.4), 'black', [0, 0, 0], [0, PI / 2, 0]);
      p.add(plate(hole(rect(W, 38, 1), 0, 0, 14.5), W / 2 - 3, W / 2, 0.4), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      p.add(rod(14.4, W / 2 - 2.4, W / 2 - 0.8, 0.1, 'y', S), 'diffuser'); p.add(new T3.BoxGeometry(0.25, 0.05, 28), 'mark', [0, W / 2 - 0.75, 0]);
      // The plate itself, from the bottom front to the top back, so light goes up to the screen.
      p.add(plate(rect(30, 34, 1), -2.4, 2.4, 0.25), 'glass', [0, 0, 0], [-PI / 4, 0, 0]);
      for (const x of [-16.6, 16.6]) p.add(plate(rect(3, 36, 0.6), -3.4, 3.4, 0.3), 'grey', [x, 0, 0], [-PI / 4, 0, 0]);
      p.add(rod(6.2, -W / 2 - 4, -W / 2 + 0.4, 0.3), 'black');
      return { fixed: [p.bake('shear')], foot: -W / 2 - 4, top: W / 2 };
    }

    // ---------- Galvanometer scanner ----------
    function galvo() {
      const p = part();
      p.add(plate(rounded([[-6, -9, 2], [6, -9, 2], [6, 6, 3], [2, 10, 2], [-2, 10, 2], [-6, 6, 3]]), -1.4, -0.02, 0.1), 'ground');
      p.add(plate(rounded([[-5.8, -8.8, 2], [5.8, -8.8, 2], [5.8, 5.9, 3], [1.9, 9.8, 2], [-1.9, 9.8, 2], [-5.8, 5.9, 3]]), -0.02, 0, 0), 'mirror');
      p.add(box(6, 6, 5, 1, 0.4), 'steel', [0, -10.5, -1.6]); p.add(rod(1.5, -19, -12, 0.2, 'y', 20), 'polished', [0, 0, -1.6]);
      p.add(turned([[0, -56], [8, -56], [8.4, -55.6], [8.4, -20], [7.6, -19], [3, -18.6], [3, -17.6], [0, -17.6]]), 'steel', [0, 0, -1.6]);
      const cl = rounded([[-14, -11, 2], [14, -11, 2], [14, 13, 2], [-14, 13, 2]]); hole(cl, 0, 1.6, 8.6);
      p.add(plate(cl, -46, -28, 0.6), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      const s = part(); socket(s, 2.4, 2.2, 0, -1); p.add(rod(7, -62, -45.6, 0.4), 'black', [0, 0, 6.5]);
      p.add(plate(rect(28, 24, 2), -62, -57, 0.5), 'black', [0, 0, 1], [-PI / 2, 0, 0]);
      const c = new T3.CatmullRomCurve3([[0, -56, -1.6], [0, -61, -14], [2, -78, -22], [8, -97.5, -34], [30, -98, -60]].map(v => V3(...v)));
      p.add(new T3.TubeGeometry(c, 30, 1.6, 8, false), 'rubber');
      return { fixed: [p.bake('galvo')], foot: -62, top: 10 };
    }

    // ---------- Microscope objective, in the moving plate of an open kinematic mount ----------
    /* Its back aperture and shoulder at z = 0; the focus is parfocal mm behind (engine). */
    function objective(p, { parfocal, wd, aperture, front, name }) {
      const z = -(parfocal - wd), R = 11.4;
      p.add(tube(15, 10.1, -8.6, -5.4, 0.3, 'z', S * 1.5), 'steel'); // thread adapter in the plate
      p.add(tube(10.05, aperture + 0.05, -4.8, 0, 0.25, 'z', S * 1.5), 'thread');
      p.add(tube(aperture + 0.3, aperture, -2.2, -1.4, 0.05, 'z', S * 1.5), 'dark');
      p.add(new T3.CylinderGeometry(aperture + 0.05, aperture + 0.05, 0.05, S), 'glass', [0, 0, -2.4], [PI / 2, 0, 0]);
      p.add(turned([[front + 0.05, z], [front + 1.3, z], [4.6, z + 1.8], [9.2, z + 11], [R - 0.3, z + 12], [R, z + 12.3], [R, -9.2], [R - 0.5, -8.7], [aperture, -8.7]], 'z', S * 1.5), 'chrome');
      p.add(knurled(R + 0.35, 0, 6, q.teeth, 0.4), 'knob', [0, 0, z + 16.5]);
      p.add(tube(R + 0.12, R - 0.4, -13.4, -11.8, 0.1, 'z', S * 1.5), name === '20x' ? 'bandgreen' : name === '60x' ? 'bandblue' : 'bandlight');
      p.add(new T3.SphereGeometry(front, S, 12), 'glass', [0, 0, z + front * 0.7]); p.add(tube(front + 0.1, front - 0.05, z, z + 0.6, 0.02, 'z', S), 'steel');
    }
    // Sample slide at the focus, in a holder on its own post.
    function slide() {
      const p = part();
      p.add(plate(rect(26, 44, 0.6), -1, 0, 0.08), 'glass');
      const f = rounded([[-19, -30, 2.5], [19, -30, 2.5], [19, 12, 2.5], [-19, 12, 2.5]]); const w = new T3.Path(); w.moveTo(-11.5, -15); w.lineTo(-11.5, 14.2); w.lineTo(11.5, 14.2); w.lineTo(11.5, -15); w.closePath();
      const u = rounded([[-19, -30, 2.5], [19, -30, 2.5], [19, 12, 2.5], [13, 12, 1], [13, -15, 2], [-13, -15, 2], [-13, 12, 1], [-19, 12, 2.5]]); void f;
      p.add(plate(u, -5.4, -1.1, 0.5), 'black');
      for (const x of [-1, 1]) { p.add(plate(rect(3, 11, 1, x * 13.2, 2), 0.05, 0.6, 0.1), 'steel'); p.add(rod(2.2, 0.5, 1.8, 0.3, 'z', 20), 'blacksteel', [x * 15.8, -3, 0]); }
      return { fixed: [p.bake('slide')], foot: -30, top: 22, back: -3.2 };
    }

    // ---------- Beam splitter cube on a platform with a clamp arm ----------
    function cube(flip, half = 10) {
      const p = part(), a = half;
      for (const [r, m] of [[[0, 0, 0], 'glass']]) p.add(new T3.BoxGeometry(2 * a, 2 * a, 2 * a), m, r);
      p.add(new T3.BoxGeometry(2 * a * Math.SQRT2 - 0.4, 2 * a - 0.2, 0.05), 'coat', [0, 0, 0], [0, flip ? -PI / 4 : PI / 4, 0]);
      p.add(plate(rect(2 * a + 18, 2 * a + 8, 3), -a - 7, -a, 0.6), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      const x = -a - 5.5, z = -a + 1; p.add(rod(2.5, -a - 0.2, a + 12, 0.3), 'steelpost', [x, 0, z]);
      p.add(plate(rounded([[x - 5, -z - 5, 3], [x + 5, -z - 5, 3], [4, -3, 3], [4, 4, 3], [x - 5, -z + 5, 3]]), a + 3.2, a + 7, 0.5), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      p.add(rod(1.5, a + 0.1, a + 11, 0.2), 'steel', [0, 0, 0]); p.add(rod(3.2, a, a + 1.4, 0.3), 'boot'); p.add(turnedKnob(4.4, 6), 'knob', [0, a + 14, 0], [PI / 2, 0, 0]);
      return { fixed: [p.bake('cube')], foot: -a - 7, top: a + 17 };
    }
    const turnedKnob = (R, len) => knurled(R, 0, len, 24, 0.4);

    // ---------- Rotation mount with a worm drive ----------
    function rotationMount(driven, tint) {
      const st = part(), rt = part(), R = 23, r = 15.5;
      const s = rounded([[-R, -R, 4], [R + (driven ? 5 : 0), -R, 4], [R + (driven ? 5 : 0), R, 4], [-R, R, 4]]); hole(s, 0, 0, r + 0.2);
      st.add(plate(s, -7, 4, 0.6), 'black');
      st.add(new T3.BoxGeometry(0.5, 3.2, 0.06), 'white', [0, 21, 4.02]); // the index on the body
      rt.add(turned([[9.6, -5], [r, -5], [r, 4.4], [19, 4.4], [19.4, 4.8], [19.4, 6], [18.6, 7], [11, 7], [9.6, 6]], 'z', S * 1.5), 'grey');
      for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, l = i % 18 ? i % 6 ? 1.1 : 2.1 : 3.2; rt.add(new T3.BoxGeometry(0.24, l, 0.05), 'white', [Math.sin(a) * (18.4 - l / 2), Math.cos(a) * (18.4 - l / 2), 7.02], [0, 0, -a]); }
      rt.add(new T3.CylinderGeometry(9.6, 9.6, 1.4, S), tint || 'glass', [0, 0, 1], [PI / 2, 0, 0]);
      rt.add(tube(10.4, 8.6, 1.8, 3.6, 0.2, 'z', S), 'steel'); slots(rt, 8.8, 10.3, 3.6);
      for (const k of [1, -1]) rt.add(plate(rounded([[-0.9, k * 12, 0], [0.9, k * 12, 0], [0, k * 14.4, 0]]), 7, 7.06, 0), 'amber'); // the fast axis
      const o = { fixed: [st.bake('body')], turning: rt.bake('ring'), foot: -R, top: R, seats: [] };
      if (driven) { const k = fine(6); st.add(tube(4.4, 3.05, R - 0.4, R + 1, 0.3), 'bronze', [R - 0.5, 0, -1.5]); o.fixed = [st.bake('body')]; o.knob = k; o.seats = [seat(k, [R - 0.5, R, -1.5], [0, 1, 0])]; }
      return o;
    }

    // ---------- Spatial filter: a focusing lens on a slide, the pinhole in a two-axis mount ----------
    /* The lens is at z = 0 and the pinhole at z = -f; the focus screw's handle faces the laser. */
    function spatialFilter(f, half = 20) {
      const st = part(), sl = part(), zp = -f, end = 36, rods = [[-15.5, -15.5], [15.5, -15.5], [-15.5, 15.5]];
      const xy = xyMount({ bore: 12.6, half, z0: zp - 9, z1: zp + 1.6, inside: p => {
        p.add(turned([[3, zp - 7], [11, zp - 7], [11, zp - 0.4], [10.4, zp + 0.2], [6, zp + 0.2], [6, zp - 0.6], [3, zp - 0.6], [3, zp - 7]], 'z', S * 1.5), 'grey');
        p.add(tube(5.9, 0.35, zp - 0.75, zp - 0.6, 0.02, 'z', S), 'foil'); p.add(tube(5.9, 4.3, zp - 0.55, zp - 0.1, 0.1, 'z', S), 'steel'); slots(p, 4.4, 5.8, zp - 0.1);
        p.add(rod(0.36, zp - 0.9, zp - 0.78, 0.01, 'z', 18), 'dark'); } });
      for (const [x, y] of rods) st.add(rod(3, zp - 2, end, 0.4, 'z'), 'steelpost', [x, y, 0]);
      const e = hole(rect(2 * half, 2 * half, 3), 0, 0, 9); hole(e, 15.5, 0, 3.3); st.add(plate(e, end - 1, end + 6, 0.6), 'black');
      bushing(st, 15.5, 0, end + 5, end - 1);
      st.add(plate(rounded([[-15, zp - 9, 2], [15, zp - 9, 2], [15, end + 6, 2], [-15, end + 6, 2]]), -half - 8.5, -half, 0.6), 'black', [0, 0, 0], [-PI / 2, 0, 0, 'XYZ']);
      const g = st.bake('frame');
      // The slide: plate on the rods, a snout that carries the small lens towards the pinhole.
      const w = hole(rounded([[-20, -20, 3], [20, -20, 3], [20, 9, 3], [9, 20, 3], [-20, 20, 3]]), 0, 0, 6); for (const [x, y] of rods) hole(w, x, y, 3.3);
      sl.add(plate(w, 13, 21, 0.6), 'black'); for (const [x, y] of rods) sl.add(tube(4.4, 3.1, 12.4, 13.4, 0.2, 'z', 24), 'bronze', [x, y, 0]);
      sl.add(turned([[3.6, -1.9], [5, -1.9], [5.6, -0.6], [6.6, 4], [6.6, 14], [5, 14], [5, 2.2], [4.3, 2]], 'z', S), 'steel');
      lens(sl, { R: 4.3, f, n: 1.6, thick: 2.6 }); sl.add(rod(2.6, 20.8, 21.4, 0.15, 'z'), 'polished', [15.5, 0, 0]);
      const k = adjuster(end - 21.4 + 6, 0, -1).bake('screw');
      return { fixed: [g, ...xy.fixed], floating: xy.floating, slide: sl.bake('slide'), X: xy.X, Y: xy.Y, Z: k, seats: [...xy.seats, seat(k, [15.5, 0, end + 6], [0, 0, 1])], foot: -half - 8.5, top: half };
    }

    // ---------- Fabry-Perot cavity: two curved mirrors on an invar-rod spacer, a piezo on the exit ----------
    function cavity(L, Rc) {
      const p = part(), h = L / 2;
      for (const k of [1, -1]) {
        const s = hole(rounded(Array.from({ length: 3 }, (_, i) => { const a = PI / 2 + i * TAU / 3; return [26 * Math.cos(a), 26 * Math.sin(a), 9]; })), 0, 0, 6.6);
        const z0 = k > 0 ? h - 3 : -h - 7; void s;
        const d = new T3.Shape(); d.absarc(0, 0, 21, 0, TAU, false); hole(d, 0, 0, 6.6); p.add(plate(d, z0, z0 + 10, 0.7, S), 'steel');
        // The mirror: concave inside with the engine's radius, coated; its retaining ring outside.
        const r = 6.35, sag = x => Rc - Math.sqrt(Rc * Rc - x * x), pts = []; for (let i = 0; i <= 12; i++) pts.push([r * i / 12, sag(r * i / 12)]);
        const prof = [...pts.map(([x, y]) => [x, y]), [r, 5], [0, 5]], g = turned(k > 0 ? prof : prof.slice().map(([x, y]) => [x, -y]).reverse(), 'z', S);
        p.add(g, 'coat', [0, 0, k * h]);
        const ro = k > 0 ? h + 7 : -h - 7; p.add(tube(9.6, 5.2, Math.min(ro, ro + k * 2.4), Math.max(ro, ro + k * 2.4), 0.3, 'z', S), 'black');
      }
      p.add(tube(9.2, 6.8, -h - 15.4, -h - 9.4, 0.15, 'z', S), 'ceramic'); p.add(tube(9.3, 6.7, -h - 12.8, -h - 12.2, 0.02, 'z', S), 'bronze'); p.add(tube(10, 5.4, -h - 18, -h - 15.4, 0.3, 'z', S), 'black');
      for (let i = 0; i < 3; i++) { const a = PI / 2 + i * TAU / 3; p.add(rod(3, -h + 3, h - 3, 0.2, 'z'), 'steelpost', [15.5 * Math.cos(a), 15.5 * Math.sin(a), 0]); }
      for (const [y, m] of [[2, 'red'], [-2, 'rubber']]) { const c = new T3.CatmullRomCurve3([[9, y, -h - 12], [18, y - 6, -h - 14], [22, y - 40, -h - 10], [24 + y, -97, -h + 2], [40, -98.6, -h + 30 + y * 2]].map(v => V3(...v))); p.add(new T3.TubeGeometry(c, 30, 0.7, 8, false), m); }
      // Cradles under both plates, on one bar.
      for (const k of [1, -1]) p.add(plate(rounded([[-16, -30, 2], [16, -30, 2], [16, -13.6, 2], [0, -21.2, 14], [-16, -13.6, 2]]), k * h - 5 + (k > 0 ? 2 : -2), k * h + 5 + (k > 0 ? 2 : -2), 0.5), 'black');
      p.add(plate(rect(26, L + 22, 2.5), -38, -29.6, 0.6), 'black', [0, 0, 0], [-PI / 2, 0, 0]);
      return { fixed: [p.bake('cavity')], foot: -38, top: 21 };
    }

    // ---------- Acousto-optic modulator on a tangent-arm turntable ----------
    /* The fine screw stands arm mm from the axis and pushes along the beam: clockwise turns the crystal
       by pitch / arm per turn about the vertical axis, as in the engine. */
    function aom(arm) {
      const tn = part(), st = part();
      const s = hole(rect(42, 24, 1.8), 0, 0, 2.2); tn.add(plate(s, -8, 8, 0.6), 'laser');
      for (const k of [1, -1]) { tn.add(tube(4.2, 2.1, k * 8 - 0.2, k * 8 + 0.25, 0.08, 'z', S), 'steel'); }
      tn.add(plate(rect(30, 16, 1, -4, 0), 8, 8.3, 0.1), 'laser');
      for (const [x, y] of [[-17.5, 8], [17.5, 8], [-17.5, -8], [17.5, -8]]) tn.add(rod(1.6, 7.8, 8.5, 0.15, 'z', 18), 'blacksteel', [x, y, 0]);
      const sma = (r, a, b, m) => tn.add(alongX(rod(r, a, b, 0.2, 'z', 24)), m, [-1, 3, 0]); sma(4.3, -23, -20.5, 'bronze'); sma(3.1, -29, -23, 'bronze'); sma(4.2, -34, -27.5, 'steel'); sma(1.9, -44, -34, 'boot');
      const c = new T3.CatmullRomCurve3([[-44, 3, 0], [-56, 0, -4], [-66, -50, -12], [-68, -94, -26], [-80, -98, -60], [-60, -98.2, -110]].map(v => V3(...v))); const cable = new T3.TubeGeometry(c, 50, 1.6, 8, false); st.add(cable, 'rubber');
      tn.add(rod(21, -20, -12.4, 0.5, 'y', S * 1.5), 'black'); tn.add(box(16, 7, 11, 1, 0.4), 'black', [arm - 1, -16.2, -2]); tn.add(rod(2.5, 3.4, 4, 0.1, 'z'), 'polished', [arm, -16.2, 0]);
      st.add(rod(23, -30, -20.4, 0.5, 'y', S * 1.5), 'black'); st.add(box(15, 22, 7, 1.5, 0.5), 'black', [arm, -20, 20]); st.add(new T3.BoxGeometry(18, 8, 16), 'black', [arm - 6, -26, 12]);
      for (let i = -6; i <= 6; i++) { const a = i * 0.07; st.add(new T3.BoxGeometry(0.22, 1.7, 0.1), 'white', [Math.sin(a) * 23.02, -22, Math.cos(a) * 23.02], [0, a, 0]); }
      const k = adjuster(19.5, 0, -1).bake('screw'); bushing(st, arm, -16.2, 23.5, 16.5);
      for (let i = 0; i < 6; i++) st.add(new T3.TorusGeometry(1.7, 0.28, 8, 18), 'polished', [arm - 6, -14.2, 6 + i * 1.6]);
      return { fixed: [st.bake('base')], turning: tn.bake('aom'), knob: k, seats: [seat(k, [arm, -16.2, 23.5], [0, 0, 1])], foot: -30, top: 12 };
    }
    return { seat, fine, micrometer, lens, cell, lensHolder, xyMount, stage, rail, carriage, postOn, iris, sensorHead, camera, screen, shearPlate, galvo, objective, slide, cube, rotationMount, spatialFilter, cavity, aom, slots };
  };
})(globalThis);
