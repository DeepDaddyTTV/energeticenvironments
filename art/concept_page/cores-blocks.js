// ---------- Gravitron Core mockup block builds ----------
// One layout per tier, front to the north (-z), [x, y, z, key] like builds.js. They keep each model's shape but use plain
// circles and spheres that are easy to build by hand, with exactly one star block (Mk IV) or black hole block (Mk V).
// The controller is the block in the very middle; the star or black hole sits on top of it. The IO ports are not part of the structure.
export const CORE_KEY = {
  F: { name: 'Frame', block: 'iron block', color: 0xdcdcdc },
  E: { name: 'Energy core', block: 'gold block', color: 0xf6d33c },
  M: { name: 'Gravitron control matrix', block: 'tinted glass', color: 0x34283f },
  R: { name: 'Stabilizer laser, movable, opens the controller', block: 'purple glass', color: 0x9a46e0 },
  O: { name: 'IO port, movable', block: 'copper block', color: 0xc8743a },
  S: { name: 'Miniaturized star', block: 'yellow glass', color: 0xffe14a },
  B: { name: 'Stabilized black hole', block: 'black glass', color: 0x151318 },
  C: { name: 'Gravitron Core controller, in the center', block: 'emerald block', color: 0x2fd35f },
};
// mid: layer of the middle; belts: [radius, layer]; hoop: radius of the two standing rings, open: layers left out either
// side of the middle; collar: radius of the ring the lasers push on, at the foot of the hoops; ball: radius of the energy core
const PLAN = {
  1: { mid: 4, belts: [[2, 4]], hoop: 2, collar: 0, ball: 1 },
  2: { mid: 5, belts: [[3, 5]], hoop: 2, collar: 1, ball: 1.5 },
  3: { mid: 9, belts: [[7, 9]], hoop: 6, collar: 3, ball: 2.5 },
  4: { mid: 10, belts: [[9, 10]], hoop: 6, collar: 3, heart: 'S' },
  5: { mid: 11, belts: [[12, 11], [8, 7], [8, 15]], hoop: 6, open: 2, collar: 4, heart: 'B' },
};
export const coreMiddle = tier => PLAN[tier].mid + 0.5;
// pads: where the model's stabilizers stand, the first in the middle; io: where the viewer has the two IO ports, seen from the front
export function coreBlocks(tier, size, pads, io = []) {
  const L = PLAN[tier], c = (size - 1) / 2, cells = new Map();
  const put = (x, y, z, k) => cells.set(`${x + c},${y},${z + c}`, k);
  const ring = (r, fn) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.round(Math.hypot(a, b)) === r) fn(a, b); };
  ring(L.hoop, (a, b) => { if (L.open === undefined || Math.abs(b) > L.open) { put(a, L.mid + b, 0, 'F'); put(0, L.mid + b, a, 'F'); } });
  // the belts, with an energy core at each of the four sides
  for (const [r, y] of L.belts) ring(r, (a, b) => put(a, y, b, (a === 0 || b === 0) ? 'E' : 'F'));
  // the collar under the core: a ring on four spokes around the control matrix
  const foot = L.mid - L.hoop;
  if (L.collar > 1) { ring(L.collar, (a, b) => put(a, foot, b, 'F')); for (let i = 1; i < L.collar; i++) for (const [a, b] of [[i, 0], [-i, 0], [0, i], [0, -i]]) put(a, foot, b, 'F'); }
  const m = L.collar > 0 ? 1 : 0; for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) if (L.collar > 1 || !a || !b) put(a, foot, b, 'M');
  if (L.heart) put(0, L.mid + 1, 0, L.heart);
  else { const n = Math.ceil(L.ball); for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) if (Math.hypot(x, y, z) <= L.ball) put(x, L.mid + y, z, 'E'); }
  put(0, L.mid, 0, 'C');
  // the stabilizers: an emitter on a foot
  const wide = tier > 2, edge = c - (wide ? 1 : 0), snap = v => Math.max(-edge, Math.min(edge, Math.sign(v) * Math.round(Math.abs(v))));
  for (const p of pads) {
    const x = snap(p.x), z = snap(p.z); put(x, 0, z, 'F'); put(x, 1, z, 'R');
    if (wide) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, 0, z + b, 'F');
  }
  const top = Math.max(...[...cells.keys()].map(k => +k.split(',')[1])) + 1, count = cells.size;
  for (const [x, y, z] of io) { const px = -Math.round(x), pz = -Math.round(z); put(px, y, pz, 'O'); put(px, y + 1, pz, 'O'); }
  const blocks = [...cells].map(([at, k]) => [...at.split(',').map(Number), k]);
  return { tier, size: [size, top, size], blocks, count };
}
