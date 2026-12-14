import * as THREE from 'three';
import { C } from './kit.js';

// Every builder gets a kit (colored, or greyed when locked) and returns a Group.
// Each builder fits inside its venue's pad (see venues.js). Fronts face +z.
// Scale reference: 1 unit is roughly 1.5 m, a door is about 2 units tall.

function stripedAwning(k, g, x, y, z, w, colors) {
  const n = colors.length, sw = w / n;
  colors.forEach((c, i) => {
    const s = k.box(g, sw, 0.12, 1.0, c, x - w / 2 + sw * (i + 0.5), y, z);
    s.rotation.x = 0.38;
  });
}

function fence(k, g, w, d, color = C.paper, h = 0.7, step = 1.4) {
  for (let x = -w / 2; x <= w / 2 + 0.01; x += step) {
    k.box(g, 0.14, h, 0.14, color, x, 0, -d / 2);
    k.box(g, 0.14, h, 0.14, color, x, 0, d / 2);
  }
  for (let z = -d / 2 + step; z < d / 2; z += step) {
    k.box(g, 0.14, h, 0.14, color, -w / 2, 0, z);
    k.box(g, 0.14, h, 0.14, color, w / 2, 0, z);
  }
  k.box(g, w, 0.1, 0.08, color, 0, h * 0.7, -d / 2);
  k.box(g, w, 0.1, 0.08, color, 0, h * 0.7, d / 2);
  k.box(g, 0.08, 0.1, d, color, -w / 2, h * 0.7, 0);
  k.box(g, 0.08, 0.1, d, color, w / 2, h * 0.7, 0);
}

function halfBarrel(k, g, r, len, color, x, y, z, squash = 0.6) {
  const geo = new THREE.CylinderGeometry(r, r, len, 10, 1, false, 0, Math.PI);
  geo.rotateZ(Math.PI / 2);
  geo.scale(1, squash, 1);
  return k.mesh(g, geo, color, x, y, z);
}

function car(k, g, color, x, y, z, rotY = 0) {
  const c = new THREE.Group();
  k.box(c, 1.5, 0.5, 0.8, color, 0, 0.15, 0);
  k.box(c, 0.8, 0.4, 0.72, C.glass, -0.1, 0.65, 0);
  c.position.set(x, y, z);
  c.rotation.y = rotY;
  g.add(c);
  return c;
}

function path(k, g, w, d, x, z) {
  const p = k.box(g, w, 0.06, d, C.cream, x, 0, z, { edges: false });
  p.castShadow = false;
  return p;
}

function plane(k, g, x, z, rotY = 0, s = 1.6, color = C.blue) {
  const p = new THREE.Group();
  const body = new THREE.CylinderGeometry(0.42, 0.42, 4.6, 8); body.rotateZ(Math.PI / 2);
  k.mesh(p, body, C.paper, 0, 0, 0);
  const nose = new THREE.ConeGeometry(0.42, 0.9, 8); nose.rotateZ(-Math.PI / 2);
  k.mesh(p, nose, C.paper, 2.75, 0, 0);
  k.box(p, 1.1, 0.1, 4.8, color, 0.1, -0.1, 0);
  k.box(p, 0.6, 0.08, 1.8, color, -2.0, 0.05, 0);
  k.box(p, 0.7, 1.0, 0.1, color, -2.1, 0.1, 0);
  p.scale.setScalar(s);
  p.position.set(x, 0.75 * s, z);
  p.rotation.y = rotY;
  g.add(p);
  return p;
}

// ---- animals (real-ish proportions next to a 2-unit door) ----
function giraffe(k, g, x, z, ry = 0) {
  const a = new THREE.Group();
  for (const [lx, lz] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) k.box(a, 0.14, 1.4, 0.14, C.gold, lx, 0, lz);
  k.box(a, 1.2, 0.7, 0.75, C.gold, 0, 1.4, 0);
  const neck = k.box(a, 0.28, 1.9, 0.28, C.gold, 0.6, 1.7, 0);
  neck.rotation.z = -0.25;
  k.box(a, 0.6, 0.32, 0.32, C.gold, 1.05, 3.5, 0);
  a.position.set(x, 0, z); a.rotation.y = ry; g.add(a);
}
function elephant(k, g, x, z, ry = 0) {
  const a = new THREE.Group();
  for (const [lx, lz] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]]) k.box(a, 0.38, 0.9, 0.38, C.steel, lx, 0, lz);
  k.box(a, 1.8, 1.2, 1.25, C.steel, 0, 0.9, 0);
  k.box(a, 0.8, 0.85, 0.95, C.steel, 1.2, 1.3, 0);
  k.box(a, 0.25, 1.0, 0.25, C.steel, 1.7, 0.5, 0);
  for (const lz of [-0.6, 0.6]) k.box(a, 0.1, 0.75, 0.5, C.steel, 1.0, 1.35, lz);
  a.position.set(x, 0, z); a.rotation.y = ry; g.add(a);
}
function lion(k, g, x, z, ry = 0) {
  const a = new THREE.Group();
  for (const [lx, lz] of [[-0.45, -0.2], [0.45, -0.2], [-0.45, 0.2], [0.45, 0.2]]) k.box(a, 0.16, 0.5, 0.16, C.tan, lx, 0, lz);
  k.box(a, 1.3, 0.55, 0.6, C.tan, 0, 0.5, 0);
  k.box(a, 0.65, 0.7, 0.8, C.wood, 0.75, 0.6, 0);
  k.box(a, 0.35, 0.35, 0.4, C.tan, 1.15, 0.75, 0);
  a.position.set(x, 0, z); a.rotation.y = ry; g.add(a);
}
function penguin(k, g, x, z) {
  k.box(g, 0.35, 0.6, 0.3, C.ink, x, 0.1, z);
  k.box(g, 0.25, 0.4, 0.05, C.paper, x, 0.2, z + 0.16, { edges: false });
}
function acacia(k, g, x, z) {
  k.cyl(g, 0.12, 0.18, 2.2, C.trunk, x, 0, z, 6);
  const top = k.cyl(g, 1.6, 1.2, 0.5, C.leafDark, x, 2.2, z, 7);
  return top;
}
function roundTree(k, g, x, z, s = 1, color = C.leaf) {
  k.cyl(g, 0.14 * s, 0.2 * s, 0.9 * s, C.trunk, x, 0, z, 6);
  k.ball(g, 0.9 * s, color, x, 1.5 * s, z);
}

