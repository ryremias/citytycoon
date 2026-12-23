import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';
import { MEATS } from './warehouse.js';

// The Animal Farm: part of the Farm, bought from the gate at the end of the Farm's lane.
// Pens of hens, cows, sheep, pigs, a fish pond and beef cattle. Keepers fill the troughs from the feed shed, collectors carry
// eggs, milk, wool and truffles to the cooler where city buyers pay for them, a vet treats sick animals.
export const AF_COST = 8000;
export const ANIMALS = {
  chickens: { name: 'Chickens', one: 'hen', many: 'hens', prod: 'eggs', every: 15, price: 3, cost: 0 },
  cows:     { name: 'Cows', one: 'cow', many: 'cows', prod: 'milk', every: 26, price: 12, cost: 2500, parlor: true },
  sheep:    { name: 'Sheep', one: 'sheep', many: 'sheep', prod: 'wool', every: 40, price: 16, cost: 4000, parlor: true },
  pigs:     { name: 'Pigs', one: 'pig', many: 'pigs', prod: 'truffles', every: 36, price: 24, cost: 6500 },
  // fish for the feed mill: ground up with soybeans into fish feed for the Aquarium (sold at the cooler when there's no miller)
  pond:     { name: 'Fish pond', one: 'fish', many: 'fish', prod: 'fish', every: 20, price: 5, cost: 3000, double: true },
  // beef for the Steakhouse: the butcher cuts each steer's worth into prime cuts (sold at the cooler when there's no butcher)
  // turkeys, with the Food Warehouse: raised for meat only, the butcher cuts them into turkey breasts for the Trattoria
  turkeys:  { name: 'Turkeys', one: 'turkey', many: 'turkeys', prod: 'turkey breasts', every: 26, price: 0, cost: 4500, meatOnly: true, needWh: true },
  cattle:   { name: 'Beef cattle', one: 'steer', many: 'cattle', prod: 'beef', every: 30, price: 18, cost: 5000 },
};
const KEYS = Object.keys(ANIMALS);
// pen centres: two on each side of the middle lane
const PEN_AT = { chickens: [-12.1, -6.4], cows: [-4.0, -6.4], sheep: [-12.1, 6.4], pigs: [-4.0, 6.4], pond: [2.4, -7.2], cattle: [-20.1, -6.4], turkeys: [-29.1, -6.4] };
const ZF = 12.4; // the north and south fences (the yard was 21.6 deep before v0.25)
// with the Food Warehouse the butcher also cuts meat for the restaurants: pen → kind (see MEATS in warehouse.js)
const MEAT_OF = { chickens: 'wings', pigs: 'chops', turkeys: 'turkey' };
const MEAT_EVERY = { chickens: 40, pigs: 45 }, MEAT_CAP = 12; // seconds an animal takes to make one meat unit (turkeys: their own `every`)
const X_W2 = -33.1; // the west fence once the yard grows for the turkeys and the petting zoo
const PET_COST = 35000, PET_PRICE = 7;
// horse training (with the Stadium): a riding ring and stable west of the yard; riders pay for a lesson, and trained horses put on Horse shows at the Stadium
const RING_COST = 60000, MORE_HORSES_COST = 30000, LESSON_PRICE = 30, SHOW_PAY = 4000, H_W = 17; // H_W: how far the horse paddock runs west
const DIMS = { pond: [1.9, 2.5] }; // half width / depth of the smaller pond
const HW = 3.1, HD = 3.3;                         // half width / depth of a pen
const PEN_SIZE = [3, 5, 8], PEN_COST = [3500, 9000]; // animals per pen
const FEED_CAP = [40, 120], SILO_COST = 3000;
const PARLOR_COST = 5000, SHADE_COST = 2500;
const TROUGH = 24, FULL_FOR = 24;                 // a meal keeps an animal fed this many seconds
const READY_BASE = 16, STORE_COST = 30000, CARRY = 12, FEED_PRICE = 1, CORN_FEED = 2;
const CHOW_CAP = 40, MILL = new THREE.Vector3(2.4, 0, 6.2), MILL_STAND = new THREE.Vector3(2.4, 0, 1.2);
// the butcher shop, in the west end of the yard: each steer's worth of beef makes CUTS_PER prime cuts for the Steakhouse
const CUTS_CAP = 60, CUTS_PER = 3, BUTCHER = new THREE.Vector3(-20.1, 0, 7.2), BUTCHER_STAND = new THREE.Vector3(-20.1, 0, 1.2);
const X_W = -25.1; // the yard's west fence
const SICK_EVERY = 700, HEAL_ALONE = 90;          // seconds: odds of falling sick, getting better on its own
export const AF_STAFF = [
  { id: 'keeper', name: 'Animal keeper', role: 'Carries feed from the shed and fills the troughs. A third comes with the Zoo', cost: [400, 900, 1800, 3500], wage: 25, kind: 'job' },
  { id: 'collector', name: 'Collector', role: 'Gathers eggs, milk, wool and truffles and takes them to the cooler, where they are sold', cost: [400, 900, 1600, 3200], wage: 25, kind: 'job' },
  { id: 'vet', name: 'Vet', role: 'Treats sick animals right away (alone they take 90 seconds to get better, and make nothing)', cost: [2500, 6000], wage: 60, kind: 'job' },
  { id: 'miller', name: 'Feed miller', role: 'Grinds pond fish with soybeans (or wheat) from the Farm into fish feed. A Farm trucker hired at the Aquarium takes it there at a big discount', cost: [3000], wage: 35, kind: 'job', extra: true },
  { id: 'butcher', name: 'Butcher', role: 'Cuts the beef cattle\'s beef into prime cuts for the Steakhouse. With the Food Warehouse, also chicken wings, turkey breasts and pork chops for the restaurants', cost: [3500, 3500], wage: 40, kind: 'job', extra: true },
  { id: 'petting', name: 'Petting zoo attendant', role: 'Sells tickets and looks after the petting zoo. Visitors pay $7', cost: [800], wage: 30, kind: 'job', extra: true },
  { id: 'trainer', name: 'Horse trainer', role: `Gives riding lessons ($${LESSON_PRICE} a ride) and trains the horses for Horse shows at the Stadium`, cost: [6000], wage: 70, kind: 'job', extra: true },
  { id: 'manager', name: 'Manager', role: 'Fills in on feeding and collecting when the team is stretched', cost: [5000], wage: 90, kind: 'boss' },
];
const GATE = ['keeper', 'collector'];
const SHED = new THREE.Vector3(9, 0, -6), COOLER = new THREE.Vector3(9, 0, 5.6);
const V = (x, z) => new THREE.Vector3(x, 0, z);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

