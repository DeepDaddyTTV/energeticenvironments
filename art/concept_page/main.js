// Quantum Extractor tiers, Mk I to Mk V, as animated models that can be compared at one scale.
// Mk I, III, IV and V are the supplied animated model files (.glb, stored as base64 text), each in its tier colour:
// yellow, cyan, orange and purple. Mk II is, for now, the earlier cuboid Mk I model scaled up to Mk II's width, in green.
// Units are Minecraft blocks.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import MK2 from './mk2-standin.js';
import BUILDS from './builds.js';
import { FITTINGS, FITTINGS_TEXTURES, FITTINGS_GLOWS } from './fittings.js';
import { solarSection } from './solar.js';
import { coresSection } from './cores.js';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);   // only used for local test renders
const canvas = $('#view');

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('#fail').style.display = 'grid'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.localClippingEnabled = true;   // fittings folding out of a machine that is building itself are cut where they leave it
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const BG = 0x04101f;
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.FogExp2(BG, 0.011);
const camera = new THREE.PerspectiveCamera(34, 1, 1, 600);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.minDistance = 8; controls.maxDistance = 220;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotate = true; controls.autoRotateSpeed = 0.55;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.add(new THREE.HemisphereLight(0xcdd8ea, 0x15161a, 1.0));
const key = new THREE.DirectionalLight(0xe6eeff, 2.6); key.position.set(16, 30, 12); scene.add(key);
const rim = new THREE.DirectionalLight(0x9db8e6, 0.9); rim.position.set(-20, 12, -18); scene.add(rim);

// ---------- materials ----------
// Pixel noise in world space, 8 texels per block, so every charcoal part shares one texel density.
function pixelated(material, { grid = false } = {}) {
  material.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp;
        float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n=h31(floor(vWp*8.0+1e-3));
        diffuseColor.rgb*=0.80+0.40*n;
        diffuseColor.rgb*=1.0-0.22*step(0.9,h31(floor(vWp*2.0)+7.0));
        ${grid ? 'vec2 g=abs(fract(vWp.xz)-0.5); diffuseColor.rgb*=1.0-0.28*step(0.4375,max(g.x,g.y));' : ''}`);
  };
  return material;
}
// The laser takes the tier's accent colour.
function accent(hex) {
  const c = new THREE.Color(hex);
  return {
    color: c,
    beamCore: new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
    beamGlow: new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
}

// ---------- geometry helpers ----------
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
// Unit-height open cylinder stretched between two points.
const UP = V(0, 1, 0);
function beam(from, to, radius, mat, sides = 6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, sides, 1, true), mat);
  const d = to.clone().sub(from);
  m.position.copy(from).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.clone().normalize());
  m.scale.y = d.length();
  return m;
}

// ---------- ground ----------
const ground = new THREE.Mesh(new THREE.CircleGeometry(260, 64),
  pixelated(new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 1, metalness: 0 }), { grid: true }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
// With "Build" on the machines stand on grass blocks, as in the world.
const grass = new THREE.Mesh(new THREE.CircleGeometry(260, 64),
  pixelated(new THREE.MeshStandardMaterial({ color: 0x4c7a30, roughness: 1, metalness: 0 }), { grid: true }));
grass.rotation.x = -Math.PI / 2; grass.visible = false; scene.add(grass);

// ---------- mining beam ----------
// Lives beside the body, not on it: its top follows the emitter tip as the body moves.
function miningBeam(inst, tip, rad) {
  const core = inst.A.beamCore.clone(), glow = inst.A.beamGlow.clone(), R = rad * 20;
  const a = beam(V(0, 0, 0), V(0, 1, 0), rad, core, 8), b = beam(V(0, 0, 0), V(0, 1, 0), rad * 2.6, glow, 8), slug = beam(V(0, 0, 0), V(0, rad * 9, 0), rad * 2.2, core, 8);
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad * 5, rad * 0.22, 4, 8), core); m.rotation.x = Math.PI / 2; m.rotation.z = Math.PI / 8; inst.root.add(m); return m; });
  const impact = new THREE.Mesh(new THREE.CircleGeometry(R, 32), new THREE.ShaderMaterial({
    uniforms: { uCol: { value: inst.A.color }, uGain: { value: 1 }, uR: { value: R } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uGain, uR; varying vec2 vP; void main(){ float r=length(vP)/uR; gl_FragColor=vec4(uCol*pow(1.0-r,3.0)*0.7*uGain,1.0); }`,
  }));
  impact.rotation.x = -Math.PI / 2; impact.position.y = 0.03;
  const light = new THREE.PointLight(inst.A.color, 20, R * 5, 2); light.position.y = rad * 7;
  inst.root.add(a, b, slug, impact, light);
  return (P, t) => {
    const on = inst.power ?? 1;                                  // off while the machine builds itself
    for (const m of [a, b, slug, impact, light, ...rings]) m.visible = on > 0.002;
    if (on <= 0.002) return;
    const tipY = tip + P.dy, pulse = 0.78 + 0.22 * Math.sin(t * 7.0);
    // The beam is always on. A pulse swells it by about a third and sends a short slug down it.
    for (const [m, k] of [[a, 1.35 + 0.45 * P.fire], [b, 1.2 + 0.4 * P.fire]]) { m.position.y = tipY / 2; m.scale.set(k * on, tipY, k * on); }
    core.opacity = Math.min(1, (0.55 + 0.2 * pulse) * (0.85 + 0.4 * P.fire)); glow.opacity = (0.08 + 0.05 * pulse) * (1 + 1.2 * P.fire);
    slug.visible = P.run >= 0 && P.run <= 1; slug.position.y = Math.max(rad * 4.5, tipY * (1 - P.run));
    rings.forEach((m, i) => { const u = (t * 0.6 + i / 3) % 1; m.position.y = tipY - 0.05 - u * (tipY - 0.12); m.scale.setScalar((0.6 + u * 0.9) * (1 + 0.3 * P.fire)); });
    impact.scale.setScalar(1 + 0.35 * P.fire); impact.material.uniforms.uGain.value = 1 + 1.2 * P.fire;
    light.intensity = 370 * rad * (0.8 + 1.2 * P.fire);
  };
}

// ---------- the cuboid model: the earlier Mk I, now standing in for Mk II in green ----------
// It is a Blockbench-style model: cuboids in sixteenths of a block, textured from a painted pixel atlas.
// `drive` poses a model each frame: body height, joint angles, the size of its lit overlays and how hard its lamps glow.
const pixelTex = new Map();
function pixelTexture(src) {
  if (!pixelTex.has(src)) { const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; pixelTex.set(src, t); }
  return pixelTex.get(src);
}
const lerp = THREE.MathUtils.lerp;
// With "Build" on, these parts of the cuboid model get their own joints, so the build can fold and slide them.
const MK2_ASSEMBLY = ['leg_front_left_base', 'leg_front_right_base', 'leg_rear_left_base', 'leg_rear_right_base', 'support_arm_fl', 'support_arm_fr', 'support_arm_rl', 'support_arm_rr',
  'piston_housing_fl', 'piston_housing_fr', 'piston_housing_rl', 'piston_housing_rr', 'energy_core', 'capacitor_left', 'capacitor_right'];
function cuboidModel(inst, D, emissive, turning, drive) {
  const { cubes, bones, W, H } = D, rad = THREE.MathUtils.degToRad, zero = [0, 0, 0];
  const rig = new THREE.Group(); rig.scale.setScalar(1 / 16); inst.fixed.add(rig);
  const body = new THREE.Group(), fixed = new THREE.Group(), byName = new Map(bones.map(b => [b.name, b]));
  const under = (bone, test) => { while (bone) { if (test(bone.name)) return bone; bone = byName.get(bone.parent); } };
  // The model stores absolute coordinates, so each moving section gets a hinge at its pivot.
  const controlled = new Set(['moving_body', 'stationary_base', ...turning, ...(inst.build ? MK2_ASSEMBLY : [])]);
  for (const b of bones) if (b.rotation.some(Boolean)) controlled.add(b.name);
  const sections = new Map(), joints = [];
  const section = name => {
    if (!name) return rig;
    if (sections.has(name)) return sections.get(name);
    const bone = byName.get(name), parent = section(bone.parent);
    if (!controlled.has(name)) return parent;
    const group = name === 'moving_body' ? body : name === 'stationary_base' ? fixed : new THREE.Group(), hinge = new THREE.Group();
    hinge.position.set(...bone.origin); group.position.copy(hinge.position).negate(); parent.add(hinge); hinge.add(group);
    joints.push({ hinge, name, base: bone.rotation }); (inst.parts ??= new Map()).set(name, hinge);
    sections.set(name, group); return group;
  };
  for (const name of controlled) section(name);
  const batches = new Map(), unit = new THREE.BoxGeometry().attributes, faces = ['east', 'west', 'up', 'down', 'south', 'north'], p = V(0, 0), n = V(0, 0);
  for (const c of cubes) {
    const bone = byName.get(c.b), lit = under(bone, s => s.startsWith('lit_') || s.startsWith('alarm_')), key = lit?.name ?? under(bone, s => controlled.has(s)).name;
    if (!batches.has(key)) batches.set(key, { group: section(key), lit, pivot: lit ? V(...lit.origin) : V(0, 0), xyz: [], nrm: [], uv: [], index: [] });
    const batch = batches.get(key), lo = V(...c.f), hi = V(...c.t), size = hi.clone().sub(lo), centre = lo.add(hi).multiplyScalar(0.5), origin = V(...c.o), rot = new THREE.Euler(...c.r.map(rad), 'ZYX');
    faces.forEach((face, f) => {
      if (!c.uv[face]) return;
      const [u, v, w, h] = c.uv[face], offset = batch.xyz.length / 3;
      for (let j = 0; j < 4; j++) {
        const i = 4 * f + j;
        p.fromBufferAttribute(unit.position, i).multiply(size).add(centre).sub(origin).applyEuler(rot).add(origin).sub(batch.pivot);
        n.fromBufferAttribute(unit.normal, i).applyEuler(rot);
        batch.xyz.push(p.x, p.y, p.z); batch.nrm.push(n.x, n.y, n.z);
        batch.uv.push((u + w * unit.uv.getX(i)) / W, 1 - (v + h * (1 - unit.uv.getY(i))) / H);
      }
      batch.index.push(offset, offset + 2, offset + 1, offset + 2, offset + 3, offset + 1);
    });
  }
  const litParts = [], plain = [];
  for (const [name, batch] of batches) {
    if (name.startsWith('alarm_')) continue;                   // the fault lights stay off here
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(batch.xyz, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(batch.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uv, 2)); geo.setIndex(batch.index);
    const mat = new THREE.MeshStandardMaterial({ map: pixelTexture(D.atlas), emissiveMap: pixelTexture(D.mask), emissive, color: 0xd8d8d8, roughness: 0.6, metalness: 0.15 });
    mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'vec4 em = texture2D(emissiveMap, vEmissiveMapUv); totalEmissiveRadiance *= em.rgb * em.a;'); };
    revealable(inst, mat);
    const mesh = new THREE.Mesh(geo, mat); mesh.name = name; mesh.position.copy(batch.pivot); batch.group.add(mesh);
    (batch.lit ? litParts : plain).push(mesh);
  }
  inst.ticks.push((P, t, dt) => {
    const pose = drive(P, t, dt);
    body.position.y = pose.y;
    for (const j of joints) { const r = pose.rot(j.name) ?? zero; j.hinge.rotation.set(rad(j.base[0] + r[0]), rad(j.base[1] + r[1]), rad(j.base[2] + r[2]), 'ZYX'); }
    for (const m of litParts) { const s = pose.scale(m.name); m.scale.set(s[0], s[1], s[2]); m.visible = s[1] > 0.001; m.material.emissiveIntensity = 0.2 + 1.35 * (pose.glow?.(m.name) ?? s[1]); }
    for (const m of plain) m.material.emissiveIntensity = 0.35 + 0.55 * pose.power;
  });
}

