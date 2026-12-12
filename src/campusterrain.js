import * as THREE from 'three';
import { makeKit, C } from './kit.js';
import { bakeStatic } from './bake.js';
import { BOX, ROUTES, toWorld } from './campusmap.js';

// The University campus built from the game's low-poly pieces: coloured areas, sand paths, the Lawn and its tree
// rows, the giant pond, the road and gate, and a 3D model of every building on its footprint. Buildings you haven't
// bought are grey; dorm floors you haven't built are bare scaffolding.
// look = { built(id), floors(id), has(pondUpgrade), donors }
const W = toWorld;
const v2 = ([x, y]) => { const [wx, wz] = W(x, y); return new THREE.Vector2(wx, -wz); };
export const BLD_H = {
  welcome: 3.2, store: 1.8, parking: 0.3, transit: 1.6, rotunda: 4.6, library: 2.8, english: 3.6, math: 3.4, science: 3.4,
  engineering: 3.2, observatory: 3.6, business: 6.5, medical: 3, arts: 2.6, commons: 2.4, study: 2.4, health: 2, rec: 2,
  fresh: 5, upper: 6, football: 2.6, basketball: 3, aquatics: 2.6, pond: 0.4,
};
const BRICK = 0xb5523b, BRICK2 = 0xa1442f, SLATE = 0x4b5563, STONE = 0xf1ece2, COPPER = 0x5fb3a1, GLASS = 0x9fd8f5;
const DORM_FLOOR = 0.95;

const flat = (k, g, poly, color, y, depth, edges = false) => {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(v2)), { depth, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const m = k.mesh(g, geo, color, 0, y, 0, { edges }); m.castShadow = false; m.receiveShadow = true; return m;
};
// footprint of a building in world units: centre and size, pulled in a little from the map box
export function foot(id, pad = 0.35) {
  const [x0, y0, x1, y1] = BOX[id], [a, b] = W(x0, y0), [c, d] = W(x1, y1);
  return { x: (a + c) / 2, z: (b + d) / 2, w: c - a - pad * 2, d: d - b - pad * 2 };
}

