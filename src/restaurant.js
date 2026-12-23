import * as THREE from 'three';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';
import { branchKiosk } from './kiosk.js';
import { bakeStatic } from './bake.js';
import { FRESH_BONUS, FRESH_CAP, freshBonus } from './farm.js';

// ---------- menu ----------
// Dishes with a cost are recipes you buy; the rest are on the menu from day one.
export const DISHES = {
  taco:        { name: 'Tacos',       price: 9,  time: 4, station: 'comal', w: 3 },
  quesadilla:  { name: 'Quesadilla',  price: 10, time: 5, station: 'comal', w: 2 },
  burrito:     { name: 'Burrito',     price: 13, time: 6, station: 'wrap',  w: 2.5 },
  enchiladas:  { name: 'Enchiladas',  price: 14, time: 7, station: 'oven',  w: 2,   cost: 255, blurb: 'Baked in the oven' },
  chimichanga: { name: 'Chimichanga', price: 16, time: 8, station: 'fryer', w: 2.5, cost: 340, blurb: 'A fried burrito' },
  tamales:     { name: 'Tamales',     price: 13, time: 8, station: 'oven',  w: 1.8, cost: 425, blurb: 'Steamed in the oven' },
  wings:       { name: 'Chicken wings', price: 12, time: 5, station: 'comal', w: 2.5, meat: 'wings', cost: 600, needs: 'warehouse', needName: 'the Food Warehouse', blurb: 'Animal Farm wings from the Food Warehouse: cooked while it has delivered some' },
  fajitas:     { name: 'Sizzling fajitas', price: 20, time: 9, station: 'comal', w: 1.6, cost: 680, blurb: 'Big ticket, cooked on the comal' },
};
// Add-ons need no cooking: guests add them to their bill.
export const ADDONS = {
  agua:    { name: 'Aguas frescas', price: 3, cost: 125, chance: 0.5,  blurb: 'Horchata and jamaica, added to bills' },
  guac:    { name: 'Guacamole',     price: 3, cost: 170, chance: 0.4,  blurb: 'Side add-on for any meal' },
  churros: { name: 'Churros',       price: 8, cost: 210, chance: 0.5, blurb: 'Dessert add-on: half the guests order one' },
  margarita: { name: 'Margaritas',  price: 7, cost: 765, chance: 0.4, needs: 'trattoria', needName: 'the Trattoria', blurb: 'Lime and salt, added to bills' },
};
// ---------- guests ----------
// drain = how fast they lose patience, tip and eat = multipliers, needs = what must exist first.
export const GUESTS = {
  regular:  { name: 'Regular',     sizes: [1, 2], w: 10,  drain: 1,    tip: 1,    eat: 1 },
  business: { name: 'Business',    sizes: [1],    w: 3,   drain: 1.5,  tip: 1.7,  eat: 0.6 },
  family:   { name: 'Family',      sizes: [3, 4], w: 4,   drain: 1,    tip: 1,    eat: 1.2, needs: 'booth' },
  senior:   { name: 'Seniors',     sizes: [2],    w: 2.5, drain: 0.55, tip: 1.15, eat: 1.7 },
  critic:   { name: 'Food critic', sizes: [1],    w: 0.6, drain: 1.4,  tip: 1,    eat: 1,   minDay: 3 },
  tourist:  { name: 'Hotel guest', sizes: [1, 2], w: 3,   drain: 1,    tip: 1.35, eat: 1,   needs: 'hotel' },
};
const RECIPE_ORDER = ['agua', 'guac', 'churros', 'enchiladas', 'chimichanga', 'tamales', 'wings', 'fajitas', 'margarita'];

const svg = body => `<svg viewBox="0 0 24 24" width="20" height="20">${body}</svg>`;
const ICON = {
  wings: svg('<path d="M8 15.5c-3.2 0-5-2.6-4.4-5.4.6-3 3.8-4.8 6.8-4 3 .8 4.6 3.6 3.8 6.2l3.6 3.6" fill="#c2410c" stroke="#2f3b4a" stroke-width="1.5" stroke-linejoin="round"/><path d="M14.2 12.4l3.6 3.6" stroke="#2f3b4a" stroke-width="1.5"/><circle cx="18.6" cy="17.4" r="1.6" fill="#fff7ed" stroke="#2f3b4a" stroke-width="1.3"/><circle cx="19.6" cy="15.6" r="1.3" fill="#fff7ed" stroke="#2f3b4a" stroke-width="1.3"/><path d="M6 10.5c.8-1.6 2.4-2.4 4-2.2" stroke="#fdba74" stroke-width="1.3" fill="none" stroke-linecap="round"/>'),
  taco: svg('<path d="M3 17a9 9 0 0 1 18 0z" fill="#f2c94c" stroke="#2f3b4a" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.6 14c1.5-1.6 3.3-2.4 5.4-2.4s3.9.8 5.4 2.4" fill="none" stroke="#3cb371" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="12.9" r="1.1" fill="#e5484d"/><circle cx="14.2" cy="12.9" r="1.1" fill="#e5484d"/>'),
  quesadilla: svg('<path d="M4 18.5L12 5l8 13.5z" fill="#f6c768" stroke="#2f3b4a" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.4 15h7.2M10.2 12h3.6" stroke="#e08a1e" stroke-width="1.6" stroke-linecap="round"/>'),
  burrito: svg('<rect x="2.5" y="8" width="19" height="8.5" rx="4.2" fill="#ecd3a0" stroke="#2f3b4a" stroke-width="1.6"/><path d="M9 8.3l-2.2 8M14.5 8.3l-2.2 8" stroke="#c89b6a" stroke-width="1.5"/><circle cx="19" cy="12.2" r="1.6" fill="#3cb371"/>'),
  chimichanga: svg('<rect x="2.5" y="8" width="19" height="8.5" rx="4.2" fill="#e08a1e" stroke="#2f3b4a" stroke-width="1.6"/><circle cx="8" cy="11" r=".9" fill="#fde68a"/><circle cx="12" cy="13.4" r=".9" fill="#fde68a"/><circle cx="16" cy="10.8" r=".9" fill="#fde68a"/><path d="M10 6.2c1.4-1 3-1 4.2 0" stroke="#fffdf7" stroke-width="1.8" stroke-linecap="round" fill="none"/>'),
  enchiladas: svg('<rect x="3" y="7" width="18" height="4.6" rx="2.3" fill="#f6dca0" stroke="#2f3b4a" stroke-width="1.5"/><rect x="3" y="12.4" width="18" height="4.6" rx="2.3" fill="#f6dca0" stroke="#2f3b4a" stroke-width="1.5"/><path d="M4 9.2c3-1.6 6 1.4 9 0s5-1 7 0M4 14.6c3-1.6 6 1.4 9 0s5-1 7 0" stroke="#e5484d" stroke-width="2" fill="none" stroke-linecap="round"/>'),
  tamales: svg('<path d="M5 18L12 4l7 14z" fill="#d9c27a" stroke="#2f3b4a" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.5 13h7" stroke="#f2c94c" stroke-width="3" stroke-linecap="round"/><path d="M12 4v14" stroke="#9c8a4a" stroke-width="1"/>'),
  fajitas: svg('<ellipse cx="11" cy="13.5" rx="8.5" ry="5" fill="#3a3a3a" stroke="#2f3b4a" stroke-width="1.5"/><path d="M19 13.5h3.5" stroke="#2f3b4a" stroke-width="2.2" stroke-linecap="round"/><path d="M6.5 13l3-1.5M9 15l3.5-2M12.5 12l3 1.5M7.5 11l2 .5" stroke="#e5484d" stroke-width="1.6" stroke-linecap="round"/><path d="M10 15.5l4-1" stroke="#3cb371" stroke-width="1.6" stroke-linecap="round"/><path d="M8 6c0-1.5 1-1.5 1-3M12 6c0-1.5 1-1.5 1-3" stroke="#94a3b8" stroke-width="1.2" fill="none" stroke-linecap="round"/>'),
};

// ---------- layout ----------
// The room runs x -12..12, z -10..10. The kitchen is walled off behind z = -6:
// food comes out through the pass, dirty plates go in through the dish window,
// and anyone else walks through the kitchen door.
const KZ = -6;                              // the kitchen wall
const COUNTER_Z = -9.1, STAND_Z = -7.6;     // the cook line and where cooks stand
const PASS_Z = KZ, PICK_Z = -5.0;           // pass counter and the dining-room side of it
const PASS_X = Array.from({ length: 8 }, (_, i) => -6.85 + i * 1.15);
const PASS_SIZE = [4, 6, 8];
const DOOR_X = 4.0, DOOR_IN = new THREE.Vector3(DOOR_X, 0, -7.0), DOOR_OUT = new THREE.Vector3(DOOR_X, 0, -5.0);
const DISH_X = 7.6, DROP = new THREE.Vector3(DISH_X, 0, PICK_Z);
const SINK_X = 8.6, WASH = new THREE.Vector3(SINK_X, 0, STAND_Z);
const RACK_SIZE = [6, 10];
const HAND_WASH = 1.6;                           // seconds per plate at the sink
const MACHINE_LOAD = 8, MACHINE_TIME = 10;       // the dishwasher machine
const IND_RACK = 30, IND_LOAD = 30, IND_TIME = 4;  // the industrial dishwasher (with the Industrial Factory): a 30-plate rack, washed fast
const MACHINE_X = 10.6, LOADER = new THREE.Vector3(MACHINE_X, 0, STAND_Z);
const EXIT = new THREE.Vector3(15, 0, 7.2);
const DAY_LEN = 150;
const QUEUE_SIZE = [4, 8, Infinity]; // the last tier is the guest pager system: nobody is turned away, but they still lose patience
const SALSA = { x: 8.9, z: 0.6 };
// The Trattoria's cocktail bar runs along the front wall; staff go behind it past its open end.
const BAR_Z = 8.5, STOOL_Z = 7.35, STOOLS = [4, 6, 8];
const BAR_HOME = new THREE.Vector3(-4.2, 0, 9.35);
// The way round the bar's open end: behind the counter (IN), the gap beside its end (OUT), and the
// dining-room side of that gap (FRONT). Straight lines between these never cut back behind the counter.
const BAR_IN = new THREE.Vector3(-1.1, 0, 9.4), BAR_OUT = new THREE.Vector3(0.3, 0, 9.4), BAR_FRONT = new THREE.Vector3(0.3, 0, 7.9);
const WINE = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M7 3h10c0 5-2 8-5 8s-5-3-5-8z" fill="#9f1239" stroke="#2f3b4a" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 11v8M8 20h8" stroke="#2f3b4a" stroke-width="1.6" stroke-linecap="round"/></svg>';
const COCKTAIL = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 4h16l-8 9z" fill="#f472b6" stroke="#2f3b4a" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 13v7M8 20h8" stroke="#2f3b4a" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.5" cy="4.5" r="1.8" fill="#84cc16" stroke="#2f3b4a" stroke-width="1"/></svg>';

const TABLES = [[-9.4, -2.6], [-4.8, -2.6], [-0.2, -2.6], [-9.4, 2.4], [-4.8, 2.4], [-0.2, 2.4]];
const TABLE_COST = [0, 0, 0, 95, 195, 340];
const BOOTHS = [[5.0, -2.4], [5.0, 2.9], [-7.2, 7.4], [-1.6, 7.4]];
const BOOTH_COST = [160, 270, 410, 550];
const CHAIR_COLORS = [C.red, C.green, C.orange, C.blue, C.purple, C.gold];
const BOOTH_COLORS = [C.redDark, 0x14b8a6, C.blue, C.greenDark];
const STATIONS = [
  { id: 'comal', name: 'Comal', x: -9.4 },
  { id: 'wrap', name: 'Burrito bar', x: -6.2 },
  { id: 'fryer', name: 'Fryer', x: -3.0 },
  { id: 'oven', name: 'Oven', x: 0.2 },
];

export const STAFF = [
  // cost = price of the 1st, 2nd, 3rd hire; wage is per worker per day
  { id: 'server', name: 'Server', role: 'Takes orders, carries plates out in pairs, collects cash', cost: [60, 100, 240], wage: 10, kind: 'job', shirt: C.green },
  { id: 'host', name: 'Host', role: 'Seats waiting guests at a table that fits', cost: [80], wage: 10, kind: 'job', shirt: C.purple },
  { id: 'cook', name: 'Cook', role: 'Starts orders at free stations', cost: [140, 210], wage: 20, kind: 'job', shirt: C.paper },
  { id: 'prep', name: 'Prep cook', role: 'Support: cooking is 30% faster', cost: [155], wage: 15, kind: 'support', after: 'cook', shirt: C.orange },
  { id: 'busboy', name: 'Busboy', role: 'Clears tables, washes dishes by hand and loads the dishwasher', cost: [55, 105], wage: 8, kind: 'job', shirt: 0x64748b },
  { id: 'salsa', name: 'Salsa bar attendant', role: 'Support: fresh chips and salsa at every table make all sales 5% bigger', cost: [1550], wage: 28, kind: 'support', shirt: C.red },
  { id: 'mariachi', name: 'Mariachi band', role: 'Support: guests stay patient 30% longer', cost: [135], wage: 13, kind: 'support', shirt: C.ink },
  { id: 'trucker', name: 'Trucker', role: 'Support: drives farm produce to the Cantina (and the Trattoria), and supplier orders cost 40% less', cost: [300], wage: 25, kind: 'support', needs: 'farm', shirt: C.blue },
  { id: 'manager', name: 'Manager', role: 'Fills in on any job when the team is stretched: seats, serves, cooks, buses and washes up, and reorders ingredients when the pantry runs out', cost: [1300], wage: 60, kind: 'boss', shirt: 0x1e3a5f },
];
// Decorations: each level makes every bill 8% bigger.
const DECOR_PCT = 8;
const BUS_CART = 16; // dirty plates a busboy's bus cart holds (several tables in one trip)
const BUS_TUB = 8;   // without a cart, a busboy's tub: still several tables a trip
const CART_PLATES = 6; // plates a waiter wheels out on a serving cart
const DECOR = ['Cactus garden and papel picado', 'Fiesta banners, talavera plates and chili ristras', 'String lights, a piñata, a sombrero and a guitar'];
const makeUpgrades = (DECOR, extra = [], lineCost = 15000, cartCost = [2500], pass = { size: PASS_SIZE, cost: [170, 380] }, busCartCost = [8000, 12000]) => [
  ...extra,
  { id: 'buscart', name: 'Bus carts', cost: busCartCost, needs: 'factory', needName: 'Needs the Industrial Factory', sub: n => (n ? `${n} bus cart${n > 1 ? 's' : ''}: a busboy wheels away up to ${BUS_CART} dirty plates, clearing table after table before heading to the dish window` : 'Busboys carry one table of plates at a time'), next: n => (n ? `bus cart ${n + 1}, for another busboy` : 'a bus cart: one busboy clears several tables in one trip') },
  { id: 'cart', name: cartCost.length > 1 ? 'Serving carts' : 'Serving cart', cost: cartCost, sub: n => (n ? `${n} serving cart${n > 1 ? 's' : ''}: a waiter wheels out up to ${CART_PLATES} plates at once for a big table` : 'Waiters carry the plates by hand'), next: n => (n ? 'a second cart, so two waiters can use one at once' : `a cart: a waiter takes up to ${CART_PLATES} plates in one trip`) },
  { id: 'decor', name: 'Decorations', cost: [425, 1000, 2100], sub: n => (n ? `${DECOR.slice(0, n).join(', ')}: every bill ${n * DECOR_PCT}% bigger` : 'A plain dining room'), next: n => `${DECOR[n].toLowerCase()}, bills +${DECOR_PCT}%` },
  { id: 'pass', name: 'Longer server line', cost: pass.cost, sub: n => `Holds ${pass.size[n]} plates`, next: n => `${pass.size[n + 1]} plates` },
  { id: 'wait', name: 'Waiting area', cost: [130, lineCost], sub: n => (n === 2 ? 'Guest pager system: everyone gets a buzzer, so the line never fills (they still lose patience). After 8 pm only the 8 places inside count: the rest go home' : n ? 'Benches: 8 in line, patience drains slower' : 'The line holds 4 parties'), next: n => (n ? 'a guest pager system: unlimited line, no one turned away' : '8 in line') },
  { id: 'rack', name: 'Bigger dish rack', cost: [170], sub: n => `Holds ${RACK_SIZE[n]} dirty plates`, next: n => `${RACK_SIZE[n + 1]} plates` },
  { id: 'indwash', name: 'Industrial dishwasher', cost: [25000], needs: 'factory', needName: 'Needs the Industrial Factory', sub: n => (n ? `Its rack holds ${IND_RACK} dirty plates and washes a full load in ${IND_TIME} s` : 'A steel conveyor dishwasher from the Industrial Factory'), next: () => `a ${IND_RACK}-plate rack that washes a full load in ${IND_TIME} s` },
  { id: 'machine', name: 'Dishwasher', cost: [510], sub: n => (n ? `Washes ${MACHINE_LOAD} plates in ${MACHINE_TIME} s. Someone only has to load it.` : `Hand washing takes ${HAND_WASH} s a plate`), next: () => `a machine for ${MACHINE_LOAD} plates at a time` },
];
const COOK_HOMES = [[-7.8, -7.4], [-4.6, -7.4]];
const SERVER_HOMES = [[2.4, -4.4], [1.2, -3.8], [3.0, -3.6]];
const BUSBOY_HOMES = [[7.0, -4.0], [8.2, -3.6], [9.3, -3.2]];
const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const HAIR = [C.ink, 0x5a3b22, 0x3b2a1a, 0xc9a05a, 0x8a3b2a];
const SHIRTS = [C.red, C.blue, C.gold, C.green, C.pink, C.purple, C.orange, 0x14b8a6];
const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
// the order symbol over a table that is ready to order
const ORDER_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>';
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
// where the people of a party stand in line, by party size
const OFFS = { 1: [[0, 0]], 2: [[-0.38, -0.15], [0.38, 0.15]], 3: [[-0.38, -0.3], [0.38, -0.3], [0, 0.35]], 4: [[-0.38, -0.3], [0.38, -0.3], [-0.38, 0.35], [0.38, 0.35]],
  5: [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.35], [0.5, 0.35], [0, 0]], 6: [[-0.55, -0.45], [0.55, -0.45], [-0.55, 0.45], [0.55, 0.45], [0, -0.1], [0, 0.6]],
  7: [[-0.55, -0.6], [0.55, -0.6], [-0.55, 0], [0.55, 0], [-0.55, 0.6], [0.55, 0.6], [0, -0.05]], 8: [[-0.55, -0.75], [0.55, -0.75], [-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25], [-0.55, 0.75], [0.55, 0.75]] };

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

// A multi-line board, for the menu on the wall.
function boardMaterial(lines, aspect, title = 'MENÚ') {
  const h = 256, w = Math.round(h * aspect);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2f3b4a'; ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'middle';
  const rows = Math.ceil(lines.length / 2);
  const lh = (h - 70) / Math.max(rows, 3);
  ctx.fillStyle = '#fde68a'; ctx.textAlign = 'center';
  ctx.font = '700 38px Fredoka, sans-serif';
  ctx.fillText(title, w / 2, 32);
  ctx.font = `600 ${Math.min(30, lh * 0.75)}px Fredoka, sans-serif`;
  lines.forEach(([name, price], i) => {
    const col = i < rows ? 0 : 1, row = i % rows;
    const x0 = 24 + col * (w / 2), x1 = (col + 1) * (w / 2) - 24, y = 70 + lh * (row + 0.5);
    ctx.fillStyle = '#fffdf7'; ctx.textAlign = 'left'; ctx.fillText(name, x0, y);
    ctx.fillStyle = '#f2c94c'; ctx.textAlign = 'right'; ctx.fillText(price, x1, y);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: tex });
}


