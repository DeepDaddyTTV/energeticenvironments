// ---------- Dyson Arrays section ----------
// The Dyson Array models, each an animated GLB stored as base64 text like the extractors' files. Mk IV uses the six-petal
// file scaled to 19 blocks; Mk V is the singularity dish, three counter-rotating panel rings held up by lasers.
// Every array starts folded with its base showing, then deploys in two stages (the supports lift, then every collector
// unfolds in tandem), swings east (acquire) and follows the sun (sun_track, one day in 12 s, looping). Fold closes it
// again in the reverse order. Manual aim turns the head (yaw) and tilts the collectors (pitch) by hand.
// Added on the page, not in the files: an energy output hatch on the base of every Mk, tier colours, Mk III's petals,
// Mk IV's stored sun and Mk V's black hole (the extractors' own), stabilisation lasers in the extractors' style (Mk IV's petal
// lamps to the sun, Mk V's twelve station beams and its central beam), mockup block builds (Blueprints) made by voxelising each model,
// and a Build sequence in the extractors' style.
// Clips are sampled directly from their tracks onto the model's rest pose, so poses can be retimed and blended.
// The models face north (-Z); like the extractors they are turned to face the camera, which starts in the south.

import { makeStar } from './star.js';
const TIERS = {
  1: { name: 'Mk I', size: 5, h: 3, file: 'solar-t1.glb.txt', accent: 0xffd93b, view: [33, 22], note: 'four collectors open as two hinged pairs on a yellow base' },
  2: { name: 'Mk II', size: 7, h: 5, file: 'solar-t2.glb.txt', accent: 0x8fe01f, view: [33, 20], note: 'two full panes fold out of a green turntable' },
  3: { name: 'Mk III', size: 15, h: 9, file: 'solar-t3v.glb.txt', accent: 0x35e6ff, sink: 0, view: [28, 24], note: 'four hinged petals with V-notched tips open round the focus, with four floating triangles held up by lasers' },
  4: { name: 'Mk IV', size: 19, h: 12, file: 'solar-t5.glb.txt', scale: 19 / 25, accent: 0xff8a22, view: [28, 22], note: 'six petals open round a stored sun, held by a laser from every petal' },
  5: { name: 'Mk V', size: 25, h: 15, file: 'solar-t5dish.glb.txt', accent: 0xbb6aff, view: [28, 22], note: 'a stabilised black hole over a dish of three counter-rotating panel rings, held up by twelve lasers from four stations' },
};
const LINEUP_X = { 1: -40, 2: -30.5, 3: -16, 4: 4.5, 5: 30 };
const HOLD = 1.2, DEPLOY = 5, ACQUIRE = 1, TRACK = 12, FOLD = 5, RUN = 14;
const B_BLOCKS = 1.4, B_SCAN = 2.8, B_PORT = 1.2;      // the build, as the extractors do it: blocks drawn in, the array forms, the output powers on

// Placeholder blocks for the mockup builds. Letters the extractors already use keep their meaning.
const SOLAR_KEY = {
  F: { name: 'Frame', block: 'iron block', color: 0xdcdcdc },
  E: { name: 'Energy core', block: 'gold block', color: 0xf6d33c, glow: 0.18 },
  P: { name: 'Photovoltaic cell', block: 'blue stained glass', color: 0x2f62e8, opacity: 0.78 },
  M: { name: 'Array control matrix', block: 'tinted glass', color: 0x34283f, opacity: 0.82 },
  R: { name: 'Stabilization emitter', block: 'purple glass', color: 0x9a46e0, opacity: 0.5 },
  S: { name: 'Solar focus', block: 'yellow glass', color: 0xffe14a, opacity: 0.75, glow: 1.0 },
  B: { name: 'Stabilized black hole', block: 'black glass', color: 0x151318, opacity: 0.85 },
  O: { name: 'Energy port', block: 'copper block', color: 0xc8743a },
  D: { name: 'Dyson Array controller', block: 'emerald block', color: 0x2fd35f, glow: 0.25 },
};
const KIND = [   // which block a model part becomes, first match up the part's parents wins
  [/gravity_core|warped_light|shear_orbit|singularity|accretion_disk/, 'B'], [/solar_focus|sun_focus/, 'S'], [/matrix_iris/, 'M'], [/beacon|field_pylon|projector_/, 'R'],
  [/table|wing_|petal_\d|fold_|swarm_|panel_|leaf_|triangle_/, 'P'], [/^collector|tracking_column|optical_turret/, 'E'],
];
const RANK = { D: 9, O: 8, B: 7, S: 6, M: 5, R: 4, P: 3, E: 2, F: 1 };

