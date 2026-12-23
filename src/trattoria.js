import * as THREE from 'three';
import { C } from './kit.js';
import { CANTINA } from './restaurant.js';

// The Trattoria: the hotel's Italian restaurant with a cocktail bar. It plays like the Cantina
// (same room, same jobs) and follows the city's day, which the Cantina keeps.

// Guests order a starter first, then their main course.
const DISHES = {
  bruschetta: { name: 'Bruschetta', price: 8,  time: 3, station: 'cold',  w: 2, course: 'starter' },
  arancini:   { name: 'Arancini',   price: 9,  time: 4, station: 'cold',  w: 2, course: 'starter', cost: 400, blurb: 'Starter: fried risotto balls' },
  calamari:   { name: 'Calamari',   price: 11, time: 4, station: 'grill', w: 2, course: 'starter', cost: 500, blurb: 'Starter, off the grill' },
  margherita: { name: 'Margherita', price: 14, time: 6, station: 'pizza', w: 3 },
  spaghetti:  { name: 'Spaghetti',  price: 12, time: 5, station: 'pasta', w: 3 },
  lasagna:    { name: 'Lasagna',    price: 20, time: 8, station: 'pizza', w: 2,   cost: 600,  blurb: 'Baked in the wood oven' },
  risotto:    { name: 'Risotto',    price: 22, time: 9, station: 'pasta', w: 1.8, cost: 800,  blurb: 'Slow-stirred on the pasta range' },
  turkey:     { name: 'Turkey breast', price: 22, time: 7, station: 'grill', w: 2, meat: 'turkey', cost: 1200, needs: 'warehouse', needName: 'the Food Warehouse', blurb: 'Animal Farm turkey from the Food Warehouse, on the grill: cooked while it has delivered some' },
  ossobuco:   { name: 'Ossobuco',   price: 32, time: 10, station: 'grill', w: 1.4, cost: 1200, blurb: 'Big ticket, braised on the grill' },
};
const ADDONS = {
  espresso: { name: 'Espresso',   price: 4, cost: 300, chance: 0.5,  blurb: 'Added to bills after the meal' },
  tiramisu: { name: 'Tiramisu',   price: 7, cost: 450, chance: 0.35, blurb: 'Dessert, added to the bill' },
  cannoli:  { name: 'Cannoli',    price: 6, cost: 350, chance: 0.3,  blurb: 'Dessert, added to the bill' },
};
// Hotel guests come down to eat, so there are more of them here than at the Cantina.
const GUESTS = {
  regular:  { name: 'Regular',     sizes: [1, 2], w: 8,   drain: 1,    tip: 1,    eat: 1 },
  business: { name: 'Business',    sizes: [1],    w: 4,   drain: 1.5,  tip: 1.8,  eat: 0.6 },
  family:   { name: 'Family',      sizes: [3, 4], w: 3,   drain: 1,    tip: 1,    eat: 1.3, needs: 'booth' },
  senior:   { name: 'Seniors',     sizes: [2],    w: 2.5, drain: 0.55, tip: 1.2,  eat: 1.7 },
  critic:   { name: 'Food critic', sizes: [1],    w: 0.6, drain: 1.4,  tip: 1,    eat: 1 },
  tourist:  { name: 'Hotel guest', sizes: [1, 2], w: 7,   drain: 1,    tip: 1.4,  eat: 1 },
  party:    { name: 'Party',       sizes: [5, 6], w: 2,   drain: 0.9,  tip: 1.3,  eat: 1.3, needs: 'long' },
};
const RECIPE_ORDER = ['espresso', 'cannoli', 'tiramisu', 'arancini', 'calamari', 'lasagna', 'risotto', 'turkey', 'ossobuco'];

