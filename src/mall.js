import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { makeKit } from './kit.js';
import { branchKiosk } from './kiosk.js';
import { dealRows, buyDeal, has, WH_DEAL } from './deals.js';
const ML_DEALS = [WH_DEAL(40000, 'Food court ingredients and sushi fish')];

// The Shopping Mall, seen from the front like a doll's house cut open: Floor 1 and Floor 2 are stacked with an open
// atrium in front of Floor 2's walkway, and Halloway's department store fills both floors at the right-hand end.
// The food court is its own hall, reached through the archway on Floor 1. Shops are only their front windows: shoppers
// walk in through the door, disappear, and come out with a bag. Shops are leased to tenants (fit-out, then daily rent
// plus a share of sales); the Arcade, the sushi bar, the playground, the kiosks and the food court counters are yours to run.
const DAY_LEN = 150;
const H2 = 9;                    // Floor 2's floor height
const RAIL = -1.5;               // Floor 2's walkway runs from the shop fronts to the glass rail; in front of it is the open atrium
const ZW = -5;                   // the shop fronts
const FX = 120;                  // the food court hall sits off to the side
const UNIT_X = [-29.6, -23.2, -16.8, -10.4, -4.0], UNIT_W = 6.2;
const ARCADE = { x: 4, w: 9.2 }, SUSHI = { x: 14.5, w: 11 }, ARCH = { x: 22.4, w: 4 }, ESC = { x0: 24.8, x1: 31 }, HALL = { x: 36.75, w: 10.5 };
const PLAY = { x: 6, w: 13.2 }, ENTRY_X = -40;

// tenants: fit-out, daily rent, share of sales, draw (how many shoppers it pulls), average spend per shopper
export const SHOPS = [
  { id: 'threads', name: 'Everyday Threads', lvl: 0, fit: 30000, rent: 180, share: 0.05, draw: 2, spend: 35, col: '#3b82f6', look: 'clothes' },
  { id: 'maison', name: 'Maison Lumière', lvl: 0, fit: 160000, rent: 800, share: 0.09, draw: 3, spend: 220, col: '#111827', fg: '#f5d77a', look: 'lux', stars: 4 },
  { id: 'sports', name: 'Big Field Sports', lvl: 0, fit: 70000, rent: 350, share: 0.06, draw: 2, spend: 70, col: '#15803d', look: 'sports' },
  { id: 'pal', name: 'Stuff-a-Pal Workshop', lvl: 0, fit: 50000, rent: 260, share: 0.07, draw: 3, spend: 45, col: '#f472b6', look: 'bears' },
  { id: 'pixel', name: 'Pixel Grove', lvl: 0, fit: 120000, rent: 600, share: 0.06, draw: 4, spend: 300, col: '#e5e7eb', fg: '#111827', look: 'tech' },
  { id: 'outlet', name: 'Factory Outlet', lvl: 1, fit: 60000, rent: 340, share: 0.06, draw: 3, spend: 60, col: '#f59e0b', look: 'boxes', needs: 'factory', needName: 'the Factory' },
  { id: 'pets', name: 'Wild Things Pet Shop', lvl: 1, fit: 70000, rent: 380, share: 0.07, draw: 3, spend: 50, col: '#65a30d', look: 'pets', needs: 'zoo', needName: 'the Zoo' },
  { id: 'books', name: 'Campus Books', lvl: 1, fit: 60000, rent: 320, share: 0.06, draw: 2, spend: 30, col: '#7c2d12', look: 'books', needs: 'university', needName: 'the University' },
  { id: 'sail', name: 'Sea & Sail Outfitters', lvl: 1, fit: 90000, rent: 480, share: 0.07, draw: 3, spend: 120, col: '#0e7490', look: 'clothes', needs: 'cruise', needName: 'the Harbor' },
  { id: 'thrill', name: 'Thrill Zone Merch', lvl: 1, fit: 100000, rent: 520, share: 0.07, draw: 4, spend: 40, col: '#dc2626', look: 'boxes', needs: 'themepark', needName: 'the Theme Park' },
];
SHOPS.forEach((s, i) => { s.x = UNIT_X[i % 5]; });
const HALLS = [
  { id: 'hallG', name: "Halloway's ground floor", lvl: 0, fit: 300000, rent: 1400, share: 0.08, draw: 5, spend: 90 },
  { id: 'hallU', name: "Halloway's upper floor", lvl: 1, fit: 240000, rent: 1100, share: 0.08, draw: 4, spend: 90, after: 'hallG' },
];
HALLS.forEach(h => { h.x = HALL.x; });
const MACHINES = [
  { id: 'claw', name: 'Claw machine', cost: 6000, play: 2, col: 0xf472b6 },
  { id: 'race', name: 'Racing cabinets', cost: 16000, play: 3, col: 0xef4444 },
  { id: 'hockey', name: 'Air hockey', cost: 12000, play: 3, col: 0x22c55e },
  { id: 'dance', name: 'Dance game', cost: 20000, play: 4, col: 0xa855f7 },
  { id: 'vr', name: 'VR booth', cost: 50000, play: 8, col: 0x0ea5e9 },
];
MACHINES.forEach((m, i) => { m.x = ARCADE.x - 3.6 + i * 1.8; });
export const COUNTERS = [
  { id: 'dragon', name: 'Golden Dragon', food: 'Chinese', price: 11, fit: 60000, col: '#dc2626', fg: '#fde047' },
  { id: 'southern', name: 'Southern Fried', food: 'Southern chicken', price: 12, fit: 60000, col: '#b45309' },
  { id: 'spice', name: 'Spice Route', food: 'Indian', price: 13, fit: 70000, col: '#ea580c' },
  { id: 'olive', name: "Olive & Za'atar", food: 'Mediterranean', price: 12, fit: 60000, col: '#4d7c0f' },
  { id: 'burger', name: 'Big Stack Burgers', food: 'Burgers', price: 10, fit: 50000, col: '#facc15', fg: '#7f1d1d' },
  { id: 'scoops', name: 'Polar Scoops', food: 'Ice cream', price: 6, fit: 30000, col: '#7dd3fc', fg: '#1e3a8a' },
  { id: 'chippy', name: 'The Chippy', food: 'Fish and chips', price: 13, fit: 70000, col: '#1e3a8a' },
];
COUNTERS.forEach((c, i) => { c.x = FX - 30 + i * 7; });
const KIOSKS = {
  tea: { name: 'Bubble tea kiosk', cost: 30000, price: 6, lvl: 1, x: 21, z: -4.2, col: 0x8b5cf6, sign: 'BUBBLE TEA', clerk: 'teaclerk' },
  pretzel: { name: 'Pretzel Twist', cost: 20000, price: 5, lvl: 'food', x: FX + 19, z: -3.6, col: 0xb45309, sign: 'PRETZELS', clerk: 'pretzelclerk' },
  cookie: { name: 'Cookie Jar', cost: 16000, price: 4, lvl: 'food', x: FX + 25, z: -3.6, col: 0x92400e, sign: 'COOKIES', clerk: 'cookieclerk' },
};
export const ML_STAFF = [
  { id: 'janitor', name: 'Janitor', role: 'Keeps the floors clean and wipes food court tables. Opening crew', cost: [1000, 1600, 2400, 3200], wage: 20 },
  { id: 'security', name: 'Security guard', role: 'Stops shoplifting: one guard covers about 25 shoppers. Opening crew', cost: [1600, 2400, 3200], wage: 30 },
  { id: 'service', name: 'Customer service', role: 'The info desk: shoppers visit one more shop. Opening crew', cost: [1400], wage: 25 },
  { id: 'maint', name: 'Maintenance tech', role: 'Fixes the escalators when they break down', cost: [4000], wage: 35 },
  { id: 'leasing', name: 'Leasing agent', role: 'Signs the next tenant on their own each night, if you have twice the fit-out in cash', cost: [8000], wage: 60 },
  { id: 'attendant', name: 'Arcade attendant', role: 'Runs the token counter. Needed to open the Arcade', cost: [1200], wage: 25 },
  { id: 'tech', name: 'Arcade technician', role: 'Fixes broken arcade machines for free', cost: [3000], wage: 40 },
  { id: 'chef', name: 'Sushi chef', role: 'Keeps the belt full of plates. The first opens the sushi bar', cost: [2400, 4000], wage: 45 },
  { id: 'server', name: 'Sushi server', role: 'Clears plates and runs the till: diners eat faster', cost: [1200], wage: 22 },
  { id: 'playatt', name: 'Playground attendant', role: 'Watches 4 kids each. Needed to open the playground', cost: [1200, 1800, 2400], wage: 25 },
  { id: 'teaclerk', name: 'Bubble tea clerk', role: 'Runs the bubble tea kiosk', cost: [800], wage: 18, needs: 'tea' },
  { id: 'pretzelclerk', name: 'Pretzel clerk', role: 'Runs the pretzel kiosk', cost: [800], wage: 18, needs: 'pretzel' },
  { id: 'cookieclerk', name: 'Cookie clerk', role: 'Runs the cookie kiosk', cost: [800], wage: 18, needs: 'cookie' },
  { id: 'manager', name: 'Mall manager', role: 'Draws 10% more shoppers', cost: [16000], wage: 120, boss: true },
];
const GATE = ['janitor', 'security', 'service'];
const DECOR_UPS = ['greenery', 'fountain', 'banners', 'lights']; // the decoration upgrades
const COOK = { cost: [1800, 2800], wage: 30 }, CASHIER = { cost: 1000, wage: 22 };
const UPS = {
  esc2: [80000, 'Second escalator', 'More shoppers go up to Floor 2, and one escalator still runs when the other breaks'],
  sky: [60000, 'Skylights', 'Daylight over the atrium: a higher rating'],
  directory: [40000, 'Directory screens', 'Shoppers visit one more shop'],
  loyalty: [100000, 'Mall loyalty app', 'Every tenant sells 10% more'],
  decor: [50000, 'Holiday decorations', 'Lets you run a holiday sale every 10 days'],
  greenery: [30000, 'Atrium greenery', 'Palms in planters on Floor 1 and plant pots along the rail: 4% more shoppers, a higher rating'],
  fountain: [60000, 'Atrium fountains', 'Two fountains on Floor 1: 4% more shoppers, a higher rating', 'greenery'],
  banners: [44000, 'Hanging art and banners', 'Colourful banners and mobiles over the atrium: 4% more shoppers, a higher rating', 'greenery'],
  lights: [70000, 'Pendant lights and rail lights', 'Warm lights under Floor 2 and along the rail: 4% more shoppers, a higher rating', 'banners'],
  prize: [24000, 'Arcade prize counter', 'Players stay for more games'],
  station2: [30000, 'Second sushi chef station', 'Room for a second sushi chef'],
  seats: [16000, 'More sushi seats', '8 seats round the belt become 12'],
  booth: [50000, 'Sushi booth row', '6 more seats: 18 in all (needs more seats first)', 'seats'],
  gold: [40000, 'Gold plates', 'Premium $12 plates on the belt (needs the Food Warehouse cold room)'],
  slide: [20000, 'Slide tower', '2 more kids at the playground'],
  pit: [24000, 'Ball pit', '2 more kids'],
  climb: [30000, 'Climbing wall', '2 more kids'],
  party: [60000, 'Party room', 'A birthday party most days: $250 each'],
};
const TABLES = [10, 20, 30, 40], TABLE_COST = [30000, 60000, 100000];
const PLATES = [['green', 3, 0x22c55e], ['blue', 5, 0x3b82f6], ['red', 8, 0xef4444], ['gold', 12, 0xfacc15]];
const FISH = { n: 50, price: 150 };
const SEAT_POS = []; for (let i = 0; i < 9; i++) { SEAT_POS.push([SUSHI.x - 4 + i, -0.9, Math.PI]); SEAT_POS.push([SUSHI.x - 4 + i, -4.95, 0]); }
const SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899, 0x64748b, 0xf97316, 0xfde047];
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lvlY = l => (l === 1 ? H2 : 0);
function label(html, cls) { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return new CSS2DObject(el); }

// the camera looks straight at the shop fronts from a little above; a view centres on a point part way up its floor
const CAM_DIR = new THREE.Vector3(0, 0.55, 1).normalize();
const aim = (x, y, z) => V(x, 0, z - y * CAM_DIR.z / CAM_DIR.y);
const VIEWS = {
  f1: { name: 'Floor 1', center: aim(-8, 4.8, -1), fit: [100, 0], panX: [-26, 30] },
  f2: { name: 'Floor 2', center: aim(-8, H2 + 4.8, -3), fit: [100, 0], panX: [-26, 30] },
  food: { name: 'Food court', center: aim(FX - 4, 4.4, 1), fit: [100, 0], panX: [FX - 14, FX + 14] },
};

