import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Low-poly zoo animals in the game's style (flat-shaded boxes, balls and cones). Each species is merged into one
// geometry with its colours baked in, so a whole herd draws as one instanced mesh. Animals face +z, feet on y = 0,
// about 1 unit long (an elephant is bigger, a meerkat smaller).
export const CRITTER_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

let parts = null;
const col = new THREE.Color();
function put(geo, c, x, y, z, rx = 0, ry = 0, rz = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  col.setHex(c).convertSRGBToLinear();
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  parts.push(g);
}
// y is the bottom of the shape, as in the game's kit
const box = (w, h, d, c, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, rx, ry, rz);
const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 7, 5); g.scale(sx, sy, sz); put(g, c, x, y, z); };
const cyl = (rt, rb, h, c, x, y, z, rx = 0, rz = 0, seg = 6) => put(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, 0, rz);
const cone = (r, h, c, x, y, z, rx = 0, rz = 0, seg = 6) => put(new THREE.ConeGeometry(r, h, seg), c, x, y, z, rx, 0, rz);

// a four-legged animal: body, legs, neck, head and whatever extras the species has
function quad(o) {
  const { c, L = 1, W = 0.42, bh = 0.38, H = 0.4, hs = 0.3, hc = c, lc = o.legC ?? c } = o;
  const lw = Math.min(0.12, W * 0.28);
  for (const [x, z] of [[-W / 2 + lw / 2, -L / 2 + 0.08], [W / 2 - lw / 2, -L / 2 + 0.08], [-W / 2 + lw / 2, L / 2 - 0.1], [W / 2 - lw / 2, L / 2 - 0.1]]) box(lw, H, lw, lc, x, 0, z);
  box(W, bh, L, c, 0, H, 0);
  if (o.belly) box(W * 0.9, 0.06, L * 0.8, o.belly, 0, H - 0.03, 0);
  const nl = o.neck || 0, top = H + bh, hy = nl ? H + bh * 0.6 + nl : H + bh * 0.55, hz = L / 2 + (nl ? 0.05 : hs * 0.35);
  if (nl) box(hs * 0.55, nl + 0.1, hs * 0.55, o.neckC ?? c, 0, H + bh * 0.5, L / 2 - 0.05, -0.18);
  box(hs, hs * 0.85, hs * (o.snout ? 1.5 : 1.15), hc, 0, hy, hz);
  if (o.mane) box(hs * 1.7, hs * 1.5, hs * 0.7, o.mane, 0, hy - hs * 0.3, hz - hs * 0.45);
  if (o.ears) for (const s of [-1, 1]) box(o.ears[0], o.ears[1], 0.05, o.earC ?? hc, s * (hs / 2 + o.ears[0] / 2 - 0.02), hy + hs * 0.2, hz - 0.05);
  if (o.pointy) for (const s of [-1, 1]) cone(0.06, 0.16, o.earC ?? hc, s * hs * 0.32, hy + hs * 0.85 + 0.08, hz - 0.04);
  if (o.trunk) { cyl(0.05, 0.08, 0.5, hc, 0, hy - 0.15, hz + hs * 0.7, 0.25); }
  if (o.tusks) for (const s of [-1, 1]) box(0.04, 0.04, 0.22, 0xf5f0e1, s * 0.1, hy - 0.05, hz + hs * 0.55);
  if (o.horn) cone(0.06, o.horn, 0xe7e0d3, 0, hy + hs * 0.5, hz + hs * 0.55, 0.5);
  if (o.antlers) for (const s of [-1, 1]) { box(0.04, o.antlers, 0.04, 0xd6c3a1, s * 0.1, hy + hs * 0.8, hz - 0.05, 0, 0, s * 0.4); box(o.antlers * 0.6, 0.04, 0.12, 0xd6c3a1, s * (0.12 + o.antlers * 0.35), hy + hs * 0.8 + o.antlers * 0.8, hz - 0.05); }
  if (o.horns) for (const s of [-1, 1]) cone(0.04, 0.16, 0xe7e0d3, s * hs * 0.4, hy + hs * 0.9, hz, 0, -s * 0.6);
  if (o.hump) for (let n = 0; n < o.hump; n++) ball(0.17, c, 0, top - 0.04, (o.hump === 1 ? 0 : (n - 0.5) * 0.36), 1, 0.9, 1);
  if (o.stripes) for (let n = 0; n < 5; n++) box(W + 0.02, bh + 0.02, 0.06, o.stripes, 0, H - 0.01, -L / 2 + 0.15 + n * (L - 0.3) / 4);
  if (o.spots) for (let n = 0; n < 6; n++) box(0.02, 0.09, 0.11, o.spots, (n % 2 ? 1 : -1) * (W / 2 + 0.005), H + 0.1 + (n % 3) * 0.08, -L / 2 + 0.2 + n * (L - 0.4) / 5);
  if (o.patch) for (const p of o.patch) box(...p);
  if (o.tail) box(0.05, 0.05, o.tail, o.tailC ?? c, 0, top - 0.12, -L / 2 - o.tail / 2, 0.5);
  if (o.bushy) ball(0.12, o.bushy, 0, top - 0.18, -L / 2 - 0.16, 1, 1, 1.6);
}
// stands on two legs: primates, penguins, meerkats, kangaroos, owls
function upright(o) {
  const { c, h = 0.7, w = 0.36, hc = c, hs = 0.24 } = o;
  for (const s of [-1, 1]) box(0.1, h * 0.32, 0.12, o.legC ?? c, s * w * 0.25, 0, o.leanZ ? -0.05 : 0);
  ball(w / 2, c, 0, h * 0.32 + h * 0.25, 0, 1, (h * 0.6) / w, o.deep ?? 0.85);
  if (o.front) ball(w * 0.4, o.front, 0, h * 0.32 + h * 0.22, w * 0.18, 1, (h * 0.5) / w, 0.6);
  box(hs, hs, hs, hc, 0, h * 0.86, o.headZ ?? 0.02);
  if (o.face) box(hs * 0.7, hs * 0.6, 0.04, o.face, 0, h * 0.86 + hs * 0.1, (o.headZ ?? 0.02) + hs / 2);
  if (o.beak) cone(0.05, 0.14, o.beak, 0, h * 0.86 + hs * 0.35, (o.headZ ?? 0.02) + hs / 2 + 0.05, Math.PI / 2);
  if (o.arms) for (const s of [-1, 1]) box(0.1, o.arms, 0.1, o.armC ?? c, s * (w / 2 + 0.04), h * 0.85 - o.arms, 0.04, 0, 0, s * 0.15);
  if (o.flip) for (const s of [-1, 1]) box(0.04, h * 0.4, 0.14, o.flip, s * (w / 2 + 0.01), h * 0.35, 0, 0, 0, s * 0.25);
  if (o.ears) for (const s of [-1, 1]) box(0.08, o.ears, 0.04, hc, s * hs * 0.38, h * 0.86 + hs, 0.02);
  if (o.tail) box(0.08, 0.08, o.tail, c, 0, 0.08, -o.tail / 2 - 0.05, -0.25);
}
function bird(o) {
  const { c, legH = 0.25, legC = 0xf59e0b, s = 1, neck = 0.15, hc = c, beak = 0xf59e0b } = o;
  for (const x of [-0.06, 0.06]) box(0.04 * s, legH, 0.04 * s, legC, x * s, 0, 0);
  ball(0.22 * s, c, 0, legH + 0.14 * s, 0, 1, 0.85, 1.35);
  if (o.wing) for (const x of [-1, 1]) box(0.04, 0.16 * s, 0.34 * s, o.wing, x * 0.21 * s, legH + 0.08 * s, -0.02);
  box(0.06 * s, neck, 0.06 * s, o.neckC ?? hc, 0, legH + 0.22 * s, 0.2 * s);
  box(0.14 * s, 0.13 * s, 0.16 * s, hc, 0, legH + 0.2 * s + neck, 0.22 * s);
  cone(0.05 * s, (o.bill ?? 0.14) * s, beak, 0, legH + 0.26 * s + neck, 0.36 * s + (o.bill ?? 0.14) * s / 2 - 0.04, Math.PI / 2);
  if (o.tail) box(0.12 * s, 0.04, o.tail * s, o.tailC ?? c, 0, legH + 0.14 * s, -0.32 * s, 0.3);
}
function snake(o) {
  const n = 9;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), x = Math.sin(t * Math.PI * 2.2) * 0.22, z = -0.6 + t * 1.1; ball(0.07 + 0.03 * Math.sin(t * Math.PI), i % 2 && o.band ? o.band : o.c, x, 0.07, z, 1, 0.8, 1.6); }
  box(0.14, 0.09, 0.18, o.hc ?? o.c, Math.sin(Math.PI * 2.2) * 0.22, 0.04, 0.58);
  if (o.hood) box(0.32, 0.26, 0.05, o.hood, Math.sin(Math.PI * 2.2) * 0.22, 0.12, 0.48);
}
function lizard(o) {
  const { c, L = 1.2 } = o;
  for (const [x, z] of [[-0.18, -0.25], [0.18, -0.25], [-0.18, 0.2], [0.18, 0.2]]) box(0.08, 0.1, 0.08, c, x, 0, z);
  box(0.3, 0.16, L * 0.55, c, 0, 0.08, 0);
  box(0.22, 0.14, 0.3, o.hc ?? c, 0, 0.09, L * 0.38);
  box(0.12, 0.08, L * 0.5, c, 0, 0.1, -L * 0.5, 0.08);
  if (o.ridge) for (let i = 0; i < 4; i++) cone(0.04, 0.08, o.ridge, 0, 0.27, -0.2 + i * 0.13);
}
function shell(o) {
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(0.09, 0.1, 0.09, o.skin, x, 0, z);
  const g = new THREE.SphereGeometry(0.32, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.8, 1.2); put(g, o.c, 0, 0.08, 0);
  box(0.14, 0.12, 0.18, o.skin, 0, 0.08, 0.42);
}
function seal(o) {
  ball(0.3, o.c, 0, 0.25, 0, 1, 0.8, 1.7);
  ball(0.2, o.c, 0, 0.45, 0.42);
  for (const s of [-1, 1]) box(0.22, 0.04, 0.14, o.c, s * 0.3, 0, 0.15);
  if (o.tusks) for (const s of [-1, 1]) box(0.03, 0.22, 0.03, 0xf5f0e1, s * 0.06, 0.2, 0.58);
  box(0.16, 0.06, 0.08, o.whisk ?? 0xd6b38a, 0, 0.38, 0.6);
}
function scorpion(o) {
  box(0.3, 0.1, 0.4, o.c, 0, 0.06, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(0.22, 0.03, 0.03, o.c, s * 0.22, 0.03, -0.12 + i * 0.12, 0, 0, s * 0.3);
  for (const s of [-1, 1]) box(0.08, 0.06, 0.2, o.c, s * 0.14, 0.08, 0.3);
  for (let i = 0; i < 4; i++) box(0.07, 0.07, 0.1, o.c, 0, 0.1 + i * 0.08, -0.24 - i * 0.05, -0.6 - i * 0.3);
}

const SAND = 0xd8b07a, BROWN = 0x8a5a33, DARK = 0x3f3a36, GREY = 0x9aa0a6, CREAM = 0xf4efe2, WHITE = 0xfafafa, BLACK = 0x22262b, ORANGE = 0xe0782f;
const SPECIES = {
  lion: () => quad({ c: 0xd9a65a, mane: 0x9a5b22, tail: 0.4, tailC: 0xd9a65a, L: 1.1, H: 0.42, hs: 0.3 }),
  giraffe: () => quad({ c: 0xe8b04a, spots: 0x9a5b22, neck: 1.0, H: 0.8, L: 0.9, W: 0.36, bh: 0.4, hs: 0.24, pointy: 1, tail: 0.3, patch: [[0.38, 0.12, 0.92, 0x9a5b22, 0, 0.98, 0.02]] }),
  gazelle: () => quad({ c: 0xc98a4a, belly: CREAM, H: 0.42, L: 0.7, W: 0.26, bh: 0.24, hs: 0.18, horns: 1, tail: 0.12 }),
  zebra: () => quad({ c: WHITE, stripes: BLACK, mane: BLACK, H: 0.45, L: 0.95, W: 0.36, hs: 0.26, snout: 1, tail: 0.32, tailC: BLACK }),
  rhino: () => quad({ c: GREY, horn: 0.3, L: 1.3, W: 0.6, bh: 0.55, H: 0.3, hs: 0.38, snout: 1, ears: [0.08, 0.12] }),
  elephant: () => quad({ c: 0x8d939b, trunk: 1, tusks: 1, ears: [0.32, 0.4], L: 1.5, W: 0.75, bh: 0.75, H: 0.55, hs: 0.5, tail: 0.2 }),
  hippo: () => quad({ c: 0x8b7d8a, L: 1.3, W: 0.7, bh: 0.55, H: 0.2, hs: 0.45, snout: 1, ears: [0.06, 0.08] }),
  croc: () => lizard({ c: 0x4d6b3a, L: 1.5, ridge: 0x3b5530 }),
  flamingo: () => bird({ c: 0xf28cb1, legH: 0.55, legC: 0xe86b98, neck: 0.4, beak: BLACK, bill: 0.12, s: 0.9 }),
  cheetah: () => quad({ c: 0xe2b35c, spots: BLACK, belly: CREAM, H: 0.45, L: 1.0, W: 0.3, bh: 0.28, hs: 0.22, tail: 0.5 }),
  hyena: () => quad({ c: 0xb69465, spots: 0x5c4630, H: 0.42, L: 0.85, W: 0.32, bh: 0.32, hs: 0.26, snout: 1, ears: [0.08, 0.12], mane: 0x5c4630, tail: 0.2 }),
  gorilla: () => upright({ c: 0x2b2b2e, face: 0x4a4a52, h: 0.95, w: 0.6, hs: 0.3, arms: 0.55, deep: 1 }),
  tiger: () => quad({ c: ORANGE, stripes: BLACK, belly: WHITE, H: 0.42, L: 1.15, W: 0.4, bh: 0.36, hs: 0.3, tail: 0.5, ears: [0.08, 0.08] }),
  orangutan: () => upright({ c: 0xb5541c, face: 0x8a5a33, h: 0.8, w: 0.5, hs: 0.26, arms: 0.6 }),
  sloth: () => upright({ c: 0x9b8466, face: CREAM, h: 0.55, w: 0.42, hs: 0.22, arms: 0.35, armC: 0x7a6650 }),
  toucan: () => bird({ c: BLACK, hc: BLACK, beak: 0xf59e0b, bill: 0.3, neck: 0.05, legH: 0.1, s: 0.8, tail: 0.2, wing: BLACK }),
  parrot: () => bird({ c: 0xdc2626, wing: 0x2563eb, beak: 0xf5f0e1, neck: 0.05, legH: 0.1, s: 0.75, tail: 0.3, tailC: 0x2563eb }),
  anaconda: () => snake({ c: 0x556b2f, band: 0x2f3b1f }),
  cobra: () => snake({ c: 0x8a6b3a, hood: 0x8a6b3a, band: 0x3f2f1a }),
  jaguar: () => quad({ c: 0xd9a24a, spots: BLACK, belly: CREAM, H: 0.38, L: 1.05, W: 0.4, bh: 0.34, hs: 0.3, tail: 0.45 }),
  panther: () => quad({ c: 0x1c1917, spots: 0x292524, belly: 0x292524, H: 0.38, L: 1.05, W: 0.4, bh: 0.34, hs: 0.3, tail: 0.45 }),
  polarbear: () => quad({ c: 0xf4f1e8, L: 1.2, W: 0.55, bh: 0.5, H: 0.38, hs: 0.36, snout: 1, ears: [0.08, 0.08] }),
  arcticfox: () => quad({ c: WHITE, H: 0.22, L: 0.55, W: 0.22, bh: 0.22, hs: 0.18, snout: 1, pointy: 1, bushy: WHITE }),
  owl: () => upright({ c: WHITE, face: 0xe5e7eb, h: 0.45, w: 0.36, hs: 0.26, beak: BLACK, ears: 0.06 }),
  reindeer: () => quad({ c: 0x8a6b4a, belly: CREAM, antlers: 0.32, H: 0.48, L: 0.95, W: 0.36, hs: 0.26, snout: 1 }),
  walrus: () => seal({ c: 0x8b5e46, tusks: 1 }),
  penguin: () => upright({ c: BLACK, front: WHITE, h: 0.7, w: 0.4, hs: 0.2, beak: ORANGE, flip: BLACK, legC: ORANGE, face: 0xfacc15 }),
  grizzly: () => quad({ c: 0x6b4423, L: 1.15, W: 0.55, bh: 0.5, H: 0.38, hs: 0.36, snout: 1, ears: [0.08, 0.08], hump: 1 }),
  wolf: () => quad({ c: 0x8d8f94, belly: 0xd1d5db, H: 0.42, L: 0.95, W: 0.3, bh: 0.32, hs: 0.24, snout: 1, pointy: 1, bushy: 0x8d8f94 }),
  snowleopard: () => quad({ c: 0xe5e2da, spots: 0x4b4b4b, H: 0.36, L: 1.0, W: 0.34, bh: 0.32, hs: 0.26, tail: 0.6 }),
  eagle: () => bird({ c: 0x5a3a1e, hc: WHITE, neckC: WHITE, wing: 0x4a2f18, beak: 0xfacc15, neck: 0.05, legH: 0.12, s: 1, tail: 0.18, tailC: WHITE }),
  hawk: () => bird({ c: 0x9a6b3e, wing: 0x7a5230, hc: 0x9a6b3e, beak: 0xfacc15, neck: 0.04, legH: 0.12, s: 0.85, tail: 0.18 }),
  redpanda: () => quad({ c: 0xc2410c, legC: BLACK, hc: 0xc2410c, H: 0.22, L: 0.6, W: 0.26, bh: 0.24, hs: 0.22, ears: [0.07, 0.07], earC: WHITE, bushy: 0xb45309, patch: [[0.16, 0.06, 0.06, WHITE, 0, 0.42, 0.42]] }),
  panda: () => quad({ c: WHITE, legC: BLACK, hc: WHITE, L: 1.0, W: 0.55, bh: 0.48, H: 0.3, hs: 0.38, ears: [0.1, 0.1], earC: BLACK, patch: [[0.57, 0.2, 0.3, BLACK, 0, 0.42, 0.2], [0.24, 0.08, 0.04, BLACK, 0, 0.72, 0.72]] }),
  moose: () => quad({ c: 0x4a3324, H: 0.62, L: 1.15, W: 0.42, bh: 0.48, hs: 0.32, snout: 1, antlers: 0.3, hump: 1 }),
  bison: () => quad({ c: 0x4a3324, mane: 0x2f2016, horns: 1, hump: 1, H: 0.38, L: 1.15, W: 0.52, bh: 0.55, hs: 0.36, tail: 0.25 }),
  kangaroo: () => upright({ c: 0xb7774a, front: 0xd9a77a, h: 0.85, w: 0.38, hs: 0.2, headZ: 0.08, ears: 0.14, arms: 0.2, tail: 0.6, leanZ: 1 }),
  wallaby: () => upright({ c: 0x8f7a68, front: 0xc2b0a0, h: 0.6, w: 0.3, hs: 0.16, headZ: 0.06, ears: 0.1, arms: 0.14, tail: 0.45, leanZ: 1 }),
  koala: () => upright({ c: 0x9ca3af, face: 0x6b7280, h: 0.45, w: 0.36, hs: 0.26, ears: 0.12, arms: 0.2 }),
  emu: () => bird({ c: 0x4b3b2f, hc: 0x5f6f84, neckC: 0x5f6f84, legC: 0x6b7280, legH: 0.6, neck: 0.45, s: 1.2, beak: BLACK, bill: 0.1 }),
  ostrich: () => bird({ c: BLACK, hc: 0xe7d3b8, neckC: 0xe7d3b8, wing: WHITE, legC: 0xe7b4a0, legH: 0.7, neck: 0.55, s: 1.25, beak: 0xe7b4a0, bill: 0.1 }),
  wombat: () => quad({ c: 0x6f5a48, H: 0.14, L: 0.62, W: 0.4, bh: 0.32, hs: 0.28, ears: [0.06, 0.06] }),
  devil: () => quad({ c: BLACK, H: 0.16, L: 0.55, W: 0.3, bh: 0.26, hs: 0.26, ears: [0.08, 0.08], earC: 0xe28aa6, tail: 0.2, patch: [[0.32, 0.05, 0.12, WHITE, 0, 0.3, 0.15]] }),
  komodo: () => lizard({ c: 0x6b6a52, L: 1.5, hc: 0x7a7860 }),
  camel: () => quad({ c: 0xcaa06a, neck: 0.5, hump: 2, H: 0.75, L: 1.1, W: 0.42, bh: 0.42, hs: 0.26, snout: 1, tail: 0.25 }),
  meerkat: () => upright({ c: 0xc7a77d, front: 0xe7d3b8, h: 0.45, w: 0.18, hs: 0.12, face: 0x6b5a48 }),
  warthog: () => quad({ c: 0x6b5a50, mane: 0x3f3530, tusks: 1, H: 0.22, L: 0.75, W: 0.36, bh: 0.32, hs: 0.3, snout: 1, tail: 0.18 }),
  fennec: () => quad({ c: 0xe9c88a, H: 0.18, L: 0.42, W: 0.18, bh: 0.18, hs: 0.16, snout: 1, ears: [0.12, 0.2], bushy: 0xe9c88a }),
  tortoise: () => shell({ c: 0x6b7a3a, skin: 0x9a8a6a }),
  scorpion: () => scorpion({ c: 0x3f2f1f }),
  rattlesnake: () => snake({ c: 0xc9a46a, band: 0x6b4f2a }),
};
// which species live in each exhibit: [main, second]
export const EX_SPECIES = {
  lions: ['lion'], giraffes: ['giraffe', 'gazelle'], zebras: ['zebra'], rhinos: ['rhino'], elephants: ['elephant'], hippos: ['hippo', 'croc'],
  flamingos: ['flamingo'], cheetahs: ['cheetah', 'hyena'], gorillas: ['gorilla'], tigers: ['tiger'], orangutans: ['orangutan'], sloths: ['sloth'],
  toucans: ['toucan', 'parrot'], snakes: ['anaconda', 'cobra'], jaguars: ['jaguar', 'panther'], polarbears: ['polarbear'], arcticfoxes: ['arcticfox'],
  owls: ['owl'], reindeer: ['reindeer'], walruses: ['walrus'], penguins: ['penguin'], grizzlies: ['grizzly'], wolves: ['wolf'],
  leopards: ['snowleopard'], eagles: ['eagle', 'hawk'], redpandas: ['redpanda'], pandas: ['panda'], moose: ['moose', 'bison'],
  kangaroos: ['kangaroo', 'wallaby'], koalas: ['koala'], emus: ['emu', 'ostrich'], wombats: ['wombat'], devils: ['devil'], komodo: ['komodo'],
  camels: ['camel'], meerkats: ['meerkat', 'warthog'], fennec: ['fennec'], tortoises: ['tortoise'], insects: ['scorpion'], rattlers: ['rattlesnake'],
};
const cache = new Map();
export function critterGeo(id) {
  if (!cache.has(id)) {
    parts = [];
    (SPECIES[id] || SPECIES.zebra)();
    const g = mergeGeometries(parts, false); g.computeVertexNormals(); g.computeBoundingSphere();
    parts = null;
    cache.set(id, g);
  }
  return cache.get(id);
}
export const CRITTERS = Object.keys(SPECIES);
