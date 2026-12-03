import * as THREE from 'three';
import { C } from './kit.js';
import { CANTINA } from './restaurant.js';

// The Trattoria: the hotel's Italian restaurant with a cocktail bar. It plays like the Cantina
// (same room, same jobs) and follows the city's day, which the Cantina keeps.

const DISHES = {
  margherita: { name: 'Margherita', price: 14, time: 6, station: 'pizza', w: 3 },
  spaghetti:  { name: 'Spaghetti',  price: 12, time: 5, station: 'pasta', w: 3 },
  bruschetta: { name: 'Bruschetta', price: 8,  time: 3, station: 'cold',  w: 2 },
  lasagna:    { name: 'Lasagna',    price: 20, time: 8, station: 'pizza', w: 2,   cost: 600,  blurb: 'Baked in the wood oven' },
  risotto:    { name: 'Risotto',    price: 22, time: 9, station: 'pasta', w: 1.8, cost: 800,  blurb: 'Slow-stirred on the pasta range' },
  ossobuco:   { name: 'Ossobuco',   price: 32, time: 10, station: 'grill', w: 1.4, cost: 1200, blurb: 'Big ticket, braised on the grill' },
};
const ADDONS = {
  espresso: { name: 'Espresso',   price: 4, cost: 300, chance: 0.5,  blurb: 'Added to bills after the meal' },
  tiramisu: { name: 'Tiramisu',   price: 7, cost: 450, chance: 0.35, blurb: 'Dessert add-on' },
  wine:     { name: 'House wine', price: 9, cost: 700, chance: 0.3,  blurb: 'A glass of red with dinner' },
};
// Hotel guests come down to eat, so there are more of them here than at the Cantina.
const GUESTS = {
  regular:  { name: 'Regular',     sizes: [1, 2], w: 8,   drain: 1,    tip: 1,    eat: 1 },
  business: { name: 'Business',    sizes: [1],    w: 4,   drain: 1.5,  tip: 1.8,  eat: 0.6 },
  family:   { name: 'Family',      sizes: [3, 4], w: 3,   drain: 1,    tip: 1,    eat: 1.3, needs: 'booth' },
  senior:   { name: 'Seniors',     sizes: [2],    w: 2.5, drain: 0.55, tip: 1.2,  eat: 1.7 },
  critic:   { name: 'Food critic', sizes: [1],    w: 0.6, drain: 1.4,  tip: 1,    eat: 1 },
  tourist:  { name: 'Hotel guest', sizes: [1, 2], w: 7,   drain: 1,    tip: 1.4,  eat: 1 },
};
const RECIPE_ORDER = ['espresso', 'tiramisu', 'wine', 'lasagna', 'risotto', 'ossobuco'];

const svg = body => `<svg viewBox="0 0 24 24" width="20" height="20">${body}</svg>`;
const ICON = {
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
  { id: 'server', name: 'Waiter', role: 'Takes orders, carries plates out in pairs, collects cash', cost: [300, 600, 1000], wage: 25, kind: 'job', shirt: C.ink },
  { id: 'host', name: 'Maître d\'', role: 'Seats waiting guests at a table that fits', cost: [250], wage: 20, kind: 'job', shirt: 0x1e3a5f },
  { id: 'cook', name: 'Cook', role: 'Starts orders at free stations', cost: [400, 800], wage: 30, kind: 'job', shirt: C.paper },
  { id: 'prep', name: 'Prep cook', role: 'Support: cooking is 30% faster', cost: [500], wage: 25, kind: 'support', after: 'cook', shirt: C.green },
  { id: 'busboy', name: 'Busboy', role: 'Clears tables, washes dishes by hand and loads the dishwasher', cost: [300, 600], wage: 20, kind: 'job', shirt: 0x64748b },
  { id: 'bartender', name: 'Bartender', role: 'Mixes cocktails for everyone at the bar, a little faster than you', cost: [1200], wage: 35, kind: 'job', shirt: 0x7c2d12 },
  { id: 'salsa', name: 'Bread station', role: 'Support: warm focaccia and olive oil at every table make all sales 5% bigger, drinks included. Not needed for the manager', cost: [3500], wage: 50, kind: 'support', shirt: C.orange },
  { id: 'mariachi', name: 'Violinist', role: 'Support: guests stay patient 30% longer', cost: [700], wage: 30, kind: 'support', shirt: C.ink },
  { id: 'manager', name: 'Manager', role: 'Runs the place: seats, serves, mixes drinks, cooks, buses, washes and reorders ingredients', cost: [3000], wage: 90, kind: 'boss', shirt: 0x14532d },
];

const BOOTHS = [[5.0, -2.4], [5.0, 2.9]];
const BOOTH_COST = [400, 700];

const STOOLS = [4, 6, 8];
const EXTRA_UPGRADES = [
  { id: 'stools', name: 'More bar stools', cost: [600, 1400], sub: n => `${STOOLS[n]} stools at the cocktail bar`, next: n => `${STOOLS[n + 1]} stools` },
  { id: 'cocktails', name: 'Signature cocktails', cost: [800, 1800, 3500], sub: n => `Drinks sell for $${10 + 3 * n}${n ? ', and guests stay for more rounds' : ''}`, next: n => `$${13 + 3 * n} drinks` },
];

