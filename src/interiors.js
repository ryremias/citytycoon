import * as THREE from 'three';
import { C, makeKit, textMaterial } from './kit.js';

// Interior scenes shown when you enter an open venue.
// Placeholders for now: the restaurant gameplay is the next prototype.

function baseScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.sky);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9b48a, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(12, 20, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  return scene;
}

function checkerFloor(k, g, n, size, a, b) {
  const half = (n * size) / 2;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const t = k.box(g, size, 0.3, size, (i + j) % 2 ? a : b, -half + size * (i + 0.5), -0.3, -half + size * (j + 0.5), { edges: false });
    t.castShadow = false;
  }
  k.S.box(g, n * size + 0.4, 0.5, n * size + 0.4, C.ink, 0, -0.8, 0);
}

function table(k, g, x, z, chairColor) {
  k.S.cyl(g, 0.12, 0.2, 1.0, C.wood, x, 0, z, 6);
  k.S.cyl(g, 0.9, 0.9, 0.12, C.woodLight, x, 1.0, z, 12);
  k.S.cyl(g, 0.12, 0.12, 0.1, C.red, x, 1.12, z, 8);
  for (const dx of [-1.3, 1.3]) {
    k.S.box(g, 0.7, 0.6, 0.7, chairColor, x + dx, 0, z);
    k.S.box(g, 0.12, 0.8, 0.7, chairColor, x + dx + Math.sign(dx) * 0.3, 0.6, z);
  }
}

export function restaurantInterior() {
  const scene = baseScene();
  const k = makeKit(false);
  const g = new THREE.Group();
  scene.add(g);
  checkerFloor(k, g, 8, 2, 0xd9774a, 0xf3b27a);
  // cutaway walls (back and left)
  k.S.box(g, 16.4, 5, 0.4, C.adobe, 0, 0, -8.2);
  k.S.box(g, 0.4, 5, 16.4, C.adobe, -8.2, 0, 0);
  k.S.box(g, 16.4, 0.5, 0.45, C.terracotta, 0, 0, -8.2);
  k.S.box(g, 0.45, 0.5, 16.4, C.terracotta, -8.2, 0, 0);
  for (const z of [-2, 3.5]) k.S.box(g, 0.2, 1.6, 2, C.glass, -7.95, 2, z);
  // papel picado strings
  const cols = [C.red, C.orange, C.gold, C.green, C.blue, C.purple, C.pink];
  const flags = [];
  for (const z of [-3, 2]) {
    k.S.box(g, 15.6, 0.03, 0.03, C.ink, 0, 4.78, z, { edges: false });
    for (let i = 0; i < 18; i++) {
      const f = k.flag(g, 0.55, 0.6, cols[i % cols.length], -7.5 + i * 0.85, 4.5, z);
      f.userData.phase = i * 0.6;
      flags.push(f);
    }
  }
  // kitchen line along the back wall
  k.S.box(g, 10, 1.3, 1.6, C.paper, -1.5, 0, -6.9);
  k.S.box(g, 3.2, 0.25, 1.3, 0x3a3a3a, -4.2, 1.3, -6.9);
  k.S.box(g, 2.8, 0.06, 1.0, C.orange, -4.2, 1.55, -6.9, { edges: false, emissive: 0x7a2a00 });
  for (let i = 0; i < 5; i++) k.S.cyl(g, 0.45, 0.45, 0.08, C.cream, -0.8, 1.3 + i * 0.08, -6.9, 10);
  for (const [x, c] of [[1.4, C.red], [2.2, C.green], [3.0, C.orange]]) k.S.cyl(g, 0.3, 0.25, 0.3, c, x, 1.3, -6.9, 8);
  const menu = k.box(g, 4.4, 1.4, 0.15, C.ink, -1.5, 2.6, -7.95);
  menu.material = [menu.material, menu.material, menu.material, menu.material,
    textMaterial('TACOS · BURRITOS · QUESADILLAS', { bg: '#2f3b4a', fg: '#f2c94c', aspect: 4.4 / 1.4 }), menu.material];
  // register and host stand
  k.S.box(g, 1.6, 1.3, 3.2, C.wood, 6.2, 0, -4.6);
  k.S.box(g, 0.8, 0.5, 0.7, C.gold, 6.2, 1.3, -4.6);
  k.S.box(g, 1.0, 1.4, 0.8, C.wood, 5.6, 0, 5.4);
  k.S.box(g, 1.2, 0.1, 1.0, C.red, 5.6, 1.4, 5.4);
  // two-seat tables
  table(k, g, -3.5, -1.5, C.red);
  table(k, g, 1.2, 1.8, C.green);
  // plants
  k.S.cactus(g, -7.2, -7.2, 1.4);
  k.S.cactus(g, -7.2, 6.8, 1.2);
  k.S.cactus(g, 7.2, -7.2, 1.1);
  scene.userData.flags = flags;
  return scene;
}

