import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { makeKit, C } from './kit.js';
import { branchKiosk } from './kiosk.js';
import { has, dealRows, buyDeal } from './deals.js';

// The Harbor. One waterfront with two sides. The main screen is the whole harbor from above: cruise ships at the
// terminal on the left, container ships under the cranes on the right, the lighthouse out on the breakwater.
// Two places open close up with people as real models: the cruise terminal (check-in, security, the waiting lounge,
// the gangways) and the container yard (cranes lifting boxes, stacks, the truck gate). Cruise passengers pay a port
// fee; arriving passengers go out into the city as tourists. Container ships pay a fee for every box lifted.
const OVX = -210, TX = 0, YX = 230;
// cruise berths: each line calls every few days with its own ship
export const BERTHS = [
  { id: 'B1', line: 'Island Hopper', trip: '3-night coastal cruise', pax: 800, every: 1, fee: 8, cost: 0, group: 24, col: 0x0ea5e9, arrive: 0.05, len: 14 },
  { id: 'B2', line: 'Sunset Coast', trip: '7-night cruise', pax: 1500, every: 2, fee: 11, cost: 350000, group: 40, col: 0xf97316, arrive: 0.09, len: 16 },
  { id: 'B3', line: 'Grand Voyage', trip: 'world cruise', pax: 3000, every: 3, fee: 14, cost: 700000, group: 70, col: 0x7c3aed, arrive: 0.13, len: 19, needs: 'dredge', tug: true, intl: true },
];
// cargo berths: a container ship every other day at each
export const CARGO = [
  { id: 'C1', name: 'Cargo berth 1', cost: 0, arrive: 0.07, odd: 0 },
  { id: 'C2', name: 'Cargo berth 2', cost: 300000, arrive: 0.11, odd: 1, tug: true },
];
export const SHOPS = {
  cafe: { name: 'Seafood café', cost: 90000, spend: 6, p: 0.3, col: 0x0e7490 },
  duty: { name: 'Duty-free shop', cost: 150000, spend: 18, p: 0.25, col: 0x7c3aed },
};
export const HB_STAFF = [
  { id: 'checkin', name: 'Check-in agent', role: 'Checks cruise passengers in at a desk. Opening crew', cost: [4000, 6000, 8000, 10000], wage: 50 },
  { id: 'crane', name: 'Crane operator', role: 'Runs one crane. Opening crew', cost: [6000, 9000, 12000], wage: 65 },
  { id: 'porter', name: 'Porter', role: 'Takes passengers\' suitcases, so check-in is quicker', cost: [2500, 3500, 4500], wage: 30 },
  { id: 'security', name: 'Security officer', role: 'Runs one security lane (up to 3). With none, one lane runs at half speed', cost: [5000, 7000, 9000], wage: 55 },
  { id: 'dock', name: 'Dock worker', role: 'Moves boxes off the quay: the cranes lift faster', cost: [3000, 4000, 5000, 6000], wage: 40 },
  { id: 'customs', name: 'Customs officer', role: 'No boxes held at customs (held boxes pay half)', cost: [18000], wage: 95 },
  { id: 'dispatcher', name: 'Truck dispatcher', role: 'Trucks clear the yard almost twice as fast', cost: [15000], wage: 80 },
  { id: 'pilot', name: 'Harbor pilot', role: 'Ships berth and sail faster, so more time to board and unload', cost: [35000], wage: 160 },
  { id: 'tug', name: 'Tugboat captain', role: 'Needed for the Grand Voyage and the second cargo berth', cost: [50000], wage: 190 },
  { id: 'clerk', name: 'Shop staff', role: 'Runs the café or the duty-free shop', cost: [2000, 2000], wage: 30 },
  { id: 'manager', name: 'Port manager', role: 'Fuller ships (+5%) and a better rating', cost: [45000], wage: 260, boss: true },
];
const CREW = ['checkin', 'crane'];
const UPS = {
  dredge: [250000, 'Deep-water dredge', 'Deep enough for the Grand Voyage: needed for berth 3'],
  lounge: [120000, 'Terminal lounge', 'Comfier waiting: passengers wait longer for their ship, and are happier'],
  crane2: [180000, 'Second crane', 'Two boxes at a time (needs a second crane operator)'],
  crane3: [260000, 'Third crane', 'Needs a third crane operator', 'crane2'],
  stack: [220000, 'Automated stacking', 'The yard holds 220 boxes instead of 120, and dock workers are quicker'],
  cold: [140000, 'Cold storage', '1 box in 5 is refrigerated and pays double'],
  light: [80000, 'Lighthouse restoration', 'A landmark at the harbor mouth: better rating'],
  tours: [110000, 'Harbor tours', 'A tour boat sells harbor cruises to visitors all day'],
};
export const HB_DEALS = [
  { id: 'export', name: 'Factory export deal', price: 200000, sub: 'Factory goods ship by sea and earn 30% more than by truck', needs: 'factory', needsName: 'the Industrial Factory' },
  { id: 'import', name: 'Warehouse import deal', price: 150000, sub: 'The Food Warehouse buys ingredients 10% cheaper, and supplies the cruise ships (more for ship supplies)', needs: 'warehouse', needsName: 'the Food Warehouse' },
  { id: 'store', name: 'General Store import deal', price: 100000, sub: 'General Store stock costs 10% less', needs: 'giftshop', needsName: 'the General Store' },
  { id: 'hotel', name: 'Hotel cruise package', price: 120000, sub: 'Nearly half of arriving cruise passengers book a night at your Hotel', needs: 'hotel', needsName: 'the Hotel' },
];
const LIFT_FEE = 70, YARD = [120, 220];
const SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899, 0x64748b, 0xf97316, 0xfde047];
const BOXC = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x0f766e, 0x9333ea, 0xea580c, 0x475569];
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const kmoney = n => n >= 1000000 ? `$${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M` : `$${Math.round(n / 1000)}k`;
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function label(html, cls) { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return new CSS2DObject(el); }
const CAM_DIR = new THREE.Vector3(0, 1.15, 1).normalize();
const aim = (x, y, z) => V(x, 0, z - y * CAM_DIR.z / CAM_DIR.y);
const VIEWS = {
  ov: { name: 'Overview', center: aim(OVX - 6, 1, -8), fit: [128, 62], panX: [OVX - 24, OVX + 24] },
  term: { name: 'Cruise terminal', center: aim(TX, 2.5, -1), fit: [66, 18], panX: [TX - 8, TX + 8] },
  yard: { name: 'Container yard', center: aim(YX, 3, -2), fit: [66, 22], panX: [YX - 8, YX + 8] },
};
// cruise terminal layout (x relative to TX)
const DESK_X = [-25, -21, -17, -13], DESK_Z = -4.6;
const LANE_Z = [-4.4, -1.8, 0.8], LANE_X0 = -4, ARCH_X = 0, LANE_X1 = 3;
const GANG_X = [9, 18, 27];
// container yard layout (x relative to YX)
const CRANE_X = [-18, -2, 14], QUAY_Z = -6, SHIP_Z = -11.5, CSHIP_X = [-10, 14];
const SLOT = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 15; c++) SLOT.push([-24 + c * 2.9, 0.6 + r * 2.2]); // 60 stacks, up to 4 high