const AF_NIGHT_COST = 200000; // Night shift, once the University is open
export function createAnimalFarm(game) {
  const S = game.state;
  S.animalfarm = { open: true, staff: {}, pens: {}, size: 0, feed: 30, up: {}, ...(S.animalfarm || {}) };
  const A = S.animalfarm;
  A.stars ??= 2.5;
  for (const id of AF_STAFF) A.staff[id.id] ??= 0;
  for (const id of KEYS) A.pens[id] = { own: id === 'chickens', trough: TROUGH, ready: 0, ...(A.pens[id] || {}) };
  const penSize = () => PEN_SIZE[A.size];
  const feedCap = () => FEED_CAP[A.up.silo ? 1 : 0];
  const priceMul = () => (0.8 + 0.08 * A.stars) * (A.up.shade ? 1.1 : 1);
  const crewReady = () => GATE.every(id => A.staff[id] > 0);
  const crewLeft = () => GATE.filter(id => !A.staff[id]).map(id => AF_STAFF.find(s => s.id === id).name.toLowerCase());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe8f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fbf6a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(14, 24, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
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

  // ---------- the yard ----------
  const extras = new THREE.Group(); world.add(extras); // the silo and shade trees, once bought
  (function buildYard() {
    const W = 15 - X_W + 0.2, CX = (15 + X_W - 0.2) / 2;
    k.S.box(world, W, 0.6, ZF * 2 + 0.4, C.grass, CX, -0.6, 0, { edges: false }).castShadow = false;
    k.S.box(world, W + 0.2, 0.4, ZF * 2 + 0.6, 0x6b4a2b, CX, -1.0, 0);
    const post = (x, z) => k.box(world, 0.2, 1.0, 0.2, C.paper, x, 0, z);
    for (let x = 14.6; x >= X_W; x -= 1.95) { post(x, -ZF); post(x, ZF); }
    for (let z = -ZF + 1.55; z <= ZF - 1.55; z += 1.95) { if (Math.abs(z) > 1.6) post(14.8, z); } // the west fence is built by buildAnnex
    for (const z of [-ZF, ZF]) k.S.box(world, W - 0.6, 0.12, 0.1, C.paper, CX, 0.7, z, { edges: false });
    for (const s of [-1, 1]) k.S.box(world, 0.1, 0.12, ZF - 1.7, C.paper, 14.8, 0.7, s * (ZF + 1.7) / 2, { edges: false });
    // the lane between the pens, out through the gate to the Farm
    k.S.box(world, 14.5 - X_W, 0.04, 3.2, 0xc8a26b, (14.5 + X_W) / 2 + 0.5, 0, 0, { edges: false }).castShadow = false;
    k.S.box(world, 3.2, 0.04, 16, 0xc8a26b, 6.6, 0, 0, { edges: false }).castShadow = false;
    // the gate back to the Farm
    for (const z of [-1.7, 1.7]) k.S.box(world, 0.3, 3.0, 0.3, C.wood, 14.8, 0, z);
    k.S.box(world, 0.3, 0.3, 3.7, C.wood, 14.8, 3.0, 0);
    k.sign(world, 'TO THE FARM', 2.8, 0.5, 15.0, 3.6, 0, { bg: '#fffdf7', fg: '#2a9459' }).rotation.y = Math.PI / 2;
    // feed shed
    const shed = new THREE.Group();
    k.S.box(shed, 3.6, 2.4, 3.0, C.woodLight, 0, 0, 0);
    k.S.prism(shed, 4.0, 1.2, 3.4, C.roofRed, 0, 2.4, 0);
    k.S.box(shed, 0.1, 1.8, 1.4, C.wood, -1.82, 0, 0);
    for (const [x, z] of [[-2.6, 0.9], [-2.6, -0.9]]) k.S.box(shed, 0.8, 0.6, 0.8, C.tan, x, 0, z);
    shed.position.set(SHED.x + 1.6, 0, SHED.z);
    world.add(shed);
    k.sign(world, 'FEED', 1.6, 0.45, SHED.x + 1.6, 1.7, SHED.z + 1.56, { bg: '#f2c94c', fg: '#2f3b4a' });
    // the cooler, where buyers collect
    const cool = new THREE.Group();
    k.S.box(cool, 3.0, 2.2, 2.4, C.paper, 0, 0, 0);
    k.S.box(cool, 3.2, 0.2, 2.6, C.blue, 0, 2.2, 0);
    k.S.box(cool, 0.1, 1.6, 1.0, C.glass, -1.52, 0.2, 0, { edges: false });
    k.S.box(cool, 1.2, 0.8, 1.2, C.woodLight, -2.4, 0, 0.6);
    cool.position.set(COOLER.x + 1.6, 0, COOLER.z);
    world.add(cool);
    k.sign(world, 'COOLER', 1.9, 0.45, COOLER.x + 1.6, 1.5, COOLER.z + 1.26, { bg: '#2f80ed', fg: '#ffffff' });
    for (const [x, z, s] of [[13.2, 9.2, 1.1], [13.4, -9.4, 1.0]]) k.S.tree(world, x, z, s);
    // the feed mill: fish and soybeans in, fish feed for the Aquarium out
    const mill = new THREE.Group();
    k.S.box(mill, 3.4, 2.6, 3.0, 0xd6d3d1, 0, 0, 0);
    k.S.prism(mill, 3.8, 1.0, 3.4, 0x78716c, 0, 2.6, 0);
    k.S.cyl(mill, 0.5, 0.7, 2.2, C.steel, 1.2, 2.6, 0.6, 10);
    k.S.box(mill, 1.2, 1.6, 0.1, C.wood, 0, 0, -1.52);
    for (let i = 0; i < 3; i++) k.S.box(mill, 0.5, 0.4, 0.5, 0xd9c27a, -1.0 + i * 0.6, 0, -2.0);
    mill.position.copy(MILL);
    world.add(mill);
    k.sign(world, 'FEED MILL', 2.2, 0.45, MILL.x, 1.9, MILL.z + 1.56, { bg: '#78716c', fg: '#ffffff' });
    addHit(3.8, 3.6, 3.4, MILL.x, 1.8, MILL.z, { type: 'mill', x: MILL.x, z: MILL.z });
    // the butcher shop: white tiles, a striped awning, a cold room at the back
    const bs = new THREE.Group();
    k.S.box(bs, 3.8, 2.6, 3.2, 0xf5f5f4, 0, 0, 0);
    k.S.prism(bs, 4.2, 1.0, 3.6, 0x7f1d1d, 0, 2.6, 0);
    for (let i = 0; i < 6; i++) k.S.box(bs, 0.64, 0.08, 0.9, i % 2 ? 0xffffff : 0xb91c1c, -1.6 + i * 0.64, 2.1, -2.0, { edges: false });
    k.S.box(bs, 1.3, 1.8, 0.1, 0x9fd8f5, 0.9, 0.2, -1.62, { edges: false });
    k.S.box(bs, 1.0, 1.9, 0.1, C.wood, -0.9, 0, -1.62);
    k.S.box(bs, 1.6, 0.9, 0.7, C.steel, 0.9, 0, -2.2);
    for (let i = 0; i < 3; i++) k.S.box(bs, 0.34, 0.12, 0.26, 0xb91c1c, 0.4 + i * 0.5, 0.92, -2.2, { edges: false });
    bs.position.copy(BUTCHER);
    world.add(bs);
    k.sign(world, 'BUTCHER', 2.0, 0.45, BUTCHER.x, 1.95, BUTCHER.z + 1.66, { bg: '#7f1d1d', fg: '#ffffff' });
    addHit(4.2, 3.6, 3.6, BUTCHER.x, 1.8, BUTCHER.z, { type: 'butcher', x: BUTCHER.x, z: BUTCHER.z });
    addHit(4.4, 3.6, 3.6, SHED.x + 1.4, 1.8, SHED.z, { type: 'shed', x: SHED.x, z: SHED.z });
    addHit(4.0, 3.2, 3.0, COOLER.x + 1.4, 1.6, COOLER.z, { type: 'cooler', x: COOLER.x, z: COOLER.z });
    addHit(1.4, 3.6, 4.2, 14.4, 1.8, 0, { type: 'gate', x: 13.4, z: 0 });
  })();
  function buildExtras() {
    extras.clear();
    if (A.up.silo) { k.S.cyl(extras, 1.1, 1.1, 5, C.steel, 13, 0, -7.4, 14); k.S.dome(extras, 1.1, 0xc9ced6, 13, 5, -7.4, 14); }
    if (A.up.shade) for (const id of KEYS) { if (DIMS[id] || !A.pens[id]?.own || (ANIMALS[id].needWh && !annexOn())) continue; /* only in pens that are built */ const [x, z] = PEN_AT[id]; k.S.tree(extras, x - HW + 0.7, z + Math.sign(z) * (HD - 0.7), 0.9); }
    if (A.up.parlor) {
      const p = new THREE.Group();
      k.S.box(p, 3.4, 2.0, 2.6, C.paper, 0, 0, 0);
      k.S.prism(p, 3.8, 0.9, 3.0, C.redDark, 0, 2.0, 0);
      p.position.set(-4.0, 0, -11.1);
      extras.add(p);
    }
  }

  // ---------- pens and animals ----------
  function animalMesh(id) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const legs = (w, d, h, c) => { for (const [x, z] of [[-w, -d], [w, -d], [-w, d], [w, d]]) k.S.box(body, 0.12, h, 0.12, c, x, 0, z, { edges: false }); };
    if (id === 'pond') {
      const f = k.box(body, 0.16, 0.12, 0.42, Math.random() < 0.5 ? C.orange : 0xcbd5e1, 0, 0.12, 0, { edges: false }); f.castShadow = false;
      k.S.box(body, 0.04, 0.16, 0.14, C.orange, 0, 0.1, -0.26, { edges: false });
    } else if (id === 'chickens') {
      k.S.box(body, 0.42, 0.38, 0.52, C.white, 0, 0.22, 0);
      k.S.ball(body, 0.17, C.white, 0, 0.72, 0.24);
      k.S.box(body, 0.06, 0.12, 0.14, C.red, 0, 0.86, 0.24, { edges: false });
      k.S.box(body, 0.08, 0.06, 0.1, C.orange, 0, 0.7, 0.42, { edges: false });
      for (const x of [-0.1, 0.1]) k.S.box(body, 0.05, 0.22, 0.05, C.orange, x, 0, 0, { edges: false });
    } else if (id === 'cows') {
      legs(0.38, 0.5, 0.6, C.white);
      k.S.box(body, 0.95, 0.7, 1.4, C.white, 0, 0.6, 0);
      for (const [x, y, z] of [[0.48, 0.8, 0.2], [-0.48, 0.95, -0.3], [0.2, 1.31, -0.35]]) k.S.box(body, x ? 0.04 : 0.4, 0.3, 0.4, C.ink, x, y, z, { edges: false });
      k.S.box(body, 0.5, 0.5, 0.5, C.ink, 0, 0.95, 0.85);
      k.S.box(body, 0.42, 0.22, 0.12, C.pink, 0, 0.92, 1.12, { edges: false });
    } else if (id === 'cattle') {
      legs(0.4, 0.52, 0.62, 0x3b2312);
      k.S.box(body, 1.0, 0.75, 1.45, 0x7c4a1e, 0, 0.62, 0);
      k.S.box(body, 0.52, 0.5, 0.5, 0x5a3416, 0, 0.98, 0.88);
      k.S.box(body, 0.44, 0.2, 0.12, 0xd6a77a, 0, 0.92, 1.15, { edges: false });
      for (const x of [-0.34, 0.34]) k.S.box(body, 0.22, 0.07, 0.07, 0xf5f0e1, x, 1.3, 0.84, { edges: false });
    } else if (id === 'turkeys') {
      // a brown body, a fanned tail and a red wattle
      for (const x of [-0.12, 0.12]) k.S.box(body, 0.06, 0.32, 0.06, C.orange, x, 0, 0, { edges: false });
      k.S.box(body, 0.56, 0.5, 0.66, 0x7c4a1e, 0, 0.3, 0);
      const tail = k.box(body, 0.9, 0.7, 0.08, 0x5a3416, 0, 0.5, -0.38); tail.rotation.x = -0.25;
      for (const [x, c] of [[-0.3, 0xb45309], [0, 0xd97706], [0.3, 0xb45309]]) k.S.box(body, 0.22, 0.14, 0.09, c, x, 1.05, -0.47, { edges: false });
      k.S.ball(body, 0.15, 0x9ca3af, 0, 0.92, 0.32);
      k.S.box(body, 0.07, 0.16, 0.07, C.red, 0, 0.72, 0.44, { edges: false });
    } else if (id === 'sheep') {
      legs(0.25, 0.3, 0.45, C.ink);
      const w = k.ball(body, 0.5, 0xf4efe2, 0, 0.8, 0); w.scale.set(1, 0.9, 1.25);
      k.S.box(body, 0.3, 0.34, 0.34, C.ink, 0, 0.9, 0.62);
    } else {
      legs(0.25, 0.35, 0.3, 0xe6a1b5);
      k.S.box(body, 0.66, 0.55, 1.0, 0xf1a7bd, 0, 0.3, 0);
      k.S.cyl(body, 0.13, 0.13, 0.12, 0xe28aa6, 0, 0.5, 0.56, 8).rotation.x = Math.PI / 2;
      for (const x of [-0.18, 0.18]) k.S.box(body, 0.12, 0.14, 0.06, 0xe28aa6, x, 0.85, 0.42, { edges: false });
    }
    g.userData.body = body;
    const cross = label('&#10010;', 'afsick'); cross.position.set(0, id === 'chickens' || id === 'pond' || id === 'turkeys' ? 1.3 : 2.0, 0); cross.visible = false; g.add(cross);
    g.userData.cross = cross;
    return g;
  }
  const millTag = label('', 'sb'); millTag.position.set(MILL.x, 4.4, MILL.z); scene.add(millTag);
  const butcherTag = label('', 'sb'); butcherTag.position.set(BUTCHER.x, 4.4, BUTCHER.z); scene.add(butcherTag);
  const pens = KEYS.map(id => {
    const [x, z] = PEN_AT[id], side = Math.sign(z); // side: -1 back row, +1 front row; the trough faces the lane
    const [hw, hd] = DIMS[id] || [HW, HD], tx = DIMS[id] ? 0 : 1.4;
    const p = { id, x, z, side, hw, hd, s: A.pens[id], root: new THREE.Group(), animals: [], feedLock: { by: null }, collLock: { by: null }, vetLock: { by: null }, meatLock: { by: null } };
    p.trough = V(x + tx, z - side * (hd - 0.5));
    p.stand = V(x + tx, -side * 1.2);
    p.root.position.set(x, 0, z);
    world.add(p.root);
    p.tag = label('', 'sb'); p.tag.position.set(0, 2.8, 0); p.root.add(p.tag);
    addHit(hw * 2, 2, hd * 2, x, 1, z, { type: 'pen', p, x, z });
    return p;
  });
  function buildPen(p) {
    p.root.visible = !ANIMALS[p.id].needWh || annexOn();
    [...p.root.children].forEach(c => { if (c !== p.tag) p.root.remove(c); });
    const own = p.s.own;
    if (p.id === 'pond') {
      // a stone-rimmed pond with a feeder on the lane side
      for (const [w, d, x, z] of [[p.hw * 2 + 0.3, 0.3, 0, -p.hd], [p.hw * 2 + 0.3, 0.3, 0, p.hd], [0.3, p.hd * 2, -p.hw, 0], [0.3, p.hd * 2, p.hw, 0]]) k.S.box(p.root, w, 0.35, d, own ? 0x9ca3af : 0xc9ced6, x, 0, z);
      k.S.box(p.root, p.hw * 2 - 0.2, 0.08, p.hd * 2 - 0.2, own ? 0x4fa3c7 : 0xa7c9d9, 0, 0.12, 0, { edges: false }).castShadow = false;
      if (own) { k.S.box(p.root, 1.2, 0.5, 0.4, C.wood, 0, 0, -p.side * (p.hd - 0.4)); p.feedMesh = k.box(p.root, 1.0, 0.06, 0.3, C.tan, 0, 0.46, -p.side * (p.hd - 0.4), { edges: false }); }
      else { p.feedMesh = null; k.sign(p.root, `FISH POND · ${money(ANIMALS.pond.cost)}`, 3.2, 0.5, 0, 1.0, p.hd + 0.2, { bg: '#fffdf7', fg: '#6b7280' }); }
      return;
    }
    const ground = own ? (p.id === 'pigs' ? 0x8a6a4a : p.id === 'chickens' ? 0xd8c08a : 0x9ccc65) : 0xb8d99a;
    k.S.box(p.root, HW * 2 - 0.2, 0.06, HD * 2 - 0.2, ground, 0, 0, 0, { edges: false }).castShadow = false;
    const fc = own ? C.wood : 0xbfae98;
    const rail = (w, d, x, z) => { k.S.box(p.root, w, 0.1, d, fc, x, 0.5, z, { edges: false }); k.S.box(p.root, w, 0.1, d, fc, x, 0.9, z, { edges: false }); };
    for (const [x, z] of [[-HW, -HD], [HW, -HD], [-HW, HD], [HW, HD], [0, -HD], [0, HD], [-HW, 0], [HW, 0]]) k.S.box(p.root, 0.16, 1.1, 0.16, fc, x, 0, z);
    rail(HW * 2, 0.08, 0, -HD); rail(HW * 2, 0.08, 0, HD); rail(0.08, HD * 2, -HW, 0); rail(0.08, HD * 2, HW, 0);
    if (own) {
      // trough on the lane side, and a little house for the hens
      k.S.box(p.root, 1.8, 0.4, 0.5, C.wood, 1.4, 0, -p.side * (HD - 0.5));
      p.feedMesh = k.box(p.root, 1.6, 0.06, 0.38, C.tan, 1.4, 0.36, -p.side * (HD - 0.5), { edges: false });
      if (p.id === 'chickens') { k.S.box(p.root, 1.6, 1.0, 1.2, C.roofRed, -1.8, 0, p.side * 2); k.S.prism(p.root, 1.8, 0.6, 1.4, C.redDark, -1.8, 1.0, p.side * 2); }
      if (p.id === 'pigs') { const m = k.cyl(p.root, 1.0, 1.0, 0.04, 0x6b4a2b, -1.5, 0.02, p.side * 1.6, 14, { edges: false }); m.castShadow = false; }
    } else {
      p.feedMesh = null;
      k.sign(p.root, `${ANIMALS[p.id].name.toUpperCase()} · ${money(ANIMALS[p.id].cost)}`, 3.2, 0.5, 0, 1.4, HD + 0.06, { bg: '#fffdf7', fg: '#6b7280' }); // faces the camera
    }
  }
  function syncAnimals(p) {
    const want = p.s.own ? penSize() * (ANIMALS[p.id].double ? 2 : 1) : 0;
    while (p.animals.length < want) {
      const mesh = animalMesh(p.id);
      const an = { mesh, full: FULL_FOR * Math.random(), prog: Math.random() * ANIMALS[p.id].every, sick: 0, tx: 0, tz: 0, wait: Math.random() * 2 };
      mesh.position.set(p.x + (Math.random() - 0.5) * p.hw * 1.4, 0, p.z + (Math.random() - 0.5) * p.hd * 1.4);
      mesh.rotation.y = Math.random() * 6;
      an.tx = mesh.position.x; an.tz = mesh.position.z;
      scene.add(mesh); p.animals.push(an);
    }
    while (p.animals.length > want) scene.remove(p.animals.pop().mesh);
  }
  const owned = () => pens.filter(p => p.s.own);
  const annexOn = () => !!game.isUnlocked?.('warehouse');

  // ---------- people ----------
  function person(shirt, hat) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, 0x3f5d3a, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, 0x3f5d3a, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.ball(body, 0.31, 0xe0ac69, 0, 1.92, 0);
    k.S.cyl(body, 0.62, 0.62, 0.05, hat, 0, 2.12, 0, 14);
    k.S.cyl(body, 0.26, 0.3, 0.3, hat, 0, 2.15, 0, 10);
    const load = new THREE.Group(); body.add(load); load.visible = false;
    k.S.box(load, 0.5, 0.36, 0.4, C.woodLight, 0, 1.1, 0.36);
    bakeStatic(body, [load]);
    g.userData.body = body; g.userData.load = load;
    return g;
  }
  const actors = [];
  function makeActor(mesh, home, speed, name, role) {
    const a = { mesh, home, speed, queue: [], cur: null, t: 0, name, role, carry: 0 };
    mesh.position.copy(home);
    scene.add(mesh);
    actors.push(a);
    return a;
  }
  const team = { keeper: [], collector: [], vet: [], miller: [], butcher: [], petting: [], trainer: [], manager: [] };
  const LOOK = { keeper: [0x16a34a, C.gold], collector: [C.blue, C.paper], vet: [C.white, 0x0f766e], miller: [0xd6d3d1, 0x78716c], butcher: [0xffffff, 0x7f1d1d], petting: [0xf472b6, C.gold], trainer: [0x92400e, 0x1f2937], manager: [C.paper, 0x6b3f1f] };
  function spawnStaff(id) {
    const n = team[id].length;
    const home = { keeper: V(5, -1.0 - n * 0.9), collector: V(5, 1.0 + n * 0.9), vet: V(1.5, 0), miller: V(2.4, 1.0), butcher: V(-20.1 - n * 1.2, 1.0), petting: V(-27.0, 11.9), trainer: V((annexOn() ? X_W2 : X_W) - H_W / 2 + 1.5 + (n ? 1 : 0), -3.6), manager: V(3, 0) }[id];
    const a = makeActor(person(...LOOK[id]), home, id === 'manager' ? 4.2 : 3.6, AF_STAFF.find(s => s.id === id).name, id);
    if (id === 'manager') { const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); a.mesh.add(tag); }
    team[id].push(a);
  }
  // saves where the Animal Farm was a permit: it was already running, so its opening crew comes free, once
  if (!A.crewGift) { if (A.gift) for (const id of GATE) if (!A.staff[id]) A.staff[id] = 1; A.crewGift = 1; }
  for (const s of AF_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  // the Night shift adds one more keeper, collector and vet (the last of each)
  const NIGHT_EXTRA = { keeper: 3, collector: 3, vet: 1 };
  const staffMax = id => { const n = AF_STAFF.find(s => s.id === id).cost.length; return NIGHT_EXTRA[id] != null && !A.night ? NIGHT_EXTRA[id] : n; };
  const others = () => AF_STAFF.every(s => s.id === 'manager' || s.extra || A.staff[s.id] >= staffMax(s.id) || (s.id === 'keeper' && A.staff.keeper >= 2 && !game.isUnlocked?.('zoo')));
  function lockReason(s) {
    if (!crewReady() && !GATE.includes(s.id)) return 'Hire the opening crew first';
    if (s.id === 'miller' && !A.pens.pond.own) return 'Needs the Fish pond';
    if (s.id === 'miller' && !game.isUnlocked?.('aquarium')) return 'Needs the Aquarium';
    if (s.id === 'butcher' && A.staff.butcher >= 1 && !annexOn()) return 'Needs the Food Warehouse';
    if (s.id === 'butcher' && !annexOn() && !A.pens.cattle.own) return 'Needs the Beef cattle';
    if (s.id === 'butcher' && !annexOn() && !game.isUnlocked?.('luxury')) return 'Needs the Steakhouse';
    if (s.id === 'petting' && !A.petting) return 'Build the petting zoo first';
    if (s.id === 'trainer' && !horsesOn()) return 'Needs the Stadium';
    if (s.id === 'trainer' && !A.horses) return 'Build the riding ring first';
    if (s.id === 'keeper' && A.staff.keeper >= 2 && !game.isUnlocked?.('zoo')) return 'Needs the Zoo';
    if (A.staff[s.id] >= NIGHT_EXTRA[s.id] && !A.night) return 'Needs the Night shift';
    if (s.id === 'manager' && !others()) return 'Hire everyone else first';
    return '';
  }

  function step(obj, target, dist) {
    const dx = target.x - obj.position.x, dz = target.z - obj.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.04) return true;
    const m = Math.min(dist, d);
    obj.position.x += (dx / d) * m; obj.position.z += (dz / d) * m;
    obj.rotation.y = Math.atan2(dx, dz);
    return m >= d;
  }
  // people walk along the lane: out of a pen's gate, along z = 0, then up to where they're going
  function route(a, target) {
    const p = a.mesh.position;
    const onLane = Math.abs(p.z) < 1.6, sameCol = Math.abs(p.x - target.x) < 0.3;
    if (sameCol || (onLane && Math.abs(target.z) < 1.6)) return target;
    if (!onLane && Math.abs(p.x - target.x) > 0.3) return V(p.x, 0);
    return V(target.x, 0);
  }
  let clockT = 0;
  function updActor(a, dt) {
    if (!a.cur && a.queue.length) {
      a.cur = a.queue.shift(); a.t = 0;
      if (!a.cur.ok()) { release(a); a.cur = null; return; }
    }
    const target = a.cur ? a.cur.at : a.home;
    const arrived = step(a.mesh, route(a, target), a.speed * dt) && a.mesh.position.distanceTo(target) < 0.05;
    a.mesh.userData.body.position.y = !arrived ? Math.abs(Math.sin(clockT * 11)) * 0.07 : 0;
    a.mesh.userData.load.visible = a.carry > 0;
    if (!a.cur || !arrived) return;
    a.t += dt;
    a.mesh.userData.body.rotation.x = Math.sin(a.t * 10) * 0.12;
    if (a.t >= a.cur.dur) {
      a.mesh.userData.body.rotation.x = 0;
      if (a.cur.ok()) a.cur.run();
      release(a);
      a.cur = null;
    }
  }
  // a job's lock stays with the worker until the last step of that job is done
  function release(a) { const l = a.cur?.lock; if (l?.by === a && !a.queue.some(q => q.lock === l)) l.by = null; }
  const busy = a => a.cur || a.queue.length;
  function claim(a, lock, acts) { if (lock.by && lock.by !== a) return false; lock.by = a; a.queue.push(...acts.map(x => ({ ...x, lock }))); return true; }

  // Feeding: fetch feed from the shed, tip it in the trough.
  function feedJob(a) {
    const p = owned().filter(p => !p.feedLock.by && p.s.trough < TROUGH * 0.5).sort((x, y) => x.s.trough - y.s.trough)[0];
    if (!p || A.feed < 1) return false;
    return claim(a, p.feedLock, [
      { at: SHED.clone(), dur: 0.8, ok: () => A.feed >= 1, run: () => { const n = Math.min(Math.floor(A.feed), TROUGH - p.s.trough); A.feed -= n; a.carry = n; } },
      { at: p.stand, dur: 1.0, ok: () => a.carry > 0, run: () => { p.s.trough = Math.min(TROUGH, p.s.trough + a.carry); a.carry = 0; } },
    ]);
  }
  // Collecting: gather from a pen, carry it to the cooler, where it's sold.
  function collectJob(a, min = 3) {
    const p = owned().filter(p => !p.collLock.by && p.s.ready >= min && !(p.id === 'pond' && millerWants()) && !(p.id === 'cattle' && butcherWants())).sort((x, y) => y.s.ready * ANIMALS[y.id].price - x.s.ready * ANIMALS[x.id].price)[0];
    if (!p) return false;
    let what = p.id;
    return claim(a, p.collLock, [
      { at: p.stand, dur: 1.1, ok: () => p.s.ready > 0, run: () => { a.carry = Math.min(CARRY, p.s.ready); p.s.ready -= a.carry; what = p.id; stats.collected += a.carry; } },
      { at: COOLER.clone(), dur: 0.8, ok: () => a.carry > 0, run: () => { sellLoad(what, a.carry); a.carry = 0; } },
    ]);
  }
  function vetJob(a) {
    const p = owned().find(p => !p.vetLock.by && p.animals.some(x => x.sick > 0));
    if (!p) return false;
    return claim(a, p.vetLock, [{ at: p.stand, dur: 1.6, ok: () => p.animals.some(x => x.sick > 0), run: () => {
      const an = p.animals.find(x => x.sick > 0); if (an) an.sick = 0;
      stats.treated++; popup(V(p.x, p.z), `The vet treated a ${ANIMALS[p.id].one}`, 'good');
    } }]);
  }
  // The feed miller: fish from the pond and soybeans (or wheat) from the Farm's barn, ground into fish feed for the Aquarium
  A.chow ??= 0;
  const pond = pens.find(p => p.id === 'pond');
  const grain = () => (S.farm?.barn?.soybeans || 0) + (S.farm?.barn?.wheat || 0);
  const millerWants = () => team.miller.length > 0 && A.chow < CHOW_CAP && grain() > 0;
  function takeGrain(n) { const b = S.farm.barn; let got = 0; for (const c of ['soybeans', 'wheat']) { const m = Math.min(n - got, b[c] || 0); b[c] -= m; got += m; } return got; }
  function millJob(a) {
    if (!pond.s.own || !millerWants() || pond.s.ready < 1 || pond.collLock.by) return false;
    return claim(a, pond.collLock, [
      { at: pond.stand, dur: 1.0, ok: () => pond.s.ready > 0, run: () => { a.carry = Math.min(5, pond.s.ready, grain(), Math.floor(CHOW_CAP - A.chow)); pond.s.ready -= a.carry; stats.collected += a.carry; } },
      { at: MILL_STAND.clone(), dur: 2.4, ok: () => a.carry > 0, run: () => {
        const g = takeGrain(a.carry); A.chow = Math.min(CHOW_CAP, A.chow + g); pond.s.ready = Math.min(READY_CAP(), pond.s.ready + a.carry - g); // fish without grain go back
        stats.chow += g; a.carry = 0; popup(MILL, `+${g} buckets of fish feed (${Math.floor(A.chow)}/${CHOW_CAP})`, 'good');
      } },
    ]);
  }
  // The butcher: beef from the cattle pen, cut into prime cuts for the Steakhouse's Farm trucker
  A.cuts ??= 0;
  const cattle = pens.find(p => p.id === 'cattle');
  const butcherWants = () => team.butcher.length > 0 && A.cuts <= CUTS_CAP - CUTS_PER;
  function butcherJob(a) {
    if (!cattle.s.own || !butcherWants() || cattle.s.ready < 1 || cattle.collLock.by) return false;
    return claim(a, cattle.collLock, [
      { at: cattle.stand, dur: 1.0, ok: () => cattle.s.ready > 0, run: () => { a.carry = Math.min(4, cattle.s.ready, Math.floor((CUTS_CAP - A.cuts) / CUTS_PER)); cattle.s.ready -= a.carry; stats.collected += a.carry; } },
      { at: BUTCHER_STAND.clone(), dur: 2.4, ok: () => a.carry > 0, run: () => {
        const n = a.carry * CUTS_PER; A.cuts = Math.min(CUTS_CAP, A.cuts + n); stats.cuts += n; a.carry = 0;
        popup(BUTCHER, `+${n} prime cuts (${Math.floor(A.cuts)}/${CUTS_CAP})`, 'good');
      } },
    ]);
  }
  const cutsLeft = () => Math.floor(A.cuts);
  // the Steakhouse's Farm trucker collects: the Steakhouse books the cost, the Animal Farm the takings (no cash changes hands)
  function takeCuts(n, price) { const m = Math.min(n, cutsLeft()); if (m <= 0) return 0; A.cuts -= m; stats.sold += m * price; stats.cutsSold += m; if (active) popup(BUTCHER, `Farm trucker took ${m} prime cuts for the Steakhouse`, 'good'); return m; }
  const chowLeft = () => Math.floor(A.chow);
  // the Aquarium's Farm trucker collects: the Aquarium books the cost, the Animal Farm the takings (no cash changes hands)
  function takeChow(n, price) { const m = Math.min(n, chowLeft()); if (m <= 0) return 0; A.chow -= m; stats.sold += m * price; stats.chowSold += m; if (active) popup(MILL, `Farm trucker took ${m} buckets for the Aquarium`, 'good'); return m; }
  let sellBag = 0;
  function sellLoad(id, n) {
    const cash = n * ANIMALS[id].price * priceMul();
    sellBag += cash; stats.sold += cash;
    stats.byProd[id] = (stats.byProd[id] || 0) + n;
    const got = Math.floor(sellBag); sellBag -= got;
    S.cash += got;
    popup(COOLER, `${n} ${ANIMALS[id].prod} sold +${money(got)}`, 'good');
    if (!active) game.income?.(got, 'Animal Farm');
    game.refresh();
  }
  // the feed shed refills itself: corn from the Farm's barn first (each crate makes 2 feed), then bought feed
  function restock() {
    if (A.feed >= feedCap() / 3) return;
    let need = Math.floor(feedCap() - A.feed), corn = 0;
    const barn = S.farm?.barn;
    for (const c of ['corn', 'wheat']) if (barn?.[c] && need > 0) { const n = Math.min(barn[c], Math.ceil(need / CORN_FEED)); barn[c] -= n; need -= n * CORN_FEED; corn += n; stats.corn += n; }
    let bought = 0;
    if (need > 0) { bought = Math.min(need, Math.floor(Math.max(0, S.cash - 20) / FEED_PRICE)); S.cash -= bought * FEED_PRICE; stats.spent += bought * FEED_PRICE; }
    A.feed = Math.min(feedCap(), A.feed + corn * CORN_FEED + bought);
    if (corn || bought) popup(SHED, `Feed delivered${corn ? `: ${corn} crates of corn and wheat from the Farm` : ''}${bought ? `${corn ? ' +' : ':'} ${bought} bought ${money(bought * FEED_PRICE)}` : ''}`, 'good');
    game.refresh();
  }

  // ---------- the west end: the turkey pen and the petting zoo (with the Food Warehouse) ----------
  const annex = new THREE.Group(); world.add(annex);
  const PET = V(-29.1, 6.4), PET_GATE = V(-29.1, 11.0), PET_ROAD = V(-29.1, 16.1);
  function buildAnnex() {
    annex.clear();
    const post = (x, z) => k.box(annex, 0.2, 1.0, 0.2, C.paper, x, 0, z);
    const on = annexOn(), xw = on ? X_W2 : X_W;
    for (let z = -ZF + 1.55; z <= ZF - 1.55; z += 1.95) post(xw, z);
    k.S.box(annex, 0.1, 0.12, ZF * 2, C.paper, xw, 0.7, 0, { edges: false });
    if (on) {
      const W = X_W - X_W2, CX = (X_W + X_W2) / 2;
      k.S.box(annex, W, 0.6, ZF * 2 + 0.4, C.grass, CX, -0.6, 0, { edges: false }).castShadow = false;
      k.S.box(annex, W + 0.2, 0.4, ZF * 2 + 0.6, 0x6b4a2b, CX, -1.0, 0);
      for (let x = X_W - 1.95; x >= X_W2; x -= 1.95) { post(x, -ZF); if (Math.abs(x - PET_GATE.x) > 1.4) post(x, ZF); }
      k.S.box(annex, W, 0.12, 0.1, C.paper, CX, 0.7, -ZF, { edges: false });
      for (const [a, b] of [[X_W2, PET_GATE.x - 1.3], [PET_GATE.x + 1.3, X_W]]) k.S.box(annex, b - a, 0.12, 0.1, C.paper, (a + b) / 2, 0.7, ZF, { edges: false });
      k.S.box(annex, W + 0.4, 0.04, 3.2, 0xc8a26b, CX, 0, 0, { edges: false }).castShadow = false; // the lane runs on
      k.S.box(annex, 2.4, 0.04, 6, 0xc8a26b, PET_GATE.x, 0, ZF + 2.0, { edges: false }).castShadow = false; // path in from the road
      if (A.petting) {
        // the petting zoo: a low white fence, a gate and a ticket stand, hay and a water trough
        const hw = 3.0, hd = 3.1;
        for (const [w, d, x, z] of [[hw * 2, 0.1, 0, -hd], [0.1, hd * 2, -hw, 0], [0.1, hd * 2, hw, 0], [hw - 0.9, 0.1, -(hw + 0.9) / 2, hd], [hw - 0.9, 0.1, (hw + 0.9) / 2, hd]])
          k.S.box(annex, w, 0.7, d, 0xffffff, PET.x + x, 0, PET.z + z);
        k.S.box(annex, hw * 2 - 0.2, 0.05, hd * 2 - 0.2, 0xb6e388, PET.x, 0, PET.z, { edges: false }).castShadow = false;
        k.S.box(annex, 1.4, 1.0, 0.8, C.woodLight, PET.x + 2.2, 0, PET.z + hd + 0.9);
        k.sign(annex, `PETTING ZOO ${money(PET_PRICE)}`, 3.2, 0.5, PET.x, 2.0, PET.z + hd + 0.2, { bg: '#f472b6', fg: '#ffffff' });
        k.S.cyl(annex, 0.5, 0.5, 0.8, C.tan, PET.x - 2.1, 0, PET.z - 2.2, 10).rotation.z = Math.PI / 2;
        k.S.box(annex, 1.4, 0.4, 0.5, C.wood, PET.x + 1.8, 0, PET.z - 2.4);
      }
    }
    pets.forEach(m => { m.mesh.visible = on && !!A.petting; });
  }
  // the petting zoo's animals: lambs, a goat or two and some hens
  const pets = [];
  for (let i = 0; i < 7; i++) {
    const mesh = animalMesh(i < 4 ? 'sheep' : i < 5 ? 'pigs' : 'chickens');
    if (i < 5) mesh.scale.setScalar(0.7);
    mesh.userData.cross.visible = false;
    mesh.position.set(PET.x + (Math.random() - 0.5) * 4, 0, PET.z + (Math.random() - 0.5) * 4);
    scene.add(mesh); pets.push({ mesh, tx: mesh.position.x, tz: mesh.position.z, wait: Math.random() * 2 });
  }
  const PET_SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899];
  const petz = { visitors: [], spawnT: 2, bag: 0, bagT: 10 };
  function visitor() {
    const g = new THREE.Group(), kid = Math.random() < 0.5;
    k.S.box(g, 0.2, 0.7, 0.24, 0x334155, -0.13, 0, 0); k.S.box(g, 0.2, 0.7, 0.24, 0x334155, 0.13, 0, 0);
    k.S.box(g, 0.58, 0.74, 0.34, PET_SHIRTS[Math.floor(Math.random() * PET_SHIRTS.length)], 0, 0.7, 0);
    k.S.ball(g, 0.28, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.72, 0);
    if (kid) g.scale.setScalar(0.65);
    g.position.set(PET_ROAD.x + (Math.random() - 0.5) * 2, 0, PET_ROAD.z);
    scene.add(g);
    return { mesh: g, path: [PET_GATE.clone(), V(PET.x + (Math.random() - 0.5) * 4.2, PET.z + (Math.random() - 0.5) * 4)], stay: 6 + Math.random() * 4, state: 'in' };
  }
  function walkV(v, dt) {
    if (!v.path.length) return true;
    const t = v.path[0], m = v.mesh, dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz), st = 2.6 * dt;
    if (d <= st) { m.position.set(t.x, 0, t.z); v.path.shift(); } else { m.position.x += dx / d * st; m.position.z += dz / d * st; m.rotation.y = Math.atan2(dx, dz); }
    return !v.path.length;
  }
  // the end-of-day sweep: the petting zoo empties out
  function closeOut() { for (const v of petz.visitors) scene.remove(v.mesh); petz.visitors.length = 0; clearRiders(); }
  function petTick(dt) {
    if (!A.petting || !annexOn()) return;
    const on = A.staff.petting > 0 && dt > 0 && game.dayInfo?.()?.doors; // no new visitors after last call
    if (on) {
      petz.spawnT -= dt;
      if (petz.spawnT <= 0) {
        const m = (0.6 + 0.08 * (S.rep || 0) + 0.06 * A.stars) * (game.isUnlocked?.('zoo') ? 1.15 : 1) * (game.isUnlocked?.('hotel') ? 1.05 : 1) * (S.city?.festival > 0 ? 1.2 : 1);
        petz.spawnT = (1.35 / m) * (0.6 + Math.random() * 0.8);
        if (petz.visitors.length < 26) {
          const v = visitor(); petz.visitors.push(v);
          // they pay at the ticket stand on the way in
          S.cash += PET_PRICE; stats.petting += PET_PRICE; stats.petters++; petz.bag += PET_PRICE; game.refresh();
        }
      }
    }
    for (const v of [...petz.visitors]) {
      const done = walkV(v, dt || 0.016 * (on ? 1 : 3));
      if (v.state === 'in' && done) { v.stay -= dt || 0.05; if (Math.random() < 0.02) v.path = [V(PET.x + (Math.random() - 0.5) * 4.2, PET.z + (Math.random() - 0.5) * 4)]; if (v.stay <= 0 || !on) { v.state = 'out'; v.path = [PET_GATE.clone(), V(PET_ROAD.x + (Math.random() - 0.5) * 2, PET_ROAD.z)]; } }
      else if (v.state === 'out' && done) { scene.remove(v.mesh); petz.visitors.splice(petz.visitors.indexOf(v), 1); }
    }
    petz.bagT -= dt;
    if (petz.bagT <= 0) { petz.bagT = 10; if (petz.bag) { if (active) popup(PET_GATE, `Petting zoo +${money(petz.bag)}`, 'good'); else game.income?.(petz.bag, 'Animal Farm'); } petz.bag = 0; }
    if (active) for (const a of pets) {
      a.wait -= 1 / 60;
      if (a.wait > 0) continue;
      const m = a.mesh, dx = a.tx - m.position.x, dz = a.tz - m.position.z, d = Math.hypot(dx, dz);
      if (d < 0.1) { a.wait = 1 + Math.random() * 3; a.tx = PET.x + (Math.random() - 0.5) * 4.4; a.tz = PET.z + (Math.random() - 0.5) * 4.4; continue; }
      m.position.x += dx / d * 0.02; m.position.z += dz / d * 0.02; m.rotation.y = Math.atan2(dx, dz);
    }
  }
  // the butcher's other work with the Food Warehouse: chickens become wings, turkeys breasts, pigs chops, sent on to the warehouse
  function meatJob(a) {
    const wh = game.warehouse?.();
    if (!annexOn() || !wh?.crewReady?.()) return false;
    const p = owned().filter(p => MEAT_OF[p.id] && (p.s.meat || 0) >= 2 && !p.meatLock.by).sort((x, y) => y.s.meat - x.s.meat)[0];
    if (!p) return false;
    return claim(a, p.meatLock, [
      { at: p.stand, dur: 1.0, ok: () => p.s.meat > 0, run: () => { a.carry = Math.min(4, Math.floor(p.s.meat)); p.s.meat -= a.carry; } },
      { at: BUTCHER_STAND.clone(), dur: 2.0, ok: () => a.carry > 0, run: () => {
        const kind = MEAT_OF[p.id], n = wh.storeMeat(kind, a.carry * 2); a.carry = 0;
        stats.meat += n; stats.byMeat[kind] = (stats.byMeat[kind] || 0) + n;
        if (n) popup(BUTCHER, `+${n} ${MEATS[kind].name.toLowerCase()} to the Food Warehouse`, 'good');
      } },
    ]);
  }

  // ---------- input ----------
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'gate') { game.goVenue('farm'); return; }
    if (a.type === 'shed') { toast(`Feed shed: ${Math.floor(A.feed)} / ${feedCap()}. It restocks itself, with the Farm's corn first.`); return; }
    if (a.type === 'mill') { toast(!A.staff.miller ? 'The feed mill needs a Feed miller (Workers): pond fish + soybeans make fish feed for the Aquarium' : `Fish feed: ${chowLeft()} / ${CHOW_CAP} buckets. The Aquarium's Farm trucker collects it`); return; }
    if (a.type === 'butcher') { toast(!A.staff.butcher ? 'The butcher shop needs a Butcher (Workers): beef cattle become prime cuts for the Steakhouse' : `Prime cuts: ${cutsLeft()} / ${CUTS_CAP}. The Steakhouse's Farm trucker collects them`); return; }
    if (a.type === 'horses') { toast(!A.staff.trainer ? 'The riding ring needs a Horse trainer (Workers)' : `Riding lessons today: ${stats.riders} riders, ${money(stats.riding)}${stats.shows ? ` · Horse show at the Stadium: ${money(stats.showPay)}` : ''}. Book Horse shows at the Stadium.`); return; }
    if (a.type === 'cooler') { toast(`Sold today: ${money(stats.sold)}. Collectors bring products here and buyers pay on the spot.`); return; }
    const p = a.p, an = ANIMALS[p.id];
    if (!p.s.own) { toast(`${an.name}: buy them in the Pens tab for ${money(an.cost)}`); return; }
    const sick = p.animals.filter(x => x.sick > 0).length, hungry = p.animals.filter(x => x.full <= 0).length;
    toast(`${an.name}: ${p.animals.length} ${an.many}, ${p.s.ready} ${an.prod} waiting, trough ${p.s.trough}/${TROUGH}${hungry ? `, ${hungry} hungry` : ''}${sick ? `, ${sick} sick` : ''}`);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.15, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) {
    const a = hit?.userData.act;
    ring.visible = !!a;
    if (a) ring.position.set(a.x, 0.3, a.z);
  }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null) return;
    if (!active) return;
    const o = label(text, `pop ${cls}`);
    o.position.set(pos.x, 2.6, pos.z);
    scene.add(o); pops.push({ o, t: 1.3 });
  }
  const toastEl = document.getElementById('aftoast');
  let toastT = 0;
  function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.4; }


  // ---------- horse training (with the Stadium): a riding ring and stable at the far west end ----------
  const horsesOn = () => !!game.isUnlocked?.('stadium');
  const westEdge = () => (annexOn() ? X_W2 : X_W);
  const paddock = new THREE.Group(); world.add(paddock);
  let RING = V(0, 0), RIDE_GATE = V(0, 0), H_GATE = V(0, 0), H_ROAD = V(0, 0);
  const RX = 5.6, RZ = 4.6; // the ring's half width and depth
  const horses = [], riders = { waiting: [], all: [], spawnT: 3, bag: 0, bagT: 10 };
  function horseMesh(coat) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    for (const [x, z] of [[-0.24, -0.55], [0.24, -0.55], [-0.24, 0.55], [0.24, 0.55]]) k.S.box(body, 0.13, 0.85, 0.13, 0x3b2312, x, 0, z, { edges: false });
    k.S.box(body, 0.62, 0.62, 1.5, coat, 0, 0.82, 0);
    const neck = k.box(body, 0.3, 0.8, 0.34, coat, 0, 1.2, 0.72); neck.rotation.x = 0.55;
    k.S.box(body, 0.3, 0.32, 0.62, coat, 0, 1.72, 1.02);
    k.S.box(body, 0.1, 0.62, 0.4, 0x1f140b, 0, 1.4, 0.55, { edges: false }); // mane
    const tail = k.box(body, 0.12, 0.6, 0.12, 0x1f140b, 0, 0.75, -0.82, { edges: false }); tail.rotation.x = -0.5;
    k.S.box(body, 0.66, 0.08, 0.6, 0x7f1d1d, 0, 1.44, -0.05, { edges: false }); // saddle
    g.userData.body = body;
    return g;
  }
  function buildPaddock() {
    paddock.clear();
    for (const h of horses) scene.remove(h.mesh);
    horses.length = 0;
    if (!horsesOn() || !A.horses) { if (!horsesOn()) return; }
    const xe = westEdge(), xw = xe - H_W, CX = (xe + xw) / 2;
    RING = V(CX + 1.5, -3.6); RIDE_GATE = V(RING.x, RING.z + RZ + 0.7); H_GATE = V(CX - 4.5, ZF); H_ROAD = V(CX - 4.5, ZF + 3.7);
    k.S.box(paddock, H_W, 0.6, ZF * 2 + 0.4, C.grass, CX, -0.6, 0, { edges: false }).castShadow = false;
    k.S.box(paddock, H_W + 0.2, 0.4, ZF * 2 + 0.6, 0x6b4a2b, CX, -1.0, 0);
    const post = (x, z) => k.box(paddock, 0.2, 1.0, 0.2, C.paper, x, 0, z);
    for (let x = xe - 1.95; x >= xw; x -= 1.95) { post(x, -ZF); if (Math.abs(x - H_GATE.x) > 1.4) post(x, ZF); }
    for (let z = -ZF + 1.55; z <= ZF - 1.55; z += 1.95) post(xw, z);
    k.S.box(paddock, 0.1, 0.12, ZF * 2, C.paper, xw, 0.7, 0, { edges: false });
    k.S.box(paddock, H_W, 0.12, 0.1, C.paper, CX, 0.7, -ZF, { edges: false });
    for (const [a, b] of [[xw, H_GATE.x - 1.3], [H_GATE.x + 1.3, xe]]) k.S.box(paddock, b - a, 0.12, 0.1, C.paper, (a + b) / 2, 0.7, ZF, { edges: false });
    k.S.box(paddock, H_W + 0.4, 0.04, 3.2, 0xc8a26b, CX, 0, 0.6, { edges: false }).castShadow = false; // the lane runs on into the paddock
    k.S.box(paddock, 2.4, 0.04, 6, 0xc8a26b, H_GATE.x, 0, ZF + 2.0, { edges: false }).castShadow = false;
    if (!A.horses) {
      k.sign(paddock, `HORSE RING · ${money(RING_COST)}`, 3.6, 0.5, RING.x, 1.2, RING.z, { bg: '#fffdf7', fg: '#6b7280' });
      return;
    }
    // the ring: a sand oval inside a white rail, with jumps for training
    const sand = k.S.cyl(paddock, 1, 1, 0.05, 0xe7c995, RING.x, 0.01, RING.z, 28); sand.scale.set(RX + 0.9, 1, RZ + 0.9); sand.castShadow = false;
    const inner = k.S.cyl(paddock, 1, 1, 0.06, C.grass, RING.x, 0.02, RING.z, 24); inner.scale.set(RX - 1.4, 1, RZ - 1.4); inner.castShadow = false;
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, x = RING.x + Math.cos(a) * (RX + 0.9), z = RING.z + Math.sin(a) * (RZ + 0.9);
      if (Math.hypot(x - RIDE_GATE.x, z - RIDE_GATE.z) < 1.0) continue;
      k.box(paddock, 0.14, 0.9, 0.14, 0xffffff, x, 0, z);
    }
    for (const [dx, dz, ry] of [[-2.2, 0, 0], [2.2, 0, 0]]) { const j = new THREE.Group(); for (const x of [-0.7, 0.7]) k.S.box(j, 0.12, 0.8, 0.12, C.paper, x, 0, 0); k.S.box(j, 1.5, 0.1, 0.1, 0xef4444, 0, 0.55, 0, { edges: false }); j.position.set(RING.x + dx, 0, RING.z + dz); j.rotation.y = ry + Math.PI / 2; paddock.add(j); }
    // the stable: a long red barn with stall doors
    const st = new THREE.Group();
    k.S.box(st, 8.4, 2.6, 3.0, 0x9f2d20, 0, 0, 0);
    k.S.prism(st, 8.8, 1.2, 3.4, 0x4b5563, 0, 2.6, 0);
    for (let i = 0; i < 4; i++) { k.S.box(st, 1.4, 1.6, 0.1, 0xfffdf7, -3.1 + i * 2.07, 0, 1.52, { edges: false }); k.S.box(st, 1.2, 0.08, 0.12, 0xfffdf7, -3.1 + i * 2.07, 0.8, 1.56, { edges: false }); }
    st.position.set(CX - 1.5, 0, 7.8); paddock.add(st);
    k.sign(paddock, 'STABLES', 2.2, 0.45, CX - 1.5, 2.1, 9.36, { bg: '#7f1d1d', fg: '#ffffff' });
    k.sign(paddock, `RIDING LESSONS ${money(LESSON_PRICE)}`, 3.6, 0.5, RIDE_GATE.x + 2.6, 1.6, RIDE_GATE.z + 0.4, { bg: '#92400e', fg: '#ffffff' });
    k.S.cyl(paddock, 0.5, 0.5, 0.8, C.tan, xw + 1.6, 0, 9.6, 10).rotation.z = Math.PI / 2;
    k.S.box(paddock, 1.6, 0.5, 0.6, C.wood, xw + 1.6, 0, -10.6);
    addHit(RX * 2 + 2, 2.4, RZ * 2 + 2, RING.x, 1, RING.z, { type: 'horses', x: RING.x, z: RING.z });
    const coats = [0x8b5a2b, 0x3b2312, 0xd6c6a8, 0x5c3a1e, 0x1f1f1f];
    const n = 4 + (A.up.moreHorses ? 2 : 0);
    for (let i = 0; i < n; i++) { const mesh = horseMesh(coats[i % coats.length]); scene.add(mesh); horses.push({ mesh, ang: i / n * Math.PI * 2, rider: null, lap: 0 }); }
  }
  function riderMesh() {
    const g = new THREE.Group(), kid = Math.random() < 0.4;
    k.S.box(g, 0.2, 0.7, 0.24, 0x334155, -0.13, 0, 0); k.S.box(g, 0.2, 0.7, 0.24, 0x334155, 0.13, 0, 0);
    k.S.box(g, 0.58, 0.74, 0.34, PET_SHIRTS[Math.floor(Math.random() * PET_SHIRTS.length)], 0, 0.7, 0);
    k.S.ball(g, 0.28, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.72, 0);
    k.S.box(g, 0.5, 0.2, 0.5, 0x111827, 0, 1.92, 0, { edges: false }); // riding helmet
    if (kid) g.scale.setScalar(0.7);
    g.position.set(H_ROAD.x + (Math.random() - 0.5) * 2, 0, H_ROAD.z);
    scene.add(g);
    return g;
  }
  const ringAt = a => V(RING.x + Math.cos(a) * RX, RING.z + Math.sin(a) * RZ);
  const GATE_ANG = Math.PI / 2; // the ride gate is at the ring's south side
  function horseTick(dt) {
    if (!A.horses || !horsesOn() || !horses.length) return;
    const open = A.staff.trainer > 0 && dt > 0 && game.dayInfo?.()?.doors;
    if (open) {
      riders.spawnT -= dt;
      if (riders.spawnT <= 0) {
        const m = (0.55 + 0.07 * (S.rep || 0) + 0.05 * A.stars) * (S.city?.festival > 0 ? 1.2 : 1) * (horses.length > 4 ? 1.4 : 1);
        riders.spawnT = (2.8 / m) * (0.6 + Math.random() * 0.8);
        if (riders.waiting.length < 8) {
          const v = { mesh: riderMesh(), path: [H_GATE.clone(), V(RIDE_GATE.x - 0.8 * riders.waiting.length, RIDE_GATE.z + 0.4)], state: 'in' };
          riders.waiting.push(v); riders.all.push(v);
          S.cash += LESSON_PRICE; stats.riding += LESSON_PRICE; stats.riders++; riders.bag += LESSON_PRICE; game.refresh();
        }
      }
    }
    const step = (dt || 0.016) * 0.42; // about 15 seconds a lap
    for (const h of horses) {
      const before = h.ang;
      h.ang += step * (h.rider ? 1 : 0.7);
      const p = ringAt(h.ang), q = ringAt(h.ang + 0.05);
      h.mesh.position.set(p.x, 0, p.z); h.mesh.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
      h.mesh.userData.body.position.y = Math.abs(Math.sin(h.ang * 18)) * (h.rider ? 0.12 : 0.05);
      // passing the gate: drop a rider off after a lap and a half, or pick the next one up
      const passed = Math.floor((before - GATE_ANG) / (Math.PI * 2)) !== Math.floor((h.ang - GATE_ANG) / (Math.PI * 2));
      if (h.rider) h.lap += step;
      if (!passed) continue;
      if (h.rider && (h.lap >= Math.PI * 2 || !open)) {
        const v = h.rider; h.rider = null; scene.attach(v.mesh); v.mesh.position.set(RIDE_GATE.x + 0.6, 0, RIDE_GATE.z + 0.3); v.mesh.rotation.set(0, 0, 0);
        v.state = 'out'; v.path = [H_GATE.clone(), V(H_ROAD.x + (Math.random() - 0.5) * 2, H_ROAD.z)];
      }
      if (!h.rider && riders.waiting.length && A.staff.trainer > 0) {
        const v = riders.waiting.find(w => !w.path.length);
        if (v) { riders.waiting.splice(riders.waiting.indexOf(v), 1); h.rider = v; h.lap = 0; v.state = 'ride'; h.mesh.attach(v.mesh); v.mesh.position.set(0, 1.0, -0.1); v.mesh.rotation.set(0, 0, 0); riders.waiting.forEach((w, i) => { if (!w.path.length) w.path = [V(RIDE_GATE.x - 0.8 * i, RIDE_GATE.z + 0.4)]; }); }
      }
    }
    for (const v of [...riders.all]) {
      if (v.state === 'ride') continue;
      const done = walkV(v, dt || 0.016 * 3);
      if (v.state === 'in' && !open && done) { riders.waiting.splice(riders.waiting.indexOf(v), 1); v.state = 'out'; v.path = [H_GATE.clone(), V(H_ROAD.x, H_ROAD.z)]; }
      else if (v.state === 'out' && done) { scene.remove(v.mesh); riders.all.splice(riders.all.indexOf(v), 1); }
    }
    riders.bagT -= dt;
    if (riders.bagT <= 0) { riders.bagT = 10; if (riders.bag && !active) game.income?.(riders.bag, 'Animal Farm'); riders.bag = 0; }
  }
  function clearRiders() {
    for (const h of horses) if (h.rider) { h.mesh.remove(h.rider.mesh); h.rider = null; }
    for (const v of riders.all) scene.remove(v.mesh);
    riders.all.length = 0; riders.waiting.length = 0;
  }
  // the Stadium books a Horse show: the trained horses perform and the farm is paid an appearance fee
  const horseShowReady = () => !!(A.horses && horsesOn() && A.staff.trainer > 0);
  function horseShow() {
    if (!horseShowReady()) return 0;
    S.cash += SHOW_PAY; stats.showPay += SHOW_PAY; stats.shows++; game.income?.(SHOW_PAY, 'Animal Farm'); game.refresh();
    return SHOW_PAY;
  }

  // ---------- panel ----------
  const freshStats = () => ({ cuts: 0, cutsSold: 0, chow: 0, chowSold: 0, sold: 0, spent: 0, collected: 0, wasted: 0, hungryT: 0, fedT: 0, sickT: 0, sick: 0, treated: 0, corn: 0, byProd: {}, toWh: 0, meat: 0, byMeat: {}, petting: 0, petters: 0, riding: 0, riders: 0, shows: 0, showPay: 0 });
  let stats = freshStats();
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const perDay = id => Math.round(150 * (game.warehouse?.()?.growBoost?.() || 1) / (ANIMALS[id].every * (A.up.parlor && ANIMALS[id].parlor ? 0.65 : 1)) * penSize() * (ANIMALS[id].double ? 2 : 1) * ANIMALS[id].price * priceMul());
  // every upgrade, with its next price (null once it is bought)
  function READY_CAP() { return READY_BASE * (A.up?.store ? 2 : 1); } // Larger pens hold twice as much
  const upRows = () => [
    ['size', 'Bigger pens', PEN_COST[A.size] ?? null, `${penSize()} animals a pen${A.size < 2 ? ` &middot; next: ${PEN_SIZE[A.size + 1]}` : ''}`],
    ['silo', 'Feed silo', A.up.silo ? null : SILO_COST, `The shed holds ${feedCap()} feed${A.up.silo ? '' : ` &middot; next: ${FEED_CAP[1]}`}`],
    ['parlor', 'Milking and shearing barn', A.up.parlor ? null : PARLOR_COST, 'Cows and sheep make milk and wool a third faster'],
    ['shade', 'Shade trees', A.up.shade ? null : SHADE_COST, 'Happier animals: fall sick less often, products sell for 10% more'],
    ['store', 'Larger pens', A.up.store ? null : STORE_COST, `Every pen holds ${READY_BASE * 2} products instead of ${READY_BASE} before any go to waste, so the collectors can keep up`],
    ...(horsesOn() ? [['horses', 'Riding ring and stable', A.horses ? null : RING_COST, `Riding lessons at ${money(LESSON_PRICE)} a ride, and Horse shows you can book at the Stadium (${money(SHOW_PAY)} to the farm each show). Needs a Horse trainer`],
      ['moreHorses', 'Two more horses', A.up.moreHorses ? null : MORE_HORSES_COST, 'Six horses in the ring: more riders a day', !A.horses && 'Build the riding ring first']] : []),
    ['night', 'Night shift', A.night ? null : AF_NIGHT_COST, 'Keepers, collectors, the miller and the butchers keep working after 8 pm, right up to the end of the day', !game.isUnlocked?.('university') && 'Needs the University'],
    ...(annexOn() ? [['petting', 'Petting zoo', A.petting ? null : PET_COST, `Families pay ${money(PET_PRICE)} to pet the lambs, goats and hens. Needs a Petting zoo attendant`, !game.isUnlocked?.('zoo') && 'Needs the Zoo']] : []),
  ];
  function renderPanel() {
    if (!$('afpens')) return;
    $('afpens').innerHTML = pens.filter(p => !ANIMALS[p.id].needWh || annexOn()).map(p => {
      const an = ANIMALS[p.id];
      const sub = an.meatOnly ? `${p.s.own ? `${p.animals.length} ${an.many} &middot; ${Math.floor(p.s.meat || 0)} ready for the butcher` : `${penSize()} ${an.many}`} &middot; raised for meat: the butcher cuts turkey breasts for the Trattoria, through the Food Warehouse`
        : p.s.own ? `${p.animals.length} ${an.many} &middot; ${p.id === 'cattle' && team.butcher.length && !p.s.ready ? 'beef goes straight to the butcher' : `${p.s.ready} ${an.prod} waiting`} &middot; trough ${p.s.trough}/${TROUGH} &middot; about ${money(perDay(p.id))}/day`
        : `${an.prod[0].toUpperCase() + an.prod.slice(1)}, ${money(an.price)} each &middot; ${penSize() * (an.double ? 2 : 1)} ${an.many} would make about ${money(perDay(p.id))}/day`;
      const right = p.s.own ? '<span class="hired">Yours</span>' : !crewReady() ? '<span class="lockd">Hire the opening crew first</span>' : btn(`data-pen="${p.id}"`, an.cost);
      return `<div class="srow"><div class="grow"><b>${an.name}</b><div class="sub">${sub}</div></div>${right}</div>`;
    }).join('') + `<div class="rsub">Fed animals make ${KEYS.map(id => ANIMALS[id].prod).join(', ')}. A hungry or sick animal makes nothing, and a pen holds ${READY_CAP()} products before the rest go to waste.</div>`;
    $('afpens').querySelectorAll('[data-pen]').forEach(b => b.onclick = () => buyPen(b.dataset.pen));

    $('affeed').innerHTML = `<div class="rrow"><span class="grow">Feed in the shed</span><b>${Math.floor(A.feed)} / ${feedCap()}</b></div>
      <div class="meter"><div style="width:${(A.feed / feedCap()) * 100}%"></div></div>
      <div class="rsub">Restocks itself when it runs low: corn and wheat from the Farm's barn first (${S.farm?.barn?.corn || 0} corn, ${S.farm?.barn?.wheat || 0} wheat there now, each crate makes ${CORN_FEED} feed), then feed at ${money(FEED_PRICE)} a scoop.</div>
      <div class="rrow"><span class="grow">Fish feed at the mill</span><b>${chowLeft()} / ${CHOW_CAP}</b></div>
      <div class="rsub">${!A.pens.pond.own ? 'Buy the Fish pond, then hire a Feed miller: pond fish ground with soybeans make fish feed for the Aquarium.' : !A.staff.miller ? 'Hire a Feed miller to grind pond fish with soybeans into fish feed for the Aquarium.' : `1 fish + 1 crate of soybeans (or wheat) = 1 bucket. Farm barn: ${S.farm?.barn?.soybeans || 0} soybeans, ${S.farm?.barn?.wheat || 0} wheat. ${stats.chowSold ? `The Aquarium took ${stats.chowSold} buckets today.` : 'Hire a Farm trucker at the Aquarium to take it there at $12 a bucket (fish costs $30).'}`}</div>
      <div class="rrow"><span class="grow">Prime cuts at the butcher</span><b>${cutsLeft()} / ${CUTS_CAP}</b></div>
      <div class="rsub">${!A.pens.cattle.own ? 'Buy the Beef cattle, then hire a Butcher: their beef becomes prime cuts for the Steakhouse.' : !A.staff.butcher ? 'Hire a Butcher to cut the cattle\'s beef into prime cuts for the Steakhouse (until then, collectors sell the beef at the cooler).' : `Each steer's worth of beef makes ${CUTS_PER} prime cuts. ${stats.cutsSold ? `The Steakhouse took ${stats.cutsSold} today.` : 'Hire a Farm trucker at the Steakhouse to take them there at $4 a cut (the supplier charges $8).'}`}</div>
      ${annexOn() ? `<div class="rrow"><span class="grow">Meat to the Food Warehouse today</span><b>${stats.meat}</b></div>
      <div class="rsub">${!A.staff.butcher ? 'Hire a Butcher: they cut chicken wings (Cantina), pork chops (Steakhouse) and, once you buy turkeys, turkey breasts (Trattoria), and send them to the Food Warehouse.' : `Ready for the butcher: ${pens.filter(p => MEAT_OF[p.id] && p.s.own).map(p => `${Math.floor(p.s.meat || 0)} ${ANIMALS[p.id].many}`).join(', ')}. ${Object.entries(stats.byMeat).map(([k2, n]) => `${n} ${MEATS[k2].name.toLowerCase()}`).join(', ') || ''}`}</div>` : ''}
      ${A.horses ? `<div class="rrow"><span class="grow">Riding lessons today</span><b>${stats.riders} &middot; ${money(stats.riding)}</b></div>${stats.shows ? `<div class="rrow"><span class="grow">Horse show at the Stadium</span><b>${money(stats.showPay)}</b></div>` : ''}${!A.staff.trainer ? '<div class="rsub">Hire a Horse trainer to start lessons and Horse shows.</div>' : ''}` : ''}
      ${A.petting ? `<div class="rrow"><span class="grow">Petting zoo today</span><b>${stats.petters} &middot; ${money(stats.petting)}</b></div>${!A.staff.petting ? '<div class="rsub">Hire a Petting zoo attendant to open it.</div>' : ''}` : ''}
      <div class="rrow"><span class="grow">Sold today</span><b>${money(stats.sold)}</b></div>
      <div class="rsub">${KEYS.filter(id => stats.byProd[id]).map(id => `${stats.byProd[id]} ${ANIMALS[id].prod}`).join(' &middot; ') || 'Nothing yet today'}${stats.toWh ? ` &middot; ${stats.toWh} sent to the Food Warehouse` : ''}${stats.wasted ? ` &middot; <span class="neg">${stats.wasted} wasted</span>` : ''}</div>`;

    $('afstaff').innerHTML = AF_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-hire="${s.id}"`, price, `${max > 1 && n ? '2nd &middot; ' : ''}${money(price)}`)}</div>`;
    }).join('') + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> hire a keeper and a collector. The animals start working once both are on.</div>` : '');
    $('afstaff').querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.hire); if (m) toast(m); });

    const ups = upRows();
    $('afups').innerHTML = ups.map(([id, name, price, sub, lock]) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>
      ${price == null ? '<span class="hired">Done</span>' : !crewReady() ? '<span class="lockd">Hire the opening crew first</span>' : lock ? `<span class="lockd">${lock}</span>` : btn(`data-up="${id}"`, price)}</div>`).join('');
    $('afups').querySelectorAll('[data-up]').forEach(b => b.onclick = () => upgrade(b.dataset.up));
    lastCash = S.cash;
  }
  function buyPen(id) {
    const p = pens.find(x => x.id === id), cost = ANIMALS[id].cost;
    if (p.s.own || S.cash < cost || !crewReady() || (ANIMALS[id].needWh && !annexOn())) return;
    S.cash -= cost; p.s.own = true; p.s.trough = TROUGH; p.s.ready = 0;
    buildPen(p); syncAnimals(p); buildExtras();
    toast(`${p.animals.length} ${ANIMALS[id].many} moved in`);
    game.refresh(); game.save(); renderPanel();
  }
  function upgrade(id) {
    if (id === 'night') { if (A.night || S.cash < AF_NIGHT_COST || !game.isUnlocked?.('university')) return; S.cash -= AF_NIGHT_COST; A.night = 1; toast('Night shift: the crew works until the day ends'); game.refresh(); game.save(); renderPanel(); return; }
    const price = id === 'size' ? PEN_COST[A.size] : id === 'petting' ? (A.petting ? null : PET_COST) : id === 'horses' ? (A.horses ? null : RING_COST) : A.up[id] ? null : { silo: SILO_COST, parlor: PARLOR_COST, shade: SHADE_COST, store: STORE_COST, moreHorses: MORE_HORSES_COST }[id];
    if (price == null || S.cash < price || !crewReady()) return;
    if (id === 'petting' && (!annexOn() || !game.isUnlocked?.('zoo'))) return;
    if ((id === 'horses' || id === 'moreHorses') && !horsesOn()) return;
    if (id === 'moreHorses' && !A.horses) return;
    S.cash -= price;
    if (id === 'size') A.size++; else if (id === 'petting') A.petting = 1; else if (id === 'horses') A.horses = 1; else A.up[id] = 1;
    if (id === 'horses' || id === 'moreHorses') { clearRiders(); buildPaddock(); }
    pens.forEach(syncAnimals); buildExtras(); buildAnnex();
    toast('Upgrade done');
    game.refresh(); game.save(); renderPanel();
  }
  function hire(id) {
    const s = AF_STAFF.find(x => x.id === id);
    const price = s.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++;
    spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return s.id === 'manager' ? 'Manager hired: they fill in on feeding and collecting' : `${s.name} hired for the Animal Farm`;
  }
  const jobs = () => AF_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  // end of the city day: the rating moves halfway toward how today went
  function takeDayStats() {
    const s = { ...stats, sold: Math.round(stats.sold) }, starsWas = A.stars, t = s.fedT + s.hungryT;
    const target = 3.1 + Math.min(0.7, s.collected / 80) - (t ? Math.min(1.5, (s.hungryT / t) * 3) : 0) - (t ? Math.min(1, (s.sickT / t) * 4) : 0) - Math.min(0.8, s.wasted * 0.02)
      + 0.2 * (A.up.shade ? 1 : 0) + 0.15 * (A.staff.vet > 0) + 0.15 * (A.staff.manager > 0) + 0.1 * A.size;
    if (t) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    stats = freshStats();
    const prodText = KEYS.filter(id => s.byProd[id]).map(id => `${s.byProd[id]} ${ANIMALS[id].prod}`).concat(s.chowSold ? [`${s.chowSold} buckets of fish feed to the Aquarium`] : []).concat(s.cutsSold ? [`${s.cutsSold} prime cuts to the Steakhouse`] : []).join(', ');
    return { ...s, prodText, stars: A.stars, starsWas };
  }
  const wages = () => AF_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('afsum')) return;
    const all = owned().flatMap(p => p.animals), hungry = all.filter(x => x.full <= 0).length, sick = all.filter(x => x.sick > 0).length;
    $('afstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; fed, healthy animals raise it; buyers pay ${Math.round(priceMul() * 100)}%`;
    $('afsum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(' and ')}</b>`
      : `${all.length} animals &middot; feed ${Math.floor(A.feed)}${hungry ? ` &middot; <b style="color:var(--coral)">${hungry} hungry</b>` : ''}${sick ? ` &middot; <b style="color:var(--coral)">${sick} sick</b>` : ''} &middot; sold ${money(stats.sold)} today`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); }
  }

  // ---------- update ----------
  function penTag(p) {
    const el = p.tag.element, an = ANIMALS[p.id];
    let html = '';
    if (p.s.own) {
      const hungry = p.animals.filter(x => x.full <= 0).length, sick = p.animals.filter(x => x.sick > 0).length;
      html = `<div class="sn">${an.name} · ${an.meatOnly ? `${Math.floor(p.s.meat || 0)} for the butcher` : `${p.s.ready} ${an.prod}${MEAT_OF[p.id] && annexOn() && A.staff.butcher ? ` · ${Math.floor(p.s.meat || 0)} for the butcher` : ''}`}</div>`
        + (hungry ? `<div class="sc full">${hungry} hungry${p.s.trough ? '' : ': trough empty'}</div>` : '')
        + (sick ? `<div class="sc full">${sick} sick</div>` : '')
        + (p.s.ready >= READY_CAP() ? `<div class="sc full">Full: collect it</div>` : '');
    }
    p.tag.visible = !!html;
    el.classList.toggle('want', p.s.ready >= READY_CAP() * 0.75);
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  }
  // animals amble about their pen; a hungry one heads for the trough
  function amble(p, an, dt) {
    const m = an.mesh;
    if (an.full <= 0 && p.s.trough > 0) { an.tx = p.trough.x + (Math.random() - 0.5) * 1.0; an.tz = p.trough.z + p.side * 0.6; an.wait = 0; }
    const d = Math.hypot(an.tx - m.position.x, an.tz - m.position.z);
    if (d < 0.1) {
      an.wait -= dt;
      if (an.wait <= 0) { an.tx = p.x + (Math.random() - 0.5) * (p.hw * 2 - 1.2); an.tz = p.z + (Math.random() - 0.5) * (p.hd * 2 - 1.2); an.wait = 1.5 + Math.random() * 3; }
      m.userData.body.position.y = 0;
      return;
    }
    const s = Math.min(d, (an.sick ? 0.3 : 0.8) * dt);
    m.position.x += (an.tx - m.position.x) / d * s; m.position.z += (an.tz - m.position.z) / d * s;
    m.rotation.y = Math.atan2(an.tx - m.position.x, an.tz - m.position.z);
    m.userData.body.position.y = Math.abs(Math.sin(clockT * 9 + m.id)) * 0.05;
  }
  let active = false, restockT = 0;
  const daytime = () => game.dayRunning?.() ?? true;
  function update(rawDt) {
    clockT += rawDt;
    // the animals live on the city's day, and wait for the opening crew
    const dt = daytime() && crewReady() ? rawDt : 0;
    for (const p of pens) {
      if (!p.s.own) continue;
      const an0 = ANIMALS[p.id], speed = A.up.parlor && an0.parlor ? 1 / 0.65 : 1;
      for (const an of p.animals) {
        if (dt > 0) {
          if (an.sick > 0) { an.sick += dt; stats.sickT += dt; if (an.sick >= HEAL_ALONE / (game.hospital?.()?.healing?.() ? 2 : 1)) an.sick = 0; }
          else if (Math.random() < dt / (SICK_EVERY * (A.up.shade ? 1.6 : 1) * (p.animals.length > 5 ? 0.8 : 1))) { an.sick = 0.001; stats.sick++; }
          if (an.full <= 0 && p.s.trough > 0) { p.s.trough--; an.full = FULL_FOR; }
          if (an.full > 0) {
            an.full -= dt; stats.fedT += dt;
            if (!an.sick) {
              const boost = game.warehouse?.()?.growBoost?.() || 1; // the warehouse's fast-growth contract halves the time
              an.prog += dt * speed * boost;
              if (an.prog >= an0.every) {
                an.prog = 0;
                if (an0.meatOnly) p.s.meat = Math.min(MEAT_CAP, (p.s.meat || 0) + 1);
                else if (p.s.ready < READY_CAP()) p.s.ready++;
                else if (game.warehouse?.()?.store?.(p.id, 1)) stats.toWh++; // a full pen sends the rest to the Food Warehouse
                else stats.wasted++;
              }
              if (MEAT_EVERY[p.id] && annexOn() && A.staff.butcher) { an.mprog = (an.mprog || 0) + dt * boost; if (an.mprog >= MEAT_EVERY[p.id]) { an.mprog = 0; p.s.meat = Math.min(MEAT_CAP, (p.s.meat || 0) + 1); } }
            }
          } else stats.hungryT += dt;
          if (an.full <= 0 && p.s.trough > 0) { p.s.trough--; an.full = FULL_FOR; } // eats again as soon as it's done
        }
        if (active) { amble(p, an, rawDt); an.mesh.userData.cross.visible = an.sick > 0; }
      }
    }
    if (dt > 0) {
      restockT -= dt;
      if (restockT <= 0) { restockT = 2; restock(); }
      // closing time: from 8 pm nobody starts a new job (a vet still treats a sick animal); they finish up and go back to their posts
      const openNow = (game.dayInfo?.()?.doors ?? true) || !!A.night; // the Night shift keeps working until the day ends
      for (const a of team.vet) if (!busy(a)) vetJob(a);
      if (openNow) {
        for (const a of team.keeper) if (!busy(a)) feedJob(a);
        for (const a of team.collector) if (!busy(a)) collectJob(a) || collectJob(a, 1);
        for (const a of team.miller) if (!busy(a)) millJob(a);
        for (const a of team.butcher) if (!busy(a)) butcherJob(a) || meatJob(a);
        for (const a of team.manager) if (!busy(a)) feedJob(a) || collectJob(a, 6);
      }
    }
    petTick(dt);
    horseTick(dt);
    for (const a of actors) updActor(a, dt);
    if (!active) return;
    { const html = (A.staff.butcher && A.pens.cattle.own) || A.cuts ? `<div class="sn">Prime cuts · ${cutsLeft()}/${CUTS_CAP}</div>` : ''; butcherTag.visible = !!html; if (butcherTag.element.dataset.h !== html) { butcherTag.element.innerHTML = html; butcherTag.element.dataset.h = html; } }
    { const html = A.staff.miller || A.chow ? `<div class="sn">Fish feed · ${chowLeft()}/${CHOW_CAP}</div>${A.staff.miller && !grain() ? '<div class="sc full">No soybeans or wheat in the Farm barn</div>' : ''}` : ''; millTag.visible = !!html; if (millTag.element.dataset.h !== html) { millTag.element.innerHTML = html; millTag.element.dataset.h = html; } }
    for (const p of pens) {
      penTag(p);
      if (p.feedMesh) { p.feedMesh.visible = p.s.trough > 0; p.feedMesh.scale.x = Math.max(0.05, p.s.trough / TROUGH); }
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t -= 1 / 60; p.o.position.y += 0.015;
      if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); }
    }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); game.refresh(); }
  }
  pens.forEach(p => { buildPen(p); syncAnimals(p); });
  buildExtras(); buildAnnex(); buildPaddock();
  let annexWas = annexOn(), horsesWas = horsesOn();
  function enter() { if (annexOn() !== annexWas || horsesOn() !== horsesWas) { annexWas = annexOn(); horsesWas = horsesOn(); clearRiders(); buildAnnex(); buildPaddock(); pens.forEach(buildPen); } active = true; renderPanel(); updatePanel(); }
  function leave() { active = false; ring.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(' and ')}`, bad: true };
    const ps = owned();
    if (ps.some(p => p.s.ready >= READY_CAP())) { // only when there's something you can do about it
      const canHire = A.staff.collector < staffMax('collector');
      if (canHire || !A.up.store) return { text: `Products are going to waste in the pens: ${canHire ? 'hire another collector' : 'buy Larger pens'}`, bad: true };
    }
    if (ps.some(p => !p.s.trough && p.animals.some(x => x.full <= 0))) return { text: A.feed < 1 ? 'Out of animal feed: you need cash for feed' : 'Animals are hungry: hire another keeper', bad: true };
    const sick = ps.reduce((n, p) => n + p.animals.filter(x => x.sick > 0).length, 0);
    if (sick >= 2 && !A.staff.vet) return { text: `${sick} animals are sick: a vet treats them right away`, bad: false };
    return null;
  }
  return { buys: () => [...upRows().map(r => r[2] == null), ...pens.map(p => !!p.s.own)], peek: () => stats, scene, hits: () => hits, update, click, hover, enter, leave, hire, jobs, wages, takeDayStats, alert, closeOut, busy: () => petz.visitors.length + riders.all.length, horseShow, horseShowReady, chowLeft, takeChow, cutsLeft, takeCuts, zoom: 1.9, get fit() { const w = 15 - westEdge() + (horsesOn() ? H_W : 0); return [w + 10, 38]; }, get center() { const w = westEdge() - (horsesOn() ? H_W : 0); return V((15 + w) / 2 - 5, 5); } }; // framed a little west of the middle: the alert list covers the left edge
}
