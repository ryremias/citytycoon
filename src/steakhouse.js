import * as THREE from 'three';
import { C } from './kit.js';
import { CANTINA } from './restaurant.js';

// The Steakhouse (the city's luxury restaurant): black lacquer, red leather and gold. It plays like the
// Cantina and the Trattoria (same jobs), seats 2.5 times as many as the Trattoria, serves three courses
// (starter, main, dessert) and has an island bar in the middle of the room.

const DISHES = {
  shrimp:     { name: 'Shrimp cocktail',   price: 18, time: 2, station: 'cold',   w: 2,   course: 'starter' },
  caesar:     { name: 'Caesar salad',      price: 14, time: 2, station: 'cold',   w: 2,   course: 'starter' },
  onionsoup:  { name: 'French onion soup', price: 15, time: 3, station: 'saute',  w: 1.6, course: 'starter' },
  tartare:    { name: 'Beef tartare',      price: 22, time: 3, station: 'cold',   w: 1.4, course: 'starter', cost: 4000, blurb: 'Starter: hand-cut, raw, with a quail egg' },
  ribeye:     { name: 'Ribeye',            price: 48, time: 4, station: 'grill',  w: 3 },
  strip:      { name: 'New York strip',    price: 44, time: 4, station: 'grill',  w: 2.5 },
  filet:      { name: 'Filet mignon',      price: 58, time: 5, station: 'grill',  w: 2.2 },
  wellington: { name: 'Beef Wellington',   price: 72, time: 6, station: 'saute', w: 1.4 },
  chops:      { name: 'Pork chop',         price: 38, time: 5, station: 'grill',  w: 2,   meat: 'chops', cost: 2500, needs: 'warehouse', needName: 'the Food Warehouse', blurb: 'Main: Animal Farm pork from the Food Warehouse, cooked while it has delivered some' },
  lobster:    { name: 'Lobster tail',      price: 64, time: 5, station: 'saute',  w: 1.2, cost: 6000, blurb: 'Main: butter-poached in the sauté pans' },
  tomahawk:   { name: 'Tomahawk',          price: 140, time: 7, station: 'grill', w: 0.5, cost: 12000, blurb: 'Main: a 40-ounce bone-in ribeye, the big ticket' },
  lava:       { name: 'Chocolate lava cake', price: 14, time: 3, station: 'pastry', w: 2, course: 'dessert' },
  cheesecake: { name: 'NY cheesecake',     price: 12, time: 2, station: 'pastry', w: 2,   course: 'dessert' },
  brulee:     { name: 'Crème brûlée',      price: 13, time: 3, station: 'pastry', w: 1.6, course: 'dessert', cost: 3000, blurb: 'Dessert, torched at the pastry station' },
};
const ADDONS = {
  mash:    { name: 'Truffle mash',    price: 9,  cost: 2500, chance: 0.4,  blurb: 'Side, added to bills' },
  spinach: { name: 'Creamed spinach', price: 8,  cost: 1500, chance: 0.35, blurb: 'Side, added to bills' },
  whiskey: { name: 'Whiskey flight',  price: 22, cost: 4000, chance: 0.25, blurb: 'After dinner, added to bills' },
};
const GUESTS = {
  couple:    { name: 'Couple',       sizes: [2],    w: 8,   drain: 1,    tip: 1.3, eat: 1.1 },
  business:  { name: 'Business',     sizes: [1, 2], w: 5,   drain: 1.4,  tip: 1.8, eat: 0.8 },
  regular:   { name: 'Regular',      sizes: [2],    w: 4,   drain: 1,    tip: 1.1, eat: 1 },
  celebrate: { name: 'Celebration',  sizes: [5],    w: 3,   drain: 0.9,  tip: 1.5, eat: 1.3, needs: 'booth' },
  party:     { name: 'Party',        sizes: [7, 8], w: 1.6, drain: 0.9,  tip: 1.4, eat: 1.4, needs: 'long' },
  critic:    { name: 'Food critic',  sizes: [1],    w: 0.6, drain: 1.4,  tip: 1,   eat: 1 },
  tourist:   { name: 'Hotel guest',  sizes: [1, 2], w: 4,   drain: 1,    tip: 1.5, eat: 1, needs: 'hotel' },
  // celebrities and high rollers: VIP booths only, three times the tip, little patience
  vip:       { name: 'VIP',          sizes: [2, 3, 4], w: 3,   drain: 1.5, tip: 3,  eat: 1.1, needs: 'vip' },
};
const STEAKS = ['ribeye', 'strip', 'filet', 'tomahawk', 'wellington', 'tartare'];
const RECIPE_ORDER = ['spinach', 'mash', 'brulee', 'tartare', 'whiskey', 'chops', 'lobster', 'tomahawk'];