const svg = body => `<svg viewBox="0 0 24 24" width="20" height="20">${body}</svg>`;
const ICON = {
  turkey: svg('<ellipse cx="12" cy="16" rx="9" ry="3" fill="#e5e7eb" stroke="#2f3b4a" stroke-width="1.4"/><path d="M5 14.5c0-4 3-7.5 7-7.5s7 3.5 7 7.5z" fill="#f5deb3" stroke="#2f3b4a" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 14.5c.4-2.6 1.4-4.4 2.4-5.4M12 14.5c.2-2.8 1-4.6 2-5.6M15.3 14.5c0-2 .4-3.4 1-4.4" stroke="#b45309" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="18.5" cy="8.5" r="1.6" fill="#65a30d"/>'),
  arancini: svg('<circle cx="8" cy="13" r="4.2" fill="#e08a1e" stroke="#2f3b4a" stroke-width="1.5"/><circle cx="16" cy="13" r="4.2" fill="#e08a1e" stroke="#2f3b4a" stroke-width="1.5"/><circle cx="12" cy="8" r="4.2" fill="#f4a52a" stroke="#2f3b4a" stroke-width="1.5"/>'),
  calamari: svg('<ellipse cx="12" cy="15" rx="9" ry="4.5" fill="#fffdf7" stroke="#2f3b4a" stroke-width="1.5"/><circle cx="8.5" cy="13" r="2.4" fill="none" stroke="#e9c27a" stroke-width="2"/><circle cx="13" cy="12" r="2.4" fill="none" stroke="#e9c27a" stroke-width="2"/><circle cx="15.5" cy="15.5" r="2.2" fill="none" stroke="#e9c27a" stroke-width="2"/><path d="M17.5 10.5l2-1.5" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>'),
  margherita: svg('<circle cx="12" cy="12" r="9" fill="#f6c768" stroke="#2f3b4a" stroke-width="1.6"/><circle cx="12" cy="12" r="6.8" fill="#e5484d"/><circle cx="9.5" cy="10" r="1.6" fill="#fffdf7"/><circle cx="14.6" cy="13.5" r="1.6" fill="#fffdf7"/><path d="M13 8.6l2 1.2M9 14.6l1.8-.8" stroke="#3cb371" stroke-width="1.8" stroke-linecap="round"/>'),
  spaghetti: svg('<ellipse cx="12" cy="15" rx="9" ry="4.5" fill="#fffdf7" stroke="#2f3b4a" stroke-width="1.5"/><path d="M6.5 14.5c1.5-4 3-4 4.5 0s3 4 4.5 0 2-3 2.5-1" fill="none" stroke="#f2c94c" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="11.5" r="2.4" fill="#e5484d" stroke="#2f3b4a" stroke-width="1"/>'),
  bruschetta: svg('<rect x="3" y="9" width="18" height="7" rx="3" fill="#e0a85a" stroke="#2f3b4a" stroke-width="1.5"/><circle cx="8" cy="11.6" r="1.5" fill="#e5484d"/><circle cx="12" cy="12.6" r="1.5" fill="#e5484d"/><circle cx="16" cy="11.6" r="1.5" fill="#e5484d"/><path d="M10 10.5l1.4.6M14.5 10.6l1.4-.4" stroke="#3cb371" stroke-width="1.4" stroke-linecap="round"/>'),
  lasagna: svg('<rect x="4" y="6" width="16" height="12" rx="1.5" fill="#f6dca0" stroke="#2f3b4a" stroke-width="1.5"/><path d="M4 10h16M4 14h16" stroke="#e5484d" stroke-width="2.2"/><path d="M5 6.6h14" stroke="#e08a1e" stroke-width="1.4"/>'),
  risotto: svg('<ellipse cx="12" cy="15" rx="9" ry="4.5" fill="#fffdf7" stroke="#2f3b4a" stroke-width="1.5"/><path d="M5.5 14a6.5 4.6 0 0 1 13 0z" fill="#f3e3b0" stroke="#2f3b4a" stroke-width="1.2"/><circle cx="10" cy="12.2" r=".9" fill="#3cb371"/><circle cx="13.6" cy="11.4" r=".9" fill="#3cb371"/><circle cx="12" cy="13" r=".9" fill="#9a6236"/>'),
  ossobuco: svg('<ellipse cx="12" cy="15" rx="9" ry="4.5" fill="#fffdf7" stroke="#2f3b4a" stroke-width="1.5"/><ellipse cx="12" cy="12.5" rx="5.5" ry="3.6" fill="#8a4b25" stroke="#2f3b4a" stroke-width="1.3"/><circle cx="12" cy="12.3" r="1.7" fill="#fffdf7" stroke="#2f3b4a" stroke-width="1"/><path d="M6 15.5h2.5M15.5 15.6H18" stroke="#e08a1e" stroke-width="1.6" stroke-linecap="round"/>'),
};

