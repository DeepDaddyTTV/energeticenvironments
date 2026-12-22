// ---------- the star, as the Quantum Extractor Mk IV draws it in game ----------
// A true sphere whose surface boils behind it like the inside of an end portal: four sheets of texture laid flat across the
// line of sight, sliding and turning over each other, so it looks the same from every side. Round it a corona, and flares
// made of specks: arches that stand on the surface, jets thrown off it, and a thin wind blowing outwards. Textures, numbers
// and timing are the mod's own, so this and the game show the same star.
const SURFACE = 'data:image/png;base64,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', CELLS = 'data:image/png;base64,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';
const PALE = [255, 240, 168], WARM = [255, 181, 46], DEEP = [232, 80, 26], TAU = Math.PI * 2;
const ARCHES = 7, JETS = 6;
const FADE = [[0.96, 0, 0], [1, 0.5, 0], [1.03, 0.46, 0.1], [1.08, 0.33, 0.3], [1.16, 0.21, 0.5], [1.3, 0.11, 0.75], [1.5, 0.05, 1], [1.8, 0.015, 1], [2.1, 0, 1]];

// a number from 0 to 1 that is always the same for the same pair of whole numbers
function chance(a, b) {
  let h = Math.imul(a, 0x9E3779B9) + Math.imul(b, 0x85EBCA6B) + 0x165667B1 | 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15;
  return (h >>> 8) / 16777216;
}
const mix = (a, b, t) => { t = Math.min(1, Math.max(0, t)); return a.map((v, i) => v + (b[i] - v) * t); };
const slide = (t, v) => ((t * v) % 1 + 1) % 1;