const svg = body => `<svg viewBox="0 0 24 24" width="20" height="20">${body}</svg>`;
const plate = '<ellipse cx="12" cy="15" rx="9" ry="4.5" fill="#fffdf7" stroke="#2f3b4a" stroke-width="1.5"/>';
const steak = c => svg(`${plate}<ellipse cx="12" cy="13" rx="5.6" ry="3.4" fill="${c}" stroke="#2f3b4a" stroke-width="1.3"/><path d="M9 12.4l6 1.2M9.4 14l5 .9" stroke="#3b1d0e" stroke-width="1" />`);
const ICON = {
  chops: svg('<path d="M4 13c0-4.4 3.6-8 8-8 3.4 0 6 2.2 6 5.2 0 1.6-.8 2.6-.8 3.8 0 2.4 2.4 3 2.4 4.6 0 1.6-1.6 2.4-3.6 2.4H9c-3 0-5-3.4-5-8z" fill="#f9a8a8" stroke="#2f3b4a" stroke-width="1.5" stroke-linejoin="round"/><path d="M6.6 12.6c0-3 2.4-5.4 5.4-5.4" stroke="#fff1f2" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M13 16.5h5" stroke="#f8fafc" stroke-width="2.6" stroke-linecap="round"/><path d="M13 16.5h5" stroke="#2f3b4a" stroke-width="0.8" stroke-linecap="round" opacity=".4"/>'),
  shrimp: svg('<path d="M6 20h12l1-8H5z" fill="#e5e7eb" stroke="#2f3b4a" stroke-width="1.4"/><path d="M8 11c0-3 3-5 5-4s2 4 0 5" fill="none" stroke="#f97316" stroke-width="2.2" stroke-linecap="round"/><path d="M14 10c1-3 4-3 5-1" fill="none" stroke="#f97316" stroke-width="2.2" stroke-linecap="round"/>'),
  caesar: svg(`${plate}<path d="M6 14c2-3 4-4 6-3s4 0 6 2" fill="#65a30d" stroke="#2f3b4a" stroke-width="1.2"/><rect x="10" y="11.5" width="2" height="2" fill="#e0a85a"/><rect x="13.5" y="12" width="2" height="2" fill="#e0a85a"/>`),
  onionsoup: svg('<path d="M4 11h16a8 7 0 0 1-16 0z" fill="#7c4a1e" stroke="#2f3b4a" stroke-width="1.5"/><ellipse cx="12" cy="11" rx="8" ry="2.2" fill="#f2c94c" stroke="#2f3b4a" stroke-width="1.2"/>'),
  tartare: svg(`${plate}<circle cx="12" cy="13" r="3.6" fill="#b91c1c" stroke="#2f3b4a" stroke-width="1.2"/><circle cx="12" cy="12.2" r="1.3" fill="#fde047"/>`),
  ribeye: steak('#8a3b1b'), strip: steak('#7c3517'), filet: svg(`${plate}<circle cx="12" cy="13" r="3.8" fill="#6b2b12" stroke="#2f3b4a" stroke-width="1.3"/><circle cx="12" cy="13" r="2" fill="none" stroke="#3b1d0e" stroke-width="0.8"/>`),
  wellington: svg(`${plate}<rect x="6" y="9.5" width="12" height="6" rx="3" fill="#d29a4e" stroke="#2f3b4a" stroke-width="1.3"/><path d="M8 11l2 3M11 11l2 3M14 11l2 3" stroke="#a16207" stroke-width="1"/>`),
  lobster: svg(`${plate}<path d="M7 13c2-4 8-4 10 0-2 2-8 2-10 0z" fill="#dc2626" stroke="#2f3b4a" stroke-width="1.2"/><path d="M9 12.5h6" stroke="#fde68a" stroke-width="1"/>`),
  tomahawk: svg(`${plate}<ellipse cx="10" cy="13" rx="5" ry="3.2" fill="#7c3517" stroke="#2f3b4a" stroke-width="1.3"/><path d="M14.5 12l6-5" stroke="#f5f0e1" stroke-width="2.2" stroke-linecap="round"/>`),
  lava: svg(`${plate}<path d="M8 15V10a4 2 0 0 1 8 0v5z" fill="#3b1d0e" stroke="#2f3b4a" stroke-width="1.2"/><path d="M11 15c0 2 2 2 2 0" fill="#7f1d1d"/>`),
  cheesecake: svg(`${plate}<path d="M6 14l12-5v5z" fill="#fef3c7" stroke="#2f3b4a" stroke-width="1.2"/><path d="M6 14h12" stroke="#d29a4e" stroke-width="1.6"/>`),
  brulee: svg('<ellipse cx="12" cy="14" rx="8" ry="4" fill="#fffdf7" stroke="#2f3b4a" stroke-width="1.4"/><ellipse cx="12" cy="13" rx="6" ry="2.6" fill="#d97706" stroke="#2f3b4a" stroke-width="1"/>'),
  mash: svg(`${plate}<path d="M7 14c0-4 10-4 10 0z" fill="#f3e3b0" stroke="#2f3b4a" stroke-width="1.2"/><circle cx="11" cy="11.6" r=".9" fill="#1f1f1f"/><circle cx="13.4" cy="12.2" r=".8" fill="#1f1f1f"/>`),
  spinach: svg(`${plate}<path d="M7 14c0-4 10-4 10 0z" fill="#3f6212" stroke="#2f3b4a" stroke-width="1.2"/><path d="M9 12.5c1 .8 4 .8 6 0" stroke="#f5f0e1" stroke-width="1"/>`),
  whiskey: svg('<path d="M7 8h10l-1 11H8z" fill="#fde68a" fill-opacity=".5" stroke="#2f3b4a" stroke-width="1.4"/><path d="M7.6 12h8.8l-.6 7H8.2z" fill="#b45309"/>'),
};

// a big kitchen line for a big room: two charcoal grills and two cold stations
const STATIONS = [
  { id: 'grill', name: 'Grill', x: -10.6 },
  { id: 'grill', name: 'Grill', x: -8.2 },
  { id: 'saute', name: 'Sauté', x: -5.8 },
  { id: 'cold', name: 'Cold', x: -3.4 },
  { id: 'cold', name: 'Cold', x: -1.0 },
  { id: 'pastry', name: 'Pastry', x: 1.6 },
  // the back kitchen line (upgrade): one more grill and one more cold station, further back along the counter
  { id: 'grill', name: 'Grill', x: -13.4, need: 'line2' },
  { id: 'cold', name: 'Cold', x: -15.8, need: 'line2' },
];