export function solarSection(ctx) {
  const { THREE, $, stage, guide, scene, camera, controls, label, loader, KEY, faceTexture, blackHole, accent, pixelated } = ctx;
  for (const [k, v] of Object.entries(SOLAR_KEY)) if (!KEY[k]) KEY[k] = v;        // so faceTexture can paint the new blocks
  const V = (x, y, z) => new THREE.Vector3(x, y, z), deg = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
  const smooth = k => k * k * (3 - 2 * k), span = (s, a, b) => clamp((s - a) / (b - a), 0, 1);
  const back = k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;    // runs a little past the end, then settles (the extractors' ease)
  const params = new URLSearchParams(location.search);

  // ----- files -----
  const files = new Map();
  function modelFile(file) {
    if (!files.has(file)) files.set(file, fetch(new URL(file, import.meta.url)).then(r => {
      if (!r.ok) throw new Error(`${file} answered ${r.status}`);
      return r.text();
    }).then(text => {
      const raw = atob(text.trim()), bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      return loader.parseAsync(bytes.buffer, '');
    }).catch(e => { files.delete(file); throw e; }));
    return files.get(file);
  }

  // ----- state shared by every array on screen, so the line-up moves together -----
  let active = false, mode = 1, arrays = [], show3 = 'model';      // show3: model, blueprint or build
  let phase = 'folded', clock = 0, after = null, blend = null, testClip = 'sync', time = 0;
  const aim = { yaw: 0, tilt: 22, left: 22, right: 22 };

  function setPhase(p, blendFor = 0) {
    for (const a of arrays) if (a.ready) a.snap = blendFor ? a.nodes.map(n => [n.position.clone(), n.quaternion.clone(), n.scale.clone()]) : null;
    blend = blendFor ? { dur: blendFor } : null;
    phase = p; clock = 0; syncButtons();
  }
  const deployed = () => !['folded', 'closed', 'fold', 'deploy', 'toHold', 'b_blocks', 'b_scan', 'b_port'].includes(phase);

  // ----- one array -----
  function makeArray(tier, x) {
    const T = TIERS[tier], root = new THREE.Group(), holder = new THREE.Group();
    holder.rotation.y = Math.PI; root.position.x = x; root.add(holder); stage.add(root);
    const A = { T, tier, root, holder, ready: false, lit: 0, cut: new THREE.Plane(V(0, -1, 0), 1e4), seam: { uSeam: { value: new THREE.Vector2(1e4, 0.22 + T.size * 0.012) }, uSeamCol: { value: new THREE.Color(T.accent) } } };
    modelFile(T.file).then(gltf => {
      if (!root.parent) return;
      const model = gltf.scene.clone(true); A.model = model; model.scale.setScalar(T.scale ?? 1);
      const nodes = new Set();
      A.clips = {};
      for (const c of gltf.animations) A.clips[c.name] = { duration: c.duration, tracks: c.tracks.map(tr => {
        const p = THREE.PropertyBinding.parseTrackName(tr.name), node = model.getObjectByName(p.nodeName);
        nodes.add(node); return { node, prop: p.propertyName, it: tr.createInterpolant(), first: tr.values.slice(0, tr.getValueSize()), last: tr.values.slice(-tr.getValueSize()) };
      }) };
      // Tier 5's petals fold to two different angles in the file and open in alternating sets; here they all start
      // from the steeper angle and share one curve, so the six open in tandem.
      const petals = A.clips.deploy.tracks.filter(k => /^petal_\d/.test(k.node.name) && k.prop === 'quaternion');
      if (petals.length) { const steep = petals.reduce((u, v) => Math.abs(v.first[0]) > Math.abs(u.first[0]) ? v : u).first; for (const k of petals) k.first = steep.slice(); }
      A.nodes = [...nodes];
      A.rest = A.nodes.map(n => [n.position.clone(), n.quaternion.clone(), n.scale.clone()]);
      // each turning part's order in the deploy: 0 at the centre, 1 at the outermost ring of parts
      model.updateMatrixWorld(true);
      const turning = A.clips.deploy.tracks.filter(k => k.prop === 'quaternion'), radius = k => { const p = k.node.getWorldPosition(V(0, 0, 0)); return Math.hypot(p.x, p.z); };
      const rs = turning.map(radius), r0 = Math.min(...rs), r1 = Math.max(...rs);
      turning.forEach((k, i) => { k.order = r1 - r0 > 0.5 ? (rs[i] - r0) / (r1 - r0) : 0; });
      // Mk V's rings: the file turns each once in six seconds; here they turn far slower, in the file's directions
      A.rotors = ['inner_rotor', 'middle_rotor', 'outer_rotor'].map(n => model.getObjectByName(n)).filter(Boolean).map(node => {
        const k = A.clips.sun_track?.tracks.find(t => t.node === node && t.prop === 'quaternion'); if (!k) return null;
        const q0 = new THREE.Quaternion().fromArray(k.it.evaluate(0)), q1 = new THREE.Quaternion().fromArray(k.it.evaluate(0.2)), d = q1.multiply(q0.invert());
        return { node, sign: Math.sign(d.y * d.w) || 1 };
      }).filter(Boolean);
      A.spin = 0;
      // the turning head: the part the acquire clip turns that carries the tilting carriage (Mk III's file also turns its
      // laser turntable, which follows the head)
      const turned = A.clips.acquire.tracks.filter(k => k.prop === 'quaternion').map(k => k.node);
      A.yaw = turned.find(n => A.clips.deploy.tracks.some(k => k.prop === 'quaternion' && k.node.parent === n)) ?? turned[0];
      A.follow = turned.filter(n => n !== A.yaw);
      A.pitch = [...new Set(A.clips.deploy.tracks.filter(k => k.prop === 'quaternion' && k.node.parent === A.yaw).map(k => k.node))];
      A.limit = Math.round(THREE.MathUtils.radToDeg(2 * Math.asin(-A.pitch[0].quaternion.x)) * 10) / 10;   // the rest pitch is also the limit
      // The files shrink the whole head while it turns (acquire) so it stays inside the footprint; here it keeps its size.
      for (const c of Object.values(A.clips)) c.tracks = c.tracks.filter(k => !(k.prop === 'scale' && k.node === A.yaw));
      // The tilt comes last in a deploy and first in a fold, as in the files, so nothing swings into the petals or
      // the triangles while they are still folded.
      for (const k of A.clips.deploy.tracks) if (k.prop === 'quaternion' && A.pitch.includes(k.node)) k.order = 1.25;
      // the shared material: lit a little less than the files' own viewer, because the page adds bloom; cut by the build scan
      model.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissiveIntensity = 0.85; o.material.clippingPlanes = [A.cut]; tint(o.material, A.T.accent); seamed(o.material, A); } });

      if (tier === 3) notchFor(A);      // Mk III: the file's four beams become the page's lasers
      if (tier === 5) dishFor(A);       // Mk V: the file's beams, central column and hatch give way to the page's
      // blocks first, from the flat deployed pose, before anything is hidden or added
      A.blocks = voxelise(A);
      holder.add(model);
      A.port = energyPort(A); holder.add(A.port);
      model.updateMatrixWorld(true); A.port.userData.seat();
      A.corners = [];                       // corners of every part on the turning head, to keep it in the footprint by hand
      A.yaw.traverse(o => {
        if (!o.isMesh || !o.material.visible) return;
        o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox;
        for (let i = 0; i < 8; i++) A.corners.push({ mesh: o, p: V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z) });
      });
      if (tier === 5) blackHoleFor(A);
      if (tier === 4) sunFor(A);
      if (tier >= 3) stabilisers(A);
      A.blockView = blockView(A); holder.add(A.blockView.group);
      A.ready = true;
      if (arrays.every(a => a.ready)) { if (phase === 'folded' || phase === 'b_blocks') clock = 0; syncAimLimits(); }
    }).catch(e => { console.error(e); if (root.parent) $('#sub').textContent = `The ${T.name} Dyson Array file did not load.`; });
    return A;
  }

  // ----- energy output: a terminal on the front edge that sends the array's power out -----
  // Built in the models' own language: light grey bevelled plinth and cap, dark body, tier-coloured light strips, a
  // round output coupling with a lit ring, and lights on the cap that run outward, toward the front, as power leaves.
  function energyPort(A) {
    const g = new THREE.Group(), s = A.T.size, col = new THREE.Color(A.T.accent);
    const mat = (o, px = true) => { const m = new THREE.MeshStandardMaterial(o); m.clippingPlanes = [A.cut]; return seamed(px ? pixelated(m) : m, A); };
    const light = mat({ color: 0x9aa0ab, roughness: 0.62, metalness: 0.25 }), dark = mat({ color: 0x343944, roughness: 0.55, metalness: 0.4 });
    const steel = mat({ color: 0x6c7280, roughness: 0.35, metalness: 0.7 }), well = mat({ color: 0x16181d, roughness: 0.8, metalness: 0.2 }, false);
    const lit = mat({ color: 0x111111, emissive: col, emissiveIntensity: 1.5 }, false), hot = mat({ color: 0x111111, emissive: col.clone().lerp(new THREE.Color(0xffffff), 0.5), emissiveIntensity: 1.7 }, false);
    const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
    const f = -s / 2, c = f + 0.5;                      // the front face of the footprint and the middle of its first block (front is -Z)
    box(1.0, 0.18, 1.0, 0, 0.09, c, light);              // plinth, flush with the deck edge
    box(0.9, 0.05, 0.9, 0, 0.205, c, dark);             // shadow line
    box(0.8, 0.56, 0.78, 0, 0.51, c + 0.04, dark);      // body
    box(0.92, 0.1, 0.9, 0, 0.84, c + 0.02, light);      // cap
    box(0.8, 0.04, 0.78, 0, 0.91, c + 0.04, dark);      // cap groove
    for (const x of [-0.43, 0.43]) { box(0.08, 0.6, 0.08, x, 0.5, f + 0.12, light); box(0.03, 0.42, 0.02, x, 0.5, f + 0.075, lit); }   // corner posts with light strips
    box(0.6, 0.48, 0.04, 0, 0.51, f + 0.13, steel);     // face plate
    box(0.44, 0.44, 0.03, 0, 0.51, f + 0.11, well);     // recess for the coupling
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 8), lit); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.51, f + 0.08); g.add(ring);
    const coupling = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 8), steel); coupling.rotation.x = Math.PI / 2; coupling.position.set(0, 0.51, f + 0.02); g.add(coupling);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 8), hot); core.rotation.x = Math.PI / 2; core.position.set(0, 0.51, f - 0.065); g.add(core);
    for (const [x, y] of [[-0.09, 0.6], [0.09, 0.6], [-0.09, 0.42], [0.09, 0.42]]) box(0.035, 0.035, 0.03, x, y, f - 0.07, well);   // pins
    for (const y of [0.33, 0.42, 0.51, 0.6, 0.69]) for (const x of [-0.41, 0.41]) box(0.02, 0.03, 0.5, x, y, c + 0.12, well);    // side vents
    for (let i = 0; i < 4; i++) box(0.5, 0.03, 0.1, 0, 0.925, c + 0.3 - i * 0.2, lit).userData.flow = i;                          // run outward
    g.userData.flow = g.children.filter(o => o.userData.flow !== undefined);
    g.userData.power = { lit, hot, coupling, core, z: [coupling.position.z, core.position.z] };
    const skirt = box(0.96, 1, 0.96, 0, 0, c, dark); skirt.scale.y = 0.001;   // reaches down to the lowest point under the plinth
    g.userData.seat = () => {                     // after the model is placed: rest on the top of the base under the plinth
      const ray = new THREE.Raycaster(), down = new THREE.Vector3(), hits = [], solid = [];
      A.model.traverse(o => { if (o.isMesh && o.visible) { let p = o, moving = false; while (p) { if (p === A.yaw || p === g) moving = true; p = p.parent; } if (!moving) solid.push(o); } });
      for (const dx of [-0.45, 0, 0.45]) for (const dz of [0.05, 0.5, 0.95]) {
        const from = A.holder.localToWorld(new THREE.Vector3(dx, A.T.h + 2, f + dz)), to = A.holder.localToWorld(new THREE.Vector3(dx, -1, f + dz));
        ray.set(from, down.copy(to).sub(from).normalize());
        const hit = ray.intersectObjects(solid, false)[0]; hits.push(hit ? A.holder.worldToLocal(hit.point.clone()).y : 0);
      }
      const top = Math.max(...hits), low = Math.max(0, Math.min(...hits));
      g.userData.base = top; skirt.scale.y = Math.max(0.001, top - low + 0.02); skirt.position.y = -skirt.scale.y / 2;
    };
    g.userData.base = 0;
    return g;
  }


  // ----- Mk III and Mk IV petals -----
  // So the collectors grow up the line: Mk I and II carry flat panes, Mk III the first petals (four broad kites with
  // blunt tips, plain frames), Mk IV a focusing dish of eight slim pointed petals in two banks of four, cupped toward the
  // sun, with lit edges and a lamp at every tip that feeds a stabiliser laser, and Mk V six great rounded petals round
  // its black hole. Drawn on the page in place of the files' collectors; the files' animation still moves them.
  function cellTexture(hex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 16; const g = cv.getContext('2d'), c = new THREE.Color(hex), hsl = {}; c.getHSL(hsl);
    const tone = (l, sat = hsl.s) => `#${new THREE.Color().setHSL(hsl.h, sat, l).getHexString()}`;
    g.fillStyle = tone(0.36, hsl.s * 0.6); g.fillRect(0, 0, 16, 16);                      // grid
    for (const x of [1, 9]) for (const y of [1, 9]) {                                       // four cells a block
      g.fillStyle = tone(0.13); g.fillRect(x, y, 6, 6);
      g.fillStyle = tone(0.2); g.fillRect(x, y, 6, 1); g.fillRect(x, y, 1, 6);
      g.fillStyle = tone(0.34); g.fillRect(x + 4, y + 1, 1, 1);
    }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  // outline: [fraction along, half width as a fraction of the width] from root to tip
  const OUTLINE = {
    3: [[0, 0.2], [0.12, 0.34], [0.45, 0.5], [0.8, 0.38], [0.95, 0.16], [1, 0.08]],
    4: [[0, 0.13], [0.3, 0.4], [0.6, 0.5], [0.82, 0.34], [0.95, 0.12], [1, 0]],
  };
  function petalMesh(A, len, wid, mats, name) {
    const out = OUTLINE[A.tier], P = (f, h, side) => new THREE.Vector2(side * h * wid, f * len);
    const ring = side => (side > 0 ? out : [...out].reverse()).map(([f, h]) => P(f, h, side));
    const outline = [...ring(1), ...ring(-1).slice(out[out.length - 1][1] === 0 ? 1 : 0)];
    const flat = (shape, depth) => { const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }); geo.rotateX(Math.PI / 2); return geo; };   // along +Z, thickness downward
    const g = new THREE.Group(); g.name = name;
    const cells = new THREE.Mesh(flat(new THREE.Shape(outline), 0.14), mats.cells); g.add(cells);
    // the rim: the outline less an inset copy
    const inset = 0.2, rim = new THREE.Shape(outline), hole = new THREE.Path(outline.map(p => {
      const f = p.y / len, h = Math.abs(p.x) / wid; return new THREE.Vector2(Math.sign(p.x) * Math.max(0, h * wid - inset), clamp(f * len, inset, len - inset * 1.6));
    }));
    rim.holes.push(hole);
    const frame = new THREE.Mesh(flat(rim, 0.22), mats.frame); frame.position.y = 0.06; g.add(frame);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, len * 0.86), mats.dark); spine.position.set(0, 0.05, len * 0.43); g.add(spine);
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.42, 0.34, 0.5), mats.dark); hinge.position.set(0, -0.05, 0.2); g.add(hinge);
    if (mats.edge) {                                    // Mk IV: lit edges inside the rim
      const pts = hole.getPoints(), geo = new THREE.BufferGeometry().setFromPoints([...pts, pts[0]].map(p => V(p.x, 0.075, p.y)));
      g.add(new THREE.Line(geo, mats.edge));
    }
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.34), mats.lamp); lamp.position.set(0, 0.16, len - (out[out.length - 1][1] ? 0.35 : 0.6)); g.add(lamp);
    const tip = new THREE.Object3D(); tip.position.copy(lamp.position).y += 0.1; g.add(tip);
    return { group: g, tip };
  }
  function buildPetals(A) {
    const col = new THREE.Color(A.T.accent), cut = [A.cut];
    const std = (o, px) => { const m = new THREE.MeshStandardMaterial(o); m.clippingPlanes = cut; return seamed(px ? pixelated(m) : m, A); };
    const mats = {
      cells: std({ map: cellTexture(A.T.accent), roughness: 0.4, metalness: 0.2 }),
      frame: std({ color: 0xb4bac4, roughness: 0.6, metalness: 0.25 }, true), dark: std({ color: 0x3a3f4a, roughness: 0.55, metalness: 0.45 }, true),
      lamp: std({ color: 0x111111, emissive: col.clone().lerp(new THREE.Color(0xffffff), 0.35), emissiveIntensity: 1.6 }),
      edge: A.tier === 4 ? new THREE.LineBasicMaterial({ color: col.clone().multiplyScalar(1.6), clippingPlanes: cut }) : null,
    };
    const hide = o => o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.visible = false; } });
    if (A.tier === 3) {                                   // on each wing, which the file's clips still fold and tilt
      for (let i = 1; i <= 4; i++) {
        const wing = A.model.getObjectByName(`wing_0${i}`); wing.geometry.computeBoundingBox(); const b = wing.geometry.boundingBox;
        wing.material = wing.material.clone(); wing.material.visible = false;
        const len = (b.max.z - b.min.z) * 0.98, wid = (b.max.x - b.min.x) * 0.84, p = petalMesh(A, len, wid, mats, `petal_3_0${i}`);
        p.group.position.set((b.min.x + b.max.x) / 2, b.max.y - 0.22, b.min.z + 0.1); wing.add(p.group);
      }
    }
  }



  // ----- Mk III: the V-notch array (supplied model) -----
  // Only the four floating triangles have lasers. The file's beams are hidden; each becomes the extractors' kind of laser,
  // standing straight up from its projector on the turntable (which turns with the head) to the receiver under its
  // triangle. The receiver is where the file's beam meets the triangle in the rest pose; every frame the laser is cut
  // where a vertical line through the projector crosses that triangle's underside, so it stays upright and touching
  // whatever the yaw, the tilt and the deploy. The file's output hatch gives way to the page's, as on every Mk.
  function notchFor(A) {
    const hideM = o => { if (o?.isMesh) { o.material = o.material.clone(); o.material.visible = false; } };
    hideM(A.model.getObjectByName('energy_output'));
    A.model.updateMatrixWorld(true);
    A.tips = []; A.extraBeams = []; const reach = [];
    for (let i = 1; i <= 4; i++) {
      const id = String(i).padStart(2, '0'), b = A.model.getObjectByName(`beam_${id}`), tri = A.model.getObjectByName(`triangle_${id}`);
      if (!b || !tri) continue;
      hideM(b); b.geometry.computeBoundingBox();
      const tip = new THREE.Object3D(); b.parent.add(tip); tip.position.copy(b.position);
      const top = tri.worldToLocal(b.localToWorld(V(0, b.geometry.boundingBox.max.y, 0)));   // receiver, in the triangle's space
      const end = new THREE.Object3D(); A.root.add(end);
      reach.push({ tip, tri, top, end });
      A.extraBeams.push({ tip, target: end, endR: 0, wide: 3 });
    }
    const n = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3();
    A.reach = () => {
      A.root.updateMatrixWorld(true);
      for (const { tip, tri, top, end } of reach) {
        tip.getWorldPosition(t); tri.localToWorld(q.copy(top));
        n.set(0, 1, 0).transformDirection(tri.matrixWorld);
        const dy = Math.abs(n.y) > 1e-3 ? (n.dot(q) - n.x * t.x - n.z * t.z) / n.y - t.y : q.y - t.y;
        end.position.copy(A.root.worldToLocal(t.set(t.x, t.y + Math.max(0.05, dy), t.z)));
      }
    };
  }

  // ----- Mk V: the singularity dish (supplied model) -----
  // The file's own beams, central column, singularity and accretion disk are hidden: its twelve station beams become the
  // extractors' kind of laser, from each lens up to the ring above it (the file scales each beam to keep contact as the
  // dish tilts, so the laser follows that length), and a thicker one rises from the centre to the black hole. The
  // file's output hatch gives way to the page's, so every Mk has the same one.
  function dishFor(A) {
    const hideM = o => { if (o?.isMesh) { o.material = o.material.clone(); o.material.visible = false; } };
    for (const n of ['singularity', 'accretion_disk', 'collector', 'energy_output']) hideM(A.model.getObjectByName(n));
    A.tips = []; A.extraBeams = [];
    for (let i = 1; i <= 12; i++) {
      const b = A.model.getObjectByName(`beam_${String(i).padStart(2, '0')}`); if (!b) continue;
      hideM(b); b.geometry.computeBoundingBox();
      const tip = new THREE.Object3D(), end = new THREE.Object3D(); end.position.y = b.geometry.boundingBox.max.y; b.add(tip, end);
      A.extraBeams.push({ tip, target: end, endR: 0, wide: 3 });
    }
    const col = A.model.getObjectByName('collector'), base = new THREE.Object3D(); base.position.copy(col.position); col.parent.add(base);
    A.extraBeams.push({ tip: base, target: 'hole', endR: null, wide: 5 });
  }

  // ----- Tier 5: the extractors' black hole in place of the file's stepped core -----
  function blackHoleFor(A) {
    const core = A.model.getObjectByName('gravity_core') ?? A.model.getObjectByName('singularity');
    for (const n of ['gravity_core', 'warped_light', 'shear_orbit']) { const o = A.model.getObjectByName(n); if (o) o.visible = false; }
    const inst = { A: accent(A.T.accent), turn: { value: 0 } };
    const dish = core.name === 'singularity', r = dish ? 1.7 : 1.6, hole = blackHole(inst, { y: 0, r, disc: dish ? 3.6 : 4.4, tilt: 0.2, hot: 0xffecff });
    if (dish) core.add(hole.core);                       // the dish file lifts its singularity as it deploys; the hole rides on it
    else { hole.core.position.copy(core.position); core.parent.add(hole.core); }
    A.hole = hole; hole.rWorld = r * (A.T.scale ?? 1);
  }

  // ----- Tier 4 and 5: stabilisation lasers -----
  // The lasers fire from the lamp at the peak of each petal: Mk V's from the file's own lamps, Mk IV's from the page's
  // petals (eight in all). Points were read from the files' emission masks (lamp centres in
  // the part's own space). Tier 5's run to the black hole; Tier 4's all meet at the top of the focus pillar, its lit
  // tip, so they hold their aim whatever the yaw and the tilt of either bank. Beams live on the array's root.
  const LAMPS = {
    4: { parts: ['petal_01', 'petal_02', 'petal_03', 'petal_04', 'petal_05', 'petal_06'], at: [[0, 1.66, 9.2]] },
    5: { parts: ['beacon_1', 'beacon_2', 'beacon_3', 'beacon_4'], at: [[0, 0, 0]] },
  };
  // Drawn like the extractors' lasers: a square beam of four layers (a solid hot core and three fading additive shells),
  // rings that slide along it from the lamp to the target, and a glow at each end. Thinner, as these only hold a field.
  function stabilisers(A) {
    const hue = new THREE.Color(A.T.accent), hot = hue.clone().lerp(new THREE.Color(0xffffff), 0.75), list = [], L = LAMPS[A.tier];
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, unit = new THREE.BoxGeometry(), W = 0.028;
    const shells = [[1.5, hot, 1], [3, hue, 0.5], [5, hue, 0.14], [7, hue, 0.04]].map(([w, color, opacity]) => ({ w: w * W, opacity, mat: new THREE.MeshBasicMaterial(opacity === 1 ? { color } : { color, opacity, ...add }) }));
    const ringMat = new THREE.MeshBasicMaterial({ color: hot, ...add }), ringGeo = new THREE.TorusGeometry(1, 0.08, 4, 16);
    const glowMat = new THREE.SpriteMaterial({ map: flareTexture(), color: hue, ...add });
    const target = A.hole ? A.hole.core : A.sun?.core;
    const tips = A.tips ?? L.parts.flatMap(name => L.at.map(([x, y, z]) => {
      const tip = new THREE.Object3D(); tip.position.set(x, y, z); A.model.getObjectByName(name).add(tip); return tip;
    }));
    const pairs = [...tips.map(tip => ({ tip, target, endR: null })), ...(A.extraBeams ?? []).map(p => ({ ...p, target: p.target === 'hole' ? target : p.target }))];
    {
      for (const { tip, target, endR, wide = 1 } of pairs) {
        const beam = new THREE.Group(); beam.renderOrder = 6; A.root.add(beam);
        const layers = shells.map(sh => { const b = new THREE.Mesh(unit, sh.mat); b.userData.w = sh.w * wide; beam.add(b); return b; });
        const rings = [0, 1].map(() => { const r = new THREE.Mesh(ringGeo, ringMat.clone()); r.rotation.x = Math.PI / 2; beam.add(r); return r; });
        const ends = [0, 1].map(() => { const g = new THREE.Sprite(glowMat); A.root.add(g); return g; });
        list.push({ tip, target, endR, wide, beam, layers, rings, ends });
      }
    }
    A.beams = { list, shells, glowMat };
  }
  let flareTex;
  function flareTexture() {             // the same soft glow the extractors' laser uses
    if (flareTex) return flareTex;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffffffff'); g.addColorStop(0.3, '#ffffff6e'); g.addColorStop(0.6, '#ffffff1a'); g.addColorStop(1, '#ffffff00');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (flareTex = new THREE.CanvasTexture(c));
  }
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), dir = new THREE.Vector3(), up = V(0, 1, 0);
  function drawBeams(A, power) {
    if (!A.beams) return;
    const { list, shells, glowMat } = A.beams, flick = 1 + 0.08 * Math.sin(time * 26), soft = 0.85 + 0.15 * Math.sin(time * 3.1);
    shells.forEach(sh => { if (sh.opacity < 1) sh.mat.opacity = sh.opacity * soft; });
    glowMat.opacity = 0.6 * power;
    A.root.updateMatrixWorld(true);
    const endR = A.hole ? A.hole.rWorld * 0.95 : A.sun ? A.sun.rWorld * 1.05 : 0;
    A.reach?.();
    for (const { tip, target, endR: own, wide, beam, layers, rings, ends } of list) {
      const on = power > 0.01; beam.visible = on; ends.forEach(e => e.visible = on);
      if (!on) continue;
      A.root.worldToLocal(tip.getWorldPosition(pa)); A.root.worldToLocal(target.getWorldPosition(pb));
      dir.subVectors(pb, pa); const full = dir.length(); dir.normalize();
      const len = Math.max(0.1, full - (own ?? endR)) * Math.min(1, power * 1.4);   // grows out of the lamp as it powers on, stops at the surface
      beam.position.copy(pa); beam.quaternion.setFromUnitVectors(up, dir);
      for (const b of layers) { const w = b.userData.w * flick * (0.6 + 0.4 * power); b.scale.set(w, len, w); b.position.y = len / 2; }
      rings.forEach((r, i) => { const f = (time * 0.9 + i / 2) % 1; r.position.y = f * len; r.scale.setScalar((0.09 + 0.12 * Math.sin(Math.PI * f)) * Math.sqrt(wide)); r.material.opacity = Math.min(1, f * 8, (1 - f) * 6) * power; });
      ends[0].position.copy(pa); ends[0].scale.setScalar(0.6 * soft * Math.sqrt(wide));
      ends[1].position.copy(pa).addScaledVector(dir, len); ends[1].scale.setScalar(0.8 * soft * Math.sqrt(wide));
    }
  }



  // ----- the build's forming edge -----
  // As in the extractors' build, the model is cut away above a rising level and glows in the tier's colour along the cut.
  function seamed(m, A) {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (sh, r) {
      before.call(this, sh, r);
      Object.assign(sh.uniforms, A.seam);
      sh.vertexShader = 'varying vec3 vSeamP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vSeamP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform vec2 uSeam; uniform vec3 uSeamCol; varying vec3 vSeamP;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uSeamCol * (1.0 - smoothstep(0.0, uSeam.y, uSeam.x - vSeamP.y)) * 1.5;');
    };
    m.customProgramCacheKey = () => key + '|seam';
    return m;
  }

  // ----- tier colours -----
  // The files come in their own colours; the page repaints every coloured pixel of the atlas and the emission mask in the
  // tier's colour (the extractors' colours: yellow, green, cyan, orange, purple), keeping its brightness, so the trim, the
  // lights and the collector cells all match the Mk. Cells (the files' blue) keep a slightly deeper shade than the trim.
  const tinted = new Map();
  function tint(m, hex) {
    for (const slot of ['map', 'emissiveMap']) {
      const src = m[slot]; if (!src || !src.image) continue;
      const key = src.uuid + hex; if (!tinted.has(key)) tinted.set(key, recolour(src, hex));
      m[slot] = tinted.get(key);
    }
  }
  function recolour(src, hex) {
    const img = src.image, cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height), px = d.data, to = new THREE.Color(hex), hsl = {}; to.getHSL(hsl);
    const H = hsl.h * 360;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), c = mx - mn;
      if (mx < 0.12 || c / mx < 0.25) continue;                                  // greys and near-black stay as they are
      let h = mx === r ? ((gg - b) / c) % 6 : mx === gg ? (b - r) / c + 2 : (r - gg) / c + 4; h = (h * 60 + 360) % 360;
      const cell = h > 195 && h < 255, s = c / mx * (cell ? 0.9 : 1), v = mx * (cell ? 0.9 : 1);
      const k = n => { const q = (n + H / 60) % 6; return v - v * s * Math.max(0, Math.min(q, 4 - q, 1)); };
      px[i] = k(5) * 255; px[i + 1] = k(3) * 255; px[i + 2] = k(1) * 255;
    }
    g.putImageData(d, 0, 0);
    const t = src.clone(); t.source = new THREE.Source(cv); t.needsUpdate = true; return t;   // its own source: a clone shares the original's
  }

  // ----- Tier 4: a sun held in the focus at the top of the pillar -----
  // The Quantum Extractor's own star (star.js, as the mod draws it): a true sphere with a boiling surface, a corona that
  // faces the viewer, and flares of specks (arches, jets and a thin wind). The lasers meet on it.
  function sunFor(A) {
    // where the six-petal file holds its gravity core; that core and its light effects give way to the sun
    const focus = A.model.getObjectByName('gravity_core'), r = 1.15, core = new THREE.Group();
    for (const n of ['gravity_core', 'warped_light', 'shear_orbit']) A.model.getObjectByName(n).visible = false;
    core.position.copy(focus.position); focus.parent.add(core);
    const star = makeStar(THREE, { radius: r, color: TIERS[4].accent, camera });
    core.add(star.core);
    const light = new THREE.PointLight(0xffa040, 12, 12, 2); core.add(light);
    A.sun = { core, r, rWorld: r * (A.T.scale ?? 1), tick: (dt, power) => star.tick(dt, power), parts: [star.core, light] };
  }

  function convexHull(pts) {             // monotone chain, on [x, z] pairs
    pts = [...new Map(pts.map(p => [p.join(), p])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
    for (const p of pts) { while (lo.length > 1 && cross(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
    for (const p of pts.slice().reverse()) { while (hi.length > 1 && cross(hi.at(-2), hi.at(-1), p) <= 0) hi.pop(); hi.push(p); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }
  function inside(h, x, z) {
    for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false; }
    return true;
  }
  // ----- mockup block builds: every block the deployed, flat array passes through, by part -----
  function voxelise(A) {
    const s = A.T.size, model = A.model;
    A.nodes.forEach((n, i) => { n.position.copy(A.rest[i][0]); n.quaternion.copy(A.rest[i][1]); n.scale.copy(A.rest[i][2]); });
    for (const p of A.pitch) p.rotation.x = 0;
    model.updateMatrixWorld(true);
    // Collectors are thin and some are curved, so their samples spread over two or three layers: each column of
    // cell blocks keeps only the layer most of its samples fell in, giving one-block-thick panels.
    const cells = new Map(), cellHits = new Map(), put = (x, y, z, k) => {
      if (x < 0 || z < 0 || x >= s || z >= s || y < 0) return;
      if (k === 'P') { const col = `${x},${z}`, c = cellHits.get(col) ?? new Map(); c.set(y, (c.get(y) ?? 0) + 1); cellHits.set(col, c); return; }
      const key = `${x},${y},${z}`, was = cells.get(key);
      if (!was || RANK[k] > RANK[was]) cells.set(key, k);
    };
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
    model.traverse(o => {
      if (!o.isMesh || !o.material.visible) return;
      let k = 'F';
      for (let n = o; n && n !== model; n = n.parent) { const hit = KIND.find(([re]) => re.test(n.name)); if (hit) { k = hit[1]; break; } }
      const pos = o.geometry.attributes.position, idx = o.geometry.index, M = o.matrixWorld;
      const count = idx ? idx.count : pos.count;
      for (let i = 0; i < count; i += 3) {
        const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
        a.fromBufferAttribute(pos, i0).applyMatrix4(M); b.fromBufferAttribute(pos, i1).applyMatrix4(M); c.fromBufferAttribute(pos, i2).applyMatrix4(M);
        const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.3));
        for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
          p.copy(a).multiplyScalar(1 - (u + v) / n).addScaledVector(b, u / n).addScaledVector(c, v / n);
          put(Math.floor(p.x + s / 2), Math.floor(p.y + 1e-4), Math.floor(p.z + s / 2), k);
        }
      }
    });
    // Collectors become one flat layer that is easy to build: every cell inside the outline of all the collectors (its
    // convex hull, so no petal notches or gaps), on the layer most collector cells fall in. Core parts keep their place.
    const tally = new Map(), cols = [];
    for (const [col, ys] of cellHits) {
      const [x, z] = col.split(',').map(Number), y = [...ys].sort((u, v) => v[1] - u[1])[0][0];
      tally.set(y, (tally.get(y) ?? 0) + 1); cols.push([x, z]);
    }
    if (cols.length) {
      const layer = [...tally].sort((u, v) => v[1] - u[1])[0][0], hull = convexHull(cols.flatMap(([x, z]) => [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]]));
      for (let x = 0; x < s; x++) for (let z = 0; z < s; z++) {
        if (!inside(hull, x + 0.5, z + 0.5)) continue;
        const key = `${x},${layer},${z}`, was = cells.get(key);
        if (!was || was === 'F') cells.set(key, 'P');
      }
    }
    // One black hole and one solar focus per machine, a single block where the part's centre is.
    for (const [part, k] of [['gravity_core', A.tier === 4 ? 'S' : 'B'], ['singularity', 'B'], ['solar_focus', 'S'], ['sun_focus', 'S']]) {
      if (part === 'gravity_core' && k === 'S') for (const [key, was] of cells) if (was === 'B') cells.delete(key);   // Mk IV holds a sun there
      const node = model.getObjectByName(part); if (!node) continue;
      for (const [key, was] of cells) if (was === k) cells.delete(key);
      const w = node.getWorldPosition(new THREE.Vector3());
      cells.set(`${Math.floor(w.x + s / 2)},${Math.floor(w.y + (k === 'S' ? 0.2 : 0))},${Math.floor(w.z + s / 2)}`, k);
    }
    const mid = Math.floor(s / 2);
    cells.set(`${mid},0,0`, 'O'); cells.set(`${mid},0,1`, 'D');      // the port on the front edge, the controller behind it
    A.nodes.forEach((n, i) => { n.position.copy(A.rest[i][0]); n.quaternion.copy(A.rest[i][1]); n.scale.copy(A.rest[i][2]); });
    return [...cells].map(([key, k]) => { const [x, y, z] = key.split(',').map(Number); return { x, y, z, k }; }).sort((u, v) => u.y - v.y);
  }
  // Drawn as one instanced box per block kind, so the build can take blocks away one by one.
  function blockView(A) {
    const s = A.T.size, group = new THREE.Group(), kinds = new Map(), m = new THREE.Matrix4();
    for (const bl of A.blocks) { if (!kinds.has(bl.k)) kinds.set(bl.k, []); kinds.get(bl.k).push(bl); }
    const box = new THREE.BoxGeometry(1, 1, 1);
    const meshes = [...kinds].map(([k, list]) => {
      const key = KEY[k], glass = key.opacity !== undefined, glow = key.glow ? { emissive: 0xffffff, emissiveMap: faceTexture(k), emissiveIntensity: key.glow } : {};
      const mat = glass
        ? new THREE.MeshStandardMaterial({ map: faceTexture(k), transparent: true, roughness: 0.5, metalness: 0, depthWrite: false, ...glow })
        : new THREE.MeshStandardMaterial({ map: faceTexture(k), roughness: 0.6, metalness: k === 'F' ? 0.35 : 0.1, ...glow });
      const mesh = new THREE.InstancedMesh(box, mat, list.length); mesh.renderOrder = glass ? 2 : 0;
      list.forEach((bl, i) => { m.makeTranslation(bl.x + 0.5 - s / 2, bl.y + 0.5, bl.z + 0.5 - s / 2); mesh.setMatrixAt(i, m); });
      group.add(mesh); return { mesh, list };
    });
    // The build, as the extractors do it: the controller lights up, then the blocks are drawn into the array from the top
    // down, each turning and shrinking toward the middle while a spark carries it in, spiralling to the array's heart.
    const all = []; meshes.forEach(({ mesh, list }) => list.forEach((bl, i) => all.push({ mesh, i, k: bl.k, p: V(bl.x + 0.5 - s / 2, bl.y + 0.5, bl.z + 0.5 - s / 2) })));
    let top = 0; for (const b of all) top = Math.max(top, b.p.y);
    const seed = n => (Math.sin(n * 127.1 + 311.7) * 43758.5453 % 1 + 1) % 1;
    all.forEach((b, n) => { b.order = b.k === 'D' ? 1 : clamp((top - b.p.y) / Math.max(top, 1) * 0.86 + seed(n * 3 + 1) * 0.12, 0, 0.98); });
    const ctrl = meshes.find(x => x.list[0].k === 'D')?.mesh.material, ctrlGlow = ctrl?.emissiveIntensity ?? 0;
    const heart = V(0, Math.max(1, A.T.h * 0.4), 0), [a0, a1] = [0.4, 2.3], life = 0.42, dummy = new THREE.Object3D();
    const N = Math.min(all.length, 90 + s * 22), sp = [];
    for (let j = 0; j < N; j++) {
      const blk = all[Math.floor(seed(j * 7 + 3) * all.length)], born = a0 + (a1 - a0 - life) * blk.order + seed(j * 7 + 4) * 0.25;
      sp.push({ p: blk.p, born, life: 0.7 + seed(j * 7 + 5) * 0.6, r0: Math.hypot(blk.p.x, blk.p.z), a0: Math.atan2(blk.p.z, blk.p.x), lift: 0.3 + seed(j * 7 + 6) * 0.9 });
    }
    const pPos = new Float32Array(N * 3), pCol = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.28 + s * 0.012, map: flareTexture(), vertexColors: true, ...add }));
    sparks.frustumCulled = false; sparks.renderOrder = 6;
    // a glow on the ground under the forming array and a ring of light around it
    const padR = s * 0.62, col = new THREE.Color(A.T.accent), hot = col.clone().lerp(new THREE.Color(0xffffff), 0.6), c = new THREE.Color();
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flareTexture(), color: col, ...add }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 72, 1), new THREE.MeshBasicMaterial({ color: col, ...add, side: THREE.DoubleSide }));
    for (const m of [glow, ring]) { m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 4; }
    const fx = new THREE.Group(); fx.add(sparks, glow, ring);     // outside `group`, so they stay on when the blocks are gone
    // mode: 'blueprint' (every block in place), 'build' (drawn in by build time bt), anything else hides all
    function set(mode, bt) {
      group.visible = mode === 'blueprint' || (mode === 'build' && bt < a1 + 0.2);
      fx.visible = mode === 'build';
      if (mode !== 'build' && mode !== 'blueprint') return;
      if (mode === 'blueprint' && set.was === 'blueprint') return;     // in place already
      set.was = mode;
      for (const b of all) {
        const st = a0 + (a1 - a0 - life) * b.order, e = mode === 'build' ? smooth(span(bt, st, st + life)) : 0;
        dummy.position.copy(b.p).lerp(heart, e * 0.3); dummy.rotation.set(0, e * 1.4, 0); dummy.scale.setScalar(Math.max(1 - e, 1e-4));
        dummy.updateMatrix(); b.mesh.setMatrixAt(b.i, dummy.matrix);
      }
      for (const { mesh } of meshes) mesh.instanceMatrix.needsUpdate = true;
      if (ctrl) ctrl.emissiveIntensity = mode === 'build' ? ctrlGlow * (1 + 5 * span(bt, 0, 0.5) * (0.6 + 0.4 * Math.sin(bt * 14))) : ctrlGlow;
      if (mode !== 'build') return;
      sp.forEach((q, j) => {
        const k = span(bt, q.born, q.born + q.life), e = smooth(k), on = k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
        const r = q.r0 + (0.15 - q.r0) * e, ang = q.a0 + 2.4 * e;
        pPos[j * 3] = Math.cos(ang) * r; pPos[j * 3 + 1] = q.p.y + (heart.y - q.p.y) * e + Math.sin(Math.PI * k) * q.lift; pPos[j * 3 + 2] = Math.sin(ang) * r;
        c.copy(col).lerp(hot, e * 0.6).multiplyScalar(on * 1.3); pCol[j * 3] = c.r; pCol[j * 3 + 1] = c.g; pCol[j * 3 + 2] = c.b;
      });
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      const end = B_BLOCKS + B_SCAN + B_PORT, g = Math.min(span(bt, 0.2, 0.8), 1 - span(bt, end - 0.6, end + 0.4)) * 0.55, k = Math.min(span(bt, 0.3, 1.0), 1 - span(bt, end - 1.2, end));
      glow.visible = g > 0.001; ring.visible = k > 0.001;
      glow.material.opacity = g; glow.scale.setScalar(padR * 2.6);
      ring.material.opacity = k * 0.7; ring.scale.setScalar(padR * (0.97 + 0.03 * Math.sin(bt * 9)));
    }
    return { group, fx, set, count: A.blocks.length };
  }

  // ----- poses -----
  // The deploy and fold clips are retimed into two stages: lift tracks (scale and position) and turning tracks (the
  // collectors and the pitch frame). Every turning track uses one shared curve, so all collectors open in tandem.
  function sample(A, name, t) {
    const c = A.clips[name]; if (!c) return;
    t = clamp(t, 0, c.duration);
    for (const k of c.tracks) {
      const v = k.it.evaluate(t);
      if (k.prop === 'quaternion') k.node.quaternion.fromArray(v); else k.node[k.prop].fromArray(v);
    }
  }
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function staged(A, lift, open) {                         // 0 = folded, 1 = deployed hold pose; open may be a function of a part's order
    for (const k of A.clips.deploy.tracks) {
      if (k.prop === 'quaternion') k.node.quaternion.slerpQuaternions(qa.fromArray(k.first), qb.fromArray(k.last), typeof open === 'function' ? open(k.order ?? 0) : open);
      else for (let i = 0; i < 3; i++) k.node[k.prop].setComponent(i, k.first[i] + (k.last[i] - k.first[i]) * lift);
    }
  }
  // Moves in the extractors' manner: each stage is a firm mechanical move that runs a little past its mark and settles
  // (their `back` ease). The supports lift first; then the collectors unfold from the middle outward, every part at the
  // same distance from the centre together (so a ring, or a set of petals, opens in tandem). Folding runs the other way,
  // outer parts first, with no overshoot, and the supports sink last.
  const inOut = k => k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
  // order 0..1 opens from the centre out; the tilt (order above 1) comes once the collectors are open, and goes first in a fold
  const deployCurve = t => [back(span(t, 0, 1.7)), order => order > 1 ? back(span(t, 3.6, 4.95)) : back(span(t, 1.45 + order, 3.05 + order))];
  const foldCurve = t => [1 - inOut(span(t, 3.1, FOLD)), order => 1 - inOut(order > 1 ? span(t, 0, 1.2) : span(t, 0.9 + (1 - order), 2.5 + (1 - order)))];
  const inv = new THREE.Matrix4(), tmp = new THREE.Vector3();
  function squeeze(A) {
    A.yaw.scale.setScalar(1); A.model.updateMatrixWorld(true);
    inv.copy(A.model.matrixWorld).invert();
    let far = 0;
    for (const { mesh, p } of A.corners) { tmp.copy(p).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv); far = Math.max(far, Math.abs(tmp.x), Math.abs(tmp.z)); }
    A.yaw.scale.setScalar(Math.min(1, (A.T.size / 2 / (A.T.scale ?? 1) - 0.001) / Math.max(1, far)));
  }
  const upAxis = new THREE.Vector3(0, 1, 0), RING_TURN = Math.PI * 2 / 40;   // Mk V's rings: one turn in 40 s
  function pose(A) {
    A.nodes.forEach((n, i) => { n.position.copy(A.rest[i][0]); n.quaternion.copy(A.rest[i][1]); n.scale.copy(A.rest[i][2]); });
    switch (phase) {
      case 'folded': case 'closed': case 'b_blocks': case 'b_scan': case 'b_port': staged(A, 0, 0); break;
      case 'deploy': staged(A, ...deployCurve(clock)); break;
      case 'acquire': sample(A, 'acquire', clock); break;
      case 'track': sample(A, 'sun_track', clock % TRACK); break;
      case 'fold': staged(A, ...foldCurve(clock)); break;
      case 'toHold': break;                                       // the rest pose is the hold pose fold starts from
      case 'test': sample(A, A.clips[testClip] ? testClip : 'cycle', clock % 6); break;
      case 'manual': {
        A.yaw.rotation.y = deg(aim.yaw);
        for (const p of A.pitch) {
          const side = p.name.endsWith('_left') ? aim.left : p.name.endsWith('_right') ? aim.right : aim.tilt;
          p.rotation.x = -deg(clamp(mode === 'all' && A.pitch.length > 1 ? aim.tilt : side, -A.limit, A.limit));
        }
        break;
      }
    }
    for (const n of A.follow) n.quaternion.copy(A.yaw.quaternion);
    if (A.rotors.length && (phase === 'track' || phase === 'manual')) for (const r of A.rotors) r.node.quaternion.setFromAxisAngle(upAxis, r.sign * A.spin);
    if (blend && A.snap) {
      const k = smooth(clamp(clock / blend.dur, 0, 1));
      A.nodes.forEach((n, i) => { const [p, q, s] = A.snap[i]; n.position.lerpVectors(p, n.position, k); n.quaternion.slerpQuaternions(q, n.quaternion.clone(), k); n.scale.lerpVectors(s, n.scale, k); });
    }
  }

  // ----- what is on show for the phase: blocks, the scan, the port, lasers -----
  function dress(A, dt) {
    const bp = show3 === 'blueprint', building = show3 === 'build';
    // one build clock across the three build phases; past the build it stands at the end
    const inBuild = building && ['b_blocks', 'b_scan', 'b_port'].includes(phase);
    const bt = !inBuild ? 1e3 : phase === 'b_blocks' ? clock : phase === 'b_scan' ? B_BLOCKS + clock : B_BLOCKS + B_SCAN + clock;
    A.model.visible = !bp;
    A.blockView.fx.parent || A.holder.add(A.blockView.fx);
    A.blockView.set(bp ? 'blueprint' : inBuild ? 'build' : 'off', bt);
    // the array forms from the base up behind a glowing edge (1.4 to 3.6 s)
    const level = bt < 3.7 ? -0.05 + (A.T.h + 1.8) * smooth(span(bt, 1.4, 3.6)) : 1e4;
    A.cut.constant = level; A.seam.uSeam.value.x = level;
    // the head rises out of the column and turns into line as it forms, settling a little past its place
    if (inBuild && bt < 4.2) {
      const k = 1 - back(span(bt, 2.6, 3.8));
      A.yaw.position.y -= k * (A.T.sink ?? 0.8) / A.yaw.parent.getWorldScale(tmp).y; A.yaw.rotateY(k * Math.PI / 2);
      for (const n of A.follow) n.quaternion.copy(A.yaw.quaternion);
    }
    // The output hatch is always on the base. It forms with the base, then powers on (3.9 to 5.0 s): the coupling slides
    // out of its recess and the lights come up.
    const on = inBuild ? smooth(span(bt, 3.9, 5.0)) : 1, P = A.port.userData.power;
    A.port.position.y = A.port.userData.base;
    P.coupling.position.z = P.z[0] + (1 - on) * 0.14; P.core.position.z = P.z[1] + (1 - on) * 0.14;
    P.lit.emissiveIntensity = 0.1 + 1.4 * on; P.hot.emissiveIntensity = 0.1 + 1.6 * on;
    A.port.userData.flow.forEach((b, i) => { const w = 0.5 + 0.5 * Math.cos(2 * Math.PI * (time * 0.9 - i / 4)); b.scale.set(0.4 + 0.6 * w, 1, 1); b.visible = on > 0.6; });
    // the stored sun and the black hole are lit last: they swell out of a point once the column round them has formed
    const born = inBuild ? back(span(bt, 3.5, 4.4)) : 1;
    if (A.sun) { const show = born > 0.001; A.sun.parts.forEach(o => o.visible = show); A.sun.core.scale.setScalar(Math.max(born, 1e-3)); if (show) A.sun.tick(dt, A.lit); }
    if (A.hole) { A.hole.core.visible = born > 0.001; A.hole.core.scale.setScalar(Math.max(born, 1e-3)); A.hole.tick({ charge: 0.4 + 0.3 * A.lit }, time, dt); }
    if (phase === 'track' || phase === 'manual') A.spin += dt * RING_TURN;
    // Mk V's dish floats on its lasers, so they stay on whenever it is built (they light as the hatch powers on)
    const want = ['acquire', 'track', 'manual', 'test', 'toHold'].includes(phase) || (A.extraBeams && !['b_blocks', 'b_scan'].includes(phase)) ? 1 : 0;
    A.lit += (want - A.lit) * Math.min(1, dt * (want ? 2.5 : 6));
    drawBeams(A, bp ? 0 : A.lit);
  }

  // ----- the sequence -----
  function advance(dt) {
    if (!arrays.length || !arrays.every(a => a.ready)) return;
    clock += dt;
    if (blend && clock >= blend.dur && phase !== 'toHold') blend = null;
    if (show3 === 'blueprint') return;
    if (phase === 'folded' && clock >= HOLD) setPhase('deploy');
    else if (phase === 'b_blocks' && clock >= B_BLOCKS) setPhase('b_scan');
    else if (phase === 'b_scan' && clock >= B_SCAN) setPhase('b_port');
    else if (phase === 'b_port' && clock >= B_PORT) setPhase('deploy');
    else if (phase === 'deploy' && clock >= DEPLOY) { if (after === 'manual') { after = null; setPhase('manual'); } else setPhase('acquire'); }
    else if (phase === 'acquire' && clock >= ACQUIRE) setPhase('track');
    else if (phase === 'track' && show3 === 'build' && clock >= RUN && !params.get('sphase')) setPhase('b_blocks');
    else if (phase === 'toHold' && clock >= blend.dur) { blend = null; setPhase('fold'); }
    else if (phase === 'fold' && clock >= FOLD) setPhase('closed');
  }

  // ----- controls -----
  const bar = $('.bar'), minerTier = $('#tier'), minerOptions = minerTier.nextElementSibling;
  const section = document.createElement('div');
  section.className = 'group'; section.id = 'section';
  section.innerHTML = '<span>Machine</span><button data-s="miners" aria-pressed="true">Quantum Extractors</button><button data-s="solar" aria-pressed="false">Dyson Arrays</button>';
  bar.prepend(section);
  const panel = document.createElement('div');
  panel.id = 'solarbar'; panel.hidden = true; panel.style.display = 'contents';
  panel.innerHTML = `
    <div class="group" id="stier"><span>Tier</span>${[1, 2, 3, 4, 5].map(n => `<button data-tier="${n}">Mk ${['I', 'II', 'III', 'IV', 'V'][n - 1]}</button>`).join('')}<button data-tier="all">Line-up</button></div>
    <div class="group" id="smove"><span>Motion</span>
      <button data-m="deploy" title="Start folded with the base showing, lift the supports, open every collector together, swing east, then track the sun">Deploy</button>
      <button data-m="track" title="Follow the sun through one day, compressed into 12 seconds">Track sun</button>
      <button data-m="fold" title="Return to the front pose, close the collectors, then lower the supports">Fold</button>
      <button data-m="manual" title="Aim the head and tilt the collectors by hand">Manual aim</button>
      <button data-m="test" id="stest" title="Mk IV: the pitch demo, both banks or one bank at a time">Bank test</button>
    </div>
    <div class="group" id="sbank" hidden><span>Banks</span>
      <button data-b="sync" aria-pressed="true">Both</button><button data-b="left_only">Left</button><button data-b="right_only">Right</button>
    </div>
    <div class="group" id="saim" hidden>
      <label class="aimk">Yaw <input type="range" id="ayaw" min="-180" max="180" step="1" value="0"><output id="oyaw">0°</output></label>
      <label class="aimk" id="ltilt">Tilt <input type="range" id="atilt" min="-22" max="22" step="0.5" value="22"><output id="otilt">22°</output></label>
      <label class="aimk" id="lleft" hidden>Left bank <input type="range" id="aleft" min="-22" max="22" step="0.5" value="22"><output id="oleft">22°</output></label>
      <label class="aimk" id="lright" hidden>Right bank <input type="range" id="aright" min="-22" max="22" step="0.5" value="22"><output id="oright">22°</output></label>
      <button id="areset">Reset aim</button>
    </div>
    <div class="group"><button id="sbp" aria-pressed="false" title="Mockup block builds, in placeholder blocks">Blueprints</button><button id="sbuild" aria-pressed="false" title="Watch the block build turn into the array, then deploy">Build</button>
      <button id="sguide" aria-pressed="true">Scale guide</button><button id="sspin" aria-pressed="true">Auto rotate</button></div>`;
  bar.insertBefore(panel, bar.querySelector('.hint'));
  const style = document.createElement('style');
  style.textContent = `#solarbar[hidden],.aimk[hidden]{display:none!important} .group[hidden]{display:none!important}
    .aimk{display:flex;align-items:center;gap:6px;color:var(--dim);font:600 11px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase}
    .aimk input{width:130px;accent-color:#42ffff} .aimk output{color:var(--ink);width:44px;text-align:right;text-transform:none}`;
  document.head.append(style);

  const press = (sel, on) => { for (const b of document.querySelectorAll(sel)) b.setAttribute('aria-pressed', on(b)); };
  function syncButtons() {
    const bp = show3 === 'blueprint';
    press('#smove button', b => !bp && (b.dataset.m === phase || (b.dataset.m === 'deploy' && ['folded', 'deploy', 'acquire', 'b_blocks', 'b_scan', 'b_port'].includes(phase)) || (b.dataset.m === 'fold' && ['toHold', 'fold', 'closed'].includes(phase))));
    $('#smove').hidden = bp;
    $('#saim').hidden = bp || phase !== 'manual';
    $('#sbank').hidden = bp || !(TIERS[mode]?.banks && phase === 'test');
    $('#stest').hidden = !TIERS[mode]?.banks;
    $('#sbp').setAttribute('aria-pressed', bp); $('#sbuild').setAttribute('aria-pressed', show3 === 'build');
    if (active) $('#key').hidden = show3 === 'model';
    lastSub = null;
  }
  function syncAimLimits() {
    const lim = mode === 'all' ? 22 : arrays[0]?.limit ?? 22;
    for (const id of ['atilt', 'aleft', 'aright']) { const r = $('#' + id); r.min = -lim; r.max = lim; }
    const split = !!TIERS[mode]?.banks;
    $('#ltilt').hidden = split; $('#lleft').hidden = $('#lright').hidden = !split;
    resetAim();
  }
  function readAim() {
    aim.yaw = +$('#ayaw').value; aim.tilt = +$('#atilt').value; aim.left = +$('#aleft').value; aim.right = +$('#aright').value;
    for (const k of ['yaw', 'tilt', 'left', 'right']) $('#o' + k).textContent = `${aim[k]}°`;
  }
  function resetAim() {
    const lim = +$('#atilt').max;
    $('#ayaw').value = 0; for (const id of ['atilt', 'aleft', 'aright']) $('#' + id).value = lim;
    readAim();
  }
  for (const id of ['ayaw', 'atilt', 'aleft', 'aright']) $('#' + id).addEventListener('input', readAim);
  $('#areset').addEventListener('click', resetAim);

  $('#smove').addEventListener('click', e => {
    const m = e.target.closest('button')?.dataset.m; if (!m) return;
    if (m === 'deploy') { after = null; setPhase(show3 === 'build' ? 'b_blocks' : phase === 'closed' ? 'deploy' : 'folded'); }
    else if (m === 'fold') { after = null; if (!['toHold', 'fold', 'closed'].includes(phase)) { if (deployed()) setPhase('toHold', 0.8); else setPhase('closed'); } }
    else if (m === 'track') { after = null; if (deployed()) setPhase('track', 0.6); else if (phase === 'closed') setPhase('deploy'); }
    else if (m === 'manual') { if (deployed()) setPhase('manual', 0.5); else { after = 'manual'; if (phase === 'closed' || phase === 'folded') setPhase('deploy'); } }
    else if (m === 'test') { after = null; if (deployed()) setPhase('test', 0.6); }
  });
  $('#sbank').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    testClip = b.dataset.b; press('#sbank button', x => x === b); setPhase('test', 0.4);
  });
  $('#stier').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.tier === 'all' ? 'all' : +b.dataset.tier); });
  $('#sbp').addEventListener('click', () => { show3 = show3 === 'blueprint' ? 'model' : 'blueprint'; restart(); });
  $('#sbuild').addEventListener('click', () => { show3 = show3 === 'build' ? 'model' : 'build'; restart(); });
  $('#sguide').addEventListener('click', e => { guide.visible = !guide.visible; e.currentTarget.setAttribute('aria-pressed', guide.visible); $('#guide').setAttribute('aria-pressed', guide.visible); });
  $('#sspin').addEventListener('click', e => { controls.autoRotate = !controls.autoRotate; e.currentTarget.setAttribute('aria-pressed', controls.autoRotate); $('#spin').setAttribute('aria-pressed', controls.autoRotate); });
  section.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.dataset.s === 'solar' ? enter() : leave(); });
  function restart() {
    after = null; blend = null;
    ctx.ground.visible = show3 !== 'build'; ctx.grass.visible = show3 === 'build';
    setPhase(show3 === 'build' ? 'b_blocks' : 'folded');
  }

  // ----- views -----
  function tag(text, x, y, z, k = 1) { const l = label(text); l.scale.multiplyScalar(k); l.position.set(x, y, z); guide.add(l); }
  function foot(x, s) {
    const h = s / 2, line = new THREE.LineBasicMaterial({ color: 0x42ffff, transparent: true, opacity: 0.55 });
    guide.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([V(x - h, 0.04, -h), V(x + h, 0.04, -h), V(x + h, 0.04, h), V(x - h, 0.04, h)]), line));
  }
  function clearStage() { stage.clear(); guide.clear(); arrays = []; }
  function show(m) {
    mode = m; clearStage();
    let target, dist;
    if (m === 'all') {
      for (const n of [1, 2, 3, 4, 5]) { arrays.push(makeArray(n, LINEUP_X[n])); foot(LINEUP_X[n], TIERS[n].size); tag(`${TIERS[n].name} · ${TIERS[n].size} blocks`, LINEUP_X[n], TIERS[n].h + 2.4, 0, 1.6); }
      target = V(0, 5, 0); dist = 112;
      $('#title').textContent = 'Dyson Array Mk I to V';
    } else {
      const T = TIERS[m], h = T.size / 2;
      arrays.push(makeArray(m, 0)); foot(0, T.size); tag(`${T.size} blocks`, 0, 0.9, h + 0.9, 0.5 + T.size / 36);
      const steve = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.3), new THREE.MeshStandardMaterial({ color: 0x79c10f, roughness: 0.8 }));
      steve.position.set(-h - 1.2, 0.9, 0); guide.add(steve);
      target = V(0, T.h * 0.42, 0); dist = T.size * 2.3 + 9;
      $('#title').textContent = `Dyson Array ${T.name}`;
    }
    scene.fog.density = 0.66 / dist;
    const [yaw0, pitch0] = m === 'all' ? [0, 16] : TIERS[m].view;
    const yaw = deg(+(params.get('yaw') ?? yaw0)), pitch = deg(+(params.get('pitch') ?? pitch0));
    if (params.has('dist')) dist = +params.get('dist');
    for (const a of ['x', 'y', 'z']) if (params.has('t' + a)) target[a] = +params.get('t' + a);   // test renders only
    controls.target.copy(target);
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    press('#stier button', b => b.dataset.tier === String(m));
    restart();
    if (params.get('sphase')) setPhase(params.get('sphase'));
    syncAimLimits();
  }

  let lastSub = null;
  function subline() {
    const T = TIERS[mode], all = mode === 'all';
    if (show3 === 'blueprint') {
      const n = arrays.map(a => a.blocks?.length ?? 0);
      return all ? `Mockup block builds, placeholder blocks · ${arrays.map((a, i) => `${a.T.name} ${n[i].toLocaleString('en-US')}`).join(' · ')} blocks`
        : `Mockup block build, not yet built in the test world · ${T.size} × ${T.size} × ${T.h} blocks · ${n[0].toLocaleString('en-US')} placeholder blocks, see the key`;
    }
    const base = all ? 'One scale · Mk I 5 × 5 × 3, Mk II 7 × 7 × 5, Mk III 15 × 15 × 9, Mk IV 19 × 19 × 12, Mk V 25 × 25 × 15 blocks' : `${T.size} × ${T.size} × ${T.h} blocks · ${T.note}`;
    const hour = Math.floor((6 + (clock % TRACK) / TRACK * 24) % 24);
    const what = {
      b_blocks: 'Build · the controller powers up and the blocks are drawn in', b_scan: 'Build · the array forms from the base up', b_port: 'Build · the energy output on the base powers on',
      folded: 'Folded, base showing', closed: 'Folded away', deploy: clock < 2.1 ? 'Deploying · supports lifting' : 'Deploying · collectors opening together', acquire: 'Swinging east to find the sun',
      track: `Tracking the sun · ${String(hour).padStart(2, '0')}:00`, toHold: 'Returning to the front pose', fold: clock < 2.6 ? 'Folding · collectors closing' : 'Folding · supports lowering',
      manual: 'Manual aim', test: { sync: 'Bank test · both banks', left_only: 'Bank test · left bank only', right_only: 'Bank test · right bank only', cycle: 'Pitch test' }[testClip],
    }[phase];
    return `${what} · ${base}`;
  }

  let minerKey = null;
  const solarKeyHtml = '<b>Placeholder key</b>' + Object.values(SOLAR_KEY).map(k => `<div><span class="swatch" style="background:#${k.color.toString(16).padStart(6, '0')}"></span>${k.block} · ${k.name}</div>`).join('');
  function enter() {
    if (active) return;
    active = true; ctx.clearMiners();
    press('#section button', b => b.dataset.s === 'solar');
    minerKey = $('#key').innerHTML; $('#key').innerHTML = solarKeyHtml;
    minerTier.hidden = minerOptions.hidden = true; panel.hidden = false;
    $('#sguide').setAttribute('aria-pressed', guide.visible); $('#sspin').setAttribute('aria-pressed', controls.autoRotate);
    show(mode);
  }
  function leave() {
    if (!active) return;
    active = false; clearStage();
    press('#section button', b => b.dataset.s === 'miners');
    $('#key').innerHTML = minerKey;
    $('#key').hidden = $('#bp').getAttribute('aria-pressed') !== 'true';
    minerTier.hidden = minerOptions.hidden = false; panel.hidden = true;
    ctx.showMiners();
  }

  function tick(dt) {
    if (!active) return;
    time += dt;
    advance(dt);
    for (const A of arrays) if (A.ready) { pose(A); dress(A, dt); }
    const s = subline(); if (s !== lastSub) { $('#sub').textContent = s; lastSub = s; }
  }

  if (params.get('section') === 'solar') {
    if (params.has('stier')) mode = params.get('stier') === 'all' ? 'all' : +params.get('stier');
    if (params.has('sbp')) show3 = 'blueprint';
    if (params.has('sbuild')) show3 = 'build';
    enter();
  }
  return { tick, enter, leave, get active() { return active; } };
}
