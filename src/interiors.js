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
  k.box(g, n * size + 0.4, 0.5, n * size + 0.4, C.ink, 0, -0.8, 0);
}

function table(k, g, x, z, chairColor) {
  k.cyl(g, 0.12, 0.2, 1.0, C.wood, x, 0, z, 6);
  k.cyl(g, 0.9, 0.9, 0.12, C.woodLight, x, 1.0, z, 12);
  k.cyl(g, 0.12, 0.12, 0.1, C.red, x, 1.12, z, 8);
  for (const dx of [-1.3, 1.3]) {
    k.box(g, 0.7, 0.6, 0.7, chairColor, x + dx, 0, z);
    k.box(g, 0.12, 0.8, 0.7, chairColor, x + dx + Math.sign(dx) * 0.3, 0.6, z);
  }
}

export function restaurantInterior() {
  const scene = baseScene();
  const k = makeKit(false);
  const g = new THREE.Group();
  scene.add(g);
  checkerFloor(k, g, 8, 2, 0xd9774a, 0xf3b27a);
  // cutaway walls (back and left)
  k.box(g, 16.4, 5, 0.4, C.adobe, 0, 0, -8.2);
  k.box(g, 0.4, 5, 16.4, C.adobe, -8.2, 0, 0);
  k.box(g, 16.4, 0.5, 0.45, C.terracotta, 0, 0, -8.2);
  k.box(g, 0.45, 0.5, 16.4, C.terracotta, -8.2, 0, 0);
  for (const z of [-2, 3.5]) k.box(g, 0.2, 1.6, 2, C.glass, -7.95, 2, z);
  // papel picado strings
  const cols = [C.red, C.orange, C.gold, C.green, C.blue, C.purple, C.pink];
  const flags = [];
  for (const z of [-3, 2]) {
    k.box(g, 15.6, 0.03, 0.03, C.ink, 0, 4.78, z, { edges: false });
    for (let i = 0; i < 18; i++) {
      const f = k.flag(g, 0.55, 0.6, cols[i % cols.length], -7.5 + i * 0.85, 4.5, z);
      f.userData.phase = i * 0.6;
      flags.push(f);
    }
  }
  // kitchen line along the back wall
  k.box(g, 10, 1.3, 1.6, C.paper, -1.5, 0, -6.9);
  k.box(g, 3.2, 0.25, 1.3, 0x3a3a3a, -4.2, 1.3, -6.9);
  k.box(g, 2.8, 0.06, 1.0, C.orange, -4.2, 1.55, -6.9, { edges: false, emissive: 0x7a2a00 });
  for (let i = 0; i < 5; i++) k.cyl(g, 0.45, 0.45, 0.08, C.cream, -0.8, 1.3 + i * 0.08, -6.9, 10);
  for (const [x, c] of [[1.4, C.red], [2.2, C.green], [3.0, C.orange]]) k.cyl(g, 0.3, 0.25, 0.3, c, x, 1.3, -6.9, 8);
  const menu = k.box(g, 4.4, 1.4, 0.15, C.ink, -1.5, 2.6, -7.95);
  menu.material = [menu.material, menu.material, menu.material, menu.material,
    textMaterial('TACOS · BURRITOS · QUESADILLAS', { bg: '#2f3b4a', fg: '#f2c94c', aspect: 4.4 / 1.4 }), menu.material];
  // register and host stand
  k.box(g, 1.6, 1.3, 3.2, C.wood, 6.2, 0, -4.6);
  k.box(g, 0.8, 0.5, 0.7, C.gold, 6.2, 1.3, -4.6);
  k.box(g, 1.0, 1.4, 0.8, C.wood, 5.6, 0, 5.4);
  k.box(g, 1.2, 0.1, 1.0, C.red, 5.6, 1.4, 5.4);
  // two-seat tables
  table(k, g, -3.5, -1.5, C.red);
  table(k, g, 1.2, 1.8, C.green);
  // plants
  k.cactus(g, -7.2, -7.2, 1.4);
  k.cactus(g, -7.2, 6.8, 1.2);
  k.cactus(g, 7.2, -7.2, 1.1);
  scene.userData.flags = flags;
  return scene;
}

export function cityHallInterior() {
  const scene = baseScene();
  const k = makeKit(false);
  const g = new THREE.Group();
  scene.add(g);
  checkerFloor(k, g, 8, 2, C.paper, 0xe9e2cf);
  k.box(g, 16.4, 5.5, 0.4, C.cream, 0, 0, -8.2);
  k.box(g, 0.4, 5.5, 16.4, C.cream, -8.2, 0, 0);
  k.box(g, 16.4, 0.5, 0.45, C.gold, 0, 5.0, -8.2);
  k.box(g, 0.45, 0.5, 16.4, C.gold, -8.2, 5.0, 0);
  for (const x of [-6.8, -2.25, 2.25, 6.8]) k.cyl(g, 0.4, 0.45, 5.5, C.paper, x, 0, -7.2, 10);
  // permit desk
  k.box(g, 6, 1.3, 1.4, C.wood, 0, 0, -3);
  k.box(g, 6.2, 0.12, 1.6, C.gold, 0, 1.3, -3);
  const boards = [['PERMITS', -4.5, '#f2c94c'], ['JOB BOARD', 0, '#3cb371'], ['REPUTATION', 4.5, '#2f80ed']];
  for (const [label, x, bg] of boards) {
    const b = k.box(g, 3.4, 1.0, 0.15, C.ink, x, 3.2, -7.95);
    b.material = [b.material, b.material, b.material, b.material,
      textMaterial(label, { bg, fg: '#2f3b4a', aspect: 3.4 }), b.material];
  }
  // reputation star statue
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1.0, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const sg = new THREE.ExtrudeGeometry(star, { depth: 0.3, bevelEnabled: false });
  k.cyl(g, 0.8, 1.0, 1.0, C.paper, 4.5, 0, 3.5, 8);
  const s = k.mesh(g, sg, C.gold, 4.5, 2.2, 3.35);
  scene.userData.spin = s;
  k.box(g, 3.4, 0.03, 9, C.red, 0, 0, 3, { edges: false });
  k.bush(g, -6.8, 6.8, 1.3); k.bush(g, -6.8, -6.8, 1.3);
  return scene;
}

export const INTERIORS = {
  restaurant: { build: restaurantInterior, note: 'Inside the Cantina. Seating guests, cooking and serving come in the next prototype.' },
  cityhall: { build: cityHallInterior, note: 'Inside City Hall. Permits, the job board and reputation menus come later.' },
};