// The cuboid model plays its own animation samples: it rises while it charges and drops as it fires.
function mk1Pulse(u) {
  const tk = Math.min(59.999, u * 60), i = Math.floor(tk), k = tk - i, a = MK2.frames[i], b = MK2.frames[i + 1];
  const fire = tk >= 32 && tk < 47 ? Math.min(1, (tk - 32) / 1.5, (47 - tk) / 4) : 0;
  return { dy: lerp(a.y, b.y, k) / 16, charge: tk < 32 ? lerp(a.scales.lit_lens[1], b.scales.lit_lens[1], k) : 0, fire, run: tk >= 32 && tk < 40 ? (tk - 32) / 8 : -1, a, b, k };
}
function buildMk1(inst) {
  const mix3 = (x, y, k, out) => { out[0] = lerp(x[0], y[0], k); out[1] = lerp(x[1], y[1], k); out[2] = lerp(x[2], y[2], k); return out; }, r = [0, 0, 0], sc = [1, 1, 1];
  cuboidModel(inst, MK2, 0xc4ff8a, [], P => ({
    y: lerp(P.a.y, P.b.y, P.k), power: lerp(P.a.scales.lit_lens[1], P.b.scales.lit_lens[1], P.k),
    rot: name => P.a.rotations[name] ? mix3(P.a.rotations[name], P.b.rotations[name], P.k, r) : null,
    scale: name => mix3(P.a.scales[name], P.b.scales[name], P.k, sc),
  }));
  return { tip: 1.1, beam: 0.05 };
}
// Mk II, for now, is the earlier Mk I model at Mk II's width. The whole machine is scaled as one piece, beam and light included,
// so it keeps that model's proportions and plays its animation.
function buildMk1Scaled(inst) {
  const k = inst.T.size / 5, info = buildMk1(inst), mine = miningBeam(inst, info.tip, info.beam), lights = [];
  inst.root.scale.setScalar(k);
  inst.root.rotation.y = Math.PI;   // its front is north, like the other models: turn it to face the camera, which starts in the south
  const body = inst.parts.get('moving_body').children[0], rest = MK2.frames[0].y;
  addFittings(inst, inst.root, 1 / k, () => (body.position.y - rest) / 16 * k);
  if (inst.build) { inst.root.updateMatrixWorld(true); inst.build.model = assemble(inst, n => inst.parts.get(n), { body: inst.parts.get('moving_body') }); inst.build.ready = true; }
  inst.root.traverse(o => { if (o.isPointLight) { o.distance *= k; lights.push(o); } });
  return { mine: (P, t) => { mine(P, t); for (const l of lights) l.intensity *= k * k; } };
}

// ---------- power intake and item output ----------
// Every tier carries a power intake on top, an item output at its front and a lip the laser comes out of (made by
// tools/make_fittings.py in the mod's repository, from the same files the game reads, painted in each tier's colours).
// The intake stands still, its rim flush with a block, so a cable in the block above sits on it; light runs down its lit
// chevrons into the machine, and the mast under it rides on the lifting body and slides inside it. Items leave from a
// small module round the spot where the laser meets the ground, along a pipe whose couplings light in turn out to the
// hatch at the front edge. The lip is a short nozzle under the lens with a lit rim, riding on the body.
// While a machine builds itself they come out of it once it stands (`deployFittings`): the module lowers out of the
// laser head with the hatch on top of it, the hatch steps off to the front and rides out to the edge on the pipe, which
// runs out of the module behind it; the intake rises out of the top and its rings telescope open; last the lip slides
// down out of the emitter.
const fitTex = {};
const intakeBottom = tier => { const p = FITTINGS[tier].port_terminal.position; let low = Infinity; for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i]); return low; };
const FLOW_SPEED = 0.9;   // runs of light per second, the same as in the game
const flowLevel = (k, t) => { const wave = 0.5 + 0.5 * Math.cos(2 * Math.PI * (t * FLOW_SPEED - k / 3)); return 0.25 + 0.75 * wave * wave * wave; };
// The box round some quads of a fittings part (all of them without `keep`), from its flat list of corners.
function quadBox(d, keep = () => true) {
  const b = new THREE.Box3(), p = d.position, v = new THREE.Vector3();
  for (let q = 0; q < d.lit.length; q++) if (keep(q)) for (let c = 0; c < 4; c++) b.expandByPoint(v.fromArray(p, (q * 4 + c) * 3));
  return b;
}
const quadCentre = (d, q, axis) => (d.position[q * 12 + axis] + d.position[q * 12 + 3 + axis] + d.position[q * 12 + 6 + axis] + d.position[q * 12 + 9 + axis]) / 4;
function addFittings(inst, parent, scale, liftOf) {
  const tier = inst.T.tier, F = FITTINGS[tier];
  if (!F) return;
  fitTex[tier] ??= { map: pixelTexture(FITTINGS_TEXTURES[tier]), glow: pixelTexture(FITTINGS_GLOWS[tier]) };
  const group = new THREE.Group(); group.scale.setScalar(scale); parent.add(group);
  const keys = ['intake', 'module', 'hatch', 'pipe', 'lip'], G = {}, clip = {};
  for (const k of keys) { G[k] = new THREE.Group(); group.add(G[k]); clip[k] = new THREE.Plane(); }
  const material = key => {
    const m = new THREE.MeshStandardMaterial({ map: fitTex[tier].map, emissiveMap: fitTex[tier].glow, emissive: inst.A.color, emissiveIntensity: GLOW * 1.25, color: 0xd8d8d8, roughness: 0.55, metalness: 0.2 });
    if (inst.T.model?.rgb) turningAccent(m, inst.turn);
    revealable(inst, m);
    if (inst.build) m.clippingPlanes = [clip[key]];
    return m;
  };
  // the module is the part of the pipe file as wide as its clamps; the rest of it is the pipe and its feet
  const reach = quadBox(F.item_pipe).max.x, inModule = q => quadCentre(F.item_pipe, q, 2) > -reach - 1e-3;
  const shared = {}, flows = [], rings = {};
  for (const [name, d] of Object.entries(F)) {
    if (!d.lit.length) continue;
    const pieces = name === 'item_pipe' ? [['module', inModule], ['pipe', q => !inModule(q)]]
      : [[name.startsWith('port') ? 'intake' : name === 'item_hatch' ? 'hatch' : name === 'laser_lip' ? 'lip' : 'pipe', () => true]];
    for (const [key, keep] of pieces) {
      const geo = new THREE.BufferGeometry(), pos = [], nor = [], uv = [], index = [];
      for (let q = 0, n = 0; q < d.lit.length; q++) {
        if (!keep(q)) continue;
        for (let c = 0; c < 4; c++) { const at = (q * 4 + c); pos.push(d.position[at * 3], d.position[at * 3 + 1], d.position[at * 3 + 2]); nor.push(d.normal[at * 3], d.normal[at * 3 + 1], d.normal[at * 3 + 2]); uv.push(d.uv[at * 2], 1 - d.uv[at * 2 + 1]); }
        index.push(4 * n, 4 * n + 1, 4 * n + 2, 4 * n, 4 * n + 2, 4 * n + 3); n++;
      }
      if (!index.length) continue;
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(index);
      const flow = /_flow_(\d+)$/.exec(name), mesh = new THREE.Mesh(geo, flow ? material(key) : (shared[key] ??= material(key)));
      if (flow) flows.push({ mesh, k: +flow[1] });
      mesh.userData.rides = name === 'port_mast';
      if (key === 'intake') rings[name] = mesh;
      G[key].add(mesh);
    }
  }
  const deploy = inst.build ? deployFittings(inst, F, G, clip, group, reach, rings) : null;
  inst.ticks.push((P, t) => {
    const arrive = inst.build ? clamp(inst.power ?? 1, 0, 1) : 1;
    for (const m of G.intake.children) if (m.userData.rides) m.position.y = liftOf();
    G.lip.position.y = liftOf();
    if (deploy) deploy(inst.buildS ?? 0);
    for (const { mesh, k } of flows) mesh.material.emissiveIntensity = GLOW * 1.25 * flowLevel(k, t) * arrive;
  });
}

// The fittings coming out of a machine that has just built itself, from PLANS[tier].fit seconds into the build. Each
// group is cut off where it comes out of the machine (a clipping plane in the fittings' own frame), so nothing shows
// until it is out.
function deployFittings(inst, F, G, clip, group, reach, rings) {
  const plan = PLANS[inst.T.tier], t0 = plan.fit;
  const lipBox = quadBox(F.laser_lip), lipTop = lipBox.max.y, lipH = lipTop - lipBox.min.y;
  const hatchBox = quadBox(F.item_hatch), hatchZ = (hatchBox.min.z + hatchBox.max.z) / 2, hatchDepth = hatchBox.max.z - hatchBox.min.z;
  const moduleTop = quadBox(F.item_pipe, q => quadCentre(F.item_pipe, q, 2) > -reach - 1e-3).max.y;
  const run = -reach - hatchBox.max.z;                            // how far the hatch travels out along the pipe
  // the intake: its rings telescope down into the lowest one, and the whole intake sinks under the top of the machine
  const ringBox = n => F[n] ? quadBox(F[n]) : null, low = ringBox('port_flow_2'), step = ringBox('port_flow_1'), rim = ringBox('port_flow_0');
  const top = ringBox('port_terminal').max.y, mastLow = ringBox('port_mast').min.y + 1 / 16;
  const fold = { port_flow_1: step.min.y - low.min.y, port_flow_0: rim.min.y - low.min.y, port_terminal: rim.min.y - low.min.y };
  const sink = Math.max(top - fold.port_flow_0, ringBox('port_mast').max.y) - mastLow + 0.05;
  // timings
  const down = 0.35 + 0.05 * lipTop, out = 0.25 + 0.035 * run, tA = t0 + down, tB = tA + 0.22, tC = tB + 0.2, tD = tC + out;
  const tLip = tD - 0.15;
  inst.build.A = plan.A = tLip + 0.4;                             // it powers on once the lip is out
  const N = new THREE.Vector3(), Q = new THREE.Vector3(), M = new THREE.Matrix4();
  const set = (key, nx, ny, nz, at) => { clip[key].setFromNormalAndCoplanarPoint(N.set(nx, ny, nz), Q.copy(at)).applyMatrix4(group.matrixWorld); };
  return s => {
    group.visible = s >= t0;                                      // all of it is still inside the machine
    group.updateMatrixWorld(true);
    // the module, with the hatch on top of it, lowers out of the laser head
    const lower = lipTop * (1 - EASE.inOut(span(s, t0, tA)));
    G.module.position.y = lower;
    set('module', 0, -1, 0, V(0, lipTop, 0));
    // the hatch steps forward off the module, down to the ground, and rides out to the edge
    const fwd = EASE.inOut(span(s, tA, tB)), drop = EASE.inOut(span(s, tB - 0.03, tC)), ride = EASE.inOut(span(s, tC, tD));
    const zStow = -hatchZ, zFront = -reach - hatchDepth / 2 - 1 / 16 - hatchZ;
    const dz = lerp(lerp(zStow, zFront, fwd), 0, ride);
    G.hatch.position.set(0, lower + moduleTop * (1 - drop), dz);
    set('hatch', 0, -1, 0, V(0, lipTop, 0));
    // the pipe runs out of the module behind the hatch
    set('pipe', 0, 0, 1, V(0, 0, Math.min(hatchBox.max.z + dz, -reach - 1e-3) - 1e-3));
    // the intake rises out of the top, then its rings open from the bottom up
    const rise = EASE.inOut(span(s, t0 + 0.1, t0 + 0.7));
    G.intake.position.y = -sink * (1 - rise);
    for (const [name, mesh] of Object.entries(rings)) {
      const k = name === 'port_flow_1' ? EASE.inOut(span(s, t0 + 0.55, t0 + 0.8)) : name === 'port_flow_0' || name === 'port_terminal' ? EASE.inOut(span(s, t0 + 0.65, t0 + 0.95)) : 1;
      if (fold[name]) mesh.position.y = -fold[name] * (1 - k);
    }
    set('intake', 0, 1, 0, V(0, mastLow, 0));
    // the lip slides down out of the emitter
    const lift = G.lip.position.y;
    G.lip.position.y += lipH * (1 - EASE.inOut(span(s, tLip, tLip + 0.35)));
    set('lip', 0, -1, 0, V(0, lipTop + lift, 0));
    if (s >= plan.A) for (const k in clip) clip[k].set(N.set(0, 1, 0), 1e6);
  };
}

// ---------- the supplied models: Mk I, III, IV and V ----------
// Each of these tiers is its animated model file, at one unit per block. A file holds one clip, `cycle`, keyed once per game
// tick: the half block stroke of `moving_body`, the pistons that follow it, the turning rings and the lit parts that grow with
// the charge. The page only sets the clip's time, so the joints and hydraulics play exactly as authored.
// The files differ from the supplied ones in a few ways. Their textures are painted at one pixel density (16 per block on
// Mk III to V) in the tier's colour, where the supplied ones stretched small tiles over large faces. Rings that swept through
// struts are a little larger, smaller or higher, so they turn freely, and ring segments that overlapped their neighbours
// are mitred. Where two faces shared a plane, one sits a hair lower. Mk I is turned an eighth of a turn, so its front
// faces an edge of its footprint and its legs stand in the corners, and is scaled to fill the 5 block square again.
// Mk III, IV and V are scaled as a whole to 15, 19 and 25 blocks (they were built 14, 18 and 24 wide), so a pixel of
// their texture is a little larger than a sixteenth of a block. Mk V's joints are rebuilt so that no piece passes through
// another, and its clip is retimed: the same poses on a slow 12 second cycle, the lit parts held through a 3 second pulse.
// Mk V's file no longer holds a black hole: the page draws that itself (see blackHole below).
// The two textures sit inside the file. They are decoded through an <img>, which works wherever the page does.
function embeddedImages(parser) {
  return { name: 'embedded_images', loadTexture(index) {
    const image = parser.json.images[parser.json.textures[index].source];
    return parser.getDependency('bufferView', image.bufferView).then(bytes => new Promise((done, fail) => {
      const url = URL.createObjectURL(new Blob([bytes], { type: image.mimeType })), img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); const t = new THREE.Texture(img); t.flipY = false; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; done(t); };
      img.onerror = () => fail(new Error('A texture inside the model did not decode.')); img.src = url;
    }));
  } };
}
const modelLoader = new GLTFLoader().register(embeddedImages), modelFiles = new Map();
// The page's host serves text but not .glb, so each model file is stored as base64 text (mk1.glb.txt and so on)
// and decoded here back into the same bytes.
function modelFile(file) {
  if (!modelFiles.has(file)) modelFiles.set(file, fetch(new URL(file, import.meta.url)).then(r => {
    if (!r.ok) throw new Error(`${file} answered ${r.status}`);
    return r.text();
  }).then(text => {
    const raw = atob(text.trim()), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return modelLoader.parseAsync(bytes.buffer, '');
  }).catch(e => { modelFiles.delete(file); throw e; }));
  return modelFiles.get(file);
}
const clamp = THREE.MathUtils.clamp, least = s => Math.min(s.x, s.y, s.z), GLOW = 0.85, FLASH = 0.6;