// The ids match the Cantina's, so every job works the same way: the sommelier and the jazz trio stand in
// for the salsa bar and the mariachis.
const BLACK = 0x161616, LACQUER = 0x0d0d0d, RED = 0x8b1a1a, GOLD = 0xc9a227;
const STAFF = [
  { id: 'server', name: 'Waiter', role: 'Takes orders, carries four plates a trip on a tray, serves all three courses, brings wine from the bar, collects cash', cost: [1200, 1600, 2200, 3000, 3800, 4800, 6000, 7500], wage: 45, kind: 'job', shirt: 0xf1ead8 },
  { id: 'host', name: 'Maître d\'', role: 'Seats waiting guests at a table that fits', cost: [1000], wage: 40, kind: 'job', shirt: RED },
  { id: 'cook', name: 'Grill chef', role: 'Starts orders at free stations', cost: [1500, 2200, 3200, 4400], wage: 60, kind: 'job', shirt: C.paper },
  { id: 'prep', name: 'Sous chef', role: 'Support: cooking is 30% faster, and pastries are made ahead: they go straight onto the pastry shelf, no cook needed', cost: [2500], wage: 55, kind: 'support', after: 'cook', shirt: C.paper },
  { id: 'busboy', name: 'Busser', role: 'Clears tables, washes dishes by hand and loads the dishwasher', cost: [800, 1200, 1800, 2500], wage: 35, kind: 'job', shirt: 0x9ca3af },
  { id: 'bartender', name: 'Bartender', role: 'Runs the island bar: without one, bar guests are not served, and wine is slow to come', cost: [1800], wage: 50, kind: 'job', shirt: RED },
  { id: 'trucker', name: 'Farm trucker', role: 'Support: drives prime cuts over from the Animal Farm\'s butcher at $4 a cut (they are cooked first and sell for more), and supplier orders cost 30% less', cost: [2000], wage: 40, kind: 'support', shirt: 0x7c2d12 },
  { id: 'salsa', name: 'Sommelier', role: 'Support: wine pairings at every table make all sales 5% bigger, drinks included', cost: [5000], wage: 70, kind: 'support', shirt: LACQUER },
  { id: 'mariachi', name: 'Live jazz trio', role: 'Support: piano, bass and a singer on the stage, so guests stay patient 30% longer', cost: [4000], wage: 80, kind: 'support', shirt: LACQUER },
  { id: 'security', name: 'Security guard', role: 'Support: holds the VIP rope and walks paparazzi out. Without one, VIPs lose patience twice as fast and photographers bother your diners', cost: [2000], wage: 45, kind: 'support', shirt: 0x0d0d0d },
  { id: 'pastrywaiter', name: 'Pastry waiter', role: 'Always has a dessert cart: loads up to 8 pastries from the pastry station, then serves as many tables as he can in one round. Your other waiters leave desserts to them', cost: [5000, 8000], wage: 50, kind: 'job', shirt: 0xfde68a },
  { id: 'manager', name: 'Manager', role: 'Fills in on any job when the team is stretched: seats, serves, pours wine, mixes drinks, cooks and washes up, and reorders ingredients when the pantry runs out', cost: [9000], wage: 140, kind: 'boss', shirt: 0x3b0a0a },
];

// A big, deep room: x -40..12, the dining room from the kitchen wall at z -2 to the front wall at z 22 (the kitchen
// is its own room behind a solid wall, with one door). The VIP platform runs down the far left. Half booths line
// the kitchen wall and the front wall, the round bar stands in the middle with the jazz stage beside it, a banquet
// table for eight sits at each side, and two-tops fill the rest with wide aisles between.
const ROOM = [-40, 12], DEEPER = 12, KITCHEN_WALL = -2, FRONT = 10 + DEEPER;
const BOOTHS = [[-31, 0.4], [-25.5, 0.4], [-31, 19.8], [-25.5, 19.8], [-20, 19.8], [-14.5, 19.8], [-9, 19.8]];
const BOOTH_COST = [1500, 2000, 2500, 3000, 3500, 4000, 4500];
const TABLES = [[-19, 0.4], [-14, 0.4], [-9, 0.4], [-4, 0.4], [-1, 5.6], [4.2, 5.6],
  [-1, 14.4], [4.2, 14.4], [8.5, 0.4], [-3, 19.8], [2, 19.8], [-24, 14.4]];
const TABLE_COST = [0, 0, 0, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300];
const LONGS = [[-29, 10], [3, 10]];
const LONG_COST = [3000, 5000];
const RING = { x: -12, z: 10, r: 3.2 };
const STAGE = { x: -20.6, z: 10 };
const STOOLS = [8, 12, 16];
// the VIP platform's three half booths, the guard's post outside the rope, and the waiting lounge by the door:
// two sofas facing over a low gold table, an armchair at each end (one waiting party per place)
const VIP_BOOTHS = [[-37.6, 3.4], [-37.6, 10.0], [-37.6, 16.6]];
const GUARD_POST = [-33.9, 6.7];
const LOUNGE_TABLE = [7.95, 12.8];
const LOUNGE = [[6.6, 11.6], [6.6, 14.0], [9.3, 11.6], [9.3, 14.0], [7.95, 10.2], [7.95, 15.4]];
const VALET = [14.2, 21.4];

const EXTRA_UPGRADES = [
  { id: 'vip', name: 'VIP section', cost: [15000], decor: true, sub: n => (n ? '3 VIP booths behind the rope: celebrities and high rollers tip 3 times as much' : 'Opens 3 booths on the VIP platform. VIPs tip 3 times as much; hire a security guard to keep the paparazzi out'), next: () => '3 VIP booths' },
  { id: 'aging', name: 'Dry-aging cabinet', cost: [8000], decor: true, sub: n => (n ? 'Every steak +$6, and the rating rises with every meal' : 'A glass cabinet of aging beef by the kitchen door: every steak +$6'), next: () => 'every steak +$6' },
  { id: 'valet', name: 'Valet stand', cost: [6000], decor: true, needs: 'parking', needName: 'Needs the Parking Garage', sub: n => (n ? 'Valets park diners\' cars at the Parking Garage: 15% more diners' : 'Diners hand their keys over at the door and the valets park at the Parking Garage: 15% more diners'), next: () => '15% more diners' },
  { id: 'line2', name: 'Back kitchen line', cost: [45000], decor: true, sub: n => (n ? 'A third grill and a third cold station at the back of the kitchen: more steaks and starters cooking at once' : 'Add a grill and a cold station at the back of the kitchen, so more dishes cook at once'), next: () => 'a grill and a cold station' },
  { id: 'stools', name: 'More bar stools', cost: [3000, 6000], sub: n => `${STOOLS[n]} stools round the island bar`, next: n => `${STOOLS[n + 1]} stools` },
  { id: 'cocktails', name: 'Top-shelf bottle tower', cost: [3000, 6000, 10000], sub: n => `Cocktails sell for $${10 + 3 * n}${n ? ', and guests stay for more rounds' : ''}`, next: n => `$${13 + 3 * n} cocktails` },
];

