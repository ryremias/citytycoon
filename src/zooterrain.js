import * as THREE from 'three';
import { makeKit, C } from './kit.js';
import { bakeStatic } from './bake.js';
import { SEC, EX, cells, pens, blob, inPoly, clipTo, toWorld } from './zoomap.js';

// The Zoo's grounds built from the game's low-poly pieces: sand paths, a raised plot for every exhibit in its
// habitat's colour, fences round the exhibits you own, ponds and rivers, and each habitat's trees and rocks.
// Habitats you haven't opened are grey. look = { owned(id), open(sec), train }.
const W = toWorld;
const v2 = ([x, y]) => { const [wx, wz] = W(x, y); return new THREE.Vector2(wx, -wz); };
// pull a convex polygon in by d map pixels on every side
function inset(poly, d) {
  const n = poly.length, lines = [];
  let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l * s, ny = dx / l * s; // inward normal
    lines.push([[a[0] + nx * d, a[1] + ny * d], [dx, dy], l]);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const [p, r] = lines[(i - 1 + n) % n], [q, t] = lines[i];
    const den = r[0] * t[1] - r[1] * t[0];
    if (Math.abs(den) < 1e-6) { out.push(q); continue; }
    const u = ((q[0] - p[0]) * t[1] - (q[1] - p[1]) * t[0]) / den;
    out.push([p[0] + r[0] * u, p[1] + r[1] * u]);
  }
  return out.filter(p => Number.isFinite(p[0]));
}
const slab = (k, g, poly, color, y, depth, edges = true) => {
  if (poly.length < 3) return null;
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(v2)), { depth, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const m = k.mesh(g, geo, color, 0, y, 0, { edges }); m.castShadow = false;
  return m;
};