// Mk V can cycle its colour like an RGB light. `turn` is a fraction of the colour wheel: every pixel with real colour in it,
// on the painted texture and on the emission map, has its hue moved by that much. Greys and white keep their look.
function turningAccent(material, turn) {
  if (material.userData.accentTurn) return material;           // shared materials are set up once
  material.userData.accentTurn = true;
  material.onBeforeCompile = sh => {
    sh.uniforms.accentTurn = turn;
    sh.fragmentShader = `uniform float accentTurn;
      vec3 toHsv(vec3 c) { vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
        float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x); }
      vec3 fromHsv(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
      vec3 turnAccent(vec3 linear, float lit) {
        if (accentTurn == 0.0) return linear;
        vec3 c = pow(max(linear, 0.0), vec3(1.0 / 2.2)), hsv = toHsv(c);
        float weight = mix(smoothstep(0.16, 0.26, hsv.y * hsv.z), smoothstep(0.15, 0.3, hsv.y), lit);
        return mix(linear, pow(fromHsv(vec3(hsv.x + accentTurn, hsv.yz)), vec3(2.2)), weight);
      }
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = turnAccent(diffuseColor.rgb, 0.0);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= turnAccent(texture2D(emissiveMap, vEmissiveMapUv).rgb, 1.0);');
  };
  material.customProgramCacheKey = () => 'accent-turn';
  return material;
}

// The Mk IV star, shaded as in its viewer: the surface gives off its own light, bright where it faces the camera and
// amber toward the limb with a thin hot edge, and its flux rises with the charge.
function starSurface(mesh) {
  const centre = { value: new THREE.Vector3() }, flux = { value: 0.72 }, mat = mesh.material = mesh.material.clone();
  mat.onBeforeCompile = sh => {
    sh.uniforms.starCentre = centre; sh.uniforms.starFlux = flux;
    sh.vertexShader = 'varying vec3 vStarPoint;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vStarPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform vec3 starCentre; uniform float starFlux; varying vec3 vStarPoint;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `
      vec3 starMap = texture2D(emissiveMap, vEmissiveMapUv).rgb;
      float facing = clamp(abs(dot(normalize(cameraPosition - vStarPoint), normalize(vStarPoint - starCentre))), 0.0, 1.0);
      totalEmissiveRadiance = (starMap * mix(vec3(0.51, 0.33, 0.14), vec3(0.97, 1.03, 1.01), facing) + vec3(0.50, 0.39, 0.11) * pow(1.0 - facing, 5.0)) * starFlux;
      diffuseColor.rgb *= 0.075;`);
  };
  mat.customProgramCacheKey = () => 'star-surface';
  return { mesh, centre, flux };
}

// ---------- Mk V's black hole ----------
// The singularity of the first Mk V concept, drawn here in place of the model file's stepped one: a sphere with an end
// portal surface, a tilted disc of chunky texels that turn faster toward the middle, a thin bright ring that always faces
// the viewer, and specks that spiral in. It rides on `moving_body`, and its glow follows the machine's colour.
function blackHole(inst, H) {
  const R = H.r, D = H.disc, f = R / 1.4;                 // the concept's hole was 1.4 blocks in radius; `f` scales its motion
  const core = new THREE.Group(); core.position.y = H.y;
  const portal = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uCentre: { value: new THREE.Vector2(0.5, 0.5) }, uRad: { value: 100 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uT, uRad; uniform vec2 uRes, uCentre; varying vec3 vN; varying vec3 vV;
      const float ZOOM=${(+(params.get('zoom') ?? 2.4)).toFixed(2)};   // how far the end portal pattern is zoomed out: higher gives more, smaller specks
      float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){
        vec2 uv=(gl_FragCoord.xy-uCentre)/uRad;       // in sphere radii, so the specks keep their size on the sphere at any zoom
        vec3 col=vec3(0.014,0.004,0.030);
        for(int i=0;i<8;i++){
          float fi=float(i), sc=(6.0+fi*3.5)*ZOOM, dir=mod(fi,2.0)*2.0-1.0;
          float ang=fi*1.7+uT*dir*(0.10+0.035*fi);
          mat2 M=mat2(cos(ang),-sin(ang),sin(ang),cos(ang));
          vec2 c=floor(M*uv*sc+vec2(fi*13.7,fi*5.3));
          float h=hash(c+fi*17.0), star=step(0.94,h);
          float tw=0.6+0.4*sin(uT*1.4+h*40.0);
          vec3 tint=mix(vec3(0.30,0.08,0.72),vec3(0.62,0.26,1.0),hash(c+3.1));   // the end portal's pattern, in purples
          tint=mix(tint,vec3(0.86,0.28,0.92),step(0.82,hash(c+9.7)));
          tint=mix(tint,vec3(0.95,0.86,1.0),step(0.955,hash(c+5.5)));
          col+=tint*star*tw*(0.50-fi*0.04);
        }
        float edge=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.6);
        col*=1.0-0.95*edge;
        gl_FragColor=vec4(col,1.0);
      }`,
  });
  core.add(new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), portal));
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const discMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uCol: { value: new THREE.Color() }, uHot: { value: new THREE.Color() } }, ...glow, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uT; uniform vec3 uCol, uHot; varying vec2 vP;
      float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){
        float r=length(vP)/${f.toFixed(4)}, th=atan(vP.y,vP.x), px=8.0;
        float ri=floor(r*px), rq=(ri+0.5)/px, n=floor(6.2831853*rq*px);
        float a=mod(th+uT*1.9*pow(rq,-1.5),6.2831853);
        float ci=floor(a/6.2831853*n);
        float grp=floor(ci/(3.0+floor(hash(vec2(ri,1.0))*6.0)));
        float h=hash(vec2(ri,ci)), streak=hash(vec2(ri*3.1+2.0,grp));
        float t=clamp((rq-1.55)/${(D / f - 1.55).toFixed(4)},0.0,1.0);
        float band=0.6+0.4*sin(rq*8.0+hash(vec2(ri,2.0))*6.28);
        float I=(1.0-t)*(0.2+0.8*streak)*(0.6+0.4*h)*band*1.15+pow(1.0-t,7.0)*0.8;
        I*=smoothstep(1.0,0.72,t)*step(0.18,streak+0.35*(1.0-t));
        vec3 col=mix(uCol*0.85,uHot,pow(1.0-t,4.0));
        gl_FragColor=vec4(col*I*1.7,1.0);
      }`,
  });
  const tilt = new THREE.Group(); core.add(tilt);
  const disc = new THREE.Mesh(new THREE.RingGeometry(R + 0.15 * f, D, 128, 1), discMat); disc.rotation.x = -Math.PI / 2; disc.renderOrder = 3; tilt.add(disc);
  const haloMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color() }, uHot: { value: new THREE.Color() } }, ...glow,
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uCol, uHot; varying vec2 vP;
      void main(){ float r=length(vP)/${R.toFixed(4)};
        float ring=exp(-pow((r-1.06)*22.0,2.0))*1.1;
        float glow=exp(-(r-1.0)*4.0)*0.22*step(1.0,r);
        gl_FragColor=vec4(uHot*ring+uCol*glow,1.0); }`,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(R * 0.98, R * 2.3, 64, 1), haloMat); halo.renderOrder = 5; core.add(halo);
  // Specks: born near the disc's rim, they spiral in and flatten into the disc, then start again. Distances are in the concept's units.
  const COUNT = 700, pr = new Float32Array(COUNT), pa = new Float32Array(COUNT), py = new Float32Array(COUNT), pv = new Float32Array(COUNT);
  const pPos = new Float32Array(COUNT * 3), pCol = new Float32Array(COUNT * 3), rim = D / f + 0.7;
  const respawn = (i, anywhere = false) => {
    pr[i] = 2.0 + Math.random() * (rim - 2.0); py[i] = (Math.random() * 2 - 1) * 0.55;
    if (anywhere) { const k = Math.random(); pr[i] = 1.4 + (pr[i] - 1.4) * k; py[i] *= k * k; }
    pa[i] = Math.random() * Math.PI * 2; pv[i] = 0.6 + Math.random() * 0.9;
  };
  for (let i = 0; i < COUNT; i++) respawn(i, true);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.11 * f, vertexColors: true, ...glow }));
  points.frustumCulled = false; points.renderOrder = 4; tilt.add(points);
  const light = new THREE.PointLight(inst.A.color, 0, 11, 2); core.add(light);
  const cCol = new THREE.Color(), cHot = new THREE.Color(), hot = new THREE.Color(H.hot), centre = new THREE.Vector3(), proj = new THREE.Vector3();
  const qYaw = new THREE.Quaternion(), qTilt = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), H.tilt), qWorld = new THREE.Quaternion(), UP = V(0, 1, 0), grown = new THREE.Vector3();
  const tick = (P, t, dt) => {
    cCol.copy(inst.A.color).offsetHSL(inst.turn.value, 0, 0); cHot.copy(hot).offsetHSL(inst.turn.value, 0, 0);
    discMat.uniforms.uCol.value.copy(cCol); discMat.uniforms.uHot.value.copy(cHot); haloMat.uniforms.uCol.value.copy(cCol); haloMat.uniforms.uHot.value.copy(cHot);
    light.color.copy(cCol); light.intensity = 5 + 4 * P.charge;
    // the disc is tilted and precesses slowly, so the whole singularity reads as turning
    tilt.quaternion.copy(qYaw.setFromAxisAngle(UP, t * 0.22)).multiply(qTilt);
    discMat.uniforms.uT.value = t; portal.uniforms.uT.value = t;
    core.getWorldPosition(centre); core.getWorldQuaternion(qWorld);
    halo.quaternion.copy(qWorld).invert().multiply(camera.quaternion);
    const res = renderer.getDrawingBufferSize(portal.uniforms.uRes.value);
    proj.copy(centre).project(camera);
    const cx = (proj.x * 0.5 + 0.5) * res.x, cy = (proj.y * 0.5 + 0.5) * res.y; portal.uniforms.uCentre.value.set(cx, cy);
    proj.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(R * core.getWorldScale(grown).x).add(centre).project(camera);
    portal.uniforms.uRad.value = Math.max(1, Math.hypot((proj.x * 0.5 + 0.5) * res.x - cx, (proj.y * 0.5 + 0.5) * res.y - cy));
    for (let i = 0; i < COUNT; i++) {
      let r = pr[i];
      r -= (0.22 + 1.5 / (r * r)) * pv[i] * dt; pa[i] += 2.2 * Math.pow(r, -1.5) * dt; py[i] *= Math.exp(-dt * (0.22 + 2.4 / (r * r)));
      if (r < 1.4 * 0.96) { respawn(i); r = pr[i]; }
      pr[i] = r;
      const k = clamp((rim - r) / (rim - 1.4), 0, 1), g = 0.55 - 0.2 * k, m = k * k * 0.7;
      pPos[i * 3] = Math.cos(pa[i]) * r * f; pPos[i * 3 + 1] = py[i] * f; pPos[i * 3 + 2] = Math.sin(pa[i]) * r * f;
      pCol[i * 3] = (cCol.r + (cHot.r - cCol.r) * m) * g; pCol[i * 3 + 1] = (cCol.g + (cHot.g - cCol.g) * m) * g; pCol[i * 3 + 2] = (cCol.b + (cHot.b - cCol.b) * m) * g;
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  };
  return { core, tick, tilt };
}