// Same four places on the cook line as the Cantina's stations.
const STATIONS = [
  { id: 'pizza', name: 'Wood oven', x: -9.4 },
  { id: 'pasta', name: 'Pasta range', x: -6.2 },
  { id: 'grill', name: 'Grill', x: -3.0 },
  { id: 'cold', name: 'Antipasti', x: 0.2 },
];

// The ids match the Cantina's, so every job works the same way; the bread station and the
// violinist stand in for the salsa bar and the mariachis.
const STAFF = [
  { id: 'server', name: 'Waiter', role: 'Takes orders, carries plates out in pairs, brings wine from the bar, collects cash', cost: [450, 700, 1400, 2000], wage: 32, kind: 'job', shirt: C.ink },
  { id: 'host', name: 'Maître d\'', role: 'Seats waiting guests at a table that fits', cost: [400], wage: 26, kind: 'job', shirt: 0x1e3a5f },
  { id: 'cook', name: 'Cook', role: 'Starts orders at free stations', cost: [600, 900], wage: 38, kind: 'job', shirt: C.paper },
  { id: 'prep', name: 'Prep cook', role: 'Support: cooking is 30% faster', cost: [750], wage: 32, kind: 'support', after: 'cook', shirt: C.green },
  { id: 'busboy', name: 'Busboy', role: 'Clears tables, washes dishes by hand and loads the dishwasher', cost: [450, 700, 1300], wage: 26, kind: 'job', shirt: 0x64748b },
  { id: 'bartender', name: 'Bartender', role: 'Mixes cocktails for everyone at the bar: without one, bar guests are not served', cost: [1600], wage: 42, kind: 'job', shirt: 0x7c2d12 },
  { id: 'trucker', name: 'Truck driver', role: 'Support: drives the Trattoria\'s own farm truck with wheat and grapes and carries the crates in; supplier orders cost 30% less', cost: [1000], wage: 32, kind: 'support', needs: 'farm', shirt: 0x4d6b2f },
  { id: 'salsa', name: 'Bread station', role: 'Support: warm focaccia and olive oil at every table make all sales 5% bigger, drinks included', cost: [4200], wage: 58, kind: 'support', shirt: C.orange },
  { id: 'mariachi', name: 'String trio', role: 'Support: plays in the middle of the room, so guests stay patient 30% longer', cost: [1600], wage: 55, kind: 'support', shirt: C.ink },
  { id: 'manager', name: 'Manager', role: 'Fills in on any job when the team is stretched: seats, serves, pours wine, mixes drinks, cooks and washes up, and reorders ingredients when the pantry runs out', cost: [4000], wage: 110, kind: 'boss', shirt: 0x14532d },
];

// The Trattoria is wider than the Cantina: x runs -20..12. Booths fill the new left wing by the
// hotel door, then come the 2-seat tables, the string trio in the middle and two long tables for six.
const ROOM = [-20, 12];
const BOOTHS = [[-18.2, -3.0], [-14.6, -3.0], [-18.2, 1.6], [-14.6, 1.6]];
const BOOTH_COST = [400, 600, 800, 1000];
const TABLES = [[-9.4, -2.6], [-5.4, -2.6], [-9.4, 2.4], [-5.4, 2.4]];
const TABLE_COST = [0, 0, 0, 300];
const LONGS = [[3.4, -2.8], [3.4, 2.6]];
const LONG_COST = [500, 900];
const STAGE = { x: -1.2, z: -0.1 };

