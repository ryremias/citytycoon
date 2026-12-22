import * as THREE from 'three';
import { makeKit, C } from './kit.js';
import { branchKiosk } from './kiosk.js';
import { bakeStatic } from './bake.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { has, dealRows, buyDeal } from './deals.js';
import { LANDS, LAND_IDS, RIDES, rideById, isRide, cells, graph, inPoly, inset, shrink, clipConvex, toWorld, OUT, IN, CX, CY, R as HR, RI, at, region } from './parkmap.js';

// The Theme Park: a hexagon, twice the Zoo's size, with Main Street Plaza in the middle and six lands round it.
// You buy a land, then its attractions one by one. Visitors (dots) pay a day pass at the gate, then queue for the
// rides they like: families go for the gentle rides and the kids' play areas, thrill seekers for the coasters.
// Rides break down and mechanics walk over to fix them; operators run the rides (one for every two in a land),
// entertainers put on the shows, vendors staff the food and shops. Click Main Street to go down into it.
const PASS = 30; // the day pass before attractions: +$1 for every attraction built
const MIN = 1.5; // 'minutes' of waiting per sim second, as shown on the wait tags
const capOf = r => Math.max(4, Math.round(r.cap * 0.4)); // riders a cycle
export const TP_STAFF = [
  { id: 'clerk', name: 'Ticket clerk', role: 'Sells day passes at the gate. Opening crew', cost: [2000, 4000, 6000], wage: 35, kind: 'job' },
  { id: 'janitor', name: 'Janitor', role: 'Sweeps the paths and empties the bins. Opening crew', cost: [1500, 3000, 4500, 6000, 7500], wage: 28, kind: 'job' },
  { id: 'mechanic', name: 'Mechanic', role: 'Fixes breakdowns, and daily checks make them rarer', cost: [9000, 14000, 19000], wage: 95, kind: 'job' },
  { id: 'vendor', name: 'Food & shop vendor', role: 'Staffs two food stands or shops each', cost: [2500, 3500, 4500, 5500, 6500], wage: 32, kind: 'job' },
  { id: 'entertainer', name: 'Entertainer', role: 'Puts on one show each: the theaters, the Laugh Factory, the Ice Palace. Two run the parade', cost: [6000, 9000, 12000, 15000], wage: 75, kind: 'job' },
  { id: 'character', name: 'Costumed character', role: 'Walks the park: happier visitors, and kids buy more souvenirs', cost: [5000, 7500, 10000], wage: 50, kind: 'job' },
  { id: 'security', name: 'Security', role: 'Keeps the lines orderly: fewer complaints', cost: [4000, 6000], wage: 45, kind: 'job' },
  { id: 'manager', name: 'Park manager', role: 'Sends staff where lines and breakdowns are worst: rides cycle 10% faster, +rating', cost: [40000], wage: 240, kind: 'boss' },
];
const OP_COST = [3500, 5500, 7500, 9500], OP_WAGE = 45;
const UPS = {
  fastpass: [180000, 'Fast Pass', 'One visitor in five buys a $25 Fast Pass and skips to the front of the line'],
  shade: [90000, 'Shaded queues & misters', 'Visitors put up with 15 minutes more waiting'],
  photos: [120000, 'Ride photos', 'A quarter of coaster riders buy their photo for $12'],
  lockers: [60000, 'Lockers & strollers', 'Rentals bring in about $4 from one visitor in six'],
  app: [150000, 'Park app', 'Visitors see the wait times and pick shorter lines'],
  gate2: [100000, 'Second entrance gate', 'Twice as many visitors get through the gate'],
  parade: [250000, 'Daily parade', '+8% visitors and more spent on Main Street. Needs two entertainers'],
  fireworks: [350000, 'Nightly fireworks', 'Visitors stay for the show: happier, and they ride more. Needs the parade'],
  season: [200000, 'Season passes', 'Pass holders bring in money every day, but each spends a little less'],
};
export const TP_DEALS = [
  { id: 'hotel', name: 'Hotel family package', price: 150000, sub: 'Hotel guests get park tickets: +6% visitors', needs: 'hotel', needsName: 'the Hotel' },
  { id: 'airport', name: 'Airport vacation package', price: 250000, sub: 'Tourists fly in for the park: +8% visitors, who pay the tourist price (+20%)', needs: 'airport', needsName: 'the Airport' },
  { id: 'factory', name: 'Factory ride parts', price: 120000, sub: 'Spare parts from the Industrial Factory: fewer breakdowns, fixed twice as fast', needs: 'factory', needsName: 'the Industrial Factory' },
  { id: 'wh', name: 'Food Warehouse supply', price: 90000, sub: 'Food stock for the stands and the Festhaus costs less (25% of takings instead of 35%)', needs: 'warehouse', needsName: 'the Food Warehouse' },
];
const DOT_COLS = [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0xffdbac, 0x5c3a21, 0xa0673f, 0xd9a066]; // skin tones: the crowd reads as people without fighting the map's colours
const TOKEN = { clerk: 0x0ea5e9, janitor: 0xeab308, mechanic: 0x475569, vendor: 0xf97316, entertainer: 0xd946ef, character: 0xfacc15, security: 0x1e3a8a, manager: 0x111827, operator: 0xdc2626 };
const SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899, 0x64748b, 0xf97316];
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const kfmt = n => n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`;
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
const W = toWorld, RAD = Math.PI / 180;
const IDX = Object.fromEntries(RIDES.map((r, i) => [r.id, i]));
const CAM = new THREE.Vector3(1, 2.2, 1).normalize().multiplyScalar(300);
const BUYABLE = RIDES.filter(r => r.kind !== 'gate');
// the headline coasters: where their circuit goes (dv along the land's centre line, du across it), how big and how high
const COASTER = {
  dragon:   { dv: -2.5, du: 2, rx: 8.5, rz: 5.5, h: 4.5, w: 0.15, col: 0xec4899, car: 0xa78bfa, loops: [] },
  raptor:   { dv: -3.5, du: 3, rx: 12, rz: 7.5, h: 7, w: 0.2, col: 0x84cc16, car: 0xea580c, loops: [2.2, 4.1] },
  kraken:   { dv: -3.5, du: 3, rx: 12.5, rz: 7.5, h: 7.5, w: 0.18, col: 0x14b8a6, car: 0xf97316, loops: [1.9, 4.4] },
  bats:     { dv: -1, du: -1.5, rx: 7, rz: 5, h: 4, w: 0.12, col: 0xa78bfa, car: 0x111827, loops: [] },
  grave:    { dv: -3.5, du: 3, rx: 13.5, rz: 8, h: 7, w: 0.25, col: 0xfbbf24, car: 0x1c1917, loops: [], wood: 1 },
  avalanche:{ dv: -3.5, du: -3, rx: 14, rz: 8, h: 9, w: 0.2, col: 0xe0f2fe, car: 0x2563eb, loops: [3.6] },
  rocket:   { dv: -4, du: -3, rx: 14, rz: 9, h: 10, w: 0.15, col: 0xc084fc, car: 0x22d3ee, loops: [1.3, 3.2, 5.0] },
  dipper:   { dv: 0, du: 0, rx: 3.6, rz: 2.6, h: 1.4, w: 0.1, col: 0xfacc15, car: 0x22c55e, loops: [], small: 1 },
};

export function createThemePark(game) {
  const S = game.state;
  S.themepark = { staff: {}, ops: {}, lands: { fairy: 1 }, rides: {}, up: {}, deals: {}, litter: 0, ...(S.themepark || {}) };
  const A = S.themepark;
  A.stars ??= 2.5;
  for (const s of TP_STAFF) A.staff[s.id] ??= 0;
  for (const id of ['plaza', ...LAND_IDS]) A.ops[id] ??= 0;
  A.lands.fairy = 1;
  A.rides.teacups ??= { broken: 0 };
  A.rides.gate = { broken: 0 };
  const owned = id => !!A.rides[id];
  const landOpen = id => id === 'plaza' || !!A.lands[id];
  const ownedList = () => BUYABLE.filter(r => owned(r.id));
  const attractions = () => ownedList().length;
  const pass = () => Math.round((PASS + attractions()) * (A.up.season ? 0.9 : 1));
  const crewReady = () => A.staff.clerk > 0 && A.staff.janitor > 0 && A.ops.fairy > 0;
  const crewLeft = () => [!A.staff.clerk && 'a ticket clerk', !A.ops.fairy && 'a Fairytale ride operator', !A.staff.janitor && 'a janitor'].filter(Boolean);
  const daytime = () => game.dayRunning?.() ?? true;
  const closing = () => !!game.closing?.();
  const deal = id => has(game, A.deals, TP_DEALS.find(d => d.id === id));
  // who runs what: operators two rides each in their land (in the order you bought them), entertainers one show each,
  // vendors two food stands or shops each
  let staffed = new Set();
  function restaff() {
    staffed = new Set();
    for (const land of ['plaza', ...LAND_IDS]) ownedList().filter(r => r.land === land && isRide(r) && !r.show).forEach((r, i) => { if (i < A.ops[land] * 2) staffed.add(r.id); });
    ownedList().filter(r => r.show).forEach((r, i) => { if (i < A.staff.entertainer) staffed.add(r.id); });
    ownedList().filter(r => r.spend).forEach((r, i) => { if (i < A.staff.vendor * 2) staffed.add(r.id); });
  }
  const running = id => staffed.has(id) && !A.rides[id]?.broken;

  // ---------- the scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe0a8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4a0, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(10, 30, 16); scene.add(sun);
  const k = makeKit(false), kl = makeKit(true);
  const mapG = new THREE.Group(); mapG.rotation.y = Math.PI / 4; scene.add(mapG);
  const hits = [];
  const css = (html, cls) => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return new CSS2DObject(el); };
  function setTag(t, html) { t.visible = !!html; if (html && t.element.dataset.h !== html) { t.element.innerHTML = html; t.element.dataset.h = html; } }

  // ---------- the grounds ----------
  const v2 = ([x, y]) => { const [wx, wz] = W(x, y); return new THREE.Vector2(wx, -wz); };
  const slab = (kk, g, poly, color, y, depth, edges = true) => {
    if (poly.length < 3) return null;
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(v2)), { depth, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
    const m = kk.mesh(g, geo, color, 0, y, 0, { edges }); m.castShadow = false; return m;
  };
  const hexAt = r => [90, 150, 210, 270, 330, 30].map(a => at(r, a));
  let terrain = null;
  function buildTerrain() {
    const g = new THREE.Group();
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    k.box(g, 220, 0.3, 200, C.grass, 0, -0.6, 4, { edges: false }).castShadow = false;
    slab(k, g, hexAt(HR + 14), 0x8a5a2b, -0.3, 0.22);
    slab(k, g, OUT, 0xf1e2c2, -0.15, 0.15, false);
    // a red-and-white fence round the edge
    const rim = hexAt(HR + 8);
    for (let i = 0; i < 6; i++) { const a = rim[i], b = rim[(i + 1) % 6], [ax, az] = W(...a), [bx, bz] = W(...b), len = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < len; t += 1.2) { const x = ax + (bx - ax) * t / len, z = az + (bz - az) * t / len; if (z > 44 && Math.abs(x) < 4) continue; k.S.box(g, 0.3, 1.0, 0.3, Math.round(t / 1.2) % 2 ? C.white : 0xe11d48, x, 0, z, { edges: false }); }
      const r1 = k.S.box(g, 0.12, 0.12, len, C.white, (ax + bx) / 2, 0.8, (az + bz) / 2, { edges: false }); r1.rotation.y = Math.atan2(bx - ax, bz - az); }
    // the plots: every attraction's cell in its land's colour (grey until the land is bought)
    RIDES.forEach((r, i) => {
      const L = LANDS[r.land], open = landOpen(r.land), kk = open ? k : kl;
      const poly = inset(cells[i], r.land === 'plaza' ? 9 : 12);
      slab(kk, g, poly, r.land === 'plaza' ? 0xead9bb : parseInt(L.col[i % 4].slice(1), 16), 0, r.land === 'plaza' ? 0.03 : 0.14);
      // for-sale plots in an open land get four corner stakes
      if (open && !owned(r.id) && r.land !== 'plaza') { const [cx, cz] = W(r.x, r.y); for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) k.S.box(g, 0.16, 0.7, 0.16, 0xd97706, cx + dx, 0.14, cz + dz, { edges: false }); }
    });
    // the grand avenue from the gate up into Main Street
    { const [, z0] = W(CX, CY + RI - 20), [, z1] = W(CX, CY + HR); k.box(g, 4.2, 0.05, z1 - z0, 0xf3e3c3, 0, 0.15, (z0 + z1) / 2, { edges: false }).castShadow = false;
      for (let z = z0 + 2; z < z1 - 2; z += 4) for (const x of [-2.6, 2.6]) { k.S.cyl(g, 0.07, 0.07, 1.6, 0x1f2937, x, 0.15, z, 5, { edges: false }); k.S.ball(g, 0.22, 0xfde68a, x, 1.8, z, { edges: false }); } }
    // scenery, land by land
    const SC = {
      fairy: (kk, x, z, s) => { kk.S.cyl(g, 0.05, 0.05, 1.1 * s, C.white, x, 0.14, z, 4, { edges: false }); kk.S.ball(g, 0.42 * s, [0xf472b6, 0xc084fc, 0xfb7185, 0xfacc15][Math.floor(rnd() * 4)], x, 1.3 * s, z); },
      dino: (kk, x, z, s) => { if (rnd() < 0.5) { kk.S.cyl(g, 0.12 * s, 0.16 * s, 1.0 * s, C.trunk, x, 0.14, z, 5); for (let n = 0; n < 5; n++) { const a = n / 5 * Math.PI * 2, f = kk.S.box(g, 0.25 * s, 0.06, 1.3 * s, 0x3f6212, x + Math.cos(a) * 0.5 * s, 1.0 * s, z + Math.sin(a) * 0.5 * s, { edges: false }); f.rotation.y = -a + Math.PI / 2; f.rotation.x = 0.5; } } else { kk.S.ball(g, 0.6 * s, 0x15803d, x, 0.5 * s, z); kk.S.ball(g, 0.5 * s, 0x166534, x + 0.4 * s, 0.4 * s, z + 0.2); } },
      pirate: (kk, x, z, s) => { if (rnd() < 0.7) { kk.S.cyl(g, 0.09 * s, 0.13 * s, 1.8 * s, 0x8b5a2b, x, 0.14, z, 5); for (let n = 0; n < 5; n++) { const a = n / 5 * Math.PI * 2, f = kk.S.box(g, 0.3 * s, 0.05, 1.4 * s, 0x16a34a, x + Math.cos(a) * 0.55 * s, 1.85 * s, z + Math.sin(a) * 0.55 * s, { edges: false }); f.rotation.y = -a + Math.PI / 2; f.rotation.x = 0.35; } } else kk.S.cyl(g, 0.3 * s, 0.3 * s, 0.6 * s, 0x92400e, x, 0.14, z, 8); },
      haunted: (kk, x, z, s) => { const p = rnd(); if (p < 0.4) { kk.S.cyl(g, 0.08 * s, 0.12 * s, 1.6 * s, 0x1c1917, x, 0.14, z, 4); for (const [a, l] of [[0.7, 0.8], [-0.8, 0.7], [2.4, 0.6]]) { const b = kk.S.box(g, 0.07 * s, 0.07 * s, l * s, 0x1c1917, x + Math.cos(a) * 0.3 * s, 1.2 * s, z + Math.sin(a) * 0.3 * s, { edges: false }); b.rotation.y = -a; b.rotation.x = 0.6; } } else if (p < 0.8) { kk.S.box(g, 0.5 * s, 0.7 * s, 0.14, 0xa8a29e, x, 0.14, z); } else kk.S.ball(g, 0.3 * s, 0xf97316, x, 0.35, z); },
      frost: (kk, x, z, s) => { kk.S.cyl(g, 0.1 * s, 0.12 * s, 0.5 * s, C.trunk, x, 0.14, z, 5); kk.S.cone(g, 0.8 * s, 1.6 * s, 0x1f5f3a, x, 0.5 * s, z, 7); kk.S.cone(g, 0.55 * s, 1.2 * s, C.white, x, 1.3 * s, z, 7); },
      galaxy: (kk, x, z, s) => { if (rnd() < 0.5) { kk.S.ball(g, 0.4 * s, [0xf0abfc, 0x67e8f9, 0xfde047][Math.floor(rnd() * 3)], x, 1.4 * s, z); kk.S.cyl(g, 0.04, 0.04, 1.2 * s, 0x94a3b8, x, 0.14, z, 4, { edges: false }); } else kk.S.cone(g, 0.3 * s, 1.0 * s, 0xa78bfa, x, 0.14, z, 4); },
      plaza: (kk, x, z, s) => kk.S.tree(g, x, z, 0.7 * s, 0.03),
    };
    RIDES.forEach((r, i) => {
      const kk = landOpen(r.land) ? k : kl, poly = inset(cells[i], 22);
      let placed = 0, tries = 0;
      while (placed < (r.land === 'plaza' ? 2 : 6) && tries++ < 400) {
        const x = r.x + (rnd() - 0.5) * 320, y = r.y + (rnd() - 0.5) * 300;
        if (!inPoly([x, y], poly) || Math.hypot(x - r.x, y - r.y) < 110) continue;
        const [wx, wz] = W(x, y); SC[r.land](kk, wx, wz, 0.8 + rnd() * 0.5); placed++;
      }
    });
    // big landmarks: the volcano, the snowy peaks
    { const kk = landOpen('dino') ? k : kl, [x, z] = W(...at(HR * 0.84, 186)); kk.S.cone(g, 4.5, 6, 0x57534e, x, 0.14, z, 7); kk.S.cone(g, 1.6, 1.4, 0xf97316, x, 4.9, z, 7); }
    { const kk = landOpen('frost') ? k : kl; for (const [r, a, s] of [[HR * 0.86, 292, 1.3], [HR * 0.8, 310, 1.0]]) { const [x, z] = W(...at(r, a)); kk.S.cone(g, 3.2 * s, 5 * s, 0x9fb6c8, x, 0.14, z, 6); kk.S.cone(g, 1.2 * s, 1.9 * s, C.white, x, 0.14 + 3.1 * s, z, 6); } }
    // outside: the street, the car park, the transit stop and the gate arch
    const [, sz] = W(CX, CY + HR + 70);
    k.box(g, 220, 0.05, 6, 0x8f949b, 0, -0.3, sz, { edges: false }).castShadow = false;
    for (let x = -100; x < 100; x += 3.1) k.S.box(g, 1.8, 0.02, 0.22, C.white, x, -0.25, sz, { edges: false });
    k.box(g, 4.2, 0.05, 4, 0xf3e3c3, 0, -0.2, sz - 4, { edges: false }).castShadow = false;
    { const px = 24, pz = sz + 12; k.S.box(g, 22, 0.05, 5, 0x6b7280, px, -0.28, pz - 6, { edges: false });
      const cols = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7, 0xe5e7eb, 0x14b8a6, 0xf43f5e];
      for (let n = 0; n < 10; n++) for (const dz of [-1.2, 1.2]) { k.S.box(g, 1.2, 0.5, 1.6, cols[(n + (dz > 0 ? 3 : 0)) % 8], px - 9.5 + n * 2.1, -0.25, pz - 6 + dz); k.S.box(g, 1.0, 0.35, 0.9, C.glass, px - 9.5 + n * 2.1, 0.25, pz - 6 + dz, { edges: false }); } }
    { const tx = -16; for (let n = 0; n < 3; n++) { k.S.box(g, 4.0, 1.5, 1.6, 0x16a34a, tx - 4.3 + n * 4.3, -0.25, sz + 1.6); k.S.box(g, 3.4, 0.5, 1.62, C.glass, tx - 4.3 + n * 4.3, 0.55, sz + 1.6, { edges: false }); } }
    { const [, gz] = W(CX, CY + HR - 10);
      for (const x of [-3.8, 3.8]) { k.S.box(g, 1.3, 5, 1.3, 0xbe123c, x, -0.3, gz); k.S.ball(g, 0.8, 0xfacc15, x, 5.2, gz); }
      k.S.box(g, 8.8, 0.8, 1.0, 0xfacc15, 0, 4.2, gz);
      k.sign(g, 'THEME PARK', 6.4, 1.3, 0, 4.9, gz + 0.1, { bg: '#be123c', fg: '#ffffff' });
      for (const x of [-6.2, 6.2]) { k.S.box(g, 2.2, 2.2, 1.8, 0xfef3c7, x, -0.2, gz - 1.5); k.S.box(g, 2.6, 0.3, 2.2, 0xbe123c, x, 2.0, gz - 1.5); } }
    bakeStatic(g);
    return g;
  }

  // ---------- the attractions in 3D ----------
  // anims: { id, f(t, dt, on) } for the moving parts; rebuilt whenever something is bought
  const ridesG = new THREE.Group(); mapG.add(ridesG);
  let anims = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const frame = r => { const a = (LANDS[r.land].dir ?? 90) * RAD; return { N: [Math.cos(a), Math.sin(a)], T: [-Math.sin(a), Math.cos(a)] }; };
  function buildCoaster(g, r, sp, list) {
    const [sx, sz] = W(r.x, r.y), { N, T } = frame(r);
    const cx = sx + N[0] * sp.dv + T[0] * sp.du, cz = sz + N[1] * sp.dv + T[1] * sp.du;
    const n = 22, fence = shrink(OUT, [CX, CY], 0.94);
    const inPark = p => inPoly([p.x * 20 + CX, p.z * 20 + CY], fence);
    let pts = [];
    // shrink the loop until every bit of track is inside the park fence
    for (let sc = 1; sc > 0.4; sc -= 0.05) {
      pts = [];
      for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, u = sc * sp.rx * (Math.cos(t) + sp.w * Math.cos(3 * t + 1)), v = sc * sp.rz * (Math.sin(t) + sp.w * Math.sin(2 * t + 2));
        const y = (sp.small ? 0.6 : 1.0) + sp.h * (0.55 + 0.45 * Math.cos(t)) * (0.78 + 0.22 * Math.cos(3 * t + 1.3));
        pts.push(V(cx + T[0] * u + N[0] * v, y, cz + T[1] * u + N[1] * v)); }
      const probe = new THREE.CatmullRomCurve3(pts, true).getSpacedPoints(80);
      if (probe.every(inPark)) break;
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const rail = sp.small ? 0.13 : 0.2;
    k.S.mesh(g, new THREE.TubeGeometry(curve, sp.small ? 80 : 220, rail, 6, true), sp.col, 0, 0, 0, { edges: false });
    k.S.mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p.x, p.y - rail * 1.6, p.z)), true), sp.small ? 60 : 160, rail * 0.6, 5, true), sp.wood ? 0x7c4a1e : 0x374151, 0, 0, 0, { edges: false });
    const L = curve.getLength(), nSup = Math.round(L / (sp.wood ? 1.4 : 2.2));
    for (let i = 0; i < nSup; i++) { const p = curve.getPointAt(i / nSup), h = p.y - rail * 2;
      if (sp.wood) { for (const s of [-0.5, 0.5]) k.S.box(g, 0.18, h, 0.18, 0xa16207, p.x + s * 0.6, 0, p.z, { edges: false }); for (let y = 1.2; y < h; y += 1.6) k.S.box(g, 1.3, 0.12, 0.12, 0x92400e, p.x, y, p.z, { edges: false }); }
      else k.S.cyl(g, 0.1, 0.13, h, sp.wood ? 0xa16207 : 0x9ca3af, p.x, 0, p.z, 5, { edges: false }); }
    for (const t of sp.loops) { const u = t / (Math.PI * 2), p = curve.getPointAt(u), tg = curve.getTangentAt(u), nrm = tg.clone().cross(V(0, 1, 0)).normalize();
      const tor = k.S.mesh(g, new THREE.TorusGeometry(2.1, rail, 6, 24), sp.col, p.x, p.y + 2.1, p.z, { edges: false }); tor.lookAt(V(p.x + nrm.x, p.y + 2.1, p.z + nrm.z)); }
    // the station
    { const p = curve.getPointAt(0.5); k.S.box(g, 2.2, Math.max(0.3, p.y - 0.5), 1.6, 0x64748b, p.x, 0, p.z); k.S.box(g, 2.6, 0.2, 2.0, sp.col, p.x, p.y + 1.2, p.z, { edges: false }); }
    // the train
    const cars = [], nc = sp.small ? 3 : 5, gap = (sp.small ? 1.0 : 1.85) / L, trains = sp.small ? 1 : 2;
    for (let c = 0; c < nc * trains; c++) { const car = new THREE.Group(); k.box(car, sp.small ? 0.6 : 1.25, sp.small ? 0.5 : 0.65, sp.small ? 0.8 : 1.6, sp.car, 0, 0.15, 0); if (!sp.small) k.box(car, 1.3, 0.12, 1.65, C.white, 0, 0.62, 0, { edges: false }); for (const dx of sp.small ? [-0.22, 0.22] : [-0.3, 0.3]) k.ball(car, sp.small ? 0.17 : 0.22, [0xe0ac69, 0xc68642, 0x8d5524][c % 3], dx, 0.85, 0, { edges: false }); g.add(car); cars.push(car); }
    let u = 0.5 + gap * 2, ymax = sp.h + 1.2; // starts in the station; runs only with an operator, while the park is open
    const _t = V(0, 0, 0);
    const place = () => cars.forEach((car, c) => { const q = (u - (c % nc) * gap - Math.floor(c / nc) / trains + 2) % 1, p = curve.getPointAt(q); car.position.copy(p); curve.getTangentAt(q, _t); car.lookAt(p.x + _t.x, p.y + _t.y, p.z + _t.z); });
    place();
    list.push({ id: r.id, cars, f: (t, dt, on, ok) => { if (trains > 1) for (let c = nc; c < cars.length; c++) cars[c].visible = on; if (!on && !ok) return; const y = cars[0].position.y; u = (u + dt * (sp.small ? 3 : 6) * (on ? 1 : 0.45) * (0.5 + 1.2 * (ymax - y) / ymax) / L) % 1; place(); } });
  }
  // the other attractions, kind by kind; (cx, cz) is the attraction's spot, s its size
  function buildRide(g, r, list) {
    if (COASTER[r.id]) { buildCoaster(g, r, COASTER[r.id], list); if (r.id !== 'dipper') return; }
    const [cx, cz] = W(r.x, r.y), id = r.id, add = (f) => list.push({ id, f });
    const grp = (x = cx, y = 0, z = cz) => { const q = new THREE.Group(); q.position.set(x, y, z); g.add(q); return q; };
    const person = (gg, x, y, z, col) => { k.S.box(gg, 0.4, 0.6, 0.3, col, x, y, z, { edges: false }); k.S.ball(gg, 0.2, 0xe0ac69, x, y + 0.8, z, { edges: false }); };
    switch (r.kind) {
      case 'spinner': {
        const [base, cups] = { teacups: [0xfbcfe8, [0xf472b6, 0xa78bfa, 0x38bdf8]], pumpkin: [0x1c1917, [0xf97316, 0xfb923c]], asteroid: [0x4c1d95, [0xf0abfc, 0x67e8f9, 0xfde047]] }[id];
        k.S.cyl(g, 3.2, 3.3, 0.35, base, cx, 0.14, cz, 20);
        const top = grp(cx, 0.5, cz), cs = [];
        for (let n = 0; n < 6; n++) { const a = n / 6 * Math.PI * 2, c = new THREE.Group(); c.position.set(Math.cos(a) * 2, 0, Math.sin(a) * 2); top.add(c);
          k.cyl(c, 0.75, 0.55, 0.7, cups[n % cups.length], 0, 0, 0, 10); k.box(c, 0.12, 0.5, 0.12, C.white, 0.4, 0.7, 0, { edges: false }); cs.push(c); }
        if (id === 'pumpkin') k.S.cyl(g, 0.2, 0.2, 2.4, 0x3f6212, cx, 0.5, cz, 6);
        add((t, dt, on) => { if (!on) return; top.rotation.y += dt * 0.9; for (const c of cs) c.rotation.y -= dt * 2.4; });
        break; }
      case 'wheel': {
        const rr = 5.2, wy = rr + 1.3;
        for (const s of [-1, 1]) for (const dz of [-0.9, 0.9]) { const leg = k.S.box(g, 0.3, wy + 0.4, 0.3, C.steel, cx + s * 1.9, 0, cz + dz); leg.rotation.z = s * 0.28; }
        const wh = grp(cx, wy, cz);
        k.mesh(wh, new THREE.TorusGeometry(rr, 0.16, 5, 32), 0xbe123c, 0, 0, 0, { edges: false }); k.mesh(wh, new THREE.TorusGeometry(rr * 0.5, 0.1, 5, 20), 0xbe123c, 0, 0, 0, { edges: false });
        const cabs = [];
        for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, sg = new THREE.BoxGeometry(0.08, rr, 0.08); sg.translate(0, rr / 2, 0); k.mesh(wh, sg, 0xfda4af, 0, 0, 0, { edges: false }).rotation.z = a - Math.PI / 2;
          const cab = k.box(wh, 0.8, 0.8, 0.8, [0xfacc15, 0x38bdf8, 0x4ade80, 0xf472b6][i % 4], Math.cos(a) * rr, Math.sin(a) * rr - 0.4, 0); cabs.push([cab, a]); }
        add((t, dt, on) => { if (!on) return; wh.rotation.z += dt * 0.4; for (const [cab, a] of cabs) cab.rotation.z = -wh.rotation.z; });
        break; }
      case 'carousel': {
        const c = grp(), sp2 = new THREE.Group(); c.add(sp2);
        k.S.cyl(c, 2.8, 2.9, 0.35, 0xfde68a, 0, 0, 0, 20); k.S.cyl(c, 0.25, 0.25, 3.0, 0xfacc15, 0, 0.35, 0, 8); k.S.cone(c, 3.2, 1.4, 0xef4444, 0, 3.2, 0, 14); k.S.cyl(c, 3.2, 3.2, 0.3, C.white, 0, 3.0, 0, 14, { edges: false });
        for (let n = 0; n < 8; n++) { const a = n / 8 * Math.PI * 2, x = Math.cos(a) * 2.0, z = Math.sin(a) * 2.0; k.cyl(sp2, 0.04, 0.04, 2.7, 0xe5e7eb, x, 0.35, z, 4, { edges: false }); k.box(sp2, 0.35, 0.5, 0.9, [0xffffff, 0x8b5a2b, 0xf472b6, 0x60a5fa][n % 4], x, 1.0, z, { edges: false }).rotation.y = -a; }
        add((t, dt, on) => { if (on) { sp2.rotation.y += dt * 1.3; sp2.position.y = Math.sin(t * 3) * 0.12; } });
        break; }
      case 'bumper': {
        k.S.box(g, 7, 0.2, 5, 0x334155, cx, 0.14, cz); for (const [x, z] of [[-3.3, -2.3], [3.3, -2.3], [-3.3, 2.3], [3.3, 2.3]]) k.S.cyl(g, 0.1, 0.1, 2.6, 0xfacc15, cx + x, 0.3, cz + z, 5);
        k.S.box(g, 7.4, 0.2, 5.4, 0xfacc15, cx, 2.9, cz, { edges: false });
        const bc = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7].map((c, n) => { const m = k.box(g, 0.9, 0.45, 1.2, c, cx, 0.34, cz); return { m, x: (n - 2) * 1.2, z: (n % 2 - 0.5) * 2, vx: Math.cos(n * 2) * 1.4, vz: Math.sin(n * 2) * 1.4 }; });
        add((t, dt, on) => { if (!on) return; for (const b of bc) { b.x += b.vx * dt; b.z += b.vz * dt; if (Math.abs(b.x) > 2.9) { b.vx *= -1; b.x = Math.sign(b.x) * 2.9; } if (Math.abs(b.z) > 1.9) { b.vz *= -1; b.z = Math.sign(b.z) * 1.9; } b.m.position.set(cx + b.x, 0.34, cz + b.z); b.m.rotation.y = Math.atan2(b.vx, b.vz); } });
        break; }
      case 'castle': {
        k.S.box(g, 6, 3, 3.6, 0xf5f3ff, cx, 0.14, cz);
        for (const [x, z, h] of [[-3, -1.8, 5], [3, -1.8, 5], [-3, 1.8, 4.2], [3, 1.8, 4.2], [0, 0, 6.5]]) { k.S.cyl(g, 0.8, 0.8, h, 0xfaf5ff, cx + x, 0.14, cz + z, 10); k.S.cone(g, 1.0, 1.8, 0xc026d3, cx + x, 0.14 + h, cz + z, 10); }
        k.S.box(g, 1.2, 1.8, 0.1, 0x7e22ce, cx, 0.14, cz + 1.82, { edges: false });
        const flags = [[-3, -1.8, 5], [3, -1.8, 5], [0, 0, 6.5]].map(([x, z, h], n) => { const f = grp(cx + x, h + 2.0, cz + z); k.S.cyl(f, 0.03, 0.03, 0.9, C.white, 0, 0, 0, 4, { edges: false }); k.box(f, 0.6, 0.35, 0.04, [0xfacc15, 0xf472b6, 0x38bdf8][n], 0.32, 0.55, 0, { edges: false }); return f; });
        add((t, dt, on) => flags.forEach((f, n) => { f.rotation.y = Math.sin(t * 2.2 + n) * 0.5; }));
        break; }
      case 'kidcoaster': break; // the Little Dipper is all coaster
      case 'boats': {
        const battle = id === 'battle';
        const pond = k.cyl(g, 1, 1, 0.08, 0x4f9fe0, cx, 0.16, cz, 22, { edges: false }); pond.scale.set(4.4, 1, 3.2); pond.castShadow = false;
        k.S.cyl(g, 4.6, 4.7, 0.18, 0xd6d3d1, cx, 0.02, cz, 22, { edges: false }).scale.set(1, 1, 3.4 / 4.6);
        const boats = [];
        for (let n = 0; n < 4; n++) { const b = new THREE.Group(); g.add(b);
          if (battle) { k.box(b, 1.0, 0.45, 1.5, [0xf97316, 0xfacc15, 0xef4444, 0x22c55e][n], 0, 0, 0); k.cyl(b, 0.06, 0.06, 0.6, 0x1f2937, 0, 0.45, 0.4, 4, { edges: false }); }
          else { k.box(b, 0.9, 0.4, 1.4, C.white, 0, 0, 0); k.cyl(b, 0.12, 0.12, 0.9, C.white, 0, 0.4, 0.55, 6, { edges: false }); k.ball(b, 0.22, C.white, 0, 1.3, 0.6, { edges: false }); k.cone(b, 0.1, 0.25, 0xf59e0b, 0, 1.25, 0.85, 4, { edges: false }).rotation.x = Math.PI / 2; }
          boats.push(b); }
        if (battle) for (const [x, z] of [[-4.6, 0], [4.6, 0], [0, 3.4]]) { k.S.cyl(g, 0.15, 0.15, 1.4, 0x475569, cx + x, 0.14, cz + z, 6); k.S.ball(g, 0.25, 0x38bdf8, cx + x, 1.6, cz + z, { edges: false }); }
        let a0 = 0;
        const put = () => boats.forEach((b, n) => { const a = a0 + n / 4 * Math.PI * 2; b.position.set(cx + Math.cos(a) * 3.0, 0.2, cz + Math.sin(a) * 2.0); b.rotation.y = -a; });
        put(); add((t, dt, on) => { if (!on) return; a0 += dt * 0.35; put(); });
        break; }
      case 'ballpit': {
        k.S.box(g, 5, 1.2, 4, 0xfef3c7, cx, 0.14, cz); k.S.box(g, 4.4, 0.2, 3.4, 0xb45309, cx, 1.2, cz, { edges: false });
        let sd = 3; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
        for (let n = 0; n < 70; n++) k.S.ball(g, 0.22, [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xa855f7][n % 5], cx - 2 + rr() * 4, 1.2 + rr() * 0.3, cz - 1.5 + rr() * 3, { edges: false });
        const pk = [0, 1, 2, 3].map(n => k.ball(g, 0.24, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][n], cx - 1.4 + n * 0.95, 1.4, cz + (n % 2 ? 0.7 : -0.6), { edges: false }));
        add((t, dt, on) => pk.forEach((m, n) => { m.position.y = 1.35 + (on ? Math.abs(Math.sin(t * 3 + n * 1.3)) * 0.7 : 0); }));
        k.S.box(g, 5.4, 0.15, 4.4, 0xf472b6, cx, 3.0, cz, { edges: false }); for (const [x, z] of [[-2.5, -2], [2.5, -2], [-2.5, 2], [2.5, 2]]) k.S.cyl(g, 0.1, 0.1, 2.9, 0xf472b6, cx + x, 0.14, cz + z, 5);
        break; }
      case 'ropes': {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) k.S.cyl(g, 0.14, 0.16, 4.2, 0x8b5a2b, cx - 3 + i * 2, 0.14, cz - 2 + j * 2, 6);
        for (const y of [1.6, 3.2]) { for (let i = 0; i < 4; i++) k.S.box(g, 0.06, 0.06, 4, 0xf5f5f4, cx - 3 + i * 2, y, cz, { edges: false }); for (let j = 0; j < 3; j++) k.S.box(g, 6, 0.06, 0.06, 0xf5f5f4, cx, y, cz - 2 + j * 2, { edges: false }); k.S.box(g, 1.8, 0.08, 1.8, 0xd6a35c, cx - 2, y - 0.05, cz - 1, { edges: false }); }
        // the beanstalk: a twisting green vine up the middle
        for (let n = 0; n < 14; n++) { const a = n * 0.7; k.S.ball(g, 0.45 - n * 0.015, 0x16a34a, cx + 3.6 + Math.cos(a) * 0.4, 0.4 + n * 0.45, cz + Math.sin(a) * 0.4, { edges: false }); }
        k.S.ball(g, 0.9, 0x22c55e, cx + 3.6, 6.8, cz, { edges: false });
        const kids = [0, 1, 2].map(n => { const m = k.ball(g, 0.25, [0xef4444, 0x3b82f6, 0xfacc15][n], cx, 1.9, cz, { edges: false }); return m; });
        add((t, dt, on) => { if (!on) return; kids.forEach((m, n) => { const q = (t * 0.25 + n / 3) % 1; m.position.set(cx - 3 + 6 * q, n === 1 ? 3.5 : 1.9, cz - 2 + 4 * ((q * 2) % 1)); }); });
        break; }
      case 'dig': {
        k.S.box(g, 5, 0.3, 4, 0xf4e3b5, cx, 0.14, cz); for (const [x, z] of [[-2.5, 0], [2.5, 0]]) k.S.box(g, 0.2, 0.5, 4.2, 0x8b5a2b, cx + x, 0.14, cz + z);
        for (let n = 0; n < 6; n++) k.S.box(g, 1.0, 0.14, 0.18, 0xfef3c7, cx - 1.5 + (n % 3) * 1.4, 0.45, cz - 0.8 + Math.floor(n / 3) * 1.6, { edges: false }).rotation.y = n;
        k.S.ball(g, 0.6, 0xfef3c7, cx + 1.6, 0.5, cz + 1.2, { edges: false });
        const sh = [[-1.2, 0.6], [0.8, -0.9]].map(([x, z]) => { const q = grp(cx + x, 0.45, cz + z); k.ball(q, 0.2, 0xc68642, 0, 0.7, 0, { edges: false }); k.box(q, 0.32, 0.4, 0.22, 0xf59e0b, 0, 0.25, 0, { edges: false }); const arm = new THREE.Group(); arm.position.set(0.2, 0.45, 0); q.add(arm); k.box(arm, 0.06, 0.06, 0.6, 0x78716c, 0, 0, 0.3, { edges: false }); return arm; });
        add((t, dt, on) => sh.forEach((a, n) => { a.rotation.x = on ? 0.3 + Math.sin(t * 4 + n * 2) * 0.5 : 0.3; }));
        break; }
      case 'swing': {
        const col = id === 'globe' ? 0x38bdf8 : 0xa16207;
        k.S.cyl(g, 0.4, 0.6, 5, id === 'globe' ? C.white : 0x65a30d, cx, 0.14, cz, 10);
        const top = grp(cx, 5.2, cz);
        k.cyl(top, 2.6, 2.6, 0.4, col, 0, 0, 0, 16); k.cone(top, 2.8, 1.2, id === 'globe' ? 0xe0f2fe : 0x84cc16, 0, 0.4, 0, 16);
        const seats = [];
        for (let n = 0; n < 10; n++) { const a = n / 10 * Math.PI * 2, s = new THREE.Group(); s.position.set(Math.cos(a) * 2.3, 0, Math.sin(a) * 2.3); s.rotation.y = -a; top.add(s);
          k.box(s, 0.03, 2.4, 0.03, 0x94a3b8, 0, -2.4, 0, { edges: false }); k.box(s, 0.4, 0.4, 0.4, [0xef4444, 0xfacc15, 0x3b82f6][n % 3], 0, -2.8, 0, { edges: false }); seats.push(s); }
        if (id === 'globe') { const glass = new THREE.Mesh(new THREE.SphereGeometry(4.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.18, depthWrite: false })); glass.position.set(cx, 0.14, cz); g.add(glass); }
        let sp2 = 0;
        add((t, dt, on) => { sp2 += ((on ? 1 : 0) - sp2) * dt; top.rotation.y += dt * 1.6 * sp2; for (const s of seats) s.rotation.x = -0.55 * sp2; });
        break; }
      case 'safari': {
        const pts = [];
        for (let n = 0; n < 10; n++) { const a = n / 10 * Math.PI * 2; pts.push(V(cx + Math.cos(a) * 4.2 * (1 + 0.15 * Math.sin(3 * a)), 0.18, cz + Math.sin(a) * 3.2)); }
        const curve = new THREE.CatmullRomCurve3(pts, true);
        const road = k.S.mesh(g, new THREE.TubeGeometry(curve, 60, 0.6, 4, true), 0xa16207, 0, 0, 0, { edges: false }); road.scale.y = 0.15;
        for (const [x, z, s] of [[0, 0, 1.2], [2, -1, 0.8]]) { k.S.box(g, 1.6 * s, 1.0 * s, 0.9 * s, 0x65a30d, cx + x, 0.6 * s, cz + z); k.S.box(g, 0.4 * s, 2.0 * s, 0.4 * s, 0x65a30d, cx + x + 0.7 * s, 1.2 * s, cz + z); k.S.box(g, 0.7 * s, 0.4 * s, 0.4 * s, 0x65a30d, cx + x + 1.0 * s, 3.1 * s, cz + z); for (const [lx, lz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) k.S.box(g, 0.25 * s, 0.6 * s, 0.25 * s, 0x4d7c0f, cx + x + lx * s, 0, cz + z + lz * s, { edges: false }); }
        const jeep = new THREE.Group(); g.add(jeep); k.box(jeep, 0.9, 0.5, 1.4, 0x15803d, 0, 0.2, 0); k.box(jeep, 0.9, 0.08, 1.0, 0xfef3c7, 0, 1.0, -0.1, { edges: false });
        let u = 0; const _t = V(0, 0, 0);
        add((t, dt, on) => { if (on) u = (u + dt * 0.1) % 1; const p = curve.getPointAt(u); jeep.position.copy(p); curve.getTangentAt(u, _t); jeep.lookAt(p.x + _t.x, p.y, p.z + _t.z); });
        break; }
      case 'show': {
        const col = { amphi: 0x65a30d, lagoon: 0x0f766e, icepalace: 0x7dd3fc }[id];
        if (r.indoor) { k.S.box(g, 6.5, 3.2, 5, 0xe0f2fe, cx, 0.14, cz); k.S.prism(g, 6.9, 1.8, 5.4, 0x7dd3fc, cx, 3.34, cz); for (const x of [-3.2, 3.2]) { k.S.cyl(g, 0.6, 0.6, 4.4, C.white, cx + x, 0.14, cz + 2.4, 8); k.S.cone(g, 0.8, 1.6, 0x38bdf8, cx + x, 4.54, cz + 2.4, 8); } k.sign(g, 'ICE PALACE', 4.2, 0.8, cx, 2.6, cz + 2.55, { bg: '#0369a1', fg: '#ffffff' }); break; }
        const { N } = frame(r), face = Math.atan2(-N[0], -N[1]); // the stage faces the plaza
        const sg = grp(); sg.rotation.y = face;
        k.S.box(sg, 5, 0.8, 2.4, col, 0, 0.14, -2.4); k.S.box(sg, 5.4, 2.8, 0.3, 0x1f2937, 0, 0.9, -3.6);
        for (let row = 0; row < 4; row++) for (let n = -3; n <= 3; n++) { const a = n * 0.2, rr = 2.0 + row * 1.0; const b = k.S.box(sg, 0.9, 0.3 + row * 0.25, 0.5, row % 2 ? 0xd6d3d1 : 0xa8a29e, Math.sin(a) * rr, 0.14, -2.4 + Math.cos(a) * rr + 1.2); b.rotation.y = a; }
        const act = k.ball(sg, 0.35, 0xf472b6, 0, 1.4, -2.4, { edges: false });
        add((t, dt, on) => { act.position.y = on ? 1.4 + Math.abs(Math.sin(t * 4)) * 0.5 : 1.2; act.position.x = on ? Math.sin(t) * 1.6 : 0; });
        break; }
      case 'tower': {
        const tall = id === 'orbit' ? 12 : 10;
        k.S.cyl(g, 0.45, 0.6, tall, id === 'orbit' ? 0xe5e7eb : 0x65a30d, cx, 0.14, cz, 10);
        if (id === 'brachio') { k.S.ball(g, 1.0, 0x65a30d, cx + 0.6, tall + 0.4, cz, { edges: false }); k.S.box(g, 3, 2, 2, 0x65a30d, cx, 0.14, cz); }
        else k.S.ball(g, 1.1, 0xf472b6, cx, tall + 0.6, cz, { edges: false });
        const ring = grp(cx, 1, cz); k.cyl(ring, 1.4, 1.4, 0.6, id === 'orbit' ? 0xf472b6 : 0xf59e0b, 0, 0, 0, 14);
        let ph = Math.random() * 6;
        add((t, dt, on) => { if (!on) { ring.position.y = 1; return; } ph += dt; const c = (ph % 6) / 6; ring.position.y = 1 + (c < 0.6 ? c / 0.6 : c < 0.7 ? 1 : Math.max(0, 1 - (c - 0.7) / 0.06)) * (tall - 2.5); });
        break; }
      case 'flume': {
        // Volcano Blast: a water coaster that climbs inside the volcano and splashes down
        k.S.cone(g, 3.4, 5.5, 0x78716c, cx - 2, 0.14, cz, 8); k.S.cone(g, 1.3, 1.0, 0xf97316, cx - 2, 5.0, cz, 8);
        const pts = []; for (let n = 0; n < 12; n++) { const a = n / 12 * Math.PI * 2; pts.push(V(cx + 1.5 + Math.cos(a) * 4.2, 0.4 + 3.6 * Math.max(0, Math.cos(a - 0.6)) ** 2, cz + Math.sin(a) * 3.4)); }
        const curve = new THREE.CatmullRomCurve3(pts, true);
        k.S.mesh(g, new THREE.TubeGeometry(curve, 90, 0.45, 6, true), 0x38bdf8, 0, 0, 0, { edges: false });
        for (let n = 0; n < 14; n++) { const p = curve.getPointAt(n / 14); if (p.y > 0.8) k.S.cyl(g, 0.1, 0.1, p.y - 0.4, 0x78716c, p.x, 0, p.z, 4, { edges: false }); }
        const boat = new THREE.Group(); g.add(boat); k.box(boat, 0.9, 0.5, 1.6, 0xf97316, 0, 0.1, 0);
        let u = 0; const _t = V(0, 0, 0);
        add((t, dt, on) => { if (on) u = (u + dt * 0.12) % 1; const p = curve.getPointAt(u); boat.position.copy(p); curve.getTangentAt(u, _t); boat.lookAt(p.x + _t.x, p.y + _t.y, p.z + _t.z); });
        break; }
      case 'splash': {
        k.S.cyl(g, 3.6, 3.6, 0.1, 0x7dd3fc, cx, 0.14, cz, 22, { edges: false });
        const jets = [];
        for (let n = 0; n < 8; n++) { const a = n / 8 * Math.PI * 2, j = k.cyl(g, 0.1, 0.18, 1, 0xe0f2fe, cx + Math.cos(a) * 2, 0.2, cz + Math.sin(a) * 2, 6, { edges: false }); jets.push(j); }
        k.S.ball(g, 1.0, 0x38bdf8, cx, 0.6, cz, { edges: false }); k.S.cone(g, 0.6, 1.0, 0x0ea5e9, cx, 1.2, cz, 6);
        add((t, dt, on) => jets.forEach((j, n) => { const h = on ? 0.4 + 1.4 * Math.abs(Math.sin(t * 2 + n)) : 0.1; j.scale.y = h; j.position.y = 0.2 + h / 2 - 0.5; }));
        break; }
      case 'galleon': case 'pendulum': {
        const big = r.kind === 'pendulum', hgt = big ? 8 : 5.5;
        for (const s of [-1, 1]) for (const dz of [-1.4, 1.4]) { const leg = k.S.box(g, 0.35, hgt + 0.4, 0.35, big ? 0x1c1917 : 0x475569, cx + s * 1.8, 0, cz + dz); leg.rotation.z = s * 0.22; }
        k.S.box(g, 0.4, 0.4, 3.4, big ? 0x1c1917 : 0x475569, cx, hgt, cz);
        const arm = grp(cx, hgt, cz);
        if (big) { k.box(arm, 0.4, hgt - 1.2, 0.4, 0xf97316, 0, -(hgt - 1.2), 0); const disc = new THREE.Group(); disc.position.y = -hgt + 0.9; arm.add(disc); k.cyl(disc, 2.0, 2.0, 0.5, 0x7c2d12, 0, 0, 0, 16); for (let n = 0; n < 12; n++) { const a = n / 12 * Math.PI * 2; k.box(disc, 0.3, 0.6, 0.3, 0xf97316, Math.cos(a) * 1.7, 0.5, Math.sin(a) * 1.7, { edges: false }); } arm.userData.disc = disc;
          k.S.ball(g, 0.7, 0xf97316, cx, hgt + 0.7, cz, { edges: false }); }
        else { for (const s of [-1, 1]) { const b = k.box(arm, 0.15, hgt - 1.2, 0.15, 0x475569, s * 1.2, -(hgt - 1.2), 0, { edges: false }); b.rotation.z = -s * 0.25; }
          k.box(arm, 1.6, 1.0, 5, 0x7c2d12, 0, -hgt + 0.6, 0); k.cyl(arm, 0.08, 0.08, 2.2, 0x451a03, 0, -hgt + 1.6, 0, 4, { edges: false }); k.box(arm, 0.05, 1.2, 1.6, C.white, 0, -hgt + 2.4, 0, { edges: false }); }
        let ph = Math.random() * 6, amp = 0;
        add((t, dt, on) => { amp += ((on ? (big ? 1.9 : 1.1) : 0) - amp) * dt * 0.5; ph += dt * (big ? 1.0 : 1.2); arm.rotation.x = Math.sin(ph) * amp; if (arm.userData.disc && on) arm.userData.disc.rotation.y += dt * 2; });
        break; }
      case 'rapids': {
        const pts = []; for (let n = 0; n < 12; n++) { const a = n / 12 * Math.PI * 2; pts.push(V(cx + Math.cos(a) * 4.4 * (1 + 0.18 * Math.sin(2 * a)), 0.3, cz + Math.sin(a) * 3.2 * (1 + 0.1 * Math.cos(3 * a)))); }
        const curve = new THREE.CatmullRomCurve3(pts, true);
        const ch = k.S.mesh(g, new THREE.TubeGeometry(curve, 80, 0.8, 6, true), 0x4f9fe0, 0, 0, 0, { edges: false }); ch.scale.y = 0.35;
        for (const [x, z] of [[0, 0], [-1, 0.8]]) k.S.box(g, 1.4, 1.0, 0.6, 0x78350f, cx + x, 0.14, cz + z).rotation.y = 0.6; // a wrecked hull
        k.S.cyl(g, 0.1, 0.1, 2.6, 0x451a03, cx + 0.4, 0.14, cz - 0.2, 4).rotation.z = 0.5;
        const rafts = [0, 1, 2].map(n => { const b = k.cyl(g, 0.6, 0.6, 0.35, [0xf59e0b, 0xef4444, 0x22c55e][n], 0, 0, 0, 10); return b; });
        let u = 0;
        add((t, dt, on) => { if (on) u = (u + dt * 0.08) % 1; rafts.forEach((b, n) => { const p = curve.getPointAt((u + n / 3) % 1); b.position.set(p.x, 0.2, p.z); b.rotation.y += on ? dt * 2 : 0; }); });
        break; }
      case 'town': {
        for (let n = 0; n < 4; n++) { const x = cx - 3.6 + n * 2.4, z = cz + (n % 2 ? 0.8 : -0.6); k.S.box(g, 2, 2 + (n % 2), 1.8, [0xa8a29e, 0x78716c, 0x57534e, 0x8b7d6b][n], x, 0.14, z); k.S.box(g, 2.1, 0.5, 2.0, 0x44403c, x, 2.14 + (n % 2), z, { edges: false }); k.S.box(g, 0.6, 0.6, 0.05, 0xfde68a, x, 1.2, z + 0.92, { edges: false }); }
        const ghost = k.ball(g, 0.5, 0xf8fafc, cx, 2.6, cz + 2, { edges: false });
        add((t) => { ghost.position.set(cx + Math.sin(t * 0.7) * 3, 2.4 + Math.sin(t * 2) * 0.4, cz + 1.8); });
        break; }
      case 'manor': {
        k.S.box(g, 6, 3.4, 4, 0x57534e, cx, 0.14, cz); k.S.box(g, 4.4, 2.4, 3.4, 0x44403c, cx, 3.54, cz); k.S.prism(g, 4.8, 1.8, 3.8, 0x1c1917, cx, 5.94, cz);
        k.S.cyl(g, 0.9, 0.9, 7.5, 0x44403c, cx + 3, 0.14, cz - 1.4, 8); k.S.cone(g, 1.2, 2.2, 0x1c1917, cx + 3, 7.64, cz - 1.4, 8);
        for (const [x, y] of [[-1.8, 1.4], [0, 1.4], [1.8, 1.4], [-1.2, 4.4], [1.2, 4.4]]) k.S.box(g, 0.7, 0.9, 0.06, 0xa855f7, cx + x, y, cz + 2.02, { edges: false, emissive: 0x6b21a8 });
        const bat = grp(); k.box(bat, 0.9, 0.08, 0.3, 0x111827, 0, 0, 0, { edges: false });
        add((t) => { const a = t * 1.3; bat.position.set(cx + 3 + Math.cos(a) * 2.2, 7.2 + Math.sin(t * 5) * 0.25, cz - 1.4 + Math.sin(a) * 2.2); bat.rotation.y = -a; bat.scale.x = 0.6 + Math.abs(Math.sin(t * 12)) * 0.5; });
        break; }
      case 'lodge': {
        k.S.box(g, 5, 2.4, 3.6, 0x92400e, cx, 0.14, cz); k.S.prism(g, 5.4, 1.8, 4.2, C.white, cx, 2.54, cz); k.S.box(g, 0.6, 2.2, 0.6, 0x78716c, cx + 1.8, 2.6, cz - 1);
        k.sign(g, 'COCOA LODGE', 3.4, 0.6, cx, 1.8, cz + 1.9, { bg: '#7c2d12', fg: '#ffffff' });
        const puffs = [0, 1, 2].map(() => k.ball(g, 0.35, 0xe5e7eb, cx + 1.8, 5, cz - 1, { edges: false }));
        add((t) => puffs.forEach((m, n) => { const q = (t * 0.35 + n / 3) % 1; m.position.set(cx + 1.8 + q * 0.8, 4.9 + q * 2.4, cz - 1 - q * 0.4); m.scale.setScalar(0.6 + q * 1.1); }));
        break; }
      case 'chute': {
        // Frostbite Plunge: a boat hauled up a tall icy ramp, then a big splash into the pool
        const { N, T } = frame(r); const ang = Math.atan2(T[0], T[1]);
        const c = grp(); c.rotation.y = ang;
        k.S.box(c, 2.4, 6.5, 2.4, 0xbae6fd, 0, 0.14, -4);
        const ramp = k.S.box(c, 1.6, 0.3, 8.6, 0x7dd3fc, 0, 3.1, 0.2); ramp.rotation.x = 0.7;
        k.S.cyl(c, 3.0, 3.0, 0.12, 0x4f9fe0, 0, 0.14, 4.4, 18, { edges: false });
        for (const s of [-1, 1]) k.S.box(c, 0.12, 0.6, 8.6, 0xe0f2fe, s * 0.85, 3.3, 0.2, { edges: false }).rotation.x = 0.7;
        const boat = k.box(c, 1.2, 0.6, 1.8, 0x2563eb, 0, 6.6, -3.4);
        let ph = Math.random() * 5;
        add((t, dt, on) => { if (!on) return; ph = (ph + dt) % 5; const q = ph / 5; if (q < 0.5) { boat.position.set(0, 6.6, -3.4); boat.rotation.x = 0; } else if (q < 0.65) { const s = (q - 0.5) / 0.15; boat.position.set(0, 6.6 - s * 6.3, -3.4 + s * 7.4); boat.rotation.x = 0.7; } else { boat.position.set(0, 0.3, 4.0 + Math.sin((q - 0.65) * 20) * 0.2); boat.rotation.x = 0; } });
        break; }
      case 'bobsled': case 'slide': {
        const sled = r.kind === 'bobsled', { N, T } = frame(r);
        const pts = []; for (let n = 0; n <= 10; n++) { const q = n / 10, u = Math.sin(q * Math.PI * 2.2) * 3.2, v = -4.6 + q * 9.2; pts.push(V(cx + T[0] * u + N[0] * v, 0.4 + (1 - q) * (sled ? 5.4 : 4.4), cz + T[1] * u + N[1] * v)); }
        const curve = new THREE.CatmullRomCurve3(pts);
        k.S.mesh(g, new THREE.TubeGeometry(curve, 80, sled ? 0.55 : 0.4, 6, false), sled ? 0xe2e8f0 : 0x7c3aed, 0, 0, 0, { edges: false });
        for (let n = 0; n < 9; n++) { const p = curve.getPointAt(n / 9); k.S.cyl(g, 0.1, 0.1, p.y - 0.3, 0x94a3b8, p.x, 0, p.z, 4, { edges: false }); }
        { const p = pts[0]; k.S.box(g, 2.2, p.y, 2.2, sled ? 0xbae6fd : 0xa8a29e, p.x, 0, p.z); }
        const car = k.box(g, 0.6, 0.4, 1.1, sled ? 0xdc2626 : 0xfacc15, 0, 0, 0);
        let u = 0; const _t = V(0, 0, 0);
        add((t, dt, on) => { if (on) u = (u + dt * (sled ? 0.3 : 0.18)) % 1; const p = curve.getPointAt(u); car.position.set(p.x, p.y + 0.1, p.z); curve.getTangentAt(u, _t); car.lookAt(p.x + _t.x, p.y + _t.y, p.z + _t.z); });
        break; }
      case 'bounce': {
        const d = k.ball(g, 2.4, 0xe5e7eb, cx, 1.4, cz, { edges: false }); d.scale.set(1.2, 0.7, 1.2);
        for (const [x, z, s] of [[0.8, 0.4, 0.5], [-0.9, -0.3, 0.4], [0.2, -1.0, 0.35]]) k.S.ball(g, s, 0xcbd5e1, cx + x, 2.7, cz + z, { edges: false });
        add((t, dt, on) => { const b = on ? Math.abs(Math.sin(t * 5)) * 0.08 : 0; d.scale.set(1.2 + b, 0.7 - b, 1.2 + b); });
        break; }
      case 'sim': {
        k.S.box(g, 5.2, 3.2, 4, 0x1e1b4b, cx, 0.14, cz); k.S.dome(g, 2.0, 0x67e8f9, cx, 3.34, cz, 12);
        k.sign(g, 'STARFIGHTER', 3.8, 0.7, cx, 2.4, cz + 2.05, { bg: '#312e81', fg: '#67e8f9' });
        const pod = k.box(g, 1.8, 0.9, 1.2, 0xe5e7eb, cx + 3.2, 1.0, cz); k.S.cyl(g, 0.2, 0.3, 1.0, 0x475569, cx + 3.2, 0.14, cz, 6);
        add((t, dt, on) => { if (on) { pod.rotation.x = Math.sin(t * 2.3) * 0.25; pod.rotation.z = Math.sin(t * 1.7) * 0.3; } });
        break; }
      case 'arena': {
        k.S.box(g, 6.5, 3, 4.6, 0x111827, cx, 0.14, cz);
        for (const y of [0.8, 2.6]) k.S.box(g, 6.6, 0.12, 4.7, 0x22d3ee, cx, y, cz, { edges: false, emissive: 0x0e7490 });
        k.sign(g, 'LASER TAG', 3.6, 0.7, cx, 1.4, cz + 2.36, { bg: '#111827', fg: '#22d3ee' });
        const beams = grp(cx, 3.3, cz); for (const [col, a] of [[0x22d3ee, 0], [0xf43f5e, Math.PI / 2]]) k.box(beams, 5.6, 0.06, 0.06, col, 0, 0, 0, { edges: false, emissive: col }).rotation.y = a;
        add((t, dt, on) => { beams.rotation.y += dt * (on ? 1.6 : 0.3); });
        break; }
      case 'dome': {
        k.S.cyl(g, 4.2, 4.4, 0.4, 0x312e81, cx, 0.14, cz, 20); k.S.dome(g, 4.0, 0x1e1b4b, cx, 0.54, cz, 16);
        const halo = k.mesh(g, new THREE.TorusGeometry(4.3, 0.18, 6, 32), 0xc084fc, cx, 1.2, cz, { edges: false, emissive: 0x7e22ce }); halo.rotation.x = Math.PI / 2;
        add((t, dt, on) => { halo.rotation.z += dt * (on ? 0.8 : 0); halo.position.y = 1.2 + Math.sin(t) * 0.3; });
        break; }
      case 'festhaus': {
        k.S.box(g, 8, 3.2, 5, 0xfffbeb, cx, 0.14, cz - 1);
        for (let n = -3; n <= 3; n++) k.S.box(g, 0.18, 3.2, 0.06, 0x78350f, cx + n * 1.2, 0.14, cz + 1.52, { edges: false });
        k.S.box(g, 8, 0.18, 0.06, 0x78350f, cx, 1.8, cz + 1.52, { edges: false });
        k.S.prism(g, 8.6, 2.6, 5.6, 0xb91c1c, cx, 3.34, cz - 1);
        k.sign(g, 'FESTHAUS', 4.2, 0.8, cx, 3.6, cz + 1.75, { bg: '#78350f', fg: '#fde68a' });
        { const pz = grp(cx, 6.6, cz - 1); k.S.cyl(g, 0.06, 0.06, 1.0, 0x78350f, cx, 5.7, cz - 1, 4, { edges: false }); k.mesh(pz, new THREE.TorusGeometry(0.55, 0.16, 6, 16), 0xb45309, -0.35, 0, 0, { edges: false }); k.mesh(pz, new THREE.TorusGeometry(0.55, 0.16, 6, 16), 0xb45309, 0.35, 0, 0, { edges: false });
          add((t, dt) => { pz.rotation.y += dt * 0.8; }); }
        for (const x of [-2.6, 0, 2.6]) { k.S.box(g, 1.8, 0.7, 0.8, 0x92400e, cx + x, 0.14, cz + 3.2); k.S.cyl(g, 0.05, 0.05, 2, 0x6b7280, cx + x, 0.14, cz + 3.2, 4, { edges: false }); k.S.cone(g, 1.1, 0.5, [0xffffff, 0x2563eb][(x > 0) | 0], cx + x, 2.1, cz + 3.2, 8); }
        break; }
      case 'laugh': {
        k.S.box(g, 6.5, 3.8, 4.4, 0x7c3aed, cx, 0.14, cz - 0.6);
        k.S.box(g, 6.9, 0.5, 4.8, 0xfacc15, cx, 3.94, cz - 0.6);
        k.sign(g, 'LAUGH FACTORY', 5.4, 1.0, cx, 2.5, cz + 1.65, { bg: '#facc15', fg: '#4c1d95' });
        for (let n = 0; n < 9; n++) k.S.ball(g, 0.14, 0xfde68a, cx - 2.6 + n * 0.65, 3.6, cz + 1.65, { edges: false, emissive: 0xfacc15 });
        const face = grp(cx, 5.2, cz - 0.6); k.ball(face, 0.8, 0xfacc15, 0, 0, 0, { edges: false }); for (const dx of [-0.28, 0.28]) k.ball(face, 0.12, 0x111827, dx, 0.2, 0.72, { edges: false }); k.box(face, 0.6, 0.1, 0.1, 0x111827, 0, -0.25, 0.75, { edges: false });
        add((t, dt, on) => { face.position.y = 5.0 + Math.abs(Math.sin(t * 2.5)) * 0.6; face.rotation.z = Math.sin(t * 2.5) * 0.15; });
        break; }
      case 'stall': case 'shop': case 'arcade': {
        const col = { stall: 0xef4444, shop: 0xec4899, arcade: 0x3b82f6 }[r.kind], label = { stall: 'FOOD', shop: 'SOUVENIRS', arcade: 'ARCADE' }[r.kind];
        for (const dx of r.kind === 'stall' ? [-2.2, 2.2] : [0]) { const w = r.kind === 'stall' ? 3.2 : 5;
          k.S.box(g, w, 2.2, 2.4, 0xfde7c7, cx + dx, 0.14, cz); for (let n = 0; n < 6; n++) k.S.box(g, w / 6, 0.14, 2.9, n % 2 ? C.white : col, cx + dx - w / 2 + w / 12 + n * w / 6, 2.34, cz + 0.2, { edges: false });
          k.sign(g, label, Math.min(w - 0.4, 3.2), 0.6, cx + dx, 2.7, cz + 1.3, { bg: `#${col.toString(16).padStart(6, '0')}`, fg: '#ffffff' }); }
        break; }
      case 'gate': {
        k.S.box(g, 4.4, 2.6, 3, 0xfef3c7, cx, 0.14, cz); k.S.prism(g, 4.8, 1.2, 3.4, 0xbe123c, cx, 2.74, cz);
        k.sign(g, 'GUEST SERVICES', 3.8, 0.6, cx, 1.9, cz + 1.55, { bg: '#be123c', fg: '#ffffff' });
        break; }
    }
  }
  // the dragon's lair, the little dipper's station: a coaster also gets its land's theming piece
  function buildRides() {
    ridesG.clear(); anims = [];
    for (const r of RIDES) if (owned(r.id) && landOpen(r.land)) buildRide(ridesG, r, anims);
    bakeStatic(ridesG);
  }

  // ---------- tags: a price on attractions for sale; the wait time, or a problem, on built ones ----------
  const tags = RIDES.map(r => { const t = css('', 'aqtag'); const [x, z] = W(r.x, r.y + 70); t.position.set(x, 0.5, z); mapG.add(t); return t; });
  const banners = Object.fromEntries(Object.entries(LANDS).map(([id, L]) => { const t = css('', 'aqtag zban'); const p = id === 'plaza' ? at(115, 270) : at((RI + 0.97 * (HR - RI)) * Math.cos(30 * RAD), L.dir); const [x, z] = W(...p); t.position.set(x, 1.4, z); mapG.add(t); return [id, t]; }));
  const waitMin = id => { const q = Q[id]; const r = rideById[id]; return q?.length ? Math.round(Math.ceil(q.length / capOf(r)) * r.cyc * MIN) : 0; };
  function retag() {
    RIDES.forEach((r, i) => {
      if (r.kind === 'gate') return setTag(tags[i], '');
      if (!landOpen(r.land)) return setTag(tags[i], '');
      if (!owned(r.id)) return setTag(tags[i], `<i>${kfmt(r.price)}</i>`);
      const st = A.rides[r.id];
      if (st.broken) return setTag(tags[i], '<b style="background:#e5484d;color:#fff">&#128295; broken</b>');
      if (!staffed.has(r.id)) return setTag(tags[i], `<b style="background:#6b7280;color:#fff">${r.show ? 'needs an entertainer' : r.spend ? 'needs a vendor' : 'needs an operator'}</b>`);
      if (r.spend) return setTag(tags[i], '');
      const w = waitMin(r.id); setTag(tags[i], w >= 5 ? `<b style="background:${w > 45 ? '#e5484d' : w > 20 ? '#f59e0b' : '#16a34a'};color:#fff">${w} min</b>` : '');
    });
    for (const [id, L] of Object.entries(LANDS)) { const locked = !landOpen(id);
      setTag(banners[id], `<b style="background:${locked ? '#6b7280' : L.ban};color:#fff;font-size:13px;letter-spacing:.5px">${locked ? '&#128274; ' : ''}${L.short}</b>${locked ? `<i>${kfmt(L.permit)} permit</i>` : ''}`); }
  }
  function repaint() {
    if (terrain) { mapG.remove(terrain); terrain.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); }
    terrain = buildTerrain(); mapG.add(terrain);
    buildRides(); restaff(); retag(); buildRoom();
  }
  // a clickable shape over every cell; the hover glow uses the same shapes
  const cellGeo = cells.map(c => { const sh = new THREE.Shape(c.map(p => { const [x, z] = W(p[0], p[1]); return new THREE.Vector2(x, -z); })); return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); });
  RIDES.forEach((r, i) => { const m = new THREE.Mesh(cellGeo[i], HIT_MAT); m.position.y = 0.2; m.userData.act = { i }; mapG.add(m); hits.push(m); });
  const glow = new THREE.Mesh(cellGeo[0], new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  glow.position.y = 0.21; glow.visible = false; mapG.add(glow);
  const pick = new THREE.Mesh(cellGeo[0], new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  pick.position.y = 0.22; pick.visible = false; mapG.add(pick);

  // ---------- Main Street up close: the plaza built out bigger, with people instead of dots ----------
  const K = 1.6;
  const roomG = new THREE.Group(); roomG.rotation.y = Math.PI / 4; roomG.visible = false; scene.add(roomG);
  const inner = new THREE.Group(); inner.scale.setScalar(K); roomG.add(inner);
  let roomAnims = [];
  const roomHits = [];
  const inPlazaW = (x, z) => inPoly([x * 20 + CX, z * 20 + CY], hexAt(RI + 60));
  function buildRoom() {
    inner.clear(); roomAnims = []; for (const m of roomHits) roomG.remove(m); roomHits.length = 0;
    const g = new THREE.Group(); inner.add(g);
    k.box(g, 120, 0.3, 120, C.grass, 0, -0.6, 0, { edges: false }).castShadow = false;
    const big = hexAt(RI + 150);
    RIDES.forEach((r, i) => { if (r.land === 'plaza') return; const poly = clipConvex(inset(cells[i], 12), big); if (poly.length < 3) return; slab(landOpen(r.land) ? k : kl, g, poly, parseInt(LANDS[r.land].col[i % 4].slice(1), 16), -0.1, 0.2); });
    slab(k, g, hexAt(RI + 10), 0xf1e2c2, -0.12, 0.14, false);
    RIDES.forEach((r, i) => { if (r.land === 'plaza') slab(k, g, inset(cells[i], 9), 0xead9bb, 0, 0.03); });
    // the paths, flowerbeds, lamps and benches
    for (const [ia, ib] of graph.edges()) { const a = graph.nodes[ia], b = graph.nodes[ib]; if (!inPoly(a, hexAt(RI + 40)) && !inPoly(b, hexAt(RI + 40))) continue;
      const [ax, az] = W(...a), [bx, bz] = W(...b), len = Math.hypot(bx - ax, bz - az); const m = k.box(g, 1.2, 0.04, len + 1.2, 0xf6ecd6, (ax + bx) / 2, 0.05, (az + bz) / 2, { edges: false }); m.rotation.y = Math.atan2(bx - ax, bz - az); m.castShadow = false; }
    let sd = 5; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 40; n++) { const [x, y] = at(60 + rr() * 260, rr() * 360); if (RIDES.some(r => r.land === 'plaza' && owned(r.id) && Math.hypot(r.x - x, r.y - y) < 120) || graph.nodes.some(p => Math.hypot(p[0] - x, p[1] - y) < 30)) continue; const [wx, wz] = W(x, y);
      if (n % 3 === 0) k.S.tree(g, wx, wz, 0.6, 0.03); else if (n % 3 === 1) { k.S.cyl(g, 0.6, 0.65, 0.2, 0x86b85a, wx, 0.03, wz, 10); for (let f = 0; f < 4; f++) k.S.ball(g, 0.12, [0xf43f5e, 0xfacc15, 0xa855f7, 0xffffff][f], wx - 0.3 + f * 0.2, 0.28, wz, { edges: false }); }
      else { k.S.cyl(g, 0.04, 0.04, 1.6, 0x1f2937, wx, 0.03, wz, 4, { edges: false }); k.S.ball(g, 0.18, 0xfde68a, wx, 1.7, wz, { edges: false }); } }
    for (const r of RIDES) if (r.land === 'plaza' && owned(r.id)) buildRide(g, r, roomAnims);
    bakeStatic(g);
    for (const r of RIDES) if (r.land === 'plaza') { const [x, z] = W(r.x, r.y); const m = new THREE.Mesh(new THREE.BoxGeometry(9 * K, 4, 9 * K), HIT_MAT); m.position.set(x * K, 2, z * K); m.userData.act = { i: IDX[r.id], rx: x * K, rz: z * K, r: 6 }; roomG.add(m); roomHits.push(m); }
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }));
  ring.visible = false; roomG.add(ring);
  const gk = branchKiosk(game, 'themepark', { x: W(...at(150, 100))[0], z: W(...at(150, 100))[1], scale: 0.9 }); mapG.add(gk.g);
  const rgk = branchKiosk(game, 'themepark', { x: W(...at(150, 100))[0] * K, z: W(...at(150, 100))[1] * K, scale: 1.4 }); roomG.add(rgk.g);

  // ---------- people ----------
  const kp = makeKit(false);
  function personModel(shirt, hat, parent) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    kp.S.box(body, 0.22, 0.8, 0.26, 0x334155, -0.14, 0, 0, { edges: false }); kp.S.box(body, 0.22, 0.8, 0.26, 0x334155, 0.14, 0, 0, { edges: false });
    kp.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0, { edges: false });
    kp.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0, { edges: false });
    if (hat != null) kp.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    bakeStatic(body); g.userData.body = body; g.visible = false; parent.add(g); return g;
  }
  const crowd = [...Array(160)].map(() => personModel(SHIRTS[Math.floor(Math.random() * SHIRTS.length)], null, roomG));
  const freeCrowd = crowd.map((_, i) => i).reverse();
  const MAXV = 1500; // the most visitors inside the park at once
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.33, 8, 6), new THREE.MeshLambertMaterial(), MAXV);
  dots.count = 0; dots.frustumCulled = false; mapG.add(dots);
  { const c = new THREE.Color(); for (let n = 0; n < MAXV; n++) dots.setColorAt(n, c.setHex(DOT_COLS[n % DOT_COLS.length])); }
  const nodeAt = (x, z) => { let best = graph.gate, bd = 1e9; for (const i of graph.reach) { const [nx, nz] = graph.wn[i], d = Math.hypot(nx - x, nz - z); if (d < bd) { bd = d; best = i; } } return best; };
  const lineSpot = (i, n = 0) => { const [nx, nz] = graph.wn[graph.view[i]], [ex, ez] = W(RIDES[i].x, RIDES[i].y), dx = ex - nx, dz = ez - nz, d = Math.hypot(dx, dz) || 1, k2 = Math.min(0.5, 1.2 + (n % 30) * 0.12) / d * 3;
    return [nx + dx * Math.min(0.45, k2 * 0.2) + (Math.random() - 0.5) * 1.4, nz + dz * Math.min(0.45, k2 * 0.2) + (Math.random() - 0.5) * 1.4]; };

  // staff: little people on the map; in Main Street they're people too
  const staff = [];
  function spawnStaff(id, land) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const col = TOKEN[id];
    k.S.box(body, 0.22, 0.8, 0.26, 0x334155, -0.14, 0, 0, { edges: false }); k.S.box(body, 0.22, 0.8, 0.26, 0x334155, 0.14, 0, 0, { edges: false });
    k.S.box(body, 0.64, 0.82, 0.38, col, 0, 0.8, 0, { edges: false });
    k.S.ball(body, id === 'character' ? 0.5 : 0.31, id === 'character' ? 0xfacc15 : [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, id === 'character' ? 2.05 : 1.92, 0, { edges: false });
    if (id === 'character') for (const s of [-1, 1]) k.S.ball(body, 0.22, 0x1f2937, s * 0.35, 2.5, 0, { edges: false });
    else k.S.box(body, 0.62, 0.14, 0.62, id === 'manager' ? 0xfacc15 : id === 'mechanic' ? 0xf97316 : col, 0, 2.18, 0, { edges: false });
    if (id === 'janitor') k.S.cyl(body, 0.05, 0.05, 1.6, 0x78350f, 0.45, 0.1, 0.15, 6, { edges: false });
    if (id === 'mechanic') k.S.box(body, 0.34, 0.28, 0.2, 0xdc2626, 0.45, 0.7, 0.1, { edges: false });
    bakeStatic(body); g.userData.body = body; g.scale.setScalar(1.05); mapG.add(g);
    const start = graph.wn[graph.gate];
    const a = { id, land, mesh: g, x: start[0], z: start[1], node: graph.gate, path: [], task: null, wait: Math.random() * 2, post: null };
    a.body = personModel(col, id === 'manager' ? null : col, roomG);
    staff.push(a); return a;
  }
  for (const s of TP_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  for (const land of ['plaza', ...LAND_IDS]) for (let n = 0; n < A.ops[land]; n++) spawnStaff('operator', land);
  function goTo(a, to, spot) {
    const r = graph.route(a.node, to);
    a.path = r.slice(r[0] === a.node ? 1 : 0).map(i => ({ x: graph.wn[i][0], z: graph.wn[i][1], i }));
    if (spot) a.path.push({ x: spot[0], z: spot[1], i: to });
  }
  function step(a, dt, speed) {
    if (!a.path.length) return true;
    const t = a.path[0], dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz), s = speed * dt;
    if (d <= s) { a.x = t.x; a.z = t.z; a.node = t.i; a.path.shift(); } else { a.x += dx / d * s; a.z += dz / d * s; a.dir = Math.atan2(dx, dz); }
    return !a.path.length;
  }

  // ---------- visitors ----------
  const visitors = [];
  const Q = {}; // ride id -> visitors waiting in line
  const RUN = {}; // ride id -> { t: time to the next cycle, on: riders now riding }
  let stats = freshStats(), bgCash = 0, bgT = 10, gateAcc = 0;
  function freshStats() { return { pass: 0, fastpass: 0, food: 0, shops: 0, photos: 0, lockers: 0, season: 0, spent: 0, visitors: 0, satSum: 0, satN: 0, bus: 0, rides: 0, skipped: 0, breakdowns: 0, shows: 0, tourists: 0 }; }
  function earn(n, key) { S.cash += n; stats[key] += n; if (!active) bgCash += n; }
  const TYPES = [['family', 0.5], ['teen', 0.25], ['thrill', 0.25]];
  const LIKE = { family: [1.6, 1.2, 0.3], teen: [0.2, 1.0, 1.4], thrill: [0.05, 0.6, 2.2] };
  const appeal = r => (4 + r.price / 30000) * (r.star ? 1.6 : 1) * (r.big ? 1.3 : 1);
  const totalAppeal = () => ownedList().filter(r => isRide(r)).reduce((s, r) => s + appeal(r) * (A.rides[r.id].broken ? 0.5 : 1), 0);
  const patience = v => (v.type === 'thrill' ? 60 : v.type === 'teen' ? 50 : 40) + (A.up.shade ? 15 : 0);
  function pickRide(v, exclude) {
    const pool = ownedList().filter(r => isRide(r) && !exclude.has(r.id) && staffed.has(r.id) && !A.rides[r.id].broken);
    if (!pool.length) return null;
    const ws = pool.map(r => appeal(r) * LIKE[v.type][r.thrill] * (r.show ? 0.8 : 1) * (A.up.app ? Math.max(0.15, 1 - waitMin(r.id) / 90) : 1));
    let x = Math.random() * ws.reduce((s, w) => s + w, 0), j = 0; while (j < pool.length - 1 && (x -= ws[j]) > 0) j++;
    return pool[j];
  }
  function spendStop(kind) { // food or a shop that's open
    const pool = ownedList().filter(r => r.spend && staffed.has(r.id) && (kind === 'food' ? ['festhaus', 'food', 'cocoa'].includes(r.id) : ['souvenir', 'arcade'].includes(r.id)));
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  }
  function spawnVisitor(from) {
    if (visitors.length >= MAXV - 10) return;
    let x = Math.random(), type = 'family'; for (const [t, p] of TYPES) { if ((x -= p) < 0) { type = t; break; } }
    const v = { x: graph.wn[graph.street][0] + (Math.random() - 0.5) * 6, z: graph.wn[graph.street][1] + 1.5, node: graph.street, path: [], state: 'in', t: 0, sat: 0, satN: 0, rides: 0, type, done: new Set(),
      off: [(Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9], col: Math.floor(Math.random() * 1000), from, fp: false,
      want: 4 + Math.floor(Math.random() * 4) + (attractions() > 20 ? 2 : 0) + (A.up.fireworks ? 1 : 0) };
    v.path = [{ x: graph.wn[graph.street][0], z: graph.wn[graph.street][1], i: graph.street }];
    goToAfter(v, graph.gate);
    visitors.push(v);
  }
  function goToAfter(v, to) { const r = graph.route(v.path.at(-1)?.i ?? v.node, to); for (const i of r.slice(1)) v.path.push({ x: graph.wn[i][0], z: graph.wn[i][1], i }); }
  function leave(v) { v.state = 'out'; goTo(v, graph.gate); goToAfter(v, graph.street); }
  function next(v) {
    if (closing() || v.rides >= v.want) { const s = v.rides >= 2 && !v.shopped && Math.random() < 0.35 * (A.staff.character ? 1.3 : 1) ? spendStop('shop') : null;
      if (s && !closing()) { v.shopped = true; v.stop = s; v.state = 'walk'; goTo(v, graph.view[IDX[s.id]], lineSpot(IDX[s.id])); return; }
      leave(v); return; }
    let r = null;
    if (v.rides >= 3 && !v.ate && Math.random() < 0.7) { r = spendStop('food'); v.ate = true; }
    if (!r && v.rides >= 2 && !v.played && Math.random() < 0.12) { r = spendStop('shop'); v.played = true; }
    if (!r) r = pickRide(v, v.done);
    if (!r) { if (v.done.size) { v.done.clear(); r = pickRide(v, v.done); } if (!r) { leave(v); return; } }
    v.stop = r; v.state = 'walk';
    goTo(v, graph.view[IDX[r.id]], lineSpot(IDX[r.id], (Q[r.id] || []).length));
  }
  function arrive(v) {
    if (v.state === 'in') {
      if (!crewReady() || closing()) { v.state = 'out'; goToAfter(v, graph.street); return; }
      const tour = v.from === 'air';
      earn(Math.round(pass() * (tour ? 1.2 : 1)), 'pass'); stats.visitors++; if (tour) stats.tourists++;
      if (A.up.fastpass && Math.random() < 0.2) { v.fp = true; earn(25, 'fastpass'); }
      if (A.up.lockers && Math.random() < 0.16) earn(4, 'lockers');
      next(v); return;
    }
    if (v.state === 'walk' && closing() && !v.stop?.spend) { leave(v); return; }
    if (v.state === 'walk') {
      const r = v.stop;
      if (!owned(r.id) || !staffed.has(r.id) || A.rides[r.id].broken) { v.sat += 0.3; v.satN += 0.5; v.done.add(r.id); next(v); return; }
      if (r.spend) {
        const ms = r.land === 'plaza' && A.up.parade ? 1.15 : 1;
        const n = Math.round(r.spend * ms * (r.id === 'souvenir' && A.staff.character ? 1.2 : 1));
        earn(n, r.id === 'souvenir' || r.id === 'arcade' ? 'shops' : 'food');
        if (!(r.id === 'souvenir' || r.id === 'arcade')) { stats.spent += Math.round(n * (deal('wh') ? 0.25 : 0.35)); S.cash -= Math.round(n * (deal('wh') ? 0.25 : 0.35)); A.litter = Math.min(100, A.litter + 0.15); }
        v.state = 'view'; v.t = r.id === 'festhaus' ? 9 : 4; return;
      }
      const w = waitMin(r.id);
      if (!v.fp && w > patience(v)) { stats.skipped++; v.sat += 0.35; v.satN += 0.6; v.done.add(r.id); next(v); return; }
      (Q[r.id] ||= []);
      if (v.fp) { const at2 = Q[r.id].findIndex(q => !q.fp); Q[r.id].splice(at2 < 0 ? Q[r.id].length : at2, 0, v); } else Q[r.id].push(v);
      v.state = 'queue'; v.qT = 0; return;
    }
    if (v.state === 'out') {
      if (v.satN) { const sat = Math.max(0, Math.min(1.2, v.sat / v.satN + (A.staff.character ? 0.04 * Math.min(3, A.staff.character) : 0) + (A.up.fireworks ? 0.08 : 0) + (A.staff.security ? 0.03 : 0) - A.litter / 250)); stats.satSum += sat; stats.satN++; }
      A.litter = Math.min(100, A.litter + 0.2);
      v.gone = true;
    }
  }
  function visitorTick(v, dt) {
    if (v.state === 'view') { v.t -= dt; if (v.t <= 0) next(v); return; }
    if (v.state === 'queue' || v.state === 'ride') { v.qT += dt; return; }
    if (step(v, dt, 3.2)) arrive(v);
  }
  // each ride runs in cycles: load up to its capacity from the front of the line, run, let them off
  function rideTick(r, dt) {
    const q = Q[r.id]; const run = (RUN[r.id] ||= { t: r.cyc * Math.random(), on: [] });
    if (!owned(r.id)) return;
    if (!staffed.has(r.id) || A.rides[r.id].broken) { if (q?.length) { for (const v of q.splice(0)) { v.state = 'walk'; v.done.add(r.id); v.sat += 0.3; v.satN += 0.5; next(v); } } return; }
    run.t -= dt * (A.staff.manager ? 1.1 : 1);
    if (run.t > 0) return;
    run.t = r.cyc;
    // the riders who just finished
    for (const v of run.on) { v.rides++; v.done.add(r.id); stats.rides++;
      const like = LIKE[v.type][r.thrill] / 2.2, waited = v.qT * MIN; v.sat += Math.min(1.1, 0.65 + 0.4 * like - 0.25 * Math.min(1, waited / patience(v))); v.satN++;
      if (A.up.photos && COASTER[r.id] && Math.random() < 0.25) earn(12, 'photos');
      v.state = 'walk'; next(v); }
    run.on = [];
    if (r.show && !q?.length) return;
    if (r.show) stats.shows++;
    // breakdowns: coasters more often; mechanics' daily checks and the Factory's parts make them rarer
    const p = (COASTER[r.id] ? 0.006 : 0.0025) * Math.max(0.35, 1 - 0.18 * A.staff.mechanic) * (deal('factory') ? 0.7 : 1);
    if (!r.show && Math.random() < p) { A.rides[r.id].broken = 1; A.rides[r.id].bt = 0; stats.breakdowns++; if (active) toast(`${r.name} has broken down${A.staff.mechanic ? ': a mechanic is on the way' : ': hire a mechanic'}`); retag(); return; }
    if (q?.length) { run.on = q.splice(0, capOf(r)); for (const v of run.on) v.state = 'ride'; }
  }
  function sendGuests(n, from = 'bus') { if (!crewReady() || closing()) return; for (let i = 0; i < n; i++) spawnVisitor(from); if (from === 'bus') stats.bus += n; }

  // ---------- staff at work ----------
  const plazaNodes = [...graph.reach].filter(i => inPoly(graph.nodes[i], IN));
  function staffTick(a, dt) {
    if (a.task?.work != null) {
      a.task.work -= dt * (deal('factory') ? 2 : 1) * (A.staff.manager ? 1.2 : 1);
      if (a.task.work > 0) return;
      const st = A.rides[a.task.id]; if (st) st.broken = 0; a.task = null; retag(); return;
    }
    if (a.path.length) { if (step(a, dt, 3.6) && a.task) a.task.work = 5; return; }
    a.wait -= dt; if (a.wait > 0) return; a.wait = 0.8;
    if (a.id === 'mechanic') {
      const r = ownedList().find(r => A.rides[r.id].broken && !staff.some(b => b !== a && b.task?.id === r.id));
      if (r) { a.task = { id: r.id }; goTo(a, graph.view[IDX[r.id]], lineSpot(IDX[r.id])); return; }
    }
    if (a.id === 'operator' || a.id === 'entertainer' || a.id === 'vendor') { // stand at one of the attractions you run
      const mine = ownedList().filter(r => staffed.has(r.id) && (a.id === 'operator' ? r.land === a.land && isRide(r) && !r.show : a.id === 'entertainer' ? r.show : r.spend));
      const nth = staff.filter(b => b.id === a.id && (a.id !== 'operator' || b.land === a.land)).indexOf(a);
      const r = mine[(a.id === 'operator' ? nth * 2 : nth) % Math.max(1, mine.length)];
      if (r && a.node !== graph.view[IDX[r.id]]) goTo(a, graph.view[IDX[r.id]]);
      a.wait = 4; return;
    }
    if (a.id === 'clerk') { if (a.node !== graph.gate) goTo(a, graph.gate); a.wait = 4; return; }
    const pool = a.id === 'manager' || a.id === 'character' ? (Math.random() < 0.5 ? plazaNodes : [...graph.reach]) : [...graph.reach];
    goTo(a, pool[Math.floor(Math.random() * pool.length)]); a.wait = a.id === 'janitor' ? 0.3 : 2;
  }
  function careTick(dt) {
    const jan = A.staff.janitor;
    A.litter = Math.max(0, A.litter - dt * 0.5 * jan);
    for (const r of ownedList()) { const st = A.rides[r.id]; if (st.broken) { st.bt = (st.bt || 0) + dt; if (st.bt > 45 && !staff.some(a => a.task?.id === r.id)) { st.broken = 0; retag(); } } }
  }

  // ---------- views ----------
  let view = 'map';
  const MAP_C = new THREE.Vector3(0, 0, 4);
  const world = v => { mapG.updateMatrixWorld(true); return mapG.localToWorld(v.clone()); };
  function setView(v) {
    view = v;
    mapG.visible = v === 'map'; roomG.visible = v === 'plaza';
    glow.visible = false; ring.visible = false;
    game.setCam?.(v === 'plaza' ? null : CAM);
    if (v === 'plaza') { roomG.updateMatrixWorld(true); const c = roomG.localToWorld(new THREE.Vector3(0, 0, 0)); game.fitTo?.(c.x, c.z, 62, 40, 5); }
    else { const c = world(MAP_C); game.fitTo?.(c.x, c.z, 116, 74, 3); }
    if ($('tpview')) $('tpview').textContent = v === 'plaza' ? '← Back to the park map' : 'Visit Main Street';
  }

  // ---------- click and hover ----------
  let sel = null;
  function click(hit) {
    const a = hit?.userData.act; if (!a) return;
    const r = RIDES[a.i];
    if (r.land === 'plaza' && view === 'map') setView('plaza');
    sel = a.i; pick.geometry = cellGeo[a.i]; pick.visible = view === 'map';
    renderSel(); openTab('Attraction');
  }
  function hover(hit) {
    const a = hit?.userData.act;
    if (view === 'plaza') { ring.visible = !!a; if (a) { ring.position.set(a.rx, 0.1, a.rz); ring.scale.setScalar(a.r); } return; }
    glow.visible = !!a; if (a) glow.geometry = cellGeo[a.i];
  }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const toastEl = $('tptoast'); let toastT = 0;
  function toast(msg) { if (!toastEl || !msg) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }
  function openTab(name) { const nav = $('tpp')?.querySelector('nav.ptabs'); [...(nav?.children || [])].find(b => b.textContent === name)?.click(); }
  // each big coaster needs a partner venue with everything bought (its gold star)
  const COASTER_NEEDS = { dragon: ['hotel', 'the Hotel'], raptor: ['zoo', 'the Zoo'], kraken: ['aquarium', 'the Aquarium'],
    grave: ['hospital', 'the Hospital'], avalanche: ['stadium', 'the Stadium'], rocket: ['airport', 'the Airport'] };
  const bigLock = r => { if (!r.big) return '';
    const need = COASTER_NEEDS[r.id]; if (need && !game.complete?.(need[0])) return `Needs ${need[1]} fully bought &#9733;`; const others = ownedList().filter(x => x.land === r.land && x.id !== r.id).length; return others < 2 ? `Build ${2 - others} more ${LANDS[r.land].short} ride${others === 1 ? '' : 's'} first` : ''; };
  const opLock = land => !landOpen(land) ? 'Needs the permit' : land !== 'fairy' && !crewReady() ? 'Hire the opening crew first' : '';
  const kindName = r => r.show ? 'Show' : r.spend ? (['festhaus', 'food', 'cocoa'].includes(r.id) ? 'Food' : 'Shop') : COASTER[r.id] ? (r.id === 'dipper' ? "Kids' coaster" : r.wood ? 'Wooden coaster' : 'Coaster') : r.kids ? "Kids' play" : ['Kids', 'Family', 'Thrill'][r.thrill] + ' ride';
  function rideRow(r) {
    const st = A.rides[r.id];
    if (!st) return `<div class="srow"><div class="grow"><b>${r.emo} ${r.name}</b>${r.star ? ' <span class="cnt">&#9733; star</span>' : ''}<div class="sub">${kindName(r)}${r.spend ? ` &middot; ${money(r.spend)} a visitor` : ` &middot; ${capOf(r)} a ${r.show ? 'show' : 'ride'}`}</div></div>
      ${!landOpen(r.land) ? '<span class="lockd">Needs the permit</span>' : !crewReady() ? '<span class="lockd">Opening crew first</span>' : bigLock(r) ? `<span class="lockd">${bigLock(r)}</span>` : btn(`data-tpbuy="${r.id}"`, r.price)}</div>`;
    const w = isRide(r) ? waitMin(r.id) : 0;
    const s = st.broken ? '<span style="color:var(--coral)">Broken down</span>' : !staffed.has(r.id) ? `<span style="color:var(--coral)">${r.show ? 'Needs an entertainer' : r.spend ? 'Needs a vendor' : 'Needs an operator'}</span>` : isRide(r) ? `${w} min wait` : 'Open';
    return `<div class="srow zex" data-tpsel="${IDX[r.id]}"><div class="grow"><b>${r.emo} ${r.name}</b><div class="sub">${kindName(r)} &middot; ${s}</div></div><span class="hired">Built</span></div>`;
  }
  function renderPanel() {
    if (!$('tpstaff')) return;
    restaff();
    const rows = TP_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, lock = !crewReady() && s.id !== 'clerk' && s.id !== 'janitor' ? 'Hire the opening crew first' : '';
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-tphire="${s.id}"`, s.cost[n])}</div>`;
    });
    const ops = ['fairy', 'plaza', ...LAND_IDS.slice(1)].map(land => {
      const n = A.ops[land], lock = opLock(land), rides = ownedList().filter(r => r.land === land && isRide(r) && !r.show).length;
      return `<div class="srow job"><div class="grow"><b>${LANDS[land].short} ride operator</b>${n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">Runs two ${LANDS[land].short} rides each (${rides} built)${land === 'fairy' ? '. Opening crew' : ''} &middot; ${money(OP_WAGE)}/day each</div></div>
        ${n >= OP_COST.length ? '<span class="hired">Full team</span>' : lock ? `<span class="lockd">${lock}</span>` : btn(`data-tphire="op_${land}"`, OP_COST[n])}</div>`;
    });
    $('tpstaff').innerHTML = rows.slice(0, 2).join('') + ops.join('') + rows.slice(2).join('')
      + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> hire ${crewLeft().join(', ')}. The gates open once they're on.</div>` : '')
      + '<div class="rsub">On the map, visitors are dots and staff are little people: red operators, yellow janitors with a broom, grey mechanics with a toolbox, pink entertainers, orange vendors, and the costumed characters with big round heads.</div>';
    $('tpstaff').querySelectorAll('[data-tphire]').forEach(b => b.onclick = () => toast(hire(b.dataset.tphire)));
    $('tplands').innerHTML = ['plaza', 'fairy', ...LAND_IDS.slice(1)].map(land => {
      const L = LANDS[land], list = BUYABLE.filter(r => r.land === land);
      const head = `<div class="zsec" style="border-color:${L.ban}"><b style="color:${L.ban}">${L.n}. ${L.name}</b><span>${landOpen(land) ? `${list.filter(r => owned(r.id)).length} of ${list.length} built` : kfmt(L.permit) + ' permit'}</span></div>`;
      if (!landOpen(land)) return head + `<div class="srow"><div class="grow"><b>Land permit</b><div class="sub">${list.map(r => r.emo).join(' ')}</div></div>${!crewReady() ? '<span class="lockd">Opening crew first</span>' : btn(`data-tpland="${land}"`, L.permit)}</div>`;
      return head + list.map(rideRow).join('');
    }).join('');
    $('tplands').querySelectorAll('[data-tpbuy]').forEach(b => b.onclick = () => buyRide(b.dataset.tpbuy));
    $('tplands').querySelectorAll('[data-tpland]').forEach(b => b.onclick = () => permit(b.dataset.tpland));
    $('tplands').querySelectorAll('[data-tpsel]').forEach(r => r.onclick = () => { sel = +r.dataset.tpsel; pick.geometry = cellGeo[sel]; pick.visible = view === 'map'; renderSel(); openTab('Attraction'); });
    $('tpups').innerHTML = Object.entries(UPS).map(([id, [price, name, sub]]) => {
      const lock = id === 'parade' && A.staff.entertainer < 2 ? 'Needs two entertainers' : id === 'fireworks' && !A.up.parade ? 'Needs the parade' : id === 'photos' && !Object.keys(COASTER).some(owned) ? 'Needs a coaster' : !crewReady() ? 'Opening crew first' : '';
      return `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>${A.up[id] ? '<span class="hired">Done</span>' : lock ? `<span class="lockd">${lock}</span>` : btn(`data-tpup="${id}"`, price)}</div>`;
    }).join('') + `<div class="rsub" style="margin-top:8px"><b>Partner deals</b></div>` + dealRows(game, A.deals, TP_DEALS, S.cash, 'data-tpdeal')
      + `<div class="rsub"><b>Gift kiosk:</b> ${S.giftshop?.kiosks?.themepark?.own ? 'open on Main Street, selling park souvenirs for the General Store.' : 'buy it at the General Store to sell souvenirs on Main Street.'} The Bus Station's Theme Park Express and a City Transit station bring more visitors.</div>`;
    $('tpups').querySelectorAll('[data-tpup]').forEach(b => b.onclick = () => buyUp(b.dataset.tpup));
    $('tpups').querySelectorAll('[data-tpdeal]').forEach(b => b.onclick = () => { toast(buyDeal(game, S, A.deals, TP_DEALS, b.dataset.tpdeal)); renderPanel(); });
    renderSel();
    lastCash = S.cash;
  }
  function renderSel() {
    if (!$('tpsel')) return;
    if (sel == null) { $('tpsel').innerHTML = '<div class="rsub">Click an attraction on the map to see its line, or a land to buy it.</div>'; return; }
    const r = RIDES[sel], L = LANDS[r.land], st = A.rides[r.id];
    let h = `<div class="rtop"><b>${r.emo} ${r.name}</b><span style="color:${L.ban}">${L.short}</span></div>`;
    if (r.kind === 'gate') h += `<div class="rsub">Day passes are ${money(pass())} ($30, +$1 for each of your ${attractions()} attractions${A.up.season ? ', 10% off for season-pass holders' : ''}). ${stats.visitors} visitors today.</div>`;
    else if (!landOpen(r.land)) h += `<div class="rsub">${L.name} needs its permit first.</div><div class="srow"><div class="grow"><b>${L.name} permit</b></div>${crewReady() ? btn(`data-tpland="${r.land}"`, L.permit) : '<span class="lockd">Opening crew first</span>'}</div>`;
    else if (!st) h += `<div class="rsub">${kindName(r)}${r.star ? ' &middot; &#9733; a star ride: draws visitors from across the city' : ''}. ${r.spend ? `Visitors spend about ${money(r.spend)} here.` : `${capOf(r)} ${r.show ? 'seats a show' : 'riders a cycle'}.`}</div>
      <div class="srow"><div class="grow"><b>Build it</b></div>${!crewReady() ? '<span class="lockd">Opening crew first</span>' : bigLock(r) ? `<span class="lockd">${bigLock(r)}</span>` : btn(`data-tpbuy="${r.id}"`, r.price)}</div>`;
    else {
      const q = (Q[r.id] || []).length, on = (RUN[r.id]?.on || []).length;
      h += `<div class="rsub">${kindName(r)}${r.star ? ' &middot; &#9733; star ride' : ''} &middot; ${st.broken ? '<b style="color:var(--coral)">Broken down</b>' : staffed.has(r.id) ? 'Running' : `<b style="color:var(--coral)">${r.show ? 'Needs an entertainer' : r.spend ? 'Needs a vendor' : `Needs an operator (Staff tab: ${L.short} ride operator)`}</b>`}</div>`;
      if (isRide(r)) h += `<div class="rsub">${q} in line &middot; ${on} on the ride &middot; <b>${waitMin(r.id)} min</b> wait &middot; ${capOf(r)} ${r.show ? 'seats' : 'riders a cycle'}</div>`;
      else h += `<div class="rsub">Visitors spend about ${money(r.spend)} here.</div>`;
    }
    if ($('tpsel').dataset.h === h) return;
    $('tpsel').innerHTML = h; $('tpsel').dataset.h = h;
    $('tpsel').querySelectorAll('[data-tpbuy]').forEach(b => b.onclick = () => buyRide(b.dataset.tpbuy));
    $('tpsel').querySelectorAll('[data-tpland]').forEach(b => b.onclick = () => permit(b.dataset.tpland));
  }
  const done = msg => { toast(msg); game.refresh(); game.save(); renderPanel(); };
  function permit(land) {
    const price = LANDS[land].permit;
    if (A.lands[land] || S.cash < price || !crewReady()) return;
    S.cash -= price; A.lands[land] = 1; repaint();
    done(`${LANDS[land].name} is open! Build its first ride, and hire a ${LANDS[land].short} ride operator`);
  }
  function buyRide(id) {
    const r = rideById[id];
    if (owned(id) || !landOpen(r.land) || S.cash < r.price || !crewReady() || bigLock(r)) return;
    S.cash -= r.price; A.rides[id] = { broken: 0 }; repaint();
    const need = r.show ? (staffed.has(id) ? '' : ': hire an entertainer') : r.spend ? (staffed.has(id) ? '' : ': hire a vendor') : staffed.has(id) ? '' : `: hire another ${LANDS[r.land].short} ride operator`;
    done(`${r.name} built${need}`);
  }
  function buyUp(id) {
    const price = UPS[id]?.[0];
    if (A.up[id] || S.cash < price || !crewReady()) return;
    if ((id === 'parade' && A.staff.entertainer < 2) || (id === 'fireworks' && !A.up.parade)) return;
    S.cash -= price; A.up[id] = 1; done(`${UPS[id][1]}: done`);
  }
  function hire(id) {
    if (id.startsWith('op_')) {
      const land = id.slice(3), n = A.ops[land], price = OP_COST[n];
      if (price == null || opLock(land) || S.cash < price) return '';
      S.cash -= price; A.ops[land]++; spawnStaff('operator', land); restaff(); retag();
      game.refresh(); game.save(); renderPanel(); return `${LANDS[land].short} ride operator hired`;
    }
    const s = TP_STAFF.find(x => x.id === id), price = s?.cost[A.staff[id]];
    if (price == null || S.cash < price || (!crewReady() && id !== 'clerk' && id !== 'janitor')) return '';
    S.cash -= price; A.staff[id]++; spawnStaff(id); restaff(); retag();
    game.refresh(); game.save(); renderPanel(); return `${s.name} hired for the Theme Park`;
  }
  const jobs = () => [...TP_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: !crewReady() && s.id !== 'clerk' && s.id !== 'janitor' ? 'Hire the opening crew first' : '' })),
    ...['plaza', ...LAND_IDS].map(land => ({ id: `op_${land}`, name: `${LANDS[land].short} ride operator`, role: `Runs two ${LANDS[land].short} rides each`, cost: OP_COST, wage: OP_WAGE, kind: 'job', n: A.ops[land], price: OP_COST[A.ops[land]], lock: opLock(land) }))];
  const wages = () => TP_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0) + OP_WAGE * Object.values(A.ops).reduce((a, n) => a + n, 0);

  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    const sat = s.satN ? s.satSum / s.satN : 0;
    const broken = ownedList().filter(r => A.rides[r.id].broken).length;
    const mix = ['kids', 'family', 'thrill'].filter((_, t) => ownedList().some(r => isRide(r) && r.thrill === t)).length;
    const target = 2.3 + 2.2 * Math.min(1, sat) - Math.min(0.6, A.litter / 150) - 0.15 * broken + 0.2 * (A.staff.manager > 0) + 0.1 * (mix - 2) + 0.05 * Math.min(4, Object.keys(A.up).length);
    if (s.visitors) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    if (A.up.season && crewReady()) { const n = 60 * attractions(); S.cash += n; s.season = n; }
    for (const r of ownedList()) A.rides[r.id].broken = 0;
    A.litter = 0; // the night crew sweeps the paths
    stats = freshStats();
    const rev = s.pass + s.fastpass + s.food + s.shops + s.photos + s.lockers + s.season;
    return { rev, cost: s.spent, stars: A.stars, starsWas,
      flag: broken ? 'Rides broke down today: hire a mechanic' : s.skipped > s.visitors ? 'Long lines: visitors skipped rides. Build more rides, or buy Fast Pass and the park app' : A.litter > 50 ? 'Litter on the paths: hire another janitor' : '',
      lines: [
        `${s.visitors} visitor${s.visitors === 1 ? '' : 's'} &middot; day passes ${money(s.pass)}${s.fastpass ? ` &middot; Fast Pass ${money(s.fastpass)}` : ''}${s.bus ? ` &middot; ${s.bus} came by bus` : ''}`,
        `${s.rides.toLocaleString('en-US')} rides${s.shows ? `, ${s.shows} shows` : ''}${s.skipped ? `, ${s.skipped} skipped a long line` : ''}${s.breakdowns ? `, ${s.breakdowns} breakdown${s.breakdowns === 1 ? '' : 's'}` : ''}`,
        (s.food || s.shops) && `Food ${money(s.food)} &middot; shops and games ${money(s.shops)}${s.photos ? ` &middot; ride photos ${money(s.photos)}` : ''}`,
        s.season && `Season passes ${money(s.season)}`,
        s.spent && `Food stock ${money(s.spent)}`,
      ] };
  }

  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('tpsum')) return;
    $('tpday').textContent = `Day ${S.day}`;
    $('tpstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; short lines, rides that keep running and clean paths raise it`;
    const today = stats.pass + stats.fastpass + stats.food + stats.shops + stats.photos + stats.lockers;
    const inside = visitors.filter(v => !v.gone && v.state !== 'in').length;
    $('tpsum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${stats.visitors} visitors today &middot; ${money(today)} &middot; ${inside} in the park now${A.litter > 40 ? ` &middot; <span style="color:var(--coral)">litter ${Math.round(A.litter)}%</span>` : ''}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); } else renderSel();
    retag();
  }

  // ---------- update ----------
  let active = false, clockT = 0, spawnAcc = 0, paraded = false;
  // every land you open lets visitors in faster, at the gate too: +15% for each one past Fairytale Kingdom
  const landBoost = () => 1 + 0.15 * Math.max(0, LAND_IDS.filter(l => A.lands[l]).length - 1);
  function rate() {
    const stars = ownedList().filter(r => r.star).length;
    return (0.5 + 3.0 * (1 - Math.exp(-totalAppeal() / 200))) * landBoost() * (0.7 + 0.12 * A.stars) * (1 + 0.04 * stars) * (A.up.parade ? 1.08 : 1)
      * (deal('hotel') ? 1.06 : 1) * (deal('airport') ? 1.08 : 1) * (game.transit?.()?.boost?.('themepark') ?? 1);
  }
  function update(dt) {
    clockT += dt;
    const open = crewReady() && daytime() && !closing();
    if (open) {
      spawnAcc += rate() * dt;
      const gateCap = A.staff.clerk * 2.2 * (A.up.gate2 ? 2 : 1) * landBoost();
      gateAcc = Math.min(gateAcc + gateCap * dt, 6);
      while (spawnAcc >= 1 && gateAcc >= 1) { spawnAcc--; gateAcc--; spawnVisitor(deal('airport') && Math.random() < 0.15 ? 'air' : 'gate'); }
      spawnAcc = Math.min(spawnAcc, 8);
    }
    careTick(dt);
    for (const r of RIDES) if (r.kind !== 'gate' && !r.spend) rideTick(r, dt);
    // closing: whoever can't make the next two runs gives up their place and heads for the gate
    if (closing()) for (const r of RIDES) { const q = Q[r.id]; if (q && !r.spend && q.length > 2 * capOf(r)) for (const v of q.splice(2 * capOf(r))) { v.state = 'walk'; v.satN += 0.2; v.sat += 0.2; leave(v); } }
    for (const a of staff) staffTick(a, dt);
    for (const v of visitors) visitorTick(v, dt);
    for (let i = visitors.length - 1; i >= 0; i--) if (visitors[i].gone) visitors.splice(i, 1);
    bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'Theme Park'); bgCash = 0; }
    if (!active) return;
    render(dt);
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _c = new THREE.Color();
  function qPos(v) { // where someone in a line stands: a tail back from the ride along the path
    const r = v.stop, q = Q[r.id] || RUN[r.id]?.on || [], i = IDX[r.id], n = Math.max(0, q.indexOf(v));
    const [nx, nz] = graph.wn[graph.view[i]], [ex, ez] = W(r.x, r.y), dx = ex - nx, dz = ez - nz, d = Math.hypot(dx, dz) || 1;
    const row = Math.floor(n / 4), lane = (n % 4) - 1.5;
    return [nx + dx / d * Math.max(0.5, 2.2 - row * 0.5) - dz / d * lane * 0.7, nz + dz / d * Math.max(0.5, 2.2 - row * 0.5) + dx / d * lane * 0.7];
  }
  function render(dt) {
    const runningIds = new Set(); for (const r of ownedList()) if (running(r.id) && daytime()) runningIds.add(r.id);
    const list = view === 'map' ? anims : roomAnims;
    for (const a of list) a.f(clockT, dt, runningIds.has(a.id), !A.rides[a.id]?.broken); // a coaster that isn't running still does slow empty laps unless it's broken
    if (view === 'map') {
      gk.sync();
      let n = 0;
      for (const v of visitors) {
        if (v.state === 'ride' || v.state === 'view' && v.stop?.id === 'festhaus' || n >= MAXV) continue;
        let x = v.x + v.off[0], z = v.z + v.off[1];
        if (v.state === 'queue') [x, z] = qPos(v);
        _p.set(x, 0.33, z); dots.setMatrixAt(n, _m.makeTranslation(_p)); dots.setColorAt(n, _c.setHex(DOT_COLS[v.col % DOT_COLS.length])); n++;
      }
      dots.count = n; dots.instanceMatrix.needsUpdate = true; if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
      for (const a of staff) { a.mesh.position.set(a.x, 0.1, a.z); if (a.dir != null) a.mesh.rotation.y = a.dir; a.mesh.userData.body.position.y = a.path.length ? Math.abs(Math.sin(clockT * 9 + a.x)) * 0.14 : 0; }
      return;
    }
    // down on Main Street: everyone in it as a person
    rgk.sync();
    const used = new Set();
    for (const v of visitors) {
      let x = v.x + v.off[0], z = v.z + v.off[1];
      if (v.state === 'queue') [x, z] = qPos(v);
      const here = v.state !== 'ride' && !v.gone && inPlazaW(x, z);
      if (!here) { if (v.pm != null) { freeCrowd.push(v.pm); v.pm = null; } continue; }
      if (v.pm == null) { if (!freeCrowd.length) continue; v.pm = freeCrowd.pop(); }
      used.add(v.pm);
      const g = crowd[v.pm]; g.visible = true; g.position.set(x * K, 0.1, z * K); if (v.dir != null) g.rotation.y = v.dir;
      g.userData.body.position.y = v.state === 'walk' || v.state === 'in' || v.state === 'out' ? Math.abs(Math.sin(clockT * 9 + v.col)) * 0.14 : 0;
    }
    for (let i = 0; i < crowd.length; i++) if (!used.has(i)) { crowd[i].visible = false; if (!freeCrowd.includes(i)) freeCrowd.push(i); }
    for (const a of staff) { const b = a.body, on = inPlazaW(a.x, a.z); b.visible = on; if (!on) continue; b.position.set(a.x * K, 0.1, a.z * K); if (a.dir != null) b.rotation.y = a.dir; b.userData.body.position.y = a.path.length ? Math.abs(Math.sin(clockT * 9 + a.x)) * 0.14 : 0; }
  }
  repaint();
  function enter() { active = true; view = 'map'; mapG.visible = true; roomG.visible = false; renderPanel(); updatePanel(); if ($('tpview')) { $('tpview').onclick = () => setView(view === 'map' ? 'plaza' : 'map'); $('tpview').textContent = 'Visit Main Street'; } }
  function leaveV() { active = false; glow.visible = false; ring.visible = false; game.save(); }
  function closeOut() { for (const v of visitors) v.gone = true; visitors.length = 0; for (const k2 of Object.keys(Q)) Q[k2] = []; for (const k2 of Object.keys(RUN)) RUN[k2].on = []; spawnAcc = 0; }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    const broken = ownedList().filter(r => A.rides[r.id].broken);
    if (broken.length && !A.staff.mechanic) return { text: `Broken down (${broken.map(r => r.name).join(', ')}): hire a mechanic`, bad: true };
    const idle = ownedList().filter(r => !staffed.has(r.id));
    if (idle.length) return { text: `${idle.map(r => r.name).slice(0, 3).join(', ')}${idle.length > 3 ? ` and ${idle.length - 3} more` : ''}: ${idle.some(r => !r.show && !r.spend) ? 'hire ride operators' : idle.some(r => r.show) ? 'hire an entertainer' : 'hire a vendor'}`, bad: true };
    const longest = ownedList().filter(isRide).map(r => [r, waitMin(r.id)]).sort((a, b) => b[1] - a[1])[0];
    if (longest && longest[1] > 60) return { text: `${longest[1]}-minute wait at ${longest[0].name}: build more rides, or buy Fast Pass and the park app`, bad: false };
    if (A.litter > 60) return { text: 'Litter on the paths: hire another janitor', bad: false };
    return null;
  }
  const peek = () => stats;
  const buys = () => [...LAND_IDS.map(l => !!A.lands[l]), ...BUYABLE.map(r => owned(r.id)), ...Object.keys(UPS).map(id => !!A.up[id]),
    ...TP_DEALS.filter(d => game.isUnlocked?.(d.needs)).map(d => !!A.deals[d.id])];
  return { buys, title: 'Theme Park', peek, scene, hits: () => view === 'plaza' ? roomHits : hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, closeOut, busy: () => visitors.length, crewReady, sendGuests,
    _t: { A, visitors, staff, Q, stats: () => stats, setView, view: () => view, rate, anims: () => anims, running },
    zoom: 3, fit: [116, 74], center: world(MAP_C), cam: CAM, limits: { minZoom: 0.3, maxZoom: 7 } };
}