export function createMall(game) {
  const S = game.state;
  S.mall = { staff: {}, up: {}, shops: {}, machines: {}, kiosks: {}, fc: {}, tables: 0, fish: 40, stars: 2.5, lastSale: -99, saleDay: -1, ...(S.mall || {}) };
  const A = S.mall;
  A.deals ??= {};
  const whDeal = () => has(game, A.deals, ML_DEALS[0]);
  for (const s of ML_STAFF) A.staff[s.id] ??= 0;
  for (const c of COUNTERS) A.fc[c.id] ??= { own: 0, cook: 0, cashier: 0, combo: 0, kitchen: 0 };
  const crewReady = () => GATE.every(id => A.staff[id] > 0);
  const crewLeft = () => GATE.filter(id => !A.staff[id]).map(id => ML_STAFF.find(s => s.id === id).name.toLowerCase());
  const isUnl = id => !!game.isUnlocked?.(id);
  const daytime = () => game.dayRunning?.() ?? true;
  const closing = () => !!game.closing?.();
  const available = s => !s.needs || isUnl(s.needs);
  const shopOpen = s => !!A.shops[s.id] && A.shops[s.id] <= S.day;      // signed shops open the day after
  const arcadeOpen = () => A.staff.attendant > 0 && MACHINES.some(m => A.machines[m.id]);
  const sushiOpen = () => A.staff.chef > 0;
  const playOpen = () => A.staff.playatt > 0;
  const kioskOpen = id => !!A.kiosks[id] && A.staff[KIOSKS[id].clerk] > 0;
  const counterOpen = c => A.fc[c.id].own && A.fc[c.id].cook > 0 && A.fc[c.id].cashier > 0;
  const nTables = () => TABLES[A.tables];
  const nSeats = () => (A.up.booth ? 18 : A.up.seats ? 12 : 8);
  const kidCap = () => 4 * A.staff.playatt + 2 * ['slide', 'pit', 'climb'].filter(u => A.up[u]).length;
  const saleOn = () => A.saleDay === S.day;
  const whCold = () => !!S.warehouse?.up?.cold;
  let escBroken = 0; // seconds of repair left (or -1: waiting for you)

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe7f3);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc2ccd8, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(10, 30, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 30, bottom: -30 });
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(0, 6, -3); scene.add(sun.target);
  scene.add(sun);
  const sun2 = new THREE.DirectionalLight(0xffffff, 1.4); sun2.position.set(FX + 10, 30, 26); sun2.target.position.set(FX, 0, 0); scene.add(sun2, sun2.target);
  const k = makeKit(false);
  const world = new THREE.Group(); scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT); m.position.set(x, y + h / 2, z); m.userData.act = act; world.add(m); hits.push(m); return m; };
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe7f5, transparent: true, opacity: 0.35, roughness: 0.1 });

  // ---------- the building ----------
  (function build() {
    const X0 = -42, X1 = 43, W = X1 - X0, CX = (X0 + X1) / 2;
    k.S.box(world, W + 30, 0.3, 30, 0x9aa3ad, CX, -0.62, 12, { edges: false }).castShadow = false;        // street and pavement
    k.S.box(world, W + 30, 0.04, 3, 0xd6d3cd, CX, -0.32, 9.5, { edges: false }).castShadow = false;
    k.S.box(world, W, 0.32, 14, 0xf3efe6, CX, -0.32, 1, { edges: false }).castShadow = false;             // Floor 1
    for (let x = X0 + 2; x < X1; x += 4) k.S.box(world, 0.06, 0.02, 14, 0xe4ddcf, x, 0, 1, { edges: false }).castShadow = false;
    const WD = RAIL + 6.1, WZ = (RAIL - 6.1) / 2;
    k.S.box(world, W, 0.6, WD, 0xe7e2d6, CX, H2 - 0.6, WZ);                                             // Floor 2's walkway
    k.S.box(world, W, 0.02, WD - 0.2, 0xf3efe6, CX, H2, WZ, { edges: false }).castShadow = false;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(W, 1.1, 0.08), glass); rail.position.set(CX, H2 + 0.55, RAIL); world.add(rail);
    k.S.box(world, W, 0.1, 0.16, 0x94a3b8, CX, H2 + 1.1, RAIL, { edges: false });
    k.S.box(world, W, 0.7, WD, 0xd9d3c6, CX, 2 * H2 - 0.6, WZ);                                           // roof over Floor 2
    k.S.box(world, W, H2 - 6.6, 0.5, 0xcfc8b8, CX, 6.0, ZW - 0.3);                                        // the fascia between floors
    k.S.box(world, W, H2 - 6.6, 0.5, 0xcfc8b8, CX, H2 + 6.0, ZW - 0.3);
    k.S.box(world, W, 2 * H2, 0.4, 0xe9e4d8, CX, 0, ZW - 1.2);                                            // the back wall behind everything
    for (const x of [X0, X1]) { k.S.box(world, 0.6, H2, 14, 0xd9d3c6, x, 0, 1); k.S.box(world, 0.6, H2, -RAIL + 4.6, 0xd9d3c6, x, H2, (RAIL - 6.1) / 2); }
    // the side entrance on Floor 1: glass doors in the left wall
    k.S.box(world, 0.7, 4.2, 5, 0x334155, X0, 0, 3.2, { edges: false });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, 4.4), glass); door.position.set(X0 + 0.4, 1.8, 3.2); world.add(door);
    k.sign(world, 'SHOPPING MALL', 6, 1.1, X0 + 3.6, 6.4, ZW + 0.05, { bg: '#0f766e', fg: '#ffffff' });
    // the info desk by the entrance
    k.S.box(world, 3.2, 1.1, 1.0, 0x0f766e, -36, 0, -3.6); k.S.box(world, 3.3, 0.08, 1.1, 0xfffdf7, -36, 1.1, -3.6);
    k.sign(world, 'INFO', 1.6, 0.5, -36, 2.6, -4.4, { bg: '#0f766e', fg: '#ffffff' });
    // benches and plants along Floor 1
    for (const x of [-26, -13, 0, 13]) { k.S.box(world, 2.2, 0.45, 0.6, 0x8b5a2b, x, 0, 4.2); k.S.cyl(world, 0.5, 0.4, 0.8, 0xd6c3a3, x + 2.4, 0, 4.2, 8); k.S.ball(world, 0.7, 0x22a35a, x + 2.4, 1.3, 4.2); }
    // Floor 2's left end: tall windows and plants
    for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.2, 0.1), glass); p.position.set(-39 + i * 2, H2 + 3, ZW - 0.9); world.add(p); }
    k.S.cyl(world, 0.6, 0.5, 0.9, 0xd6c3a3, -34.5, H2, -3.4, 8); k.S.ball(world, 0.8, 0x22a35a, -34.5, H2 + 1.5, -3.4);
    // between the playground and the escalators on Floor 2: the mall directory and a bench
    k.sign(world, 'MALL DIRECTORY', 3.4, 0.8, 17, H2 + 4.4, ZW + 0.1, { bg: '#1e293b', fg: '#e2e8f0' });
    k.S.box(world, 3.4, 2.6, 0.2, 0x1e293b, 17, H2 + 1.2, ZW + 0.1);
    for (let i = 0; i < 6; i++) k.S.box(world, 0.9, 0.5, 0.06, SHIRTS[i], 16 - 0.1 + (i % 3) * 1.0 - 0.9, H2 + 1.6 + Math.floor(i / 3) * 0.8, ZW + 0.22, { edges: false });
    // the archway to the food court on Floor 1
    k.S.box(world, ARCH.w + 0.6, 6.2, 0.5, 0xcfc8b8, ARCH.x, 0, ZW - 0.2);
    k.S.box(world, ARCH.w - 0.6, 4.4, 0.2, 0x7c5a3a, ARCH.x, 0, ZW + 0.1, { edges: false });
    k.sign(world, 'FOOD COURT', ARCH.w, 0.9, ARCH.x, 5.1, ZW + 0.12, { bg: '#ea580c', fg: '#ffffff' });
    addHit(ARCH.w, 5, 1.5, ARCH.x, 0, ZW + 0.6, { type: 'arch', x: ARCH.x, z: ZW + 1 });
    // the escalators between the floors
    const escLen = Math.hypot(ESC.x1 - ESC.x0, H2), ang = Math.atan2(H2, ESC.x1 - ESC.x0);
    for (const [z, col] of [[-1.6, 0x64748b], [-3.4, 0x475569]]) {
      const ramp = new THREE.Group(); ramp.position.set((ESC.x0 + ESC.x1) / 2, H2 / 2, z); ramp.rotation.z = ang; world.add(ramp);
      k.S.box(ramp, escLen + 1, 0.5, 1.4, col, 0, -0.5, 0);
      for (const side of [-0.75, 0.75]) { k.S.box(ramp, escLen + 1, 1.0, 0.12, 0x94a3b8, 0, -0.1, side, { edges: false }); k.S.box(ramp, escLen + 1, 0.12, 0.2, 0x111827, 0, 0.9, side, { edges: false }); }
      for (let i = -escLen / 2; i < escLen / 2; i += 0.45) k.S.box(ramp, 0.06, 0.04, 1.2, 0x1f2937, i, 0.01, 0, { edges: false });
    }
    addHit(ESC.x1 - ESC.x0, H2 + 2, 4, (ESC.x0 + ESC.x1) / 2, 0, -2.5, { type: 'esc', x: (ESC.x0 + ESC.x1) / 2, z: -1 });
    // the food court hall
    k.S.box(world, 92, 0.3, 30, 0x9aa3ad, FX, -0.62, 10, { edges: false }).castShadow = false;
    k.S.box(world, 80, 0.32, 16, 0xf6efe0, FX, -0.32, 1.5, { edges: false }).castShadow = false;
    for (let x = FX - 38; x < FX + 40; x += 3) for (let z = -6; z < 9; z += 3) if (((x + z) / 3) % 2 === 0) k.S.box(world, 3, 0.02, 3, 0xeadfc8, x + 1.5, 0, z + 1.5, { edges: false }).castShadow = false;
    k.S.box(world, 80, 9, 0.5, 0xe9e4d8, FX, 0, -7);
    for (const x of [FX - 40, FX + 40]) k.S.box(world, 0.6, 9, 16, 0xd9d3c6, x, 0, 1.5);
    k.S.box(world, 3.6, 4.4, 0.7, 0x7c5a3a, FX - 40, 0, 4, { edges: false });
    k.sign(world, '← SHOPS', 3, 0.8, FX - 37.2, 4.9, -6.7, { bg: '#0f766e', fg: '#ffffff' });
    // the way through to the seating area (off-screen to the right)
    k.S.box(world, 0.7, 4.6, 6, 0x7c5a3a, FX + 33, 0, 2, { edges: false });
    k.S.box(world, 0.7, 1.4, 6.6, 0xcfc8b8, FX + 33, 4.6, 2);
    k.sign(world, 'SEATING →', 3.4, 0.9, FX + 29.5, 5.4, -6.7, { bg: '#ea580c', fg: '#ffffff' });
    for (const x of [FX - 34, FX + 15, FX + 29]) { k.S.cyl(world, 0.5, 0.4, 0.8, 0xd6c3a3, x, 0, 6, 8); k.S.ball(world, 0.7, 0x22a35a, x, 1.3, 6); }
    k.sign(world, 'FOOD COURT', 9, 1.4, FX - 6, 7.4, -6.7, { bg: '#ea580c', fg: '#ffffff' });
  })();

  // ---------- shop fronts ----------
  const unitG = {};
  const goodsCol = { clothes: [0x1d4ed8, 0xf97316, 0x10b981], lux: [0xfacc15, 0x111827, 0xe5e7eb], sports: [0x16a34a, 0xf97316, 0xffffff], bears: [0xa16207, 0xf472b6, 0xfde68a],
    tech: [0x111827, 0x94a3b8, 0x0ea5e9], boxes: [0xf59e0b, 0xdc2626, 0x3b82f6], pets: [0x65a30d, 0xf59e0b, 0x0ea5e9], books: [0x7c2d12, 0x1e40af, 0x15803d] };
  function shopFront(s, w, h, y0, state) {
    const g = new THREE.Group(); world.add(g);
    const x = s.x, z = ZW;
    if (state === 'open') {
      const col = parseInt((s.col || '#64748b').slice(1), 16);
      k.S.box(g, w - 0.2, h, 0.3, 0xf8fafc, x, y0, z - 0.45);                        // the lit shop inside
      k.S.box(g, 1.7, h * 0.62, 0.2, 0x2a2f3a, x, y0, z - 0.25, { edges: false });   // the doorway
      for (const side of [-1, 1]) {
        const px = x + side * (w / 4 + 0.45);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 1.3, h * 0.6, 0.08), glass); pane.position.set(px, y0 + 0.4 + h * 0.3, z); g.add(pane);
        k.S.box(g, w / 2 - 1.2, 0.25, 0.5, col, px, y0, z - 0.1);
        const cols = goodsCol[s.look] || goodsCol.boxes;
        for (let i = 0; i < 3; i++) {
          const gx = px - (w / 2 - 2.2) / 2 + i * (w / 2 - 2.2) / 2;
          if (s.look === 'clothes' || s.look === 'lux' || s.look === 'sports') { k.S.box(g, 0.5, 1.2, 0.3, cols[i], gx, y0 + 0.6, z - 0.3); k.S.ball(g, 0.2, 0xe5e7eb, gx, y0 + 2.0, z - 0.3); }
          else if (s.look === 'bears') { k.S.ball(g, 0.42, cols[i], gx, y0 + 0.75, z - 0.3); k.S.ball(g, 0.3, cols[i], gx, y0 + 1.4, z - 0.3); }
          else if (s.look === 'tech') { k.S.box(g, 0.7, 0.05, 0.5, 0xd1d5db, gx, y0 + 1.0, z - 0.3); k.S.box(g, 0.5, 0.8, 0.06, cols[i], gx, y0 + 1.05, z - 0.5); }
          else k.S.box(g, 0.6, 0.6 + (i % 2) * 0.3, 0.5, cols[i], gx, y0 + 0.4, z - 0.3);
        }
      }
      k.S.box(g, w, 0.2, 0.5, col, x, y0 + h - 0.2, z - 0.1);
      k.sign(g, s.name, w * 0.88, 0.85, x, y0 + h + 0.15, z + 0.08, { bg: s.col, fg: s.fg || '#ffffff' });
    } else {
      k.S.box(g, w - 0.2, h, 0.3, state === 'soon' ? 0xb9a48a : 0x9ca3af, x, y0, z - 0.2);
      for (let yy = y0 + 0.5; yy < y0 + h; yy += 0.5) k.S.box(g, w - 0.3, 0.05, 0.1, state === 'soon' ? 0x8a7457 : 0x6b7280, x, yy, z, { edges: false });
      const txt = state === 'soon' ? `COMING SOON · ${s.needName.replace('the ', '')}` : state === 'stars' ? `FOR LEASE · NEEDS ${s.stars}★` : `FOR LEASE · ${money(s.fit)}`;
      k.sign(g, txt, w * 0.9, 0.75, x, y0 + h * 0.55, z + 0.1, { bg: state === 'soon' ? '#78350f' : '#ffffff', fg: state === 'soon' ? '#ffffff' : '#0f172a' });
      k.sign(g, s.name, w * 0.88, 0.85, x, y0 + h + 0.15, z + 0.08, { bg: '#e5e7eb', fg: '#475569' });
    }
    return g;
  }
  function shopState(s) {
    if (A.shops[s.id]) return 'open';
    if (!available(s)) return 'soon';
    if (s.stars && A.stars < s.stars) return 'stars';
    return 'lease';
  }
  function hallState(h) { return A.shops[h.id] ? 'open' : h.after && !A.shops[h.after] ? 'soon2' : 'lease'; }
  for (const s of SHOPS) addHit(UNIT_W, 5.8, 1.6, s.x, lvlY(s.lvl), ZW + 0.6, { type: 'shop', id: s.id, x: s.x, z: ZW + 1, lvl: s.lvl });
  for (const h of HALLS) addHit(HALL.w, 6.6, 1.6, h.x, lvlY(h.lvl), ZW + 0.6, { type: 'shop', id: h.id, x: h.x, z: ZW + 1, lvl: h.lvl, hall: true });
  // Halloway's: one tall front over both floors with the big sign on the roof
  const hallSign = new THREE.Group(); world.add(hallSign);
  k.S.box(hallSign, HALL.w + 0.4, 2 * H2 - 0.2, 0.4, 0x7f1d1d, HALL.x, 0, ZW - 0.55);
  k.sign(hallSign, "HALLOWAY'S", HALL.w * 0.9, 1.6, HALL.x, 2 * H2 + 0.3, ZW - 0.2, { bg: '#7f1d1d', fg: '#fde68a' });
  function drawShops() {
    for (const s of SHOPS) {
      const st = shopState(s);
      if (unitG[s.id]?.st === st) continue;
      if (unitG[s.id]) world.remove(unitG[s.id].g);
      unitG[s.id] = { st, g: shopFront(s, UNIT_W, 5.2, lvlY(s.lvl), st) };
    }
    for (const h of HALLS) {
      const st = hallState(h);
      if (unitG[h.id]?.st === st) continue;
      if (unitG[h.id]) world.remove(unitG[h.id].g);
      const fake = { ...h, name: h.lvl ? "Halloway's · upper floor" : "Halloway's · ground floor", col: '#991b1b', fg: '#fde68a', look: h.lvl ? 'clothes' : 'lux',
        needName: 'the ground floor' };
      const g = shopFront(fake, HALL.w, 6.0, lvlY(h.lvl), st === 'soon2' ? 'soon' : st);
      if (st === 'open' && !h.lvl) { const rd = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.4, 12, 1, true), glass); rd.position.set(h.x, 1.7, ZW + 0.2); g.add(rd); }
      unitG[h.id] = { st, g };
    }
  }

  // ---------- the Arcade (Floor 1) ----------
  const arcadeG = new THREE.Group(); world.add(arcadeG);
  k.S.box(arcadeG, ARCADE.w, 6, 0.3, 0x2e1065, ARCADE.x, 0, ZW - 0.45);
  k.S.box(arcadeG, ARCADE.w, 0.02, 4.4, 0x3b0764, ARCADE.x, 0.01, ZW + 2.0, { edges: false }).castShadow = false;
  k.sign(arcadeG, 'ARCADE', ARCADE.w * 0.7, 1.0, ARCADE.x, 6.2, ZW + 0.08, { bg: '#7c3aed', fg: '#fde047' });
  for (const sx of [ARCADE.x - ARCADE.w / 2, ARCADE.x + ARCADE.w / 2]) k.S.box(arcadeG, 0.3, 6, 0.6, 0xa855f7, sx, 0, ZW);
  const tokenDesk = new THREE.Group(); world.add(tokenDesk);
  k.S.box(tokenDesk, 2.2, 1.0, 0.7, 0x7c3aed, ARCADE.x + 3.2, 0, ZW + 3.6); k.S.box(tokenDesk, 2.3, 0.08, 0.8, 0xfde047, ARCADE.x + 3.2, 1.0, ZW + 3.6);
  const prize = new THREE.Group(); world.add(prize);
  k.S.box(prize, 2.4, 1.3, 0.7, 0xe0f2fe, ARCADE.x - 3.0, 0, ZW + 3.6); for (let i = 0; i < 4; i++) k.S.ball(prize, 0.22, SHIRTS[i], ARCADE.x - 3.8 + i * 0.55, 1.5, ZW + 3.6);
  const machines = MACHINES.map(m => {
    const g = new THREE.Group(); world.add(g);
    k.S.box(g, 1.2, 1.9, 0.9, m.col, m.x, 0, ZW + 0.8);
    k.S.box(g, 1.3, 0.3, 1.0, 0x111827, m.x, 1.9, ZW + 0.8, { edges: false });
    const screen = k.box(g, 0.9, 0.6, 0.05, 0x22d3ee, m.x, 1.15, ZW + 1.27, { edges: false, emissive: 0x0e7490 });
    const broke = k.box(g, 0.3, 0.3, 0.3, 0xef4444, m.x, 2.3, ZW + 0.8, { edges: false, emissive: 0x991b1b }); broke.visible = false;
    const pad = new THREE.Group(); world.add(pad); k.S.box(pad, 1.2, 0.02, 0.9, 0x6d28d9, m.x, 0.02, ZW + 0.8, { edges: false });
    addHit(1.5, 2.4, 1.4, m.x, 0, ZW + 0.8, { type: 'machine', id: m.id, x: m.x, z: ZW + 1.5 });
    return { ...m, g, pad, screen, broke, busy: null, down: 0 };
  });
  const playerSpot = m => V(m.x, 0, ZW + 2.0);

  // ---------- the sushi bar (Floor 1) ----------
  const sushiG = new THREE.Group(); world.add(sushiG);
  k.S.box(sushiG, SUSHI.w, 6, 0.3, 0xf5e6c8, SUSHI.x, 0, ZW - 0.45);
  for (let i = 0; i < 6; i++) k.S.box(sushiG, SUSHI.w / 6 - 0.15, 1.2, 0.08, i % 2 ? 0x1e3a8a : 0xb91c1c, SUSHI.x - SUSHI.w / 2 + (i + 0.5) * SUSHI.w / 6, 4.6, ZW - 0.2, { edges: false });
  k.sign(sushiG, 'SUSHI LOOP', SUSHI.w * 0.6, 1.0, SUSHI.x, 6.2, ZW + 0.08, { bg: '#1e3a8a', fg: '#ffffff' });
  for (const sx of [SUSHI.x - SUSHI.w / 2, SUSHI.x + SUSHI.w / 2]) k.S.box(sushiG, 0.3, 6, 0.6, 0x7c2d12, sx, 0, ZW);
  // the counter ring with the belt on top, and the chefs' island in the middle
  const BELT = { x: SUSHI.x, z: -3, w: 9, d: 2.6 };
  k.S.box(sushiG, BELT.w + 0.6, 1.0, 0.6, 0x92400e, BELT.x, 0, BELT.z + BELT.d / 2);
  k.S.box(sushiG, BELT.w + 0.6, 1.0, 0.6, 0x92400e, BELT.x, 0, BELT.z - BELT.d / 2);
  for (const sx of [-1, 1]) k.S.box(sushiG, 0.6, 1.0, BELT.d + 0.6, 0x92400e, BELT.x + sx * BELT.w / 2, 0, BELT.z);
  k.S.box(sushiG, BELT.w, 0.06, 0.4, 0x9ca3af, BELT.x, 1.0, BELT.z + BELT.d / 2, { edges: false });
  k.S.box(sushiG, BELT.w, 0.06, 0.4, 0x9ca3af, BELT.x, 1.0, BELT.z - BELT.d / 2, { edges: false });
  for (const sx of [-1, 1]) k.S.box(sushiG, 0.4, 0.06, BELT.d, 0x9ca3af, BELT.x + sx * BELT.w / 2, 1.0, BELT.z, { edges: false });
  const stools = SEAT_POS.map(([x, z]) => { const g = new THREE.Group(); world.add(g); k.S.cyl(g, 0.28, 0.2, 0.7, 0xb91c1c, x, 0, z, 8); return g; });
  const plateMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.14, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }), 32);
  plateMesh.count = 0; world.add(plateMesh);
  const sushiTop = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: 0xffffff }), 32);
  sushiTop.count = 0; world.add(sushiTop);
  const beltPt = s => { // s in 0..1 round the belt
    const L = 2 * (BELT.w + BELT.d), d = (s % 1) * L;
    if (d < BELT.w) return [BELT.x - BELT.w / 2 + d, BELT.z + BELT.d / 2];
    if (d < BELT.w + BELT.d) return [BELT.x + BELT.w / 2, BELT.z + BELT.d / 2 - (d - BELT.w)];
    if (d < 2 * BELT.w + BELT.d) return [BELT.x + BELT.w / 2 - (d - BELT.w - BELT.d), BELT.z - BELT.d / 2];
    return [BELT.x - BELT.w / 2, BELT.z - BELT.d / 2 + (d - 2 * BELT.w - BELT.d)];
  };
  let plates = 0, beltT = 0, plateAcc = 0;
  const plateCols = []; for (let i = 0; i < 32; i++) plateCols.push(i % 7 === 6 ? 3 : i % 3);

  // ---------- the playground (Floor 2) ----------
  const playG = new THREE.Group(); world.add(playG);
  k.S.box(playG, PLAY.w, 6, 0.3, 0xfef3c7, PLAY.x, H2, ZW - 0.45);
  k.S.box(playG, PLAY.w, 0.04, 3.4, 0x86efac, PLAY.x, H2 + 0.01, ZW + 1.7, { edges: false }).castShadow = false;
  k.sign(playG, 'PLAYGROUND', PLAY.w * 0.6, 1.0, PLAY.x, H2 + 6.2, ZW + 0.08, { bg: '#16a34a', fg: '#ffffff' });
  for (let i = 0; i < 10; i++) k.S.box(playG, 0.1, 0.8, 0.1, 0xf59e0b, PLAY.x - PLAY.w / 2 + 0.4 + i * (PLAY.w - 0.8) / 9, H2, RAIL - 0.2, { edges: false });
  k.S.box(playG, PLAY.w - 0.6, 0.1, 0.12, 0xf59e0b, PLAY.x, H2 + 0.8, RAIL - 0.2, { edges: false });
  const props = {};
  props.slide = new THREE.Group(); k.S.box(props.slide, 1.4, 2.6, 1.2, 0xef4444, PLAY.x - 5.0, H2, -4.2); const sl = k.S.box(props.slide, 2.8, 0.12, 0.8, 0xfacc15, PLAY.x - 3.2, H2 + 1.3, -4.2); sl.rotation.z = -0.75;
  props.pit = new THREE.Group(); k.S.box(props.pit, 3, 0.7, 1.6, 0x3b82f6, PLAY.x - 0.2, H2, -3.9); for (let i = 0; i < 14; i++) k.S.ball(props.pit, 0.16, SHIRTS[i % SHIRTS.length], PLAY.x - 1.5 + (i % 7) * 0.42, H2 + 0.78, -4.3 + Math.floor(i / 7) * 0.7);
  props.climb = new THREE.Group(); k.S.box(props.climb, 2.4, 4.4, 0.3, 0x0ea5e9, PLAY.x + 3.4, H2, ZW - 0.1); for (let i = 0; i < 9; i++) k.S.ball(props.climb, 0.13, SHIRTS[i], PLAY.x + 2.6 + (i % 3) * 0.8, H2 + 0.8 + Math.floor(i / 3) * 1.2, ZW + 0.1);
  // decorations
  props.greenery = new THREE.Group();
  for (let x = -34; x <= 40; x += 8.5) if (x < ESC.x0 - 1 || x > ESC.x1 + 1) {
    k.S.box(props.greenery, 1.2, 0.8, 1.2, 0x78716c, x, 0, 6.8); k.S.cyl(props.greenery, 0.12, 0.16, 2.2, 0x854d0e, x, 0.8, 6.8, 6);
    for (let j = 0; j < 5; j++) { const a = j * 1.26, l = k.S.box(props.greenery, 1.6, 0.08, 0.4, 0x16a34a, x + Math.cos(a) * 0.6, 3.0, 6.8 + Math.sin(a) * 0.6, { edges: false }); l.rotation.y = -a; l.rotation.z = 0.35; }
  }
  for (let x = -38; x <= 40; x += 6) { k.S.cyl(props.greenery, 0.35, 0.28, 0.6, 0xc2410c, x, H2, RAIL - 0.5, 8); k.S.ball(props.greenery, 0.45, 0x22c55e, x, H2 + 0.9, RAIL - 0.5, { edges: false }); }
  props.fountain = new THREE.Group();
  for (const fx of [-21, 8]) {
    k.S.cyl(props.fountain, 2.0, 2.1, 0.5, 0xd6d3d1, fx, 0, 4.6, 20); k.S.cyl(props.fountain, 1.75, 1.75, 0.06, 0x38bdf8, fx, 0.46, 4.6, 20, { edges: false });
    k.S.cyl(props.fountain, 0.25, 0.35, 1.4, 0xd6d3d1, fx, 0.4, 4.6, 10); k.S.cyl(props.fountain, 0.9, 0.9, 0.12, 0xd6d3d1, fx, 1.8, 4.6, 14); k.S.ball(props.fountain, 0.35, 0x93c5fd, fx, 2.2, 4.6, { edges: false });
  }
  props.banners = new THREE.Group();
  for (let x = -36; x <= 38; x += 7) {
    const col = SHIRTS[Math.abs(x) % SHIRTS.length];
    k.S.box(props.banners, 0.04, 3.2, 1.4, col, x, 2 * H2 - 4.4, 2.5, { edges: false });
    k.S.cyl(props.banners, 0.02, 0.02, 1.2, 0x334155, x, 2 * H2 - 1.2, 2.5, 4, { edges: false });
  }
  props.lights = new THREE.Group();
  for (let x = -38; x <= 40; x += 4) {
    k.S.cyl(props.lights, 0.02, 0.02, 1.2, 0x334155, x, H2 - 2.0, 0.5, 4, { edges: false });
    k.S.ball(props.lights, 0.3, 0xfde68a, x, H2 - 2.2, 0.5, { edges: false, emissive: 0xf59e0b });
    k.S.ball(props.lights, 0.12, 0xfef3c7, x + 2, H2 + 1.2, RAIL, { edges: false, emissive: 0xfbbf24 });
  }
  props.party = new THREE.Group(); k.sign(props.party, 'PARTY ROOM', 2.4, 0.6, PLAY.x + 5.6, H2 + 4.6, ZW + 0.1, { bg: '#db2777', fg: '#ffffff' }); for (let i = 0; i < 5; i++) k.S.ball(props.party, 0.25, SHIRTS[i], PLAY.x + 4.8 + i * 0.4, H2 + 3.6 + (i % 2) * 0.3, ZW + 0.2);
  for (const p of Object.values(props)) world.add(p);
  addHit(PLAY.w, 5, 3.4, PLAY.x, H2, -3.3, { type: 'play', x: PLAY.x, z: -2.2, lvl: 1 });

  // ---------- kiosks ----------
  function kioskModel(kd) {
    const g = new THREE.Group(); g.position.set(kd.x, lvlY(kd.lvl), kd.z); world.add(g);
    k.S.box(g, 2.0, 1.0, 0.9, kd.col, 0, 0, 0); k.S.box(g, 2.1, 0.08, 1.0, 0xfffdf7, 0, 1.0, 0);
    for (const [px, pz] of [[-0.95, -0.4], [0.95, -0.4]]) k.S.cyl(g, 0.04, 0.04, 1.3, 0xe5e7eb, px, 1.05, pz, 6, { edges: false });
    for (let i = 0; i < 6; i++) k.S.box(g, 0.38, 0.1, 1.1, i % 2 ? 0xfffdf7 : kd.col, -0.95 + 0.38 * i, 2.35, 0, { edges: false });
    k.sign(g, kd.sign, 1.9, 0.45, 0, 2.75, 0.05, { bg: '#' + kd.col.toString(16).padStart(6, '0'), fg: '#ffffff' });
    const clerk = person(0xfde047, null, 0x334155, false); g.add(clerk); clerk.position.set(0, 0, -0.85); clerk.scale.setScalar(0.8);
    return { g, clerk };
  }
  const kioskObj = {};
  const gk = branchKiosk(game, 'mall', { x: 13.6, z: -4.2, y: H2, scale: 1 }); world.add(gk.g);

  // ---------- food court counters ----------
  const counterG = {};
  function counterFront(c) {
    const g = new THREE.Group(); world.add(g);
    const f = A.fc[c.id], col = parseInt(c.col.slice(1), 16);
    if (f.own) {
      k.S.box(g, 6.4, 5, 0.4, 0xfafaf9, c.x, 0, -6.6);
      k.S.box(g, 6.4, 1.2, 1.2, col, c.x, 0, -4.4);
      k.S.box(g, 6.5, 0.1, 1.3, 0xe7e5e4, c.x, 1.2, -4.4);
      k.S.box(g, 2.2, 1.0, 0.8, 0x9ca3af, c.x + 1.6, 0, -6.1); k.S.box(g, 1.2, 0.2, 0.8, 0x1f2937, c.x + 1.6, 1.0, -6.1, { edges: false }); // the kitchen
      k.S.box(g, 0.5, 0.45, 0.4, 0x111827, c.x - 1.6, 1.3, -4.4); // the till
      k.sign(g, c.name, 6.0, 1.0, c.x, 4.4, -6.3, { bg: c.col, fg: c.fg || '#ffffff' });
      k.sign(g, `${c.food} · $${c.price + (f.combo ? 3 : 0)}`, 4.2, 0.55, c.x, 3.4, -6.3, { bg: '#1f2937', fg: '#f8fafc' });
    } else {
      k.S.box(g, 6.4, 5, 0.4, 0x9ca3af, c.x, 0, -6.4);
      for (let yy = 0.5; yy < 5; yy += 0.5) k.S.box(g, 6.3, 0.05, 0.1, 0x6b7280, c.x, yy, -6.15, { edges: false });
      k.sign(g, `${c.name.toUpperCase()} · ${money(c.fit)}`, 5.6, 0.7, c.x, 2.6, -6.1, { bg: '#ffffff', fg: '#0f172a' });
    }
    return g;
  }
  function drawCounters() { for (const c of COUNTERS) { const o = A.fc[c.id].own; if (counterG[c.id]?.o === o) continue; if (counterG[c.id]) world.remove(counterG[c.id].g); counterG[c.id] = { o, g: counterFront(c) }; } }
  for (const c of COUNTERS) addHit(6.4, 5, 3, c.x, 0, -5, { type: 'counter', id: c.id, x: c.x, z: -2.5, lvl: 'food' });
  const counters = COUNTERS.map(c => ({ ...c, q: [], wait: [], cooking: null, cookT: 0, orderT: 0 }));
  const tables = [];
  function syncTables() { while (tables.length < nTables()) tables.push({ s: 'free', t: 0 }); }
  syncTables();

  // ---------- people ----------
  function person(shirt, hat, pants = 0x334155, add = true) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, pants, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, pants, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0);
    if (hat != null) k.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    bakeStatic(body);
    const bag = new THREE.Group(); k.box(bag, 0.36, 0.42, 0.14, SHIRTS[Math.floor(Math.random() * SHIRTS.length)], 0.46, 0.55, 0, { edges: false }); bag.visible = false; g.add(bag);
    const tray = new THREE.Group(); k.box(tray, 0.6, 0.06, 0.4, 0xf97316, 0, 1.15, 0.36, { edges: false }); k.box(tray, 0.22, 0.16, 0.22, 0xfde68a, 0, 1.21, 0.36, { edges: false }); tray.visible = false; g.add(tray);
    g.userData = { body, bag, tray };
    if (add) scene.add(g);
    return g;
  }
  const staffM = [];
  const STAFF_LOOK = { janitor: [0xa16207, 0x78350f], security: [0x1e293b, 0x111827], service: [0x0f766e, null], maint: [0xf97316, 0xfacc15], leasing: [0x334155, null],
    attendant: [0x7c3aed, null], tech: [0xf97316, null], chef: [0xffffff, 0xffffff], server: [0x1e3a8a, null], playatt: [0x16a34a, 0x16a34a], manager: [0x111827, null] };
  function staffHome(id, i) {
    if (id === 'service') return [V(-36, 0, -4.4), 0];
    if (id === 'attendant') return [V(ARCADE.x + 3.2, 0, ZW + 2.9), 0];
    if (id === 'chef') return [V(BELT.x - 1.6 + i * 3.2, 0, BELT.z), 0];
    if (id === 'server') return [V(BELT.x + 2, 0, -0.4), 0];
    if (id === 'playatt') return [V(PLAY.x - 4 + i * 4, H2, -2.2), 1];
    if (id === 'tech') return [V(ARCADE.x, 0, ZW + 3.0), 0];
    if (id === 'security') return [V(-20 + i * 16, i === 1 ? H2 : 0, i === 1 ? -2.6 : 2.4), i === 1 ? 1 : 0];
    if (id === 'janitor') return i % 2 ? [V(FX - 20 + i * 6, 0, 2), 'food'] : [V(-24 + i * 10, 0, 3), 0];
    if (id === 'maint') return [V(ESC.x0 - 1, 0, 2), 0];
    if (id === 'manager') return [V(-6, 0, 2.8), 0];
    if (id === 'leasing') return [V(-33.5, 0, -2.6), 0];
    return null;
  }
  function spawnStaffMesh(id, i) {
    const look = STAFF_LOOK[id]; if (!look) return;
    const [home, lvl] = staffHome(id, i) || []; if (!home) return;
    const m = person(look[0], look[1]);
    if (id === 'manager') { const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); m.add(tag); }
    m.position.copy(home); m.rotation.y = id === 'service' || id === 'attendant' ? Math.PI : 0;
    staffM.push({ id, mesh: m, home, lvl, roam: id === 'security' || id === 'janitor' || id === 'manager', path: [], speed: 2.2, t: Math.random() * 5 });
  }
  function syncStaff() {
    for (const s of ML_STAFF) { const have = staffM.filter(m => m.id === s.id).length; for (let i = have; i < A.staff[s.id]; i++) spawnStaffMesh(s.id, i); }
  }
  // the food court crews stand behind their counters
  const crewM = {};
  function syncCrews() {
    for (const c of COUNTERS) {
      const f = A.fc[c.id], have = crewM[c.id] || (crewM[c.id] = { cashier: null, cooks: [] });
      if (f.cashier && !have.cashier) { have.cashier = person(c.col ? parseInt(c.col.slice(1), 16) : 0xffffff, null); have.cashier.position.set(c.x - 1.6, 0, -5.4); }
      while (have.cooks.length < f.cook) { const m = person(0xffffff, 0xffffff); m.position.set(c.x + 1.0 + have.cooks.length * 1.3, 0, -5.4); m.rotation.y = Math.PI; have.cooks.push(m); }
    }
    for (const [id, kd] of Object.entries(KIOSKS)) {
      if (A.kiosks[id] && !kioskObj[id]) kioskObj[id] = kioskModel(kd);
      if (kioskObj[id]) kioskObj[id].clerk.visible = A.staff[kd.clerk] > 0;
    }
  }

  // ---------- shoppers ----------
  const shoppers = [], kids = [];
  const MAX_AGENTS = 160;
  let stats = freshStats();
  function freshStats() { return { parties: 0, people: 0, shopVisits: 0, sales: 0, share: 0, rent: 0, arcade: 0, sushi: 0, play: 0, party: 0, kiosk: 0, food: 0, meals: 0, foodCost: 0, fish: 0, repairs: 0, stolen: 0, gaveFood: 0, gaveSushi: 0, noSeat: 0, byShop: {} }; }
  function walkTo(a, pts) { a.path = (Array.isArray(pts) ? pts : [pts]).map(p => p.clone()); }
  function walk(a, dt) {
    if (!a.path.length) return true;
    const m = a.mesh, t = a.path[0];
    const dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz), s = a.speed * dt;
    if (d <= s) { m.position.set(t.x, m.position.y, t.z); a.path.shift(); }
    else { m.position.x += dx / d * s; m.position.z += dz / d * s; m.rotation.y = Math.atan2(dx, dz); }
    return !a.path.length;
  }
  const laneZ = lvl => (lvl === 1 ? -2.2 - Math.random() * 1.2 : lvl === 'food' ? 3 + Math.random() * 3.5 : 0.2 + Math.random() * 3.2);
  function spend(a, s, mult = 1) {
    let m = mult * (A.up.loyalty ? 1.1 : 1) * (saleOn() ? 1.3 : 1);
    if (s.id === 'sports' && S.stadium?.team?.league >= 2) m *= 1.5;
    if (s.id === 'pixel' && S.factory?.up?.line3) m *= 1.2;
    if (s.lvl === 1 && s.needs) m *= 1.25;
    if (s.lvl === 1 && playOpen()) m *= 1.2;
    const sale = s.spend * a.n * m * (0.6 + Math.random() * 0.8);
    const guards = A.staff.security * 25, lifted = shoppers.length > guards ? Math.min(0.3, (shoppers.length - guards) / 100) : 0;
    const cut = sale * s.share * (1 - lifted);
    stats.sales += sale; stats.share += cut; stats.stolen += sale * s.share * lifted; stats.shopVisits++;
    stats.byShop[s.id] = (stats.byShop[s.id] || 0) + cut;
    S.cash += cut;
    if (cut >= 4) popup(a.mesh.position, `+$${Math.round(cut)}`, 'good');
  }
  // a shopper's script: walk the stops in order, change floor on the escalator, eat at the food court, then leave
  function* goTo(a, lvl, x, z) {
    if (lvl !== a.lvl) {
      if (a.lvl === 'food') { yield* goTo(a, 'food', FX - 39, 4); a.mesh.visible = false; yield 0.6; a.lvl = 0; a.mesh.position.set(ARCH.x, 0, ZW + 0.6); a.mesh.visible = true; walkTo(a, V(ARCH.x, 0, laneZ(0))); yield 0; }
      if (lvl === 'food') { yield* goTo(a, 0, ARCH.x, laneZ(0)); walkTo(a, V(ARCH.x, 0, ZW + 0.6)); yield 0; a.mesh.visible = false; yield 0.6; a.lvl = 'food'; a.mesh.position.set(FX - 39, 0, 4); a.mesh.visible = true; }
      else if (lvl !== a.lvl) {
        // the escalator: up from the bottom at the left end, down from the top at the right end
        const up = lvl === 1, z0 = up ? -1.6 : -3.4;
        if (escBroken && !A.up.esc2) { yield () => !escBroken || closing(); }
        yield* goTo(a, a.lvl, up ? ESC.x0 - 0.6 : ESC.x1 + 0.6, z0);
        a.ride = { from: V(up ? ESC.x0 : ESC.x1, lvlY(a.lvl), z0), to: V(up ? ESC.x1 : ESC.x0, lvlY(lvl), z0), t: 0 };
        yield () => !a.ride;
        a.lvl = lvl;
        walkTo(a, V(up ? ESC.x1 + 0.8 : ESC.x0 - 0.8, 0, laneZ(lvl))); yield 0;
      }
    }
    walkTo(a, [V(a.mesh.position.x, 0, a.laneZ ?? laneZ(lvl)), V(x, 0, a.laneZ ?? laneZ(lvl)), V(x, 0, z)].filter((p, i) => i || Math.abs(p.z - a.mesh.position.z) > 0.2));
    yield 0;
  }
  function* visitShop(a, s) {
    yield* goTo(a, s.lvl, s.x + (Math.random() - 0.5) * 1.2, ZW + 1.6);
    walkTo(a, V(s.x, 0, ZW + 0.3)); yield 0;
    a.mesh.visible = false;
    yield 3 + Math.random() * 4; // browsing
    if (shopOpen(s) || A.shops[s.id]) spend(a, s, s.hall ? 1 : 1);
    a.mesh.visible = true; a.mesh.userData.bag.visible = true;
    walkTo(a, V(s.x, 0, ZW + 1.6)); yield 0;
  }
  function* visitArcade(a) {
    yield* goTo(a, 0, ARCADE.x + 3.2, ZW + 4.4); yield 1.2; // tokens
    let tries = 0, plays = 2 + Math.floor(Math.random() * 3) + (A.up.prize ? 2 : 0);
    while (plays > 0 && tries < 4) {
      const free = machines.filter(m => A.machines[m.id] && !m.busy && !m.down);
      if (!free.length) { tries++; yield 2.5; continue; }
      const m = free[Math.floor(Math.random() * free.length)];
      m.busy = a; walkTo(a, playerSpot(m)); yield 0; a.mesh.rotation.y = Math.PI;
      const n = Math.min(plays, 1 + Math.floor(Math.random() * 2));
      yield 3.5 * n;
      const pay = m.play * n * a.n * (A.shops.pal && shopOpen(SHOPS[3]) ? 1.1 : 1);
      S.cash += pay; stats.arcade += pay; popup(a.mesh.position, `+$${Math.round(pay)}`, 'good');
      plays -= n; m.busy = null;
      if (Math.random() < 0.05 * n) { m.down = A.staff.tech ? 8 : -1; }
    }
    walkTo(a, V(a.mesh.position.x, 0, laneZ(0))); yield 0;
  }
  const sushiSeats = []; // seat index -> agent
  function* visitSushi(a) {
    yield* goTo(a, 0, SUSHI.x, 0.4);
    let wait = 0, seat = -1;
    while (seat < 0 && wait < 10) { for (let i = 0; i < nSeats(); i++) if (!sushiSeats[i]) { seat = i; break; } if (seat < 0) { wait += 1; yield 1; } }
    if (seat < 0) { stats.gaveSushi++; popup(a.mesh.position, 'No seats at the sushi bar', 'bad'); return; }
    sushiSeats[seat] = a;
    const [sx, sz, rot] = SEAT_POS[seat];
    walkTo(a, sz < -3 ? [V(SUSHI.x - SUSHI.w / 2 + 0.6, 0, 0.4), V(SUSHI.x - SUSHI.w / 2 + 0.6, 0, sz), V(sx, 0, sz)] : [V(sx, 0, sz)]); yield 0;
    a.mesh.rotation.y = rot; a.mesh.position.y = 0.35;
    let n = 3 + Math.floor(Math.random() * 4), hungry = 0;
    const each = A.staff.server ? 3 : 3.8;
    while (n > 0 && hungry < 14) {
      if (plates > 0) { plates--; const tier = PLATES[plateCols[plates % 32] === 3 && A.up.gold && whCold() ? 3 : plateCols[plates % 32] % 3]; const pay = tier[1] * a.n; S.cash += pay; stats.sushi += pay; n--; yield each; }
      else { hungry += 1; yield 1; }
    }
    if (hungry >= 14) stats.gaveSushi++;
    a.mesh.position.y = 0; sushiSeats[seat] = null;
    walkTo(a, sz < -3 ? [V(SUSHI.x - SUSHI.w / 2 + 0.6, 0, sz), V(SUSHI.x - SUSHI.w / 2 + 0.6, 0, 0.6)] : [V(sx, 0, 0.6)]); yield 0;
  }
  function* visitPlay(a) {
    yield* goTo(a, 1, PLAY.x + (Math.random() - 0.5) * 6, -2.2);
    if (kids.length >= kidCap()) return;
    const kid = person(SHIRTS[Math.floor(Math.random() * SHIRTS.length)], null);
    kid.scale.setScalar(0.55); kid.position.set(a.mesh.position.x, H2, -2.4);
    kids.push({ mesh: kid, t: 25 + Math.random() * 20, tgt: null });
    const fee = 6 * Math.max(1, a.n - 1);
    S.cash += fee; stats.play += fee; popup(a.mesh.position, `+$${fee}`, 'good');
  }
  function* visitKiosk(a, id) {
    const kd = KIOSKS[id];
    yield* goTo(a, kd.lvl, kd.x + (Math.random() - 0.5) * 0.8, kd.z + 1.3);
    a.mesh.rotation.y = Math.PI; yield 1.8;
    const pay = kd.price * a.n; S.cash += pay; stats.kiosk += pay; popup(a.mesh.position, `+$${pay}`, 'good');
  }
  const queueSpot = (c, i) => V(c.x - 1.6, 0, -3.2 + i * 0.95);
  function* visitFood(a) {
    const open = counters.filter(counterOpen);
    if (!open.length) return;
    // pick a counter: some like a particular food, most go for a short line
    const c = Math.random() < 0.4 ? open[Math.floor(Math.random() * open.length)] : open.reduce((b, x) => (x.q.length < b.q.length ? x : b));
    if (c.q.length >= 7) { stats.gaveFood++; popup(a.mesh.position, 'Line too long', 'bad'); return; }
    yield* goTo(a, 'food', c.x - 1.6, 1.2);
    c.q.push(a); a.counter = c;
    let wait = 0;
    while (c.q[0] !== a || c.orderT > 0) {
      const i = c.q.indexOf(a); if (i < 0) break;
      const spot = queueSpot(c, i);
      if (Math.hypot(a.mesh.position.x - spot.x, a.mesh.position.z - spot.z) > 0.2 && !a.path.length) walkTo(a, spot);
      wait += 0.5; yield 0.5;
      if (wait > 40 || !counterOpen(c)) { c.q.splice(c.q.indexOf(a), 1); stats.gaveFood++; popup(a.mesh.position, 'Gave up waiting', 'bad'); return; }
    }
    walkTo(a, queueSpot(c, 0)); yield 0; a.mesh.rotation.y = Math.PI;
    c.orderT = 2.2; yield 2.2; c.orderT = 0;
    c.q.shift();
    const f = A.fc[c.id], price = (c.price + (f.combo ? 3 : 0)) * a.n;
    S.cash += price; stats.food += price; stats.meals += a.n; popup(a.mesh.position, `+$${price}`, 'good');
    const cost = price * 0.3 * (whDeal() ? 0.85 : 1); S.cash -= cost; stats.foodCost += cost;
    // wait by the pickup end of the counter for the cook
    const job = { a, done: false, n: a.n }; c.wait.push(job);
    walkTo(a, V(c.x + 1.6 + (Math.random() - 0.5), 0, -3.0 + Math.random() * 0.8)); yield 0;
    yield () => job.done;
    a.mesh.userData.tray.visible = true;
    // then off to the seating area
    yield* goTo(a, 'food', FX + 33, 2.5);
    let tw = 0, tbl = -1;
    while (tbl < 0 && tw < 10) { tbl = tables.findIndex(t => t.s === 'free'); if (tbl < 0) { tw += 1; yield 1; } }
    if (tbl < 0) { stats.noSeat++; popup(a.mesh.position, 'No free tables', 'bad'); a.mesh.userData.tray.visible = false; return; }
    tables[tbl].s = 'taken'; tables[tbl].t = 20 + Math.random() * 12;
    a.mesh.visible = false;
    yield () => tables[tbl].s !== 'taken';
    a.mesh.userData.tray.visible = false; a.mesh.visible = true;
  }
  function* shopperScript(a) {
    a.mesh.position.set(ENTRY_X - 6, 0, 3.2);
    walkTo(a, [V(ENTRY_X + 2, 0, 3.2)]); yield 0;
    for (const st of a.plan) {
      if (closing()) break;
      if (st.t === 'shop') yield* visitShop(a, st.s);
      else if (st.t === 'arcade' && arcadeOpen()) yield* visitArcade(a);
      else if (st.t === 'sushi' && sushiOpen()) yield* visitSushi(a);
      else if (st.t === 'play' && playOpen()) yield* visitPlay(a);
      else if (st.t === 'kiosk' && kioskOpen(st.id)) yield* visitKiosk(a, st.id);
      else if (st.t === 'food') yield* visitFood(a);
    }
    yield* goTo(a, 0, ENTRY_X + 2, 3.2);
    walkTo(a, V(ENTRY_X - 6, 0, 3.2)); yield 0;
  }
  function makePlan() {
    const f1 = [], f2 = [];
    const w = s => s.draw * (s.hall ? 1 : 1);
    for (const s of [...SHOPS, ...HALLS.map(h => ({ ...h, hall: true }))]) if (shopOpen(s)) (s.lvl ? f2 : f1).push({ t: 'shop', s, w: w(s) * (s.lvl === 0 && shopOpen(HALLS[0]) && !s.hall ? 1.15 : 1) * (s.lvl === 1 && shopOpen(HALLS[1]) && !s.hall ? 1.15 : 1), x: s.x });
    if (arcadeOpen()) f1.push({ t: 'arcade', w: 2 + MACHINES.filter(m => A.machines[m.id]).length * 0.5, x: ARCADE.x });
    if (sushiOpen()) f1.push({ t: 'sushi', w: 2.5, x: SUSHI.x });
    if (playOpen()) f2.push({ t: 'play', w: 2, x: PLAY.x });
    if (kioskOpen('tea')) f2.push({ t: 'kiosk', id: 'tea', w: 1.5, x: KIOSKS.tea.x });
    const pick = (arr, n) => { const out = [], pool = [...arr]; while (out.length < n && pool.length) { const tot = pool.reduce((t, p) => t + p.w, 0); let r = Math.random() * tot, i = 0; while (r > pool[i].w && i < pool.length - 1) r -= pool[i++].w; out.push(pool.splice(i, 1)[0]); } return out; };
    const nStops = 1 + Math.floor(Math.random() * 3) + (A.staff.service ? 1 : 0) + (A.up.directory ? 1 : 0);
    const upstairs = f2.length && (!escBroken || A.up.esc2) && Math.random() < (A.up.esc2 ? 0.7 : 0.55);
    const n2 = upstairs ? Math.max(1, Math.round(nStops * 0.5)) : 0;
    const plan = pick(f1, nStops - n2).sort((x, y) => x.x - y.x);
    const eat = counters.some(counterOpen) && Math.random() < 0.55;
    if (eat) { plan.push({ t: 'food' }); }
    if (n2) plan.push(...pick(f2, n2).sort((x, y) => x.x - y.x));
    return plan;
  }
  function draws() {
    let d = 0;
    for (const s of [...SHOPS, ...HALLS]) if (shopOpen(s)) d += s.draw;
    if (arcadeOpen()) d += 2; if (sushiOpen()) d += 2; if (playOpen()) d += 1.5; if (counters.some(counterOpen)) d += 2 + counters.filter(counterOpen).length * 0.4;
    return d;
  }
  let spawnAcc = 0;
  function arrivals(dt) {
    const d = draws(); if (!d) return;
    const rate = (0.04 + 0.03 * d) * (1 + 0.04 * DECOR_UPS.filter(u => A.up[u]).length) * (0.7 + 0.12 * A.stars) * (A.staff.manager ? 1.1 : 1) * (saleOn() ? 1.5 : 1) * (game.transit?.()?.boost?.('mall') ?? 1) * (isUnl('parking') ? 1.05 : 1);
    spawnAcc += dt * rate;
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      if (shoppers.length >= MAX_AGENTS) continue;
      const n = 1 + Math.floor(Math.random() * Math.random() * 4);
      const a = { mesh: person(SHIRTS[Math.floor(Math.random() * SHIRTS.length)], Math.random() < 0.2 ? SHIRTS[Math.floor(Math.random() * SHIRTS.length)] : null), path: [], speed: 4.2 + Math.random() * 0.8, lvl: 0, n, sleep: 0, until: null };
      a.plan = makePlan(); a.co = shopperScript(a);
      shoppers.push(a); stats.parties++; stats.people += n;
    }
  }
  function agentTick(a, dt) {
    if (a.ride) {
      a.ride.t += dt / 3.2; const t = Math.min(1, a.ride.t);
      a.mesh.position.lerpVectors(a.ride.from, a.ride.to, t); a.mesh.rotation.y = a.ride.to.x > a.ride.from.x ? Math.PI / 2 : -Math.PI / 2;
      if (t >= 1) { a.mesh.position.y = a.ride.to.y; a.ride = null; }
      return;
    }
    if (a.path.length) { walk(a, dt); return; }
    if (a.sleep > 0) { a.sleep -= dt; return; }
    if (a.until) { if (!a.until(dt)) return; a.until = null; }
    const r = a.co.next();
    if (r.done) { a.gone = true; return; }
    if (typeof r.value === 'number') a.sleep = r.value; else if (typeof r.value === 'function') a.until = r.value;
  }
  function kidTick(kd, dt) {
    kd.t -= dt;
    const m = kd.mesh;
    if (!kd.tgt || Math.hypot(m.position.x - kd.tgt.x, m.position.z - kd.tgt.z) < 0.2) kd.tgt = V(PLAY.x - PLAY.w / 2 + 1 + Math.random() * (PLAY.w - 2), H2, -4.5 + Math.random() * 2.3);
    const dx = kd.tgt.x - m.position.x, dz = kd.tgt.z - m.position.z, d = Math.hypot(dx, dz) || 1;
    m.position.x += dx / d * dt * 1.6; m.position.z += dz / d * dt * 1.6; m.rotation.y = Math.atan2(dx, dz);
    m.position.y = H2 + Math.abs(Math.sin(performance.now() / 160 + m.id)) * 0.15;
  }

  // ---------- the day's background work ----------
  function sushiTick(dt) {
    const chefs = A.staff.chef;
    if (chefs && plates < 28 && A.fish > 0) { plateAcc += dt * chefs / 2.0; while (plateAcc >= 1 && plates < 28 && A.fish > 0) { plateAcc -= 1; plates++; A.fish -= 0.25; } }
    beltT += dt * 0.03;
  }
  function counterTick(c, dt) {
    const f = A.fc[c.id]; if (!f.cook || !c.wait.length) return;
    const job = c.wait[0];
    c.cookT += dt * f.cook * (f.kitchen ? 1.3 : 1);
    if (c.cookT >= 3.2 + 0.8 * job.n) { c.cookT = 0; job.done = true; c.wait.shift(); }
  }
  let wipeAcc = 0;
  function tablesTick(dt) {
    for (const t of tables) if (t.s === 'taken') { t.t -= dt; if (t.t <= 0) t.s = 'dirty'; }
    const dirty = tables.filter(t => t.s === 'dirty');
    if (dirty.length && A.staff.janitor) { wipeAcc += dt * A.staff.janitor / 4; while (wipeAcc >= 1 && dirty.length) { wipeAcc -= 1; dirty.shift().s = 'free'; } } else wipeAcc = 0;
  }
  let escT = 0;
  function escTick(dt) {
    if (escBroken > 0) { escBroken -= dt; if (escBroken <= 0) { escBroken = 0; toast('The escalator is running again'); } return; }
    if (escBroken < 0) return;
    escT += dt;
    if (escT > 30) { escT = 0; if (Math.random() < 0.06) { escBroken = A.staff.maint ? 12 : -1; toast(A.staff.maint ? 'The escalator broke down: maintenance is on it' : 'The escalator broke down: click it to repair ($400), or hire a maintenance tech'); } }
  }
  function machineTick(dt) { for (const m of machines) if (m.down > 0) { m.down -= dt; if (m.down <= 0) m.down = 0; } }
  function staffTick(dt) {
    for (const s of staffM) {
      if (s.path.length) { walk(s, dt); continue; }
      if (!s.roam) continue;
      s.t -= dt;
      if (s.t <= 0) { s.t = 3 + Math.random() * 6; const lv = s.lvl; const xr = lv === 'food' ? [FX - 36, FX + 30] : [-36, 22]; walkTo(s, V(xr[0] + Math.random() * (xr[1] - xr[0]), 0, lv === 1 ? -2.2 - Math.random() * 1.2 : lv === 'food' ? 2 + Math.random() * 5 : 0.5 + Math.random() * 4)); }
    }
  }
  // rent comes in through the day, so it shows in the day's takings as it is earned
  function rentPerDay() { let r = 0; for (const s of [...SHOPS, ...HALLS]) if (shopOpen(s)) r += s.rent; return r; }
  let lastFrac = 0;
  function rentTick() {
    const fr = game.dayInfo?.()?.frac ?? 0;
    if (fr > lastFrac && crewReady()) { const r = rentPerDay() * (fr - lastFrac); S.cash += r; stats.rent += r; }
    lastFrac = fr;
  }
  let partyDone = -1;
  function partyTick() {
    const fr = game.dayInfo?.()?.frac ?? 0;
    if (A.up.party && playOpen() && partyDone !== S.day && fr > 0.45) { partyDone = S.day; if (Math.random() < 0.8) { S.cash += 250; stats.party += 250; toast('A birthday party in the party room: +$250'); } }
  }

  // ---------- clicks ----------
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.62, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe5484d, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a; if (a) ring.position.set(a.x, lvlY(a.lvl) + 0.06, a.z); }
  function click(hit) {
    const a = hit?.userData.act; if (!a) return;
    if (a.type === 'shop') { const s = [...SHOPS, ...HALLS].find(x => x.id === a.id); const m = sign(s.id); toast(m || shopInfo(s)); setView(s.lvl ? 'f2' : 'f1'); }
    else if (a.type === 'machine') { const m = machines.find(x => x.id === a.id); if (!A.machines[m.id]) toast(buyMachine(m.id) || `${m.name}: ${money(m.cost)}`); else if (m.down) { if (S.cash >= 150) { S.cash -= 150; stats.repairs += 150; m.down = 0; toast(`${m.name} repaired for $150`); game.refresh(); } } else toast(`${m.name}: $${m.play} a play`); }
    else if (a.type === 'esc') { if (escBroken < 0) { if (S.cash >= 400) { S.cash -= 400; stats.repairs += 400; escBroken = 0; toast('Escalator repaired for $400'); game.refresh(); } else toast('A repair costs $400'); } else toast(escBroken ? 'Maintenance is fixing the escalator' : 'The escalators are running'); }
    else if (a.type === 'counter') { const c = counters.find(x => x.id === a.id); const m = buyCounter(c.id); toast(m || counterInfo(c)); setView('food'); }
    else if (a.type === 'play') toast(playOpen() ? `${kids.length}/${kidCap()} kids playing` : 'Hire a playground attendant to open the playground');
    else if (a.type === 'arch') setView('food');
  }
  function shopInfo(s) {
    if (A.shops[s.id]) return `${s.name}: rent ${money(s.rent)} a day plus ${Math.round(s.share * 100)}% of sales${!shopOpen(s) ? ' · opens tomorrow' : ''}`;
    if (s.needs && !available(s)) return `${s.name} opens here once you unlock ${s.needName}`;
    if (s.after && !A.shops[s.after]) return 'Open the ground floor of Halloway\'s first';
    if (s.stars && A.stars < s.stars) return `${s.name} only leases in a ${s.stars}★ mall`;
    return `${s.name}: fit-out ${money(s.fit)}`;
  }
  const counterInfo = c => { const f = A.fc[c.id]; return !f.own ? `${c.name}: fit-out ${money(c.fit)}` : !f.cashier || !f.cook ? `${c.name} needs a cashier and a cook (Food court card)` : `${c.name}: ${c.q.length} in line`; };

  // ---------- buying ----------
  function canSign(s) { return !A.shops[s.id] && available(s) && !(s.stars && A.stars < s.stars) && !(s.after && !A.shops[s.after]) && crewReady(); }
  function sign(id) {
    const s = [...SHOPS, ...HALLS].find(x => x.id === id);
    if (!s || !canSign(s) || S.cash < s.fit) return '';
    S.cash -= s.fit; A.shops[id] = S.day + 1;
    drawShops(); game.refresh(); game.save(); renderPanel();
    return `${s.name} signed: it opens tomorrow`;
  }
  function buyMachine(id) {
    const m = MACHINES.find(x => x.id === id);
    if (!m || A.machines[id] || S.cash < m.cost || !crewReady()) return '';
    S.cash -= m.cost; A.machines[id] = 1; drawExtras(); game.refresh(); game.save(); renderPanel();
    return `${m.name} installed in the Arcade`;
  }
  function buyCounter(id) {
    const c = COUNTERS.find(x => x.id === id), f = A.fc[id];
    if (!c || f.own || S.cash < c.fit || !crewReady()) return '';
    S.cash -= c.fit; f.own = 1; drawCounters(); game.refresh(); game.save(); renderPanel();
    return `${c.name} fitted out: hire a cashier and a cook`;
  }
  function counterHire(id, role) {
    const c = COUNTERS.find(x => x.id === id), f = A.fc[id];
    if (!f.own) return '';
    const price = role === 'cook' ? COOK.cost[f.cook] : f.cashier ? null : CASHIER.cost;
    if (price == null || S.cash < price) return '';
    S.cash -= price; f[role]++; syncCrews(); game.refresh(); game.save(); renderPanel();
    return `${role === 'cook' ? 'Cook' : 'Cashier'} hired for ${c.name}`;
  }
  function counterUp(id, u) {
    const f = A.fc[id], price = u === 'combo' ? 12000 : 16000;
    if (!f.own || f[u] || S.cash < price) return;
    S.cash -= price; f[u] = 1; world.remove(counterG[id].g); counterG[id] = null; drawCounters(); game.refresh(); game.save(); renderPanel();
  }
  function buyKiosk(id) {
    const kd = KIOSKS[id]; if (A.kiosks[id] || S.cash < kd.cost || !crewReady()) return '';
    S.cash -= kd.cost; A.kiosks[id] = 1; syncCrews(); game.refresh(); game.save(); renderPanel();
    return `${kd.name} opened: hire its clerk`;
  }
  function upgrade(id) {
    if (id === 'tables') { const price = TABLE_COST[A.tables]; if (price == null || S.cash < price) return; S.cash -= price; A.tables++; syncTables(); }
    else {
      const u = UPS[id]; if (!u || A.up[id] || S.cash < u[0] || !crewReady() || (u[3] && !A.up[u[3]])) return;
      if (id === 'gold' && !whCold()) { toast('Gold plates need the Food Warehouse cold room'); return; }
      S.cash -= u[0]; A.up[id] = 1;
    }
    drawExtras(); toast('Upgrade done'); game.refresh(); game.save(); renderPanel();
  }
  function runSale() {
    if (!A.up.decor || S.day - A.lastSale < 10) return;
    A.lastSale = S.day; A.saleDay = S.day + 1; toast('Holiday sale tomorrow: more shoppers, bigger sales'); game.save(); renderPanel();
  }
  function lockReason(s) {
    if (!crewReady() && !GATE.includes(s.id)) return 'Hire the opening crew first';
    if (s.needs && !A.kiosks[s.needs]) return `Needs the ${KIOSKS[s.needs].name.toLowerCase()}`;
    if (s.id === 'chef' && A.staff.chef >= 1 && !A.up.station2) return 'Needs the second chef station';
    if (s.id === 'tech' && !A.staff.attendant) return 'Hire an arcade attendant first';
    return '';
  }
  function hire(id) {
    const s = ML_STAFF.find(x => x.id === id);
    const price = s?.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++;
    syncStaff(); syncCrews();
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Mall`;
  }
  function drawExtras() {
    for (const m of machines) { m.g.visible = !!A.machines[m.id]; m.pad.visible = !A.machines[m.id]; }
    prize.visible = !!A.up.prize; tokenDesk.visible = true;
    stools.forEach((g, i) => { g.visible = i < nSeats(); });
    for (const p of ['slide', 'pit', 'climb', 'party', ...DECOR_UPS]) props[p].visible = !!A.up[p];
  }

  // ---------- views ----------
  let view = 'f1';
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
  const toastEl = document.getElementById('mltoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl || !msg) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const row = (name, sub, right) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>${right}</div>`;
  function shopRow(s) {
    const st = A.shops[s.id] ? (shopOpen(s) ? '<span class="hired">Open</span>' : '<span class="hired">Opens tomorrow</span>')
      : s.needs && !available(s) ? `<span class="lockd">Needs ${s.needName}</span>`
      : s.after && !A.shops[s.after] ? '<span class="lockd">Ground floor first</span>'
      : s.stars && A.stars < s.stars ? `<span class="lockd">Needs a ${s.stars}★ mall</span>`
      : !crewReady() ? '<span class="lockd">Opening crew first</span>' : btn(`data-mlsign="${s.id}"`, s.fit);
    const earned = stats.byShop[s.id] ? ` &middot; ${money(stats.byShop[s.id])} today` : '';
    return row(s.name, `Rent ${money(s.rent)}/day + ${Math.round(s.share * 100)}% of sales${earned}`, st);
  }
  function viewCard() {
    if (view === 'f1') {
      return `<h4>Floor 1 · shops</h4>${SHOPS.filter(s => !s.lvl).map(shopRow).join('')}${shopRow(HALLS[0])}
        <h4>Arcade</h4>${MACHINES.map(m => row(m.name, `$${m.play} a play${A.machines[m.id] && machines.find(x => x.id === m.id).down ? ' &middot; <span style="color:var(--coral)">broken: click it</span>' : ''}`, A.machines[m.id] ? '<span class="hired">Installed</span>' : !crewReady() ? '<span class="lockd">Opening crew first</span>' : btn(`data-mlmach="${m.id}"`, m.cost))).join('')}
        <div class="rsub">${arcadeOpen() ? `Today ${money(stats.arcade)}` : 'Buy a machine and hire an Arcade attendant (Staff) to open it.'}${A.shops.pal ? ' &middot; Stuff-a-Pal families: +10%' : ''}</div>
        <h4>Sushi Loop</h4><div class="rsub">${sushiOpen() ? `${Math.round(plates)} plates on the belt &middot; ${sushiSeats.filter(Boolean).length}/${nSeats()} seats &middot; today ${money(stats.sushi)}` : 'Hire a sushi chef (Staff) to open the bar.'}</div>
        ${row('Fish', `${Math.floor(A.fish)} left &middot; 4 plates each${whDeal() ? ' &middot; 15% off from the Food Warehouse' : ''}`, btn('data-mlfish="1"', fishCost(), `${FISH.n} for ${money(fishCost())}`))}`;
    }
    if (view === 'f2') {
      return `<h4>Floor 2 · shops</h4>${SHOPS.filter(s => s.lvl).map(shopRow).join('')}${shopRow(HALLS[1])}
        <div class="rsub">Each Floor 2 shop sells 25% more while its venue is open, and 20% more with the playground open.</div>
        <h4>Kids playground</h4><div class="rsub">${playOpen() ? `${kids.length}/${kidCap()} kids &middot; $6 a child &middot; today ${money(stats.play + stats.party)}` : 'Hire a playground attendant (Staff) to open it.'}</div>
        <h4>Kiosks</h4>${row(KIOSKS.tea.name, `$${KIOSKS.tea.price} a cup${A.kiosks.tea && !A.staff.teaclerk ? ' &middot; hire its clerk (Staff)' : ''}`, A.kiosks.tea ? '<span class="hired">Open</span>' : !crewReady() ? '<span class="lockd">Opening crew first</span>' : btn('data-mlkiosk="tea"', KIOSKS.tea.cost))}
        <div class="rsub"><b>Gift kiosk:</b> ${S.giftshop?.kiosks?.mall?.own ? 'open, selling souvenirs for the General Store.' : 'buy it at the General Store to sell souvenirs here.'}</div>`;
    }
    const tb = { free: 0, taken: 0, dirty: 0 }; for (const t of tables) tb[t.s]++;
    return `<h4>Food court counters</h4>${counters.map(c => { const f = A.fc[c.id];
        if (!f.own) return row(c.name, `${c.food} &middot; $${c.price} a meal`, !crewReady() ? '<span class="lockd">Opening crew first</span>' : btn(`data-mlfc="${c.id}"`, c.fit));
        const need = [!f.cashier && btn(`data-mlfch="${c.id}:cashier"`, CASHIER.cost, `Cashier ${money(CASHIER.cost)}`), f.cook < 2 && btn(`data-mlfch="${c.id}:cook"`, COOK.cost[f.cook], `${f.cook ? '2nd cook' : 'Cook'} ${money(COOK.cost[f.cook])}`),
          !f.combo && btn(`data-mlfcu="${c.id}:combo"`, 12000, 'Combos $12,000'), !f.kitchen && btn(`data-mlfcu="${c.id}:kitchen"`, 16000, 'Kitchen $16,000')].filter(Boolean).join(' ');
        return `<div class="srow"><div class="grow"><b>${c.name}</b><div class="sub">${c.food} &middot; $${c.price + (f.combo ? 3 : 0)} &middot; ${counterOpen(c) ? `${c.q.length} in line` : '<span style="color:var(--coral)">needs a cashier and a cook</span>'} &middot; cashier ${f.cashier ? '&#10003;' : '&ndash;'}, cooks ${f.cook}</div><div class="mlbtns">${need}</div></div></div>`; }).join('')}
      <h4>Kiosks</h4>${['pretzel', 'cookie'].map(id => row(KIOSKS[id].name, `$${KIOSKS[id].price} each${A.kiosks[id] && !A.staff[KIOSKS[id].clerk] ? ' &middot; hire its clerk (Staff)' : ''}`, A.kiosks[id] ? '<span class="hired">Open</span>' : !crewReady() ? '<span class="lockd">Opening crew first</span>' : btn(`data-mlkiosk="${id}"`, KIOSKS[id].cost))).join('')}
      <h4>Seating · ${nTables()} tables</h4>
      <div class="mltables">${tables.map(t => `<i class="${t.s}" title="${t.s === 'taken' ? `Taken, ${Math.ceil(t.t)}s left` : t.s === 'dirty' ? 'Needs wiping' : 'Free'}"></i>`).join('')}</div>
      <div class="rsub">${tb.free} free &middot; ${tb.taken} taken &middot; <span style="${tb.dirty ? 'color:var(--coral)' : ''}">${tb.dirty} to wipe</span>. Janitors wipe the tables: more janitors, faster turnover. Today ${money(stats.food)} from ${stats.meals} meals.</div>
      ${TABLE_COST[A.tables] != null ? row('More tables', `${nTables()} &rarr; ${TABLES[A.tables + 1]}`, btn('data-mlup="tables"', TABLE_COST[A.tables])) : ''}`;
  }
  const fishCost = () => Math.round(FISH.price * (whDeal() ? 0.85 : 1));
  function renderPanel() {
    if (!$('mlstaff')) return;
    $('mlnav').innerHTML = Object.entries(VIEWS).map(([id, v]) => `<button class="aqchip ${id === view ? 'on' : ''}" data-mlview="${id}">${v.name}</button>`).join('');
    $('mlnav').querySelectorAll('[data-mlview]').forEach(b => b.onclick = () => setView(b.dataset.mlview));
    const vc = viewCard();
    $('mlview').innerHTML = vc;
    const on = (sel, fn) => $('mlview').querySelectorAll(sel).forEach(b => b.onclick = () => fn(b));
    on('[data-mlsign]', b => toast(sign(b.dataset.mlsign)));
    on('[data-mlmach]', b => toast(buyMachine(b.dataset.mlmach)));
    on('[data-mlfish]', () => buyFish());
    on('[data-mlkiosk]', b => toast(buyKiosk(b.dataset.mlkiosk)));
    on('[data-mlfc]', b => toast(buyCounter(b.dataset.mlfc)));
    on('[data-mlfch]', b => { const [id, r] = b.dataset.mlfch.split(':'); toast(counterHire(id, r)); });
    on('[data-mlfcu]', b => { const [id, u] = b.dataset.mlfcu.split(':'); counterUp(id, u); });
    on('[data-mlup]', b => upgrade(b.dataset.mlup));
    $('mlstaff').innerHTML = ML_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.boss ? 'boss' : 'job'}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-mlhire="${s.id}"`, price)}</div>`;
    }).join('') + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> hire ${crewLeft().join(', ')}. The doors open once they're on.</div>` : '')
      + '<div class="rsub">Food court cashiers and cooks are hired on each counter (Food court card).</div>';
    $('mlstaff').querySelectorAll('[data-mlhire]').forEach(b => b.onclick = () => toast(hire(b.dataset.mlhire)));
    const ups = Object.entries(UPS);
    $('mlups').innerHTML = ups.map(([id, [price, name, sub, after]]) => row(name, sub, A.up[id] ? '<span class="hired">Done</span>' : !crewReady() ? '<span class="lockd">Opening crew first</span>'
      : after && !A.up[after] ? `<span class="lockd">Needs ${after === 'seats' ? 'more seats' : UPS[after][1].toLowerCase()} first</span>` : id === 'gold' && !whCold() ? '<span class="lockd">Needs the Warehouse cold room</span>' : btn(`data-mlup2="${id}"`, price))).join('')
      + (A.up.decor ? row('Holiday sale', saleOn() ? 'On today!' : A.saleDay > S.day ? 'Tomorrow' : `Shoppers +50% and sales +30% for a day, every 10 days`,
        S.day - A.lastSale >= 10 ? '<button class="hire" data-mlsale="1">Run tomorrow</button>' : `<span class="lockd">In ${10 - (S.day - A.lastSale)} days</span>`) : '')
      + `<div class="rsub" style="margin-top:8px"><b>Partner deals</b></div>` + dealRows(game, A.deals, ML_DEALS, S.cash);
    $('mlups').querySelectorAll('[data-mlup2]').forEach(b => b.onclick = () => upgrade(b.dataset.mlup2));
    $('mlups').querySelectorAll('[data-mlsale]').forEach(b => b.onclick = () => runSale());
    $('mlups').querySelectorAll('[data-deal]').forEach(b => b.onclick = () => { const m = buyDeal(game, S, A.deals, ML_DEALS, b.dataset.deal); if (m) { toast(m); renderPanel(); } });
    lastCash = S.cash;
  }
  function buyFish() {
    const c = fishCost(); if (S.cash < c) { toast(`Fish costs ${money(c)}`); return; }
    S.cash -= c; A.fish += FISH.n; stats.fish += c; toast(`${FISH.n} fish bought for ${money(c)}`); game.refresh(); renderPanel();
  }
  const today = () => stats.share + stats.rent + stats.arcade + stats.sushi + stats.play + stats.party + stats.kiosk + stats.food;
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('mlsum')) return;
    $('mlday').textContent = `Day ${S.day}`;
    $('mlstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Mall rating ${A.stars.toFixed(1)} &middot; more shops open, short lines and clean tables raise it`;
    $('mlsum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${stats.people} shoppers today &middot; ${shoppers.length} in the mall &middot; ${money(today())}${saleOn() ? ' &middot; <b>Holiday sale!</b>' : ''}${escBroken ? ' &middot; <span style="color:var(--coral)">escalator down</span>' : ''}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 1.5; renderPanel(); }
  }

  // ---------- nightly ----------
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    const openShops = [...SHOPS, ...HALLS].filter(shopOpen).length;
    const lost = s.gaveFood + s.gaveSushi + s.noSeat;
    const target = 2.2 + 0.18 * openShops + (arcadeOpen() ? 0.15 : 0) + (sushiOpen() ? 0.15 : 0) + (playOpen() ? 0.1 : 0) + 0.04 * counters.filter(counterOpen).length
      + (A.up.sky ? 0.2 : 0) + 0.1 * DECOR_UPS.filter(u => A.up[u]).length + (A.staff.manager ? 0.15 : 0) - Math.min(0.8, lost / Math.max(10, s.parties) * 2) - (s.stolen > 200 ? 0.2 : 0);
    if (s.parties) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    // the leasing agent signs the next tenant if there's plenty of cash
    let leased = '';
    if (A.staff.leasing) { const next = [...SHOPS, ...HALLS].filter(canSign).sort((a, b) => a.fit - b.fit)[0]; if (next && S.cash >= next.fit * 2) { leased = next.name; S.cash -= next.fit; A.shops[next.id] = S.day + 2; } }
    stats = freshStats(); lastFrac = 0;
    for (const t of tables) if (t.s !== 'free') t.s = 'free';
    const rev = s.share + s.rent + s.arcade + s.sushi + s.play + s.party + s.kiosk + s.food;
    drawShops();
    return { rev, cost: s.foodCost + s.fish + s.repairs, stars: A.stars, starsWas,
      flag: s.gaveFood > 6 ? 'Long food court lines: hire more cooks or open more counters' : s.noSeat > 3 ? 'Diners found no table: more tables or janitors' : s.gaveSushi > 4 ? 'The sushi belt ran empty: another chef or more fish' : '',
      lines: [
        `${s.people} shoppers &middot; rent ${money(s.rent)} &middot; sales share ${money(s.share)}${s.stolen > 20 ? ` <span class="neg">(${money(s.stolen)} lost to shoplifting: more security)</span>` : ''}`,
        (s.arcade || s.sushi || s.play) && `Arcade ${money(s.arcade)} &middot; sushi ${money(s.sushi)} &middot; playground ${money(s.play + s.party)}${s.kiosk ? ` &middot; kiosks ${money(s.kiosk)}` : ''}`,
        s.meals && `Food court: ${s.meals} meals, ${money(s.food)}`,
        lost && `<span class="neg">${[s.gaveFood && `${s.gaveFood} left the food lines`, s.noSeat && `${s.noSeat} found no table`, s.gaveSushi && `${s.gaveSushi} gave up at the sushi bar`].filter(Boolean).join(' &middot; ')}</span>`,
        leased && `Your leasing agent signed ${leased}`,
      ] };
  }
  const jobs = () => ML_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const wages = () => ML_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0) + COUNTERS.reduce((a, c) => a + A.fc[c.id].cook * COOK.wage + A.fc[c.id].cashier * CASHIER.wage, 0);

  // ---------- update ----------
  let active = false, bgT = 0, bgCash = 0;
  const tmp = new THREE.Object3D();
  function update(dt) {
    const c0 = S.cash;
    const open = crewReady(), day = daytime();
    if (open && day && !closing()) arrivals(dt);
    if (day) { rentTick(); partyTick(); }
    sushiTick(dt); for (const c of counters) counterTick(c, dt); tablesTick(dt); escTick(dt); machineTick(dt);
    for (const a of shoppers) agentTick(a, dt);
    for (let i = shoppers.length - 1; i >= 0; i--) if (shoppers[i].gone) { scene.remove(shoppers[i].mesh); for (const c of counters) { const j = c.q.indexOf(shoppers[i]); if (j >= 0) c.q.splice(j, 1); } shoppers.splice(i, 1); }
    for (let i = kids.length - 1; i >= 0; i--) { kidTick(kids[i], dt); if (kids[i].t <= 0 || !playOpen()) { scene.remove(kids[i].mesh); kids.splice(i, 1); } }
    staffTick(dt);
    bgCash += S.cash - c0; bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'Mall'); bgCash = 0; }
    gk.sync();
    if (!active) return;
    // the belt, flashing arcade screens, broken machines
    const n = Math.min(32, Math.round(plates)); plateMesh.count = n; sushiTop.count = n;
    for (let i = 0; i < n; i++) { const [x, z] = beltPt(beltT + i / 32); tmp.position.set(x, 1.08, z); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); plateMesh.setMatrixAt(i, tmp.matrix); tmp.position.y = 1.15; tmp.updateMatrix(); sushiTop.setMatrixAt(i, tmp.matrix);
      const ci = plateCols[i] === 3 && !(A.up.gold && whCold()) ? 0 : plateCols[i]; plateMesh.setColorAt(i, new THREE.Color(PLATES[ci][2])); sushiTop.setColorAt(i, new THREE.Color(i % 2 ? 0xfb923c : 0xfef3c7)); }
    plateMesh.instanceMatrix.needsUpdate = true; sushiTop.instanceMatrix.needsUpdate = true; if (plateMesh.instanceColor) plateMesh.instanceColor.needsUpdate = true; if (sushiTop.instanceColor) sushiTop.instanceColor.needsUpdate = true;
    const tt = performance.now() / 300;
    for (const m of machines) { m.broke.visible = !!m.down; m.screen.material.emissive.setHex(m.down ? 0x000000 : [0x0e7490, 0x7e22ce, 0xbe185d][Math.floor(tt + m.x) % 3]); }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= 1 / 60; p.o.position.y += 0.015; if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); } }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  function closeOut() {
    for (const a of shoppers) scene.remove(a.mesh);
    shoppers.length = 0; for (const c of counters) { c.q.length = 0; c.wait.length = 0; }
    sushiSeats.length = 0; for (const m of machines) m.busy = null;
    for (const kd of kids) scene.remove(kd.mesh); kids.length = 0;
  }
  drawShops(); drawCounters(); drawExtras(); syncStaff(); syncCrews();
  function enter() { active = true; drawShops(); renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    if (escBroken < 0) return { text: 'The escalator is broken: click it to repair', bad: true };
    if (machines.some(m => m.down < 0)) return { text: 'An arcade machine is broken: click it to repair', bad: true };
    if (counters.some(c => A.fc[c.id].own && (!A.fc[c.id].cook || !A.fc[c.id].cashier))) return { text: 'A food court counter needs a cashier and a cook', bad: true };
    if (sushiOpen() && A.fish < 2) return { text: 'The sushi bar is out of fish', bad: true };
    if (tables.filter(t => t.s === 'dirty').length >= 5) return { text: 'Food court tables need wiping: hire another janitor', bad: false };
    return null;
  }
  const peek = () => stats;
  const buys = () => [...SHOPS.filter(x => (x.needs !== 'themepark' || game.isUnlocked?.('themepark')) && (x.needs !== 'cruise' || game.isUnlocked?.('cruise'))).map(x => !!A.shops[x.id]), ...HALLS.map(h => !!A.shops[h.id]),
    ...MACHINES.map(m => !!A.machines[m.id]), ...COUNTERS.flatMap(c => { const f = A.fc[c.id] || {}; return [!!f.own, COOK.cost[f.cook || 0] == null, !!f.cashier, !!f.combo, !!f.kitchen]; }),
    ...Object.keys(KIOSKS).map(id => !!A.kiosks[id]), ...Object.keys(UPS).map(id => !!A.up[id]), TABLE_COST[A.tables] == null, ...ML_DEALS.map(d => !!A.deals[d.id])];
  return { buys, title: 'Shopping Mall', peek, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, closeOut, busy: () => shoppers.length + kids.length, crewReady,
    // the Food Warehouse's trucks bring sushi fish
    fishLeft: () => A.fish, fishOrder: () => ({ n: FISH.n, cost: fishCost() }), warehouseDrop: ({ fish = 0 } = {}) => { A.fish += fish; stats.fish += 0; if (active) renderPanel(); },
    _t: { A, shoppers, counters, tables, stats: () => stats, sign, buyMachine, buyCounter, counterHire, counterUp, buyKiosk, upgrade, buyFish, setView, plates: () => plates, kids, machines, esc: () => escBroken, runSale },
    zoom: 2.2, get fit() { return VIEWS[view].fit; }, get center() { return VIEWS[view].center; }, get pan() { const c = VIEWS[view]; return { x: [c.panX[0], c.panX[1] + 12], z: [c.center.z - 4, c.center.z + 4] }; }, cam: CAM_DIR.clone().multiplyScalar(300), limits: { minZoom: 0.5, maxZoom: 5 } };
}
