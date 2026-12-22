import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';

// The Food Warehouse: the city's pantry. When the Farm's barn or an Animal Farm pen is full, the extra comes here
// instead of going to waste. Restaurants restock from here 15% below the supplier, with farm produce and the Animal
// Farm's butchered meat. Whatever is still on the racks at the end of the day is sold wholesale.
// It also unlocks more fields, more farmhands and the Hayride at the Farm, and turkeys and meat cuts at the Animal Farm.
export const WH_DISCOUNT = 0.15;
// meat the butchers cut for the restaurants: kind → the restaurant that cooks it
export const MEATS = {
  wings:  { name: 'Chicken wings', short: 'Wings', from: 'chickens', dest: 'restaurant', wholesale: 3 },
  turkey: { name: 'Turkey breasts', short: 'Turkey', from: 'turkeys', dest: 'trattoria', wholesale: 6 },
  chops:  { name: 'Pork chops', short: 'Chops', from: 'pigs', dest: 'luxury', wholesale: 9 },
};
export const MEAT_KEEP = 40; // meat above this many of a kind is sold wholesale at the end of the day
// what the end-of-day sale pays for farm produce and animal products (the full market price)
const PRICE = { corn: 2, beans: 2.5, tomatoes: 3, peppers: 3.5, avocados: 5.5, wheat: 2.2, grapes: 5, soybeans: 1.6,
  chickens: 3, cows: 12, sheep: 16, pigs: 24, pond: 5, cattle: 18 };
const NAME = { corn: 'corn', beans: 'beans', tomatoes: 'tomatoes', peppers: 'peppers', avocados: 'avocados', wheat: 'wheat', grapes: 'grapes', soybeans: 'soybeans',
  chickens: 'eggs', cows: 'milk', sheep: 'wool', pigs: 'truffles', pond: 'fish', cattle: 'beef' };