const STOOLS = [4, 6, 8];
const EXTRA_UPGRADES = [
  { id: 'stools', name: 'More bar stools', cost: [600, 1400], sub: n => `${STOOLS[n]} stools at the cocktail bar`, next: n => `${STOOLS[n + 1]} stools` },
  { id: 'vines', name: 'Italian vines', cost: [700], decor: true, sub: n => (n ? 'Grapevines climb the walls: guests wait 15% longer' : 'Bare plaster walls'), next: () => 'grapevines along the walls, guests wait 15% longer' },
  { id: 'busts', name: 'Roman busts', cost: [900, 1800], decor: true, sub: n => (n ? `${n * 2} marble busts on pedestals: guests wait ${n * 10}% longer` : 'No statues yet'), next: n => `${(n + 1) * 2} busts, guests wait 10% longer` },
  { id: 'cocktails', name: 'Signature cocktails', cost: [800, 1800, 3500], sub: n => `Drinks sell for $${10 + 3 * n}${n ? ', and guests stay for more rounds' : ''}`, next: n => `$${13 + 3 * n} drinks` },
];

const OLIVE = 0x7d8f5a, LEMON = 0xfde047, MARBLE = 0xf1f1ee;
// The dining-room floor, drawn once onto a canvas: 64 px to a unit, 24 x 16 units.
const floorMats = {};
function marbleFloor(width) {
  if (floorMats[width]) return floorMats[width];
  const U = 64, W = width * U, H = 16 * U;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#1f3d2b'; x.fillRect(0, 0, W, H);
  const b = 0.55 * U;
  x.save();
  x.beginPath(); x.rect(b, b, W - 2 * b, H - 2 * b); x.clip();
  x.translate(W / 2, H / 2); x.rotate(Math.PI / 4);
  const sq = 1.5 * U, n = Math.ceil(Math.hypot(W, H) / sq / 2) + 1;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    x.fillStyle = (i + j) % 2 ? '#e2dccd' : '#f4efe3';
    x.fillRect(i * sq, j * sq, sq, sq);
    x.strokeStyle = 'rgba(160,145,120,.55)'; x.lineWidth = 2;
    x.strokeRect(i * sq, j * sq, sq, sq);
  }
  // faint veins
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.strokeStyle = 'rgba(150,140,125,.22)'; x.lineWidth = 1.5;
  for (let v = 0; v < 160; v++) {
    const px = (rnd() - 0.5) * 2 * n * sq, py = (rnd() - 0.5) * 2 * n * sq;
    x.beginPath(); x.moveTo(px, py);
    x.bezierCurveTo(px + rnd() * 50, py + rnd() * 30, px + rnd() * 70, py - rnd() * 30, px + 60 + rnd() * 50, py + (rnd() - 0.5) * 40);
    x.stroke();
  }
  x.restore();
  x.strokeStyle = '#c9a227'; x.lineWidth = 4;
  x.strokeRect(b - 6, b - 6, W - 2 * b + 12, H - 2 * b + 12);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return (floorMats[width] = new THREE.MeshLambertMaterial({ map: tex }));
}

function potTree(k, g, x, z, s, fruit) {
  k.S.cyl(g, 0.38 * s, 0.3 * s, 0.5 * s, C.terracotta, x, 0, z, 8);
  k.S.cyl(g, 0.07 * s, 0.09 * s, 0.9 * s, C.trunk, x, 0.5 * s, z, 6);
  k.S.ball(g, 0.62 * s, fruit ? C.leafDark : OLIVE, x, 1.65 * s, z);
  if (fruit) for (const [dx, dy, dz] of [[0.4, 0.1, 0.3], [-0.35, -0.1, 0.35], [0.1, 0.35, -0.4], [-0.3, 0.25, -0.2]])
    k.S.ball(g, 0.1 * s, fruit, x + dx * s, (1.65 + dy) * s, z + dz * s, { edges: false });
}