function buildSupplied(inst) {
  const G = inst.T.model, S = { ready: false };
  const holder = new THREE.Group(); holder.rotation.y = Math.PI; inst.fixed.add(holder);   // the models face north, the camera starts in the south
  modelFile(G.file).then(gltf => {
    if (!inst.root.parent) return;                                 // the view changed while the file loaded
    const model = gltf.scene.clone(true), clip = gltf.animations[0], mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(clip).play();
    const body = model.getObjectByName('moving_body'), lens = model.getObjectByName('lit_lens'), lit = [];
    S.k = model.getObjectByName('root')?.scale.y ?? 1;            // some models are scaled as a whole to fill their footprint
    let plain, star = null;
    model.traverse(o => {
      if (!o.isMesh) return;
      if (o.name === G.star?.part) { star = starSurface(o); revealable(inst, o.material); return; }
      let owner = o; while (owner && !/^(lit_|alarm)/.test(owner.name)) owner = owner.parent;
      if (owner?.name.startsWith('alarm')) { o.visible = false; return; }            // the fault lights stay off here
      if (owner) { o.material = o.material.clone(); lit.push({ mesh: o, owner }); }
      else o.material = plain ??= o.material.clone();
      if (G.rgb) turningAccent(o.material, inst.turn);
      revealable(inst, o.material);
    });
    if (star) { model.updateMatrixWorld(true); S.starY = star.mesh.getWorldPosition(new THREE.Vector3()).y; }
    holder.add(model);
    mixer.setTime(0); const bodyRest = body.position.y;
    addFittings(inst, holder, 1, () => (body.position.y - bodyRest) * S.k);
    const hole = G.hole ? blackHole(inst, { hot: G.hot, ...G.hole }) : null, jet = G.jet ? polarJet(inst, G, G.jet, FITTINGS[inst.T.tier] ? () => intakeBottom(inst.T.tier) / S.k - (body.position.y - bodyRest) : null) : null;
    if (hole) { body.add(hole.core); inst.ticks.push(hole.tick); }
    if (jet) { body.add(jet.group); inst.ticks.push(jet.tick); }
    if (inst.build) {
      mixer.setTime(0); model.updateMatrixWorld(true);
      inst.build.model = assemble(inst, n => model.getObjectByName(n), { body, hole, jet, jetFrom: G.jet?.from });
      inst.build.ready = true;
    }
    if (params.has('only')) { const re = new RegExp(params.get('only')); model.traverse(o => { if (o.isMesh) { let keep = false; for (let n = o; n; n = n.parent) keep ||= re.test(n.name); if (!keep) o.scale.setScalar(0); } }); }
    // Lamp brightness follows the included viewer: a lit part glows with its own size, everything else with the lens.
    // GLOW and FLASH trim the viewer's numbers a little, because this page adds bloom on top.
    inst.ticks.push(P => {
      mixer.setTime(P.u * clip.duration);
      P.dy = body.position.y * S.k; P.charge = clamp(least(lens.scale), 0, 1);
      for (const { mesh, owner } of lit) { const s = least(owner.scale); mesh.visible = s > 0.001; mesh.material.emissiveIntensity = GLOW * (0.26 + 1.16 * s); }
      plain.emissiveIntensity = GLOW * (0.24 + 0.45 * P.charge);
      const firing = pulsing && P.tick >= G.fire[0] && P.tick < G.fire[1];
      P.flick = firing ? 1 + Math.sin(P.tick * 4.4) * 0.095 : 0;
      if (star) { star.mesh.getWorldPosition(star.centre.value); star.flux.value = GLOW * (0.72 + 0.3 * P.charge + 0.045 * P.flick + 0.026 * Math.sin(P.tick * Math.PI / 6)); }
    });
    S.ready = true;
  }).catch(e => { console.error(e); if (inst.root.parent) $('#sub').textContent = `The ${inst.T.name} model file did not load.`; });
  return { mine: lensBeam(inst, G, S) };
}

// Mk V's polar jet: a thin beam through the open rings of the spire between the singularity and the power intake, with rings
// of light sliding down it, as the power comes in, and a glow where it meets the intake. It starts on `moving_body` (model
// units) and swells with the laser; its top stays on the underside of the intake, which stands still while the body moves.
function polarJet(inst, G, J, topOf) {
  const group = new THREE.Group(), unit = new THREE.BoxGeometry();
  let len = J.to - J.from;
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const hot = new THREE.Color(G.hot), hue = new THREE.Color(), hotNow = new THREE.Color();
  const layers = [[J.w, 1], [J.w * 2.2, 0.55], [J.w * 4, 0.18], [J.w * 6.5, 0.06]].map(([w, opacity]) => {
    const m = new THREE.Mesh(unit, new THREE.MeshBasicMaterial(opacity === 1 ? { color: hot.clone() } : { color: inst.A.color.clone(), opacity, ...add }));
    m.position.y = J.from + len / 2; m.userData = { w, opacity }; group.add(m); return m;
  });
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 5, 20), new THREE.MeshBasicMaterial({ color: hot.clone(), ...add })); m.rotation.x = -Math.PI / 2; group.add(m); return m; });
  const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: inst.A.color.clone(), ...add })); tip.position.y = J.to; group.add(tip);
  const tick = (P, t) => {
    hue.copy(inst.A.color).offsetHSL(inst.turn.value, 0, 0); hotNow.copy(hot).offsetHSL(inst.turn.value, 0, 0);
    const tickNo = P.tick, [from, to] = G.fire, firing = pulsing && tickNo >= from && tickNo < to;
    const after = pulsing && tickNo >= to && tickNo < to + 14 ? 1 - (tickNo - to) / 14 : 0;
    const swell = firing ? Math.min(1, (tickNo - from) / 0.8) : after, wide = STEADY + (1 - STEADY) * swell, soft = 0.75 + 0.25 * swell;
    const top = topOf ? topOf() : J.to; len = top - J.from; tip.position.y = top;
    for (const m of layers) { m.position.y = J.from + len / 2; m.scale.set(m.userData.w * wide, len, m.userData.w * wide); m.material.color.copy(m.userData.opacity === 1 ? hotNow : hue); if (m.userData.opacity < 1) m.material.opacity = m.userData.opacity * soft; }
    rings.forEach((m, i) => { const f = (t * 0.45 + i / 3) % 1, g = 1 - f; m.position.y = J.from + g * len; m.scale.setScalar(J.w * (3 + 2.2 * g) * wide); m.material.color.copy(hotNow); m.material.opacity = Math.min(1, f * 8, (1 - f) * 6) * (0.45 + 0.4 * swell); });
    tip.material.color.copy(hue); tip.material.opacity = 0.55 + 0.35 * swell; tip.scale.setScalar(J.glow * (0.85 + 0.15 * swell));
  };
  return { group, tick };
}

// The laser, built like the one in the included viewer. It is always on, and its top sits on the lens, so it follows the lens
// through the body's stroke: top = the lens height at rest + the lift of `moving_body` on that tick. On the ticks the machine
// fires, the beam swells by about a third and brightens, throws sparks, then settles back.
const sparkSeed = i => (Math.sin(i * 47.19 + 7) * 13028.393 % 1 + 1) % 1;
const SPARKS = Array.from({ length: 74 }, (_, i) => ({ i, angle: sparkSeed(i * 5) * 2 * Math.PI, start: sparkSeed(i * 5 + 1) ** 2 * 2.7, length: 3 + sparkSeed(i * 5 + 2) * 7.5, speed: 7 + sparkSeed(i * 5 + 3) * 13, size: 0.32 + sparkSeed(i * 5 + 4) * 0.75 }));
let glowMap;
function glowTexture() {
  if (glowMap) return glowMap;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#ffffffff'); g.addColorStop(0.3, '#ffffff6e'); g.addColorStop(0.6, '#ffffff1a'); g.addColorStop(1, '#ffffff00');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return glowMap = new THREE.CanvasTexture(c);
}
const STEADY = 0.74;   // the beam's width between pulses, as a share of its width in a pulse
function lensBeam(inst, G, S) {
  const k = inst.T.size / 80, [from, to] = G.fire, unit = new THREE.BoxGeometry();
  // After a pulse the beam settles and the last sparks land. A long pulse (Mk V) throws sparks the whole time instead of one burst.
  const tail = Math.min((to - from) * 1.25, 14), stream = to - from > 12, LOOP = 15;
  // Every colour of the laser is kept with its starting value, so the colour cycle can turn them all together.
  const tinted = [], paint = (color, base) => { tinted.push([color, base.clone()]); return color; };
  const hue = paint(inst.A.color.clone(), inst.A.color), hot = paint(new THREE.Color(G.hot), new THREE.Color(G.hot));
  const shaft = new THREE.Group(); shaft.visible = false; inst.root.add(shaft);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const layers = [[1.5, hot, 1], [3, hue, 0.69], [5, hue, 0.23], [7, hue, 0.075]].map(([w, color, opacity]) => {
    const m = new THREE.Mesh(unit, new THREE.MeshBasicMaterial(opacity === 1 ? { color } : { color, opacity, ...add }));
    paint(m.material.color, color); m.userData = { w, opacity }; shaft.add(m); return m;
  });
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.026, 5, 24), new THREE.MeshBasicMaterial({ color: hot, ...add })); paint(m.material.color, hot); m.rotation.x = -Math.PI / 2; shaft.add(m); return m; });
  const flare = (y, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: hue, ...add })); paint(s.material.color, hue); s.position.y = y; s.userData.size = size * k; shaft.add(s); return s; };
  const atLens = flare(0, 19), atGround = flare(0.8 * k, 34);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTexture(), color: hue, ...add }));
  paint(pool.material.color, hue); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.015; shaft.add(pool);
  const sparks = new THREE.InstancedMesh(unit, new THREE.MeshBasicMaterial(), SPARKS.length); sparks.frustumCulled = false; sparks.visible = false; inst.root.add(sparks);
  const lensLight = new THREE.PointLight(hue, 0, 45 * k, 2), groundLight = new THREE.PointLight(hue, 0, 88 * k, 2); groundLight.position.y = 4.5 * k;
  paint(lensLight.color, hue); paint(groundLight.color, hue); inst.root.add(lensLight, groundLight);
  // Inside the body: a light in the energy core that grows with the charge, or the warm light of the star where the model has one.
  const coreLight = G.star ? new THREE.PointLight(G.star.light, 0, 38 * k, 2) : inst.solo ? new THREE.PointLight(hue, 0, 30 * k, 2) : null;
  if (coreLight) { if (!G.star) paint(coreLight.color, hue); inst.root.add(coreLight); }
  const dummy = new THREE.Object3D(), tint = new THREE.Color(), rubble = new THREE.Color(0x696779);
  return (P, t) => {
    if (G.rgb) for (const [color, base] of tinted) color.copy(base).offsetHSL(inst.turn.value, 0, 0);
    const on = inst.power ?? 1, starOn = inst.starOn ?? 1;     // while the machine builds itself, the laser is off
    const tick = P.tick, a = (tick - from) / (to - from), burst = S.ready && on > 0.99 && pulsing && tick >= from && tick < to + tail, firing = burst && tick < to;
    const swell = firing ? Math.min(1, (tick - from) / 0.8) : burst ? clamp(1 - (tick - to) / (tail * 0.48), 0, 1) : 0;   // 0 between pulses, 1 in one
    const flick = firing ? 1 + Math.sin(tick * 4.4) * 0.095 : 1, level = 0.32 + 0.68 * swell * flick, wide = STEADY + (1 - STEADY) * swell;
    const top = G.beamY / 16 * (S.k ?? 1) + P.dy, ember = burst ? clamp(1 - (tick - to) / tail, 0, 1) : 0;
    lensLight.position.y = top - 3 * k; lensLight.intensity = S.ready ? FLASH * (P.charge * 22 + level * 180) * k * k * on : 0;
    groundLight.intensity = S.ready ? FLASH * (level * 3650 + ember * 280) * k * k * on : 0;
    if (coreLight && G.star) { coreLight.position.y = (S.starY ?? 0) + P.dy; coreLight.intensity = S.ready ? FLASH * (108 + 323 * P.charge + 51 * (firing ? flick : 0)) * k * k * starOn : 0; }
    else if (coreLight) { coreLight.position.y = 51 * k + P.dy; coreLight.intensity = FLASH * P.charge * 144 * k * k; }
    shaft.visible = S.ready && on > 0.002; sparks.visible = burst;
    if (shaft.visible) {
      const soft = 0.8 + 0.2 * swell, thick = wide * on;
      for (const m of layers) { m.scale.set(m.userData.w * k * thick, top, m.userData.w * k * thick); m.position.y = top / 2; if (m.userData.opacity < 1) m.material.opacity = m.userData.opacity * soft; }
      rings.forEach((m, i) => { const f = (t * 1.1 + i / 3) % 1; m.position.y = (1 - f) * top; m.scale.setScalar((3.4 + f * 3.7) * k * thick); m.material.opacity = Math.min(1, f * 9, (1 - f) * 7) * (0.5 + 0.5 * swell) * on; });
      const glow = (0.5 + 0.5 * swell * flick) * on, size = 0.82 + 0.18 * swell;
      atLens.position.y = top - 0.35 * k; atLens.material.opacity = 0.88 * glow; atGround.material.opacity = glow; pool.material.opacity = 0.42 * glow;
      atLens.scale.set(atLens.userData.size * size, atLens.userData.size * size, 1); atGround.scale.set(atGround.userData.size * size, atGround.userData.size * size, 1); pool.scale.setScalar(44 * k * size);
    }
    if (!burst) return;
    for (const h of SPARKS) {
      let age = a * 6;                                              // ticks since this spark's burst began
      if (stream) { age = (tick - from + h.i * LOOP / SPARKS.length) % LOOP; const born = tick - age; if (born < from - 1e-6 || born >= to) age = 0; }
      const u = clamp((age - h.start) / h.length, 0, 1), rock = h.i % 5 === 0, streak = h.i % 5 === 1;
      const g = h.size * Math.min(1, u * 12, (1 - u) * 5), out = 1 + h.speed * u * 1.5, up = 4 * u * (1 - u) * (rock ? 2.7 : h.speed * 0.54) + g;
      dummy.position.set(Math.cos(h.angle) * out, up, Math.sin(h.angle) * out).multiplyScalar(k);
      dummy.rotation.set(streak ? -0.7 * Math.sin(h.angle) : h.angle + u * 4, streak ? 0 : h.angle, streak ? -0.7 * Math.cos(h.angle) : u * 2.5);
      dummy.scale.set(g * (streak ? 0.32 : 1), g * (streak ? 2.5 : 1), g * (streak ? 0.32 : 1)).multiplyScalar(k);
      dummy.updateMatrix(); sparks.setMatrixAt(h.i, dummy.matrix); sparks.setColorAt(h.i, tint.copy(rock ? rubble : h.i % 2 ? hue : hot));
    }
    sparks.instanceMatrix.needsUpdate = true; sparks.instanceColor.needsUpdate = true;
  };
}
// The clip is keyed per tick, so the phase of the cycle gives the tick. The lift and the lens level are read off the model each frame.
const suppliedPulse = ({ ticks }) => u => ({ u, tick: u * ticks, dy: 0, charge: 0, fire: 0, run: -1 });
// `view` is the opening camera angle, the three-quarter view of the included viewer.
const supplied = (name, sub, size, accent, view, model) => ({ name, sub, size, height: size, accent, view, cycle: model.ticks / 20, model, pulse: suppliedPulse(model), build: buildSupplied });

