/* Generic optomechanical hardware: mirror mounts, posts, table, laser, fiber launch, meter console. Procedural and original: sizes from docs/MECHANICAL_MODELS.md, no
   maker's CAD and no branding. Everything is written in millimetres and baked to metres, one mesh
   per material. Local mount frame: +z out of the optic towards the light, y up, origin at the
   centre of the optical surface. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  AT.createHardware = function (T3, M, q) { // q: quality { seg, teeth }
    const PI = Math.PI, TAU = 2 * PI;

    /* Hard edges stay hard and round faces look round: normals are averaged only between faces that
       meet at less than the crease angle. */
    const SMOOTH = /Sphere|Torus|Tube|Box/; // these come with the right normals
    function crease(g, deg = 21) {
      const own = SMOOTH.test(g.type);
      g = g.index ? g.toNonIndexed() : g;
      if (own) return g;
      const p = g.attributes.position.array, n = p.length / 9, cosT = Math.cos(deg * PI / 180);
      const fn = new Float32Array(n * 3), area = new Float32Array(n * 3), ids = new Uint32Array(n * 3), known = new Map(), faces = [];
      for (let f = 0; f < n; f++) {
        const o = f * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2];
        const bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
        const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1, i = f * 3;
        fn[i] = x / l; fn[i + 1] = y / l; fn[i + 2] = z / l; area[i] = x; area[i + 1] = y; area[i + 2] = z;
        for (let k = 0; k < 3; k++) { // corners within 0.01 mm are one point
          const key = (Math.round(p[o + k * 3] * 100) + 65536) * 17179869184 + (Math.round(p[o + k * 3 + 1] * 100) + 65536) * 131072 + Math.round(p[o + k * 3 + 2] * 100) + 65536;
          let id = known.get(key); if (id === undefined) { id = faces.length; known.set(key, id); faces.push([]); }
          faces[id].push(f); ids[i + k] = id;
        }
      }
      const N = g.attributes.normal.array;
      for (let f = 0; f < n; f++) for (let k = 0; k < 3; k++) {
        const i = f * 3, o = f * 9 + k * 3; let x = 0, y = 0, z = 0;
        for (const h of faces[ids[i + k]]) if (fn[i] * fn[h * 3] + fn[i + 1] * fn[h * 3 + 1] + fn[i + 2] * fn[h * 3 + 2] > cosT) { x += area[h * 3]; y += area[h * 3 + 1]; z += area[h * 3 + 2]; }
        const l = Math.hypot(x, y, z) || 1; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l;
      }
      return g;
    }

    // ---------- A part: geometry collected per material, baked to a few meshes ----------
    const tmp = new T3.Group();
    function part() {
      const lots = new Map();
      const self = {
        add(geo, mat, p = [0, 0, 0], r = [0, 0, 0], order = 'XYZ') {
          tmp.position.set(...p); tmp.rotation.set(r[0], r[1], r[2], order); tmp.scale.setScalar(1); tmp.updateMatrix();
          const g = crease(geo); g.applyMatrix4(tmp.matrix);
          if (!lots.has(mat)) lots.set(mat, []);
          lots.get(mat).push(g);
          return self;
        },
        bake(name) {
          const out = new T3.Group(); out.name = name || '';
          for (const [mat, gs] of lots) {
            const n = gs.reduce((a, g) => a + g.attributes.position.count, 0);
            const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
            let k = 0;
            for (const g of gs) {
              P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3);
              if (g.attributes.uv) U.set(g.attributes.uv.array, k * 2);
              k += g.attributes.position.count; g.dispose();
            }
            for (let i = 0; i < P.length; i++) P[i] *= 1e-3;
            const b = new T3.BufferGeometry();
            b.setAttribute('position', new T3.BufferAttribute(P, 3)); b.setAttribute('normal', new T3.BufferAttribute(N, 3)); b.setAttribute('uv', new T3.BufferAttribute(U, 2));
            const m = new T3.Mesh(b, M[mat]); m.userData.mat = mat; m.name = (name || 'part') + '_' + mat; m.castShadow = !/glass|coat|dark/.test(mat); m.receiveShadow = true;
            out.add(m);
          }
          return out;
        }
      };
      return self;
    }

    // ---------- Shapes ----------
    const S = q.seg;
    // Turned part: profile [[radius, along]...] about the y axis (or z when asked).
    function turned(profile, axis = 'y', seg = S) {
      const g = new T3.LatheGeometry(profile.map(([r, y]) => new T3.Vector2(Math.max(r, 1e-4), y)), seg);
      if (axis === 'z') g.rotateX(PI / 2);
      return g;
    }
    // A chamfered rod from a to b along the axis.
    const rod = (r, a, b, c = 0.4, axis = 'y', seg = S) => turned([[0, a], [r - c, a], [r, a + c], [r, b - c], [r - c, b], [0, b]], axis, seg);
    // A tube (hollow rod) with small chamfers.
    const tube = (R, r, a, b, c = 0.3, axis = 'y', seg = S) => turned([[r, a], [R - c, a], [R, a + c], [R, b - c], [R - c, b], [r, b], [r, a]], axis, seg);
    // A plate from a shape, bevelled, from z = z0 to z1. Sizes stay as drawn.
    function plate(shape, z0, z1, b = 0.5, curve = S / 2) {
      const g = new T3.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: Math.ceil(curve) });
      g.translate(0, 0, z0 + b);
      return g;
    }
    const hole = (s, x, y, r) => { const p = new T3.Path(); p.absarc(x, y, r, 0, TAU, true); s.holes.push(p); return s; };
    // A polygon with rounded corners: points [x, y, radius].
    function rounded(pts) {
      const s = new T3.Shape(), n = pts.length;
      pts.forEach(([x, y, r = 0], i) => {
        const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n];
        const la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y), k = Math.min(r * 1.0, la / 2, lb / 2);
        const p = [x + (ax - x) / la * k, y + (ay - y) / la * k], e = [x + (bx - x) / lb * k, y + (by - y) / lb * k];
        i ? s.lineTo(...p) : s.moveTo(...p);
        if (k) s.quadraticCurveTo(x, y, ...e);
      });
      s.closePath();
      return s;
    }
    const rect = (w, h, r = 2, cx = 0, cy = 0) => rounded([[cx - w / 2, cy - h / 2, r], [cx + w / 2, cy - h / 2, r], [cx + w / 2, cy + h / 2, r], [cx - w / 2, cy + h / 2, r]]);
    const box = (w, h, d, r = 1.5, b = 0.5) => plate(rect(w, h, r), -d / 2, d / 2, b, 8);
    // Straight knurled: teeth round the rim, a through hole, chamfered ends.
    function knurled(R, bore, len, teeth = q.teeth, depth = 0.38) {
      const s = new T3.Shape();
      for (let i = 0; i < teeth; i++) for (const [f, r] of [[0, R - depth], [0.3, R], [0.62, R]]) {
        const a = (i + f) / teeth * TAU, x = r * Math.cos(a), y = r * Math.sin(a);
        i || f ? s.lineTo(x, y) : s.moveTo(x, y);
      }
      s.closePath();
      if (bore) hole(s, 0, 0, bore);
      return plate(s, -len / 2, len / 2, 0.45, 20);
    }
    // The hexagon socket in the end of a screw: a steel ring with a hexagonal hole and a dark bottom.
    function socket(p, r, flats, at, faceDir, pos = [0, 0]) {
      const s = new T3.Shape(); s.absarc(0, 0, r, 0, TAU, false);
      const h = new T3.Path();
      for (let i = 0; i < 6; i++) { const a = -i / 6 * TAU, k = flats / Math.sqrt(3); i ? h.lineTo(k * Math.cos(a), k * Math.sin(a)) : h.moveTo(k, 0); }
      h.closePath(); s.holes.push(h);
      const z = [at, at - faceDir * 1.6].sort((a, b) => a - b);
      p.add(plate(s, z[0], z[1], 0.12, 16), 'steel', [pos[0], pos[1], 0]);
      p.add(new T3.CylinderGeometry(r * 0.96, r * 0.96, 0.3, 24), 'dark', [pos[0], pos[1], at - faceDir * 1.5], [PI / 2, 0, 0]);
    }

    // ---------- Fine adjuster: the turning part, axis along z, handle at the -z end ----------
    /* zTip: where the ball tip touches; zBack: the back face of the plate the bushing sits in. dir -1: the
       handle faces -z (mirror mounts), +1: it faces +z (the fiber focus screw). */
    function adjuster(zTip, zFace, dir) {
      const p = part(), out = dir * 6.6, zk = zFace + out; // the knob starts 6.6 mm off the plate
      const a = Math.min(zTip, zk + dir * 5), b = Math.max(zTip, zk + dir * 5);
      p.add(turned([[0, a], [3.0, a + 0.4], [3.0, b - 0.4], [0, b]], 'z'), 'thread');
      p.add(new T3.SphereGeometry(1.9, 20, 12), 'polished', [0, 0, zTip - (dir < 0 ? 1.2 : -1.2)]);
      p.add(tube(4.1, 2.9, Math.min(zk - dir * 1.4, zk), Math.max(zk - dir * 1.4, zk), 0.3, 'z'), 'steel');
      p.add(knurled(5.7, 2.35, 9), 'knob', [0, 0, zk + dir * 4.5]);
      const end = zk + dir * 9;
      socket(p, 2.35, 2.0, end - dir * 2.2, dir);
      p.add(rod(0.62, -0.12, 0.12, 0.05, 'z', 16), 'white', [0, 3.95, end]);
      return p;
    }
    // The bushing pressed in the plate: bronze, with a collar on both faces.
    function bushing(p, x, y, zFront, zBack) {
      p.add(tube(4.5, 3.05, zBack - 1.3, zBack + 0.4, 0.3, 'z'), 'bronze', [x, y, 0]);
      p.add(tube(4.3, 3.05, zFront - 0.4, zFront + 0.7, 0.25, 'z'), 'bronze', [x, y, 0]);
    }

    // ---------- Kinematic mirror mount ----------
    /* The L of a mount with contacts on a right angle of side arm. hand +1: the pivot ball is at +x
       (seen from the front), -1 at -x. The pivot is in the top corner, the H screw in the other top
       corner, the V screw below the pivot: then a clockwise turn sends the beam right or up, as in
       the engine (docs/MECHANICAL_MODELS.md). */
    /* optic: 'mirror' (default), 'splitter' (a coated plate, the back frame cut away on the side where the
       beam passes at 45 degrees) or 'open' (square plates with a free bore, for a lens or an objective).
       front(p): adds pieces to the moving plate. */
    function kinematicMount({ arm, R, hand, foot, optic = 'mirror', front = null }) {
      const c = arm / 2, a = c + 6.5, w = 13, cell = R + 2.9, h = hand;
      const T1 = 8, GAP = 3, T2 = 9, zF = 0.4, zB1 = zF - T1, zB2 = zB1 - GAP, zBack = zB2 - T2, zc = zB1 - 0.3;
      const mx = pts => pts.map(([x, y, r]) => [x * h, y, r]);

      // Moving front plate: the L joined to the round mirror cell.
      const y1 = a - w, x1 = -Math.sqrt(cell * cell - y1 * y1);
      const s = new T3.Shape(), L = (x, y) => s.lineTo(x * h, y), Q = (cx, cy, x, y) => s.quadraticCurveTo(cx * h, cy, x * h, y), rr = 3.2;
      s.moveTo((a - rr) * h, a); L(-a + rr, a); Q(-a, a, -a, a - rr); L(-a, y1 + rr); Q(-a, y1, -a + rr, y1);
      const aA = Math.atan2(y1, x1), aB = Math.atan2(x1, y1); // from the left of the cell round its lower left to below
      const start = Math.min(-a + rr + 0.3, x1); L(start, y1);
      const steps = S * 0.6 | 0; let from = aA, to = aB; if (to > from) to -= TAU; to += to < from - PI * 1.5 ? 0 : 0;
      const sweep = ((aB - aA) % TAU + TAU) % TAU;
      for (let i = 0; i <= steps; i++) { const t = aA + sweep * i / steps; L(cell * Math.cos(t), cell * Math.sin(t)); }
      L(y1, -a + rr); Q(y1, -a, y1 + rr, -a); L(a - rr, -a); Q(a, -a, a, -a + rr); L(a, a - rr); Q(a, a, a - rr, a);
      hole(s, 0, 0, R + 0.06);
      const mv = part(), open = optic === 'open';
      const sq = rounded([[a, a, rr], [-a, a, rr], [-a, -a, rr], [a, -a, rr]]); hole(sq, 0, 0, R);
      mv.add(plate(open ? sq : s, zB1, zF, 0.55), 'black');
      // The shoulder the mirror rests on, behind it.
      if (!open) mv.add(tube(R + 0.05, R - 1.6, zB1 + 0.1, zB1 + 1.6, 0.1, 'z'), 'black');
      // The nylon-tipped setscrew in the rim of the cell, on the open side.
      const sa = PI + 0.42, sx = Math.cos(sa) * h, sy = Math.sin(sa), ang = Math.atan2(sy, sx);
      const ss = part(); socket(ss, 1.7, 1.6, cell + 0.35, 1); // built along z, turned to the rim
      const setscrew = ss.bake('setscrew'); setscrew.rotation.set(0, PI / 2, 0); const holder = new T3.Group(); holder.add(setscrew);
      holder.rotation.z = ang; holder.position.z = (zF - T1 / 2) * 1e-3;
      // The mirror: 6 mm of glass, ground edge and back, bevelled, coated front at z = 0.
      if (optic === 'mirror') {
        mv.add(turned([[0, -6], [R - 0.4, -6], [R, -5.6], [R, -0.35], [R - 0.35, 0]], 'z', S * 2), 'ground');
        mv.add(new T3.CylinderGeometry(R - 0.35, R - 0.35, 0.02, S * 2), 'mirror', [0, 0, 0], [PI / 2, 0, 0]);
      } else if (optic === 'splitter') {
        mv.add(tube(R, R - 0.3, -5, 0, 0.05, 'z', S * 2), 'ground');
        mv.add(new T3.CylinderGeometry(R - 0.3, R - 0.3, 0.02, S * 2), 'coat', [0, 0, 0], [PI / 2, 0, 0]);
        mv.add(new T3.CylinderGeometry(R - 0.3, R - 0.3, 0.02, S * 2), 'glass', [0, 0, -5], [PI / 2, 0, 0]);
      }
      if (front) front(mv);
      // Hardened seats for the three contacts.
      for (const [x, y] of [[c, c], [-c, c], [c, -c]]) mv.add(rod(2.7, zB1 - 0.25, zB1 + 0.4, 0.15, 'z'), 'polished', [x * h, y, 0]);

      // Fixed back plate, its leg carried down to the post foot under the mirror.
      const st = part(), yF = -a - 2.2, foT = 7.5, yB = yF - foT;
      // Seen from the front: an L for a mirror; a C for a beam splitter, open where the light passes at 45 degrees; a square frame for a lens or an objective.
      const nk = 7, inner = -c + 5.6;
      const back = optic === 'splitter' ? rounded(mx([[a, a, rr], [-a, a, rr], [-a, yB, 1.2], [a, yB, 1.2], [a, -c + 5.2, 1.5], [c - 4.6, -c + 5.2, 1.5], [c - 4.6, -nk + 1, 1.5], [inner, -nk, 3], [inner, nk - 1, 3], [a, nk - 1, 1.5]]))
        : open ? hole(rounded([[a, a, rr], [-a, a, rr], [-a, yB, 1.2], [a, yB, 1.2]]), 0, 0, R)
        : rounded(mx([[a, a, rr], [-a, a, rr], [-a, y1, rr], [y1, y1, 4], [y1, yB, 1.2], [a, yB, 1.2]]));
      for (const [x, y] of [[-c, c], [c, -c]]) hole(back, x * h, y, 3.3);
      const sp = R + 3.1; // springs outside the mirror bore
      st.add(plate(back, zBack, zB2, 0.55), 'black');
      if (foot) {
        const xL = -9, wF = a - xL, zf = 8.5;
        // The foot runs forward under the moving plate, so the mirror's face stands over the post.
        const f = rounded(mx([[a, zf, 3], [xL, zf, 5], [xL, zB2 - 3, 5], [a, zB2 - 3, 0.5]]));
        hole(f, 0, 0, 3.3);
        const g = plate(f, 0, foT, 0.5); g.rotateX(PI / 2); g.translate(0, yF, 0);
        st.add(g, 'black');
        st.add(rod(3.1, 0, 0.1, 0.02), 'dark', [0, yF - 2.4, 0]);
        const hx = new T3.Shape(); hx.absarc(0, 0, 3.1, 0, TAU, false); const hp = new T3.Path();
        for (let i = 0; i < 6; i++) { const t = -i / 6 * TAU; i ? hp.lineTo(1.75 * Math.cos(t), 1.75 * Math.sin(t)) : hp.moveTo(1.75, 0); } hp.closePath(); hx.holes.push(hp);
        const hd = plate(hx, 0, 1.8, 0.2, 20); hd.rotateX(-PI / 2); st.add(hd, 'steel', [0, yF - 2.6, 0]);
        void wF;
      }
      // Pivot ball between hardened seats.
      st.add(new T3.SphereGeometry(1.75, 24, 16), 'polished', [c * h, c, (zB1 + zB2) / 2]);
      st.add(rod(2.7, zB2 - 0.4, zB2 + 0.25, 0.15, 'z'), 'polished', [c * h, c, 0]);
      bushing(st, -c * h, c, zB2, zBack); bushing(st, c * h, -c, zB2, zBack);
      // Two extension springs: their coils cross the gap; at the back each hangs on a cross pin in a slot.
      const mid = arm > 40 ? 0.55 : 0.0;
      for (const [x, y, turnZ] of [[-mid * c, Math.max(sp, c), 0], optic === 'splitter' ? [-c + 1, -c + 1, PI / 2] : [Math.max(sp, c), -mid * c, PI / 2]]) {
        for (let i = 0; i < 7; i++) st.add(new T3.TorusGeometry(1.95, 0.3, 8, 22), 'polished', [x * h, y, zB2 + 0.1 + i * 0.47], [0.1, 0, 0]);
        const slot = new T3.Shape(); slot.absarc(-3, 0, 1.5, PI / 2, PI * 1.5, false); slot.absarc(3, 0, 1.5, -PI / 2, PI / 2, false);
        st.add(plate(slot, zBack - 0.03, zBack + 0.03, 0), 'dark', [x * h, y, 0], [0, 0, turnZ + PI / 2]);
        st.add(rod(0.65, -3.6, 3.6, 0.2, 'y', 14), 'steel', [x * h, y, zBack - 0.35], [0, 0, turnZ]);
      }
      // The spare counterbored holes for the other orientation.
      st.add(rod(2.2, zBack - 0.03, zBack + 0.03, 0.01, 'z'), 'dark', [c * h, c, 0]);

      const mm = 1e-3, group = new T3.Group();
      group.add(st.bake('fixed'));
      // The moving plate turns about the pivot ball.
      const pivot = new T3.Group(); pivot.position.set(c * h * mm, c * mm, zc * mm); pivot.rotation.order = 'YXZ';
      const moving = mv.bake('moving'); if (!open) moving.add(holder); moving.position.set(-c * h * mm, -c * mm, -zc * mm);
      pivot.add(moving); group.add(pivot);
      const screw = (x, y) => { const k = adjuster(zc, zBack, -1).bake('screw'); k.position.set(x * mm, y * mm, 0); group.add(k); return k; };
      return { group, pivot, moving, H: screw(-c * h, c), V: screw(c * h, -c), hand: h, arm: arm * mm, postTop: yB, depth: zBack };
    }

    // ---------- Posts ----------
    const POSTS = [20, 30, 40, 50, 75, 100];
    /* Under a mounting face at height top (mm above the table): stainless post in a holder on a
       pedestal, held to a table hole by a clamping fork. forkAt: direction (radians, about y) of the
       fork's screw, which stands on the hole 50 mm away. */
    function postStack(top, forkAt = 0, reach = 50) {
      const p = part(), Hh = 50, base = 6;
      const len = POSTS.filter(l => top - l >= base + 1).pop() || 20, low = top - len;
      p.add(turned([[0, low], [5.75, low], [6.35, low + 0.6], [6.35, top - 3], [4.8, top], [0, top]]), 'steelpost');
      p.add(rod(1.15, -7, 7, 0.1, 'z', 14), 'dark', [0, top - 7, 0]); // the cross hole for a tommy bar
      const top2 = Math.min(Hh + 0, top - 8);
      p.add(turned([[0, base], [12.5, base], [12.5, top2 - 0.9], [11.6, top2], [6.9, top2], [6.5, top2 - 0.4], [6.5, top2 - 14]]), 'black');
      p.add(turned([[0, 0], [15.4, 0], [15.9, 0.5], [15.9, base - 1.2], [15.2, base], [0, base]]), 'steel');
      // Thumbscrew through its boss, opposite the fork.
      const ta = forkAt + PI * 0.75, tz = [Math.cos(ta), -Math.sin(ta)], y = top2 - 9;
      const ts = (geo, mat, r) => p.add(geo, mat, [tz[0] * r, y, tz[1] * r], [0, ta, 0]);
      const alongX = g => { g.rotateY(PI / 2); return g; };
      ts(alongX(rod(5.2, 0, 3, 0.5, 'z')), 'black', 11.3);
      ts(alongX(rod(3.1, 0, 3.4, 0.2, 'z')), 'steel', 13.6);
      ts(alongX(knurled(6.4, 2.6, 8, 30, 0.5)), 'knob', 20.6);
      ts(alongX(rod(2.6, 0, 6, 0.2, 'z')), 'steel', 17);
      fork(p, forkAt, reach);
      return p.bake('post');
    }
    // The fork: a slotted arm over the pedestal's rim, pulled down by one M6 cap screw in a table hole.
    function fork(p, a, at) { // the slot lets the screw stand on any hole 27 to 50 mm away
      const reach = Math.max(38, at), s = new T3.Shape(), W = 15.5, ri = 13.4, e = reach + 13;
      s.moveTo(-3, W); s.lineTo(e - 9, 10.5); s.quadraticCurveTo(e, 10, e, 0); s.quadraticCurveTo(e, -10, e - 9, -10.5); s.lineTo(-3, -W);
      s.quadraticCurveTo(-7, -W, -7, -ri + 0.4);
      const n = 24; for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 - 0.35 + (Math.PI + 0.7) * i / n; s.lineTo(ri * Math.cos(t), ri * Math.sin(t)); }
      s.quadraticCurveTo(-7, W, -3, W);
      const slot = new T3.Path(); slot.absarc(reach + 3, 0, 3.4, -PI / 2, PI / 2, false); slot.absarc(24, 0, 3.4, PI / 2, PI * 1.5, false); s.holes.push(slot);
      const g = plate(s, 6.1, 12.6, 0.7); g.rotateX(-PI / 2);
      p.add(g, 'black', [0, 0, 0], [0, a, 0]);
      // The heel that keeps the arm level, on the table.
      const heel = rod(9.6, 0, 6.3, 0.4);
      p.add(heel, 'black', [Math.cos(a) * (reach + 3), 0, -Math.sin(a) * (reach + 3)], [0, a, 0]);
      capScrew(p, [Math.cos(a) * at, 12.6, -Math.sin(a) * at]);
    }
    function capScrew(p, [x, y, z], r = 5) {
      p.add(tube(r * 1.32, r * 0.64, 0, 1.3, 0.2), 'steel', [x, y, z]);
      const k = new T3.Shape(); k.absarc(0, 0, r, 0, TAU, false);
      const h = new T3.Path(); for (let i = 0; i < 6; i++) { const t = -i / 6 * TAU; i ? h.lineTo(r * 0.58 * Math.cos(t), r * 0.58 * Math.sin(t)) : h.moveTo(r * 0.58, 0); } h.closePath(); k.holes.push(h);
      const g = plate(k, 0, 6, 0.5, 20); g.rotateX(-PI / 2);
      p.add(g, 'blacksteel', [x, y + 1.3, z]);
      p.add(rod(r * 0.64, 0, 0.2, 0.05), 'dark', [x, y + 3.4, z]);
    }

    // ---------- Table: 25 mm tiles, each with a real countersunk, threaded hole ----------
    function tableTile(seg) {
      const top = part(), g = new T3.Shape(), h = 12.5;
      g.moveTo(-h, -h); g.lineTo(h, -h); g.lineTo(h, h); g.lineTo(-h, h); g.closePath(); hole(g, 0, 0, 3.75);
      const f = new T3.ExtrudeGeometry(g, { depth: 0.01, bevelEnabled: false, curveSegments: seg }); f.rotateX(-PI / 2); f.translate(0, -0.01, 0);
      // Keep only the upper face.
      const flat = f.index ? f.toNonIndexed() : f, P = flat.attributes.position.array, U = flat.attributes.uv.array, keepP = [], keepU = [];
      for (let i = 0; i < P.length; i += 9) if (P[i + 1] > -0.005 && P[i + 4] > -0.005 && P[i + 7] > -0.005) { keepP.push(...P.slice(i, i + 9)); keepU.push(...U.slice(i / 3 * 2, i / 3 * 2 + 6)); }
      const face = new T3.BufferGeometry(); face.setAttribute('position', new T3.BufferAttribute(new Float32Array(keepP), 3)); face.setAttribute('uv', new T3.BufferAttribute(new Float32Array(keepU), 2)); face.computeVertexNormals();
      top.add(face, 'table');
      const bore = part();
      const inward = pts => { const l = turned(pts, 'y', seg); return l; };
      top.add(inward([[3.75, 0], [3.02, -0.85]]), 'countersink');
      bore.add(inward([[3.0, -0.85], [3.0, -9.5], [0, -9.5]]), 'bore');
      return { top: top.bake('tile'), bore: bore.bake('bore') };
    }

    // ---------- Laser head ----------
    function laserHead(length) { // axis along x, the exit at x = 0, the body towards -x
      const p = part(), R = 19, along = g => { g.rotateZ(PI / 2); return g; }; // y -> -x
      p.add(along(turned([[0, 14], [R - 0.8, 14], [R, 14.8], [R, length - 8], [R - 0.8, length - 7.2], [0, length - 7.2]], 'y', S * 1.5)), 'laser');
      for (const y of [16, length - 24]) p.add(along(tube(R + 0.35, R - 0.5, y, y + 7, 0.3, 'y', S * 1.5)), 'black');
      // Front bezel with the shutter housing and the exit aperture.
      p.add(along(turned([[2.2, 0.0], [10.5, 0.0], [11.2, 0.7], [11.2, 9], [R - 1.4, 9], [R - 0.6, 9.8], [R - 0.6, 14], [2.2, 14], [2.2, 0]], 'y', S * 1.5)), 'black');
      p.add(along(tube(4.6, 2.2, -0.5, 0.6, 0.25)), 'steel');
      // Rear cap and cable.
      p.add(along(turned([[0, length - 7.2], [R - 1.5, length - 7.2], [R - 1.5, length - 1], [R - 2.5, length], [0, length]], 'y', S * 1.5)), 'black');
      p.add(along(tube(4.2, 2, length, length + 9, 0.4)), 'steel');
      const c = new T3.CatmullRomCurve3([[-length - 6, 0, 0], [-length - 30, -6, 0], [-length - 52, -46, -8], [-length - 66, -96, -20], [-length - 120, -97.6, -34]].map(v => new T3.Vector3(...v)));
      p.add(new T3.TubeGeometry(c, 40, 2.4, 10, false), 'rubber');
      const shutter = part();
      shutter.add(plate(rect(5, 13, 1.5, 0, 17), -1.1, 1.1, 0.3), 'red', [-4.6, 0, 0], [0, PI / 2, 0]);
      return { body: p.bake('laser'), shutter: shutter.bake('shutter'), R };
    }
    // A split ring clamp for the laser tube, its foot on a post.
    function ringClamp(R) { // axis along x, foot below
      const p = part(), s = rounded([[-R - 10, -R - 7, 2], [R + 10, -R - 7, 2], [R + 10, 7, 1.5], [R + 2.6, 7, 0.8], [R - 6, R + 6, 8], [-R + 6, R + 6, 8], [-R - 2.6, 7, 0.8], [-R - 10, 7, 1.5]]);
      hole(s, 0, 0, R + 0.1);
      const g = plate(s, -6, 6, 0.6); g.rotateY(PI / 2); p.add(g, 'black');
      for (const k of [-1, 1]) capScrew(p, [0, 7, k * (R + 6.2)], 2.4);
      return { group: p.bake('clamp'), foot: -R - 7 };
    }

    // ---------- Fiber launch ----------
    /* A four-rod cage: lens plate (fixed), fiber plate (slides), end plate. +z faces the laser; the
       lens is at z = 0 and the fiber facet at z = -f - dz. */
    function fiberLaunch(f, clear, side) {
      const st = part(), mv = part(), W = 40, rodAt = 15, yb = -W / 2, sx = side;
      const cage = (bore, extra) => { const s = extra ? rounded([[-20 * sx, -20, 2.5], [20 * sx, -20, 2.5], [34 * sx, -13, 3], [34 * sx, 13, 3], [20 * sx, 20, 2.5], [-20 * sx, 20, 2.5]]) : rect(W, W, 2.5); hole(s, 0, 0, bore); return s; };
      const ear = 27 * sx;
      const lensShape = cage(9.2, true); hole(lensShape, ear, 0, 3.3);
      st.add(plate(lensShape, -5, 3, 0.55), 'black');
      // Threaded adapter ring, brass-free: black with a spanner slot, holding the asphere in its cell.
      st.add(tube(9.15, 5.6, -3.4, 2.2, 0.3, 'z'), 'grey');
      st.add(tube(5.6, clear * 1.12, -2.4, 2.9, 0.35, 'z'), 'steel');
      for (const a of [0, PI]) st.add(plate(rect(2.6, 1.1, 0.2, 7.6, 0), 2.16, 2.24, 0), 'dark', [0, 0, 0], [0, 0, a]);
      const RL = 0.58 * f, r = clear * 1.13, sag = x => x * x / (2 * RL), front = Math.min(sag(r), 2.1), pts = [];
      for (let i = 0; i <= 20; i++) { const x = r * i / 20; pts.push([x, 1.45 - front * (x / r) ** 2]); }
      st.add(turned([[0, -1.45], [r, -1.3], ...pts.reverse()], 'z', S * 1.5), 'glass');
      // Rods, end plate and the bar underneath that joins the plates to the post.
      for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        st.add(rod(3, -56, 1, 0.5, 'z'), 'steelpost', [x * rodAt, y * rodAt, 0]);
        st.add(rod(1.5, 2.98, 3.05, 0.02, 'z'), 'dark', [x * rodAt, y * rodAt, 0]);
      }
      const endS = rect(W, W, 2.5); hole(endS, 0, 0, 9);
      st.add(plate(endS, -56, -49, 0.55), 'black');
      const bar = plate(rect(30, 61, 2.5, 0, -26.5), 0, 8.5, 0.6); bar.rotateX(PI / 2); bar.rotateY(PI); // lies flat, y down
      const bg = plate(rounded([[-15, -57, 2.5], [15, -57, 2.5], [15, 4, 2.5], [-15, 4, 2.5]]), 0, 8.5, 0.6); bg.rotateX(PI / 2);
      void bar; st.add(bg, 'black', [0, yb, 0]);
      // The focus screw's bushing in the ear; its handle faces the laser.
      st.add(tube(4.5, 3.05, 2.6, 4.3, 0.3, 'z'), 'bronze', [ear, 0, 0]); st.add(tube(4.3, 3.05, -5.6, -4.6, 0.25, 'z'), 'bronze', [ear, 0, 0]);

      // Sliding fiber plate with the FC bulkhead.
      const zf = -f, z1 = -9, z2 = -17;
      const fs = cage(6, true); for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) hole(fs, x * rodAt, y * rodAt, 3.25);
      mv.add(plate(fs, z2, z1, 0.55), 'black');
      for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mv.add(tube(4.2, 3.2, z2 - 0.6, z2 + 0.5, 0.2, 'z'), 'bronze', [x * rodAt, y * rodAt, 0]);
      mv.add(rod(3, z1 - 0.4, z1 + 0.3, 0.15, 'z'), 'polished', [ear, 0, 0]);
      mv.add(turned([[0, z1 - 8], [6.6, z1 - 8], [6.6, z1 - 0.6], [6.2, z1 - 0.2], [4.6, z1 - 0.2], [4.6, zf - 1.9], [1.3, zf - 1.9]], 'z'), 'steel');
      mv.add(turned([[0, zf - 6], [1.25, zf - 6], [1.25, zf - 0.35], [0.9, zf], [0, zf]], 'z'), 'ceramic');
      // FC nut, body, boot.
      const zn = z2 - 0.4;
      mv.add(tube(5.6, 4, zn - 2.2, zn, 0.3, 'z'), 'steel');
      const nut = knurled(5.0, 2.2, 8.5, 32, 0.35); mv.add(nut, 'steel', [0, 0, zn - 6.8]);
      mv.add(turned([[0, zn - 20], [3.1, zn - 20], [3.3, zn - 19.6], [3.3, zn - 11], [0, zn - 11]], 'z'), 'steel');
      const boot = [[1.7, zn - 45]]; for (let i = 0; i < 8; i++) { const z = zn - 44 + i * 3, r0 = 1.9 + i * 0.16; boot.push([r0, z], [r0 + 0.25, z + 0.4], [r0 + 0.25, z + 1.9], [r0, z + 2.3]); }
      boot.push([3.2, zn - 20], [0, zn - 20]); mv.add(turned(boot, 'z', 24), 'boot');
      // Return springs beside the screw.
      const springs = part();
      for (const y of [-7.5, 7.5]) for (let i = 0; i < 9; i++) springs.add(new T3.TorusGeometry(1.4, 0.24, 8, 18), 'steel', [ear, y, -5 - i * 0.5], [0.1, 0, 0]);
      const group = new T3.Group(), stage = mv.bake('stage'), knob = adjuster(z1 + 0.3, 3, 1).bake('screw');
      knob.position.x = ear * 1e-3;
      group.add(st.bake('cage'), stage, springs.bake('springs'), knob);
      return { group, stage, knob, foot: yb - 8.5, fiberStart: zn - 44 };
    }

    // ---------- Power meter console ----------
    function meterConsole() { // front face along +z, standing on y = 0
      const p = part(), W = 118, Hh = 62, D = 74;
      const side = rounded([[-D / 2, 5, 3], [D / 2, 5, 3], [D / 2 - 9, Hh, 5], [-D / 2, Hh, 5]]);
      const g = plate(side, -W / 2, W / 2, 1.2); g.rotateY(-PI / 2); p.add(g, 'console');
      for (const x of [-46, 46]) for (const z of [-26, 28]) p.add(rod(5, 0, 5.4, 0.6), 'rubber', [x, 0, z]);
      const tilt = Math.atan2(9, Hh - 5), face = (geo, mat, x, y, dz) => { const yy = y - 5, z = D / 2 - 9 * yy / (Hh - 5) + dz; p.add(geo, mat, [x, y, z], [-tilt, 0, 0]); };
      face(plate(rect(76, 40, 2.5), -0.4, 0.8, 0.35), 'black', -14, 34, 0);
      for (const y of [22, 34, 46]) face(plate(rect(16, 7.5, 1.5), 0, 1.7, 0.4), 'grey', 40, y, 0);
      // Fiber input on the left side.
      const inX = -W / 2; for (const [r, a, b, m] of [[9, 0, 2.5, 'steel'], [4.8, 2.5, 12, 'steel'], [3.2, 12, 24, 'boot']]) { const t = rod(r, a, b, 0.4); t.rotateZ(PI / 2); p.add(t, m, [inX, 24, -8]); }
      return { group: p.bake('meter'), screen: { w: 71, h: 35, pos: [-14, 34, D / 2 - 9 * 29 / 57 + 0.86], tilt }, input: [inX - 22, 24, -8] };
    }

    // ---------- Viewing card on a small stand ----------
    function viewingCard() { // the face at z = 0 looking along +z (towards the laser), centre at y = 0
      const p = part();
      p.add(plate(rect(30, 42, 2), -0.8, 0, 0.15), 'card');
      p.add(plate(rect(12, 7, 1, 0, -21.5), -2.6, 1.2, 0.4), 'black');
      p.add(rod(2, -100 + 5, -20, 0.3), 'steelpost', [0, 0, -1]);
      p.add(turned([[0, -100], [10.5, -100], [11, -99.5], [11, -94.8], [10.2, -94], [0, -94]]), 'blacksteel', [0, 0, -1]);
      return p.bake('card');
    }
    return { turned, rounded, hole, box, knurled, socket, adjuster, bushing, capScrew, part, crease, kinematicMount, postStack, tableTile, laserHead, ringClamp, fiberLaunch, meterConsole, viewingCard, rod, tube, plate, rect };
  };
})(globalThis);