// which restaurant each crop is fresh produce for
const CROP_FOR = { corn: 'restaurant', beans: 'restaurant', tomatoes: 'restaurant', peppers: 'restaurant', avocados: 'restaurant', wheat: 'trattoria', grapes: 'trattoria' };
const DESTS = { restaurant: 'Cantina', trattoria: 'Trattoria', luxury: 'Steakhouse' };
const destName = d => DESTS[d] || (d === 'mall' ? 'Shopping Mall' : d);
export const WH_STAFF = [
  { id: 'forklift', name: 'Forklift driver', role: 'Unloads the farm trucks and stacks the racks. Opens the warehouse', cost: [2200, 4000], wage: 30, kind: 'job' },
  { id: 'driver', name: 'Delivery driver', role: 'Drives a delivery on their own whenever a restaurant runs low, or the Shopping Mall\'s sushi bar runs out of fish (otherwise you click Deliver)', cost: [6200], wage: 45, kind: 'job' },
  { id: 'manager', name: 'Manager', role: 'Lends a hand unloading when the dock backs up', cost: [12000], wage: 90, kind: 'boss' },
];
const GATE = ['forklift'];
const CAP = [200, 500, 1000], CAP_COST = [15000, 38000];
const COLD_COST = 20000, TRUCK2_COST = 25000, GROW_COST = 90000; // grow: fast-growth contract with both farms
const STOCK_FULL = 60; // a restaurant with this much dry stock is full
const LOAD = 12, TRIP = 16, DELIVER_STOCK = 10, FRESH_CAP = 60, MEAT_ROOM = 30, MEAT_LOAD = 20;
// the hall: x -14..14, z -10..9; the farm dock on the left wall, the delivery dock on the right
const XW = -14, XE = 14, ZB = -10, ZF = 9;
const FARM_DOCK = new THREE.Vector3(XW + 1.2, 0, -2), OUT_DOCK = new THREE.Vector3(XE - 1.4, 0, -2);
const RACK_X = [-8, -3, 2, 7], RACK_Z = [-6.4, -1.2, 4.0];
const V = (x, z) => new THREE.Vector3(x, 0, z);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createWarehouse(game) {
  const S = game.state;
  S.warehouse = { open: true, staff: {}, up: {}, size: 0, store: {}, dock: {}, ...(S.warehouse || {}) };
  const A = S.warehouse;
  A.stars ??= 2.5;
  for (const s of WH_STAFF) A.staff[s.id] ??= 0;
  const crewReady = () => GATE.every(id => A.staff[id] > 0);
  const cap = () => CAP[A.size];
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const total = () => sum(A.store) + sum(A.dock);
  const room = () => Math.max(0, cap() - total());
  const isOpen = id => id === 'restaurant' ? true : id === 'trattoria' ? !!S.trattoria?.open : !!game.isUnlocked?.(id);
  const venue = id => (id === 'restaurant' ? game.restaurant?.() : id === 'trattoria' ? game.trattoria?.() : game.luxury?.());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe7e5e4);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8b89a, 1.7));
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
  const extras = new THREE.Group(); world.add(extras);
  (function buildHall() {
    const W = XE - XW, CX = (XE + XW) / 2, D = ZF - ZB, CZ = (ZF + ZB) / 2;
    k.S.box(world, W + 16, 0.3, D + 6, 0xa8a29e, CX, -0.62, CZ + 1, { edges: false }).castShadow = false; // the yard
    k.S.box(world, W, 0.32, D, 0xd6d3d1, CX, -0.32, CZ, { edges: false }).castShadow = false;            // concrete floor
    for (let z = ZB + 3; z < ZF; z += 5.2) k.S.box(world, W - 1, 0.02, 0.14, 0xfacc15, CX, 0, z - 0.3, { edges: false }).castShadow = false; // aisle lines
    // walls: back full height, the sides with dock doors, the front low so you can see in
    k.S.box(world, W + 0.3, 4.2, 0.3, 0xb45309, CX, 0, ZB);
    for (const [x, dz] of [[XW, FARM_DOCK.z], [XE, OUT_DOCK.z]]) {
      k.S.box(world, 0.3, 4.2, dz - 1.6 - ZB, 0xb45309, x, 0, (ZB + dz - 1.6) / 2);
      k.S.box(world, 0.3, 4.2, ZF - (dz + 1.6), 0xb45309, x, 0, (ZF + dz + 1.6) / 2);
      k.S.box(world, 0.3, 1.2, 3.2, 0xb45309, x, 3.0, dz);
      k.S.box(world, 2.6, 0.3, 3.4, 0x78716c, x + Math.sign(x) * 1.4, 0, dz); // dock plate
    }
    for (const [a, b] of [[XW, -1.6], [1.6, XE]]) k.S.box(world, b - a, 0.6, 0.3, 0xd97706, (a + b) / 2, 0, ZF);
    k.sign(world, 'FOOD WAREHOUSE', 5.4, 0.9, 0, 1.3, ZF + 0.2, { bg: '#d97706', fg: '#ffffff' });
    k.sign(world, 'FROM THE FARMS', 2.6, 0.4, XW - 0.2, 3.9, FARM_DOCK.z, { bg: '#2a9459', fg: '#ffffff' }).rotation.y = -Math.PI / 2;
    k.sign(world, 'DELIVERIES', 2.2, 0.4, XE + 0.2, 3.9, OUT_DOCK.z, { bg: '#334155', fg: '#ffffff' }).rotation.y = Math.PI / 2;
    // office in the front corner
    k.S.box(world, 3.6, 2.4, 2.6, 0xfef3c7, -10.6, 0, 6.6);
    k.S.box(world, 2.2, 0.9, 0.08, C.glass, -10.6, 1.2, 5.28, { edges: false });
    k.sign(world, 'OFFICE', 1.4, 0.32, -10.6, 2.55, 5.3, { bg: '#78350f', fg: '#ffffff' });
    for (const [x, z, s] of [[XE + 5, ZF - 1, 1.0], [XW - 5, ZF - 0.5, 0.9], [XW - 4, ZB + 1, 1.1]]) k.S.tree(world, x, z, s);
    addHit(4, 3, 3, -10.6, 1.5, 6.6, { type: 'office', x: -10.6, z: 6.6 });
    addHit(4, 3, 4, XW - 2.5, 1.5, FARM_DOCK.z, { type: 'inbound', x: XW - 2.5, z: FARM_DOCK.z });
    addHit(4, 3, 9, XE + 3, 1.5, OUT_DOCK.z + 2.3, { type: 'trucks', x: XE + 3, z: OUT_DOCK.z + 2.3 });
  })();
  // the racks: 12 bays, filled in proportion to what's stored
  const racks = [];
  for (const z of RACK_Z) for (const x of RACK_X) {
    const r = { x, z, root: new THREE.Group(), boxes: new THREE.Group(), n: -1 };
    r.root.position.set(x, 0, z);
    for (const y of [0.15, 1.35, 2.55]) k.S.box(r.root, 3.6, 0.1, 1.4, 0xf97316, 0, y, 0, { edges: false });
    for (const dx of [-1.75, 1.75]) for (const dz of [-0.62, 0.62]) k.S.box(r.root, 0.12, 3.6, 0.12, 0x1e40af, dx, 0, dz, { edges: false });
    r.root.add(r.boxes);
    world.add(r.root);
    addHit(3.8, 3.6, 1.6, x, 1.8, z, { type: 'rack', x, z });
    racks.push(r);
  }
  function drawRacks() {
    const per = Math.round((sum(A.store) / cap()) * racks.length * 6); // 6 pallets a bay
    let left = per;
    for (const r of racks) {
      const n = Math.min(6, left); left -= n;
      if (r.n === n) continue;
      r.n = n; r.boxes.clear();
      for (let i = 0; i < n; i++) {
        const lvl = Math.floor(i / 2), side = i % 2 ? 0.85 : -0.85, c = [0xc89b6a, 0xd9c27a, 0x9fd8f5][lvl];
        k.S.box(r.boxes, 1.5, 0.9, 1.1, c, side, 0.25 + lvl * 1.2, 0, { edges: false });
      }
    }
  }
  function buildExtras() {
    extras.clear();
    if (A.up.cold) {
      // the cold room in the back corner: insulated white walls, a strip-curtain door, a compressor on the roof
      k.S.box(extras, 4.6, 3.0, 3.4, 0xf8fafc, 10.6, 0, -7.6);
      k.S.box(extras, 1.4, 2.2, 0.06, 0xbae6fd, 10.6, 0.1, -5.86, { edges: false });
      k.S.box(extras, 1.2, 0.6, 1.0, C.steel, 11.4, 3.0, -8.0);
      k.sign(extras, 'COLD ROOM', 1.8, 0.34, 10.6, 2.55, -5.84, { bg: '#0ea5e9', fg: '#ffffff' });
    }
  }

  // ---------- vehicles ----------
  function truck(color) {
    const g = new THREE.Group();
    k.S.box(g, 4.0, 2.0, 2.0, 0xffffff, -0.6, 0.4, 0);
    k.S.box(g, 1.3, 1.4, 2.0, color, 2.0, 0.4, 0);
    k.S.box(g, 0.06, 0.7, 1.7, C.glass, 2.66, 1.1, 0, { edges: false });
    k.S.box(g, 4.02, 0.36, 2.02, color, -0.6, 1.4, 0, { edges: false });
    for (const [x, z] of [[-1.8, -1.0], [-1.8, 1.0], [1.9, -1.0], [1.9, 1.0]]) { const w = k.cyl(g, 0.38, 0.38, 0.24, 0x1f2937, x, 0.38, z, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.38; }
    world.add(g);
    return g;
  }
  // the farm truck backs up to the inbound door whenever produce arrives
  const farmTruck = truck(0x2a9459);
  const FT_AT = V(XW - 4.6, FARM_DOCK.z), FT_FAR = V(XW - 4.6, ZF + 18);
  farmTruck.rotation.y = Math.PI / 2; farmTruck.position.copy(FT_FAR); farmTruck.visible = false;
  let farmT = 0;
  // delivery trucks: one, or two with the upgrade
  const trucks = [0, 1].map(i => {
    const g = truck(0xd97706);
    const home = V(XE + 4.6, OUT_DOCK.z + i * 4.6);
    g.rotation.y = -Math.PI / 2; g.position.copy(home);
    const tag = label('', 'sb'); tag.position.set(0, 3.4, 0); g.add(tag);
    return { i, g, home, t: 0, load: null, tag };
  });
  const truckOn = t => t.i === 0 || A.up.truck2;
  // the forklift: carries a pallet from the inbound door to a rack
  function forkliftMesh() {
    const g = new THREE.Group();
    k.S.box(g, 1.2, 0.7, 1.8, 0xfacc15, 0, 0.2, 0);
    k.S.box(g, 0.9, 0.08, 1.4, 0x1f2937, 0, 1.6, -0.1, { edges: false });
    for (const x of [-0.45, 0.45]) k.S.box(g, 0.08, 1.5, 0.08, 0x1f2937, x, 0.4, -0.6, { edges: false });
    for (const x of [-0.3, 0.3]) k.S.box(g, 0.1, 0.06, 1.0, C.steel, x, 0.2, -1.3, { edges: false });
    k.S.ball(g, 0.26, 0xe0ac69, 0, 1.45, 0.2);
    const pallet = new THREE.Group(); g.add(pallet); pallet.visible = false;
    k.S.box(pallet, 1.1, 0.7, 0.9, 0xc89b6a, 0, 0.3, -1.3);
    g.userData.pallet = pallet;
    world.add(g);
    return g;
  }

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
  const team = { forklift: [], driver: [], manager: [] };
  function spawnStaff(id) {
    const n = team[id].length;
    if (id === 'forklift') {
      const home = V(-6 + n * 2.6, 7.0);
      const g = forkliftMesh(); g.position.copy(home);
      team.forklift.push({ id, mesh: g, home, path: [], job: null, speed: 4.2 });
    } else if (id === 'driver') {
      const a = { id, mesh: person(0xd97706, 0x1f2937), home: V(XE - 2.4, 6.4) }; a.mesh.position.copy(a.home); team.driver.push(a);
    } else {
      const a = { id, mesh: person(0x1f2937, null), home: V(-10.6, 4.6), path: [], job: null, speed: 3.6 }; a.mesh.position.copy(a.home);
      const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); a.mesh.add(tag);
      team.manager.push(a);
    }
  }
  for (const s of WH_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  // drive along the front aisle (z = 6.6), then up the aisle between racks
  const AISLE = [-10.5, -5.5, -0.5, 4.5, 9.5];
  function route(p, t) {
    const ax = AISLE.reduce((a, c) => (Math.abs(c - t.x) < Math.abs(a - t.x) ? c : a), AISLE[0]);
    return [V(p.x, 6.6), V(ax, 6.6), V(ax, t.z), t.clone()];
  }
  function walk(a, dt) {
    if (!a.path.length) return true;
    const m = a.mesh, t = a.path[0];
    const dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz), s = a.speed * dt;
    if (d <= s) { m.position.set(t.x, 0, t.z); a.path.shift(); }
    else { m.position.x += dx / d * s; m.position.z += dz / d * s; m.rotation.y = Math.atan2(dx, dz) + (a.id === 'forklift' ? Math.PI : 0); }
    return !a.path.length;
  }
  // a pallet from the inbound dock to the racks: up to LOAD units
  function unloadJob(a) {
    if (!sum(A.dock)) return false;
    const r = racks[Math.floor(Math.random() * racks.length)];
    a.job = { steps: [
      { at: V(FARM_DOCK.x + 1.6, FARM_DOCK.z), dur: 0.8, run: () => {
        let n = 0; a.carry = {};
        for (const key of Object.keys(A.dock)) { const m = Math.min(LOAD - n, A.dock[key]); if (m > 0) { a.carry[key] = m; A.dock[key] -= m; n += m; if (!A.dock[key]) delete A.dock[key]; } if (n >= LOAD) break; }
        return n > 0;
      } },
      { at: V(r.x + (r.x < 0 ? 2.5 : -2.5), r.z + 1.3), dur: 0.8, run: () => {
        for (const [key, n] of Object.entries(a.carry || {})) A.store[key] = (A.store[key] || 0) + n;
        stats.shelved += sum(a.carry || {}); a.carry = null; drawRacks(); return true;
      } },
    ] };
    return true;
  }
  function runJob(a, dt) {
    const j = a.job;
    if (!j.cur) { j.cur = j.steps.shift(); if (!j.cur) { a.job = null; a.path = route(a.mesh.position, a.home); return; } a.path = route(a.mesh.position, j.cur.at); j.t = 0; }
    if (!walk(a, dt)) return;
    j.t += dt;
    if (j.t < j.cur.dur) return;
    const ok = j.cur.run();
    j.cur = null;
    if (!ok) { a.job = null; a.carry = null; a.path = route(a.mesh.position, a.home); }
  }

  // ---------- storage: what the farms send, what the restaurants take ----------
  // farm produce and animal products: the farms call this when their own barn or pen is full. Returns what fit.
  function store(key, n) {
    if (!crewReady()) return 0;
    const m = Math.min(n, room());
    if (m <= 0) { stats.refused += n; return 0; }
    A.dock[key] = (A.dock[key] || 0) + m;
    stats.intake += m;
    farmT = 6; // the farm truck shows up at the inbound door
    return m;
  }
  // the butchers' meat goes straight onto the racks (the cold room keeps it)
  function storeMeat(kind, n) {
    if (!crewReady()) return 0;
    const m = Math.min(n, room());
    if (m <= 0) return 0;
    A.store['m:' + kind] = (A.store['m:' + kind] || 0) + m;
    stats.meatIn += m;
    drawRacks();
    return m;
  }
  const have = key => A.store[key] || 0;
  function take(key, n) { const m = Math.min(n, have(key)); if (m > 0) { A.store[key] -= m; if (!A.store[key]) delete A.store[key]; } return m; }
  // the Zoo's feed: meat from the meat racks, greens from the crops (no fish here)
  function feedOut(kind, n) { let got = 0; if (kind === 'fish') return 0;
    for (const key of Object.keys(A.store)) { if (got >= n) break; if ((kind === 'meat') === key.startsWith('m:')) got += take(key, n - got); }
    return got; }
  const freshFor = d => Object.keys(A.store).filter(key => CROP_FOR[key] === d).reduce((a, key) => a + A.store[key], 0);
  const meatFor = d => Object.keys(MEATS).find(m => MEATS[m].dest === d);
  // the price of a delivery: ten units of the restaurant's stock, 15% below its supplier
  const stockCost = d => Math.round((venue(d)?.stockCost?.() ?? 60) * (1 - WH_DISCOUNT) * (game.harbor?.()?.importDisc?.('import') ?? 1));
  // load a truck for a restaurant: stock at the discount, fresh produce for its kitchen, and its meat
  function deliver(d, auto = false) {
    const t = trucks.find(t => truckOn(t) && !t.load);
    if (!t || !crewReady() || !isOpen(d) || !venue(d)) return '';
    const v = venue(d), need = v.pantry?.() || {};
    const stockN = (need.stock ?? 0) < STOCK_FULL ? DELIVER_STOCK : 0; // a full pantry gets no more dry stock, just produce and meat
    const cost = stockN ? stockCost(d) : 0;
    if (S.cash < cost) return `A delivery costs ${money(cost)}`;
    S.cash -= cost; stats.spent += cost; stats.saved += Math.round(cost / (1 - WH_DISCOUNT) - cost);
    let fresh = 0;
    const want = Math.max(0, (need.freshRoom ?? FRESH_CAP));
    for (const key of Object.keys(A.store).filter(key => CROP_FOR[key] === d)) { if (fresh >= want) break; fresh += take(key, want - fresh); }
    const mk = meatFor(d), meat = mk ? take('m:' + mk, Math.min(MEAT_LOAD, Math.max(0, MEAT_ROOM - (need.meat || 0)))) : 0;
    t.load = { d, stock: stockN, fresh, meat, mk }; t.t = 0;
    stats.deliveries++; stats.byDest[d] = (stats.byDest[d] || 0) + 1;
    drawRacks();
    game.refresh();
    if (!auto) toast(`Truck loaded for the ${DESTS[d]}: ${stockN} ingredients${fresh ? `, ${fresh} farm produce` : ''}${meat ? `, ${meat} ${MEATS[mk].name.toLowerCase()}` : ''}`);
    return '';
  }
  // the Shopping Mall's sushi bar: a truck of fish, at the mall's (already discounted) price
  const mallV = () => (isOpen('mall') ? game.mall?.() : null);
  function deliverMall(auto = false) {
    const t = trucks.find(t => truckOn(t) && !t.load), m = mallV();
    if (!t || !crewReady() || !m?.fishOrder) return '';
    const { n, cost } = m.fishOrder();
    if (S.cash < cost) return `A delivery costs ${money(cost)}`;
    S.cash -= cost; stats.spent += cost;
    t.load = { d: 'mall', stock: 1, fresh: 0, meat: 0, fish: n }; t.t = 0;
    stats.deliveries++; stats.byDest.mall = (stats.byDest.mall || 0) + 1;
    game.refresh();
    if (!auto) toast(`Truck loaded for the Shopping Mall: ${n} fish for the sushi bar`);
    return '';
  }
  function truckUpdate(t, dt) {
    if (!truckOn(t)) { t.g.visible = false; return; }
    t.g.visible = true;
    if (!t.load) { t.g.position.copy(t.home); t.tag.visible = false; return; }
    t.t += dt;
    const trip = TRIP, d = t.t < 2.5 ? t.t / 2.5 : t.t < trip - 2.5 ? 1 : Math.max(0, (trip - t.t) / 2.5);
    t.g.position.set(t.home.x, 0, t.home.z + d * 20);
    if (t.load.stock && t.t >= trip / 2) { // drops it all at the restaurant
      const L = t.load;
      if (L.d === 'mall') game.mall?.()?.warehouseDrop?.({ fish: L.fish });
      else venue(L.d)?.warehouseDrop?.({ stock: L.stock, fresh: L.fresh, meat: L.meat, kind: L.mk });
      stats.freshOut += L.fresh; stats.meatOut += L.meat;
      L.stock = 0;
    }
    t.tag.visible = active;
    if (active) { const html = `<div class="sn">${t.t < trip / 2 ? `To the ${destName(t.load.d)} · ${Math.ceil(trip / 2 - t.t)}s` : `Coming back · ${Math.ceil(trip - t.t)}s`}</div>`; if (t.tag.element.dataset.h !== html) { t.tag.element.innerHTML = html; t.tag.element.dataset.h = html; } }
    if (t.t >= trip) { t.load = null; t.g.position.copy(t.home); renderPanel(); }
  }
  // the delivery driver: a restaurant that runs low gets a truck on its own
  let driveT = 0;
  function driverTick(dt) {
    if (!A.staff.driver) return;
    driveT -= dt;
    if (driveT > 0) return;
    driveT = 2;
    const busy = d => trucks.some(t => t.load?.d === d);
    for (const d of Object.keys(DESTS)) {
      const v = isOpen(d) && venue(d);
      if (!v || busy(d)) continue;
      const p = v.pantry?.() || {}, mk = meatFor(d);
      const low = (p.stock ?? 99) < 12 || (mk && have('m:' + mk) >= 4 && (p.meat || 0) < 8) || (freshFor(d) >= 10 && (p.freshRoom || 0) >= 20);
      if (low && S.cash >= stockCost(d) + 50) { deliver(d, true); return; }
    }
    const m = mallV();
    if (m?.fishLeft && !busy('mall') && m.fishLeft() < 12 && S.cash >= m.fishOrder().cost + 50) deliverMall(true);
  }

  // ---------- input ----------
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'rack') toast(`On the racks: ${sum(A.store)} of ${cap()}. ${storeText() || 'Empty for now.'}`);
    else if (a.type === 'inbound') toast(sum(A.dock) ? `${sum(A.dock)} waiting at the inbound door for a forklift` : 'The farm trucks unload here when the Farm\'s barn or an Animal Farm pen is full');
    else if (a.type === 'trucks') toast(A.staff.driver ? 'Your delivery driver sends a truck whenever a restaurant runs low' : 'Send a truck from the Deliveries card');
    else if (a.type === 'office') toast(A.staff.manager ? 'The manager helps unload when the dock backs up' : 'The office: hire a manager in Staff');
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.92, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a; if (a) ring.position.set(a.x, 0.05, a.z); }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null || !active) return;
    const o = label(text, `pop ${cls}`); o.position.set(pos.x, 2.6, pos.z); scene.add(o); pops.push({ o, t: 1.3 }); }
  const toastEl = document.getElementById('whtoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- panel ----------
  const freshStats = () => ({ intake: 0, refused: 0, shelved: 0, meatIn: 0, deliveries: 0, spent: 0, saved: 0, freshOut: 0, meatOut: 0, surplus: 0, surplusN: 0, byDest: {} });
  let stats = freshStats();
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const keyName = key => key.startsWith('m:') ? MEATS[key.slice(2)].name.toLowerCase() : NAME[key] || key;
  const storeText = () => Object.entries(A.store).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([key, n]) => `${n} ${keyName(key)}`).join(', ');
  const lockReason = s => (!crewReady() && !GATE.includes(s.id) ? 'Hire a forklift driver first' : s.id === 'manager' && !WH_STAFF.every(x => x.id === 'manager' || A.staff[x.id] > 0) ? 'Hire everyone else first' : '');
  // every upgrade, with its next price (null once it is bought)
  const upRows = () => [
    ['size', 'Bigger racks', CAP_COST[A.size] ?? null, `Holds ${cap()}${A.size < 2 ? ` &middot; next: ${CAP[A.size + 1]}` : ''}`],
    ['cold', 'Cold room', A.up.cold ? null : COLD_COST, 'Farm-fresh dishes earn 10% more in every restaurant'],
    ['truck2', 'Second delivery truck', A.up.truck2 ? null : TRUCK2_COST, 'Two deliveries on the road at once'],
    ['grow', 'Fast-growth contract', A.up.grow ? null : GROW_COST, 'Crops at the Farm and everything at the Animal Farm take half as long to produce (while the warehouse is staffed)'],
  ];
  function renderPanel() {
    if (!$('whstore')) return;
    const meats = Object.keys(MEATS).map(m => `${MEATS[m].short} ${have('m:' + m)}`).join(' &middot; ');
    $('whstore').innerHTML = `<div class="rrow"><span class="grow">On the racks</span><b>${sum(A.store)} / ${cap()}</b></div>
      <div class="meter"><div style="width:${Math.min(100, (total() / cap()) * 100)}%"></div></div>
      <div class="rsub">${storeText() || 'Nothing yet.'}${sum(A.dock) ? ` &middot; <b>${sum(A.dock)} waiting at the inbound door</b>` : ''}</div>
      <div class="rsub"><b>Meat:</b> ${meats}. The Animal Farm's butchers send it here once you own chickens, turkeys or pigs.</div>
      <div class="rsub">When the Farm's barn or an Animal Farm pen is full, the extra comes here. At the end of the day farm produce and animal products still on the racks are sold wholesale at the full market price, and meat above ${MEAT_KEEP} of a kind.</div>`;

    $('whdeliver').innerHTML = Object.keys(DESTS).map(d => {
      if (!isOpen(d) || !venue(d)) return `<div class="srow"><div class="grow"><b>${DESTS[d]}</b><div class="sub">Not open yet</div></div></div>`;
      const p = venue(d).pantry?.() || {}, mk = meatFor(d), out = trucks.find(t => t.load?.d === d), free = trucks.some(t => truckOn(t) && !t.load);
      const sub = `Stock ${p.stock ?? '?'}${p.fresh != null && d !== 'luxury' ? ` &middot; fresh ${p.fresh}/${FRESH_CAP}` : ''}${mk ? ` &middot; ${MEATS[mk].short.toLowerCase()} ${p.meat || 0}` : ''} &middot; here: ${freshFor(d) ? `${freshFor(d)} produce, ` : ''}${mk ? `${have('m:' + mk)} ${MEATS[mk].short.toLowerCase()}` : ''}`;
      const right = !crewReady() ? '<span class="lockd">Hire a forklift driver first</span>' : out ? '<span class="hired">Truck out</span>' : !free ? '<span class="lockd">No free truck</span>' : btn(`data-deliver="${d}"`, stockCost(d), `Deliver &middot; ${money(stockCost(d))}`);
      return `<div class="srow"><div class="grow"><b>${DESTS[d]}</b><div class="sub">${sub}</div></div>${right}</div>`;
    }).join('') + (() => {
      const m = mallV();
      if (!m?.fishOrder) return isOpen('mall') ? '' : '<div class="srow"><div class="grow"><b>Shopping Mall</b><div class="sub">Not open yet</div></div></div>';
      const o = m.fishOrder(), out = trucks.find(t => t.load?.d === 'mall'), free = trucks.some(t => truckOn(t) && !t.load);
      const right = !crewReady() ? '<span class="lockd">Hire a forklift driver first</span>' : out ? '<span class="hired">Truck out</span>' : !free ? '<span class="lockd">No free truck</span>' : btn('data-delmall="1"', o.cost, `Deliver &middot; ${money(o.cost)}`);
      return `<div class="srow"><div class="grow"><b>Shopping Mall</b><div class="sub">Sushi fish ${Math.floor(m.fishLeft())} left &middot; a truck brings ${o.n}</div></div>${right}</div>`;
    })() + `<div class="rsub">A delivery is ${DELIVER_STOCK} ingredients at ${Math.round(WH_DISCOUNT * 100)}% below the supplier, plus the farm produce and meat that restaurant uses. ${A.staff.driver ? 'Your delivery driver sends trucks on their own.' : 'A Delivery driver (Staff) sends trucks on their own.'}</div>`;
    $('whdeliver').querySelectorAll('[data-deliver]').forEach(b => b.onclick = () => { const m = deliver(b.dataset.deliver); if (m) toast(m); renderPanel(); });
    $('whdeliver').querySelectorAll('[data-delmall]').forEach(b => b.onclick = () => { const m = deliverMall(); if (m) toast(m); renderPanel(); });

    $('whstaff').innerHTML = WH_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-whhire="${s.id}"`, price)}</div>`;
    }).join('') + (!crewReady() ? '<div class="rsub"><b>Opening crew:</b> hire a forklift driver. The warehouse takes in food once they are on.</div>' : '');
    $('whstaff').querySelectorAll('[data-whhire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.whhire); if (m) toast(m); });

    const ups = upRows();
    $('whups').innerHTML = ups.map(([id, name, price, sub]) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>
      ${price == null ? '<span class="hired">Done</span>' : !crewReady() ? '<span class="lockd">Hire a forklift driver first</span>' : btn(`data-whup="${id}"`, price)}</div>`).join('')
      + `<div class="rsub"><b>Also unlocked by the warehouse:</b> 6 more fields, 2 more farmhands and the Hayride at the Farm; turkeys, meat cuts and a second butcher at the Animal Farm.</div>`;
    $('whups').querySelectorAll('[data-whup]').forEach(b => b.onclick = () => upgrade(b.dataset.whup));
    lastCash = S.cash;
  }
  function upgrade(id) {
    const price = id === 'size' ? CAP_COST[A.size] : A.up[id] ? null : { cold: COLD_COST, truck2: TRUCK2_COST, grow: GROW_COST }[id];
    if (price == null || S.cash < price || !crewReady()) return;
    S.cash -= price;
    if (id === 'size') A.size++; else A.up[id] = 1;
    buildExtras(); drawRacks();
    toast('Upgrade done');
    game.refresh(); game.save(); renderPanel();
  }
  function hire(id) {
    const s = WH_STAFF.find(x => x.id === id);
    const price = s.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++;
    spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Food Warehouse`;
  }
  const jobs = () => WH_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const wages = () => WH_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);
  // end of the city day: sell the surplus wholesale, and the rating moves halfway toward how today went
  function nightly() {
    let cash = 0, n = 0;
    for (const bin of [A.store, A.dock]) for (const key of Object.keys(bin)) {
      if (key.startsWith('m:')) {
        const extra = bin[key] - MEAT_KEEP;
        if (extra > 0) { cash += extra * MEATS[key.slice(2)].wholesale; n += extra; bin[key] = MEAT_KEEP; }
      } else { cash += bin[key] * (PRICE[key] || 1); n += bin[key]; delete bin[key]; }
    }
    cash = Math.round(cash);
    S.cash += cash; stats.surplus = cash; stats.surplusN = n;
    const s = { ...stats }, starsWas = A.stars;
    const target = 3.0 + Math.min(0.8, s.deliveries * 0.1) + Math.min(0.5, s.intake / 150) - Math.min(1.2, s.refused / 40) + 0.2 * (A.staff.manager > 0) + 0.15 * (A.up.cold ? 1 : 0) + 0.1 * A.size;
    if (s.intake || s.deliveries) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    stats = freshStats(); drawRacks();
    const dests = Object.entries(s.byDest).map(([d, m]) => `${m} to the ${destName(d)}`).join(', ');
    return { rev: cash, cost: s.spent, stars: A.stars, starsWas, flag: s.refused > 20 ? 'The warehouse is full: bigger racks' : '',
      lines: [
        `${s.intake} taken in from the farms${s.meatIn ? `, ${s.meatIn} meat from the butchers` : ''}${s.refused ? ` &middot; <span class="neg">${s.refused} turned away (full)</span>` : ''}`,
        s.deliveries && `${s.deliveries} deliveries (${dests}) &middot; ${money(s.spent)} for ingredients, ${money(s.saved)} below the supplier`,
        (s.freshOut || s.meatOut) && `Delivered ${s.freshOut} farm produce and ${s.meatOut} meat`,
        cash && `Surplus sold wholesale: ${s.surplusN} for ${money(cash)}`,
      ] };
  }
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('whsum')) return;
    $('whday').textContent = `Day ${S.day}`;
    $('whstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; taking in the farms' extra and keeping restaurants stocked raise it`;
    $('whsum').innerHTML = !crewReady() ? '<b style="color:var(--coral)">Hire your opening crew: a forklift driver</b>'
      : `${sum(A.store)} / ${cap()} on the racks &middot; ${trucks.filter(t => t.load).length} truck${trucks.filter(t => t.load).length === 1 ? '' : 's'} out &middot; ${stats.deliveries} deliveries today`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); }
  }

  // ---------- update ----------
  let active = false, clockT = 0, trickleT = 0;
  function update(dt) {
    clockT += dt;
    // forklifts (and the manager, when the dock backs up) move pallets onto the racks
    for (const a of team.forklift) { if (a.job) runJob(a, dt); else if (!unloadJob(a)) walk(a, dt); a.mesh.userData.pallet.visible = !!a.carry; }
    for (const a of team.manager) { if (a.job) runJob(a, dt); else if (!(sum(A.dock) > LOAD * 2 && unloadJob(a))) walk(a, dt); }
    // a little trickles onto the racks by hand even with nobody on a forklift
    trickleT -= dt;
    if (trickleT <= 0) { trickleT = 2; const key = Object.keys(A.dock)[0]; if (key && !team.forklift.length) { A.dock[key]--; if (!A.dock[key]) delete A.dock[key]; A.store[key] = (A.store[key] || 0) + 1; } }
    if (game.dayRunning?.() ?? true) driverTick(dt);
    trucks.forEach(t => truckUpdate(t, dt));
    // the farm truck: in, a pause at the door, out
    if (farmT > 0) {
      farmT -= dt;
      const d = farmT > 4.5 ? (6 - farmT) / 1.5 : farmT > 1.5 ? 1 : farmT / 1.5;
      farmTruck.visible = true;
      farmTruck.position.lerpVectors(FT_FAR, FT_AT, Math.max(0, Math.min(1, d)));
      if (farmT <= 0) farmTruck.visible = false;
    }
    if (!active) return;
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= 1 / 60; p.o.position.y += 0.015; if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); } }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  drawRacks(); buildExtras();
  function enter() { active = true; drawRacks(); renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  function alert() {
    if (!crewReady()) return { text: 'Hire a forklift driver to open the warehouse', bad: true };
    if (room() <= 0) return { text: 'The warehouse is full: bigger racks, or deliver to the restaurants', bad: true };
    if (sum(A.dock) > LOAD * 3) return { text: 'Pallets are piling up at the inbound door: another forklift driver', bad: false };
    if (!A.staff.driver) for (const d of Object.keys(DESTS)) { const p = isOpen(d) && venue(d)?.pantry?.(); if (p && p.stock < 5) return { text: `The ${DESTS[d]} is low on ingredients: send a delivery`, bad: false }; }
    return null;
  }
  const peek = () => stats;
  return { growBoost: () => (A.up.grow && crewReady() ? 2 : 1), buys: () => upRows().map(r => r[2] == null), title: 'Food Warehouse', peek, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, store, storeMeat, have, deliver, crewReady, feedOut,
    _t: { A, trucks, stats: () => stats }, zoom: 1.9, fit: [40, 28], center: V(0, -0.5) };
}