// ---------- tiers ----------
const TIERS = {
  1: supplied('Mk I', 'Basic frames · yellow · 4 hydraulic legs · 5 blocks wide, 6 tall · 3 second cycle', 5, 0xffd93b, [33, 16], { file: 'mk1.glb.txt', ticks: 60, fire: [32, 38], beamY: 16.428571429, hot: 0xfffbe0 }),
  2: { name: 'Mk II', sub: 'Improved frames · green · 4 hydraulic legs · 7 × 7 blocks · 9 tall · the earlier Mk I model at 1.4 times its size, standing in for now', size: 7, height: 7.56, accent: 0x8fe01f, cycle: 3, pulse: mk1Pulse, build: buildMk1Scaled },
  3: supplied('Mk III', 'Advanced frames · cyan · 6 hydraulic supports · 15 × 15 × 15 blocks · 3 second cycle', 15, 0x35e6ff, [-7, 10.5], { file: 'mk3.glb.txt', ticks: 60, fire: [32, 38], beamY: 41.30257012, hot: 0xd5ffff }),
  4: supplied('Mk IV', 'Elite frames · orange · 8 hydraulic legs · 19 × 19 blocks, 20 tall · stellar core · 3 second cycle', 19, 0xff8a22, [-2.8, 10], { file: 'mk4-stellar.glb.txt', ticks: 60, fire: [32, 38], beamY: 53.33333333, hot: 0xfff0d9, star: { part: 'photosphere', light: 0xff9233 } }),
  5: supplied('Mk V', 'Ultimate frames · purple, or cycling through every colour · 8 hydraulic supports · 25 × 25 × 25 blocks · slow 12 second cycle with a 3 second pulse', 25, 0xbb6aff, [-5, 14.3], { file: 'mk5.glb.txt', ticks: 240, fire: [136, 200], beamY: 82.72, hot: 0xffecff, rgb: true, hole: { y: 13.7475, r: 1.9, disc: 4.7, tilt: 0.2 }, jet: { from: 15.7, to: 23.9, w: 0.15, glow: 2.6 } }),
};
// ---------- blueprints: the builds placed in the test world ----------
// Each build is the block layout from the test world, drawn with the placeholder block of each part until the real
// textures exist. Same key as in game: iron = frame, gold = energy core, diamond = upgrades, netherite = laser core,
// tinted glass = laser control matrix, purple glass = stabilization ring, glass = laser focus, emerald = controller,
// yellow glass = miniaturized star, black glass = stabilized black hole.
const KEY = {
  F: { name: 'Frame', block: 'iron block', color: 0xdcdcdc },
  E: { name: 'Energy core', block: 'gold block', color: 0xf6d33c, glow: 0.18 },
  U: { name: 'Upgrade', block: 'diamond block', color: 0x5fe6dc },
  N: { name: 'Laser core', block: 'netherite block', color: 0x4b4448 },
  M: { name: 'Laser control matrix', block: 'tinted glass', color: 0x34283f, opacity: 0.82 },
  R: { name: 'Stabilization ring', block: 'purple glass', color: 0x9a46e0, opacity: 0.5 },
  G: { name: 'Laser focus', block: 'glass', color: 0xd9f3fa, opacity: 0.3 },
  C: { name: 'Quantum Extractor controller', block: 'emerald block', color: 0x2fd35f, glow: 0.25 },
  S: { name: 'Miniaturized star', block: 'yellow glass', color: 0xffe14a, opacity: 0.75, glow: 1.4 },
  B: { name: 'Stabilized black hole', block: 'black glass', color: 0x151318, opacity: 0.85 },
};
const BLUEPRINT = new Map(BUILDS.builds.map(b => [b.tier, b]));
// One 16 pixel face per part: a darker rim so single blocks read, a lighter top-left edge, and for the glass parts a
// clear middle with a streak, like the game's own blocks.
const faceTextures = new Map();
function faceTexture(s) {
  if (faceTextures.has(s)) return faceTextures.get(s);
  const k = KEY[s], c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'), base = new THREE.Color(k.color), px = (x, y, col, a = 1) => { g.fillStyle = `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},${a})`; g.fillRect(x, y, 1, 1); };
  const shade = f => base.clone().multiplyScalar(f), lift = f => base.clone().lerp(new THREE.Color(0xffffff), f);
  const glass = k.opacity !== undefined, dark = base.r + base.g + base.b < 0.9;
  let seed = s.charCodeAt(0) * 7919; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const edge = x === 0 || y === 0 || x === 15 || y === 15, inner = x === 1 || y === 1;
    if (glass) {
      const streak = (x + y === 8 && x > 2 && x < 6) || (x + y === 11 && x > 3 && x < 8);
      if (edge) px(x, y, dark ? lift(0.38) : shade(0.78), 0.95);
      else if (streak) px(x, y, lift(dark ? 0.45 : 0.6), 0.8);
      else px(x, y, base, k.opacity * 0.62);
    } else {
      const n = 0.94 + rnd() * 0.1;
      if (edge) px(x, y, dark ? lift(0.3) : shade(0.62));
      else if (inner) px(x, y, lift(dark ? 0.16 : 0.3).multiplyScalar(n));
      else px(x, y, shade(n));
    }
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  faceTextures.set(s, t); return t;
}
const SIDES = [   // outward direction, then the four corners of that face, counter-clockwise seen from outside
  [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];
function buildBlueprint(inst, B = BLUEPRINT.get(inst.T.tier)) {
  const holder = new THREE.Group(); holder.rotation.y = Math.PI; inst.fixed.add(holder);   // front to the north, like the models
  if (!B) {
    const s = inst.T.size, box = wire(s, s, s, 0x8fa9c7); box.position.y = s / 2; holder.add(box);
    const l = label('not built yet'); l.scale.multiplyScalar(0.5 + s / 36); l.position.y = s / 2; holder.add(l);
    return { mine: () => {} };
  }
  const [sx, , sz] = B.size, at = new Map(B.blocks.map(([x, y, z, s]) => [`${x},${y},${z}`, s])), clear = s => KEY[s].opacity !== undefined;
  const parts = new Map();
  for (const [x, y, z, s] of B.blocks) {
    if (!parts.has(s)) parts.set(s, { pos: [], nor: [], uv: [], idx: [], first: [x, y, z] });
    const P = parts.get(s);
    for (const [d, corners] of SIDES) {
      // a face against a solid block is hidden; glass also hides the faces between two blocks of the same glass
      const next = at.get(`${x + d[0]},${y + d[1]},${z + d[2]}`);
      if (next && (!clear(next) || next === s)) continue;
      const n = P.pos.length / 3;
      corners.forEach((c, i) => { P.pos.push(x + c[0] - sx / 2, y + c[1], z + c[2] - sz / 2); P.nor.push(...d); P.uv.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1); });
      P.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  for (const [s, P] of parts) {
    const k = KEY[s], geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2)); geo.setIndex(P.idx);
    const glow = k.glow ? { emissive: 0xffffff, emissiveMap: faceTexture(s), emissiveIntensity: k.glow } : {};
    const mat = clear(s)
      ? new THREE.MeshStandardMaterial({ map: faceTexture(s), transparent: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0, depthWrite: false, ...glow })
      : new THREE.MeshStandardMaterial({ map: faceTexture(s), roughness: 0.6, metalness: s === 'F' || s === 'N' ? 0.35 : 0.1, ...glow });
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = clear(s) ? 2 : 0; holder.add(mesh);
    if (s === 'S') { const l = new THREE.PointLight(k.color, 60, 12, 2); const [x, y, z] = P.first; l.position.set(x + 0.5 - sx / 2, y + 0.5, z + 0.5 - sz / 2); holder.add(l); }
  }
  return { mine: () => {} };
}
function blueprintCount(tier) { return BLUEPRINT.get(tier)?.blocks.length ?? 0; }
const isMockup = tier => !!BLUEPRINT.get(tier)?.mockup;

const stage = new THREE.Group(); scene.add(stage);
let machines = [], blueprints = false;
function makeMachine(tier, x = 0, solo = true) {
  const T = { ...TIERS[tier], tier }, inst = { T, solo, root: new THREE.Group(), body: new THREE.Group(), fixed: new THREE.Group(), ticks: [], A: accent(T.accent), turn: { value: 0 } };
  inst.root.position.x = x; inst.root.add(inst.body, inst.fixed); stage.add(inst.root);
  if (building) inst.build = { A: PLANS[tier].A, run: PLANS[tier].run, ready: false, t0: null, model: null, parts: [] };
  const info = blueprints && !building ? buildBlueprint(inst) : T.build(inst);
  inst.mine = info.mine ?? miningBeam(inst, info.tip, info.beam);
  if (inst.build) inst.build.parts.push(blockStage(inst, PLANS[tier]), buildPad(inst, PLANS[tier]));
  return inst;
}

// ---------- scale guide ----------
function label(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const x = c.getContext('2d'); x.font = '600 44px ui-monospace, Menlo, Consolas, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(4,16,31,.72)'; const w = Math.min(500, x.measureText(text).width + 40); x.fillRect(256 - w / 2, 12, w, 72);
  x.fillStyle = '#e8f4ff'; x.fillText(text, 256, 50);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.scale.set(6.4, 1.2, 1); s.renderOrder = 20; return s;
}
const guide = new THREE.Group(); scene.add(guide);
const wire = (w, h, d, color) => new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color }));
function tag(text, x, y, z, k = 1) { const l = label(text); l.scale.multiplyScalar(k); l.position.set(x, y, z); guide.add(l); }
function mk1Box(x, z, k = 1) { const b = wire(5, 5, 5, 0xffd93b); b.position.set(x, 2.5, z); guide.add(b); tag('Mk I, 5 blocks', x, 6.3 + (k - 1) * 0.8, z, k); }

// ---------- assembly concept ----------
// With "Build" on, each machine starts as the block build the player placed in the world. The controller lights up, the
// blocks are drawn into the machine as sparks, and the model puts itself together from its own parts: folded legs swing out
// and plant, sections slide and telescope into place, rings close in. Every move ends on the model's rest pose, so the
// finished machine is exactly the model. Then it powers up, runs its normal cycle for a while, and the build starts over.
let building = false;
const fixedBuild = params.has('bt') ? +params.get('bt') : null;   // test renders: a fixed moment of the build, in seconds
const EASE = {
  out: k => 1 - (1 - k) ** 3,
  inOut: k => k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2,
  back: k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2,          // runs a little past the end, then settles
};
const span = (s, a, b) => clamp((s - a) / (b - a), 0, 1), deg = THREE.MathUtils.degToRad;

// Where a part has not formed yet its surfaces are cut away, with a bright seam at the edge: above a rising level
// (mode 2) or outside a growing sphere (mode 1). Mode 0 draws them whole.
function revealUniforms(inst) {
  return inst.reveal ??= { uRev: { value: new THREE.Vector4(0, 0, 0, 1e6) }, uRevMode: { value: 0 }, uRevCol: { value: inst.A.color.clone() }, uRevBand: { value: 0.22 + inst.T.size * 0.012 } };
}
const ownReveal = new WeakMap();   // materials cut by a level of their own instead of the machine's (Mk V's pylons)
// A copy of a revealable material cut by its own uniforms `U` (the same shape as revealUniforms gives).
function ownRevealable(material, U) {
  const m = material.clone(); m.onBeforeCompile = material.onBeforeCompile; m.customProgramCacheKey = material.customProgramCacheKey;
  ownReveal.set(m, U); return m;
}
function revealable(inst, material) {
  if (!inst.build || material.userData.revealable) return material;
  material.userData.revealable = true;
  const R = revealUniforms(inst), before = material.onBeforeCompile, prior = material.customProgramCacheKey();
  material.onBeforeCompile = function (sh, renderer) {
    before.call(this, sh, renderer);
    Object.assign(sh.uniforms, ownReveal.get(this) ?? R);
    sh.vertexShader = 'varying vec3 vRevP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vRevP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform vec4 uRev; uniform float uRevMode, uRevBand; uniform vec3 uRevCol; varying vec3 vRevP;\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float revEdge = 0.0;
        if (uRevMode > 0.5) {
          float revD = uRevMode > 1.5 ? vRevP.y : length(vRevP - uRev.xyz);
          if (revD > uRev.w) discard;
          revEdge = 1.0 - smoothstep(0.0, uRevBand, uRev.w - revD);
        }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  totalEmissiveRadiance += uRevCol * revEdge * 1.5;');
  };
  material.customProgramCacheKey = () => prior + '|reveal';
  return material;
}