// City Hall grows with the city: every venue you open puts a model of it on show in the hall,
// and the hall itself gets grander (carpet, portraits, marble, a fountain, a chandelier, statues, a skylight).
// the hall's look comes from the decorations bought in City Hall's Decor tab: a model of a venue
// on a pedestal (decoration 1), then a gold trophy on top once the venue is complete (decoration 2)
export function cityHallInterior(owned = [], decor = {}) {
  const n = owned.length;
  const d = Object.values(decor).reduce((a, b) => a + (b || 0), 0); // decorations bought: the hall gets grander
  const scene = baseScene();
  const k = makeKit(false);
  const g = new THREE.Group();
  scene.add(g);
  const marble = d >= 6;
  checkerFloor(k, g, 8, 2, marble ? 0xffffff : C.paper, marble ? 0xd8dde6 : 0xe9e2cf);
  k.S.box(g, 16.4, 5.5, 0.4, C.cream, 0, 0, -8.2);
  k.S.box(g, 0.4, 5.5, 16.4, C.cream, -8.2, 0, 0);
  const trim = marble ? 0.8 : 0.5;
  k.S.box(g, 16.4, trim, 0.45, C.gold, 0, 5.5 - trim, -8.2);
  k.S.box(g, 0.45, trim, 16.4, C.gold, -8.2, 5.5 - trim, 0);
  for (const x of [-6.8, -2.25, 2.25, 6.8]) { k.S.cyl(g, 0.4, 0.45, 5.5, marble ? 0xf1f3f7 : C.paper, x, 0, -7.2, 10); if (marble) k.S.cyl(g, 0.55, 0.55, 0.3, C.gold, x, 5.2, -7.2, 10); }
  // permit desk
  k.S.box(g, 6, 1.3, 1.4, C.wood, 0, 0, -3);
  k.S.box(g, 6.2, 0.12, 1.6, C.gold, 0, 1.3, -3);
  const sign = (label, x, y, z, w, bg) => {
    const b = k.box(g, w, 1.0, 0.15, C.ink, x, y, z);
    b.material = [b.material, b.material, b.material, b.material, textMaterial(label, { bg, fg: '#2f3b4a', aspect: w }), b.material];
  };
  sign('PERMITS', -4.5, 3.2, -7.95, 3.4, '#f2c94c'); sign('JOB BOARD', 0, 3.2, -7.95, 3.4, '#3cb371'); sign('REPUTATION', 4.5, 3.2, -7.95, 3.4, '#2f80ed');
  sign(`${n} VENUE${n === 1 ? '' : 'S'}`, 0, 4.35, -7.95, 3.4, '#fffdf7');
  // reputation star statue
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1.0, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const sg = new THREE.ExtrudeGeometry(star, { depth: 0.3, bevelEnabled: false });
  k.S.cyl(g, 0.8, 1.0, 1.0, C.paper, 4.5, 0, 3.5, 8);
  const s = k.mesh(g, sg, C.gold, 4.5, 2.2, 3.35);
  scene.userData.spin = s;
  k.S.bush(g, -6.8, 6.8, 1.3); k.S.bush(g, -6.8, -6.8, 1.3);

  // the venue gallery: a little model of every venue you own, on a pedestal along the walls
  const slots = [];
  for (let z = -5.4; z <= 6.6; z += 1.7) slots.push([-6.9, z]);
  for (let x = -4.6; x <= 6.6; x += 1.9) slots.push([x, 6.9]);
  owned.filter(v => decor[v.id] >= 1).slice(0, slots.length).forEach((v, i) => {
    const [x, z] = slots[i];
    if (decor[v.id] >= 2) { k.S.cyl(g, 0.06, 0.12, 0.35, C.gold, x, 1.59, z, 8); k.S.ball(g, 0.2, C.gold, x, 2.05, z); k.S.cyl(g, 0.22, 0.12, 0.12, C.gold, x, 1.94, z, 8); }
    k.S.cyl(g, 0.5, 0.6, 0.9, marble ? 0xf1f3f7 : C.paper, x, 0, z, 8);
    k.S.box(g, 0.75, 0.55, 0.75, v.color, x, 0.9, z);
    k.S.box(g, 0.85, 0.14, 0.85, C.gold, x, 1.45, z);
    k.S.box(g, 0.24, 0.3, 0.05, C.ink, x + 0.2, 0.9, z + 0.39, { edges: false });
  });

  // the hall gets grander as the city grows
  if (d >= 2) { // a red carpet from the door to the desk, and benches
    k.S.box(g, 3.4, 0.03, 9, C.red, 0, 0, 3, { edges: false });
    for (const z of [1, 4]) { k.S.box(g, 0.7, 0.5, 2.2, C.wood, -3, 0, z); k.S.box(g, 0.7, 0.5, 2.2, C.wood, 3, 0, z); }
  }
  if (d >= 4) { // potted palms and portraits of the venues on the back wall
    for (const [x, z] of [[-3.3, -6.4], [3.3, -6.4], [7.2, -6.4]]) { k.S.cyl(g, 0.35, 0.28, 0.6, C.terracotta, x, 0, z, 8); k.S.bush(g, x, z, 1.1); }
    owned.filter(v => decor[v.id] >= 1).slice(0, 6).forEach((v, i) => { const x = -1.3 + (i % 3) * 1.3 - 4.5 + (i >= 3 ? 9 : 0); k.S.box(g, 0.9, 0.7, 0.08, C.gold, x, 1.7, -7.97); k.S.box(g, 0.74, 0.54, 0.06, v.color, x, 1.78, -7.92, { edges: false }); });
  }
  if (d >= 10) { // a fountain in front of the desk
    k.S.cyl(g, 1.5, 1.6, 0.5, marble ? 0xf1f3f7 : C.paper, 0, 0, 1.2, 16);
    k.S.cyl(g, 1.3, 1.3, 0.06, C.water, 0, 0.47, 1.2, 16, { edges: false });
    k.S.cyl(g, 0.18, 0.25, 1.2, C.paper, 0, 0.5, 1.2, 8);
    k.S.ball(g, 0.3, C.water, 0, 1.8, 1.2);
  }
  if (d >= 14) { // a chandelier over the desk
    k.S.cyl(g, 0.03, 0.03, 1.4, C.ink, 0, 4.1, -2.2, 4, { edges: false });
    k.S.cyl(g, 1.0, 1.0, 0.12, C.gold, 0, 4.0, -2.2, 16);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.S.ball(g, 0.13, 0xfff3c4, Math.cos(a) * 1.0, 3.85, -2.2 + Math.sin(a) * 1.0); }
  }
  if (d >= 20) { // gold statues by the desk
    for (const x of [-3.9, 3.9]) { k.S.cyl(g, 0.45, 0.5, 0.9, C.paper, x, 0, -4.2, 8); k.S.cyl(g, 0.2, 0.28, 1.1, C.gold, x, 0.9, -4.2, 8); k.S.ball(g, 0.25, C.gold, x, 2.2, -4.2); }
  }
  if (d >= 26) { // a skylight ring high above
    // just a thin gold frame, so it never hides the hall below when seen from above
    for (const [w, d, x, z] of [[5, 0.16, 0, -3.4], [5, 0.16, 0, 1.4], [0.16, 4.8, -2.5, -1], [0.16, 4.8, 2.5, -1]]) k.S.box(g, w, 0.14, d, C.gold, x, 5.6, z);
  }
  return scene;
}

export const INTERIORS = {
  restaurant: { build: restaurantInterior, note: 'Inside the Cantina. Seating guests, cooking and serving come in the next prototype.' },
  cityhall: { build: cityHallInterior, note: 'Inside City Hall. Permits, the job board and reputation menus come later.' },
};