export const TRATTORIA = {
  ...CANTINA,
  id: 'trattoria', title: 'Trattoria', lastCallLine: 0, // at 8pm everyone still in line is sent home
  ownsDay: false, bar: true, meat: 'turkey',
  store: S => (S.trattoria ||= { open: true }),
  DISHES, ADDONS, GUESTS, RECIPE_ORDER, ICON, STAFF, STATIONS, BOOTHS, BOOTH_COST, TABLES, TABLE_COST, LONGS, LONG_COST,
  serverHomes: [[1.0, -4.6], [-0.2, -4.6], [-1.4, -4.6], [-2.6, -4.6]], // the Cantina's spots are under a long table here
  room: ROOM, fit: [39, 32], sideDoor: { z: [4.6, 7.4], label: 'HOTEL', go: 'hotel' },
  cloth: true, chairColors: [0x7f1d1d], boothColors: [0x7f1d1d, 0x14532d], courses: true, winePrice: 9,
  decorNames: ['Lemon trees', 'Tricolore banners', 'Chandeliers'],
  extraUpgrades: EXTRA_UPGRADES,
  busCartCost: [12000, 18000, 24000], // one per busboy
  upCost: { indwash: [35000] },
  lineCost: 25000, // the guest pager system
  cartCost: [4000, 8000, 14000, 22000], // up to 4 serving carts
  gate: ['server', 'host', 'cook', 'busboy'], // the opening crew, hired before anything else
  floor: [0xb9824f, 0xe8d3b0], wall: 0xf1e4c8, trim: 0x4d6b2f, bg: 0xf3ead8,
  openSign: 'APERTO', openBg: '#15803d', menuTitle: 'MENU',
  buyCost: R => (R.staff.trucker ? 21 : 30),
  dispensa: [-14.2, -7.6], // where the truck driver sets the crates down
  patience: R => 1 / (1 + 0.15 * (R.up.vines || 0) + 0.1 * (R.up.busts || 0)), // vines and busts keep guests happy to wait
  supplierNote: R => (R.staff.trucker ? 'Your truck driver brings wheat and grapes from the farm' : 'Grow wheat and grapes at the farm. Hire the Truck driver to bring them here (and cut supplier prices)'),
  ceiling() {}, // a plain plaster ceiling
  wallArt: null, // the Cantina's fiesta walls stay at the Cantina
  // polished marble laid on the diagonal, framed by a dark green border
  diningFloor(k, room, x0, x1) {
    const m = k.box(room, x1 - x0, 0.3, 16, 0xe9e1cf, (x0 + x1) / 2, -0.3, 2, { edges: false });
    m.castShadow = false;
    m.material = [m.material, m.material, marbleFloor(x1 - x0), m.material, m.material, m.material];
  },
  // the storeroom behind the kitchen wall, in the new left wing: flour sacks, grape crates, wine barrels
  backRoom(k, room, x0, Z) {
    k.S.box(room, 7.6, 1.3, 1.6, C.paper, x0 + 4, 0, Z);
    k.S.box(room, 7.7, 0.12, 1.7, C.steel, x0 + 4, 1.3, Z);
    for (let i = 0; i < 5; i++) k.S.cyl(room, 0.3, 0.34, 0.6, 0xe7d7b1, x0 + 1.2 + i * 0.7, 1.42, Z, 8);
    for (let i = 0; i < 3; i++) {
      k.S.box(room, 0.7, 0.4, 0.6, C.woodLight, x0 + 5.0 + i * 0.8, 1.42, Z);
      for (const dx of [-0.15, 0.15]) k.S.ball(room, 0.14, 0x6b21a8, x0 + 5.0 + i * 0.8 + dx, 1.9, Z, { edges: false });
    }
    for (let i = 0; i < 3; i++) { const b = k.cyl(room, 0.5, 0.5, 1.1, 0x7c3a1d, x0 + 1.4 + i * 1.3, 0.5, -7.0, 12); b.rotation.z = Math.PI / 2; }
    k.sign(room, 'DISPENSA', 2.2, 0.45, x0 + 4, 3.4, -9.95, { bg: '#4d6b2f', fg: '#fffdf7' });
  },
  stations(k, room, Z) {
    // wood-fired pizza oven
    k.S.box(room, 2.6, 0.3, 1.3, 0xa16207, -9.4, 1.42, Z);
    k.S.dome(room, 1.0, C.terracotta, -9.4, 1.72, Z, 12);
    k.S.box(room, 0.75, 0.48, 0.05, 0x1f1206, -9.4, 1.74, Z + 0.98, { edges: false, emissive: 0x7a2a00 });
    k.S.cyl(room, 0.16, 0.18, 1.0, 0x7c3a1d, -9.4, 2.6, Z - 0.2, 8);
    // pasta range: two big pots
    for (const x of [-6.8, -5.6]) {
      k.S.cyl(room, 0.45, 0.42, 0.55, C.steel, x, 1.42, Z, 12);
      k.S.cyl(room, 0.4, 0.4, 0.03, 0xdbeafe, x, 1.96, Z, 12, { edges: false });
    }
    // grill
    k.S.box(room, 2.0, 0.3, 1.2, 0x3a3a3a, -3.0, 1.42, Z);
    for (let i = 0; i < 6; i++) k.S.box(room, 0.05, 0.03, 1.0, 0x7f1d1d, -3.75 + i * 0.3, 1.73, Z, { edges: false, emissive: 0x551100 });
    // antipasti counter: marble, tomatoes, basil and bread
    k.S.box(room, 2.2, 0.08, 1.2, MARBLE, 0.2, 1.42, Z);
    for (const x of [-0.5, -0.2, 0.1]) k.S.ball(room, 0.13, C.red, x, 1.62, Z - 0.2, { edges: false });
    k.S.ball(room, 0.16, C.leaf, 0.5, 1.6, Z - 0.2, { edges: false });
    k.S.box(room, 0.8, 0.22, 0.3, 0xe0a85a, 0.5, 1.5, Z + 0.25);
  },
  plants(k, room) {
    potTree(k, room, ROOM[0] + 0.8, -5.2, 0.9);
    potTree(k, room, ROOM[0] + 0.8, 8.9, 0.9);
    potTree(k, room, 11.4, -5.3, 0.9);
  },
  dish(k, g, d, roll) {
    if (d === 'arancini') {
      for (const [x, z] of [[-0.12, -0.08], [0.12, -0.08], [0, 0.12]]) k.S.ball(g, 0.12, 0xe08a1e, x, 0.13, z, { edges: false });
    } else if (d === 'calamari') {
      for (const [x, z] of [[-0.12, 0], [0.1, -0.1], [0.08, 0.14]]) { const r = k.cyl(g, 0.1, 0.1, 0.05, 0xe9c27a, x, 0.04, z, 8, { edges: false }); r.rotation.x = 0.3; }
      k.S.ball(g, 0.06, 0xfde047, 0.22, 0.08, 0.05, { edges: false });
    } else if (d === 'margherita') {
      k.S.cyl(g, 0.34, 0.34, 0.06, 0xf6c768, 0, 0.04, 0, 14, { edges: false });
      k.S.cyl(g, 0.28, 0.28, 0.02, C.red, 0, 0.1, 0, 14, { edges: false });
      for (const [x, z] of [[-0.1, -0.08], [0.12, 0.06], [-0.02, 0.15]]) k.S.ball(g, 0.06, C.paper, x, 0.13, z, { edges: false });
    } else if (d === 'spaghetti') {
      k.S.dome(g, 0.26, 0xf3d27a, 0, 0.04, 0, 10, { edges: false });
      k.S.ball(g, 0.1, C.red, 0, 0.3, 0, { edges: false });
    } else if (d === 'bruschetta') {
      for (const z of [-0.16, 0, 0.16]) {
        k.S.box(g, 0.42, 0.06, 0.12, 0xe0a85a, 0, 0.04, z, { edges: false });
        k.S.box(g, 0.34, 0.04, 0.09, C.red, 0, 0.1, z, { edges: false });
      }
    } else if (d === 'lasagna') {
      [0xf6dca0, C.red, 0xf6dca0, C.red, 0xf6dca0].forEach((c, i) => k.box(g, 0.42, 0.05, 0.32, c, 0, 0.04 + i * 0.05, 0, { edges: false }));
    } else if (d === 'risotto') {
      k.S.dome(g, 0.27, 0xf3e3b0, 0, 0.04, 0, 10, { edges: false });
      k.S.ball(g, 0.05, C.leaf, 0.08, 0.27, 0.05, { edges: false });
    } else if (d === 'ossobuco') {
      k.S.cyl(g, 0.24, 0.26, 0.14, 0x8a4b25, 0, 0.04, 0, 10, { edges: false });
      k.S.cyl(g, 0.08, 0.08, 0.04, C.paper, 0, 0.18, 0, 8, { edges: false });
    } else roll(0xe0a85a);
  },
  // the bread station, in the salsa bar's spot
  salsa(k, person, def) {
    const g = new THREE.Group();
    k.S.box(g, 0.9, 1.1, 2.6, 0x7c4a2a, 0, 0, 0);
    k.S.box(g, 1.0, 0.1, 2.7, MARBLE, 0, 1.1, 0);
    for (const z of [-0.8, -0.1]) k.S.box(g, 0.45, 0.22, 0.5, 0xd29a4e, 0, 1.2, z);
    k.S.cyl(g, 0.08, 0.1, 0.45, 0x65a30d, 0, 1.2, 0.55, 8);
    k.S.cyl(g, 0.22, 0.2, 0.08, C.paper, 0, 1.2, 0.95, 10);
    k.sign(g, 'PANE', 1.2, 0.4, 0, 1.9, 0, { bg: '#4d6b2f', fg: '#fffdf7' }).rotation.y = Math.PI / 2;
    const p = person(def.shirt, { apron: true }); p.position.set(-0.85, 0, 0); p.rotation.y = Math.PI / 2; g.add(p);
    return { group: g, p };
  },
  // a string trio on a round stage in the middle of the room
  music(k, person, def) {
    const g = new THREE.Group();
    k.S.cyl(g, 1.15, 1.2, 0.25, 0x5a3b22, 0, 0, 0, 16);
    k.S.cyl(g, 1.17, 1.17, 0.03, C.gold, 0, 0.25, 0, 16, { edges: false });
    [[-0.55, -0.25, 0x1e293b], [0.55, -0.25, C.ink], [0, 0.45, 0x3b0764]].forEach(([x, z, shirt], i) => {
      const m = person(shirt, { tie: true, hair: [0x5a3b22, C.ink, 0xc9a05a][i] });
      m.position.set(x, 0.28, z); m.rotation.y = Math.atan2(-x, -z) + Math.PI; g.add(m);
      if (i < 2) {
        const v = k.box(m, 0.18, 0.5, 0.12, 0x9a3412, 0.3, 1.55, 0.25); v.rotation.z = -0.9;
        const bow = k.box(m, 0.03, 0.7, 0.03, C.paper, 0.05, 1.55, 0.4, { edges: false }); bow.rotation.z = 1.1;
      } else {
        k.S.box(m, 0.45, 1.2, 0.25, 0x7c2d12, 0, 0.05, 0.45); // the cello
        const bow = k.box(m, 0.7, 0.03, 0.03, C.paper, 0, 0.8, 0.62, { edges: false }); bow.rotation.z = 0.2;
      }
    });
    g.position.set(STAGE.x, 0, STAGE.z);
    return g;
  },
  decor(k, g, n, up = {}) {
    if (up.vines) {
      // grapevines along the top of the back and left walls, with bunches hanging down
      const vine = (x, z, i, alongX) => {
        const y = 4.3 + Math.sin(i * 1.3) * 0.25;
        k.S.ball(g, 0.24 + (i % 3) * 0.05, i % 2 ? C.leaf : C.leafDark, x, y, z, { edges: false });
        if (i % 2) k.S.box(g, alongX ? 0.6 : 0.05, 0.05, alongX ? 0.05 : 0.6, C.trunk, x, y - 0.05, z, { edges: false });
        if (i % 4 === 1) for (const dy of [0, 0.16, 0.3]) k.S.ball(g, 0.1 - dy * 0.12, 0x6b21a8, x, y - 0.3 - dy, z, { edges: false });
        if (i % 5 === 3) k.S.box(g, 0.04, 0.9, 0.04, C.leafDark, x, y - 1.0, z, { edges: false }); // a tendril
      };
      let i = 0;
      for (let x = ROOM[0] + 0.3; x < ROOM[1]; x += 0.55) vine(x, -9.9, i++, true);
      for (let z = -9.6; z < 9.8; z += 0.55) if (z < 4.3 || z > 7.7) vine(ROOM[0] + 0.2, z, i++, false);
    }
    if (up.busts) {
      const spots = [[ROOM[0] + 0.8, 3.95], [ROOM[0] + 0.8, 8.05], [-12.0, -5.2], [-12.2, 6.6]].slice(0, up.busts * 2);
      spots.forEach(([x, z], j) => {
        k.S.cyl(g, 0.38, 0.42, 0.18, 0xe7e5df, x, 0, z, 10);
        k.S.box(g, 0.5, 1.2, 0.5, 0xf1f0ec, x, 0.18, z);
        k.S.box(g, 0.62, 0.1, 0.62, 0xe7e5df, x, 1.38, z);
        const b = new THREE.Group(); b.position.set(x, 1.48, z); b.rotation.y = j < 2 ? Math.PI / 2 : Math.PI / 4; g.add(b);
        k.S.box(b, 0.7, 0.36, 0.34, 0xeeede8, 0, 0, 0);       // shoulders and toga
        k.S.box(b, 0.16, 0.38, 0.36, 0xe4e2dc, 0.22, 0.05, 0.02, { edges: false }); // drape
        k.S.cyl(b, 0.1, 0.12, 0.2, 0xeeede8, 0, 0.36, 0, 8);   // neck
        k.S.ball(b, 0.24, 0xf4f3ef, 0, 0.68, 0);              // head
        k.S.ball(b, 0.06, 0xeeede8, 0, 0.66, 0.24, { edges: false }); // nose
        for (let l = 0; l < 6; l++) k.S.ball(b, 0.06, 0x84a35a, Math.cos(l * Math.PI / 3) * 0.22, 0.86, Math.sin(l * Math.PI / 3) * 0.22, { edges: false }); // laurel wreath
      });
    }
    if (n >= 1) for (const [x, z] of [[1.4, 9.3], [4.4, 9.3], [7.2, 9.3], [-12.2, 9.3], [-16.4, 9.3]]) potTree(k, g, x, z, 0.85, LEMON);
    if (n >= 2) {
      // green, white and red banners on the left wall
      [-5.0, 8.8].forEach(z => {
        [0x15803d, C.paper, C.redDark].forEach((c, i) => k.box(g, 0.06, 1.9, 0.3, c, ROOM[0] + 0.06, 2.3, z - 0.3 + i * 0.3, { edges: false }));
        k.S.box(g, 0.08, 0.06, 1.0, C.wood, ROOM[0] + 0.08, 4.25, z, { edges: false });
      });
    }
    if (n >= 3) {
      // brass chandeliers with candles over the tables
      for (const [x, z] of [...BOOTHS, ...TABLES, ...LONGS]) {
        k.S.box(g, 0.03, 0.75, 0.03, C.ink, x, 3.85, z, { edges: false }); // hangs from the ceiling
        k.S.cyl(g, 0.55, 0.45, 0.08, C.gold, x, 3.8, z, 12);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          k.S.cyl(g, 0.04, 0.04, 0.16, C.paper, x + Math.cos(a) * 0.45, 3.88, z + Math.sin(a) * 0.45, 5, { edges: false });
          k.S.ball(g, 0.05, 0xfde68a, x + Math.cos(a) * 0.45, 4.08, z + Math.sin(a) * 0.45, { edges: false, emissive: 0xb45309 });
        }
      }
    }
  },
};