export const BUILDERS = {
  restaurant(k) {
    const g = new THREE.Group();
    k.box(g, 7, 3.2, 5, C.adobe, 0, 0, -1.4);
    k.box(g, 7.2, 0.35, 5.2, C.terracotta, 0, 0, -1.4);
    k.prism(g, 7.8, 1.7, 5.8, C.roofRed, 0, 3.2, -1.4);
    k.box(g, 1.4, 1.2, 0.3, C.adobe, 0, 4.3, -1.4);
    k.cyl(g, 0.22, 0.32, 0.4, C.gold, 0, 4.6, -1.2, 8);
    k.box(g, 1.3, 2.1, 0.2, C.wood, 0, 0, 1.15);
    for (const x of [-2.3, 2.3]) {
      k.box(g, 1.3, 1.1, 0.15, C.glass, x, 1.0, 1.15);
      stripedAwning(k, g, x, 2.35, 1.5, 1.8, [C.green, C.paper, C.red]);
    }
    for (const z of [-3.0, -0.4]) k.box(g, 0.15, 1.1, 1.2, C.glass, 3.55, 1.0, z);
    k.sign(g, 'CANTINA', 3.4, 0.75, 0, 2.55, 1.25, { bg: '#e5484d', fg: '#fffdf7' });
    for (const [x, z, c] of [[-2.7, 3.4, C.orange], [2.7, 3.4, C.green]]) {
      k.cyl(g, 0.08, 0.08, 0.75, C.wood, x, 0, z, 6);
      k.cyl(g, 0.6, 0.6, 0.1, C.woodLight, x, 0.75, z, 10);
      k.cyl(g, 0.05, 0.05, 1.3, C.wood, x, 0.85, z, 5);
      k.cone(g, 1.0, 0.55, c, x, 2.0, z, 8);
      for (const dx of [-0.85, 0.85]) k.box(g, 0.4, 0.45, 0.4, C.red, x + dx, 0, z);
    }
    for (const x of [-4.7, 4.7]) k.cyl(g, 0.07, 0.07, 3.3, C.wood, x, 0, 2.3, 5);
    k.box(g, 9.4, 0.03, 0.03, C.ink, 0, 3.2, 2.3, { edges: false });
    const flagColors = [C.red, C.orange, C.gold, C.green, C.blue, C.purple, C.pink];
    g.userData.flags = [];
    for (let i = 0; i < 14; i++) {
      const f = k.flag(g, 0.48, 0.5, flagColors[i % flagColors.length], -4.2 + i * 0.65, 2.92, 2.3);
      f.userData.phase = i * 0.7;
      g.userData.flags.push(f);
    }
    k.cactus(g, -4.3, 0.9, 1.1);
    k.cactus(g, 4.3, 0.9, 0.9);
    k.cactus(g, -4.2, -4.3, 1.2);
    // the back faces the camera on the city map: a painted mural, a back patio with papel picado and lights
    const BZ = -3.92;
    [[0xec4899, 0.4], [C.orange, 0.95], [C.gold, 1.5], [0x14b8a6, 2.05]].forEach(([c, y]) => k.box(g, 6.9, 0.55, 0.05, c, 0, y, BZ, { edges: false }));
    const sun = k.cyl(g, 0.55, 0.55, 0.06, C.gold, -1.6, 2.45, BZ - 0.02, 14, { edges: false }); sun.rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) { const r = k.box(g, 0.12, 0.45, 0.05, C.orange, -1.6 + Math.sin(i * Math.PI / 4) * 0.8, 2.45 + Math.cos(i * Math.PI / 4) * 0.8 - 0.22, BZ - 0.03, { edges: false }); r.rotation.z = -i * Math.PI / 4; }
    for (const [x, c] of [[0.9, C.red], [2.1, 0x1d4ed8], [3.0, C.green]]) { const p = k.cyl(g, 0.3, 0.3, 0.05, c, x, 2.6, BZ - 0.02, 12, { edges: false }); p.rotation.x = Math.PI / 2; }
    k.sign(g, '¡FIESTA!', 2.4, 0.6, 1.9, 2.95, BZ - 0.05, { bg: '#e5484d', fg: '#fffdf7' }).rotation.y = Math.PI;
    for (const x of [-4.4, 4.4]) k.cyl(g, 0.07, 0.07, 3.0, C.wood, x, 0, -5.4, 5);
    k.box(g, 8.8, 0.03, 0.03, C.ink, 0, 2.95, -5.4, { edges: false });
    for (let i = 0; i < 12; i++) {
      const f = k.flag(g, 0.48, 0.5, flagColors[(i + 2) % flagColors.length], -3.85 + i * 0.7, 2.67, -5.4);
      f.userData.phase = i * 0.9;
      g.userData.flags.push(f);
    }
    for (let i = 0; i < 9; i++) k.ball(g, 0.1, [C.gold, C.red, 0x14b8a6][i % 3], -3.6 + i * 0.9, 3.25, -4.6, { edges: false, emissive: 0x553300 });
    k.box(g, 8.8, 0.02, 0.02, C.ink, 0, 3.35, -4.6, { edges: false });
    for (const x of [-1.6, 1.4]) {
      k.cyl(g, 0.06, 0.06, 0.7, C.wood, x, 0, -5.0, 6);
      k.cyl(g, 0.5, 0.5, 0.08, C.paper, x, 0.7, -5.0, 10);
      k.cone(g, 0.85, 0.5, [C.red, C.green][x > 0 ? 1 : 0], x, 1.6, -5.0, 8);
      k.cyl(g, 0.04, 0.04, 1.0, C.wood, x, 0.75, -5.0, 5);
    }
    k.cactus(g, 3.8, -4.9, 1.0); k.cactus(g, -3.6, -5.2, 0.8);
    return g;
  },

  cityhall(k) {
    const g = new THREE.Group();
    k.box(g, 9, 0.25, 7.2, C.cream, 0, 0, -0.4);
    k.box(g, 8.4, 0.5, 6.6, C.paper, 0, 0, -0.5);
    k.box(g, 7, 3.2, 4.4, C.paper, 0, 0.5, -1.4);
    k.box(g, 7.3, 0.3, 4.7, C.gold, 0, 3.7, -1.4);
    for (const x of [-2.8, -1.4, 0, 1.4, 2.8]) k.cyl(g, 0.26, 0.3, 2.9, C.paper, x, 0.5, 1.6, 10);
    k.box(g, 7.4, 0.35, 1.8, C.paper, 0, 3.4, 1.4);
    const ped = k.prism(g, 1.8, 1.1, 7.4, C.gold, 0, 3.75, 1.4);
    ped.rotation.y = Math.PI / 2;
    k.cyl(g, 1.5, 1.6, 1.0, C.paper, 0, 4.0, -1.6, 12);
    k.dome(g, 1.5, C.gold, 0, 5.0, -1.6, 12);
    k.cyl(g, 0.25, 0.25, 0.8, C.paper, 0, 6.4, -1.6, 8);
    k.ball(g, 0.3, C.gold, 0, 7.4, -1.6);
    k.cyl(g, 0.08, 0.08, 5, C.steel, 3.9, 0, 3.8, 6);
    const flag = k.flag(g, 1.4, 0.9, C.blue, 4.62, 4.4, 3.8);
    flag.userData.phase = 0;
    g.userData.flags = [flag];
    k.bush(g, -3.8, 3.6); k.bush(g, -2.8, 4.1, 0.8);
    return g;
  },

  hotel(k) {
    const g = new THREE.Group();
    const floors = 10, fh = 1.5;
    k.box(g, 6.2, 0.8, 6.2, C.cream, 0, 0, -1);
    k.box(g, 5.2, floors * fh, 5.2, C.blue, 0, 0.8, -1);
    for (let i = 0; i <= floors; i++) k.box(g, 5.6, 0.25, 5.6, C.paper, 0, 0.8 + i * fh, -1);
    const top = 0.8 + floors * fh;
    k.box(g, 5.8, 0.6, 5.8, C.cream, 0, top, -1);
    k.sign(g, 'HOTEL', 3.4, 0.9, 0, top + 0.6, 1.4, { bg: '#2f80ed', fg: '#fffdf7' });
    k.cyl(g, 0.7, 0.7, 1.2, C.steel, -1.6, top + 0.6, -2.4, 8);
    k.box(g, 3.4, 0.2, 2.2, C.blue, 0, 2.4, 2.6);
    for (const x of [-1.5, 1.5]) k.cyl(g, 0.07, 0.07, 2.4, C.steel, x, 0, 3.5, 5);
    k.box(g, 3.0, 0.2, 2.2, C.paper, -3.4, 0, 3.6);
    k.box(g, 2.6, 0.22, 1.8, 0x5bc0eb, -3.4, 0.02, 3.6, { edges: false });
    k.tree(g, 4.0, 3.8, 0.7);
    return g;
  },

  // the Hotel's Italian restaurant: ochre walls, a green awning, shutters, a vine pergola and two tables out front
  trattoria(k) {
    const g = new THREE.Group();
    k.box(g, 6.4, 3.4, 5.6, 0xe9b872, 0, 0, -1.6);
    k.box(g, 6.6, 0.35, 5.8, C.terracotta, 0, 0, -1.6);
    k.prism(g, 7.0, 1.3, 6.2, C.roofRed, 0, 3.4, -1.6);
    k.box(g, 1.3, 2.1, 0.2, 0x4d6b2f, 0, 0, 1.25);
    for (const x of [-2.1, 2.1]) {
      k.box(g, 1.2, 1.1, 0.15, C.glass, x, 1.0, 1.25);
      for (const s of [-1, 1]) k.box(g, 0.5, 1.2, 0.1, 0x4d6b2f, x + s * 0.88, 0.95, 1.3);
    }
    stripedAwning(k, g, 0, 2.5, 1.65, 5.8, [0x4d6b2f, C.paper, 0xb91c1c, 0x4d6b2f, C.paper, 0xb91c1c]);
    k.sign(g, 'TRATTORIA', 3.4, 0.7, 0, 2.75, 1.32, { bg: '#4d6b2f', fg: '#fffdf7' });
    // vine pergola over the terrace
    for (const x of [-2.8, 2.8]) k.cyl(g, 0.09, 0.09, 2.7, C.wood, x, 0, 3.8, 6);
    for (const z of [2.0, 3.8]) k.box(g, 6.0, 0.12, 0.12, C.wood, 0, 2.7, z);
    for (let i = 0; i < 6; i++) k.ball(g, 0.4, i % 2 ? C.leaf : C.leafDark, -2.5 + i, 2.85, 2.9);
    for (const x of [-1.5, 1.5]) {
      k.cyl(g, 0.06, 0.06, 0.75, C.wood, x, 0, 3.0, 6);
      k.cyl(g, 0.55, 0.55, 0.08, C.paper, x, 0.75, 3.0, 10);
      for (const dx of [-0.75, 0.75]) k.box(g, 0.35, 0.45, 0.35, 0x7f1d1d, x + dx, 0, 3.0);
    }
    k.tree(g, -3.4, -4.6, 0.6);
    // a glass walkway on the left joins the Trattoria to the Hotel next door
    k.box(g, 4.4, 2.6, 2.8, C.cream, -5.4, 0, -1.4);
    k.box(g, 4.5, 0.25, 2.9, 0x4d6b2f, -5.4, 2.6, -1.4);
    for (const x of [-6.6, -5.4, -4.2]) k.box(g, 0.9, 1.4, 0.08, C.glass, x, 0.7, 0.03);
    k.sign(g, 'HOTEL', 1.6, 0.4, -5.4, 2.0, 0.1, { bg: '#1e3a5f', fg: '#f2c94c' });
    return g;
  },

  busstation(k) {
    const g = new THREE.Group();
    // ticket hall at the back
    k.box(g, 6.5, 3.2, 3.6, C.paper, -3.0, 0, -3.3);
    k.box(g, 6.7, 0.5, 3.8, 0x0ea5a4, -3.0, 3.2, -3.3);
    k.box(g, 1.3, 2.1, 0.15, C.glass, -3.0, 0, -1.45);
    for (const x of [-5.3, -0.7]) k.box(g, 1.4, 1.2, 0.15, C.glass, x, 1.0, -1.45);
    k.sign(g, 'BUS STATION', 4.4, 0.65, -3.0, 2.4, -1.35, { bg: '#0ea5a4', fg: '#fffdf7' });
    k.cyl(g, 0.6, 0.6, 1.6, C.paper, 2.4, 0, -3.8, 10);
    k.cyl(g, 0.65, 0.65, 0.3, 0x0ea5a4, 2.4, 1.6, -3.8, 10);
    // bus bays under a long canopy
    k.box(g, 13.4, 0.08, 6.4, C.slate, 0, 0, 1.9, { edges: false }).castShadow = false;
    for (const x of [-4.2, 0, 4.2]) k.box(g, 0.1, 0.02, 5.6, C.paper, x - 2.1, 0.09, 2.2, { edges: false });
    k.box(g, 13, 0.25, 1.2, C.concrete, 0, 0, -0.6);
    const roof = k.box(g, 13.2, 0.25, 2.6, 0x0ea5a4, 0, 3.0, -0.3);
    roof.rotation.x = -0.08;
    for (const x of [-6, -2, 2, 6]) k.cyl(g, 0.09, 0.09, 3.0, C.steel, x, 0, 0.6, 6);
    for (const x of [-4.2, 0, 4.2]) k.box(g, 1.3, 0.45, 0.4, C.wood, x, 0.25, -0.7);
    // intercity buses
    const bus = (x, color) => {
      k.box(g, 2.3, 2.1, 5.6, color, x, 0.3, 2.6);
      k.box(g, 2.32, 0.7, 5.0, C.glass, x, 1.3, 2.8, { edges: false });
      k.box(g, 2.0, 0.6, 0.1, C.glass, x, 1.2, 5.42, { edges: false });
      for (const z of [0.8, 4.4]) for (const s of [-1, 1]) {
        const w = new THREE.CylinderGeometry(0.38, 0.38, 0.25, 8); w.rotateZ(Math.PI / 2);
        k.mesh(g, w, C.ink, x + s * 1.1, 0.38, z);
      }
    };
    bus(-4.2, C.gold);
    bus(2.1, C.paper);
    k.box(g, 0.14, 2.2, 0.14, C.steel, 6.2, 0, 4.6);
    k.sign(g, 'BUS', 1.1, 0.6, 6.2, 2.2, 4.7, { bg: '#0ea5a4', fg: '#fffdf7' });
    return g;
  },

  parking(k) {
    const g = new THREE.Group();
    const cols = [C.red, C.blue, C.gold, C.green, C.orange, C.purple];
    for (let i = 0; i < 4; i++) {
      k.box(g, 9.6, 0.35, 8.6, C.concrete, 0, i * 1.8, -0.6);
      if (i < 3) {
        for (const x of [-4.6, 0, 4.6]) for (const z of [-4.7, 3.5]) k.box(g, 0.35, 1.45, 0.35, C.concrete, x, i * 1.8 + 0.35, z);
        for (let j = 0; j < 4; j++) car(k, g, cols[(i * 4 + j) % cols.length], -3.3 + j * 2.2, i * 1.8 + 0.35, 1.6 - (j % 2) * 3.8, Math.PI / 2);
      }
    }
    k.box(g, 9.8, 0.6, 0.15, C.blue, 0, 6.25, 3.75);
    k.sign(g, 'P', 1.0, 1.0, 4.2, 7.2, 3.6, { bg: '#2f80ed', fg: '#fffdf7' });
    return g;
  },

  aquarium(k) {
    const g = new THREE.Group();
    k.box(g, 14, 3.4, 8, C.paper, 0, 0, -2);
    k.box(g, 14.2, 0.6, 8.2, 0x5bc0eb, 0, 2.8, -2);
    k.dome(g, 3.6, C.glass, -2.5, 3.4, -2, 12);
    k.dome(g, 2.2, C.glass, 3.8, 3.4, -2.4, 10);
    k.box(g, 3.4, 2.8, 0.6, C.blue, -2.5, 0, 2.1);
    k.sign(g, 'AQUARIUM', 5.0, 0.9, -2.5, 2.9, 2.2, { bg: '#0ea5e9', fg: '#fffdf7' });
    k.box(g, 4.2, 1.4, 0.15, C.glass, 3.6, 0.8, 2.05);
    // fountain with a whale
    k.cyl(g, 2.2, 2.3, 0.45, C.paper, 3.6, 0, 4.4, 14);
    k.cyl(g, 1.9, 1.9, 0.47, 0x5bc0eb, 3.6, 0.02, 4.4, 14, { edges: false });
    const whale = k.ball(g, 0.75, C.blue, 3.6, 1.2, 4.4);
    whale.scale.set(1.9, 0.8, 0.9);
    const tail = k.cone(g, 0.45, 0.7, C.blue, 5.2, 1.0, 4.4, 4);
    tail.rotation.z = -1.2;
    k.tree(g, -6.6, 4.8, 0.7); k.tree(g, -4.8, 5.4, 0.6);
    return g;
  },

  giftshop(k) {
    const g = new THREE.Group();
    k.box(g, 4.2, 2.4, 3.4, C.paper, -0.6, 0, -0.8);
    k.prism(g, 4.6, 1.3, 3.9, C.pink, -0.6, 2.4, -0.8);
    k.box(g, 0.9, 1.8, 0.15, C.wood, -0.6, 0, 0.95);
    for (const x of [-2.0, 0.8]) k.box(g, 0.9, 0.9, 0.15, C.glass, x, 0.8, 0.95);
    stripedAwning(k, g, -0.6, 2.0, 1.35, 4.0, [C.pink, C.paper, C.pink, C.paper, C.pink]);
    k.sign(g, 'GENERAL STORE', 1.8, 0.55, -0.6, 2.45, 1.1, { bg: '#ed93b1', fg: '#2f3b4a' });
    k.box(g, 1.2, 0.7, 0.8, C.gold, 2.7, 0.2, 2.4);
    const bc = [C.red, C.blue, C.gold, C.purple, C.green];
    bc.forEach((c, i) => {
      const a = (i / bc.length) * Math.PI * 2;
      k.box(g, 0.02, 1.5, 0.02, C.ink, 2.7 + Math.cos(a) * 0.2, 0.9, 2.4 + Math.sin(a) * 0.2, { edges: false });
      k.ball(g, 0.28, c, 2.7 + Math.cos(a) * 0.4, 2.7 + (i % 2) * 0.3, 2.4 + Math.sin(a) * 0.4);
    });
    return g;
  },

  luxury(k) {
    const g = new THREE.Group();
    k.box(g, 6.6, 5, 4.6, C.paper, 0, 0, -1.6);
    k.box(g, 6.8, 0.3, 4.8, C.purple, 0, 2.5, -1.6);
    k.box(g, 7.0, 0.5, 5.0, C.purple, 0, 5, -1.6);
    k.box(g, 5.6, 0.8, 3.8, C.purple, 0, 5.5, -1.6);
    for (const x of [-2.4, -1.2, 1.2, 2.4]) for (const y of [0.9, 3.3]) k.box(g, 0.7, 1.1, 0.15, C.gold, x, y, 0.75);
    for (const z of [-3.2, -1.6]) for (const y of [0.9, 3.3]) k.box(g, 0.15, 1.1, 0.8, C.gold, 3.35, y, z);
    k.box(g, 1.2, 2.0, 0.2, C.wood, 0, 0, 0.75);
    k.box(g, 2.4, 0.15, 1.8, C.purple, 0, 2.15, 1.6);
    for (const x of [-1.1, 1.1]) k.cyl(g, 0.12, 0.12, 2.15, C.gold, x, 0, 2.4, 8);
    k.box(g, 1.4, 0.03, 3.2, C.red, 0, 0, 3.2, { edges: false });
    for (const x of [-3.2, 3.2]) k.box(g, 1.6, 0.8, 0.8, C.leafDark, x, 0, 2.2);
    k.tree(g, -4, 3.8, 0.7); k.tree(g, 4, 3.8, 0.7);
    return g;
  },

  warehouse(k) {
    const g = new THREE.Group();
    k.box(g, 13, 4, 7, C.tan, 0, 0, -2);
    halfBarrel(k, g, 3.6, 13.2, C.steel, 0, 4, -2);
    for (const x of [-4.5, -1.5, 1.5, 4.5]) k.box(g, 2.2, 2.6, 0.15, C.slate, x, 0, 1.55);
    k.box(g, 13, 0.6, 1.4, C.concrete, 0, 0, 2.3);
    for (const [x, z, y] of [[-6, 4.4, 0], [-5.1, 4.4, 0], [-5.55, 4.4, 0.8], [-6.2, 3.5, 0]]) k.box(g, 0.8, 0.8, 0.8, C.woodLight, x, y, z);
    // delivery truck at the dock
    k.box(g, 1.2, 1.3, 1.5, C.red, 0.6, 0.2, 4.3);
    k.box(g, 3.0, 1.9, 1.6, C.paper, 2.75, 0.2, 4.3);
    k.box(g, 0.15, 0.6, 1.0, C.glass, 0.0, 0.95, 4.3);
    k.sign(g, 'FOOD WAREHOUSE', 5.0, 0.7, 0, 3.0, 1.6, { bg: '#d97706', fg: '#fffdf7' });
    return g;
  },

  stadium(k) {
    const g = new THREE.Group();
    const sz = 0.8;
    const ring = (rOut, rIn, h, color, y) => {
      const s = new THREE.Shape(); s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const hole = new THREE.Path(); hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      s.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 20 });
      geo.rotateX(-Math.PI / 2);
      geo.scale(1, 1, sz);
      return k.mesh(g, geo, color, 0, y, 0);
    };
    ring(12.4, 8.8, 2.4, C.orange, 0);
    ring(12.4, 10.2, 2.6, C.paper, 2.4);
    ring(12.6, 11.8, 0.6, C.orange, 5.0);
    const field = k.cyl(g, 8.8, 8.8, 0.18, 0x5cb85c, 0, 0, 0, 24);
    field.scale.z = sz;
    for (let i = 0; i < 5; i++) {
      const st = k.box(g, 2.6, 0.02, 7.6, i % 2 ? 0x6cc46c : 0x52a852, -5.2 + i * 2.6, 0.18, 0, { edges: false });
      st.castShadow = false;
    }
    k.box(g, 13.4, 0.02, 0.12, C.paper, 0, 0.21, -3.8, { edges: false });
    k.box(g, 13.4, 0.02, 0.12, C.paper, 0, 0.21, 3.8, { edges: false });
    k.box(g, 0.12, 0.02, 7.6, C.paper, 0, 0.21, 0, { edges: false });
    const cc = k.cyl(g, 1.4, 1.4, 0.02, C.paper, 0, 0.2, 0, 16, { edges: false });
    for (const [x, z] of [[-11.6, -9.2], [11.6, -9.2], [-11.6, 9.2], [11.6, 9.2]]) {
      k.cyl(g, 0.18, 0.24, 10, C.steel, x, 0, z, 6);
      k.box(g, 1.8, 1.0, 0.4, C.paper, x, 10, z);
    }
    k.box(g, 6, 2.6, 0.5, C.ink, 0, 5.6, -9.6);
    k.box(g, 5.4, 2.0, 0.1, C.gold, 0, 5.9, -9.3, { edges: false });
    k.box(g, 6, 3.2, 1.6, C.orange, 0, 0, 10.2);
    k.sign(g, 'STADIUM', 4.6, 0.9, 0, 3.4, 11.1, { bg: '#f97316', fg: '#fffdf7' });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.cyl(g, 0.05, 0.05, 1.6, C.steel, Math.cos(a) * 12.2, 5.6, Math.sin(a) * 12.2 * sz, 4);
      k.flag(g, 0.9, 0.5, [C.red, C.blue, C.gold][i % 3], Math.cos(a) * 12.2 + 0.45, 6.9, Math.sin(a) * 12.2 * sz);
    }
    return g;
  },

  tram(k) {
    const g = new THREE.Group();
    k.box(g, 7.4, 3.2, 5, C.paper, -1.6, 0, -2.3);
    halfBarrel(k, g, 2.5, 7.6, C.green, -1.6, 3.2, -2.3, 0.5);
    for (const x of [-3.4, 0.2]) k.box(g, 2.4, 2.4, 0.15, C.slate, x, 0, 0.25);
    for (const z of [2.6, 3.6]) k.box(g, 12.6, 0.12, 0.12, C.steel, 0, 0, z);
    for (let x = -6; x <= 6; x += 1) k.box(g, 0.3, 0.06, 1.6, C.wood, x, 0, 3.1, { edges: false });
    k.box(g, 4.6, 1.5, 1.5, C.green, 1.6, 0.3, 3.1);
    k.box(g, 4.2, 0.5, 1.52, C.glass, 1.6, 1.1, 3.1);
    k.box(g, 4.8, 0.15, 1.6, C.paper, 1.6, 1.8, 3.1);
    for (const x of [-5.6, 5.6]) { k.cyl(g, 0.07, 0.07, 3.2, C.steel, x, 0, 4.5, 5); k.box(g, 0.08, 0.08, 1.6, C.steel, x, 3.1, 3.7); }
    k.box(g, 11.2, 0.03, 0.03, C.ink, 0, 3.0, 3.1, { edges: false });
    // the metro entrance beside the depot: stairs down under a glass canopy
    k.box(g, 3.6, 0.3, 3.4, C.concrete, 4.4, 0, -2.2);
    k.box(g, 2.2, 0.1, 2.2, C.ink, 4.4, 0.3, -2.1, { edges: false });
    for (let i = 0; i < 4; i++) k.box(g, 2.0, 0.08, 0.4, C.steel, 4.4, 0.28 - i * 0.02, -2.9 + i * 0.5, { edges: false });
    for (const x of [3.1, 5.7]) k.box(g, 0.12, 2.2, 2.4, C.glass, x, 0.3, -2.1);
    k.box(g, 3.0, 0.2, 2.8, C.green, 4.4, 2.5, -2.1);
    k.sign(g, 'METRO', 2.0, 0.5, 4.4, 2.7, -0.7, { bg: '#16a34a', fg: '#fffdf7' });
    k.sign(g, 'CITY TRANSIT', 4.2, 0.6, -1.6, 3.4, 0.25, { bg: '#16a34a', fg: '#fffdf7' });
    return g;
  },

  zoo(k) {
    const g = new THREE.Group();
    fence(k, g, 27, 23, C.wood, 1.0, 1.6);
    path(k, g, 2.2, 16, 0, 3.5);
    path(k, g, 24, 2.2, 0, 0);
    // savanna (giraffes)
    k.box(g, 10.5, 0.08, 9, C.tan, -6.8, 0, -6, { edges: false }).castShadow = false;
    const sav = new THREE.Group(); sav.position.set(-6.8, 0, -6); g.add(sav);
    fence(k, sav, 10.5, 9, C.woodLight, 0.6, 1.5);
    giraffe(k, sav, -2, -1, 0.4); giraffe(k, sav, 1.5, 1.5, -0.6);
    acacia(k, sav, 3, -2.6); acacia(k, sav, -3.6, 2.4);
    // elephants with a pond
    const ele = new THREE.Group(); ele.position.set(6.8, 0, -6); g.add(ele);
    k.box(ele, 10.5, 0.08, 9, 0xd9c08e, 0, 0, 0, { edges: false }).castShadow = false;
    fence(k, ele, 10.5, 9, C.woodLight, 0.6, 1.5);
    k.cyl(ele, 2.2, 2.2, 0.1, 0x5bc0eb, 2.2, 0.05, -1.8, 12, { edges: false });
    elephant(k, ele, -2.2, 0.8, 0.3); elephant(k, ele, 0.4, 2.4, -0.4);
    k.ball(ele, 0.9, C.steel, -3.4, 0.4, -2.8);
    // penguins
    const pen = new THREE.Group(); pen.position.set(-6.8, 0, 6); g.add(pen);
    k.box(pen, 10.5, 0.3, 8, C.paper, 0, 0, 0);
    k.box(pen, 6, 0.32, 4.4, 0x5bc0eb, 1.6, 0, 0.4, { edges: false });
    k.ball(pen, 1.1, C.paper, -3.2, 0.6, -1.6);
    for (const [x, z] of [[-3.6, 1.4], [-3.0, 2.2], [-2.4, 1.2], [-1.8, 2.6], [-3.9, 2.8]]) penguin(k, pen, x, z);
    // lions
    const lio = new THREE.Group(); lio.position.set(6.8, 0, 6); g.add(lio);
    k.box(lio, 10.5, 0.08, 8, C.tan, 0, 0, 0, { edges: false }).castShadow = false;
    fence(k, lio, 10.5, 8, C.woodLight, 0.6, 1.5);
    k.ball(lio, 1.3, C.steel, 2.6, 0.6, -1.6); k.ball(lio, 0.8, C.steel, 3.6, 0.3, -0.4);
    lion(k, lio, -1.8, 0.6, 0.5); lion(k, lio, 0.6, 2.0, -0.8);
    roundTree(k, lio, -3.6, -2.6, 1.1);
    // entrance arch
    for (const x of [-1.8, 1.8]) k.box(g, 0.5, 3.4, 0.5, C.wood, x, 0, 11.5);
    k.sign(g, 'ZOO', 4.2, 0.9, 0, 3.4, 11.5, { bg: '#65a30d', fg: '#fffdf7' });
    for (const [x, z] of [[-12, 10], [12, 10], [-12, -10.4], [12, -10.4]]) roundTree(k, g, x, z, 1.2, C.leafDark);
    return g;
  },

  mall(k) {
    const g = new THREE.Group();
    k.box(g, 20, 5, 11, C.paper, 0, 0, -2.2);
    k.box(g, 20.4, 0.8, 11.4, C.gold, 0, 5, -2.2);
    k.box(g, 6, 6.4, 2.2, C.glass, 0, 0, 4.2);
    k.box(g, 6.4, 0.5, 2.6, C.gold, 0, 6.4, 4.2);
    k.sign(g, 'MALL', 3.4, 0.9, 0, 5.1, 5.35, { bg: '#eab308', fg: '#2f3b4a' });
    [[-8, C.red], [-5, C.blue], [5, C.green], [8, C.purple]].forEach(([x, c]) => {
      k.box(g, 2.2, 2.0, 0.15, C.glass, x, 0.6, 3.35);
      const a = k.box(g, 2.6, 0.12, 1.0, c, x, 2.9, 3.7);
      a.rotation.x = 0.38;
    });
    const sky = k.cone(g, 3.2, 1.8, C.glass, -5.5, 5.8, -3, 4);
    sky.rotation.y = Math.PI / 4;
    for (const [x, z] of [[4, -5], [6.5, -5.4], [8.4, -3.8]]) k.box(g, 1.4, 0.8, 1.1, C.steel, x, 5.8, z);
    const cols = [C.red, C.blue, C.paper, C.green, C.gold];
    for (let i = 0; i < 5; i++) car(k, g, cols[i], -9 + i * 1.8 + (i > 1 ? 8 : 0), 0, 6.8, Math.PI / 2);
    return g;
  },

  airport(k) {
    const g = new THREE.Group();
    // runway, taxiway and apron
    k.box(g, 68, 0.08, 5.4, C.slate, 0, 0, -7.4).castShadow = false;
    for (let x = -30; x <= 30; x += 3.2) k.box(g, 1.6, 0.02, 0.22, C.paper, x, 0.09, -7.4, { edges: false });
    for (const x of [-32.5, 32.5]) for (let z = -9.4; z <= -5.4; z += 0.8) k.box(g, 1.4, 0.02, 0.35, C.paper, x, 0.09, z, { edges: false });
    k.box(g, 60, 0.07, 2.4, C.slate, 0, 0, -2.4).castShadow = false;
    for (const x of [-24, 0, 24]) k.box(g, 2.4, 0.07, 3, C.slate, x, 0, -4.6).castShadow = false;
    k.box(g, 40, 0.06, 6.4, C.concrete, -8, 0, 2.6).castShadow = false;
    // terminal
    k.box(g, 26, 4, 6.6, C.paper, -10, 0, 8.4);
    k.box(g, 26.2, 1.6, 6.8, C.glass, -10, 1.6, 8.4);
    halfBarrel(k, g, 3.6, 26.6, C.ink, -10, 4, 8.4, 0.35);
    k.sign(g, 'AIRPORT', 5.4, 1.0, -10, 2.0, 11.85, { bg: '#334155', fg: '#f2c94c' });
    for (const x of [-18, -10, -2]) k.box(g, 1.2, 1.0, 2.8, C.steel, x, 1.4, 4.0);
    plane(k, g, -18, 1.0, Math.PI / 2, 1.7, C.blue);
    plane(k, g, -2, 1.0, Math.PI / 2, 1.7, C.red);
    const takeoff = plane(k, g, 18, -7.4, Math.PI, 1.7, C.green);
    g.userData.plane = takeoff;
    // control tower and hangars
    k.cyl(g, 0.8, 1.0, 10, C.paper, 8, 0, 7, 8);
    k.cyl(g, 1.8, 1.4, 1.6, C.glass, 8, 10, 7, 8);
    k.cyl(g, 1.9, 1.9, 0.4, C.ink, 8, 11.6, 7, 8);
    for (const x of [17, 27]) {
      k.box(g, 8, 0.8, 7, C.paper, x, 0, 7.4);
      halfBarrel(k, g, 3.4, 8.2, C.steel, x, 0.8, 7.4, 0.9).rotation.y = Math.PI / 2;
    }
    for (let i = 0; i < 6; i++) car(k, g, [C.red, C.blue, C.gold, C.paper][i % 4], 33.5, 0, 3 + i * 1.6, 0);
    return g;
  },

  themepark(k) {
    const g = new THREE.Group();
    path(k, g, 2.4, 14, 0, 6);
    path(k, g, 26, 2.4, 0, 0);
    // big ferris wheel
    const wx = -8.5, wy = 8.4, wz = -5.5, R = 6.6;
    for (const s of [-1, 1]) for (const dz of [-0.8, 0.8]) {
      const leg = k.box(g, 0.35, 9.2, 0.35, C.steel, wx + s * 2.2, 0, wz + dz);
      leg.rotation.z = s * 0.24;
    }
    const wheel = new THREE.Group();
    wheel.position.set(wx, wy, wz);
    k.mesh(wheel, new THREE.TorusGeometry(R, 0.16, 5, 28), C.red, 0, 0, 0);
    k.mesh(wheel, new THREE.TorusGeometry(R * 0.55, 0.1, 5, 20), C.red, 0, 0, 0);
    const cabCols = [C.gold, C.blue, C.green, C.purple, C.orange, C.pink];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sg = new THREE.BoxGeometry(0.1, R, 0.1); sg.translate(0, R / 2, 0);
      k.mesh(wheel, sg, C.steel, 0, 0, 0).rotation.z = a - Math.PI / 2;
      k.box(wheel, 0.9, 0.9, 0.9, cabCols[i % cabCols.length], Math.cos(a) * R, Math.sin(a) * R - 0.45, 0);
    }
    g.add(wheel);
    g.userData.wheel = wheel;
    // roller coaster
    const pts = [[2, 0.8, -11], [9, 5.5, -11.5], [14, 8, -9], [14.5, 3, -4], [11, 6, -1.5], [6, 2.2, -3.5], [3.5, 4.5, -7]]
      .map(p => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(pts, true);
    k.mesh(g, new THREE.TubeGeometry(curve, 120, 0.18, 6, true), C.blue, 0, 0, 0, { edges: false });
    for (let i = 0; i < 18; i++) {
      const p = curve.getPoint(i / 18);
      k.box(g, 0.14, p.y, 0.14, C.steel, p.x, 0, p.z, { edges: false });
    }
    // carousel
    k.cyl(g, 2.4, 2.4, 0.4, C.gold, -8, 0, 7, 14);
    k.cyl(g, 0.18, 0.18, 2.8, C.paper, -8, 0.4, 7, 6);
    k.cone(g, 2.7, 1.6, C.red, -8, 3.0, 7, 14);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.box(g, 0.4, 0.7, 0.7, C.paper, -8 + Math.cos(a) * 1.8, 0.7, 7 + Math.sin(a) * 1.8);
    }
    // drop tower
    k.cyl(g, 0.5, 0.6, 15, C.paper, 11, 0, 8, 8);
    k.cyl(g, 1.4, 1.4, 1.0, C.purple, 11, 9, 8, 10);
    k.cone(g, 0.8, 1.2, C.red, 11, 15, 8, 8);
    // booths and entrance
    [[4, 5, C.orange], [-3.6, 9.5, C.green], [4.4, 10, C.purple]].forEach(([x, z, c]) => {
      k.box(g, 1.8, 1.6, 1.6, C.paper, x, 0, z);
      k.cone(g, 1.4, 1.0, c, x, 1.6, z, 8);
    });
    for (const x of [-2.2, 2.2]) k.box(g, 0.6, 4, 0.6, C.red, x, 0, 12.4);
    k.sign(g, 'FUN PARK', 5.2, 1.0, 0, 4, 12.4, { bg: '#e11d48', fg: '#fffdf7' });
    return g;
  },

  cruise(k) {
    const g = new THREE.Group();
    // quay edge with bollards (the sea starts at z = -6)
    k.box(g, 34, 1.1, 1.4, C.concrete, 0, -1.1, -5.3);
    for (let x = -15; x <= 15; x += 3) k.cyl(g, 0.22, 0.26, 0.5, C.ink, x, 0, -5.4, 6);
    // terminal with wave roof
    k.box(g, 15, 4, 6.4, C.paper, -7, 0, 1.6);
    k.box(g, 15.2, 1.6, 6.6, C.glass, -7, 1.5, 1.6);
    halfBarrel(k, g, 3.4, 15.4, C.purple, -7, 4, 1.6, 0.4);
    k.sign(g, 'HARBOR', 5.6, 1.0, -7, 2.4, 4.85, { bg: '#7c3aed', fg: '#fffdf7' });
    // gangways from the terminal to the ship
    for (const x of [-11, -4]) k.box(g, 1.2, 0.5, 5, C.steel, x, 3.2, -4.4);
    // the cargo side: stacked containers and a gantry crane over the quay
    const cc = [C.red, C.blue, C.orange, C.green, 0x0ea5a4, C.purple];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let h = 0; h < (i + j) % 3 + 1; h++) k.box(g, 2.4, 1, 1.1, cc[(i + j + h) % 6], 3.6 + i * 2.6, h, 1.6 + j * 1.3);
    for (const x of [4.6, 8.6]) for (const z of [-4.4, 0.2]) k.box(g, 0.3, 7, 0.3, C.orange, x, 0, z);
    k.box(g, 4.6, 0.5, 6.2, C.orange, 6.6, 7, -2.1);
    k.box(g, 1.1, 0.9, 1.1, C.gold, 6.6, 6.1, -3.6);
    for (const x of [14, 15.6]) { k.cyl(g, 0.06, 0.06, 4.2, C.steel, x, 0, 4.4, 5); k.flag(g, 1.0, 0.6, x > 15 ? C.blue : C.purple, x + 0.5, 3.8, 4.4); }
    // the cruise ship (docked along the quay)
    const ship = new THREE.Group();
    ship.position.set(1, 0, -11);
    k.box(ship, 34, 3.2, 6.6, C.paper, 0, -2.0, 0);
    k.box(ship, 34.05, 0.7, 6.65, C.blue, 0, -1.3, 0);
    const bow = k.cyl(ship, 3.3, 3.3, 3.2, C.paper, 17, -2.0, 0, 3);
    bow.rotation.y = Math.PI / 2;
    bow.scale.set(1, 1, 1);
    k.box(ship, 28, 1.3, 6.0, C.paper, -2, 1.2, 0);
    k.box(ship, 28.05, 0.45, 6.05, C.glass, -2, 1.6, 0, { edges: false });
    k.box(ship, 23, 1.3, 5.2, C.cream, -3.5, 2.5, 0);
    k.box(ship, 23.05, 0.45, 5.25, C.glass, -3.5, 2.9, 0, { edges: false });
    k.box(ship, 16, 1.2, 4.4, C.paper, -5, 3.8, 0);
    k.box(ship, 4, 0.1, 2.4, 0x5bc0eb, 2.5, 3.81, 0, { edges: false });
    for (const x of [-10, -6]) {
      k.cyl(ship, 0.9, 1.1, 3.2, C.purple, x, 5.0, 0, 10);
      k.cyl(ship, 0.92, 0.92, 0.5, C.ink, x, 8.2, 0, 10);
    }
    for (let x = -14; x <= 8; x += 3.2) for (const z of [-3.1, 3.1]) k.box(ship, 1.6, 0.6, 0.5, C.orange, x, 0.55, z);
    g.add(ship);
    g.userData.ship = ship;
    // breakwater with lighthouse
    for (let i = 0; i < 9; i++) k.ball(g, 1.3 + (i % 3) * 0.2, C.steel, 20 + Math.sin(i) * 0.5, -0.9, -8 - i * 2.4);
    k.cyl(g, 1.1, 1.3, 1.0, C.steel, 20, -0.6, -29, 8);
    k.cyl(g, 0.7, 0.95, 7, C.paper, 20, 0.4, -29, 8);
    for (const y of [2.0, 4.6]) k.cyl(g, 0.9, 0.9, 1.0, C.red, 20, y, -29, 8);
    k.cyl(g, 0.8, 0.8, 1.0, C.gold, 20, 7.4, -29, 8);
    k.cone(g, 0.95, 1.0, C.red, 20, 8.4, -29, 8);
    // small fishing pier
    k.box(g, 2.4, 0.4, 14, C.woodLight, -19, -0.4, -12);
    for (let z = -18; z <= -6; z += 3) for (const x of [-20.1, -17.9]) k.cyl(g, 0.12, 0.12, 1.6, C.wood, x, -1.6, z, 5);
    return g;
  },

  // ---------- new districts ----------
  factory(k) {
    const g = new THREE.Group();
    // a sawtooth-roof hall with tall chimneys
    k.box(g, 16, 4.4, 9, C.concrete, 0, 0, -2);
    for (let i = 0; i < 5; i++) { const t = k.prism(g, 3.2, 1.6, 9, i % 2 ? C.steel : C.slate, -6.4 + i * 3.2, 4.4, -2); t.rotation.y = 0; }
    for (const x of [-6, -2, 2, 6]) k.box(g, 2.4, 3.0, 0.15, C.slate, x, 0, 2.55);
    for (const [x, h] of [[-5.5, 9], [-3.5, 7.5]]) { k.cyl(g, 0.6, 0.75, h, 0xb4232a, x, 4.4, -5, 10); k.cyl(g, 0.66, 0.66, 0.5, C.paper, x, 4.4 + h * 0.7, -5, 10); }
    // smoke puffs
    for (const [x, y, s] of [[-5.5, 14, 0.9], [-5.1, 15.2, 1.2], [-3.5, 12.4, 0.8]]) k.ball(g, s, 0xe2e8f0, x, y, -5);
    // storage tanks and a loading yard
    for (const x of [5.5, 7.6]) { k.cyl(g, 1, 1, 3.6, C.paper, x, 0, -6.5, 14); k.dome(g, 1, C.steel, x, 3.6, -6.5, 10); }
    for (const [x, z] of [[-6, 4.5], [-4.8, 4.5], [-5.4, 4.5]]) k.box(g, 1, 1, 1, C.woodLight, x, z === 4.5 && x === -5.4 ? 1 : 0, z);
    k.box(g, 1.3, 1.4, 1.6, C.orange, 3.4, 0.2, 4.6); k.box(g, 3.2, 2.0, 1.7, C.paper, 5.7, 0.2, 4.6);
    k.sign(g, 'CITY WORKS', 5, 0.8, 0, 3.5, 2.7, { bg: '#4a5563', fg: '#f2c94c' });
    return g;
  },

  animalfarm(k) {
    const g = new THREE.Group();
    // a big red barn, a silo and fenced paddocks
    k.box(g, 7, 4, 6, C.red, -3.5, 0, -3.5);
    k.prism(g, 7.6, 2.6, 6.4, C.paper, -3.5, 4, -3.5);
    k.box(g, 2.4, 2.8, 0.15, C.paper, -3.5, 0, -0.4); k.box(g, 2.0, 2.4, 0.16, C.redDark, -3.5, 0, -0.38);
    k.cyl(g, 1.4, 1.4, 6.5, C.steel, 2, 0, -5, 14); k.dome(g, 1.4, C.redDark, 2, 6.5, -5, 12);
    fence(k, g, 9, 6, C.paper);
    // cows, pigs, sheep, chickens
    const cow = (x, z, r) => { const a = new THREE.Group(); for (const [lx, lz] of [[-0.45, -0.2], [0.45, -0.2], [-0.45, 0.2], [0.45, 0.2]]) k.box(a, 0.16, 0.6, 0.16, C.paper, lx, 0, lz); k.box(a, 1.3, 0.65, 0.65, C.paper, 0, 0.6, 0); k.box(a, 0.4, 0.3, 0.66, C.ink, -0.2, 0.75, 0, { edges: false }); k.box(a, 0.4, 0.4, 0.45, C.ink, 0.8, 0.8, 0); a.position.set(x, 0, z); a.rotation.y = r; g.add(a); };
    cow(3.5, 1.5, 0.4); cow(5.6, 3.2, 2.2); cow(2.4, 4.2, -0.8);
    for (const [x, z] of [[-4.5, 3.2], [-3.2, 4.2]]) { k.box(g, 0.9, 0.55, 0.55, C.pink, x, 0.15, z); k.box(g, 0.3, 0.3, 0.35, C.pink, x + 0.55, 0.25, z); }
    for (const [x, z] of [[-6.2, 2.0], [-6.8, 3.6], [-5.6, 4.6]]) { k.ball(g, 0.45, C.paper, x, 0.55, z); k.box(g, 0.25, 0.25, 0.25, C.ink, x + 0.45, 0.5, z); }
    for (let i = 0; i < 4; i++) k.ball(g, 0.18, i % 2 ? C.paper : C.tan, 0.4 + i * 0.5, 0.2, 2.6 + (i % 2) * 0.4);
    k.box(g, 1.6, 0.5, 0.8, C.wood, 0.8, 0, 0.8); // feed trough
    k.sign(g, 'ANIMAL FARM', 4.4, 0.7, -3.5, 2.9, -0.3, { bg: '#b4232a', fg: '#fffdf7' });
    return g;
  },

  textile(k) {
    const g = new THREE.Group();
    // a long brick mill with rows of windows and a clock tower
    k.box(g, 12, 5.6, 6.5, 0xb45a3c, -0.5, 0, -2.2);
    k.box(g, 12.4, 0.5, 6.9, C.paper, -0.5, 5.6, -2.2);
    for (let i = 0; i < 6; i++) for (const y of [1, 3.3]) k.box(g, 1.1, 1.4, 0.12, C.glass, -5.5 + i * 2, y, 1.05);
    k.box(g, 2.6, 9.5, 2.6, 0xb45a3c, 6.4, 0, -2.6); k.prism(g, 3, 1.8, 3, C.slate, 6.4, 9.5, -2.6);
    k.cyl(g, 0.8, 0.8, 0.1, C.paper, 6.4, 7.4, -1.25, 16).rotation.x = Math.PI / 2;
    // bolts of cloth drying out front
    const cl = [C.red, C.blue, C.gold, C.purple, C.green, C.pink];
    for (let i = 0; i < 6; i++) { k.box(g, 0.06, 2.6, 0.06, C.ink, -5 + i * 1.6, 0, 3.4, { edges: false }); k.box(g, 1.3, 1.6, 0.05, cl[i], -4.2 + i * 1.6, 0.9, 3.4); }
    k.box(g, 9.8, 0.06, 0.06, C.ink, -1, 2.55, 3.4, { edges: false });
    k.sign(g, 'TEXTILE MILL', 4.6, 0.7, -0.5, 4.4, 1.15, { bg: '#7c2d12', fg: '#fde68a' });
    return g;
  },

  cargoport(k) {
    const g = new THREE.Group();
    // a quay with stacked containers, a gantry crane and a cargo ship
    k.box(g, 28, 0.6, 9, C.concrete, 0, 0, 0);
    const cc = [C.red, C.blue, C.orange, C.green, 0x0ea5a4, C.purple];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) for (let h = 0; h < (i + j) % 3 + 1; h++) k.box(g, 2.4, 1, 1.1, cc[(i + j + h) % 6], -12 + i * 2.6, 0.6 + h * 1, 1.8 + j * 1.3);
    // gantry crane
    for (const x of [-2, 2]) for (const z of [-3.6, 0.6]) k.box(g, 0.3, 8, 0.3, C.orange, x, 0.6, z);
    k.box(g, 4.6, 0.6, 9, C.orange, 0, 8.6, -2.5);
    k.box(g, 1.2, 1, 1.2, C.gold, 0, 7.6, -4.5);
    // the ship alongside
    const ship = new THREE.Group(); ship.position.set(1, 0, -7.2); g.add(ship);
    k.box(ship, 22, 1.8, 4, C.ink, 0, -0.6, 0); k.box(ship, 22.2, 0.3, 4.1, C.red, 0, -0.6, 0);
    for (let i = 0; i < 6; i++) k.box(ship, 2.6, 1.2, 3.2, cc[i], -7 + i * 2.8, 1.2, 0);
    k.box(ship, 3, 3.2, 3.4, C.paper, 9, 1.2, 0); k.box(ship, 3.1, 0.5, 3.5, C.glass, 9, 3.6, 0);
    k.sign(g, 'CARGO PORT', 4.4, 0.8, -9, 1.6, 4.6, { bg: '#1e3a5f', fg: '#fde68a' });
    return g;
  },

  theater(k) {
    const g = new THREE.Group();
    // an art-deco movie palace: tall facade, marquee, vertical sign
    k.box(g, 11, 6.5, 8, 0x7c2d12, 0, 0, -2.5);
    k.box(g, 11.4, 7.5, 1, C.gold, 0, 0, 1.6);
    for (let i = 0; i < 5; i++) k.box(g, 1.2, 4.2, 0.12, 0x9b2c2c, -4 + i * 2, 2.6, 2.15);
    k.box(g, 9, 1.4, 2.4, C.ink, 0, 2.2, 3.1); // the marquee
    k.box(g, 8.6, 0.9, 0.1, C.paper, 0, 2.45, 4.32, { emissive: 0xfde68a });
    for (let i = 0; i < 14; i++) k.ball(g, 0.12, 0xfde68a, -4.3 + i * 0.66, 3.65, 4.3, { edges: false, emissive: 0xfacc15 });
    k.box(g, 1.2, 6, 0.6, C.red, 4.6, 4.2, 2.4); // the vertical blade sign
    for (let i = 0; i < 6; i++) k.box(g, 0.7, 0.55, 0.65, C.gold, 4.6, 4.6 + i * 0.9, 2.42, { emissive: 0xb45309 });
    for (const x of [-2.6, 2.6]) k.box(g, 2.2, 1.9, 0.15, C.glass, x, 0, 2.15);
    k.box(g, 1.8, 0.03, 4, C.red, 0, 0, 4.4, { edges: false });
    k.sign(g, 'GRAND CINEMA', 5.2, 0.7, 0, 6.6, 2.2, { bg: '#7c2d12', fg: '#fde68a' });
    return g;
  },

  subway(k) {
    const g = new THREE.Group();
    // a glass-and-steel station entrance with stairs going down
    k.box(g, 5.6, 0.3, 4, C.concrete, 0, 0, 0);
    k.box(g, 3.2, 0.1, 2.6, C.ink, 0, 0.3, 0.2, { edges: false });
    for (let i = 0; i < 5; i++) k.box(g, 3.0, 0.08, 0.4, C.steel, 0, 0.28 - i * 0.02, -0.8 + i * 0.45, { edges: false });
    for (const x of [-1.8, 1.8]) { k.box(g, 0.12, 2.6, 2.8, C.glass, x, 0.3, 0.2); k.box(g, 0.2, 0.2, 2.9, C.green, x, 2.9, 0.2); }
    k.box(g, 3.8, 0.2, 3.2, C.green, 0, 2.9, 0.2);
    k.cyl(g, 0.12, 0.12, 3.4, C.steel, 2.6, 0, 1.8, 6); k.ball(g, 0.5, C.green, 2.6, 3.7, 1.8);
    k.sign(g, 'METRO', 2.6, 0.6, 0, 3.1, 1.85, { bg: '#16a34a', fg: '#fffdf7' });
    return g;
  },

  hospital(k) {
    const g = new THREE.Group();
    // a white tower with a red cross, an emergency bay and a rooftop helipad
    k.box(g, 12, 5, 7, C.paper, 0, 0, -2);
    k.box(g, 6, 9, 6, C.paper, -2, 5, -2.5);
    for (let i = 0; i < 5; i++) for (const y of [1, 3]) k.box(g, 1.4, 1.1, 0.12, C.glass, -4.8 + i * 2.4, y, 1.55);
    for (let i = 0; i < 2; i++) for (let y = 6; y < 13; y += 2) k.box(g, 1.4, 1.1, 0.12, C.glass, -3.4 + i * 2.8, y, 0.55);
    k.cyl(g, 2.2, 2.2, 0.15, C.ink, -2, 14, -2.5, 20); k.box(g, 1.6, 0.02, 0.3, C.paper, -2, 14.16, -2.5, { edges: false }); k.box(g, 0.3, 0.02, 1.6, C.paper, -2.6, 14.16, -2.5, { edges: false }); k.box(g, 0.3, 0.02, 1.6, C.paper, -1.4, 14.16, -2.5, { edges: false });
    k.box(g, 1.6, 0.5, 0.2, C.red, 3.2, 4.0, 1.6); k.box(g, 0.5, 1.6, 0.2, C.red, 3.2, 3.45, 1.6);
    k.box(g, 4.4, 0.25, 3, C.red, 4, 2.4, 2.8); for (const x of [2.2, 5.8]) k.box(g, 0.2, 2.4, 0.2, C.steel, x, 0, 4.1);
    k.box(g, 1.4, 1.4, 2.6, C.paper, 4, 0.2, 5.2); k.box(g, 1.42, 0.3, 2.62, C.red, 4, 0.9, 5.2, { edges: false }); // ambulance
    k.sign(g, 'HOSPITAL', 4, 0.7, -2, 5.6, 0.6, { bg: '#e5484d', fg: '#fffdf7' });
    return g;
  },

  university(k) {
    const g = new THREE.Group();
    // a columned main hall with a dome, two wings and a quad lawn
    k.box(g, 10, 5, 6, C.cream, 0, 0, -3);
    k.box(g, 11, 0.6, 1.6, C.paper, 0, 5, 0.4);
    k.prism(g, 11, 1.6, 1.6, C.paper, 0, 5.6, 0.4);
    for (let i = 0; i < 6; i++) k.cyl(g, 0.3, 0.3, 5, C.paper, -4.2 + i * 1.68, 0, 0.6, 10);
    k.cyl(g, 2.6, 2.8, 1.4, C.cream, 0, 5, -3, 20); k.dome(g, 2.6, 0x2f80ed, 0, 6.4, -3, 18);
    for (const x of [-8.6, 8.6]) { k.box(g, 5, 4, 8, 0xb45a3c, x, 0, -2.5); k.prism(g, 5.4, 1.4, 8.4, C.slate, x, 4, -2.5); for (let j = 0; j < 3; j++) k.box(g, 0.12, 1.1, 1, C.glass, x + (x < 0 ? 2.55 : -2.55), 1.4, -5 + j * 2.4); }
    k.box(g, 12, 0.05, 5, C.grass, 0, 0, 4.4, { edges: false });
    k.box(g, 1.4, 0.06, 5, C.concrete, 0, 0.02, 4.4, { edges: false });
    for (const x of [-4.5, 4.5]) roundTree(k, g, x, 4.6, 0.9);
    k.cyl(g, 0.08, 0.08, 5, C.steel, 5.6, 0, 2.6, 5); k.flag(g, 1.2, 0.7, C.blue, 6.2, 4.4, 2.6);
    k.sign(g, 'CITY UNIVERSITY', 5.6, 0.7, 0, 7.4, 1.25, { bg: '#1e3a5f', fg: '#fde68a' });
    return g;
  },

  // the college football stadium: a red-and-white bowl with a field, press box and light towers (opened from the University)
  cfootball(k) {
    const g = new THREE.Group();
    const sz = 0.62;
    const ring = (rOut, rIn, h, color, y) => {
      const s = new THREE.Shape(); s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const hole = new THREE.Path(); hole.absarc(0, 0, rIn, 0, Math.PI * 2, true); s.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 18 });
      geo.rotateX(-Math.PI / 2); geo.scale(1, 1, sz);
      return k.mesh(g, geo, color, 0, y, 0);
    };
    ring(7.4, 5.2, 1.8, 0x991b1b, 0);
    ring(7.4, 6.2, 1.2, C.paper, 1.8);
    const field = k.cyl(g, 5.2, 5.2, 0.14, 0x5cb85c, 0, 0, 0, 20); field.scale.z = sz;
    for (let i = 0; i < 5; i++) k.box(g, 1.4, 0.02, 4.4, i % 2 ? 0x6cc46c : 0x52a852, -2.8 + i * 1.4, 0.15, 0, { edges: false }).castShadow = false;
    for (const x of [-3.9, 3.9]) { k.cyl(g, 0.05, 0.05, 1.2, C.gold, x, 0.15, -0.5, 4); k.cyl(g, 0.05, 0.05, 1.2, C.gold, x, 0.15, 0.5, 4); k.box(g, 0.06, 0.06, 1.1, C.gold, x, 0.9, 0); }
    k.box(g, 4.2, 1.2, 1.0, C.ink, 0, 3.0, -4.4); k.box(g, 3.8, 0.4, 0.05, 0xfde68a, 0, 3.5, -3.88, { edges: false });
    for (const [x, z] of [[-6.6, -4.6], [6.6, -4.6], [-6.6, 4.6], [6.6, 4.6]]) { k.cyl(g, 0.12, 0.16, 6.5, C.steel, x, 0, z, 6); k.box(g, 1.2, 0.6, 0.3, C.paper, x, 6.5, z); }
    k.box(g, 4.6, 2.2, 1.2, 0x7f1d1d, 0, 0, 5.4);
    k.sign(g, 'CITY U FOOTBALL', 4.2, 0.7, 0, 2.4, 6.05, { bg: '#7f1d1d', fg: '#fde68a' });
    return g;
  },
  // the college basketball arena: an orange ribbed dome with a glass entrance
  cbasket(k) {
    const g = new THREE.Group();
    k.cyl(g, 5.2, 5.4, 2.4, 0xfed7aa, 0, 0, 0, 24);
    k.cyl(g, 5.25, 5.25, 0.5, 0xc2410c, 0, 2.4, 0, 24);
    const d = k.dome(g, 5.0, 0xea580c, 0, 2.9, 0, 20); d.scale.y = 0.5;
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.box(g, 0.18, 0.4, 0.18, C.paper, Math.cos(a) * 4.9, 2.9, Math.sin(a) * 4.9); }
    k.box(g, 3.6, 2.0, 1.4, C.glass, 0, 0, 5.2);
    k.box(g, 4.0, 0.3, 1.8, C.paper, 0, 2.0, 5.2);
    k.sign(g, 'CITY U ARENA', 3.6, 0.7, 0, 2.6, 6.15, { bg: '#c2410c', fg: '#fffdf7' });
    return g;
  },

  farm(k) {
    const g = new THREE.Group();
    fence(k, g, 29, 23, C.paper, 0.8, 1.6);
    // barn, silos, farmhouse
    k.box(g, 6, 4.4, 5, C.red, -8.5, 0, -6);
    k.prism(g, 6.6, 2.4, 5.6, C.redDark, -8.5, 4.4, -6);
    k.box(g, 2.0, 2.8, 0.15, C.paper, -8.5, 0, -3.45);
    k.cyl(g, 1.5, 1.5, 7.2, C.paper, -3.6, 0, -7.4, 10);
    k.dome(g, 1.5, C.redDark, -3.6, 7.2, -7.4, 10);
    k.cyl(g, 1.1, 1.1, 5.6, C.paper, -0.6, 0, -8.2, 10);
    k.dome(g, 1.1, C.redDark, -0.6, 5.6, -8.2, 10);
    k.box(g, 4.4, 2.6, 3.6, C.paper, -10, 0, 6);
    k.prism(g, 4.8, 1.5, 4.0, C.blue, -10, 2.6, 6);
    k.box(g, 0.8, 1.6, 0.12, C.wood, -10, 0, 7.85);
    // crop strips: corn, lettuce, tomatoes, peppers, beans, avocados
    const crops = [[C.gold, 'cone'], [C.leaf, 'ball'], [C.red, 'ball'], [C.orange, 'ball'], [C.greenDark, 'cone'], [C.gold, 'cone']];
    crops.forEach(([c, shape], i) => {
      const z = -9.6 + i * 3.2;
      k.box(g, 12.4, 0.3, 2.4, 0x9a6a3e, 6.6, 0, z, { edges: false }).castShadow = false;
      for (let x = 1.2; x <= 12; x += 1.5) {
        k.cyl(g, 0.08, 0.1, 0.5, C.leafDark, x, 0.3, z, 4, { edges: false });
        if (shape === 'cone') k.cone(g, 0.35, 0.9, c, x, 0.55, z, 5, { edges: false });
        else k.ball(g, 0.3, c, x, 0.8, z, { edges: false });
      }
    });
    // avocado orchard and pond
    for (const [x, z] of [[-5, 2], [-2, 2], [-5, 5], [-2, 5], [-5, 8], [-2, 8]]) roundTree(k, g, x, z, 1.0, C.leafDark);
    k.cyl(g, 2.2, 2.2, 0.1, 0x5bc0eb, -11.4, 0.05, 0, 12, { edges: false });
    // tractor in the field
    k.box(g, 1.4, 0.9, 1.0, C.green, 9.8, 0.4, 7.2);
    k.box(g, 0.7, 0.7, 0.9, C.glass, 9.5, 1.3, 7.2);
    for (const [x, r] of [[9.3, 0.5], [10.4, 0.32]]) for (const z of [6.55, 7.85]) {
      const w = new THREE.CylinderGeometry(r, r, 0.25, 8); w.rotateX(Math.PI / 2);
      k.mesh(g, w, C.ink, x, r, z);
    }
    k.sign(g, 'FARM', 2.6, 0.7, 0, 1.2, 11.6, { bg: '#7aae58', fg: '#fffdf7' });
    for (const x of [-1.4, 1.4]) k.box(g, 0.3, 1.9, 0.3, C.wood, x, 0, 11.6);
    return g;
  },
};

// Small decorative houses for neighborhoods.
export function buildHouse(k, rand) {
  const g = new THREE.Group();
  const walls = [C.paper, C.adobe, C.cream, 0xd6ecfa, 0xd8f3e4, 0xfde2e4];
  const roofs = [C.roofRed, C.blue, C.greenDark, C.orange, C.purple, C.terracotta];
  const w = 2.4 + rand() * 1.0, d = 2.4 + rand() * 0.9, h = 1.8 + rand() * 1.0;
  k.box(g, w, h, d, walls[Math.floor(rand() * walls.length)], 0, 0, 0);
  k.prism(g, w + 0.3, 1.0 + rand() * 0.4, d + 0.4, roofs[Math.floor(rand() * roofs.length)], 0, h, 0);
  k.box(g, 0.6, 1.1, 0.1, C.wood, 0, 0, d / 2 + 0.02);
  k.box(g, 0.5, 0.45, 0.1, C.glass, w / 4 + 0.2, h * 0.5, d / 2 + 0.02);
  return g;
}