// ---------- the Cantina's theme ----------
// createRestaurant is shared by every sit-down restaurant: a theme says what it serves,
// who works there and how the room looks. The Cantina keeps its state at the top level of the save.
export const CANTINA = {
  id: 'restaurant', title: 'Cantina', ownsDay: true, meat: 'wings',
  store: S => S,
  DISHES, ADDONS, GUESTS, RECIPE_ORDER, ICON, STAFF, STATIONS, BOOTHS, BOOTH_COST, TABLES, TABLE_COST, decorNames: DECOR,
  boothName: 'booth', boothCap: 4, ceilingAt: 1,
  // the opening crew: these four are hired first (in any order), then everything else opens
  gate: ['server', 'host', 'cook', 'busboy'],
  floor: [0xd9774a, 0xf3b27a], wall: C.adobe, trim: C.terracotta, bg: 0xf6e7cf,
  openSign: 'ABIERTO', openBg: '#3cb371', menuTitle: 'MENÚ',
  buyCost: R => (R.staff.trucker ? 9 : 15),
  // the walls you start with: talavera tiles and painted bands (the rest comes with the decoration upgrades)
  wallArt(k, room, X0) {
    const LX = X0 + 0.03, BZ = -9.97; // the left wall's and the back wall's inner faces
    const tile = [0x1d4ed8, C.paper, 0xf59e0b, C.paper, 0x0f766e, C.paper];
    for (let i = 0; i < 40; i++) k.S.box(room, 0.04, 0.42, 0.42, tile[i % 6], LX, 1.0, -9.75 + i * 0.5, { edges: false });
    for (let i = 0; i < 48; i++) k.S.box(room, 0.42, 0.42, 0.04, tile[i % 6], -11.75 + i * 0.5, 1.75, BZ, { edges: false });
    // painted bands under the ceiling
    for (const [y, h, c] of [[3.95, 0.28, 0xec4899], [4.23, 0.36, 0x14b8a6], [4.59, 0.12, C.gold]]) {
      k.S.box(room, 0.04, h, 20.2, c, LX, y, 0, { edges: false });
      k.S.box(room, 24.2, h, 0.04, c, 0, y, BZ, { edges: false });
    }
  },
  // papel picado over the dining room
  ceiling(k, room, flags) {
    // papel picado over the dining room
    const cols = [C.red, C.orange, C.gold, C.green, C.blue, C.purple, C.pink];
    for (const z of [-3.2, 2.2, 7.4]) {
      k.S.box(room, 23.6, 0.03, 0.03, C.ink, 0, 4.78, z, { edges: false });
      for (let i = 0; i < 29; i++) {
        const f = k.flag(room, 0.55, 0.6, cols[(i + Math.round(z)) % cols.length], -11.5 + i * 0.82, 4.5, z);
        f.userData.phase = i * 0.6 + z;
        flags.push(f);
      }
    }
  },
  // the cook line: comal, burrito bar, fryer, oven
  stations(k, room, COUNTER_Z) {
    // comal
    k.S.box(room, 2.6, 0.2, 1.2, 0x3a3a3a, -9.4, 1.42, COUNTER_Z);
    k.S.box(room, 2.3, 0.04, 0.9, C.orange, -9.4, 1.62, COUNTER_Z, { edges: false, emissive: 0x7a2a00 });
    for (const x of [-10.1, -8.8]) k.S.cyl(room, 0.32, 0.32, 0.04, C.tan, x, 1.66, COUNTER_Z, 10, { edges: false });
    // burrito bar
    [[C.red, -7.2], [C.green, -6.5], [0x6b3f1f, -5.8], [C.gold, -5.1]].forEach(([c, x]) => {
      k.S.box(room, 0.6, 0.25, 0.8, C.steel, x, 1.42, COUNTER_Z - 0.1);
      k.S.box(room, 0.5, 0.05, 0.7, c, x, 1.62, COUNTER_Z - 0.1, { edges: false });
    });
    // fryer
    k.S.box(room, 2.0, 0.9, 1.2, C.steel, -3.0, 1.42, COUNTER_Z);
    k.S.box(room, 1.6, 0.06, 0.8, 0xd9a520, -3.0, 2.3, COUNTER_Z, { edges: false, emissive: 0x553300 });
    k.S.box(room, 0.6, 0.3, 0.5, C.ink, -3.4, 2.36, COUNTER_Z);
    k.S.box(room, 0.6, 0.3, 0.5, C.ink, -2.6, 2.36, COUNTER_Z);
    // oven
    k.S.box(room, 2.2, 1.9, 1.3, 0x5b6470, 0.2, 1.42, COUNTER_Z);
    k.S.box(room, 1.7, 0.9, 0.05, 0x1f2937, 0.2, 1.75, COUNTER_Z + 0.66, { edges: false, emissive: 0x401500 });
    k.S.box(room, 1.4, 0.08, 0.1, C.steel, 0.2, 2.8, COUNTER_Z + 0.7);
  },
  plants(k, room) {
    k.S.cactus(room, -11.3, -5.2, 1.0);
    k.S.cactus(room, -11.3, 9.2, 1.2);
    k.S.cactus(room, 11.4, -5.3, 1.0);
  },
  dish(k, g, d, roll) {
    if (d === 'taco') {
      for (const z of [-0.1, 0.12]) {
        const s = new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8, 1, false, 0, Math.PI);
        s.rotateZ(Math.PI / 2); s.rotateX(Math.PI);
        k.S.mesh(g, s, C.gold, 0, 0.22, z, { edges: false, side: THREE.DoubleSide });
        k.S.box(g, 0.36, 0.06, 0.1, C.green, 0, 0.2, z, { edges: false });
      }
    } else if (d === 'quesadilla') {
      k.S.cyl(g, 0.3, 0.3, 0.08, 0xf6c768, 0, 0.06, 0, 3, { edges: false });
    } else if (d === 'enchiladas') {
      roll(0xf6dca0, -0.12, 0.1); roll(0xf6dca0, 0.12, 0.1);
      k.S.box(g, 0.5, 0.04, 0.42, C.red, 0, 0.26, 0, { edges: false });
    } else if (d === 'tamales') {
      for (const x of [-0.12, 0.12]) k.S.box(g, 0.18, 0.14, 0.5, 0xd9c27a, x, 0.05, 0, { edges: false });
    } else if (d === 'fajitas') {
      k.S.cyl(g, 0.32, 0.3, 0.1, 0x3a3a3a, 0, 0.05, 0, 12, { edges: false });
      [[C.red, -0.1], [C.green, 0.05], [0x9a6236, 0.15]].forEach(([c, z]) => k.box(g, 0.4, 0.05, 0.07, c, 0, 0.16, z, { edges: false }));
    } else {
      roll(d === 'burrito' ? 0xecd3a0 : 0xe08a1e);
      if (d === 'chimichanga') k.S.ball(g, 0.08, C.paper, 0.1, 0.33, 0, { edges: false });
    }
  },
  salsa(k, person, def) {
    const g = new THREE.Group();
    k.S.box(g, 0.9, 1.1, 2.6, C.terracotta, 0, 0, 0);
    k.S.box(g, 1.0, 0.1, 2.7, C.woodLight, 0, 1.1, 0);
    [[C.red, -0.8], [C.green, -0.25], [0xf6c768, 0.3], [C.orange, 0.85]].forEach(([c, z]) => {
      k.S.cyl(g, 0.22, 0.18, 0.18, C.paper, 0, 1.2, z, 10);
      k.S.cyl(g, 0.18, 0.18, 0.04, c, 0, 1.36, z, 10, { edges: false });
    });
    k.sign(g, 'SALSA BAR', 1.6, 0.4, 0, 1.9, 0, { bg: '#f2c94c', fg: '#2f3b4a' }).rotation.y = Math.PI / 2;
    const p = person(def.shirt, { apron: true }); p.position.set(-0.85, 0, 0); p.rotation.y = Math.PI / 2; g.add(p);
    return { group: g, p };
  },
  music(k, person, def) {
    const band = new THREE.Group();
    k.S.box(band, 2.4, 0.3, 2.2, C.wood, 0, 0, 0);
    [[-0.55, C.ink], [0.55, C.redDark]].forEach(([dx, c]) => {
      const m = person(c, { hat: 'sombrero' }); m.position.set(dx, 0.3, 0); band.add(m);
      const gtr = k.box(m, 0.5, 0.7, 0.15, C.woodLight, 0.15, 0.7, 0.3); gtr.rotation.z = 0.6;
    });
    band.position.set(-10.6, 0, 8.6); band.rotation.y = 0.5;
    return band;
  },
  decor(k, room, n) {
    const g = room, LX = -12 + 0.03, BZ = -9.97;
    if (n >= 1) {
      for (const [x, z, s] of [[-11.3, 4.6, 1.1], [-4.3, 9.4, 0.9], [2.6, 9.4, 1.0], [7.4, 9.4, 0.8]]) k.S.cactus(g, x, z, s);
      // papel picado strung along both walls
      const cols = [C.red, C.orange, C.gold, C.green, C.blue, C.purple, C.pink];
      for (let i = 0; i < 24; i++) k.S.flag(room, 0.55, 0.6, cols[i % 7], -11.4 + i * 0.99, 3.55, BZ + 0.08);
      for (let i = 0; i < 20; i++) k.S.flag(room, 0.55, 0.6, cols[(i + 3) % 7], LX + 0.08, 3.55, -9.5 + i * 0.99).rotation.y = Math.PI / 2;
    }
    if (n >= 2) {
      // talavera plates over the kitchen (the shelves sit at x 5-7)
      const plate = [[0x1d4ed8, C.gold], [C.orange, 0x0f766e], [0x0f766e, C.paper], [C.red, C.gold], [C.gold, 0x1d4ed8]];
      [-10.6, -8.8, -7.0, -5.2, -3.4, -1.6, 0.2, 2.0, 3.8, 8.6, 10.4].forEach((x, i) => {
        const [a, b] = plate[i % plate.length];
        k.S.cyl(room, 0.36, 0.36, 0.05, a, x, 2.9, BZ, 14, { edges: false }).rotation.x = Math.PI / 2;
        const c = k.cyl(room, 0.2, 0.2, 0.05, b, x, 2.9, BZ + 0.03, 12, { edges: false }); c.rotation.x = Math.PI / 2;
      });
      // ristras of red chilies beside the windows
      for (const z of [-4.75, -1.65, 5.05, 8.15]) {
        k.S.cyl(room, 0.02, 0.02, 1.6, C.tan, LX + 0.15, 2.2, z, 4, { edges: false });
        for (let j = 0; j < 7; j++) { const c = k.cone(room, 0.1, 0.32, j % 3 ? C.red : 0xb91c1c, LX + 0.17, 0, z + (j % 2 ? 0.06 : -0.06), 6, { edges: false }); c.rotation.x = Math.PI; c.position.y = 2.35 + j * 0.2; }
      }

      // striped serape banners on the left wall
      const stripes = [C.red, C.orange, C.gold, C.green, C.blue, C.purple, C.pink];
      [-1.45, 4.85, 8.8].forEach((z, j) => {
        for (let i = 0; i < 7; i++) k.S.box(g, 0.06, 0.3, 0.9, stripes[(i + j * 2) % 7], -11.94, 2.3 + i * 0.3, z, { edges: false });
        k.S.box(g, 0.08, 0.06, 1.0, C.wood, -11.92, 4.4, z, { edges: false });
      });
    }
    if (n >= 3) {
      // a sombrero
      const brim = k.cyl(room, 0.95, 0.95, 0.08, C.red, LX + 0.06, 3.0, -7.4, 16); brim.rotation.z = Math.PI / 2;
      const band = k.cyl(room, 0.42, 0.42, 0.14, C.gold, LX + 0.12, 3.0, -7.4, 12); band.rotation.z = -Math.PI / 2;
      const crown = k.cone(room, 0.4, 0.55, C.red, LX + 0.2, 3.0, -7.4, 10); crown.rotation.z = -Math.PI / 2; crown.position.set(LX + 0.45, 3.0, -7.4);
      // a guitar by the door
      const body = k.cyl(room, 0.48, 0.48, 0.12, 0xb45309, LX + 0.08, 1.9, 9.0, 14); body.rotation.z = Math.PI / 2;
      const hole = k.cyl(room, 0.15, 0.15, 0.02, C.ink, LX + 0.15, 1.9, 9.0, 10, { edges: false }); hole.rotation.z = Math.PI / 2;
      k.S.box(room, 0.08, 1.3, 0.16, 0x5a3b22, LX + 0.1, 2.25, 9.0);
      k.S.box(room, 0.08, 0.3, 0.24, 0x3b2a1a, LX + 0.1, 3.5, 9.0);
      // string lights between the papel picado lines, and a star piñata
      const bulbs = [C.gold, C.red, C.green, C.blue];
      for (const z of [-0.5, 4.8]) {
        k.S.box(g, 23.4, 0.02, 0.02, C.ink, 0, 4.25, z, { edges: false });
        for (let i = 0; i < 24; i++) k.S.ball(g, 0.09, bulbs[i % 4], -11.3 + i * 0.98, 4.12 + (i % 2) * 0.06, z, { edges: false, emissive: 0x553300 });
      }
      k.S.box(g, 0.02, 1.0, 0.02, C.ink, -4.8, 3.3, -0.1, { edges: false });
      k.S.ball(g, 0.45, C.pink, -4.8, 3.0, -0.1);
      for (const [dx, dy] of [[0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) {
        const c = k.cone(g, 0.16, 0.5, [C.gold, C.blue, C.green, C.orange][Math.abs(dx * 4 + dy * 2) % 4 | 0], -4.8 + dx, 3.0 + dy - 0.25, -0.1, 6);
        c.rotation.z = dx > 0 ? -Math.PI / 2 : dx < 0 ? Math.PI / 2 : dy < 0 ? Math.PI : 0;
      }
    }
  },
};

// ---------- the game ----------
export function createRestaurant(game, T = CANTINA) {
  const { DISHES, ADDONS, GUESTS, RECIPE_ORDER, ICON, STAFF, STATIONS, BOOTHS, BOOTH_COST, TABLES, TABLE_COST } = T;
  const LONGS = T.LONGS || [], LONG_COST = T.LONG_COST || []; // banquet tables for six (the Trattoria)
  const FOOD_Y = T.cloth ? 1.17 : 1.13;
  const LONG8 = T.longCap === 8; // the Steakhouse's banquet tables seat eight
  // A round bar in the middle of the room (the Steakhouse): stools all round it, the bartender works inside the ring
  // and gets in and out through a gate on its east side.
  const RING = T.bar && T.ringBar ? T.ringBar : null;
  const STOOL_N = T.stools || STOOLS;
  const B_HOME = RING ? new THREE.Vector3(RING.x + RING.r - 1.3, 0, RING.z) : BAR_HOME;
  const GATE_IN = RING && new THREE.Vector3(RING.x + RING.r - 1.0, 0, RING.z), GATE_OUT = RING && new THREE.Vector3(RING.x + RING.r + 1.6, 0, RING.z);
  // A deeper room pushes the front wall, the door and the line out by DZ. A closed kitchen (the Steakhouse) has a solid
  // wall at KW with only a door in it: the pass is inside, so waiters walk in to pick up and guests never see the kitchen.
  const DZ = T.deeper || 0, FRONT = 10 + DZ;
  const KW = T.kitchenWall ?? KZ, CLOSED = KW !== KZ;
  const EXIT = new THREE.Vector3(15, 0, 7.2 + DZ);
  const DOOR_IN = new THREE.Vector3(DOOR_X, 0, KW - 1.0), DOOR_OUT = new THREE.Vector3(DOOR_X, 0, KW + 1.0);
  const SALSA = T.salsaAt ? { x: T.salsaAt[0], z: T.salsaAt[1] } : { x: 8.9, z: 0.6 + DZ };
  // The room runs X0..X1 along x (the Cantina's is -12..12); the kitchen line stays at -12..12.
  const [X0, X1] = T.room || [-12, 12], RW = X1 - X0, RCX = (X0 + X1) / 2;
  const PASS_SIZE_T = T.pass?.size || PASS_SIZE, PASS_X_T = T.pass?.x || PASS_X;
  const UPGRADES = makeUpgrades(T.decorNames, T.extraUpgrades, T.lineCost, T.cartCost, T.pass, T.busCartCost);
  if (T.upCost) for (const u of UPGRADES) if (T.upCost[u.id]) u.cost = T.upCost[u.id]; // a pricier venue sets its own prices
  const S = game.state;
  const R = T.store(S); // this venue's own staff, tables, pantry and upgrades (the Cantina keeps them at the top level)
  R.staff ||= {};
  R.stars ??= Math.max(1, Math.min(5, S.rep || 1)); // this venue's own rating; the city reputation adds every venue up
  // near the top, the city's reputation climbs slower and slower: 5.0 has to be earned
  const rate = d => { S.rep = Math.min(5, Math.max(0, S.rep + (d > 0 ? d * Math.min(1, (5.15 - S.rep) / 1.6) : d))); R.stars = Math.min(5, Math.max(0, R.stars + d)); };
  for (const s of STAFF) R.staff[s.id] = Math.min(s.cost.length, +R.staff[s.id] || 0); // older saves stored true/false
  R.tables ??= 3;
  R.booths ??= 0;
  if (LONGS.length && R.longs === undefined) { R.longs = R.booths; R.booths = 0; } // its long tables used to be counted as booths
  R.longs ??= 0;
  R.stock ??= 30;
  R.fresh ??= 0; // farm produce hauled in by truck
  R.meat ??= 0; // the Food Warehouse's meat for this kitchen's meat dish (wings, turkey or chops)
  R.credit ??= 0; // owed to the supplier, paid back at the end of the day
  R.up = { pass: 0, wait: 0, rack: 0, machine: 0, decor: 0, ...(R.up || {}) };
  for (const u of UPGRADES) R.up[u.id] ??= 0; // upgrades added since the save was made start at none
  for (const u of T.extraUpgrades || []) R.up[u.id] ??= 0;
  if (R.staff.dishwasher) { R.up.machine = 1; delete R.staff.dishwasher; } // the dishwasher used to be a worker
  S.city ||= {};
  R.recipes ??= R.meals > 0 ? ['chimichanga'] : []; // chimichangas were on the menu in older saves
  R.autoBuy = { on: true, below: 10, ...(R.autoBuy || {}) };
  const CREDIT_LIMIT = 40;
  R.meals ??= 0;
  S.day ??= 1;
  const owns = id => !(DISHES[id]?.cost || ADDONS[id]) || R.recipes.includes(id);
  const menu = () => Object.keys(DISHES).filter(d => owns(d) && (!DISHES[d].meat || R.meat > 0)); // a meat dish only while there's meat
  // farm-fresh dishes sell for more; the Food Warehouse's cold room adds 10%
  const freshPct = () => (T.ownsDay ? freshBonus(S) : FRESH_BONUS) + (S.warehouse?.up?.cold ? 0.1 : 0);
  const passSize = () => PASS_SIZE_T[Math.min(R.up.pass, PASS_SIZE_T.length - 1)];
  // after 8 pm (9/10 of the day: the day runs 11 am to 9 pm) only the 8 places inside count: the pager line outside goes home
  let trickleT = 0; // the end-of-day check-outs, one table at a time
  let seatedWalk = null; // the last seated party that left upset, for the notifications
  let lastCallOn = false; // set each frame in update(), once the clock exists
  const lastCall = () => lastCallOn;
  let lastSeatOn = false; // past last seating: nobody new is seated
  const LAST_SEAT = T.lastSeat ?? 0.875; // of the day: 0.875 = 7:45 pm, 0.85 = 7:30 pm
  const queueSize = () => (lastCall() ? Math.min(8, QUEUE_SIZE[R.up.wait]) : QUEUE_SIZE[R.up.wait]);
  const rackSize = () => (R.up.indwash ? IND_RACK : RACK_SIZE[R.up.rack]);
  const mLoad = () => (R.up.indwash ? IND_LOAD : MACHINE_LOAD), mTime = () => (R.up.indwash ? IND_TIME : MACHINE_TIME);
  const managed = () => R.staff.manager > 0;
  const crewReady = () => (T.gate || []).every(id => R.staff[id] > 0);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(T.bg);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9b48a, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(14, 22, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24 });
  sun.position.x += RCX; sun.target.position.set(RCX, 0, 0); scene.add(sun.target);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const k = makeKit(false);
  const room = new THREE.Group();
  scene.add(room);
  // the General Store's branch kiosk, in venues that host one (the Steakhouse)
  const gkiosk = T.kiosk ? branchKiosk(game, T.id, T.kiosk) : null;
  if (gkiosk) scene.add(gkiosk.g);
  let hits = [];
  const addHit = (parent, w, h, d, x, y, z, act) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z);
    m.userData.act = act;
    parent.add(m);
    hits.push(m);
    return m;
  };
  const dropHit = m => { hits = hits.filter(h => h !== m); m.parent?.remove(m); };

  // ---------- room ----------
  const flags = [];
  let menuBoard;
  const passDecor = new THREE.Group(), waitDecor = new THREE.Group(), ceilGroup = new THREE.Group();
  room.add(passDecor, waitDecor, ceilGroup);
  (function buildRoom() {
    for (let i = 0; i < RW / 2; i++) for (let j = 0; j < 10 + DZ / 2; j++) {
      const x = X0 + 1 + i * 2, z = -9 + j * 2;
      const kitchen = z < KW;
      if (!kitchen && T.diningFloor) continue;
      const col = kitchen ? ((i + j) % 2 ? 0xd9dde3 : 0xeef0f3) : ((i + j) % 2 ? T.floor[0] : T.floor[1]);
      k.S.box(room, 2, 0.3, 2, col, x, -0.3, z, { edges: false }).castShadow = false;
    }
    T.diningFloor?.(k, room, X0, X1);
    k.S.box(room, RW + 0.4, 0.5, 20.4 + DZ, C.ink, RCX, -0.8, DZ / 2);
    // back and left walls, with windows on the left (or a door through to the next venue)
    k.S.box(room, RW + 0.4, 5, 0.4, T.wall, RCX, 0, -10.2);
    k.S.box(room, RW + 0.4, 0.5, 0.45, T.trim, RCX, 0, -10.2);
    const leftWall = (z0, z1, y = 0, h = 5) => {
      k.S.box(room, 0.4, h, z1 - z0, T.wall, X0 - 0.2, y, (z0 + z1) / 2);
      if (!y) k.S.box(room, 0.45, 0.5, z1 - z0, T.trim, X0 - 0.2, 0, (z0 + z1) / 2);
    };
    if (T.sideDoor) {
      const [d0, d1] = T.sideDoor.z, dz = (d0 + d1) / 2;
      leftWall(-10.2, d0); leftWall(d1, FRONT + 0.2); leftWall(d0, d1, 3.4, 1.6);
      k.S.box(room, 0.1, 3.4, d1 - d0, 0x3b2a1a, X0 - 0.38, 0, dz, { edges: false }); // the passage beyond
      for (const z of [d0, d1]) k.S.box(room, 0.5, 3.6, 0.3, C.gold, X0 - 0.15, 0, z);
      k.S.box(room, 0.5, 0.3, d1 - d0 + 0.3, C.gold, X0 - 0.15, 3.4, dz);
      k.sign(room, T.sideDoor.label, 2.4, 0.5, X0 + 0.05, 3.9, dz, { bg: '#1e3a5f', fg: '#f2c94c' }).rotation.y = Math.PI / 2;
      k.S.box(room, 2.0, 0.03, d1 - d0 - 0.4, 0x1e3a5f, X0 + 1.0, 0, dz, { edges: false }).castShadow = false; // a mat at the door
      addHit(room, 1.6, 3.4, d1 - d0, X0 + 0.5, 1.7, dz, { type: 'door' });
    } else {
      leftWall(-10.2, FRONT + 0.2);
      for (const z of T.windows || [-3.2, 6.6]) k.S.box(room, 0.2, 1.6, 2.4, C.glass, X0 + 0.05, 2, z);
    }
    // low front walls with the front door on the right
    k.S.box(room, 0.3, 1.0, 15.6 + DZ, T.wall, 12.05, 0, -2.2 + DZ / 2);
    k.S.box(room, 0.3, 1.0, 1.2, T.wall, 12.05, 0, 9.4 + DZ);
    k.S.box(room, RW + 0.2, 1.0, 0.3, T.wall, RCX, 0, FRONT + 0.05);
    for (const z of [5.6, 8.8]) k.S.box(room, 0.35, 3.4, 0.35, C.wood, 12.05, 0, z + DZ);
    k.S.box(room, 0.4, 0.5, 3.6, C.wood, 12.05, 3.4, 7.2 + DZ);
    k.sign(room, T.openSign, 2.4, 0.5, 12.2, 2.7, 7.2 + DZ, { bg: T.openBg, fg: '#fffdf7' }).rotation.y = Math.PI / 2;


    T.ceiling(k, ceilGroup, flags);
    T.wallArt?.(k, room, X0);

    // ----- the kitchen wall: pass, door, dish window -----
    const wall = (x0, x1) => {
      k.S.box(room, x1 - x0, 1.6, 0.35, T.wall, (x0 + x1) / 2, 0, KZ);
      k.S.box(room, x1 - x0 + 0.02, 0.18, 0.45, T.trim, (x0 + x1) / 2, 1.6, KZ);
    };
    if (CLOSED) {
      // a solid wall between the kitchen and the dining room, low enough to see over from above, with one door
      for (const [x0, x1] of [[X0, DOOR_X - 0.8], [DOOR_X + 0.8, 12]]) {
        k.S.box(room, x1 - x0, 2.2, 0.35, T.wall, (x0 + x1) / 2, 0, KW);
        k.S.box(room, x1 - x0 + 0.02, 0.14, 0.45, T.trim, (x0 + x1) / 2, 2.2, KW);
        k.S.box(room, x1 - x0 + 0.02, 0.06, 0.4, T.kitchenTrim ?? T.trim, (x0 + x1) / 2, 1.1, KW, { edges: false });
      }
      for (const x of [DOOR_X - 0.8, DOOR_X + 0.8]) k.S.box(room, 0.22, 2.6, 0.4, T.kitchenTrim ?? C.wood, x, 0, KW);
      k.S.box(room, 1.82, 0.22, 0.4, T.kitchenTrim ?? C.wood, DOOR_X, 2.6, KW);
      for (const s of [-1, 1]) k.S.box(room, 0.72, 2.0, 0.08, T.wall, DOOR_X + s * 0.38, 0.2, KW).rotation.y = s * 0.35;
      k.sign(room, 'KITCHEN', 1.5, 0.34, DOOR_X, 3.05, KW + 0.22, { bg: '#0d0d0d', fg: '#c9a227' });
    } else { wall(X0, -7.6); wall(1.95, 3.2); wall(4.8, 6.75); wall(8.45, 12); }
    // the pass (server line)
    const px0 = Math.min(...PASS_X_T) - 0.75, px1 = 1.95, pmid = (px0 + px1) / 2;
    k.S.box(room, px1 - px0, 1.25, 0.9, C.wood, pmid, 0, PASS_Z);
    k.S.box(room, px1 - px0 + 0.1, 0.12, 1.1, C.woodLight, pmid, 1.25, PASS_Z);
    k.sign(room, 'PASS', 1.6, 0.4, pmid, 3.25, PASS_Z, { bg: '#e5484d', fg: '#fffdf7' });
    // kitchen door frame and swinging doors
    if (!CLOSED) {
      for (const x of [3.2, 4.8]) k.S.box(room, 0.22, 2.6, 0.4, C.wood, x, 0, KZ);
      k.S.box(room, 1.82, 0.22, 0.4, C.wood, DOOR_X, 2.6, KZ);
      for (const s of [-1, 1]) {
        const d = k.box(room, 0.72, 1.0, 0.08, C.woodLight, DOOR_X + s * 0.38, 0.45, KZ);
        d.rotation.y = s * 0.5;
      }
    }
    // dish window
    k.S.box(room, 1.7, 1.15, 0.9, C.steel, DISH_X, 0, KZ);
    k.S.box(room, 1.8, 0.08, 1.0, 0xc9ced6, DISH_X, 1.15, KZ);

    // ----- kitchen -----
    k.S.box(room, 23.6, 1.3, 1.6, C.paper, 0, 0, COUNTER_Z);
    k.S.box(room, 23.7, 0.12, 1.7, C.steel, 0, 1.3, COUNTER_Z);
    T.stations(k, room, COUNTER_Z);
    T.backRoom?.(k, room, X0, COUNTER_Z);
    // prep table, sink, shelves
    k.S.box(room, 1.8, 0.08, 1.0, 0xc89b6a, 6.0, 1.42, COUNTER_Z);
    k.S.box(room, 0.8, 0.12, 0.4, C.red, 5.8, 1.5, COUNTER_Z);
    k.S.box(room, 2.0, 0.5, 1.3, 0xc9ced6, SINK_X, 1.0, COUNTER_Z);
    k.S.box(room, 1.6, 0.1, 0.9, C.glass, SINK_X, 1.42, COUNTER_Z, { edges: false });
    k.S.cyl(room, 0.05, 0.05, 0.8, C.steel, SINK_X, 1.4, COUNTER_Z - 0.55, 6, { edges: false });
    for (let y = 0; y < 3; y++) k.S.box(room, 1.4, 0.08, 0.7, C.steel, 6.0, 2.4 + y * 0.8, -9.7);

    // menu board on the left wall
    menuBoard = k.box(room, 0.15, 2.0, 5.2, C.ink, X0 + 0.1, 1.9, T.menuZ ?? 1.7);

    // host stand, plants
    k.S.box(room, 1.0, 1.4, 0.8, C.wood, 9.2, 0, 8.6 + DZ);
    k.S.box(room, 1.2, 0.1, 1.0, C.red, 9.2, 1.4, 8.6 + DZ);
    T.plants(k, room);
  })();
  function paintMenu() {
    const lines = menu().map(d => [DISHES[d].name.replace('Sizzling ', ''), `$${DISHES[d].price}`]);
    for (const id of Object.keys(ADDONS)) if (owns(id)) lines.push([ADDONS[id].name, `$${ADDONS[id].price}`]);
    if (T.winePrice) lines.push(['House wine', `$${T.winePrice}`]);
    const base = menuBoard.material.length ? menuBoard.material[2] : menuBoard.material;
    menuBoard.material = [boardMaterial(lines, 5.2 / 2.0, T.menuTitle), base, base, base, base, base];
  }
  paintMenu();
  bakeStatic(room, [passDecor, waitDecor, ceilGroup]); // the room never changes: draw it in a handful of calls
  function buildPassDecor() {
    passDecor.clear();
    PASS_X_T.forEach((x, i) => {
      if (i >= passSize()) return;
      k.S.cyl(passDecor, 0.03, 0.03, 1.4, C.ink, x, 2.4, PASS_Z, 4, { edges: false });
      k.S.cone(passDecor, 0.35, 0.3, C.red, x, 2.3, PASS_Z, 8);
      k.S.box(passDecor, 0.9, 0.02, 0.8, 0xf3e3c3, x, 1.38, PASS_Z, { edges: false });
    });
    bakeStatic(passDecor);
  }
  function buildWaitDecor() {
    waitDecor.clear();
    // rope line
    const n = Math.min(8, queueSize());
    const z0 = 5.3 + DZ, z1 = z0 - n * 1.3 + 0.4;
    for (let z = z0; z >= z1; z -= 1.3) k.S.cyl(waitDecor, 0.08, 0.12, 1.0, C.gold, 10.0, 0, z, 6);
    k.S.box(waitDecor, 0.05, 0.05, z0 - z1, C.redDark, 10.0, 0.85, (z0 + z1) / 2, { edges: false });
    if (R.up.wait) {
      for (const z of [-1.2 + DZ, -3.6 + DZ]) {
        k.S.box(waitDecor, 0.6, 0.45, 2.0, C.wood, 11.75, 0, z);
        k.S.box(waitDecor, 0.12, 0.6, 2.0, C.wood, 12.0, 0.45, z);
      }
    }
    bakeStatic(waitDecor);
  }
  // decorations bought as upgrades
  const decorGroup = new THREE.Group();
  room.add(decorGroup);
  function buildDecor() {
    decorGroup.clear();
    T.decor(k, decorGroup, R.up.decor, R.up);
    bakeStatic(decorGroup);
    ceilGroup.visible = R.up.decor >= (T.ceilingAt || 0); // the Cantina's papel picado ceiling comes with its first decoration
  }
  buildPassDecor(); buildWaitDecor(); buildDecor();

  // ---------- people ----------
  function person(shirt, { apron = false, hat = null, skin, hair, tie = false, towel = false, small = false } = {}) {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, C.ink, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, C.ink, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    if (apron) k.S.box(body, 0.5, 0.7, 0.05, C.paper, 0, 0.62, 0.21, { edges: false });
    if (towel) k.S.box(body, 0.26, 0.08, 0.5, C.paper, 0.26, 1.62, 0.02);
    if (tie) { k.S.box(body, 0.22, 0.5, 0.04, C.paper, 0, 1.1, 0.2, { edges: false }); k.S.box(body, 0.1, 0.45, 0.05, C.red, 0, 1.08, 0.22, { edges: false }); }
    k.S.ball(body, 0.31, skin ?? SKIN[Math.floor(Math.random() * SKIN.length)], 0, 1.92, 0);
    if (hat === 'chef') k.S.cyl(body, 0.3, 0.25, 0.5, C.paper, 0, 2.08, 0, 8);
    else if (hat === 'sombrero') { k.S.cyl(body, 0.7, 0.7, 0.06, C.gold, 0, 2.12, 0, 14); k.S.cone(body, 0.28, 0.42, C.gold, 0, 2.15, 0, 8); }
    else if (hat === 'cap') { k.S.box(body, 0.56, 0.2, 0.56, C.orange, 0, 2.12, 0); k.S.box(body, 0.4, 0.06, 0.3, C.orange, 0, 2.14, -0.4); } // worn backwards
    else if (hat === 'beret') { k.S.cyl(body, 0.36, 0.34, 0.14, C.ink, 0.05, 2.14, 0, 10); k.S.box(body, 0.08, 0.1, 0.08, C.ink, 0.05, 2.28, 0, { edges: false }); }
    else if (hat === 'sun') { k.S.cyl(body, 0.6, 0.6, 0.05, 0xf6e7b0, 0, 2.14, 0, 14); k.S.cyl(body, 0.3, 0.32, 0.22, 0xf6e7b0, 0, 2.16, 0, 10); k.S.cyl(body, 0.31, 0.33, 0.06, C.red, 0, 2.18, 0, 10, { edges: false }); }
    else k.S.box(body, 0.52, 0.18, 0.52, hair ?? HAIR[Math.floor(Math.random() * HAIR.length)], 0, 2.12, -0.04);
    if (small) body.scale.setScalar(0.72);
    bakeStatic(body); // one piece per colour instead of a dozen
    g.userData.body = body;
    return g;
  }
  // what each kind of guest looks like
  function guestMesh(type, j) {
    const shirt = SHIRTS[Math.floor(Math.random() * SHIRTS.length)];
    if (type === 'business') return person(0x1e293b, { tie: true, hair: C.ink });
    if (type === 'senior') return person(j ? 0xc4b5fd : 0x93c5fd, { hair: 0xd1d5db });
    if (type === 'critic') { const m = person(C.ink, { hat: 'beret' }); k.S.box(m.userData.body, 0.24, 0.32, 0.05, C.paper, 0.32, 0.95, 0.25); return m; }
    if (type === 'tourist') { const m = person(j ? 0xf472b6 : 0x22d3ee, { hat: 'sun' }); k.S.box(m, 0.4, 0.55, 0.25, C.purple, 0.55, 0, 0); return m; } // with a suitcase
    if (type === 'family') return person(shirt, { small: j >= 2 });
    if (type === 'vip') { const m = person(j ? 0x7f1d1d : 0x0d0d0d, { tie: !j, hair: j ? 0xc9a05a : C.ink }); k.S.box(m.userData.body, 0.46, 0.09, 0.06, 0x111111, 0, 1.98, 0.3, { edges: false }); k.S.box(m.userData.body, 0.66, 0.06, 0.4, 0xc9a227, 0, 1.6, 0, { edges: false }); return m; }
    return person(shirt);
  }
  const bob = (m, moving, t) => { m.userData.body.position.y = moving ? Math.abs(Math.sin(t * 11)) * 0.07 : 0; };
  function step(obj, target, dist) {
    const dx = target.x - obj.position.x, dz = target.z - obj.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.04) return true;
    const m = Math.min(dist, d);
    obj.position.x += (dx / d) * m;
    obj.position.z += (dz / d) * m;
    obj.rotation.y = Math.atan2(dx, dz);
    return m >= d;
  }
  // Staff can't walk through the kitchen wall: going in or out, head for the door first.
  const inKitchen = p => p.z < KW;
  const behindBar = p => !!T.bar && (RING ? Math.hypot(p.x - RING.x, p.z - RING.z) < RING.r - 0.45 || (Math.abs(p.z - RING.z) < 0.1 && p.x > RING.x && p.x < GATE_OUT.x - 0.05) : p.z > 8.95 && p.x < -0.6);
  const inGap = p => !!T.bar && !RING && p.z > 8.4 && p.x >= -0.6 && p.x < 0.8;
  // Going behind the bar or out from it, everyone follows FRONT - OUT - IN (or back), one leg at a time.
  // Each leg is a straight lane, so someone already on a lane keeps going instead of turning back.
  const onInLane = p => Math.abs(p.z - BAR_IN.z) < 0.08 && p.x > BAR_IN.x - 0.08;         // IN to OUT
  const onFrontLane = p => Math.abs(p.x - BAR_FRONT.x) < 0.08 && p.z > BAR_FRONT.z - 0.08; // FRONT to OUT
  function barWaypoint(p, target) {
    const into = behindBar(target);
    if (RING) {
      if (behindBar(p)) {
        if (into) return Math.abs(p.z - RING.z) < 0.1 && p.x > GATE_IN.x + 0.05 ? GATE_IN : null;
        return Math.hypot(p.x - GATE_IN.x, p.z - GATE_IN.z) < 0.15 || (Math.abs(p.z - RING.z) < 0.1 && p.x > GATE_IN.x) ? GATE_OUT : GATE_IN;
      }
      if (!into) return null;
      return Math.hypot(p.x - GATE_OUT.x, p.z - GATE_OUT.z) < 0.15 ? GATE_IN : GATE_OUT;
    }
    if (behindBar(p)) return into ? null : onInLane(p) ? BAR_OUT : BAR_IN;
    if (inGap(p)) return into ? BAR_IN : inGap(target) ? null : BAR_FRONT;
    if (!into) return null;
    return onFrontLane(p) ? BAR_OUT : BAR_FRONT;
  }
  function waypoint(p, target) {
    const b = T.bar && barWaypoint(p, target);
    if (b) return b;
    if (inKitchen(p) === inKitchen(target)) return target;
    const [near, far] = inKitchen(p) ? [DOOR_IN, DOOR_OUT] : [DOOR_OUT, DOOR_IN];
    const inDoorway = Math.abs(p.x - DOOR_X) < 0.12 && p.z > DOOR_IN.z - 0.05 && p.z < DOOR_OUT.z + 0.05;
    return inDoorway ? far : near;
  }

  // ---------- walking around the furniture ----------
  // The dining room is a grid of half-unit cells; owned tables, booths and long tables (with their
  // chairs, plus room for a body) block cells. Staff walk an A* path between them, smoothed into
  // straight legs, instead of cutting straight through the furniture.
  const CELL = 0.5, GZ0 = KW + 0.25, GZ1 = 11.5 + DZ;
  const GW = Math.ceil((X1 - X0) / CELL), GH = Math.ceil((GZ1 - GZ0) / CELL);
  let blocked = null, blockSig = '';
  const FOOT = { table: [1.75, 0.95], long: LONG8 ? [2.75, 1.6] : [2.05, 1.6], booth: T.halfBooth ? [1.75, 1.75] : [1.35, 1.7] };
  function blockGrid() {
    const sig = `${R.tables},${R.booths},${R.longs}`;
    if (blocked && sig === blockSig) return blocked;
    blockSig = sig;
    blocked = new Uint8Array(GW * GH);
    const rounds = [...(RING ? [[RING.x, RING.z, RING.r + 1.25]] : []), ...(T.blockCircles || [])]; // the round bar, the stage
    for (const [cx, cz, cr] of rounds) for (let i = 0; i < GW; i++) for (let j = 0; j < GH; j++) {
      const x = X0 + (i + 0.5) * CELL, z = GZ0 + (j + 0.5) * CELL;
      if (Math.hypot(x - cx, z - cz) < cr) blocked[j * GW + i] = 1;
    }
    for (const t of seats) {
      if (!isOwned(t)) continue;
      const [hx, hz] = FOOT[t.kind], m = 0.3;
      for (let i = 0; i < GW; i++) for (let j = 0; j < GH; j++) {
        const x = X0 + (i + 0.5) * CELL, z = GZ0 + (j + 0.5) * CELL;
        if (Math.abs(x - t.x) < hx + m && Math.abs(z - t.z) < hz + m) blocked[j * GW + i] = 1;
      }
    }
    return blocked;
  }
  const cellOf = p => [Math.max(0, Math.min(GW - 1, Math.floor((p.x - X0) / CELL))), Math.max(0, Math.min(GH - 1, Math.floor((p.z - GZ0) / CELL)))];
  const cellPt = (i, j) => V(X0 + (i + 0.5) * CELL, GZ0 + (j + 0.5) * CELL);
  // is the straight line a to b clear of blocked cells (the cells a and b stand in don't count)?
  function clear(a, b, B) {
    const [ai, aj] = cellOf(a), [bi, bj] = cellOf(b);
    const n = Math.ceil(a.distanceTo(b) / (CELL * 0.4));
    for (let s = 1; s < n; s++) {
      const x = a.x + (b.x - a.x) * s / n, z = a.z + (b.z - a.z) * s / n;
      const [i, j] = cellOf({ x, z });
      if ((i === ai && j === aj) || (i === bi && j === bj)) continue;
      if (B[j * GW + i]) return false;
    }
    return true;
  }
  function findPath(a, b) {
    const B = blockGrid();
    if (clear(a, b, B)) return [b];
    const [si, sj] = cellOf(a), [ti, tj] = cellOf(b);
    const N = GW * GH, start = sj * GW + si, goal = tj * GW + ti;
    const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const open = [start]; g[start] = 0;
    const h = c => Math.hypot((c % GW) - ti, Math.floor(c / GW) - tj);
    while (open.length) {
      let bi = 0;
      for (let q = 1; q < open.length; q++) if (g[open[q]] + h(open[q]) < g[open[bi]] + h(open[bi])) bi = q;
      const c = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (c === goal) break;
      if (done[c]) continue;
      done[c] = 1;
      const ci = c % GW, cj = Math.floor(c / GW);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= GW || nj >= GH) continue;
        const nc = nj * GW + ni;
        if (B[nc] && nc !== goal) continue;
        if (di && dj && (B[cj * GW + ni] || B[nj * GW + ci])) continue; // no squeezing past corners
        const ng = g[c] + (di && dj ? 1.414 : 1);
        if (ng < g[nc]) { g[nc] = ng; from[nc] = c; open.push(nc); }
      }
    }
    if (from[goal] < 0) return [b]; // boxed in: walk straight rather than freeze
    const cells = [];
    for (let c = from[goal]; c >= 0 && c !== start; c = from[c]) cells.unshift(cellPt(c % GW, Math.floor(c / GW)));
    // smooth: from each point jump to the furthest point still in a clear straight line
    const pts = [...cells, b], out = [];
    let cur = a;
    for (let q = 0; q < pts.length;) {
      let far = q;
      for (let r = pts.length - 1; r > q; r--) if (clear(cur, pts[r], B)) { far = r; break; }
      out.push(pts[far]); cur = pts[far]; q = far + 1;
    }
    return out;
  }
  const inDining = p => !inKitchen(p) && !behindBar(p) && !inGap(p) && p.z < GZ1;
  // the next point to walk to on the way to target, around the furniture
  function route(a, target) {
    const p = a.mesh.position, wp = waypoint(p, target);
    blockGrid();
    if (!inDining(p) || !inDining(wp)) { a.path = null; return wp; }
    if (!a.path || !a.pathTo || a.pathTo.distanceToSquared(wp) > 0.0025 || a.pathSig !== blockSig) {
      a.path = findPath(p, wp); a.pathTo = wp.clone(); a.pathSig = blockSig;
    }
    while (a.path.length > 1 && Math.hypot(a.path[0].x - p.x, a.path[0].z - p.z) < 0.05) a.path.shift();
    return a.path.length > 1 ? a.path[0] : wp;
  }

  // the Food Warehouse's meat dishes look the same in every kitchen
  function meatDish(g, m) {
    if (m === 'wings') for (const [x, z] of [[-0.14, -0.08], [0.1, -0.12], [0.16, 0.1], [-0.08, 0.14], [0, 0]]) k.S.box(g, 0.16, 0.08, 0.1, 0xb45309, x, 0.05, z, { edges: false }).rotation.y = x * 6;
    else if (m === 'turkey') { k.S.box(g, 0.36, 0.1, 0.22, 0xe7c08f, 0, 0.05, 0, { edges: false }); for (const x of [-0.08, 0.08]) k.S.box(g, 0.02, 0.03, 0.22, 0x9a6236, x, 0.15, 0, { edges: false }); }
    else { k.S.box(g, 0.34, 0.09, 0.26, 0xc0855a, 0, 0.05, 0, { edges: false }); k.S.box(g, 0.05, 0.12, 0.05, 0xf5f0e1, 0.18, 0.06, -0.1, { edges: false }); }
    k.S.ball(g, 0.05, C.leaf, 0.22, 0.08, 0.14, { edges: false });
  }
  function dishMesh(d) {
    const g = new THREE.Group();
    k.S.cyl(g, 0.36, 0.3, 0.06, C.paper, 0, 0, 0, 12, { edges: false });
    const roll = (color, z = 0, r = 0.13) => {
      const geo = new THREE.CylinderGeometry(r, r, 0.56, 8); geo.rotateZ(Math.PI / 2);
      return k.mesh(g, geo, color, 0, 0.19, z, { edges: false });
    };
    if (DISHES[d]?.meat) { meatDish(g, DISHES[d].meat); return g; }
    T.dish(k, g, d, roll);
    return g;
  }
  function plateStack(n) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) k.S.cyl(g, 0.3, 0.26, 0.06, 0xe9e4d6, 0, i * 0.07, 0, 10, { edges: false });
    k.S.ball(g, 0.07, 0xc68642, 0.1, n * 0.07 + 0.02, 0.05, { edges: false }); // crumbs
    return g;
  }

  // ---------- tables and booths ----------
  const makeSeat = (kind, i, x, z) => {
    const t = { kind, i, x, z, cap: kind === 'long' ? (T.longCap || 6) : kind === 'booth' ? (T.halfBooth ? 5 : 4) : 2, group: null, cash: 0, tip: 0, dirty: false, plates: 0, food: [],
      root: new THREE.Group(), hit: null, bus: { by: null } };
    t.root.position.set(x, 0, z);
    room.add(t.root);
    t.cashTag = label('', 'tcash');
    t.cashTag.position.set(0, 2.1, 0);
    t.cashTag.visible = false;
    t.root.add(t.cashTag);
    return t;
  };
  const tables = TABLES.map(([x, z], i) => makeSeat('table', i, x, z));
  const booths = BOOTHS.map(([x, z], i) => makeSeat('booth', i, x, z));
  const longs = LONGS.map(([x, z], i) => makeSeat('long', i, x, z));
  // VIP booths on the platform behind the rope (the Steakhouse): opened all at once by the VIP section upgrade
  const vips = (T.vipBooths || []).map(([x, z], i) => { const t = makeSeat('booth', i, x, z); t.vip = true; return t; });
  const seats = [...tables, ...booths, ...longs, ...vips];
  const isOwned = t => (t.vip ? R.up.vip > 0 : t.i < (t.kind === 'long' ? R.longs : t.kind === 'booth' ? R.booths : R.tables));
  seats.forEach(buildSeat);
  function buildSeat(t) {
    [...t.root.children].forEach(c => { if (c !== t.cashTag) t.root.remove(c); });
    if (t.hit) { dropHit(t.hit); t.hit = null; }
    if (!isOwned(t)) {
      const rug = k.box(t.root, t.kind === 'long' ? (LONG8 ? 6.0 : 4.6) : t.kind === 'booth' ? (T.halfBooth ? 3.6 : 3.0) : 3.6, 0.04, t.kind === 'long' ? 3.4 : t.kind === 'booth' ? (T.halfBooth ? 3.6 : 3.0) : 1.8, 0xc9a27a, 0, 0, 0, { edges: false });
      rug.material = rug.material.clone(); rug.material.transparent = true; rug.material.opacity = 0.45;
      rug.castShadow = false;
      return;
    }
    const candle = (x, z) => {
      k.S.cyl(t.root, 0.06, 0.06, 0.26, C.paper, x, FOOD_Y, z, 6, { edges: false });
      k.S.ball(t.root, 0.06, 0xfde68a, x, FOOD_Y + 0.33, z, { edges: false, emissive: 0xb45309 });
    };
    if (t.kind === 'table') {
      const chairs = T.chairColors || CHAIR_COLORS, chair = chairs[t.i % chairs.length];
      k.S.cyl(t.root, 0.12, 0.2, 1.0, C.wood, 0, 0, 0, 6);
      k.S.cyl(t.root, 0.9, 0.9, 0.12, T.cloth ? 0x5a3b22 : C.woodLight, 0, 1.0, 0, 12);
      if (T.cloth) { k.S.cyl(t.root, 0.98, 0.98, 0.05, C.paper, 0, 1.12, 0, 16, { edges: false }); candle(0, -0.35); }
      else k.S.cyl(t.root, 0.1, 0.1, 0.14, C.red, 0, 1.12, 0, 8);
      for (const s of [-1, 1]) {
        k.S.box(t.root, 0.7, 0.6, 0.7, chair, s * 1.3, 0, 0);
        k.S.box(t.root, 0.12, 0.9, 0.7, T.cloth ? 0x5a3b22 : chair, s * 1.62, 0.6, 0);
      }
      t.hit = addHit(t.root, 3.8, 2.4, 2.2, 0, 1.2, 0.2, { type: 'table', t });
    } else if (t.kind === 'long' && LONG8) {
      // a banquet table for eight: black lacquer under a white cloth, a red runner, gold candlesticks
      for (const x of [-2.3, 2.3]) k.S.box(t.root, 0.25, 1.0, 0.9, T.tableWood || 0x5a3b22, x, 0, 0);
      k.S.box(t.root, 5.4, 0.12, 1.4, T.tableWood || 0x5a3b22, 0, 1.0, 0);
      k.S.box(t.root, 5.5, 0.05, 1.5, C.paper, 0, 1.12, 0, { edges: false });
      k.S.box(t.root, 5.52, 0.01, 0.36, 0x7f1d1d, 0, 1.17, 0, { edges: false });
      candle(-1.2, 0); candle(0, 0); candle(1.2, 0);
      const chair = (T.chairColors || [0x7f1d1d])[0];
      for (let j = 0; j < 8; j++) {
        const x = (j % 4 - 1.5) * 1.25, s = j < 4 ? -1 : 1;
        k.S.box(t.root, 0.7, 0.6, 0.7, chair, x, 0, s * 1.1);
        k.S.box(t.root, 0.7, 1.05, 0.12, T.tableWood || 0x5a3b22, x, 0.6, s * 1.48);
        if (T.trimGold) k.S.box(t.root, 0.72, 0.06, 0.14, C.gold, x, 1.65, s * 1.48, { edges: false });
      }
      t.hit = addHit(t.root, 5.8, 2.4, 3.6, 0, 1.2, 0, { type: 'table', t });
    } else if (t.kind === 'booth' && T.halfBooth) {
      // a rounded half booth for five: a curved leather bench wraps a round table, open to the aisle (+x)
      const col = (T.boothColors || BOOTH_COLORS)[0];
      k.S.cyl(t.root, 0.16, 0.3, 1.0, T.tableWood || C.wood, 0, 0, 0, 8);
      k.S.cyl(t.root, 1.0, 1.0, 0.12, T.tableWood || C.wood, 0, 1.0, 0, 18);
      k.S.cyl(t.root, 1.06, 1.06, 0.05, C.paper, 0, 1.12, 0, 20, { edges: false });
      candle(0.25, 0);
      for (let q = 0; q < 9; q++) {
        const a = Math.PI / 2 + (q / 8) * Math.PI; // south, round the back (west), to north
        const seg = new THREE.Group(); seg.position.set(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55); seg.rotation.y = -a; t.root.add(seg);
        k.S.box(seg, 0.62, 0.6, 0.62, col, 0, 0, 0);
        k.S.box(seg, 0.2, 1.25, 0.62, col, 0.38, 0, 0);
        k.S.box(seg, 0.24, 0.07, 0.64, C.gold, 0.38, 1.25, 0, { edges: false });
      }
      t.hit = addHit(t.root, 3.6, 2.4, 3.6, 0, 1.2, 0, { type: 'table', t });
    } else if (t.kind === 'long') {
      // a banquet table for six: white cloth, a red runner, candles
      for (const x of [-1.6, 1.6]) k.S.box(t.root, 0.25, 1.0, 0.9, 0x5a3b22, x, 0, 0);
      k.S.box(t.root, 4.0, 0.12, 1.4, 0x5a3b22, 0, 1.0, 0);
      k.S.box(t.root, 4.1, 0.05, 1.5, C.paper, 0, 1.12, 0, { edges: false });
      k.S.box(t.root, 4.12, 0.01, 0.36, 0x7f1d1d, 0, 1.17, 0, { edges: false });
      candle(-0.6, 0); candle(0.6, 0);
      for (let j = 0; j < 6; j++) {
        const x = (j % 3 - 1) * 1.2, s = j < 3 ? -1 : 1;
        k.S.box(t.root, 0.7, 0.6, 0.7, 0x7f1d1d, x, 0, s * 1.1);
        k.S.box(t.root, 0.7, 1.05, 0.12, 0x5a3b22, x, 0.6, s * 1.48);
      }
      t.hit = addHit(t.root, 4.4, 2.4, 3.6, 0, 1.2, 0, { type: 'table', t });
    } else {
      const cols = T.boothColors || BOOTH_COLORS, col = cols[t.i % cols.length];
      k.S.box(t.root, 0.3, 1.0, 0.3, C.wood, 0, 0, 0);
      k.S.box(t.root, 2.5, 0.12, 1.3, T.cloth ? 0x5a3b22 : C.woodLight, 0, 1.0, 0);
      if (T.cloth) { k.S.box(t.root, 2.6, 0.05, 1.4, C.paper, 0, 1.12, 0, { edges: false }); candle(0, 0); }
      else k.S.cyl(t.root, 0.1, 0.1, 0.14, C.red, 0, 1.12, 0, 8);
      for (const s of [-1, 1]) {
        k.S.box(t.root, 2.6, 0.6, 0.7, col, 0, 0, s * 1.15);
        k.S.box(t.root, 2.6, 0.55, 0.18, col, 0, 0.6, s * 1.55);
        k.S.box(t.root, 2.62, 0.08, 0.2, C.gold, 0, 1.15, s * 1.55);
      }
      t.hit = addHit(t.root, 3.0, 2.4, 3.6, 0, 1.2, 0, { type: 'table', t });
    }
  }
  const tableFree = t => isOwned(t) && !t.group && !t.dirty && !t.cash;
  const isLong = t => t.kind === 'long';
  const HB = t => t.kind === 'booth' && T.halfBooth, L8 = t => isLong(t) && LONG8;
  const arc = j => Math.PI / 2 + (j / 4) * Math.PI; // the five places round a half booth, south to north
  const standAt = t => (L8(t) ? V(t.x + 3.3, t.z) : HB(t) ? V(t.x + 2.0, t.z) : isLong(t) ? V(t.x + 2.6, t.z) : t.kind === 'booth' ? V(t.x + 1.85, t.z) : V(t.x, t.z + 1.35));
  const seatPos = (t, j) => (L8(t) ? V(t.x + (j % 4 - 1.5) * 1.25, t.z + (j < 4 ? -1.1 : 1.1)) : HB(t) ? V(t.x + Math.cos(arc(j)) * 1.3, t.z + Math.sin(arc(j)) * 1.3) : isLong(t) ? V(t.x + (j % 3 - 1) * 1.2, t.z + (j < 3 ? -1.1 : 1.1)) : t.kind === 'booth' ? V(t.x + (j % 2 ? 0.6 : -0.6), t.z + (j < 2 ? -1.15 : 1.15)) : V(t.x + (j ? 1.3 : -1.3), t.z));
  const seatRot = (t, j) => (L8(t) ? (j < 4 ? 0 : Math.PI) : HB(t) ? Math.atan2(-Math.cos(arc(j)), -Math.sin(arc(j))) : isLong(t) ? (j < 3 ? 0 : Math.PI) : t.kind === 'booth' ? (j < 2 ? 0 : Math.PI) : (j ? -Math.PI / 2 : Math.PI / 2));
  const foodPos = (t, j) => (L8(t) ? V(t.x + (j % 4 - 1.5) * 1.25, t.z + (j < 4 ? -0.4 : 0.4), FOOD_Y) : HB(t) ? V(t.x + Math.cos(arc(j)) * 0.6, t.z + Math.sin(arc(j)) * 0.6, FOOD_Y) : isLong(t) ? V(t.x + (j % 3 - 1) * 1.2, t.z + (j < 3 ? -0.4 : 0.4), FOOD_Y) : t.kind === 'booth' ? V(t.x + (j % 2 ? 0.6 : -0.6), t.z + (j < 2 ? -0.35 : 0.35), FOOD_Y) : V(t.x + (j ? 0.45 : -0.45), t.z, FOOD_Y));
  // the smallest free table that fits the party
  const bestSeat = g => seats.filter(t => tableFree(t) && t.cap >= g.size && !!t.vip === (g.type === 'vip')).sort((a, b) => a.cap - b.cap)[0];

  // ---------- stations, the pass, the dish rack ----------
  const stationLive = s => menu().some(d => DISHES[d].station === s.id);
  const stationOn = s => !s.need || !!R.up[s.need]; // stations an upgrade adds stay unused until it's bought
  const stations = STATIONS.map(s => {
    const st = { ...s, ticket: null, t: 0, dur: 1, done: false, by: null };
    st.tag = label('', 'sb');
    st.tag.position.set(s.x, 3.4, COUNTER_Z);
    room.add(st.tag);
    addHit(room, 3.0, 2.6, 2.4, s.x, 1.3, COUNTER_Z + 0.3, { type: 'station', s: st });
    return st;
  });
  const slots = PASS_X_T.map((x, i) => {
    const sl = { i, x, z: PASS_Z, pick: V(x, PICK_Z), plate: null };
    addHit(room, 1.1, 1.4, 1.8, x, 1.6, PASS_Z + 0.3, { type: 'plate', sl });
    return sl;
  });
  // a pickup shelf at a station: its plates wait right there and waiters fetch them, no trip to the pass
  const shelfStation = T.pickupShelf ? STATIONS.find(st => st.id === T.pickupShelf.station) : null;
  if (shelfStation) for (let j = 0; j < T.pickupShelf.n; j++) {
    const rows = T.pickupShelf.rows || 1, per = Math.ceil(T.pickupShelf.n / rows), col = j % per, row = Math.floor(j / per);
    const x = shelfStation.x - 0.9 + col * (1.8 / Math.max(1, per - 1)), z = COUNTER_Z + 0.5 - row * 0.32;
    const sl = { i: -1, shelf: true, x, z, pick: V(shelfStation.x + (j % 2 ? 0.5 : -0.5), STAND_Z), plate: null };
    addHit(room, 1.0, 1.4, 1.0, x, 1.6, z, { type: 'plate', sl });
    slots.push(sl);
  }
  const slotOn = sl => sl.shelf || sl.i < passSize();
  const passJammed = () => !slots.some(x => !x.shelf && slotOn(x) && !x.plate);
  const rack = { count: 0, incoming: 0, mesh: null, sink: { by: null } };
  rack.tag = label('', 'sb');
  rack.tag.position.set(DISH_X, 2.7, KZ);
  room.add(rack.tag);
  addHit(room, 2.0, 2.0, 1.8, DISH_X, 1.2, KZ + 0.3, { type: 'sink' });
  addHit(room, 2.4, 2.4, 2.2, SINK_X, 1.2, COUNTER_Z + 0.3, { type: 'sink' });
  const rackRoom = () => rackSize() - rack.count - rack.incoming;
  const washFx = { on: 0, by: null, g: new THREE.Group() };
  {
    const fk = makeKit(false);
    washFx.water = fk.cyl(washFx.g, 0.05, 0.05, 0.55, 0x7dd3fc, 0, 1.45, -0.45, 6, { edges: false });
    washFx.plate = new THREE.Group(); washFx.g.add(washFx.plate);
    fk.cyl(washFx.plate, 0.32, 0.26, 0.05, C.white, 0, 0, 0, 14);
    fk.cyl(washFx.plate, 0.18, 0.18, 0.06, 0xe5e7eb, 0, 0.01, 0, 12, { edges: false });
    washFx.plate.position.set(0, 1.62, -0.1); washFx.plate.rotation.x = -0.9;
    washFx.suds = [];
    for (let i = 0; i < 7; i++) { const b = fk.ball(washFx.g, 0.08 + Math.random() * 0.07, C.white, (Math.random() - 0.5) * 1.2, 1.55, (Math.random() - 0.5) * 0.6); washFx.suds.push({ b, ph: Math.random() * 6 }); }
    washFx.g.position.set(SINK_X, 0, COUNTER_Z); washFx.g.visible = false; room.add(washFx.g);
  }
  function animWash(dt) {
    washFx.on -= dt;
    const on = washFx.on > 0;
    washFx.g.visible = on;
    if (!on) { if (washFx.by) { washFx.by.mesh.userData.body && (washFx.by.mesh.userData.body.rotation.z = 0); washFx.by = null; } return; }
    const t = clockT;
    washFx.plate.rotation.y = t * 7;
    washFx.plate.position.x = Math.sin(t * 9) * 0.18;
    washFx.water.scale.x = washFx.water.scale.z = 0.8 + Math.sin(t * 30) * 0.2;
    for (const s of washFx.suds) { s.b.position.y = 1.5 + Math.abs(Math.sin(t * 3 + s.ph)) * 0.25; s.b.scale.setScalar(0.7 + Math.abs(Math.sin(t * 2 + s.ph)) * 0.5); }
    const body = washFx.by?.mesh.userData.body;
    if (body) body.rotation.z = Math.sin(t * 9) * 0.08; // scrubbing
  }
  // the dishwasher machine: load it and it washes on its own
  const machine = { load: 0, t: 0, by: null, group: new THREE.Group(), door: null };
  room.add(machine.group);
  machine.tag = label('', 'sb');
  machine.tag.position.set(MACHINE_X, 3.0, COUNTER_Z);
  room.add(machine.tag);
  const hasMachine = () => R.up.machine > 0 || R.up.indwash > 0;
  const machineIdle = () => hasMachine() && !machine.load;
  function buildMachine() {
    machine.group.clear();
    if (!hasMachine()) return;
    if (R.up.indwash) { // the industrial model: a taller steel hood with a conveyor and a steam stack
      k.S.box(machine.group, 2.0, 2.1, 1.4, 0xaab4c0, MACHINE_X, 0, COUNTER_Z);
      k.S.box(machine.group, 1.7, 1.2, 0.06, 0x64748b, MACHINE_X, 0.3, COUNTER_Z + 0.71);
      k.S.box(machine.group, 2.2, 0.12, 0.6, 0x475569, MACHINE_X, 0.95, COUNTER_Z + 0.95, { edges: false });
      k.S.cyl(machine.group, 0.18, 0.18, 0.7, 0x94a3b8, MACHINE_X - 0.6, 2.1, COUNTER_Z - 0.2, 8);
    } else {
      k.S.box(machine.group, 1.7, 1.42, 1.3, 0xc9ced6, MACHINE_X, 0, COUNTER_Z);
      k.S.box(machine.group, 1.4, 0.9, 0.06, 0x94a3b8, MACHINE_X, 0.3, COUNTER_Z + 0.66);
    }
    machine.light = k.box(machine.group, 0.25, 0.12, 0.06, C.green, MACHINE_X + 0.55, R.up.indwash ? 1.8 : 1.2, COUNTER_Z + (R.up.indwash ? 0.74 : 0.66), { edges: false });
    machine.light.material = machine.light.material.clone();
    addHit(machine.group, 2.0, 2.2, 2.2, MACHINE_X, 1.1, COUNTER_Z + 0.4, { type: 'machine' });
  }
  buildMachine();
  function drawRack() {
    if (rack.mesh) room.remove(rack.mesh);
    rack.mesh = new THREE.Group();
    for (let i = 0; i < rack.count; i++) {
      const nc = rackSize() > 10 ? 3 : 2, col = i % nc, h = Math.floor(i / nc);
      k.S.cyl(rack.mesh, 0.28, 0.24, 0.06, 0xe9e4d6, DISH_X + (nc === 3 ? (col - 1) * 0.6 : col ? 0.35 : -0.35), 1.23 + h * 0.08, KZ, 10, { edges: false });
    }
    room.add(rack.mesh);
  }

  // ---------- actors (you and your staff) ----------
  const actors = [];
  function makeActor(mesh, home, speed = 4.4, name = '') {
    const a = { mesh, home, speed, queue: [], cur: null, t: 0, hands: [], dirty: 0, stack: null, name };
    mesh.position.copy(home || V(7, 0));
    scene.add(mesh);
    actors.push(a);
    return a;
  }
  // the farm truck driver: walks in the front door with crates, drops them in the storeroom, leaves
  const drivers = [];
  function delivery(n) {
    if (!T.dispensa) return;
    const mesh = person(0x4d6b2f, { hat: 'cap' });
    const crate = k.box(mesh, 0.8, 0.5, 0.6, C.woodLight, 0, 1.05, 0.45);
    mesh.position.copy(EXIT);
    scene.add(mesh);
    drivers.push({ mesh, crate, n, speed: 3.8, leg: 0 });
  }
  function updDrivers(dt) {
    for (const d of [...drivers]) {
      const target = d.leg === 0 ? V(...T.dispensa) : EXIT;
      const wp = route(d, target);
      const arrived = step(d.mesh, wp, d.speed * Math.max(dt, 0)) && wp === target;
      bob(d.mesh, !arrived && dt > 0, clockT);
      if (!arrived) continue;
      if (d.leg === 0) { d.crate.visible = false; d.leg = 1; popup(d.mesh.position, `+${d.n} ${T.supply?.popup || 'fresh from the farm'}`, 'good'); }
      else { scene.remove(d.mesh); drivers.splice(drivers.indexOf(d), 1); }
    }
  }

  const workers = { host: [], cook: [], server: [], busboy: [], manager: [], bartender: [], pastry: [] };
  const decor = {};
  function spawnStaff(id) {
    const def = STAFF.find(s => s.id === id);
    const at = (list, i) => V(...list[Math.min(i, list.length - 1)]);
    if (id === 'host') workers.host.push(makeActor(person(def.shirt, { hair: C.ink }), V(9.2, 7.5 + DZ), 3, 'Host'));
    if (id === 'cook') workers.cook.push(makeActor(person(def.shirt, { hat: 'chef', apron: true }), at(COOK_HOMES, workers.cook.length), 4.0, 'Cook'));
    if (id === 'server') workers.server.push(makeActor(person(def.shirt, { apron: true }), at(T.serverHomes || SERVER_HOMES, workers.server.length), T.serverSpeed || 4.2, 'Server'));
    if (id === 'pastrywaiter') { const a = makeActor(person(def.shirt, { apron: true }), at(T.serverHomes || SERVER_HOMES, 7).add(V(0, 1.1 * workers.pastry.length)), T.serverSpeed || 4.2, 'Pastry waiter'); a.pastry = true; workers.pastry.push(a); }
    if (id === 'busboy') workers.busboy.push(makeActor(person(def.shirt, { hat: 'cap', towel: true }), at(BUSBOY_HOMES, workers.busboy.length), 4.3, 'Busboy'));
    if (id === 'manager') {
      const m = makeActor(person(def.shirt, { tie: true, hair: 0x3b2a1a }), V(7.2, 6.0 + DZ), 4.6, 'Manager');
      const tag = label('Manager', 'ytag mgr');
      tag.position.set(0, 2.75, 0);
      m.mesh.add(tag);
      workers.manager.push(m);
    }
    if (id === 'prep') {
      const p = person(def.shirt, { hat: 'chef' }); p.position.set(6.0, 0, STAND_Z); p.rotation.y = Math.PI; scene.add(p); decor.prep = p;
    }
    if (id === 'salsa') { const v = T.salsa(k, person, def); v.group.position.set(SALSA.x, 0, SALSA.z); scene.add(v.group); decor.salsa = v.p; }
    if (id === 'mariachi') { decor.mariachi = T.music(k, person, def); scene.add(decor.mariachi); }
    if (id === 'bartender') workers.bartender.push(makeActor(person(def.shirt, { tie: true, hair: C.ink }), B_HOME, 4.2, 'Bartender'));
  }
  // saves from before the opening-crew rule: a venue that was already running gets its missing crew for free, once
  if (!R.crewGift) { if ((T.ownsDay ? S.meals > 0 : true) && STAFF.some(s => R.staff[s.id] > 0)) for (const id of (T.gate || [])) if (!R.staff[id]) R.staff[id] = 1; R.crewGift = 1; }
  for (const s of STAFF) for (let n = 0; n < R.staff[s.id]; n++) spawnStaff(s.id);

  // ---------- guests ----------
  let groups = [], queue = [], tickets = [], selected = null;
  let gid = 0;
  function pickType() {
    const ok = Object.entries(GUESTS).filter(([, t]) =>
      (!t.needs || (t.needs === 'booth' ? R.booths + R.longs > 0 : t.needs === 'long' ? R.longs > 0 : t.needs === 'vip' ? R.up.vip > 0 && vips.some(tableFree) && !queue.some(q => q.type === 'vip') : game.isUnlocked(t.needs))) && (!t.minDay || S.day >= t.minDay));
    let r = Math.random() * ok.reduce((a, [, t]) => a + t.w, 0);
    for (const [id, t] of ok) { r -= t.w; if (r <= 0) return id; }
    return 'regular';
  }
  function spawnGroup() {
    if (queue.length >= queueSize()) { stats.lost++; if (!lastCall()) toast('A guest saw the long line and walked away'); return; }
    const type = pickType(), kind = GUESTS[type];
    const size = kind.sizes[Math.floor(Math.random() * kind.sizes.length)];
    const g = { id: ++gid, type, kind, bonus: 0, size, state: 'enter', patience: 1, table: null, orders: [], extras: [], served: 0, timer: 0, anchor: EXIT.clone(), people: [], by: null, wineWant: 0, wineServed: 0, wineJob: { by: null } };
    for (let j = 0; j < size; j++) {
      const p = guestMesh(type, j);
      p.position.copy(EXIT);
      scene.add(p);
      g.people.push(p);
    }
    g.tag = label('', 'gb');
    scene.add(g.tag);
    g.hit = addHit(scene, 1.5, 2.4, 1.4, EXIT.x, 1.2, EXIT.z, { type: 'group', g });
    groups.push(g);
    queue.push(g);
    if (type === 'vip' && Math.random() < 0.55) for (let n = 1 + (Math.random() < 0.4 ? 1 : 0); n > 0; n--) spawnPap(g);
  }
  // the first 8 parties line up along the rope; with the pager system the rest wait outside the front door in two rows
  const queueSpot = i => (i < 8 ? V(10.9, 4.6 + DZ - i * 1.3) : V(13.4 + Math.min(Math.floor((i - 8) / 2), 14) * 1.1, ((i - 8) % 2 ? 8.3 : 6.4) + DZ));
  function groupStep(g, target) {
    if (inKitchen(g.anchor) || inKitchen(target)) return target;
    const sig = blockGrid() && blockSig;
    if (!g.path || !g.pathTo || g.pathTo.distanceToSquared(target) > 0.0025 || g.pathSig !== sig) {
      g.path = findPath(g.anchor.clone(), target.clone()); g.pathTo = target.clone(); g.pathSig = sig;
    }
    while (g.path.length > 1 && Math.hypot(g.path[0].x - g.anchor.x, g.path[0].z - g.anchor.z) < 0.05) g.path.shift();
    return g.path.length > 1 ? g.path[0] : target;
  }
  function moveGroup(g, target, dt) {
    const via = groupStep(g, target);
    const done = step({ position: g.anchor, rotation: {} }, via, 2.8 * dt) && via === target;
    const dx = via.x - g.anchor.x, dz = via.z - g.anchor.z;
    const moving = !done;
    g.people.forEach((p, j) => {
      const [ox, oz] = OFFS[g.size][j];
      p.position.set(g.anchor.x + ox, 0, g.anchor.z + oz);
      if (moving && (dx || dz)) p.rotation.y = Math.atan2(dx, dz);
      bob(p, moving, clockT + j);
    });
    if (g.hit) g.hit.position.set(g.anchor.x, 1.2, g.anchor.z);
    return done;
  }
  function seatGroup(g, t) {
    queue = queue.filter(q => q !== g);
    if (selected === g) selected = null;
    g.table = t;
    t.group = g;
    g.state = 'toTable';
    dropHit(g.hit); g.hit = null;
  }
  function sitDown(g) {
    const t = g.table;
    g.people.forEach((p, j) => {
      p.position.copy(seatPos(t, j));
      p.rotation.y = seatRot(t, j);
      p.userData.body.position.y = -0.32;
    });
  }
  function standUp(g) {
    g.anchor.copy(standAt(g.table));
    g.people.forEach(p => { p.userData.body.position.y = 0; });
  }
  function drain(g, amt) {
    g.patience -= amt;
    if (g.patience <= 0) angry(g);
  }
  function angry(g, quiet = false) {
    if (!quiet) {
    stats.lost++; (stats.lostAt ||= {})[g.state] = (stats.lostAt[g.state] || 0) + 1;
    rate(-(g.table ? 0.03 : 0.015));
    if (g.type === 'vip') { rate(-0.1); stats.vipLost = (stats.vipLost || 0) + 1; toast(R.staff.security ? 'A VIP walked out: service was too slow' : 'A VIP walked out: nobody was guarding the VIP section'); }
    if (g.type === 'critic') { rate(-0.5); stats.critic = (stats.critic || 0) - 0.5; toast('The food critic walked out. Expect a bad review: -0.5★'); }
    popup(g.table ? V(g.table.x, g.table.z) : g.anchor, 'Left upset  -★', 'bad');
    // a seated party walking out shows up in the notifications for a while
    if (g.table) seatedWalk = { at: performance.now(), why: { menu: 'reading the menu', ready: 'waiting to order', waitFood: 'waiting for their food', toTable: 'walking to their table' }[g.state] || 'at their table', n: (seatedWalk && performance.now() - seatedWalk.at < 20000 ? seatedWalk.n : 0) + 1 };
    }
    tickets = tickets.filter(tk => tk.g !== g);
    for (const s of stations) if (s.ticket?.g === g) s.ticket.dead = true;
    for (const sl of slots) if (sl.plate?.g === g) { room.remove(sl.plate.mesh); sl.plate = null; }
    for (const a of actors) a.hands = a.hands.filter(pl => { if (pl.g === g) { pl.mesh.parent?.remove(pl.mesh); return false; } return true; });
    if (g.table) {
      standUp(g); g.table.group = null;
      // anything already served leaves dirty plates behind
      g.table.food.forEach(f => f.parent?.remove(f)); g.table.food = [];
      if (g.served) { g.table.dirty = true; g.table.plates = g.served; for (let j = 0; j < g.served; j++) addDirty(g.table, j); }
    }
    if (g.hit) { dropHit(g.hit); g.hit = null; }
    queue = queue.filter(q => q !== g);
    if (selected === g) selected = null;
    g.state = 'leave';
    g.mad = !quiet;
  }
  // closing time is over: whoever hasn't started eating heads home (no rating lost), so the day can end
  const seated = () => groups.some(g => g.table && g.state !== 'leave');
  function closeOut(force = false) {
    // they go one party at a time, a second or so apart, so the room doesn't empty in a single instant
    // the kitchen is closed: parties that haven't ordered go home; anyone who has ordered is still served
    const going = groups.filter(g => g.state !== 'leave' && g.state !== 'eating' && g.homeIn == null && (force || ['enter', 'queue', 'toTable', 'menu', 'ready'].includes(g.state)))
      .sort((x, y) => (x.table ? 1 : 0) - (y.table ? 1 : 0) || x.patience - y.patience);
    const already = groups.filter(g => g.homeIn != null && g.state !== 'leave').length;
    going.forEach((g, i) => { g.homeIn = (already + i) * 1.6 + Math.random() * 0.8; });
    if (force) bar?.closeUp?.(); else bar?.lastCall?.(); // the bar empties on its own: last drinks, then out the door
  }
  // last call: parties waiting outside (past the 8 places inside) are sent home, politely: no rating lost
  function sendHome() {
    // at last seating everyone still in line is thanked and sent home (no rating lost)
    const keep = lastSeatOn ? 0 : T.lastCallLine ?? 8;
    if (!(lastCall() || lastSeatOn) || queue.length <= keep) return;
    const out = queue.slice(keep);
    for (const g of out) {
      if (g.hit) { dropHit(g.hit); g.hit = null; }
      if (selected === g) selected = null;
      g.state = 'leave';
      stats.lost++;
    }
    queue = queue.slice(0, keep);
    popup(out[0].anchor, `Last seating: ${out.length} part${out.length > 1 ? 'ies' : 'y'} sent home`, 'bad');
  }
  function addDirty(t, j) {
    const m = plateStack(1);
    const p = foodPos(t, j % t.cap);
    m.position.set(p.x, p.y, p.z);
    room.add(m);
    t.food.push(m);
  }
  function pickDish(course) {
    const list = menu().filter(d => !T.courses || typeof course !== 'string' || (DISHES[d].course || 'main') === course);
    let r = Math.random() * list.reduce((a, d) => a + DISHES[d].w, 0);
    for (const d of list) { r -= DISHES[d].w; if (r <= 0) return d; }
    return list[0];
  }
  function takeOrder(g) {
    g.state = 'waitFood';
    if (g.wineOrder) { g.wineWant = g.wineOrder; g.wineOrder = 0; } // wine comes from the bar
    g.patience = Math.min(1, g.patience + 0.1);
    // the whole meal is ordered at once (starter, main, dessert), so the kitchen knows what's coming;
    // the courses still go out in order, and a table eats each course once everyone has theirs
    g.c = 0;
    g.orders.forEach(d => tickets.push({ dish: d, g, c: 0 }));
    let c = 1;
    if (g.mains) { g.mains.forEach(d => tickets.push({ dish: d, g, c })); c++; }
    if (g.desserts?.length) g.desserts.forEach(d => tickets.push({ dish: d, g, c }));
  }
  // a plate or ticket belongs to the course the table is on now
  const nowCourse = (x, g) => (x.c ?? g.c ?? 0) === (g.c ?? 0);
  // when a cook may start a ticket: the course the table is on now; the next course once the table is close to
  // finishing this one (so it comes out as they finish); or ahead of time when the kitchen has nothing else and
  // there's room on the pass. Nothing ahead after closing: the kitchen starts no new course.
  const fireState = tk => {
    const g = tk.g, c = g.c ?? 0, tc = tk.c ?? c;
    if (tc === c) return 0;
    if (tc !== c + 1 || !open || lastCall()) return -1;
    const lead = DISHES[tk.dish].time * (R.staff.prep ? 0.7 : 1) * 1.5 + 2;
    if (g.state === 'eating' && g.timer <= lead) return 0;
    return 1; // ahead of time
  };
  const freePass = () => slots.filter(x => !x.shelf && slotOn(x) && !x.plate).length;
  // Plates go out in pairs: a server needs both plates for a 2-top, and two at a time for a booth.
  const TRAY = T.tray || 2; // plates a server carries in one trip (the Steakhouse's waiters use trays)
  // a serving cart: while a waiter has one, they can take up to CART_PLATES plates in a trip
  const cap = a => (a?.pastry ? T.pastryCart || CART_PLATES : a?.cart ? CART_PLATES : TRAY);
  const need = (g, a) => Math.min(cap(a), g.orders.length - g.served);
  const cartsOut = () => [...workers.server, ...workers.manager].filter(a => a.cart).length;
  function cartMesh(a) {
    if (a.cartMesh) return a.cartMesh;
    const c = new THREE.Group();
    k.box(c, 1.05, 0.06, 0.62, 0xcbd5e1, 0, 0.78, 0);
    k.box(c, 1.05, 0.05, 0.62, 0xcbd5e1, 0, 0.3, 0);
    for (const [x, z] of [[-0.48, -0.26], [0.48, -0.26], [-0.48, 0.26], [0.48, 0.26]]) { k.box(c, 0.05, 0.62, 0.05, 0x94a3b8, x, 0.16, z); k.box(c, 0.1, 0.12, 0.1, 0x1f2937, x, 0.04, z); }
    k.box(c, 0.05, 0.3, 0.6, 0x94a3b8, -0.55, 0.84, 0); // the handle
    c.position.set(0, 0, 0.95);
    a.mesh.add(c);
    return (a.cartMesh = c);
  }
  function takeCart(a) { a.cart = true; cartMesh(a).visible = true; }
  function dropCart(a) { a.cart = false; if (a.cartMesh) a.cartMesh.visible = false; }
  const holding = (a, g) => a.hands.filter(p => p.g === g).length;
  function serve(a, g) {
    const t = g.table;
    a.hands = a.hands.filter(pl => {
      if (pl.g !== g || !nowCourse(pl, g)) return true;
      pl.mesh.parent?.remove(pl.mesh);
      if (pl.fresh) g.bonus += DISHES[pl.dish].price * freshPct(); // the Cantina earns more for a varied farm
      const m = dishMesh(pl.dish);
      const p = foodPos(t, g.size === 1 ? 0 : g.served);
      m.position.copy(p);
      room.add(m);
      t.food.push(m);
      g.served++;
      return false;
    });
    if (g.served < g.orders.length) stats.partial = (stats.partial || 0) + 1;
    else { g.owner = null; if (g.readyAt != null) { stats.r2e = (stats.r2e || 0) + clockT - g.readyAt; stats.r2eN = (stats.r2eN || 0) + 1; g.readyAt = null; } }
    if (g.served >= g.orders.length) { g.state = 'eating'; g.timer = ((g.mains ? 3.5 : 5) + Math.random() * 2) * g.kind.eat; g.patience = Math.min(1, g.patience + 0.1); }
  }
  // Between courses the waiter clears the starter plates, and the mains go to the kitchen.
  function nextCourse(g) {
    const t = g.table;
    g.prev = [...(g.prev || []), ...g.orders];
    t.food.forEach(f => f.parent?.remove(f)); t.food = [];
    if (g.mains) { g.orders = g.mains; g.mains = null; } else { g.orders = g.desserts; g.desserts = null; }
    g.served = 0; g.owner = null; g.readyAt = null;
    g.c = (g.c ?? 0) + 1; // the next course's tickets went to the kitchen with the order
    g.state = 'waitFood';
    g.patience = Math.min(1, g.patience + 0.1);
    if (!tickets.some(tk => tk.g === g && tk.c === g.c) && !stations.some(st => st.ticket?.g === g && st.ticket.c === g.c) &&
        !slots.some(sl => sl.plate?.g === g && sl.plate.c === g.c)) g.orders.forEach(d => tickets.push({ dish: d, g, c: g.c }));
  }
  // closing: the table nearest to done gets its check and leaves, paying for what it was served
  function checkOutOne() {
    const g = groups.filter(g => g.table && (g.state === 'eating' || g.state === 'waitFood'))
      .sort((x, y) => (x.state === 'eating' ? 0 : 1) - (y.state === 'eating' ? 0 : 1) || (x.timer || 0) - (y.timer || 0))[0];
    if (!g) return false;
    for (const a of actors) a.hands = a.hands.filter(pl => { if (pl.g === g) { pl.mesh.parent?.remove(pl.mesh); return false; } return true; });
    if (g.state === 'eating') finishMeal(g);
    else if (g.served || g.prev?.length) { g.orders = g.orders.slice(0, g.served); finishMeal(g); }
    else angry(g, true);
    return true;
  }
  function finishMeal(g) {
    const t = g.table;
    tickets = tickets.filter(tk => tk.g !== g);
    for (const st of stations) if (st.ticket?.g === g) st.ticket.dead = true;
    for (const sl of slots) if (sl.plate?.g === g && !sl.plate.by) { room.remove(sl.plate.mesh); sl.plate = null; }
    const food = Math.round([...g.orders, ...(g.prev || [])].reduce((s, d) => s + DISHES[d].price + (T.dishPlus?.(R, d) || 0), 0) + g.bonus);
    // dishes sold today, for the money screen
    stats.dishes ||= {};
    for (const d of [...g.orders, ...(g.prev || [])]) { const e = (stats.dishes[DISHES[d].name] ||= { n: 0, cash: 0 }); e.n++; e.cash += DISHES[d].price + (T.dishPlus?.(R, d) || 0); }
    if (g.bonus) stats.freshCash = (stats.freshCash || 0) + g.bonus;
    if (g.wineWant) { g.patience = Math.max(0, g.patience - 0.15); g.wineWant = 0; } // their wine never came
    const extras = g.extras.reduce((s, x) => s + ADDONS[x].price, 0) + g.wineServed * (T.winePrice || 0);
    const total = Math.round((food + extras) * (R.staff.salsa ? 1.05 : 1) * (1 + R.up.decor * DECOR_PCT / 100)); // the salsa bar and the decorations lift every bill
    const tip = Math.round(total * 0.4 * g.patience * g.kind.tip * (S.city.festival > 0 ? 1.2 : 1));
    t.cash = total + tip;
    t.tip = tip;
    t.dirty = true;
    t.plates = g.orders.length;
    t.food.forEach(f => f.parent?.remove(f));
    t.food = [];
    for (let j = 0; j < t.plates; j++) addDirty(t, g.size === 1 ? 0 : j);
    t.group = null;
    R.meals += g.size;
    stats.meals += g.size;
    stats.guests += g.size;
    stats.addons += extras;
    let dr = g.patience > 0.6 ? 0.03 : g.patience > 0.3 ? 0.01 : -0.01;
    if (g.type === 'critic') {
      // a review swings reputation by half a star either way
      dr = g.patience > 0.6 ? 0.5 : g.patience < 0.3 ? -0.5 : 0.1;
      stats.critic = (stats.critic || 0) + dr;
      toast(dr > 0.3 ? 'The food critic loved it! Great review: +0.5★' : dr < 0 ? 'The food critic was unimpressed: -0.5★' : 'The food critic gave a fair review');
      popup(V(t.x, t.z), dr > 0 ? 'Rave review!' : 'Bad review', dr > 0 ? 'good' : 'bad');
    }
    dr += T.mealRate?.(R) || 0;
    if (g.type === 'vip') {
      // a happy celebrity is good press; a let-down one is not
      stats.vips = (stats.vips || 0) + 1; stats.vipTips = (stats.vipTips || 0) + tip;
      if (g.patience > 0.5) { dr += 0.05; popup(V(t.x, t.z), `VIP tipped ${money(tip)}!`, 'good'); }
    }
    rate(dr);
    standUp(g);
    g.state = 'leave';
  }
  function collect(t) {
    if (!t.cash) return;
    S.cash += t.cash;
    stats.revenue += t.cash - (t.tip || 0);
    stats.tips += t.tip || 0;
    popup(V(t.x, t.z), `+${money(t.cash)}`, 'good');
    if (!here) game.income?.(t.cash, T.title); // money still comes in while you're elsewhere
    t.cash = 0; t.tip = 0;
    game.refresh();
  }
  function clearPlates(t) {
    t.food.forEach(f => f.parent?.remove(f));
    t.food = [];
    t.dirty = false;
    t.plates = 0;
  }
  function removeGroup(g) {
    g.people.forEach(p => scene.remove(p));
    scene.remove(g.tag);
    if (g.hit) dropHit(g.hit);
    groups = groups.filter(x => x !== g);
  }

  // ---------- actions (walk somewhere, then do something) ----------
  const claim = (obj, a) => { obj.by = a; };
  const release = (act, a) => { if (act.claim && act.claim.by === a) act.claim.by = null; };
  function enqueue(a, act) {
    if (act.claim) {
      if (act.claim.by && act.claim.by !== a) return false;
      if (act.claim.by === a) return false;
      claim(act.claim, a);
    }
    a.queue.push(act);
    return true;
  }
  const actTakeOrder = g => ({ claim: g, at: standAt(g.table), dur: 0.5, ok: () => g.state === 'ready', run: () => takeOrder(g) });
  const actServe = g => ({ at: standAt(g.table), dur: 0.35, ok: a => g.state === 'waitFood' && a.hands.some(p => p.g === g && nowCourse(p, g)), run: a => serve(a, g) });
  const actCollect = t => ({ claim: t, at: standAt(t), dur: 0.45, ok: () => t.cash > 0, run: () => collect(t) });
  const actBus = t => ({ claim: t.bus, at: standAt(t), dur: 0.5,
    ok: a => t.dirty && !t.group && a.hands.length === 0 && rackRoom() >= t.plates,
    run: a => {
      const n = t.plates;
      clearPlates(t);
      a.dirty += n;
      rack.incoming += n;
      if (a.stack) a.mesh.remove(a.stack);
      a.stack = plateStack(a.dirty);
      if (a.cart) a.stack.position.set(0, 0.86, 0.95); else a.stack.position.set(0, 1.25, 0.4);
      a.mesh.add(a.stack);
    } });
  const actDrop = () => ({ at: DROP, dur: 0.3, ok: a => a.dirty > 0,
    run: a => {
      rack.incoming -= a.dirty; rack.count += a.dirty; a.dirty = 0;
      if (a.stack) { a.mesh.remove(a.stack); a.stack = null; }
      drawRack();
    } });
  const actLoad = () => ({ claim: machine, at: LOADER, dur: 0.8, ok: () => machineIdle() && rack.count > 0,
    run: () => {
      machine.load = Math.min(mLoad(), rack.count);
      rack.count -= machine.load; machine.t = 0;
      drawRack();
    } });
  const actWash = (per, most) => ({ wash: true, claim: rack.sink, at: WASH, dur: per * Math.max(1, Math.min(most, rack.count)), ok: () => rack.count > 0,
    run: () => {
      const n = Math.min(most, rack.count);
      rack.count -= n; stats.washed += n;
      drawRack();
    } });
  const actPickup = sl => {
    const plate = sl.plate;
    return { claim: plate, at: sl.pick.clone(), dur: 0.25,
      ok: a => sl.plate === plate && a.hands.length < cap(a) && a.dirty === 0,
      run: a => {
        sl.plate = null;
        if (sl.shelf) stats.shelf = (stats.shelf || 0) + 1;
        plate.mesh.parent?.remove(plate.mesh);
        { const i = a.hands.length; if (a.cart) plate.mesh.position.set(((i % 3) - 1) * 0.32, 0.86, 0.82 + Math.floor(i / 3) * 0.28); else plate.mesh.position.set(i % 2 ? 0.42 : -0.42, 1.3 + (i >> 1) * 0.16, 0.32 - (i >> 1) * 0.1); }
        a.mesh.add(plate.mesh);
        a.hands.push(plate);
      } };
  };
  const haveFood = () => R.stock > 0 || R.fresh > 0;
  // the table that sat down first is cooked for first, so courses keep moving instead of every table waiting at once
  // a cook finishes a table already under way (plates waiting on the pass or cooking) before starting a new one;
  // otherwise the table that sat down first goes first
  const started = g => slots.some(sl => sl.plate?.g === g && nowCourse(sl.plate, g)) || stations.some(st => st.ticket?.g === g && nowCourse(st.ticket, g)) || inHands(g) > 0;
  const pendingFor = s => {
    let best = null, bestK = 0;
    for (const tk of tickets) {
      if (DISHES[tk.dish].station !== s.id) continue;
      const f = fireState(tk);
      if (f < 0 || (f === 1 && freePass() < 4)) continue;
      const k = f * 1e7 + (started(tk.g) ? 0 : 1e6) + tk.g.id;
      if (!best || k < bestK) { best = tk; bestK = k; }
    }
    return best;
  };
  const actCook = s => ({ claim: s, at: V(s.x, STAND_Z), dur: 0.4,
    ok: () => !s.ticket && !!pendingFor(s) && haveFood(),
    run: () => {
      const tk = pendingFor(s);
      tickets = tickets.filter(x => x !== tk);
      s.ticket = tk; s.t = 0; s.done = false;
      s.dur = DISHES[tk.dish].time * (R.staff.prep ? 0.7 : 1);
      if (R.fresh > 0) { R.fresh--; tk.fresh = true; stats.fresh++; } else R.stock--; // farm produce first
      if (DISHES[tk.dish].meat) R.meat = Math.max(0, R.meat - 1);
    } });

  // Wine is ordered at the table: someone fetches it from the bar's wine station and pours it there.
  const WINE_PICK = RING ? V(RING.x + RING.r + 1.6, RING.z - 2.6) : V(-0.4, 8.1);
  function wineMesh(n) {
    const w = new THREE.Group();
    k.S.cyl(w, 0.09, 0.1, 0.42, 0x14532d, 0, 0, 0, 8);
    k.S.cyl(w, 0.035, 0.04, 0.16, 0x14532d, 0, 0.42, 0, 6, { edges: false });
    for (let i = 0; i < Math.min(n, 3); i++) k.S.cyl(w, 0.07, 0.04, 0.14, 0x9f1239, 0.22, 0.04 + i * 0.16, 0, 8, { edges: false });
    return w;
  }
  const actFetchWine = g => ({ claim: g.wineJob, at: WINE_PICK, dur: workers.bartender.length ? 0.4 : 1.5,
    ok: a => g.wineWant > 0 && !a.wine && g.state !== 'leave',
    run: a => {
      a.wine = { g, n: g.wineWant, mesh: wineMesh(g.wineWant) };
      g.wineWant = 0;
      a.wine.mesh.position.set(0.42, 1.2, 0.32);
      a.mesh.add(a.wine.mesh);
    } });
  const actPourWine = g => ({ at: standAt(g.table), dur: 0.4, ok: a => !!a.wine,
    run: a => {
      const w = a.wine;
      a.mesh.remove(w.mesh); a.wine = null;
      if (g.state === 'leave' || !groups.includes(g)) return;
      g.wineServed += w.n;
      g.patience = Math.min(1, g.patience + 0.15);
    } });
  const wineWaiting = () => groups.find(g => g.wineWant > 0 && !g.wineJob.by && g.table && g.state !== 'leave');
  function pourWine(a) {
    if (!T.bar || a.wine || a.hands.length || a.dirty) return false;
    const g = wineWaiting();
    if (!g || !enqueue(a, actFetchWine(g))) return false;
    a.queue.push(actPourWine(g));
    return true;
  }

  function updActor(a, dt) {
    if (!a.cur && a.queue.length) {
      a.cur = a.queue.shift();
      a.t = 0;
      if (!a.cur.ok(a)) { release(a.cur, a); a.cur = null; return; }
    }
    const target = a.cur ? a.cur.at : a.home;
    if (!target) { bob(a.mesh, false, 0); return; }
    const wp = route(a, target);
    const arrived = step(a.mesh, wp, a.speed * dt) && wp === target;
    bob(a.mesh, !arrived, clockT);
    if (!a.cur || !arrived) return;
    a.mesh.rotation.y = Math.PI;
    a.t += dt * (a.work || 1);
    if (a.cur.wash) { washFx.on = 0.15; washFx.by = a; }
    if (a.t >= a.cur.dur) {
      if (a.cur.ok(a)) a.cur.run(a);
      release(a.cur, a);
      a.cur = null;
    }
  }
  const busy = a => a.cur || a.queue.length;

  // ---------- staff AI ----------
  let hostT = 0, mgrSeatT = 0, mgrBuyT = 0;
  // Parties of 3 or 4 get a free booth first, even if smaller parties are ahead of them in line.
  const bigParty = () => queue.find(g => g.state === 'queue' && g.size > 2 && g.type !== 'vip');
  function seatSomeone() {
    if (lastSeatOn) return false; // past last seating
    const vip = queue.find(g => g.state === 'queue' && g.type === 'vip'), vs = vip && bestSeat(vip); // VIPs go straight past the rope
    if (vs) { seatGroup(vip, vs); return true; }
    const big = bigParty(), booth = big && bestSeat(big);
    if (booth) { seatGroup(big, booth); return true; }
    for (const g of queue) {
      if (g.state !== 'queue') continue;
      const t = bestSeat(g);
      if (t && !(t.cap > 2 && big && big.size <= t.cap)) { seatGroup(g, t); return true; } // don't give a big party's seats away
    }
    return false;
  }
  // A waiter fills their hands (or tray, or cart) with ready plates, from as many tables as fit, then serves those
  // tables nearest first. A table's plates go out together where they can: a 2-top waits for both, unless the pass is full.
  const left = g => g.orders.length - g.served;
  // with a pastry waiter on, the other waiters leave the pastry shelf to him, unless a table is about to give up
  const leaveShelf = (sl, g) => sl.shelf && workers.pastry.length && g.patience > 0.35;
  const onPass = g => slots.filter(sl => sl.plate?.g === g && nowCourse(sl.plate, g) && !sl.plate.by && !leaveShelf(sl, g));
  // A table only starts eating once every plate of its course is there, so waiters carry whole tables:
  // a table's plates are picked up only when all of them are ready. A trip is filled with as many whole
  // tables as hands, tray or cart can hold. A table too big for one trip is taken in parts by the same waiter.
  const carriers = () => [...workers.server, ...workers.manager, ...workers.pastry];
  const inHands = g => carriers().reduce((n, w) => n + w.hands.filter(p => p.g === g && nowCourse(p, g)).length, 0);
  const allReady = g => slots.filter(sl => sl.plate?.g === g && nowCourse(sl.plate, g)).length; // on the pass or shelf, claimed or not
  const complete = g => allReady(g) + inHands(g) >= left(g);
  // a waiter who started a table keeps it, unless they're gone or it's been a while
  const mine = (g, a) => !g.owner || g.owner === a || !carriers().includes(g.owner) || clockT - g.ownAt > 12;
  const candidates = a => groups.filter(g => g.state === 'waitFood' && onPass(g).length && mine(g, a))
    .sort((x, y) => (y.owner === a) - (x.owner === a) || x.patience - y.patience);
  // the plates left to cook for a table are nearly done (none still waiting for a cook)
  const nearlyDone = g => !tickets.some(tk => tk.g === g && nowCourse(tk, g)) &&
    stations.filter(st => st.ticket?.g === g && nowCourse(st.ticket, g)).every(st => st.done || st.dur - st.t < 1.5) &&
    stations.some(st => st.ticket?.g === g && nowCourse(st.ticket, g));
  function planTrip(a, room, wholeOnly = false) {
    const pick = [];
    const tables = candidates(a);
    // a table too big for one trip is worth going for once a full load of its plates is ready
    const worth = (g, r) => complete(g) || onPass(g).length >= r;
    for (const g of tables) if (g.owner === a && !wholeOnly && worth(g, room)) { pick.push(g); room -= onPass(g).length; } // the rest of a big table
    for (const g of tables) if (!pick.includes(g) && complete(g) && onPass(g).length <= room) { pick.push(g); room -= onPass(g).length; }
    if (!pick.length && !wholeOnly) {
      // nothing whole fits: a full load from a big table, a table about to walk out, or a full pass
      const g = tables.find(g => worth(g, room)) || tables.find(g => g.patience < 0.25) || (passJammed() ? tables[0] : null);
      if (g) pick.push(g);
    }
    return pick;
  }
  function deliver(a) {
    if (a.hands.length) return false;
    let pick = planTrip(a, cap(a));
    if (!pick.length) return false;
    // whole tables waiting add up to more than two hands or a tray, and a cart is free: wheel them out in one trip
    if (!a.cart && cartsOut() < (R.up.cart || 0)) {
      const plates = candidates(a).filter(complete).reduce((n, g) => n + onPass(g).length, 0);
      if (plates > cap(a)) { takeCart(a); pick = planTrip(a, cap(a)); }
    }
    let n = 0;
    for (const g of pick) {
      for (const x of onPass(g)) { if (n >= cap(a)) break; if (enqueue(a, actPickup(x))) n++; }
      g.owner = a; g.ownAt = clockT;
    }
    return n > 0;
  }
  function finishCarrying(a) {
    if (a.dirty) { a.queue.push(actDrop()); return true; }
    if (!a.hands.length) return false;
    // still room: top up with another table that has just become whole
    const room = cap(a) - a.hands.length;
    if (room > 0) {
      const more = planTrip(a, room, true);
      if (more.length) {
        let n = 0;
        for (const g of more) { for (const x of onPass(g)) if (n < room && enqueue(a, actPickup(x))) n++; g.owner = a; g.ownAt = clockT; }
        if (n) return true;
      }
      // a table whose last plates are nearly cooked and would fit: wait a moment at the pass for it
      const soon = !passJammed() && groups.some(g => g.state === 'waitFood' && mine(g, a) && !a.hands.some(p => p.g === g) &&
        left(g) - inHands(g) <= room && nearlyDone(g));
      const held = a.hands.some(p => left(p.g) > inHands(p.g) && nearlyDone(p.g)); // the rest of a table in hand
      if ((soon || held) && (a.passWait = (a.passWait || 0) + 1) < 90) return true;
    }
    a.passWait = 0;
    // go out and serve along a route: nearest table first, then the nearest from there
    const gs = [...new Set(a.hands.map(p => p.g))], route = [];
    let at = a.mesh.position.clone();
    while (gs.length) {
      gs.sort((x, y) => standAt(x.table).distanceTo(at) - standAt(y.table).distanceTo(at));
      const g = gs.shift(); route.push(g); at = standAt(g.table);
    }
    for (const g of route) a.queue.push(actServe(g));
    stats.trips = (stats.trips || 0) + 1; stats.plates = (stats.plates || 0) + a.hands.length; if (route.length > 1) stats.multi = (stats.multi || 0) + 1;
    return true;
  }
  function bus(a) {
    if (a.hands.length) return false;
    const dirty = seats.filter(t => t.dirty && !t.group && !t.bus.by && rackRoom() >= t.plates);
    if (!dirty.length) return false;
    const pos = a.mesh.position;
    // booths and long tables first, else the nearest dirty table
    const t = dirty.find(t => t.kind !== 'table') || dirty.slice().sort((x, y) => Math.hypot(x.x - pos.x, x.z - pos.z) - Math.hypot(y.x - pos.x, y.z - pos.z))[0];
    const cartN = R.up.buscart || 0, bi = workers.busboy.indexOf(a);
    const withCart = bi >= 0 && bi < cartN;
    if (withCart && !a.cart) takeCart(a);
    // fill the tub (or the bus cart) table after table, nearest next, as long as the dish rack has room for it all
    const limit = withCart ? BUS_CART : BUS_TUB;
    const trip = [t]; let plates = t.plates; const room = rackRoom();
    for (;;) {
      const last = trip[trip.length - 1];
      const next = dirty.filter(x => !trip.includes(x) && plates + x.plates <= Math.min(limit, room))
        .sort((x, y) => Math.hypot(x.x - last.x, x.z - last.z) - Math.hypot(y.x - last.x, y.z - last.z))[0];
      if (!next) break;
      trip.push(next); plates += next.plates;
    }
    for (const x of trip) { if (x.cash && !x.by) enqueue(a, actCollect(x)); enqueue(a, actBus(x)); }
    stats.busTrips = (stats.busTrips || 0) + 1; stats.busTables = (stats.busTables || 0) + trip.length;
    if (withCart) { stats.cartTrips = (stats.cartTrips || 0) + 1; stats.cartTables = (stats.cartTables || 0) + trip.length; }
    a.queue.push(actDrop());
    return true;
  }
  function cashUp(a) {
    const t = seats.find(t => t.cash && !t.by);
    return t ? enqueue(a, actCollect(t)) : false;
  }
  // the table that has waited longest to order goes first
  const nextOrder = () => groups.filter(g => g.state === 'ready' && !g.by).sort((x, y) => x.patience - y.patience)[0];
  function takeOrders(a) {
    const g = nextOrder();
    return g ? enqueue(a, actTakeOrder(g)) : false;
  }
  // a table getting restless while it waits to order is seen before the next plate run
  const urgentOrder = () => (nextOrder()?.patience ?? 1) < 0.6;
  function cook(a) {
    const s = stations.find(s => stationOn(s) && !s.ticket && !s.by && pendingFor(s));
    return s && haveFood() ? enqueue(a, actCook(s)) : false;
  }
  function staffAI(dt) {
    if (workers.host.length) {
      hostT -= dt;
      if (hostT <= 0 && seatSomeone()) hostT = 1.2;
    }
    for (const c of workers.cook) if (!busy(c)) cook(c);
    for (const a of [...workers.server, ...workers.manager]) if (a.cart && !a.hands.length && !busy(a)) dropCart(a); // the cart goes back by the pass
    for (const sv of workers.server) {
      if (busy(sv) || finishCarrying(sv)) continue;
      (urgentOrder() && takeOrders(sv)) || deliver(sv) || cashUp(sv) || pourWine(sv) || takeOrders(sv) || (!workers.busboy.length && bus(sv));
    }
    for (const b of workers.busboy) {
      if (busy(b) || finishCarrying(b)) continue;
      dishes(b, rack.count >= rackSize() - 2) || bus(b) || cashUp(b) || dishes(b, true);
    }
    for (const m of workers.manager) managerAI(m, dt);
    for (const p of workers.pastry) pastryAI(p);
    // ingredients are only ever bought by you, in the pantry card
  }
  // The pastry waiter always pushes his dessert cart. He waits at the pastry station until he can fill it (8 plates),
  // and goes out with fewer only when no more desserts are coming soon, a table is getting restless, or it's closing.
  function pastryAI(p) {
    if (!p.cart) takeCart(p);
    if (busy(p)) return;
    if (p.hands.length) { // loaded: serve every table on the cart, nearest first
      const at = p.mesh.position, gs = [...new Set(p.hands.map(x => x.g))].sort((x, y) => standAt(x.table).distanceTo(at) - standAt(y.table).distanceTo(at));
      for (const g of gs) p.queue.push(actServe(g));
      stats.pastryTrips = (stats.pastryTrips || 0) + 1; stats.pastryPlates = (stats.pastryPlates || 0) + p.hands.length;
      return;
    }
    // only tables whose desserts are all ready (or one about to walk out)
    const ready = slots.filter(sl => sl.shelf && sl.plate && !sl.plate.by && sl.plate.g?.state === 'waitFood' && nowCourse(sl.plate, sl.plate.g) && (complete(sl.plate.g) || sl.plate.g.patience < 0.25))
      .sort((x, y) => x.plate.g.patience - y.plate.g.patience);
    if (!ready.length) return;
    const want = cap(p), coming = tickets.some(tk => DISHES[tk.dish]?.station === shelfStation?.id) || stations.some(st => st.id === shelfStation?.id && st.ticket);
    const restless = ready.some(sl => sl.plate.g.patience < 0.5);
    if (ready.length < want && coming && !restless && open) return; // keep waiting for a full cart
    // fill the cart table by table, never splitting a table unless it alone is bigger than the cart
    let n = 0;
    const tables = [...new Set(ready.map(sl => sl.plate.g))];
    for (const g of tables) {
      const pl = ready.filter(sl => sl.plate.g === g);
      if (n && n + pl.length > want) continue;
      for (const sl of pl) if (n < want && enqueue(p, actPickup(sl))) n++;
    }
  }
  // Load the machine when it's free; otherwise wash by hand if asked to (urgent = the rack is filling up).
  function dishes(a, urgent) {
    if (!rack.count) return false;
    if (machineIdle() && !machine.by) return enqueue(a, actLoad());
    if (urgent && !rack.sink.by) return enqueue(a, actWash(HAND_WASH, 2));
    return false;
  }
  // The manager fills in wherever the restaurant needs a hand, and keeps the pantry stocked.
  function managerAI(m, dt) {
    mgrSeatT -= dt;
    if (mgrSeatT <= 0 && (!workers.host.length || queue.length > 1) && seatSomeone()) mgrSeatT = 1.5;
    if (busy(m) || finishCarrying(m)) return;
    if (rack.count >= rackSize() - 1 && dishes(m, true)) return;
    (urgentOrder() && takeOrders(m)) || deliver(m) || cashUp(m) || pourWine(m) || takeOrders(m) || bar?.mix(m) || cook(m) || bus(m) || (!workers.busboy.length && dishes(m, true));
  }

  // ---------- the cocktail bar (the Trattoria) ----------
  // Guests take a stool, wait for a drink, sip it, maybe order another round, and pay for each drink.
  const bar = T.bar ? (() => {
    const g = new THREE.Group();
    room.add(g);
    const stools = Array.from({ length: STOOL_N.at(-1) }, (_, i) => {
      if (!RING) return { i, x: -9.9 + i * 1.15, z: STOOL_Z, rot: 0, glassZ: BAR_Z - 0.2, work: V(-9.9 + i * 1.15, BAR_HOME.z), guest: null, hit: null };
      // round the ring, leaving the gate free; the first stools bought are spread evenly, later ones fill the gaps
      const N = STOOL_N.at(-1), slot = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15][i % 16] * N / 16;
      const a = (35 + (290 * (slot + 0.5)) / N) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), R0 = RING.r + 0.85;
      return { i, a, x: RING.x + c * R0, z: RING.z + sn * R0, rot: Math.atan2(-c, -sn), glassX: RING.x + c * (RING.r - 0.35), glassZ: RING.z + sn * (RING.r - 0.35),
        work: V(RING.x + c * (RING.r - 1.15), RING.z + sn * (RING.r - 1.15)), guest: null, hit: null };
    });
    const nStools = () => STOOL_N[R.up.stools];
    // the way to a stool: north-side guests go round the bar's open east end
    // round the ring: in from its south-east side, along the outside of the stools, then onto the stool
    const ringPt = a => V(RING.x + Math.cos(a) * (RING.r + 2.2), RING.z + Math.sin(a) * (RING.r + 2.2));
    const inPath = s => {
      if (!RING) return [V(s.x, 6.3), V(s.x, STOOL_Z)];
      const a0 = Math.PI / 4, n = Math.ceil(Math.abs(s.a - a0) / (Math.PI / 5));
      return [...Array.from({ length: n + 1 }, (_, j) => ringPt(a0 + (s.a - a0) * j / Math.max(1, n))), V(s.x, s.z)];
    };
    const outPath = s => inPath(s).reverse().slice(1);
    const price = () => 10 + 3 * R.up.cocktails;
    const guests = [];
    let arriveT = 5;
    let wineHit = null;
    const BOTTLES = [0x166534, 0x7c2d12, 0xfde68a, 0x1e3a8a, 0xbe123c, 0xe5e7eb];
    function build() {
      g.clear();
      if (RING) {
        T.ringBarDraw(k, g, RING, nStools());
        wineHit ||= addHit(room, 1.4, 2.4, 1.4, WINE_PICK.x, 1.2, WINE_PICK.z, { type: 'wine' });
        for (const s of stools) {
          if (s.i >= nStools()) continue;
          k.S.cyl(g, 0.06, 0.06, 0.78, C.ink, s.x, 0, s.z, 6, { edges: false });
          k.S.cyl(g, 0.3, 0.3, 0.1, T.stoolColor || 0xb91c1c, s.x, 0.78, s.z, 12);
          k.S.cyl(g, 0.31, 0.31, 0.03, C.gold, s.x, 0.88, s.z, 12, { edges: false });
          s.hit ||= addHit(room, 1.1, 2.2, 1.1, s.x, 1.1, s.z, { type: 'bar', s });
        }
        return;
      }
      k.S.box(g, 9.8, 1.15, 0.8, 0x5a3b22, -5.8, 0, BAR_Z);
      k.S.box(g, 10.0, 0.1, 1.0, 0x2a1d12, -5.8, 1.15, BAR_Z);
      k.S.box(g, 9.8, 0.05, 0.05, C.gold, -5.8, 0.25, BAR_Z - 0.45, { edges: false }); // brass foot rail
      k.S.box(g, 9.8, 0.9, 0.35, 0x3b2a1a, -5.8, 0, 9.78); // back bar, kept low so it doesn't hide the bartender
      for (let i = 0; i < 18; i++) k.S.cyl(g, 0.07, 0.08, 0.36, BOTTLES[i % BOTTLES.length], -10.4 + i * 0.54, 0.9, 9.78, 6, { edges: false });
      k.sign(g, 'COCKTAIL BAR', 2.6, 0.45, -5.8, 2.5, 9.9, { bg: '#7c2d12', fg: '#fde68a' });
      // the wine station at the open end, where waiters pick up wine for the tables
      k.S.box(g, 0.7, 0.5, 0.6, 0x3b2a1a, -1.3, 1.25, BAR_Z);
      for (let i = 0; i < 6; i++) k.S.cyl(g, 0.06, 0.06, 0.3, 0x14532d, -1.55 + (i % 3) * 0.25, 1.3 + Math.floor(i / 3) * 0.25, BAR_Z + 0.32, 6, { edges: false }).rotation.x = Math.PI / 2;
      k.sign(g, 'VINO', 0.9, 0.32, -1.3, 1.9, BAR_Z, { bg: '#9f1239', fg: '#fffdf7' });
      wineHit ||= addHit(room, 1.3, 2.4, 1.6, -0.6, 1.2, 8.3, { type: 'wine' });
      for (const s of stools) {
        if (s.i >= nStools()) continue;
        k.S.cyl(g, 0.06, 0.06, 0.78, C.ink, s.x, 0, s.z, 6, { edges: false });
        k.S.cyl(g, 0.3, 0.3, 0.1, 0xb91c1c, s.x, 0.78, STOOL_Z, 12);
        s.hit ||= addHit(room, 1.0, 2.2, 2.3, s.x, 1.1, (STOOL_Z + BAR_Z) / 2, { type: 'bar', s });
      }
    }
    build();
    // Bar trade picks up in the evening: an aperitivo crowd after work.
    function interval() {
      const x = Math.min(1, clock / DAY_LEN);
      const perSec = (nStools() / 40) * (0.35 + 1.1 * bump(x, 0.8, 0.16)) * (0.55 + 0.2 * R.stars) * cityBoost() * (1 + 0.1 * R.up.cocktails) * (T.demand?.(R) || 1);
      return THREE.MathUtils.clamp(1 / perSec, 4, 45) * (0.75 + Math.random() * 0.5);
    }
    function spawn() {
      const free = stools.filter(s => s.i < nStools() && !s.guest);
      if (!free.length) return;
      const s = free[Math.floor(Math.random() * free.length)];
      let type = pickType();
      if (GUESTS[type].sizes[0] > 2) type = 'regular';
      const mesh = guestMesh(type, 0);
      mesh.position.copy(EXIT);
      scene.add(mesh);
      const bg = { s, type, mesh, state: 'walk', path: inPath(s), patience: 1, t: 0, rounds: 0, by: null, glass: null, tag: label('', 'gb') };
      scene.add(bg.tag);
      s.guest = bg;
      guests.push(bg);
    }
    function serveDrink(bg) {
      bg.rounds++;
      const p = Math.round(price() * (R.staff.salsa ? 1.05 : 1) * (1 + R.up.decor * DECOR_PCT / 100));
      S.cash += p; stats.bar += p; stats.drinks++;
      if (!here) game.income?.(p, T.title);
      popup(V(bg.s.x, bg.s.z), `+${money(p)}`, 'good');
      if (bg.glass) g.remove(bg.glass);
      bg.glass = new THREE.Group();
      k.S.cyl(bg.glass, 0.03, 0.03, 0.22, C.glass, 0, 0, 0, 6, { edges: false });
      k.S.cone(bg.glass, 0.17, 0.2, [0xf472b6, 0xf59e0b, 0x84cc16, 0xef4444][bg.rounds % 4], 0, 0.22, 0, 10).rotation.x = Math.PI;
      bg.glass.position.set(bg.s.glassX ?? bg.s.x, 1.2, bg.s.glassZ);
      g.add(bg.glass);
      bg.state = 'sip'; bg.t = 9 + Math.random() * 5;
    }
    const actMix = bg => ({ claim: bg, at: bg.s.work.clone(), dur: R.staff.bartender ? 1.6 : 2.2, ok: () => bg.state === 'wait', run: () => serveDrink(bg) });
    const waiting = () => guests.filter(bg => bg.state === 'wait' && !bg.by).sort((a, b) => a.patience - b.patience);
    const mix = a => { const bg = waiting()[0]; return bg ? enqueue(a, actMix(bg)) : false; };
    function leaveBar(bg, mad) {
      bg.state = 'leave'; bg.mad = mad;
      bg.path = [...outPath(bg.s), EXIT.clone()];
      bg.mesh.userData.body.position.y = 0;
      if (mad) {
        stats.lost++;
        rate(-0.01);
        popup(V(bg.s.x, bg.s.z), 'No drink?  -★', 'bad');
      } else if (bg.rounds) {
        const tip = Math.round(price() * 0.2 * bg.rounds * (0.5 + bg.patience));
        S.cash += tip; stats.bar += tip;
      }
    }
    function drop(bg) {
      scene.remove(bg.mesh); scene.remove(bg.tag);
      if (bg.glass) g.remove(bg.glass);
      if (bg.s.guest === bg) bg.s.guest = null;
      guests.splice(guests.indexOf(bg), 1);
    }
    function tag(bg) {
      const el = bg.tag.element;
      bg.tag.position.set(bg.mesh.position.x, 2.85, bg.mesh.position.z);
      let html = '';
      if (bg.state === 'leave') html = bg.mad ? '<div class="bub">Hmph!</div>' : '';
      else if (bg.state === 'wait') {
        const col = bg.patience > 0.6 ? '#22c55e' : bg.patience > 0.3 ? '#f59e0b' : '#f43f5e';
        html = `<div class="pat"><i style="width:${Math.max(0, bg.patience) * 100}%;background:${col}"></i></div><div class="bub">${COCKTAIL}</div>`;
      } else if (bg.state === 'sip') html = '<div class="bub">Salute!</div>';
      const cls = 'gb' + (bg.state === 'leave' ? (bg.mad ? ' mad' : ' gone') : bg.state === 'wait' ? ' ready' : '');
      if (el.className !== cls) el.className = cls;
      if (el.innerHTML !== html) el.innerHTML = html;
    }
    function update(dt) {
      if (open) {
        arriveT -= dt;
        if (arriveT <= 0 && crewReady() && (workers.bartender.length || workers.manager.length)) { spawn(); arriveT = interval(); }
      }
      const pm = (R.staff.mariachi ? 0.7 : 1) * (T.patience?.(R) || 1); // lower = guests wait longer
      for (const bg of [...guests]) {
        if (bg.state === 'walk' || bg.state === 'leave') {
          const at = step(bg.mesh, bg.path[0], 2.8 * dt);
          bob(bg.mesh, !at, clockT);
          if (at) bg.path.shift();
          if (!bg.path.length) {
            if (bg.state === 'leave') { drop(bg); continue; }
            bg.state = 'wait'; bg.mesh.rotation.y = bg.s.rot; bg.mesh.userData.body.position.y = 0.12;
          }
        } else if (bg.state === 'wait') {
          bg.patience -= 0.02 * pm * GUESTS[bg.type].drain * dt;
          if (bg.patience <= 0) leaveBar(bg, true);
        } else if (bg.state === 'sip') {
          bg.t -= dt;
          bg.mesh.userData.body.rotation.x = Math.sin(clockT * 2 + bg.s.i) * 0.04;
          if (bg.t <= 0) {
            if (open && bg.rounds < 3 && Math.random() < 0.45 + 0.05 * R.up.cocktails) { bg.state = 'wait'; bg.patience = Math.min(1, bg.patience + 0.3); }
            else leaveBar(bg, false);
          }
        }
        tag(bg);
      }
      for (const b of workers.bartender) if (!busy(b)) mix(b);
    }
    function closeUp() {
      for (const bg of [...guests]) { bg.state = 'gone'; drop(bg); }
      arriveT = 5;
    }
    // closing time: nobody new sits down; anyone still waiting gets their drink, sippers finish theirs, then they all walk out
    function lastCall() {
      for (const bg of guests) if (bg.state === 'walk' && bg.path.length > 1) { bg.state = 'leave'; bg.path = [EXIT.clone()]; }
    }
    return { build, update, mix, closeUp, lastCall, idle: () => guests.length === 0 };
  })() : null;

  // ---------- clicks ----------
  // The staff run the room on their own; the only thing to click in here is a door to the next venue.
  function click(hit) {
    const act = hit?.userData.act;
    if (act?.type === 'door') game.goVenue?.(T.sideDoor.go);
  }

  // ---------- hover ring ----------
  const ringGeo = new THREE.RingGeometry(0.85, 1.05, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }));
  ring.visible = false;
  scene.add(ring);
  const selRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x0f9d8a }));
  selRing.visible = false;
  scene.add(selRing);
  function hover(hit) {
    const act = hit?.userData.act?.type === 'door' ? hit.userData.act : null;
    ring.visible = !!act;
    if (!act) return;
    let p, s = 1;
    if (act.type === 'table') { p = V(act.t.x, act.t.z); s = isLong(act.t) ? (LONG8 ? 3.2 : 2.6) : act.t.kind === 'booth' ? 2.0 : 2.1; }
    if (act.type === 'station') { p = V(act.s.x, STAND_Z + 0.2); s = 1.4; }
    if (act.type === 'plate') { p = act.sl.shelf ? act.sl.pick.clone() : V(act.sl.x, PICK_Z - 0.4); s = 0.6; }
    if (act.type === 'sink') { p = V(DISH_X, PICK_Z - 0.4); s = 0.9; }
    if (act.type === 'machine') { p = LOADER; s = 0.9; }
    if (act.type === 'bar') { p = V(act.s.x, act.s.z); s = 0.7; }
    if (act.type === 'wine') { p = WINE_PICK; s = 0.7; }
    if (act.type === 'door') { p = V(X0 + 1.0, (T.sideDoor.z[0] + T.sideDoor.z[1]) / 2); s = 1.2; }
    if (act.type === 'group') { p = act.g.anchor.clone(); s = act.g.size > 1 ? 1.1 : 0.8; }
    ring.position.set(p.x, 0.03, p.z);
    ring.scale.setScalar(s);
  }

  // ---------- floating text and toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null) return;
    const o = label(text, `pop ${cls}`);
    o.position.set(pos.x, 2.6, pos.z);
    scene.add(o);
    pops.push({ o, t: 1.3 });
  }
  const toastEl = document.getElementById('rtoast');
  let toastT = 0;
  function toast(msg) { if (!here) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.4; }

  // ---------- the day ----------
  let here = false; // is the player inside this restaurant?
  let closeT = 0, swept = false;
  let ffOn = false;
  let clock = 0, open = false, running = false, spawnT = 2, clockT = 0, uiT = 0;
  let stats, lastDay = '';

  // How busy the town is right now: quiet morning, lunch rush, afternoon lull, dinner rush.
  const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  function demand() {
    const x = Math.min(1, clock / DAY_LEN);
    return 0.45 + 0.6 * bump(x, 0.2, 0.09) + 0.75 * bump(x, 0.75, 0.12);
  }
  const demandName = () => {
    const d = demand();
    return d > 0.95 ? (clock / DAY_LEN < 0.5 ? 'Lunch rush' : 'Dinner rush') : d > 0.7 ? 'Getting busy' : 'Quiet';
  };
  // Guests arrive about as fast as you can serve them: more seats and staff mean more guests,
  // reputation brings more people in, and the time of day sets the demand.
  // ---------- the waiting lounge ----------
  // parties waiting for a table sit on the lounge sofas (patience drains half as fast); the rest line up at the rope
  const LOUNGE = (T.lounge || []).map(([x, z]) => V(x, z));
  function spotOf(g, qi) {
    if (!LOUNGE.length) return queueSpot(qi);
    if (g.lounge == null && queue.find(q => q.lounge == null) === g) {
      const used = new Set(queue.map(q => q.lounge));
      const f = LOUNGE.findIndex((_, i) => !used.has(i));
      if (f >= 0) g.lounge = f;
    }
    if (g.lounge != null) return LOUNGE[g.lounge];
    return queueSpot(Math.max(0, queue.filter(q => q.lounge == null).indexOf(g)));
  }

  // ---------- VIPs, paparazzi and the security guard ----------
  // Celebrities sit only in the VIP booths and tip three times as much. Without a security guard at the rope
  // they lose patience twice as fast, and the photographers who follow them in bother everyone nearby.
  const VIP_ON = vips.length > 0;
  const vipMul = g => (g.type === 'vip' && !R.staff.security ? 2 : 1);
  const paps = [];
  let guard = null;
  const POST = T.guardPost ? V(...T.guardPost) : EXIT.clone();
  function spawnPap(vip) {
    const m = person(0x4b5563, { hair: 0x3b2a1a });
    k.S.box(m.userData.body, 0.3, 0.24, 0.22, C.ink, 0, 1.2, 0.3);
    const fl = k.ball(m.userData.body, 0.09, 0xffffff, 0, 1.32, 0.45, { edges: false, emissive: 0xffffff }); fl.visible = false;
    m.userData.flash = fl;
    m.position.copy(EXIT); scene.add(m);
    paps.push({ vip, size: 1, people: [m], anchor: EXIT.clone(), state: 'in', t: 0, life: 0, off: (Math.random() - 0.5) * 2.4, by: null });
  }
  function papSpot(pp) {
    const g = pp.vip, t = g.table;
    if (t && groups.includes(g)) return V(t.x + 3.7, t.z + pp.off); // outside the rope, lenses up
    return V(g.anchor.x - 1.4, g.anchor.z + pp.off * 0.5);
  }
  function vipUpdate(dt) {
    if (R.staff.security && !guard) {
      const m = person(0x0d0d0d, { tie: true, hair: C.ink });
      k.S.box(m.userData.body, 0.46, 0.09, 0.06, 0x111111, 0, 1.98, 0.3, { edges: false });
      m.position.copy(POST); scene.add(m);
      guard = { size: 1, people: [m], anchor: POST.clone(), target: null };
      const tag = label('Security', 'ytag'); tag.position.set(0, 2.75, 0); m.add(tag);
    }
    for (const pp of [...paps]) {
      pp.life += dt;
      const m = pp.people[0];
      if (pp.state === 'out') { if (moveGroup(pp, EXIT, dt)) { scene.remove(m); paps.splice(paps.indexOf(pp), 1); } m.userData.flash.visible = false; continue; }
      if (!groups.includes(pp.vip) || pp.vip.state === 'leave' || pp.life > 70) { pp.state = 'out'; continue; }
      const there = moveGroup(pp, papSpot(pp), dt);
      if (!there) { m.userData.flash.visible = false; continue; }
      if (pp.vip.table) m.rotation.y = -Math.PI / 2;
      m.userData.flash.visible = Math.sin(clockT * 9 + pp.off * 5) > 0.92;
      // unguarded: the flashes and shouting wear down every diner nearby
      if (!R.staff.security && pp.vip.table) {
        pp.t += dt;
        if (pp.t >= 1) {
          pp.t = 0; stats.papT = (stats.papT || 0) + 1;
          for (const g of groups) if (g.table && g.type !== 'vip' && Math.hypot(g.table.x - m.position.x, g.table.z - m.position.z) < 8) drain(g, 0.012);
          rate(-0.003);
          if (Math.random() < 0.08) popup(m.position, 'Paparazzi bothering diners', 'bad');
        }
      }
    }
    if (!guard) return;
    // the guard walks over to a photographer, shows them out, then goes back to the rope
    if (!guard.target || !paps.includes(guard.target) || guard.target.state === 'out') guard.target = paps.find(pp => pp.state !== 'out' && pp.life > 2) || null;
    if (guard.target) {
      const tp = guard.target.anchor;
      moveGroup(guard, V(tp.x + 0.7, tp.z), dt);
      if (Math.hypot(guard.anchor.x - tp.x, guard.anchor.z - tp.z) < 1.0) {
        guard.target.state = 'out'; stats.paps = (stats.paps || 0) + 1;
        popup(tp, 'Security showed the paparazzi out', 'good');
        guard.target = null;
      }
    } else if (moveGroup(guard, POST, dt)) guard.people[0].rotation.y = Math.PI / 2;
  }

  function nextArrival() {
    const st = R.staff;
    const speed = 1 + 0.35 * st.server + 0.2 * st.cook + 0.12 * st.host + 0.1 * st.prep + 0.15 * st.busboy + 0.08 * R.up.machine + 0.3 * st.manager;
    const groupsPerSec = ((R.tables + 1.6 * R.booths + 2.4 * R.longs) * speed) / 36 * (T.demand?.(R) || 1) * (game.hotel?.()?.diners?.() || 1) * (game.garage?.()?.diners?.() || 1) * (game.bus?.()?.diners?.() || 1) * (game.theater?.()?.diners?.() || 1); // decorations, theme add-ons, the hotel concierge
    const repFactor = 0.55 + 0.2 * R.stars;
    // a visible line puts people off; from 6 groups waiting, each extra group makes new arrivals rarer still
    const q = queue.filter(g => g.state === 'queue').length;
    const waitingTooLong = q >= 6 ? 1.8 * Math.pow(1.4, q - 5) : q >= 2 ? 1.8 : 1;
    const interval = waitingTooLong / (groupsPerSec * repFactor * demand() * cityBoost());
    return THREE.MathUtils.clamp(interval, 3, q >= 6 ? 240 : 40) * (0.75 + Math.random() * 0.5);
  }
  // City Hall projects: advertising brings more guests, a festival even more (and better tips).
  const cityBoost = () => (S.city.adDays > 0 ? 1.25 : 1) * (S.city.festival > 0 ? 1.5 : 1);
  const resetStats = () => { stats = { bar: 0, drinks: 0, meals: 0, guests: 0, revenue: 0, tips: 0, lost: 0, spent: 0, addons: 0, washed: 0, fresh: 0, critic: 0, rep0: S.rep, stars0: R.stars }; };
  resetStats();
  const card = document.getElementById('daycard');
  // the day-end card can be closed with its X: the city waits in the morning until you press Start day
  let waitingGo = null;
  function showCard(html, btn, onGo, closable = false) {
    card.innerHTML = `<div class="dc">${closable ? '<button class="dcx" id="dcx" title="Close: start the day later with Start day">&times;</button>' : ''}${html}<div class="dcfoot"><button class="cta" id="dcgo">${btn}</button></div></div>`;
    card.hidden = false;
    running = false; waitingGo = null;
    card.querySelector('#dcgo').onclick = () => { card.hidden = true; onGo(); };
    if (closable) card.querySelector('#dcx').onclick = () => { card.hidden = true; waitingGo = onGo; game.refresh(); };
  }
  function startDay() {
    game.dayStarted?.();
    resetStats();
    game.farm?.()?.takeDayStats();
    game.animalfarm?.()?.takeDayStats();
    clock = 0; ffOn = false; open = true; running = true; spawnT = 1.5; lastCallOn = false; lastSeatOn = false; closeT = 0; swept = false; trickleT = 0;
    game.refresh();
  }
  // tables are cleared overnight (endDay / nightly): the day no longer waits for the bussers
  const tablesCleared = () => seats.every(t => !t.cash && !t.dirty) && actors.every(a => !a.dirty);
  const starRow = (label, now, was) => now == null ? '' : `<div><span>${label}</span><b class="${now < was - 0.005 ? 'neg' : ''}">${now.toFixed(1)}&#9733; (${now >= was ? '+' : ''}${(now - was).toFixed(1)})</b></div>`;
  function endDay() {
    game.dayClosing?.(); // the money screen keeps the night's bills out of today's running totals
    open = false;
    seats.forEach(t => { if (t.cash) collect(t); if (t.dirty) clearPlates(t); }); // the night crew tidies up
    rack.count = 0; rack.incoming = 0; drawRack();
    machine.load = 0; machine.t = 0;
    for (const a of actors) { a.dirty = 0; if (a.stack) { a.mesh.remove(a.stack); a.stack = null; } }
    const farmWages = game.farm?.()?.wages() || 0;
    const afWages = game.animalfarm?.()?.wages() || 0;
    const hotelWages = game.hotel?.()?.wages() || 0;
    const trattWages = game.trattoria?.()?.wages() || 0;
    const luxWages = game.luxury?.()?.wages() || 0;
    const busWages = game.bus?.()?.wages() || 0;
    const garageWages = game.garage?.()?.wages() || 0;
    const aqWages = game.aquarium?.()?.wages() || 0;
    const thWages = game.theater?.()?.wages() || 0;
    const gsWages = game.giftshop?.()?.wages() || 0;
    const extras = (game.extras?.() || []).map(([id, v]) => ({ id, v, w: v.wages() || 0 })); // newer venues: one generic hook
    const wages = Math.round((STAFF.reduce((a, s) => a + s.wage * R.staff[s.id], 0) + farmWages + afWages + hotelWages + trattWages + luxWages + busWages + garageWages + aqWages + thWages + gsWages + extras.reduce((a, e) => a + e.w, 0)) * (S.city.taxBreak ? 0.85 : 1) * (game.university?.()?.perk?.('math') ? 0.95 : 1));
    const hs = game.hotel?.()?.nightly(); // bills tonight's rooms
    const ts = game.trattoria?.()?.nightly(); // the hotel restaurant's day
    const ls = game.luxury?.()?.nightly(); // the Steakhouse's day
    const bs = game.bus?.()?.nightly(); // the bus station's tickets
    const gs = game.garage?.()?.nightly(); // parking fees
    const as = game.aquarium?.()?.nightly(); // tickets, souvenirs and shows
    const ths = game.theater?.()?.nightly(); // movie tickets, snacks and premieres
    const gss = game.giftshop?.()?.nightly(); // souvenirs, in the shop and at the kiosks
    for (const e of extras) e.n = e.v.nightly();
    if (S.city.adDays > 0) S.city.adDays--;
    if (S.city.festival > 0) S.city.festival--;
    S.cash -= wages;
    const bill = R.credit;
    S.cash -= bill;
    R.credit = 0;
    const fs = game.farm?.()?.takeDayStats();
    const afs = game.animalfarm?.()?.takeDayStats();
    // every venue's day on its own line: what it took in, what it spent, its wages, and what it left you
    const tax = (S.city.taxBreak ? 0.85 : 1) * (game.university?.()?.perk?.('math') ? 0.95 : 1), W = n => Math.round(n * tax);
    const ownWages = STAFF.reduce((a, s) => a + s.wage * R.staff[s.id], 0);
    const L = [];
    const add = (id, name, rev, cost, wage, stars, starsWas, lines, flag = '') => L.push({ id, name, rev: Math.round(rev), cost: Math.round(cost), wages: W(wage), net: Math.round(rev - cost - W(wage)), stars, starsWas, lines: lines.filter(Boolean), flag });
    const n1 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    add('restaurant', T.title, stats.revenue + stats.tips, stats.spent + bill, ownWages, R.stars, stats.stars0, [
      `${n1(stats.meals, 'meal')} served &middot; food ${money(stats.revenue - stats.addons)}${stats.addons ? `, extras ${money(stats.addons)}` : ''}, tips ${money(stats.tips)}`,
      `Ingredients ${money(stats.spent)}${bill ? ` + supplier credit ${money(bill)}` : ''}`,
      stats.fresh && `${stats.fresh} dishes made with farm produce`,
      stats.lost && `<span class="neg">${n1(stats.lost, 'party')} left upset</span>`,
      stats.critic && `Food critic: ${stats.critic > 0 ? '+' : ''}${stats.critic.toFixed(1)}&#9733;`,
    ], stats.lost > 3 ? 'Guests are walking out: more staff or tables?' : '');
    if (fs) add('farm', 'Farm', fs.sold + (fs.hayride || 0), fs.spent, farmWages, fs.stars, fs.starsWas, [
      `${fs.harvested} harvested, ${fs.hauled} trucked to the Cantina (saves on ingredients)${fs.toWh ? `, ${fs.toWh} to the Food Warehouse` : ''}`,
      fs.riders && `Hayride: ${fs.riders} riders paid ${money(fs.hayride)}`,
      `Market ${money(fs.sold)} &middot; seeds ${money(fs.spent)}`,
      fs.spoiled && `<span class="neg">${fs.spoiled} crops spoiled</span>`,
    ], fs.spoiled ? 'Crops are spoiling in the field' : '');
    if (afs) add('animalfarm', 'Animal Farm', afs.sold + (afs.petting || 0), afs.spent, afWages, afs.stars, afs.starsWas, [
      afs.petters && `Petting zoo: ${afs.petters} visitors paid ${money(afs.petting)}`,
      afs.meat && `Butcher sent ${afs.meat} cuts of meat to the Food Warehouse`,
      `${afs.collected} collected &middot; sold ${money(afs.sold)}${afs.prodText ? ` (${afs.prodText})` : ''}`,
      (afs.spent || afs.corn) && `Feed ${money(afs.spent)}${afs.corn ? ` &middot; ${afs.corn} crates of corn and wheat from the Farm` : ''}`,
      afs.sick && `${n1(afs.sick, 'animal')} fell sick${afs.treated ? `, ${afs.treated} treated by the vet` : ''}`,
      afs.wasted && `<span class="neg">${afs.wasted} products went to waste in full pens</span>`,
    ], afs.wasted > 5 ? 'Pens are full: hire another collector' : '');
    if (hs) add('hotel', 'Hotel', hs.bill + hs.tips + (hs.tours || 0) + (hs.rs || 0) + (hs.sky || 0), 0, hotelWages, hs.stars, hs.starsWas, [
      `${hs.checkins} checked in, ${hs.checkouts} out &middot; ${n1(hs.nights, 'night')} billed ${money(hs.bill)}`,
      `Tips ${money(hs.tips)}${hs.tours ? ` &middot; tours ${money(hs.tours)}` : ''}${hs.rsN ? ` &middot; room service ${money(hs.rs)}` : ''}${hs.sky ? ` &middot; Skyview ${money(hs.sky)}` : ''}`,
      (hs.toAquarium || hs.toTheater) && `Concierge sent ${hs.toAquarium || 0} parties to the Aquarium, ${hs.toTheater || 0} to the Theater`,
      hs.lost && `<span class="neg">${hs.lost} left upset</span>`,
    ], hs.lost > 2 ? 'Guests are leaving the Hotel upset' : '');
    if (ts) add('trattoria', 'Trattoria', ts.revenue + ts.tips + ts.bar, ts.spent + ts.bill, trattWages, ts.stars, ts.starsWas, [
      `${n1(ts.meals, 'meal')} ${money(ts.revenue)} &middot; tips ${money(ts.tips)} &middot; bar ${n1(ts.drinks, 'drink')} ${money(ts.bar)}`,
      `Ingredients ${money(ts.spent + ts.bill)}`,
      ts.lost && `<span class="neg">${ts.lost} left upset</span>`,
    ]);
    if (ls) add('luxury', 'Steakhouse', ls.revenue + ls.tips + ls.bar, ls.spent + ls.bill, luxWages, ls.stars, ls.starsWas, [
      `${n1(ls.meals, 'meal')} ${money(ls.revenue)} &middot; tips ${money(ls.tips)} &middot; bar ${n1(ls.drinks, 'drink')} ${money(ls.bar)}`,
      `Prime beef and produce ${money(ls.spent + ls.bill)}${ls.supplied ? ` &middot; ${ls.supplied} prime cuts from the Animal Farm at $4` : ''}`,
      (ls.vips || ls.vipLost) && `VIPs: ${ls.vips || 0} served, tips ${money(ls.vipTips || 0)}${ls.vipLost ? ` &middot; <span class="neg">${ls.vipLost} walked out</span>` : ''}${ls.paps ? ` &middot; security showed ${ls.paps} paparazzi out` : ''}`,
      ls.papT && `<span class="neg">Paparazzi bothered diners for ${ls.papT} s: hire a security guard</span>`,
      ls.lounge && `Lounge drinks ${money(ls.lounge)}`,
      ls.lost && `<span class="neg">${ls.lost} left upset</span>`,
    ], ls.lost > 4 ? 'Guests are leaving the Steakhouse upset' : '');
    if (bs) add('busstation', 'Bus Station', bs.tickets + bs.tips, 0, busWages, bs.stars, bs.starsWas, [
      `${bs.sold} tickets &middot; ${bs.riders} riders${bs.toHotel ? ` &middot; ${bs.toHotel} to the Hotel` : ''}`,
      (bs.toAquarium || bs.express) && `Sent ${bs.toAquarium || 0} riders to the Aquarium${bs.express ? ` (${bs.express} on express buses)` : ''}`,
      bs.refunds && `<span class="neg">${n1(bs.refunds, 'refund')}: no room on a coach</span>`,
      bs.lost && `${bs.lost} gave up waiting`,
    ]);
    if (gs) add('parking', 'Parking Garage', gs.fees + gs.fines + gs.tips, 0, garageWages, gs.stars, gs.starsWas, [
      `${n1(gs.cars, 'car')} parked${gs.turned ? ` &middot; ${gs.turned} drove on (full)` : ''}${gs.priceLost >= 1 ? ` &middot; ~${Math.round(gs.priceLost)} put off by the fee` : ''}`,
      gs.shuttled && `Shuttle carried ${gs.shuttled} drivers to your attractions`,
    ]);
    if (as) add('aquarium', 'Aquarium', as.tickets + as.merch + as.showMoney + (as.cafe || 0), as.spent, aqWages, as.stars, as.starsWas, [
      `${n1(as.visitors, 'visitor')} &middot; tickets ${money(as.tickets)}${as.merch ? ` &middot; souvenirs ${money(as.merch)}` : ''}`,
      (as.cafe || as.shows) && `${as.cafe ? `Reef café ${as.cafeN} orders ${money(as.cafe)}` : ''}${as.cafe && as.shows ? ' &middot; ' : ''}${as.shows ? `${n1(as.shows, 'show')} ${money(as.showMoney)}` : ''}`,
      (as.fromHotel || as.fromBus) && `Sent here: ${as.fromHotel || 0} from the Hotel, ${as.fromBus || 0} by bus and shuttle`,
      as.spent && `Fish and feed ${money(as.spent)}${as.farmFeed ? ` &middot; ${as.farmFeed} buckets from the Animal Farm's mill at $12` : ''}`,
      (() => { const w = game.aquarium?.()?.wageParts?.(); return w && (w.hallN || w.wingN) && `Wages ${money(w.hall + w.wing)}: ${w.hallN} hall staff ${money(w.hall)}${w.wingN ? ` &middot; ${w.wingN} exhibit staff in ${w.tanks} ${w.tanks === 1 ? 'exhibit' : 'exhibits'} ${money(w.wing)}` : ''}`; })(),
      as.lost && `<span class="neg">${as.lost} gave up in line</span>`,
      as.died?.length && `<span class="neg">Lost: ${as.died.join(', ')}</span>`,
    ], as.lost > 5 ? 'Long ticket line: hire a clerk' : '');
    if (ths) add('theater', 'Movie Theater', ths.tickets + ths.snacks + ths.fines, ths.spent || 0, thWages, ths.stars, ths.starsWas, [
      `${n1(ths.people, 'moviegoer')} &middot; tickets ${money(ths.tickets)}${ths.snacks ? ` &middot; snacks ${money(ths.snacks)}` : ''}`,
      ths.premiere && `Premiere: ${ths.premiere.film}, ${ths.premiere.guests} guests, ${ths.premiere.score.toFixed(1)}&#9733;`,
      ths.upset && `<span class="neg">${ths.upset} left upset</span>`,
    ]);
    if (gss) add('giftshop', 'General Store', gss.sales + gss.kiosk, gss.spent, gsWages, gss.stars, gss.starsWas, [
      `${n1(gss.orders, 'shopper')} paid ${money(gss.sales)}${gss.wrap ? ` (gift wrap ${money(gss.wrap)})` : ''}${gss.kiosk ? ` &middot; kiosks ${gss.kioskN} sold ${money(gss.kiosk)}` : ''}`,
      gss.top && `Best sellers: ${gss.top}`,
      gss.spent && `Stock ordered ${money(gss.spent)}`,
      (gss.walk || gss.left) && `<span class="neg">${gss.walk ? `${gss.walk} gave up in line` : ''}${gss.walk && gss.left ? ' &middot; ' : ''}${gss.left ? `${gss.left} left empty-handed (empty shelves)` : ''}</span>`,
    ], gss.walk > 4 ? 'Long checkout lines: another cashier' : gss.left > 4 ? 'Empty shelves: order stock or hire a stocker' : '');
    for (const e of extras) if (e.n) add(e.id, e.v.title, e.n.rev, e.n.cost || 0, e.w, e.n.stars, e.n.starsWas, e.n.lines, e.n.flag || '');
    const net = L.reduce((a, v) => a + v.net, 0);
    S.city.lastDay = { day: S.day, v: L.map(({ id, name, rev, cost, wages, net, lines }) => ({ id, name, rev, cost, wages, net, lines })) }; // yesterday, for the money screen
    // a week of history per venue, for City Hall's Venues tab
    S.city.hist = [...(S.city.hist || []), { day: S.day, v: Object.fromEntries(L.map(v => [v.id, { rev: v.rev, cost: v.cost + v.wages, net: v.net, stars: +(v.stars || 0).toFixed(2) }])) }].slice(-7);
    // overnight the city's reputation is pulled toward the average rating of every open venue,
    // and the city expects a little more every day: a 5.0 needs every venue near 5 stars
    const vstars = [R.stars, S.trattoria?.open && S.trattoria.stars, S.luxury?.open && S.luxury.stars, game.farm?.() && S.farm?.stars, game.animalfarm?.() && S.animalfarm?.stars, game.hotel?.() && S.hotel?.stars,
      game.bus?.() && S.bus?.stars, game.garage?.() && S.garage?.stars, game.aquarium?.() && S.aquarium?.stars, game.theater?.() && S.theater?.stars, game.giftshop?.() && S.giftshop?.stars, ...extras.map(e => S[e.id]?.open && S[e.id].stars)].filter(x => typeof x === 'number');
    const avgStars = vstars.reduce((a, b) => a + b, 0) / vstars.length;
    if (T.ownsDay) S.rep = Math.max(0, Math.min(5, S.rep * 0.6 + avgStars * 0.4 - 0.04));
    const dRep = S.rep - stats.rep0;
    const day = S.day;
    S.day++;
    game.save();
    setTimeout(() => { S.city.vaultLost = 0; }, 0); // shown on tonight's card, then reset
    lastDay = `Day ${day}: ${stats.meals} meals, profit ${money(net)}`;
    S.bestDay = Math.max(S.bestDay || 0, Math.round(net)); // a permit goal counts the best day
    game.refresh();
    // each venue gets two bars on one scale: what came in (green) and where it went (red: wages, then supplies)
    const top = Math.max(1, ...L.map(v => Math.max(v.rev, v.cost + v.wages)));
    const pct = x => Math.round(Math.max(0, x) / top * 100);
    const vrow = v => `<details class="vrec"><summary><span class="vn">${v.name}</span><span class="vbars"><span class="vbar"><i style="width:${pct(v.rev)}%"></i></span><span class="vbar out"><i class="w" style="width:${pct(v.wages)}%"></i><i class="c" style="width:${pct(v.cost)}%"></i></span></span><span class="vio"><small>+${money(v.rev)} &minus;${money(v.cost + v.wages)}</small><b class="${v.net < 0 ? 'neg' : ''}">${money(v.net)}</b></span></summary>
        <div class="vdet"><div class="vsum"><span>In ${money(v.rev)}</span><span>Costs ${money(v.cost)}</span><span>Wages ${money(v.wages)}</span>${typeof v.stars === 'number' && typeof v.starsWas === 'number' ? `<span class="${v.stars < v.starsWas - 0.005 ? 'neg' : ''}">${v.stars.toFixed(1)}&#9733; (${v.stars >= v.starsWas ? '+' : ''}${(v.stars - v.starsWas).toFixed(1)})</span>` : ''}</div>
        ${v.lines.map(x => `<div class="vl">${x}</div>`).join('')}${v.flag ? `<div class="vflag">&#9888; ${v.flag}</div>` : ''}</div></details>`;
    const best = [...L].sort((a, b) => b.net - a.net)[0], worst = [...L].sort((a, b) => a.net - b.net)[0];
    showCard(`
      <div class="dck">Day ${day} is done across the city</div>
      <h2 class="${net < 0 ? 'neg' : ''}">Profit ${money(net)}</h2>
      <div class="sub" style="font-size:12.5px;color:var(--muted);margin:-4px 0 8px">Each venue's takings minus its own costs and wages. Click a venue for the details.${L.length > 1 ? ` Best: <b>${best.name}</b> ${money(best.net)}${worst.net < 0 ? ` &middot; losing money: <b class="neg">${worst.name}</b>` : ''}` : ''}</div>
      <div class="vtot"><span><i class="k in"></i>Revenue <b>${money(L.reduce((a, v) => a + v.rev, 0))}</b></span><span><i class="k w"></i>Wages <b>${money(L.reduce((a, v) => a + v.wages, 0))}</b></span><span><i class="k c"></i>Supplies <b>${money(L.reduce((a, v) => a + v.cost, 0))}</b></span></div>
      <div class="vrecs">${[...L].sort((a, b) => b.net - a.net).map(vrow).join('')}</div>
      <div class="dcrows">
        ${S.city.vaultLost ? `<div><span>Lost to a full bank vault</span><b class="neg">-${money(S.city.vaultLost)}</b></div>` : ''}
        <div><span>City reputation</span><b class="${dRep < 0 ? 'neg' : ''}">${S.rep.toFixed(2)} (${dRep >= 0 ? '+' : ''}${dRep.toFixed(2)})</b></div>
        <div class="sub" style="font-size:12px;color:var(--muted)">Your venues average ${avgStars.toFixed(1)}&#9733;. The city's reputation drifts toward that every night.</div>
      </div>`, `Open day ${S.day}`, startDay, true);
  }

  // ---------- side panel ----------
  const $ = id => document.getElementById(id);
  const buyCost = () => T.buyCost(R);
  function buy(byManager = false) {
    const cost = buyCost();
    if (S.cash >= cost) { S.cash -= cost; stats.spent += cost; }
    else if (!byManager && R.credit + cost <= CREDIT_LIMIT) { R.credit += cost; toast(`The supplier delivered on credit. You'll pay ${money(R.credit)} at the end of the day.`); }
    else { if (!byManager) toast('Not enough cash, and your supplier credit is used up'); return false; }
    R.stock += 10;
    game.refresh(); game.save(); renderPanel();
    return true;
  }
  const othersHired = () => STAFF.every(s => s.id === 'manager' || s.id === 'salsa' || R.staff[s.id] >= s.cost.length);
  // the opening crew (T.gate): hired first, in any order; nothing else can be bought until they are
  const gateDone = id => R.staff[id] > 0;
  const gateLeft = () => (T.gate || []).filter(id => !gateDone(id));
  function gateStep() { return (T.gate || []).length - gateLeft().length; }
  function gateList() { const g = T.gate || []; return [...g.filter(gateDone), ...gateLeft()]; } // done first, for the tips
  function gateLock(id) {
    const left = gateLeft();
    if (!left.length || left.includes(id)) return '';
    return `Hire the opening crew first`;
  }
  function lockReason(s) {
    const gl = gateLock(s.id); if (gl) return gl;
    if (s.needs && !game.isUnlocked(s.needs)) return 'Needs the Farm';
    if (s.after && !R.staff[s.after]) return 'Hire a cook first';
    if (s.id === 'manager' && !othersHired()) return 'Hire everyone else first';
    return '';
  }
  const rowBtn = (id, price, label = money(price)) => `<button class="hire" data-id="${id}" ${S.cash < price ? 'disabled' : ''}>${label}</button>`;
  // Hiring also happens from City Hall's job board; returns a message, or '' if it didn't happen.
  function hire(id) {
    const s = STAFF.find(x => x.id === id);
    const price = s.cost[R.staff[s.id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; R.staff[s.id]++;
    spawnStaff(s.id);
    game.refresh(); game.save(); renderPanel();
    return s.id === 'manager' ? 'Manager hired: they fill in on every job' : `${s.name} hired for the ${T.title}`;
  }
  const farmOn = () => (T.supply ? !!T.supply.source(game) : T.farm !== false && game.isUnlocked('farm'));
  // a theme's own supply line (the Steakhouse's Farm trucker): it drives to its source, loads up, and carries the crates in.
  // Fresh supplies are cooked first and sell for more. The kitchen books the cost, the source the takings: no cash changes hands.
  let supT = 0, supLoad = 0;
  function supplyRun(dt) {
    const sp = T.supply;
    if (!sp || !R.staff[sp.staff] || !running) return;
    if (supT > 0) {
      const was = supT; supT -= dt;
      if (was > sp.trip / 2 && supT <= sp.trip / 2 && supLoad) { R.fresh += supLoad; stats.supplied = (stats.supplied || 0) + supLoad; delivery(supLoad); supLoad = 0; }
      return;
    }
    if (R.fresh > sp.cap - sp.batch / 2) return;
    const n = sp.source(game)?.[sp.take]?.(Math.min(sp.batch, sp.cap - R.fresh), sp.price) || 0;
    if (!n) return;
    stats.spent += n * sp.price; supLoad = n; supT = sp.trip;
  }
  const meatId = Object.keys(DISHES).find(d => DISHES[d].meat);
  const meatLine = () => (meatId && S.warehouse ? `${farmOn() ? ' · ' : ''}${DISHES[meatId].name} from the Food Warehouse: ${R.meat}${!owns(meatId) ? ' (buy the recipe in the Menu tab to cook it)' : R.meat ? '' : ' (off the menu until a delivery)'}` : '');
  const freshText = () => `${T.supply?.label || 'Fresh from the farm'}: ${R.fresh} (dishes sell for ${Math.round(freshPct() * 100)}% more)${supplyText() ? ` · ${supplyText()}` : ''}`;
  const supplyText = () => { const sp = T.supply; if (!sp || !R.staff[sp.staff]) return ''; const left = sp.source(game)?.[sp.left]?.() || 0;
    return supT > sp.trip / 2 ? `Farm trucker arriving in ${Math.ceil(supT - sp.trip / 2)}s with ${supLoad} ${sp.unit}` : supT > 0 ? `Farm trucker heading back to the ${sp.from}` : left ? `The ${sp.from} has ${left} ${sp.unit} ready` : `Waiting on the ${sp.from}`; };
  const autoOn = () => false; // no automatic reordering: you buy ingredients yourself
  // who covers each job: a staff name, or 'Nobody…' when no one does
  const nobody = what => `Nobody: hire a ${what}`;
  const duties = () => [
    { job: 'Seat guests', by: workers.host.length ? STAFF.find(s => s.id === 'host').name : nobody('host') },
    { job: 'Take orders, serve, collect cash', by: workers.server.length ? STAFF.find(s => s.id === 'server').name + 's' : nobody('server') },
    ...(T.pastryCart ? [{ job: 'Wheel desserts out on the cart', by: workers.pastry.length ? 'Pastry waiter' : 'Waiters (hire a Pastry waiter)' }] : []),
    { job: 'Cook', by: workers.cook.length ? 'Cooks' : nobody('cook') },
    { job: 'Clear tables, wash dishes', by: workers.busboy.length ? (R.up.buscart ? `Busboys (${Math.min(R.up.buscart, workers.busboy.length)} with bus carts)` : 'Busboys') : workers.server.length ? 'Servers (slowly)' : nobody('busboy') },
    ...(T.bar ? [{ job: 'Mix drinks at the bar', by: workers.bartender.length ? 'Bartender' : nobody('bartender') }] : []),
    { job: 'Buy ingredients', by: game.isUnlocked?.('warehouse') && S.warehouse?.staff?.driver ? `Food Warehouse driver${managed() ? ' (Manager if it runs out)' : ''}` : managed() ? 'Manager, when it runs out (or you: +10)' : 'You: use the pantry (+10)' },
    { job: 'Fill in when it gets busy', by: managed() ? 'Manager' : 'Nobody yet (Manager)' },
  ];
  function renderPanel() {
    if (!here) return; // the Cantina and the Trattoria share one side panel
    const farm = farmOn();
    $('rbuy').onclick = () => buy();
    $('rgoalsec').hidden = !T.ownsDay || R.meals >= 100 || game.isUnlocked?.('farm'); // the first goal only, until the Farm is open
    $('rtitle').textContent = T.title;
    $('rwho').innerHTML = duties().map(d => `<div class="who ${d.by.startsWith('Nobody') ? 'none' : 'staff'}"><span>${d.job}</span><b>${d.by}</b></div>`).join('');
    $('rstaff').innerHTML = STAFF.map(s => {
      const lock = lockReason(s);
      const n = R.staff[s.id], max = s.cost.length, price = s.cost[n];
      const count = max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : '';
      const btn = n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>`
        : lock ? `<span class="lockd">${lock}</span>`
        : rowBtn(s.id, price, `${n && max > 1 ? `${ORDINAL[n]} &middot; ` : ''}${money(price)}`);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${count}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ` each, up to ${max}` : ''}</div></div>${btn}</div>`;
    }).join('');
    $('rstaff').querySelectorAll('.hire').forEach(b => b.onclick = () => { const m = hire(b.dataset.id); if (m) toast(m); });

    // dining room
    const rows = [];
    const tCost = TABLE_COST[R.tables], bCost = BOOTH_COST[R.booths];
    rows.push(R.tables >= TABLES.length
      ? `<div class="srow"><div class="grow"><b>${R.tables} tables</b><div class="sub">Every 2-seat table is in</div></div></div>`
      : `<div class="srow"><div class="grow"><b>${R.tables} of ${TABLES.length} tables</b><div class="sub">2 seats each</div></div>${gateLock('table') ? `<span class="lockd">${gateLock('table')}</span>` : rowBtn('table', tCost, `Add &middot; ${money(tCost)}`)}</div>`);
    rows.push(R.booths >= BOOTHS.length
      ? `<div class="srow"><div class="grow"><b>${R.booths} booths</b><div class="sub">Every booth is in</div></div></div>`
      : `<div class="srow"><div class="grow"><b>${R.booths} of ${BOOTHS.length} booths</b><div class="sub">Seat up to 4: brings in families. Plates go out two at a time.</div></div>${gateLock('booth') ? `<span class="lockd">${gateLock('booth')}</span>` : rowBtn('booth', bCost, `Add &middot; ${money(bCost)}`)}</div>`);
    if (LONGS.length) {
      const lCost = LONG_COST[R.longs];
      rows.push(R.longs >= LONGS.length
        ? `<div class="srow"><div class="grow"><b>${R.longs} long tables</b><div class="sub">Every long table is in</div></div></div>`
        : `<div class="srow"><div class="grow"><b>${R.longs} of ${LONGS.length} long tables</b><div class="sub">Seat up to 6: brings in parties of 5 and 6</div></div>${gateLock('long') ? `<span class="lockd">${gateLock('long')}</span>` : rowBtn('long', lCost, `Add &middot; ${money(lCost)}`)}</div>`);
    }
    $('rtables').innerHTML = rows.join('');
    $('rtables').querySelectorAll('.hire').forEach(b => b.onclick = () => {
      const id = b.dataset.id;
      const [cost, list, key] = id === 'long' ? [LONG_COST, longs, 'longs'] : id === 'booth' ? [BOOTH_COST, booths, 'booths'] : [TABLE_COST, tables, 'tables'];
      const price = cost[R[key]];
      if (price == null || S.cash < price || gateLock(id)) return;
      S.cash -= price;
      const t = list[R[key]];
      R[key]++;
      buildSeat(t);
      toast(id === 'long' ? 'New long table added: parties of 5 and 6 can come now' : id === 'booth' ? 'New booth added: parties of 3 and 4 can come now' : 'New table added');
      game.refresh(); game.save(); renderPanel();
    });

    // upgrades
    $('rups').innerHTML = UPGRADES.map(u => {
      const n = R.up[u.id], price = u.cost[n];
      const gl = gateLock(u.id) || (u.needs && !game.isUnlocked(u.needs) ? u.needName : '');
      const btn = price == null ? '<span class="hired">Done</span>' : gl ? `<span class="lockd">${gl}</span>` : rowBtn(u.id, price, money(price));
      return `<div class="srow"><div class="grow"><b>${u.name}</b><div class="sub">${u.sub(n)}${price != null ? ` &middot; next: ${u.next(n)}` : ''}</div></div>${btn}</div>`;
    }).join('');
    $('rups').querySelectorAll('.hire').forEach(b => b.onclick = () => {
      const u = UPGRADES.find(x => x.id === b.dataset.id);
      const price = u.cost[R.up[u.id]];
      if (price == null || S.cash < price || gateLock(u.id) || (u.needs && !game.isUnlocked(u.needs))) return;
      S.cash -= price; R.up[u.id]++;
      if (u.id === 'vip') vips.forEach(buildSeat);
      if (u.id === 'pass') buildPassDecor();
      if (u.id === 'wait') buildWaitDecor();
      if (u.id === 'indwash') R.up.machine = Math.max(1, R.up.machine || 0); // the industrial model replaces the plain dishwasher
      if (u.id === 'machine' || u.id === 'indwash') { buildMachine(); drawRack(); }
      if (u.id === 'decor' || u.decor) buildDecor();
      if (u.id === 'stools') bar?.build();
      toast(`${u.name} upgraded`);
      game.refresh(); game.save(); renderPanel();
    });

    // menu and recipes
    $('rmenu').innerHTML = RECIPE_ORDER.map(id => {
      const r = DISHES[id] || ADDONS[id];
      const has = owns(id);
      const locked = r.needs && !game.isUnlocked(r.needs);
      const gl = !has && gateLock(id);
      const btn = has ? '<span class="hired">On the menu</span>' : locked ? `<span class="cnt">Opens with ${r.needName}</span>` : gl ? `<span class="lockd">${gl}</span>` : rowBtn(id, r.cost, money(r.cost));
      const where = DISHES[id] ? ` &middot; ${STATIONS.find(s => s.id === DISHES[id].station).name}` : '';
      return `<div class="srow"><div class="grow"><b>${r.name}</b> <span class="cnt">$${r.price}</span><div class="sub">${r.blurb}${where}</div></div>${btn}</div>`;
    }).join('');
    $('rmenu').querySelectorAll('.hire').forEach(b => b.onclick = () => {
      const id = b.dataset.id, r = DISHES[id] || ADDONS[id];
      if (owns(id) || S.cash < r.cost || (r.needs && !game.isUnlocked(r.needs)) || gateLock(id)) return;
      S.cash -= r.cost; R.recipes.push(id);
      paintMenu();
      toast(`${r.name} added to the menu`);
      game.refresh(); game.save(); renderPanel();
    });

    // pantry
    const cost = buyCost();
    const onCredit = S.cash < cost;
    $('rbuy').textContent = onCredit ? '+10 on credit' : `+10 for ${money(cost)}`;
    $('rbuy').disabled = onCredit && R.credit + cost > CREDIT_LIMIT;
    $('rfresh').textContent = (farm ? freshText() : '') + meatLine();
    $('rtruck').textContent = R.credit ? `Owed to supplier: ${money(R.credit)} (paid at closing)`
      : T.supplierNote ? T.supplierNote(R) : R.staff.trucker ? 'Trucker delivers from the Farm' : farm ? 'Hire the Trucker for cheaper farm produce' : 'Short on cash? The supplier gives credit.';
    $('rauto').innerHTML = '';
    lastCash = S.cash;
  }
  let lastCash = -1, farmShown = -1;
  function updatePanel() {
    if (!here) return;
    const hour = 11 + Math.min(1, clock / DAY_LEN) * 10;
    const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60 / 15) * 15;
    $('rday').textContent = `Day ${S.day}`;
    $('rstars').innerHTML = `${'&#9733;'.repeat(Math.round(R.stars))}${'&#9734;'.repeat(5 - Math.round(R.stars))} ${T.title} rating ${R.stars.toFixed(1)} &middot; happy guests raise it, walkouts lower it`;
    $('rclock').textContent = `${hh > 12 ? hh - 12 : hh}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'pm' : 'am'}`;
    $('rdaybar').style.width = `${Math.min(100, (clock / DAY_LEN) * 100)}%`;
    $('rdoors').textContent = (open ? `${demandName()} · ${queue.length}${queueSize() < Infinity ? ` of ${queueSize()}` : ''} in line` : groups.length ? 'Closing: finish serving' : clock >= DAY_LEN && !tablesCleared() ? 'Closing: clear the last tables' : 'Closed')
      + (lastDay && managed() ? ` · ${lastDay}` : '');
    const goal = Math.min(R.meals, 100);
    $('rgoal').textContent = `${goal} / 100`;
    $('rgoalbar').style.width = `${goal}%`;
    $('rstock').textContent = R.stock + R.fresh;
    { const ft = (farmOn() ? freshText() : '') + meatLine(); if (farmShown !== ft) { farmShown = ft; $('rfresh').textContent = ft; } }
    $('rstock').classList.toggle('low', R.stock + R.fresh < 5);
    if (Math.abs(lastCash - S.cash) > 0.5) renderPanel();
  }

  // ---------- labels ----------
  function groupTag(g) {
    const el = g.tag.element;
    if (g.state === 'leave') { el.className = 'gb' + (g.mad ? ' mad' : ' gone'); el.innerHTML = g.mad ? '<div class="bub">Hmph!</div>' : ''; return; }
    const pct = Math.max(0, g.patience) * 100;
    const col = g.patience > 0.6 ? '#22c55e' : g.patience > 0.3 ? '#f59e0b' : '#f43f5e';
    // kept to the minimum: what a table is waiting to eat, and a patience bar only once they get restless
    let body = '', cls = 'gb';
    if (g.state === 'waitFood') body = g.orders.map((d, i) => `<span class="${i < g.served ? 'done' : ''}">${ICON[d]}</span>`).join('');
    if (g.state === 'ready') { body = ORDER_ICON; cls += ' ready'; } // ready to order: a notepad over the table
    if (g.wineWant > 0 && ['waitFood', 'eating'].includes(g.state)) body += WINE + (g.wineWant > 1 ? `&times;${g.wineWant}` : '');
    if (g === selected) cls += ' sel';
    const restless = g.patience < 0.6 && g.state !== 'eating' && g.state !== 'toTable';
    const html = `${restless ? `<div class="pat"><i style="width:${pct}%;background:${col}"></i></div>` : ''}${body ? `<div class="bub">${body}</div>` : ''}`;
    if (el.className !== cls) el.className = cls;
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  function stationTag(s) {
    const el = s.tag.element;
    const live = stationLive(s);
    s.tag.visible = live;
    if (!live) return;
    const pend = tickets.filter(tk => DISHES[tk.dish].station === s.id).length;
    let html = `<div class="sn">${s.name}${pend ? `<span class="q">${pend}</span>` : ''}</div>`;
    if (s.ticket) {
      const pct = Math.min(100, (s.t / s.dur) * 100);
      html += `<div class="sc">${ICON[s.ticket.dish]}<div class="bar"><i style="width:${pct}%"></i></div></div>`;
      if (s.done) html = `<div class="sn">${s.name}</div><div class="sc full">Pass is full</div>`;
    }
    el.classList.toggle('want', !s.ticket && pend > 0);
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  }
  function rackTag() {
    const el = rack.tag.element;
    const full = rack.count + rack.incoming >= rackSize();
    rack.tag.visible = rack.count > 0 || full;
    const html = `<div class="sn">Dishes ${rack.count} / ${rackSize()}</div>${full ? '<div class="sc full">Rack is full</div>' : ''}`;
    el.classList.toggle('want', full);
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  }

  // ---------- main update ----------
  function update(dt) {
    clockT += dt;
    gkiosk?.sync();
    for (const f of flags) f.rotation.x = Math.sin(clockT * 3 + f.userData.phase) * 0.3;
    if (decor.mariachi) decor.mariachi.children.forEach((m, i) => { if (m.userData.body) m.userData.body.position.y = Math.abs(Math.sin(clockT * 6 + i)) * 0.08; });
    if (decor.prep) decor.prep.userData.body.rotation.x = Math.sin(clockT * 12) * 0.06;
    if (decor.salsa) decor.salsa.userData.body.rotation.z = Math.sin(clockT * 2) * 0.05;
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t -= dt;
      p.o.position.y += dt * 0.9;
      if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); }
    }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastEl.hidden = true; }
    if (!T.ownsDay) {
      // a restaurant that follows the city day: open and close with the Cantina
      const L = game.restaurant();
      running = L.dayRunning();
      clock = L.clockNow();
      const lo = L.isOpen();
      if (lo && !open) spawnT = 2;
      if (!lo && open) { toast('Closing time: the kitchen is closed, finishing the last tables'); open = lo; closeOut(); }
      open = lo;
    }
    if (!running) return;

    if (open) {
      if (T.ownsDay) clock += dt;
      spawnT -= dt;
      lastCallOn = clock >= DAY_LEN * 0.9;
      lastSeatOn = clock >= DAY_LEN * LAST_SEAT;
      sendHome();
      if (spawnT <= 0 && crewReady() && !lastCall() && !lastSeatOn) { // nobody comes in until the opening crew is hired, or after last call
        spawnGroup();
        spawnT = nextArrival();
      }
      if (T.ownsDay && clock >= DAY_LEN) { open = false; toast('Closing time: the kitchen is closed, finishing the last tables'); closeOut(); }
    }
    bar?.update(dt);
    supplyRun(dt);
    // the manager reorders from the supplier the moment the pantry runs dry (cash only, no credit)
    if (running && managed() && R.stock + R.fresh <= 0) { mgrBuyT -= dt; if (mgrBuyT <= 0) { mgrBuyT = 2; if (buy(true)) stats.mgrBuys = (stats.mgrBuys || 0) + 1; } } else mgrBuyT = 0;
    if (VIP_ON) vipUpdate(dt);
    const pm = (R.staff.mariachi ? 0.7 : 1) * (T.patience?.(R) || 1); // lower = guests wait longer
    const lineDrain = 0.016 * pm * (R.up.wait ? 0.75 : 1);
    for (const g of [...groups]) {
      if (g.homeIn != null && g.state !== 'leave' && g.state !== 'eating' && (g.homeIn -= dt) <= 0) { angry(g, true); continue; }
      const qi = queue.indexOf(g);
      switch (g.state) {
        case 'enter': if (moveGroup(g, spotOf(g, qi), dt)) g.state = 'queue'; break;
        case 'queue': {
          const at = moveGroup(g, spotOf(g, qi), dt), lounging = at && g.lounge != null;
          if (lounging) {
            g.people.forEach(p => { p.userData.body.position.y = -0.32; });
            // the bar sends a round over to the lounge: it goes on their bill
            g.loungeT = (g.loungeT || 0) + dt;
            if (!g.loungeDrink && g.loungeT > 14 && R.staff.bartender && open) { g.loungeDrink = 1; const d = (T.winePrice || 14) * Math.min(2, g.size); g.bonus += d; stats.lounge = (stats.lounge || 0) + d; popup(g.anchor, `Lounge drinks +${money(d)}`, 'good'); }
          }
          drain(g, lineDrain * g.kind.drain * (lounging ? 0.5 : 1) * vipMul(g) * dt);
          break;
        }
        case 'toTable':
          if (moveGroup(g, standAt(g.table), dt)) {
            sitDown(g); g.state = 'menu'; g.timer = 2.5 + Math.random() * 2;
            g.patience = Math.min(1, g.patience + 0.15);
          }
          break;
        case 'menu':
          g.timer -= dt;
          if (g.timer <= 0) {
            g.state = 'ready';
            if (T.courses) {
              // starters first (some share), then everyone's main course
              g.mains = Array.from({ length: g.size }, () => pickDish('main'));
              g.orders = Array.from({ length: g.size }, () => pickDish('starter')).filter((_, j) => j === 0 || Math.random() < 0.7);
              // a third course: dessert (the Steakhouse)
              g.desserts = T.dessert ? Array.from({ length: g.size }, () => pickDish('dessert')).filter((_, j) => j === 0 || Math.random() < 0.75) : null;
            } else g.orders = Array.from({ length: g.size }, pickDish);
            g.wineOrder = T.bar ? Array.from({ length: g.size }).filter(() => Math.random() < 0.45).length : 0;
            g.extras = [];
            for (let j = 0; j < g.size; j++) for (const [id, a] of Object.entries(ADDONS)) if (owns(id) && Math.random() < a.chance) g.extras.push(id);
          }
          break;
        case 'ready': drain(g, 0.026 * pm * g.kind.drain * vipMul(g) * dt); break;
        // the next course is easier to wait for than the first
        case 'waitFood': drain(g, 0.012 * pm * g.kind.drain * vipMul(g) * (g.prev ? 0.5 : 1) * dt); break;
        // after closing: "check, please". Guests eat twice as fast, and the kitchen starts no new course
        case 'eating': g.timer -= dt * (open ? 1 : 3); if (g.timer <= 0) { if (open && !lastCall() && (g.mains || g.desserts?.length)) nextCourse(g); else finishMeal(g); } break;
        case 'leave': if (moveGroup(g, EXIT, dt)) removeGroup(g); break;
      }
      if (!groups.includes(g)) continue;
      const seated = ['menu', 'ready', 'waitFood', 'eating'].includes(g.state);
      const p = seated ? V(g.table.x, g.table.z) : g.anchor;
      g.tag.position.set(p.x, seated ? 2.9 : 2.75, p.z);
      groupTag(g);
    }
    // with the Sous chef, the Steakhouse's pastries are made ahead: an order goes straight onto the pastry shelf, no cook needed
    if (T.instantPastry && shelfStation && R.staff.prep) for (const tk of tickets.filter(tk => DISHES[tk.dish].station === shelfStation.id && fireState(tk) === 0)) {
      const sl = slots.find(x => x.shelf && !x.plate);
      if (!sl || !haveFood()) break; // shelf full: the rest wait for a cook as before
      tickets = tickets.filter(x => x !== tk);
      if (R.fresh > 0) { R.fresh--; tk.fresh = true; stats.fresh++; } else R.stock--;
      const mesh = dishMesh(tk.dish);
      mesh.position.set(sl.x, 1.42, sl.z);
      room.add(mesh);
      sl.plate = { dish: tk.dish, g: tk.g, c: tk.c, fresh: !!tk.fresh, mesh, by: null };
    }
    for (const s of stations) {
      if (s.tag.visible !== stationOn(s)) s.tag.visible = stationOn(s);
      if (s.ticket && !s.done) { s.t += dt; if (s.t >= s.dur) s.done = true; }
      if (s.ticket && s.done) {
        if (s.ticket.dead) { s.ticket = null; }
        else {
          const sl = (s.id === shelfStation?.id && slots.find(x => x.shelf && !x.plate)) || slots.find(x => !x.shelf && slotOn(x) && !x.plate);
          if (sl) {
            if (nowCourse(s.ticket, s.ticket.g)) s.ticket.g.readyAt ??= clockT;
            const mesh = dishMesh(s.ticket.dish);
            mesh.position.set(sl.x, 1.42, sl.z);
            room.add(mesh);
            sl.plate = { dish: s.ticket.dish, g: s.ticket.g, c: s.ticket.c, fresh: !!s.ticket.fresh, mesh, by: null };
            s.ticket = null;
          }
        }
      }
      stationTag(s);
    }
    if (machine.load) {
      machine.t += dt;
      if (machine.t >= mTime()) { stats.washed += machine.load; machine.load = 0; machine.t = 0; }
    }
    if (hasMachine()) {
      machine.light.material.color.set(machine.load ? C.orange : C.green);
      const html = machine.load ? `<div class="sn">Dishwasher</div><div class="sc">${machine.load} plates<div class="bar"><i style="width:${(machine.t / mTime()) * 100}%"></i></div></div>` : '';
      machine.tag.visible = !!machine.load;
      if (machine.tag.element.dataset.h !== html) { machine.tag.element.innerHTML = html; machine.tag.element.dataset.h = html; }
    } else machine.tag.visible = false;
    rackTag();
    staffAI(dt);
    for (const a of actors) updActor(a, dt);
    animWash(dt);
    updDrivers(dt);
    if (selected) { selRing.visible = true; selRing.position.set(selected.anchor.x, 0.025, selected.anchor.z); selRing.scale.setScalar(selected.size > 1 ? 1.1 : 0.8); }
    else selRing.visible = false;
    for (const t of seats) t.cashTag.visible = false; // only the green +$ floats up when it is collected
    if (T.ownsDay && running && !open && clock >= DAY_LEN) {
      closeT += dt;
      // the line is turned away a little after 9pm; every other venue empties on its own (visitors walk out from 8pm),
      // and only if something is stuck long after closing is everyone sent home at once
      if (closeT > 25 && !swept) { swept = true; closeOut(); game.trattoria?.()?.closeOut(); game.luxury?.()?.closeOut(); }
      // after that, every restaurant checks out one table at a time instead of sending everyone home at once
      if (swept && swept !== 2 && (trickleT -= dt) <= 0) { trickleT = 1.5; checkOutOne(); game.trattoria?.()?.checkOutOne?.(); game.luxury?.()?.checkOutOne?.(); }
      if (closeT > 90 && swept !== 2) { swept = 2; closeOut(true); game.trattoria?.()?.closeOut(true); game.luxury?.()?.closeOut(true); game.closeVenues?.(); }
    }
    if (T.ownsDay && !open && clock >= DAY_LEN && groups.length === 0 && (game.trattoria?.()?.idle() ?? true) && (game.luxury?.()?.idle() ?? true) && (swept === 2 || (game.venuesIdle?.() ?? true))) { if (swept !== 2) game.closeVenues?.(); endDay(); }
    uiT -= dt;
    if (uiT <= 0) { uiT = 0.2; updatePanel(); game.refresh(); }
  }

  function enter() {
    here = true;
    renderPanel();
    updatePanel();
    if (!T.ownsDay) { if (!running) toast(`Closed: the ${T.title} opens when the city day starts`); return; }
    if (!running && card.hidden && !waitingGo) {
      if (clock === 0 && !open) {
        showCard(`
          <div class="dck">Day ${S.day}</div>
          <h2>Open the Cantina</h2>
          <ol class="how">
            <li>Your staff run the Cantina: they seat guests, cook, serve, collect cash and wash up on their own.</li>
            <li>${crewReady() ? 'Your opening crew is hired.' : 'First hire your opening crew in the side panel: a <b>server</b>, a <b>host</b>, a <b>cook</b> and a <b>busboy</b>. Guests come in once all four are on the team.'}</li>
            <li>Then spend your takings on more staff, tables, recipes and upgrades. <b>Who does what</b> shows who covers each job.</li>
          </ol>`,
          'Open the doors', startDay);
      } else running = true;
    }
  }
  // The Cantina's day is the city's day: it keeps running wherever you are.
  function leave() { here = false; ring.visible = false; }
  const notStarted = () => clock === 0 && !open;
  function startFromHud() {
    if (waitingGo && card.hidden) { const go = waitingGo; waitingGo = null; go(); return; }
    if (notStarted() && card.hidden) startDay();
  }
  function timeText() {
    const hour = 11 + Math.min(1, clock / DAY_LEN) * 10;
    const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60 / 15) * 15;
    return `${hh > 12 ? hh - 12 : hh}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'pm' : 'am'}`;
  }
  function dayInfo() {
    const phase = !card.hidden ? 'paused' : notStarted() || waitingGo ? 'morning' : open ? 'open' : 'closing';
    const text = phase === 'morning' ? 'Not open yet' : phase === 'paused' ? (clock >= DAY_LEN ? 'Night' : 'Paused')
      : phase === 'closing' ? 'Closing: day ends soon' : timeText();
    // doors: new guests may still come in (until last call at 8pm, everywhere in the city)
    return { day: S.day, phase, text, frac: phase === "morning" ? 0 : Math.min(1, clock / DAY_LEN), dayLen: DAY_LEN, doors: phase === 'open' && clock < DAY_LEN * 0.9 };
  }

  const jobs = () => STAFF.map(s => ({ ...s, n: R.staff[s.id], price: s.cost[R.staff[s.id]], lock: lockReason(s) }));
  const wages = () => STAFF.reduce((a, s) => a + s.wage * R.staff[s.id], 0);
  // A follower restaurant settles its day when the Cantina closes the city's day.
  // Leftover cash and plates don't hold up the night: nightly() tidies them.
  const idle = () => groups.length === 0 && (!bar || bar.idle());
  function nightly() {
    seats.forEach(t => { if (t.cash) collect(t); if (t.dirty) clearPlates(t); });
    rack.count = 0; rack.incoming = 0; drawRack();
    machine.load = 0; machine.t = 0;
    for (const a of actors) { a.dirty = 0; if (a.stack) { a.mesh.remove(a.stack); a.stack = null; } if (a.wine) { a.mesh.remove(a.wine.mesh); a.wine = null; } }
    bar?.closeUp();
    const bill = R.credit;
    S.cash -= bill; R.credit = 0;
    const out = { ...stats, bill, wages: wages(), stars: R.stars, starsWas: stats.stars0 };
    resetStats();
    game.save();
    return out;
  }
  // a room-service order from the hotel: one main off the menu, from the same pantry
  function roomService() {
    if (R.stock + R.fresh <= 0 || !menu().length) return null;
    const d = pickDish(T.courses ? 'main' : undefined);
    if (R.fresh > 0) R.fresh--; else R.stock--;
    return { dish: d, name: DISHES[d].name, price: DISHES[d].price };
  }
  // where the tips point: a spot in the room, in world coordinates (null when there is nothing to show)
  function spot(name) {
    let p = null;
    if (name === 'queue') { const g = queue.find(q => q.state === 'queue'); if (g) p = V(g.anchor.x, g.anchor.z); }
    else if (name === 'table') { const t = seats.find(tableFree); if (t) p = V(t.x, t.z); }
    else if (name === 'station') { const st = stations.find(x => x.ticket && !x.done) || (tickets.length ? stations[0] : null); if (st) p = V(st.x, COUNTER_Z); }
    else if (name === 'pass') { const sl = slots.find(x => x.plate); if (sl) p = V(sl.x, sl.z); }
    else if (name === 'cash') { const t = seats.find(x => x.cash > 0); if (t) p = V(t.x, t.z); }
    else if (name === 'dirty') { const t = seats.find(x => x.dirty); if (t) p = V(t.x, t.z); }
    else if (name === 'sink') { if (rack.count > 0) p = V(SINK_X, COUNTER_Z); }
    if (!p) return null;
    const w = new THREE.Vector3(p.x, 1.6, p.z); room.localToWorld(w); return w;
  }
  // something that has stalled the place and needs you: '' when all is well. bad = losing guests or money now
  let lineSince = null;
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${gateLeft().map(id => STAFF.find(s => s.id === id).name.toLowerCase()).join(', ')}`, bad: true };
    if (!running || !card.hidden) return null;
    if (seatedWalk && performance.now() - seatedWalk.at < 20000) return { text: seatedWalk.n > 1 ? `${seatedWalk.n} seated parties left upset (the last one ${seatedWalk.why})` : `A seated party left upset ${seatedWalk.why}`, bad: true };
    if (!haveFood() && (open || groups.length)) return { text: `Out of ingredients: buy more in the pantry`, bad: true };
    if (rack.count >= rackSize() && seats.some(t => t.dirty)) return { text: 'No clean plates: hire another busboy', bad: true };
    // seated tables going red while they wait to order, or while their food sits on the pass: not enough waiters
    const restless = groups.filter(g => g.patience < 0.35 && (g.state === 'ready' || (g.state === 'waitFood' && onPass(g).length))).length;
    if (restless >= 2) return { text: `${restless} seated tables are getting restless: hire another waiter`, bad: true };
    // a line only counts once 8 or more guests have been waiting for over 3 seconds
    const people = queue.filter(q => q.state === 'queue').reduce((n, q) => n + q.size, 0);
    if (people >= 8) { const nowS = performance.now() / 1000; lineSince ??= nowS; if (nowS - lineSince > 3) return { text: `${people} guests waiting at the door`, bad: true }; }
    else lineSince = null;
    return null;
  }
  const stateOf = () => ({ queue: queue.filter(q => q.state === 'queue').length, tickets: tickets.length, plates: slots.filter(x => x.plate).length,
    cash: seats.filter(x => x.cash > 0).length, dirty: seats.filter(x => x.dirty).length, rack: rack.count, stock: S.stock });
  const _grid = () => { const B = blockGrid(); let o = ''; for (let j = 0; j < GH; j++) { for (let i = 0; i < GW; i++) o += B[j * GW + i] ? '#' : '.'; o += '\n'; } return o; };
  const _dbg = () => ({ buscart: [stats.cartTrips || 0, stats.cartTables || 0, workers.busboy.filter(b => b.cart).length], pastry: [stats.pastryTrips || 0, stats.pastryPlates || 0, workers.pastry.map(a => `${a.hands.length}${a.cart ? "c" : ""} ${a.cur ? "busy" : "idle"}`).join(), slots.filter(x => x.shelf && x.plate).length], grid: _grid(), CELL, GZ0, GW, GH, sv: workers.server.map(a => [a.mesh.position.x.toFixed(1), a.mesh.position.z.toFixed(1), a.hands.length, a.queue.length, a.cart ? 'cart' : '', a.cur?.at ? `${a.cur.at.x.toFixed(1)},${a.cur.at.z.toFixed(1)}` : '-'].join(' ')), groups: groups.map(g => g.state + g.size).join(' '), gid: groups.map(g => g.id + ':' + g.state + ':' + g.served + '/' + g.orders.length).join(' '), tk: tickets.length, st: stations.map(x => (x.ticket ? 'T' : '-') + (x.by ? 'b' : '')).join(''), pass: slots.filter(x => x.plate).length, ck: (workers.cook || []).map(a => a.cur?.kind || a.queue[0]?.kind || 'idle').join(',') });
  const buys = () => [R.tables >= TABLES.length, R.booths >= BOOTHS.length, ...(LONGS.length ? [R.longs >= LONGS.length] : []),
    ...UPGRADES.filter(u => !u.needs || game.isUnlocked(u.needs) || R.up[u.id]).map(u => u.cost[R.up[u.id]] == null), ...RECIPE_ORDER.map(id => owns(id))];
  return { buys, peek: () => stats, mults: () => [
      R.staff.salsa && ['Salsa bar', '+5% on every bill'], R.up.decor && ['Decorations', `+${R.up.decor * DECOR_PCT}% on every bill`],
      R.fresh > 0 && ['Farm-fresh dishes', `+${Math.round(freshPct() * 100)}% on dishes cooked with farm produce`],
      R.staff.trucker && ['Trucker discount', 'Supplier orders cost less'], ['Rating', `${R.stars.toFixed(1)}★: more stars, more guests`]].filter(Boolean),
    // the Food Warehouse: what's in the kitchen, a truck's drop, and what 10 ingredients cost from the supplier
    pantry: () => ({ stock: R.stock, fresh: R.fresh, freshRoom: FRESH_CAP - R.fresh, meat: R.meat }),
    warehouseDrop({ stock = 0, fresh = 0, meat = 0 }) { R.stock += stock; R.fresh = Math.min(FRESH_CAP, R.fresh + fresh); R.meat += meat; if (stock || fresh || meat) delivery?.(stock + fresh + meat); game.refresh(); },
    stockCost: () => buyCost(),
    credit: () => R.credit, staffList: () => STAFF.filter(s => R.staff[s.id]).map(s => ({ name: s.name, n: R.staff[s.id], wage: s.wage })), scene, hits: () => hits, tipState: stateOf, _dbg, alert, gate: () => ({ step: gateStep(), list: gateList() }), update, click, hover, enter, leave, managed, hire, jobs, dayInfo, startFromHud, wages, idle, nightly, delivery, roomService,
    clockNow: () => clock, isOpen: () => open, closeOut, checkOutOne, seated, closingLeft: () => ({ tables: groups.filter(g => g.table && g.state !== 'leave').length, all: groups.length + (bar ? (bar.idle() ? 0 : 1) : 0) }),
    // from last call on, the player can choose to run the rest of the day fast, to the end-of-day card
    canSkip: () => running && card.hidden && clock >= DAY_LEN * 0.9,
    skipToClose(on = !ffOn) { ffOn = !!on; },
    skipping: () => ffOn,
    fastForward: () => ffOn && running && card.hidden && clock >= DAY_LEN * 0.9,
    title: T.title, spot, fit: T.fit || [33, 27], center: V(RCX, DZ / 2),
    dayRunning: () => running && card.hidden, zoom: 2.0 };
}
