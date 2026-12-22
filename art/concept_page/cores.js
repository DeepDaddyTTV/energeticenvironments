// ---------- Gravitron Cores section ----------
// The energy storage multiblock, Mk I to Mk V: a core of energy inside turning rings, held up by lasers from stabilizers
// on the ground. The rings and frames come from the supplied Blockbench models (cores-data.js) with their colours moved to
// the tier colours and each model scaled to its tier's footprint. The rest is this project's own: the lasers are layered
// like the extractors' laser, Mk IV holds the extractor's star as it looks in game, Mk V its black hole, and the stabilizers are
// built here (with the IO ports) in the same language as the extractors' feet: stepped pads, corner caps, armoured cheeks with a round hub,
// hydraulic rods and a barrel that keeps aiming at its receiver as the core floats up and down.
import DATA from './cores-data.js';
import { gameStar } from './star.js';
import { CORE_KEY, coreBlocks, coreMiddle } from './cores-blocks.js';

// lift: how far the floating part is raised, in blocks; fit: parts resized or moved from the supplied model (Mk V's claws make
// room for a black hole 10 blocks across).
const TIERS = {
  1: { name: 'Mk I', accent: 0xffd93b, hot: 0xfffbe0, dark: 0x25262d, step: 0x4b4738, cap: 0x9a9272, pad: 1.6, lift: 0.55, view: [30, 14], note: 'a plasma core on a single stabilizer' },
  2: { name: 'Mk II', accent: 0x8fe01f, hot: 0xf2ffd8, dark: 0x23282a, step: 0x3b4c38, cap: 0x7f9c74, pad: 1.6, lift: 0.55, view: [26, 14], note: 'a denser core on three stabilizers' },
  3: { name: 'Mk III', accent: 0x35e6ff, hot: 0xd5ffff, dark: 0x22272f, step: 0x33495a, cap: 0x7ba0b2, pad: 2.3, lift: 0, view: [22, 13], note: 'a triple gimbal on five stabilizers' },
  4: { name: 'Mk IV', accent: 0xff8a22, hot: 0xfff0d9, dark: 0x24242a, step: 0x5a4a40, cap: 0xa08c7e, pad: 2.4, lift: 0, view: [20, 12], note: 'a miniature star on eleven stabilizers' },
  5: { name: 'Mk V', accent: 0xbb6aff, hot: 0xffecff, dark: 0x25222e, step: 0x493b5f, cap: 0x8c76a6, pad: 2.7, lift: 0.5, fit: { lensing_frame: { scale: 1.15 }, coupler: { y: -0.5 } }, view: [20, 15], note: 'a stabilized black hole on fifteen stabilizers' },
};
// The energy ports are blocks of their own: the player puts them anywhere from under the core to its sides, up to REACH blocks from the
// structure, and they feed the core or draw from it over a beam. The stabilizers carry a console that opens the controller.
const REACH = 15, BALL = { 1: 0.83, 2: 1.05, 3: 2.72, 4: 4.25, 5: 4.9 }, UNDER = { 1: [2.1, 32], 2: [2.7, 24], 3: [4.2, 40], 4: [5, 36], 5: [6, 36] };   // under: how far from the middle, and how many degrees off the front
const LINEUP_X = { 1: -40, 2: -30.5, 3: -16, 4: 4.5, 5: 30 };
const ARMOR = 0xb9bdca, STEEL = 0x8d93a3, IN = 0x35e0c0, OUT = 0xffa53a;

// ----- Build: how each core puts itself together, in seconds -----
// The block build is drawn in as sparks and the stabilizers rise out of the ground. Mk I to III then form low over the middle
// stabilizer, whose laser pushes them up; Mk IV and V start from the star or the black hole and form around it. The outer
// stabilizers lock on in opposite pairs. Every move ends on the model's own pose.
// blocks: when the blocks are drawn in; core: where to, in blocks up; low: how far under its place the core forms;
// parts: [names, how, from, to], where a hoop is drawn up both sides from the bottom, a belt round from the front to the back and a
// rise goes bottom to top; grow: parts that swell out of the middle; fan: hoops that form as one and spread out;
// pads: the stabilizers rise; beam: the middle laser lights; lift: the core goes up; lock: the outer lasers, first pair and
// time between pairs; spin: the rings start to turn; A: everything is on; run: how long it then runs.
// The IO ports appear last and connect as it powers on.
const PLANS = {
  1: { A: 5.4, run: 6.6, blocks: [0.4, 1.6], low: 1, pads: [1.1, 2.0], grow: [['energy_matrix', 'flux_lattice'], 1.4, 2.3], parts: [[['coupler'], 'rise', 1.9, 2.4], [['quadrant_guards'], 'hoop', 2.2, 3.2], [['internal_dynamo'], 'hoop', 2.5, 3.4], [['split_belt'], 'belt', 2.9, 3.9]], beam: 3.7, lift: [3.8, 4.9], lock: [0, 0], spin: 3.8,
    sub: 'the blocks are drawn in, the stabilizer rises, the core forms over it and its rings close around it, then the laser lights and lifts it' },
  2: { A: 6.2, run: 6.6, blocks: [0.4, 1.8], low: 0.9, pads: [1.2, 2.1], grow: [['energy_matrix', 'flux_lattice'], 1.6, 2.5], parts: [[['coupler'], 'rise', 2.0, 2.6], [['coolant_race'], 'hoop', 2.4, 3.4], [['containment_drum'], 'hoop', 2.7, 3.7], [['high_density_loop'], 'belt', 3.2, 4.3]], beam: 3.9, lift: [4.0, 5.1], lock: [5.0, 0.15], spin: 4.0,
    sub: 'the blocks are drawn in, the stabilizers rise, the core forms and its rings close around it, the middle laser lifts it and the outer two lock on' },
  3: { A: 7.6, run: 6.6, blocks: [0.5, 2.2], low: 1.9, pads: [1.5, 2.6], grow: [['energy_matrix', 'flux_lattice'], 2.0, 3.0], parts: [[['coupler'], 'rise', 2.4, 3.1], [['matrix_rotor'], 'hoop', 2.8, 3.9], [['fusion_gimbal', 'meridian_01', 'meridian_02', 'meridian_03'], 'hoop', 3.1, 4.4], [['fusion_belt'], 'belt', 3.9, 5.3]], fan: [['meridian_01', 'meridian_03'], 4.3, 5.4], beam: 4.8, lift: [4.9, 6.3], lock: [6.1, 0.25], spin: 4.9,
    sub: 'the blocks are drawn in, the stabilizers rise, the core forms, its gimbal closes over it and fans open, the middle laser lifts it and the outer four lock on in pairs' },
  4: { A: 8.4, run: 6.6, blocks: [0.5, 2.4], low: 0.7, pads: [2.1, 3.3], heart: [1.3, 2.7], parts: [[['coupler'], 'rise', 3.0, 3.8], [['solar_cradle', 'sun_arc_01', 'sun_arc_02', 'sun_arc_03'], 'hoop', 3.5, 5.0], [['stellar_band'], 'belt', 4.6, 6.3]], fan: [['sun_arc_01', 'sun_arc_03'], 4.9, 6.1], beam: 5.4, lift: [5.5, 6.9], lock: [6.6, 0.2], spin: 5.5,
    sub: 'the blocks are drawn into a spark that ignites into the star, the cradle closes over it and fans open, the band runs around it, and the stabilizers lift it and lock on in pairs' },
  5: { A: 10.4, run: 9, blocks: [0.5, 3.0], low: 0.7, pads: [2.7, 4.1], heart: [1.2, 2.3], disc: [2.0, 3.6, 4.6], parts: [[['coupler'], 'rise', 4.0, 4.9], [['lensing_frame', 'frame_01', 'frame_02', 'frame_03'], 'hoop', 4.6, 6.1], [['nadir_ring'], 'belt', 5.8, 7.2], [['zenith_ring'], 'belt', 6.1, 7.5], [['outer_orbit'], 'belt', 6.0, 8.0]], fan: [['frame_01', 'frame_03'], 6.0, 7.2], beam: 6.7, lift: [6.8, 8.3], lock: [8.0, 0.2], spin: 6.8,
    sub: 'the blocks are drawn into a black hole, its disk swells and settles, the claws close over it and fan open, the rings run around it, and the stabilizers lift it and lock on in pairs' },
};
const span = (s, a, b) => Math.min(1, Math.max(0, (s - a) / (b - a))), inOut = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3;
const back = k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;      // runs a little past the end, then settles

const CYCLE = 6, STEADY = 0.74, PULSE = 3;      // seconds: the models' loop; the beam's width between pulses; time between pulses