// the dining-room floor: black lacquer tiles, gold seams, a gold inlay border
const floorMats = {};
function blackFloor(width) {
  if (floorMats[width]) return floorMats[width];
  const U = 48, W = width * U, H = 16 * U;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, W, H);
  const sq = 2 * U;
  for (let i = 0; i < W / sq; i++) for (let j = 0; j < H / sq; j++) {
    x.fillStyle = (i + j) % 2 ? '#161616' : '#1d1d1d';
    x.fillRect(i * sq, j * sq, sq, sq);
  }
  x.strokeStyle = 'rgba(201,162,39,.35)'; x.lineWidth = 2;
  for (let i = 0; i <= W / sq; i++) { x.beginPath(); x.moveTo(i * sq, 0); x.lineTo(i * sq, H); x.stroke(); }
  for (let j = 0; j <= H / sq; j++) { x.beginPath(); x.moveTo(0, j * sq); x.lineTo(W, j * sq); x.stroke(); }
  x.strokeStyle = '#c9a227'; x.lineWidth = 6;
  x.strokeRect(0.5 * U, 0.5 * U, W - U, H - U);
  x.strokeStyle = '#8b1a1a'; x.lineWidth = 4;
  x.strokeRect(0.75 * U, 0.75 * U, W - 1.5 * U, H - 1.5 * U);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return (floorMats[width] = new THREE.MeshLambertMaterial({ map: tex }));
}
function chandelier(k, g, x, y, z, s = 1) {
  k.S.box(g, 0.03, 0.8, 0.03, GOLD, x, y + 0.4, z, { edges: false });
  for (const [r, dy, n] of [[0.9 * s, 0, 10], [0.6 * s, -0.35, 8], [0.3 * s, -0.7, 6]]) {
    k.S.cyl(g, r, r, 0.06, GOLD, x, y + dy, z, 16, { edges: false });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      k.S.ball(g, 0.07, 0xe0f2fe, x + Math.cos(a) * r, y + dy - 0.12, z + Math.sin(a) * r, { edges: false, emissive: 0x7dd3fc });
      k.S.ball(g, 0.05, 0xfde68a, x + Math.cos(a) * r, y + dy + 0.1, z + Math.sin(a) * r, { edges: false, emissive: 0xb45309 });
    }
  }
}
function urn(k, g, x, z) {
  k.S.cyl(g, 0.3, 0.45, 0.9, LACQUER, x, 0, z, 10);
  k.S.cyl(g, 0.47, 0.47, 0.06, GOLD, x, 0.9, z, 12, { edges: false });
  for (const [dx, dz] of [[0, 0], [0.2, 0.15], [-0.2, 0.1], [0.05, -0.2]]) k.S.cone(g, 0.22, 1.1, 0x14532d, x + dx, 0.95, z + dz, 6);
}

// Everything at the Steakhouse costs about four times the Cantina-era prices it was first given
const PX = 4, px = n => (n ? Math.round(n * PX / 500) * 500 : 0);
for (const s of STAFF) s.cost = s.cost.map(px);
for (const list of [BOOTH_COST, TABLE_COST, LONG_COST]) list.forEach((c, i) => { list[i] = px(c); });
for (const d of [...Object.values(DISHES), ...Object.values(ADDONS)]) if (d.cost) d.cost = px(d.cost);
for (const u of EXTRA_UPGRADES) u.cost = u.cost.map(px);