export function createHarbor(game) {
  const S = game.state;
  S.harbor = { staff: {}, up: {}, berths: { B1: 1 }, cargo: { C1: 1 }, shops: {}, deals: {}, stars: 2.5, yard: 0, ...(S.harbor || {}) };
  const A = S.harbor;
  for (const s of HB_STAFF) A.staff[s.id] ??= 0;
  A.deals ||= {};
  const crewReady = () => CREW.every(id => A.staff[id] > 0);
  const crewLeft = () => CREW.filter(id => !A.staff[id]).map(id => HB_STAFF.find(s => s.id === id).name.toLowerCase());
  const daytime = () => game.dayRunning?.() ?? true;
  const closing = () => !!game.closing?.();
  const frac = () => game.dayInfo?.()?.frac ?? 0;
  const deal = id => has(game, A.deals, HB_DEALS.find(d => d.id === id));
  const berthOpen = b => !!A.berths[b.id] && (!b.tug || A.staff.tug > 0);
  const cargoOpen = c => !!A.cargo[c.id] && (!c.tug || A.staff.tug > 0);
  const nCranes = () => 1 + ['crane2', 'crane3'].filter(u => A.up[u]).length;
  const workCranes = () => Math.min(nCranes(), A.staff.crane);
  const nLanes = () => Math.max(1, Math.min(3, A.staff.security));
  const yardCap = () => YARD[A.up.stack ? 1 : 0];
  const shopOpen = id => { if (!A.shops[id]) return false; const owned = Object.keys(SHOPS).filter(s => A.shops[s]); return owned.indexOf(id) < A.staff.clerk; };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe6f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4cc, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(20, 40, 30); scene.add(sun);
  const k = makeKit(false), kl = makeKit(true);
  const world = new THREE.Group(); scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT); m.position.set(x, y + h / 2, z); m.userData.act = act; world.add(m); hits.push(m); return m; };
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe7f5, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1e6fa8, roughness: 0.35, metalness: 0.1 });
  const water = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), waterMat); m.position.set(x, -0.9, z); world.add(m); return m; };

  // ---------- ships ----------
  function cruiseShip(b, kk = k) { // length along x, bow toward +x
    const g = new THREE.Group(), L = b.len;
    kk.box(g, L, 1.6, 3.4, 0x1e293b, 0, -0.9, 0);
    kk.box(g, L * 0.98, 0.25, 3.45, 0xb91c1c, 0, -0.95, 0, { edges: false });
    kk.cone(g, 1.7, 2.6, 0x1e293b, L / 2 + 0.6, -0.9, 0, 4).rotation.z = -Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const w = L * (0.9 - i * 0.12), y = 0.7 + i * 0.75;
      kk.box(g, w, 0.75, 3.1 - i * 0.25, 0xffffff, -L * 0.04, y, 0);
      kk.box(g, w * 0.96, 0.18, 0.04, 0x0f172a, -L * 0.04, y + 0.32, 1.56 - i * 0.125, { edges: false });
      kk.box(g, w * 0.96, 0.18, 0.04, 0x0f172a, -L * 0.04, y + 0.32, -1.56 + i * 0.125, { edges: false });
    }
    for (let i = 0; i < Math.floor(L / 2.4); i++) for (const s of [-1, 1]) kk.box(g, 0.9, 0.35, 0.3, 0xf97316, -L / 2 + 1.6 + i * 2.4, 1.0, s * 1.75, { edges: false });
    kk.cyl(g, 0.55, 0.65, 1.6, b.col, -L * 0.22, 3.7, 0, 10);
    kk.cyl(g, 0.56, 0.56, 0.3, 0x111827, -L * 0.22, 5.2, 0, 10, { edges: false });
    kk.box(g, 2.2, 0.1, 2.2, 0x38bdf8, L * 0.12, 3.71, 0, { edges: false }); // the pool deck
    bakeStatic(g);
    return g;
  }
  function cargoShip(kk = k) { // 24 long; boxes go on top separately
    const g = new THREE.Group(), L = 24;
    kk.box(g, L, 1.8, 4.2, 0x7f1d1d, 0, -1.0, 0);
    kk.box(g, L * 0.98, 0.3, 4.25, 0x111827, 0, -1.05, 0, { edges: false });
    kk.cone(g, 2.1, 2.6, 0x7f1d1d, L / 2 + 0.6, -1.0, 0, 4).rotation.z = -Math.PI / 2;
    kk.box(g, 2.4, 3.6, 3.6, 0xf8fafc, -L / 2 + 1.8, 0.8, 0);
    kk.box(g, 2.6, 0.5, 4.0, 0x0f172a, -L / 2 + 1.8, 3.4, 0, { edges: false });
    kk.cyl(g, 0.4, 0.45, 1.4, 0x111827, -L / 2 + 0.7, 3.9, 0, 8);
    bakeStatic(g);
    return g;
  }
  function tugBoat() {
    const g = new THREE.Group();
    k.box(g, 3, 0.8, 1.4, 0xb91c1c, 0, -0.5, 0); k.box(g, 1.2, 0.9, 1.0, 0xfffdf7, -0.3, 0.3, 0); k.cyl(g, 0.15, 0.15, 0.7, 0x111827, -0.6, 1.2, 0, 6);
    bakeStatic(g); return g;
  }
  function crane(kk = k) { // a gantry crane facing the water (-z), trolley moves along its boom
    const g = new THREE.Group();
    for (const sx of [-1.6, 1.6]) for (const sz of [-1.2, 3.2]) kk.box(g, 0.35, 9, 0.35, 0x2563eb, sx, 0, sz);
    kk.box(g, 3.6, 0.5, 0.5, 0x2563eb, 0, 5, -1.2); kk.box(g, 3.6, 0.5, 0.5, 0x2563eb, 0, 5, 3.2);
    kk.box(g, 0.5, 0.6, 14, 0x1d4ed8, -1.6, 9, -3.5); kk.box(g, 0.5, 0.6, 14, 0x1d4ed8, 1.6, 9, -3.5);
    kk.box(g, 3.2, 1.2, 1.6, 0xfacc15, 0, 9.6, 2.6); // the machinery house
    const trolley = new THREE.Group(); g.add(trolley);
    k.box(trolley, 3.4, 0.5, 1.2, 0xfacc15, 0, 8.6, 0);
    const cable = k.box(trolley, 0.06, 1, 0.06, 0x111827, 0, 0, 0, { edges: false });
    const load = k.box(trolley, 2.6, 1.1, 1.05, 0xdc2626, 0, 0, 0);
    g.userData = { trolley, cable, load };
    return g;
  }

  // ---------- containers: one instanced mesh for every box in every view ----------
  const BOX_MAX = 620;
  const boxInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 1.1, 1.05), new THREE.MeshLambertMaterial(), BOX_MAX);
  boxInst.count = 0; boxInst.frustumCulled = false; world.add(boxInst);
  { const c = new THREE.Color(); for (let i = 0; i < BOX_MAX; i++) boxInst.setColorAt(i, c.setHex(BOXC[(i * 5 + (i >> 3)) % BOXC.length])); }
  const tmp = new THREE.Object3D();
  let boxN = 0;
  const putBox = (x, y, z, rot = 0) => { if (boxN >= BOX_MAX) return; tmp.position.set(x, y + 0.55, z); tmp.rotation.set(0, rot, 0); tmp.updateMatrix(); boxInst.setMatrixAt(boxN++, tmp.matrix); };

  // ---------- the overview ----------
  const ovTags = {};
  const ovDyn = new THREE.Group(); world.add(ovDyn);
  const OV_BERTH_X = [OVX - 50, OVX - 32, OVX - 13];
  const OV_CARGO_X = [OVX + 16, OVX + 42];
  const OV_CRANE_X = [OVX + 8, OVX + 18, OVX + 28];
  const ovShips = {}, ovCargo = {}, ovCranes = [];
  let lightG = null, tourBoat = null;
  (function buildOverviewFixed() {
    const X = OVX;
    water(150, 70, X, -36);
    k.S.box(world, 150, 0.6, 26, C.grass, X, -0.6, 13, { edges: false }).castShadow = false;
    k.S.box(world, 150, 0.7, 4, 0xa8a29e, X, -0.7, 1, { edges: false }); // the quay
    for (let x = X - 72; x < X + 74; x += 5) k.S.cyl(world, 0.25, 0.25, 0.5, 0x111827, x, 0, -0.6, 6, { edges: false }); // bollards
    // the cruise terminal: a long white building with a wavy roof
    k.S.box(world, 46, 3, 7, 0xf8fafc, X - 32, 0, 8);
    for (let i = 0; i < 9; i++) { const r = k.S.cyl(world, 2.6, 2.6, 5.2, 0x7dd3fc, X - 52 + i * 5, 3, 8, 10); r.rotation.z = Math.PI / 2; r.scale.set(0.35, 1, 1.4); }
    for (let i = 0; i < 12; i++) k.S.box(world, 2.4, 1.8, 0.06, 0x7dd3fc, X - 52 + i * 3.7, 0.6, 11.53, { edges: false });
    for (const bx of OV_BERTH_X) k.S.box(world, 1.4, 1.6, 5.4, 0xcbd5e1, bx + 2, 1.8, 2.4); // covered gangways
    // the container yard behind the cargo quay
    k.S.box(world, 52, 0.06, 18, 0x9ca3af, X + 26, 0, 12, { edges: false });
    k.S.box(world, 5, 2.4, 4, 0xfde68a, X + 52, 0, 18); k.S.box(world, 5.4, 0.2, 4.4, 0x92400e, X + 52, 2.4, 18); // customs shed
    // road and taxi rank
    k.S.box(world, 150, 0.06, 3.4, 0x374151, X, 0, 23, { edges: false });
    for (let x = X - 72; x < X + 74; x += 4) k.S.box(world, 1.8, 0.02, 0.18, 0xffffff, x, 0.07, 23, { edges: false });
    for (let i = 0; i < 6; i++) k.S.box(world, 1.6, 0.9, 0.9, 0xfacc15, X - 46 + i * 2.6, 0.05, 20);
    // the breakwater out at the harbor mouth
    k.S.box(world, 34, 1.2, 3, 0x78716c, X - 44, -0.8, -48, { edges: false });
    for (let i = 0; i < 14; i++) k.S.tree(world, X - 72 + i * 11, 29 + (i % 2) * 2, 0.9);
    const tag = (x, y, z, html) => { const o = label(html, 'aqtag'); o.position.set(x, y, z); world.add(o); return o; };
    ovTags.term = tag(X - 32, 6.6, 8, '<b>Cruise terminal</b>');
    ovTags.yard = tag(X + 26, 4, 14, '<b>Container yard</b>');
    addHit(46, 4, 8, X - 32, 0, 8, { type: 'view', v: 'term' });
    addHit(52, 4, 20, X + 26, 0, 10, { type: 'view', v: 'yard' });
    // cranes on the cargo quay
    OV_CRANE_X.forEach(cx => { const c = crane(); c.position.set(cx, 0, -0.4); c.scale.setScalar(0.75); world.add(c); ovCranes.push(c); });
    tourBoat = tugBoat(); tourBoat.scale.setScalar(1.4); world.add(tourBoat);
  })();
  function buildOverview() {
    ovDyn.clear();
    const X = OVX;
    // the lighthouse: faded until it is restored
    const kk = A.up.light ? k : kl;
    lightG = new THREE.Group(); ovDyn.add(lightG);
    kk.cyl(lightG, 1.0, 1.5, 8, 0xffffff, X - 30, 0, -48, 10);
    for (let i = 0; i < 3; i++) kk.cyl(lightG, 1.05 + 0.12 * (2 - i), 1.1 + 0.12 * (2 - i), 0.9, 0xdc2626, X - 30, 1.2 + i * 2.4, -48, 10, { edges: false });
    kk.cyl(lightG, 1.1, 1.1, 1.3, A.up.light ? 0xfde047 : 0x9ca3af, X - 30, 8, -48, 10);
    kk.cone(lightG, 1.3, 1.2, 0x111827, X - 30, 9.3, -48, 10);
    BERTHS.forEach((b, i) => {
      const on = berthOpen(b), bx = OV_BERTH_X[i];
      if (!on) { kl.box(ovDyn, b.len, 0.1, 3.6, 0x9ca3af, bx, -0.75, -4); }
      let t = ovTags[b.id]; if (!t) { t = ovTags[b.id] = label('', 'aqtag'); t.position.set(bx, 6.5, -4); world.add(t); }
    });
    CARGO.forEach((c, i) => { let t = ovTags[c.id]; if (!t) { t = ovTags[c.id] = label('', 'aqtag'); t.position.set(OV_CARGO_X[i], 6.5, -5); world.add(t); } });
    OV_CRANE_X.forEach((cx, i) => { ovCranes[i].visible = i < nCranes(); });
    tourBoat.visible = !!A.up.tours;
    ovTagsText();
  }
  function ovTagsText() {
    BERTHS.forEach(b => { ovTags[b.id].element.innerHTML = berthOpen(b) ? `<b>${b.line}</b><i>${shipStatus(ships[b.id])}</i>` : A.berths[b.id] ? `<b>${b.line}</b><i>needs a tugboat captain</i>` : `<b>Berth ${b.id.slice(1)}</b><i>${kmoney(b.cost)}</i>`; });
    CARGO.forEach(c => { ovTags[c.id].element.innerHTML = cargoOpen(c) ? `<b>${c.name}</b><i>${cargoStatus(cships[c.id])}</i>` : A.cargo[c.id] ? `<b>${c.name}</b><i>needs a tugboat captain</i>` : `<b>${c.name}</b><i>${kmoney(c.cost)}</i>`; });
    ovTags.yard.element.innerHTML = `<b>Container yard</b><i>${Math.round(A.yard)}/${yardCap()} boxes</i>`;
  }
  // overview ship meshes: made once, moved by the sim
  BERTHS.forEach((b, i) => { const m = cruiseShip(b); m.visible = false; world.add(m); ovShips[b.id] = m; });
  CARGO.forEach(c => { const m = cargoShip(); m.visible = false; world.add(m); ovCargo[c.id] = m; });
  const tugs = [tugBoat(), tugBoat()]; tugs.forEach(t => { t.visible = false; world.add(t); });

  // ---------- the cruise terminal ----------
  (function buildTerminal() {
    const x0 = TX - 33, x1 = TX + 33, W = x1 - x0, CX = TX;
    water(W + 30, 30, CX, -24);
    k.S.box(world, W, 0.32, 14, 0xf3f1ec, CX, -0.32, -1, { edges: false }).castShadow = false;
    for (let x = x0 + 2; x < x1; x += 4) k.S.box(world, 0.05, 0.02, 14, 0xe2ddd2, x, 0, -1, { edges: false }).castShadow = false;
    k.S.box(world, W + 30, 0.6, 3, 0xa8a29e, CX, -0.9, -9.6, { edges: false }); // the quay outside
    // glass back wall onto the quay and the ships
    k.S.box(world, W, 0.8, 0.4, 0xcbd5e1, CX, 0, -8);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(W, 5.6, 0.1), glass); gl.position.set(CX, 3.6, -8); world.add(gl);
    for (let x = x0; x <= x1 + 0.01; x += 3) k.S.box(world, 0.12, 5.6, 0.14, 0x64748b, x, 0.8, -8, { edges: false });
    k.S.box(world, W, 0.25, 0.3, 0x475569, CX, 6.4, -8, { edges: false });
    for (const x of [x0, x1]) k.S.box(world, 0.4, 3, 14, 0xd9d3c6, x, 0, -1);
    k.sign(world, 'CRUISE TERMINAL', 12, 1, CX, 6.9, -7.8, { bg: '#0e7490', fg: '#ffffff' });
    k.S.box(world, 90, 0.06, 6, 0x374151, CX, -0.32, 10, { edges: false }).castShadow = false; // the kerb road
    k.S.box(world, 90, 0.12, 2, 0xd6d3d1, CX, -0.32, 7, { edges: false });
    k.S.box(world, 0.6, 4, 4, 0x334155, x0, 0, 3.5, { edges: false }); k.S.box(world, 0.6, 4, 4, 0x334155, x1, 0, 3.5, { edges: false });
    for (let i = 0; i < 4; i++) k.S.box(world, 1.8, 1, 1, 0xfacc15, x1 + 4 + i * 2.4, -0.3, 9); // the taxi rank outside the exit
    k.sign(world, 'TAXIS · TRANSIT →', 4.4, 0.7, x1 - 3, 3.4, -7.6, { bg: '#0f766e', fg: '#fff' });
    // check-in desks and the luggage belt behind
    k.S.box(world, 16, 0.7, 0.8, 0x475569, TX - 19, 0, DESK_Z - 1.6);
    for (const dx of DESK_X) { k.S.box(world, 2.6, 1.1, 0.9, 0x0e7490, TX + dx, 0, DESK_Z); k.S.box(world, 2.7, 0.08, 1, 0xfffdf7, TX + dx, 1.1, DESK_Z); }
    k.sign(world, 'CHECK-IN', 5, 0.9, TX - 19, 4.4, -7.7, { bg: '#0e7490', fg: '#fff' });
    k.sign(world, 'SECURITY', 4, 0.8, TX, 4.4, -7.7, { bg: '#1e293b', fg: '#fff' });
    // the waiting lounge: rows of seats facing the windows
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) k.S.box(world, 1.0, 0.5, 0.8, 0x0e7490, TX + 7 + i * 2.2, 0, -3.6 + r * 2.0);
    BERTHS.forEach((b, i) => k.sign(world, `GANGWAY ${i + 1}`, 2.8, 0.6, TX + GANG_X[i], 5.3, -7.85, { bg: '#0f172a', fg: '#fde68a' }));
  })();
  const termDyn = new THREE.Group(); world.add(termDyn);
  const termShips = {};
  BERTHS.forEach((b, i) => { const m = cruiseShip(b); m.scale.setScalar(8.4 / b.len); m.position.set(TX + GANG_X[i], 0, -13.5); m.visible = false; world.add(m); termShips[b.id] = m; });
  function buildTermDyn() {
    termDyn.clear();
    BERTHS.forEach((b, i) => { const on = berthOpen(b), kk = on ? k : kl, gx = TX + GANG_X[i];
      kk.box(termDyn, 1.8, 2.6, 0.3, on ? 0x334155 : 0x9ca3af, gx, 0, -7.9);
      kk.box(termDyn, 1.4, 1.8, 4, 0xcbd5e1, gx, 1.6, -10.2); // the covered gangway out to the ship
      addHit(5, 3, 4, gx, 0, -6, { type: 'berth', id: b.id }); });
    for (let l = 0; l < 3; l++) { const kk = l < nLanes() ? k : kl, z = LANE_Z[l];
      kk.box(termDyn, LANE_X1 - LANE_X0, 0.75, 0.8, 0x475569, TX + (LANE_X0 + LANE_X1) / 2, 0, z - 0.7);
      kk.box(termDyn, 0.14, 2.3, 0.14, 0xcbd5e1, TX + ARCH_X - 0.6, 0, z + 0.4); kk.box(termDyn, 0.14, 2.3, 0.14, 0xcbd5e1, TX + ARCH_X + 0.6, 0, z + 0.4); kk.box(termDyn, 1.34, 0.18, 0.14, 0xcbd5e1, TX + ARCH_X, 2.3, z + 0.4); }
    Object.entries(SHOPS).forEach(([id, s], i) => {
      const sx = TX + 9 + i * 9, on = !!A.shops[id], ks = on ? k : kl;
      ks.box(termDyn, 6, 2.4, 1.6, on ? s.col : 0xd1d5db, sx, 0, 4.6);
      ks.box(termDyn, 4.6, 1.0, 0.7, 0xfffdf7, sx, 0, 3.4);
      ks.sign(termDyn, on ? s.name.toUpperCase() : `${s.name.toUpperCase()} · ${kmoney(s.cost)}`, 5.6, 0.6, sx, 2.6, 5.42, { bg: on ? '#111827' : '#9ca3af', fg: '#fff' });
      addHit(6, 3, 3, sx, 0, 4.2, { type: 'shop', id });
    });
    if (A.up.lounge) { for (let i = 0; i < 4; i++) { k.box(termDyn, 1.6, 0.6, 1.2, 0x7c2d12, TX + 9 + i * 5, 0, 1.8); k.box(termDyn, 1.6, 0.5, 0.3, 0x7c2d12, TX + 9 + i * 5, 0.6, 2.3); } k.tree(termDyn, TX + 28, 1.5, 0.5); k.tree(termDyn, TX + 6, 1.5, 0.5); }
    bakeStatic(termDyn);
  }
  const board = label('', 'apboard'); board.position.set(TX - 14, 0, 13); world.add(board);
  const gk = branchKiosk(game, 'cruise', { x: TX + 30, z: 1.2, rot: -Math.PI / 2 }); world.add(gk.g);

  // ---------- the container yard ----------
  const yardCranes = [];
  (function buildYard() {
    water(110, 34, YX, -24);
    k.S.box(world, 80, 0.6, 30, 0x9ca3af, YX, -0.6, 7, { edges: false }).castShadow = false;
    k.S.box(world, 80, 0.7, 2.5, 0xa8a29e, YX, -0.7, QUAY_Z + 0.2, { edges: false });
    for (let x = YX - 38; x < YX + 40; x += 2) k.S.box(world, 1, 0.02, 0.15, 0xfacc15, x, 0.01, QUAY_Z + 1.6, { edges: false });
    for (const [x, z] of SLOT) k.S.box(world, 2.8, 0.02, 1.2, 0x6b7280, YX + x, 0.01, z, { edges: false });
    // customs shed and the truck gate
    k.S.box(world, 6, 2.8, 4, 0xfde68a, YX + 31, 0, 0); k.S.box(world, 6.4, 0.25, 4.4, 0x92400e, YX + 31, 2.8, 0);
    k.sign(world, 'CUSTOMS', 3.2, 0.6, YX + 31, 3.6, 2.1, { bg: '#92400e', fg: '#fff' });
    k.S.box(world, 0.4, 3.4, 0.4, 0x334155, YX + 26, 0, 12); k.S.box(world, 0.4, 3.4, 0.4, 0x334155, YX + 36, 0, 12);
    k.S.box(world, 10.4, 0.6, 0.6, 0x334155, YX + 31, 3.4, 12); k.sign(world, 'TRUCK GATE', 4, 0.6, YX + 31, 4.4, 12.3, { bg: '#0f172a', fg: '#fde68a' });
    k.S.box(world, 110, 0.06, 5, 0x374151, YX, -0.32, 25, { edges: false }).castShadow = false;
    k.S.box(world, 5, 0.06, 13, 0x374151, YX + 31, -0.3, 18.5, { edges: false });
    CRANE_X.forEach((cx, i) => { const c = crane(); c.position.set(YX + cx, 0, QUAY_Z + 0.6); world.add(c); yardCranes.push(c); addHit(4, 10, 5, YX + cx, 0, QUAY_Z + 1, { type: 'crane', i }); });
    addHit(10, 4, 6, YX + 31, 0, 2, { type: 'gate' });
  })();
  const yardShips = {};
  CARGO.forEach((c, i) => { const m = cargoShip(); m.position.set(YX + CSHIP_X[i], 0, SHIP_Z); m.visible = false; world.add(m); yardShips[c.id] = m; });
  const yardDyn = new THREE.Group(); world.add(yardDyn);
  function buildYardDyn() {
    yardDyn.clear();
    CRANE_X.forEach((cx, i) => { yardCranes[i].visible = i < nCranes(); if (i >= nCranes()) kl.box(yardDyn, 3.6, 0.2, 4.4, 0x9ca3af, YX + cx, 0, QUAY_Z + 1.6); });
    if (A.up.cold) { for (let i = 0; i < 6; i++) k.box(yardDyn, 0.6, 1.4, 0.4, 0x0ea5e9, YX - 24 + i * 1, 0, 11.2); k.sign(yardDyn, 'REEFER POWER', 3, 0.5, YX - 21.5, 2, 11.5, { bg: '#0369a1', fg: '#fff' }); }
    bakeStatic(yardDyn);
  }
  const trucks = []; // trucks on the yard road: { mesh, t, out, box }
  function truckMesh() { const g = new THREE.Group(); k.box(g, 1.4, 1.3, 1.6, 0x334155, 1.6, 0, 0); k.box(g, 3.2, 0.3, 1.5, 0x111827, -0.6, 0.3, 0); const bx = k.box(g, 2.6, 1.1, 1.05, BOXC[Math.floor(Math.random() * BOXC.length)], -0.6, 0.6, 0); g.userData.box = bx; bakeStatic(g); scene.add(g); return g; }

  // ---------- people ----------
  function person(shirt, hat, pants = 0x334155) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, pants, -0.14, 0, 0); k.S.box(body, 0.22, 0.8, 0.26, pants, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0);
    if (hat != null) k.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    bakeStatic(body);
    const bag = new THREE.Group(); k.box(bag, 0.5, 0.7, 0.3, SHIRTS[Math.floor(Math.random() * 10)], 0.55, 0, -0.1, { edges: false }); g.add(bag);
    g.userData = { bag };
    scene.add(g);
    return g;
  }
  const STAFF_LOOK = { checkin: [0x0e7490, null], crane: [0xf97316, 0xfacc15], porter: [0x7c2d12, 0x7c2d12], security: [0x1e293b, 0x111827], dock: [0xfacc15, 0xf97316], customs: [0x1e3a8a, 0x1e3a8a], dispatcher: [0x0f766e, 0xfacc15], pilot: [0xffffff, 0x0f172a], tug: [0x1e3a8a, 0xffffff], clerk: [0xffffff, null], manager: [0x111827, null] };
  const staffM = [];
  function staffHome(id, i) {
    if (id === 'checkin') return DESK_X[i] != null ? V(TX + DESK_X[i], 0, DESK_Z - 0.9) : null;
    if (id === 'porter') return V(TX - 28 + i * 1.4, 0, 2.6);
    if (id === 'security') return i < 3 ? V(TX + ARCH_X + 1.6, 0, LANE_Z[i] + 0.4) : null;
    if (id === 'clerk') { const ids = Object.keys(SHOPS).filter(s => A.shops[s]); const j = Object.keys(SHOPS).indexOf(ids[i]); return j < 0 ? null : V(TX + 9 + j * 9, 0, 4.1); }
    if (id === 'manager') return V(TX - 6, 0, 5);
    if (id === 'crane') return i < nCranes() ? V(YX + CRANE_X[i] + 2.2, 0, QUAY_Z + 3) : null;
    if (id === 'dock') return V(YX - 20 + i * 9, 0, 4.4);
    if (id === 'customs') return V(YX + 31, 0, 2.6);
    if (id === 'dispatcher') return V(YX + 28, 0, 11);
    if (id === 'pilot') return V(YX - 30, 0, QUAY_Z + 2.6);
    if (id === 'tug') return V(YX - 33, 0, QUAY_Z + 2.6);
    return null;
  }
  function syncStaff() {
    for (const m of staffM) scene.remove(m.mesh); staffM.length = 0;
    for (const s of HB_STAFF) for (let i = 0; i < A.staff[s.id]; i++) {
      const home = staffHome(s.id, i); if (!home) continue;
      const look = STAFF_LOOK[s.id], m = person(look[0], look[1]); m.userData.bag.visible = false;
      if (s.id === 'manager') { const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); m.add(tag); }
      m.position.copy(home); m.rotation.y = s.id === 'security' ? -Math.PI / 2 : 0;
      staffM.push({ id: s.id, mesh: m, home, t: Math.random() * 6 });
    }
  }

  // ---------- cruise ships ----------
  const ships = {}; // berth id -> today's call, or null
  const sail = () => (A.staff.pilot ? 3 : 6);
  const callsToday = (b, i) => berthOpen(b) && (S.day + i) % b.every === 0;
  function loadFactor() {
    const f = (0.52 + 0.08 * (A.stars - 2.5) + (A.staff.manager ? 0.05 : 0)) * (game.transit?.()?.boost?.('cruise') ?? 1);
    return Math.max(0.25, Math.min(0.95, f));
  }
  function newCall(b, i) {
    if (!callsToday(b, i)) return { b, phase: 'none' };
    const book = Math.round(b.pax * loadFactor()), groups = Math.max(1, Math.round(book / b.group));
    const spawn = []; for (let g = 0; g < groups; g++) spawn.push(b.arrive + 0.03 + 0.36 * (g / groups) + Math.random() * 0.02);
    return { b, i, phase: 'away', t: 0, book, groups, spawn, arr: Math.round(b.pax * loadFactor() * (0.9 + Math.random() * 0.2)), boarded: 0, missed: 0, sent: 0 };
  }
  function shipStatus(f) {
    if (!f || f.phase === 'none') { const b = f?.b; if (!b) return ''; const i = BERTHS.indexOf(b); let d = 1; while (d < 4 && (S.day + d + i) % b.every) d++; return d === 1 ? 'Calls tomorrow' : `Calls in ${d} days`; }
    return { away: 'Expected today', in: 'Arriving', off: 'Disembarking', clean: 'Cleaning', board: f.late ? 'Final call' : 'Boarding', out: 'Departed', done: 'Departed' }[f.phase];
  }
  function shipTick(f, dt) {
    const b = f.b;
    while (f.spawn?.length && frac() >= f.spawn[0]) { f.spawn.shift(); if (!closing() && crewReady()) spawnFlyer(f); }
    if (f.phase === 'away') { if (frac() >= b.arrive && !closing()) { f.phase = 'in'; f.t = sail(); stats.ships++; } }
    else if (f.phase === 'in') { f.t -= dt; if (f.t <= 0) { f.phase = 'off'; f.t = 5; spawnArrivals(f); } }
    else if (f.phase === 'off') { f.t -= dt; if (f.t <= 0) { f.phase = 'clean'; f.t = 7; } }
    else if (f.phase === 'clean') { f.t -= dt; if (f.t <= 0) { f.phase = 'board'; f.boardT = 0; } }
    else if (f.phase === 'board') {
      f.boardT += dt;
      const waiting = flyers.filter(a => a.f === f && !a.gone);
      for (const a of waiting) if (a.stage === 'lounge') a.board = true;
      const lastCall = b.arrive + 0.6 + (A.up.lounge ? 0.04 : 0) + (A.staff.pilot ? 0.03 : 0);
      if (frac() > lastCall - 0.05) f.late = true;
      if ((!waiting.length && !f.spawn.length) || frac() >= lastCall || closing()) {
        for (const a of waiting) if (!a.board || a.stage !== 'lounge') { a.missed = true; f.missed += a.n; stats.missed += a.n; sendHome(a); }
        const sup = Math.round(f.boarded * (deal('import') ? 4 : 2));
        S.cash += sup; stats.supplies += sup; bump(sup);
        f.phase = 'out'; f.t = sail();
      }
    } else if (f.phase === 'out') { f.t -= dt; if (f.t <= 0) f.phase = 'done'; }
  }
  // where a ship is: 0 docked, 1 out at sea
  const shipU = f => !f || f.phase === 'none' || f.phase === 'away' || f.phase === 'done' ? 1 : f.phase === 'in' ? Math.max(0, f.t / sail()) : f.phase === 'out' ? Math.min(1, 1 - f.t / sail()) : 0;

  // ---------- container ships ----------
  const cships = {};
  function newCargo(c, i) {
    if (!cargoOpen(c) || S.day % 2 !== c.odd) return { c, phase: 'none' };
    const out = 15 + Math.floor(Math.random() * 15) + (deal('export') && game.isUnlocked?.('factory') ? 12 : 0);
    return { c, i, phase: 'away', t: 0, unload: 40 + Math.floor(Math.random() * 40), load: out, lifts: 0, held: 0 };
  }
  function cargoStatus(f) {
    if (!f || f.phase === 'none') return 'Next ship tomorrow';
    return { away: 'Expected today', in: 'Arriving', work: `Unloading ${f.unload} · loading ${f.load}`, out: f.late ? 'Left late' : 'Left on time', done: f.late ? 'Left late' : 'Left on time' }[f.phase];
  }
  const liftTime = () => 1.2 / (1 + 0.15 * Math.min(4, A.staff.dock) * (A.up.stack ? 1.4 : 1));
  const craneJob = [0, 0, 0].map(() => ({ t: 0, f: null, kind: '' }));
  function cargoTick(f, dt) {
    const c = f.c;
    if (f.phase === 'away') { if (frac() >= c.arrive && !closing()) { f.phase = 'in'; f.t = sail(); stats.cships++; } }
    else if (f.phase === 'in') { f.t -= dt; if (f.t <= 0) f.phase = 'work'; }
    else if (f.phase === 'work') {
      if (!f.unload && !f.load) { const onTime = frac() < 0.8; if (onTime) { S.cash += 2500; stats.bonus += 2500; bump(2500); } else { f.late = true; stats.late++; } f.phase = 'out'; f.t = sail(); }
      else if (closing() && frac() >= 0.92) { f.late = true; stats.late++; S.cash -= 1500; stats.penalty += 1500; f.phase = 'out'; f.t = sail(); }
    } else if (f.phase === 'out') { f.t -= dt; if (f.t <= 0) f.phase = 'done'; }
  }
  function liftPay(f, kind) {
    const reefer = A.up.cold && Math.random() < 0.2;
    let fee = LIFT_FEE * (reefer ? 2 : 1);
    if (kind === 'in' && !A.staff.customs && Math.random() < 0.15) { fee *= 0.5; stats.held++; }
    S.cash += fee; stats.lifts++; stats.handling += fee; bump(fee);
  }
  function cranesTick(dt) {
    const work = Object.values(cships).filter(f => f.phase === 'work');
    for (let i = 0; i < 3; i++) {
      const j = craneJob[i];
      if (i >= workCranes() || !work.length) { j.f = null; continue; }
      if (!j.f) {
        const f = work.find(x => x.unload > 0 && A.yard < yardCap()) || work.find(x => x.load > 0);
        if (!f) continue;
        if (f.unload > 0 && A.yard < yardCap()) { f.unload--; j.kind = 'in'; } else { f.load--; j.kind = 'out'; }
        j.f = f; j.t = liftTime();
      }
      j.t -= dt;
      if (j.t <= 0) { if (j.kind === 'in') A.yard++; liftPay(j.f, j.kind); j.f = null; }
    }
    if (work.length && A.yard >= yardCap() && work.some(f => f.unload > 0)) stats.yardFull = 1;
  }
  // trucks carry boxes out of the yard through the gate
  let truckT = 0;
  function truckTick(dt) {
    if (!daytime() || A.yard < 1) return;
    truckT -= dt;
    if (truckT <= 0) { truckT = A.staff.dispatcher ? 2.2 : 4; A.yard--; stats.trucked++; if (active && view === 'yard' && trucks.length < 6) trucks.push({ mesh: truckMesh(), t: 0 }); }
  }

  // ---------- passengers ----------
  const flyers = [], arrivals = [];
  const MAX_AGENTS = 220;
  let stats = freshStats();
  function freshStats() { return { pax: 0, fees: 0, shops: 0, byShop: {}, supplies: 0, tourists: 0, touristExtra: 0, toHotel: 0, ships: 0, missed: 0, cships: 0, lifts: 0, handling: 0, bonus: 0, penalty: 0, late: 0, held: 0, trucked: 0, tours: 0, tourRiders: 0, yardFull: 0 }; }
  let bgCash = 0;
  const bump = v => { if (!active) bgCash += v; };
  const ckQ = [], secQ = [];
  const desks = DESK_X.map(() => ({ a: null })), lanes = LANE_Z.map(() => ({ a: null }));
  function walkTo(a, pts) { a.path = (Array.isArray(pts) ? pts : [pts]).map(p => p.clone()); }
  function walk(a, dt) {
    const m = a.mesh, t = a.path[0];
    const dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz), s = a.speed * dt;
    if (d <= s) { m.position.set(t.x, m.position.y, t.z); a.path.shift(); }
    else { m.position.x += dx / d * s; m.position.z += dz / d * s; m.rotation.y = Math.atan2(dx, dz); }
  }
  const ckSpot = i => V(TX - 19 - (i % 10) * 0.95, 0, -1.9 + Math.floor(i / 10) * 1.1);
  const secSpot = i => V(TX - 6 - (i % 12) * 0.9, 0, 3.4 + Math.floor(i / 12) * 1.0);
  function sendHome(a) {
    let j = ckQ.indexOf(a); if (j >= 0) ckQ.splice(j, 1);
    j = secQ.indexOf(a); if (j >= 0) secQ.splice(j, 1);
    if (desks.some(d => d.a === a) || lanes.some(l => l.a === a)) return;
    a.path = []; a.sleep = 0; a.until = null; a.stage = 'home';
    a.co = (function* () { walkTo(a, V(TX - 36, 0, 3.5)); yield 0; })();
  }
  function spawnFlyer(f) {
    if (flyers.length + arrivals.length >= MAX_AGENTS) return;
    const n = Math.max(1, Math.round(f.book / f.groups));
    const a = { f, n, mesh: person(SHIRTS[Math.floor(Math.random() * 10)], Math.random() < 0.3 ? 0xfde68a : null), path: [], speed: 3.6 + Math.random() * 0.6, stage: 'kerb', sleep: 0, until: null };
    a.mesh.position.set(TX - 36, 0, 3.5);
    a.co = flyerScript(a); flyers.push(a); f.sent++;
  }
  function* flyerScript(a) {
    walkTo(a, V(TX - 31, 0, 3.5)); yield 0;
    ckQ.push(a);
    while (true) {
      const i = ckQ.indexOf(a), d = i === 0 ? desks.findIndex((x, j) => !x.a && j < A.staff.checkin) : -1;
      if (d >= 0) { ckQ.shift(); desks[d].a = a; walkTo(a, V(TX + DESK_X[d], 0, DESK_Z + 1.1)); yield 0; a.mesh.rotation.y = Math.PI;
        yield (0.8 + 0.03 * a.n) / (1 + 0.35 * Math.min(3, A.staff.porter));
        a.mesh.userData.bag.visible = false; desks[d].a = null; break; }
      const spot = ckSpot(Math.max(0, i));
      if (!a.path.length && a.mesh.position.distanceTo(spot) > 0.3) walkTo(a, spot);
      yield 0.3;
    }
    const fee = a.f.b.fee * a.n;
    S.cash += fee; stats.fees += fee; stats.pax += a.n; bump(fee); popup(a.mesh.position, `+$${Math.round(fee)}`, 'good');
    secQ.push(a); a.stage = 'security';
    while (true) {
      const i = secQ.indexOf(a), l = i === 0 ? lanes.findIndex((x, j) => !x.a && j < nLanes()) : -1;
      if (l >= 0) {
        secQ.shift(); lanes[l].a = a;
        walkTo(a, V(TX + LANE_X0, 0, LANE_Z[l] + 0.4)); yield 0;
        yield A.staff.security ? 0.4 : 0.9;
        lanes[l].a = null;
        walkTo(a, V(TX + ARCH_X + 1.4, 0, LANE_Z[l] + 0.4)); yield 0;
        break;
      }
      const spot = secSpot(Math.max(0, i));
      if (!a.path.length && a.mesh.position.distanceTo(spot) > 0.3) walkTo(a, spot);
      yield 0.3;
    }
    if (a.missed) return;
    // shops on the way to the lounge
    for (const [id, s] of Object.entries(SHOPS)) {
      if (!shopOpen(id) || Math.random() >= s.p * (A.up.lounge ? 1.15 : 1)) continue;
      const j = Object.keys(SHOPS).indexOf(id);
      walkTo(a, V(TX + 9 + j * 9 + (Math.random() - 0.5) * 2, 0, 2.6)); yield 0; a.mesh.rotation.y = 0; yield 1.2;
      const pay = s.spend * a.n; S.cash += pay; stats.shops += pay; stats.byShop[id] = (stats.byShop[id] || 0) + pay; bump(pay);
      popup(a.mesh.position, `+$${Math.round(pay)}`, 'good');
    }
    const r = Math.floor(Math.random() * 3), c = Math.floor(Math.random() * 9);
    walkTo(a, V(TX + 7 + c * 2.2, 0, -3.0 + r * 2.0)); yield 0;
    a.stage = 'lounge'; a.mesh.rotation.y = Math.PI;
    yield () => a.board || a.missed || a.f.phase === 'out' || a.f.phase === 'done';
    if (!a.board || a.missed) { a.missed = true; return; }
    const gx = TX + GANG_X[a.f.i];
    walkTo(a, [V(gx, 0, -6.4), V(gx, 0, -7.8)]); yield 0;
    a.f.boarded += a.n;
  }
  function spawnArrivals(f) {
    const groups = Math.max(1, Math.round(f.arr / f.b.group));
    for (let i = 0; i < groups; i++) {
      const n = Math.max(1, Math.round(f.arr / groups));
      if (flyers.length + arrivals.length >= MAX_AGENTS) { tourist({ n, intl: f.b.intl }); continue; }
      const a = { f, n, intl: f.b.intl, mesh: person(SHIRTS[Math.floor(Math.random() * 10)], Math.random() < 0.4 ? 0xfde68a : null), path: [], speed: 2.8 + Math.random() * 0.6, sleep: i * 0.35, until: null };
      a.mesh.position.set(TX + GANG_X[f.i], 0, -7.8); a.mesh.visible = false;
      a.co = arrivalScript(a); arrivals.push(a);
    }
  }
  function* arrivalScript(a) {
    a.mesh.visible = true;
    walkTo(a, [V(a.mesh.position.x, 0, -6), V(TX + 30, 0, 1.6 + Math.random() * 2), V(TX + 36, 0, 3.5)]); yield 0;
    tourist(a);
  }
  const TOURIST_SPEND = 10;
  function tourist(a) {
    const n = a.n; stats.tourists += n;
    const extra = n * TOURIST_SPEND * (a.intl ? 0.25 : 0.2);
    S.cash += extra; stats.touristExtra += extra; bump(extra);
    const hotel = game.hotel?.();
    if (hotel && Math.random() < (deal('hotel') ? 0.45 : 0.2)) { hotel.tourBus?.(Math.max(1, Math.round(n / 6))); stats.toHotel += n; }
    else {
      const opts = ['aquarium', 'zoo', 'theater', 'mall'].map(id => game[id]?.()).filter(v => v?.sendGuests);
      if (opts.length) opts[Math.floor(Math.random() * opts.length)].sendGuests(Math.min(4, Math.max(1, Math.round(n / 6))), 'bus');
    }
  }
  function agentTick(a, dt) {
    if (a.path.length) { walk(a, dt); return; }
    if (a.sleep > 0) { a.sleep -= dt; return; }
    if (a.until) { if (!a.until(dt)) return; a.until = null; }
    const r = a.co.next();
    if (r.done) { a.gone = true; return; }
    if (typeof r.value === 'number') a.sleep = r.value; else if (typeof r.value === 'function') a.until = r.value;
  }

  // ---------- harbor tours ----------
  let tourT = 3, tourU = 0;
  function toursTick(dt) {
    if (!A.up.tours || !daytime() || closing()) return;
    tourT -= dt;
    if (tourT <= 0) { tourT = 4 + Math.random() * 2; const n = 4 + Math.floor(Math.random() * 6), pay = n * 15; S.cash += pay; stats.tours += pay; stats.tourRiders += n; bump(pay); }
  }

  // ---------- clicks ----------
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15 })); ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a && view !== 'ov'; if (a) ring.position.set(hit.position.x, 0.06, hit.position.z + 1); }
  function click(hit) {
    const a = hit?.userData.act; if (!a) return;
    if (a.type === 'view') { setView(a.v); return; }
    if (a.type === 'berth') { const b = BERTHS.find(x => x.id === a.id); toast(berthOpen(b) ? `${b.line} (${b.trip}): ${shipStatus(ships[b.id])}` : `Berth ${b.id.slice(1)}: buy it for ${money(b.cost)} in the panel`); }
    if (a.type === 'shop') { const s = SHOPS[a.id]; toast(A.shops[a.id] ? (shopOpen(a.id) ? `${s.name}: ${money(stats.byShop[a.id] || 0)} today` : `${s.name} needs shop staff`) : `${s.name}: ${money(s.cost)} in the panel`); }
    if (a.type === 'crane') toast(a.i < nCranes() ? (a.i < workCranes() ? `Crane ${a.i + 1}: ${stats.lifts} lifts today across all cranes` : `Crane ${a.i + 1} needs an operator`) : 'Buy another crane in the upgrades');
    if (a.type === 'gate') toast(`Truck gate: ${stats.trucked} boxes trucked out today${A.staff.dispatcher ? '' : ' (a dispatcher speeds it up)'}`);
  }

  // ---------- buying ----------
  function refreshAll() { buildOverview(); buildTermDyn(); buildYardDyn(); syncCalls(); syncStaff(); game.refresh(); game.save(); renderPanel(); }
  function syncCalls() {
    BERTHS.forEach((b, i) => { if (!ships[b.id] || (ships[b.id].phase === 'none' && callsToday(b, i))) ships[b.id] = newCall(b, i); });
    CARGO.forEach((c, i) => { if (!cships[c.id] || (cships[c.id].phase === 'none' && cargoOpen(c) && S.day % 2 === c.odd)) cships[c.id] = newCargo(c, i); });
  }
  function buyBerth(id) {
    const b = BERTHS.find(x => x.id === id); if (!b || A.berths[id] || S.cash < b.cost || !crewReady() || (b.needs && !A.up[b.needs])) return '';
    S.cash -= b.cost; A.berths[id] = 1; refreshAll(); return `Berth ${id.slice(1)} open: the ${b.line} calls every ${b.every === 1 ? 'day' : `${b.every} days`}${b.tug && !A.staff.tug ? '. Hire a tugboat captain to bring it in' : ''}`;
  }
  function buyCargo(id) {
    const c = CARGO.find(x => x.id === id); if (!c || A.cargo[id] || S.cash < c.cost || !crewReady()) return '';
    S.cash -= c.cost; A.cargo[id] = 1; refreshAll(); return `${c.name} open${c.tug && !A.staff.tug ? ': hire a tugboat captain to bring ships in' : ''}`;
  }
  function buyShop(id) {
    const s = SHOPS[id]; if (!s || A.shops[id] || S.cash < s.cost || !crewReady()) return '';
    S.cash -= s.cost; A.shops[id] = 1; refreshAll(); return `${s.name} opened${A.staff.clerk < Object.keys(A.shops).length ? ': hire shop staff to run it' : ''}`;
  }
  function upgrade(id) {
    const u = UPS[id]; if (!u || A.up[id] || S.cash < u[0] || !crewReady() || (u[3] && !A.up[u[3]])) return '';
    S.cash -= u[0]; A.up[id] = 1; refreshAll(); return `${u[1]} done`;
  }
  function lockReason(s) {
    if (!crewReady() && !CREW.includes(s.id)) return 'Hire the opening crew first';
    if (s.id === 'crane' && A.staff.crane >= nCranes()) return 'Needs another crane';
    if (s.id === 'clerk' && A.staff.clerk >= Object.keys(A.shops).length) return 'Open a shop first';
    return '';
  }
  function hire(id) {
    const s = HB_STAFF.find(x => x.id === id), price = s?.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++; syncCalls(); syncStaff(); buildOverview(); buildTermDyn(); game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Harbor`;
  }

  // ---------- views ----------
  let view = 'ov';
  function setView(v, fly = true) {
    if (!VIEWS[v]) return;
    view = v;
    if (fly && active) { const c = VIEWS[v].center; game.fitTo?.(c.x, c.z, ...VIEWS[v].fit, 2.2); }
    renderPanel();
  }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null || !active) return;
    const o = label(text, `pop ${cls}`); o.position.set(pos.x, pos.y + 2.6, pos.z); scene.add(o); pops.push({ o, t: 1.3 }); }
  const toastEl = document.getElementById('hbtoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl || !msg) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- the departures board ----------
  function boardHTML() {
    const rows = BERTHS.map((b, i) => {
      if (!A.berths[b.id]) return `<tr class="off"><td>${i + 1}</td><td>${b.line}</td><td colspan="2">Locked · ${kmoney(b.cost)}</td></tr>`;
      const f = ships[b.id], st = berthOpen(b) ? shipStatus(f) : 'Needs a tug';
      const on = f?.phase && f.phase !== 'none' ? `${f.phase === 'away' || f.phase === 'in' ? 0 : f.arr} off / ${f.boarded || 0}<small>/${f.book}</small> on` : '';
      return `<tr><td>${i + 1}</td><td>${b.line}</td><td class="st ${st.replace(/ /g, '').toLowerCase()}">${st}</td><td>${on}</td></tr>`;
    }).join('');
    return `<div class="apb"><div class="apbh">CRUISE DEPARTURES</div><table>${rows}</table></div>`;
  }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const row = (name, sub, right) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>${right}</div>`;
  const crewLock = '<span class="lockd">Opening crew first</span>';
  function berthRow(b, i) {
    const f = ships[b.id];
    const sub = A.berths[b.id] ? `${b.trip} &middot; ${berthOpen(b) ? `${shipStatus(f)}${f?.book ? ` &middot; ${f.book} booked` : ''}` : '<span style="color:var(--coral)">needs a tugboat captain</span>'}`
      : `${b.trip} &middot; about ${b.pax.toLocaleString('en-US')} passengers every ${b.every === 1 ? 'day' : `${b.every} days`} &middot; $${b.fee} port fee each`;
    return row(`Berth ${i + 1} &middot; ${b.line}`, sub, A.berths[b.id] ? '<span class="hired">Open</span>' : !crewReady() ? crewLock : b.needs && !A.up[b.needs] ? `<span class="lockd">Needs the ${UPS[b.needs][1].toLowerCase()}</span>` : btn(`data-hbberth="${b.id}"`, b.cost));
  }
  function cargoRow(c) {
    const sub = A.cargo[c.id] ? (cargoOpen(c) ? cargoStatus(cships[c.id]) : '<span style="color:var(--coral)">needs a tugboat captain</span>') : 'A container ship every other day, 40 to 80 boxes to unload';
    return row(c.name, sub, A.cargo[c.id] ? '<span class="hired">Open</span>' : !crewReady() ? crewLock : btn(`data-hbcargo="${c.id}"`, c.cost));
  }
  function upRow(id) {
    const [price, name, sub, after] = UPS[id];
    return row(name, sub, A.up[id] ? '<span class="hired">Done</span>' : !crewReady() ? crewLock : after && !A.up[after] ? `<span class="lockd">Needs the ${UPS[after][1].toLowerCase()}</span>` : btn(`data-hbup="${id}"`, price));
  }
  function shopRow(id) { const s = SHOPS[id];
    return row(s.name, `$${s.spend} a passenger &middot; ${Math.round(s.p * 100)}% stop${A.shops[id] ? ` &middot; ${shopOpen(id) ? `${money(stats.byShop[id] || 0)} today` : '<span style="color:var(--coral)">needs shop staff</span>'}` : ''}`,
      A.shops[id] ? '<span class="hired">Open</span>' : !crewReady() ? crewLock : btn(`data-hbshop="${id}"`, s.cost)); }
  function viewCard() {
    if (view === 'ov') return `<h4>Cruise berths</h4>${BERTHS.map(berthRow).join('')}<h4>Cargo berths</h4>${CARGO.map(cargoRow).join('')}
      <div class="rsub">Click the terminal or the yard on the map, or a button above, to see it close up. Today: ${stats.pax} passengers sailed, ${stats.tourists} tourists came ashore, ${stats.lifts} boxes lifted.</div>`;
    if (view === 'term') {
      const busyD = desks.filter(d => d.a).length;
      return `<h4>Cruise terminal</h4><div class="rsub">${ckQ.length} in the check-in line &middot; ${busyD}/${A.staff.checkin} desks busy<br>${secQ.length} in the security line &middot; ${nLanes()} lane${nLanes() > 1 ? 's' : ''} open${A.staff.security ? '' : ' (at half speed: hire a security officer)'}<br>${flyers.filter(a => a.stage === 'lounge').length} groups waiting in the lounge &middot; ${stats.missed ? `<span style="color:var(--coral)">${stats.missed} passengers missed their ship today</span>` : 'nobody has missed a ship today'}<br>
        ${stats.tourists} tourists came ashore and paid ${money(stats.touristExtra)} extra at your venues (tourist price)${stats.toHotel ? `; ${stats.toHotel} went to the Hotel` : ''}</div>
        ${Object.keys(SHOPS).map(shopRow).join('')}${upRow('lounge')}<div class="rsub"><b>Gift kiosk:</b> ${S.giftshop?.kiosks?.cruise?.own ? 'open, selling souvenirs for the General Store.' : 'buy it at the General Store to sell souvenirs here.'}</div>`;
    }
    const work = Object.values(cships).filter(f => f.phase === 'work');
    return `<h4>Container yard</h4><div class="rsub">Yard ${Math.round(A.yard)}/${yardCap()} boxes${A.yard >= yardCap() ? ' <span style="color:var(--coral)">(full: the cranes stop unloading)</span>' : ''} &middot; ${workCranes()}/${nCranes()} cranes working${A.staff.crane < nCranes() ? ' (hire an operator for each crane)' : ''}<br>
      ${work.length ? work.map(f => `${f.c.name}: ${f.unload} to unload, ${f.load} to load`).join('<br>') : 'No ship at the quay right now'}<br>Today ${stats.lifts} lifts paid ${money(stats.handling)}${stats.bonus ? `, on-time bonus ${money(stats.bonus)}` : ''}${stats.held ? ` &middot; <span style="color:var(--coral)">${stats.held} held at customs</span>` : ''} &middot; ${stats.trucked} trucked out</div>
      ${CARGO.map(cargoRow).join('')}${['crane2', 'crane3', 'stack', 'cold'].map(upRow).join('')}`;
  }
  function renderPanel() {
    if (!$('hbstaff')) return;
    $('hbnav').innerHTML = Object.entries(VIEWS).map(([id, v]) => `<button class="aqchip ${id === view ? 'on' : ''}" data-hbview="${id}">${v.name}</button>`).join('');
    $('hbnav').querySelectorAll('[data-hbview]').forEach(b => b.onclick = () => setView(b.dataset.hbview));
    $('hbview').innerHTML = viewCard();
    const on = (root, sel, fn) => $(root).querySelectorAll(sel).forEach(b => b.onclick = () => fn(b));
    on('hbview', '[data-hbberth]', b => toast(buyBerth(b.dataset.hbberth)));
    on('hbview', '[data-hbcargo]', b => toast(buyCargo(b.dataset.hbcargo)));
    on('hbview', '[data-hbshop]', b => toast(buyShop(b.dataset.hbshop)));
    on('hbview', '[data-hbup]', b => toast(upgrade(b.dataset.hbup)));
    $('hbstaff').innerHTML = HB_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.boss ? 'boss' : 'job'}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-hbhire="${s.id}"`, price)}</div>`;
    }).join('') + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> hire ${crewLeft().join(', ')}. Ships start calling once they're on.</div>` : '');
    on('hbstaff', '[data-hbhire]', b => toast(hire(b.dataset.hbhire)));
    $('hbups').innerHTML = Object.keys(UPS).map(upRow).join('') + `<div class="rsub" style="margin-top:8px"><b>Partner deals</b></div>` + dealRows(game, A.deals, HB_DEALS, S.cash, 'data-hbdeal');
    on('hbups', '[data-hbup]', b => toast(upgrade(b.dataset.hbup)));
    on('hbups', '[data-hbdeal]', b => { toast(buyDeal(game, S, A.deals, HB_DEALS, b.dataset.hbdeal)); renderPanel(); });
    lastCash = S.cash;
  }
  const today = () => stats.fees + stats.shops + stats.supplies + stats.touristExtra + stats.handling + stats.bonus - stats.penalty + stats.tours;
  let lastCash = null, uiT = 0, panelT = 0, boardT = 0;
  function updatePanel() {
    if (!$('hbsum')) return;
    $('hbday').textContent = `Day ${S.day}`;
    $('hbstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Harbor rating ${A.stars.toFixed(1)} &middot; nobody missing their ship and cargo ships leaving on time raise it`;
    $('hbsum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${stats.ships} cruise ships &middot; ${stats.pax} passengers &middot; ${stats.lifts} boxes &middot; ${money(today())} today`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 1.5; renderPanel(); }
  }

  // ---------- nightly ----------
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    const store = Math.round(A.yard * 15);
    if (store) { S.cash += store; }
    const pax = Math.max(20, s.pax);
    const target = 2.6 + 0.15 * BERTHS.filter(berthOpen).length + 0.1 * Object.keys(SHOPS).filter(shopOpen).length + (A.staff.manager ? 0.2 : 0) + (A.up.light ? 0.15 : 0) + (A.up.lounge ? 0.1 : 0)
      - Math.min(1, s.missed / pax * 6) - Math.min(0.6, s.late * 0.25) - Math.min(0.3, s.held * 0.02) - (s.yardFull ? 0.15 : 0);
    if (s.pax || s.lifts) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    stats = freshStats();
    const rev = s.fees + s.shops + s.supplies + s.touristExtra + s.handling + s.bonus + s.tours + store;
    return { rev, cost: s.penalty, stars: A.stars, starsWas,
      flag: s.missed > pax * 0.08 ? 'Passengers missed their ship: more check-in agents, porters or security officers' : s.late ? 'A cargo ship left late: more cranes, crane operators or dock workers' : s.yardFull ? 'The yard filled up: a truck dispatcher or automated stacking' : '',
      lines: [
        s.ships && `${s.ships} cruise ship${s.ships > 1 ? 's' : ''} &middot; ${s.pax} passengers sailed &middot; port fees ${money(s.fees)}${s.supplies ? ` &middot; ship supplies ${money(s.supplies)}` : ''}`,
        s.shops && `Terminal shops ${money(s.shops)}`,
        s.tourists && `${s.tourists} cruise tourists came ashore and paid ${money(s.touristExtra)} extra at your venues${s.toHotel ? `; ${s.toHotel} went to the Hotel` : ''}`,
        s.lifts && `${s.cships} container ship${s.cships > 1 ? 's' : ''} &middot; ${s.lifts} boxes lifted ${money(s.handling)}${s.bonus ? ` &middot; on-time bonus ${money(s.bonus)}` : ''}${store ? ` &middot; overnight storage ${money(store)}` : ''}`,
        s.tours && `Harbor tours: ${s.tourRiders} riders paid ${money(s.tours)}`,
        (s.missed || s.late || s.held) && `<span class="neg">${[s.missed && `${s.missed} missed their ship`, s.late && `${s.late} cargo ship${s.late > 1 ? 's' : ''} left late${s.penalty ? ` (${money(s.penalty)} penalty)` : ''}`, s.held && `${s.held} boxes held at customs`].filter(Boolean).join(' &middot; ')}</span>`,
      ].filter(Boolean) };
  }
  const jobs = () => HB_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const wages = () => HB_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);

  // ---------- update ----------
  let active = false, bgT = 0, lastDay = S.day;
  function update(dt) {
    if (S.day !== lastDay) { lastDay = S.day; for (const k2 of Object.keys(ships)) delete ships[k2]; for (const k2 of Object.keys(cships)) delete cships[k2]; syncCalls(); }
    if (crewReady() && daytime()) {
      for (const f of Object.values(ships)) if (f.phase !== 'none') shipTick(f, dt);
      for (const f of Object.values(cships)) if (f.phase !== 'none') cargoTick(f, dt);
      cranesTick(dt); truckTick(dt); toursTick(dt);
    }
    for (const a of flyers) agentTick(a, dt);
    for (const a of arrivals) agentTick(a, dt);
    for (const list of [flyers, arrivals]) for (let i = list.length - 1; i >= 0; i--) if (list[i].gone) { const a = list[i]; scene.remove(a.mesh); let j = ckQ.indexOf(a); if (j >= 0) ckQ.splice(j, 1); j = secQ.indexOf(a); if (j >= 0) secQ.splice(j, 1); for (const d of desks) if (d.a === a) d.a = null; for (const l of lanes) if (l.a === a) l.a = null; list.splice(i, 1); }
    bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'Harbor'); bgCash = 0; }
    gk.sync();
    if (!active) return;
    drawMoving(dt);
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= 1 / 60; p.o.position.y += 0.015; if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); } }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    boardT -= 1 / 60;
    if (boardT <= 0) { boardT = 0.5; const h = boardHTML(); if (board.element.dataset.h !== h) { board.element.innerHTML = h; board.element.dataset.h = h; } ovTagsText(); }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  // ships, cranes, trucks and boxes: only drawn while you're at the Harbor
  function drawMoving(dt) {
    let tug = 0;
    BERTHS.forEach((b, i) => {
      const f = ships[b.id], u = shipU(f), m = ovShips[b.id];
      m.visible = u < 1; m.position.set(OV_BERTH_X[i], 0, -4.5 - u * 55);
      if (m.visible && u > 0 && b.tug && tug < 2) { tugs[tug].visible = true; tugs[tug].position.set(OV_BERTH_X[i] + b.len / 2 + 2, 0, m.position.z - 2); tug++; }
      termShips[b.id].visible = u === 0 || (u < 0.25);
    });
    CARGO.forEach((c, i) => {
      const f = cships[c.id], u = !f || ['none', 'away', 'done'].includes(f.phase) ? 1 : f.phase === 'in' ? Math.max(0, f.t / sail()) : f.phase === 'out' ? Math.min(1, 1 - f.t / sail()) : 0;
      const m = ovCargo[c.id]; m.visible = u < 1; m.position.set(OV_CARGO_X[i], 0, -5 - u * 55); m.scale.setScalar(0.85);
      if (m.visible && u > 0 && c.tug && tug < 2) { tugs[tug].visible = true; tugs[tug].position.set(OV_CARGO_X[i] - 12, 0, m.position.z - 2); tug++; }
      yardShips[c.id].visible = u < 0.3; yardShips[c.id].position.z = SHIP_Z - u * 30;
    });
    for (let t = tug; t < 2; t++) tugs[t].visible = false;
    if (A.up.tours) { tourU += dt * 0.05; tourBoat.position.set(OVX - 20 + Math.cos(tourU) * 34, 0, -30 + Math.sin(tourU) * 12); tourBoat.rotation.y = -tourU; }
    // boxes: on the cargo ships, in the yard stacks, and on the overview yard
    boxN = 0;
    CARGO.forEach((c, i) => {
      const f = cships[c.id]; if (!yardShips[c.id].visible || !f) return;
      const n = Math.min(48, (f.unload || 0) + Math.ceil((f.load || 0) * 0.3));
      for (let j = 0; j < n; j++) putBox(YX + CSHIP_X[i] - 8 + (j % 8) * 2.7, 0.8 + Math.floor(j / 24) * 1.1, yardShips[c.id].position.z - 1.2 + Math.floor((j % 24) / 8) * 1.15);
      const o = Math.min(30, (f.unload || 0) + (f.load || 0));
      for (let j = 0; j < o; j++) putBox(OV_CARGO_X[i] * 1 - 9 + (j % 8) * 2.3, 0.8, ovCargo[c.id].position.z - 1 + Math.floor(j / 8) * 0.95, 0);
    });
    const yardN = Math.min(240, Math.round(A.yard));
    for (let j = 0; j < yardN; j++) { const [x, z] = SLOT[j % SLOT.length]; putBox(YX + x, Math.floor(j / SLOT.length) * 1.1, z); }
    for (let j = 0; j < Math.min(80, Math.round(A.yard / 2)); j++) putBox(OVX + 6 + (j % 16) * 2.8, Math.floor(j / 48) * 1.1, 6 + Math.floor((j % 48) / 16) * 4, 0);
    // crane trolleys: out over the ship to pick up, back over the quay to set down
    for (let i = 0; i < 3; i++) {
      const j = craneJob[i], cr = yardCranes[i].userData, ocr = ovCranes[i].userData;
      let z = -1, drop = 6.5, carry = false;
      if (j.f) { const p = 1 - Math.max(0, j.t) / liftTime(); const toShip = j.kind === 'in' ? p < 0.5 : p >= 0.5; carry = j.kind === 'in' ? p >= 0.25 : p < 0.75;
        z = toShip ? -9 : 1.8; drop = Math.abs(p - 0.25) < 0.12 || Math.abs(p - 0.75) < 0.12 ? 2.5 : 6.5; }
      for (const c of [cr, ocr]) { c.trolley.position.z += (z - c.trolley.position.z) * 0.12; c.cable.scale.y = 8.6 - drop; c.cable.position.y = (8.6 + drop) / 2; c.load.visible = carry; c.load.position.y = drop - 0.6; }
    }
    // trucks leaving through the gate
    for (let i = trucks.length - 1; i >= 0; i--) { const t = trucks[i]; t.t += dt; const u = t.t / 5;
      if (u < 0.5) t.mesh.position.set(YX + 31, 0, 4 + u * 2 * 16); else t.mesh.position.set(YX + 31 - (u - 0.5) * 2 * 60, 0, 25);
      t.mesh.rotation.y = u < 0.5 ? -Math.PI / 2 : Math.PI;
      if (u >= 1) { scene.remove(t.mesh); trucks.splice(i, 1); } }
    boxInst.count = boxN; boxInst.instanceMatrix.needsUpdate = true;
  }
  function closeOut() {
    for (const a of [...flyers, ...arrivals]) scene.remove(a.mesh);
    flyers.length = 0; arrivals.length = 0; ckQ.length = 0; secQ.length = 0;
    for (const d of desks) d.a = null; for (const l of lanes) l.a = null;
    for (const j of craneJob) j.f = null;
    for (const t of trucks) scene.remove(t.mesh); trucks.length = 0;
  }
  syncCalls(); buildOverview(); buildTermDyn(); buildYardDyn(); syncStaff();
  function enter() { active = true; renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    if (Object.keys(A.shops).some(id => !shopOpen(id))) return { text: 'A terminal shop needs shop staff', bad: true };
    if (BERTHS.some(b => A.berths[b.id] && b.tug && !A.staff.tug) || CARGO.some(c => A.cargo[c.id] && c.tug && !A.staff.tug)) return { text: 'Hire a tugboat captain to bring the big ships in', bad: true };
    if (A.yard >= yardCap()) return { text: 'The container yard is full', bad: true };
    if (secQ.length > 30) return { text: 'Long security line: hire another security officer', bad: false };
    return null;
  }
  const busy = () => flyers.length + arrivals.length;
  // used by other venues: the partner deals bought here
  const seaExport = () => (deal('export') ? 1.3 : 1);
  const importDisc = which => (deal(which) ? 0.9 : 1);
  const buys = () => [...Object.keys(UPS).map(id => !!A.up[id]), ...BERTHS.map(b => !!A.berths[b.id]), ...CARGO.map(c => !!A.cargo[c.id]), ...Object.keys(SHOPS).map(id => !!A.shops[id]),
    ...HB_DEALS.filter(d => game.isUnlocked?.(d.needs)).map(d => !!A.deals[d.id])];
  return { buys, title: 'Harbor', peek: () => stats, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, closeOut, busy, crewReady, seaExport, importDisc,
    _t: { A, ships, cships, flyers, arrivals, ckQ, secQ, stats: () => stats, buyBerth, buyCargo, buyShop, upgrade, setView, view: () => view },
    zoom: 2.2, get fit() { return VIEWS[view].fit; }, get center() { return VIEWS[view].center; }, get pan() { const c = VIEWS[view]; return { x: [c.panX[0], c.panX[1] + 12], z: [c.center.z - 5, c.center.z + 5] }; }, cam: CAM_DIR.clone().multiplyScalar(300), limits: { minZoom: 0.4, maxZoom: 5 } };
}