export function coresSection(ctx) {
  const { THREE, $, stage, guide, scene, camera, controls, label, accent, blackHole, glowTexture, solar, buildBlueprint, blockStage, buildPad } = ctx;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), deg = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
  const params = new URLSearchParams(location.search), fixedBuild = params.has('cbt') ? +params.get('cbt') : null, UP = V(0, 1, 0);
  let active = false, mode = 1, view = 'model', cores = [], time = 0, pulsing = $('#pulse').getAttribute('aria-pressed') === 'true';

  // ----- the supplied models -----
  const texture = src => { const t = new THREE.TextureLoader().load('data:image/png;base64,' + src); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
  const CORNERS = [   // north, south, east, west, up, down: top left, top right, bottom right, bottom left, seen from outside
    [[1, 1, 0], [0, 1, 0], [0, 0, 0], [1, 0, 0]], [[0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1]], [[1, 1, 1], [1, 1, 0], [1, 0, 0], [1, 0, 1]],
    [[0, 1, 0], [0, 1, 1], [0, 0, 1], [0, 0, 0]], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]],
  ];
  function quads(list, uvOf) {        // list: { f, t, m, faces } boxes from f to t, moved by matrix m; faces: one tile per side, -1 for none
    const pos = [], uv = [], idx = [], p = V(0, 0, 0);
    for (const { f, t, m, faces } of list) faces.forEach((tile, s) => {
      if (tile === -1) return;
      const n = pos.length / 3, [u0, v0, u1, v1] = uvOf(tile);
      CORNERS[s].forEach((c, i) => { p.set(c[0] ? t[0] : f[0], c[1] ? t[1] : f[1], c[2] ? t[2] : f[2]); if (m) p.applyMatrix4(m); pos.push(p.x, p.y, p.z); uv.push(i === 1 || i === 2 ? u1 : u0, 1 - (i > 1 ? v1 : v0)); });
      idx.push(n, n + 3, n + 2, n, n + 2, n + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
  }
  const zyx = r => new THREE.Euler(deg(r[0]), deg(r[1]), deg(r[2]), 'ZYX');
  function buildModel(C, D) {
    const map = texture(D.tex), glow = texture(D.glow), k = D.size / 2 / D.w;
    const surface = { map, metalness: 0.08, roughness: 0.78, emissive: 0xffffff };
    const mat = new THREE.MeshStandardMaterial({ ...surface, emissiveMap: glow, emissiveIntensity: 0.8 });
    const plasma = new THREE.MeshStandardMaterial({ ...surface, emissiveMap: map, emissiveIntensity: 0.75 });
    const root = new THREE.Group(); root.scale.setScalar(k); root.position.y = C.T.lift;
    const byName = {}, moving = []; C.parts = {};
    for (const n of D.nodes) {
      const parent = D.nodes.find(q => q.n === n.p), g = new THREE.Group(), o = n.o, po = parent?.o ?? [0, 0, 0];
      g.position.set(o[0] - po[0], o[1] - po[1], o[2] - po[2]); g.rotation.copy(zyx(n.r)); const fit = C.T.fit?.[n.n]; if (fit) { g.scale.setScalar(fit.scale ?? 1); g.position.y += (fit.y ?? 0) / k; } (byName[n.p] ?? root).add(g); byName[n.n] = g;
      if (n.c.length) {
        const list = n.c.map(c => {
          const pv = V(c[6], c[7], c[8]), m = new THREE.Matrix4().makeTranslation(pv.x - o[0], pv.y - o[1], pv.z - o[2]).multiply(new THREE.Matrix4().makeRotationFromEuler(zyx(c.slice(9, 12)))).multiply(new THREE.Matrix4().makeTranslation(-pv.x, -pv.y, -pv.z));
          return { f: c.slice(0, 3), t: c.slice(3, 6), m, faces: c.slice(12) };
        });
        g.add(C.parts[n.n] = new THREE.Mesh(quads(list, t => D.tiles[t].map(q => q / 256)), /energy_matrix|flux_lattice/.test(n.n) ? plasma : mat));
      }
      if (n.a) moving.push({ g, a: n.a, p: g.position.clone(), r: g.rotation.clone() });
    }
    C.model = root; C.k = k; C.nodes = byName; C.holder.add(root);
    C.play = t => {
      for (const { g, a, p, r } of moving) {
        const at = v => { const x = (t % CYCLE) / CYCLE * (v.length - 1), i = Math.floor(x), f = x - i, u = v[i], w = v[Math.min(i + 1, v.length - 1)]; return u.map((q, j) => q + (w[j] - q) * f); };
        if (a.rotation) { const q = at(a.rotation); g.rotation.set(r.x - deg(q[0]), r.y - deg(q[1]), r.z + deg(q[2]), 'ZYX'); }
        if (a.position) { const q = at(a.position); g.position.set(p.x - q[0], p.y + q[1], p.z + q[2]); }
        if (a.scale) g.scale.fromArray(at(a.scale));
      }
    };
    // where each laser arrives: the middle of the receiver's lens, on the floating part
    const co = D.nodes.find(n => n.n === 'coupler').o;
    C.receivers = D.lens.map(l => { const o = new THREE.Object3D(); o.position.set(l.c[0] - co[0], l.c[1] - co[1] - l.s[1] / 2, l.c[2] - co[2]); byName.coupler.add(o); return o; });
  }

  // ----- Mk I to III's energy: a true sphere inside the grid, in place of the model's blocky one -----
  // The surface is a slow plasma in the tier colour, drawn in pixels like the other machines, with bright veins and a hot rim.
  function ballFor(C) {
    const u = { uT: { value: 0 }, uPower: { value: 1 }, uHue: { value: new THREE.Color(C.T.accent) }, uHot: { value: new THREE.Color(C.T.hot) } };
    const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL[C.tier] / C.k, 72, 48), new THREE.ShaderMaterial({ uniforms: u,
      vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP=normalize(position); vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }',
      fragmentShader: `uniform float uT, uPower; uniform vec3 uHue, uHot; varying vec3 vP, vN, vV;
        float hash(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
        float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){
          vec3 p=(floor(normalize(vP)*${(BALL[C.tier] * 16).toFixed(1)})+0.5)/${(BALL[C.tier] * 16).toFixed(1)}+40.0;       // sixteen pixels to a block
          float a=noise(p*3.0+vec3(0.0,uT*0.35,0.0)), b=noise(p*6.5+vec3(uT*0.5,0.0,a*2.0)), c=noise(p*4.0+vec3(a*2.5,-uT*0.3,b));
          float body=a*0.55+b*0.3+c*0.15, vein=pow(1.0-abs(c*2.0-1.0),9.0);
          float rim=pow(1.0-max(dot(normalize(vN),normalize(vV)),0.0),2.2);
          vec3 col=uHue*uHue*0.10+uHue*smoothstep(0.25,0.8,body)*0.62;
          col=mix(col,uHot,clamp(vein*0.32+rim*0.35,0.0,0.6));
          gl_FragColor=vec4(col*uPower,1.0);
        }` }));
    C.parts.energy_matrix.visible = false; C.nodes.energy_matrix.add(ball);
    C.ticks.push(P => { u.uT.value = time; u.uPower.value = (C.ballPower ?? 1) * (0.95 + 0.25 * P); });
  }
  // ----- Mk IV's star: the one the Quantum Extractor Mk IV has in game (star.js) -----
  function starFor(C) {
    const holder = new THREE.Group(), star = gameStar(THREE, 4.3, C.T.accent, 2.5), light = new THREE.PointLight(0xff9233, 160, 26, 2);
    holder.scale.setScalar(1 / C.k); holder.add(star.group); C.nodes.levitation.add(holder, light);
    C.heart = holder;
    C.ticks.push(P => { star.tick(time, 0.4 + 0.6 * P, P, camera); light.intensity = (140 + 90 * P) * (C.born ?? 1); });
  }
  // ----- Mk V's black hole, the extractors' own; the claws start 5.3 blocks out and the outer ring 10.2, so it fills the space between -----
  function holeFor(C) {
    const inst = { A: accent(C.T.accent), turn: { value: 0 } };
    const hole = blackHole(inst, { y: 0, r: 5, disc: 9.9, tilt: 0.1, hot: C.T.hot }), holder = new THREE.Group();
    holder.scale.setScalar(1 / C.k); holder.add(hole.core); C.nodes.levitation.add(holder);
    C.heart = holder; C.disc = hole.tilt;
    C.ticks.push((P, dt) => hole.tick({ charge: 0.4 + 0.5 * P }, time, dt));
  }

  // ----- stabilizers -----
  // Every face is painted at its real size, 16 pixels to a block, into one sheet per tier, so the pads share the
  // extractors' texel size: bevelled plates with seams, rivets, round hubs, light strips the port arrows and the consoles.
  function painter(T) {
    const S = 1024, make = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d'); };
    const a = make(), e = make(); e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
    const css = (hex, k = 1, w = 0) => { const c = new THREE.Color(hex); const f = v => Math.round(clamp((v + (1 - v) * w) * k, 0, 1) * 255); const s = c.getRGB({}, THREE.SRGBColorSpace); return `rgb(${f(s.r)},${f(s.g)},${f(s.b)})`; };
    const seen = new Map(); let x = 1, y = 1, row = 0, seed = 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const lit = (hex, X, Y, w, h, k = 1) => { a.fillStyle = css(hex, 0.9); a.fillRect(X, Y, w, h); e.fillStyle = css(hex, k); e.fillRect(X, Y, w, h); };
    return {
      tile(style, bw, bh) {
        const port = ['in', 'out', 'screen'].includes(style), px16 = port ? 32 : 16;      // the port arrows are painted finer so they read
        const w = Math.max(1, Math.round(bw * px16)), h = Math.max(1, Math.round(bh * px16)), key = `${style}:${w}:${h}`;
        if (seen.has(key)) return seen.get(key);
        if (x + w + 1 > S) { x = 1; y += row + 1; row = 0; }
        const X = x, Y = y; x += w + 1; row = Math.max(row, h);
        const base = { dark: T.dark, step: T.step, cap: T.cap, armor: ARMOR, steel: STEEL, hub: T.step, in: T.dark, out: T.dark, screen: 0x0b1120, lit: T.accent, hot: T.hot, inLit: IN, outLit: OUT }[style];
        if (/^(lit|hot|inLit|outLit)$/.test(style)) lit(base, X, Y, w, h, style === 'hot' ? 1 : 0.95);
        else {
          for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { a.fillStyle = css(base, 0.93 + 0.14 * rnd()); a.fillRect(X + i, Y + j, 1, 1); }
          if (style === 'steel') for (let i = 0; i < w; i++) { a.fillStyle = `rgba(${i < w / 2 ? '255,255,255' : '0,0,0'},${0.35 * Math.abs(i + 0.5 - w / 2) / w})`; a.fillRect(X + i, Y, 1, h); }
          else if (w > 2 && h > 2 && !port) {
            const nx = Math.max(1, Math.round(w / 18)), ny = Math.max(1, Math.round(h / 18));       // plates about a block wide
            for (let p = 0; p < nx; p++) for (let q = 0; q < ny; q++) {
              const px = X + Math.round(p * w / nx), py = Y + Math.round(q * h / ny), pw = X + Math.round((p + 1) * w / nx) - px, ph = Y + Math.round((q + 1) * h / ny) - py;
              a.fillStyle = 'rgba(255,255,255,.16)'; a.fillRect(px, py, pw, 1); a.fillRect(px, py, 1, ph);
              a.fillStyle = 'rgba(0,0,0,.36)'; a.fillRect(px, py + ph - 1, pw, 1); a.fillRect(px + pw - 1, py, 1, ph);
              if (pw > 7 && ph > 5) for (const [i, j] of [[2, 2], [pw - 3, 2], [2, ph - 3], [pw - 3, ph - 3]]) { a.fillStyle = style === 'armor' ? 'rgba(40,44,56,.55)' : 'rgba(255,255,255,.34)'; a.fillRect(px + i, py + j, 1, 1); }
            }
          }
          if (style === 'hub') {                                  // a round joint: rim, well, turning cap, lit pin
            const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2;
            for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
              const r = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / R;
              if (r < 0.26) lit(T.accent, X + i, Y + j, 1, 1); else if (r < 0.98) { a.fillStyle = css(r < 0.5 ? T.cap : r < 0.68 ? T.dark : T.cap, r < 0.5 ? 1.15 : r < 0.68 ? 0.7 : 0.9); a.fillRect(X + i, Y + j, 1, 1); }
            }
          }
          if (style === 'screen') {                               // the console: a frame, a title bar, a round core and rows of read-outs
            a.fillStyle = css(T.cap, 0.8); for (const q of [[0, 0, w, 1], [0, h - 1, w, 1], [0, 0, 1, h], [w - 1, 0, 1, h]]) a.fillRect(X + q[0], Y + q[1], q[2], q[3]);
            lit(T.accent, X + 2, Y + 2, w - 4, 1, 0.8); const cy = h / 2 + 1, cx = h / 2 + 0.5, R = h / 2 - 3.5;
            for (let i = 0; i < h; i++) for (let j = 3; j < h - 1; j++) { const r = Math.hypot(i + 0.5 - cx, j + 0.5 - cy); if (r < R * 0.45) lit(T.hot, X + i, Y + j, 1, 1, 0.9); else if (r < R && r > R - 1.2) lit(T.accent, X + i, Y + j, 1, 1, 0.8); }
            for (let j = 5, n = 0; j < h - 2; j += 2, n++) lit(n % 3 === 2 ? OUT : n % 3 === 1 ? IN : T.accent, X + h + 1, Y + j, Math.max(2, Math.round((w - h - 4) * [0.9, 0.55, 0.7, 0.4, 0.8][n % 5])), 1, 0.7);
          } else if (port) {                                      // the energy ports: a framed arrow, up into the core or down out of it
            const c = style === 'in' ? IN : OUT, odd = w % 2, m = Math.floor(w / 2), top = Math.round(h * 0.18), len = h - 2 * top, head = Math.ceil(len * 0.55), stem = Math.max(1, Math.round(w * 0.1));
            a.fillStyle = css(T.cap, 0.8); for (const q of [[0, 0, w, 1], [0, h - 1, w, 1], [0, 0, 1, h], [w - 1, 0, 1, h]]) a.fillRect(X + q[0], Y + q[1], q[2], q[3]);
            for (let j = 0; j < len; j++) { const from = style === 'in' ? j : len - 1 - j, half = from < head ? from + 1 : stem; lit(c, X + m - half, Y + top + j, half * 2 + odd, 1); }
          }
        }
        const r = [X / S, Y / S, (X + w) / S, (Y + h) / S]; seen.set(key, r); return r;
      },
      material() {
        const t = c => { const m = new THREE.CanvasTexture(c.canvas); m.colorSpace = THREE.SRGBColorSpace; m.magFilter = m.minFilter = THREE.NearestFilter; m.generateMipmaps = false; return m; };
        return new THREE.MeshStandardMaterial({ map: t(a), emissiveMap: t(e), emissive: 0xffffff, emissiveIntensity: 0.9, metalness: 0.12, roughness: 0.72 });
      },
    };
  }
  const HUB_Y = 1.12, MUZZLE = 0.86;      // for a pad 2.4 blocks wide: the height of the joint, and the lens above it along the barrel
  function padParts(T) {
    const paint = painter(T), size = T.pad / 2.4, base = [], barrel = []; let u = size;
    // a box by its size and centre; `style` for every side, or by side: north, south, east, west, up, down
    const box = (to, w, h, d, x, y, z, style, turn) => {
      const s = Array.isArray(style) ? style : Array(6).fill(style), dims = [[w, h], [w, h], [d, h], [d, h], [w, d], [w, d]];
      to.push({ f: [-w / 2 * u, -h / 2 * u, -d / 2 * u], t: [w / 2 * u, h / 2 * u, d / 2 * u], faces: s.map((q, i) => q ? paint.tile(q, dims[i][0] * u, dims[i][1] * u) : -1),
        m: new THREE.Matrix4().makeTranslation(x * u, y * u, z * u).multiply(turn ?? new THREE.Matrix4()) });
    };
    const spin = (axis, a) => new THREE.Matrix4().makeRotationAxis(axis, a), X = V(1, 0, 0);
    // the foot: a dark skirt, a tinted plate with light corner caps and light strips, two darker steps
    box(base, 2.4, 0.2, 2.4, 0, 0.1, 0, 'dark');
    // the underside, seen when it hangs above the core or stands sideways: a plate with a lit socket
    box(base, 1.8, 0.03, 1.8, 0, -0.01, 0, 'step'); box(base, 0.9, 0.03, 0.9, 0, -0.03, 0, 'cap'); box(base, 0.5, 0.03, 0.5, 0, -0.045, 0, 'lit');
    for (const q of [-1, 1]) { box(base, 0.9, 0.03, 0.08, 0, -0.03, q * 0.7, 'lit'); box(base, 0.08, 0.03, 0.9, q * 0.7, -0.03, 0, 'lit'); }
    box(base, 2.22, 0.3, 2.22, 0, 0.33, 0, 'step');
    for (const x of [-1, 1]) for (const z of [-1, 1]) { box(base, 0.36, 0.42, 0.36, x * 0.99, 0.32, z * 0.99, 'cap'); box(base, 0.18, 0.06, 0.18, x * 0.99, 0.555, z * 0.99, 'lit'); }
    for (const s of [-1, 1]) { box(base, 0.96, 0.1, 0.06, 0, 0.35, s * 1.11, 'lit'); box(base, 0.06, 0.1, 0.96, s * 1.11, 0.35, 0, 'lit'); }
    box(base, 1.78, 0.2, 1.78, 0, 0.57, 0, 'dark');
    box(base, 1.5, 0.16, 1.36, 0, 0.74, 0, 'dark');
    // the yoke: two armoured cheeks on tinted shoes, each with a round hub on the outside
    for (const s of [-1, 1]) {
      box(base, 0.3, 0.3, 0.92, s * 0.62, 0.86, 0, 'step');
      box(base, 0.22, 0.66, 0.66, s * 0.62, 1.2, 0, 'armor');
      box(base, 0.24, 0.12, 0.42, s * 0.62, 1.53, 0, 'cap');
      const hub = [null, null, s > 0 ? 'hub' : 'cap', s < 0 ? 'hub' : 'cap', 'cap', 'cap'].map(q => q ?? 'cap');
      box(base, 0.12, 0.46, 0.46, s * 0.765, HUB_Y, 0, hub); box(base, 0.1, 0.46, 0.46, s * 0.765, HUB_Y, 0, 'cap', spin(X, Math.PI / 4));
      box(base, 0.03, 0.3, 0.08, s * 0.74, 1.4, 0, 'lit');
      // hydraulic rods from the foot to the yoke, front and back
      for (const z of [-1, 1]) { box(base, 0.17, 0.26, 0.17, s * 0.62, 0.9, z * 0.56, 'dark'); box(base, 0.1, 0.4, 0.1, s * 0.62, 1.18, z * 0.52, 'steel', spin(X, z * -0.3)); }
    }
    // the console on the outer side: using it opens the controller in the middle of the core
    box(base, 1.3, 0.6, 0.34, 0, 0.78, 0.86, 'step'); box(base, 1.14, 0.5, 0.1, 0, 0.78, 1.05, ['dark', 'screen', 'cap', 'cap', 'cap', 'cap']);
    // the barrel, along +Y from the joint: housing, armour with a light slot, collar, round neck, muzzle, claws and lens
    box(barrel, 0.8, 0.72, 0.74, 0, 0.02, 0, 'dark');
    box(barrel, 0.62, 0.12, 0.62, 0, -0.38, 0, 'step');
    for (const s of [-1, 1]) { box(barrel, 0.56, 0.52, 0.1, 0, 0.04, s * 0.4, 'armor'); box(barrel, 0.14, 0.36, 0.05, 0, 0.04, s * 0.455, 'lit'); }
    box(barrel, 0.9, 0.12, 0.9, 0, 0.36, 0, 'cap');
    for (const a of [0, Math.PI / 4]) {
      box(barrel, 0.6, 0.24, 0.6, 0, 0.53, 0, 'dark', spin(UP, a)); box(barrel, 0.62, 0.05, 0.62, 0, 0.52, 0, 'lit', spin(UP, a));
      box(barrel, 0.72, 0.13, 0.72, 0, 0.7, 0, 'step', spin(UP, a)); box(barrel, 0.44, 0.06, 0.44, 0, 0.79, 0, 'hot', spin(UP, a));
    }
    for (const a of [0, 1, 2, 3]) {
      const t = spin(UP, a * Math.PI / 2), at = V(0, 0, 0.44).applyMatrix4(t);
      box(barrel, 0.24, 0.5, 0.16, at.x, 0.66, at.z, 'armor', t); const tip = V(0, 0, 0.38).applyMatrix4(t); box(barrel, 0.16, 0.12, 0.14, tip.x, 0.95, tip.z, 'cap', t);
    }
    // the IO ports, one block wide and two tall on every tier: an arrow on each side, a neck, four claws and a floating crystal
    u = 1;
    const ports = ['in', 'out'].map(style => {
      const to = [], gem = [], glow = style + 'Lit';
      box(to, 1, 0.16, 1, 0, 0.08, 0, 'dark'); box(to, 0.9, 0.14, 0.9, 0, 0.23, 0, 'step');
      for (const x of [-1, 1]) for (const z of [-1, 1]) { box(to, 0.2, 0.26, 0.2, x * 0.4, 0.17, z * 0.4, 'cap'); box(to, 0.1, 0.04, 0.1, x * 0.4, 0.32, z * 0.4, glow); }
      box(to, 0.66, 0.66, 0.66, 0, 0.62, 0, 'step');
      for (const n of [0, 1, 2, 3]) {
        const t = spin(UP, n * Math.PI / 2), at = V(0, 0, 0.35).applyMatrix4(t); box(to, 0.54, 0.54, 0.06, at.x, 0.62, at.z, ['dark', style, 'cap', 'cap', 'cap', 'cap'], t);
        const c = V(0, 0, 0.3).applyMatrix4(t); box(to, 0.2, 0.6, 0.12, c.x, 1.38, c.z, 'armor', t); const tip = V(0, 0, 0.26).applyMatrix4(t); box(to, 0.14, 0.12, 0.12, tip.x, 1.72, tip.z, 'cap', t);
      }
      box(to, 0.82, 0.12, 0.82, 0, 1.0, 0, 'cap'); box(to, 0.44, 0.18, 0.44, 0, 1.14, 0, 'dark'); box(to, 0.48, 0.05, 0.48, 0, 1.16, 0, glow);
      box(gem, 0.26, 0.26, 0.26, 0, 0, 0, glow, spin(X, Math.PI / 4)); return { geo: quads(to, r => r), gem: quads(gem, r => r) };
    });
    const uv = r => r;
    return { base: quads(base, uv), barrel: quads(barrel, uv), mat: paint.material(), u: size, ports };
  }
  // the outer pads stand on one circle, as wide as the model asks for but inside the footprint
  function padSpots(D, T) {
    const half = D.size / 2, w = T.pad / 2, k = D.size / 2 / D.w; let reach = Infinity;
    for (const p of D.pads.slice(1)) { const s = Math.abs(Math.sin(deg(p.yaw))), c = Math.abs(Math.cos(deg(p.yaw))); reach = Math.min(reach, Math.hypot(p.at[0], p.at[2]) * k * 1.12, (half - w * (s + c)) / Math.max(s, c)); }
    return D.pads.map((p, i) => { const a = deg(p.yaw); return { a, x: i ? Math.sin(a) * reach : 0, z: i ? Math.cos(a) * reach : 0 }; });
  }
  // Stands a piece at its spot. The spot is the middle of its underside when it is upright; a piece that is turned keeps its middle in place.
  const c0 = V(0, 0, 0), c1 = V(0, 0, 0), q0 = new THREE.Quaternion();
  function glide(it, tall, dt) {
    const k = dt === null ? 1 : 1 - Math.exp(-dt * 7), at = it.shown ??= V(0, 0, 0); if (dt === null) { at.copy(it.spot); it.g.quaternion.copy(it.face); }
    at.lerp(it.spot, k); it.g.quaternion.slerp(it.face, k);
    c0.set(it.back ? -at.x : at.x, at.y + tall / 2, it.back ? -at.z : at.z); it.g.position.copy(c0).sub(c1.set(0, tall / 2, 0).applyQuaternion(it.g.quaternion));
  }
  // How a piece faces: upright on the ground or while the core is well above it, otherwise its foot points away from the core along
  // the nearest of the six block directions, so it can hang above the core or sit sideways beside it.
  function facing(C, it, tall, level) {
    const s = it.back ? -1 : 1, d = V(0, C.middle, 0).sub(c0.copy(it.spot).setY(it.spot.y + tall / 2)).normalize(), up = V(0, 1, 0), out = V(-d.x, 0, -d.z);
    if (it.spot.y > 0.01 && d.y < level) {
      if (Math.abs(d.y) >= Math.max(Math.abs(d.x), Math.abs(d.z))) up.set(0, Math.sign(d.y), 0);
      else { if (Math.abs(d.x) > Math.abs(d.z)) up.set(Math.sign(d.x), 0, 0); else up.set(0, 0, Math.sign(d.z)); out.set(0, -1, 0); }
    }
    if (out.lengthSq() < 1e-4) out.set(0, 0, 1); out.normalize(); up.x *= s; up.z *= s; out.x *= s; out.z *= s;
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(c1.crossVectors(up, out).normalize(), up, out));
  }
  function stabilizers(C, D) {
    const kit = padParts(C.T), { base, barrel, mat, u } = kit;
    C.pads = padSpots(D, C.T).map(({ a, x, z }, i) => {
      const g = new THREE.Group(); g.rotation.y = a; g.position.set(x, 0, z);
      const b = new THREE.Mesh(barrel, mat), foot = new THREE.Mesh(base, mat); b.position.y = HUB_Y * u; g.add(foot, b); C.holder.add(g);
      const tip = new THREE.Object3D(); tip.position.y = MUZZLE * u; b.add(tip);
      // on: its laser; aim: turned to its target; out: barrel run out; spot: where it stands, seen from the front; off: what is left of the
      // beam's way from its old target to its new one
      const spot = V(-x, 0, -z); return { key: 'pad' + i, back: true, face: q0.clone(), g, b, foot, tip, yaw: a, home: spot, spot: spot.clone(), off: V(0, 0, 0), on: 1, aim: 1, out: 1 };
    });
    // one that was moved glides to its new spot and turns to face the core
    C.ticks.push((P, dt) => { for (const pad of C.pads) glide(pad, C.T.pad * 0.95, dt); C.root.updateMatrixWorld(true); });
    ioPorts(C, D, kit); settle(C, true); lasers(C, u);
  }

  // ----- where the stabilizers and IO ports stand -----
  // Autobuild always uses the same layout: the stabilizers where the model has them, the ports on the ground either side. In the model
  // view any of them can be picked up and put down again anywhere up to REACH blocks from the structure: under it, beside it or above
  // it, in any mix. Spots are [x, y, z] in blocks from the middle of the footprint, seen from the front.
  let place = 'ground', moved = {}, layout = null, picked = null;      // moved: tier -> { io0, io1, pad0, ... }: spots the viewer chose; picked: { tier, key }; layout: the example on show, if it was not changed since
  const PLACES = { under: 'Under', ground: 'Ground', sides: 'Sides', above: 'Above', mixed: 'Mixed', range: '15 out' };
  const tallOf = tier => Math.ceil(height(tier)), middleOf = tier => Math.round(DATA[tier - 1].nodes.find(n => n.n === 'levitation').o[1] * DATA[tier - 1].size / 2 / DATA[tier - 1].w + TIERS[tier].lift) - 1;
  function ioSpots(tier) {
    const h = DATA[tier - 1].size / 2, [r, a] = UNDER[tier], mid = middleOf(tier), own = view === 'model' ? moved[tier] : null;
    return { under: [-1, 1].map(s => [s * r * Math.sin(deg(a)), 0, r * Math.cos(deg(a))]), ground: [-1, 1].map(s => [s * (h + 2), 0, h * 0.4]),
      sides: [[-h - 3, Math.round(mid * 0.55), 1], [h + 3, mid, 1]], above: [-1, 1].map(s => [s * h * 0.6, tallOf(tier) + 4, 0]),
      mixed: [[-r * Math.sin(deg(a)), 0, r * Math.cos(deg(a))], [h * 0.8, tallOf(tier) + 5, 0]], range: [[-h - REACH, 0, 0], [h + REACH, 0, 0]] }[view === 'model' ? place : 'ground'].map((p, i) => own?.['io' + i] ?? p);
  }
  // sends every stabilizer and port of a core to its spot
  function settle(C, now) {
    ioSpots(C.tier).forEach((p, i) => C.io[i].spot.set(...p));
    C.middle = middleOf(C.tier) + 1;
    for (const pad of C.pads) {
      const p = view === 'model' && moved[C.tier]?.[pad.key]; if (p) pad.spot.set(...p); else pad.spot.copy(pad.home);
      if (p) pad.face.copy(facing(C, pad, C.T.pad * 0.95, 0.45)); else pad.face.setFromAxisAngle(UP, pad.yaw);
      if (now) glide(pad, C.T.pad * 0.95, null);
    }
    for (const io of C.io) { io.face.copy(facing(C, io, IO_TALL, -0.2)); if (io.spot.y < 0.01) io.face.identity(); if (now) glide(io, IO_TALL, null); }
    C.root.updateMatrixWorld(true); assign(C);
  }
  function ioPorts(C, D, kit) {
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, unit = new THREE.BoxGeometry(), MOTES = 9, thin = C.tier < 3 ? 0.6 : 1;
    const a = V(0, 0, 0), b = V(0, 0, 0), d = V(0, 0, 0), p = V(0, 0, 0), s = V(0, 0, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
    C.io = ioSpots(C.tier).map((spot, i) => {
      const g = new THREE.Group(), body = new THREE.Mesh(kit.ports[i].geo, kit.mat), gem = new THREE.Mesh(kit.ports[i].gem, kit.mat);
      gem.position.y = 1.5; g.add(body, gem); g.position.set(...spot); C.root.add(g);
      const color = new THREE.Color(i ? OUT : IN), layers = [[0.07, 1], [0.18, 0.4], [0.36, 0.12]].map(([w, opacity]) => { const o = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color, opacity, ...add })); o.frustumCulled = false; C.root.add(o); return { o, w }; });
      const motes = new THREE.InstancedMesh(unit, new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color(0xffffff), 0.45), ...add }), MOTES); motes.frustumCulled = false; C.root.add(motes);
      const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, ...add })); C.root.add(flare);
      return { g, body, gem, layers, motes, flare, spot: V(...spot), face: q0.clone(), on: 1 };
    });
    C.ticks.push((P, dt) => C.io.forEach((io, i) => {
      glide(io, IO_TALL, dt);
      io.gem.rotation.y = time * 1.6; io.gem.position.y = 1.5 + 0.04 * Math.sin(time * 2.4 + i);
      io.g.updateMatrixWorld(true); C.root.worldToLocal(io.gem.getWorldPosition(a)); C.root.worldToLocal(C.nodes.levitation.getWorldPosition(b)); d.copy(b).sub(a);
      const len = Math.max(0.01, (d.length() - BALL[C.tier]) * io.on); q.setFromUnitVectors(UP, d.normalize()); p.copy(a).addScaledVector(d, len / 2);
      const show = io.on > 0.001; io.motes.visible = io.flare.visible = show;
      for (const L of io.layers) { L.o.visible = show; L.o.position.copy(p); L.o.quaternion.copy(q); L.o.scale.set(L.w * thin, len, L.w * thin); }
      // specks run along the beam: into the core from the input, out of it to the output
      for (let j = 0; j < MOTES; j++) { const f = (time * 6 / Math.max(len, 6) + j / MOTES) % 1, k = i ? 1 - f : f; p.copy(a).addScaledVector(d, k * len); io.motes.setMatrixAt(j, m.compose(p, q, s.set(0.2, 0.42, 0.2).multiplyScalar(thin * Math.min(1, k * 12, (1 - k) * 12) + 1e-4))); }
      io.motes.instanceMatrix.needsUpdate = true;
      io.flare.position.copy(a); io.flare.scale.setScalar(1.5); io.flare.material.opacity = 0.6 * io.on;
    }));
  }
  // the edge of the area a port may stand in: REACH blocks from the footprint, so its corners are round
  function rangeLine(s) {
    const pts = []; for (let i = 0; i < 96; i++) { const a = (i + 0.5) / 96 * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); pts.push(V(Math.sign(x) * s / 2 + x * REACH, 0.05, Math.sign(z) * s / 2 + z * REACH)); }
    guide.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: IN, transparent: true, opacity: 0.45 })));
    // and how high it goes: the same distance over the top of the structure
    const H = tallOf(mode), side = s / 2 + REACH, arch = []; arch.push(V(-side, 0.05, 0)); for (let i = 0; i <= 48; i++) { const a = Math.PI - i / 48 * Math.PI; arch.push(V(Math.cos(a) * REACH + (i < 24 ? -s / 2 : s / 2), H + Math.sin(a) * REACH, 0)); if (i === 24) arch.push(V(-s / 2, H + REACH, 0), V(s / 2, H + REACH, 0)); } arch.push(V(side, 0.05, 0));
    for (const turn of [0, Math.PI / 2]) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arch), new THREE.LineBasicMaterial({ color: IN, transparent: true, opacity: 0.16 })); l.rotation.y = turn; guide.add(l); }
    tag(`Range · ${REACH} blocks`, 0, 0.8, -s / 2 - REACH, 0.7 + s / 30);
  }
  const IO_TALL = 1.9, things = C => [...C.io.map((io, i) => ({ key: 'io' + i, g: io.g, shown: io.shown, at: io.spot, w: 1, tall: IO_TALL })), ...C.pads.map(pad => ({ key: pad.key, g: pad.g, shown: pad.shown, at: pad.spot, w: C.T.pad, tall: 0.95 * C.T.pad }))];
  const isPicked = () => { const C = picked && view === 'model' && cores.find(q => q.tier === picked.tier); return C ? { C, it: things(C).find(q => q.key === picked.key) } : null; };
  // The nearest spot that is allowed at height y: inside the range, and over the footprint either under the core or above it.
  function hold(C, it, x, y, z) {
    const h = DATA[C.tier - 1].size / 2, top = tallOf(C.tier), side = REACH * REACH - Math.max(0, y - top) ** 2, reach = Math.sqrt(Math.max(0, side));
    const nx = clamp(x, -h, h), nz = clamp(z, -h, h), far = Math.hypot(x - nx, z - nz);
    if (far > reach) { x = nx + (x - nx) * reach / far; z = nz + (z - nz) * reach / far; }
    x = Math.trunc(x * 2) / 2; z = Math.trunc(z * 2) / 2;
    const w = it.w / 2, over = Math.abs(x) < h + w && Math.abs(z) < h + w, under = Math.max(0, Math.floor(C.low - it.tall - 0.2));
    if (over && y > under && y < top) y = y < C.middle ? under : top;
    return [x, y, z];
  }
  // one step or a jump in height: a piece over the footprint skips past the core
  function raise(C, it, y) {
    const { x, z } = it.at, h = DATA[C.tier - 1].size / 2, top = tallOf(C.tier), far = Math.hypot(x - clamp(x, -h, h), z - clamp(z, -h, h));
    y = clamp(Math.round(y), 0, top + Math.floor(Math.sqrt(Math.max(0, REACH * REACH - far * far)))); let to = hold(C, it, x, y, z);
    if (to[1] === it.at.y && y !== to[1]) to = [x, y > to[1] ? top : Math.max(0, Math.floor(C.low - it.tall - 0.2)), z];
    if (to[1] === it.at.y) say(y ? 'That is the top of the range' : 'It is on the ground'); else put(C, it, to);
    syncOptions();
  }
  const free = (C, it, [x, y, z]) => things(C).every(o => o.key === it.key || Math.max(Math.abs(o.at.x - x), Math.abs(o.at.z - z)) >= (o.w + it.w) / 2 - 0.01 || Math.abs(o.at.y - y) >= Math.max(o.tall, it.tall) + 0.3);
  function put(C, it, spot) {
    if (!free(C, it, spot)) { say('Another block is in the way'); return false; }
    (moved[C.tier] ??= {})[it.key] = spot; layout = null; settle(C); syncOptions(); if (spot[1] > tallOf(C.tier)) stepBack(true); return true;
  }
  let said = 0; function say(text) { said = 2.2; $('#cnote').textContent = text; $('#cnotes').style.display = ''; }
  function moveThings() { picked = null; if (view !== 'model') { view = 'model'; show(mode, true); } else { cores.forEach(C => settle(C)); syncOptions(); } }
  // an example of a hand-made layout: the stabilizers spread out unevenly, some of them raised, the ports high on both sides
  function split() {                                          // half of the lasers above the core, straight over their own spots, half below
    moved = {}; place = 'ground'; if (view !== 'model') { view = 'model'; show(mode, true); }
    for (const C of cores) {
      for (const pad of C.pads) { const i = +pad.key.slice(3); if (i % 2 || C.pads.length === 1) (moved[C.tier] ??= {})[pad.key] = [pad.home.x, tallOf(C.tier) + (C.tier < 3 ? 1 : 3), pad.home.z]; }
      settle(C);
    }
    layout = 'split'; picked = null; syncOptions(); stepBack(true);
  }
  function scatter() {
    moved = {}; place = 'mixed';
    if (view !== 'model') { view = 'model'; show(mode, true); }
    for (const C of cores) {
      const h = DATA[C.tier - 1].size / 2, top = tallOf(C.tier); settle(C);
      for (const pad of C.pads) for (let n = 0; n < 20; n++) {
        const i = +pad.key.slice(3), r = q => { const v = Math.sin(i * 12.9898 + n * 78.233 + q * 37.719) * 43758.5453; return v - Math.floor(v); }, it = things(C).find(q => q.key === pad.key);
        // in turn: on the ground, beside the core, above it
        const kind = (i + 1) % 3, a = (i ? Math.atan2(pad.home.x, pad.home.z) : 0.5) + (r(1) - 0.5) * 0.7, d = kind === 2 ? h * (0.35 + 0.8 * r(2)) : h + 3 + r(2) * (C.tier < 3 ? 4 : 8);
        const spot = hold(C, it, Math.sin(a) * d, kind === 0 ? 0 : Math.round(kind === 1 ? top * (0.3 + 0.6 * r(3)) : top + 2 + r(3) * (C.tier < 3 ? 3 : 6)), Math.cos(a) * d);
        if (free(C, it, spot)) { (moved[C.tier] ??= {})[pad.key] = spot; pad.spot.set(...spot); break; }
      }
      settle(C);
    }
    layout = 'custom'; picked = null; syncOptions(); stepBack(true);
  }
  function stepBack(high) {                                   // until the whole range is in view; high: the space above the core too
    if (mode === 'all') return;
    const h = DATA[mode - 1].size / 2, top = tallOf(mode), need = Math.max(h + REACH, high ? (top + REACH) * 0.62 : 0) * (canvas.clientWidth < 700 ? 4 : 2.5) + 6;
    if (high && canvas.clientWidth >= 700) { const up = Math.max(0, top * 0.62 - controls.target.y); controls.target.y += up; camera.position.y += up; }
    const away = camera.position.clone().sub(controls.target);
    if (away.length() < need) { camera.position.copy(controls.target).add(away.setLength(need)); scene.fog.density = 0.66 / need; }
  }
  // A click (not a drag) on a stabilizer or port picks it up, a click on the ground then moves it there, a second click on it lets go.
  const canvas = $('#view'), ray = new THREE.Raycaster(), floorPlane = new THREE.Plane(V(0, 1, 0), 0); let down = null;
  canvas.addEventListener('pointerdown', e => { down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null; });
  canvas.addEventListener('pointerup', e => {
    if (!active || view !== 'model' || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect(), hit = V(0, 0, 0); let near = null, best = Infinity;
    // whatever stands closest to the click on screen, with room for a finger around small ones
    for (const C of cores) for (const it of things(C)) {
      const mid = it.shown.clone().add(C.root.position); mid.y += it.tall / 2; const px = it.w * 0.62 * r.height / (2 * Math.tan(deg(camera.fov / 2)) * camera.position.distanceTo(mid)); mid.project(camera);
      const far = Math.hypot((mid.x + 1) / 2 * r.width + r.left - e.clientX, (1 - mid.y) / 2 * r.height + r.top - e.clientY);
      if (mid.z < 1 && far < Math.max(px, e.pointerType === 'touch' ? 20 : 12) && far < best) { best = far; near = { tier: C.tier, key: it.key }; }
    }
    if (near) { picked = picked?.tier === near.tier && picked.key === near.key ? null : near; syncOptions(); return; }
    const sel = isPicked(); if (!sel) return;
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    if (ray.ray.intersectPlane(floorPlane, hit)) put(sel.C, sel.it, hold(sel.C, sel.it, hit.x - sel.C.root.position.x, sel.it.at.y, hit.z));
  });
  const frame3 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffffff })), spot3 = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([V(-0.5, 0, -0.5), V(0.5, 0, -0.5), V(0.5, 0, 0.5), V(-0.5, 0, 0.5)]), new THREE.LineBasicMaterial({ color: IN }));
  const drop3 = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: IN, transparent: true, opacity: 0.7 }));
  function showPicked(dt) {                                   // a box around the picked thing
    if (said > 0 && (said -= dt) <= 0) $('#cnotes').style.display = 'none';
    const sel = isPicked(); if (!sel) { frame3.removeFromParent(); spot3.removeFromParent(); drop3.removeFromParent(); return; }
    if (!frame3.parent) scene.add(frame3, spot3, drop3);
    const { it } = sel, w = it.w + 0.3, h = it.tall + 0.3; const at = sel.C.root.position; frame3.position.copy(it.shown).add(at); frame3.position.y += it.tall / 2; spot3.position.copy(frame3.position).setY(0.06); drop3.position.copy(spot3.position); drop3.scale.y = Math.max(0.01, it.shown.y);
    frame3.scale.set(w, h, w); spot3.scale.set(w + 0.5, 1, w + 0.5); frame3.material.color.setScalar(0.75 + 0.25 * Math.sin(time * 6));
  }

  // Which receiver each stabilizer aims at: going round the core, both in the same order, turned to the shortest total way, so that
  // beams never cross. One that stands as high as the receivers or higher aims at the core itself, like the IO ports.
  function assign(C) {
    const outer = C.pads.slice(1), n = outer.length, away = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const to = [0, ...Array(n)], low = C.low = C.receivers.reduce((y, r) => Math.min(y, C.root.worldToLocal(r.getWorldPosition(V(0, 0, 0))).y), 1e9);
    if (n) {
      const angle = v => Math.atan2(v.x, v.z), byAngle = list => list.map((v, i) => [angle(v), i]).sort((a, b) => a[0] - b[0]);
      const pads = byAngle(outer.map(p => p.spot)), aims = byAngle(C.receivers.slice(1).map(r => C.root.worldToLocal(r.getWorldPosition(V(0, 0, 0)))));
      let best = 1e9, turn = 0; for (let t = 0; t < n; t++) { let sum = 0; for (let i = 0; i < n; i++) sum += away(pads[i][0], aims[(i + t) % n][0]) ** 2; if (sum < best - 1e-6) { best = sum; turn = t; } }
      pads.forEach(([, i], j) => { to[i + 1] = aims[(j + turn) % n][1] + 1; });
    }
    C.pads.forEach((pad, i) => { const was = pad.to; pad.to = pad.spot.y + 1.6 * C.T.pad / 2.4 > low - 0.4 ? 'core' : C.receivers[to[i]]; if (was && was !== pad.to) pad.jump = true; });
  }

  // ----- lasers: the extractors' beam, layer for layer, drawn from each barrel to its receiver -----
  function lasers(C, u) {
    const N = C.pads.length, hue = new THREE.Color(C.T.accent), hot = new THREE.Color(C.T.hot), k = 0.115 * u, unit = new THREE.BoxGeometry();
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; C.root.add(m); return m; };
    const layers = [[1.5, hot, 1], [3, hue, 0.69], [5, hue, 0.23], [7, hue, 0.075]].map(([w, color, opacity]) => ({ w, opacity, m: inst(unit, new THREE.MeshBasicMaterial(opacity === 1 ? { color } : { color, opacity, ...add }), N) }));
    const RINGS = 3, rings = inst(new THREE.TorusGeometry(1, 0.03, 5, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, ...add }), N * RINGS);
    const flare = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: hue, ...add })); C.root.add(s); return s; };
    const flares = C.pads.map(() => [flare(), flare()]);
    const light = new THREE.PointLight(hue, 0, D_LIGHT(C), 2); C.root.add(light);
    const a = V(0, 0, 0), b = V(0, 0, 0), d = V(0, 0, 0), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), flat = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
    const m = new THREE.Matrix4(), p = V(0, 0, 0), s = V(0, 0, 0), tint = new THREE.Color();
    const muzzle = V(0, 0, 0), target = V(0, 0, 0);
    C.ticks.push((P, dt) => {
      let sum = 0, lit = 0;
      C.pads.forEach((pad, i) => {
        // aim the barrel, then read both ends of the beam
        if (pad.to === 'core') { C.nodes.levitation.getWorldPosition(target); pad.b.getWorldPosition(muzzle).sub(target).normalize(); target.addScaledVector(muzzle, BALL[C.tier]); }
        else pad.to.getWorldPosition(target);
        if (pad.jump && pad.last) { pad.off.copy(pad.last).sub(target); pad.jump = false; }
        b.copy(target).add(pad.off.multiplyScalar(Math.exp(-dt * 7))); (pad.last ??= V(0, 0, 0)).copy(b); d.copy(b); pad.g.worldToLocal(d); d.sub(pad.b.position).normalize(); if (pad.aim < 1) d.lerp(UP, 1 - pad.aim).normalize();
        pad.b.quaternion.setFromUnitVectors(UP, d); pad.b.position.y = (HUB_Y - 0.42 * (1 - pad.out) + 0.26 * clamp((0.6 - d.y) / 0.6, 0, 1)) * u;      // a barrel that lies flat rides higher, clear of its foot
         pad.b.updateMatrixWorld(true);
        C.root.worldToLocal(pad.tip.getWorldPosition(a)); C.root.worldToLocal(b); d.copy(b).sub(a);
        const len = d.length() * pad.on; q.setFromUnitVectors(UP, d.normalize()); b.copy(a).addScaledVector(d, len);
        const swell = pulseAt(time - (i ? 0.25 + 0.5 * (i - 1) / N : 0)), thick = (STEADY + (1 - STEADY) * swell) * k * (i ? 1 : N > 3 ? 1.35 : 1) * (pad.on ? 1 : 0) + 1e-5; sum += swell * pad.on; lit += pad.on;
        p.copy(a).addScaledVector(d, len / 2);
        for (const L of layers) L.m.setMatrixAt(i, m.compose(p, q, s.set(L.w * thick, len, L.w * thick)));
        qr.copy(q).multiply(flat);
        for (let j = 0; j < RINGS; j++) {
          const f = (time * 0.7 + j / RINGS + i * 0.137) % 1; p.copy(a).addScaledVector(d, f * len);
          rings.setMatrixAt(i * RINGS + j, m.compose(p, qr, s.setScalar((3.6 + 2.6 * f) * thick))); rings.setColorAt(i * RINGS + j, tint.copy(hot).multiplyScalar(Math.min(1, f * 9, (1 - f) * 7) * (0.5 + 0.5 * swell) * pad.on));
        }
        const [f0, f1] = flares[i], size = 19 * k * (0.82 + 0.18 * swell);
        f0.position.copy(a); f1.position.copy(b); f0.scale.setScalar(size); f1.scale.setScalar(size * 0.9); f0.material.opacity = f1.material.opacity = (0.4 + 0.4 * swell) * pad.on;
      });
      for (const L of layers) { L.m.instanceMatrix.needsUpdate = true; if (L.opacity < 1) L.m.material.opacity = L.opacity * (0.8 + 0.2 * sum / N); }
      rings.instanceMatrix.needsUpdate = true; rings.instanceColor.needsUpdate = true;
      light.position.y = a.y + 0.6; light.intensity = (10 * lit / N + 8 * sum / N) * u * u * Math.sqrt(N);
    });
  }
  const D_LIGHT = C => 6 + DATA[C.tier - 1].size * 0.6;
  function pulseAt(t) {                   // 0 between pulses, 1 in one: a quick swell and a slower settle
    if (!pulsing) return 0;
    const x = ((t % PULSE) + PULSE) % PULSE; return x < 0.08 ? x / 0.08 : x < 0.3 ? 1 : clamp(1 - (x - 0.3) / 0.5, 0, 1);
  }

  // ----- Build -----
  // A part that has not formed yet is cut away in its own frame, with a bright seam at the edge. uCut: x how (1 up from the
  // bottom, 2 a hoop from its lowest point, 3 a belt from its front), y how far, z the width of the seam.
  function cutMaterial(material, U) {
    const m = material.clone();
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vCut;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCut = position;');
      sh.fragmentShader = 'uniform vec3 uCut, uCutCol; varying vec3 vCut;\n' + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float cutEdge = 0.0;
          if (uCut.x > 0.5) {
            float at = uCut.x < 1.5 ? vCut.y : uCut.x < 2.5 ? abs(atan(vCut.x, -vCut.y)) : abs(atan(vCut.x, -vCut.z));
            if (at > uCut.y) discard;
            cutEdge = 1.0 - smoothstep(0.0, uCut.z, uCut.y - at);
          }`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  totalEmissiveRadiance += uCutCol * cutEdge * 1.6;');
    };
    m.customProgramCacheKey = () => 'core-cut'; return m;
  }
  function assembly(C, D) {
    const plan = PLANS[C.tier], inst = { T: { tier: C.tier, size: D.size, model: { hot: C.T.hot } }, root: C.root, A: accent(C.T.accent), turn: { value: 0 } };
    const middle = D.nodes.find(n => n.n === 'levitation').o[1] * C.k + C.T.lift, color = { value: new THREE.Color(C.T.accent) };
    const blocks = blockStage(inst, { ...plan, core: middle - plan.low }, coreBlocks(C.tier, D.size, padSpots(D, C.T))), floor = buildPad(inst, { ...plan, padR: 0.55 });
    // each moving part gets a holder that carries the build's moves, so the model's own motion plays underneath
    const wrap = name => { const g = C.nodes[name], w = new THREE.Group(); g.parent.add(w); w.add(g); return w; };
    const cut = (mesh, how, seam) => {
      mesh.geometry.computeBoundingBox(); const { min, max } = mesh.geometry.boundingBox;
      const u = { value: new THREE.Vector3(how === 'rise' ? 1 : how === 'hoop' ? 2 : 3, 0, how === 'rise' ? seam : 0.14) }; mesh.material = cutMaterial(mesh.material, { uCut: u, uCutCol: color });
      const [from, to] = how === 'rise' ? [min.y - 0.01, max.y + seam] : [-0.001, Math.PI + 0.15];
      return { mat: mesh.material, set(k) { u.value.x = k < 1 ? (how === 'rise' ? 1 : how === 'hoop' ? 2 : 3) : 0; u.value.y = from + (to - from) * k; mesh.visible = k > 0; } };
    };
    const float = wrap('levitation');
    const parts = plan.parts.flatMap(([names, how, a, b]) => names.filter(n => C.parts[n]).map(n => ({ ...cut(C.parts[n], how, 0.25 / C.k), a, b })));
    const feet = C.pads.map(p => [cut(p.foot, 'rise', 0.2), cut(p.b, 'rise', 0.2)]);
    const io = C.io.map(p => [cut(p.body, 'rise', 0.15), cut(p.gem, 'rise', 0.15)]);
    const [swell, sa, sb] = plan.grow ?? [[], 0, 1], swells = swell.map(wrap), plasma = swell.map(n => C.parts[n].material);
    const [fan, fa, fb] = plan.fan ?? [[], 0, 1], fans = fan.map(n => ({ w: wrap(n), yaw: deg(D.nodes.find(q => q.n === n).r[1]) }));
    const half = Math.ceil((C.pads.length - 1) / 2), ramp = 1.4;
    C.plan = plan; C.s = 0;
    C.clock = s => { const x = s - plan.spin; return x <= 0 ? 0 : x < ramp ? x * x / (2 * ramp) : x - ramp / 2; };     // the rings spin up from rest
    C.assemble = s => {
      blocks(s); floor(s);
      float.position.y = -plan.low * (1 - back(inOut(span(s, ...plan.lift)))) / C.k;
      const power = inOut(span(s, plan.A - 0.5, plan.A));
      for (const p of parts) { p.set(inOut(span(s, p.a, p.b))); p.mat.emissiveIntensity = 0.3 + 0.5 * power; }
      const g = back(span(s, sa, sb)); for (const w of swells) { w.visible = s > sa; w.scale.setScalar(Math.max(g, 0.02)); }
      for (const m of plasma) m.emissiveIntensity = 0.45 + 0.3 * power;
      C.ballPower = 0.65 + 0.35 * power;
      for (const { w, yaw } of fans) w.rotation.y = -yaw * (1 - inOut(span(s, fa, fb)));
      if (C.heart) { const k = back(span(s, ...plan.heart)); C.born = Math.min(1, k); C.heart.visible = s > plan.heart[0]; C.heart.scale.setScalar(Math.max(k, 0.02) / C.k); }
      if (C.disc) { const [a, b, c] = plan.disc; C.disc.scale.setScalar(s < b ? 0.02 + 1.28 * out(span(s, a, b)) : 1.3 - 0.3 * inOut(span(s, b, c))); }
      C.io.forEach((p, i) => {
        const k = inOut(span(s, plan.A - 1.5, plan.A - 0.7)); for (const c of io[i]) { c.set(k); c.mat.emissiveIntensity = 0.4 + 0.5 * power; }
        p.on = out(span(s, plan.A - 0.6, plan.A));
      });
      C.pads.forEach((pad, i) => {
        const at = i ? plan.lock[0] + ((i - 1) % half) * plan.lock[1] : plan.beam, k = inOut(span(s, ...plan.pads));
        feet[i][0].set(k); feet[i][1].set(inOut(span(s, plan.pads[0] + 0.3, plan.pads[1] + 0.2)));
        pad.out = inOut(span(s, at - 1.1, at - 0.4)); pad.aim = inOut(span(s, at - 0.8, at)); pad.on = out(span(s, at, at + 0.3));
        for (const f of feet[i]) f.mat.emissiveIntensity = 0.35 + 0.55 * pad.on;
      });
    };
  }

  function makeCore(tier, x) {
    const D = DATA[tier - 1], C = { T: TIERS[tier], tier, root: new THREE.Group(), holder: new THREE.Group(), ticks: [] };
    C.holder.rotation.y = Math.PI; C.root.position.x = x; C.root.add(C.holder); stage.add(C.root);     // the models face north, the camera starts in the south
    if (view === 'blueprint') { C.play = () => {}; C.blocks = coreBlocks(tier, D.size, padSpots(D, C.T), ioSpots(tier)); buildBlueprint({ T: { tier, size: D.size }, fixed: C.root }, C.blocks); return C; }
    buildModel(C, D); stabilizers(C, D);
    if (tier < 4) ballFor(C);
    if (tier === 4) starFor(C);
    if (tier === 5) holeFor(C);
    if (view === 'build') assembly(C, D);
    return C;
  }
  const height = n => DATA[n - 1].h * DATA[n - 1].size / 2 / DATA[n - 1].w + TIERS[n].lift;

  // ----- controls -----
  const bar = $('.bar'), section = $('#section'), minerTier = $('#tier'), minerOptions = minerTier.nextElementSibling;
  const own = document.createElement('button'); own.dataset.s = 'cores'; own.textContent = 'Gravitron Cores'; own.setAttribute('aria-pressed', false); section.append(own);
  const panel = document.createElement('div'); panel.id = 'corebar'; panel.hidden = true; panel.style.display = 'contents';
  panel.innerHTML = `<div class="group" id="ctier"><span>Tier</span>${[1, 2, 3, 4, 5].map(n => `<button data-tier="${n}">${TIERS[n].name}</button>`).join('')}<button data-tier="all">Line-up</button></div>
    <div class="group" id="clayout"><span>Layout</span><button data-l="auto" title="Where autobuild always puts the lasers and IO ports">Autobuild</button><button data-l="split" title="Every other laser above the core, the rest below">Above and below</button><button data-l="custom" title="An example with lasers below, beside and above the core">All around</button></div>
    <div class="group" id="cio" title="Where the energy ports stand"><span>IO</span>${Object.entries(PLACES).map(([k, name]) => `<button data-io="${k}">${name}</button>`).join('')}</div>
    <div class="group" id="cpick"><span id="cname"></span><button data-p="down">Lower</button><input type="range" id="cheight" min="0" step="1" aria-label="Height in blocks" style="width:120px;accent-color:#42ffff"><button data-p="up">Raise</button><button data-p="back" title="Back to where autobuild puts it">Put back</button><button data-p="done">Done</button></div><div class="group" id="cnotes" style="display:none"><span id="cnote" role="status"></span></div>
    <div class="group"><button id="cbp" title="Mockup block builds, in placeholder blocks">Blueprints</button><button id="cbuild" title="Watch each core form from the blocks of its build, then power on">Build</button>
      <button id="cguide">Scale guide</button><button id="cpulse">Laser pulse</button><button id="cspin">Auto rotate</button></div>`;
  bar.insertBefore(panel, bar.querySelector('.hint'));
  const style = document.createElement('style'); style.textContent = '#corebar[hidden]{display:none!important} #cio,#cpick{flex-wrap:wrap}'; document.head.append(style);
  const press = (sel, on) => { for (const b of document.querySelectorAll(sel)) b.setAttribute('aria-pressed', on(b)); };
  $('#ctier').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.tier === 'all' ? 'all' : +b.dataset.tier); });
  $('#cio').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    place = b.dataset.io; for (const m of Object.values(moved)) { delete m.io0; delete m.io1; } moveThings(); if (place === 'range') stepBack(); if (place === 'above' || place === 'mixed') stepBack(true);
  });
  $('#clayout').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.l === 'custom') scatter(); else if (b.dataset.l === 'split') split(); else { moved = {}; place = 'ground'; moveThings(); } });
  $('#cpick').addEventListener('click', e => {
    const b = e.target.closest('button'), sel = isPicked(); if (!b || !sel) return;
    const { C, it } = sel, p = b.dataset.p;
    if (p === 'done') { picked = null; syncOptions(); return; }
    if (p === 'back') {
      const h = DATA[C.tier - 1].size / 2, home = it.key.startsWith('io') ? V((it.key === 'io0' ? -1 : 1) * (h + 2), 0, h * 0.4) : C.pads.find(q => q.key === it.key).home;
      if (put(C, it, home.toArray()) && it.key.startsWith('pad')) { delete moved[C.tier][it.key]; settle(C); syncOptions(); }
      return;
    }
    raise(C, it, it.at.y + (p === 'up' ? 1 : -1));
  });
  $('#cheight').addEventListener('input', e => { const sel = isPicked(); if (sel) raise(sel.C, sel.it, +e.target.value); });
  // these three share their setting with the extractors' buttons
  for (const [mine, theirs] of [['#cguide', '#guide'], ['#cspin', '#spin']]) $(mine).addEventListener('click', () => { $(theirs).click(); syncOptions(); });
  $('#cpulse').addEventListener('click', () => { pulsing = !pulsing; syncOptions(); });
  for (const [id, what] of [['#cbp', 'blueprint'], ['#cbuild', 'build']]) $(id).addEventListener('click', () => { view = view === what ? 'model' : what; syncOptions(); show(mode, true); });
  function syncOptions() {
    const mine = Object.entries(moved).filter(([t]) => mode === 'all' || +t === mode).flatMap(([, m]) => Object.keys(m)), auto = view !== 'model', own = mine.some(k => k.startsWith('io'));
    press('#cio button', b => auto ? b.dataset.io === 'ground' : b.dataset.io === place && !own);
    press('#clayout button', b => b.dataset.l === (auto || (!mine.length && place === 'ground') ? 'auto' : mine.length ? layout : null));
    const sel = isPicked(); $('#cpick').style.display = sel ? '' : 'none'; if (sel) $('#cname').textContent = picked.key === 'io0' ? 'Input port' : picked.key === 'io1' ? 'Output port' : `Laser ${+picked.key.slice(3) + 1}`;
    if (sel) { $('#cname').textContent += ` · ${sel.it.at.y} up`; $('#cheight').max = tallOf(sel.C.tier) + REACH; $('#cheight').value = sel.it.at.y; }
    
    $('#cbp').setAttribute('aria-pressed', view === 'blueprint'); $('#cbuild').setAttribute('aria-pressed', view === 'build'); $('#key').hidden = view === 'model'; ctx.grass.visible = view === 'build'; ctx.ground.visible = view !== 'build';
    $('#cguide').setAttribute('aria-pressed', guide.visible); $('#cspin').setAttribute('aria-pressed', controls.autoRotate); $('#cpulse').setAttribute('aria-pressed', pulsing); }
  // The other two sections have their own listener on this group; this one runs first and steps in or out around it.
  section.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b === own) { e.stopImmediatePropagation(); enter(); } else leave();
  }, true);

  // ----- views -----
  function tag(text, x, y, z, k = 1) { const l = label(text); l.scale.multiplyScalar(k); l.position.set(x, y, z); guide.add(l); }
  function foot(x, s) {
    const h = s / 2, line = new THREE.LineBasicMaterial({ color: 0x42ffff, transparent: true, opacity: 0.55 });
    guide.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([V(x - h, 0.04, -h), V(x + h, 0.04, -h), V(x + h, 0.04, h), V(x - h, 0.04, h)]), line));
  }
  function clearStage() {
    stage.traverse(o => { if (o.geometry && !o.isSprite) o.geometry.dispose(); });
    stage.clear(); guide.clear(); cores = [];
  }
  function show(m, keepCamera = false) {      // keepCamera: the same core in another view, seen from where the viewer already is
    mode = m; clearStage(); picked = null; syncOptions();
    let target, dist;
    if (m === 'all') {
      for (const n of [1, 2, 3, 4, 5]) { cores.push(makeCore(n, LINEUP_X[n])); foot(LINEUP_X[n], DATA[n - 1].size); tag(`${TIERS[n].name} · ${DATA[n - 1].size} blocks`, LINEUP_X[n], height(n) + 1.8, 0, 1.6); }
      target = V(0, 7, 0); dist = 114;
      $('#title').textContent = 'Gravitron Core Mk I to V'; $('#sub').textContent = 'Energy storage · size line-up at one scale · Mk I is 5 blocks wide, Mk II 7, Mk III 15, Mk IV 19 and Mk V 25';
      if (view === 'blueprint') $('#sub').textContent = `Mockup block builds, placeholder blocks · ${cores.map(C => `${C.T.name} ${C.blocks.count.toLocaleString('en-US')}`).join(' · ')} blocks`;
      if (view === 'build') $('#sub').textContent = 'Build concept · each core forms from the blocks of its build, then its stabilizers lift it';
    } else {
      const T = TIERS[m], s = DATA[m - 1].size, h = s / 2;
      cores.push(makeCore(m, 0)); foot(0, s); rangeLine(s); if (view === 'blueprint') tag('controller', 0, coreMiddle(m), 0, 0.4 + s / 50); tag(`${s} blocks`, 0, 0.9, h + 0.9, 0.5 + s / 36);
      const steve = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.3), new THREE.MeshStandardMaterial({ color: 0x79c10f, roughness: 0.8 })); steve.position.set(-h - 1.2, 0.9, 0); guide.add(steve);
      target = V(0, height(m) * 0.47, 0); dist = Math.max(s, height(m)) * 2.35 + 7;
      $('#title').textContent = `Gravitron Core ${T.name}`; $('#sub').textContent = `Energy storage · ${s} × ${s} blocks, ${Math.ceil(height(m))} tall · ${T.note} · click a laser or IO port to pick it up, then the ground to move it`;
      if (view === 'blueprint') $('#sub').textContent = `Mockup block build, not yet built in the test world · ${s} × ${s} × ${cores[0].blocks.size[1]} blocks · ${cores[0].blocks.count.toLocaleString('en-US')} placeholder blocks and two IO ports, see the key`;
      if (view === 'build') $('#sub').textContent = `Build concept · started from a stabilizer: ${PLANS[m].sub}, and the IO ports connect`;
    }
    scene.fog.density = 0.66 / dist; press('#ctier button', b => b.dataset.tier === String(m));
    if (keepCamera) return;
    const [yaw0, pitch0] = m === 'all' ? [0, 13] : TIERS[m].view;
    const yaw = deg(+(params.get('yaw') ?? yaw0)), pitch = deg(+(params.get('pitch') ?? pitch0));
    const tall = canvas.clientWidth < 700 && canvas.clientHeight > canvas.clientWidth;      // on a phone: from further back, and above the toolbar
    if (tall && !params.has('dist')) { dist *= 1.7; target.y -= 0.28 * Math.tan(deg(camera.fov / 2)) * dist; scene.fog.density = 0.66 / dist; }
    if (params.has('dist')) dist = +params.get('dist');
    for (const a of ['x', 'y', 'z']) if (params.has('t' + a)) target[a] = +params.get('t' + a);   // test renders only
    controls.target.copy(target);
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  }
  const keyHtml = '<b>Placeholder key</b>' + Object.values(CORE_KEY).map(k => `<div><span class="swatch" style="background:#${k.color.toString(16).padStart(6, '0')}"></span>${k.block} · ${k.name}</div>`).join('');
  let extractorKey = '';
  function enter() {
    if (active) return;
    if (solar.active) solar.leave();
    active = true; ctx.clearMiners();
    press('#section button', b => b === own);
    minerTier.hidden = minerOptions.hidden = true; minerTier.style.display = minerOptions.style.display = 'none'; panel.hidden = false;
    extractorKey = $('#key').innerHTML; $('#key').innerHTML = keyHtml;
    show(mode);
  }
  function leave() {
    if (!active) return;
    active = false; clearStage(); picked = null; showPicked(0);
    press('#section button', b => b.dataset.s === 'miners');
    minerTier.hidden = minerOptions.hidden = false; minerTier.style.display = minerOptions.style.display = ''; panel.hidden = true;
    $('#key').innerHTML = extractorKey; $('#key').hidden = $('#bp').getAttribute('aria-pressed') !== 'true';
    ctx.showMiners();
  }
  function tick(dt) {
    if (!active) return;
    time += dt;
    for (const C of cores) {
      let P = pulseAt(time);
      if (C.assemble) {                    // a build runs on its own clock and starts over after a while
        C.s = fixedBuild ?? (C.s + dt > C.plan.A + C.plan.run ? 0 : C.s + dt); C.assemble(C.s);
        P *= span(C.s, C.plan.A, C.plan.A + 0.4);
      }
      C.play(C.clock ? C.clock(C.s) : time); C.root.updateMatrixWorld(true);
      for (const t of C.ticks) t(P, dt);
    }
    showPicked(dt);
  }
  if (params.get('section') === 'cores') { if (params.has('ctier')) mode = params.get('ctier') === 'all' ? 'all' : +params.get('ctier'); if (params.has('cio')) place = params.get('cio'); if (params.has('cbp')) view = 'blueprint'; if (params.has('cbuild')) view = 'build'; enter(); if (params.has('ccustom')) scatter(); if (params.has('csplit')) split(); }
  return { tick };
}