// The vertices of a part, in the frame of `space` (sampled, so big parts stay quick).
function pointsIn(node, space) {
  node.updateWorldMatrix(true, true); space.updateWorldMatrix(true, false);
  const inv = new THREE.Matrix4().copy(space.matrixWorld).invert(), out = [];
  node.traverse(o => {
    const pos = o.isMesh && o.geometry?.attributes.position; if (!pos) return;
    const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), step = Math.max(1, Math.floor(pos.count / 3000));
    for (let i = 0; i < pos.count; i += step) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(M));
  });
  return out;
}

// Each moving part gets a holder between it and its parent. The holder carries the build's moves, so the model's own
// animation keeps playing on the part underneath, and when every move has run out the holder is back to no change at all.
function assemblyRig() {
  const entries = [], hooks = [], M = new THREE.Matrix4(), X = new THREE.Matrix4(), Y = new THREE.Matrix4(), q = new THREE.Quaternion();
  const about = (M, p, R) => M.multiply(X.makeTranslation(p.x, p.y, p.z)).multiply(R).multiply(X.makeTranslation(-p.x, -p.y, -p.z));
  const R = {
    about,
    entry(node) {
      let e = node.userData.assembly;
      if (!e) {
        const w = new THREE.Group(); node.parent.add(w); w.add(node); w.updateMatrixWorld(true);
        e = node.userData.assembly = { node, w, f: 1 / w.parent.getWorldScale(new THREE.Vector3()).y, steps: [], show: null };
        entries.push(e);
      }
      return e;
    },
    space: node => R.entry(node).w.parent,
    bounds(node) { const b = new THREE.Box3(); for (const p of pointsIn(node, R.space(node))) b.expandByPoint(p); return b; },
    step(node, fn) { R.entry(node).steps.push(fn); },
    // an offset in world blocks that runs out between a and b
    slide(node, from, a, b, ease = EASE.out) {
      R.step(node, (s, M, f) => { const k = 1 - ease(span(s, a, b)); if (k) M.multiply(X.makeTranslation(from.x * k * f, from.y * k * f, from.z * k * f)); });
    },
    // turns about an axis through `pivot` (the part's own origin if none), winding down to none
    turn(node, axis, angle, a, b, ease = EASE.out, pivot = null) {
      const p = pivot ?? node.position.clone(), n = axis.clone().normalize();
      R.step(node, (s, M) => { const k = 1 - ease(span(s, a, b)); if (k) about(M, p, Y.makeRotationFromQuaternion(q.setFromAxisAngle(n, angle * k))); });
    },
    // grows from `from` times its size (a number or a vector) to its own size, about `pivot`
    grow(node, from, a, b, ease = EASE.back, pivot = null) {
      const p = pivot ?? node.position.clone(), f0 = typeof from === 'number' ? V(from, from, from) : from;
      R.step(node, (s, M) => { const k = ease(span(s, a, b)); if (k < 1) about(M, p, Y.makeScale(lerp(f0.x, 1, k), lerp(f0.y, 1, k), lerp(f0.z, 1, k))); });
    },
    from(node, at) { R.entry(node).show = s => s >= at; },
    before(fn) { hooks.push(fn); },
    update(s) {
      for (const h of hooks) h(s);
      for (const e of entries) {
        M.identity(); for (const st of e.steps) st(s, M, e.f);
        M.decompose(e.w.position, e.w.quaternion, e.w.scale);
        if (e.show) e.w.visible = e.show(s);
      }
    },
  };
  return R;
}

// Legs fold at two joints: the hip, where the support arm meets the body, and the knee, where the piston leaves the arm.
// A leg is its lower parts and its upper parts (on the body). The lower parts are the foot and piston rod on the fixed
// base, and may also hold a piston housing on the body or under the arm, which then swings with the knee but does not
// slide. Each frame a leg gets `b` (how far the body is lowered, blocks), `th` (hip angle, up is positive), `kn` (knee
// angle), `yaw` and `ext` (how far the piston is pulled in, blocks). `plant(b)` is the hip angle, knee straight, that keeps
// the foot on the ground with the body lowered by b; `stand(b, ext)` the same with the lower leg held at its own angle
// (kn = -th), as a hinged knee does. `fold1`, `fold2` turn the arm to `armUp` and the lower leg to `legDir` (degrees
// above level). With `pivots`, the hip and knee are the origins of the first upper part and of the first lower part on
// the body.
function legRig(R, list, { armUp = 96, legDir = -78, pivots = false } = {}) {
  const up = V(0, 1, 0), X = new THREE.Matrix4(), Y = new THREE.Matrix4(), q = new THREE.Quaternion();
  const under = (n, a) => { for (let o = n.parent; o; o = o.parent) if (o === a) return true; return false; };
  return list.map(([lower, upper], i) => {
    const L = R.space(lower[0]), f = R.entry(lower[0]).f;
    const kind = n => upper.some(u => under(n, u)) ? 'child' : R.space(n) === L ? 'base' : 'body';
    const base = lower.filter(n => kind(n) === 'base');
    const pl = base.flatMap(n => pointsIn(n, L)), pu = upper.flatMap(n => pointsIn(n, L));
    const c = pl.reduce((a, p) => a.add(p), V(0, 0)).multiplyScalar(1 / pl.length), d = V(c.x, 0, c.z).normalize(), r = p => p.x * d.x + p.z * d.z;
    let minY = Infinity, maxY = -Infinity, rIn = Infinity, rOut = -Infinity;
    for (const p of pl) { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    for (const p of pu) { rIn = Math.min(rIn, r(p)); rOut = Math.max(rOut, r(p)); }
    const foot = pl.filter(p => p.y < minY + 0.05 * (maxY - minY)), rF = foot.reduce((a, p) => a + r(p), 0) / foot.length;
    let hip, knee;
    if (pivots) {
      const inL = o => L.worldToLocal(o.getWorldPosition(V(0, 0)));
      hip = inL(upper[0]); knee = inL(lower.find(n => kind(n) !== 'base') ?? lower[0]);
    } else {
      const head = pl.filter(p => p.y > maxY - 0.08 * (maxY - minY)), rK = head.reduce((a, p) => a + r(p), 0) / head.length, yK = head.reduce((a, p) => a + p.y, 0) / head.length;
      let yH = -Infinity; for (const p of pu) if (r(p) < rIn + 0.15 * (rOut - rIn)) yH = Math.max(yH, p.y);
      hip = d.clone().multiplyScalar(rIn).setY(yH); knee = d.clone().multiplyScalar(rK).setY(yK);
    }
    const yH = hip.y, rH = r(hip), yK = knee.y, rK = r(knee), axis = d.clone().cross(up).normalize();
    const alpha = Math.atan2(minY - yH, rF - rH), len = Math.hypot(minY - yH, rF - rH);
    const phiA = Math.atan2(yK - yH, rK - rH), phiL = Math.atan2(minY - yK, rF - rK), LA = Math.hypot(yK - yH, rK - rH);
    const dirL = d.clone().multiplyScalar(rF - rK).setY(minY - yK).normalize();
    const fold1 = deg(armUp) - phiA, fold2 = deg(legDir) - phiL - fold1;
    const leg = {
      i, b: 0, th: 0, kn: 0, yaw: 0, ext: 0, fold1, fold2, dir: d, lift: -dirL.y,
      plant: b => Math.asin(clamp((minY - yH + b * f) / len, -1, 1)) - alpha,
      stand: (b, ext = 0) => Math.asin(clamp(Math.sin(phiA) + (b + ext * dirL.y) * f / LA, -1, 1)) - phiA,
    };
    const Z = new THREE.Matrix4(), W = new THREE.Matrix4(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
    // moves `n` by yaw and hip about `hipN` and by the knee about `kneeN`, all in the frame of n's holder's parent
    const swing = (M, n, hipN, kneeN, axisN, upN, own) => {
      if (own) { if (leg.yaw) R.about(M, hipN, Z.makeRotationFromQuaternion(q2.setFromAxisAngle(upN, leg.yaw))); R.about(M, hipN, Y.makeRotationFromQuaternion(q.setFromAxisAngle(axisN, leg.th))); }
      if (leg.kn) R.about(M, kneeN, W.makeRotationFromQuaternion(q3.setFromAxisAngle(axisN, leg.kn)));
    };
    const frameOf = n => {
      const U = R.space(n), toU = U.matrixWorld.clone().invert(), at = p => U.worldToLocal(L.localToWorld(p.clone()));
      return { hipN: at(hip), kneeN: at(knee), axisN: axis.clone().transformDirection(L.matrixWorld).transformDirection(toU), upN: up.clone().transformDirection(L.matrixWorld).transformDirection(toU) };
    };
    for (const n of lower) {
      const k = kind(n), F = frameOf(n);
      R.step(n, (s, M, f) => {
        if (k === 'base') M.multiply(X.makeTranslation(0, -leg.b * f, 0));
        swing(M, n, F.hipN, F.kneeN, F.axisN, F.upN, k !== 'child');
        if (k === 'base' && leg.ext) M.multiply(X.makeTranslation(-dirL.x * leg.ext * f, -dirL.y * leg.ext * f, -dirL.z * leg.ext * f));
      });
    }
    for (const n of upper) {
      const F = frameOf(n);
      R.step(n, (s, M) => { if (leg.yaw) R.about(M, F.hipN, Z.makeRotationFromQuaternion(q2.setFromAxisAngle(F.upN, leg.yaw))); R.about(M, F.hipN, Y.makeRotationFromQuaternion(q.setFromAxisAngle(F.axisN, leg.th))); });
    }
    return leg;
  });
}

// The block build the player placed, one instanced box per block so each can be drawn in on its own, and the sparks
// that carry the blocks into the machine.
function blockStage(inst, plan, B = BLUEPRINT.get(inst.T.tier)) {
  if (!B) return null;
  const group = new THREE.Group(); group.position.copy(inst.root.position); group.rotation.y = Math.PI; stage.add(group);
  const [sx, , sz] = B.size, byType = new Map(), all = [], unit = new THREE.BoxGeometry(1, 1, 1), meshes = [];
  for (const blk of B.blocks) { if (!byType.has(blk[3])) byType.set(blk[3], []); byType.get(blk[3]).push(blk); }
  let controller = null;
  for (const [s, list] of byType) {
    const k = KEY[s], clear = k.opacity !== undefined, glow = k.glow ? { emissive: 0xffffff, emissiveMap: faceTexture(s), emissiveIntensity: k.glow } : {};
    const mat = clear
      ? new THREE.MeshStandardMaterial({ map: faceTexture(s), transparent: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0, depthWrite: false, ...glow })
      : new THREE.MeshStandardMaterial({ map: faceTexture(s), roughness: 0.6, metalness: s === 'F' || s === 'N' ? 0.35 : 0.1, ...glow });
    const mesh = new THREE.InstancedMesh(unit, mat, list.length); mesh.renderOrder = clear ? 2 : 0; mesh.frustumCulled = false; group.add(mesh); meshes.push(mesh);
    if (s === 'C') controller = mat;
    list.forEach(([x, y, z], i) => all.push({ mesh, i, s, p: V(x + 0.5 - sx / 2, y + 0.5, z + 0.5 - sz / 2) }));
  }
  let top = 0; for (const b of all) top = Math.max(top, b.p.y);
  all.forEach((b, n) => { b.order = b.s === 'C' ? 1 : clamp((top - b.p.y) / Math.max(top, 1) * 0.86 + sparkSeed(n * 3 + 1) * 0.12, 0, 0.98); });
  const target = V(0, plan.core, 0), [a, b] = plan.blocks, life = 0.42, dummy = new THREE.Object3D();
  // sparks: each one leaves a block as it goes and spirals in to the machine's heart
  const N = Math.min(all.length, 90 + inst.T.size * 22), sp = [];
  for (let j = 0; j < N; j++) {
    const blk = all[Math.floor(sparkSeed(j * 7 + 3) * all.length)], born = a + (b - a - life) * blk.order + sparkSeed(j * 7 + 4) * 0.25;
    sp.push({ p: blk.p, born, life: 0.7 + sparkSeed(j * 7 + 5) * 0.6, r0: Math.hypot(blk.p.x, blk.p.z), a0: Math.atan2(blk.p.z, blk.p.x), lift: 0.3 + sparkSeed(j * 7 + 6) * 0.9 });
  }
  const pPos = new Float32Array(N * 3), pCol = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.28 + inst.T.size * 0.012, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false; points.renderOrder = 6; group.add(points);
  const hot = new THREE.Color(inst.T.model?.hot ?? 0xffffff), col = new THREE.Color();
  return s => {
    group.visible = s < b + 1.6;
    if (!group.visible) return;
    for (const blk of all) {
      const start = a + (b - a - life) * blk.order, e = EASE.inOut(span(s, start, start + life));
      dummy.position.copy(blk.p).lerp(target, e * 0.3); dummy.rotation.set(0, e * 1.4, 0); dummy.scale.setScalar(Math.max(1 - e, 1e-4));
      dummy.updateMatrix(); blk.mesh.setMatrixAt(blk.i, dummy.matrix);
    }
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    if (controller) controller.emissiveIntensity = KEY.C.glow * (1 + 5 * span(s, 0, 0.5) * (0.6 + 0.4 * Math.sin(s * 14)));
    sp.forEach((q, j) => {
      const k = span(s, q.born, q.born + q.life), e = EASE.inOut(k), on = k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
      const r = lerp(q.r0, 0.15, e), ang = q.a0 + 2.4 * e;
      pPos[j * 3] = Math.cos(ang) * r; pPos[j * 3 + 1] = lerp(q.p.y, target.y, e) + Math.sin(Math.PI * k) * q.lift; pPos[j * 3 + 2] = Math.sin(ang) * r;
      col.copy(inst.A.color).offsetHSL(inst.turn.value, 0, 0).lerp(hot, e * 0.6).multiplyScalar(on * 1.3);
      pCol[j * 3] = col.r; pCol[j * 3 + 1] = col.g; pCol[j * 3 + 2] = col.b;
    });
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  };
}

// A glow on the ground under the forming machine, and a ring of light around it.
function buildPad(inst, plan) {
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, r = inst.T.size * (plan.padR ?? 0.62);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTexture(), color: inst.A.color.clone(), ...add }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 72, 1), new THREE.MeshBasicMaterial({ color: inst.A.color.clone(), ...add, side: THREE.DoubleSide }));
  for (const m of [glow, ring]) { m.rotation.x = -Math.PI / 2; m.position.copy(inst.root.position).setY(0.03); m.renderOrder = 4; stage.add(m); }
  return s => {
    const [g, k, size] = plan.pad?.(s) ?? [Math.min(span(s, 0.2, 0.8), 1 - span(s, plan.A - 0.6, plan.A + 0.4)) * 0.55, Math.min(span(s, 0.3, 1.0), 1 - span(s, plan.A - 1.2, plan.A)), 1];
    glow.visible = g > 0.001; ring.visible = k > 0.001;
    glow.material.opacity = g; glow.scale.setScalar(r * 2.6 * size);
    ring.material.opacity = k * 0.7; ring.scale.setScalar(r * size * (0.97 + 0.03 * Math.sin(s * 9)));
    glow.material.color.copy(inst.A.color).offsetHSL(inst.turn.value, 0, 0); ring.material.color.copy(glow.material.color);
  };
}