const OLIVE = 0x7d8f5a, LEMON = 0xfde047, MARBLE = 0xf1f1ee;
function potTree(k, g, x, z, s, fruit) {
  k.cyl(g, 0.38 * s, 0.3 * s, 0.5 * s, C.terracotta, x, 0, z, 8);
  k.cyl(g, 0.07 * s, 0.09 * s, 0.9 * s, C.trunk, x, 0.5 * s, z, 6);
  k.ball(g, 0.62 * s, fruit ? C.leafDark : OLIVE, x, 1.65 * s, z);
  if (fruit) for (const [dx, dy, dz] of [[0.4, 0.1, 0.3], [-0.35, -0.1, 0.35], [0.1, 0.35, -0.4], [-0.3, 0.25, -0.2]])
    k.ball(g, 0.1 * s, fruit, x + dx * s, (1.65 + dy) * s, z + dz * s, { edges: false });
}

export const TRATTORIA = {
  ...CANTINA,
  id: 'trattoria', title: 'Trattoria', ownsDay: false, farm: false, bar: true,
  store: S => (S.trattoria ||= { open: true }),
  DISHES, ADDONS, GUESTS, RECIPE_ORDER, ICON, STAFF, STATIONS, BOOTHS, BOOTH_COST,
  decorNames: ['Lemon trees', 'Tricolore banners', 'Chandeliers'],
  extraUpgrades: EXTRA_UPGRADES,
  floor: [0xb9824f, 0xe8d3b0], wall: 0xf1e4c8, trim: 0x4d6b2f, bg: 0xf3ead8,
  openSign: 'APERTO', openBg: '#15803d', menuTitle: 'MENU',
  buyCost: () => 30,
  supplierNote: 'Fine Italian ingredients come from the city supplier',
  // a pergola of beams and vines over the dining room
  ceiling(k, room) {
    for (let x = -10.4; x <= 10.5; x += 3.5) k.box(room, 0.18, 0.18, 15.4, C.wood, x, 4.6, 2.2);
    for (const z of [-3.2, 2.2, 7.4]) k.box(room, 23.4, 0.14, 0.14, C.woodLight, 0, 4.78, z);
    for (let i = 0; i < 40; i++) {
      const x = -10.4 + (i % 7) * 3.5, z = -4.5 + ((i * 37) % 140) / 10;
      k.ball(room, 0.22 + (i % 3) * 0.06, i % 2 ? C.leaf : C.leafDark, x + ((i * 13) % 5 - 2) * 0.12, 4.62, z, { edges: false });
    }
  },
  stations(k, room, Z) {
    // wood-fired pizza oven
    k.box(room, 2.6, 0.3, 1.3, 0xa16207, -9.4, 1.42, Z);
    k.dome(room, 1.0, C.terracotta, -9.4, 1.72, Z, 12);
    k.box(room, 0.75, 0.48, 0.05, 0x1f1206, -9.4, 1.74, Z + 0.98, { edges: false, emissive: 0x7a2a00 });
    k.cyl(room, 0.16, 0.18, 1.0, 0x7c3a1d, -9.4, 2.6, Z - 0.2, 8);
    // pasta range: two big pots
    for (const x of [-6.8, -5.6]) {
      k.cyl(room, 0.45, 0.42, 0.55, C.steel, x, 1.42, Z, 12);
      k.cyl(room, 0.4, 0.4, 0.03, 0xdbeafe, x, 1.96, Z, 12, { edges: false });
    }
    // grill
    k.box(room, 2.0, 0.3, 1.2, 0x3a3a3a, -3.0, 1.42, Z);
    for (let i = 0; i < 6; i++) k.box(room, 0.05, 0.03, 1.0, 0x7f1d1d, -3.75 + i * 0.3, 1.73, Z, { edges: false, emissive: 0x551100 });
    // antipasti counter: marble, tomatoes, basil and bread
    k.box(room, 2.2, 0.08, 1.2, MARBLE, 0.2, 1.42, Z);
    for (const x of [-0.5, -0.2, 0.1]) k.ball(room, 0.13, C.red, x, 1.62, Z - 0.2, { edges: false });
    k.ball(room, 0.16, C.leaf, 0.5, 1.6, Z - 0.2, { edges: false });
    k.box(room, 0.8, 0.22, 0.3, 0xe0a85a, 0.5, 1.5, Z + 0.25);
  },
  plants(k, room) {
    potTree(k, room, -11.3, -5.2, 0.9);
    potTree(k, room, 11.4, -5.3, 0.9);
  },
  dish(k, g, d, roll) {
    if (d === 'margherita') {
      k.cyl(g, 0.34, 0.34, 0.06, 0xf6c768, 0, 0.04, 0, 14, { edges: false });
      k.cyl(g, 0.28, 0.28, 0.02, C.red, 0, 0.1, 0, 14, { edges: false });
      for (const [x, z] of [[-0.1, -0.08], [0.12, 0.06], [-0.02, 0.15]]) k.ball(g, 0.06, C.paper, x, 0.13, z, { edges: false });
    } else if (d === 'spaghetti') {
      k.dome(g, 0.26, 0xf3d27a, 0, 0.04, 0, 10, { edges: false });
      k.ball(g, 0.1, C.red, 0, 0.3, 0, { edges: false });
    } else if (d === 'bruschetta') {
      for (const z of [-0.16, 0, 0.16]) {
        k.box(g, 0.42, 0.06, 0.12, 0xe0a85a, 0, 0.04, z, { edges: false });
        k.box(g, 0.34, 0.04, 0.09, C.red, 0, 0.1, z, { edges: false });
      }
    } else if (d === 'lasagna') {
      [0xf6dca0, C.red, 0xf6dca0, C.red, 0xf6dca0].forEach((c, i) => k.box(g, 0.42, 0.05, 0.32, c, 0, 0.04 + i * 0.05, 0, { edges: false }));
    } else if (d === 'risotto') {
      k.dome(g, 0.27, 0xf3e3b0, 0, 0.04, 0, 10, { edges: false });
      k.ball(g, 0.05, C.leaf, 0.08, 0.27, 0.05, { edges: false });
    } else if (d === 'ossobuco') {
      k.cyl(g, 0.24, 0.26, 0.14, 0x8a4b25, 0, 0.04, 0, 10, { edges: false });
      k.cyl(g, 0.08, 0.08, 0.04, C.paper, 0, 0.18, 0, 8, { edges: false });
    } else roll(0xe0a85a);
  },
  // the bread station, in the salsa bar's spot
  salsa(k, person, def) {
    const g = new THREE.Group();
    k.box(g, 0.9, 1.1, 2.6, 0x7c4a2a, 0, 0, 0);
    k.box(g, 1.0, 0.1, 2.7, MARBLE, 0, 1.1, 0);
    for (const z of [-0.8, -0.1]) k.box(g, 0.45, 0.22, 0.5, 0xd29a4e, 0, 1.2, z);
    k.cyl(g, 0.08, 0.1, 0.45, 0x65a30d, 0, 1.2, 0.55, 8);
    k.cyl(g, 0.22, 0.2, 0.08, C.paper, 0, 1.2, 0.95, 10);
    k.sign(g, 'PANE', 1.2, 0.4, 0, 1.9, 0, { bg: '#4d6b2f', fg: '#fffdf7' }).rotation.y = Math.PI / 2;
    const p = person(def.shirt, { apron: true }); p.position.set(-0.85, 0, 0); p.rotation.y = Math.PI / 2; g.add(p);
    return { group: g, p };
  },
  // a violinist on a little round stage by the windows
  music(k, person, def) {
    const g = new THREE.Group();
    k.cyl(g, 0.8, 0.85, 0.25, C.wood, 0, 0, 0, 14);
    const m = person(def.shirt, { tie: true, hair: 0x5a3b22 });
    m.position.set(0, 0.25, 0); g.add(m);
    const v = k.box(m, 0.18, 0.5, 0.12, 0x9a3412, 0.3, 1.55, 0.25); v.rotation.z = -0.9;
    const bow = k.box(m, 0.03, 0.7, 0.03, C.paper, 0.05, 1.55, 0.4, { edges: false }); bow.rotation.z = 1.1;
    g.position.set(-10.9, 0, 5.0); g.rotation.y = 0.9;
    return g;
  },
  decor(k, g, n) {
    if (n >= 1) for (const x of [1.4, 4.4, 7.2]) potTree(k, g, x, 9.3, 0.85, LEMON);
    if (n >= 2) {
      // green, white and red banners on the left wall
      [-1.45, 8.8].forEach(z => {
        [0x15803d, C.paper, C.redDark].forEach((c, i) => k.box(g, 0.06, 1.9, 0.3, c, -11.94, 2.3, z - 0.3 + i * 0.3, { edges: false }));
        k.box(g, 0.08, 0.06, 1.0, C.wood, -11.92, 4.25, z, { edges: false });
      });
    }
    if (n >= 3) {
      // brass chandeliers with candles over the tables
      for (const [x, z] of [[-9.4, -0.1], [-4.8, -0.1], [-0.2, -0.1], [5.0, 0.25]]) {
        k.box(g, 0.03, 0.75, 0.03, C.ink, x, 3.85, z, { edges: false });
        k.cyl(g, 0.55, 0.45, 0.08, C.gold, x, 3.8, z, 12);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          k.cyl(g, 0.04, 0.04, 0.16, C.paper, x + Math.cos(a) * 0.45, 3.88, z + Math.sin(a) * 0.45, 5, { edges: false });
          k.ball(g, 0.05, 0xfde68a, x + Math.cos(a) * 0.45, 4.08, z + Math.sin(a) * 0.45, { edges: false, emissive: 0xb45309 });
        }
      }
    }
  },
};
