/* The 3D bench: every experiment built from the generic hardware in hardware.js and optomech.js.
   It only reads the engine and passes screw turns back through hooks, so the physics is untouched.
   Table coordinates (engine): x right, y away, z up, beam at z = 0. Scene: y up, table top at 0.

   What moves: screws, plates, stages and rings show what the knobs have done and nothing else. The
   hidden start error of an attempt is never drawn on the hardware. */
(function (root) {
  'use strict';
  const AT = root.AT = root.AT || {};
  const H = 0.1, MM = 1e-3, PI = Math.PI, TAU = 2 * PI, SQ = Math.SQRT1_2;
  const QUALITY = {
    high: { seg: 48, teeth: 56, tile: 28, shadow: 2048, dpr: 2, aa: true, mirror: 1 },
    medium: { seg: 30, teeth: 40, tile: 18, shadow: 1024, dpr: 1.25, aa: true, mirror: 3 },
    low: { seg: 18, teeth: 26, tile: 10, shadow: 0, dpr: 1, aa: false, mirror: 0 }
  };
  AT.view3dOptions = Object.assign({ quality: 'high', air: 'teaching', magnify: false, labels: true, cutaway: false }, AT.view3dOptions);
  const MAG = 3; // the labelled teaching magnification of screw-driven movement

  AT.createView3D = function (canvas, hooks) {
    const T3 = root.THREE, O = AT.view3dOptions;
    if (!T3) return null;
    let renderer;
    const Q0 = QUALITY[O.quality] || QUALITY.high;
    // rc.5: ask a spare canvas first, so that a browser without WebGL gets the top view without three.js errors.
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return null;
    try { renderer = new T3.WebGLRenderer({ canvas, antialias: Q0.aa, powerPreference: 'high-performance' }); } catch (e) { return null; }
    renderer.outputColorSpace = T3.SRGBColorSpace;
    renderer.toneMapping = 4; renderer.toneMappingExposure = 1.0; // ACES filmic
    const scene = new T3.Scene(), camera = new T3.PerspectiveCamera(32, 2, 0.004, 12);
    const V = (x, y, z) => new T3.Vector3(x, z + H, -y), fromTable = p => V(p[0], p[1], p[2]);
    const calm = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    let q = Q0, dirty = true, shadowDirty = true;

    // ---------- Studio light: an environment made here, one key light with shadows ----------
    function studio() {
      const s = new T3.Scene(), room = (w, h, p, look, k, c = 0xffffff) => {
        const m = new T3.Mesh(new T3.PlaneGeometry(w, h), new T3.MeshBasicMaterial({ color: new T3.Color(c).multiplyScalar(k), side: T3.DoubleSide }));
        m.position.set(...p); m.lookAt(...look); s.add(m);
      };
      const shell = new T3.Mesh(new T3.SphereGeometry(12, 24, 16), new T3.MeshBasicMaterial({ color: 0x59636e, side: 1 })); s.add(shell);
      room(7, 3.2, [-2.5, 6, 2.5], [0, 0, 0], 11, 0xfff6ea);   // overhead softbox
      room(2, 6, [-8, 2.5, 2], [0, 0.5, 0], 6, 0xdfeaff);   // left strip
      room(1.2, 7, [8, 3, -3], [0, 0.5, 0], 7, 0xeaf2ff);   // right rim strip
      room(8, 1.2, [0, 3.2, -8], [0, 0.5, 0], 4.5, 0xcfe0ff);  // back edge light
      room(4, 1.6, [2.5, 1.6, 8.5], [0, 0, 0], 3, 0xffffff); // front fill
      room(20, 20, [0, -4, 0], [0, 0, 0], 0.16, 0x9fb0c0);
      const gen = new T3.PMREMGenerator(renderer), t = gen.fromScene(s, 0.012).texture;
      gen.dispose(); return t;
    }
    const ts = performance.now(); scene.environment = studio(); const studioMs = performance.now() - ts; scene.environmentIntensity = 1.0;
    scene.background = new T3.Color(0x0d151e); scene.fog = new T3.Fog(0x0d151e, 1.7, 3.4);
    const key = new T3.DirectionalLight(0xfff4e6, 3.4); key.position.set(-0.55, 1.5, 0.75); scene.add(key, key.target);
    const rim = new T3.DirectionalLight(0xbfd4ff, 1.3); rim.position.set(0.9, 0.7, -1.1); scene.add(rim);

    // ---------- Textures (made here, no image files) ----------
    function canvasTex(w, h, draw, rep, srgb) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = 8; t.repeat.set(...rep); if (srgb) t.colorSpace = T3.SRGBColorSpace;
      return t;
    }
    const rnd = AT.makeRng ? AT.makeRng(11) : { uniform: Math.random };
    const grain = (lo, hi) => (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = lo + (hi - lo) * rnd.uniform(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); };
    const rows = (lo, hi) => (g, w, h) => { for (let y = 0; y < h; y++) { const v = lo + (hi - lo) * rnd.uniform() | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); } };
    const helix = (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = ((x / w + y / h) % 1), v = 60 + 195 * (1 - Math.abs(2 * f - 1)), i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); };
    const tx = {
      plate: canvasTex(128, 128, grain(178, 255), [1 / 9, 1 / 9]), table: canvasTex(256, 256, grain(150, 255), [1 / 25, 1 / 25]),
      brushed: canvasTex(4, 256, rows(190, 255), [1, 3]), thread: canvasTex(64, 64, helix, [1, 330])
    };
    const disc = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.55, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, [1, 1]);

    // ---------- Materials ----------
    const std = (color, metalness, roughness, x) => new T3.MeshStandardMaterial(Object.assign({ color, metalness, roughness }, x));
    const phy = (color, metalness, roughness, x) => new T3.MeshPhysicalMaterial(Object.assign({ color, metalness, roughness }, x));
    /* Glass: clear in the middle and denser towards the rim, where one looks through more of it; a highlight
       is as opaque as it is bright. The light behind it is not bent (docs/MECHANICAL_MODELS.md). */
    const glassy = (m, lo, hi) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rimG = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
      diffuseColor.a = clamp(max(mix(${lo.toFixed(3)}, ${hi.toFixed(3)}, rimG), max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) * .85), 0., 1.);
      #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'glassy' + lo + hi; return m; };
    const M = {
      black: std(0x2b2e33, 0.5, 0.58, { roughnessMap: tx.plate, bumpMap: tx.plate, bumpScale: 0.25 }),
      table: std(0x2f343a, 0.6, 0.6, { roughnessMap: tx.table, bumpMap: tx.table, bumpScale: 0.3 }),
      countersink: std(0x6d747b, 0.9, 0.42), bore: std(0x0c0e10, 0.6, 0.7), edge: std(0x282d33, 0.6, 0.55),
      steel: std(0xc3c8cc, 1, 0.34, { roughnessMap: tx.brushed }), steelpost: std(0xc9cdd1, 1, 0.3, { roughnessMap: tx.brushed }), polished: std(0xe4e8ea, 1, 0.1),
      thread: std(0xc6cacd, 1, 0.36, { map: tx.thread, bumpMap: tx.thread, bumpScale: 0.6 }),
      bronze: std(0xb9794a, 1, 0.34), blacksteel: std(0x22252a, 0.85, 0.4), chrome: std(0xd4d8db, 1, 0.2, { roughnessMap: tx.brushed }),
      knob: std(0x202327, 0.35, 0.46), white: std(0xf1f3f3, 0, 0.6), dark: std(0x030405, 0.2, 0.9), red: std(0xb5312a, 0.3, 0.45),
      mirror: std(0xf2f5f7, 1, 0.03), ground: phy(0xcfdadc, 0, 0.62, { clearcoat: 0.2 }),
      glass: glassy(phy(0xd9eef2, 0, 0.02, { transparent: true, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.5, iridescenceIOR: 1.38, envMapIntensity: 1.25, depthWrite: false, side: T3.DoubleSide }), 0.12, 0.8),
      coat: glassy(phy(0xb9c4c8, 0.85, 0.05, { transparent: true, envMapIntensity: 1.1, depthWrite: false, side: T3.DoubleSide }), 0.34, 0.7),
      ceramic: std(0xf4f3ee, 0, 0.28), boot: std(0x14161a, 0, 0.62), rubber: std(0x111315, 0, 0.78), jacket: std(0xe3b521, 0, 0.5), grey: std(0x4a5158, 0.65, 0.42),
      laser: std(0x9aa1a7, 0.95, 0.36), console: std(0x3a424b, 0.45, 0.56), card: std(0xf3efe2, 0, 0.92), mark: std(0x2a2e33, 0, 0.9), diffuser: std(0xe9ecea, 0, 0.95),
      leaf: std(0x3a3f45, 0.85, 0.42, { side: T3.DoubleSide }), sensor: phy(0x101a2c, 0.3, 0.15, { clearcoat: 1, clearcoatRoughness: 0.03 }), foil: std(0xb8b2a4, 1, 0.3), amber: std(0xe2a93b, 0.2, 0.5),
      bandgreen: std(0x3f9a4c, 0.2, 0.5), bandlight: std(0x62b7de, 0.2, 0.5), bandblue: std(0x2b56a8, 0.2, 0.5)
    };
    // See-through housing (a labelled teaching aid): the metal round the optics becomes a faint outline of itself.
    const ghost = {}; for (const k of ['black', 'grey', 'steel', 'bronze']) ghost[k] = glassy(phy(k === 'steel' ? 0xaebac4 : 0x56687a, 0, 0.4, { transparent: true, depthWrite: false }), 0.05, 0.4);

    // ---------- Beam ----------
    /* The beam as light seen from the side: for a Gaussian beam the brightness across the picture is
       exp(-2 b^2 / w^2), b the distance of the line of sight from the axis and w the engine's 1/e^2
       radius there. When w is under a pixel or two it is widened just enough to be seen. */
    const beamMat = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
      uniforms: { uC: { value: new T3.Color(1, 0.1, 0.04) }, uK: { value: 1 }, uPx: { value: 0.001 } },
      vertexShader: `attribute vec3 axis; attribute vec3 radial; attribute float w; uniform float uPx; varying vec3 vR; varying vec3 vA; varying vec3 vV;
        void main(){ vec4 c = modelMatrix * vec4(position,1.); float d = distance(cameraPosition, c.xyz); float R = max(1.75*w, uPx*d*1.7);
          vec3 p = c.xyz + radial*R; vR = radial; vA = axis; vV = cameraPosition - p; gl_Position = projectionMatrix * viewMatrix * vec4(p,1.); }`,
      fragmentShader: `uniform vec3 uC; uniform float uK; varying vec3 vR; varying vec3 vA; varying vec3 vV;
        void main(){ vec3 a = normalize(vA), v = normalize(vV); vec3 s = v - a*dot(v,a); float l = length(s); s /= max(l,1e-4);
          float c = clamp(dot(normalize(vR), s), 0., 1.); float b2 = (1.-c*c)*3.0625; float I = exp(-2.*b2)*uK;
          gl_FragColor = vec4(uC*I*1.05 + vec3(1.)*pow(I,5.)*.42, 1.); }`
    });
    const spotMat = (k, paper) => new T3.ShaderMaterial({ // on white paper the light replaces the paper's own brightness
      transparent: true, depthWrite: false, blending: paper ? 1 : T3.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uC: beamMat.uniforms.uC, uK: { value: k } },
      vertexShader: 'varying vec2 vP; void main(){ vP = (uv-.5)*4.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 uC; uniform float uK; varying vec2 vP; void main(){ float I = uK*exp(-2.*dot(vP,vP)); float t = 1.-exp(-I); gl_FragColor = vec4(uC*' + (paper ? '1.' : 't') + ' + vec3(1.)*t*t*t*.55, ' + (paper ? 'min(1.,t*1.25)' : '1.') + '); }'
    });
    const RINGS = 20, SIDES = 14;
    function beamMesh(segs) {
      const n = segs * RINGS * SIDES, g = new T3.BufferGeometry(), idx = [];
      for (const [k, c] of [['position', 3], ['axis', 3], ['radial', 3], ['w', 1]]) g.setAttribute(k, new T3.BufferAttribute(new Float32Array(n * c), c));
      for (let s = 0; s < segs; s++) for (let r = 0; r < RINGS - 1; r++) for (let i = 0; i < SIDES; i++) {
        const a = (s * RINGS + r) * SIDES + i, b = (s * RINGS + r) * SIDES + (i + 1) % SIDES; idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
      g.setIndex(idx);
      const m = new T3.Mesh(g, beamMat); m.frustumCulled = false; m.renderOrder = 3; return m;
    }

    // ---------- Building the bench ----------
    let level = null, HW = null, OM = null, parts = {}, knobs = {}, mounts = {}, drives = [], cardG = null, shutter = null, beam = null, spots = [], bench0 = null;
    let drawnTo = 0, segEnds = [], screen = null, selectedPart = null, selectedKnob = null, pickables = [], geomMs = 0, extent = [], details = [], mirrorsAt = [];
    const at = (g, p) => { g.position.copy(p); return g; };
    // Merge the fixed pieces of one component into one mesh per material.
    function fuse(name, groups) {
      const by = new Map(), holder = new T3.Group();
      groups.forEach(g => holder.add(g)); holder.updateMatrixWorld(true);
      holder.traverse(o => { if (o.isMesh) { const k = o.userData.mat; if (!by.has(k)) by.set(k, []); by.get(k).push(o); } });
      const out = new T3.Group(); out.name = name;
      for (const [mat, ms] of by) {
        const n = ms.reduce((a, m) => a + m.geometry.attributes.position.count, 0), b = new T3.BufferGeometry();
        for (const [k, c] of [['position', 3], ['normal', 3], ['uv', 2]]) b.setAttribute(k, new T3.BufferAttribute(new Float32Array(n * c), c));
        let i = 0;
        for (const m of ms) { m.geometry.applyMatrix4(m.matrixWorld); for (const k of ['position', 'normal', 'uv']) b.attributes[k].array.set(m.geometry.attributes[k].array, i * b.attributes[k].itemSize); i += m.geometry.attributes.position.count; m.geometry.dispose(); }
        const m = new T3.Mesh(b, M[mat]); m.name = name + '_' + mat; m.userData.mat = mat; m.castShadow = q.shadow > 0; m.receiveShadow = true; out.add(m);
      }
      return out;
    }
    // Corners of the boxes round every mesh of an object, in scene coordinates; keep(p) chooses which count.
    function corners(obj, keep) {
      const out = []; obj.updateMatrixWorld(true);
      obj.traverse(o => {
        if (!o.isMesh || !o.userData.mat || o.userData.loose) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
        const { min, max } = g.boundingBox;
        for (let i = 0; i < 8; i++) { const p = new T3.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(o.matrixWorld); if (!keep || keep(p)) out.push(p); }
      });
      return out;
    }
    /* A named component. core: the pieces a close-up frames (without the post). */
    function register(id, name, groups, core, o = {}) {
      const g = new T3.Group(); g.name = id; groups.forEach(x => g.add(x)); level.add(g);
      const p = parts[id] = { id, name, group: g, knobs: [], face: o.face || [0, 1], see: o.see || {}, order: Object.keys(parts).length, box: corners(g), core, anchor: null, base: o.base || null };
      const b = p.box; p.anchor = o.anchor || new T3.Vector3((Math.min(...b.map(v => v.x)) + Math.max(...b.map(v => v.x))) / 2, Math.max(...b.map(v => v.y)), (Math.min(...b.map(v => v.z)) + Math.max(...b.map(v => v.z))) / 2);
      if (o.count !== false) extent.push(...b);
      g.traverse(m => { if (m.isMesh) { m.userData.part = id; pickables.push(m); if (o.see && o.see.cut) m.userData.cut = true; } });
      return p;
    }
    const contact = (x, z, r, k = 1) => { const m = new T3.Mesh(new T3.PlaneGeometry(2 * r, 2 * r), new T3.MeshBasicMaterial({ map: disc, transparent: true, opacity: 0.75 * k, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(x, 0.00015, z); m.renderOrder = 1; level.add(m); };
    // Orient so that local +z points along a horizontal table direction, y staying up.
    const face = (g, d) => { g.rotation.y = Math.atan2(d[0], -d[1]); };

    // A clamping fork needs a table hole 29 to 50 mm from its post: the one nearest the wanted direction.
    function forkAt(x, z, want) {
      let best = null; const ix = Math.round(x / 0.025), iz = Math.round(z / 0.025);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const dx = (ix + i) * 0.025 - x, dz = (iz + j) * 0.025 - z, r = Math.hypot(dx, dz); if (r < 0.0285 || r > 0.0505) continue;
        const a = Math.atan2(-dz, dx), off = Math.abs(Math.atan2(Math.sin(a - want), Math.cos(a - want))) + (0.05 - r) * 4;
        if (!best || off < best.off) best = { a, r: r * 1000, off };
      }
      return best;
    }
    function post(x, z, top, want = -PI / 2) { const f = forkAt(x, z, want); contact(x, z, 0.034); return at(HW.postStack(top, f.a, f.r), new T3.Vector3(x, 0, z)); }
    /* Put a component on the bench: p table point of its optical centre, d the table direction it faces
       (towards the light). c: { fixed, moving, foot, back }. */
    function place(id, name, p, d, c, o = {}) {
      const w = new T3.Group(), mv = new T3.Group(); for (const g of [w, mv]) { g.position.copy(fromTable([p[0], p[1], 0])); face(g, d); }
      c.fixed.forEach(g => w.add(g)); (c.moving || []).forEach(g => mv.add(g)); w.updateMatrixWorld(true); mv.updateMatrixWorld(true);
      const low = H + Math.max(c.foot || -30, -30) * MM - 0.002, core = [...corners(w), ...corners(mv)].filter(v => v.y > low), b = w.localToWorld(new T3.Vector3(0, 0, (c.back || 0) * MM)), fixed = [w];
      if (o.post !== false) fixed.push(post(b.x, b.z, 100 + c.foot, o.fork));
      if (o.also) fixed.push(...o.also);
      const pt = register(id, name, [fuse(id, fixed), mv], core, { face: d, see: o.see, base: b, count: o.count, anchor: new T3.Vector3(fromTable([p[0], p[1], 0]).x, H + (c.top || 20) * MM, -p[1]) });
      pt.w = mv; return pt;
    }
    // Make a screw answer to an engine knob. pitch 0: it turns in place (lead screw, worm, pinion).
    function knob(id, group, part, pitch = 0, dir = 1) { knobs[id] = { group, part, dir, pitch }; group.traverse(o => { if (o.isMesh) o.userData.knob = id; }); if (parts[part]) parts[part].knobs.push(id); }

    function table(x0, x1, z0, z1) { // hole centres from x0 to x1 and z0 to z1, every 25 mm
      const nx = Math.round((x1 - x0) / 0.025) + 1, nz = Math.round((z1 - z0) / 0.025) + 1, t = HW.tableTile(q.tile), m = new T3.Group();
      const g = new T3.Group();
      for (const src of [...t.top.children, ...t.bore.children]) {
        const im = new T3.InstancedMesh(src.geometry, M[src.userData.mat], nx * nz); let k = 0;
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { m.position.set(x0 + i * 0.025, 0, z0 + j * 0.025); m.updateMatrix(); im.setMatrixAt(k++, m.matrix); }
        im.receiveShadow = src.userData.mat !== 'bore'; im.computeBoundingSphere(); g.add(im);
      }
      const p = HW.part(), W = nx * 25, D = nz * 25, cx = (x0 + x1) / 2 * 1000, cz = (z0 + z1) / 2 * 1000;
      for (const s of [-1, 1]) {
        const a = HW.plate(HW.rect(W, 12.65, 0.8), -3, 3, 0.35); p.add(a, 'edge', [cx, -6.375, cz + s * (D / 2 - 3)]);
        const b = HW.plate(HW.rect(D, 12.65, 0.8), -3, 3, 0.35); b.rotateY(PI / 2); p.add(b, 'edge', [cx + s * (W / 2 - 3), -6.375, cz]);
      }
      p.add(new T3.BoxGeometry(W - 2, 2.6, D - 2), 'edge', [cx, -11.4, cz]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(HW.rod(16, -31, -12.7, 1.5), 'rubber', [cx + sx * (W / 2 - 45), 0, cz + sz * (D / 2 - 45)]);
      g.add(p.bake('board')); g.traverse(o => { if (o.isMesh) o.castShadow = false; }); level.add(g);
      const floor = new T3.Mesh(new T3.PlaneGeometry(8, 8), new T3.MeshBasicMaterial({ color: 0x0d151e, toneMapped: false })); floor.rotation.x = -PI / 2; floor.position.y = -0.031; level.add(floor);
    }
    const jacket = (pts, r, mat, n = 120) => { const m = new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(pts, false, 'centripetal'), n, r, q.seg > 20 ? 10 : 7, false), M[mat]); m.userData.mat = mat; m.userData.loose = true; m.name = 'cable_' + mat; m.castShadow = q.shadow > 0; m.receiveShadow = true; return m; };

    // ---------- Components ----------
    function laser(L) {
      const lx = -L.sM1, ls = HW.laserHead(245), stat = [at(ls.body, new T3.Vector3(lx, H, 0))];
      for (const [x, a] of [[-0.25, PI / 2], [-0.4, PI / 2]]) { const c = HW.ringClamp(ls.R); c.group.position.set(x, H, 0); stat.push(c.group, post(x, 0, 100 + c.foot, a)); }
      shutter = at(ls.shutter, new T3.Vector3(lx, H, 0));
      const core = [...corners(ls.body)].filter(p => p.x > lx - 0.3);
      const p = register('laser', AT.T.parts.laser, [fuse('laser', stat), shutter], core, { face: [1, 0], anchor: new T3.Vector3(lx - 0.09, H + 0.02, 0), base: new T3.Vector3(-0.25, 0, 0) });
      p.box = p.box.filter(v => v.x > -0.47);
    }
    /* A kinematic mount: ids the engine's horizontal and vertical knobs (null: aligned and locked, not in
       play). Its plate turns about the pivot ball by pitch / arm per turn. */
    function kinematic(id, name, p, n, ids, o = {}) {
      const cfg = bench0.cfg, big = !o.small && cfg.mirrorRadius > 0.02, arm = o.small ? 25 : cfg.knob.arm * 1000, R = o.R || (o.small ? 12.7 : cfg.mirrorRadius * 1000);
      const m = HW.kinematicMount({ arm, R, hand: -1, foot: true, optic: o.optic, front: o.front });
      if (o.shift) { const g = new T3.Group(); [...m.group.children].forEach(c => { c.position.z += o.shift * MM; }); void g; }
      const [fixed, ...rest] = m.group.children.slice(), top = o.top || (arm / 2 + 6.5);
      const part = place(id, name, p, n, { fixed: [fixed], moving: rest, foot: m.postTop, back: o.shift || 0, top }, { fork: o.fork, post: o.post, also: o.also, see: Object.assign({ rear: !!ids }, o.see) });
      if (ids) { knob(ids[0], m.H, id, cfg.knob.pitch); knob(ids[1], m.V, id, cfg.knob.pitch); }
      const k = { m, part, ids, arm: arm * MM, pitch: cfg.knob.pitch, big };
      drives.push((t, mag) => { if (ids) m.pivot.rotation.set(-t(ids[1]) * k.pitch * mag / k.arm, -t(ids[0]) * k.pitch * mag / k.arm, 0); });
      if (!o.optic) mirrorsAt.push({ node: m.moving, R: R * MM });
      mounts[id] = k; part.top = top; return k;
    }
    function iris(id, name, s, hole, o = {}) { const p = bench0.nominal(s); return place(id, name, p.p, p.dir.map(v => -v), OM.iris(hole * 1000), o); }
    // Detector head with its cable to the console.
    function detector(id, name, p, d, to, o = {}) {
      const c = OM.sensorHead(), pt = place(id, name, p, d, c, o);
      if (to) {
        const a = pt.w.localToWorld(new T3.Vector3(...c.plug.map(v => v * MM))), out = new T3.Vector3(1, 0, 0).transformDirection(pt.w.matrixWorld), b = to;
        const down = a.clone().addScaledVector(out, 0.03).setY(0.03), m1 = a.clone().addScaledVector(out, 0.045).setY(0.003), m2 = new T3.Vector3(b.x - 0.05, 0.003, (m1.z + b.z) / 2);
        const cable = jacket([a, a.clone().addScaledVector(out, 0.014), down, m1, m2, new T3.Vector3(b.x - 0.05, 0.004, b.z), new T3.Vector3(b.x - 0.025, b.y - 0.004, b.z), b], 0.0016, 'rubber');
        pt.group.add(cable); cable.userData.part = id;
      }
      return pt;
    }
    function console3d(x, z) {
      const mc = HW.meterConsole(), mp = new T3.Vector3(x, 0, z); mc.group.position.copy(mp);
      const sc = document.createElement('canvas'); sc.width = 512; sc.height = 252;
      const st = new T3.CanvasTexture(sc); st.colorSpace = T3.SRGBColorSpace; st.anisotropy = 8;
      const sm = new T3.Mesh(new T3.PlaneGeometry(mc.screen.w * MM, mc.screen.h * MM), new T3.MeshBasicMaterial({ map: st, toneMapped: false }));
      sm.position.set(...mc.screen.pos.map(v => v * MM)).add(mp); sm.rotation.x = -mc.screen.tilt; sm.name = 'meterScreen';
      screen = { c: sc, t: st, text: null, at: 0 };
      register('meter', AT.T.parts.meter, [mc.group, sm], corners(mc.group), { face: [0, -1], anchor: new T3.Vector3(x, 0.064, z), base: new T3.Vector3(x, 0, z) }); contact(x, z, 0.1, 0.55);
      return new T3.Vector3(...mc.input).multiplyScalar(MM).add(mp);
    }
    // A component riding on a linear stage (the knob is its micrometer).
    function staged(id, name, p, d, c, kid, o = {}) {
      const st = OM.stage({ len: o.len || 60 }), root2 = new T3.Group(), base = new T3.Group(); for (const g of [root2, base]) { g.position.copy(fromTable([p[0], p[1], 0])).setY(0); face(g, d); }
      st.base.forEach(g => base.add(g)); base.updateMatrixWorld(true);
      const pt = place(id, name, p, d, { fixed: [], moving: [], foot: c.foot, top: c.top }, { post: false, also: [base], see: o.see });
      const carry = new T3.Group(), pst = OM.postOn(100 + c.foot, st.deck); pst.position.z = (c.back || 0) * MM; carry.add(st.carriage, pst); carry.position.y = -H;
      const ride = new T3.Group(); ride.add(carry, ...c.fixed, ...(c.moving || [])); st.seat.position.y -= H; pt.w.add(ride, st.seat);
      ride.traverse(m => { if (m.isMesh) { m.userData.part = id; pickables.push(m); if (o.see && o.see.cut) m.userData.cut = true; } }); st.seat.traverse(m => { if (m.isMesh) { m.userData.part = id; pickables.push(m); } });
      pt.core = corners(pt.group).filter(v => v.y > H + Math.max(c.foot, -30) * MM - 0.002); pt.box = corners(pt.group); extent.push(...pt.box); contact(pt.w.position.x, pt.w.position.z, 0.06, 0.8);
      const gain = bench0.knobs.find(k => k.id === kid).gain; knob(kid, st.screw, id, gain); drives.push((t, mag) => { ride.position.z = -t(kid) * gain * mag; });
      return { part: pt, ride };
    }
    // A component on a geared rail carriage; the rail is drawn at true scale, so its movement is never magnified.
    function railed(id, name, p, d, comps, kid, from, to, o = {}) {
      const base = new T3.Group(), len = (to - from) * 1000, r = OM.rail(len); base.position.set((from + to) / 2, 0, -p[1]); face(base, d); base.add(r); base.updateMatrixWorld(true);
      const pt = place(id, name, p, d, { fixed: [], foot: 0, top: comps[0].c.top }, { post: false, also: [base], see: o.see });
      const span = comps.length > 1 ? comps[1].z : 0, cr = OM.carriage(Math.abs(span) + 42, !!kid), ride = new T3.Group(); cr.group.position.set(0, -H, span / 2 * MM); ride.add(cr.group);
      for (const { c, z } of comps) { const g = new T3.Group(), ps = OM.postOn(100 + c.foot, cr.deck); g.position.z = z * MM; ps.position.set(0, -H, (c.back || 0) * MM); g.add(ps, ...c.fixed, ...(c.moving || [])); ride.add(g); }
      pt.w.add(ride); ride.traverse(m => { if (m.isMesh) { m.userData.part = id; pickables.push(m); if (o.see && o.see.cut) m.userData.cut = true; } });
      pt.core = corners(ride).filter(v => v.y > H + Math.max(comps[0].c.foot, -30) * MM - 0.002); pt.box = corners(pt.group); extent.push(...pt.box); pt.ride = ride;
      for (let x = from + 0.02; x < to; x += 0.05) contact(x, -p[1], 0.032, 0.7);
      if (kid) { const gain = bench0.knobs.find(k => k.id === kid).gain; knob(kid, cr.screw, id, 0); drives.push(t => { ride.position.z = -t(kid) * gain; }); }
      return { part: pt, ride };
    }
    // Drive a floating cell by its two lead screws, true to scale.
    function floats(cell, X, Y, xy) { const g = [0, 1].map(i => bench0.knobs.find(k => k.id === xy[i]).gain); drives.push((t, mag) => cell.position.set(t(xy[0]) * g[0] * mag, t(xy[1]) * g[1] * mag, cell.userData.z || 0)); void X; void Y; }
    const detail = (part, text, obj, p) => details.push({ part, text, key: Object.keys(AT.T.ui3.detail).find(k => AT.T.ui3.detail[k] === text) || '', obj, p: new T3.Vector3(...p.map(v => v * MM)) });

    function fiberBench() {
      const cfg = bench0.cfg, fb = cfg.fiber, L = bench0.lay, P = AT.T.parts, U = AT.T.ui3.detail;
      const clear = fb.f < 0.006 ? 2.475 : fb.f < 0.009 ? 2.5 : 2.75, lp = fromTable(bench0.nominal(L.sM2 + fb.at).p), f = Math.min(fb.f * 1000, 11);
      const ln = HW.fiberLaunch(f, clear, 1), inp = console3d(0.44, -0.04), [cage, ...rest] = ln.group.children.slice();
      const pt = place('coupler', P.coupler, [fb.at, cfg.geometry.D], [-1, 0], { fixed: [cage], moving: rest, foot: ln.foot, back: -25, top: 22 }, { fork: 0, see: { cut: true, front: [0.36, 0.3, 1], rear: true, lens: [0.3, 0.2, 1] } });
      const a = new T3.Vector3(lp.x - ln.fiberStart * MM, H, lp.z);
      pt.group.add(jacket([a, a.clone().add(new T3.Vector3(0.03, -0.001, 0)), new T3.Vector3(a.x + 0.082, 0.082, a.z + 0.03), new T3.Vector3(a.x + 0.095, 0.045, a.z + 0.085), new T3.Vector3(a.x + 0.04, 0.0045, a.z + 0.125),
        new T3.Vector3(a.x - 0.05, 0.0025, a.z + 0.145), new T3.Vector3(inp.x - 0.085, 0.003, inp.z - 0.055), new T3.Vector3(inp.x - 0.075, 0.012, inp.z - 0.012), new T3.Vector3(inp.x - 0.035, inp.y - 0.002, inp.z), inp], 0.0015, 'jacket', 160));
      const gain = bench0.knobs.find(k => k.id === 'fz').gain; knob('fz', ln.knob, 'coupler', gain, -1);
      drives.push((t, mag) => { ln.stage.position.z = -t('fz') * gain * mag; }); stage7 = ln.stage;
      detail('coupler', U.lens, pt.w, [0, 1, 1.4]); detail('coupler', U.ring, pt.w, [4.1, 1.5, 2.9]); detail('coupler', U.facet, ln.stage, [0, 0, -f]); detail('coupler', U.connector, ln.stage, [0, 3, -26]); detail('coupler', U.focus, pt.w, [27, 0, 14]); detail('coupler', U.slide, ln.stage, [0, 20, -13]);
    }
    let stage7 = null;

    // ---------- One bench per experiment ----------
    function furnish(cfg, L) {
      const D = cfg.geometry.D, P = AT.T.parts, U = AT.T.ui3.detail, K = bench0.KNOBS, has = id => K.includes(id), leg = s => [s - L.sM2, D], IN = [-1, 0], up = PI / 2, down = -PI / 2;
      kinematic('m1', P.m1, [0, 0], [-SQ, SQ], has('m1h') ? ['m1h', 'm1v'] : null, { fork: down });
      if (cfg.relay) {
        const c = OM.galvo(), pt = place('m2', P.galvo, [0, D], [SQ, -SQ], { ...c, back: 6.5 }, { fork: up }); mirrorsAt.push({ node: null, mesh: pt.group, R: 0.011 });
      } else kinematic('m2', P.m2, [0, D], [SQ, -SQ], has('m2h') ? ['m2h', 'm2v'] : null, { fork: PI });
      const single = spec => OM.lensHolder({ R: spec.radius * 1000, f: spec.f * 1000, n: spec.n, thick: spec.thick * 1000 });
      const xyLens = spec => { const R = spec.radius * 1000, rb = R + 4.6; return OM.xyMount({ bore: rb, half: rb + 3.4, inside: p => OM.cell(p, { R, f: spec.f * 1000, n: spec.n, thick: spec.thick * 1000 }, rb - 1.5, -5, 5.2) }); };
      switch (cfg.id) {
        case 1: {
          const inp = console3d(0.9, -0.09);
          cfg.irises.forEach((s, i) => iris('iris' + (i + 1), P.iris[i], L.sM2 + s.at, s.hole, { fork: up }));
          detector('sensor', T.ui3.names.sensor, leg(L.sM2 + cfg.meter.at), IN, inp, { fork: up }); break;
        }
        case 2: {
          const s = cfg.irises[0], c = OM.iris(s.hole * 1000), r = railed('rail', P.rail, leg(L.sM2 + s.rail[0]), IN, [{ c, z: 0 }], null, s.rail[0] - 0.04, s.rail[1] + 0.04);
          drives.push((t, mag, st) => { r.ride.position.z = -(st.irises[0] - L.sM2 - s.rail[0]); r.part.anchor.x = st.irises[0] - L.sM2; });
          const sc = OM.screen(40), e = bench0.ends(); place('dump', T.ui3.names.end, leg(e[e.length - 1] + 0.005), IN, sc, { fork: 0 }); break;
        }
        case 3: {
          iris('iris1', P.back, L.sM2 + cfg.irises[0].at, cfg.irises[0].hole, { fork: up });
          const spec = cfg.lenses[0], xy = xyLens(spec), zc = 7;
          const g = kinematic('lens', P.lens[0], leg(L.sM2 + spec.at), IN, ['lh', 'lv'], { small: true, optic: 'open', R: 12, shift: -zc, fork: up, top: 21, see: { cut: true, rear: true } });
          const top = new T3.Group(); top.position.z = zc * MM + 0; top.position.set(0, 0, zc * MM); top.add(...xy.fixed, xy.floating, ...xy.seats); g.m.moving.add(top);
          adopt(top, 'lens', true); knob('lx', xy.X, 'lens'); knob('ly', xy.Y, 'lens'); floats(xy.floating, 0, 0, ['lx', 'ly']);
          place('camera', P.camera, leg(L.sM2 + cfg.camera.at), IN, OM.camera(), { fork: 0 });
          detail('lens', U.plano, xy.floating, [0, 6, 2]); detail('lens', U.cell, xy.floating, [-14, 0, 5]); detail('lens', U.xscrew, top, [30, 0, 0]); detail('lens', U.yscrew, top, [0, 30, 0]); break;
        }
        case 4: {
          const [a, b] = cfg.lenses; place('lens1', P.tele[0], leg(L.sM2 + a.at), IN, single(a), { fork: up, see: { cut: true } });
          const xy = xyLens(b); staged('lens2', P.tele[1], leg(L.sM2 + b.at), IN, { fixed: xy.fixed, moving: [xy.floating, ...xy.seats], foot: xy.foot, top: xy.top }, 'sp', { see: { cut: true } });
          knob('l2x', xy.X, 'lens2'); knob('l2y', xy.Y, 'lens2'); floats(xy.floating, 0, 0, ['l2x', 'l2y']);
          place('shear', P.shear, leg(L.sM2 + cfg.shear.at), IN, OM.shearPlate(), { fork: up }); place('camera', P.camera, leg(L.sM2 + cfg.camera.at), IN, OM.camera(), { fork: 0 }); break;
        }
        case 5: {
          cfg.lenses.forEach((s, i) => staged('lens' + (i + 1), P.tele[i], leg(L.sM2 + s.at), IN, single(s), K[i], { len: 46, see: { cut: true } }));
          place('shear', P.shear, leg(L.sM2 + cfg.shear.at), IN, OM.shearPlate(), { fork: up }); place('camera', P.camera, leg(L.sM2 + cfg.camera.at), IN, OM.camera(), { fork: 0 }); break;
        }
        case 6: {
          const ob = cfg.objective, f = ob.f * 1000, wd = Math.max(0.6, 0.35 * f);
          kinematic('objective', P.objective, leg(L.sM2 + ob.at), IN, ['oh', 'ov'], { small: true, optic: 'open', R: 12, fork: up, see: { rear: true }, front: p => OM.objective(p, { parfocal: ob.parfocal * 1000, wd, aperture: Math.min(9.4, ob.NA * f), front: Math.max(1.4, Math.min(3.6, wd * Math.tan(Math.asin(ob.NA)) + 0.9)), name: ob.name }) });
          place('slide', T.ui3.names.slide, leg(L.sM2 + ob.at + ob.parfocal), IN, OM.slide(), { fork: 0 });
          const m = mounts.objective.m.moving; detail('objective', U.aperture, m, [0, 4, 0]); detail('objective', U.frontLens, m, [0, 0, -44]); detail('objective', U.adapter, m, [13, 6, -5]); break;
        }
        case 7: fiberBench(); break;
        case 8: {
          const mi = cfg.michelson, x = mi.bs; place('bs', P.bs, [x, D], [0, -1], OM.cube(true, 12.7), { fork: PI * 0.75 });
          kinematic('arm1', P.arm1, [x + mi.arm, D], [-1, 0], null, { fork: 0 });
          const m = HW.kinematicMount({ arm: cfg.knob.arm * 1000, R: cfg.mirrorRadius * 1000, hand: -1, foot: true });
          const s = staged('arm2', P.arm2, [x, D - mi.arm], [0, 1], { fixed: [m.group], foot: m.postTop, top: cfg.knob.arm * 500 + 6 }, 'arm', { len: 60, see: { rear: true } }); void s;
          knob('mh', m.H, 'arm2', cfg.knob.pitch); knob('mv', m.V, 'arm2', cfg.knob.pitch); mirrorsAt.push({ node: m.moving, R: cfg.mirrorRadius }); mounts.arm2 = { m, ids: ['mh', 'mv'], arm: cfg.knob.arm };
          drives.push((t, mag) => m.pivot.rotation.set(-t('mv') * cfg.knob.pitch * mag / cfg.knob.arm, -t('mh') * cfg.knob.pitch * mag / cfg.knob.arm, 0));
          place('screen', P.screen, [x, D + mi.out], [0, -1], OM.screen(), { fork: up }); break;
        }
        case 9: {
          const z = cfg.mz, x0 = z.bs, x1 = z.bs + z.side, y1 = D - z.side;
          place('bs1', P.bs1, [x0, D], [0, -1], OM.cube(true, 12.7), { fork: up });
          kinematic('ma', P.ma, [x1, D], [-SQ, -SQ], null, { fork: up }); kinematic('mb', P.mb, [x0, y1], [SQ, SQ], ['mbh', 'mbv'], { fork: down });
          kinematic('bs2', P.bs2, [x1, y1], [-SQ, -SQ], ['bsh', 'bsv'], { optic: 'splitter', fork: 0 });
          place('screen', P.nearCard, [x1, y1 - z.near], [0, 1], OM.screen(), { fork: down }); break;
        }
        case 10: {
          const I = bench0.info, fl = cfg.filter, inp = console3d(0.48, -0.07), c = OM.spatialFilter(fl.f * 1000);
          place('filter', T.ui3.names.filter, leg(I.sLens), IN, { fixed: c.fixed, moving: [c.floating, c.slide, ...c.seats], foot: c.foot, back: 12, top: c.top }, { fork: up, see: { cut: true, rear: true } });
          knob('phx', c.X, 'filter'); knob('phy', c.Y, 'filter'); const g = bench0.knobs.find(k => k.id === 'lz').gain; knob('lz', c.Z, 'filter', g);
          floats(c.floating, 0, 0, ['phx', 'phy']); drives.push((t, mag) => { c.slide.position.z = -t('lz') * g * mag; });
          place('collimator', P.collimator, leg(I.sCol), IN, OM.lensHolder({ R: 12.7, f: fl.f2 * 1000 }), { fork: up, see: { cut: true } });
          detector('sensor', T.ui3.names.sensor, leg(L.sM2 + cfg.meter.at), IN, inp, { fork: up });
          detail('filter', P.flens, c.slide, [0, 0, 1.2]); detail('filter', P.pinhole, c.floating, [0, 0, -fl.f * 1000]); detail('filter', U.focus, c.seats[2], [0, 0, -10]); detail('filter', U.xscrew, c.seats[0], [0, 0, -10]); detail('filter', U.yscrew, c.seats[1], [0, 0, -10]); break;
        }
        case 11: {
          const I = bench0.info, cv = cfg.cavity, inp = console3d(0.62, -0.07), a = 0.05, b = I.sCav - L.sM2 - 0.06;
          railed('lens', P.mmLens, leg(I.sLens), IN, [{ c: OM.lensHolder({ R: 12.7, f: cv.f * 1000 }), z: 0 }], 'rz', a, b, { see: { cut: true } });
          const c = OM.cavity(cv.L * 1000, cv.R * 1000), y = -D, x = I.sC - L.sM2;
          place('cavity', P.cavity, leg(I.sC), IN, c, { post: false, also: [-1, 1].map(k => post(x + k * 0.037, y, 100 + c.foot, up)) });
          detail('cavity', U.inMirror, parts.cavity.w, [0, 5, cv.L * 500 + 7]); detail('cavity', U.outMirror, parts.cavity.w, [0, 14, -cv.L * 500 - 2]); detail('cavity', U.piezo, parts.cavity.w, [0, 9, -cv.L * 500 - 12]); detail('cavity', U.spacer, parts.cavity.w, [0, 18, 0]);
          detector('sensor', P.photodiode, leg(L.sM2 + cfg.meter.at), IN, inp, { fork: 0 }); break;
        }
        case 12: {
          const I = bench0.info, inp = console3d(0.42, -0.02);
          [['qwp', I.sQ], ['hwp', I.sH]].forEach(([id, s]) => { const c = OM.rotationMount(true), g = bench0.knobs.find(k => k.id === id).gain; place(id, P[id], leg(s), IN, { fixed: c.fixed, moving: [c.turning, ...c.seats], foot: c.foot, top: c.top + 14 }, { fork: up }); knob(id, c.knob, id); drives.push(t => { c.turning.rotation.z = t(id) * g; }); detail(id, U.axis, c.turning, [0, 13, 7]); detail(id, U.worm, c.seats[0], [0, 0, -11]); });
          place('pbs', P.pbs, leg(I.sP), [0, -1], OM.cube(true), { fork: up });
          detector('sensor', T.ui3.names.through, leg(I.sMeter), IN, inp, { fork: 0 }); detector('rejected', P.rejected, [cfg.polar.pbs, D - 0.1], [0, 1], null, { fork: down }); break;
        }
        case 13: {
          const a = cfg.aom, I = bench0.info, inp = console3d(0.34, -0.02), xs = a.at - 0.15;
          place('pbs', P.pbs, [xs, D], [0, -1], OM.cube(false), { fork: up }); const wp = OM.rotationMount(false); place('qwp', P.qwp, [a.at - 0.08, D], IN, { fixed: wp.fixed, moving: [wp.turning], foot: wp.foot, top: wp.top }, { fork: up });
          const c = OM.aom(bench0.cfg.knob.arm === 0.05 ? 25 : 25), g = bench0.knobs.find(k => k.id === 'aomt').gain;
          place('aom', P.aom, [a.at, D], IN, { fixed: c.fixed, moving: [c.turning, ...c.seats], foot: c.foot, top: 12 }, { fork: up, see: { rear: false } }); knob('aomt', c.knob, 'aom', 0.254e-3); drives.push((t, mag) => { c.turning.rotation.y = t('aomt') * g * mag; });
          const f = a.f, m = HW.kinematicMount({ arm: 25, R: 12.7, hand: -1, foot: true });
          railed('cateye', P.catEye, [a.at + f, D], IN, [{ c: OM.lensHolder({ R: 12.7, f: f * 1000 }), z: 0 }, { c: { fixed: [m.group], foot: m.postTop, top: 20 }, z: -f * 1000 }], 'cz', a.at + 0.045, a.at + 2 * f + 0.13, { see: { cut: true, rear: true } });
          knob('cmh', m.H, 'cateye', cfg.knob.pitch); knob('cmv', m.V, 'cateye', cfg.knob.pitch); mirrorsAt.push({ node: m.moving, R: 0.0127 }); mounts.cateye = { m, ids: ['cmh', 'cmv'], arm: 0.025 };
          const km = bench0.knobs.find(k => k.id === 'cmh').gain; drives.push((t, mag) => m.pivot.rotation.set(-t('cmv') * km * mag, -t('cmh') * km * mag, 0));
          detector('sensor', P.output, [xs, D - 0.1], [0, 1], inp, { fork: down });
          detail('aom', U.crystal, c.turning, [0, 2, 8]); detail('aom', U.rf, c.turning, [-32, 3, 0]); detail('aom', U.tilt, c.seats[0], [0, 0, -11]); break;
        }
      }
      if (mounts.m1) { const m = mounts.m1.m, c = cfg.knob.arm * 500; for (const id of ['m1', 'm2']) if (mounts[id]) { const g = mounts[id].m; detail(id, U.mirror, g.moving, [0, 0, 0]); detail(id, U.pivot, g.pivot, [0, 0, 0]); } void m; }
    }
    const T = AT.T;
    const adopt = (g, id, cut) => g.traverse(m => { if (m.isMesh) { m.userData.part = id; m.userData.cut = cut; pickables.push(m); } });

    let framed = null;
    function build(bench) {
      const t0 = performance.now();
      bench0 = bench; const cfg = bench.cfg, L = bench.lay;
      const key2 = JSON.stringify([cfg.id, O.quality, cfg.optics, T.code]);
      q = QUALITY[O.quality] || QUALITY.high; renderer.setPixelRatio(Math.min(q.dpr, Math.max(1, root.devicePixelRatio || 1)));
      const C = AT.beamColour(cfg.laser.lambda); beamMat.uniforms.uC.value.setRGB(...C.map(x => (x / 255) ** 2.2));
      if (level && level.userData.key === key2) { if (framed !== cfg.id) go('overview', true); dirty = shadowDirty = true; return; }
      if (level) { scene.remove(level); level.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); if (screen) screen.t.dispose(); }
      mirrorsAt.forEach(m => m.rt && m.rt.dispose());
      level = new T3.Group(); level.userData.key = key2; scene.add(level);
      parts = {}; knobs = {}; mounts = {}; drives = []; pickables = []; spots = []; extent = []; details = []; mirrorsAt = []; screen = null; stage7 = null; selectedPart = null;
      HW = AT.createHardware(T3, M, q); OM = AT.createOptomech(T3, M, q, HW);
      renderer.shadowMap.enabled = q.shadow > 0; renderer.shadowMap.type = 1; renderer.shadowMap.autoUpdate = false; key.castShadow = q.shadow > 0;
      laser(L); furnish(cfg, L); extent = extent.filter(p => p.x > -0.47);
      const lo = k => Math.min(...extent.map(p => p[k])), hi = k => Math.max(...extent.map(p => p[k])), g25 = (v, f) => Math[f](v / 0.025) * 0.025;
      const box = { x0: -0.475, x1: g25(hi('x') + 0.03, 'ceil'), z0: g25(lo('z') - 0.03, 'floor'), z1: g25(Math.max(0.09, hi('z') + 0.02), 'ceil') };
      table(box.x0, box.x1, box.z0, box.z1);
      const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2;
      key.target.position.set(cx, 0, cz); key.position.set(cx - 0.55, 1.5, cz + 0.75);
      if (q.shadow) {
        key.shadow.mapSize.set(q.shadow, q.shadow); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
        const s = key.shadow.camera, w = (box.x1 - box.x0) / 2 + 0.06, h = (box.z1 - box.z0) / 2 + 0.08; s.left = -w; s.right = w; s.top = h; s.bottom = -h; s.near = 0.5; s.far = 3.2; s.updateProjectionMatrix();
        key.shadow.bias = -0.0002; key.shadow.normalBias = 0.0006; key.shadow.radius = 3.2; key.shadow.intensity = 0.85;
      }
      cardG = HW.viewingCard(); level.add(cardG); parts.card = { id: 'card', name: P0().card, group: cardG, knobs: [], see: {}, box: corners(cardG), core: corners(cardG), hidden: true, anchor: new T3.Vector3() }; adopt(cardG, 'card');
      beam = beamMesh(10); level.add(beam);
      for (let i = 0; i < 8; i++) { const m = new T3.Mesh(new T3.PlaneGeometry(1, 1), spotMat(1, i === 0)); m.renderOrder = 4; m.visible = false; level.add(m); spots.push(m); }
      level.traverse(o => { if (o.isMesh && o.userData.mat && !o.isInstancedMesh) o.castShadow = q.shadow > 0 && !/glass|coat|dark|table|bore|countersink|edge|mark/.test(o.userData.mat); });
      mirrorsAt.forEach(setMirror); ghosts();
      buildLabels();
      if (framed !== cfg.id) { framed = cfg.id; go('overview', true); }
      geomMs = performance.now() - t0; dirty = shadowDirty = true;
      canvas.dispatchEvent(new CustomEvent('part', { detail: null }));
    }
    const P0 = () => AT.T.parts;
    // The fiber close-up shows the coupler see-through (never in the Exam), so the lens, the facet and the ferrule can be seen.
    let peek = false; const ghostOn = () => (O.cutaway || peek) && !(AT.viewOpts && AT.viewOpts.beam === false);
    function ghosts() { const on = ghostOn(); level.traverse(o => { if (o.isMesh && o.userData.cut && ghost[o.userData.mat]) { o.material = on ? ghost[o.userData.mat] : M[o.userData.mat]; o.castShadow = q.shadow > 0 && !on; } }); shadowDirty = dirty = true; level.userData.ghost = on; }

    // ---------- Mirrors that show what is in front of them ----------
    /* Each mirror is drawn from the view of a camera reflected in its surface, so its picture follows the
       viewer. The picture is cropped to the mirror, which keeps it sharp at a small size. The beam, the light
       spots and the labels are left out: a mirror never suggests a beam path of its own. */
    const mirrorShader = () => new T3.ShaderMaterial({
      uniforms: { t: { value: null }, uM: { value: camera.matrix.clone() }, uOn: { value: 0 }, uE: { value: new T3.Color(0x59636e) } },
      vertexShader: 'uniform mat4 uM; varying vec4 vP; varying vec2 vXY; void main(){ vP = uM * modelMatrix * vec4(position, 1.); vXY = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D t; uniform float uOn; uniform vec3 uE; varying vec4 vP; varying vec2 vXY; void main(){ vec3 c = mix(uE, texture2DProj(t, vP).rgb, uOn); gl_FragColor = vec4(c * vec3(.925, .935, .94) + .004, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
    });
    const eye = new T3.PerspectiveCamera(32, 1, 0.004, 12), Mat = camera.matrix.constructor;
    function setMirror(m) {
      let mesh = null; (m.node || m.mesh).traverse(o => { if (o.isMesh && o.userData.mat === 'mirror' && !mesh) mesh = o; });
      m.mesh = mesh; if (!mesh) return; const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
      if (!q.mirror || !T3.WebGLRenderTarget) { mesh.material = M.mirror; m.off = true; return; }
      m.c = g.boundingBox.getCenter(new T3.Vector3()); m.n = new T3.Vector3(0, 0, 1);
      if (!m.node) { m.c.copy(V(0, bench0.cfg.geometry.D, 0)); m.n.set(SQ, 0, SQ); } // the galvo's mirror is fused in scene coordinates
      m.mat = mirrorShader(); mesh.material = m.mat; m.stale = true; m.size = 0;
    }
    function reflect(m) {
      const mesh = m.mesh, c = mesh.localToWorld(m.c.clone()), n = m.n.clone().transformDirection(mesh.matrixWorld), v = c.clone().sub(camera.position);
      if (v.dot(n) > -1e-4) return false;
      const rows = root.innerHeight, px = m.R / v.length() / Math.tan(camera.fov * PI / 360) * (canvas.height / 2 || rows); if (px < 5) return false;
      const want = px > 420 ? 1024 : px > 160 ? 512 : px > 50 ? 256 : 128;
      if (want !== m.size) { if (m.rt) m.rt.dispose(); m.rt = new T3.WebGLRenderTarget(want, want, { type: 1016, samples: 4 }); m.size = want; m.mat.uniforms.t.value = m.rt.texture; }
      // The viewer's camera, reflected in the plane of the mirror.
      const flip = x => x.addScaledVector(n, -2 * x.dot(n));
      eye.position.copy(flip(camera.position.clone().sub(c)).add(c));
      const fwd = flip(new T3.Vector3(0, 0, -1).transformDirection(camera.matrixWorld)); eye.up.copy(flip(new T3.Vector3(0, 1, 0).transformDirection(camera.matrixWorld)));
      eye.lookAt(eye.position.clone().add(fwd)); eye.updateMatrixWorld(true); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      // Crop to the mirror: the bounds of its rim in this camera's picture.
      const a = new T3.Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? new T3.Vector3(1, 0, 0) : new T3.Vector3(0, 1, 0)).normalize(), b = new T3.Vector3().crossVectors(n, a), P = camera.projectionMatrix.clone();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, p = c.clone().addScaledVector(a, m.R * 1.03 * Math.cos(t)).addScaledVector(b, m.R * 1.03 * Math.sin(t)).applyMatrix4(eye.matrixWorldInverse); if (p.z > -0.003) p.z = -0.003; p.applyMatrix4(P); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      x0 = Math.max(x0, -1.02); x1 = Math.min(x1, 1.02); y0 = Math.max(y0, -1.02); y1 = Math.min(y1, 1.02); if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return false;
      const sx = 2 / (x1 - x0), sy = 2 / (y1 - y0), crop = new Mat().set(sx, 0, 0, -(x0 + x1) / 2 * sx, 0, sy, 0, -(y0 + y1) / 2 * sy, 0, 0, 1, 0, 0, 0, 0, 1);
      const proj = crop.multiply(P);
      // Near plane laid in the mirror (oblique projection), so nothing behind the mirror appears in it.
      const nv = n.clone().transformDirection(eye.matrixWorldInverse), cv = c.clone().applyMatrix4(eye.matrixWorldInverse), C = [nv.x, nv.y, nv.z, -nv.dot(cv) + 2e-5];
      const I = proj.clone().invert().elements, s = [Math.sign(C[0]) || 1, Math.sign(C[1]) || 1], Q = [0, 1, 2, 3].map(i => I[i] * s[0] + I[i + 4] * s[1] + I[i + 8] + I[i + 12]), k = 2 / (C[0] * Q[0] + C[1] * Q[1] + C[2] * Q[2] + C[3] * Q[3]), e = proj.elements;
      e[2] = C[0] * k - e[3]; e[6] = C[1] * k - e[7]; e[10] = C[2] * k - e[11]; e[14] = C[3] * k - e[15];
      eye.projectionMatrix.copy(proj); eye.projectionMatrixInverse.copy(proj).invert();
      m.mat.uniforms.uM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(proj).multiply(eye.matrixWorldInverse);
      const hide = [beam, ...spots, mesh], was = hide.map(o => o.visible), bg = scene.background; hide.forEach(o => { o.visible = false; });
      scene.background = scene.environment; scene.backgroundBlurriness = 0.04; scene.backgroundIntensity = 0.9;
      const sm = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(m.rt); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(null);
      renderer.shadowMap.needsUpdate = sm; scene.background = bg; hide.forEach((o, i) => { o.visible = was[i]; }); m.mat.uniforms.uOn.value = 1; return true;
    }
    // At most one mirror a frame while something moves (every third frame on Medium); all of them once it rests.
    let turn = 0, frameNo = 0, reflections = 0;
    function reflections1() {
      const ms = mirrorsAt.filter(m => !m.off && m.mesh && m.stale); if (!ms.length) return false;
      if (q.mirror > 1 && frameNo++ % q.mirror) return true;
      for (let i = 0; i < ms.length; i++) { const m = ms[(turn + i) % ms.length]; m.stale = false; if (reflect(m)) { reflections++; turn++; return true; } }
      return false;
    }
    const stale = () => mirrorsAt.forEach(m => { m.stale = true; });

    // ---------- Following the engine ----------
    function offsetPoint(bench, s, u, v) { const n = bench.nominal(s); return fromTable([n.p[0] + u * n.right[0], n.p[1] + u * n.right[1], n.p[2] + v]); }
    let segN = 0;
    // Write one beam segment (slot i) from a to b; w(t) the 1/e^2 radius along it.
    function segment(i, a, b, w) {
      const at = beam.geometry.attributes, ax = new T3.Vector3().subVectors(b, a), len = ax.length(), up = new T3.Vector3(0, 1, 0), c = new T3.Vector3();
      if (len < 1e-7) { for (let k = i * RINGS * SIDES; k < (i + 1) * RINGS * SIDES; k++) at.position.setXYZ(k, 0, -9, 0); return false; }
      ax.normalize(); const e1 = new T3.Vector3().crossVectors(ax, Math.abs(ax.y) > 0.9 ? new T3.Vector3(1, 0, 0) : up).normalize(), e2 = new T3.Vector3().crossVectors(ax, e1);
      for (let r = 0; r < RINGS; r++) {
        const t = r / (RINGS - 1), ww = w(t); c.lerpVectors(a, b, t);
        for (let s = 0; s < SIDES; s++) {
          const k = (i * RINGS + r) * SIDES + s, th = -s / SIDES * TAU, ct = Math.cos(th), sn = Math.sin(th);
          at.position.setXYZ(k, c.x, c.y, c.z); at.axis.setXYZ(k, ax.x, ax.y, ax.z); at.w.setX(k, ww);
          at.radial.setXYZ(k, e1.x * ct + e2.x * sn, e1.y * ct + e2.y * sn, e1.z * ct + e2.z * sn);
        }
      }
      segEnds.push({ i, a: a.toArray(), b: b.toArray() }); return true;
    }
    let lastSt = null;
    function update(bench, st, selected) {
      if (!level) return;
      lastSt = st;
      const cfg = bench.cfg, L = bench.lay, mag = O.magnify ? MAG : 1, turnsOf = id => { const i = bench.KNOBS.indexOf(id); return i < 0 ? 0 : st.turns[i]; };
      /* Screws and plates show what the knobs have done and nothing else: the hidden start error of the
         bench is never drawn on the hardware. One turn moves a screw by its pitch; a plate turns by
         pitch / arm about its pivot ball; stages move by the engine's gain per turn. */
      for (const [id, k] of Object.entries(knobs)) { const t = turnsOf(id); k.group.rotation.z = t * TAU; k.group.position.z = k.pitch ? k.dir * t * k.pitch * mag : 0; }
      drives.forEach(f => f(turnsOf, mag, st));
      if (shutter) shutter.rotation.x = st.blocked ? 0 : 1.15;
      if (selected !== selectedKnob) { selectedKnob = selected; ringKnob(); }
      const exam = AT.viewOpts && AT.viewOpts.beam === false, line = !exam && O.air === 'teaching';
      if (ghostOn() !== !!level.userData.ghost) ghosts();
      if (st.card !== null) { const n = bench.nominal(st.card); cardG.position.copy(fromTable(n.p)); face(cardG, [-n.dir[0], -n.dir[1]]); parts.card.hidden = false; }
      else { cardG.position.set(-0.12, H, 0.105); cardG.rotation.set(0, 0.5, 0); parts.card.hidden = true; }

      // The beam along the engine's path, as far as light really goes, with the engine's width.
      const path = bench.path().map(fromTable), ends = bench.ends(), stop = AT.beamStop(bench, st);
      segEnds = []; drawnTo = 0;
      for (let s = 0; s < 6; s++) {
        const s0 = ends[s], s1 = ends[s + 1], on = !!path[s + 1] && stop > s0, f = on ? Math.min(1, (stop - s0) / (s1 - s0)) : 0;
        if (!on) { segment(s, path[0], path[0]); continue; }
        drawnTo = s0 + f * (s1 - s0);
        segment(s, path[s], path[s].clone().lerp(path[s + 1], f), t => bench.beamAt(Math.min(s0 + t * f * (s1 - s0), s1 - 1e-7) + 1e-9, { card: true, block: true }).w);
      }
      // The side arms and outputs, lit when light really goes there (as the 2D view).
      const side = AT.sideBeams(bench), D = cfg.geometry.D, sw = bench.beamAt(Math.min(drawnTo, ends[2] + 0.05)).w || 0.0005, k = () => sw;
      const sides = [];
      if (cfg.michelson) { const mi = cfg.michelson, c = V(mi.bs, D, 0); sides.push([c, side.arm2 && V(mi.bs, D - mi.arm, 0)], [c, side.output && V(mi.bs, D + mi.out, 0)]); }
      else if (cfg.mz) {
        const z = cfg.mz, x0 = z.bs, x1 = z.bs + z.side, y1 = D - z.side, a = V(x0, D, 0), mb = V(x0, y1, 0), ma = V(x1, D, 0), b2 = V(x1, y1, 0);
        sides.push([a, side.armB && mb], [mb, side.armB && b2], [ma, side.armA && b2], [b2, side.output && V(x1, y1 - z.near, 0)]);
      } else if (cfg.aom || cfg.polar) { const x = cfg.aom ? cfg.aom.at - 0.15 : cfg.polar.pbs, c = V(x, D, 0); sides.push([c, side.output && V(x, D - (cfg.aom ? 0.1 : 0.07), 0)]); }
      for (let i = 0; i < 4; i++) { const sd = sides[i]; if (sd && sd[1] && stop > 0) segment(6 + i, sd[0], sd[1], k); else segment(6 + i, path[0], path[0]); }
      for (const a of ['position', 'axis', 'radial', 'w']) beam.geometry.attributes[a].needsUpdate = true;
      beam.visible = line; beamMat.uniforms.uK.value = st.laser === 'full' ? 1 : 0.72;

      // Spots where light lands: on the card always; a faint scatter on mirrors, iris faces and the instrument, not in the Exam.
      const P = bench.laserPower(), rel = P / cfg.laser.power;
      const put = (m, s, p, n, kk, stretch) => {
        const ok = p && !st.blocked && stop >= s - 2e-4; m.visible = !!ok; if (!ok) return;
        const b = bench.beamAt(s, { card: true }); m.visible = b.power > 0.002 * P; m.position.copy(p).addScaledVector(n, 0.00012); m.lookAt(m.position.clone().add(n)); m.scale.set(4 * b.w * stretch, 4 * b.w, 1);
        m.material.uniforms.uK.value = kk * (0.6 + 0.4 * rel);
      };
      spots.forEach(m => { m.visible = false; });
      const nAt = s => { const n = bench.nominal(s); return new T3.Vector3(-n.dir[0], 0, n.dir[1]); };
      if (!exam) {
        [['m1', L.sM1, 1], ['m2', L.sM2, 2]].forEach(([id, s, i]) => { const mt = mounts[id]; if (!mt || !path[i]) return; mt.m.pivot.updateWorldMatrix(true, false); put(spots[i], s, path[i], new T3.Vector3(0, 0, 1).transformDirection(mt.m.pivot.matrixWorld), 0.5, Math.SQRT2); });
        cfg.irises.forEach((sp, i) => { if (i > 1 || sp.back) return; const s = st.irises[i] - 0.0006, b = bench.beamAt(s); if (Math.hypot(b.u, b.v) < 0.009) put(spots[3 + i], s, offsetPoint(bench, s, b.u, b.v), nAt(s), 0.9, 1); });
      }
      if (st.card !== null) { const b = bench.beamAt(st.card, { card: true }), n = bench.nominal(st.card); if (b.power > 0.005 * P && Math.abs(b.u) < 0.015 && Math.abs(b.v) < 0.021) put(spots[0], st.card, offsetPoint(bench, st.card, b.u, b.v), new T3.Vector3(-n.dir[0], 0, n.dir[1]), 6, 1); }
      stale(); dirty = shadowDirty = true;
    }

    // The console shows the reading the app shows, nothing more.
    function drawScreen(now) {
      if (!screen || now - screen.at < 160) return; screen.at = now;
      const el = document.getElementById('power'), text = el ? el.textContent.trim() : ''; if (text === screen.text) return; screen.text = text;
      const g = screen.c.getContext('2d'), m = text.match(/^([−\-+]?[\d.,]+)\s*(.*)$/);
      g.fillStyle = '#0a1418'; g.fillRect(0, 0, 512, 252); g.fillStyle = '#9fe7f5'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      if (m && text.length <= 12) { g.font = '600 104px Consolas, "Cascadia Mono", monospace'; g.fillText(m[1], 26, 150); const w = g.measureText(m[1]).width; g.font = '600 56px Consolas, "Cascadia Mono", monospace'; g.fillText(m[2], 44 + w, 150); }
      else { g.font = '600 48px Consolas, "Cascadia Mono", monospace'; g.fillText(text.slice(0, 18), 26, 140); }
      g.fillStyle = '#4f8a96'; g.font = '30px "Segoe UI", system-ui, sans-serif'; g.fillText(`${Math.round(bench0.cfg.laser.lambda * 1e9)} nm`, 28, 222); g.fillRect(26, 178, 460, 2);
      screen.t.needsUpdate = true; dirty = true;
    }

    // ---------- Selection: a thin ring round the chosen screw, a faint ring under the chosen part ----------
    const ringMat = new T3.MeshBasicMaterial({ color: 0xbfe9f3, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false });
    const hoverMat = new T3.MeshBasicMaterial({ color: 0xe8eef2, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false });
    const floorMat = new T3.MeshBasicMaterial({ color: 0x9fd8e6, transparent: true, opacity: 0.45, toneMapped: false, depthWrite: false });
    const rings = { sel: null, hover: null, floor: null };
    function knobBody(id) { let m = null; knobs[id].group.traverse(o => { if (!m && o.userData.mat === 'knob') m = o; }); if (!m) knobs[id].group.traverse(o => { if (!m && o.isMesh) m = o; }); if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return m; }
    function ringOn(id, mat) {
      const m = knobBody(id), b = m.geometry.boundingBox, r = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / 2, c = b.getCenter(new T3.Vector3());
      const g = new T3.Mesh(new T3.TorusGeometry(r + 0.0007, 0.00028, 8, 40), mat); g.position.set(c.x, c.y, b.max.z + 0.0002); g.renderOrder = 6; m.add(g); return g;
    }
    const drop = k => { if (rings[k]) { rings[k].parent.remove(rings[k]); rings[k].geometry.dispose(); rings[k] = null; } };
    function ringKnob() { drop('sel'); if (selectedKnob && knobs[selectedKnob]) rings.sel = ringOn(selectedKnob, ringMat); dirty = true; }
    let hovered = null;
    function hoverKnob(id, quiet) { if (id === hovered) return; hovered = id; drop('hover'); if (id && id !== selectedKnob && knobs[id]) rings.hover = ringOn(id, hoverMat); dirty = true; if (!quiet) canvas.dispatchEvent(new CustomEvent('knobhover', { detail: id })); }
    function ringPart() {
      drop('floor'); const p = parts[selectedPart]; if (!p || !p.base) return;
      const g = new T3.Mesh(new T3.TorusGeometry(0.031, 0.0006, 4, 64), floorMat);
      g.rotation.x = -PI / 2; g.position.set(p.base.x, 0.0003, p.base.z); g.renderOrder = 2; level.add(g); rings.floor = g; dirty = true;
    }
    // ---------- Camera: every view framed from what is on the bench and the shape of the window ----------
    const controls = new T3.OrbitControls(camera, canvas);
    controls.enableDamping = !calm.matches; controls.dampingFactor = 0.1; controls.minDistance = 0.04; controls.maxDistance = 3; controls.maxPolarAngle = 1.56; controls.zoomSpeed = 0.9; controls.screenSpacePanning = true;
    controls.addEventListener('change', () => { dirty = true; });
    let fly = null, preset = 'overview', focusPart = null;
    const KEY = { 3: 'lens', 4: 'lens2', 5: 'lens1', 6: 'objective', 7: 'coupler', 8: 'arm2', 9: 'bs2', 10: 'filter', 11: 'cavity', 12: 'hwp', 13: 'aom' };
    const INST = { 1: 'sensor', 2: 'dump', 3: 'camera', 4: 'camera', 5: 'camera', 6: 'slide', 7: 'meter', 8: 'screen', 9: 'screen', 10: 'sensor', 11: 'sensor', 12: 'sensor', 13: 'sensor' };
    const LENS = { 3: 'lens', 4: 'lens1', 5: 'lens1', 7: 'coupler', 10: 'filter', 11: 'lens', 13: 'cateye' };
    const adjusted = () => Object.keys(mounts).filter(id => mounts[id].ids);
    /* Distance from target along dir at which every point fits in the picture (a share m of it), centred. */
    function fit(points, dir, m = 0.86, centre) {
      const f = dir.clone().negate(), up = Math.abs(f.y) > 0.999 ? new T3.Vector3(0, 0, -1) : new T3.Vector3(0, 1, 0), r = new T3.Vector3().crossVectors(f, up).normalize(), u = new T3.Vector3().crossVectors(r, f);
      const ty = Math.tan(camera.fov * PI / 360) * m, tx = ty * (camera.aspect || 1.6), lbl = O.labels && !centre ? 0.9 : 1;
      let t = centre ? centre.clone() : points.reduce((a, p) => a.add(p), new T3.Vector3()).multiplyScalar(1 / points.length), d = 0;
      for (let it = 0; it < 4; it++) {
        d = 0; for (const p of points) { const q = p.clone().sub(t); d = Math.max(d, q.dot(dir) + Math.abs(q.dot(r)) / tx, q.dot(dir) + Math.abs(q.dot(u)) / (ty * lbl)); }
        if (centre || it === 3) break;
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        for (const p of points) { const q = p.clone().sub(t), z = d - q.dot(dir); const x = q.dot(r) / z, y = q.dot(u) / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        t.addScaledVector(r, (x0 + x1) / 2 * d).addScaledVector(u, ((y0 + y1) / 2 + (lbl < 1 ? 0.03 : 0)) * d);
      }
      return [t.clone().addScaledVector(dir, Math.max(0.05, d)), t];
    }
    const frame = (p, k) => { const g = p.group, z = new T3.Vector3(p.face[0], 0, -p.face[1]).normalize(), x = new T3.Vector3(-z.z, 0, z.x); void g; return { z, x }; };
    function partPose(id, side) {
      const p = parts[id]; if (!p) return null; const { z, x } = frame(p), y = new T3.Vector3(0, 1, 0), pts = p.core && p.core.length ? p.core : p.box;
      const dir = side === 'rear' ? z.clone().multiplyScalar(-0.8).addScaledVector(x, 0.42).addScaledVector(y, 0.48)
        : side === 'side' ? x.clone().addScaledVector(z, 0.15).addScaledVector(y, 0.2) : side === 'top' ? y.clone().addScaledVector(x, 0.05)
        : z.clone().multiplyScalar(0.78).addScaledVector(x, 0.5).addScaledVector(y, 0.42);
      return fit(pts, dir.normalize(), 0.84);
    }
    function lensPose(id) {
      const p = parts[id]; if (!p) return null; const { z, x } = frame(p), y = new T3.Vector3(0, 1, 0);
      let c = null; const d = details.find(d => d.part === id && /lens|cell|plano|frontLens/i.test(d.key || '')) || details.find(d => d.part === id);
      if (d) { d.obj.updateWorldMatrix(true, false); c = d.obj.localToWorld(d.p.clone()); }
      if (!c) c = p.anchor.clone().setY(H);
      const near = (p.core || p.box).filter(v => v.distanceTo(c) < 0.03); if (near.length < 4) near.push(c.clone().addScalar(0.012), c.clone().addScalar(-0.012));
      return fit(near, z.clone().multiplyScalar(0.62).addScaledVector(x, 0.62).addScaledVector(y, 0.36).normalize(), 0.8);
    }
    function pose(name) {
      const T = (x, y, z) => new T3.Vector3(x, y, z), portrait = (camera.aspect || 1.6) < 1;
      const all = extent.length ? extent : [T(-0.3, 0, 0), T(0.5, 0.15, -0.3)];
      const m = name.match(/^part:(\w+)(?::(\w+))?$/); if (m) return partPose(m[1], m[2]);
      switch (name) {
        case 'overview': return fit(all, (portrait ? T(-0.7, 1.05, 0.1) : T(0.06, 0.6, 0.86)).normalize(), portrait ? 0.94 : 0.9); // portrait: the long bench axis runs up the screen
        case 'top': return fit(all, T(0, 1, 0.0008).normalize(), 0.94);
        case 'side': return fit(all, T(0, 0.14, 1).normalize(), 0.94);
        case 'component': return partPose(KEY[bench0.cfg.id] || 'm2');
        case 'rear': { const a = adjusted(); return partPose(a.includes(KEY[bench0.cfg.id]) ? KEY[bench0.cfg.id] : a[a.length - 1] || 'm2', 'rear'); }
        case 'mirrors': { const a = adjusted().filter(i => /^m\d$/.test(i)), ids = a.length ? a : ['m1', 'm2'].filter(i => parts[i]); const pts = ids.flatMap(i => parts[i].core);
          return fit(pts, a.length ? T(0.42, 0.55, -0.72).normalize() : T(0.3, 0.5, 0.82).normalize(), 0.8); }
        case 'lens': return lensPose(LENS[bench0.cfg.id]);
        case 'fiber': { const p = parts.coupler; if (!p || !stage7) return null; const c = stage7.localToWorld(new T3.Vector3(0, 0, -0.006)), d = details.find(d => d.part === 'coupler' && /lens/i.test(d.key || ''));
          const pts = [c.clone().addScalar(0.011), c.clone().addScalar(-0.011)]; if (d) { d.obj.updateWorldMatrix(true, false); pts.push(d.obj.localToWorld(d.p.clone())); }
          return fit(pts, T(0.1, 0.08, 1).normalize(), 0.7); }
        case 'instruments': return partPose(INST[bench0.cfg.id] || 'meter');
        case 'laser': return partPose('laser');
      }
      return null;
    }
    function go(name, now) {
      if (!level) return; const p = pose(name); if (!p) return; preset = name;
      if (peek !== (name === 'fiber')) { peek = name === 'fiber'; ghosts(); }
      const m = name.match(/^part:(\w+)/); focusPart = m ? m[1] : { component: KEY[bench0.cfg.id], lens: LENS[bench0.cfg.id], fiber: 'coupler', instruments: INST[bench0.cfg.id], rear: null }[name] || null;
      if (name === 'rear') { const a = adjusted(); focusPart = a.includes(KEY[bench0.cfg.id]) ? KEY[bench0.cfg.id] : a[a.length - 1]; }
      if (now || calm.matches) { controls.target.copy(p[1]); camera.position.copy(p[0]); controls.update(); fly = null; dirty = true; canvas.dispatchEvent(new CustomEvent('camera', { detail: name })); return; }
      const s = v => { const r = v.length(); return [r, Math.acos(Math.max(-1, Math.min(1, v.y / r))), Math.atan2(v.x, v.z)]; };
      const A = s(camera.position.clone().sub(controls.target)), B = s(p[0].clone().sub(p[1])); let dA = B[2] - A[2]; if (B[1] < 0.02) dA = 0 - A[2]; dA = Math.atan2(Math.sin(dA), Math.cos(dA));
      fly = { t0: performance.now(), A, B, dA, a: controls.target.clone(), b: p[1], ms: 750 }; canvas.dispatchEvent(new CustomEvent('camera', { detail: name }));
    }
    function step(now) {
      if (!fly) return;
      const x = Math.min(1, (now - fly.t0) / fly.ms), k = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, { A, B } = fly;
      const r = A[0] * (B[0] / A[0]) ** k, th = A[1] + (B[1] - A[1]) * k, ph = A[2] + fly.dA * k;
      controls.target.lerpVectors(fly.a, fly.b, k);
      camera.position.set(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)).multiplyScalar(r).add(controls.target);
      if (x >= 1) fly = null; dirty = true;
    }
    const resetView = () => go('overview', true);
    // The views this experiment offers, for the app's menu: [key, distance along the path or null].
    function views(bench) {
      const id = bench.cfg.id, v = [['overview', null], ['top', null], ['side', null], ['mirrors', 1]];
      if (KEY[id]) v.push(['component', 1]);
      if (adjusted().length) v.push(['rear', 1]);
      if (LENS[id]) v.push(['lens', 1]);
      if (id === 7) v.push(['fiber', 1]);
      v.push(['instruments', 1]); return v;
    }
    const focus = (b, name) => go(name, true); // instant: for keys and checks; the close-up list flies (layout.js)

    // ---------- Labels: names in the page, each with a thin leader line to its part ----------
    const host = canvas.parentElement, tagBox = document.createElement('div');
    tagBox.className = 'tags3d'; tagBox.setAttribute('aria-hidden', 'true'); tagBox.innerHTML = '<svg class="lines3d"></svg>'; const lines = tagBox.firstChild; if (host) host.append(tagBox);
    let tagEls = [];
    // Relabel the existing meshes without resetting the camera or moving the optics.
    function relabel(previous) {
      const labels = new Map();
      for (const [old, next] of [[previous.parts, AT.T.parts], [previous.ui3.names, AT.T.ui3.names]]) {
        for (const [k,v] of Object.entries(old)) {
          if (Array.isArray(v)) v.forEach((n,i) => labels.set(n,next[k][i]));
          else labels.set(v,next[k]);
        }
      }
      for (const p of Object.values(parts)) p.name = labels.get(p.name) || p.name;
      for (const d of details) if (d.key) d.text = AT.T.ui3.detail[d.key];
      buildLabels();
      placeLabels();
    }
    function buildLabels() {
      tagEls.forEach(t => t.el.remove()); tagEls = [];
      const add = (text, at, part, kind) => { const el = document.createElement('span'); el.className = 'tag3d ' + kind; el.textContent = text; if (part) el.dataset.part = part; tagBox.append(el); tagEls.push({ el, at, part, kind, w: 0, h: 0 }); };
      for (const p of Object.values(parts)) if (p.id !== 'card' && p.name) add(p.name, () => p.anchor, p.id, 'name');
      for (const d of details) add(d.text, () => { d.obj.updateWorldMatrix(true, false); return d.obj.localToWorld(d.p.clone()); }, d.part, 'detail');
      for (const [id, k] of Object.entries(knobs)) add(AT.T.knobs[id] || id, () => knobBody(id).localToWorld(knobBody(id).geometry.boundingBox.getCenter(new T3.Vector3())), k.part, 'screw');
      tagEls.forEach(t => { t.w = 0; });
    }
    tagBox.addEventListener('click', e => { const p = e.target.dataset && e.target.dataset.part; if (p) { select(p); } });
    function placeLabels() {
      const W = canvas.clientWidth, Hh = canvas.clientHeight, show = O.labels && level && W > 0, close = !!focusPart, out = [];
      tagBox.hidden = !show; if (!show) return;
      let svg = '';
      const busy = [], cr = canvas.getBoundingClientRect();
      for (const el of canvas.parentNode.querySelectorAll('#cams, .badges, #partChip:not([hidden]), .help3d:not(.gone)')) { const r = el.getBoundingClientRect(); if (r.width) busy.push({ x: r.left - cr.left - 4, y: r.top - cr.top - 4, w: r.width + 8, h: r.height + 8 }); }
      // Labels never sit on a screw, so a screw can always be taken.
      for (const id of Object.keys(knobs)) { const m = knobBody(id), p = screenOf(m.localToWorld(m.geometry.boundingBox.getCenter(new T3.Vector3()))); if (p[2] < 1) busy.push({ x: p[0] - cr.left - 11, y: p[1] - cr.top - 11, w: 22, h: 22 }); }
      const free = r => r.x > 2 && r.y > 2 && r.x + r.w < W - 2 && r.y + r.h < Hh - 2 && !busy.some(b => r.x < b.x + b.w + 4 && b.x < r.x + r.w + 4 && r.y < b.y + b.h + 3 && b.y < r.y + r.h + 3);
      const want = t => t.kind === 'name' ? !close || t.part === focusPart ? !close : false : close && t.part === focusPart;
      const order = tagEls.filter(want).sort((a, b) => (b.part === selectedPart) - (a.part === selectedPart) || (a.kind === 'screw') - (b.kind === 'screw'));
      for (const t of tagEls) if (!order.includes(t)) t.el.style.display = 'none';
      for (const t of order) {
        if (t.kind === 'name' && parts[t.part] && parts[t.part].hidden) { t.el.style.display = 'none'; continue; }
        const v = t.at().clone().project(camera); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { t.el.style.display = 'none'; continue; }
        t.el.style.display = ''; if (!t.w) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }
        const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * Hh; let put = null;
        for (const [dx, dy] of [[0, -30], [0, -52], [44, -36], [-44, -36], [0, 28], [70, -14], [-70, -14], [0, -76], [90, 12], [-90, 12], [0, 52]]) {
          const r = { x: x + dx - t.w / 2, y: y + dy - t.h / 2, w: t.w, h: t.h }; if (free(r)) { put = r; break; }
        }
        if (!put) { t.el.style.display = 'none'; continue; }
        busy.push(put); t.el.style.transform = `translate(${put.x.toFixed(1)}px,${put.y.toFixed(1)}px)`; t.el.classList.toggle('sel', t.part === selectedPart && t.kind === 'name');
        const ex = Math.max(put.x, Math.min(x, put.x + put.w)), ey = y < put.y ? put.y : y > put.y + put.h ? put.y + put.h : put.y + put.h / 2;
        if (Math.hypot(ex - x, ey - y) > 6) svg += `<line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.8"/>`;
        out.push(t);
      }
      lines.setAttribute('viewBox', `0 0 ${W} ${Hh}`); lines.setAttribute('width', W); lines.setAttribute('height', Hh); lines.innerHTML = svg;
    }

    // ---------- Picking: a screw turns, a part is selected ----------
    const ray = new T3.Raycaster(), ptr = new T3.Vector2();
    function screenOf(p) { const v = p.clone().project(camera), r = canvas.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height, v.z]; }
    /* What is under the pointer. A screw partly hidden behind its own mount (the rear screws seen from the
       front) is still taken when the pointer is within a finger's width of it. */
    function hitAt(e) {
      if (!level) return null;
      const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, camera);
      const h = ray.intersectObjects(pickables, false)[0], d = h ? h.object.userData : null;
      if (d && d.knob) return d;
      const tol = e.pointerType === 'touch' ? 24 : 14; let best = null;
      for (const id of Object.keys(knobs)) {
        if (d && d.part && d.part !== knobs[id].part) continue;
        const p = screenOf(knobBody(id).localToWorld(knobBody(id).geometry.boundingBox.getCenter(new T3.Vector3()))), dd = Math.hypot(p[0] - e.clientX, p[1] - e.clientY);
        if (p[2] < 1 && dd < tol && (!best || dd < best.d)) best = { d: dd, id };
      }
      if (best) return { knob: best.id, part: knobs[best.id].part };
      return d;
    }
    const knobAt = e => { const h = hitAt(e); return h && h.knob || null; };
    function select(id) {
      id = id && parts[id] && id !== 'card' ? id : null; if (selectedPart === id) return; selectedPart = id; ringPart();
      canvas.dispatchEvent(new CustomEvent('part', { detail: selectedPart })); dirty = true;
    }
    let drag = null, press = null;
    // Capture phase: these run before the orbit controls (made earlier), so a press on a screw never starts an orbit.
    canvas.addEventListener('pointerdown', e => {
      fly = null; const h = hitAt(e); press = { x: e.clientX, y: e.clientY, h };
      if (!h || !h.knob || e.button) return;
      e.stopImmediatePropagation(); e.preventDefault(); drag = { k: h.knob, x: e.clientX, id: 'drag3d' + performance.now() }; canvas.setPointerCapture(e.pointerId); select(h.part); hooks.select(h.knob);
    }, true);
    canvas.addEventListener('pointermove', e => {
      if (drag) { e.stopImmediatePropagation(); const dx = e.clientX - drag.x; drag.x = e.clientX; if (dx) hooks.turn(drag.k, dx / 400 * (e.shiftKey ? 0.1 : 1), drag.id); }
      else if (e.buttons === 0 && e.pointerType !== 'touch') { const h = hitAt(e); hoverKnob(h && h.knob || null); canvas.style.cursor = h && h.knob ? 'ew-resize' : h && h.part ? 'pointer' : 'grab'; canvas.title = h && h.knob ? hooks.name(h.knob) : h && h.part && parts[h.part] ? parts[h.part].name : ''; }
    }, true);
    const up3 = e => {
      if (drag) { e.stopImmediatePropagation(); drag = null; press = null; return; }
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) select(press.h ? press.h.part : null); press = null;
    };
    canvas.addEventListener('pointerup', up3, true); canvas.addEventListener('pointercancel', () => { drag = press = null; }, true);
    canvas.addEventListener('pointerleave', () => hoverKnob(null));
    canvas.addEventListener('wheel', () => { fly = null; }, { passive: true });

    // ---------- Drawing ----------
    const perf = { on: false, submit: [], frames: 0 };
    let sized = false; const lastCam = new Float32Array(16);
    function render() {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || !level) return false;
      const pr = renderer.getPixelRatio();
      if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) {
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true;
        beamMat.uniforms.uPx.value = 2 * Math.tan(camera.fov * PI / 360) / h;
        if (!sized || !/^part:/.test(preset)) { sized = true; go(preset, true); }
      }
      const now = performance.now(); step(now); if (!fly) controls.update(); drawScreen(now);
      camera.updateMatrixWorld(); const e = camera.matrixWorld.elements;
      if (e.some((v, i) => Math.abs(v - lastCam[i]) > 1e-7)) { lastCam.set(e); stale(); dirty = true; }
      if (!dirty && !perf.on) return false; dirty = false;
      if (reflections1()) dirty = true; // more mirrors to bring up to date: draw again next frame
      draw(); placeLabels(); return true;
    }
    function draw() {
      const t = performance.now(); if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
      renderer.render(scene, camera); const d = performance.now() - t; if (perf.on) perf.submit.push(d); perf.frames++; return d;
    }
    function snapshot(points) {
      draw(); const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { w, h, px, at: (points || []).map(p => { const v = new T3.Vector3(...p).project(camera); return [Math.round((v.x + 1) / 2 * w), Math.round((v.y + 1) / 2 * h), v.z]; }) };
    }
    function knobPoint(id) { const m = knobBody(id), p = screenOf(m.localToWorld(m.geometry.boundingBox.getCenter(new T3.Vector3()))); return [p[0], p[1]]; }
    // For the checks: the drawn mirror normals in table coordinates and the drawn screws.
    const normals = () => Object.fromEntries(Object.entries(mounts).map(([id, m]) => { m.m.pivot.updateWorldMatrix(true, false); const n = new T3.Vector3(0, 0, 1).transformDirection(m.m.pivot.matrixWorld); return [id, [n.x, -n.z, n.y]]; }));
    const screws = () => Object.fromEntries(Object.entries(knobs).map(([id, k]) => [id, { angle: k.group.rotation.z, advance: k.group.position.z * k.dir }]));
    function setOption(k, v) {
      O[k] = v;
      if (k === 'quality' && bench0) { if (level) level.userData.key = ''; framed = null; build(bench0); if (lastSt) update(bench0, lastSt, selectedKnob); }
      if (k === 'cutaway' && level) ghosts();
      if (k === 'magnify' && bench0 && lastSt) update(bench0, lastSt, selectedKnob);
      dirty = shadowDirty = true; canvas.dispatchEvent(new CustomEvent('options'));
    }
    return { hover: id => hoverKnob(id, true), relabel, build, update, render, resetView, focus, views, knobAt, knobPoint, camera, controls, snapshot, go, select, setOption, normals, screws, perf, draw, renderer, options: O,
      beamDrawn: () => beam && beam.visible ? segEnds : [], magnification: MAG, parts: () => Object.values(parts).filter(p => p.id !== 'card').map(p => ({ id: p.id, name: p.name, knobs: p.knobs.slice() })),
      partOf: id => knobs[id] ? knobs[id].part : null, get cutawayAllowed() { return !(AT.viewOpts && AT.viewOpts.beam === false); },
      stagePos: () => stage7 ? -stage7.position.z : 0, get preset() { return preset; }, get reflections() { return reflections; },
      stats: () => { const i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures }; },
      get scene() { return scene; }, get modelsReady() { return !!level; }, get drawnTo() { return drawnTo; }, get selectedPart() { return selectedPart; }, get flying() { return !!fly; }, get buildMs() { return geomMs; }, studioMs, invalidate() { dirty = true; } };
  };
})(globalThis);
