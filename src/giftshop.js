import * as THREE from 'three';
import { NO_FACTORY_MARKUP } from './factory.js';
import { dealRows, buyDeal, has } from './deals.js';
const GS_DEALS = [{ id: 'factory', name: 'Factory supply deal', price: 40000, sub: 'Goods come from your Industrial Factory instead of out of town: no more 50% mark-up', needs: 'factory', needsName: 'the Industrial Factory' }];
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';

// The General Store: shoppers walk in, browse the shelves, pick souvenirs, queue at a checkout lane and pay.
// Stockers carry boxes from the stockroom to the shelves; the van brings orders in and takes stock out to the
// branch kiosks. Every venue you own unlocks a souvenir of its own.
export const PRODUCTS = {
  postcards: { name: 'Postcards', short: 'Cards', by: 'giftshop', cost: 0.5, price: 2, color: 0x60a5fa, shape: 'flat' },
  mugs:      { name: 'City mugs', short: 'Mugs', by: 'giftshop', cost: 3, price: 9, color: 0xf8fafc, shape: 'cyl' },
  hotsauce:  { name: 'Hot sauce', short: 'Sauce', by: 'restaurant', cost: 2, price: 7, color: 0xdc2626, shape: 'bottle' },
  honey:     { name: 'Honey', short: 'Honey', by: 'farm', cost: 3, price: 10, color: 0xf59e0b, shape: 'cyl' },
  lambs:     { name: 'Plush lambs', short: 'Lambs', by: 'animalfarm', cost: 5, price: 18, color: 0xf5f0e1, shape: 'ball' },
  robes:     { name: 'Bathrobes', short: 'Robes', by: 'hotel', cost: 12, price: 40, color: 0xe0f2fe, shape: 'box' },
  oil:       { name: 'Olive oil sets', short: 'Oil', by: 'trattoria', cost: 6, price: 20, color: 0x65a30d, shape: 'bottle' },
  sharks:    { name: 'Shark plushies', short: 'Sharks', by: 'aquarium', cost: 5, price: 16, color: 0x64748b, shape: 'ball' },
  buses:     { name: 'Bus models', short: 'Buses', by: 'busstation', cost: 4, price: 14, color: 0x0ea5a4, shape: 'box' },
  keychains: { name: 'Keychains', short: 'Keys', by: 'parking', cost: 1, price: 5, color: 0xfacc15, shape: 'flat' },
  posters:   { name: 'Movie posters', short: 'Posters', by: 'theater', cost: 2, price: 12, color: 0x7c3aed, shape: 'tube' },
  plush:     { name: 'Zoo plushies', short: 'Plush', by: 'zoo', cost: 5, price: 18, color: 0xf59e0b, shape: 'ball' },
  jerseys:   { name: 'City Stars jerseys', short: 'Jerseys', by: 'stadium', cost: 8, price: 28, color: 0xf97316, shape: 'box' },
  knives:    { name: 'Steak knife sets', short: 'Knives', by: 'luxury', cost: 25, price: 85, color: 0x1f2937, shape: 'box' },
};
const PKEYS = Object.keys(PRODUCTS);
const VENUE_NAME = { giftshop: 'General Store', restaurant: 'Cantina', farm: 'Farm', animalfarm: 'Animal Farm', hotel: 'Hotel', trattoria: 'Trattoria', aquarium: 'Aquarium', busstation: 'Bus Station', stadium: 'Stadium', mall: 'Shopping Mall', airport: 'Airport', cruise: 'Harbor', themepark: 'Theme Park', parking: 'Parking Garage', theater: 'Movie Theater', luxury: 'Steakhouse', zoo: 'Zoo' };
// branch kiosks in other venues: each sells its host's own souvenir and three more; the takings go to the General Store
export const KIOSKS = {
  aquarium:   { name: 'Aquarium', cost: 12000, sells: ['sharks', 'postcards', 'keychains', 'mugs'], every: 4 },
  busstation: { name: 'Bus Station', cost: 12000, sells: ['buses', 'postcards', 'keychains', 'mugs'], every: 4.5 },
  hotel:      { name: 'Hotel lobby', cost: 15000, sells: ['robes', 'postcards', 'mugs', 'honey'], every: 5 },
  theater:    { name: 'Movie Theater', cost: 18000, sells: ['posters', 'postcards', 'keychains', 'hotsauce'], every: 4.5 },
  stadium:    { name: 'Stadium', cost: 35000, sells: ['jerseys', 'postcards', 'keychains', 'hotsauce'], every: 4 },
  mall:       { name: 'Shopping Mall', cost: 40000, sells: ['postcards', 'keychains', 'mugs', 'plush'], every: 3.5 },
  zoo:        { name: 'Zoo', cost: 30000, sells: ['plush', 'postcards', 'keychains', 'mugs'], every: 4 },
  airport:    { name: 'Airport', cost: 45000, sells: ['postcards', 'keychains', 'mugs', 'plush'], every: 3 },
  cruise:     { name: 'Harbor', cost: 50000, sells: ['postcards', 'keychains', 'mugs', 'sharks'], every: 3 },
  themepark:  { name: 'Theme Park', cost: 60000, sells: ['plush', 'postcards', 'keychains', 'mugs'], every: 2.5 },
};
const KKEYS = Object.keys(KIOSKS);
export const GS_STAFF = [
  { id: 'cashier', name: 'Cashier', role: 'Rings up shoppers at a checkout lane, one lane each', cost: [600, 900, 1400, 2000], wage: 15, kind: 'job' },
  { id: 'stocker', name: 'Stocker', role: 'Carries boxes from the stockroom to the shelves, and loads the van for the kiosks', cost: [600, 1000, 1600], wage: 15, kind: 'job' },
  { id: 'buyer', name: 'Buyer', role: 'Reorders stock by itself before it runs out, 20% cheaper', cost: [1500], wage: 20, kind: 'job' },
  { id: 'merch', name: 'Visual merchandiser', role: 'Dresses the shelves and the window: shoppers pick up more and pay a little more', cost: [2500], wage: 30, kind: 'job' },
  { id: 'manager', name: 'Manager', role: 'Opens a spare lane when the lines get long, restocks shelves the rest of the time', cost: [6000], wage: 80, kind: 'boss' },
];
const GATE = ['cashier', 'stocker'];
const CLERK_COST = 1500, CLERK_WAGE = 12;
const SHELF_N = [6, 9, 12], SHELF_COST = [6000, 12000];
const LANE_COST = [4000, 8000]; // a 3rd and 4th checkout lane
const UPS = { window: [5000, 'Display window', 'A dressed window draws 30% more shoppers in'], wrap: [3000, 'Gift wrapping', '+$2 on every order that wants it wrapped'], loyalty: [7000, 'Loyalty cards', 'Shoppers come back: 15% more of them, and they buy a little more'] };
const SHELF_CAP = 12, BACK_CAP = 60, KIOSK_CAP = 40, ORDER = 20, PATIENCE = 45, MAX_IN = 40;
const LAMB_WOOL = 3; // plush lambs cost this with the Animal Farm's sheep for wool
// the room: x -13..14.5, z -10..9.4; the stockroom behind a partition at z -5, a door in it at x 3.6
const XW = -13, XE = 14.5, ZB = -10, ZF = 9.4, ZP = -5, DOOR_X = 3.6;
const COLS = [-10.4, -6.6, -2.8, 1.0], ROWS = [-2.8, 0.4, 3.6];
const CORR = [-12.2, -8.5, -4.7, -0.9, 3.4]; // walkways between the shelf columns
const LANE_X = [5.6, 7.8, 10.0, 12.2], PAY_Z = 5.0, LANE_BACK = -2.0;
const ENTRY = new THREE.Vector3(-1, 0, ZF + 1.2), INSIDE = new THREE.Vector3(-1, 0, 7.6);
const PICK = new THREE.Vector3(-4, 0, -7.4), DOCK_DOOR = new THREE.Vector3(XW + 0.8, 0, -7.6), VAN_AT = new THREE.Vector3(XW - 3.4, 0, -7.6);
const V = (x, z) => new THREE.Vector3(x, 0, z);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });
const cash0 = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899, 0x64748b, 0xf97316];

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createGiftShop(game) {
  const S = game.state;
  S.giftshop = { open: true, staff: {}, up: {}, size: 0, lanes: 2, back: {}, shelves: [], kiosks: {}, seen: [], orders: [], ...(S.giftshop || {}) };
  const A = S.giftshop;
  A.stars ??= 2.5;
  for (const s of GS_STAFF) A.staff[s.id] ??= 0;
  for (const id of KKEYS) A.kiosks[id] = { own: 0, clerk: 0, stock: {}, ...(A.kiosks[id] || {}) };
  // the Steakhouse no longer has a kiosk: refund one bought in an older save, and its clerk, and send its stock back
  if (A.kiosks.luxury) {
    const k0 = A.kiosks.luxury;
    if (k0.own) S.cash += 25000 + (k0.clerk ? CLERK_COST : 0);
    for (const [p, n] of Object.entries(k0.stock || {})) A.back[p] = (A.back[p] || 0) + n;
    delete A.kiosks.luxury;
  }
  const isOpen = id => id === 'giftshop' || !!game.isUnlocked?.(id);
  const unlockedP = () => PKEYS.filter(p => isOpen(PRODUCTS[p].by));
  // until the Industrial Factory opens, goods come from out of town and cost 50% more
  A.deals ??= {};
  const markup = () => (has(game, A.deals, GS_DEALS[0]) ? 1 : NO_FACTORY_MARKUP);
  const costOf = p => (p === 'lambs' && S.animalfarm?.pens?.sheep?.own ? LAMB_WOOL : PRODUCTS[p].cost) * (A.staff.buyer ? 0.8 : 1) * markup() * (game.harbor?.()?.importDisc?.('store') ?? 1);
  const priceMul = () => 0.86 + 0.05 * A.stars + (A.staff.merch ? 0.04 : 0);
  const crewReady = () => GATE.every(id => A.staff[id] > 0);
  const crewLeft = () => GATE.filter(id => !A.staff[id]).map(id => GS_STAFF.find(s => s.id === id).name.toLowerCase());
  // a new shop opens with a starter stock of everything it can sell
  if (!A.started) { for (const p of unlockedP()) A.back[p] = p === 'postcards' ? 40 : 20; A.seen = unlockedP(); A.started = 1; }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xfdf2f8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8b4c8, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(12, 24, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group();
  const backBoxes = [];
  scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z);
    m.userData.act = act;
    world.add(m); hits.push(m);
    return m;
  };

  // ---------- the shop ----------
  const extras = new THREE.Group(); world.add(extras);
  (function buildRoom() {
    const W = XE - XW, CX = (XE + XW) / 2, D = ZF - ZB, CZ = (ZF + ZB) / 2;
    // outside: pavement and the loading yard
    k.S.box(world, W + 12, 0.3, D + 6, 0xd6d3d1, CX - 3, -0.62, CZ + 1, { edges: false }).castShadow = false;
    // the sales floor: pale pink tiles; the stockroom: grey concrete
    k.S.box(world, W, 0.32, ZF - ZP, 0xfce7f3, CX, -0.32, (ZF + ZP) / 2, { edges: false }).castShadow = false;
    for (let x = XW + 2; x < XE; x += 2) k.S.box(world, 0.04, 0.02, ZF - ZP, 0xf9d5e5, x, 0, (ZF + ZP) / 2, { edges: false }).castShadow = false;
    k.S.box(world, W, 0.32, ZP - ZB, 0xd4d4d8, CX, -0.32, (ZP + ZB) / 2, { edges: false }).castShadow = false;
    // walls: the back and left full height, the right and front low so you can see in
    k.S.box(world, W + 0.3, 3.2, 0.3, 0xfbcfe8, CX, 0, ZB);
    k.S.box(world, 0.3, 3.2, (DOCK_DOOR.z - 0.9) - ZB, 0xfbcfe8, XW, 0, (ZB + DOCK_DOOR.z - 0.9) / 2);
    k.S.box(world, 0.3, 3.2, ZF - (DOCK_DOOR.z + 0.9), 0xfbcfe8, XW, 0, (ZF + DOCK_DOOR.z + 0.9) / 2);
    k.S.box(world, 0.3, 1.0, 1.8, 0xfbcfe8, XW, 2.2, DOCK_DOOR.z);
    k.S.box(world, 0.3, 0.6, D, 0xf9a8d4, XE, 0, CZ);
    for (const [a, b] of [[XW, -1.9], [-0.1, XE]]) k.S.box(world, b - a, 0.6, 0.3, 0xf9a8d4, (a + b) / 2, 0, ZF);
    // the stockroom partition, with a door to the sales floor
    for (const [a, b] of [[XW, DOOR_X - 0.8], [DOOR_X + 0.8, XE]]) k.S.box(world, b - a, 1.5, 0.22, 0xf5d0e0, (a + b) / 2, 0, ZP);
    k.sign(world, 'STAFF ONLY', 1.6, 0.36, DOOR_X, 1.9, ZP + 0.14, { bg: '#831843', fg: '#ffffff' });
    // pallet racks along the back wall
    for (let i = 0; i < 4; i++) {
      const x = -10 + i * 4.6;
      for (const y of [0, 1.2]) k.S.box(world, 3.6, 0.1, 1.2, 0xf97316, x, y + 0.2, ZB + 1.0);
      for (const dx of [-1.75, 1.75]) k.S.box(world, 0.1, 2.5, 1.2, 0x334155, x + dx, 0, ZB + 1.0);
      // cardboard boxes on the racks: they show how full the stockroom is
      for (const y of [0, 1.2]) for (const bx of [-1.1, 0, 1.1]) backBoxes.push(k.S.box(world, 0.9, 0.7, 0.9, 0xc8a06a, x + bx, y + 0.25, ZB + 1.0));
    }
    // the shop sign over the front, the door mat
    k.sign(world, 'GENERAL STORE', 4.4, 0.9, -1, 1.2, ZF + 0.2, { bg: '#ec4899', fg: '#ffffff' });
    k.S.box(world, 1.8, 0.03, 1.2, 0x9d174d, -1, 0, ZF - 0.5, { edges: false }).castShadow = false;
    // the loading dock and its door
    k.S.box(world, 2.4, 0.3, 3.0, 0x9ca3af, XW - 1.3, 0, DOCK_DOOR.z);
    k.sign(world, 'DELIVERIES', 1.8, 0.36, XW - 0.2, 2.6, DOCK_DOOR.z - 1.3, { bg: '#334155', fg: '#ffffff' }).rotation.y = -Math.PI / 2;
    // checkout counters
    for (let i = 0; i < 4; i++) addHit(1.6, 2, 2.4, LANE_X[i] + 0.6, 1, PAY_Z + 0.4, { type: 'lane', i, x: LANE_X[i] + 0.6, z: PAY_Z + 0.4 });
    addHit(W - 1, 2, 4.4, CX, 1, (ZP + ZB) / 2 + 0.4, { type: 'stock', x: -4, z: -7.4 });
    addHit(6, 2.6, 3, XW - 3.4, 1.3, VAN_AT.z, { type: 'van', x: VAN_AT.x, z: VAN_AT.z });
    addHit(8.4, 2.4, 1.4, -8, 1.2, ZF - 0.9, { type: 'window', x: -8, z: ZF - 0.9 });
    for (const [x, z, s] of [[XE + 2.6, ZF - 1, 1.0], [XE + 2.2, -4, 0.9], [XW - 2.4, ZF - 0.4, 0.9]]) k.S.tree(world, x, z, s);
  })();
  // counters for the lanes the shop has; the display window once bought
  const laneGroup = new THREE.Group(); world.add(laneGroup);
  function buildLanes() {
    laneGroup.clear();
    for (let i = 0; i < 4; i++) {
      const x = LANE_X[i] + 0.55, own = i < A.lanes;
      k.S.box(laneGroup, 0.7, 1.0, 1.8, own ? 0xffffff : 0xe7e5e4, x, 0, PAY_Z + 0.4);
      k.S.box(laneGroup, 0.74, 0.06, 1.84, own ? 0xec4899 : 0xd6d3d1, x, 1.0, PAY_Z + 0.4, { edges: false });
      if (own) {
        k.S.box(laneGroup, 0.36, 0.3, 0.3, 0x1f2937, x, 1.06, PAY_Z + 0.9);
        k.S.cyl(laneGroup, 0.04, 0.04, 1.0, 0x9ca3af, x - 0.3, 1.0, PAY_Z - 0.4, 6);
        k.S.box(laneGroup, 0.34, 0.34, 0.06, 0xfde047, x - 0.3, 2.0, PAY_Z - 0.4, { edges: false });
      }
    }
  }
  function buildExtras() {
    extras.clear();
    // the display window: a podium, mannequins in robes, a pyramid of mugs
    const wx = -8, wz = ZF - 0.9;
    k.S.box(extras, 8.4, 0.3, 1.2, A.up.window ? 0xffffff : 0xe7e5e4, wx, 0, wz);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.2, 0.08), new THREE.MeshLambertMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35 }));
    glass.position.set(wx, 1.4, ZF + 0.05); extras.add(glass);
    if (A.up.window) {
      for (const dx of [-2.6, 2.4]) {
        k.S.cyl(extras, 0.08, 0.08, 0.9, 0xd6d3d1, wx + dx, 0.3, wz, 6);
        k.S.box(extras, 0.6, 0.9, 0.36, dx < 0 ? 0xe0f2fe : 0xfbcfe8, wx + dx, 1.1, wz);
        k.S.ball(extras, 0.22, 0xf5f5f4, wx + dx, 2.25, wz);
      }
      for (let r = 0; r < 3; r++) for (let i = 0; i <= 2 - r; i++) k.S.cyl(extras, 0.14, 0.14, 0.26, 0xffffff, wx - 0.5 + i * 0.34 + r * 0.17, 0.3 + r * 0.27, wz, 8);
      k.S.ball(extras, 0.3, 0x64748b, wx + 0.9, 0.62, wz);
      k.sign(extras, 'NEW IN', 1.2, 0.3, wx, 2.2, wz + 0.1, { bg: '#fde047', fg: '#831843' });
    }
    if (A.up.wrap) { k.S.box(extras, 1.4, 0.9, 0.7, 0xfdf2f8, LANE_X[0] - 1.1, 0, 7.6); for (let i = 0; i < 3; i++) k.S.box(extras, 0.3, 0.2, 0.3, [0xec4899, 0x22c55e, 0x3b82f6][i], LANE_X[0] - 1.5 + i * 0.4, 0.9, 7.6); }
    if (A.up.loyalty) k.sign(extras, 'LOYALTY CARDS', 2.0, 0.36, LANE_X[1] + 0.6, 2.7, PAY_Z + 1.4, { bg: '#831843', fg: '#ffffff' });
  }

  // ---------- shelves ----------
  const shelfSpots = []; // 12 places, the first SHELF_N[size] are in use
  for (const z of [ROWS[0], ROWS[1], ROWS[2]]) for (const x of COLS) shelfSpots.push({ x, z });
  // shelves fill front to back: rows 1 and 2 first, then the front row
  const ORDER_IDX = [0, 1, 2, 4, 5, 6, 8, 9, 10, 3, 7, 11];
  const shelves = [];
  function itemMesh(g, p, x, y, z) {
    const c = PRODUCTS[p].color, sh = PRODUCTS[p].shape;
    if (sh === 'cyl') return k.cyl(g, 0.12, 0.12, 0.24, c, x, y, z, 8, { edges: false });
    if (sh === 'bottle') { k.S.cyl(g, 0.09, 0.09, 0.26, c, x, y, z, 8, { edges: false }); return k.cyl(g, 0.04, 0.04, 0.1, 0x1f2937, x, y + 0.26, z, 6, { edges: false }); }
    if (sh === 'ball') return k.ball(g, 0.15, c, x, y + 0.15, z, { edges: false });
    if (sh === 'flat') return k.box(g, 0.3, 0.34, 0.06, c, x, y, z, { edges: false });
    if (sh === 'tube') { const m = k.cyl(g, 0.06, 0.06, 0.4, c, x, y + 0.08, z, 8, { edges: false }); m.rotation.z = Math.PI / 2; return m; }
    return k.box(g, 0.3, 0.24, 0.24, c, x, y, z, { edges: false });
  }
  function makeShelf(i) {
    const spot = shelfSpots[ORDER_IDX[i]];
    const sh = { i, x: spot.x, z: spot.z, root: new THREE.Group(), items: new THREE.Group(), lock: { by: null }, key: '' };
    sh.stand = V(spot.x, spot.z + 1.0);
    sh.root.position.set(spot.x, 0, spot.z);
    // a two-shelf wooden unit, product side facing the front of the shop
    k.S.box(sh.root, 2.6, 0.12, 0.8, C.woodLight, 0, 0.1, 0);
    k.S.box(sh.root, 2.6, 0.08, 0.8, C.woodLight, 0, 0.75, 0);
    k.S.box(sh.root, 2.6, 1.6, 0.1, 0xf9a8d4, 0, 0, -0.36);
    for (const x of [-1.27, 1.27]) k.S.box(sh.root, 0.06, 1.6, 0.8, C.wood, x, 0, 0);
    sh.root.add(sh.items);
    sh.tag = label('', 'sb'); sh.tag.position.set(0, 2.0, 0); sh.root.add(sh.tag);
    world.add(sh.root);
    sh.hit = addHit(2.8, 1.8, 1.0, spot.x, 0.9, spot.z, { type: 'shelf', sh, x: spot.x, z: spot.z + 0.3 });
    return sh;
  }
  function drawShelf(sh) {
    const s = A.shelves[sh.i], key = `${s.p}:${s.n}`;
    if (sh.key === key) return;
    sh.key = key; sh.items.clear();
    for (let j = 0; j < s.n; j++) itemMesh(sh.items, s.p, -1.0 + (j % 6) * 0.4, j < 6 ? 0.22 : 0.83, 0.05);
  }
  function returnStock(s) { if (s.p && s.n) A.back[s.p] = (A.back[s.p] || 0) + s.n; s.n = 0; }
  // every product gets a shelf before any gets a second one; extra shelves go to the dearest products
  function autoAssign() {
    const U = unlockedP();
    for (const s of A.shelves) if (s.p && !U.includes(s.p)) { returnStock(s); s.p = null; }
    const count = {};
    for (const s of A.shelves) if (s.p) count[s.p] = (count[s.p] || 0) + 1;
    const unused = U.filter(p => !count[p]).sort((a, b) => PRODUCTS[b].price - PRODUCTS[a].price);
    for (const s of A.shelves) {
      if (!unused.length) break;
      if (!s.p || count[s.p] > 1) { if (s.p) { count[s.p]--; returnStock(s); } s.p = unused.shift(); s.n = 0; }
    }
    const byVal = [...U].sort((a, b) => PRODUCTS[b].price - PRODUCTS[a].price);
    let j = 0;
    for (const s of A.shelves) if (!s.p) { s.p = byVal[j++ % byVal.length]; s.n = 0; }
  }
  function syncShelves() {
    while (A.shelves.length < SHELF_N[A.size]) A.shelves.push({ p: null, n: 0 });
    while (shelves.length < A.shelves.length) shelves.push(makeShelf(shelves.length));
    autoAssign();
    // a new shop opens with its shelves stocked
    if (!A.filled) { for (const s of A.shelves) { const n = Math.min(SHELF_CAP, A.back[s.p] || 0); A.back[s.p] -= n; s.n = n; } A.filled = 1; }
    shelves.forEach(drawShelf);
  }

  // ---------- the delivery van ----------
  const van = { mesh: new THREE.Group(), state: 'dock', t: 0, load: null, orders: [] };
  (function buildVan() {
    const g = van.mesh;
    k.S.box(g, 4.4, 1.9, 2.0, 0xffffff, 0, 0.4, 0);
    k.S.box(g, 1.3, 1.3, 2.0, 0xec4899, -2.8, 0.4, 0);
    k.S.box(g, 0.1, 0.7, 1.7, C.glass, -3.46, 1.0, 0, { edges: false });
    k.S.box(g, 4.42, 0.4, 2.02, 0xec4899, 0, 1.2, 0, { edges: false });
    for (const [x, z] of [[-2.6, -1.0], [-2.6, 1.0], [1.4, -1.0], [1.4, 1.0]]) { const w = k.cyl(g, 0.38, 0.38, 0.24, 0x1f2937, x, 0.38, z, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.38; }
    g.position.copy(VAN_AT); g.rotation.y = Math.PI / 2; // cab to the front, doors at the dock
    world.add(g);
  })();
  const vanTag = label('', 'sb'); vanTag.position.set(VAN_AT.x, 3.4, VAN_AT.z); scene.add(vanTag);
  const VAN_TRIP = 14;
  function vanGo() {
    if (van.state !== 'dock') return false;
    van.orders = A.orders.splice(0);
    if (!van.orders.length && !van.load) return false;
    van.state = 'out'; van.t = 0;
    return true;
  }
  function vanUpdate(dt) {
    if (van.state === 'dock') { if (A.orders.length) vanGo(); return; }
    van.t += dt;
    const d = van.t < 3 ? van.t / 3 : van.t < VAN_TRIP - 3 ? 1 : Math.max(0, (VAN_TRIP - van.t) / 3);
    van.mesh.position.set(VAN_AT.x, 0, VAN_AT.z + d * 18);
    van.mesh.visible = d < 0.95;
    if (van.load && van.t >= VAN_TRIP / 2) { // drops the boxes at the kiosk
      const kk = A.kiosks[van.load.id];
      for (const [p, n] of Object.entries(van.load.items)) kk.stock[p] = (kk.stock[p] || 0) + n;
      toast(`The van restocked the ${KIOSKS[van.load.id].name} kiosk`);
      van.load = null;
    }
    if (van.t >= VAN_TRIP) {
      van.state = 'dock'; van.mesh.position.copy(VAN_AT); van.mesh.visible = true;
      if (van.orders.length) {
        const got = {};
        for (const o of van.orders) { A.back[o.p] = Math.min(BACK_CAP, (A.back[o.p] || 0) + o.n); got[o.p] = (got[o.p] || 0) + o.n; }
        popup(DOCK_DOOR, `Delivery: ${Object.entries(got).map(([p, n]) => `${n} ${PRODUCTS[p].name.toLowerCase()}`).join(', ')}`, 'good');
        van.orders = [];
      }
    }
  }
  const onOrder = p => A.orders.filter(o => o.p === p).reduce((a, o) => a + o.n, 0) + van.orders.filter(o => o.p === p).reduce((a, o) => a + o.n, 0);
  // order stock: paid now, it comes on the van's next trip
  function order(p, n = ORDER) {
    const room = BACK_CAP - (A.back[p] || 0) - onOrder(p);
    n = Math.min(n, room);
    const price = Math.round(n * costOf(p) * 100) / 100;
    if (n <= 0 || S.cash < price) return 0;
    S.cash -= price; stats.spent += price;
    A.orders.push({ p, n });
    game.refresh();
    return n;
  }

  // ---------- people ----------
  function person(shirt, hat, pants = 0x334155) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, pants, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, pants, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0);
    if (hat != null) k.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    const load = new THREE.Group(); body.add(load); load.visible = false;
    k.S.box(load, 0.5, 0.36, 0.4, C.tan, 0, 1.1, 0.36);
    const bag = new THREE.Group(); body.add(bag); bag.visible = false;
    k.S.box(bag, 0.34, 0.4, 0.14, 0xec4899, 0.42, 0.55, 0, { edges: false });
    bakeStatic(body, [load, bag]);
    g.userData.body = body; g.userData.load = load; g.userData.bag = bag;
    return g;
  }
  const inStock = p => p.z < ZP;
  // walking: along an aisle to the walkway nearest the target, up or down it, then across.
  // The stockroom is through its door, the checkout lanes from behind their lines.
  function route(p, t) {
    if (inStock(p) && inStock(t)) return [t.clone()];
    if (inStock(p)) return [V(DOOR_X, ZP - 0.8), V(DOOR_X, ZP + 0.9), ...route(V(DOOR_X, ZP + 0.9), t)];
    if (inStock(t)) return [...route(p, V(DOOR_X, ZP + 0.9)), V(DOOR_X, ZP - 0.8), t.clone()];
    if (t.x > 4.6 && t.z < 6.6 && Math.abs(p.x - t.x) > 0.2) return [V(3.4, p.z), V(3.4, LANE_BACK), V(t.x, LANE_BACK), t.clone()];
    if (p.x > 4.6 && p.z < 6.6 && t.z >= 6.6) return [V(p.x, 7.4), V(t.x, 7.4), t.clone()];
    if (p.x > 4.6 && t.x > 4.6 && Math.abs(p.x - t.x) < 0.2) return [t.clone()];
    if (Math.abs(p.z - t.z) < 0.15) return [t.clone()];
    const cx = CORR.reduce((a, c) => (Math.abs(c - t.x) < Math.abs(a - t.x) ? c : a), CORR[0]);
    return [V(cx, p.z), V(cx, t.z), t.clone()];
  }
  function walkTo(a, t) { a.path = route(a.mesh.position, t); a.goal = t.clone(); }
  // returns true once the walker is at its goal
  function walk(a, dt) {
    if (!a.path.length) { a.mesh.userData.body.position.y = 0; return true; }
    const m = a.mesh, t = a.path[0];
    const dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz);
    const s = a.speed * dt;
    if (d <= s) { m.position.set(t.x, 0, t.z); a.path.shift(); }
    else { m.position.x += dx / d * s; m.position.z += dz / d * s; m.rotation.y = Math.atan2(dx, dz); }
    m.userData.body.position.y = Math.abs(Math.sin(clockT * 11 + a.ph)) * 0.07;
    return !a.path.length;
  }

  // staff
  const team = { cashier: [], stocker: [], buyer: [], merch: [], manager: [] };
  const LOOK = { cashier: [0xec4899, null], stocker: [0xf97316, 0x334155], buyer: [0x0f766e, null], merch: [0x8b5cf6, 0xfde047], manager: [0x1f2937, null] };
  const staffPeople = [];
  // lanes: lane i is run by cashier i, or the manager when they open a spare one
  const lanes = LANE_X.map((x, i) => ({ i, x, q: [], by: null, scan: 0 }));
  function spawnStaff(id) {
    const n = team[id].length;
    const home = { cashier: V(LANE_X[n] + 1.25, PAY_Z + 0.4), stocker: V(-8 + n * 2.2, -6.6), buyer: V(8.5, -7.6), merch: V(-8, 7.4), manager: V(3.4, 6.6) }[id];
    const a = { id, mesh: person(...LOOK[id]), home, speed: id === 'manager' ? 4.4 : 3.8, path: [], job: null, carry: null, ph: Math.random() * 6 };
    a.mesh.position.copy(home);
    if (id === 'cashier') { a.mesh.rotation.y = -Math.PI / 2; lanes[n].by = a; }
    if (id === 'manager') { const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); a.mesh.add(tag); }
    scene.add(a.mesh);
    team[id].push(a); staffPeople.push(a);
  }
  for (const s of GS_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  const others = () => GS_STAFF.every(s => s.id === 'manager' || A.staff[s.id] >= s.cost.length || (s.id === 'cashier' && A.staff.cashier >= A.lanes));
  function lockReason(s) {
    if (!crewReady() && !GATE.includes(s.id)) return 'Hire the opening crew first';
    if (s.id === 'cashier' && A.staff.cashier >= A.lanes) return 'Add a checkout lane first';
    if (s.id === 'manager' && !others()) return 'Hire everyone else first';
    return '';
  }

  // stocking: the emptiest shelf with stock in the back, from the stockroom to the shelf
  function stockJob(a) {
    const sh = shelves.filter(x => !x.lock.by && A.back[A.shelves[x.i].p] > 0 && A.shelves[x.i].n <= SHELF_CAP * 0.6)
      .sort((x, y) => A.shelves[x.i].n - A.shelves[y.i].n)[0];
    if (!sh) return false;
    sh.lock.by = a;
    a.job = { steps: [
      { at: PICK.clone().add(V((Math.random() - 0.5) * 6, 0)), dur: 0.9, run: () => { const s = A.shelves[sh.i]; const n = Math.min(SHELF_CAP - s.n, A.back[s.p] || 0); A.back[s.p] -= n; a.carry = { p: s.p, n }; return n > 0; } },
      { at: sh.stand, dur: 1.4, run: () => { const s = A.shelves[sh.i]; if (s.p === a.carry.p) s.n += a.carry.n; else A.back[a.carry.p] += a.carry.n; a.carry = null; drawShelf(sh); return true; } },
    ], lock: sh.lock };
    return true;
  }
  // kiosks: load the van with a box for the emptiest kiosk
  const kioskTotal = id => Object.values(A.kiosks[id].stock).reduce((x, y) => x + y, 0);
  function kioskJob(a) {
    if (van.state !== 'dock' || van.load || van.claimed) return false;
    const id = KKEYS.filter(id => A.kiosks[id].own && isOpen(id) && kioskTotal(id) < KIOSK_CAP * 0.4 && KIOSKS[id].sells.some(p => isOpen(PRODUCTS[p].by) && A.back[p] > 0))
      .sort((x, y) => kioskTotal(x) - kioskTotal(y))[0];
    if (!id) return false;
    van.claimed = a;
    a.job = { steps: [
      { at: PICK.clone(), dur: 1.2, run: () => {
        const sells = KIOSKS[id].sells.filter(p => isOpen(PRODUCTS[p].by));
        let room = KIOSK_CAP - kioskTotal(id); const items = {};
        for (let pass = 0; pass < 12 && room > 0; pass++) for (const p of sells) { if (room <= 0) break; const n = Math.min(3, room, A.back[p] || 0); if (n > 0) { A.back[p] -= n; items[p] = (items[p] || 0) + n; room -= n; } }
        a.carry = { kiosk: id, items }; return Object.keys(items).length > 0;
      } },
      { at: DOCK_DOOR.clone(), dur: 1.0, run: () => { van.load = { id, items: a.carry.items }; a.carry = null; vanGo(); return true; } },
    ], done: () => { van.claimed = null; } };
    return true;
  }
  function runJob(a, dt) {
    const j = a.job;
    if (!j.cur) { j.cur = j.steps.shift(); if (!j.cur) { endJob(a); return; } walkTo(a, j.cur.at); j.t = 0; }
    if (!walk(a, dt)) return;
    j.t += dt;
    a.mesh.userData.body.rotation.x = Math.sin(j.t * 10) * 0.1;
    if (j.t < j.cur.dur) return;
    a.mesh.userData.body.rotation.x = 0;
    const ok = j.cur.run();
    j.cur = null;
    if (!ok) { if (a.carry?.p) { A.back[a.carry.p] += a.carry.n; } a.carry = null; endJob(a); }
  }
  function endJob(a) { if (a.job?.lock?.by === a) a.job.lock.by = null; a.job?.done?.(); a.job = null; walkTo(a, a.home); }

  // shoppers
  const shoppers = [];
  function spawnShopper() {
    const a = { mesh: person(SHIRTS[Math.floor(Math.random() * SHIRTS.length)], Math.random() < 0.3 ? 0xfef3c7 : null, [0x334155, 0x1e3a8a, 0x78350f, 0x111827][Math.floor(Math.random() * 4)]),
      speed: 2.6 + Math.random() * 0.8, path: [], ph: Math.random() * 6, state: 'in', basket: [], sad: 0, wait: 0, t: 0 };
    // browse two to four shelves, picked at random
    const n = 2 + Math.floor(Math.random() * 3);
    a.stops = [...shelves].sort(() => Math.random() - 0.5).slice(0, n);
    a.mesh.position.copy(ENTRY);
    scene.add(a.mesh);
    shoppers.push(a);
    stats.shoppers++;
    walkTo(a, INSIDE);
  }
  const laneOpen = l => l.i < A.lanes && l.by && l.by.atLane !== false;
  function joinLane(a) {
    const open = lanes.filter(laneOpen);
    if (!open.length) { leave(a); return; }
    const l = open.sort((x, y) => x.q.length - y.q.length)[0];
    l.q.push(a); a.lane = l; a.state = 'queue'; a.wait = 0;
    walkTo(a, V(l.x, PAY_Z - (l.q.length - 1)));
  }
  function leave(a, gaveUp = false) {
    if (a.lane) { a.lane.q.splice(a.lane.q.indexOf(a), 1); a.lane.q.forEach((b, i) => walkTo(b, V(a.lane.x, PAY_Z - i))); a.lane = null; }
    if (gaveUp) { for (const p of a.basket) A.back[p] = (A.back[p] || 0) + 1; a.basket = []; stats.walk++; popup(a.mesh.position, 'Line too long', 'bad'); }
    a.mesh.userData.bag.visible = a.basket.length > 0 && !gaveUp;
    a.state = 'out';
    walkTo(a, ENTRY);
  }
  function nextStop(a) {
    const sh = a.stops.shift();
    if (!sh) {
      if (a.basket.length) joinLane(a);
      else { if (a.sad) stats.left++; leave(a); }
      return;
    }
    a.at = sh; a.state = 'go';
    walkTo(a, V(sh.stand.x + (Math.random() - 0.5) * 1.4, sh.stand.z + 0.2));
  }
  function browse(a) {
    const s = A.shelves[a.at.i];
    if (!s || s.n <= 0) { a.sad++; stats.empty++; return; }
    const odds = 0.6 + (A.staff.merch ? 0.15 : 0) + 0.04 * (A.stars - 3) + (A.up.loyalty ? 0.05 : 0);
    if (Math.random() < odds) {
      const n = Math.min(s.n, PRODUCTS[s.p].price <= 5 && Math.random() < 0.5 ? 2 : 1);
      s.n -= n;
      for (let i = 0; i < n; i++) a.basket.push(s.p);
      a.mesh.userData.bag.visible = true;
      drawShelf(a.at);
    }
  }
  function updShopper(a, dt) {
    // closing time: browsers stop and either pay for what they have or head out
    if (closingNow && (a.state === 'in' || a.state === 'go' || a.state === 'browse')) {
      a.mesh.userData.body.rotation.x = 0;
      if (a.basket.length) joinLane(a); else leave(a);
    }
    const arrived = walk(a, dt);
    if (a.state === 'in') { if (arrived) nextStop(a); }
    else if (a.state === 'go') {
      if (arrived) { a.state = 'browse'; a.t = 1.2 + Math.random() * 1.2; a.mesh.rotation.y = Math.PI; }
    } else if (a.state === 'browse') {
      a.t -= dt;
      a.mesh.userData.body.rotation.x = Math.sin(clockT * 4) * 0.08;
      if (a.t <= 0) { a.mesh.userData.body.rotation.x = 0; browse(a); nextStop(a); }
    } else if (a.state === 'queue') {
      a.wait += dt;
      if (a.wait > PATIENCE * (A.up.loyalty ? 1.2 : 1)) { leave(a, true); return; }
      if (arrived && a.lane.q[0] === a && laneOpen(a.lane)) { a.state = 'pay'; a.t = 0.8 + 0.25 * a.basket.length; a.mesh.rotation.y = Math.PI / 2; }
    } else if (a.state === 'pay') {
      a.t -= dt * (team.manager.length ? 1.15 : 1);
      if (a.t <= 0) checkout(a);
    } else if (a.state === 'out') {
      if (arrived) { scene.remove(a.mesh); shoppers.splice(shoppers.indexOf(a), 1); }
    }
  }
  let bgCash = 0, bgT = 0;
  function earn(n, from) {
    S.cash += n;
    if (!active) bgCash += n;
    game.refresh();
  }
  function checkout(a) {
    let total = a.basket.reduce((s, p) => s + PRODUCTS[p].price, 0) * priceMul();
    for (const p of a.basket) { stats.byProd[p] = (stats.byProd[p] || 0) + 1; stats.items++; }
    if (A.up.wrap && Math.random() < 0.5) { total += 2; stats.wrap += 2; }
    total = Math.round(total);
    stats.sales += total; stats.orders++; stats.waitSum += a.wait; stats.waitN++;
    earn(total);
    popup(a.mesh.position, `+${cash0(total)}`, 'good');
    a.basket = [];
    leave(a);
    a.mesh.userData.bag.visible = true;
  }

  // the manager opens a spare lane when the lines get long
  function managerTick(a, dt) {
    const spare = lanes.find(l => l.i < A.lanes && (!l.by || l.by === a));
    const queued = lanes.reduce((n, l) => n + l.q.length, 0), staffed = lanes.filter(l => l.i < A.lanes && l.by && l.by !== a).length;
    if (a.lane) {
      if (!a.atLane) { if (walk(a, dt)) { a.atLane = true; a.mesh.rotation.y = -Math.PI / 2; } return; }
      if (!a.lane.q.length && queued <= staffed * 2) { a.lane.by = null; a.lane = null; a.atLane = false; walkTo(a, a.home); }
      return;
    }
    if (!a.job && spare && queued > staffed * 3) {
      a.lane = spare; spare.by = a; a.atLane = false;
      walkTo(a, V(spare.x + 1.25, PAY_Z + 0.4));
      return;
    }
    if (a.job) runJob(a, dt);
    else if (!stockJob(a)) walk(a, dt);
  }

  // ---------- kiosks ----------
  const kioskT = {};
  function kioskTick(dt) {
    for (const id of KKEYS) {
      const kk = A.kiosks[id];
      if (!kk.own || !kk.clerk || !isOpen(id)) continue;
      kioskT[id] = (kioskT[id] ?? Math.random() * KIOSKS[id].every) - dt;
      if (kioskT[id] > 0) continue;
      kioskT[id] = KIOSKS[id].every * (0.7 + Math.random() * 0.6) / (A.up.loyalty ? 1.15 : 1);
      const have = Object.keys(kk.stock).filter(p => kk.stock[p] > 0);
      if (!have.length) { stats.kioskEmpty++; continue; }
      const p = have[Math.floor(Math.random() * have.length)];
      kk.stock[p]--;
      const n = Math.round(PRODUCTS[p].price * priceMul());
      stats.kiosk += n; stats.kioskN++; stats.byProd[p] = (stats.byProd[p] || 0) + 1;
      (stats.byKiosk[id] = (stats.byKiosk[id] || 0) + n);
      earn(n);
    }
  }

  // ---------- input ----------
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'shelf') {
      // cycle the shelf to the next product; what's on it goes back to the stockroom
      const U = unlockedP(), s = A.shelves[a.sh.i];
      const next = U[(U.indexOf(s.p) + 1) % U.length];
      returnStock(s); s.p = next; drawShelf(a.sh);
      toast(`Shelf now sells ${PRODUCTS[next].name} (${money(PRODUCTS[next].price)}). Click again to change it.`);
      game.save(); renderPanel();
      return;
    }
    if (a.type === 'lane') { const l = lanes[a.i]; toast(a.i >= A.lanes ? 'A spare counter: add a checkout lane in Upgrades' : !l.by ? 'No cashier on this lane: hire one' : `Lane ${a.i + 1}: ${l.q.length} in line`); return; }
    if (a.type === 'stock') { toast(`Stockroom: ${unlockedP().map(p => `${A.back[p] || 0} ${PRODUCTS[p].name.toLowerCase()}`).join(', ')}`); return; }
    if (a.type === 'van') { toast(van.state === 'dock' ? 'The van is at the dock. It brings orders in and takes boxes out to the kiosks.' : 'The van is out on a run'); return; }
    if (a.type === 'window') { toast(A.up.window ? 'The display window draws shoppers in' : 'An empty window: dress it in Upgrades for 30% more shoppers'); return; }
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) {
    const a = hit?.userData.act;
    ring.visible = !!a;
    if (a) ring.position.set(a.x, 0.05, a.z);
  }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null) return;
    if (!active) return;
    const o = label(text, `pop ${cls}`);
    o.position.set(pos.x, 2.6, pos.z);
    scene.add(o); pops.push({ o, t: 1.3 });
  }
  const toastEl = document.getElementById('gstoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- panel ----------
  const freshStats = () => ({ sales: 0, items: 0, orders: 0, wrap: 0, kiosk: 0, kioskN: 0, kioskEmpty: 0, spent: 0, shoppers: 0, walk: 0, empty: 0, left: 0, fillSum: 0, fillN: 0, waitSum: 0, waitN: 0, byProd: {}, byKiosk: {} });
  let stats = freshStats();
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = cash0(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const onShelves = p => A.shelves.filter(s => s.p === p).reduce((a, s) => a + s.n, 0);
  // every upgrade, with its next price (null once it is bought)
  const upRows = () => [
    ['size', 'More shelves', SHELF_COST[A.size] ?? null, `${SHELF_N[A.size]} shelves${A.size < 2 ? ` &middot; next: ${SHELF_N[A.size + 1]}` : ''}`],
    ['lanes', 'Checkout lane', LANE_COST[A.lanes - 2] ?? null, `${A.lanes} lanes${A.lanes < 4 ? ` &middot; next: ${A.lanes + 1} (and room for another cashier)` : ''}`],
    ...Object.entries(UPS).map(([id, [cost, name, sub]]) => [id, name, A.up[id] ? null : cost, sub]),
  ];
  function renderPanel() {
    if (!$('gsprod')) return;
    const U = unlockedP(), locked = PKEYS.filter(p => !U.includes(p));
    $('gsprod').innerHTML = U.map(p => {
      const P = PRODUCTS[p], c = costOf(p), shelvesN = A.shelves.filter(s => s.p === p).length, inc = onOrder(p);
      const room = BACK_CAP - (A.back[p] || 0) - inc;
      return `<div class="srow"><div class="grow"><b>${P.name}</b><div class="sub">Costs ${money(Math.round(c * 100) / 100)}, sells ${money(P.price)} &middot; stockroom ${A.back[p] || 0}${inc ? ` (+${inc} coming)` : ''} &middot; ${shelvesN ? `${onShelves(p)} on ${shelvesN} shelf${shelvesN > 1 ? 'ves' : ''}` : '<span class="neg">no shelf</span>'}${p === 'lambs' && S.animalfarm?.pens?.sheep?.own ? ' &middot; Animal Farm wool' : ''}</div></div>
        ${room <= 0 ? '<span class="hired">Full</span>' : btn(`data-order="${p}"`, Math.min(ORDER, room) * c, `+${Math.min(ORDER, room)} &middot; ${cash0(Math.min(ORDER, room) * c)}`)}</div>`;
    }).join('') + `<div class="rsub">${A.staff.buyer ? 'Your buyer reorders anything running low, 20% cheaper.' : 'Orders come on the van. A Buyer (Workers) reorders by themselves, 20% cheaper.'} Click a shelf to change what it sells.${markup() > 1 ? ' <b>Goods come from out of town and cost 50% more until you buy the Factory supply deal (Upgrades, needs the Industrial Factory).</b>' : ''}</div>`
      + (locked.length ? `<div class="rsub"><b>Still to unlock:</b> ${locked.map(p => `${PRODUCTS[p].name} (open the ${VENUE_NAME[PRODUCTS[p].by]})`).join(', ')}</div>` : '');
    $('gsprod').querySelectorAll('[data-order]').forEach(b => b.onclick = () => { const n = order(b.dataset.order); if (n) toast(`${n} ${PRODUCTS[b.dataset.order].name.toLowerCase()} ordered: they come on the van`); renderPanel(); });

    $('gskiosk').innerHTML = KKEYS.map(id => {
      const K = KIOSKS[id], kk = A.kiosks[id], host = isOpen(id);
      const sells = K.sells.map(p => isOpen(PRODUCTS[p].by) ? PRODUCTS[p].name : `<s>${PRODUCTS[p].name}</s>`).join(', ');
      if (!kk.own) return `<div class="srow"><div class="grow"><b>${K.name} kiosk</b><div class="sub">Sells ${sells}</div></div>${!host ? `<span class="lockd">Needs the ${K.name.replace(' lobby', '')}</span>` : !crewReady() ? '<span class="lockd">Hire the opening crew first</span>' : btn(`data-kiosk="${id}"`, K.cost, `Build &middot; ${cash0(K.cost)}`)}</div>`;
      const n = kioskTotal(id);
      return `<div class="srow"><div class="grow"><b>${K.name} kiosk</b><div class="sub">${n} / ${KIOSK_CAP} in stock${n === 0 ? ' <span class="neg">empty</span>' : ''} &middot; sold today ${cash0(stats.byKiosk[id] || 0)}${kk.clerk ? ` &middot; clerk ${cash0(CLERK_WAGE)}/day` : ''}</div></div>
        ${kk.clerk ? '<span class="hired">Open</span>' : btn(`data-clerk="${id}"`, CLERK_COST, `Clerk &middot; ${cash0(CLERK_COST)}`)}</div>`;
    }).join('') + `<div class="rsub">Each kiosk sells while its venue's day runs, once it has a clerk. Stockers load the van with boxes for kiosks running low. The takings come to the General Store.</div>`;
    $('gskiosk').querySelectorAll('[data-kiosk]').forEach(b => b.onclick = () => buyKiosk(b.dataset.kiosk));
    $('gskiosk').querySelectorAll('[data-clerk]').forEach(b => b.onclick = () => hireClerk(b.dataset.clerk));

    $('gsstaff').innerHTML = GS_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${cash0(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-ghire="${s.id}"`, price)}</div>`;
    }).join('') + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> hire a cashier and a stocker. The doors open once both are on.</div>` : '');
    $('gsstaff').querySelectorAll('[data-ghire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.ghire); if (m) toast(m); });

    const ups = upRows();
    $('gsups').innerHTML = ups.map(([id, name, price, sub]) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>
      ${price == null ? '<span class="hired">Done</span>' : !crewReady() ? '<span class="lockd">Hire the opening crew first</span>' : btn(`data-gup="${id}"`, price)}</div>`).join('')
      + `<div class="rsub" style="margin-top:8px"><b>Partner deals</b></div>` + dealRows(game, A.deals, GS_DEALS, S.cash);
    $('gsups').querySelectorAll('[data-deal]').forEach(b => b.onclick = () => { const m = buyDeal(game, S, A.deals, GS_DEALS, b.dataset.deal); if (m) { toast(m); renderPanel(); } });
    $('gsups').querySelectorAll('[data-gup]').forEach(b => b.onclick = () => upgrade(b.dataset.gup));
    lastCash = S.cash;
  }
  function buyKiosk(id) {
    const K = KIOSKS[id], kk = A.kiosks[id];
    if (kk.own || !isOpen(id) || S.cash < K.cost || !crewReady()) return;
    S.cash -= K.cost; kk.own = 1;
    toast(`${K.name} kiosk built. Hire it a clerk, and your stockers will send it boxes on the van.`);
    game.refresh(); game.save(); renderPanel();
  }
  function hireClerk(id) {
    const kk = A.kiosks[id];
    if (!kk.own || kk.clerk || S.cash < CLERK_COST) return;
    S.cash -= CLERK_COST; kk.clerk = 1;
    toast(`Clerk hired for the ${KIOSKS[id].name} kiosk`);
    game.refresh(); game.save(); renderPanel();
  }
  function upgrade(id) {
    const price = id === 'size' ? SHELF_COST[A.size] : id === 'lanes' ? LANE_COST[A.lanes - 2] : A.up[id] ? null : UPS[id][0];
    if (price == null || S.cash < price || !crewReady()) return;
    S.cash -= price;
    if (id === 'size') { A.size++; syncShelves(); }
    else if (id === 'lanes') { A.lanes++; buildLanes(); }
    else { A.up[id] = 1; buildExtras(); }
    toast('Upgrade done');
    game.refresh(); game.save(); renderPanel();
  }
  function hire(id) {
    const s = GS_STAFF.find(x => x.id === id);
    const price = s.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++;
    spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return s.id === 'manager' ? 'Manager hired: they open a spare lane when the lines get long' : `${s.name} hired for the General Store`;
  }
  const jobs = () => GS_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const clerks = () => KKEYS.filter(id => A.kiosks[id].clerk).length;
  const wages = () => GS_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0) + clerks() * CLERK_WAGE;
  // end of the city day: the rating moves halfway toward how today went
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    const fill = s.fillN ? s.fillSum / s.fillN : 1, n = Math.max(1, s.shoppers), wait = s.waitN ? s.waitSum / s.waitN : 0;
    const target = 2.3 + fill * 1.4 + Math.min(0.6, unlockedP().length * 0.06) - Math.min(1.2, (s.walk / n) * 4) - Math.min(0.8, (s.empty / n) * 1.2)
      - (wait > 20 ? Math.min(0.6, (wait - 20) * 0.03) : 0) + 0.2 * (A.staff.merch > 0) + 0.15 * (A.staff.manager > 0) + 0.1 * (A.up.loyalty ? 1 : 0) + 0.1 * (A.up.window ? 1 : 0);
    if (s.shoppers) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    stats = freshStats();
    const top = Object.entries(s.byProd).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([p, m]) => `${m} ${PRODUCTS[p].name.toLowerCase()}`).join(', ');
    return { ...s, fill, wait, top, stars: A.stars, starsWas, sales: Math.round(s.sales), kiosk: Math.round(s.kiosk), spent: Math.round(s.spent) };
  }
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('gssum')) return;
    $('gsday').textContent = `Day ${S.day}`;
    const emptyN = A.shelves.filter(s => s.n === 0).length, inLine = lanes.reduce((n, l) => n + l.q.length, 0);
    $('gsstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; stocked shelves, short lines and variety raise it; prices ${Math.round(priceMul() * 100)}%`;
    $('gssum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(' and ')}</b>`
      : `${shoppers.length} shoppers in &middot; ${inLine} in line${emptyN ? ` &middot; <b style="color:var(--coral)">${emptyN} empty shel${emptyN > 1 ? 'ves' : 'f'}</b>` : ''} &middot; today ${cash0(stats.sales + stats.kiosk)}${stats.kiosk ? ` (kiosks ${cash0(stats.kiosk)})` : ''}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); }
  }
  function shelfTag(sh) {
    const s = A.shelves[sh.i], el = sh.tag.element;
    const html = `<div class="sn">${PRODUCTS[s.p]?.short || '—'} ${s.n}</div>` + (s.n === 0 ? `<div class="sc full">${A.back[s.p] > 0 ? 'Empty: restocking' : 'Sold out: order more'}</div>` : '');
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.classList.toggle('want', s.n === 0);
  }

  // ---------- update ----------
  let clockT = 0, active = false, spawnT = 2, buyT = 0, fillT = 0;
  const daytime = () => game.dayRunning?.() ?? true;
  let closingNow = false;
  // the end-of-day sweep: anyone still in the shop leaves, and what they had not paid for goes back to the stockroom
  function closeOut() {
    for (const a of shoppers) {
      for (const p of a.basket) A.back[p] = (A.back[p] || 0) + 1;
      scene.remove(a.mesh);
    }
    shoppers.length = 0;
    for (const l of lanes) l.q.length = 0;
  }
  function spawnEvery() {
    const m = (0.55 + 0.1 * (S.rep || 0) + 0.08 * A.stars) * (A.up.window ? 1.3 : 1) * (A.up.loyalty ? 1.15 : 1)
      * (isOpen('busstation') ? 1.1 : 1) * (isOpen('hotel') ? 1.1 : 1) * (S.city?.festival > 0 ? 1.2 : 1);
    return 1.7 / m;
  }
  // a toast for every souvenir a new venue unlocks
  function checkUnlocks() {
    const fresh = unlockedP().filter(p => !A.seen.includes(p));
    if (!fresh.length) return;
    A.seen.push(...fresh);
    syncShelves();
    const msg = `New at the General Store: ${fresh.map(p => PRODUCTS[p].name).join(', ')}. Order some in the Products tab.`;
    toast(msg); game.flash?.(msg);
    game.save();
  }
  function update(rawDt) {
    clockT += rawDt;
    const open = crewReady(), dt = rawDt;
    if (Math.floor(clockT) !== Math.floor(clockT - rawDt)) checkUnlocks();
    closingNow = game.closing?.() ?? false;
    if (open && daytime() && !closingNow) {
      spawnT -= dt;
      if (spawnT <= 0) { spawnT = spawnEvery() * (0.6 + Math.random() * 0.8); if (shoppers.length < MAX_IN) spawnShopper(); }
      kioskTick(dt);
      fillT -= dt;
      if (fillT <= 0) { fillT = 2; stats.fillSum += A.shelves.filter(s => s.n > 0).length / A.shelves.length; stats.fillN++; }
    }
    // the buyer reorders anything running low
    buyT -= dt;
    if (buyT <= 0) {
      buyT = 3;
      if (A.staff.buyer) for (const p of unlockedP()) {
        const used = A.shelves.some(s => s.p === p) || KKEYS.some(id => A.kiosks[id].own && KIOSKS[id].sells.includes(p));
        if (used && (A.back[p] || 0) + onOrder(p) < 10) order(p, 30 - (A.back[p] || 0) - onOrder(p));
      }
    }
    vanUpdate(dt);
    for (const a of [...shoppers]) updShopper(a, dt);
    for (const l of lanes) if (l.by && l.q.length) { const f = l.q[0]; if (f.state === 'pay') l.by.mesh.userData.body.rotation.y = Math.sin(clockT * 8) * 0.2; }
    for (const a of staffPeople) {
      if (a.id === 'cashier' || a.id === 'buyer' || a.id === 'merch') { walk(a, dt); continue; }
      if (a.id === 'manager') { managerTick(a, dt); }
      else if (a.job) runJob(a, dt);
      else if (!(open && (stockJob(a) || kioskJob(a)))) walk(a, dt);
      a.mesh.userData.load.visible = !!a.carry;
    }
    bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'General Store'); bgCash = 0; }
    if (!active) return;
    shelves.forEach(shelfTag);
    { const tot = Object.values(A.back).reduce((x, y) => x + (y || 0), 0), show = Math.min(backBoxes.length, Math.ceil(tot / 12)); backBoxes.forEach((b, i) => { b.visible = i < show; }); }
    { const html = van.state !== 'dock' ? `<div class="sn">Van out${van.load ? ': kiosk run' : ''}</div>` : A.orders.length ? '<div class="sn">Orders waiting</div>' : ''; vanTag.visible = !!html; if (vanTag.element.dataset.h !== html) { vanTag.element.innerHTML = html; vanTag.element.dataset.h = html; } }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t -= 1 / 60; p.o.position.y += 0.015;
      if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); }
    }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  syncShelves(); buildLanes(); buildExtras();
  function enter() { active = true; shelves.forEach(drawShelf); renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(' and ')}`, bad: true };
    const out = A.shelves.filter(s => s.n === 0 && !(A.back[s.p] > 0) && !onOrder(s.p)).map(s => PRODUCTS[s.p].name);
    if (out.length) return { text: `Sold out of ${[...new Set(out)].slice(0, 2).join(' and ')}: order more${A.staff.buyer ? '' : ' or hire a buyer'}`, bad: true };
    const inLine = lanes.reduce((n, l) => n + l.q.length, 0);
    if (inLine > A.staff.cashier * 4) return { text: 'Long lines at the checkout: another cashier or lane', bad: true };
    if (A.shelves.filter(s => s.n === 0).length >= 3) return { text: 'Shelves are empty: hire another stocker', bad: false };
    return null;
  }
  const test = { shoppers, lanes, shelves, van, stats: () => stats, A };
  return { buys: () => [...upRows().map(r => r[2] == null), ...GS_DEALS.map(d => !!A.deals[d.id]), ...Object.keys(KIOSKS).map(id => !!(A.kiosks[id]?.own && A.kiosks[id]?.clerk))], peek: () => stats, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, order, closeOut, busy: () => shoppers.length, unlockedP, _t: test, zoom: 1.9, fit: [36, 26], center: V(-0.5, -0.5) };
}
