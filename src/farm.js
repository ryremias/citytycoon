import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';
import { AF_COST } from './animalfarm.js';

// ---------- crops ----------
// seed = cost to plant one field, time = seconds to grow, yield = produce per harvest,
// sell = market price per unit. Every crop counts as one fresh ingredient at its restaurant:
// the Cantina's, or the Trattoria's for wheat and grapes (those unlock once the Trattoria opens).
export const CROPS = {
  beans:    { name: 'Beans',    seed: 3,  time: 22, yield: 5, sell: 1.5, color: 0x6b8e23, fruit: 0x7cb342 },
  corn:     { name: 'Corn',     seed: 4,  time: 28, yield: 6, sell: 2.0, color: 0x3cb371, fruit: 0xf2c94c },
  tomatoes: { name: 'Tomatoes', seed: 5,  time: 34, yield: 6, sell: 2.8, color: 0x2a9459, fruit: 0xe5484d },
  peppers:  { name: 'Peppers',  seed: 6,  time: 40, yield: 6, sell: 3.5, color: 0x2a9459, fruit: 0xf97316 },
  avocados: { name: 'Avocados', seed: 10, time: 55, yield: 6, sell: 5.5, color: 0x3b7d3a, fruit: 0x365314 },
  wheat:    { name: 'Wheat',    seed: 4,  time: 30, yield: 7, sell: 2.2, color: 0xc9a227, fruit: 0xf2c94c, for: 'trattoria' },
  grapes:   { name: 'Grapes',   seed: 9,  time: 50, yield: 6, sell: 5.0, color: 0x3b7d3a, fruit: 0x6b21a8, for: 'trattoria' },
  // the Animal Farm's feed miller grinds soybeans with pond fish into fish feed for the Aquarium
  soybeans: { name: 'Soybeans', seed: 3,  time: 26, yield: 7, sell: 1.6, color: 0x7a9a3a, fruit: 0xd9c27a, for: 'mill' },
};
const CROP_KEYS = Object.keys(CROPS);
const DRY_AFTER = 18;      // a watered field dries out after this many seconds; growth stops while dry
const SPOIL_AFTER = 75;    // ripe crops rot if nobody harvests them
const PLOTS = [];          // 3 rows of 4 fields
for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) PLOTS.push([-9 + c * 4.2, -5.6 + r * 4.4]);
// the south fields, opened up by the Food Warehouse
for (const z of [14.4, 18.8]) for (const x of [-9, -4.8, -0.6]) PLOTS.push([x, z]);
// Prices are set against a maxed Cantina, which makes about $1,500 a day.
const PLOT_SIZE = [4, 8, 12, 18], PLOT_COST = [1100, 2600, 6000]; // the last 6 need the Food Warehouse
// the Hayride: a tractor pulls two hay wagons of riders in a loop around the south fields
const NIGHT_COST = 150000, ORGANIC_COST = 50000; // Night shift (needs the University), Organic produce (needs 5 City Hall decorations)
const HAYRIDE_COST = 25000, RIDE_PRICE = 8, WAGON_SEATS = 7, RIDE_SPEED = 3.2, RIDE_Q = 20;
const LOOP = [[2.7, 16.2], [2.7, 22.4], [-12.3, 22.4], [-12.3, 11.9], [2.7, 11.9], [2.7, 16.2]];
const BARN_SIZE = [60, 150, 300], BARN_COST = [900, 3500];
const BARN_PRICE = 0.15; // each barn upgrade adds cold storage: the market pays 15% more
const SPRINKLER_COST = 1500;
const VENDOR_EVERY = 1.0;  // seconds per unit the market vendor sells
const TRUCK_LOAD = 10, TRIP = 14;
export const FRESH_CAP = 60;   // fresh ingredients the Cantina can keep
export const FRESH_BONUS = 0.15;
// variety: every different Cantina crop growing in your fields adds 5% to fresh dishes (up to 4 crops: +30%)
const cantinaCrops = S => new Set((S.farm?.fields || []).map(f => f.plan || f.crop).filter(c => c && CROPS[c] && !CROPS[c].for));
export const freshBonus = S => FRESH_BONUS + 0.05 * Math.max(0, Math.min(4, cantinaCrops(S).size) - 1);
export const FARM_STAFF = [
  { id: 'farmhand', name: 'Farmhand', role: 'Harvests, waters and replants each field with its crop', cost: [300, 650, 1100, 1600, 3000], wage: 20, kind: 'job' }, // the 3rd and 4th need the Food Warehouse, the 5th the Night shift
  { id: 'vendor', name: 'Market vendor', role: 'Sells produce at the stand all day. The Cantina comes first: keeps back what it still has room for', cost: [1850], wage: 40, kind: 'job' },
  { id: 'hayride', name: 'Hayride driver', role: 'Drives the tractor and its hay wagons around the south fields. Riders pay $8', cost: [800], wage: 30, kind: 'job' },
  { id: 'foreman', name: 'Foreman', role: 'Works the fields alongside the farmhands and picks crops for unplanned fields', cost: [4000], wage: 70, kind: 'boss' },
];
const BARN = new THREE.Vector3(8.6, 0, -2.2), MARKET = new THREE.Vector3(8.6, 0, 5.6);
const TRUCK_HOME = new THREE.Vector3(12.4, 0, 1.4);
const TRUCK2_HOME = new THREE.Vector3(12.4, 0, 3.8); // the Trattoria's own truck, once it hires a driver
const V = (x, z) => new THREE.Vector3(x, 0, z);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const DROP = '<svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 3c3 4.5 6 8 6 11.5A6 6 0 0 1 6 14.5C6 11 9 7.5 12 3z" fill="#38bdf8" stroke="#0b7a6b" stroke-width="1.6"/></svg>';

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createFarm(game) {
  const S = game.state;
  S.farm = { plots: 0, barn: {}, seed: 'corn', sprinkler: 0, barnUp: 0, staff: {}, fields: [], ...(S.farm || {}) };
  const F = S.farm;
  F.stars ??= 2.5; // the farm's own rating: market stalls pay more for a well-run farm
  const priceMul = () => (0.8 + 0.08 * F.stars) * (1 + BARN_PRICE * F.barnUp) * (F.organic ? 2 : 1); // organic: the market pays double
  const decorN = () => Object.values(S.city?.decor || {}).reduce((a, b) => a + (b || 0), 0);
  const uniOpen = () => !!game.isUnlocked?.('university');
  F.staff.farmhand ??= 0;
  S.fresh ??= 0;
  for (const c of CROP_KEYS) F.barn[c] ??= 0;
  const plotCount = () => PLOT_SIZE[F.plots];
  const wh = () => !!game.isUnlocked?.('warehouse');
  F.staff.hayride ??= 0;
  // when the barn is full, harvests can go on to the Food Warehouse (once it has a forklift driver)
  const whTakes = () => !!game.warehouse?.()?.crewReady?.();
  const barnCap = () => BARN_SIZE[F.barnUp];
  const barnTotal = () => CROP_KEYS.reduce((a, c) => a + F.barn[c], 0);
  // Which restaurant each crop feeds, and how much room each one has for fresh produce.
  const forOf = c => CROPS[c].for || 'cantina';
  const cropOn = c => (forOf(c) === 'trattoria' ? !!S.trattoria?.open : forOf(c) === 'mill' ? !!S.animalfarm?.open : true);
  const DESTS = ['cantina', 'trattoria'], DEST_NAME = { cantina: 'Cantina', trattoria: 'Trattoria' };
  const freshAt = d => (d === 'trattoria' ? S.trattoria?.fresh || 0 : S.fresh);
  // the mill isn't trucked to: the miller takes soybeans straight from the barn, so the stall keeps back up to 30 for them
  const roomAt = d => (d === 'mill' ? (S.animalfarm?.staff?.miller ? 30 : 0) : d === 'trattoria' && !S.trattoria?.open ? 0 : FRESH_CAP - freshAt(d));
  const destTotal = d => CROP_KEYS.reduce((a, c) => a + (forOf(c) === d ? F.barn[c] : 0), 0);
  const haulable = d => Math.min(destTotal(d), Math.max(0, roomAt(d)));
  // with its own driver the Trattoria is served by its own truck, so the Cantina's truck keeps to the Cantina
  const bestDest = () => (!S.trattoria?.staff?.trucker && haulable('trattoria') > haulable('cantina') ? 'trattoria' : 'cantina');
  function addFresh(d, n) {
    if (d === 'trattoria') { if (S.trattoria) S.trattoria.fresh = Math.min(FRESH_CAP, (S.trattoria.fresh || 0) + n); }
    else S.fresh = Math.min(FRESH_CAP, S.fresh + n);
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe8f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fbf6a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(14, 24, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group();
  scene.add(world);
  let hits = [];
  const addHit = (w, h, d, x, y, z, act) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z);
    m.userData.act = act;
    world.add(m); hits.push(m);
    return m;
  };

  // ---------- the farmyard ----------
  (function buildYard() {
    k.S.box(world, 30, 0.6, 22, C.grass, 0, -0.6, 0, { edges: false }).castShadow = false;
    k.S.box(world, 30.2, 0.4, 22.2, 0x6b4a2b, 0, -1.0, 0);
    // fence
    const post = (x, z) => k.box(world, 0.2, 1.0, 0.2, C.paper, x, 0, z);
    for (let x = -14.6; x <= 14.6; x += 1.95) post(x, -10.8); // the south side is built by buildAnnex
    for (let z = -8.85; z <= 8.85; z += 1.95) { if (Math.abs(z) > 1.6) post(-14.8, z); post(14.8, z); }
    k.S.box(world, 29.4, 0.12, 0.1, C.paper, 0, 0.7, -10.8, { edges: false });
    k.S.box(world, 0.1, 0.12, 21.6, C.paper, 14.8, 0.7, 0, { edges: false });
    for (const s of [-1, 1]) k.S.box(world, 0.1, 0.12, 9, C.paper, -14.8, 0.7, s * 6.3, { edges: false });
    // the gate at the end of the lane: through it is the Animal Farm (bought here, click twice)
    for (const z of [-1.7, 1.7]) k.S.box(world, 0.3, 3.0, 0.3, C.wood, -14.8, 0, z);
    k.S.box(world, 0.3, 0.3, 3.7, C.wood, -14.8, 3.0, 0);
    k.S.box(world, 6, 0.04, 2.8, 0xc8a26b, -12.4, 0, 0, { edges: false }).castShadow = false;
    // dirt lane
    k.S.box(world, 3.4, 0.04, 21, 0xc8a26b, 6.0, 0, 0, { edges: false }).castShadow = false;
    k.S.box(world, 9, 0.04, 2.8, 0xc8a26b, 10.5, 0, 1.4, { edges: false }).castShadow = false;
    // barn
    const barn = new THREE.Group();
    k.S.box(barn, 4.4, 3.2, 3.6, C.roofRed, 0, 0, 0);
    k.S.prism(barn, 4.8, 1.6, 4.0, 0x7f1d1d, 0, 3.2, 0);
    k.S.box(barn, 1.8, 2.2, 0.1, C.paper, -2.25, 0, 0).rotation.y = Math.PI / 2;
    k.S.box(barn, 0.1, 2.2, 1.6, 0x7f1d1d, -2.22, 0, 0);
    barn.position.set(10.4, 0, -2.2);
    world.add(barn);
    k.sign(world, 'BARN', 2.0, 0.5, 8.1, 3.6, -2.2, { bg: '#fffdf7', fg: '#b4232a' }).rotation.y = -Math.PI / 2;
    // silo and well
    k.S.cyl(world, 1.0, 1.0, 4.6, C.steel, 12.6, 0, -6.6, 14);
    k.S.dome(world, 1.0, 0xc9ced6, 12.6, 4.6, -6.6, 14);
    k.S.cyl(world, 0.8, 0.9, 0.8, 0x9ca3af, 3.4, 0, -9.0, 10);
    k.S.cyl(world, 0.6, 0.6, 0.05, C.water, 3.4, 0.8, -9.0, 10, { edges: false });
    for (const x of [2.8, 4.0]) k.S.box(world, 0.12, 1.6, 0.12, C.wood, x, 0.8, -9.0);
    k.S.prism(world, 1.6, 0.6, 1.4, C.roofRed, 3.4, 2.3, -9.0);
    // market stand
    const stand = new THREE.Group();
    k.S.box(stand, 3.0, 1.0, 1.4, C.woodLight, 0, 0, 0);
    for (const [c, x] of [[C.red, -1], [C.gold, -0.3], [C.orange, 0.4], [0x365314, 1.0]]) for (let i = 0; i < 3; i++) k.S.ball(stand, 0.16, c, x + (i - 1) * 0.15, 1.12, (i % 2) * 0.2 - 0.1);
    for (const x of [-1.4, 1.4]) k.S.box(stand, 0.12, 2.4, 0.12, C.wood, x, 0, -0.6);
    const roof = k.box(stand, 3.4, 0.12, 1.8, C.red, 0, 2.4, -0.1);
    roof.rotation.x = -0.12;
    stand.position.set(10.4, 0, 5.6);
    stand.rotation.y = -Math.PI / 2;
    world.add(stand);
    k.sign(world, 'MARKET', 2.2, 0.45, 9.3, 2.9, 5.6, { bg: '#f2c94c', fg: '#2f3b4a' }).rotation.y = -Math.PI / 2;
    // trees and hay
    for (const [x, z, s] of [[-13, 9, 1.2], [-13.2, -9.2, 1.0], [13.4, 9.4, 1.1]]) k.S.tree(world, x, z, s);
    for (const [x, z] of [[8.2, -6.4], [9.0, -7.4]]) k.S.cyl(world, 0.55, 0.55, 0.9, C.tan, x, 0, z, 10).rotation.z = Math.PI / 2;
    addHit(1.4, 3.6, 4.2, -14.4, 1.8, 0, { type: 'gate', p: { x: -13.4, z: 0 } });
  })();
  let gateSign = null;
  function drawGateSign() {
    if (gateSign) world.remove(gateSign);
    const open = !!S.animalfarm?.open;
    gateSign = k.sign(world, open ? 'ANIMAL FARM' : `ANIMAL FARM · ${money(AF_COST)}`, open ? 2.8 : 3.6, 0.5, -14.6, 3.6, 0, { bg: open ? '#fffdf7' : '#f2c94c', fg: '#b4232a' });
    gateSign.rotation.y = Math.PI / 2;
  }
  drawGateSign();
  // the gate: walk through to the Animal Farm, or buy it right here (click twice to confirm)
  let afAsk = 0;
  function gateClick() {
    if (S.animalfarm?.open) { game.goVenue('animalfarm'); return; }
    if (S.cash < AF_COST) { toast(`The Animal Farm costs ${money(AF_COST)}: you have ${money(S.cash)}`); return; }
    if (performance.now() - afAsk > 4000) { afAsk = performance.now(); toast(`Click the gate again to open the Animal Farm for ${money(AF_COST)}`); return; }
    afAsk = 0;
    S.cash -= AF_COST;
    game.openAnimalFarm();
    drawGateSign();
    toast('The Animal Farm is open! Walk through the gate to hire its keeper and collector.');
    game.refresh(); renderPanel();
  }

  // the farm truck
  const truck = new THREE.Group();
  k.S.box(truck, 2.8, 1.3, 1.6, C.blue, -0.3, 0.4, 0);
  k.S.box(truck, 1.1, 1.0, 1.5, C.blue, 1.6, 0.4, 0);
  k.S.box(truck, 0.06, 0.6, 1.2, C.glass, 2.16, 0.8, 0, { edges: false });
  for (const [x, z] of [[-1.1, 0.8], [-1.1, -0.8], [1.5, 0.8], [1.5, -0.8]]) { const w = k.cyl(truck, 0.36, 0.36, 0.25, C.ink, x, 0.36, z, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.36; }
  const crates = new THREE.Group(); truck.add(crates);
  truck.position.copy(TRUCK_HOME);
  scene.add(truck);
  const truckTag = label('', 'sb');
  truckTag.position.set(0, 2.6, 0);
  truck.add(truckTag);
  // the Trattoria's truck: green, with its own driver; it only carries wheat and grapes
  const truck2 = new THREE.Group();
  k.S.box(truck2, 2.8, 1.3, 1.6, 0x4d6b2f, -0.3, 0.4, 0);
  k.S.box(truck2, 1.1, 1.0, 1.5, 0x4d6b2f, 1.6, 0.4, 0);
  k.S.box(truck2, 0.06, 0.6, 1.2, C.glass, 2.16, 0.8, 0, { edges: false });
  k.S.box(truck2, 2.0, 0.08, 1.62, 0xb91c1c, -0.3, 1.2, 0, { edges: false });
  for (const [x, z] of [[-1.1, 0.8], [-1.1, -0.8], [1.5, 0.8], [1.5, -0.8]]) { const w = k.cyl(truck2, 0.36, 0.36, 0.25, C.ink, x, 0.36, z, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.36; }
  const crates2 = new THREE.Group(); truck2.add(crates2);
  truck2.position.copy(TRUCK2_HOME);
  scene.add(truck2);
  const truck2Tag = label('', 'sb');
  truck2Tag.position.set(0, 2.6, 0);
  truck2.add(truck2Tag);
  const tt = { trip: 0, load: 0 };
  const trattDriver = () => !!S.trattoria?.open && !!S.trattoria?.staff?.trucker;
  let trip = 0; // seconds left on the current haul, 0 = parked

  // ---------- fields ----------
  while (F.fields.length < PLOTS.length) F.fields.push({ crop: null, t: 0, water: 0, ripe: 0 });
  // each field has its own crop plan: what gets (re)planted there
  for (const f of F.fields) f.plan ??= f.crop || null;
  let sel = null; // the selected field
  const plots = PLOTS.map(([x, z], i) => {
    const p = { i, x, z, f: F.fields[i], root: new THREE.Group(), plants: Object.assign(new THREE.Group(), { userData: { keep: 1 } }), hit: null, by: null, key: '' };
    p.root.position.set(x, 0, z);
    p.root.add(p.plants);
    world.add(p.root);
    p.tag = label('', 'sb');
    p.tag.position.set(0, 2.2, 0);
    p.root.add(p.tag);
    return p;
  });
  const plotOn = p => p.i < plotCount();
  function buildPlot(p) {
    p.root.visible = p.i < 12 || wh();
    [...p.root.children].forEach(c => { if (c !== p.tag && c !== p.plants) p.root.remove(c); });
    if (p.hit) { hits = hits.filter(h => h !== p.hit); world.remove(p.hit); p.hit = null; }
    if (!plotOn(p)) {
      const g = k.box(p.root, 3.6, 0.04, 3.6, 0x9ccc65, 0, 0, 0, { edges: false });
      g.castShadow = false;
      return;
    }
    k.S.box(p.root, 3.6, 0.22, 3.6, 0x6d4c33, 0, 0, 0);
    for (let r = -1; r <= 1; r += 2) k.S.box(p.root, 3.4, 0.1, 0.5, 0x5a3d28, 0, 0.22, r * 0.8, { edges: false });
    if (F.sprinkler) { k.S.cyl(p.root, 0.05, 0.05, 0.9, C.steel, 1.7, 0, 1.7, 6); k.S.cyl(p.root, 0.14, 0.1, 0.12, C.blue, 1.7, 0.9, 1.7, 8); }
    p.hit = addHit(4, 2, 4, p.x, 1, p.z, { type: 'plot', p });
  }
  // plants: rebuilt when the crop or stage changes, scaled as they grow
  function drawPlants(p) {
    const f = p.f;
    const stage = !f.crop ? 'none' : f.ripe ? 'ripe' : 'grow';
    const key = `${f.crop}|${stage}`;
    if (key !== p.key) {
      p.key = key;
      p.plants.clear();
      if (f.crop) {
        const c = CROPS[f.crop];
        for (const [x, z] of [[-0.85, -0.8], [0.85, -0.8], [-0.85, 0.8], [0.85, 0.8]]) {
          const g = new THREE.Group(); g.position.set(x, 0.22, z); p.plants.add(g);
          if (f.crop === 'corn') {
            k.S.cyl(g, 0.07, 0.09, 1.8, c.color, 0, 0, 0, 5);
            for (const s of [-1, 1]) { const l = k.box(g, 0.5, 0.05, 0.14, c.color, s * 0.25, 1.0, 0, { edges: false }); l.rotation.z = s * 0.5; }
            if (stage === 'ripe') k.S.cyl(g, 0.11, 0.11, 0.45, c.fruit, 0.14, 0.9, 0, 6);
          } else if (f.crop === 'wheat') {
            for (const [sx, sz] of [[-0.25, -0.2], [0.2, -0.25], [0, 0.2], [-0.3, 0.3], [0.3, 0.25]]) {
              k.S.cyl(g, 0.03, 0.04, 1.2, c.color, sx, 0, sz, 4, { edges: false });
              if (stage === 'ripe') k.S.cyl(g, 0.07, 0.05, 0.32, c.fruit, sx, 1.15, sz, 5, { edges: false });
            }
          } else if (f.crop === 'grapes') {
            // a short trellis row of vines
            k.S.cyl(g, 0.05, 0.05, 1.3, C.trunk, 0, 0, 0, 5);
            k.S.box(g, 0.9, 0.05, 0.05, C.trunk, 0, 1.2, 0, { edges: false });
            k.S.ball(g, 0.38, c.color, 0, 1.05, 0);
            if (stage === 'ripe') for (const ax of [-0.3, 0.3]) { k.S.ball(g, 0.12, c.fruit, ax, 0.82, 0.2, { edges: false }); k.S.ball(g, 0.09, c.fruit, ax, 0.68, 0.2, { edges: false }); }
          } else if (f.crop === 'avocados') {
            k.S.cyl(g, 0.08, 0.1, 0.9, C.trunk, 0, 0, 0, 5);
            k.S.ball(g, 0.55, c.color, 0, 1.15, 0);
            if (stage === 'ripe') for (const [ax, az] of [[0.35, 0.3], [-0.3, 0.35], [0.1, -0.4]]) k.S.ball(g, 0.13, c.fruit, ax, 0.95, az);
          } else {
            k.S.ball(g, 0.42, c.color, 0, 0.35, 0);
            if (stage === 'ripe') for (const [ax, az] of [[0.3, 0.2], [-0.28, 0.25], [0.05, -0.32], [0.3, -0.2]]) {
              if (f.crop === 'peppers') { const m = k.cyl(g, 0.07, 0.05, 0.28, c.fruit, ax, 0.25, az, 6, { edges: false }); m.rotation.z = 0.3; }
              else k.S.ball(g, f.crop === 'beans' ? 0.09 : 0.13, c.fruit, ax, 0.35, az, { edges: false });
            }
          }
        }
      }
    }
    if (f.crop) {
      const grow = f.ripe ? 1 : 0.25 + 0.75 * Math.min(1, f.t / CROPS[f.crop].time);
      p.plants.scale.set(1, grow, 1);
      // dry or nearly spoiled plants droop
      const droop = (!f.ripe && f.water <= 0 && !F.sprinkler) || (f.ripe && f.ripe > SPOIL_AFTER * 0.6);
      p.plants.children.forEach((g, j) => { g.rotation.z = droop ? (j % 2 ? 0.25 : -0.25) : 0; });
    }
  }

  // ---------- people ----------
  function person(shirt, hat) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, 0x1e3a8a, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, 0x1e3a8a, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.box(body, 0.5, 0.5, 0.05, 0x1e3a8a, 0, 0.82, 0.21, { edges: false }); // overall bib
    k.S.ball(body, 0.31, 0xe0ac69, 0, 1.92, 0);
    k.S.cyl(body, 0.62, 0.62, 0.05, hat, 0, 2.12, 0, 14);
    k.S.cyl(body, 0.26, 0.3, 0.3, hat, 0, 2.15, 0, 10);
    bakeStatic(body);
    g.userData.body = body;
    return g;
  }
  const actors = [];
  function makeActor(mesh, home, speed, name) {
    const a = { mesh, home, speed, queue: [], cur: null, t: 0, name };
    mesh.position.copy(home);
    scene.add(mesh);
    actors.push(a);
    return a;
  }
  const hands = [], crew = { vendor: null, foreman: null };
  F.staff.vendor ??= 0; F.staff.foreman ??= 0;
  function spawnStaff(id) {
    if (id === 'farmhand') hands.push(makeActor(person(0x14b8a6, C.gold), V(6, -4 + hands.length * 2.2), 3.8, 'Farmhand'));
    if (id === 'vendor') crew.vendor = makeActor(person(C.pink, C.red), V(11.4, 5.6), 3, 'Vendor');
    if (id === 'foreman') {
      crew.foreman = makeActor(person(C.paper, 0x6b3f1f), V(6, 6.5), 4.4, 'Foreman');
      const tag = label('Foreman', 'ytag mgr'); tag.position.set(0, 2.8, 0); crew.foreman.mesh.add(tag);
    }
  }
  // saves from before the opening-crew rule: a venue that was already running gets its missing crew for free, once
  if (!F.crewGift) { if (F.fields.some(f => f.crop || f.plan)) for (const id of ['farmhand']) if (!F.staff[id]) F.staff[id] = 1; F.crewGift = 1; }
  for (const s of FARM_STAFF) for (let n = 0; n < F.staff[s.id]; n++) spawnStaff(s.id);
  // the opening crew: a farmhand, before anything else (they do the planting, watering and harvesting)
  const crewReady = () => F.staff.farmhand > 0;
  const lockReason = s => (!crewReady() && s.id !== 'farmhand' ? 'Hire a farmhand first'
    : s.id === 'farmhand' && F.staff.farmhand >= 2 && !wh() ? 'Needs the Food Warehouse'
    : s.id === 'farmhand' && F.staff.farmhand >= 4 && !F.night ? 'Needs the Night shift'
    : s.id === 'hayride' && !F.hayride ? 'Build the Hayride first'
    : s.id === 'foreman' && !FARM_STAFF.every(x => x.id === 'foreman' || x.id === 'hayride' || F.staff[x.id] >= Math.min(x.cost.length, x.id === 'farmhand' ? 2 : 9)) ? 'Hire everyone else first' : '');

  function step(obj, target, dist) {
    const dx = target.x - obj.position.x, dz = target.z - obj.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.04) return true;
    const m = Math.min(dist, d);
    obj.position.x += (dx / d) * m; obj.position.z += (dz / d) * m;
    obj.rotation.y = Math.atan2(dx, dz);
    return m >= d;
  }
  let clockT = 0;
  function updActor(a, dt) {
    if (!a.cur && a.queue.length) {
      a.cur = a.queue.shift(); a.t = 0;
      if (!a.cur.ok()) { if (a.cur.p?.by === a) a.cur.p.by = null; a.cur = null; return; }
    }
    const target = a.cur ? a.cur.at : a.home;
    dt *= a.pace || 1;
    const arrived = step(a.mesh, target, a.speed * dt);
    a.mesh.userData.body.position.y = !arrived ? Math.abs(Math.sin(clockT * 11)) * 0.07 : 0;
    if (!a.cur || !arrived) return;
    a.t += dt;
    a.mesh.userData.body.rotation.x = Math.sin(a.t * 10) * 0.12; // working
    if (a.t >= a.cur.dur) {
      a.mesh.userData.body.rotation.x = 0;
      if (a.cur.ok()) a.cur.run(a);
      if (a.cur.p?.by === a) a.cur.p.by = null;
      a.cur = null;
    }
  }
  const standAt = p => V(p.x + 2.2, p.z);
  const act = (p, dur, ok, run) => ({ p, at: standAt(p), dur, ok, run });
  const actPlant = (p, crop) => act(p, 1.0, () => plotOn(p) && !p.f.crop && S.cash >= CROPS[crop].seed, () => {
    S.cash -= CROPS[crop].seed; stats.spent += CROPS[crop].seed;
    Object.assign(p.f, { crop, t: 0, water: F.sprinkler ? 1 : 0, ripe: 0 });
    game.refresh();
  });
  const actWater = p => act(p, 0.8, () => !!p.f.crop && !p.f.ripe, () => { p.f.water = DRY_AFTER; });
  const actHarvest = p => act(p, 1.2, () => p.f.ripe > 0 && (barnTotal() < barnCap() || whTakes()), () => {
    const c = CROPS[p.f.crop];
    const n = Math.min(c.yield, barnCap() - barnTotal());
    F.barn[p.f.crop] += n;
    const extra = c.yield - n ? game.warehouse?.()?.store?.(p.f.crop, c.yield - n) || 0 : 0; // the rest goes to the warehouse
    stats.harvested += n + extra; stats.toWh += extra;
    if (p.f.crop === 'corn') F.cornTotal = (F.cornTotal || 0) + n + extra; // lifetime corn: unlocks the Theater's popcorn maker
    Object.assign(p.f, { crop: null, t: 0, water: 0, ripe: 0 });
    renderPanel();
  });
  function enqueue(a, action) {
    if (action.p.by && action.p.by !== a) return false;
    action.p.by = a;
    a.queue.push(action);
    return true;
  }
  const busy = a => a.cur || a.queue.length;

  // a crop is only planted if it will be ripe and picked before the farm stops for the day:
  // 8 pm normally, or the end of the day with the Night shift
  function inTime(crop) {
    const d = game.dayInfo?.();
    if (!d || d.phase !== 'open' || !d.dayLen) return true;
    const end = (F.night ? 1 : 0.9) * d.dayLen, now = d.frac * d.dayLen;
    return now + CROPS[crop].time / (game.warehouse?.()?.growBoost?.() || 1) + 4 <= end;
  }
  // Farmhands: harvest first, then water, then replant each field with its own crop.
  function handAI(a) {
    if (busy(a)) return;
    const free = p => plotOn(p) && !p.by;
    let p = plots.find(p => free(p) && p.f.ripe && (barnTotal() < barnCap() || whTakes()));
    if (p) return enqueue(a, actHarvest(p));
    p = !F.sprinkler && plots.find(p => free(p) && p.f.crop && !p.f.ripe && p.f.water <= 2);
    if (p) return enqueue(a, actWater(p));
    p = plots.find(p => free(p) && !p.f.crop && p.f.plan && S.cash >= CROPS[p.f.plan].seed + 20 && inTime(p.f.plan)); // keeps a little cash back
    if (p) enqueue(a, actPlant(p, p.f.plan));
  }

  // The Foreman covers every field job, gives unplanned fields a crop, and drives loads with no Trucker.
  function foremanAI(a) {
    if (busy(a)) return;
    for (const p of plots) if (plotOn(p) && !p.f.plan) {
      // every third field feeds the Trattoria once it's open; a restaurant running low gets fast crops
      if (S.trattoria?.open && p.i % 3 === 2) p.f.plan = freshAt('trattoria') < FRESH_CAP / 3 ? 'wheat' : 'grapes';
      else p.f.plan = S.fresh < FRESH_CAP / 3 ? 'beans' : 'avocados';
    }
    handAI(a);
  }
  // The Market vendor sells what the Cantina can't take.
  let vendT = 0;
  function vendorSell(dt) {
    vendT -= dt;
    if (vendT > 0) return;
    vendT = VENDOR_EVERY;
    // the Cantina gets first pick: keep back what it has room for (two loads if hauling is automatic, one if you drive)
    const auto = S.staff?.trucker || crew.foreman;
    const keep = d => Math.min(Math.max(0, roomAt(d)), auto ? TRUCK_LOAD * 2 : TRUCK_LOAD);
    const c = CROP_KEYS.filter(k => F.barn[k] && destTotal(forOf(k)) > keep(forOf(k))).sort((x, y) => CROPS[y].sell - CROPS[x].sell)[0]; // dearest first
    if (!c) return;
    F.barn[c]--;
    vendBag += CROPS[c].sell * priceMul();
    if (vendBag >= 10) { const n = Math.round(vendBag); S.cash += n; stats.sold += n; vendBag = 0; popup(MARKET, `+${money(n)}`, 'good'); if (!active) game.income?.(n, 'Farm'); game.refresh(); }
  }
  let vendBag = 0;

  // ---------- hauling and selling ----------
  // Take produce out of the barn, biggest piles first.
  function takeFromBarn(n, d) {
    let got = 0;
    const mine = CROP_KEYS.filter(c => forOf(c) === d);
    while (got < n && destTotal(d) > 0) {
      const c = mine.reduce((a, b) => (F.barn[b] > F.barn[a] ? b : a));
      F.barn[c]--; got++;
    }
    return got;
  }
  function startHaul(d = bestDest()) {
    const room = roomAt(d);
    if (trip > 0 || room <= 0 || !destTotal(d)) return false;
    const n = takeFromBarn(Math.min(TRUCK_LOAD, room), d);
    truck.userData.load = n;
    truck.userData.dest = d;
    crates.clear();
    for (let i = 0; i < Math.min(6, Math.ceil(n / 2)); i++) k.S.box(crates, 0.5, 0.4, 0.5, C.woodLight, -1.2 + (i % 3) * 0.6, 1.7, i < 3 ? -0.3 : 0.3);
    trip = TRIP;
    renderPanel();
    return true;
  }
  function sell(c) {
    const n = F.barn[c];
    if (!n) return;
    const cash = Math.round(n * CROPS[c].sell * priceMul());
    F.barn[c] = 0;
    S.cash += cash; stats.sold += cash;
    popup(MARKET, `+${money(cash)}`, 'good');
    game.refresh(); game.save(); renderPanel();
  }

  // ---------- the south fields and the Hayride (with the Food Warehouse) ----------
  const annex = new THREE.Group(); world.add(annex);
  function buildAnnex() {
    annex.clear();
    const post = (x, z) => k.box(annex, 0.2, 1.0, 0.2, C.paper, x, 0, z);
    if (!wh()) {
      for (let x = -14.6; x <= 14.6; x += 1.95) post(x, 10.8);
      k.S.box(annex, 29.4, 0.12, 0.1, C.paper, 0, 0.7, 10.8, { edges: false });
      hay.g.visible = false;
      return;
    }
    k.S.box(annex, 30, 0.6, 14, C.grass, 0, -0.6, 17.8, { edges: false }).castShadow = false;
    k.S.box(annex, 30.2, 0.4, 14.2, 0x6b4a2b, 0, -1.0, 17.8);
    for (let x = -14.6; x <= 14.6; x += 1.95) post(x, 24.8);
    for (let z = 12.4; z <= 24; z += 1.95) { post(-14.8, z); post(14.8, z); }
    k.S.box(annex, 29.4, 0.12, 0.1, C.paper, 0, 0.7, 24.8, { edges: false });
    for (const x of [-14.8, 14.8]) k.S.box(annex, 0.1, 0.12, 14, C.paper, x, 0.7, 17.8, { edges: false });
    k.S.box(annex, 3.4, 0.04, 13.6, 0xc8a26b, 6.0, 0, 17.6, { edges: false }).castShadow = false; // the lane runs on
    for (const [x, z, sc] of [[12.6, 21.5, 1.1], [-13.6, 24, 0.9], [10.2, 23.4, 0.8]]) k.S.tree(annex, x, z, sc);
    if (F.hayride) {
      // the loop track around the south fields, and the boarding platform by the lane
      for (let i = 0; i < LOOP.length - 1; i++) {
        const [x0, z0] = LOOP[i], [x1, z1] = LOOP[i + 1];
        k.S.box(annex, Math.abs(x1 - x0) + 1.1, 0.05, Math.abs(z1 - z0) + 1.1, 0xb08a55, (x0 + x1) / 2, 0, (z0 + z1) / 2, { edges: false }).castShadow = false;
      }
      k.S.box(annex, 1.2, 0.35, 4.0, C.woodLight, 4.0, 0, 13.4);
      for (const z of [11.6, 15.2]) k.S.box(annex, 0.12, 2.2, 0.12, C.wood, 4.4, 0, z);
      k.sign(annex, `HAYRIDE ${money(RIDE_PRICE)}`, 2.6, 0.5, 4.4, 2.4, 13.4, { bg: '#f2c94c', fg: '#7c2d12' }).rotation.y = Math.PI / 2;
      for (const [x, z] of [[-6.9, 16.6], [-2.7, 16.6], [8.6, 18.6]]) k.S.cyl(annex, 0.55, 0.55, 0.9, C.tan, x, 0, z, 10).rotation.z = Math.PI / 2;
    }
    hay.g.visible = !!F.hayride;
  }
  // the tractor and two hay wagons with riders sitting on bales
  const RIDER_SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899, 0x64748b];
  const hay = { g: new THREE.Group(), tractor: new THREE.Group(), wagons: [], driver: null, s: 0, state: 'load', t: 0, riders: 0, q: [], walkers: [], spawnT: 2, bag: 0, bagT: 10 };
  (function buildHayride() {
    const T = hay.tractor;
    k.S.box(T, 1.2, 0.8, 2.0, 0x15803d, 0, 0.4, 0.2);
    k.S.box(T, 1.0, 0.9, 0.9, 0x15803d, 0, 0.9, -0.5);
    k.S.cyl(T, 0.08, 0.08, 0.8, 0x1f2937, 0.3, 1.2, 0.8, 6);
    for (const x of [-0.75, 0.75]) {
      const w = k.cyl(T, 0.62, 0.62, 0.3, 0x1f2937, x, 0.62, -0.5, 12); w.rotation.z = Math.PI / 2; w.position.y = 0.62;
      const f = k.cyl(T, 0.36, 0.36, 0.24, 0x1f2937, x, 0.36, 0.9, 10); f.rotation.z = Math.PI / 2; f.position.y = 0.36;
    }
    hay.driver = person(0xb91c1c, C.gold); scene.remove(hay.driver); hay.driver.scale.setScalar(0.85); hay.driver.position.set(0, 0.55, -0.6); T.add(hay.driver);
    hay.driver.visible = F.staff.hayride > 0;
    hay.g.add(T);
    for (let i = 0; i < 2; i++) {
      const w = new THREE.Group(), seated = [];
      k.S.box(w, 1.5, 0.2, 2.4, C.wood, 0, 0.55, 0);
      for (const x of [-0.72, 0.72]) k.S.box(w, 0.08, 0.45, 2.4, C.woodLight, x, 0.75, 0, { edges: false });
      for (const z of [-0.8, 0, 0.8]) k.S.box(w, 1.2, 0.35, 0.5, C.tan, 0, 0.75, z, { edges: false });
      for (const z of [-0.9, 0.9]) { const wl = k.cyl(w, 0.32, 0.32, 1.6, 0x1f2937, 0, 0.32, z, 10); wl.rotation.z = Math.PI / 2; wl.position.y = 0.32; }
      for (let j = 0; j < WAGON_SEATS; j++) {
        const m = new THREE.Group();
        k.S.box(m, 0.4, 0.5, 0.3, RIDER_SHIRTS[(i * 7 + j) % RIDER_SHIRTS.length], 0, 0, 0, { edges: false });
        k.S.ball(m, 0.18, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][j % 4], 0, 0.66, 0);
        m.position.set(j % 2 ? 0.35 : -0.35, 1.1, -0.95 + Math.floor(j / 2) * 0.62);
        m.visible = false; w.add(m); seated.push(m);
      }
      hay.g.add(w); hay.wagons.push({ g: w, seated });
    }
    world.add(hay.g);
  })();
  const segLen = LOOP.slice(1).map(([x, z], i) => Math.hypot(x - LOOP[i][0], z - LOOP[i][1]));
  const LOOP_LEN = segLen.reduce((a, b) => a + b, 0);
  function loopAt(s) {
    s = ((s % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
    for (let i = 0; i < segLen.length; i++) {
      if (s <= segLen[i]) { const [x0, z0] = LOOP[i], [x1, z1] = LOOP[i + 1], f = s / segLen[i]; return { x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, rot: Math.atan2(x1 - x0, z1 - z0) }; }
      s -= segLen[i];
    }
    return { x: LOOP[0][0], z: LOOP[0][1], rot: 0 };
  }
  function placeHay() {
    [hay.tractor, ...hay.wagons.map(w => w.g)].forEach((g, i) => { const at = loopAt(hay.s - i * 2.7); g.position.set(at.x, 0, at.z); g.rotation.y = at.rot; });
  }
  const RIDER_IN = V(15.6, 1.4), LANE_TOP = V(6.4, 1.4);
  const qSpot = i => V(i < 14 ? 5.4 : 6.6, 15.0 - (i % 14) * 0.75);
  function rider(x, z) {
    const m = person(RIDER_SHIRTS[Math.floor(Math.random() * RIDER_SHIRTS.length)], [C.gold, C.red, 0x1f2937][Math.floor(Math.random() * 3)]);
    m.scale.setScalar(0.9); m.position.set(x, 0, z); scene.add(m);
    return { mesh: m, path: [] };
  }
  function walkR(r, dt) {
    if (!r.path.length) return true;
    const t = r.path[0], m = r.mesh, dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz), st = 3.2 * dt;
    if (d <= st) { m.position.set(t.x, 0, t.z); r.path.shift(); } else { m.position.x += dx / d * st; m.position.z += dz / d * st; m.rotation.y = Math.atan2(dx, dz); }
    return !r.path.length;
  }
  // the end-of-day sweep: the people still waiting for the hayride go home
  function closeOut() { for (const r of hay.q) scene.remove(r.mesh); hay.q.length = 0; }
  function hayTick(dt) {
    if (!F.hayride || !wh()) return;
    const on = F.staff.hayride > 0;
    // riders come in from the road and queue on the lane by the platform
    if (on && dt > 0 && game.dayInfo?.()?.doors) { // no new riders after last call
      hay.spawnT -= dt;
      if (hay.spawnT <= 0) {
        const m = (0.65 + 0.08 * (S.rep || 0) + 0.06 * F.stars) * (game.isUnlocked?.('busstation') ? 1.08 : 1) * (game.isUnlocked?.('hotel') ? 1.05 : 1) * (S.city?.festival > 0 ? 1.2 : 1);
        hay.spawnT = (1.75 / m) * (0.6 + Math.random() * 0.8);
        if (hay.q.length < RIDE_Q) { const r = rider(RIDER_IN.x, RIDER_IN.z); hay.q.push(r); r.path = [LANE_TOP, V(5.4, 4), qSpot(hay.q.length - 1)]; }
      }
    }
    hay.q.forEach((r, i) => { if (!r.path.length && r.mesh.position.distanceTo(qSpot(i)) > 0.05) r.path = [qSpot(i)]; walkR(r, dt); });
    for (const r of [...hay.walkers]) if (walkR(r, dt)) { scene.remove(r.mesh); hay.walkers.splice(hay.walkers.indexOf(r), 1); }
    const seatAll = () => hay.wagons.forEach((w, i) => w.seated.forEach((m, j) => { m.visible = i * WAGON_SEATS + j < hay.riders; }));
    if (hay.state === 'load') {
      hay.s = 0;
      if (on && dt > 0) {
        hay.t += dt;
        const head = hay.q[0];
        if (head && !head.path.length && hay.riders < WAGON_SEATS * 2 && hay.t > 0.35) {
          // board: pay and sit down on a bale
          hay.t = 0; hay.q.shift(); scene.remove(head.mesh); hay.riders++;
          S.cash += RIDE_PRICE; stats.hayride += RIDE_PRICE; stats.riders++; hay.bag += RIDE_PRICE;
          seatAll(); game.refresh();
        }
        if (hay.riders >= WAGON_SEATS * 2 || (hay.riders && hay.t > 5)) { hay.state = 'ride'; hay.t = 0; popup(V(4.0, 13.4), `+${money(hay.riders * RIDE_PRICE)}`, 'good'); }
      }
    } else if (hay.state === 'ride') {
      hay.s += RIDE_SPEED * dt;
      if (hay.s >= LOOP_LEN) { hay.s = 0; hay.state = 'unload'; hay.t = 0; }
    } else if (hay.state === 'unload') {
      hay.t += dt;
      if (hay.t > 0.25 && hay.riders > 0) {
        hay.t = 0; hay.riders--; seatAll();
        const r = rider(4.0, 12 + Math.random() * 2.6); r.path = [V(6.8, r.mesh.position.z), V(6.8, 1.4), RIDER_IN]; hay.walkers.push(r);
      }
      if (!hay.riders && hay.t > 0.6) { hay.state = 'load'; hay.t = 0; }
    }
    placeHay();
    hay.bagT -= dt;
    if (hay.bagT <= 0) { hay.bagT = 10; if (hay.bag && !active) game.income?.(hay.bag, 'Farm'); hay.bag = 0; }
  }

  // ---------- input ----------
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'gate') { gateClick(); return; }
    // clicking a field selects it so you can choose its crop; the farmhands do the work
    const p = a.p, f = p.f;
    select(p);
  }
  function select(p) { sel = p; selRing.visible = true; selRing.position.set(p.x, 0.28, p.z); renderPanel(); }
  // Set what a field grows; an empty field gets planted right away.
  function setPlan(p, crop) {
    p.f.plan = crop;
    game.save();
  }
  const ringGeo = new THREE.RingGeometry(1.9, 2.15, 40); ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  const selRing = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.45, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0f9d8a }));
  selRing.visible = false; scene.add(selRing);
  function hover(hit) {
    const a = hit?.userData.act;
    ring.visible = !!a;
    if (a) ring.position.set(a.p.x, 0.3, a.p.z);
  }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null) return;
    const o = label(text, `pop ${cls}`);
    o.position.set(pos.x, 2.6, pos.z);
    scene.add(o); pops.push({ o, t: 1.3 });
  }
  const toastEl = document.getElementById('ftoast');
  let toastT = 0;
  function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.4; }

  // ---------- panel ----------
  const freshStats = () => ({ harvested: 0, sold: 0, spent: 0, hauled: 0, spoiled: 0, dryT: 0, growT: 0, toWh: 0, hayride: 0, riders: 0 });
  let stats = freshStats();
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  // where the truck is: on the way there, or how long until it is back in the yard
  const etaText = (t, idle) => (t <= 0 ? idle : t > TRIP / 2 ? `Arrives in ${Math.ceil(t - TRIP / 2)}s` : `Back in ${Math.ceil(t)}s`);
  // every upgrade, with its next price (null once it is bought)
  const upRows = () => [
    ['plots', 'More fields', PLOT_COST[F.plots] ?? null, `${plotCount()} fields${F.plots < 3 ? ` &middot; next: ${PLOT_SIZE[F.plots + 1]}${F.plots === 2 ? ', the south fields' : ''}` : ''}`, F.plots === 2 && !wh()],
    ['sprinkler', 'Sprinklers', F.sprinkler ? null : SPRINKLER_COST, F.sprinkler ? 'Fields never dry out' : 'Fields never need watering'],
    ['hayride', 'Hayride', F.hayride ? null : HAYRIDE_COST, F.hayride ? `A tractor pulls riders around the south fields at ${money(RIDE_PRICE)} a ride` : `A tractor pulls two hay wagons of riders around the south fields. Riders pay ${money(RIDE_PRICE)}. Needs a Hayride driver`, !wh()],
    ['night', 'Night shift', F.night ? null : NIGHT_COST, 'Farmhands, the foreman, the vendor and the Trucker keep working after 8 pm, right up to the end of the day', !uniOpen() && 'Needs the University'],
    ['organic', 'Organic produce', F.organic ? null : ORGANIC_COST, 'Certified organic: the market pays double for everything it sells', decorN() < 5 && `Needs 5 City Hall decorations (${Math.min(decorN(), 5)} / 5)`],
    ['barnUp', 'Bigger barn and cold room', BARN_COST[F.barnUp] ?? null, `Holds ${barnCap()}, market pays +${Math.round(BARN_PRICE * 100 * F.barnUp)}%${F.barnUp < 2 ? ` &middot; next: holds ${BARN_SIZE[F.barnUp + 1]}, market +${Math.round(BARN_PRICE * 100 * (F.barnUp + 1))}%` : ''}`],
  ];
  function renderPanel() {
    if (!$('fseeds')) return;
    const plan = sel?.f.plan;
    $('fseltitle').textContent = sel ? `Field ${sel.i + 1}${sel.f.crop ? ` · growing ${CROPS[sel.f.crop].name.toLowerCase()}` : ' · empty'}` : 'Pick a field';
    $('fseeds').innerHTML = !sel ? '<div class="sub">Click a field to choose what it grows. Each field keeps its crop and gets replanted with it after every harvest.</div>'
      : CROP_KEYS.filter(cropOn).map(id => {
      const c = CROPS[id];
      return `<button class="seed ${plan === id ? 'on' : ''}" data-seed="${id}" aria-pressed="${plan === id}">
        <i style="background:#${c.fruit.toString(16).padStart(6, '0')}"></i><b>${c.name}</b>
        <span>Seed ${money(c.seed)} &middot; ready in ${c.time}s &middot; ${c.yield} crates &middot; market $${c.sell.toFixed(c.sell % 1 ? 1 : 0)} each &middot; ${c.for === 'mill' ? 'fish feed at the Animal Farm mill' : `${c.for ? 'Trattoria' : 'Cantina'} ingredient`}</span></button>`;
      }).join('') + `<div class="sub" style="margin:4px 0">Each harvest goes to the barn. Your truck takes crates to the restaurant as fresh ingredients (dishes sell for more); the market stall sells the rest. <b>Variety pays:</b> every different Cantina crop in your fields adds 5% to fresh dishes, up to +30% (now +${Math.round(freshBonus(S) * 100)}%).</div>` + `<button class="hire allf" id="fall" ${plan ? '' : 'disabled'}>Grow ${plan ? CROPS[plan].name.toLowerCase() : 'this'} in every field</button>`;
    $('fseeds').querySelectorAll('[data-seed]').forEach(b => b.onclick = () => { setPlan(sel, b.dataset.seed); renderPanel(); });
    if ($('fall')) $('fall').onclick = () => {
      plots.filter(plotOn).forEach(p => { p.f.plan = plan; });
      game.save(); toast(`Every field will grow ${CROPS[plan].name.toLowerCase()} from its next planting`); renderPanel();
    };

    $('fbarn').innerHTML = `<div class="rrow"><span class="grow">In the barn</span><b>${barnTotal()} / ${barnCap()}</b></div>
      <div class="meter"><div style="width:${(barnTotal() / barnCap()) * 100}%"></div></div>
      ${CROP_KEYS.filter(c => F.barn[c]).map(c => `<div class="srow"><div class="grow"><b>${CROPS[c].name}</b> <span class="cnt">&times;${F.barn[c]}</span>
        <div class="sub">Market pays ${money(F.barn[c] * CROPS[c].sell * priceMul())}</div></div><button class="hire" data-sell="${c}">Sell</button></div>`).join('')}
      ${DESTS.filter(d => d === 'cantina' || S.trattoria?.open).map(d => `<div class="srow"><div class="grow"><b>At the ${DEST_NAME[d]}</b> <span class="cnt">${freshAt(d)} / ${FRESH_CAP} fresh</span>
        <div class="sub">${d === 'trattoria' ? 'Wheat and grapes. ' : ''}Dishes cooked with farm produce sell for ${Math.round((d === 'cantina' ? freshBonus(S) : FRESH_BONUS) * 100)}% more</div></div>
        ${d === 'trattoria' && trattDriver() ? `<span class="hired feta" data-d="tt">${etaText(tt.trip, 'Driver hauls')}</span>`
          : S.staff?.trucker ? `<span class="hired feta" data-d="c">${etaText(trip, 'Trucker hauls')}</span>`
          : trip > 0 ? `<span class="hired feta" data-d="c">${etaText(trip, 'Truck hauls')}</span>` : `<button class="hire" data-haul="${d}" ${destTotal(d) && roomAt(d) > 0 ? '' : 'disabled'}>Send truck</button>`}</div>`).join('')}
      <div class="rsub">${S.staff?.trucker ? 'Your Trucker drives a load whenever the barn has 5 crates and a restaurant has room.' : 'Click Send truck to drive up to 10 crates over. Hire a Trucker (at the Cantina) and they drive loads on their own.'}${S.trattoria?.open && !trattDriver() ? ' The Trattoria can hire its own truck driver too.' : ''}</div>`;
    $('fbarn').querySelectorAll('[data-sell]').forEach(b => b.onclick = () => sell(b.dataset.sell));
    $('fbarn').querySelectorAll('[data-haul]').forEach(b => b.onclick = () => { startHaul(b.dataset.haul); renderPanel(); });

    $('fstaff').innerHTML = FARM_STAFF.map(s => {
      const n = F.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-hire="${s.id}"`, price, `${max > 1 && n ? '2nd &middot; ' : ''}${money(price)}`)}</div>`;
    }).join('');
    $('fstaff').querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.hire); if (m) toast(m); });

    const ups = upRows();
    $('fups').innerHTML = ups.map(([id, name, price, sub, locked]) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>
      ${price == null ? '<span class="hired">Done</span>' : locked ? `<span class="lockd">${typeof locked === 'string' ? locked : 'Needs the Food Warehouse'}</span>` : btn(`data-up="${id}"`, price)}</div>`).join('');
    $('fups').querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
      const id = b.dataset.up;
      const row = upRows().find(r => r[0] === id), price = row?.[2];
      if (price == null || row[4] || S.cash < price) return;
      if ((id === 'hayride' || (id === 'plots' && F.plots === 2)) && !wh()) return;
      S.cash -= price;
      if (id === 'sprinkler' || id === 'hayride' || id === 'night' || id === 'organic') F[id] = 1; else F[id]++;
      plots.forEach(buildPlot); buildAnnex();
      toast('Upgrade done');
      game.refresh(); game.save(); renderPanel();
    });
    lastCash = S.cash;
  }
  function hire(id) {
    const s = FARM_STAFF.find(x => x.id === id);
    const price = s.cost[F.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; F.staff[id]++;
    spawnStaff(id);
    if (id === 'hayride') hay.driver.visible = true;
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Farm`;
  }
  const jobs = () => FARM_STAFF.map(s => ({ ...s, n: F.staff[s.id], price: s.cost[F.staff[s.id]], lock: lockReason(s) }));
  // end of the city day: the rating moves halfway toward how today went
  function takeDayStats() {
    const s = stats, starsWas = F.stars, worked = s.growT + s.dryT;
    const target = 3.2 + Math.min(0.8, s.harvested / 60) - Math.min(1, s.spoiled * 0.3 * 6 / Math.max(6, plots.filter(plotOn).length)) - (worked ? Math.min(1.2, (s.dryT / worked) * 2.5) : 0)
      + 0.2 * (F.sprinkler ? 1 : 0) + 0.15 * (F.staff.farmhand > 0) + 0.15 * (F.staff.foreman > 0) + 0.1 * (F.barnUp || 0);
    if (worked || s.harvested) F.stars = Math.max(1, Math.min(5, F.stars + (target - F.stars) * 0.5));
    stats = freshStats();
    return { ...s, stars: F.stars, starsWas };
  }
  const wages = () => FARM_STAFF.reduce((a, s) => a + s.wage * F.staff[s.id], 0);
  let lastCash = null, uiT = 0;
  function updatePanel() {
    if (!$('fsum')) return;
    const growing = plots.filter(p => plotOn(p) && p.f.crop && !p.f.ripe).length;
    const ripe = plots.filter(p => plotOn(p) && p.f.ripe).length;
    const dry = plots.filter(p => plotOn(p) && p.f.crop && !p.f.ripe && p.f.water <= 0 && !F.sprinkler).length;
    $('fstars').innerHTML = `${'&#9733;'.repeat(Math.round(F.stars))}${'&#9734;'.repeat(5 - Math.round(F.stars))} Farm rating ${F.stars.toFixed(1)} &middot; watered fields and no spoiled crops raise it; market pays ${Math.round(priceMul() * 100)}%`;
    $('fsum').innerHTML = `${growing} growing &middot; ${ripe} ready${dry ? ` &middot; <b style="color:var(--coral)">${dry} need water</b>` : ''}`;
    if (S.cash !== lastCash) renderPanel();
  }

  // ---------- update ----------
  function plotTag(p) {
    const f = p.f, el = p.tag.element;
    // just a bar over each field: green while it grows, grey while it is dry, red counting down once it is ripe and will spoil
    let html = '';
    if (plotOn(p) && f.crop) {
      const c = CROPS[f.crop];
      if (f.ripe) html = `<div class="pbar rot"><i style="width:${Math.max(0, 1 - f.ripe / SPOIL_AFTER) * 100}%"></i></div>`;
      else html = `<div class="pbar ${f.water <= 0 && !F.sprinkler ? 'dry' : ''}"><i style="width:${(f.t / c.time) * 100}%"></i></div>`;
    }
    p.tag.visible = !!html;
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  }
  let active = false;
  const daytime = () => game.dayRunning?.() ?? true;
  // closing time: from 8 pm nobody starts a new job; they finish what they're doing and head back to the farmhouse
  const openNow = () => (game.dayInfo?.()?.doors ?? true) || !!F.night; // the Night shift keeps everyone working until the day ends
  function update(dt) {
    clockT += dt;
    // the farm works on the city's day: nothing grows overnight or before the day starts
    if (!daytime()) dt = 0;
    for (const p of plots) {
      const f = p.f;
      if (!plotOn(p) || !f.crop) continue;
      if (f.ripe) {
        f.ripe += dt;
        if (f.ripe >= SPOIL_AFTER) {
          stats.spoiled++;
          Object.assign(f, { crop: null, t: 0, water: 0, ripe: 0 });
        }
      } else if (F.sprinkler || f.water > 0) {
        f.t += dt * (game.warehouse?.()?.growBoost?.() || 1); stats.growT += dt; // the warehouse's fast-growth contract halves the time
        if (!F.sprinkler) f.water -= dt;
        if (f.t >= CROPS[f.crop].time) f.ripe = 0.001;
      } else stats.dryT += dt;
    }
    // trucking
    if (trip > 0) {
      trip -= dt;
      const half = TRIP / 2;
      const out = trip > half ? (TRIP - trip) / half : trip / half; // 0 → 1 → 0
      truck.position.set(TRUCK_HOME.x + out * 9, 0, TRUCK_HOME.z);
      truck.rotation.y = trip > half ? 0 : Math.PI;
      if (trip <= half && truck.userData.load) {
        addFresh(truck.userData.dest, truck.userData.load);
        stats.hauled += truck.userData.load;
        truck.userData.load = 0; crates.clear();
      }
      if (trip <= 0) { trip = 0; truck.position.copy(TRUCK_HOME); truck.rotation.y = 0; renderPanel(); }
    } else if (S.staff?.trucker && openNow() && haulable(bestDest()) >= 5) startHaul(); // only a hired Trucker drives on their own; otherwise you send the truck
    // the Trattoria's driver
    truck2.visible = trattDriver() || tt.trip > 0;
    if (tt.trip > 0) {
      tt.trip -= dt;
      const half = TRIP / 2, out = tt.trip > half ? (TRIP - tt.trip) / half : tt.trip / half;
      truck2.position.set(TRUCK2_HOME.x + out * 9, 0, TRUCK2_HOME.z);
      truck2.rotation.y = tt.trip > half ? 0 : Math.PI;
      if (tt.trip <= half && tt.load) {
        addFresh('trattoria', tt.load);
        stats.hauled += tt.load;
        game.trattoria?.()?.delivery?.(tt.load); // the driver carries the crates into the dispensa
        tt.load = 0; crates2.clear();
      }
      if (tt.trip <= 0) { tt.trip = 0; truck2.position.copy(TRUCK2_HOME); truck2.rotation.y = 0; renderPanel(); }
    } else if (dt > 0 && openNow() && trattDriver() && haulable('trattoria') >= 5) {
      const n = takeFromBarn(Math.min(TRUCK_LOAD, roomAt('trattoria')), 'trattoria');
      if (n) {
        tt.load = n; tt.trip = TRIP;
        for (let i = 0; i < Math.min(6, Math.ceil(n / 2)); i++) k.S.box(crates2, 0.5, 0.4, 0.5, C.woodLight, -1.2 + (i % 3) * 0.6, 1.7, i < 3 ? -0.3 : 0.3);
        renderPanel();
      }
    }
    truck2Tag.visible = tt.trip > 0 && active;
    if (truck2Tag.visible) truck2Tag.element.innerHTML = `<div class="sn">${tt.trip > TRIP / 2 ? `To the Trattoria · ${Math.ceil(tt.trip - TRIP / 2)}s` : `Coming back · ${Math.ceil(tt.trip)}s`}</div>`;
    if (active) $('fbarn')?.querySelectorAll('.feta').forEach(el => { const t = el.dataset.d === 'tt' ? tt.trip : trip; const txt = etaText(t, el.dataset.d === 'tt' ? 'Driver hauls' : S.staff?.trucker ? 'Trucker hauls' : 'Truck hauls'); if (el.textContent !== txt) el.textContent = txt; });
    truckTag.visible = trip > 0 && active;
    if (truckTag.visible) truckTag.element.innerHTML = `<div class="sn">${trip > TRIP / 2 ? `To the ${DEST_NAME[truck.userData.dest || 'cantina']} · ${Math.ceil(trip - TRIP / 2)}s` : `Coming back · ${Math.ceil(trip)}s`}</div>`;

    hayTick(dt);
    if (openNow()) {
      for (const h of hands) handAI(h);
      if (dt > 0 && crew.foreman) foremanAI(crew.foreman);
      if (dt > 0 && crew.vendor) vendorSell(dt);
    }
    for (const a of actors) updActor(a, dt);
    if (!active) return;
    for (const p of plots) { drawPlants(p); plotTag(p); }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t -= 1 / 60; p.o.position.y += 0.015;
      if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); }
    }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); game.refresh(); }
  }
  plots.forEach(buildPlot); buildAnnex(); placeHay();
  let annexWas = wh();
  function enter() {
    if (wh() !== annexWas) { annexWas = wh(); buildAnnex(); plots.forEach(buildPlot); } active = true; renderPanel(); updatePanel(); }
  function leave() { active = false; ring.visible = false; game.save(); }
  function alert() {
    if (!crewReady()) return { text: 'Hire a farmhand to work the fields', bad: true };
    const ripe = F.fields.filter(f => f.crop && f.ripe > 0);
    if (ripe.some(f => f.ripe > SPOIL_AFTER * 0.6)) return { text: 'Ripe crops are about to spoil: hire another farmhand', bad: true };
    if (ripe.length && barnTotal() >= barnCap() && !whTakes()) return { text: 'The barn is full: sell produce or harvests stop', bad: true };
    const dry = F.fields.filter(f => f.crop && !f.ripe && f.water <= 0).length;
    if (dry >= 2 && !F.sprinkler) return { text: `${dry} fields are dry and have stopped growing`, bad: false };
    return null;
  }
  return { buys: () => upRows().map(r => r[2] == null), peek: () => stats, scene, hits: () => hits, update, click, hover, enter, leave, hire, jobs, wages, takeDayStats, alert, closeOut, busy: () => hay.q.length + hay.riders + hay.walkers.length, zoom: 1.9 };
}