export function buildZooTerrain(look) {
  const g = new THREE.Group();
  const K = { true: makeKit(false), false: makeKit(true) }; // K[open]
  const k = K.true;
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // the lawn round the zoo and the zoo's sandy ground (the paths are what shows between the plots)
  const lawn = k.box(g, 140, 0.3, 100, C.grass, 0, -0.6, 2, { edges: false }); lawn.castShadow = false;
  const rimBlob = blob.map(p => [800 + (p[0] - 800) * 1.02, 520 + (p[1] - 520) * 1.02]);
  slab(k, g, rimBlob, 0x8a6a45, -0.3, 0.22);
  slab(k, g, blob, 0xf1e2c2, -0.15, 0.15, false);
  // a hedge all the way round
  for (let i = 0; i < rimBlob.length; i++) {
    const a = rimBlob[i], b = rimBlob[(i + 1) % rimBlob.length];
    for (let t = 0; t < 1; t += 0.34) { const [x, z] = W(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (z > 21.5 && Math.abs(x) < 4.5) continue; k.S.ball(g, 0.55, C.leafDark, x, 0.25, z); }
  }
  // the plots
  EX.forEach((e, i) => {
    const s = SEC[e.sec], open = look.open(e.sec) || e.sec === 'plaza', kk = K[open];
    const poly = inset(clipTo(cells[i], blob), e.sec === 'plaza' ? 7 : 11);
    const col = parseInt(s.col[i % s.col.length].slice(1), 16);
    slab(kk, g, poly, e.sec === 'plaza' ? 0xe7d6b8 : col, 0, e.sec === 'plaza' ? 0.02 : 0.14);
    if (e.sec === 'plaza') return;
    const own = look.owned(e.id);
    // a fence round exhibits you own; for-sale plots get four corner stakes
    const fence = inset(poly, 6);
    for (let j = 0; j < fence.length; j++) {
      const a = fence[j], b = fence[(j + 1) % fence.length], [ax, az] = W(...a), [bx, bz] = W(...b), len = Math.hypot(bx - ax, bz - az);
      if (own) {
        const r = kk.S.box(g, 0.08, 0.08, len, C.wood, (ax + bx) / 2, 0.55, (az + bz) / 2, { edges: false }); r.rotation.y = Math.atan2(bx - ax, bz - az);
        const r2 = kk.S.box(g, 0.08, 0.08, len, C.wood, (ax + bx) / 2, 0.3, (az + bz) / 2, { edges: false }); r2.rotation.y = r.rotation.y;
        for (let t = 0; t < len; t += 1.4) kk.S.box(g, 0.12, 0.7, 0.12, C.woodLight, ax + (bx - ax) * t / len, 0.14, az + (bz - az) * t / len, { edges: false });
      } else kk.S.box(g, 0.14, 0.5, 0.14, open ? 0xd97706 : 0x9ca3af, ax, 0.14, az, { edges: false });
    }
    // water for the pool and pond exhibits, a house for the insects
    const [cx, cz] = W(e.x, e.y);
    if (e.kind === 'pond' || e.kind === 'pool') {
      const w = kk.cyl(g, 1, 1, 0.06, e.kind === 'pool' ? 0x7dd3fc : 0x60a5fa, cx + 1.2, 0.14, cz - 0.8, 16, { edges: false }); w.scale.set(1.8, 1, 1.2); w.castShadow = false;
      if (e.sec === 'polar') kk.S.box(g, 1.4, 0.3, 1.0, C.white, cx - 1.6, 0.14, cz + 0.6);
    }
    if (e.kind === 'house') {
      kk.S.box(g, 3.0, 1.6, 2.2, 0xd6c7a8, cx, 0.14, cz - 0.6);
      kk.S.prism(g, 3.3, 0.9, 2.5, 0x7c2d12, cx, 1.74, cz - 0.6);
      kk.S.box(g, 0.8, 1.0, 0.06, C.ink, cx, 0.14, cz + 0.52, { edges: false });
    }
  });
  // rivers and ponds between the plots
  const water = new THREE.MeshLambertMaterial({ color: 0x4f9fe0 }), shallow = new THREE.MeshLambertMaterial({ color: 0x8fd0f2 });
  const river = (pts, w) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => { const [wx, wz] = W(x, y); return new THREE.Vector3(wx, 0, wz); }));
    for (const [m, ww, y] of [[water, w, 0.16], [shallow, w * 0.45, 0.17]]) {
      const pos = [], idx = [], n = 60;
      for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), l = Math.hypot(t.x, t.z) || 1, nx = -t.z / l, nz = t.x / l;
        pos.push(p.x + nx * ww / 2, y, p.z + nz * ww / 2, p.x - nx * ww / 2, y, p.z - nz * ww / 2); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, m); mesh.material.side = THREE.DoubleSide; g.add(mesh);
    }
  };
  river([[760, 60], [735, 160], [745, 250], [650, 300], [580, 400], [540, 500]], 1.2);
  river([[1350, 120], [1345, 240], [1410, 330], [1440, 470]], 0.8);
  for (const [x, y, rx, ry] of [[540, 520, 70, 42], [300, 610, 60, 30], [1090, 250, 58, 34], [1440, 490, 46, 28]]) {
    const [wx, wz] = W(x, y);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 18), water); p.scale.set(rx / 20, 1, ry / 20); p.position.set(wx, 0.16, wz); g.add(p);
    const q = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 18), shallow); q.scale.set(rx / 26, 1, ry / 30); q.position.set(wx, 0.18, wz - 0.1); g.add(q);
  }
  // scenery: each habitat's own trees and rocks, scattered round its exhibits
  const acacia = (kk, x, z, s) => { kk.S.cyl(g, 0.1 * s, 0.14 * s, 1.4 * s, C.trunk, x, 0.14, z, 5); const c = kk.S.cyl(g, 1.2 * s, 1.0 * s, 0.35 * s, 0x6a9a34, x, 0.14 + 1.4 * s, z, 8); };
  const jungle = (kk, x, z, s) => { kk.S.cyl(g, 0.12 * s, 0.16 * s, 1.2 * s, C.trunk, x, 0.14, z, 5); for (const [dx, dy, dz, r, c] of [[-0.4, 1.3, 0, 0.7, 0x166534], [0.4, 1.4, 0.2, 0.75, 0x15803d], [0, 1.9, -0.1, 0.8, 0x16a34a]]) kk.S.ball(g, r * s, c, x + dx * s, 0.14 + dy * s, z + dz * s); };
  const pine = (kk, x, z, s, snow) => { kk.S.cyl(g, 0.1 * s, 0.12 * s, 0.5 * s, C.trunk, x, 0.14, z, 5); kk.S.cone(g, 0.8 * s, 1.6 * s, 0x1f5f3a, x, 0.5 * s, z, 7); kk.S.cone(g, 0.55 * s, 1.2 * s, snow ? C.white : 0x2a7a4a, x, 1.3 * s, z, 7); };
  const peak = (kk, x, z, s, c = 0x8a9a8f) => { kk.S.cone(g, 2.2 * s, 3.2 * s, c, x, 0.14, z, 6); kk.S.cone(g, 0.85 * s, 1.25 * s, C.white, x, 0.14 + 1.95 * s, z, 6); };
  const rock = (kk, x, z, s, c) => { const r = kk.S.ball(g, 0.5 * s, c, x, 0.3 * s, z); r.scale.set(1.3, 0.75, 1); };
  const gum = (kk, x, z, s) => { kk.S.cyl(g, 0.09 * s, 0.13 * s, 1.5 * s, 0xe7e0d3, x, 0.14, z, 5); kk.S.ball(g, 0.55 * s, 0x7a9a63, x - 0.3 * s, 1.7 * s, z); kk.S.ball(g, 0.5 * s, 0x6f8f58, x + 0.35 * s, 1.55 * s, z + 0.1); };
  const berg = (kk, x, z, s) => { const b = kk.S.ball(g, 0.7 * s, 0xf8fdff, x, 0.4 * s, z); b.scale.set(1.3, 0.8, 1); };
  const cactus = (kk, x, z, s) => { kk.S.cyl(g, 0.16 * s, 0.18 * s, 1.3 * s, 0x4d8a3a, x, 0.14, z, 6); kk.S.cyl(g, 0.1 * s, 0.1 * s, 0.5 * s, 0x4d8a3a, x + 0.25 * s, 0.6 * s, z, 6); kk.S.cyl(g, 0.1 * s, 0.1 * s, 0.4 * s, 0x4d8a3a, x - 0.25 * s, 0.8 * s, z, 6); };
  const dune = (kk, x, z, s) => { const d = kk.S.ball(g, 0.9 * s, 0xe3b86a, x, 0.05, z); d.scale.set(1.8, 0.4, 1); };
  const grass = (kk, x, z, s) => { for (const dx of [-0.15, 0, 0.15]) kk.S.cone(g, 0.06 * s, 0.45 * s, 0xa16207, x + dx * s, 0.14, z, 4); };
  const flowers = (kk, x, z, s) => { kk.S.cyl(g, 0.7 * s, 0.75 * s, 0.25, 0x86b85a, x, 0.02, z, 10); for (let n = 0; n < 5; n++) kk.S.ball(g, 0.12, [0xf43f5e, 0xfacc15, 0xa855f7, 0xffffff][n % 4], x - 0.4 * s + n * 0.2 * s, 0.32, z + (n % 2 ? 0.15 : -0.15)); };
  const SCEN = {
    savanna: [acacia, acacia, acacia, grass], rain: [jungle, jungle, jungle, jungle], polar: [berg, (kk, x, z, s) => pine(kk, x, z, s * 0.8, true), berg],
    mountain: [pine, pine, (kk, x, z, s) => rock(kk, x, z, s, 0x8a9a8f), pine], outback: [gum, (kk, x, z, s) => rock(kk, x, z, s * 1.1, 0xa4462a), gum],
    desert: [cactus, dune, (kk, x, z, s) => rock(kk, x, z, s, 0xc08a4a), cactus], plaza: [(kk, x, z, s) => kk.S.tree(g, x, z, 0.7 * s, 0.02), flowers],
  };
  const shrinkTo = (poly, c, f) => poly.map(p => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f]);
  EX.forEach((e, i) => {
    const kk = K[look.open(e.sec) || e.sec === 'plaza'], poly = shrinkTo(inset(clipTo(cells[i], blob), 18), [e.x, e.y], 1), f = SCEN[e.sec];
    let placed = 0, tries = 0;
    while (placed < (e.sec === 'plaza' ? 2 : 5) && tries++ < 400) {
      const x = e.x + (rnd() - 0.5) * 300, y = e.y + (rnd() - 0.5) * 240;
      if (!inPoly([x, y], poly) || Math.hypot(x - e.x, y - e.y) < 50 || (e.sec !== 'plaza' && inPoly([x, y], pens[i]) && rnd() < 0.5)) continue;
      const [wx, wz] = W(x, y); f[Math.floor(rnd() * f.length)](kk, wx, wz, 0.8 + rnd() * 0.5); placed++;
    }
  });
  const KM = K[look.open('mountain')], KP = K[look.open('polar')], KO = K[look.open('outback')];
  { const [x, z] = W(1380, 590); peak(KM, x, z, 1.3); } { const [x, z] = W(1500, 560); peak(KM, x, z, 1.0, 0x7d8f84); } { const [x, z] = W(1340, 150); peak(KP, x, z, 1.0, 0xc9dfee); }
  { const [x, z] = W(1400, 880); rock(KO, x, z, 2.6, 0xb4532f); }
  // the zoo train's track round the plaza, once it's built
  if (look.train) for (let n = 0; n < 72; n++) { const a = n / 72 * Math.PI * 2, [x, z] = W(800 + Math.cos(a) * 225, 680 + Math.sin(a) * 190); const s = k.S.box(g, 0.9, 0.06, 0.25, 0x7c4a1e, x, 0.03, z, { edges: false }); s.rotation.y = -a; }
  // outside: the street, the car park, the tram stop and the gate arch
  { const [, rz] = W(800, 1042); k.box(g, 140, 0.05, 5.4, 0x8f949b, 0, -0.3, rz, { edges: false }).castShadow = false;
    for (let x = -66; x < 66; x += 3.1) k.S.box(g, 1.8, 0.02, 0.22, C.white, x, -0.25, rz, { edges: false }); }
  { const [px, pz] = W(1215, 1044); k.S.box(g, 16.5, 0.05, 4.6, 0x6b7280, px, -0.3, pz, { edges: false });
    const cols = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7, 0xe5e7eb, 0x14b8a6, 0xf43f5e];
    for (let n = 0; n < 8; n++) for (const dz of [-1.1, 1.1]) { k.S.box(g, 1.2, 0.5, 1.6, cols[(n + (dz > 0 ? 3 : 0)) % 8], px - 7 + n * 2, -0.25, pz + dz); k.S.box(g, 1.0, 0.35, 0.9, C.glass, px - 7 + n * 2, 0.25, pz + dz, { edges: false }); } }
  { const [tx, tz] = W(380, 1036); for (let n = 0; n < 3; n++) { k.S.box(g, 4.0, 1.5, 1.6, 0x16a34a, tx - 4.3 + n * 4.3, -0.25, tz); k.S.box(g, 3.4, 0.5, 1.62, C.glass, tx - 4.3 + n * 4.3, 0.55, tz, { edges: false }); } }
  { const [gx, gz] = W(800, 978);
    for (const x of [-5.2, 5.2]) k.S.box(g, 1.2, 3.9, 1.2, 0xa0522d, gx + x, -0.3, gz);
    k.S.box(g, 11.6, 0.6, 1.0, 0x2f7d32, gx, 3.6, gz);
    k.sign(g, 'CITY ZOO', 5.4, 1.1, gx, 4.2, gz + 0.1, { bg: '#7c4a1e', fg: '#ffffff' });
    for (const x of [-3.2, 3.2]) k.S.ball(g, 0.6, C.leaf, gx + x, 3.9, gz); }
  bakeStatic(g);
  return g;
}