// `hue` is the machine's colour. `detail` keeps the texels and specks the size they are in game on a bigger star: at 2 they
// are half the size, and there are twice as many specks along each flare. Returns a group to place and tick(seconds, charge, flare, camera).
export function gameStar(THREE, radius, hue, detail = 1) {
  const ARCH_SPECKS = Math.round(26 * detail), JET_SPECKS = Math.round(26 * detail), WIND = Math.round(110 * detail), COUNT = ARCHES * ARCH_SPECKS + JETS * JET_SPECKS + WIND, bit = radius / detail;
  const group = new THREE.Group(), tone = new THREE.Color(hue), HUE = [tone.r, tone.g, tone.b].map(v => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  const tex = src => { const t = new THREE.TextureLoader().load(src); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
  // the game adds its colours up as they show on screen; this page works in linear light and grades afterwards
  const OUT = 'vec3 toLinear(vec3 c){ return pow(clamp(c,0.0,1.0),vec3(2.2)); }';
  const uniforms = { uSurface: { value: tex(SURFACE) }, uCells: { value: tex(CELLS) }, uHeat: { value: 1 }, uAcross: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uSheet: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 44), new THREE.ShaderMaterial({ uniforms,
    vertexShader: `varying vec3 vN, vW; void main(){ vN=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D uSurface, uCells; uniform float uHeat; uniform vec3 uAcross, uUp; uniform vec4 uSheet[4]; varying vec3 vN, vW; ${OUT}
      vec2 at(vec2 p, vec4 s){ float c=cos(s.y)*s.x, d=sin(s.y)*s.x; return vec2(p.x*c-p.y*d,p.x*d+p.y*c)+s.zw; }     // tiles, turn, slide
      void main(){
        vec3 n=normalize(vN); vec2 p=vec2(dot(n,uAcross),dot(n,uUp)); float facing=clamp(dot(n,normalize(cameraPosition-vW)),0.0,1.0);
        vec3 c=texture2D(uSurface,at(p,uSheet[0])).rgb*mix(vec3(0.55,0.36,0.16),vec3(1.0),facing);
        float seen=mix(0.3,1.0,facing)*uHeat;
        c+=texture2D(uCells,at(p,uSheet[1])).rgb*vec3(1.0,0.80,0.42)*0.42*seen;
        c+=texture2D(uCells,at(p,uSheet[2])).rgb*vec3(1.0,0.60,0.24)*0.34*seen;
        c+=texture2D(uCells,at(p,uSheet[3])).rgb*vec3(1.0,0.88,0.55)*0.26*seen;
        c+=vec3(1.0,0.78,0.11)*0.5*pow(1.0-facing,5.0);
        gl_FragColor=vec4(toLinear(c)*1.15,1.0); }` }));
  group.add(ball);
  // the corona starts at the limb the viewer sees and always faces them
  const pos = [], col = [], idx = [], SIDES = 64;
  FADE.forEach(([r], i) => { for (let s = 0; s < SIDES; s++) { pos.push(Math.cos(TAU * s / SIDES) * r, Math.sin(TAU * s / SIDES) * r, 0); col.push(0, 0, 0); if (i) { const a = (i - 1) * SIDES + s, b = (i - 1) * SIDES + (s + 1) % SIDES; idx.push(a, a + SIDES, b + SIDES, a, b + SIDES, b); } } });
  const ringGeo = new THREE.BufferGeometry(); ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ringGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); ringGeo.setIndex(idx);
  const corona = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  corona.renderOrder = 3; group.add(corona);
  // specks: little squares that face the viewer
  const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.instanceCount = COUNT;
  const place = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4), paint = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4); quad.setAttribute('aPlace', place); quad.setAttribute('aPaint', paint);
  const specks = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aPlace, aPaint; varying vec4 vC; void main(){ vC=aPaint; vec4 mv=modelViewMatrix*vec4(aPlace.xyz,1.0); mv.xy+=position.xy*aPlace.w*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec4 vC; ${OUT} void main(){ if(vC.a<0.004) discard; gl_FragColor=vec4(toLinear(vC.rgb)*1.25,vC.a); }` }));
  specks.frustumCulled = false; specks.renderOrder = 4; group.add(specks);

  const eye = new THREE.Vector3(), toward = new THREE.Vector3(), across = new THREE.Vector3(), upward = new THREE.Vector3(), centre = new THREE.Vector3(), basis = new THREE.Matrix4(), world = new THREE.Quaternion(), size = new THREE.Vector3();
  const mid = new THREE.Vector3(), along = new THREE.Vector3(), beside = new THREE.Vector3(), p = new THREE.Vector3(), stray = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let next = 0;
  const speck = (at, half, c, k) => { place.setXYZW(next, at.x, at.y, at.z, half); paint.setXYZW(next++, c[0] / 255, c[1] / 255, c[2] / 255, Math.min(1, Math.max(0, k))); };
  const aim = (into, high, round, spin) => { const y = high * 2 - 1, flat = Math.sqrt(Math.max(0, 1 - y * y)), a = round * TAU + spin; return into.set(flat * Math.cos(a), y, flat * Math.sin(a)); };
  function tick(t, charge, flare, camera) {
    uniforms.uHeat.value = 0.72 + 0.3 * charge + 0.1 * flare;
    const s = uniforms.uSheet.value;
    s[0].set(0.36 * detail, 0, slide(t, 0.011), slide(t, 0.007)); s[1].set(0.31 * detail, t * -0.05 + 1.1, slide(t, -0.016), slide(t, 0.010));
    s[2].set(0.47 * detail, t * 0.04 + 2.3, slide(t, 0.012), slide(t, 0.020)); s[3].set(0.39 * detail, t * 0.02 + 4, slide(t, 0.006), slide(t, -0.012));
    group.updateWorldMatrix(true, false); group.getWorldPosition(centre); group.getWorldScale(size); camera.getWorldPosition(eye);
    toward.copy(eye).sub(centre); const far = toward.length(), R = radius * size.x; toward.divideScalar(far);
    across.setFromMatrixColumn(camera.matrixWorld, 0); across.addScaledVector(toward, -across.dot(toward)).normalize(); upward.crossVectors(toward, across);
    uniforms.uAcross.value.copy(across); uniforms.uUp.value.copy(upward);
    corona.visible = far > R * 1.02;
    if (corona.visible) {
      corona.quaternion.copy(group.getWorldQuaternion(world)).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(across, upward, toward)));
      corona.scale.setScalar(radius * far / Math.sqrt(far * far - R * R));
      const c = ringGeo.attributes.color, k = 0.8 + 0.25 * charge + 0.2 * flare;
      FADE.forEach(([, a, cool], i) => { const q = mix(WARM, HUE, cool).map(v => (v / 255) ** 2.2 * a * k); for (let j = 0; j < SIDES; j++) c.setXYZ(i * SIDES + j, ...q); }); c.needsUpdate = true;
    }
    const vigour = 1 + 0.3 * charge + 0.35 * flare, spin = t * 0.12 % TAU; next = 0;
    for (let a = 0; a < ARCHES; a++) {
      const life = 7 + 6 * chance(a, 11), age = t + life * chance(a, 12), round = Math.floor(age / life), phase = age / life - round, seed = a * 7919 + round % 100003 * 31;
      const shown = Math.min(1, phase * 5, (1 - phase) * 4);
      aim(mid, chance(seed, 1), chance(seed, 2), spin); beside.crossVectors(mid, UP); if (beside.lengthSq() < 1e-4) beside.set(1, 0, 0);
      beside.normalize().applyAxisAngle(mid, chance(seed, 3) * TAU); along.crossVectors(mid, beside);
      const spread = 0.2 + 0.28 * chance(seed, 4), height = radius * (0.25 + 0.5 * chance(seed, 5)) * vigour, run = age * (0.16 + 0.14 * chance(seed, 6));
      for (let i = 0; i < ARCH_SPECKS; i++) {
        const f = (run + (i + chance(seed, 200 + i) * 0.7) / ARCH_SPECKS) % 1, lift = Math.sin(f * Math.PI), lean = (f - 0.5) * 2 * spread, reach = radius * 1.01 + height * lift ** 0.8, sway = (chance(seed, 600 + i) - 0.5) * 0.09 * radius * lift;
        p.set(0, 0, 0).addScaledVector(mid, Math.cos(lean) * reach).addScaledVector(along, Math.sin(lean) * reach).addScaledVector(beside, sway);
        speck(p, bit * (0.028 + 0.026 * chance(seed, 1000 + i)), mix(HUE, PALE, 0.25 + 0.6 * lift), shown * (0.4 + 0.6 * lift));
      }
    }
    for (let j = 0; j < JETS; j++) {
      const life = 3.2 + 3 * chance(j, 31), age = t + life * chance(j, 32), round = Math.floor(age / life), phase = age / life - round, seed = j * 6151 + round % 100003 * 17 + 5;
      aim(mid, chance(seed, 1), chance(seed, 2), spin); const reach = radius * (0.4 + 0.55 * chance(seed, 3)) * vigour;
      for (let i = 0; i < JET_SPECKS; i++) {
        const u = (phase - chance(seed, 100 + i) * 0.4) / (0.3 + 0.3 * chance(seed, 400 + i)); if (u <= 0 || u >= 1) { speck(p, 0, PALE, 0); continue; }
        const climbed = 1 - (1 - u) ** 2; stray.set(chance(seed, 700 + i) - 0.5, chance(seed, 1000 + i) - 0.5, chance(seed, 1300 + i) - 0.5).multiplyScalar(0.5 * u).add(mid).normalize();
        speck(p.copy(stray).multiplyScalar(radius + reach * climbed * (0.45 + 0.55 * chance(seed, 1600 + i))), bit * (0.04 + 0.03 * chance(seed, 1900 + i)) * (1 - 0.5 * u), mix(PALE, DEEP, u), Math.min(1, u * 8) * (1 - u) ** 1.5);
      }
    }
    for (let i = 0; i < WIND; i++) {
      const life = 2.4 + 2.6 * chance(i, 51), age = t + life * chance(i, 52), round = Math.floor(age / life), u = age / life - round, seed = i * 4253 + round % 100003 * 13 + 9;
      aim(p, chance(seed, 1), chance(seed, 2), 0).multiplyScalar(radius * (1 + (0.2 + 0.6 * chance(seed, 3)) * u * vigour)); speck(p, bit * 0.026, mix(WARM, HUE, u), 0.6 * Math.sin(u * Math.PI));
    }
    place.needsUpdate = paint.needsUpdate = true;
  }
  return { group, tick };
}

// The same star with its own clock, for any machine: put `core` where it belongs and call tick(dt, power) each frame, where
// power runs from 0 (at rest) to 1 (in a pulse).
export function makeStar(THREE, { radius, color, camera, detail = Math.max(1, radius / 1.68) }) {
  const star = gameStar(THREE, radius, color, detail); let t = 0;
  return { core: star.group, tick(dt, power = 0) { t += dt; star.tick(t, 0.4 + 0.6 * power, power, camera); } };
}