export const STEAKHOUSE = {
  ...CANTINA,
  id: 'luxury', title: 'Steakhouse', ownsDay: false, bar: true, farm: false, meat: 'chops',
  store: S => (S.luxury ||= { open: true }),
  DISHES, ADDONS, GUESTS, RECIPE_ORDER, ICON, STAFF, STATIONS, BOOTHS, BOOTH_COST, TABLES, TABLE_COST, LONGS, LONG_COST,
  vipBooths: VIP_BOOTHS, guardPost: GUARD_POST, lounge: LOUNGE,
  dishPlus: (R, d) => (R.up.aging && STEAKS.includes(d) ? 6 : 0),
  mealRate: R => (R.up.aging ? 0.006 : 0),
  halfBooth: true, tray: 4, serverSpeed: 6.2, longCap: 8, ringBar: RING, blockCircles: [[STAGE.x, STAGE.z, 1.7], [LOUNGE_TABLE[0], LOUNGE_TABLE[1], 0.8]],
  deeper: DEEPER, kitchenWall: KITCHEN_WALL, kitchenTrim: GOLD, windows: [], salsaAt: [8.4, 11],
  serverHomes: [[1.4, -1.2], [2.4, -1.2], [5.8, -1.2], [6.8, -1.2], [1.4, 2.6], [2.4, 2.6], [5.8, 2.6], [6.8, 2.6]],
  stools: STOOLS, stoolColor: RED, trimGold: true, tableWood: LACQUER,
  room: ROOM, fit: [56, 42], cloth: true, chairColors: [RED], boothColors: [RED], courses: true, dessert: true, winePrice: 14,
  decorNames: ['Red velvet drapes', 'Gold sconces and portraits', 'Crystal chandeliers'],
  extraUpgrades: EXTRA_UPGRADES,
  busCartCost: [20000, 30000, 40000, 50000], // one per busboy
  lineCost: 300000, // the guest pager system
  upCost: { decor: [20000, 45000, 90000], rack: [6000], machine: [15000], indwash: [60000], wait: [8000, 300000] }, // a fine-dining room costs fine-dining money
  // a 16-plate server line, filled from the kitchen door end (same length of counter, plates closer together),
  // and the pastry station keeps its own shelf of 8 plates for the pastry waiter's cart
  pass: { size: [4, 6, 8, 10, 12, 14, 16], cost: [4000, 8000, 15000, 25000, 40000, 60000], x: Array.from({ length: 16 }, (_, i) => 1.2 - i * 0.845) },
  pickupShelf: { station: 'pastry', n: 8, rows: 2 },
  lastSeat: 0.85, // last seating at 7:30 pm: three courses take a while
  lastCallLine: 4, // at 8pm only the first 4 parties in line stay
  pastryCart: 8,
  instantPastry: true, // with the Sous chef, pastries are ready the moment they're ordered
  cartCost: [30000, 50000], // two serving carts
  gate: ['server', 'host', 'cook', 'busboy'],
  floor: [0x161616, 0x1d1d1d], wall: 0x141414, trim: RED, bg: 0x0b0b0c,
  openSign: 'STEAKHOUSE', openBg: '#8b1a1a', menuTitle: 'MENU', menuZ: 3,
  demand: R => 0.45 * (R?.up?.valet ? 1.15 : 1),
  patience: () => 0.65, // fine-dining guests expect to linger: they wait longer than at the Cantina // a pricey night out: fewer parties than the seat count suggests, but bigger bills
  buyCost: R => (R.staff.trucker ? 56 : 80), // prime beef: $8 a portion, $5.60 with the Farm trucker
  supplierNote: R => (R.staff.trucker ? 'Your Farm trucker brings prime cuts from the Animal Farm\'s butcher, and gets 30% off the supplier' : 'Prime beef costs $8 a portion. Hire the Farm trucker: farm beef from the Animal Farm\'s butcher, and 30% off the supplier'),
  // the Farm trucker's run: prime cuts from the Animal Farm's butcher, carried into the kitchen
  supply: { staff: 'trucker', source: game => game.animalfarm?.(), take: 'takeCuts', left: 'cutsLeft', price: 4, batch: 16, cap: 40, trip: 20,
    from: 'Animal Farm', unit: 'cuts', label: 'Farm beef', popup: 'prime cuts from the Animal Farm' },
  dispensa: [9.8, -3.4], // where the Farm trucker sets the crates down, inside the kitchen
  diningFloor(k, room, x0, x1) {
    const D = FRONT - KITCHEN_WALL;
    const m = k.box(room, x1 - x0, 0.3, D, 0x111111, (x0 + x1) / 2, -0.3, (FRONT + KITCHEN_WALL) / 2, { edges: false });
    m.castShadow = false;
    m.material = [m.material, m.material, blackFloor(x1 - x0), m.material, m.material, m.material];
  },
  ceiling(k, g) {
    chandelier(k, g, STAGE.x, 4.3, STAGE.z, 0.7);
  },
  // red velvet panels in gold frames down the left wall, either side of the menu board, with gold sconces
  wallArt(k, room, X0) {
    for (const z of [-0.4, 8.2, 12.6, 17.0, 21.0]) {
      k.S.box(room, 0.05, 2.6, 2.4, RED, X0 + 0.03, 1.4, z, { edges: false });
      k.S.box(room, 0.07, 0.1, 2.6, GOLD, X0 + 0.05, 4.0, z, { edges: false });
      k.S.box(room, 0.07, 0.1, 2.6, GOLD, X0 + 0.05, 1.35, z, { edges: false });
      if (z < 20) { k.S.cyl(room, 0.12, 0.08, 0.3, GOLD, X0 + 0.12, 2.9, z + 2.2, 8, { edges: false }); k.S.ball(room, 0.1, 0xfde68a, X0 + 0.14, 3.25, z + 2.2, { edges: false, emissive: 0xb45309 }); }
    }
    // the VIP platform: raised, behind a red rope (its booths come with the VIP upgrade)
    const L = FRONT - KITCHEN_WALL - 0.4, cz = (FRONT + KITCHEN_WALL) / 2;
    k.S.box(room, 5.0, 0.05, L, 0x1f1f1f, X0 + 2.5, 0, cz, { edges: false }).castShadow = false;
    k.S.box(room, 0.1, 0.08, L, GOLD, X0 + 5.0, 0, cz, { edges: false });
    for (let z = KITCHEN_WALL + 0.6; z <= FRONT - 0.5; z += 1.6) k.S.cyl(room, 0.07, 0.11, 1.0, GOLD, X0 + 5.3, 0, z, 6);
    k.S.box(room, 0.06, 0.06, L - 1, RED, X0 + 5.3, 0.85, cz, { edges: false });
    k.sign(room, 'VIP', 1.4, 0.5, X0 + 0.1, 3.4, 14.8, { bg: '#0d0d0d', fg: '#c9a227' }).rotation.y = Math.PI / 2;
    // gold inlay strips along the dining side of the kitchen wall
    for (let x = X0 + 2; x < 11; x += 3) if (Math.abs(x - 4) > 1.6) k.S.box(room, 1.6, 1.2, 0.04, RED, x, 0.6, KITCHEN_WALL + 0.2, { edges: false });
  },
  stations(k, room, Z) {
    // two charcoal grills with glowing coals under one hood
    for (const gx of [-10.6, -8.2]) {
      k.S.box(room, 2.2, 0.3, 1.3, 0x1f1f1f, gx, 1.42, Z);
      for (let i = 0; i < 7; i++) k.S.box(room, 0.05, 0.03, 1.1, 0xb91c1c, gx - 0.85 + i * 0.28, 1.74, Z, { edges: false, emissive: 0x7a1500 });
    }
    k.S.box(room, 4.8, 0.5, 1.2, C.steel, -9.4, 3.3, Z);
    // sauté: copper pans
    for (const x of [-6.3, -5.2]) { k.S.cyl(room, 0.38, 0.34, 0.2, 0xb45309, x, 1.42, Z, 12); k.S.box(room, 0.5, 0.05, 0.08, 0xb45309, x + 0.45, 1.55, Z, { edges: false }); }
    // cold station: ice and greens
    for (const cx of [-3.4, -1.0]) {
      k.S.box(room, 2.0, 0.12, 1.2, 0xe0f2fe, cx, 1.42, Z);
      for (const dx of [-0.6, 0, 0.6]) k.S.ball(room, 0.14, dx < 0 ? C.leaf : 0xf97316, cx + dx, 1.66, Z - 0.2, { edges: false });
    }
    // pastry: marble, a cake stand
    k.S.box(room, 2.0, 0.08, 1.2, 0xf1f1ee, 1.6, 1.42, Z);
    k.S.cyl(room, 0.3, 0.3, 0.3, 0x3b1d0e, 1.6, 1.5, Z, 12);
    k.S.cyl(room, 0.06, 0.1, 0.3, GOLD, 2.2, 1.5, Z, 8);
  },
  // behind the kitchen wall in the long left wing: the dry-aging cabinet and the wine cellar
  backRoom(k, room, x0, Z) {
    k.S.box(room, 4.4, 2.6, 1.2, 0x1f1f1f, x0 + 14, 0, Z);
    k.S.box(room, 4.0, 2.0, 0.05, 0x9fd8f5, x0 + 14, 0.3, Z + 0.62, { edges: false, emissive: 0x3b0a0a });
    for (let i = 0; i < 5; i++) k.S.box(room, 0.5, 0.9, 0.3, 0x7f1d1d, x0 + 12.4 + i * 0.8, 1.1, Z);
    k.sign(room, 'DRY AGED', 2.0, 0.42, x0 + 14, 2.9, Z + 0.65, { bg: '#0d0d0d', fg: '#c9a227' });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) {
      const b = k.cyl(room, 0.08, 0.08, 0.5, i % 3 ? 0x14532d : 0x7f1d1d, x0 + 3 + i * 0.4, 0.5 + r * 0.7, -9.6, 6, { edges: false });
      b.rotation.x = Math.PI / 2;
    }
    k.S.box(room, 4.6, 2.4, 0.2, 0x3b2a1a, x0 + 4.8, 0, -9.85);
  },
  plants(k, room) {
    urn(k, room, ROOM[0] + 6.2, KITCHEN_WALL + 0.9); urn(k, room, ROOM[0] + 6.2, FRONT - 0.9); urn(k, room, 11.2, KITCHEN_WALL + 0.9);
  },
  // the round bar: a ring of black lacquer with red leather fronts, a gold rail and a gold-edged top, open at the
  // gate on its east side. Above it hangs a gold ring of bottles and glasses under a crystal chandelier.
  ringBarDraw(k, g, B) {
    const seg = (a, rc, w, h, d, color, y, o) => { const m = k.box(g, w, h, d, color, B.x + Math.cos(a) * rc, y, B.z + Math.sin(a) * rc, o); m.rotation.y = -a - Math.PI / 2; return m; };
    const N = 40, step = (Math.PI * 2) / N;
    for (let i = 0; i < N; i++) {
      const a = (i + 0.5) * step;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.3) continue; // the gate
      const arc = step * B.r * 1.04;
      seg(a, B.r - 0.4, arc, 1.1, 0.7, LACQUER, 0);
      seg(a, B.r + 0.01, arc, 0.6, 0.04, RED, 0.38, { edges: false });
      seg(a, B.r + 0.06, arc, 0.05, 0.04, GOLD, 0.22, { edges: false });
      seg(a, B.r - 0.35, arc * 1.04, 0.08, 0.95, 0x1f1f1f, 1.1);
      seg(a, B.r + 0.12, arc * 1.04, 0.035, 0.05, GOLD, 1.16, { edges: false });
    }
    // the gate ends, capped in gold
    for (const s of [-1, 1]) { const a = s * 0.33; k.S.cyl(g, 0.12, 0.12, 1.2, GOLD, B.x + Math.cos(a) * (B.r - 0.4), 0, B.z + Math.sin(a) * (B.r - 0.4), 8); }
    // the hanging bottle ring: four gold rods up to the ceiling, shelves of bottles, glasses hung underneath
    const BOT = [0x166534, 0x7c2d12, 0xfde68a, 0x1e3a8a, 0xbe123c, 0xe5e7eb];
    const RR = B.r - 0.9;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; k.S.box(g, 0.04, 2.2, 0.04, GOLD, B.x + Math.cos(a) * RR, 2.5, B.z + Math.sin(a) * RR, { edges: false }); }
    for (let i = 0; i < 28; i++) {
      const a = (i + 0.5) * Math.PI * 2 / 28;
      seg(a, RR, RR * 0.24, 0.05, 0.42, GOLD, 2.55, { edges: false });
      k.S.cyl(g, 0.06, 0.07, 0.32, BOT[i % 6], B.x + Math.cos(a) * RR, 2.6, B.z + Math.sin(a) * RR, 6, { edges: false });
      if (i % 2) k.S.cone(g, 0.08, 0.14, 0xe0f2fe, B.x + Math.cos(a) * (RR - 0.18), 2.3, B.z + Math.sin(a) * (RR - 0.18), 8, { edges: false }).rotation.x = Math.PI;
    }
    chandelier(k, g, B.x, 3.7, B.z, 1.0);
    k.sign(g, 'THE BAR', 1.6, 0.4, B.x, 3.25, B.z + RR + 0.25, { bg: '#0d0d0d', fg: '#c9a227' });
    // the wine station outside the gate, where waiters pick up wine
    const wx = B.x + B.r + 1.6, wz = B.z - 2.6;
    k.S.box(g, 0.8, 1.1, 0.8, LACQUER, wx, 0, wz - 0.75);
    for (let i = 0; i < 6; i++) k.S.cyl(g, 0.06, 0.06, 0.3, 0x7f1d1d, wx - 0.25 + (i % 3) * 0.25, 1.15 + Math.floor(i / 3) * 0.22, wz - 0.75, 6, { edges: false }).rotation.x = Math.PI / 2;
    k.sign(g, 'WINE', 0.9, 0.32, wx, 1.9, wz - 0.33, { bg: '#8b1a1a', fg: '#c9a227' });
  },
  dish(k, g, d, roll) {
    const steakM = (c, w = 0.42, dd = 0.3) => k.box(g, w, 0.1, dd, c, 0, 0.06, 0, { edges: false });
    if (d === 'ribeye' || d === 'strip') { steakM(0x7c3517); k.S.box(g, 0.1, 0.03, 0.24, 0x3b1d0e, 0.05, 0.12, 0, { edges: false }); }
    else if (d === 'filet') { k.S.cyl(g, 0.15, 0.15, 0.14, 0x6b2b12, 0, 0.05, 0, 10, { edges: false }); k.S.ball(g, 0.04, C.leaf, 0.2, 0.08, 0.1, { edges: false }); }
    else if (d === 'tomahawk') { steakM(0x7c3517, 0.5, 0.34); k.S.box(g, 0.4, 0.06, 0.06, 0xf5f0e1, 0.35, 0.1, -0.1, { edges: false }); }
    else if (d === 'wellington') { k.S.box(g, 0.42, 0.18, 0.22, 0xd29a4e, 0, 0.05, 0, { edges: false }); k.S.box(g, 0.1, 0.18, 0.18, 0x7c3517, 0.22, 0.05, 0, { edges: false }); }
    else if (d === 'lobster') { k.S.box(g, 0.4, 0.1, 0.16, 0xdc2626, 0, 0.05, 0, { edges: false }); k.S.ball(g, 0.05, 0xfde68a, 0.22, 0.08, 0.08, { edges: false }); }
    else if (d === 'shrimp') { k.S.cyl(g, 0.14, 0.08, 0.2, 0xe5e7eb, 0, 0.04, 0, 10, { edges: false }); for (const a of [0, 2, 4]) k.S.ball(g, 0.05, 0xf97316, Math.cos(a) * 0.13, 0.24, Math.sin(a) * 0.13, { edges: false }); }
    else if (d === 'caesar') { k.S.dome(g, 0.22, 0x65a30d, 0, 0.04, 0, 8, { edges: false }); }
    else if (d === 'onionsoup') { k.S.cyl(g, 0.18, 0.15, 0.16, 0x7c4a1e, 0, 0.04, 0, 10, { edges: false }); k.S.cyl(g, 0.17, 0.17, 0.03, 0xf2c94c, 0, 0.2, 0, 10, { edges: false }); }
    else if (d === 'tartare') { k.S.cyl(g, 0.14, 0.14, 0.08, 0xb91c1c, 0, 0.04, 0, 10, { edges: false }); k.S.ball(g, 0.05, 0xfde047, 0, 0.14, 0, { edges: false }); }
    else if (d === 'lava') { k.S.cyl(g, 0.12, 0.14, 0.18, 0x3b1d0e, 0, 0.04, 0, 10, { edges: false }); k.S.ball(g, 0.04, 0x7f1d1d, 0.14, 0.06, 0, { edges: false }); }
    else if (d === 'cheesecake') { k.S.box(g, 0.24, 0.14, 0.2, 0xfef3c7, 0, 0.04, 0, { edges: false }); k.S.box(g, 0.24, 0.03, 0.2, 0xd29a4e, 0, 0.04, 0, { edges: false }); }
    else if (d === 'brulee') { k.S.cyl(g, 0.17, 0.15, 0.08, C.paper, 0, 0.04, 0, 10, { edges: false }); k.S.cyl(g, 0.15, 0.15, 0.02, 0xd97706, 0, 0.12, 0, 10, { edges: false }); }
    else roll(0x7c3517);
  },
  // the sommelier's wine cart, in the salsa bar's spot
  salsa(k, person, def) {
    const g = new THREE.Group();
    k.S.box(g, 0.9, 1.0, 2.4, LACQUER, 0, 0.1, 0);
    k.S.box(g, 1.0, 0.06, 2.5, GOLD, 0, 1.1, 0, { edges: false });
    for (let i = 0; i < 5; i++) k.S.cyl(g, 0.07, 0.08, 0.4, i % 2 ? 0x7f1d1d : 0x14532d, 0, 1.16, -0.9 + i * 0.45, 6, { edges: false });
    for (const z of [-1.0, 1.0]) k.S.cyl(g, 0.12, 0.12, 0.1, C.ink, 0, 0, z, 8).rotation.z = Math.PI / 2;
    k.sign(g, 'SOMMELIER', 1.6, 0.36, 0, 1.9, 0, { bg: '#0d0d0d', fg: '#c9a227' }).rotation.y = Math.PI / 2;
    const p = person(def.shirt, { tie: true, hair: C.ink }); p.position.set(-0.85, 0, 0); p.rotation.y = Math.PI / 2; g.add(p);
    return { group: g, p };
  },
  // a jazz trio on a round stage beside the bar: grand piano, double bass and a singer
  music(k, person, def) {
    const g = new THREE.Group();
    k.S.cyl(g, 1.3, 1.35, 0.25, LACQUER, 0, 0, 0, 18);
    k.S.cyl(g, 1.32, 1.32, 0.03, GOLD, 0, 0.25, 0, 18, { edges: false });
    // the grand piano
    k.S.box(g, 1.1, 0.5, 0.8, LACQUER, -0.3, 0.75, -0.35);
    k.S.box(g, 1.1, 0.04, 0.3, C.paper, -0.3, 1.0, 0.1, { edges: false });
    for (const [x, z] of [[-0.75, -0.65], [0.15, -0.65], [-0.3, 0.0]]) k.S.box(g, 0.08, 0.5, 0.08, LACQUER, x, 0.25, z, { edges: false });
    const pianist = person(LACQUER, { tie: true, hair: C.ink }); pianist.position.set(-0.3, 0.28, 0.5); pianist.rotation.y = Math.PI; g.add(pianist);
    const bass = person(0x1f2937, { tie: true, hair: 0x5a3b22 }); bass.position.set(0.75, 0.28, 0.2); g.add(bass);
    k.S.box(bass, 0.4, 1.4, 0.2, 0x7c2d12, 0.3, 0.1, 0.35);
    const singer = person(RED, { hair: 0xc9a05a }); singer.position.set(0.3, 0.28, 0.85); g.add(singer);
    k.S.cyl(g, 0.02, 0.02, 1.4, C.ink, 0.3, 0.28, 1.15, 4, { edges: false });
    g.position.set(STAGE.x, 0, STAGE.z);
    return g;
  },
  decor(k, g, n, up = {}) {
    if (up.line2) { // the back kitchen line: a charcoal grill with its own hood, and a cold station
      const Z = -9.1;
      k.S.box(g, 2.2, 1.4, 1.3, 0x2a2a2a, -13.4, 0, Z);
      k.S.box(g, 2.2, 0.3, 1.3, 0x1f1f1f, -13.4, 1.42, Z);
      for (let i = 0; i < 7; i++) k.S.box(g, 0.05, 0.03, 1.1, 0xb91c1c, -14.25 + i * 0.28, 1.74, Z, { edges: false, emissive: 0x7a1500 });
      k.S.box(g, 2.4, 0.5, 1.2, C.steel, -13.4, 3.3, Z);
      k.S.box(g, 2.2, 1.4, 1.3, 0xd9dde3, -15.8, 0, Z);
      k.S.box(g, 2.0, 0.12, 1.2, 0xe0f2fe, -15.8, 1.42, Z);
      for (const dx of [-0.6, 0, 0.6]) k.S.ball(g, 0.14, dx < 0 ? C.leaf : 0xf97316, -15.8 + dx, 1.66, Z - 0.2, { edges: false });
    }
    const X0 = ROOM[0];
    // the waiting lounge: red leather sofas, gold-legged armchairs, a low gold table with a candle
    const [lx, lz] = LOUNGE_TABLE;
    k.S.cyl(g, 0.75, 0.75, 0.4, GOLD, lx, 0, lz, 16);
    k.S.cyl(g, 0.78, 0.78, 0.05, LACQUER, lx, 0.4, lz, 16, { edges: false });
    k.S.cyl(g, 0.06, 0.06, 0.24, C.paper, lx, 0.45, lz, 6, { edges: false });
    for (const [sx, face] of [[6.25, 1], [9.65, -1]]) {
      k.S.box(g, 0.9, 0.42, 3.4, RED, sx, 0, lz);
      k.S.box(g, 0.24, 0.6, 3.4, RED, sx - face * 0.45, 0.42, lz);
      for (const dz of [-1.75, 1.75]) k.S.box(g, 0.9, 0.62, 0.2, RED, sx, 0, lz + dz);
      k.S.box(g, 0.26, 0.05, 3.42, GOLD, sx - face * 0.45, 1.02, lz, { edges: false });
    }
    for (const az of [10.2, 15.4]) {
      const s = az < lz ? -1 : 1;
      k.S.box(g, 1.3, 0.42, 1.0, RED, lx, 0, az);
      k.S.box(g, 1.3, 0.62, 0.2, RED, lx, 0.42, az + s * 0.45);
      for (const dx of [-0.6, 0.6]) k.S.box(g, 0.08, 0.42, 0.08, GOLD, lx + dx, 0, az, { edges: false });
    }
    k.sign(g, 'LOUNGE', 1.4, 0.36, lx, 3.2, lz + 3.3, { bg: '#0d0d0d', fg: '#c9a227' });
    // the dry-aging cabinet by the kitchen door: glass front, beef hanging on hooks
    if (up.aging) {
      const ax = -0.6, az = KITCHEN_WALL + 0.3;
      k.S.box(g, 2.0, 2.6, 0.5, LACQUER, ax, 0, az);
      k.S.box(g, 1.8, 2.2, 0.04, 0x9fd8f5, ax, 0.2, az + 0.27, { edges: false, emissive: 0x3b0a0a });
      for (let i = 0; i < 3; i++) { k.S.box(g, 0.36, 0.8, 0.2, 0x7f1d1d, ax - 0.55 + i * 0.55, 1.1, az); k.S.box(g, 0.04, 0.3, 0.04, C.steel, ax - 0.55 + i * 0.55, 1.9, az, { edges: false }); }
      k.S.box(g, 2.04, 0.06, 0.54, GOLD, ax, 2.6, az, { edges: false });
      k.sign(g, 'DRY AGED', 1.5, 0.34, ax, 3.0, az + 0.3, { bg: '#0d0d0d', fg: '#c9a227' });
    }
    // the valet stand outside the front door, with a valet and a sports car waiting
    if (up.valet) {
      const [vx, vz] = VALET;
      k.S.box(g, 0.8, 1.2, 0.6, LACQUER, vx, 0, vz);
      k.S.box(g, 0.84, 0.06, 0.64, GOLD, vx, 1.2, vz, { edges: false });
      k.sign(g, 'VALET', 1.0, 0.3, vx, 1.6, vz + 0.32, { bg: '#8b1a1a', fg: '#c9a227' });
      for (let i = 0; i < 6; i++) k.S.box(g, 0.08, 0.14, 0.04, GOLD, vx - 0.3 + i * 0.12, 1.0, vz - 0.32, { edges: false });
      const car = new THREE.Group();
      k.S.box(car, 3.6, 0.6, 1.7, 0xb91c1c, 0, 0.3, 0);
      k.S.box(car, 1.8, 0.5, 1.5, 0x111111, -0.2, 0.9, 0);
      for (const [x, z] of [[-1.2, -0.85], [-1.2, 0.85], [1.2, -0.85], [1.2, 0.85]]) { const w = k.cyl(car, 0.32, 0.32, 0.2, 0x111111, x, 0, z, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.32; }
      car.position.set(vx + 3.2, 0, vz + 0.4);
      g.add(car);
    }
    if (n >= 1) {
      // red velvet drapes with gold tiebacks down the left wall, and urns of greenery at the corners
      for (const z of [3.4 - 3.4, 3.4 + 3.4, 10.4, 14.8, 19.2]) {
        k.S.box(g, 0.12, 3.4, 0.9, RED, X0 + 0.15, 0.6, z - 0.55, { edges: false });
        k.S.box(g, 0.12, 3.4, 0.9, RED, X0 + 0.15, 0.6, z + 0.55, { edges: false });
        k.S.box(g, 0.16, 0.12, 2.0, GOLD, X0 + 0.15, 4.0, z, { edges: false });
      }
      for (const [x, z] of [[-34.4, KITCHEN_WALL + 0.9], [-34.4, FRONT - 0.9], [7.4, FRONT - 0.9], [-17.4, KITCHEN_WALL + 0.9]]) urn(k, g, x, z);
    }
    if (n >= 2) {
      // gold-framed portraits on the back of the kitchen wall's gold strip, and gold sconces round the bar
      for (let x = -33; x < 10; x += 6) if (Math.abs(x - 4) > 1.6) {
        k.S.box(g, 1.0, 1.2, 0.06, GOLD, x + 1.5, 0.75, KITCHEN_WALL + 0.24, { edges: false });
        k.S.box(g, 0.85, 1.05, 0.04, [0x3b0a0a, 0x1e293b, 0x14532d][Math.abs(x) % 3], x + 1.5, 0.82, KITCHEN_WALL + 0.27, { edges: false });
      }
    }
    if (n >= 3) {
      for (const [x, z] of [...BOOTHS, ...LONGS]) chandelier(k, g, x, 4.2, z, 0.6);
    }
  },
};
