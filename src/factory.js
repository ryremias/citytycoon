import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';

// The Industrial Factory: production lines turn materials into crates of goods, and the shipping truck sells them
// out of town. Machines wear down as they run, so they need repairs. While it is locked, the General Store buys its goods
// from out of town for more (see giftshop.js).
export const NO_FACTORY_MARKUP = 1.5;
export const LINES = [
  { id: 'toys', name: 'Toys', mat: 2, every: 7, price: 36, color: 0xef4444 },
  { id: 'bikes', name: 'Bicycles', mat: 3, every: 9, price: 60, color: 0x2563eb },
  { id: 'appliances', name: 'Appliances', mat: 5, every: 12, price: 110, color: 0xf8fafc },
];
export const FC_STAFF = [
  { id: 'worker', name: 'Line worker', role: 'Runs one production line each. Opens the factory', cost: [3000, 6200, 10000], wage: 40, kind: 'job' },
  { id: 'shipper', name: 'Shipper', role: 'Loads the truck and sends it out on their own once there are 10 crates (otherwise you click Ship)', cost: [6200], wage: 45, kind: 'job' },
  { id: 'buyer', name: 'Purchasing agent', role: 'Reorders materials on their own before they run out, 15% cheaper', cost: [7500], wage: 40, kind: 'job' },
  { id: 'mechanic', name: 'Mechanic', role: 'Repairs worn machines on their own, for free', cost: [8800], wage: 50, kind: 'job' },
  { id: 'manager', name: 'Manager', role: 'Keeps the floor moving: every line runs 10% faster', cost: [15000], wage: 90, kind: 'boss' },
];
const GATE = ['worker'];
const MAT_PACK = 50, MAT_COST = 5, REPAIR_COST = 150, WEAR = 1.5;
const DOCK_CAP = [40, 100], TRUCK_LOAD = 20, TRIP = 14;
const UPS = {
  line2: { name: 'Line 2: Bicycles', cost: 50000, sub: 'A second production line, making bicycles ($60 a crate)' },
  line3: { name: 'Line 3: Appliances', cost: 112000, sub: 'A third production line, making appliances ($110 a crate)' },
  belts: { name: 'Faster belts', cost: 62000, sub: 'Every line runs 30% faster' },
  qc: { name: 'Quality control lab', cost: 75000, sub: 'Every crate sells for 15% more' },
  dock: { name: 'Bigger shipping dock', cost: 25000, sub: `Holds ${DOCK_CAP[1]} crates instead of ${DOCK_CAP[0]}` },
};
// the hall: x -14..14, z -10..9; three lines run left to right, materials come in on the left, crates go out on the right
const XW = -14, XE = 14, ZB = -10, ZF = 9;
const LINE_Z = [-6, -1, 4], BELT_X0 = -8, BELT_X1 = 7;
const IN_DOCK = new THREE.Vector3(XW + 2, 0, 7), OUT_DOCK = new THREE.Vector3(XE - 2.6, 0, 0);
const V = (x, z) => new THREE.Vector3(x, 0, z);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createFactory(game) {
  const S = game.state;
  S.factory = { staff: {}, up: {}, mat: 30, dock: {}, wear: [100, 100, 100], ...(S.factory || {}) };
  const A = S.factory;
  A.stars ??= 2.5;
  for (const s of FC_STAFF) A.staff[s.id] ??= 0;
  const crewReady = () => GATE.every(id => A.staff[id] > 0);
  const lineOwned = i => i === 0 || (i === 1 ? !!A.up.line2 : !!A.up.line3);
  const lineCount = () => LINES.filter((_, i) => lineOwned(i)).length;
  const manned = i => lineOwned(i) && A.staff.worker > i;
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const dockCap = () => DOCK_CAP[A.up.dock ? 1 : 0];
  const crateValue = l => Math.round(l.price * (A.up.qc ? 1.15 : 1));
  const speed = () => (A.up.belts ? 1.3 : 1) * (A.staff.manager ? 1.1 : 1) * (game.university?.()?.perk?.('engineering') ? 1.1 : 1);
  const matCost = () => Math.round(MAT_PACK * MAT_COST * (A.staff.buyer ? 0.85 : 1));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd6d3d1);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa8a29e, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(12, 24, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group();
  scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z);
    m.userData.act = act;
    world.add(m); hits.push(m);
    return m;
  };

  // ---------- the hall ----------
  (function buildHall() {
    const W = XE - XW, CX = (XE + XW) / 2, D = ZF - ZB, CZ = (ZF + ZB) / 2;
    k.S.box(world, W + 16, 0.3, D + 6, 0x9ca3af, CX, -0.62, CZ + 1, { edges: false }).castShadow = false; // the yard
    k.S.box(world, W, 0.32, D, 0xc4c4bc, CX, -0.32, CZ, { edges: false }).castShadow = false;             // concrete floor
    for (const z of LINE_Z) k.S.box(world, W - 2, 0.02, 0.14, 0xfacc15, CX, 0, z + 2.0, { edges: false }).castShadow = false; // walkway lines
    k.S.box(world, W + 0.3, 4.6, 0.3, 0x475569, CX, 0, ZB);
    k.S.box(world, 0.3, 4.6, IN_DOCK.z - 1.6 - ZB, 0x475569, XW, 0, (ZB + IN_DOCK.z - 1.6) / 2);
    k.S.box(world, 0.3, 1.2, 3.2, 0x475569, XW, 3.4, IN_DOCK.z);
    k.S.box(world, 0.3, 4.6, OUT_DOCK.z - 1.8 - ZB, 0x475569, XE, 0, (ZB + OUT_DOCK.z - 1.8) / 2);
    k.S.box(world, 0.3, 4.6, ZF - (OUT_DOCK.z + 1.8), 0x475569, XE, 0, (ZF + OUT_DOCK.z + 1.8) / 2);
    k.S.box(world, 0.3, 1.2, 3.6, 0x475569, XE, 3.4, OUT_DOCK.z);
    k.S.box(world, 2.6, 0.3, 3.6, 0x78716c, XE + 1.4, 0, OUT_DOCK.z); // dock plate
    for (const [a, b] of [[XW, -1.6], [1.6, XE]]) k.S.box(world, b - a, 0.6, 0.3, 0x64748b, (a + b) / 2, 0, ZF);
    // sawtooth skylights along the back wall
    for (let x = XW + 2; x < XE - 1; x += 4) k.S.box(world, 3.6, 0.6, 0.4, 0x7dd3fc, x, 3.6, ZB + 0.3, { edges: false });
    k.sign(world, 'CITY WORKS', 5.4, 0.9, 0, 1.3, ZF + 0.2, { bg: '#334155', fg: '#facc15' });
    k.sign(world, 'SHIPPING', 2.2, 0.4, XE + 0.2, 4.3, OUT_DOCK.z, { bg: '#b4232a', fg: '#ffffff' }).rotation.y = Math.PI / 2;
    // the materials bay inside the left door, and the office in the front right corner
    k.S.box(world, 4.2, 0.12, 3.2, 0x78716c, IN_DOCK.x + 0.6, 0, IN_DOCK.z, { edges: false });
    k.sign(world, 'MATERIALS', 1.8, 0.34, IN_DOCK.x + 0.6, 2.7, IN_DOCK.z - 1.7, { bg: '#0f766e', fg: '#ffffff' });
    k.S.box(world, 3.6, 1.5, 2.4, 0xfef3c7, 9.6, 0, 7.0);
    k.S.box(world, 2.2, 0.6, 0.08, C.glass, 9.6, 0.7, 5.78, { edges: false });
    k.sign(world, 'OFFICE', 1.4, 0.32, 9.6, 1.65, 5.8, { bg: '#78350f', fg: '#ffffff' });
    // chimneys out back
    for (const [x, h] of [[-9, 9], [-5, 7.5]]) { k.S.cyl(world, 0.7, 0.85, h, 0xb4232a, x, 0, ZB - 1.6, 10); k.S.cyl(world, 0.76, 0.76, 0.5, C.paper, x, h * 0.7, ZB - 1.6, 10); }
    for (const [x, z, s] of [[XE + 5, ZF - 1, 1.0], [XW - 5, ZF - 0.5, 0.9], [XW - 4, ZB + 1, 1.1]]) k.S.tree(world, x, z, s);
    addHit(4.4, 3, 3.4, IN_DOCK.x + 0.6, 1.5, IN_DOCK.z, { type: 'materials', x: IN_DOCK.x + 0.6, z: IN_DOCK.z });
    addHit(4, 3, 4, 9.6, 1.5, 7.0, { type: 'office', x: 9.6, z: 7.0 });
  })();
  // materials pile: grows with stock
  const matPile = new THREE.Group(); matPile.userData.keep = 1; world.add(matPile);
  let matShown = -1;
  function drawMat() {
    const n = Math.min(8, Math.ceil(A.mat / 25));
    if (n === matShown) return;
    matShown = n; matPile.clear();
    for (let i = 0; i < n; i++) k.box(matPile, 1.1, 0.5, 1.0, i % 2 ? 0x94a3b8 : 0x60a5fa, IN_DOCK.x - 0.6 + (i % 3) * 1.2, 0.1 + Math.floor(i / 3) * 0.52, IN_DOCK.z + (i % 2 ? 0.5 : -0.5), { edges: false });
  }
  // the crate stack at the shipping door
  const crateStack = new THREE.Group(); crateStack.userData.keep = 1; world.add(crateStack);
  let cratesShown = -1;
  function drawCrates() {
    const n = Math.min(24, Math.ceil(sum(A.dock) / 4));
    if (n === cratesShown) return;
    cratesShown = n; crateStack.clear();
    for (let i = 0; i < n; i++) k.box(crateStack, 0.9, 0.8, 0.9, 0xc89b6a, OUT_DOCK.x - 3.4 + (i % 4) * 1.0, Math.floor(i / 8) * 0.82, OUT_DOCK.z - 0.5 + (Math.floor(i / 4) % 2) * 1.0);
  }
  addHit(4.6, 2.6, 2.6, OUT_DOCK.x - 1.9, 1.2, OUT_DOCK.z, { type: 'crates', x: OUT_DOCK.x - 1.9, z: OUT_DOCK.z });

  // ---------- the production lines ----------
  const lines = LINES.map((L, i) => {
    const z = LINE_Z[i], root = new THREE.Group(); world.add(root);
    const len = BELT_X1 - BELT_X0, cx = (BELT_X0 + BELT_X1) / 2;
    k.S.box(root, len, 0.9, 1.3, 0x334155, cx, 0, z);                         // belt frame
    k.S.box(root, len + 0.1, 0.06, 1.1, 0x111827, cx, 0.9, z, { edges: false }); // the belt
    for (let x = BELT_X0 + 1; x < BELT_X1; x += 2.5) k.S.box(root, 0.2, 0.9, 1.5, 0x475569, x, 0, z, { edges: false });
    // the machine: a press over the belt
    const mx = -2;
    for (const dz of [-0.8, 0.8]) k.S.box(root, 0.4, 3.0, 0.3, L.color === 0xf8fafc ? 0x94a3b8 : L.color, mx, 0, z + dz);
    k.S.box(root, 2.2, 0.6, 2.0, L.color === 0xf8fafc ? 0x94a3b8 : L.color, mx, 3.0, z);
    const ram = k.box(root, 1.2, 0.5, 1.0, C.steel, mx, 2.0, z);
    k.sign(root, L.name.toUpperCase(), 1.9, 0.38, mx, 3.0 + 0.3, z + 1.02, { bg: '#1f2937', fg: '#ffffff' });
    // goods riding the belt (shown while the line runs)
    const goods = [0, 1, 2, 3].map(() => k.box(root, 0.6, 0.5, 0.6, L.color, BELT_X0, 0.96, z, { edges: false }));
    // a "for sale" frame shows where an unbuilt line goes
    const ghost = new THREE.Group(); world.add(ghost);
    k.S.box(ghost, len, 0.06, 1.3, 0xd6d3d1, cx, 0.02, z, { edges: false });
    k.sign(ghost, `LINE ${i + 1}: ${L.name.toUpperCase()}`, 3.6, 0.5, cx, 0.6, z, { bg: '#64748b', fg: '#ffffff' });
    const tag = label('', 'sb'); tag.position.set(BELT_X1 - 1, 2.6, z); scene.add(tag);
    addHit(len + 1, 3, 2.4, cx, 1.5, z, { type: 'line', i, x: cx, z });
    return { i, L, z, root, ram, goods, ghost, tag, t: 0, made: 0 };
  });
  function drawLines() { for (const l of lines) { l.root.visible = lineOwned(l.i); l.ghost.visible = !l.root.visible; } }

  // ---------- the truck ----------
  const truck = (() => {
    const g = new THREE.Group();
    k.S.box(g, 4.0, 2.0, 2.0, 0xffffff, -0.6, 0.4, 0);
    k.S.box(g, 1.3, 1.4, 2.0, 0xb4232a, 2.0, 0.4, 0);
    k.S.box(g, 0.06, 0.7, 1.7, C.glass, 2.66, 1.1, 0, { edges: false });
    k.S.box(g, 4.02, 0.36, 2.02, 0xb4232a, -0.6, 1.4, 0, { edges: false });
    for (const [x, z] of [[-1.8, -1.0], [-1.8, 1.0], [1.9, -1.0], [1.9, 1.0]]) { const w = k.cyl(g, 0.38, 0.38, 0.24, 0x1f2937, x, 0.38, z, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.38; }
    world.add(g);
    const home = V(XE + 4.6, OUT_DOCK.z);
    g.rotation.y = -Math.PI / 2; g.position.copy(home);
    const tag = label('', 'sb'); tag.position.set(0, 3.4, 0); g.add(tag);
    addHit(3, 3, 5, home.x, 1.5, home.z, { type: 'truck', x: home.x, z: home.z });
    return { g, home, tag, t: 0, load: null };
  })();
  // the materials van: pulls up to the left door when an order arrives
  const van = (() => {
    const g = new THREE.Group();
    k.S.box(g, 3.0, 1.6, 1.8, 0x0f766e, 0, 0.4, 0);
    k.S.box(g, 0.06, 0.6, 1.5, C.glass, 1.52, 1.2, 0, { edges: false });
    world.add(g); g.rotation.y = Math.PI / 2; g.visible = false;
    return g;
  })();
  const VAN_AT = V(XW - 3.4, IN_DOCK.z), VAN_FAR = V(XW - 3.4, ZF + 18);
  let vanT = 0;

  // ---------- people ----------
  function person(shirt, hat) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, 0x334155, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, 0x334155, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0);
    if (hat != null) k.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    bakeStatic(body);
    g.userData.body = body;
    scene.add(g);
    return g;
  }
  const team = { worker: [], shipper: [], buyer: [], mechanic: [], manager: [] };
  const LOOK = { worker: [0x2563eb, 0xfacc15], shipper: [0xb4232a, 0x1f2937], buyer: [0x0f766e, null], mechanic: [0xf97316, 0x1f2937], manager: [0x1f2937, null] };
  function spawnStaff(id) {
    const n = team[id].length;
    const home = id === 'worker' ? V(-2, LINE_Z[n] + 1.6) : id === 'shipper' ? V(OUT_DOCK.x - 2, OUT_DOCK.z + 2.4) : id === 'buyer' ? V(IN_DOCK.x + 2.4, IN_DOCK.z - 0.6) : id === 'mechanic' ? V(8.2, 3.0) : V(9.6, 5.0);
    const a = { id, mesh: person(...LOOK[id]), home, path: [], job: null, speed: 3.4 };
    a.mesh.position.copy(home);
    if (id === 'worker') a.mesh.rotation.y = Math.PI;
    if (id === 'manager') { const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); a.mesh.add(tag); }
    team[id].push(a);
  }
  for (const s of FC_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  // walk along the walkways between the lines (z = line + 2)
  const WALK_Z = LINE_Z.map(z => z + 2);
  function route(p, t) {
    const near = z => WALK_Z.reduce((a, c) => (Math.abs(c - z) < Math.abs(a - z) ? c : a), WALK_Z[0]);
    const z0 = near(p.z), z1 = near(t.z);
    return z0 === z1 ? [V(p.x, z0), V(t.x, z1), t.clone()] : [V(p.x, z0), V(-11, z0), V(-11, z1), V(t.x, z1), t.clone()];
  }
  function walk(a, dt) {
    if (!a.path.length) return true;
    const m = a.mesh, t = a.path[0];
    const dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz), s = a.speed * dt;
    if (d <= s) { m.position.set(t.x, 0, t.z); a.path.shift(); }
    else { m.position.x += dx / d * s; m.position.z += dz / d * s; m.rotation.y = Math.atan2(dx, dz); }
    m.userData.body.position.y = a.path.length ? Math.abs(Math.sin(clockT * 11)) * 0.06 : 0;
    return !a.path.length;
  }

  // ---------- running the factory ----------
  const freshStats = () => ({ made: 0, byLine: {}, shipped: 0, sales: 0, spent: 0, repairs: 0, repairsN: 0, stalls: 0, trips: 0 });
  let stats = freshStats();
  const dayOn = () => game.dayRunning?.() ?? true;
  function lineState(l) {
    if (!lineOwned(l.i)) return 'unbuilt';
    if (!manned(l.i)) return 'idle';
    if (A.wear[l.i] <= 0) return 'broken';
    if (sum(A.dock) >= dockCap()) return 'full';
    if (A.mat < l.L.mat) return 'nomat';
    if (!dayOn()) return 'closed';
    return 'run';
  }
  function lineTick(l, dt) {
    const st = lineState(l);
    l.running = st === 'run';
    if (st === 'full' || st === 'nomat') stats.stalls += dt;
    if (!l.running) return;
    const slow = A.wear[l.i] < 40 ? 0.5 : 1;
    l.t += dt * speed() * slow;
    if (l.t < l.L.every) return;
    l.t = 0;
    A.mat -= l.L.mat;
    A.wear[l.i] = Math.max(0, A.wear[l.i] - WEAR);
    A.dock[l.L.id] = (A.dock[l.L.id] || 0) + 1;
    stats.made++; stats.byLine[l.L.id] = (stats.byLine[l.L.id] || 0) + 1;
    drawCrates(); drawMat();
  }
  function buyMaterials(auto = false) {
    const cost = matCost();
    if (S.cash < cost) return `Materials cost ${money(cost)}`;
    S.cash -= cost; A.mat += MAT_PACK; stats.spent += cost;
    vanT = 6; drawMat();
    game.refresh();
    if (!auto) toast(`${MAT_PACK} materials ordered for ${money(cost)}`);
    renderPanel();
    return '';
  }
  function repair(i, auto = false) {
    if (!lineOwned(i) || A.wear[i] >= 100) return '';
    if (!auto) {
      if (S.cash < REPAIR_COST) return `A repair costs ${money(REPAIR_COST)}`;
      S.cash -= REPAIR_COST; stats.repairs += REPAIR_COST;
    }
    A.wear[i] = 100; stats.repairsN++;
    game.refresh(); renderPanel();
    if (!auto) toast(`Line ${i + 1} repaired`);
    return '';
  }
  function ship(auto = false) {
    if (truck.load) return 'The truck is out';
    const n = Math.min(TRUCK_LOAD, sum(A.dock));
    if (!n) return 'No crates to ship yet';
    let left = n, value = 0; const load = {};
    for (const l of [...LINES].sort((a, b) => b.price - a.price)) {
      const m = Math.min(left, A.dock[l.id] || 0);
      if (m) { load[l.id] = m; A.dock[l.id] -= m; if (!A.dock[l.id]) delete A.dock[l.id]; left -= m; value += m * crateValue(l); }
      if (!left) break;
    }
    truck.load = { n, value }; truck.t = 0;
    drawCrates(); renderPanel();
    if (!auto) toast(`Truck loaded: ${n} crates worth ${money(value)}`);
    return '';
  }
  let bgCash = 0, bgT = 0;
  function truckUpdate(dt) {
    if (!truck.load) { truck.g.position.copy(truck.home); truck.tag.visible = false; return; }
    truck.t += dt;
    const d = truck.t < 2.5 ? truck.t / 2.5 : truck.t < TRIP - 2.5 ? 1 : Math.max(0, (TRIP - truck.t) / 2.5);
    truck.g.position.set(truck.home.x, 0, truck.home.z + d * 22);
    const L = truck.load;
    if (!L.paid && truck.t >= TRIP / 2) {
      L.paid = true; const sea = Math.round(L.value * ((game.harbor?.()?.seaExport?.() ?? 1) - 1)); if (sea) { L.value += sea; stats.sea = (stats.sea || 0) + sea; } S.cash += L.value; stats.sales += L.value; stats.shipped += L.n; stats.trips++;
      if (!active) bgCash += L.value;
      popup(V(XE - 1, OUT_DOCK.z), `+${money(L.value)}`, 'good');
    }
    truck.tag.visible = active;
    if (active) { const html = `<div class="sn">${truck.t < TRIP / 2 ? `Delivering ${L.n} crates · ${Math.ceil(TRIP / 2 - truck.t)}s` : `Paid ${money(L.value)} · back in ${Math.ceil(TRIP - truck.t)}s`}</div>`; if (truck.tag.element.dataset.h !== html) { truck.tag.element.innerHTML = html; truck.tag.element.dataset.h = html; } }
    if (truck.t >= TRIP) { truck.load = null; truck.g.position.copy(truck.home); renderPanel(); }
  }
  // the helpers who work on their own
  let autoT = 0;
  function autoTick(dt) {
    autoT -= dt;
    if (autoT > 0) return;
    autoT = 1.5;
    const needMat = LINES.reduce((a, l, i) => a + (manned(i) ? l.mat : 0), 0) * 4;
    if (A.staff.buyer && A.mat < Math.max(20, needMat) && S.cash >= matCost() + 100) buyMaterials(true);
    if (A.staff.shipper && !truck.load && (sum(A.dock) >= 10 || (!dayOn() && sum(A.dock) > 0))) { const a = team.shipper[0]; if (a && !a.job) a.job = { t: 1.2 }; }
    const mech = team.mechanic[0];
    if (mech && !mech.job) {
      const i = [0, 1, 2].filter(i => lineOwned(i) && A.wear[i] < 50).sort((a, b) => A.wear[a] - A.wear[b])[0];
      if (i != null) { mech.job = { i, t: 3 }; mech.path = route(mech.mesh.position, V(-2, LINE_Z[i] + 1.6)); }
    }
  }
  function staffTick(dt) {
    for (const a of team.shipper) if (a.job) { a.job.t -= dt; if (a.job.t <= 0) { a.job = null; ship(true); } }
    for (const a of team.mechanic) {
      if (!a.job) { walk(a, dt); continue; }
      if (!walk(a, dt)) continue;
      a.job.t -= dt;
      if (a.job.t <= 0) { repair(a.job.i, true); a.job = null; a.path = route(a.mesh.position, a.home); }
    }
    for (const a of team.manager) walk(a, dt);
  }

  // ---------- input ----------
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'line') {
      const l = lines[a.i], st = lineState(l);
      if (st === 'unbuilt') return toast(`Build ${UPS[a.i === 1 ? 'line2' : 'line3'].name} in Upgrades`);
      if (A.wear[a.i] < 80 && st !== 'idle') { const m = repair(a.i); if (m) toast(m); return; }
      toast(`${l.L.name}: ${STATE_TEXT[st]} · machine ${Math.round(A.wear[a.i])}%`);
    } else if (a.type === 'materials') { const m = buyMaterials(); if (m) toast(m); }
    else if (a.type === 'crates' || a.type === 'truck') { const m = A.staff.shipper ? 'The shipper sends the truck once there are 10 crates' : ship(); if (m) toast(m); }
    else if (a.type === 'office') toast(A.staff.manager ? 'The manager keeps every line running 10% faster' : 'The office: hire a manager in Staff');
  }
  const STATE_TEXT = { run: 'running', idle: 'needs a line worker', broken: 'broken down: repair it', full: 'stopped, the shipping dock is full', nomat: 'out of materials', closed: 'closed for the night', unbuilt: 'not built' };
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.92, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xb4232a, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a; if (a) ring.position.set(a.x, 0.05, a.z); }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null || !active) return;
    const o = label(text, `pop ${cls}`); o.position.set(pos.x, 2.6, pos.z); scene.add(o); pops.push({ o, t: 1.3 }); }
  const toastEl = document.getElementById('fctoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const lockReason = s => (!crewReady() && !GATE.includes(s.id) ? 'Hire a line worker first'
    : s.id === 'worker' && A.staff.worker >= lineCount() ? `Build line ${A.staff.worker + 1} first`
    : s.id === 'manager' && !FC_STAFF.every(x => x.id === 'manager' || A.staff[x.id] > 0) ? 'Hire everyone else first' : '');
  function renderPanel() {
    if (!$('fclines')) return;
    $('fclines').innerHTML = lines.map(l => {
      const st = lineState(l), w = Math.round(A.wear[l.i]);
      if (st === 'unbuilt') return `<div class="srow"><div class="grow"><b>Line ${l.i + 1}: ${l.L.name}</b><div class="sub">Not built yet (Upgrades)</div></div></div>`;
      const right = w < 80 && st !== 'idle' ? btn(`data-fcfix="${l.i}"`, REPAIR_COST, `Repair &middot; ${money(REPAIR_COST)}`) : '';
      return `<div class="srow"><div class="grow"><b>Line ${l.i + 1}: ${l.L.name}</b> &middot; ${money(crateValue(l.L))} a crate<div class="sub">${STATE_TEXT[st]} &middot; machine ${w}%${w < 40 ? ' (running at half speed)' : ''} &middot; ${l.L.mat} materials a crate</div></div>${right}</div>`;
    }).join('') + `<div class="rsub">Machines wear as they run: below 40% a line runs at half speed, at 0% it stops. ${A.staff.mechanic ? 'Your mechanic repairs them on their own.' : 'A Mechanic (Staff) repairs them on their own.'}</div>`;
    $('fclines').querySelectorAll('[data-fcfix]').forEach(b => b.onclick = () => { const m = repair(+b.dataset.fcfix); if (m) toast(m); });

    $('fcmat').innerHTML = `<div class="rrow"><span class="grow">Materials</span><b>${A.mat}</b></div>
      <div class="srow"><div class="grow"><b>Order ${MAT_PACK} materials</b><div class="sub">${A.staff.buyer ? 'Your purchasing agent reorders on their own, 15% cheaper' : 'A Purchasing agent (Staff) reorders on their own, 15% cheaper'}</div></div>${btn('data-fcmat', matCost(), `Buy &middot; ${money(matCost())}`)}</div>`;
    $('fcmat').querySelector('[data-fcmat]')?.addEventListener('click', () => { const m = buyMaterials(); if (m) toast(m); });

    const dockText = LINES.filter(l => A.dock[l.id]).map(l => `${A.dock[l.id]} ${l.name.toLowerCase()}`).join(', ');
    const right = truck.load ? '<span class="hired">Truck out</span>' : !sum(A.dock) ? '<span class="lockd">No crates yet</span>' : `<button class="hire" data-fcship>Ship ${Math.min(TRUCK_LOAD, sum(A.dock))}</button>`;
    $('fcship').innerHTML = `<div class="rrow"><span class="grow">Crates at the dock</span><b>${sum(A.dock)} / ${dockCap()}</b></div>
      <div class="meter"><div style="width:${Math.min(100, (sum(A.dock) / dockCap()) * 100)}%"></div></div>
      <div class="srow"><div class="grow"><b>Shipping truck</b><div class="sub">${dockText || 'Nothing waiting'} &middot; up to ${TRUCK_LOAD} crates a trip, paid on delivery</div></div>${right}</div>
      <div class="rsub">${A.staff.shipper ? 'Your shipper sends the truck once there are 10 crates.' : 'A Shipper (Staff) sends the truck on their own.'} When the dock is full, the lines stop.</div>`;
    $('fcship').querySelector('[data-fcship]')?.addEventListener('click', () => { const m = ship(); if (m) toast(m); });

    $('fcstaff').innerHTML = FC_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-fchire="${s.id}"`, price)}</div>`;
    }).join('') + (!crewReady() ? '<div class="rsub"><b>Opening crew:</b> hire a line worker. Line 1 starts making toys once they are on.</div>' : '');
    $('fcstaff').querySelectorAll('[data-fchire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.fchire); if (m) toast(m); });

    $('fcups').innerHTML = Object.entries(UPS).map(([id, u]) => {
      const lock = !crewReady() ? 'Hire a line worker first' : id === 'line3' && !A.up.line2 ? 'Build line 2 first' : '';
      return `<div class="srow"><div class="grow"><b>${u.name}</b><div class="sub">${u.sub}</div></div>
        ${A.up[id] ? '<span class="hired">Done</span>' : lock ? `<span class="lockd">${lock}</span>` : btn(`data-fcup="${id}"`, u.cost)}</div>`;
    }).join('') + '<div class="rsub"><b>Also:</b> with the factory open, the General Store can buy its Factory supply deal and pay the normal price instead of 50% more from out of town.</div>';
    $('fcups').querySelectorAll('[data-fcup]').forEach(b => b.onclick = () => upgrade(b.dataset.fcup));
    lastCash = S.cash;
  }
  function upgrade(id) {
    const u = UPS[id];
    if (!u || A.up[id] || S.cash < u.cost || !crewReady() || (id === 'line3' && !A.up.line2)) return;
    S.cash -= u.cost; A.up[id] = 1;
    if (id === 'line2' || id === 'line3') A.wear[id === 'line2' ? 1 : 2] = 100;
    drawLines(); drawCrates();
    toast(id === 'line2' || id === 'line3' ? `${u.name} built: hire a line worker for it` : 'Upgrade done');
    game.refresh(); game.save(); renderPanel();
  }
  function hire(id) {
    const s = FC_STAFF.find(x => x.id === id);
    const price = s.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++;
    spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the factory`;
  }
  const jobs = () => FC_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const wages = () => FC_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);
  // end of the city day: the rating moves halfway toward how today went
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    const target = 3.0 + Math.min(0.9, s.made / 60) + Math.min(0.4, s.trips * 0.1) - Math.min(1.2, s.stalls / 60) + 0.2 * (A.staff.manager > 0) + 0.15 * (A.up.qc ? 1 : 0)
      - 0.3 * lines.filter(l => lineOwned(l.i) && A.wear[l.i] < 40).length;
    if (s.made || s.trips) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    stats = freshStats();
    const made = LINES.filter(l => s.byLine[l.id]).map(l => `${s.byLine[l.id]} ${l.name.toLowerCase()}`).join(', ');
    return { rev: s.sales, cost: s.spent + s.repairs, stars: A.stars, starsWas,
      flag: s.stalls > 30 ? (sum(A.dock) >= dockCap() ? 'The shipping dock filled up: ship more often' : 'The lines ran out of materials') : '',
      lines: [
        `${s.made} crates made${made ? ` (${made})` : ''}`,
        s.trips && `${s.trips} truck${s.trips === 1 ? '' : 's'} shipped ${s.shipped} crates for ${money(s.sales)}`,
        (s.spent || s.repairs) && `${money(s.spent)} on materials${s.repairs ? `, ${money(s.repairs)} on repairs` : ''}`,
      ] };
  }
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('fcsum')) return;
    $('fcday').textContent = `Day ${S.day}`;
    $('fcstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; busy lines, regular shipments and machines kept in shape raise it`;
    $('fcsum').innerHTML = !crewReady() ? '<b style="color:var(--coral)">Hire your opening crew: a line worker</b>'
      : `${lines.filter(l => l.running).length} of ${lineCount()} line${lineCount() === 1 ? '' : 's'} running &middot; ${stats.made} crates today &middot; ${money(stats.sales)} shipped`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); }
  }

  // ---------- update ----------
  let active = false, clockT = 0;
  function update(dt) {
    clockT += dt;
    if (crewReady()) { lines.forEach(l => lineTick(l, dt)); autoTick(dt); }
    staffTick(dt);
    truckUpdate(dt);
    if (vanT > 0) {
      vanT -= dt;
      const d = vanT > 4.5 ? (6 - vanT) / 1.5 : vanT > 1.5 ? 1 : vanT / 1.5;
      van.visible = true; van.position.lerpVectors(VAN_FAR, VAN_AT, Math.max(0, Math.min(1, d)));
      if (vanT <= 0) van.visible = false;
    }
    bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'Factory'); bgCash = 0; }
    if (!active) return;
    // the presses stamp and the goods ride the belts while a line runs
    for (const l of lines) {
      if (!l.root.visible) continue;
      const p = l.running ? l.t / l.L.every : 0;
      l.ram.position.y = 2.25 - (l.running ? Math.max(0, Math.sin(clockT * 5)) * 0.9 : 0);
      l.goods.forEach((g, j) => { g.visible = l.running; g.position.x = BELT_X0 + ((p + j / 4) % 1) * (BELT_X1 - BELT_X0); });
      const st = lineState(l), w = Math.round(A.wear[l.i]);
      const html = st === 'run' ? (w < 40 ? `<div class="sn">Worn ${w}%: half speed</div>` : '') : st === 'closed' ? '' : `<div class="sn">${STATE_TEXT[st]}</div>`;
      l.tag.visible = !!html;
      if (l.tag.element.dataset.h !== html) { l.tag.element.innerHTML = html; l.tag.element.dataset.h = html; }
    }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= 1 / 60; p.o.position.y += 0.015; if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); } }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  drawLines(); drawMat(); drawCrates();
  function enter() { active = true; lines.forEach(l => { l.tag.visible = false; }); renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; lines.forEach(l => { l.tag.visible = false; }); truck.tag.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  function alert() {
    if (!crewReady()) return { text: 'Hire a line worker to open the factory', bad: true };
    const broken = lines.find(l => lineOwned(l.i) && manned(l.i) && A.wear[l.i] <= 0);
    if (broken) return { text: `Line ${broken.i + 1} has broken down: repair it`, bad: true };
    if (sum(A.dock) >= dockCap()) return { text: 'The shipping dock is full: ship the crates', bad: true };
    if (lines.some(l => manned(l.i) && A.mat < l.L.mat)) return { text: 'The factory is out of materials: order more', bad: true };
    if (lines.some(l => lineOwned(l.i) && !manned(l.i))) return { text: 'A production line has no worker: hire a line worker', bad: false };
    return null;
  }
  const peek = () => stats;
  return { buys: () => Object.keys(UPS).map(id => !!A.up[id]), title: 'Industrial Factory', peek, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, crewReady,
    _t: { A, truck, lines, stats: () => stats, ship, buyMaterials, upgrade, repair }, zoom: 1.9, fit: [40, 28], center: V(0, -0.5) };
}