// Puts the plan of the machine's tier on its model. `get` finds a part by name; `extra` holds the body and any parts drawn
// by the page itself (the black hole, the polar jet).
function assemble(inst, get, extra) {
  const plan = PLANS[inst.T.tier], R = assemblyRig(), X = new THREE.Matrix4();
  let dropFn = () => 0, legFn = null, legs = [], revealFn = () => null;
  const node = n => typeof n === 'string' ? get(n) : n, each = (names, fn) => { for (const n of [names].flat()) { const o = node(n); if (o) fn(o, n); } };
  const c = {
    ...extra, R, inst, get: node,
    outward(n) { const m = R.bounds(node(n)).getCenter(V(0, 0)); return V(m.x, 0, m.z).normalize(); },
    drop(fn) { dropFn = fn; R.step(extra.body, (s, M, f) => M.multiply(X.makeTranslation(0, -fn(s) * f, 0))); },
    dropAt: s => dropFn(s),
    legs(list, fn, cfg) { legs = legRig(R, list.map(([lo, up]) => [lo.map(node).filter(Boolean), up.map(node).filter(Boolean)]), cfg); legFn = fn; },
    // folded until a, then the knee straightens and the leg swings down to plant with the body lowered by bPlant
    unfold(leg, s, a, dur, bPlant, b) {
      if (s < a) return [b, leg.fold1, leg.fold2];
      if (s < a + dur) return [b, lerp(leg.fold1, leg.plant(bPlant), EASE.inOut(span(s, a, a + dur))), lerp(leg.fold2, 0, EASE.inOut(span(s, a, a + dur * 0.75)))];
      return [b, leg.plant(b), 0];
    },
    // raised on the hip by th0 with the piston pulled in by ret, the leg swings down from a over dur and the piston runs
    // out to the ground as it arrives; the foot then stays on the ground however the body moves
    swingDown(leg, s, a, dur, th0, ret) {
      const b = dropFn(s), k = EASE.inOut(span(s, a, a + dur));
      return [b, lerp(th0, leg.plant(b), k), 0, 0, ret * (1 - EASE.inOut(span(s, a + dur * 0.55, a + dur + 0.25)))];
    },
    reveal(fn) { revealFn = fn; },
    slide: (names, from, a, b, ease) => each(names, (o, n) => R.slide(o, typeof from === 'function' ? from(n) : from, a, b, ease)),
    turn: (names, axis, angle, a, b, ease, pivot) => each(names, o => R.turn(o, axis, angle, a, b, ease, pivot)),
    grow: (names, from, a, b, ease, pivot) => each(names, o => R.grow(o, from, a, b, ease, typeof pivot === 'function' ? pivot(o) : pivot)),
    from: (names, at) => each(names, o => R.from(o, at)),
    bottom: o => { const b = R.bounds(o); return V((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2); },
  };
  for (const m of [extra.body]) R.entry(m);
  plan.setup(c);
  if (legFn) R.before(s => { for (const leg of legs) { const [b, th, kn = 0, yaw = 0, ext = 0] = legFn(s, leg.i, leg); leg.b = b; leg.th = th; leg.kn = kn; leg.yaw = yaw; leg.ext = ext; } });
  const U = revealUniforms(inst), here = new THREE.Vector3();
  return s => {
    R.update(s);
    const r = revealFn(s);
    U.uRevMode.value = r ? (r.plane !== undefined ? 2 : 1) : 0;
    if (r?.plane !== undefined) U.uRev.value.set(0, 0, 0, inst.root.getWorldPosition(here).y + r.plane);
    else if (r) { const p = r.centre(here); U.uRev.value.set(p.x, p.y, p.z, r.radius); }
    U.uRevCol.value.copy(inst.A.color).offsetHSL(inst.turn.value, 0, 0);
    if (c.discScale && extra.hole) extra.hole.tilt.scale.setScalar(c.discScale(s));
    if (c.jetScale && extra.jet) { const k = Math.max(c.jetScale(s), 1e-3), g = extra.jet.group; g.visible = k > 0.002; g.scale.set(1, k, 1); g.position.y = extra.jetFrom * (1 - k); }
    inst.starOn = c.starOn?.(s);
  };
}
// The plan for each tier: when the blocks are drawn in (`blocks`, seconds), where the sparks go (`core`, height in blocks),
// how long the build takes (`A`) and how long the machine then runs before it starts over (`run`).
const PLANS = {
  1: {
    A: 6.2, run: 6.2, blocks: [0.5, 1.9], core: 1.6, fit: 4.85,
    sub: 'Build concept · the blocks are drawn in, a compact box forms, its legs fold out and it stands up, the hatch, pipe and power intake fold out, then it powers on',
    setup(c) {
      const drop = 1.12;
      c.drop(s => drop * (1 - EASE.inOut(span(s, 3.85, 4.85))));
      c.legs(['south', 'east', 'north', 'west'].map(n => [[`leg_${n}_base`], [`support_arm_${n}`]]), (s, i, leg) => c.unfold(leg, s, 2.95 + i * 0.07, 0.8, drop, c.dropAt(s)));
      c.reveal(s => s < 2.5 ? { plane: lerp(-0.05, 4.4, EASE.inOut(span(s, 1.15, 2.45))) } : null);
      c.slide(['capacitor_left', 'capacitor_right'], n => c.outward(n).multiplyScalar(-0.5), 2.45, 2.95, EASE.back);
      c.slide(['energy_core', 'armor_rails'], V(0, -1.05, 0), 2.6, 3.2, EASE.back);
    },
  },
  2: {
    A: 5.0, run: 6.2, blocks: [0.4, 1.7], core: 1.6, fit: 3.55,
    sub: 'Build concept · the blocks are drawn in, the body forms crouched with its legs folded up, the legs swing down in pairs, the pistons push it up, the hatch, pipe and power intake fold out, then it powers on',
    setup(c) {
      // crouched: the arms raised on their hips, the lower legs hanging straight from the knees with the pistons pulled in
      const D = 1.0, th0 = deg(62), ret = 0.55;
      c.drop(s => D * (1 - EASE.back(span(s, 2.95, 3.5))));
      c.legs([['leg_front_left_base', 'support_arm_fl', 'piston_housing_fl'], ['leg_front_right_base', 'support_arm_fr', 'piston_housing_fr'], ['leg_rear_right_base', 'support_arm_rr', 'piston_housing_rr'], ['leg_rear_left_base', 'support_arm_rl', 'piston_housing_rl']]
        .map(([base, arm, housing]) => [[base, housing], [arm]]), (s, i, leg) => {
        // diagonal pairs swing down and the pistons run out until the feet touch, then the legs push the body up
        const a = 2.1 + (i % 2) * 0.14, k = EASE.inOut(span(s, a, a + 0.5)), b = c.dropAt(s);
        const th = s < a + 0.5 ? lerp(th0, leg.stand(D), k) : leg.stand(b);
        return [b, th, -th, 0, ret * (1 - k)];
      }, { pivots: true });
      c.reveal(s => s < 2.05 ? { plane: lerp(-0.05, 7.0, EASE.inOut(span(s, 0.85, 2.0))) } : null);
      c.slide(['capacitor_left', 'capacitor_right'], n => c.outward(n).multiplyScalar(-0.5), 1.8, 2.2, EASE.out);
    },
  },
  3: {
    A: 7.0, run: 6.2, blocks: [0.5, 2.2], core: 0.15, padR: 0.42, fit: 5.55,
    sub: 'Build concept · the blocks are drawn into the ground, the machine rises out of it with its supports folded, they unfold and it stands, the rings and towers come out, the hatch, pipe and power intake fold out, then it powers on',
    pad: s => [Math.min(span(s, 0.3, 1.0), 1 - span(s, 3.6, 4.6)) * 0.8, Math.min(span(s, 0.4, 1.1), 1 - span(s, 3.4, 4.2)), 1 + 0.25 * span(s, 1.2, 3.4)],
    setup(c) {
      const deep = 16, high = 2.75;
      c.drop(s => s < 3.4 ? lerp(deep, high, EASE.out(span(s, 1.3, 3.4))) : high * (1 - EASE.inOut(span(s, 4.55, 5.5))));
      c.legs([1, 2, 3, 4, 5, 6].map(n => [[`footpad_0${n}`], [`support_arm_0${n}`]]), (s, i, leg) => c.unfold(leg, s, 3.45 + i * 0.07, 0.95, high, c.dropAt(s)));
      c.from('magnetic_confinement', 5.1);
      c.slide('magnetic_confinement', V(0, 4.5, 0), 5.1, 6.3, EASE.out);
      c.grow('magnetic_confinement', V(1.6, 1, 1.6), 5.1, 6.3, EASE.out);
      c.turn('magnetic_confinement', V(0, 1, 0), Math.PI * 3, 5.1, 6.4);
      c.slide(['tower_left', 'tower_right'], V(0, -3.2, 0), 4.9, 5.8, EASE.back);
      c.slide(['capacitor_left', 'capacitor_right'], n => c.outward(n).multiplyScalar(-1.5), 5.4, 6.1, EASE.back);
      c.grow('energy_core', V(1, 0.4, 1), 5.0, 6.0, EASE.back, c.bottom);
    },
  },
  4: {
    A: 7.6, run: 6.2, blocks: [0.5, 2.4], core: 11.43, fit: 6.0,
    sub: 'Build concept · the blocks are drawn into a spark that ignites into the star, its flux rings spin up, the frame closes in around it, the legs swing down in pairs and the pistons plant the feet, the hatch, pipe and power intake fold out, then it powers on',
    setup(c) {
      c.grow('stellar_core', 0.02, 1.3, 2.5, EASE.back); c.from('stellar_core', 1.3);
      ['flux_ring_south', 'flux_ring_north'].forEach((n, i) => { c.grow(n, 0.15, 2.0 + i * 0.25, 3.3 + i * 0.25, EASE.out); c.turn(n, V(0, 1, 0), Math.PI * 5, 2.0 + i * 0.25, 3.5 + i * 0.25); c.from(n, 2.0 + i * 0.25); });
      c.slide(['condenser', 'field_collector'], V(0, -3.2, 0), 2.8, 4.0);
      c.slide(['field_injector', 'polar_crown'], V(0, 4.2, 0), 3.0, 4.3);
      c.slide('main_chassis', V(0, -2.6, 0), 3.1, 4.3);
      c.slide('laser_emitter', V(0, -3.2, 0), 3.4, 4.6);
      c.slide(['armor_rail_left', 'armor_rail_right', 'capacitor_left', 'capacitor_right'], n => c.outward(n).multiplyScalar(3.2), 3.3, 4.6);
      // the legs form raised on their hips with the pistons pulled in, swing down in opposite pairs, the pistons run out
      // to the ground, and the machine settles onto them
      c.drop(s => 0.18 * Math.sin(Math.PI * span(s, 5.45, 6.0)));
      c.legs([1, 2, 3, 4, 5, 6, 7, 8].map(n => [[`footpad_0${n}`], [`support_arm_0${n}`]]), (s, i, leg) => c.swingDown(leg, s, 4.3 + [0, 2, 1, 3][i % 4] * 0.12, 0.75, deg(62), 0.5));
      const star = c.get('stellar_core');
      c.reveal(s => s < 5.2 ? { centre: v => star.getWorldPosition(v), radius: lerp(3.6, 25, EASE.inOut(span(s, 2.6, 5.1))) } : null);
      c.starOn = s => span(s, 1.3, 2.4);
    },
  },
  5: {
    A: 10.9, run: 12, blocks: [0.5, 3.0], core: 14.3, fit: 9.0,
    sub: 'Build concept · the blocks are drawn into a black hole, its disc swells and settles, the machine forms outward from it while its rings level out, the legs swing down and plant, the pylons rise, the hatch, pipe and power intake fold out and the jet fires',
    setup(c) {
      const H = c.hole;
      c.drop(s => 0.22 * Math.sin(Math.PI * span(s, 8.0, 8.6)));
      if (H) {
        c.R.grow(H.core, 0.02, 1.0, 2.0, EASE.back); c.R.from(H.core, 1.0);
        c.discScale = s => s < 3.4 ? lerp(0.02, 1.6, EASE.out(span(s, 2.0, 3.4))) : lerp(1.6, 1, EASE.inOut(span(s, 3.4, 4.2)));
      }
      // everything forms where it is, inside a sphere growing out of the core: nothing pops in
      const core = H?.core ?? c.body;
      c.reveal(s => s < 7.05 ? { centre: v => core.getWorldPosition(v), radius: s < 3.3 ? 0 : lerp(1.5, 30, span(s, 3.3, 7.0)) } : null);
      // the stack under the core telescopes down out of it
      c.slide(['gravitational_array', 'inversion'], V(0, 0.9, 0), 3.6, 4.8, EASE.inOut);
      c.slide('main_chassis', V(0, 1.8, 0), 3.9, 5.2, EASE.inOut);
      c.slide('laser_emitter', V(0, 3.2, 0), 4.2, 5.6, EASE.inOut);
      // the rings come round tilted and spinning, and level out
      ['graviton_limiter', 'orbital_array', 'upper_array'].forEach((n, i) => {
        const a = 3.4 + i * 0.3;
        c.turn(n, V(1, 0, 0.3), deg([64, -56, 50][i]), a, a + 2.4, EASE.inOut);
        c.turn(n, V(0, 1, 0), Math.PI * 4, a, a + 2.6);
      });
      c.turn('perimeter', V(0, 1, 0), Math.PI * 2, 4.8, 7.0);
      c.legs([1, 2, 3, 4, 5, 6, 7, 8].map(n => [[`footpad_0${n}`], [`support_arm_0${n}`]]), (s, i, leg) => c.swingDown(leg, s, 6.7 + [0, 2, 1, 3][i % 4] * 0.13, 0.8, deg(58), 0.85));
      // the pylons run up out of the knee collars to the halo, each cut by a rising level of its own
      const U = revealUniforms(c.inst), P = { uRev: { value: new THREE.Vector4(0, 0, 0, -1e3) }, uRevMode: { value: 2 }, uRevCol: U.uRevCol, uRevBand: U.uRevBand }, here = V(0, 0);
      for (let n = 1; n <= 8; n++) c.get(`pylon_0${n}`)?.traverse(o => { if (o.isMesh) o.material = ownRevealable(o.material, P); });
      c.R.before(s => { P.uRevMode.value = s < 9.35 ? 2 : 0; P.uRev.value.w = c.inst.root.getWorldPosition(here).y + lerp(5.6, 23.2, EASE.inOut(span(s, 8.3, 9.3))); });
      c.jetScale = s => EASE.out(span(s, PLANS[5].A - 0.3, PLANS[5].A + 0.5));
    },
  },
};

// ---------- views ----------
let view = null;
function show(mode) {
  view = mode;
  stage.traverse(o => { if (o.geometry) o.geometry.dispose(); }); stage.clear(); guide.clear(); machines = [];
  grass.visible = building; ground.visible = !building;
  const line = new THREE.LineBasicMaterial({ color: 0x42ffff, transparent: true, opacity: 0.55 });
  const foot = (x, s) => { const h = s / 2; guide.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([V(x - h, 0.04, -h), V(x + h, 0.04, -h), V(x + h, 0.04, h), V(x - h, 0.04, h)]), line)); };
  let target, dist;
  if (mode === 'all') {
    const xs = { 1: -40, 2: -30.5, 3: -16, 4: 4.5, 5: 30 };
    for (const n of [1, 2, 3, 4, 5]) { machines.push(makeMachine(n, xs[n], false)); foot(xs[n], TIERS[n].size); tag(`${TIERS[n].name} · ${TIERS[n].size} blocks`, xs[n], TIERS[n].height + 1.8, 0, 1.6); }
    target = V(0, 9.8, 0); dist = 117;
    $('#title').textContent = 'Quantum Extractor Mk I to V'; $('#sub').textContent = 'Size line-up at one scale · Mk I is 5 blocks wide, Mk II 7, Mk III 15, Mk IV 19 and Mk V 25';
    if (building) $('#sub').textContent = 'Build concept at one scale · each tier forms from the blocks of its build, then powers on';
    else if (blueprints) $('#sub').textContent = `Test-world builds at one scale, placeholder blocks · ${[1, 2, 3, 4, 5].map(n => `${TIERS[n].name} ${blueprintCount(n) ? blueprintCount(n).toLocaleString('en-US') + ' blocks' + (isMockup(n) ? ' (mockup)' : '') : 'not built yet'}`).join(' · ')}`;
  } else {
    const T = TIERS[mode], h = T.size / 2; machines.push(makeMachine(mode));
    foot(0, T.size); tag(`${T.size} blocks`, 0, 0.9, h + 0.9, 0.5 + T.size / 36);
    if (mode !== 1) mk1Box(-h - 4.5, 0, 0.5 + T.size / 36);
    const steve = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.3), new THREE.MeshStandardMaterial({ color: 0x79c10f, roughness: 0.8 })); steve.position.set(-h - 1.2, 0.9, 0); guide.add(steve);
    target = V(0, T.height * 0.46, 0); dist = T.size * 2.5 + 8;
    $('#title').textContent = `Quantum Extractor ${T.name}`; $('#sub').textContent = T.sub;
    if (building) $('#sub').textContent = PLANS[mode].sub;
    else if (blueprints) $('#sub').textContent = blueprintCount(mode) ? `${isMockup(mode) ? 'Mockup, not yet built in the test world' : 'Test-world build'} · ${T.size} × ${T.size} × ${T.size} blocks · ${blueprintCount(mode).toLocaleString('en-US')} placeholder blocks, see the key` : `Test-world build · not built yet (the ${T.size} block ring is still empty)`;
  }
  scene.fog.density = 0.66 / dist;
  const [yaw0, pitch0] = TIERS[mode]?.view ?? [mode === 'all' ? 0 : 8, 13];
  const yaw = THREE.MathUtils.degToRad(+(params.get('yaw') ?? yaw0)), pitch = THREE.MathUtils.degToRad(+(params.get('pitch') ?? pitch0));
  if (params.has('dist')) dist = +params.get('dist');
  if (params.has('ty')) target.y = +params.get('ty');
  if (params.has('tx')) target.x = +params.get('tx');
  if (params.has('tz')) target.z = +params.get('tz');
  controls.target.copy(target);
  camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  for (const b of document.querySelectorAll('#tier button')) b.setAttribute('aria-pressed', b.dataset.tier === String(mode));
}