export function buildCampus(look) {
  const g = new THREE.Group();
  const KK = { true: makeKit(false), false: makeKit(true) };
  const k = KK.true;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- ground ----------
  const lawn = k.box(g, 150, 0.3, 110, C.grass, 0, -0.3, 0, { edges: false }); lawn.castShadow = false;
  const zones = [
    [[60, 120], [520, 90], [560, 470], [90, 520], 0xc9cfe8],     // academic row
    [[70, 520], [560, 480], [600, 760], [80, 790], 0xecd3df],    // professional schools
    [[560, 70], [1020, 60], [1040, 640], [580, 660], 0xa9d77f],  // the Lawn
    [[1040, 60], [1540, 80], [1540, 470], [1060, 470], 0xeed2b0],// athletics
    [[1060, 470], [1540, 470], [1540, 800], [1060, 800], 0xdccfe6],// housing
    [[600, 660], [1060, 640], [1060, 820], [620, 830], 0xb6e2bf],// student life
    [[60, 800], [1540, 810], [1540, 960], [60, 960], 0xdedad5],  // front gate
  ];
  for (const z of zones) flat(k, g, z.slice(0, 4), z[4], 0, 0.04);
  // paths: sand ribbons along every route
  const seg = (a, b, wpx, col, y) => {
    const [ax, az] = W(...a), [bx, bz] = W(...b), dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    const m = k.S.box(g, wpx / 20, 0.03, l + wpx / 20, col, (ax + bx) / 2, y, (az + bz) / 2, { edges: false });
    m.rotation.y = Math.atan2(dx, dz); m.castShadow = false; m.receiveShadow = true;
  };
  for (const r of ROUTES) for (let i = 1; i < r.length; i++) seg(r[i - 1], r[i], 22, 0xd6c39b, 0.04);
  for (const r of ROUTES) for (let i = 1; i < r.length; i++) seg(r[i - 1], r[i], 15, 0xf3e6c8, 0.05);
  // the Lawn's terraces and its two rows of trees
  for (const [y0, y1] of [[250, 380], [400, 520], [540, 630]]) {
    const [a, b] = W(715, y0), [c, d] = W(885, y1);
    k.S.box(g, c - a, 0.12, d - b, 0x86c45a, (a + c) / 2, 0.04, (b + d) / 2, { edges: false });
  }
  const roundTree = (x, z, s = 1) => { k.S.cyl(g, 0.13 * s, 0.17 * s, 0.7 * s, C.trunk, x, 0, z, 6); k.S.ball(g, 0.75 * s, rnd() < 0.5 ? 0x2f8f46 : 0x3fa957, x, 1.15 * s, z); };
  for (let y = 270; y < 620; y += 42) { const [ax, az] = W(700, y), [bx, bz] = W(900, y); roundTree(ax, az, 0.9); roundTree(bx, bz, 0.9); }
  // scattered trees, kept off the buildings, paths and pond
  const busy = Object.values(BOX).map(([x0, y0, x1, y1]) => [x0 - 18, y0 - 18, x1 + 18, y1 + 18]);
  const nearPath = (x, y) => ROUTES.some(r => r.some((p, i) => {
    if (!i) return false; const a = r[i - 1], dx = p[0] - a[0], dy = p[1] - a[1], L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < 22;
  }));
  for (let i = 0; i < 260; i++) {
    const x = 70 + rnd() * 1460, y = 90 + rnd() * 850;
    if (busy.some(b => x > b[0] && x < b[2] && y > b[1] && y < b[3]) || nearPath(x, y)) continue;
    if (x > 690 && x < 910 && y > 240 && y < 640) continue;
    const [wx, wz] = W(x, y); rnd() < 0.35 ? k.S.tree(g, wx, wz, 0.55 + rnd() * 0.3) : roundTree(wx, wz, 0.7 + rnd() * 0.4);
  }
  // the road along the front, with the pavement and the gate
  { const [, rz] = W(0, 1015); k.S.box(g, 150, 0.06, 4, 0x374151, 0, 0, rz, { edges: false });
    for (let x = -70; x < 70; x += 3.5) k.S.box(g, 1.8, 0.02, 0.25, 0xf8fafc, x, 0.06, rz, { edges: false });
    const [, pz] = W(0, 969); k.S.box(g, 150, 0.1, 0.6, 0xd6d3d1, 0, 0, pz, { edges: false });
    const [gx, gz] = W(800, 958);
    for (const s of [-1, 1]) { k.S.box(g, 0.8, 2.4, 0.8, BRICK, gx + s * 1.8, 0, gz); k.S.box(g, 1, 0.25, 1, STONE, gx + s * 1.8, 2.4, gz); k.S.ball(g, 0.25, 0xfacc15, gx + s * 1.8, 2.85, gz); }
    k.S.box(g, 4.4, 0.35, 0.4, 0x1f2937, gx, 2.15, gz);
  }

  // ---------- the giant pond ----------
  { const pts = []; const [cx, cy] = [945, 525];
    for (let i = 0; i < 28; i++) { const t = i / 28 * Math.PI * 2, r = 1 + 0.08 * Math.sin(t * 3) + 0.05 * Math.cos(t * 5); pts.push([cx + Math.cos(t) * 98 * r, cy + Math.sin(t) * 84 * r]); }
    flat(k, g, pts.map(([x, y]) => [cx + (x - cx) * 1.07, cy + (y - cy) * 1.07]), 0xd9c9a3, 0.02, 0.1);
    flat(k, g, pts, 0x5ab8e6, 0.05, 0.1);
    const [px, pz] = W(cx, cy);
    if (look.has('bridge')) { const b = k.S.box(g, 5.6, 0.2, 0.9, C.wood, px + 0.6, 0.16, pz + 0.2); b.rotation.y = 0.32; }
    if (look.has('fountain')) { k.S.cyl(g, 0.7, 0.8, 0.25, STONE, px + 0.6, 0.1, pz - 1.2, 12); k.S.cyl(g, 0.12, 0.12, 0.9, 0xbae6fd, px + 0.6, 0.3, pz - 1.2, 6); k.S.ball(g, 0.35, 0xe0f2fe, px + 0.6, 1.25, pz - 1.2); }
    if (look.has('boats')) for (const [x, y, c] of [[900, 575, 0xf87171], [995, 585, 0xfacc15], [1005, 470, 0x34d399]]) { const [bx, bz] = W(x, y); k.S.box(g, 0.9, 0.25, 0.5, c, bx, 0.15, bz); k.S.box(g, 0.3, 0.3, 0.3, 0xffffff, bx, 0.4, bz); }
    if (look.has('ducks')) for (const [x, y] of [[880, 510], [888, 516], [1018, 520]]) { const [dx, dz] = W(x, y); k.S.ball(g, 0.18, 0xfef3c7, dx, 0.2, dz); k.S.ball(g, 0.1, 0x166534, dx + 0.12, 0.38, dz); }
  }

  // ---------- buildings ----------
  const cols = (kk, x0, x1, z, h, n, col = STONE, r = 0.16) => { for (let i = 0; i < n; i++) kk.S.cyl(g, r, r, h, col, x0 + (x1 - x0) * (n === 1 ? 0.5 : i / (n - 1)), 0, z, 8); };
  const windows = (kk, x, z, w, y0, rows, rowH, n, col = 0xfef3c7) => { for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) kk.S.box(g, w / n * 0.5, rowH * 0.45, 0.06, col, x - w / 2 + w / n * (i + 0.5), y0 + r * rowH + rowH * 0.25, z, { edges: false }); };
  const B = {
    welcome(kk, f) {
      kk.S.box(g, f.w, 2.2, f.d * 0.8, BRICK, f.x, 0, f.z - f.d * 0.1);
      kk.S.prism(g, f.w + 0.2, 0.9, f.d * 0.8 + 0.2, SLATE, f.x, 2.2, f.z - f.d * 0.1);
      windows(kk, f.x, f.z + f.d * 0.3 + 0.01, f.w * 0.9, 0.3, 2, 0.95, 8);
      kk.S.box(g, 3, 0.2, 1.2, STONE, f.x, 0, f.z + f.d * 0.38); cols(kk, f.x - 1.3, f.x + 1.3, f.z + f.d * 0.42, 1.9, 4);
      kk.S.prism(g, 1.2, 0.6, 3.2, STONE, f.x, 1.95, f.z + f.d * 0.38, {}).rotation.y = Math.PI / 2;
      kk.S.box(g, 1.2, 1.6, 1.2, STONE, f.x, 2.4, f.z - 0.4); kk.S.cyl(g, 0.38, 0.38, 0.06, 0xffffff, f.x, 3.2, f.z + 0.21, 12).rotation.x = Math.PI / 2;
      kk.S.cone(g, 0.95, 1.1, SLATE, f.x, 4, f.z - 0.4, 4);
      for (const s of [-1, 1]) { kk.S.cyl(g, 0.05, 0.05, 2.6, C.steel, f.x + s * f.w * 0.42, 0, f.z + f.d * 0.42, 5); kk.flag(g, 0.7, 0.45, s < 0 ? 0xb91c1c : 0x1e3a8a, f.x + s * f.w * 0.42 + 0.36, 2.35, f.z + f.d * 0.42); }
    },
    store(kk, f) {
      kk.S.box(g, f.w, 1.6, f.d * 0.8, 0xf4ead5, f.x, 0, f.z - f.d * 0.1); kk.S.box(g, f.w + 0.2, 0.15, f.d * 0.8 + 0.2, 0x7f1d1d, f.x, 1.6, f.z - f.d * 0.1);
      for (let i = 0; i < 6; i++) { const a = kk.S.box(g, f.w / 6, 0.08, 1.1, i % 2 ? 0xffffff : 0xb91c1c, f.x - f.w / 2 + f.w / 12 + i * f.w / 6, 1.15, f.z + f.d * 0.35); a.rotation.x = 0.35; }
      kk.S.box(g, f.w * 0.8, 0.8, 0.06, GLASS, f.x, 0.15, f.z + f.d * 0.3 + 0.01, { edges: false });
      kk.sign(g, 'CAMPUS STORE', f.w * 0.7, 0.4, f.x, 1.75, f.z + f.d * 0.3, { bg: '#7f1d1d', fg: '#fff' });
    },
    parking(kk, f) {
      kk.S.box(g, f.w, 0.06, f.d, 0x4b5563, f.x, 0.04, f.z, { edges: false });
      for (let i = 0; i < 12; i++) kk.S.box(g, 0.08, 0.02, f.d * 0.38, 0xf8fafc, f.x - f.w / 2 + 0.8 + i * (f.w - 1.6) / 11, 0.1, f.z - f.d * 0.25, { edges: false });
      const cc = [0xef4444, 0x3b82f6, 0xfacc15, 0xffffff, 0x10b981, 0x6b7280];
      for (let i = 0; i < 10; i++) if (rnd() < 0.7) { const x = f.x - f.w / 2 + 1.2 + i * (f.w - 2.4) / 9; kk.S.box(g, 0.8, 0.45, 1.5, cc[i % 6], x, 0.1, f.z - f.d * 0.25); kk.S.box(g, 0.7, 0.3, 0.8, 0x1f2937, x, 0.55, f.z - f.d * 0.25); }
    },
    transit(kk, f) {
      kk.S.box(g, f.w, 0.3, f.d * 0.5, 0xd6d3d1, f.x, 0, f.z - 0.4); kk.S.box(g, f.w * 0.9, 0.1, f.d * 0.5, 0x0f766e, f.x, 1.5, f.z - 0.4);
      cols(kk, f.x - f.w * 0.4, f.x + f.w * 0.4, f.z - 0.4, 1.2, 4, C.steel, 0.08);
      kk.S.box(g, f.w * 0.7, 1, 1.1, 0x14b8a6, f.x, 0.35, f.z + 1.1); kk.S.box(g, f.w * 0.65, 0.35, 1.12, GLASS, f.x, 0.85, f.z + 1.1, { edges: false });
    },
    rotunda(kk, f) {
      const r = Math.min(f.w, f.d) * 0.36, cz = f.z - 0.5;
      kk.S.cyl(g, r + 0.4, r + 0.6, 0.4, STONE, f.x, 0, cz, 20); kk.S.cyl(g, r, r, 2.4, 0xfbf7ef, f.x, 0.4, cz, 20);
      kk.S.cyl(g, r + 0.12, r + 0.12, 0.2, STONE, f.x, 2.8, cz, 20); kk.dome(g, r, 0xf5f0e6, f.x, 3, cz, 20); kk.S.cyl(g, 0.4, 0.45, 0.25, GLASS, f.x, 3 + r * 0.95, cz, 10);
      for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2; kk.S.box(g, 0.35, 0.7, 0.05, 0x334155, f.x + Math.sin(t) * (r + 0.01), 1.3, cz + Math.cos(t) * (r + 0.01), { edges: false }).rotation.y = t; }
      kk.S.box(g, 3.6, 0.3, 1.6, STONE, f.x, 0, cz + r + 0.6); cols(kk, f.x - 1.5, f.x + 1.5, cz + r + 1.1, 2.4, 6, 0xffffff, 0.15);
      kk.S.box(g, 3.6, 0.3, 1.6, STONE, f.x, 2.55, cz + r + 0.6); kk.S.prism(g, 1.6, 0.8, 3.8, STONE, f.x, 2.85, cz + r + 0.6).rotation.y = Math.PI / 2;
      for (let i = 0; i < 4; i++) kk.S.box(g, 3.6 + i * 0.3, 0.12, 0.4, STONE, f.x, 0, cz + r + 1.6 + i * 0.35);
    },
    library(kk, f) {
      kk.S.box(g, f.w, 0.3, f.d, STONE, f.x, 0, f.z); kk.S.box(g, f.w * 0.85, 2.2, f.d * 0.92, 0xf8f4ea, f.x - f.w * 0.05, 0.3, f.z);
      kk.S.box(g, f.w * 0.9, 0.3, f.d * 0.96, COPPER, f.x - f.w * 0.05, 2.5, f.z); kk.S.box(g, f.w * 0.35, 0.35, f.d * 0.6, GLASS, f.x - f.w * 0.05, 2.8, f.z);
      for (let i = 0; i < 7; i++) kk.S.cyl(g, 0.13, 0.13, 2.2, 0xffffff, f.x + f.w * 0.42, 0.3, f.z - f.d * 0.42 + i * f.d * 0.84 / 6, 8);
    },
    english(kk, f) {
      const t = f.d * 0.35;
      kk.S.box(g, f.w, 2.3, t, BRICK, f.x, 0, f.z - f.d / 2 + t / 2); kk.S.prism(g, f.w + 0.2, 0.9, t + 0.3, SLATE, f.x, 2.3, f.z - f.d / 2 + t / 2);
      for (const s of [-1, 1]) { kk.S.box(g, t, 2.3, f.d - t, BRICK2, f.x + s * (f.w / 2 - t / 2), 0, f.z + t / 2); const p = kk.S.prism(g, f.d - t + 0.2, 0.9, t + 0.3, SLATE, f.x + s * (f.w / 2 - t / 2), 2.3, f.z + t / 2); p.rotation.y = Math.PI / 2; }
      windows(kk, f.x, f.z - f.d / 2 + t + 0.01, f.w - t * 2.2, 0.3, 2, 1, 6);
      kk.S.box(g, 1, 1.8, 1, 0xffffff, f.x, 2.3, f.z - f.d / 2 + t / 2); kk.S.box(g, 1.1, 0.12, 1.1, 0xe5e7eb, f.x, 4.1, f.z - f.d / 2 + t / 2); kk.S.cone(g, 0.6, 1.2, 0xffffff, f.x, 4.2, f.z - f.d / 2 + t / 2, 4);
    },
    math(kk, f) {
      kk.S.box(g, f.w, 3, f.d, 0xf3f4f6, f.x, 0, f.z); windows(kk, f.x, f.z + f.d / 2 + 0.01, f.w * 0.92, 0.2, 3, 0.9, 6, 0x93c5fd);
      kk.S.cone(g, Math.min(f.w, f.d) * 0.38, 1.4, GLASS, f.x, 3, f.z, 4).rotation.y = Math.PI / 4;
      kk.S.box(g, f.w + 0.1, 0.12, f.d + 0.1, 0x9ca3af, f.x, 3, f.z);
    },
    science(kk, f) {
      kk.S.box(g, f.w, 2.6, f.d, 0xdbe4ee, f.x, 0, f.z); windows(kk, f.x, f.z + f.d / 2 + 0.01, f.w * 0.92, 0.2, 2, 1.1, 7, 0x7dd3fc);
      kk.S.box(g, f.w * 0.4, 0.9, f.d * 0.6, GLASS, f.x - f.w * 0.22, 2.6, f.z, { edges: true }); kk.S.prism(g, f.w * 0.4, 0.4, f.d * 0.6, GLASS, f.x - f.w * 0.22, 3.5, f.z);
      for (let i = 0; i < 3; i++) { const p = kk.S.box(g, 1, 0.06, 0.7, 0x1e3a8a, f.x + f.w * 0.15 + i * 1.1, 2.75, f.z + 0.6); p.rotation.x = -0.4; }
      for (let i = 0; i < 2; i++) kk.S.cyl(g, 0.18, 0.18, 0.9, C.steel, f.x + f.w * 0.3 + i * 0.6, 2.6, f.z - f.d * 0.3, 8);
    },
    engineering(kk, f) {
      kk.S.box(g, f.w, 2.2, f.d, 0x9aa5b1, f.x, 0, f.z);
      for (let i = 0; i < 12; i++) kk.S.box(g, 0.06, 2.1, 0.06, 0x6b7280, f.x - f.w / 2 + 0.3 + i * (f.w - 0.6) / 11, 0.05, f.z + f.d / 2 + 0.03, { edges: false });
      for (let i = 0; i < 4; i++) { const p = kk.S.prism(g, f.d, 0.8, f.w / 4, i % 2 ? GLASS : 0x64748b, f.x - f.w / 2 + f.w / 8 + i * f.w / 4, 2.2, f.z); p.rotation.y = Math.PI / 2; }
      kk.S.box(g, 2, 1.5, 0.08, 0x475569, f.x - f.w * 0.25, 0, f.z + f.d / 2 + 0.05);
      const gear = kk.S.cyl(g, 0.7, 0.7, 0.2, 0xf97316, f.x + f.w * 0.25, 1.2, f.z + f.d / 2 + 0.15, 12); gear.rotation.x = Math.PI / 2;
      kk.S.cyl(g, 0.06, 0.08, 3, 0xe5e7eb, f.x + f.w * 0.42, 2.2, f.z - f.d * 0.3, 6);
      for (let i = 0; i < 3; i++) { const b = kk.S.box(g, 0.12, 1.1, 0.04, 0xffffff, f.x + f.w * 0.42, 5.2, f.z - f.d * 0.3 + 0.1); b.rotation.z = i * 2.09; b.geometry.translate(0, 0.45, 0); }
    },
    observatory(kk, f) {
      kk.S.cone(g, Math.max(f.w, f.d) * 0.6, 0.9, 0x7fb069, f.x, 0, f.z, 10);
      kk.S.cyl(g, 1.1, 1.2, 1.6, 0xf5f5f4, f.x, 0.8, f.z, 14); kk.dome(g, 1.15, 0xcbd5e1, f.x, 2.4, f.z, 14);
      kk.S.box(g, 0.35, 1.1, 0.1, 0x1e293b, f.x, 2.6, f.z + 1.0, { edges: false });
      const t = kk.S.cyl(g, 0.15, 0.2, 1.4, 0x334155, f.x, 3.1, f.z + 0.7, 8); t.rotation.x = 0.8;
    },
    business(kk, f) {
      kk.S.box(g, f.w, 1.2, f.d, 0xd1d5db, f.x, 0, f.z);
      kk.S.box(g, f.w * 0.5, 5.2, f.d * 0.55, 0x3b82f6, f.x, 1.2, f.z - f.d * 0.1); windows(kk, f.x, f.z - f.d * 0.1 + f.d * 0.275 + 0.01, f.w * 0.48, 1.3, 6, 0.85, 4, 0xbfdbfe);
      kk.S.box(g, f.w * 0.52, 0.2, f.d * 0.57, 0x1e3a8a, f.x, 6.4, f.z - f.d * 0.1);
      kk.S.box(g, f.w * 0.9, 0.25, 0.06, 0x111827, f.x, 0.8, f.z + f.d / 2 + 0.02, { edges: false }); kk.S.box(g, f.w * 0.6, 0.08, 0.07, 0x22c55e, f.x - 0.4, 0.88, f.z + f.d / 2 + 0.03, { edges: false });
    },
    medical(kk, f) {
      const t = f.w * 0.28;
      for (const s of [-1, 1]) kk.S.box(g, t, 2.8, f.d, 0xf8fafc, f.x + s * (f.w / 2 - t / 2), 0, f.z);
      kk.S.box(g, f.w - t * 2 + 0.1, 2.2, f.d * 0.45, 0xeef2f7, f.x, 0, f.z);
      kk.S.box(g, 1.6, 0.1, 0.45, 0xdc2626, f.x - f.w / 2 + t / 2, 2.82, f.z); kk.S.box(g, 0.45, 0.1, 1.6, 0xdc2626, f.x - f.w / 2 + t / 2, 2.82, f.z);
      kk.S.cyl(g, 1.05, 1.05, 0.08, 0x374151, f.x + f.w / 2 - t / 2, 2.8, f.z, 16); kk.S.box(g, 0.9, 0.02, 0.15, 0xffffff, f.x + f.w / 2 - t / 2, 2.9, f.z, { edges: false });
      windows(kk, f.x, f.z + f.d / 2 + 0.01, f.w * 0.95, 0.2, 2, 1.2, 8, 0xbae6fd);
    },
    arts(kk, f) {
      kk.S.box(g, f.w, 1.9, f.d, 0xf9a8d4, f.x, 0, f.z);
      for (let i = 0; i < 4; i++) { const c = kk.S.cyl(g, f.w / 8, f.w / 8, f.d + 0.1, 0xec4899, f.x - f.w / 2 + f.w / 8 + i * f.w / 4, 1.9, f.z, 10); c.rotation.x = Math.PI / 2; c.scale.set(1, 1, 0.55); }
      for (let i = 0; i < 14; i++) kk.S.box(g, f.w / 15, 0.5, 0.06, i % 2 ? 0x111827 : 0xffffff, f.x - f.w / 2 + f.w / 28 + i * f.w / 14 + 0.03, 0.2, f.z + f.d / 2 + 0.02, { edges: false });
      kk.S.box(g, 1.3, 1.2, 0.08, 0x7e22ce, f.x, 0.7, f.z + f.d / 2 + 0.03);
    },
    commons(kk, f) {
      kk.S.box(g, f.w * 0.7, 1.9, f.d * 0.75, BRICK, f.x - f.w * 0.15, 0, f.z - f.d * 0.12); kk.S.prism(g, f.w * 0.7 + 0.2, 0.8, f.d * 0.75 + 0.2, C.roofRed, f.x - f.w * 0.15, 1.9, f.z - f.d * 0.12);
      kk.S.box(g, f.w * 0.62, 1.2, 0.06, GLASS, f.x - f.w * 0.15, 0.3, f.z - f.d * 0.12 + f.d * 0.375 + 0.01, { edges: false });
      for (const [dx, dz, c] of [[0.25, 0.3, 0xef4444], [0.4, 0.05, 0xfacc15], [0.4, 0.35, 0x3b82f6], [0.1, 0.42, 0x10b981]]) {
        const x = f.x + f.w * dx - f.w * 0.05, z = f.z + f.d * dz - f.d * 0.1;
        kk.S.cyl(g, 0.04, 0.04, 1.1, 0x6b7280, x, 0, z, 5); kk.S.cone(g, 0.65, 0.35, c, x, 1.05, z, 8); kk.S.cyl(g, 0.35, 0.35, 0.05, 0xffffff, x, 0.6, z, 8);
      }
    },
    study(kk, f) {
      kk.S.box(g, f.w * 0.8, 1.4, f.d * 0.7, BRICK2, f.x, 0, f.z - 0.2); kk.S.prism(g, f.w * 0.8 + 0.2, 1.2, f.d * 0.7 + 0.2, SLATE, f.x, 1.4, f.z - 0.2);
      kk.S.box(g, 0.35, 1.2, 0.35, BRICK, f.x + f.w * 0.25, 1.6, f.z - 0.6);
      for (const s of [-1, 1]) kk.S.box(g, 0.9, 0.3, 0.3, C.wood, f.x + s * 1.4, 0, f.z + f.d * 0.42);
    },
    health(kk, f) {
      kk.S.box(g, f.w * 0.85, 1.6, f.d * 0.8, 0xffffff, f.x - f.w * 0.05, 0, f.z); kk.S.box(g, f.w * 0.9, 0.12, f.d * 0.85, 0x0d9488, f.x - f.w * 0.05, 1.6, f.z);
      kk.S.box(g, 0.9, 0.25, 0.07, 0x16a34a, f.x - f.w * 0.05, 1.1, f.z + f.d * 0.4 + 0.02, { edges: false }); kk.S.box(g, 0.25, 0.9, 0.07, 0x16a34a, f.x - f.w * 0.05, 0.78, f.z + f.d * 0.4 + 0.02, { edges: false });
      kk.S.box(g, 0.8, 0.7, 1.4, 0xffffff, f.x + f.w * 0.42, 0, f.z + 0.3); kk.S.box(g, 0.82, 0.12, 1.42, 0xdc2626, f.x + f.w * 0.42, 0.35, f.z + 0.3, { edges: false });
    },
    rec(kk, f) {
      kk.S.box(g, f.w, 1.7, f.d * 0.85, 0xe5e7eb, f.x, 0, f.z - 0.1); kk.S.box(g, f.w + 0.1, 0.15, f.d * 0.85 + 0.1, 0x4ade80, f.x, 1.7, f.z - 0.1);
      for (let i = 0; i < 3; i++) kk.dome(g, 0.45, GLASS, f.x - f.w * 0.3 + i * f.w * 0.3, 1.85, f.z - 0.1, 10);
      kk.S.box(g, f.w * 0.5, 0.9, 0.06, GLASS, f.x, 0.2, f.z + f.d * 0.32, { edges: false });
    },
    football(kk, f) {
      kk.S.box(g, f.w, 0.15, f.d, 0x9ca3af, f.x, 0, f.z, { edges: false });
      kk.S.box(g, f.w * 0.62, 0.05, f.d * 0.5, 0x3f9b4a, f.x, 0.15, f.z, { edges: false });
      for (let i = 1; i < 10; i++) kk.S.box(g, 0.05, 0.02, f.d * 0.5, 0xffffff, f.x - f.w * 0.31 + i * f.w * 0.62 / 10, 0.2, f.z, { edges: false });
      for (const s of [-1, 1]) { kk.S.box(g, f.w * 0.06, 0.05, f.d * 0.5, 0xb91c1c, f.x + s * f.w * 0.28, 0.2, f.z, { edges: false }); kk.S.cyl(g, 0.05, 0.05, 1.4, 0xfacc15, f.x + s * f.w * 0.3, 0.2, f.z, 5); kk.S.box(g, 0.06, 0.06, 1.4, 0xfacc15, f.x + s * f.w * 0.3, 1.1, f.z); }
      const stand = (w, d, x, z, ry) => { for (let t = 0; t < 3; t++) { const m = kk.S.box(g, w, 0.6 + t * 0.6, d / 3, t % 2 ? 0x991b1b : 0xb91c1c, 0, 0, 0); m.position.set(x + Math.sin(ry) * (t - 1) * d / 3, (0.6 + t * 0.6) / 2, z + Math.cos(ry) * (t - 1) * d / 3); m.rotation.y = ry; } };
      stand(f.w * 0.7, f.d * 0.22, f.x, f.z - f.d * 0.37, Math.PI); stand(f.w * 0.7, f.d * 0.22, f.x, f.z + f.d * 0.37, 0);
      stand(f.d * 0.48, f.w * 0.14, f.x - f.w * 0.42, f.z, -Math.PI / 2); stand(f.d * 0.48, f.w * 0.14, f.x + f.w * 0.42, f.z, Math.PI / 2);
      kk.S.box(g, f.w * 0.3, 0.8, 0.7, look.donors ? 0xf59e0b : 0x374151, f.x, 1.9, f.z - f.d * 0.46);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { kk.S.cyl(g, 0.08, 0.1, 3.4, C.steel, f.x + sx * f.w * 0.48, 0, f.z + sz * f.d * 0.46, 5); kk.S.box(g, 0.9, 0.5, 0.15, 0xfef9c3, f.x + sx * f.w * 0.48, 3.4, f.z + sz * f.d * 0.46); }
      kk.S.box(g, 2.4, 1.1, 0.2, 0x111827, f.x - f.w * 0.42, 2, f.z - f.d * 0.42);
    },
    basketball(kk, f) {
      kk.S.cyl(g, Math.min(f.w, f.d) * 0.47, Math.min(f.w, f.d) * 0.5, 1.2, 0xfdba74, f.x, 0, f.z, 18);
      const d = kk.dome(g, Math.min(f.w, f.d) * 0.47, 0xf97316, f.x, 1.2, f.z, 18); d.scale.y = 0.45;
      for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI, r = kk.S.box(g, Math.min(f.w, f.d) * 0.95, 0.08, 0.08, 0xc2410c, f.x, 1.25, f.z); r.rotation.y = t; }
      kk.S.box(g, 2.4, 1, 0.8, GLASS, f.x, 0, f.z + Math.min(f.w, f.d) * 0.48);
    },
    aquatics(kk, f) {
      kk.S.box(g, f.w, 1.2, f.d, 0xe0f2fe, f.x, 0, f.z);
      const v = kk.S.cyl(g, f.d * 0.48, f.d * 0.48, f.w * 0.98, GLASS, f.x, 1.2 - f.d * 0.48 * 0.4, f.z, 14); v.rotation.z = Math.PI / 2; v.position.y = 1.2; v.scale.set(0.55, 1, 1);
      kk.S.box(g, 0.5, 2.6, 0.5, 0xffffff, f.x + f.w * 0.42, 0, f.z + f.d * 0.38); kk.S.box(g, 1.2, 0.08, 0.3, 0x0284c7, f.x + f.w * 0.42 - 0.5, 2.5, f.z + f.d * 0.38);
      kk.S.box(g, f.w * 0.6, 0.6, 0.06, 0x0ea5e9, f.x - f.w * 0.1, 0.3, f.z + f.d / 2 + 0.01, { edges: false });
    },
  };
  const dorm = (id, f, n, built) => {
    const ok = KK.true, no = KK.false, col = id === 'fresh' ? 0xc084fc : 0x9f7aea;
    ok.S.box(g, f.w + 0.4, 0.2, f.d + 0.4, STONE, f.x, 0, f.z);
    for (let i = 0; i < n; i++) {
      const y = 0.2 + i * DORM_FLOOR;
      if (i < built) {
        ok.S.box(g, f.w, DORM_FLOOR, f.d, i % 2 ? col : 0xb794f4, f.x, y, f.z);
        windows(ok, f.x, f.z + f.d / 2 + 0.01, f.w * 0.9, y, 1, DORM_FLOOR, 7, 0xfde68a);
        for (let b = 0; b < 3; b++) ok.S.box(g, 0.8, 0.08, 0.35, 0xffffff, f.x - f.w * 0.3 + b * f.w * 0.3, y + 0.05, f.z + f.d / 2 + 0.17);
      } else {
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) no.S.box(g, 0.1, DORM_FLOOR, 0.1, 0x9ca3af, f.x + sx * f.w / 2, y, f.z + sz * f.d / 2, { edges: false });
        no.S.box(g, f.w, 0.06, f.d, 0xd1d5db, f.x, y, f.z, { edges: false });
      }
    }
    const top = 0.2 + Math.max(1, built) * DORM_FLOOR;
    if (built) { ok.S.box(g, f.w + 0.1, 0.12, f.d + 0.1, 0xddd6fe, f.x, top, f.z); ok.S.cyl(g, 0.45, 0.45, 0.8, C.wood, f.x + f.w * 0.3, top + 0.5, f.z - f.d * 0.2, 10); for (const s of [-1, 1]) ok.S.cyl(g, 0.04, 0.04, 0.5, C.steel, f.x + f.w * 0.3 + s * 0.3, top, f.z - f.d * 0.2, 4); }
  };

  for (const id of Object.keys(BOX)) {
    if (id === 'pond') continue;
    const f = foot(id);
    if (id === 'fresh' || id === 'upper') { dorm(id, f, id === 'fresh' ? 4 : 5, look.floors(id)); continue; }
    const built = id === 'transit' ? look.built(id) : look.built(id);
    if (id === 'transit' && !built) continue;
    B[id]?.(KK[!!built], f);
  }
  bakeStatic(g);
  return g;
}