// ---------- options ----------
let pulsing = true, cycling = false;   // cycling: Mk V turns through every colour
$('#tier').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.tier === 'all' ? 'all' : +b.dataset.tier); });
$('#guide').addEventListener('click', e => { guide.visible = !guide.visible; e.currentTarget.setAttribute('aria-pressed', guide.visible); });
$('#pulse').addEventListener('click', e => { pulsing = !pulsing; e.currentTarget.setAttribute('aria-pressed', pulsing); });
$('#spin').addEventListener('click', e => { controls.autoRotate = !controls.autoRotate; e.currentTarget.setAttribute('aria-pressed', controls.autoRotate); });
$('#rgb').addEventListener('click', e => { cycling = !cycling; e.currentTarget.setAttribute('aria-pressed', cycling); });
$('#key').innerHTML = '<b>Placeholder key</b>' + Object.values(KEY).map(k => `<div><span class="swatch" style="background:#${k.color.toString(16).padStart(6, '0')}"></span>${k.block} · ${k.name}</div>`).join('');
function setBlueprints(on) { blueprints = on; $('#bp').setAttribute('aria-pressed', on); $('#key').hidden = !on; show(view); }
$('#bp').addEventListener('click', () => setBlueprints(!blueprints));
$('#build').addEventListener('click', e => { building = !building; e.currentTarget.setAttribute('aria-pressed', building); show(view); });
if (params.has('build')) { building = true; $('#build').setAttribute('aria-pressed', true); }
if (params.has('bp')) { blueprints = true; $('#bp').setAttribute('aria-pressed', true); $('#key').hidden = false; }
const fixedTurn = params.has('rgb') ? +params.get('rgb') : null;
if (fixedTurn !== null) { cycling = true; $('#rgb').setAttribute('aria-pressed', true); }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (params.has('still') || calm) { controls.autoRotate = false; $('#spin').setAttribute('aria-pressed', false); }
if (calm) { pulsing = false; $('#pulse').setAttribute('aria-pressed', false); }
if (params.has('noguide')) { guide.visible = false; $('#guide').setAttribute('aria-pressed', false); }
const fixedPhase = params.has('phase') ? +params.get('phase') : null;
show(params.get('tier') === 'all' ? 'all' : (TIERS[params.get('tier')] ? +params.get('tier') : 2));
// The Solar Arrays section (solar.js) borrows the stage, camera and loader, and swaps the toolbar while it is open.
const solar = solarSection({ THREE, $, stage, guide, scene, camera, controls, label, loader: modelLoader, ground, grass, KEY, faceTexture, blackHole, accent, pixelated,
  clearMiners: () => { stage.traverse(o => { if (o.geometry) o.geometry.dispose(); }); stage.clear(); guide.clear(); machines = []; },
  showMiners: () => show(view) });
// The Gravitron Cores section (cores.js) works the same way, and reuses the extractors' star, black hole and beam glow.
const cores = coresSection({ THREE, $, stage, guide, scene, camera, controls, label, ground, grass, accent, blackHole, starSurface, modelFile, glowTexture, solar, buildBlueprint, blockStage, buildPad,
  clearMiners: () => { stage.traverse(o => { if (o.geometry) o.geometry.dispose(); }); stage.clear(); guide.clear(); machines = []; },
  showMiners: () => show(view) });

// ---------- render loop ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.45, 0.9)); composer.addPass(new OutputPass());
function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const clock = new THREE.Clock();
let t = 0;
// Test recordings (`rec`) step the page one fixed frame at a time from outside instead of running on the clock.
const recording = params.has('rec');
function frame(step) {
  const dt = recording ? step ?? 0 : Math.min(clock.getDelta(), 0.05); t += dt;
  controls.update();
  const flick = 0.78 + 0.22 * Math.sin(t * 7.0);
  for (const m of machines) {
    let u, s = 0;
    if (m.build) {
      // the build runs on its own clock: the model holds its rest pose while it forms, then plays its cycle
      if (m.build.ready && m.build.t0 === null) m.build.t0 = t;
      s = m.build.ready ? fixedBuild ?? t - m.build.t0 : 0;
      if (fixedBuild === null && s > m.build.A + m.build.run) { m.build.t0 = t; s = 0; }
      m.power = clamp((s - m.build.A) / 0.6, 0, 1);
      u = s < m.build.A || !pulsing ? 0 : fixedPhase ?? ((s - m.build.A) / m.T.cycle) % 1;
    } else u = fixedPhase ?? (pulsing ? (t / m.T.cycle) % 1 : 0);
    const P = m.T.pulse(u);
    m.turn.value = cycling && m.T.model?.rgb ? (fixedTurn ?? (t / 9) % 1) : 0;
    m.body.position.y = P.dy;
    m.A.beamCore.opacity = (0.5 + 0.2 * flick) * (0.8 + 0.4 * P.charge); m.A.beamGlow.opacity = (0.06 + 0.05 * flick) * (1 + 1.2 * P.charge);
    m.buildS = s;
    for (const tick of m.ticks) tick(P, t, dt);
    if (m.build) { for (const part of m.build.parts) part?.(s); m.build.model?.(s); }
    m.mine(P, t);
  }
  solar.tick(dt);
  cores.tick(dt);
  composer.render();
  if (!recording) requestAnimationFrame(frame);
}
if (recording) window.recordStep = frame;
frame();
