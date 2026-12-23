import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit, mat, whoRows } from './kit.js';
import { branchKiosk } from './kiosk.js';

// ---------- the Aquarium ----------
// Its own little island: every exhibit is a building round a fountain park, joined in tour
// order by glass walkways, with a back room for food prep, medicine and deliveries. Click a
// building to go inside it. It is a plate-spinning venue: every tank's food and water drain,
// and you walk (back room for a bucket, then out to the tank) to keep them up, buy exhibits,
// then fill them from the collection book. Species get sick from neglect, and die only when
// the condition you bought them under stops being true.
const money = n => `$${Math.round(n).toLocaleString('en-US')}`;
// visitors stroll through an exhibit a little slower than they walk between them: slow enough to look, quick enough
// that a whole tour fits in a day
const ROOM_PACE = 3.2; // brisk enough that a full tour of every exhibit fits in a day
const ROOM_FULL = 60; // an exhibit holds 60 before people move on
// where visitors head from the Entrance hall, in percent (exhibits not yet owned drop out)
const HUB_PICK = [['reef', 30], ['jelly', 20], ['deep', 20], ['show', 20], ['cafe', 10]];
const MAX_VIS = 1000; // the most visitors inside at once, with every exhibit open; each exhibit opens up its share
const TICKET = 8;     // the entry ticket at the desk (before extra exhibits raise it)
const DAY = 150;                      // seconds in a city day: a failing species has one day
const STOCK0 = 12, STOCK_MAX = 20, STOCK_BIG = 40;
const FISH_ORDER = { n: 10, price: 300 };
const SEAT_COST = [1500, 4000];
const PARK_SEAT_COST = [2000, 5000];
const SHOW_EVERY = 70;                // seconds between shows
const D2R = Math.PI / 180;

// the tour, in order; the back room sits off the shark tunnel and is not on the visitor route
const TOUR = [
  { id: 'lobby', name: 'Entrance hall', a: 45, rb: 6.5, roof: 0x0ea5e9, park: true },
  { id: 'reef', name: 'Reef gallery', a: 82, rb: 5.5, roof: 0xf472b6, price: 0 },
  { id: 'touch', name: 'Touch pool', a: 116, rb: 5, roof: 0xfb923c, price: 4000 },
  { id: 'jelly', name: 'Jellyfish tower', a: 150, rb: 4.6, roof: 0xa78bfa, price: 9000, park: true },
  { id: 'cold', name: 'Cold waters', a: 185, rb: 5.5, roof: 0x7dd3fc, price: 14000 },
  { id: 'shark', name: 'Shark tunnel', a: 222, rb: 7.5, roof: 0x1d4ed8, price: 25000, big: true, needs: 'hospital', needName: 'the Hospital' },
  { id: 'deep', name: 'Deep ocean hall', a: 262, rb: 7, roof: 0x1e40af, price: 50000, big: true, park: true, needs: 'zoo', needName: 'the Zoo' },
  { id: 'ship', name: 'Shipwreck Lagoon', a: 300, rb: 7.5, roof: 0x92400e, price: 80000, big: true, needs: 'cruise', needName: 'the Harbor' },
  { id: 'show', name: 'Show arena', a: 336, rb: 6, roof: 0xf97316, price: 30000, needs: 'stadium', needName: 'the Stadium', park: true },
  { id: 'gift', name: 'Gift shop', a: 12, rb: 4, roof: 0xf472b6 },
];
const R = 28;
for (const b of TOUR) { b.ang = b.a * D2R; b.x = R * Math.cos(b.ang); b.z = R * Math.sin(b.ang); }
const BACK = { id: 'back', name: 'Back room', ang: 205 * D2R, rb: 6 };
BACK.x = 41 * Math.cos(BACK.ang); BACK.z = 41 * Math.sin(BACK.ang);
const byId = Object.fromEntries([...TOUR, BACK].map(b => [b.id, b]));
const EXHIBITS = TOUR.filter(b => b.price != null);          // rooms with a tank to keep
const TANKS = EXHIBITS.map(b => b.id);

// species: the first in each exhibit is the starter (no condition, never dies)
// buy(A) says whether the condition is met; live(A) is checked while you own it (defaults to buy)
const SPECIES = {
  reef: [
    { id: 'clown', name: 'Clownfish', price: 1500, draw: 1 },
    { id: 'tang', name: 'Blue tang', price: 2500, draw: 1.2 },
    { id: 'seahorse', name: 'Seahorse', price: 4000, draw: 1.6, cond: 'Water above 70% for 2 days', buy: A => A.days.reef?.w70 >= 2, prog: A => [A.days.reef?.w70 || 0, 2, 'days'], live: A => A.tank.reef.water > 0.4, liveText: 'Reef water above 40%' },
    { id: 'clam', name: 'Giant clam', price: 3500, draw: 1.4, cond: 'An Aquarist hired in this wing', buy: A => A.wing?.reef?.aquarist > 0 },
    { id: 'moray', name: 'Moray eel', price: 8000, draw: 2.4, cond: 'The Zoo unlocked', zoo: true },
  ],
  touch: [
    { id: 'star', name: 'Starfish', price: 800, draw: 0.8 },
    { id: 'hermit', name: 'Hermit crab', price: 1200, draw: 1 },
    { id: 'horseshoe', name: 'Horseshoe crab', price: 2000, draw: 1.3, cond: 'Aquarium rated 3.5★ or more', buy: A => A.stars >= 3.5, live: A => A.stars >= 3, liveText: 'Aquarium rating 3★ or more' },
    { id: 'lobster', name: 'Blue lobster', price: 3000, draw: 1.8, cond: 'Touch pool water above 70% for 2 days', buy: A => A.days.touch?.w70 >= 2 || !!A.lobsterReady, prog: A => [A.days.touch?.w70 || 0, 2, 'days'] },
    { id: 'ray', name: 'Stingray', price: 5000, draw: 2.2, cond: 'A Security guard hired and the Zoo unlocked', zoo: true, buy: A => A.staff.security > 0 },
  ],
  jelly: [
    { id: 'moon', name: 'Moon jelly', price: 2000, draw: 1.2 },
    { id: 'nettle', name: 'Sea nettle', price: 3500, draw: 1.5, cond: 'A Water chemist hired in this wing', buy: A => A.wing?.jelly?.chemist > 0 },
    { id: 'upside', name: 'Upside-down jelly', price: 3000, draw: 1.4, cond: 'Better filters upgrade', buy: A => A.up.filters > 0 },
    { id: 'mane', name: "Lion's mane", price: 6000, draw: 2, cond: '3 days with no sick species in the room', buy: A => A.days.jelly?.clean >= 3, prog: A => [A.days.jelly?.clean || 0, 3, 'days'], live: A => !SPECIES.jelly.some(s => A.sp[s.id]?.sick > 40), liveText: 'No species sick in the room for long' },
    { id: 'comb', name: 'Glowing comb jelly', price: 9000, draw: 2.6, cond: 'The Zoo unlocked', zoo: true },
  ],
  cold: [
    { id: 'penguin', name: 'Penguin', price: 3000, draw: 1.6, performer: true },
    { id: 'puffin', name: 'Puffin', price: 4000, draw: 1.5, cond: 'Chiller upgrade', buy: A => A.up.chiller > 0 },
    { id: 'seal', name: 'Harbor seal', price: 5000, draw: 1.8, cond: 'Show arena owned', buy: A => !!A.ex.show, performer: true },
    { id: 'otter', name: 'Sea otter', price: 6000, draw: 2.2, cond: 'Food above 70% for 3 days', buy: A => A.days.cold?.f70 >= 3, prog: A => [A.days.cold?.f70 || 0, 3, 'days'], live: A => A.tank.cold.food > 0.4, liveText: 'Cold waters food above 40%', performer: true },
    { id: 'leopard', name: 'Leopard seal', price: 12000, draw: 3, cond: 'The Zoo unlocked', zoo: true, performer: true },
  ],
  shark: [
    { id: 'nurse', name: 'Nurse shark', price: 5000, draw: 2 },
    { id: 'turtle', name: 'Sea turtle', price: 6000, draw: 2.2, cond: 'A Vet hired in this wing', buy: A => A.wing?.shark?.vet > 0 },
    { id: 'zebra', name: 'Zebra shark', price: 6500, draw: 2.2, cond: 'A Water chemist hired in this wing', buy: A => A.wing?.shark?.chemist > 0 },
    { id: 'hammer', name: 'Hammerhead', price: 9000, draw: 2.8, cond: 'A Diver hired in this wing', buy: A => A.wing?.shark?.diver > 0 },
    { id: 'saw', name: 'Sawfish', price: 11000, draw: 3, cond: '250 visitors through the tunnel', buy: A => (A.seen.shark || 0) >= 250, prog: A => [A.seen.shark || 0, 250] },
    { id: 'white', name: 'Great white', price: 20000, draw: 4, cond: 'The Zoo unlocked', zoo: true },
  ],
  deep: [
    { id: 'manta', name: 'Manta ray', price: 10000, draw: 3 },
    { id: 'mola', name: 'Ocean sunfish', price: 12000, draw: 3.2, cond: 'A Tour guide hired', buy: A => A.staff.guide > 0 },
    { id: 'grouper', name: 'Giant grouper', price: 14000, draw: 3.4, cond: 'Every other exhibit owned', buy: A => ['reef', 'touch', 'jelly', 'cold', 'shark'].every(id => A.ex[id]) },
    { id: 'angler', name: 'Anglerfish', price: 9000, draw: 2.8, cond: 'Deep hall water above 70% for 3 days', buy: A => A.days.deep?.w70 >= 3, prog: A => [A.days.deep?.w70 || 0, 3, 'days'], live: A => A.tank.deep.water > 0.4, liveText: 'Deep hall water above 40%' },
    { id: 'squid', name: 'Giant squid', price: 22000, draw: 4.2, cond: '500 visitors through the Deep ocean hall', buy: A => (A.seen.deep || 0) >= 500, prog: A => [A.seen.deep || 0, 500] },
    { id: 'whale', name: 'Whale shark', price: 30000, draw: 5, cond: 'The Zoo unlocked and a 4.5★ Aquarium', zoo: true, buy: A => A.stars >= 4.5, live: A => A.stars >= 4, liveText: 'Aquarium rating 4★ or more' },
  ],
  ship: [
    { id: 'lion', name: 'Lionfish', price: 8000, draw: 3 },
    { id: 'barra', name: 'Barracuda', price: 10000, draw: 3.2 },
    { id: 'jacks', name: 'Yellowtail jacks', price: 9000, draw: 3, cond: 'A Diver hired in this wing', buy: A => A.wing?.ship?.diver > 0 },
    { id: 'octo', name: 'Giant Pacific octopus', price: 15000, draw: 4, cond: 'Every other exhibit page complete', buy: A => ['reef', 'touch', 'jelly', 'cold', 'shark', 'deep'].every(id => SPECIES[id].every(s => A.sp[s.id])) },
    { id: 'oar', name: 'Oarfish', price: 25000, draw: 5, cond: 'The Zoo unlocked', zoo: true },
  ],
  show: [
    { id: 'sealion', name: 'Sea lion', price: 6000, draw: 2, performer: true },
    { id: 'dolphin', name: 'Bottlenose dolphin', price: 15000, draw: 3.5, cond: 'A Show host hired', buy: A => A.staff.host > 0, performer: true },
    { id: 'orca', name: 'Orca', price: 40000, draw: 5.5, cond: 'Dolphins owned and the Zoo unlocked', zoo: true, buy: A => !!A.sp.dolphin, performer: true },
  ],
};
const SP = {}; for (const ex in SPECIES) SPECIES[ex].forEach((s, i) => { s.ex = ex; s.starter = i === 0; SP[s.id] = s; });

// things to dress up the entrance hall: each draws more visitors or earns more per visitor
// gift shop upgrades: everyone who leaves through the shop goes home happier, which lifts the Aquarium rating
const GIFT_UPS = [
  { id: 'plush', name: 'Plush toy wall', price: 6000, sub: 'Visitors leave a little happier', happy: 0.03 },
  { id: 'craft', name: "Kids' craft corner", price: 12000, sub: 'Visitors leave happier', happy: 0.04 },
  { id: 'books', name: 'Ocean books and posters', price: 20000, sub: 'Visitors leave happier, and spend $2 more on souvenirs', happy: 0.03 },
  { id: 'lamps', name: 'Glowing jellyfish lamp display', price: 35000, sub: 'Visitors leave much happier', happy: 0.05 },
];
const HALL_DECOR = [
  { id: 'banners', name: 'Welcome banners and balloons', price: 1200, sub: '8% more visitors come in' },
  { id: 'statue', name: 'Giant octopus statue', price: 3000, sub: '10% more visitors, and tickets are $1 more' },
  { id: 'photo', name: 'Souvenir photo booth', price: 4500, sub: '40% of ticket buyers buy a $6 photo' },
  { id: 'arch', name: 'Coral archway with bubble lights', price: 8000, sub: '12% more visitors, and people wait 30% longer in the ticket line' },
];
const AQ_STAFF = [
  { id: 'clerk', name: 'Ticket clerk', role: 'Sells tickets at the entrance desk. Up to 3 clerks work the desk side by side', cost: [600, 1200, 2000], wage: 15 },
  { id: 'ccash', name: 'Café cashier', role: 'Takes orders at the Reef café till', cost: [700], wage: 14, cafe: true },
  { id: 'ccook', name: 'Café cook', role: 'Cooks Reef café orders on the grills', cost: [800, 1300], wage: 16, cafe: true },
  { id: 'cjan', name: 'Café janitor', role: 'Clears and wipes the Reef café tables', cost: [500], wage: 12, cafe: true },
  { id: 'ctruck', name: 'Café trucker', role: 'Drives fresh Farm produce to the Reef café: every order is $2 more, and the farm-fresh menu brings more diners', cost: [1000], wage: 16, cafe: true, needsFarm: true },
  { id: 'ftruck', name: 'Farm trucker', role: 'Brings fish feed from the Animal Farm\'s mill at $12 a bucket instead of $30, and carries it into the freezer. The fish truck is only called when the mill can\'t keep up', cost: [1500], wage: 20, needsAF: true, extra: true },
  { id: 'buyer', name: 'Food buyer', role: 'Orders fish on their own whenever the freezer runs low (20% cheaper) and carries the crates in from the dock', cost: [1200], wage: 18 },
  { id: 'guide', name: 'Tour guide', role: 'Walks with groups: visitors enjoy the visit more', cost: [1200], wage: 18, support: true },
  { id: 'security', name: 'Security guard', role: 'Stops glass-tappers before they stress the animals', cost: [1600], wage: 22 },
  { id: 'host', name: 'Show host', role: 'Runs the shows in the arena', cost: [3000], wage: 35, needs: 'show' },
  { id: 'manager', name: 'Aquarium manager', role: 'Fills in wherever needed: tickets, sick animals, hungry or dirty tanks, tappers, the fish truck and shows', cost: [8000], wage: 110, boss: true },
];
// every wing (exhibit) has its own team: hired from inside that wing, they only look after it
const WING_STAFF = [
  { id: 'aquarist', name: 'Aquarist', role: 'Feeds this wing\'s tank and cleans it when it is a small one', cost: 700, wage: 16 },
  { id: 'diver', name: 'Diver', role: 'Cleans this wing\'s tank from the inside, big or small', cost: 1500, wage: 26 },
  { id: 'vet', name: 'Vet', role: 'Treats this wing\'s sick animals', cost: 2200, wage: 32 },
  { id: 'chemist', name: 'Water chemist', role: 'Water drains 30% slower here, and they top up the tank when a species is failing', cost: 1800, wage: 28 },
];
const UPGRADES = [
  { id: 'kiosk', name: 'Ticket kiosk', price: 2500, sub: 'Sells a ticket every 3.5 s when nobody is at the desk' },
  { id: 'filters', name: 'Better filters', price: 4000, sub: 'Water drains 25% slower in every tank' },
  { id: 'freezer', name: 'Walk-in freezer', price: 2500, sub: `Holds ${STOCK_BIG} buckets of fish instead of ${STOCK_MAX}` },
  { id: 'chiller', name: 'Chiller', price: 3000, sub: 'Colder water in Cold waters: puffins can live there', needs: 'cold' },
  { id: 'splash', name: 'Splash zone', price: 5000, sub: '$2 more for every seat at a show', needs: 'show' },
  { id: 'screen', name: 'Big screen', price: 6000, sub: '25% more people come to each show', needs: 'show' },
  { id: 'online', name: 'Online ticketing', price: 750000, sub: '8 in 10 visitors buy their tickets online and walk straight past the ticket line', venue: 'airport', venueName: 'the Airport' },
];
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const SKINS = [0xe0ac69, 0xc68642, 0xf1c27d, 0x8d5524];
const SHIRTS = [0xf4726b, 0x38bdf8, 0xfacc15, 0x34d399, 0xa78bfa, 0xfb923c, 0xf472b6, 0xe2e8f0];
const V = (x, z) => new THREE.Vector3(x, 0, z);
const V2 = (x, z) => new THREE.Vector2(x, z);

export function createAquarium(game) {
  const S = game.state;
  S.aquarium = { ex: { reef: 1 }, sp: { clown: { sick: 0 } }, staff: {}, up: {}, seats: {}, stars: 2.5, total: 0, stock: STOCK0,
    tank: {}, days: {}, seen: {}, best: 0, ...(S.aquarium || {}) };
  const A = S.aquarium;
  for (const s of AQ_STAFF) A.staff[s.id] ??= 0;
  // wing teams; older saves had one city-wide team: spread it over the open wings
  if (!A.wing) {
    A.wing = {};
    const open = TANKS.filter(id => A.ex[id]);
    const give = (role, ids) => ids.forEach(id => { (A.wing[id] ||= {})[role] = 1; });
    give('aquarist', open.slice(0, A.staff.aquarist || 0));
    if (A.staff.diver) give('diver', [open.find(id => byId[id].big) || open[0]]);
    if (A.staff.vet) give('vet', [open[0]]);
    if (A.staff.chemist) give('chemist', [open[0]]);
    // animals bought under the old city-wide team keep the keeper their condition needs
    for (const [sp, ex, role] of [['clam', 'reef', 'aquarist'], ['nettle', 'jelly', 'chemist'], ['turtle', 'shark', 'vet'], ['zebra', 'shark', 'chemist'], ['hammer', 'shark', 'diver'], ['jacks', 'ship', 'diver']])
      if (A.sp[sp] && A.staff[role]) (A.wing[ex] ||= {})[role] = 1;
  }
  for (const id of TANKS) { A.wing[id] ||= {}; for (const w of WING_STAFF) A.wing[id][w.id] ??= 0; }
  const syncTotals = () => { for (const w of WING_STAFF) A.staff[w.id] = TANKS.reduce((a, id) => a + (A.wing[id][w.id] || 0), 0); };
  syncTotals();
  // grand opening: the whole city wants to see the new aquarium for its first days
  if (A.opening == null) A.opening = 720;
  A.hall ||= {}; A.gup ||= {};
  A.buzz ??= 0; // seconds of "new arrival" buzz: more visitors after you add something
  for (const u of UPGRADES) A.up[u.id] ??= 0;
  for (const id of TANKS) A.tank[id] ??= { food: 1, water: 1 };
  for (const id in A.sp) A.sp[id] = { sick: 0, fail: 0, ...A.sp[id] };
  const owned = id => !!A.ex[id];
  const ownedSp = ex => SPECIES[ex].filter(s => A.sp[s.id]);
  const healthy = ex => ownedSp(ex).filter(s => !A.sp[s.id].sick);
  const unlocked = id => !!game.isUnlocked?.(id);
  // how close you are to a counted condition, e.g. " · 123 / 250 so far"
  const progText = s => { if (!s.prog) return ''; const [have, need, unit] = s.prog(A); const h = Math.min(have, need);
    return ` <span class="cnt">&middot; ${h.toLocaleString()} / ${need.toLocaleString()}${unit ? ' ' + unit : ''} so far</span><div class="aqprog"><i style="width:${Math.round(100 * h / need)}%"></i></div>`; };
  const condOk = (s, live) => !s.cond || ((!s.zoo || unlocked('zoo')) && (live && s.live ? s.live(A) : s.buy ? s.buy(A) : true));

  // ---------- scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f4c75);
  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e3a5f, 1.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(30, 60, 40); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 220 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  const k = makeKit(false);
  let world = scene, root = scene, curRoom = null;
  const anim = [];
  const animate = fn => anim.push({ root, fn });
  let hits = [];
  const addHit = (w, h, d, x, y, z, act, parent = world) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z); m.userData.act = act; parent.add(m); hits.push(m);
    return m;
  };
  const dropHit = h => { hits = hits.filter(x => x !== h); h?.parent?.remove(h); };
  const visibleUp = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

  // ---------- shape helpers: curved, not boxy ----------
  const flat = { edges: false };
  function sector(cx, cz, r1, r2, a0, a1, h, color, y = 0, o = {}) {
    const s = new THREE.Shape(), n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * r2 / 0.8));
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; const p = [cx + r2 * Math.cos(a), cz + r2 * Math.sin(a)]; i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1]); }
    for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; s.lineTo(cx + r1 * Math.cos(a), -(cz + r1 * Math.sin(a))); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    return k.mesh(world, geo, color, 0, y, 0, o);
  }
  function slab(pts, h, color, y = 0, o = {}) {
    const s = new THREE.Shape(pts.map(([x, z]) => V2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    return k.mesh(world, geo, color, 0, y, 0, o);
  }
  const smooth = (pts, n = 64) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.5).getSpacedPoints(n).slice(0, n).map(p => [p.x, p.z]);
  const blob = (cx, cz, rx, rz, n = 28, wob = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, w = 1 + wob * Math.sin(a * 3 + cx); return [cx + rx * w * Math.cos(a), cz + rz * w * Math.sin(a)]; });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const waterMats = {};
  const roomWater = {}; // room id -> water materials, which turn murky green as the water meter drops
  const waterMat = (c, op = 0.62, side = THREE.DoubleSide) => {
    if (curRoom && TANKS.includes(curRoom)) {
      const m = new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.35), transparent: true, opacity: op, depthWrite: false, side });
      m.userData.base = new THREE.Color(c); (roomWater[curRoom] ||= []).push(m); return m;
    }
    return (waterMats[c + '|' + op + '|' + side] ||= new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.35), transparent: true, opacity: op, depthWrite: false, side }));
  };
  function glassArc(cx, cz, r, a0, a1, h, y = 0) {
    const geo = new THREE.CylinderGeometry(r, r, h, 40, 1, true, Math.PI / 2 - a1 + Math.PI, a1 - a0);
    const m = new THREE.Mesh(geo, glassMat); m.position.set(cx, y + h / 2, cz); m.rotation.y = Math.PI; world.add(m);
    const rim = sector(cx, cz, r - 0.12, r + 0.12, a0, a1, 0.18, 0x0f172a, y + h); rim.castShadow = false;
    return m;
  }
  function waterVolume(pts, h, color, y = 0) {
    const s = new THREE.Shape(pts.map(([x, z]) => V2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, waterMat(color, 0.62, THREE.FrontSide)); m.position.y = y; m.renderOrder = 2; world.add(m);
    return m;
  }
  const css = (html, cls) => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return new CSS2DObject(el); };
  const label = (html, x, y, z) => { const o = css(html, 'aqtag'); o.position.set(x, y, z); world.add(o); return o; };
  function setTag(tag, html) {
    tag.visible = !!html;
    if (html && tag.element.dataset.h !== html) { tag.element.innerHTML = html; tag.element.dataset.h = html; }
  }
  const path = (pts, closed = false, tension = 0.4) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'catmullrom', tension);
  function ribbon(curve, w, color, y, n = 300) {
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), nx = -t.z, nz = t.x, l = Math.hypot(nx, nz) || 1;
      pos.push(p.x + nx / l * w / 2, y, p.z + nz / l * w / 2, p.x - nx / l * w / 2, y, p.z - nz / l * w / 2);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat(color, false, { side: THREE.DoubleSide })); m.receiveShadow = true; world.add(m);
    return m;
  }
  function walkway(curve, w = 4.2, y = 0.02) {
    ribbon(curve, w, 0x2c5f8d, y);
    ribbon(curve, 0.22, 0x7dd3fc, y + 0.02);
    for (let i = 1; i < 12; i++) { const p = curve.getPointAt(i / 12); k.S.cyl(world, 0.12, 0.12, 0.05, 0xbae6fd, p.x, y, p.z, 6, { edges: false, emissive: 0x7dd3fc }); }
  }
  const rrect = (x0, z0, x1, z1, r, n = 6) => {
    const p = [];
    for (const [cx, cz, a] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 0.5], [x0 + r, z0 + r, 1], [x1 - r, z0 + r, 1.5]])
      for (let i = 0; i <= n; i++) { const t = Math.PI * (a + i / n * 0.5); p.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]); }
    return p;
  };
  const roofMats = {};
  function glassLink(g, len, roof = 0x0ea5e9, solid = false) {
    k.S.box(g, len, 0.3, 3.6, solid ? 0x94a3b8 : C.cream, 0, 0, 0);
    for (const s of [-1, 1]) {
      if (solid) k.S.box(g, len, 2.4, 0.16, 0x64748b, 0, 0.3, s * 1.7);
      else { const p = new THREE.Mesh(new THREE.BoxGeometry(len, 2.4, 0.08), glassMat); p.position.set(0, 1.5, s * 1.7); g.add(p); }
      k.S.box(g, len, 0.18, 0.24, 0x0f172a, 0, 0.3, s * 1.7, flat);
      k.S.box(g, len, 0.2, 0.3, solid ? 0x475569 : C.cream, 0, 2.7, s * 1.75, flat);
      const n = Math.max(1, Math.round(len / 3));
      for (let i = 0; i <= n; i++) k.S.box(g, 0.2, 2.4, 0.2, solid ? 0x475569 : C.cream, -len / 2 + i * len / n, 0.3, s * 1.7, flat);
    }
    if (solid) { k.S.box(g, len, 0.2, 3.8, 0x475569, 0, 2.8, 0); return; }
    const rm = (roofMats[roof] ||= new THREE.MeshLambertMaterial({ color: roof, transparent: true, opacity: 0.5, depthWrite: false }));
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 3.6), rm); r.position.y = 2.85; g.add(r);
  }
  function wallTank(x, z, w, h, color, y = 1.2) {
    k.S.box(world, w + 0.8, h + 0.8, 0.3, 0x0f172a, x, y - 0.4, z - 0.15);
    k.S.box(world, w + 0.8, 0.4, 1.3, 0x0f172a, x, y - 0.4, z + 0.5);
    k.S.box(world, w + 0.8, 0.3, 1.3, 0x0f172a, x, y + h, z + 0.5);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.1), waterMat(color, 0.6)); m.position.set(x, y + h / 2, z + 0.55); m.renderOrder = 2; world.add(m);
    for (let i = 0; i < Math.round(w / 1.5); i++) k.S.cone(world, 0.2, 0.6 + Math.random() * 0.8, [0xf472b6, 0xfb923c, 0x34d399][i % 3], x - w / 2 + 0.6 + i * 1.5, y, z + 0.4, 5, flat);
    for (let i = 0; i < 3; i++) k.S.cyl(world, 0.12, 0.12, 0.05, 0xfef9c3, x - w / 3 + i * w / 3, y + h + 0.3, z + 1.1, 6, { edges: false, emissive: 0xfde68a });
  }
  const lamp = (x, z, h = 3.4, c = 0xbae6fd) => { k.S.cyl(world, 0.08, 0.1, h, 0x0f172a, x, 0, z, 6); k.S.ball(world, 0.34, c, x, h + 0.1, z, { edges: false, emissive: c }); };
  const planter = (x, z, s = 1, leaf = C.leaf) => { k.S.cyl(world, 0.9 * s, 0.75 * s, 0.85 * s, 0xc7643a, x, 0, z, 10); k.S.ball(world, 0.85 * s, leaf, x, 1.25 * s, z); };
  const kelp = (x, z, h, c = 0x16a34a) => { const g = new THREE.Group(); g.position.set(x, 0.5, z); world.add(g); for (let i = 0; i < 4; i++) k.S.cyl(g, 0.06, 0.1, h / 4, c, Math.sin(i) * 0.1, i * h / 4, 0, 4, flat); const ph = Math.random() * 6; animate(t => { g.rotation.z = Math.sin(t * 0.9 + ph) * 0.12; g.rotation.x = Math.cos(t * 0.7 + ph) * 0.08; }); };

  // ---------- life ----------
  function fishMesh(color, size = 1, kind = 'fish') {
    const g = new THREE.Group();
    if (kind === 'shark' || kind === 'hammer' || kind === 'zebra' || kind === 'white' || kind === 'saw') {
      const col = { shark: 0x7b8aa0, hammer: 0x64748b, zebra: 0xd6b98c, white: 0x94a3b8, saw: 0x8a7f6e }[kind];
      const b = k.cone(g, 0.5 * size, 3.4 * size, col, 0, 0, 0, 7, flat); b.rotation.z = -Math.PI / 2; b.position.set(0.6 * size, 0, 0);
      const back = k.cone(g, 0.5 * size, 1.4 * size, col, 0, 0, 0, 7, flat); back.rotation.z = Math.PI / 2; back.position.set(-1.6 * size, 0, 0);
      k.S.cone(g, 0.32 * size, 0.8 * size, col, -0.2 * size, 0.35 * size, 0, 3, flat);
      const tail = k.cone(g, 0.42 * size, 0.9 * size, col, -2.4 * size, -0.1, 0, 3, flat); tail.rotation.z = Math.PI / 2;
      k.S.box(g, 1.6 * size, 0.08, 0.5 * size, 0xe2e8f0, 0.1, -0.42 * size, 0, flat);
      if (kind === 'hammer') k.S.box(g, 0.3 * size, 0.12 * size, 1.4 * size, col, 2.3 * size, 0, 0, flat);
      if (kind === 'saw') k.S.box(g, 1.4 * size, 0.06, 0.24 * size, 0xd6d3d1, 2.8 * size, 0, 0, flat);
      if (kind === 'zebra') for (let i = 0; i < 6; i++) k.S.ball(g, 0.1 * size, 0x44403c, -1 + i * 0.5 * size, 0.42 * size, (i % 2 - 0.5) * 0.3 * size, flat);
      return g;
    }
    if (kind === 'manta') {
      const b = k.cone(g, 2.2 * size, 0.35 * size, 0x334155, 0, 0, 0, 4, flat); b.scale.set(1, 1, 0.55); b.rotation.y = Math.PI / 4;
      k.S.box(g, 0.1, 0.1, 1.6 * size, 0x334155, -2.1 * size, 0, 0, flat).rotation.y = Math.PI / 2;
      k.S.box(g, 1.2 * size, 0.08, 1.0 * size, 0xe2e8f0, 0, -0.06, 0, flat);
      g.userData.flap = true;
      return g;
    }
    if (kind === 'whaleshark') {
      const b = k.ball(g, 1.4 * size, 0x1e3a8a, 0, 0, 0, flat); b.scale.set(3.2, 0.85, 1.05);
      for (let i = 0; i < 14; i++) k.S.ball(g, 0.12 * size, 0xe2e8f0, (Math.random() - 0.5) * 6 * size, 0.6 * size + Math.random() * 0.4, (Math.random() - 0.5) * 1.6 * size, flat);
      const tail = k.cone(g, 1.1 * size, 1.8 * size, 0x1e3a8a, -5 * size, 0, 0, 3, flat); tail.rotation.z = Math.PI / 2;
      k.S.cone(g, 0.5 * size, 1.1 * size, 0x1e3a8a, -0.6 * size, 0.9 * size, 0, 3, flat);
      return g;
    }
    if (kind === 'mola') { const b = k.ball(g, 1.3 * size, 0x94a3b8, 0, 0, 0, flat); b.scale.set(1, 1.2, 0.35); k.S.cone(g, 0.4 * size, 1.4 * size, 0x94a3b8, -0.2, 1.1 * size, 0, 3, flat); const f = k.cone(g, 0.4 * size, 1.4 * size, 0x94a3b8, -0.2, -2.5 * size, 0, 3, flat); f.rotation.z = Math.PI; return g; }
    if (kind === 'turtle') { const b = k.ball(g, 0.8 * size, 0x65a30d, 0, 0, 0, flat); b.scale.set(1.3, 0.45, 1); k.S.ball(g, 0.3 * size, 0xa3e635, 1.1 * size, 0, 0, flat); for (const s of [-1, 1]) { const f = k.box(g, 0.5 * size, 0.08, 0.9 * size, 0xa3e635, 0.4 * size, 0, s * 0.9 * size, flat); f.rotation.y = s * 0.5; } g.userData.flap = true; return g; }
    if (kind === 'eel') { for (let i = 0; i < 7; i++) k.S.ball(g, (0.28 - i * 0.02) * size, color, -i * 0.42 * size, Math.sin(i) * 0.1, 0, flat); return g; }
    if (kind === 'barra') { const b = k.ball(g, 0.3 * size, color, 0, 0, 0, flat); b.scale.set(4, 1, 0.8); const t = k.cone(g, 0.3 * size, 0.5 * size, color, -1.4 * size, -0.25 * size, 0, 3, flat); t.rotation.z = Math.PI / 2; return g; }
    if (kind === 'orca') { const b = k.ball(g, 0.9, 0x111827, 0, 0, 0, flat); b.scale.set(2.4, 0.75, 0.8); const w = k.ball(g, 0.6, 0xf8fafc, 0.5, -0.25, 0, flat); w.scale.set(2.2, 0.5, 0.95);
      for (const z of [-0.55, 0.55]) k.S.ball(g, 0.18, 0xf8fafc, 1.3, 0.25, z, flat);
      k.S.cone(g, 0.35, 1.6, 0x111827, -0.2, 1.2, 0, 3, flat); const t = k.cone(g, 0.6, 0.7, 0x111827, -2.3, 0, 0, 3, flat); t.rotation.z = Math.PI / 2; t.scale.z = 0.3; return g; }
    if (kind === 'dolphin') { const b = k.ball(g, 0.6, 0x64748b, 0, 0, 0, flat); b.scale.set(2.2, 0.7, 0.7); k.S.cone(g, 0.3, 0.6, 0x64748b, 0, 0.35, 0, 3, flat); const t = k.cone(g, 0.4, 0.5, 0x64748b, -1.5, -0.25, 0, 3, flat); t.rotation.z = Math.PI / 2; return g; }
    const b = k.ball(g, 0.36 * size, color, 0, 0, 0, flat); b.scale.set(1.6, 1, 0.55);
    const tail = k.cone(g, 0.28 * size, 0.42 * size, color, -0.7 * size, -0.2 * size, 0, 3, flat); tail.rotation.z = Math.PI / 2;
    if (kind === 'stripe') k.S.box(g, 0.1, 0.62 * size, 0.42 * size, 0xffffff, 0.12 * size, -0.31 * size, 0, flat);
    if (kind === 'lion') for (let i = 0; i < 5; i++) { const s = k.cone(g, 0.05, 0.6 * size, 0xfef2f2, -0.3 + i * 0.15, 0.25 * size, 0, 3, flat); s.rotation.z = -0.4; }
    return g;
  }
  function school(cx, cz, rx, rz, y0, y1, n, colors, opts = {}) {
    for (let i = 0; i < n; i++) {
      const f = fishMesh(colors[i % colors.length], opts.size || 1, opts.kind);
      world.add(f);
      const ph = Math.random() * Math.PI * 2, sp = (opts.speed || 0.35) * (0.8 + Math.random() * 0.4) * (i % 2 && !opts.one ? -1 : 1);
      const yy = y0 + Math.random() * (y1 - y0), rr = 0.55 + Math.random() * 0.45;
      animate(t => {
        const a = ph + t * sp;
        f.position.set(cx + Math.cos(a) * rx * rr, yy + Math.sin(t * 1.3 + ph) * 0.25, cz + Math.sin(a) * rz * rr);
        f.rotation.y = Math.atan2(-Math.cos(a) * rz * Math.sign(sp), -Math.sin(a) * rx * Math.sign(sp));
        if (f.userData.flap) f.rotation.x = Math.sin(t * 2 + ph) * 0.2;
      });
    }
  }
  function jelly(x, y, z, color, s = 1, upside = false) {
    const g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
    if (upside) g.rotation.x = Math.PI;
    const bell = k.dome(g, 0.5 * s, color, 0, 0, 0, 10, { edges: false, emissive: color });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; k.S.cyl(g, 0.03, 0.03, 1.1 * s, color, Math.cos(a) * 0.3 * s, -1.1 * s, Math.sin(a) * 0.3 * s, 4, flat); }
    const ph = Math.random() * 6;
    animate(t => { const p = Math.sin(t * 2.2 + ph); bell.scale.set(1 + p * 0.12, 1 - p * 0.15, 1 + p * 0.12); if (!upside) g.position.y = y + Math.sin(t * 0.6 + ph) * 0.6; });
  }
  function penguin(x, z, rot = 0, parent = world) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; parent.add(g);
    const b = k.ball(g, 0.42, 0x1f2937, 0, 0.55, 0, flat); b.scale.set(0.9, 1.35, 0.85);
    const belly = k.ball(g, 0.34, 0xf8fafc, 0, 0.5, 0.12, flat); belly.scale.set(0.8, 1.3, 0.7);
    k.S.ball(g, 0.27, 0x1f2937, 0, 1.18, 0, flat);
    k.S.cone(g, 0.08, 0.26, 0xf59e0b, 0, 1.1, 0.25, 4, flat).rotation.x = Math.PI / 2;
    const ph = Math.random() * 6;
    animate(t => { g.rotation.z = Math.sin(t * 4 + ph) * 0.08; });
    return g;
  }
  function person(shirt, opts = {}) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.scale.setScalar(opts.kid ? 0.7 : 1);
    const legs = [-0.14, 0.14].map(x => k.box(body, 0.22, 0.8, 0.26, opts.pants ?? 0x1f2937, x, 0, 0)); // children 0 and 1: they bend to sit
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    if (opts.vest) k.S.box(body, 0.66, 0.5, 0.4, opts.vest, 0, 1.08, 0, flat);
    k.S.ball(body, 0.31, opts.skin ?? SKINS[(Math.random() * 4) | 0], 0, 1.92, 0);
    if (opts.hat) k.S.cyl(body, 0.3, 0.3, 0.14, opts.hat, 0, 2.12, 0, 10);
    bakeStatic(body, legs);
    g.userData.body = body;
    return g;
  }
  function sitPose(p, on) {
    const b = p.userData.body;
    b.children[0].rotation.x = b.children[1].rotation.x = on ? -1.4 : 0;
    b.position.y = on ? -0.35 : 0;
    p.userData.sitting = on;
  }
  function whaleModel(parent, s, color = 0x5b7a99) {
    const whale = new THREE.Group(); whale.scale.setScalar(s); parent.add(whale);
    const body = k.ball(whale, 1.6, color, 0, 0, 0, flat); body.scale.set(3.4, 0.95, 1.2);
    const belly = k.ball(whale, 1.3, 0xcbd5e1, 0.6, -0.5, 0, flat); belly.scale.set(3.0, 0.5, 1.0);
    for (const s2 of [-1, 1]) { const f = k.cone(whale, 0.5, 2.4, color, 1.5, -0.6, s2 * 1.6, 3, flat); f.rotation.x = s2 * 1.3; }
    const fl = new THREE.Group(); fl.position.set(-5.4, 0.2, 0); whale.add(fl);
    for (const s2 of [-1, 1]) { const f = k.cone(fl, 0.8, 2.2, color, -0.6, 0, s2 * 1.0, 3, flat); f.rotation.x = s2 * 1.4; f.scale.y = 0.4; }
    whale.userData.fluke = fl;
    return whale;
  }
  function whaleTail(parent, x, y, z, s = 1, color = 0x1e3a8a) {
    const tail = new THREE.Group(); tail.position.set(x, y, z); tail.scale.setScalar(s); parent.add(tail);
    k.S.cyl(tail, 0.35, 0.55, 2.4, color, 0, 0, 0, 8);
    for (const sd of [-1, 1]) { const f = k.cone(tail, 0.9, 2.2, color, sd * 0.9, 2.6, 0, 3, flat); f.rotation.z = -sd * 1.1; f.scale.z = 0.3; }
    return tail;
  }
  function pin(html, x, y, z, onClick, cls = '') {
    const o = css(html, 'aqpin ' + cls);
    o.element.addEventListener('pointerdown', e => e.stopPropagation());
    o.element.addEventListener('click', e => { e.stopPropagation(); onClick(); });
    o.position.set(x, y, z); world.add(o); return o;
  }
  function newRoot(id) { const g = new THREE.Group(); g.visible = false; g.userData.view = id; scene.add(g); world = root = g; curRoom = id; return g; }
  // a species' look: built into its own group, shown only while you own it
  const spVis = {};
  function sp(id, build) { const g = new THREE.Group(), w = world; world.add(g); world = g; build(); world = w; spVis[id] = g; g.visible = false; return g; }
  // seats: benches that unlock with the room's seating upgrade; each spot is a place a visitor can sit
  const SEATS = {}; // view id -> [{ level, g }] groups and spots
  function seatLevel(level) { const L = (SEATS[curRoom] ||= { groups: [], spots: [] }); if (!L.groups[level]) { const g = new THREE.Group(); world.add(g); L.groups[level] = g; } return L.groups[level]; }
  function bench(level, cx, cz, r, a0, a1, color = 0x0ea5e9, n = 3, y = 0, face = 'in') {
    const g = seatLevel(level), w = world; world = g;
    sector(cx, cz, r - 0.5, r + 0.5, a0, a1, 0.55 + y, color);
    world = w;
    for (let i = 0; i < n; i++) { const A2 = a0 + (a1 - a0) * (i + 0.5) / n; SEATS[curRoom].spots.push({ level, x: cx + r * Math.cos(A2), z: cz + r * Math.sin(A2), y: 0.08 + y, rot: face === 'in' ? Math.atan2(-Math.cos(A2), -Math.sin(A2)) : Math.atan2(Math.cos(A2), Math.sin(A2)), by: null }); }
  }
  function straightBench(level, x0, z0, x1, z1, color, n, rot) {
    const g = seatLevel(level);
    const len = Math.hypot(x1 - x0, z1 - z0), m = k.box(g, len, 0.55, 1, color, (x0 + x1) / 2, 0, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; SEATS[curRoom].spots.push({ level, x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, y: 0.08, rot, by: null }); }
  }

  // =====================================================================
  // THE MAP: an island campus round a fountain park
  // =====================================================================
  const VIEWS = {};
  const MAP = newRoot('map');
  VIEWS.map = { root: MAP, at: [1, 1], zoom: 0.94, light: [1.55, 1.5], bg: 0x0f4c75 };
  const mapPins = {};
  const parkSeats = [];          // bench spots in the fountain park, by seating level
  const parkSeatGroups = [];
  const PARK_R = 20.5;
  const doorPt = b => { const r = R - (b.door ?? b.rb) - 0.4; return [r * Math.cos(b.ang), r * Math.sin(b.ang)]; };
  {
    const sea = new THREE.Mesh(new THREE.CircleGeometry(400, 48), mat(0x1e6f9f, false)); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.7; MAP.add(sea);
    slab(blob(3, 3, 52, 52, 56, 0.03), 0.9, 0xe7d6a8, -1.0, flat);
    slab(blob(3, 3, 50, 50, 56, 0.03), 0.6, C.grass, -0.6, flat).receiveShadow = true;
    // the fountain park: paved right up to the buildings, no lawn in the middle
    slab(blob(0, 0, PARK_R + 1.2, PARK_R + 1.2, 48), 0.08, 0xd6cfc0, 0, flat);
    slab(blob(0, 0, PARK_R, PARK_R, 48), 0.1, 0xe7e2d6, 0, flat).receiveShadow = true;
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; sector(0, 0, 12.2, 12.6, a, a + Math.PI / 24, 0.12, 0xc9bfa8, 0.02, flat); }
    // the Reef cafe: a round glass pavilion in the middle of the park, where visitors order food
    k.S.cyl(MAP, 6.8, 7.0, 0.4, 0xd6cfc0, 0, 0, 0, 36);
    sector(0, 0, 6.0, 6.5, Math.PI * 0.08, Math.PI * 1.92, 1.2, 0xfef3c7);
    glassArc(0, 0, 6.25, Math.PI * 0.08, Math.PI * 1.92, 3.4, 1.2);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.S.cyl(MAP, 0.18, 0.18, 4.6, 0x0f766e, 6.25 * Math.cos(a), 0, 6.25 * Math.sin(a), 6); }
    { const roof = k.dome(MAP, 7.2, 0x14b8a6, 0, 4.6, 0, 28); roof.scale.y = 0.38; }
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const c = k.cone(MAP, 0.7, 1.2, i % 2 ? 0xfacc15 : 0xf472b6, Math.cos(a) * 7.0, 4.3, Math.sin(a) * 7.0, 5, flat); c.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
    k.S.cyl(MAP, 0.5, 0.6, 1.2, 0xf8fafc, 0, 7.1, 0, 12); k.S.ball(MAP, 0.7, 0xfb923c, 0, 8.6, 0, flat);
    { const sg = k.sign(MAP, 'REEF CAFÉ', 4.6, 0.9, 6.9, 3.4, 0, { bg: '#0f766e', fg: '#fde68a' }); sg.rotation.y = Math.PI / 2; }
    { const sg = k.sign(MAP, 'REEF CAFÉ', 4.6, 0.9, -6.9, 3.4, 0, { bg: '#0f766e', fg: '#fde68a' }); sg.rotation.y = -Math.PI / 2; }
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4, x = 3.2 * Math.cos(a), z = 3.2 * Math.sin(a); k.S.cyl(MAP, 0.8, 0.8, 0.1, C.paper, x, 1.6, z, 12); k.S.cyl(MAP, 0.1, 0.1, 1.2, 0x334155, x, 0.4, z, 6); }
    // benches round the fountain, more with the park seating upgrade; flower beds and trees between
    world = MAP; curRoom = 'park';
    for (let lv = 0; lv < 3; lv++) { const g = new THREE.Group(); MAP.add(g); parkSeatGroups.push(g); }
    for (let i = 0; i < 12; i++) {
      const lv = i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2, a0 = i / 12 * Math.PI * 2 + 0.06, a1 = a0 + 0.36;
      world = parkSeatGroups[lv]; sector(0, 0, 8.6, 9.6, a0, a1, 0.55, C.woodLight); world = MAP;
      for (let j = 0; j < 3; j++) { const A2 = a0 + (a1 - a0) * (j + 0.5) / 3; parkSeats.push({ level: lv, x: 9.1 * Math.cos(A2), z: 9.1 * Math.sin(A2), y: 0.18, rot: Math.atan2(-Math.cos(A2), -Math.sin(A2)), by: null }); }
    }
    for (let i = 0; i < 12; i++) { const a = (i + 0.72) / 12 * Math.PI * 2; slab(blob(15.6 * Math.cos(a), 15.6 * Math.sin(a), 1.7, 1.7, 14), 0.5, 0x8b5e34, 0.1, flat); for (let j = 0; j < 5; j++) k.S.ball(MAP, 0.32, [0xf472b6, 0xfacc15, 0xf43f5e, 0xa78bfa, 0xffffff][j], 15.6 * Math.cos(a) + Math.cos(j * 1.3) * 0.9, 0.85, 15.6 * Math.sin(a) + Math.sin(j * 1.3) * 0.9, flat);
      if (i % 2) k.S.tree(MAP, 15.6 * Math.cos(a), 15.6 * Math.sin(a), 1.1, 0.6); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.4; lamp(12.4 * Math.cos(a), 12.4 * Math.sin(a), 3.6, 0xfef9c3); }
    // an outdoor terrace for eating in the sun
    { const cx = 10, cz = -11;
      const UMB = [0xf472b6, 0xfacc15, 0x38bdf8];
      [[cx - 2.4, cz + 1.6], [cx + 0.4, cz + 3.6], [cx - 3.2, cz - 1.8]].forEach(([x, z], i) => {
        k.S.cyl(MAP, 0.8, 0.8, 0.12, C.paper, x, 1.0, z, 14); k.S.cyl(MAP, 0.1, 0.1, 0.9, 0x334155, x, 0.1, z, 6);
        k.S.cyl(MAP, 0.05, 0.05, 2.4, 0xe2e8f0, x, 1.0, z, 4, flat); k.S.cone(MAP, 1.5, 0.6, UMB[i], x, 3.2, z, 8); });
    }
    curRoom = null;
    // trees out on the lawn, kept off the plaza, the back room and its road
    for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2 + 0.11, r = 41 + (i % 3) * 2.5; const x = 3 + r * Math.cos(a), z = 3 + r * Math.sin(a); if (Math.hypot(x - 28, z - 28) < 14 || Math.hypot(x - 38, z - 16) < 6 || Math.hypot(x - BACK.x, z - BACK.z) < 13) continue; k.S.tree(MAP, x, z, 1.4 + (i % 2) * 0.4); }
  }
  // --- each exhibit's building: local +x points away from the park, -x is the park side ---
  const EXT = {
    lobby(g) {
      k.S.cyl(g, 6.5, 6.5, 0.3, 0xe7e2d6, 0, 0, 0, 32, flat);
      sector(0, 0, 6, 6.6, Math.PI * 0.3, Math.PI * 1.7, 4.4, C.cream);
      glassArc(0, 0, 6.3, -Math.PI * 0.3, Math.PI * 0.3, 4.4);
      const w = whaleModel(g, 0.42); w.position.set(1, 3.4, 0);
      const roof = k.dome(g, 7, 0x0ea5e9, 0, 4.4, 0, 28); roof.scale.y = 0.42;
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const c = k.cone(g, 0.8, 1.5, i % 2 ? 0x7dd3fc : 0xe0f2fe, Math.cos(a) * 6.6, 4.1, Math.sin(a) * 6.6, 5, flat); c.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
      const s = k.sign(g, 'CITY AQUARIUM', 6, 1.1, 6.9, 5.2, 0, { bg: '#0f2a44', fg: '#7dd3fc' }); s.rotation.y = Math.PI / 2;
    },
    reef(g) {
      // a clear glass dome over the column tank, so you can see the reef from outside
      k.S.cyl(g, 5.5, 5.5, 2.2, 0xfda4af, 0, 0, 0, 32);
      k.S.cyl(g, 5.65, 5.65, 0.5, 0xf472b6, 0, 2, 0, 32);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, p = new THREE.Group(); p.rotation.y = -a; g.add(p);
        const w = k.cyl(p, 0.55, 0.55, 0.2, 0x0f172a, 5.5, 0, 0, 14); w.rotation.z = Math.PI / 2; w.position.y = 1.1;
        const gl = k.cyl(p, 0.42, 0.42, 0.22, 0x38bdf8, 5.52, 0, 0, 14, { edges: false, emissive: 0x0ea5e9 }); gl.rotation.z = Math.PI / 2; gl.position.y = 1.1; }
      const dome = new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })); dome.position.y = 2.5; g.add(dome);
      for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.06, 4, 24, Math.PI), mat(0xf472b6)); r.position.y = 2.5; r.rotation.y = i * Math.PI / 8; g.add(r); }
      k.S.cyl(g, 2.6, 2.6, 4.6, 0x0f172a, 0, 2.5, 0, 24);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 4.4, 24, 1, true), new THREE.MeshLambertMaterial({ color: 0x22d3ee, emissive: 0x0e7490, transparent: true, opacity: 0.7 })); w.position.y = 4.9; g.add(w);
      k.S.cyl(g, 2.2, 2.2, 0.2, C.sand, 0, 2.7, 0, 20, flat);
      const COR = [0xfb923c, 0xa78bfa, 0xfacc15, 0xf43f5e, 0x34d399];
      for (let i = 0; i < 6; i++) { const a = i * 1.05, x = 1.3 * Math.cos(a), z = 1.3 * Math.sin(a); k.S.cone(g, 0.4, 1.2 + (i % 3) * 0.5, COR[i % 5], x, 2.9, z, 6, flat); }
      const fish = []; for (let i = 0; i < 6; i++) fish.push(k.ball(g, 0.22, [0xfb923c, 0x2563eb, 0xfacc15][i % 3], 0, 4, 0, flat));
      animate(t => fish.forEach((f, i) => { const a = t * 0.8 + i; f.position.set(Math.cos(a) * 1.7, 3.6 + (i % 3) * 1.1, Math.sin(a) * 1.7); }));
    },
    touch(g) {
      k.S.cyl(g, 5, 5.2, 1.1, 0xfde68a, 0, 0, 0, 24);
      glassArc(0, 0, 4.9, 0, Math.PI * 2, 2.4, 1.1);
      k.S.cyl(g, 3.6, 3.6, 0.4, 0x5eead4, 0, 0.9, 0, 24, flat);
      const shell = k.dome(g, 5.6, 0xfdba74, 0, 3.5, 0, 18); shell.scale.y = 0.5;
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rib = new THREE.Group(); rib.rotation.y = -a; rib.position.y = 3.5; g.add(rib);
        const b = k.box(rib, 5.4, 0.3, 0.35, 0xf97316, 2.6, 1.2, 0, flat); b.rotation.z = -0.42; }
      k.S.ball(g, 0.7, 0xfff7ed, 0, 6.1, 0, flat);
      for (let i = 0; i < 5; i++) { const a = i * 1.25; k.S.cone(g, 0.5, 0.2, [0xf97316, 0xf43f5e, 0xfacc15][i % 3], 2.2 * Math.cos(a), 1.3, 2.2 * Math.sin(a), 5, flat); }
    },
    jelly(g) {
      k.S.cyl(g, 4.2, 4.6, 9, 0x4c1d95, 0, 0, 0, 24);
      const bands = [[2.2, 0xf472b6], [4.6, 0x22d3ee], [7, 0xa78bfa]].map(([y, c]) => k.cyl(g, 4.45, 4.5, 0.4, c, 0, y, 0, 24, { edges: false, emissive: c }));
      bands.forEach(b => { b.material = b.material.clone(); });
      const d = k.dome(g, 4.6, 0xf9a8d4, 0, 9, 0, 20, { edges: false, emissive: 0xdb2777 }); d.material = d.material.clone(); d.material.transparent = true; d.material.opacity = 0.85;
      const tent = [];
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; tent.push(k.cyl(g, 0.08, 0.05, 2.4, 0xf9a8d4, 4.5 * Math.cos(a), 6.6, 4.5 * Math.sin(a), 4, { edges: false, emissive: 0xdb2777 })); }
      animate(t => { const p = Math.sin(t * 1.6); d.scale.set(1 + p * 0.04, 1 - p * 0.08, 1 + p * 0.04); bands.forEach((b, i) => b.material.emissiveIntensity = 0.7 + 0.3 * Math.sin(t * 2 + i)); tent.forEach((x, i) => x.rotation.z = Math.sin(t * 2 + i) * 0.12); });
    },
    cold(g) {
      k.S.cone(g, 5.6, 7, 0xe0f2fe, 0, 0, 0, 5);
      k.S.cone(g, 3.6, 9.5, 0xf8fafc, -1.4, 0, 1.6, 4);
      k.S.cone(g, 3.2, 6.2, 0xbae6fd, 1.6, 0, -2.2, 5);
      k.S.cone(g, 2.4, 4.4, 0xf1f5f9, 2.6, 0, 2.6, 4);
      k.S.box(g, 0.3, 2.6, 2.6, 0x0c4a6e, 4.4, 0, 0);
      const p = penguin(7.4, 0, Math.PI / 2, g); p.scale.setScalar(2.2);
      k.S.cyl(g, 1.1, 1.2, 0.4, 0x94a3b8, 7.4, 0, 0, 12); p.position.y = 0.4;
      for (let i = 0; i < 5; i++) k.S.ball(g, 0.25, 0xffffff, 6 - i * 1.4, 0.15, 3.4 + (i % 2), flat);
    },
    shark(g) {
      slab(blob(0, 0, 5, 7.6, 32), 4.2, 0x1e3a8a);
      slab(blob(0, 0, 5.1, 7.7, 32), 0.5, 0xe0f2fe, 2.6, flat);
      const r = k.dome(g, 5, 0x1d4ed8, 0, 4.2, 0, 22); r.scale.set(1, 0.45, 1.52);
      const fin = k.cone(g, 2.4, 4.4, 0x64748b, 0, 5.6, 0.6, 3, flat); fin.scale.x = 0.3; fin.rotation.x = -0.35;
      for (let i = 0; i < 5; i++) { const z = -5 + i * 2.5; k.S.box(g, 0.2, 1.4, 1.4, 0x38bdf8, 4.95, 1, z, { edges: false, emissive: 0x0ea5e9 }); }
    },
    deep(g) {
      k.S.cyl(g, 7, 7.4, 5, 0x1e40af, 0, 0, 0, 36);
      sector(0, 0, 7.05, 7.45, -Math.PI * 0.32, Math.PI * 0.32, 2.6, 0x38bdf8, 1, { edges: false, emissive: 0x0369a1 });
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; const c = k.cone(g, 1.0, 1.2, 0xe0f2fe, 7.1 * Math.cos(a), 4.1, 7.1 * Math.sin(a), 4, flat); c.rotation.y = -a; c.scale.z = 0.3; }
      k.S.cyl(g, 7.2, 7.2, 0.4, 0x0f2a44, 0, 5, 0, 36);
      whaleTail(g, 0, 5.4, 0, 1.6, 0x0f172a);
    },
    ship(g) {
      slab(blob(3, 0, 9, 11.5, 34, 0.08), 0.25, 0x0d9488, 0, flat);
      const hs = new THREE.Shape();
      hs.moveTo(-6.5, 5.4); hs.lineTo(-7, 1.6); hs.quadraticCurveTo(-5, -0.1, 0, -0.1); hs.quadraticCurveTo(5, -0.1, 7.2, 2.2); hs.lineTo(8.6, 5.8); hs.lineTo(5.2, 4.8); hs.lineTo(-4, 4.8); hs.lineTo(-4.4, 5.4); hs.closePath();
      const hg = new THREE.ExtrudeGeometry(hs, { depth: 6, bevelEnabled: false }); hg.translate(0, 0, -3);
      const hull = k.mesh(g, hg, 0x7c4a2d, 0, 0.2, 0); hull.rotation.y = Math.PI / 2;
      k.S.box(g, 6.2, 0.3, 11, 0xc89b6a, 0, 4.8, 0.5, flat);
      k.S.box(g, 6.2, 1.8, 2.6, 0x92400e, 0, 5, 5.2);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.S.cyl(g, 0.32, 0.32, 0.2, 0xfacc15, s * 3.05, 2.6, -3.6 + i * 2.4, 10, { edges: false, emissive: 0xb45309 }).rotation.z = Math.PI / 2;
      for (const [z, h] of [[-2.4, 7.5], [2, 8.5]]) { k.S.cyl(g, 0.18, 0.24, h, 0x5b3a22, 0, 4.8, z, 6); k.S.flag(g, 4.6, 2.6, 0xf5f5f4, 0, 4.8 + h * 0.55, z); k.S.flag(g, 3.4, 1.8, 0xf5f5f4, 0, 4.8 + h * 0.85, z); }
      k.S.flag(g, 1.2, 0.7, 0x111827, 0, 13.6, 2).position.x = 0.6;
    },
    show(g) {
      // the bowl has a gap on the park side for its courtyard entrance
      [[5.4, 6.2, 2.8, 0xf97316], [4.6, 5.4, 2, 0xfb923c], [3.8, 4.6, 1.2, 0xfdba74]].forEach(([a, b, h, c]) => sector(0, 0, a, b, -Math.PI * 0.85, Math.PI * 0.85, h, c));
      k.S.cyl(g, 3.8, 3.8, 0.3, 0x94a3b8, 0, 0, 0, 24, flat);
      waterVolume(blob(0, 0, 3.4, 3.4, 24), 0.25, 0x22d3ee, 0.3);
      const flags = [];
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.4, x = 6 * Math.cos(a), z = 6 * Math.sin(a); k.S.cyl(g, 0.07, 0.07, 3, 0xe2e8f0, x, 2.8, z, 4, flat); flags.push(k.flag(g, 1.2, 0.7, [0xf43f5e, 0xfacc15, 0x38bdf8, 0x34d399][i % 4], x + 0.6, 5.4, z)); }
      const ball = k.ball(g, 0.45, 0xef4444, 0, 1.5, 0);
      animate(t => { ball.position.y = 1 + Math.abs(Math.sin(t * 2.4)) * 2.4; flags.forEach((f, i) => f.rotation.y = Math.sin(t * 2 + i) * 0.3); });
    },
    gift(g) {
      k.S.cyl(g, 4, 4.2, 3.2, 0xfef3c7, 0, 0, 0, 24); k.S.dome(g, 4.3, 0xf472b6, 0, 3.2, 0, 16);
      const s = k.sign(g, 'GIFT SHOP', 3.6, 0.7, 4.3, 2.3, 0, { bg: '#f472b6', fg: '#ffffff' }); s.rotation.y = Math.PI / 2;
      for (let i = 0; i < 3; i++) k.S.ball(g, 0.5, [0x38bdf8, 0xfacc15, 0xa78bfa][i], 4.5, 0.6, -1.6 + i * 1.6, flat);
    },
    back(g) {
      // the back room: staff only. Freezer plant on the roof, a loading dock for the fish truck
      k.S.box(g, 10, 4.2, 8, 0x94a3b8, 0, 0, 0);
      k.S.box(g, 10.4, 0.4, 8.4, 0x475569, 0, 4.2, 0);
      for (const z of [-2, 1.5]) { k.S.box(g, 2.2, 1.2, 2.2, 0xcbd5e1, -2, 4.6, z); const f = k.cyl(g, 0.8, 0.8, 0.15, 0x334155, -2, 5.8, z, 12); }
      k.S.cyl(g, 0.3, 0.3, 2.8, 0x64748b, 2.8, 4.6, -2.6, 8);
      k.S.box(g, 0.2, 3, 3.6, 0xe2e8f0, 5.05, 0, 0); for (let i = 0; i < 6; i++) k.S.box(g, 0.22, 0.08, 3.6, 0x94a3b8, 5.06, 0.4 + i * 0.45, 0, flat);
      k.S.box(g, 2.4, 1.2, 4.6, 0x64748b, 6.2, 0, 0);
      const s = k.sign(g, 'STAFF ONLY', 3, 0.6, 5.2, 3.3, 0, { bg: '#0f172a', fg: '#fde68a' }); s.rotation.y = Math.PI / 2;
      for (const z of [-3, 3]) lamp(5.8, z, 3, 0xfef9c3);
    },
  };
  const DOOR_X = { lobby: 6, jelly: 4.4, deep: 7.2, show: 6.2 };
  for (const b of TOUR) b.door = DOOR_X[b.id];
  const buildingTop = { lobby: 8, reef: 9, touch: 8, jelly: 15, cold: 11, shark: 10, deep: 10, ship: 15, show: 8, gift: 9, back: 8 };
  const forSale = {};
  for (const b of [...TOUR, BACK]) {
    const g = new THREE.Group(); g.position.set(b.x, 0, b.z); g.rotation.y = -b.ang; MAP.add(g);
    world = g; EXT[b.id](g);
    if (b.park) { // a door onto the fountain park
      const dx = -b.door;
      k.S.box(g, 0.4, 2.8, 2.6, 0xe2e8f0, dx, 0, 0); k.S.box(g, 0.44, 2.3, 1.8, 0x0b1630, dx - 0.02, 0, 0, flat);
      const aw = k.box(g, 1.6, 0.18, 3.2, b.roof, dx - 0.8, 2.8, 0); aw.rotation.z = 0.25;
    }
    if (b.price) { // a "for sale" board until you buy the exhibit
      const fs = new THREE.Group(); g.add(fs); forSale[b.id] = fs;
      for (const z of [-1.2, 1.2]) k.S.box(fs, 0.15, 1.8, 0.15, 0x78350f, b.rb + 1.6, 0, z);
      const s = k.sign(fs, 'COMING SOON', 2.8, 0.8, b.rb + 1.75, 1.2, 0, { bg: '#fde68a', fg: '#78350f' }); s.rotation.y = Math.PI / 2;
    }
    world = MAP;
    g.traverse(o => { if (o.isMesh) o.userData.room = b.id; });
    addHit(b.rb * 1.6, 5, b.rb * 1.6, b.x, 2.5, b.z, { type: 'building', id: b.id }, MAP);
    mapPins[b.id] = pin(`<b>${b.name}</b>`, b.x, buildingTop[b.id], b.z, () => go(b.id));
  }
  // glass walkways in tour order, a staff corridor to the back room, and the park doors
  const EDGES = []; // { a, b, pts } walkable map links between buildings (both ways)
  for (let i = 0; i < TOUR.length - 1; i++) {
    const a = TOUR[i], b = TOUR[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const s = a.rb - 0.6, e = L - b.rb + 0.6, len = e - s;
    const g = new THREE.Group(); g.position.set(a.x + ux * (s + len / 2), 0, a.z + uz * (s + len / 2)); g.rotation.y = Math.atan2(-uz, ux); MAP.add(g);
    glassLink(g, len, a.roof);
    EDGES.push({ a: a.id, b: b.id, pts: [[a.x, a.z], [b.x, b.z]], ea: 'R', eb: 'L' });
  }
  {
    const a = byId.shark, b = BACK, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, s = 4.2, e = L - 5.2, len = e - s;
    const g = new THREE.Group(); g.position.set(a.x + ux * (s + len / 2), 0, a.z + uz * (s + len / 2)); g.rotation.y = Math.atan2(-uz, ux); MAP.add(g);
    glassLink(g, len, 0, true);
    EDGES.push({ a: 'shark', b: 'back', pts: [[a.x, a.z], [b.x, b.z]], ea: 'S', eb: 'L' });
  }
  const PARKERS = TOUR.filter(b => b.park);
  // the Entrance hall is the hub: its park door leads to the Jellyfish tower, the Deep ocean hall and the Show arena
  for (let i = 0; i < PARKERS.length; i++) for (let j = i + 1; j < PARKERS.length; j++) {
    if (PARKERS[i].id !== 'lobby' && PARKERS[j].id !== 'lobby') continue;
    const a = PARKERS[i], b = PARKERS[j], da = doorPt(a), db = doorPt(b);
    const pts = [[a.x, a.z], da];
    const mid = (a.ang + b.ang) / 2 + (Math.abs(b.ang - a.ang) > Math.PI ? Math.PI : 0);
    const mx = (da[0] + db[0]) / 2, mz = (da[1] + db[1]) / 2;
    if (Math.hypot(mx, mz) < 11) pts.push([11.5 * Math.cos(mid), 11.5 * Math.sin(mid)]);
    pts.push(db, [b.x, b.z]);
    EDGES.push({ a: a.id, b: b.id, pts, ea: 'P', eb: 'P', park: true });
  }
  // and to the Reef cafe in the middle
  const cafeDoor = b => [7.4 * Math.cos(b.ang), 7.4 * Math.sin(b.ang)];
  for (const b of PARKERS.filter(x => x.id === 'lobby')) EDGES.push({ a: b.id, b: 'cafe', pts: [[b.x, b.z], doorPt(b), cafeDoor(b)], ea: 'P', eb: 'L', park: true, cafe: true });
  addHit(13, 6, 13, 0, 3, 0, { type: 'building', id: 'cafe' }, MAP);
  mapPins.cafe = pin('<b>Reef caf&eacute;</b>', 0, 10.4, 0, () => go('cafe'));
  // entrance plaza: wave arch, kiosks, whale-tail fountain; the way out runs from the gift shop round to it
  const P = { x: 39 * Math.SQRT1_2, z: 39 * Math.SQRT1_2 };
  const ARRIVE = [P.x + 9, P.z + 9];
  {
    slab(blob(P.x, P.z, 9, 9, 32), 0.3, 0xe7e2d6, 0, flat);
    ribbon(path([[P.x + 5, P.z + 5], ARRIVE, [P.x + 16, P.z + 16]]), 3.4, 0xd6cfc0, 0.05);
    const plaza = new THREE.Group(); plaza.position.set(P.x, 0.3, P.z); plaza.rotation.y = -Math.PI / 4; MAP.add(plaza);
    world = plaza;
    const arch = new THREE.Group(); arch.position.set(7.2, 0, 0); arch.rotation.y = Math.PI / 2; plaza.add(arch);
    const archRing = new THREE.Mesh(new THREE.TorusGeometry(5, 0.8, 10, 40, Math.PI), mat(0x0ea5e9)); archRing.castShadow = true; arch.add(archRing);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.1 + i * 0.13); const c = k.cone(arch, 0.8, 1.4, i % 2 ? 0x7dd3fc : 0xe0f2fe, Math.cos(a) * 5, Math.sin(a) * 5 + 0.4, 0, 5, flat); c.rotation.z = a - Math.PI / 2 - 0.6; }
    k.sign(arch, 'CITY AQUARIUM', 6.4, 1.1, 0, 6, 0.6, { bg: '#0f2a44', fg: '#7dd3fc' });
    for (const z of [-6, 6]) { k.S.cyl(plaza, 1.2, 1.3, 2.1, 0xf8fafc, 3.4, 0, z, 16); k.S.cone(plaza, 1.7, 1, 0x0ea5e9, 3.4, 2.1, z, 16); }
    k.S.cyl(plaza, 2.6, 2.8, 0.6, 0x94a3b8, 0, 0, 0, 24);
    { const w = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.1, 24), waterMat(0x38bdf8, 0.85)); w.position.y = 0.6; plaza.add(w); }
    whaleTail(plaza, 0, 0.6, 0, 0.8);
    for (const [a0, a1] of [[0.6, 0.9], [1.1, 1.4]]) sector(0, 0, 4.5, 5.5, Math.PI * a0, Math.PI * a1, 0.55, C.woodLight);
    world = MAP;
  }
  const OUT = [[byId.gift.x, byId.gift.z], [36, 9], [40, 20], [P.x + 2, P.z - 1], [byId.lobby.x, byId.lobby.z]];
  ribbon(path(OUT, false, 0.5), 3, 0xe7e2d6, 0.06);
  EDGES.push({ a: 'gift', b: 'lobby', pts: OUT, ea: 'R', eb: 'L', out: true });
  // the service road and causeway the fish truck uses
  const ROAD = [[BACK.x + 7 * Math.cos(BACK.ang), BACK.z + 7 * Math.sin(BACK.ang)], [BACK.x + 14 * Math.cos(BACK.ang), BACK.z + 14 * Math.sin(BACK.ang)], [BACK.x + 40 * Math.cos(BACK.ang), BACK.z + 40 * Math.sin(BACK.ang)]];
  {
    const c = path(ROAD, false, 0.3);
    ribbon(c, 4, 0x4a5563, 0.04); ribbon(c, 0.18, 0xf2c94c, 0.07);
    for (let i = 0; i < 6; i++) { const p = c.getPointAt(0.45 + i * 0.1); k.S.box(MAP, 0.3, 0.9, 0.3, 0x94a3b8, p.x, -0.7, p.z); }
  }
  function truckMesh() {
    const g = new THREE.Group();
    k.S.box(g, 1.6, 1.0, 1.4, 0xe5484d, 0, 0.35, 1.7); k.S.box(g, 1.5, 0.4, 0.06, 0xdbeafe, 0, 0.95, 2.41, flat);
    k.S.box(g, 1.8, 2.0, 3.4, 0xf8fafc, 0, 0.35, -0.6);
    const s = k.sign(g, 'FRESH FISH', 2.6, 0.6, 0.92, 1.4, -0.6, { bg: '#0ea5e9', fg: '#ffffff' }); s.rotation.y = Math.PI / 2;
    for (const z of [1.6, -1.4]) for (const x of [-0.85, 0.85]) { const w = k.cyl(g, 0.34, 0.34, 0.24, 0x111827, x, 0, z, 10, flat); w.rotation.z = Math.PI / 2; w.position.y = 0.34; }
    return g;
  }
  const mapTruck = truckMesh(); mapTruck.visible = false; MAP.add(mapTruck);
  const roadCurve = path(ROAD.slice().reverse(), false, 0.3);
  // a few people strolling the park, so it is never empty
  {
    world = MAP; curRoom = null;
    const ring = path(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [12.4 * Math.cos(a), 12.4 * Math.sin(a)]; }), true);
    const ws = [];
    for (let i = 0; i < 6; i++) { const p = person(SHIRTS[i % 8], { kid: i % 3 === 2 }); MAP.add(p); ws.push({ p, u: i / 6, off: (Math.random() - 0.5) * 1.6 }); }
    animate((t, dt) => { for (const w of ws) { w.u = (w.u + 0.011 * dt) % 1; const p = ring.getPointAt(w.u), tg = ring.getTangentAt(w.u); w.p.position.set(p.x - tg.z * w.off, 0.12, p.z + tg.x * w.off); w.p.rotation.y = Math.atan2(tg.x, tg.z); w.p.userData.body.position.y = Math.abs(Math.sin(t * 9 + w.off * 5)) * 0.07; } });
  }

  // =====================================================================
  // THE ROOMS: each building's inside, built round (0, 0). You come in the door on the left wall
  // and leave by the glass link on the right; some rooms also have a door to the fountain park
  // =====================================================================
  const W = 38, D = 28, X0 = -W / 2, X1 = W / 2, Z0 = -D / 2, Z1 = D / 2;
  const ROOMS = {};
  let gkiosk = null;
  function room(id, o, build) {
    const solo = id === 'cafe'; // the cafe: one door, out to the fountain park
    const i = TOUR.findIndex(b => b.id === id), prev = solo ? null : id === 'back' ? byId.shark : TOUR[i - 1], next = solo ? null : TOUR[i + 1];
    newRoot(id);
    VIEWS[id] = { root, at: o.at || [-2.5, -2.5], zoom: o.zoom || 1.75, light: o.light || [1.55, 1.5], bg: 0x0b1f35 };
    const { floor = 0x173a5e, wall = 0x1e4a76, band = 0x0ea5e9, h = 7, door = 5, exit = 5, mural = 0x38bdf8 } = o;
    const r = 5;
    slab(rrect(X0 - 0.8, Z0 - 0.8, X1 + 0.4, Z1 + 0.4, 3.6), 1, 0x0f172a, -1.3, flat);
    slab(rrect(X0, Z0, X1, Z1, 3), 0.3, floor, -0.3, flat).receiveShadow = true;
    k.S.box(world, W - r, h, 0.8, wall, (X0 + r + X1) / 2, 0, Z0 - 0.4);
    k.S.box(world, 0.8, h, D - r, wall, X0 - 0.4, 0, (Z0 + r + Z1) / 2);
    sector(X0 + r, Z0 + r, r, r + 0.8, Math.PI, Math.PI * 1.5, h, wall);
    k.S.box(world, W - r, 0.45, 1.1, band, (X0 + r + X1) / 2, h, Z0 - 0.4, flat);
    k.S.box(world, 1.1, 0.45, D - r, band, X0 - 0.4, h, (Z0 + r + Z1) / 2, flat);
    sector(X0 + r, Z0 + r, r - 0.15, r + 0.95, Math.PI, Math.PI * 1.5, 0.45, band, h, flat);
    for (let x = X0 + r + 1; x < X1 - 1; x += 4) { const w = k.cone(world, 1.4, 1.2, mural, x, h - 1.6, Z0 + 0.05, 3, flat); w.rotation.x = Math.PI / 2; w.scale.z = 0.2; }
    for (let x = X0 + r + 3; x < X1 - 1; x += 8) k.S.cyl(world, 0.14, 0.14, 0.06, 0xfef9c3, x, h - 0.4, Z0 + 0.2, 6, { edges: false, emissive: 0xfde68a });
    const doors = {};
    const doorway = (x, z, wallSide, text, onClick, key) => {
      if (wallSide === 'left') { k.S.box(world, 0.3, 4.6, 4.6, 0xe2e8f0, X0 + 0.1, 0, z); k.S.box(world, 0.34, 3.9, 3.6, 0x0b1630, X0 + 0.14, 0, z, flat); pin(`<b>${text}</b>`, X0 + 0.6, 5.6, z, onClick, 'door'); doors[key] = [X0 + 0.8, z]; }
      else { k.S.box(world, 4.6, 4.6, 0.3, 0xe2e8f0, x, 0, Z0 + 0.1); k.S.box(world, 3.6, 3.9, 0.34, 0x0b1630, x, 0, Z0 + 0.14, flat); pin(`<b>${text}</b>`, x, 5.6, Z0 + 0.6, onClick, 'door'); doors[key] = [x, Z0 + 1.2]; }
    };
    doorway(0, door, 'left', prev ? `&#9664; ${prev.name}` : solo ? '&#9664; Fountain park' : '&#9664; Out to the plaza', () => go(prev ? prev.id : 'map'), 'L');
    if (o.park) doorway(o.park[0], o.park[1], o.park[2], id === 'lobby' ? '&#9650; Reef caf&eacute; &amp; exhibits' : '&#9650; Entrance hall', () => go(id === 'lobby' ? 'map' : 'lobby'), 'P');
    if (o.staff) doorway(o.staff[0], o.staff[1], o.staff[2], '&#9650; Back room', () => go('back'), 'S');
    if (id !== 'back' && !solo) {
      const lg = new THREE.Group(); lg.position.set(X1 + 2.6, 0, exit); root.add(lg); glassLink(lg, 6.4, byId[id].roof);
      pin(`<b>${next ? `${next.name} &#9654;` : 'Exit to the plaza &#9654;'}</b>`, X1 + 3, 4.6, exit, () => go(next ? next.id : 'map'), 'door');
      doors.R = [X1 + 4.6, exit];
    }
    const rec = ROOMS[id] = { id, doors, walkY: o.walkY ?? 0.05, spot: o.spot || [0, 6], visitors: 0 };
    build(rec);
    if (TANKS.includes(id) || id === 'back') { // staff hatch down to the service tunnel behind every tank
      const [hx, hz] = doors.T = id === 'back' ? [-3, -2] : [rec.spot[0] + 1.3, rec.spot[1] + 0.6];
      const hy = (o.walkY ?? 0.05) + 0.03;
      k.S.cyl(world, 0.95, 0.95, 0.05, 0xfacc15, hx, hy, hz, 20, flat);
      k.S.cyl(world, 0.75, 0.75, 0.07, 0x334155, hx, hy, hz, 20, flat);
      for (const d of [-0.3, 0, 0.3]) k.S.box(world, 1.2, 0.04, 0.08, 0x64748b, hx, hy + 0.07, hz + d, flat);
      if (id === 'back') pin('<b>&#9660; Service tunnel</b>', hx, 3.4, hz, () => {}, 'door');
    }
    const c = path([[X0 - 0.2, door], ...o.route, id === 'back' || solo ? [X1 - 2, exit] : [X1 + 5.5, exit]], false, 0.45);
    if (!o.noPath) walkway(c, id === 'back' ? 3 : 4, 0.02);
    rec.curve = c; rec.len = c.getLength();
    rec.samples = c.getSpacedPoints(80);
    if (TANKS.includes(id)) {
      rec.meter = css('', 'sb'); rec.meter.position.set(...(o.meterAt || [0, 9, -3])); root.add(rec.meter);
      rec.sale = pin('', 0, 3.4, 4, () => buyExhibit(id), 'sale'); rec.sale.visible = false;
      rec.tankHit = addHit(...(o.tankHit || [10, 6, 8, 0, 3, -3]), { type: 'tank', id }, root);
    }
    world = root;
    return rec;
  }
  const stool = (level, x, z, rot, color = 0xfacc15, h = 0.4) => { const g = seatLevel(level); k.S.cyl(g, 0.5, 0.5, h, color, x, 0, z, 10); SEATS[curRoom].spots.push({ level, x, z, y: h + 0.02, rot, by: null }); };

  // ---------- entrance hall ----------
  const HALL_G = {}, GIFT_G = {};
  const showGift = () => { for (const u of GIFT_UPS) if (GIFT_G[u.id]) GIFT_G[u.id].visible = !!A.gup[u.id]; };
  const hasHall = id => !!A.hall[id];
  const hasGift = id => !!A.gup[id];
  const giftHappy = () => GIFT_UPS.reduce((a, u) => a + (hasGift(u.id) ? u.happy : 0), 0);
  // how many can be inside at once: each exhibit you open adds its share, the last one brings it to ${MAX_VIS}
  const avail = b => !b.needs || owned(b.id) || !!game.isUnlocked?.(b.needs); // exhibits you can open now
  const capacity = () => { const ex = EXHIBITS.filter(avail); return Math.round(MAX_VIS * Math.min(1, ex.filter(b => owned(b.id)).length / ex.length)); };
  const showHall = () => { for (const d of HALL_DECOR) if (HALL_G[d.id]) HALL_G[d.id].visible = hasHall(d.id); };
  const hallDraw = () => 1 + (hasHall('banners') ? 0.08 : 0) + (hasHall('statue') ? 0.1 : 0) + (hasHall('arch') ? 0.12 : 0);
  room('lobby', { floor: 0xd9d2c1, wall: 0x0e7490, band: 0x7dd3fc, door: 6, exit: 4, park: [-10, 0, 'back'], route: [[-12, 6.5], [-5, 5.2], [0, 4.2], [5, 5], [11, 4]], spot: [0, 0.9] }, () => {
    sector(0, 0, 2.2, 3, 0, Math.PI * 2, 1.15, 0xf8fafc); sector(0, 0, 2.1, 3.2, 0, Math.PI * 2, 0.14, 0x0ea5e9, 1.15);
    const whale = whaleModel(world, 0.75); whale.position.set(0, 7.6, -1.5);
    for (const x of [-2.6, 2.6]) k.S.cyl(world, 0.03, 0.03, 4, 0xcbd5e1, x, 8.4, -1.5, 4, flat);
    animate(t => { whale.rotation.y = Math.sin(t * 0.2) * 0.2; whale.userData.fluke.rotation.z = Math.sin(t * 0.8) * 0.25; whale.position.y = 7.6 + Math.sin(t * 0.5) * 0.25; });
    for (let i = 0; i < 4; i++) { const z = 3.6 + i * 1.6; k.S.box(world, 1.4, 1, 0.3, 0x94a3b8, -14, 0, z); k.S.box(world, 0.15, 0.1, 1.1, 0xfacc15, -14.2, 0.9, z + 0.7, flat); }
    wallTank(2, Z0 + 0.8, 7, 4, 0x22d3ee); school(2, Z0 + 1.35, 3, 0.25, 1.8, 4.7, 7, [0xfb923c, 0x2563eb, 0xfacc15], { speed: 0.5, size: 0.7 });
    wallTank(12, Z0 + 0.8, 7, 4, 0x38bdf8); school(12, Z0 + 1.35, 3, 0.25, 1.8, 4.7, 6, [0xf8fafc, 0x94a3b8], { speed: 0.5, size: 0.7 });
    k.S.box(world, 0.2, 3, 5, 0x0f2a44, X0 + 0.15, 1.2, -6); label('<b>Map</b><i>exhibits round the park</i>', X0 + 0.5, 5, -6);
    bench(0, 0, 0, 8.5, Math.PI * 1.1, Math.PI * 1.36, 0x0ea5e9, 3);
    bench(1, 0, 0, 8.5, Math.PI * 1.62, Math.PI * 1.9, 0x0ea5e9, 3);
    straightBench(2, 8, 10.5, 14, 10.5, 0x0ea5e9, 3, Math.PI);
    for (const [x, z] of [[-16, -10], [16, -10], [16, 11], [-16, 11]]) planter(x, z);
    lamp(-6, 10); lamp(6, 10);
    const s = k.sign(world, 'TICKETS', 3.2, 0.7, 0, 1.3, 3.1, { bg: '#0ea5e9', fg: '#ffffff' }); s.scale.z = 0.5;
    // entrance hall decorations, shown once bought
    const deco = id => { const g = new THREE.Group(), w = world; world.add(g); world = g; HALL_G[id] = g; return () => { world = w; }; };
    let done = deco('banners');
    for (const [x, c] of [[-9, 0xf472b6], [-4.5, 0xfacc15], [4.5, 0x38bdf8], [9, 0x34d399]]) {
      k.S.box(world, 1.4, 2.2, 0.06, c, x, 4.4, Z0 + 0.5, flat);
      k.S.cyl(world, 0.02, 0.02, 2.6, 0xe2e8f0, x + 2, 0, Z0 + 2.4, 4, flat); k.S.ball(world, 0.45, c, x + 2, 2.9, Z0 + 2.4, { edges: false });
    }
    done(); done = deco('statue');
    k.S.cyl(world, 1.3, 1.5, 0.8, 0x94a3b8, -9, 0, -5, 16); k.S.ball(world, 1.1, 0xc2410c, -9, 2.2, -5);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const t = k.cyl(world, 0.12, 0.22, 1.6, 0xc2410c, -9 + Math.cos(a) * 0.9, 0.8, -5 + Math.sin(a) * 0.9, 6); t.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
    done(); done = deco('photo');
    k.S.box(world, 2.2, 2.6, 1.8, 0x0ea5e9, 9.5, 0, -6); k.S.box(world, 1.8, 1.0, 0.06, 0x082f49, 9.5, 1.3, -5.08, flat);
    const ph = k.sign(world, 'PHOTOS $6', 2.0, 0.5, 9.5, 2.9, -5.05, { bg: '#facc15', fg: '#0f2a44' }); ph.scale.z = 0.5;
    done(); done = deco('arch');
    for (const x of [-3.2, 3.2]) { k.S.cyl(world, 0.45, 0.55, 4.6, 0xfb7185, x, 0, 9.6, 8); for (let y = 0.8; y < 4.4; y += 0.9) k.S.ball(world, 0.18, 0xe0f2fe, x + 0.6, y, 9.6, { edges: false, emissive: 0x0ea5e9 }); }
    k.S.box(world, 7.4, 0.6, 0.9, 0xfb7185, 0, 4.4, 9.6);
    done();
  });
  showHall();
  ROOMS.lobby.queue = u => ROOMS.lobby.curve.getPointAt(Math.max(0.05, 0.43 - u * 0.032));

  // ---------- reef gallery ----------
  room('reef', { floor: 0x173a5e, wall: 0x9d174d, band: 0xf472b6, mural: 0xf9a8d4, door: 5, exit: 6, route: [[-12, 7], [-3, 8.2], [5, 6], [8.5, 0], [12, 4]], spot: [4.6, 0.2], meterAt: [-3, 10.2, -3], tankHit: [13, 8, 13, -3, 4, -3] }, () => {
    const cx = -3, cz = -3, r = 6;
    k.S.cyl(world, r + 0.4, r + 0.4, 0.6, 0x0f172a, cx, 0, cz, 40);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 7, 40, 1, true), waterMat(0x22d3ee, 0.42)); water.position.set(cx, 3.6, cz); world.add(water);
    // a clear glass lid: no dark rim on top
    const lid = new THREE.Mesh(new THREE.CircleGeometry(r, 40), glassMat); lid.rotation.x = -Math.PI / 2; lid.position.set(cx, 7.12, cz); world.add(lid);
    const top = new THREE.Mesh(new THREE.CircleGeometry(r - 0.05, 40), waterMat(0x67e8f9, 0.35)); top.rotation.x = -Math.PI / 2; top.position.set(cx, 7.05, cz); world.add(top);
    sector(cx, cz, r - 0.05, r + 0.1, 0, Math.PI * 2, 0.08, 0xbae6fd, 7.1, flat);
    k.S.cyl(world, r - 0.2, r - 0.2, 0.3, C.sand, cx, 0.6, cz, 30, flat);
    const COR = [0xf472b6, 0xfb923c, 0xa78bfa, 0xfacc15, 0xf43f5e, 0x34d399];
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, rr = 1 + Math.random() * 3.8, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, c = COR[i % COR.length];
      if (i % 3 === 0) { k.S.cyl(world, 0.12, 0.2, 1.6, c, x, 0.9, z, 5, flat); k.S.ball(world, 0.35, c, x, 2.6, z, flat); }
      else if (i % 3 === 1) k.S.cone(world, 0.5, 1.4 + Math.random(), c, x, 0.9, z, 6, flat);
      else k.S.ball(world, 0.55, c, x, 1.0, z, flat); }
    k.S.ball(world, 1.6, 0x64748b, cx + 0.5, 1.0, cz - 0.5, flat).scale.set(1.3, 0.8, 1);
    for (let i = 0; i < 5; i++) kelp(cx - 3 + i * 1.4, cz - 4 + (i % 2), 3 + i % 3);
    sp('clown', () => school(cx, cz, r - 0.8, r - 0.8, 1.5, 6.4, 14, [0xfb923c], { kind: 'stripe', speed: 0.45 }));
    sp('tang', () => school(cx, cz, r - 1, r - 1, 2, 6, 10, [0x2563eb], { speed: 0.5 }));
    sp('seahorse', () => {
      wallTank(10.5, Z0 + 0.8, 10, 4, 0x2dd4bf);
      for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.position.set(6.5 + i * 1.6, 2.4 + (i % 2) * 1.2, Z0 + 1.35); world.add(g); const b = k.ball(g, 0.22, [0xfacc15, 0xfb923c][i % 2], 0, 0, 0, flat); b.scale.set(0.8, 1.5, 0.8); k.S.cone(g, 0.12, 0.6, [0xfacc15, 0xfb923c][i % 2], 0, -0.9, 0, 4, flat).rotation.z = Math.PI; const ph = i; animate(t => { g.position.y = 2.4 + (ph % 2) * 1.2 + Math.sin(t + ph) * 0.3; }); }
      label('<b>Seahorse wall</b>', 10.5, 7.2, Z0 + 1);
    });
    sp('clam', () => { for (const [x, z] of [[cx - 2, cz + 2.5], [cx + 2.6, cz + 1.4]]) { const a = k.dome(world, 0.8, 0x7c3aed, x, 0.9, z, 10); a.scale.y = 0.5; const b = k.dome(world, 0.8, 0x22d3ee, x, 0.95, z, 10, { edges: false, emissive: 0x0e7490 }); b.scale.y = 0.2; b.rotation.x = 0.4; } });
    sp('moray', () => { const e = fishMesh(0x4d7c0f, 1.2, 'eel'); e.position.set(cx + 0.4, 1.4, cz + 0.8); world.add(e); animate(t => { e.rotation.y = 1.2 + Math.sin(t * 0.7) * 0.5; e.position.x = cx + 0.4 + Math.sin(t * 0.5) * 0.4; }); });
    straightBench(0, -11, 11.6, -4, 11.6, 0xf472b6, 3, Math.PI);   // facing the reef column
    straightBench(1, 8, -8.6, 14, -8.6, 0xf472b6, 3, Math.PI);     // facing the seahorse wall
    straightBench(2, 1, 11.6, 7, 11.6, 0xf472b6, 3, Math.PI);
    planter(16, -11); planter(16, 11); lamp(-14, 11, 3.4, 0xf9a8d4); lamp(15, -4, 3.4, 0xf9a8d4);
  });

  // ---------- touch pool ----------
  room('touch', { floor: 0x115e59, wall: 0xc2410c, band: 0xfdba74, mural: 0xfed7aa, door: 7, exit: 7, route: [[-12, 8], [-3, 9], [6, 8.5], [12, 7]], spot: [-1, 4.3], meterAt: [-1, 5, -2], tankHit: [20, 3, 11, -1, 1, -2] }, () => {
    const cx = -1, cz = -2;
    slab(blob(cx, cz, 9.5, 5.2, 36, 0.16), 0.9, 0x94a3b8, 0, flat);
    const inner = blob(cx, cz, 8.7, 4.5, 36, 0.16);
    slab(inner, 0.2, 0x0891b2, 0.75, flat);
    waterVolume(inner, 0.12, 0x5eead4, 0.95);
    for (let i = 0; i < 8; i++) { const a = i * 0.8; k.S.ball(world, 0.6 + Math.random() * 0.5, 0x78716c, cx + Math.cos(a) * 5.4, 0.6, cz + Math.sin(a) * 2.6, flat); }
    for (let i = 0; i < 6; i++) kelp(cx - 6 + i * 2.4, cz - 3.2, 1.2, 0x15803d);
    sp('star', () => { for (let i = 0; i < 9; i++) k.S.cone(world, 0.38, 0.12, [0xf97316, 0xf43f5e, 0xfacc15][i % 3], cx - 5 + i * 1.25, 0.95, cz + Math.sin(i * 1.7) * 2, 5, flat); });
    sp('hermit', () => { for (let i = 0; i < 5; i++) { const g = new THREE.Group(); world.add(g); const s = k.cone(g, 0.25, 0.4, 0xfde68a, 0, 0, 0, 6, flat); s.rotation.z = 1.2; k.S.box(g, 0.3, 0.12, 0.3, 0xdc2626, 0.2, 0, 0, flat); const ph = i * 1.3; animate(t => { const a = t * 0.15 + ph; g.position.set(cx + Math.cos(a) * 4, 0.95, cz + Math.sin(a) * 1.8); g.rotation.y = -a; }); } });
    sp('horseshoe', () => { for (let i = 0; i < 3; i++) { const g = new THREE.Group(); world.add(g); const d = k.dome(g, 0.6, 0x78350f, 0, 0, 0, 10); d.scale.y = 0.4; k.S.cyl(g, 0.04, 0.04, 0.8, 0x78350f, -0.8, 0.05, 0, 4, flat).rotation.z = Math.PI / 2; const ph = i * 2; animate(t => { const a = -t * 0.1 + ph; g.position.set(cx + Math.cos(a) * 6, 0.95, cz + Math.sin(a) * 2.8); g.rotation.y = -a + Math.PI; }); } });
    sp('lobster', () => { const g = new THREE.Group(); world.add(g); const b = k.ball(g, 0.3, 0x2563eb, 0, 0, 0, flat); b.scale.set(2.2, 0.8, 1); const t = k.cone(g, 0.3, 0.6, 0x1d4ed8, -0.85, 0, 0, 4, flat); t.rotation.z = Math.PI / 2;
      for (const z of [-0.35, 0.35]) { k.S.cyl(g, 0.05, 0.05, 0.6, 0x2563eb, 0.75, 0, z, 4, flat).rotation.z = Math.PI / 2; const c = k.ball(g, 0.2, 0x3b82f6, 1.15, 0, z * 1.4, flat); c.scale.set(1.6, 0.6, 0.9); k.S.cyl(g, 0.015, 0.015, 1.2, 0x93c5fd, 0.9, 0.35, z * 0.4, 3, flat).rotation.z = -0.9; }
      animate(tt => { const a = tt * 0.15; g.position.set(cx + Math.cos(a) * 3.6, 0.98, cz + Math.sin(a) * 1.6); g.rotation.y = -a - Math.PI / 2; }); });
    sp('ray', () => { const ray = new THREE.Group(); world.add(ray); const b = k.cone(ray, 1, 0.2, 0x57534e, 0, 0, 0, 4, flat); b.rotation.y = Math.PI / 4; b.scale.z = 0.7; k.S.box(ray, 1.2, 0.05, 0.08, 0x57534e, -1.1, 0, 0, flat);
      animate(t => { const a = t * 0.4; ray.position.set(cx + Math.cos(a) * 6, 0.85, cz + Math.sin(a) * 3.2); ray.rotation.y = -a; ray.rotation.z = Math.sin(t * 3) * 0.15; }); });
    for (let i = 0; i < 10; i++) { const a = Math.PI * (0.08 + i * 0.093); stool(i < 5 ? 0 : 1, cx + Math.cos(a) * 10.6, cz + Math.sin(a) * 6.2, Math.atan2(-Math.cos(a), -Math.sin(a) * 1.7), [0xfacc15, 0x38bdf8, 0xf472b6][i % 3]); }
    straightBench(2, -14, -11, -8, -11, 0xfb923c, 3, 0);
    wallTank(-6, Z0 + 0.8, 7, 3.6, 0x5eead4); school(-6, Z0 + 1.35, 3, 0.25, 1.8, 4.3, 6, [0xfacc15, 0xf43f5e], { speed: 0.5, size: 0.7 });
    wallTank(8, Z0 + 0.8, 7, 3.6, 0x5eead4); school(8, Z0 + 1.35, 3, 0.25, 1.8, 4.3, 6, [0x38bdf8], { speed: 0.5, size: 0.7 });
    k.S.box(world, 2.6, 1.1, 1.2, 0xe2e8f0, 15.5, 0, -3); k.S.box(world, 0.7, 0.4, 0.15, 0x94a3b8, 15.5, 1.1, -3.3, flat);
    label('<b>Hand-wash</b>', 15.5, 3.4, -3);
    planter(16, 11); planter(-16, -11, 0.8); lamp(-13, 11, 3.4, 0xfed7aa);
  });

  // ---------- jellyfish tower ----------
  room('jelly', { floor: 0x0b1630, wall: 0x1e1b4b, band: 0xa78bfa, mural: 0x6d28d9, door: 6, exit: 6, light: [0.55, 0.45], park: [-12, 0, 'back'], route: [[-12, 7], [-4, 7.5], [4, 7.5], [12, 6]], spot: [3.4, 2], meterAt: [0, 10.6, -1], tankHit: [28, 7, 14, 0, 3.5, -4] }, () => {
    slab(blob(0, 0, 15, 11, 40, 0.04), 0.04, 0x1e1b4b, 0.01, flat);
    const tubes = [];
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1.08 + i / 6 * 0.84), x = 13 * Math.cos(a), z = 3 + 13 * Math.sin(a) * 0.85;
      k.S.cyl(world, 1.6, 1.6, 0.6, 0x0f172a, x, 0, z, 24);
      const c = [0xfb923c, 0xf472b6, 0x38bdf8, 0x22d3ee, 0xf472b6, 0xfb923c, 0x38bdf8][i];
      const w = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 5.8, 24, 1, true), waterMat(c, 0.32)); w.position.set(x, 3.5, z); world.add(w);
      k.S.cyl(world, 1.6, 1.6, 0.4, 0x0f172a, x, 6.4, z, 24);
      k.S.cyl(world, 1.4, 1.4, 0.08, c, x, 0.62, z, 24, { edges: false, emissive: c });
      tubes.push([x, z]);
    }
    k.S.cyl(world, 2.9, 2.9, 0.6, 0x0f172a, 0, 0, -1, 32);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 6.2, 32, 1, true), waterMat(0xe0e7ff, 0.3)); w.position.set(0, 3.7, -1); world.add(w);
    k.S.cyl(world, 2.9, 2.9, 0.4, 0x0f172a, 0, 6.8, -1, 32);
    sp('moon', () => { for (let j = 0; j < 9; j++) jelly((Math.random() - 0.5) * 3, 2.2 + (j % 4) * 1.1, -1 + (Math.random() - 0.5) * 3, 0xe0e7ff, 0.9); });
    sp('nettle', () => { for (const t of [tubes[0], tubes[5]]) for (let j = 0; j < 4; j++) jelly(t[0] + (Math.random() - 0.5) * 1.2, 2.4 + j, t[1] + (Math.random() - 0.5) * 1.2, 0xfb923c, 0.75); });
    sp('upside', () => { // a low round table tank of upside-down jellies, out in front
      k.S.cyl(world, 1.8, 1.9, 0.9, 0x0f172a, -9, 0, 1.5, 20); const t = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.6, 20), waterMat(0x5eead4, 0.5)); t.position.set(-9, 1.2, 1.5); world.add(t);
      for (let j = 0; j < 4; j++) jelly(-9 + Math.cos(j * 1.6) * 0.8, 1.05, 1.5 + Math.sin(j * 1.6) * 0.8, 0x99f6e4, 0.5, true);
      label('<b>Upside-down jellies</b>', -9, 3, 1.5); });
    sp('mane', () => { for (const t of [tubes[1], tubes[4]]) for (let j = 0; j < 2; j++) jelly(t[0], 3 + j * 1.6, t[1], 0xdc2626, 1.25); });
    sp('comb', () => { for (const t of [tubes[2], tubes[3], tubes[6]]) for (let j = 0; j < 4; j++) { const c = [0x22d3ee, 0xa3e635, 0xf0abfc, 0xfde047][j]; jelly(t[0] + (Math.random() - 0.5), 2.4 + j, t[1] + (Math.random() - 0.5), c, 0.55); } });
    for (const [x, z, lv] of [[-5, 2.5, 0], [-2, 3.8, 0], [2, 3.8, 0], [5, 2.5, 0], [-7.5, 0, 1], [7.5, 0, 1]]) stool(lv, x, z, Math.atan2(-x, -1 - z), 0x7c3aed, 0.5);
    bench(2, 0, -1, 6.4, Math.PI * 0.3, Math.PI * 0.7, 0x6d28d9, 4);
    // floating glow dots in the dark
    for (let i = 0; i < 18; i++) { const d = k.ball(world, 0.07, 0xc4b5fd, (Math.random() - 0.5) * 30, 2 + Math.random() * 4, (Math.random() - 0.5) * 20, { edges: false, emissive: 0xa78bfa }); const ph = Math.random() * 6; animate(t => { d.position.y += Math.sin(t + ph) * 0.003; }); }
  });

  // ---------- cold waters ----------
  room('cold', { floor: 0x0c4a6e, wall: 0x7dd3fc, band: 0xffffff, mural: 0xe0f2fe, door: 7, exit: 8, route: [[-12, 8], [-5, 7.8], [3, 8.4], [12, 8]], spot: [-1, 1.8], meterAt: [-1, 8.5, -8], tankHit: [22, 6, 12, -1, 3, -8] }, () => {
    const cx = -1, cz = -9.5, r = 10.4;
    const arc = [];
    for (let i = 0; i <= 30; i++) { const a = Math.PI * (0.1 + i / 30 * 0.8); arc.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
    slab([...arc, [cx - r - 0.6, Z0 + 0.2], [cx + r + 0.6, Z0 + 0.2]].reverse(), 0.6, 0x0f172a, 0, flat);
    waterVolume([...arc, [cx - r, Z0 + 0.2], [cx + r, Z0 + 0.2]].reverse(), 2.6, 0x7dd3fc, 0.5);
    slab([[cx - 11, Z0 + 0.2], [cx + 11, Z0 + 0.2], [cx + 9, Z0 + 2.8], [cx + 3, Z0 + 3.6], [cx - 3, Z0 + 2.4], [cx - 9, Z0 + 3.2]], 2.9, 0xf1f5f9, 0, flat);
    for (const [x, h] of [[cx - 7, 4.4], [cx + 6, 5.2], [cx + 1, 3.6]]) { k.S.cone(world, 2.4, h, 0x94a3b8, x, 2.9, Z0 + 1.4, 6, flat); k.S.cone(world, 1.1, h * 0.35, 0xffffff, x, 2.9 + h * 0.65, Z0 + 1.4, 6, flat); }
    glassArc(cx, cz, r, Math.PI * 0.1, Math.PI * 0.9, 3.4);
    // snow falling over the shelf
    const flakes = []; for (let i = 0; i < 30; i++) flakes.push(k.ball(world, 0.08, 0xffffff, cx - 10 + Math.random() * 20, 3 + Math.random() * 4, Z0 + 0.5 + Math.random() * 4, flat));
    animate((t, dt) => flakes.forEach(f => { f.position.y -= dt * 0.8; if (f.position.y < 3) f.position.y = 7.5; }));
    sp('penguin', () => { for (let i = 0; i < 9; i++) penguin(cx - 7.5 + i * 1.8, Z0 + 2.4 + (i % 2) * 0.5, Math.random() - 0.5).position.y = 2.9; school(cx, cz + 4.5, 7, 2.2, 0.9, 2.6, 4, [0x1f2937], { speed: 0.6 }); });
    sp('puffin', () => {
      for (const [x, z, s] of [[-15.5, -6, 1.6], [-14, -3, 1.1], [-16.5, -2, 0.9]]) k.S.ball(world, s, 0x78716c, x, s * 0.6, z, flat);
      for (const [x, z, y] of [[-15.4, -6, 2.4], [-14.2, -3, 1.6], [-16.4, -2.2, 1.3]]) { const p = penguin(x, z, 0.6); p.scale.setScalar(0.6); p.position.y = y; k.S.cone(p, 0.2, 0.34, 0xf97316, 0, 1.0, 0.3, 4, flat).rotation.x = Math.PI / 2; }
      label('<b>Puffins</b>', -15, 5, -4); });
    sp('seal', () => { const s = new THREE.Group(); s.position.set(cx + 6, 2.9, Z0 + 2.6); world.add(s); const b = k.ball(s, 0.6, 0x9ca3af, 0, 0.4, 0, flat); b.scale.set(2, 0.8, 0.9); k.S.ball(s, 0.4, 0x9ca3af, 1.2, 0.7, 0, flat); animate(t => { s.rotation.z = Math.sin(t * 0.8) * 0.05; }); });
    sp('otter', () => {
      slab(blob(14, -6, 3.6, 3, 24), 0.7, 0x94a3b8, 0, flat); waterVolume(blob(14, -6, 3.1, 2.5, 24), 0.2, 0x38bdf8, 0.55);
      for (let i = 0; i < 2; i++) { const ot = new THREE.Group(); world.add(ot); const b = k.ball(ot, 0.45, 0x78350f, 0, 0, 0, flat); b.scale.set(2, 0.6, 0.8); k.S.ball(ot, 0.3, 0xd6b98c, 0.9, 0.15, 0, flat);
        animate(t => { const a = t * 0.5 + i * Math.PI; ot.position.set(14 + Math.cos(a) * 1.6, 0.85, -6 + Math.sin(a) * 1.2); ot.rotation.y = -a - Math.PI / 2; }); }
      label('<b>Sea otters</b>', 14, 4, -6); });
    sp('leopard', () => school(cx, cz + 4, 6, 2, 1.2, 1.8, 1, [0x6b7280], { kind: 'barra', size: 1.6, speed: 0.3, one: true }));
    bench(0, cx, cz, 14.2, Math.PI * 0.4, Math.PI * 0.6, 0x0ea5e9, 3);
    bench(1, cx, cz, 14.2, Math.PI * 0.64, Math.PI * 0.8, 0x0ea5e9, 3);
    bench(2, cx, cz, 14.2, Math.PI * 0.2, Math.PI * 0.36, 0x0ea5e9, 3);
    lamp(-16, 11, 3.4, 0xe0f2fe); lamp(16, 11, 3.4, 0xe0f2fe);
  });

  // ---------- shark tunnel ----------
  const SHARK_TANK = smooth([[-17.5, -13], [14, -13], [18, -8], [17.5, 2], [13, 9.5], [3, 10], [-8, 8], [-16, 6], [-18.2, -4]], 80);
  room('shark', { floor: 0x0f2a44, wall: 0x1e3a8a, band: 0x38bdf8, door: 1, exit: 6, staff: [0, 11.5, 'left'], route: [[-12, -2.5], [-4, -6], [4, -4.5], [10, 1], [14, 5]], spot: [-4, -6], meterAt: [2, 9, -6], tankHit: [32, 6, 20, 0, 3, -3] }, () => {
    const tank = SHARK_TANK;
    slab(tank, 0.5, 0x0f172a, 0, flat);
    waterVolume(tank, 6, 0x0891b2, 0.5);
    ribbon(new THREE.CatmullRomCurve3(tank.map(([x, z]) => new THREE.Vector3(x, 0, z)), true), 0.5, 0x0f172a, 6.52, 200);
    for (let i = 0; i < 14; i++) k.S.ball(world, 0.8 + Math.random() * 0.9, 0x57534e, -14 + Math.random() * 28, 0.6, -12 + Math.random() * 4, flat);
    for (let i = 0; i < 10; i++) kelp(-15 + i * 3.2, -12.2 + Math.random() * 2, 2 + Math.random() * 3);
    for (let i = 0; i < 6; i++) k.S.ball(world, 0.7 + Math.random() * 0.6, 0x57534e, -14 + i * 5, 0.6, 8 - Math.random() * 1.5, flat);
    school(-2, -4, 12, 6, 1, 5, 14, [0xcbd5e1, 0xfacc15], { size: 0.7, speed: 0.5 });
    sp('nurse', () => school(0, -6, 12, 4, 1.1, 1.6, 2, [0], { kind: 'zebra', size: 0.8, speed: 0.12, one: true }));
    sp('turtle', () => school(0, -3, 10, 5, 2, 3.4, 2, [0], { kind: 'turtle', size: 1.2, speed: 0.14, one: true }));
    sp('zebra', () => school(1, -4, 11, 6, 2.6, 3.4, 2, [0], { kind: 'zebra', size: 0.85, speed: 0.18, one: true }));
    sp('hammer', () => school(0, -3, 13, 7, 4.4, 5.2, 2, [0], { kind: 'hammer', size: 0.95, speed: 0.22, one: true }));
    sp('saw', () => school(0, -5, 12, 5, 1.2, 1.6, 1, [0], { kind: 'saw', size: 1, speed: 0.1, one: true }));
    sp('white', () => school(0, -3, 13, 7, 4.8, 5.4, 1, [0], { kind: 'white', size: 1.3, speed: 0.2, one: true }));
    straightBench(0, -14, 12, -6, 12, 0x0ea5e9, 4, Math.PI);
    straightBench(1, -2, 12.4, 6, 12.4, 0x0ea5e9, 4, Math.PI);
    straightBench(2, 8, 12.4, 14, 12.4, 0x0ea5e9, 3, Math.PI);
    label('<b>Acrylic tunnel</b>', 2, 8, -4);
  });
  {
    const rec = ROOMS.shark, c = rec.curve; world = root = VIEWS.shark.root;
    const inside = (x, z) => { let ins = false; for (let i = 0, j = SHARK_TANK.length - 1; i < SHARK_TANK.length; j = i++) { const [xi, zi] = SHARK_TANK[i], [xj, zj] = SHARK_TANK[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins; } return ins; };
    for (let u = 0; u <= 1; u += 0.006) {
      const p = c.getPointAt(u); if (!inside(p.x, p.z)) continue;
      const t = c.getTangentAt(u), hd = Math.atan2(t.x, t.z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.07, 4, 16, Math.PI), mat(0xe0f2fe)); ring.position.set(p.x, 0.3, p.z); ring.rotation.y = hd; world.add(ring);
      const pane = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.65, 16, 1, true, -Math.PI / 2, Math.PI), glassMat);
      pane.rotation.order = 'YXZ'; pane.rotation.set(-Math.PI / 2, hd, 0); pane.position.set(p.x, 0.3, p.z); world.add(pane);
    }
  }

  // ---------- deep ocean hall ----------
  room('deep', { floor: 0x0b1f35, wall: 0x172554, band: 0x1d4ed8, mural: 0x1e40af, door: 6, exit: 6, light: [1.0, 0.85], park: [0, 11.2, 'left'], route: [[-12, 8], [-4, 10.6], [4, 10.6], [12, 8]], spot: [-11.6, 4.6], meterAt: [0, 12, -6], tankHit: [30, 9, 14, 0, 4.5, -6] }, () => {
    const cx = 0, cz = 8, r = 15;
    const ocean = [];
    for (let i = 0; i <= 30; i++) { const a = Math.PI * (1.12 + i / 30 * 0.76); ocean.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
    ocean.push([cx + 17.5, Z0 + 0.2], [cx - 17.5, Z0 + 0.2]);
    slab(ocean, 0.5, 0x0f172a, 0, flat);
    waterVolume(ocean, 9, 0x1d4ed8, 0.5);
    glassArc(cx, cz, r, Math.PI * 1.12, Math.PI * 1.88, 9.4);
    school(0, -7, 13, 4, 1.5, 8.5, 24, [0xcbd5e1, 0x94a3b8], { speed: 0.5, size: 0.8 });
    for (let i = 0; i < 8; i++) k.S.ball(world, 1 + Math.random(), 0x334155, -14 + i * 4, 0.6, -12.5 + Math.random() * 2, flat);
    for (let i = 0; i < 8; i++) kelp(-13 + i * 3.6, -11 + Math.random() * 2, 4 + Math.random() * 3, 0x166534);
    sp('manta', () => school(0, -7, 11, 3.5, 3, 7.5, 2, [0], { kind: 'manta', size: 0.95, speed: 0.18, one: true }));
    sp('mola', () => school(0, -6, 9, 3, 4, 6, 1, [0], { kind: 'mola', size: 0.9, speed: 0.08, one: true }));
    sp('grouper', () => school(0, -8, 10, 3, 1.6, 2.6, 2, [0x78350f], { size: 3, speed: 0.1, one: true }));
    sp('whale', () => school(0, -7.5, 9, 3, 5, 5.5, 1, [0], { kind: 'whaleshark', size: 0.85, speed: 0.1, one: true }));
    sp('angler', () => { for (const [x, z, ph] of [[-8, -9.5, 0], [6, -10.5, 2]]) { const g = new THREE.Group(); world.add(g); const b = k.ball(g, 0.6, 0x1c1917, 0, 0, 0, flat); b.scale.set(1.2, 1, 0.9);
      const jaw = k.cone(g, 0.45, 0.4, 0xe7e5e4, 0.65, -0.15, 0, 6, flat); jaw.rotation.z = -Math.PI / 2; k.S.cyl(g, 0.03, 0.03, 0.9, 0x44403c, 0.3, 0.8, 0, 4, flat).rotation.z = -0.6;
      k.S.ball(g, 0.16, 0xfef08a, 0.75, 1.2, 0, { edges: false, emissive: 0xfde047 }); const t = k.cone(g, 0.4, 0.5, 0x1c1917, -0.85, 0, 0, 3, flat); t.rotation.z = Math.PI / 2;
      animate(tt => { g.position.set(x + Math.sin(tt * 0.12 + ph) * 3, 1.4 + Math.sin(tt * 0.5 + ph) * 0.2, z); g.rotation.y = Math.cos(tt * 0.12 + ph) > 0 ? 0 : Math.PI; }); } });
    sp('squid', () => { const g = new THREE.Group(); world.add(g); const b = k.cone(g, 0.8, 4.2, 0xb91c1c, 0, 0, 0, 8, flat); b.rotation.z = Math.PI / 2; b.position.x = 1.6; k.S.ball(g, 0.35, 0xfef3c7, -0.2, 0.3, 0.55, flat);
      const arms = []; for (let i = 0; i < 8; i++) { const a = k.cyl(g, 0.07, 0.03, 3.4 + (i < 2 ? 2 : 0), 0x991b1b, -2, 0, 0, 5, flat); a.rotation.z = Math.PI / 2; a.position.set(-1.8 - (i < 2 ? 1 : 0), Math.sin(i) * 0.35, Math.cos(i) * 0.35); arms.push(a); }
      animate(tt => { const a = tt * 0.05; g.position.set(Math.cos(a) * 9, 3.2 + Math.sin(tt * 0.3) * 0.6, -8 + Math.sin(a) * 2.5); g.rotation.y = -a - Math.PI / 2; arms.forEach((m, i) => { m.rotation.y = Math.sin(tt * 1.2 + i) * 0.15; }); }); });
    // stepped seating facing the window: one row per seating level
    for (let s = 0; s < 3; s++) {
      const g = seatLevel(s), w = world; world = g;
      sector(cx, cz, r - 4.6 - s * 1.7, r - 3.4 - s * 1.7, Math.PI * 1.22, Math.PI * 1.78, 0.5 + s * 0.5, [0x0ea5e9, 0x0284c7, 0x0369a1][s]);
      world = w;
      for (let i = 0; i < 5; i++) { const a = Math.PI * (1.27 + i / 4 * 0.46), rr = r - 4 - s * 1.7; SEATS.deep.spots.push({ level: s, x: cx + rr * Math.cos(a), z: cz + rr * Math.sin(a), y: 0.5 + s * 0.5, rot: Math.atan2(Math.cos(a), Math.sin(a)), by: null }); }
    }
    lamp(-16, 12, 3.4, 0x93c5fd); lamp(16, 12, 3.4, 0x93c5fd);
  });

  // ---------- shipwreck lagoon ----------
  room('ship', { floor: 0x1e3a5a, wall: 0x0f766e, band: 0x5eead4, mural: 0x2dd4bf, door: 2, exit: 2, noPath: true, walkY: 0.35, route: [[-15.5, 0.5], [-12.4, 6], [-6, 10.2], [1, 11.4], [8, 10], [13.4, 5.6], [15.5, 0.5]], spot: [0, 10], meterAt: [0, 8, -4], tankHit: [26, 4, 17, 0, 2, -4] }, () => {
    const cx = 0, cz = -4;
    slab(blob(cx, cz, 13, 8.5, 40, 0.08), 0.6, 0x57534e, 0, flat);
    waterVolume(blob(cx, cz, 12.2, 7.8, 40, 0.08), 2, 0x0d9488, 0.2);
    const hs = new THREE.Shape();
    hs.moveTo(-4.5, 1.2); hs.lineTo(4.2, 1.2); hs.lineTo(5.4, 2.6); hs.lineTo(3.8, 0); hs.quadraticCurveTo(0, -1.4, -3.6, 0); hs.lineTo(-5, 2.2); hs.closePath();
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 3, bevelEnabled: false }); hg.translate(0, 0, -1.5); hg.scale(1.6, 1.6, 1.6);
    const hull = k.mesh(world, hg, 0x7c4a2d, cx + 1, 0.4, cz - 1); hull.rotation.set(0.1, -0.3, 0.35);
    const mast = k.cyl(world, 0.2, 0.25, 9, 0x5b3a22, cx + 0.6, 2, cz - 0.8, 6); mast.rotation.z = 0.5;
    const sail = k.flag(world, 3.6, 2.6, 0xf5f5f4, cx - 1.8, 6.4, cz - 0.8); sail.rotation.set(0, -0.3, 0.5);
    k.S.box(world, 1.4, 0.9, 1, 0xb45309, cx - 6, 0.5, cz + 3); k.S.box(world, 1.4, 0.15, 1.02, 0xfacc15, cx - 6, 1.4, cz + 3);
    for (let i = 0; i < 6; i++) kelp(cx - 9 + i * 3.6, cz + 4.5, 2.4, 0x0f766e);
    sp('lion', () => school(cx, cz, 10, 6, 0.8, 1.9, 8, [0xdc2626], { kind: 'lion', speed: 0.35 }));
    sp('barra', () => school(cx, cz, 9, 5, 1.2, 1.8, 3, [0x94a3b8], { kind: 'barra', size: 1.4, speed: 0.3, one: true }));
    sp('jacks', () => school(cx, cz, 8, 5, 0.8, 1.8, 14, [0xfacc15], { speed: 0.6, size: 0.7 }));
    sp('octo', () => { const oct = new THREE.Group(); oct.position.set(cx + 7, 0.8, cz + 2); world.add(oct); const hd = k.ball(oct, 0.8, 0xc2410c, 0, 0.6, 0, flat); hd.scale.y = 1.3;
      const arms = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, arm = k.cyl(oct, 0.12, 0.06, 1.6, 0xc2410c, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 4, flat); arm.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); arms.push(arm); }
      animate(t => arms.forEach((a, i) => a.rotation.y = Math.sin(t * 1.5 + i) * 0.3)); });
    sp('oar', () => { const g = new THREE.Group(); g.userData.keep = 1; world.add(g); for (let i = 0; i < 12; i++) { k.S.box(g, 0.5, 0.3, 0.08, 0xe2e8f0, -i * 0.48, 0, 0, flat); k.S.box(g, 0.5, 0.12, 0.06, 0xdc2626, -i * 0.48, 0.2, 0, flat); }
      animate(t => { const a = t * 0.15; g.position.set(cx + Math.cos(a) * 7, 1.4, cz + Math.sin(a) * 4); g.rotation.y = -a - Math.PI / 2; g.children.forEach((m, i) => m.position.y = (i % 2 ? 0.2 : 0) + Math.sin(t * 3 - i * 0.3) * 0.15); }); });
    sector(cx, cz, 13.4, 17.2, Math.PI * -0.04, Math.PI * 1.04, 0.35, C.woodLight);
    for (let i = 0; i <= 18; i++) { const a = Math.PI * (-0.04 + i * 0.0578); k.S.cyl(world, 0.12, 0.12, 1.2, 0x5b3a22, cx + 13.5 * Math.cos(a), 0.35, cz + 13.5 * Math.sin(a), 6); }
    sector(cx, cz, 13.46, 13.56, Math.PI * -0.04, Math.PI * 1.04, 0.1, 0xd6b98c, 1.4, flat);
    for (const [lv, a0, a1] of [[0, 0.2, 0.36], [1, 0.64, 0.8], [2, 0.44, 0.56]]) bench(lv, cx, cz, 16.6, Math.PI * a0, Math.PI * a1, 0x9a6236, 3, 0.35, 'in');
    for (const a of [0.1, 0.5, 0.9]) { const A2 = Math.PI * a; k.S.cyl(world, 0.1, 0.1, 3.2, 0x5b3a22, cx + 17 * Math.cos(A2), 0.35, cz + 17 * Math.sin(A2), 6); k.S.ball(world, 0.3, 0xfde68a, cx + 17 * Math.cos(A2), 3.7, cz + 17 * Math.sin(A2), { edges: false, emissive: 0xfbbf24 }); }
  });

  // ---------- show arena ----------
  room('show', { floor: 0x1e3a5f, wall: 0x0369a1, band: 0xf97316, mural: 0x38bdf8, door: 6, exit: 6, park: [11, 0, 'back'], route: [[-13, 9.5], [-5, 12], [5, 12], [13, 9.5]], spot: [0, -1.6], meterAt: [0, 7, -7], tankHit: [22, 3, 10, 0, 1, -7] }, rec => {
    const cx = 0, cz = -7;
    slab(blob(cx, cz, 11, 4.6, 36), 0.6, 0x94a3b8, 0, flat);
    waterVolume(blob(cx, cz, 10.2, 3.9, 36), 0.9, 0x22d3ee, 0.2);
    slab(blob(cx, Z0 + 2.2, 7, 2, 24), 1.4, 0xe2e8f0, 0, flat);
    const sg = k.sign(world, 'SEA LION SPLASH', 9, 1.6, cx, 4.2, Z0 + 0.1, { bg: '#f97316', fg: '#ffffff' });
    rec.perf = [];
    sp('sealion', () => { for (const dx of [-2.5, 0, 2.5]) { const s = new THREE.Group(); s.position.set(cx + dx, 1.4, Z0 + 2.4); world.add(s);
      const b = k.ball(s, 0.55, 0x78350f, 0, 0.65, 0, flat); b.scale.set(0.8, 1.6, 0.8); k.S.ball(s, 0.38, 0x78350f, 0, 1.7, 0.18, flat); rec.perf.push([s, dx]); }
      const ball = k.ball(world, 0.4, 0xef4444, cx, 4, Z0 + 2.4); rec.ball = ball; });
    sp('dolphin', () => { rec.dol = []; for (let i = 0; i < 2; i++) { const d = fishMesh(0, 1, 'dolphin'); world.add(d); rec.dol.push(d); } });
    sp('orca', () => { rec.orca = fishMesh(0, 1, 'orca'); world.add(rec.orca); });
    animate(t => {
      const on = showOn > 0, sp2 = on ? 2.4 : 0.6;
      rec.perf.forEach(([s, dx]) => { s.rotation.y = Math.sin(t * 1.4 * sp2 + dx) * 0.6; s.position.y = 1.4 + Math.abs(Math.sin(t * 2 * sp2 + dx)) * (on ? 0.9 : 0.15); });
      if (rec.ball) rec.ball.position.set(cx + Math.sin(t * 1.5) * 2.5, 4 + Math.abs(Math.cos(t * 3)) * (on ? 2 : 0.4), Z0 + 2.4);
      (rec.dol || []).forEach((d, i) => { const p = (t * (on ? 0.4 : 0.15) + i * 0.5) % 1; d.position.set(cx - 8 + p * 16, 0.6 + (on ? Math.max(0, Math.sin(p * Math.PI * 2)) * 4 : 0), cz + (i ? 1.4 : -1.4)); d.rotation.z = on ? Math.cos(p * Math.PI * 2) * 0.9 : 0; });
      if (rec.orca) { const p = (t * (on ? 0.25 : 0.08)) % 1, a = p * Math.PI * 2; rec.orca.position.set(cx + Math.cos(a) * 6.5, 0.85 + (on ? Math.max(0, Math.sin(a * 2)) * 3.2 : 0), cz + Math.sin(a) * 2.2); rec.orca.rotation.y = Math.atan2(-Math.cos(a) * 2.2, Math.sin(a) * 6.5) - Math.PI / 2; rec.orca.rotation.z = on ? Math.cos(a * 2) * 0.7 : 0; }
    });
    for (let s = 0; s < 4; s++) {
      const lv = s < 2 ? 0 : s - 1, g = seatLevel(lv), w = world; world = g;
      sector(cx, cz, 8 + s * 1.5, 9.3 + s * 1.5, Math.PI * 0.1, Math.PI * 0.9, 0.5 + s * 0.55, [0xf97316, 0xfb923c, 0xfdba74, 0xfed7aa][s]);
      world = w;
      const n = 7 + s * 2;
      for (let i = 0; i < n; i++) { const a = Math.PI * (0.13 + (i / (n - 1)) * 0.74), rr = 8.65 + s * 1.5; SEATS.show.spots.push({ level: lv, x: cx + rr * Math.cos(a), z: cz + rr * Math.sin(a), y: 0.5 + s * 0.55, rot: Math.atan2(-Math.cos(a), -Math.sin(a)), by: null }); }
    }
    k.S.box(world, 1.2, 1, 0.8, 0x334155, 0, 0, -1.6); // the host's podium
    for (const x of [-16, 16]) { k.S.cyl(world, 0.1, 0.1, 5, 0x0f172a, x, 0, Z0 + 2, 6); k.S.box(world, 1, 0.6, 0.6, 0x111827, x, 5, Z0 + 2.3); k.S.ball(world, 0.25, 0xfef9c3, x, 5.3, Z0 + 2.7, { edges: false, emissive: 0xfde68a }); }
    rec.screen = new THREE.Group(); world.add(rec.screen); k.S.box(rec.screen, 6, 3.4, 0.3, 0x0f172a, -11, 1.8, Z0 + 0.35); k.S.box(rec.screen, 5.4, 2.8, 0.1, 0x38bdf8, -11, 2.1, Z0 + 0.55, { edges: false, emissive: 0x0369a1 });
    rec.splash = new THREE.Group(); world.add(rec.splash); for (let i = 0; i < 6; i++) k.S.box(rec.splash, 2, 0.06, 0.06, 0x0ea5e9, -5 + i * 2, 1.2, 0.8, flat);
  });

  // ---------- gift shop ----------
  room('gift', { floor: 0xfef3c7, wall: 0xdb2777, band: 0xf9a8d4, mural: 0xfbcfe8, door: 6, exit: 6, route: [[-12, 6.5], [-4, 8.5], [4, 4.5], [12, 6]], spot: [13, -0.4] }, rec => {
    const PL = [0x38bdf8, 0xfacc15, 0xa78bfa, 0xf472b6, 0x34d399, 0xfb923c];
    for (let x = -12; x <= 12; x += 6) { k.S.box(world, 5, 3.6, 1.2, C.woodLight, x, 0, Z0 + 0.7); for (let row = 0; row < 3; row++) { k.S.box(world, 5, 0.12, 1.3, C.wood, x, 0.6 + row * 1.1, Z0 + 0.8, flat); for (let j = 0; j < 4; j++) k.S.ball(world, 0.32, PL[(j + row + x / 6 + 6) % 6], x - 1.8 + j * 1.2, 1.05 + row * 1.1, Z0 + 1.1, flat); } }
    for (const [x, z] of [[-8, -3], [0, -4], [7, -2.5]]) { k.S.cyl(world, 2, 2.2, 1, 0xf8fafc, x, 0, z, 20); for (let j = 0; j < 5; j++) { const a = j / 5 * Math.PI * 2; k.S.ball(world, 0.4, PL[j], x + Math.cos(a) * 1.1, 1.35, z + Math.sin(a) * 1.1, flat); } }
    const w = whaleModel(world, 0.4, 0x60a5fa); w.position.set(0, 2.4, -4);
    gkiosk = branchKiosk(game, 'aquarium', { x: -3, z: 2.6 }); world.add(gkiosk.g); // the General Store's branch kiosk, once bought
    const pg = penguin(7, -2.5, 0.4); pg.scale.setScalar(1.4); pg.position.y = 1;
    k.S.box(world, 4.5, 1.2, 1.4, 0xf472b6, 13, 0, 1); k.S.box(world, 0.8, 0.5, 0.6, 0x1f2937, 12.2, 1.2, 1, flat);
    rec.closed = label('', 0, 4, 2);
    // upgrades, shown once bought
    const G = id => { const g = new THREE.Group(); world.add(g); GIFT_G[id] = g; return g; };
    { const g = G('plush'); k.box(g, 0.4, 3.2, 6, 0xfde68a, -15.5, 0, -2);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) k.ball(g, 0.38, PL[(r + c) % PL.length], -15.2, 0.6 + r * 1, -3.6 + c * 1.1); }
    { const g = G('craft'); k.box(g, 3.2, 0.7, 1.8, 0x93c5fd, -3, 0, -9);
      for (let i = 0; i < 4; i++) k.box(g, 0.6, 0.45, 0.6, PL[i], -4.4 + i * 0.95, 0, -7.6);
      k.box(g, 2.4, 1.6, 0.1, 0xffffff, -3, 1.6, -9.9); }
    { const g = G('books'); k.box(g, 1.2, 2.8, 4, 0x92400e, 15.5, 0, -6);
      for (let r = 0; r < 3; r++) k.box(g, 0.3, 0.6, 3.6, PL[r + 2], 15, 0.4 + r * 0.85, -6); }
    { const g = G('lamps'); for (let i = 0; i < 5; i++) { const x = -10 + i * 5; k.ball(g, 0.7, 0xc4b5fd, x, 5.6, -5);
      for (let j = 0; j < 3; j++) k.box(g, 0.06, 1.2, 0.06, 0xe9d5ff, x - 0.3 + j * 0.3, 4.4, -5); } }
    showGift();
  });

  // ---------- the Reef cafe: a round room, like its pavilion on the map ----------
  // order at the till, the cooks grill it behind the counter, pick it up at the pass, eat at a table
  const CAFE_R = 14;
  const CAFE = { till: [-6, -1.4], tillStaff: [-6, -4.4], pass: [4, -1.6], passStaff: [4, -4.4], grills: [[-5, -8.4], [0, -8.4], [5, -8.4]], tables: [], decor: [] };
  const CAFE_MENU = [['Fish tacos', 11], ['Clam chowder', 10], ['Seaweed wrap', 9], ['Kelp smoothie', 7], ['Shark ice cream', 6], ['Fries', 5]];
  const CAFE_DECOR = [
    { name: 'Ocean murals and plants', price: 1500, sub: 'Guests wait 25% longer in line and at the pick-up' },
    { name: 'Coral lights and bubble columns', price: 3500, sub: 'More guests add a drink or dessert, and more visitors stop to eat' },
    { name: 'Live reef tank bar', price: 7000, sub: 'Guests wait another 25% longer and every order is $3 more' },
  ];
  byId.cafe = { id: 'cafe', name: 'Reef café', x: 0, z: 0, ang: 0, rb: 6.5 };
  {
    newRoot('cafe');
    VIEWS.cafe = { root, at: [-1, -1], zoom: 1.95, light: [1.7, 1.5], bg: 0x0f4c5c };
    const DOOR_A = Math.PI * 0.8, dx = Math.cos(DOOR_A), dz = Math.sin(DOOR_A);
    // a round floor, and a curved wall round the back half (the front half is a low glass rail, so you can see in)
    slab(blob(0, 0, CAFE_R + 0.9, CAFE_R + 0.9, 48), 1, 0x0f172a, -1.3, flat);
    slab(blob(0, 0, CAFE_R, CAFE_R, 48), 0.3, 0xfef3c7, -0.3, flat).receiveShadow = true;
    for (let i = 0; i < 3; i++) sector(0, 0, 3 + i * 4, 3.3 + i * 4, 0, Math.PI * 2, 0.02, 0xfde68a, 0.01, flat);
    const WALL_END = Math.PI * 1.72; // past this the wall drops to a glass rail, so the right side stays in view
    sector(0, 0, CAFE_R, CAFE_R + 0.8, DOOR_A + 0.16, WALL_END, 7, 0x0f766e);
    sector(0, 0, CAFE_R - 0.15, CAFE_R + 0.95, DOOR_A + 0.16, WALL_END, 0.45, 0xfacc15, 7, flat);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1.05 + i * 0.105); const w = k.cone(world, 1.2, 1.0, 0x5eead4, (CAFE_R - 0.05) * Math.cos(a), 5.4, (CAFE_R - 0.05) * Math.sin(a), 3, flat); w.rotation.set(Math.PI / 2, 0, 0); w.rotation.y = -a - Math.PI / 2; w.scale.z = 0.2; }
    sector(0, 0, CAFE_R, CAFE_R + 0.4, WALL_END, Math.PI * 2 + DOOR_A - 0.16, 0.9, 0x0f766e);
    glassArc(0, 0, CAFE_R + 0.2, WALL_END, Math.PI * 2 + DOOR_A - 0.16, 1.2, 0.9);
    // the door out to the park
    const door = new THREE.Group(); door.position.set(CAFE_R * dx, 0, CAFE_R * dz); door.rotation.y = -DOOR_A; world.add(door);
    k.S.box(door, 0.4, 4.6, 4.4, 0xe2e8f0, 0, 0, 0); k.S.box(door, 0.44, 3.9, 3.4, 0x0b1630, 0, 0, 0, flat);
    pin('<b>&#9664; Entrance hall</b>', (CAFE_R - 0.6) * dx, 5.6, (CAFE_R - 0.6) * dz, () => go('lobby'), 'door');
    const inDoor = [(CAFE_R - 1.4) * dx, (CAFE_R - 1.4) * dz];
    const pathPts = [inDoor, [-4, 4], [4, 4], [10, 0]];
    const c = path(pathPts, false, 0.4);
    ROOMS.cafe = { id: 'cafe', doors: { L: inDoor }, walkY: 0.05, spot: CAFE.till, visitors: 0, curve: c, len: c.getLength(), samples: c.getSpacedPoints(40) };
    // the counter, with the till on the left and the pick-up pass on the right
    k.S.box(world, 16, 1.3, 1.4, 0x0f766e, -1, 0, -3); k.S.box(world, 16.4, 0.15, 1.7, 0xfde68a, -1, 1.3, -3, flat);
    k.S.box(world, 1.2, 0.7, 0.8, 0x1f2937, CAFE.till[0], 1.45, -3, flat);
    label('<b>Order here</b>', CAFE.till[0] - 2.4, 3.0, -2.2);
    label('<b>Pick-up</b>', CAFE.pass[0] + 2.2, 3.0, -2.2);
    // the kitchen: grills in a row, a fridge and a sink
    for (const [x, z] of CAFE.grills) { k.S.box(world, 3, 1.2, 1.6, 0x475569, x, 0, z - 1.6); k.S.box(world, 2.6, 0.08, 1.2, 0xf97316, x, 1.22, z - 1.6, { edges: false, emissive: 0x7a2a00 }); }
    k.S.box(world, 2.4, 4, 1.6, 0xe2e8f0, -9.6, 0, -8.6); k.S.box(world, 0.12, 1.2, 0.12, 0x94a3b8, -8.9, 2.2, -7.75, flat);
    k.S.box(world, 2.4, 1.1, 1.4, 0xcbd5e1, 9.4, 0, -8.4); k.S.box(world, 1.4, 0.2, 0.9, 0x38bdf8, 9.4, 1.1, -8.4, flat);
    label('<b>Kitchen</b>', 0, 4.4, -11);
    // the menu board on the back wall: everything they can order, with prices
    k.S.box(world, 9, 3.4, 0.25, 0x1f2937, 0, 3.6, -CAFE_R + 0.5); k.S.box(world, 9.4, 0.25, 0.3, 0xfacc15, 0, 7.0, -CAFE_R + 0.5, flat);
    { // painted onto the board itself, so it stays put and reads like a real cafe menu
      const cv = document.createElement('canvas'); cv.width = 768; cv.height = 290;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#1f2937'; g2.fillRect(0, 0, 768, 290);
      g2.fillStyle = '#facc15'; g2.font = 'bold 44px system-ui, sans-serif'; g2.textAlign = 'center'; g2.fillText('REEF CAFE MENU', 384, 52);
      g2.font = '600 32px system-ui, sans-serif';
      CAFE_MENU.forEach(([n, p2], i) => {
        const col = i % 2, row = (i / 2) | 0, x0 = 40 + col * 370, y = 112 + row * 62;
        g2.textAlign = 'left'; g2.fillStyle = '#f8fafc'; g2.fillText(n, x0, y);
        g2.textAlign = 'right'; g2.fillStyle = '#5eead4'; g2.fillText(`$${p2}`, x0 + 330, y);
      });
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 3.25), new THREE.MeshBasicMaterial({ map: tex }));
      board.position.set(0, 5.3, -CAFE_R + 0.64); world.add(board);
    }
    // tables: two stools each; plates left behind need clearing
    const TCOL = [0xf472b6, 0x38bdf8, 0xfacc15];
    [[-1, 5], [4.5, 2.6], [10.5, 1], [1.5, 10], [7.5, 8], [-5, 10.6]].forEach(([x, z], i) => {
      k.S.cyl(world, 1.1, 1.1, 0.12, C.paper, x, 1.0, z, 16); k.S.cyl(world, 0.12, 0.12, 1.0, 0x334155, x, 0, z, 6);
      const seats = [-1, 1].map(d => { k.S.cyl(world, 0.5, 0.5, 0.5, TCOL[i % 3], x + d * 1.7, 0, z, 10); return { level: 0, x: x + d * 1.7, z, y: 0.52, rot: d < 0 ? Math.PI / 2 : -Math.PI / 2, by: null }; });
      const plate = new THREE.Group(); world.add(plate); plate.visible = false;
      k.S.cyl(plate, 0.35, 0.35, 0.05, 0xf8fafc, x - 0.4, 1.12, z, 10, flat); k.S.cyl(plate, 0.35, 0.35, 0.05, 0xf8fafc, x + 0.4, 1.12, z, 10, flat); k.S.ball(plate, 0.12, 0x92400e, x + 0.4, 1.2, z, flat);
      const t = { i, x, z, seats, dirty: false, by: null, plate };
      t.hit = addHit(2.6, 1.6, 2.6, x, 0.8, z, { type: 'ctable', t }, root);
      CAFE.tables.push(t);
    });
    // plates waiting at the pass
    CAFE.passPlates = [0, 1, 2, 3].map(j => { const m = k.cyl(world, 0.35, 0.35, 0.06, 0xf8fafc, CAFE.pass[0] - 1.2 + j * 0.8, 1.42, -3, 10, flat); m.visible = false; return m; });
    lamp(-9, 7, 3.4, 0xfde68a); lamp(12, -2, 3.4, 0xfde68a);
    // decorations, one group per upgrade level
    const dg = () => { const g = new THREE.Group(); root.add(g); CAFE.decor.push(g); world = g; return g; };
    dg(); // 1: murals and plants
    for (let i = 0; i < 5; i++) { const a = Math.PI * (1.0 + i * 0.16); planter((CAFE_R - 1.3) * Math.cos(a), (CAFE_R - 1.3) * Math.sin(a), 0.8, i % 2 ? C.leaf : 0x15803d); }
    for (let i = 0; i < 4; i++) { const a = Math.PI * (1.08 + i * 0.16), x = (CAFE_R - 0.1) * Math.cos(a), z = (CAFE_R - 0.1) * Math.sin(a); const f = fishMesh([0xfb923c, 0x38bdf8, 0xfacc15][i % 3], 1.4); f.position.set(x, 3.6 + (i % 2), z); f.rotation.y = -a; world.add(f); }
    for (let i = 0; i < 4; i++) kelp(-12 + i * 0.7, -4.5 + i * 0.4, 2.4, 0x15803d);
    dg(); // 2: coral lights over the tables and bubble columns
    for (const t of CAFE.tables) { k.S.cyl(world, 0.03, 0.03, 2.4, 0xcbd5e1, t.x, 4.6, t.z, 4, flat); k.S.ball(world, 0.45, [0xf472b6, 0xfb923c, 0xa78bfa][t.i % 3], t.x, 4.5, t.z, { edges: false, emissive: [0xdb2777, 0xea580c, 0x7c3aed][t.i % 3] }); }
    for (const [x, z] of [[12.4, 4.6], [-12.6, 1.2]]) { k.S.cyl(world, 0.7, 0.7, 0.4, 0x0f172a, x, 0, z, 14); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 5, 14, 1, true), waterMat(0x67e8f9, 0.4)); col.position.set(x, 2.9, z); world.add(col);
      const bub = []; for (let j = 0; j < 8; j++) bub.push(k.ball(world, 0.1, 0xe0f2fe, x, 0.6 + j * 0.6, z, flat)); animate((tt, dt) => bub.forEach(b => { b.position.y += dt * 1.4; if (b.position.y > 5.2) b.position.y = 0.6; })); }
    dg(); // 3: a round live reef tank by the counter, and gold trim
    { const x = 11.2, z = -6.6; k.S.cyl(world, 1.7, 1.7, 0.6, 0x0f172a, x, 0, z, 20); const w = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.6, 20, 1, true), waterMat(0x22d3ee, 0.45)); w.position.set(x, 2.4, z); world.add(w);
      k.S.cyl(world, 1.7, 1.7, 0.3, 0x0f172a, x, 4.2, z, 20); for (let j = 0; j < 4; j++) k.S.cone(world, 0.3, 0.9, [0xf472b6, 0xfb923c, 0xfacc15, 0xa78bfa][j], x + Math.cos(j * 1.6) * 0.8, 0.6, z + Math.sin(j * 1.6) * 0.8, 6, flat);
      const fs2 = []; for (let j = 0; j < 4; j++) fs2.push(k.ball(world, 0.18, [0xfb923c, 0x2563eb][j % 2], x, 2, z, flat)); animate(tt => fs2.forEach((f, j) => { const a = tt * 0.9 + j * 1.5; f.position.set(x + Math.cos(a) * 0.9, 1.6 + j * 0.6, z + Math.sin(a) * 0.9); }));
      label('<b>Reef tank bar</b>', x, 5.2, z); }
    sector(0, 0, CAFE_R - 0.1, CAFE_R + 0.9, DOOR_A + 0.16, Math.PI * 1.72, 0.2, 0xd4a017, 6.2, flat);
    world = root;
  }
  const cafeDecor = () => A.cafeDecor || 0;
  const showCafeDecor = () => CAFE.decor.forEach((g, i) => { g.visible = i < cafeDecor(); });
  showCafeDecor();
  addHit(3, 3, 2, CAFE.till[0], 1.2, -3, { type: 'till' }, VIEWS.cafe.root);
  CAFE.grills.forEach((g2, gi) => addHit(3.2, 2.4, 2, g2[0], 1.2, g2[1] - 1.6, { type: 'grill', gi }, VIEWS.cafe.root));

  // ---------- back room: food prep, medicine, vet station, loading dock ----------
  const PREP = [-8, -8.4], MED = [0, -11.2], VET = [7, -3.6], DOCK = [14, 1.5];
  room('back', { floor: 0x334155, wall: 0x475569, band: 0xfacc15, mural: 0x64748b, door: 5, exit: 1.5, route: [[-12, 4.5], [-6, 3], [2, 2], [10, 1.5]], spot: PREP }, rec => {
    // freezer and prep counter
    k.S.box(world, 6, 5, 3, 0xe2e8f0, -14, 0, Z0 + 1.6); k.S.box(world, 2.4, 4.2, 0.1, 0x94a3b8, -14, 0.3, Z0 + 3.12, flat); k.S.box(world, 0.15, 1, 0.15, 0x334155, -13, 2, Z0 + 3.2, flat);
    label('<b>Fish freezer</b>', -14, 6.4, Z0 + 2);
    k.S.box(world, 5, 1.1, 1.6, 0xcbd5e1, -8, 0, Z0 + 3); for (let i = 0; i < 3; i++) k.S.cyl(world, 0.4, 0.32, 0.6, 0x3b82f6, -9.6 + i * 1.6, 1.1, Z0 + 3, 10);
    rec.prepTag = label('<b>Prep counter</b>', -8, 3.6, Z0 + 3);
    // medicine cabinet
    k.S.box(world, 3, 3.4, 0.8, 0xf8fafc, 0, 0.6, Z0 + 0.6); k.S.box(world, 0.9, 0.25, 0.85, 0xdc2626, 0, 3.2, Z0 + 0.62, flat); k.S.box(world, 0.25, 0.9, 0.85, 0xdc2626, 0, 2.87, Z0 + 0.62, flat);
    label('<b>Medicine</b>', 0, 5.6, Z0 + 1);
    // vet station and quarantine tank
    k.S.box(world, 3.2, 1, 1.6, 0xe2e8f0, 7, 0, -6); k.S.box(world, 3.4, 0.12, 1.8, 0x14b8a6, 7, 1, -6, flat);
    k.S.box(world, 5, 0.6, 3, 0x0f172a, 13, 0, -10.5); const q = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.4, 2.6), new THREE.MeshLambertMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.45, depthWrite: false })); q.position.set(13, 1.8, -10.5); world.add(q);
    label('<b>Vet station</b><i>quarantine tank</i>', 10, 5, -8);
    rec.vetTag = label('', 7, 3.2, -6);
    // filters, pipes, lockers
    for (let i = 0; i < 3; i++) { k.S.cyl(world, 0.9, 0.9, 3, 0x64748b, -2 + i * 2.4 + 12, 0, Z0 + 1.2, 12); }
    for (const y of [5.2, 5.8]) k.S.box(world, W - 6, 0.25, 0.25, 0x94a3b8, 2, y, Z0 + 0.3, flat);
    for (let i = 0; i < 5; i++) k.S.box(world, 1, 3, 0.8, [0x2563eb, 0x1d4ed8][i % 2], X0 + 0.6, 0, -10 + i * 1.05);
    // loading dock: a roll-up door on the right, the truck backs up outside it
    k.S.box(world, 0.4, 5, 1, 0xfacc15, X1 - 0.2, 0, DOCK[1] - 3); k.S.box(world, 0.4, 5, 1, 0xfacc15, X1 - 0.2, 0, DOCK[1] + 3); k.S.box(world, 0.4, 0.8, 7, 0xfacc15, X1 - 0.2, 4.2, DOCK[1]);
    k.S.box(world, 6, 0.6, 8, 0x475569, X1 + 3, -0.3, DOCK[1]);
    rec.truck = truckMesh(); rec.truck.position.set(X1 + 3.6, 0.3, DOCK[1]); rec.truck.rotation.y = -Math.PI / 2; rec.truck.visible = false; world.add(rec.truck);
    rec.crates = new THREE.Group(); world.add(rec.crates);
    rec.dockTag = label('<b>Loading dock</b>', DOCK[0], 5, DOCK[1] - 3);
    rec.stockTag = css('', 'sb'); rec.stockTag.position.set(-14, 7.8, Z0 + 2); world.add(rec.stockTag);
    addHit(6, 5, 4, -11, 2.5, Z0 + 2, { type: 'prep' }, root);
    addHit(4, 5, 3, DOCK[0], 2.5, DOCK[1], { type: 'dock' }, root);
    lamp(-4, 10, 3.8, 0xfef9c3); lamp(8, 10, 3.8, 0xfef9c3);
  });

  // =====================================================================
  // PEOPLE: everyone walks. Going to another building means leaving by a door, walking the map
  // (glass walkways, the park, the staff corridor) and coming in the far building's door
  // =====================================================================
  const ents = [];
  let clock = 0, active = false, cur = 'map', showOn = 0, showSeq = 0;
  const MAP_Y = 0.25;
  function makeEnt(mesh, roomId, at, speed, extra = {}) {
    const e = { mesh, speed, dt: 0, task: null, cond: null, todo: [], room: null, ...extra };
    place(e, roomId, at); ents.push(e);
    return e;
  }
  function removeEnt(e) {
    e.mesh.parent?.remove(e.mesh);
    if (e.hit) dropHit(e.hit);
    const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1);
  }
  function place(e, roomId, [x, z]) {
    VIEWS[roomId].root.add(e.mesh);
    e.room = roomId;
    e.mesh.position.set(x, roomId === 'map' ? MAP_Y : ROOMS[roomId].walkY, z);
  }
  function step(e, t, dist) {
    if (e.frozen) return false;
    const o = e.mesh, dx = t.x - o.position.x, dz = t.z - o.position.z, d = Math.hypot(dx, dz);
    if (d < 0.04) return true;
    const m = Math.min(dist, d);
    o.position.x += (dx / d) * m; o.position.z += (dz / d) * m;
    o.rotation.y = Math.atan2(dx, dz);
    return m >= d;
  }
  function* walk(e, x, z, mul = 1) { const t = V(x, z); yield () => step(e, t, e.speed * mul * e.dt); }
  function* work(e, dur, onTick) { let t = 0; yield () => { if (e.frozen) return false; t += e.dt; onTick?.(t / dur); e.working = true; return t >= dur; }; e.working = false; }
  function* wait(e, dur) { let t = 0; yield () => (t += e.dt) >= dur; }
  const nearest = (pts, p) => { let b = 0, bd = 1e9; pts.forEach((q, i) => { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
  // inside a room, walk along the visitor path to near the target, then straight to it
  function* walkRoom(e, x, z, mul = 1) {
    if (e.room === 'cafe') { // open floor; staff go round the end of the counter instead of through it
      const p = e.mesh.position;
      if ((p.z < -3) !== (z < -3)) yield* walk(e, (p.x + x) / 2 < 0 ? -11 : 9.5, -3, mul);
      yield* walk(e, x, z, mul); return;
    }
    const rec = ROOMS[e.room];
    if (rec && e.room !== 'back') { // the back room is open floor: go straight
      const i0 = nearest(rec.samples, e.mesh.position), i1 = nearest(rec.samples, V(x, z));
      if (Math.abs(i1 - i0) > 3) { const s = Math.sign(i1 - i0); for (let i = i0; i !== i1; i += 2 * s) { if (s > 0 ? i > i1 : i < i1) break; yield* walk(e, rec.samples[i].x, rec.samples[i].z, mul); } }
    }
    yield* walk(e, x, z, mul);
  }
  // routes between buildings: a tiny graph of the walkways, the park and the staff corridor
  const plen = pts => pts.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  for (const ed of EDGES) ed.len ??= plen(ed.pts) + (ed.out ? 30 : 0);
  // the staff-only service tunnel: from the back room straight under to each tank's hatch
  for (const b of EXHIBITS) EDGES.push({ a: 'back', b: b.id, pts: [[BACK.x, BACK.z], [b.x, b.z]], ea: 'T', eb: 'T', tunnel: true, len: Math.hypot(BACK.x - b.x, BACK.z - b.z) * 0.6 });
  function route(from, to, tunnel = false, noOut = false) {
    const dist = { [from]: 0 }, prev = {}, todo = new Set([...TOUR.map(b => b.id), 'back', 'cafe']);
    while (todo.size) {
      let u = null; for (const n of todo) if (dist[n] != null && (u == null || dist[n] < dist[u])) u = n;
      if (u == null || u === to) break;
      todo.delete(u);
      for (const ed of EDGES) { if (ed.tunnel && !tunnel) continue; if (ed.out && noOut) continue; if (ed.cafe && from !== 'cafe' && to !== 'cafe') continue; const v = ed.a === u ? ed.b : ed.b === u ? ed.a : null; if (!v || !todo.has(v)) continue; const d = dist[u] + ed.len + 14 /* crossing a room costs too */; if (dist[v] == null || d < dist[v]) { dist[v] = d; prev[v] = [u, ed]; } }
    }
    const hops = []; for (let n = to; n !== from; n = prev[n][0]) hops.unshift({ to: n, ed: prev[n][1] });
    return hops;
  }
  function* hop(e, ed, toRoom) {
    const fwd = ed.a === e.room, pts = fwd ? ed.pts : ed.pts.slice().reverse();
    if (ed.tunnel) { // down the hatch, walk the tunnel out of sight, up the far hatch
      yield* walkRoom(e, ...ROOMS[e.room].doors.T, 1.8);
      e.mesh.visible = false;
      yield* wait(e, ed.len / (e.speed * 2.2));
      place(e, toRoom, ROOMS[toRoom].doors.T); e.mesh.visible = true;
      return;
    }
    yield* walkRoom(e, ...ROOMS[e.room].doors[fwd ? ed.ea : ed.eb], e.visitor && TANKS.includes(e.room) && !owned(e.room) ? 4 : 1.8); // passing through: brisk, and quicker still through a hall you have not opened
    place(e, 'map', pts[0]);
    for (const p of pts.slice(1)) yield* walk(e, p[0], p[1], 2.2); // brisk outside: the map is drawn smaller than the rooms
    place(e, toRoom, ROOMS[toRoom].doors[fwd ? ed.eb : ed.ea]);
  }
  // walk room to room to dest by the shortest way; returns which door they came in by
  function* travel(e, dest) { let door = 'L'; for (const h of route(e.room, dest, false, true)) { door = h.ed.a === e.room ? h.ed.eb : h.ed.ea; yield* hop(e, h.ed, h.to); } return door; }
  function* goTo(e, dest) { if (e.room === dest) return; for (const h of route(e.room, dest, !e.visitor && e.name !== 'guide' && e.name !== 'host')) yield* hop(e, h.ed, h.to); }
  const edgeOf = (a, b, park) => EDGES.find(ed => ((ed.a === a && ed.b === b) || (ed.a === b && ed.b === a)) && !!ed.park === !!park);

  // ---------- you ----------
  // the aquarium manager (once hired) takes the most urgent open job; until then they stay out of sight
  const player = makeEnt(person(0x0f766e, { vest: 0xfacc15, hat: 0x0f766e, tie: true }), 'lobby', [-8, 1.5], 4.6, { name: 'Manager', mgr: true });
  const youTag = css('Manager', 'ytag mgr'); youTag.position.set(0, 2.8, 0); player.mesh.add(youTag);
  const trainYou = () => { const on = !!A.staff.manager; player.pace = 1.2; if (!on) player.mesh.visible = false; else if (player.room === 'lobby') player.mesh.visible = true; youTag.visible = on; };
  trainYou();
  // with nothing lined up you take the most urgent open job
  function autoJob() {
    if (!crew.buyer.length && !truck && A.stock < stockMax() * 0.3 && !millCovers() && S.cash >= FISH_ORDER.price) orderFish(false); // you reorder fish too
    const s = sickOne(); if (s) return { label: `Treating the ${SP[s].name.toLowerCase()}`, run: () => treat(player, s) };
    const v = tappers()[0]; if (v && !v.tapper?.by) return { label: 'Calming a glass-tapper', run: () => calm(player, v) };
    if (desks.includes(null) && inLine() > (crew.clerk.length ? 2 : 0)) return { label: 'Selling tickets', run: () => deskShift(player) };
    const f = A.stock > 0 && lowFood(0.45); if (f) return { label: `Feeding ${byId[f].name}`, run: () => feed(player, f) };
    if (crates()) return { label: 'Unloading the fish truck', run: () => unload(player) };
    const c = lowWater(0.45); if (c) return { label: `Cleaning ${byId[c].name}`, run: () => clean(player, c) };
    if (showReady && !crew.host.length && !showBy) return { label: 'Starting the show', run: () => startShow(player) };
    return null;
  }
  const bucket = k.cyl(player.mesh, 0.25, 0.2, 0.4, 0x3b82f6, 0.45, 0.8, 0.2, 8); bucket.visible = false;
  function* playerLoop() {
    for (;;) {
      let job = null;
      yield () => !!(A.staff.manager && (job = autoJob()));
      player.doing = job.label;
      yield* job.run();
      player.doing = ''; bucket.visible = false;
      renderPanel();
    }
  }
  player.task = playerLoop();
  function addJob(lbl, run) {
    if (player.todo.length >= 5) { toast('Your to-do list is full'); return false; }
    if (player.todo.some(j => j.label === lbl) || player.doing === lbl) { toast('Already on your list'); return false; }
    player.todo.push({ label: lbl, run });
    renderPanel();
    return true;
  }

  // ---------- jobs, done by you or the staff ----------
  const feedBy = {}, cleanBy = {};
  function* feed(w, id) {
    if (feedBy[id]) return;
    feedBy[id] = w;
    yield* goTo(w, 'back');
    yield* walkRoom(w, ...PREP);
    if (A.stock <= 0) { if (w === player) toast('The freezer is empty: order fish for the loading dock'); feedBy[id] = null; return; }
    yield* work(w, 1.0);
    A.stock--; if (w.bucket) w.bucket.visible = true;
    yield* goTo(w, id);
    yield* walkRoom(w, ...ROOMS[id].spot);
    yield* work(w, 1.4);
    A.tank[id].food = 1; feedBy[id] = null; if (w.bucket) w.bucket.visible = false;
    popup(w, 'Fed', 'good');
  }
  const cleanTime = (w, id) => byId[id].big ? (w.diver ? 2.5 : 6) : 2.5;
  function* clean(w, id) {
    if (cleanBy[id]) return;
    cleanBy[id] = w;
    yield* goTo(w, id);
    yield* walkRoom(w, ...ROOMS[id].spot);
    yield* work(w, cleanTime(w, id));
    A.tank[id].water = 1; cleanBy[id] = null;
    popup(w, 'Sparkling', 'good');
  }
  const sickBy = {};
  function* treat(w, spId) {
    if (sickBy[spId]) return;
    sickBy[spId] = w;
    yield* goTo(w, 'back');
    yield* walkRoom(w, ...MED);
    yield* work(w, 0.8);
    const ex = SP[spId].ex;
    yield* goTo(w, ex);
    yield* walkRoom(w, ...ROOMS[ex].spot);
    yield* work(w, 1.5);
    if (A.sp[spId]) A.sp[spId].sick = 0;
    sickBy[spId] = null;
    popup(w, `${SP[spId].name} treated`, 'good');
  }
  // the ticket desk: whoever is behind it sells to the front of the line
  // the round desk has three windows side by side, each with its own line of up to 20 people
  const DESK_DX = [0, -1.5, 1.5];
  const LINE_MAX = 20;
  const lines = [[], [], []];
  const nLines = () => Math.max(1, Math.min(3, crew.clerk.length)); // one line per ticket clerk
  const inLine = () => lines[0].length + lines[1].length + lines[2].length;
  const lineFront = () => lines.find(l => l[0]?.atFront)?.[0];
  const windowPt = s => ROOMS.lobby.queue(0).clone().add(new THREE.Vector3(DESK_DX[s], 0, 0));
  const linePt = (s, i) => windowPt(s).add(new THREE.Vector3(0, 0, 0.75 + i * 0.44));
  const desks = [null, null, null];
  let deskProg = 0, kioskT = 0, serving = 0;
  const deskBusy = () => desks.some(Boolean);
  function* deskShift(w) {
    const s = desks.indexOf(null);
    if (s < 0 || desks.includes(w)) return;
    desks[s] = w;
    yield* goTo(w, 'lobby');
    yield* walkRoom(w, ROOMS.lobby.spot[0] + DESK_DX[s], ROOMS.lobby.spot[1]);
    w.mesh.rotation.y = 0;
    let idle = 0;
    for (;;) {
      if (w === player && player.todo.length) break;
      if (w.mgr && (otherWork() || idle > 4)) break;
      if (w === player && idle > 6) break;
      // serve your own line; when it is empty, help with a line whose window nobody is at
      let L = lines[s];
      if (!L[0]?.atFront) L = lines.find((l, j) => !desks[j] && l[0]?.atFront) || L;
      const v = L[0];
      if (v && v.atFront && v.claimed == null) {
        idle = 0; v.claimed = s; serving++; L.shift(); // they step up to this clerk's window
        yield* work(w, w === player ? 1.1 : 0.8, p => { deskProg = p; }); deskProg = 0; sell(v);
      } else { idle += w.dt; yield* wait(w, 0.1); }
    }
    desks[s] = null;
  }
  // the ticket price grows with the collection: every exhibit, animal and seat upgrade adds to it
  const seatLevels = () => Object.values(A.seats).reduce((a, n) => a + (n || 0), 0);
  // $8 to start; +$2 for every exhibit after the first, +$1 for every 3 species, +$1 per seating upgrade (and $1 for the statue)
  const ticketPrice = () => TICKET + 2 * Math.max(0, EXHIBITS.filter(b => owned(b.id)).length - 1)
    + Math.floor(EXHIBITS.reduce((n, b) => n + ownedSp(b.id).length, 0) / 3) + seatLevels() + (hasHall('statue') ? 1 : 0);
  function sell(v) {
    if (!v || v.ticket) return;
    for (const l of lines) { const qi = l.indexOf(v); if (qi >= 0) l.splice(qi, 1); }
    v.ticket = true; if (v.claimed != null) serving = Math.max(0, serving - 1);
    const price = ticketPrice();
    S.cash += price; stats.tickets += price; stats.sold = (stats.sold || 0) + 1; A.total++;
    popup(v, `+${money(price)}`, 'good');
    if (hasHall('photo') && Math.random() < 0.4) { S.cash += 6; stats.photos = (stats.photos || 0) + 6; stats.merch += 6; }
    game.refresh();
  }
  // fish deliveries: the truck brings crates to the dock; someone has to carry them in
  let truck = null; // { t, phase: 'in' | 'dock' | 'out', crates }
  function orderFish(auto) {
    if (truck) return 'A delivery is already on its way';
    const price = Math.round(FISH_ORDER.price * (auto ? 0.8 : 1));
    if (S.cash < price) return `Fish costs ${money(price)}`;
    S.cash -= price; stats.spent += price;
    truck = { t: 0, phase: 'in', crates: FISH_ORDER.n };
    game.refresh();
    return auto ? 'The Food Warehouse is sending fish' : 'Fish ordered: the truck is on its way';
  }
  let unloadBy = null;
  function* unload(w) {
    if (unloadBy || !truck || truck.phase !== 'dock') return;
    unloadBy = w;
    yield* goTo(w, 'back');
    while (truck && truck.crates > 0) {
      yield* walkRoom(w, ...DOCK);
      yield* work(w, 0.5);
      const n = Math.min(5, truck.crates); truck.crates -= n; if (w.bucket) w.bucket.visible = true; // a hand truck: five crates a trip
      yield* walkRoom(w, PREP[0] - 3, PREP[1]);
      A.stock = Math.min(stockMax(), A.stock + n);
      if (w.bucket) w.bucket.visible = false;
    }
    if (truck) { truck.phase = 'out'; truck.t = 0; }
    unloadBy = null;
  }
  const stockMax = () => (A.up.freezer ? STOCK_BIG : STOCK_MAX);
  // the Farm trucker: fish feed from the Animal Farm's mill, at a big discount (the money stays in the city: the Animal Farm books it)
  const FARM_FEED = 12, FARM_TRIP = 18;
  let ftrip = 0, fload = 0;
  const millFeed = () => game.animalfarm?.()?.chowLeft?.() || 0;
  const millCovers = () => A.staff.ftruck > 0 && (ftrip > 0 || millFeed() >= 3);
  function farmRun(dt) {
    if (ftrip > 0) {
      const was = ftrip; ftrip -= dt;
      if (was > FARM_TRIP / 2 && ftrip <= FARM_TRIP / 2 && fload) {
        A.stock = Math.min(stockMax(), A.stock + fload); stats.farmFeed = (stats.farmFeed || 0) + fload;
        if (active) toast(`The Farm trucker carried ${fload} buckets of fish feed into the freezer`);
        fload = 0; renderPanel();
      }
      if (ftrip <= 0) ftrip = 0;
      return;
    }
    if (!A.staff.ftruck || A.stock > stockMax() * 0.6) return;
    const want = Math.min(10, stockMax() - A.stock);
    const n = game.animalfarm?.()?.takeChow?.(want, FARM_FEED) || 0;
    if (!n) return;
    stats.spent += n * FARM_FEED; fload = n; ftrip = FARM_TRIP;
  }
  const ftruckText = () => !A.staff.ftruck ? '' : ftrip > FARM_TRIP / 2 ? `Farm trucker arriving in ${Math.ceil(ftrip - FARM_TRIP / 2)}s with ${fload} buckets` : ftrip > 0 ? 'Farm trucker heading back to the Animal Farm' : millFeed() ? `The mill has ${millFeed()} buckets ready` : 'Waiting on the Animal Farm\'s mill';
  // shows
  let nextShow = SHOW_EVERY, showReady = false, showBy = null, lastShow = null;
  const performers = () => ['sealion', 'dolphin', 'penguin', 'seal', 'otter', 'leopard'].filter(id => A.sp[id] && !A.sp[id].sick);
  function* startShow(w) {
    if (!showReady || showBy) return;
    showBy = w;
    yield* goTo(w, 'show');
    yield* walkRoom(w, ...ROOMS.show.spot);
    yield* work(w, 1.5);
    showReady = false; showOn = 14; showSeq++; showBy = null;
    toast('The show has started');
    if (w.host) yield* wait(w, 14);
  }
  function endShow() {
    const seated = ents.filter(v => v.visitor && v.showSeat).length;
    const cap = SEATS.show.spots.filter(s => s.level <= (A.seats.show || 0)).length;
    const walkIns = Math.round(cap * 0.35 * (A.stars / 5) * (A.up.screen ? 1.25 : 1));
    const aud = Math.min(cap + 10, seated + walkIns);
    const per = (5 + (A.up.splash ? 2 : 0)) * (0.8 + 0.2 * performers().length);
    const pay = Math.round(aud * per + aud * 1);
    S.cash += pay; stats.showMoney += pay; stats.shows++;
    lastShow = { aud, pay };
    toast(`Show over: ${aud} watched, ${money(pay)}`);
    game.refresh();
  }
  // glass-tappers: someone banging on a tank, stressing the animals
  let tapT = 70;
  function spawnTapper() {
    const vs = ents.filter(v => v.visitor && TANKS.includes(v.room) && owned(v.room) && !v.sitting && !v.frozen && v.ticket);
    if (!vs.length) return;
    const v = vs[(Math.random() * vs.length) | 0];
    v.frozen = true; v.tapper = { t: 0, by: null };
    v.tag ||= css('', 'sb'); v.tag.position.set(0, 2.8, 0); v.mesh.add(v.tag);
    setTag(v.tag, '<div class="sn">&#9888; Tapping the glass</div>');
    v.hit = addHit(1.2, 2.2, 1.2, 0, 1.1, 0, { type: 'tapper', v }, v.mesh);
    toast(`Someone is tapping the glass in ${byId[v.room].name}`);
  }
  function* calm(w, v) {
    if (!v.tapper || v.tapper.by) return;
    v.tapper.by = w;
    yield* goTo(w, v.room);
    if (!v.tapper) return;
    yield* walkRoom(w, v.mesh.position.x + 1, v.mesh.position.z + 1);
    yield* work(w, 0.8);
    endTap(v, true);
  }
  function endTap(v, ok) {
    if (!v.tapper) return;
    const room = v.room;
    v.tapper = null; v.frozen = false; setTag(v.tag, ''); dropHit(v.hit); v.hit = null;
    if (ok) popup(v, 'Asked to stop', 'good');
    else {
      stats.tappers++;
      A.tank[room].water = Math.max(0, A.tank[room].water - 0.25);
      const hs = healthy(room); if (hs.length && Math.random() < 0.4) makeSick(hs[(Math.random() * hs.length) | 0].id);
      popup(v, 'The animals got stressed', 'bad');
    }
  }
  const tappers = () => ents.filter(v => v.tapper && !v.tapper.by);
  // who treats a sick animal: that wing's Vet if it has one, otherwise you (medicine from the back-room cabinet)
  const sickWho = id => (A.wing[SP[id].ex]?.vet ? 'its Vet is on the way' : 'with no Vet in that wing it takes a long while to get better');
  function makeSick(id) { if (!A.sp[id] || A.sp[id].sick) return; if (game.university?.()?.perk?.('science') && Math.random() < 0.25) return; A.sp[id].sick = 0.01; stats.sick++; toast(`The ${SP[id].name.toLowerCase()} in ${byId[SP[id].ex].name} is sick: ${sickWho(id)}`); }

  // ---------- staff ----------
  const crew = Object.fromEntries([...AQ_STAFF, ...WING_STAFF].map(s => [s.id, []]));
  const LOOK = {
    clerk: [0x0ea5e9, { hat: 0x0ea5e9 }], aquarist: [0x14b8a6, { pants: 0x0f766e, hat: 0x14b8a6 }], diver: [0x111827, { pants: 0x111827, vest: 0xf97316 }],
    chemist: [0xf8fafc, { vest: 0x22d3ee }], vet: [0xf8fafc, { vest: 0x16a34a, hat: 0x16a34a }], guide: [0xfacc15, { hat: 0x0ea5e9 }],
    security: [0x111827, { pants: 0x111827, hat: 0x111827 }], host: [0xf97316, { vest: 0xfde047 }], buyer: [0x92400e, { vest: 0xfde68a, hat: 0x92400e }],
    ccash: [0x0f766e, { vest: 0xfde68a, hat: 0x0f766e }], ccook: [0xf8fafc, { hat: 0xf8fafc, vest: 0xf97316 }], cjan: [0x15803d, { pants: 0x15803d, hat: 0x15803d }], manager: [0x312e81, { vest: 0x1e1b4b, hat: 0x312e81 }],
  };
  const lowFood = (x = 0.55) => TANKS.filter(id => owned(id) && !feedBy[id] && A.tank[id].food < x && ownedSp(id).length).sort((a, b) => A.tank[a].food - A.tank[b].food)[0];
  const lowWater = (x, f = () => true) => TANKS.filter(id => owned(id) && !cleanBy[id] && A.tank[id].water < x && f(id)).sort((a, b) => A.tank[a].water - A.tank[b].water)[0];
  const sickOne = () => Object.keys(A.sp).find(id => A.sp[id].sick && !sickBy[id]);
  const crates = () => truck && truck.phase === 'dock' && !unloadBy;
  const otherWork = () => !!(sickOne() || tappers().length || lowFood(0.35) || crates());
  function spawnStaff(id, wing) {
    if (id === 'ctruck' || id === 'ftruck') return; // out on the road
    if (id === 'manager') { trainYou(); return; } // the manager figure is already on the map, out of sight until hired
    const [shirt, opts] = LOOK[id];
    const cafeJob = id === 'ccash' || id === 'ccook' || id === 'cjan';
    const startRoom = cafeJob ? 'cafe' : id === 'clerk' || id === 'guide' || id === 'host' ? 'lobby' : 'back';
    const e = makeEnt(person(shirt, opts), startRoom, cafeJob ? (id === 'cjan' ? [12, 0] : [-2 + crew[id].length * 3, -6.2]) : startRoom === 'back' ? [-4 + crew[id].length * 1.5, 4] : [-6, -4], 4.2, { name: id, diver: id === 'diver', host: id === 'host', mgr: id === 'manager' });
    e.wing = wing;
    e.tag = css((AQ_STAFF.find(s => s.id === id) || WING_STAFF.find(s => s.id === id)).name, 'ytag mgr'); e.tag.position.set(0, 2.7, 0); e.mesh.add(e.tag);
    if (id === 'aquarist' || id === 'manager') { e.bucket = k.cyl(e.mesh, 0.25, 0.2, 0.4, 0x3b82f6, 0.45, 0.8, 0.2, 8); e.bucket.visible = false; }
    crew[id].push(e);
    const idle = function* () { yield* wait(e, 1); };
    // a wing worker waits in their own wing
    const home = function* () { if (e.room !== wing) yield* goTo(e, wing); yield* wait(e, 1); };
    const mine = t => t === wing;
    const loops = {
      *clerk() { for (;;) { if (desks.includes(null)) yield* deskShift(e); yield* idle(); } },
      *aquarist() { for (;;) {
        if (A.stock > 0 && owned(wing) && !feedBy[wing] && A.tank[wing].food < 0.55 && ownedSp(wing).length) { yield* feed(e, wing); continue; }
        if (owned(wing) && !byId[wing].big && !cleanBy[wing] && A.tank[wing].water < 0.5) { yield* clean(e, wing); continue; }
        yield* home(); } },
      *diver() { for (;;) { if (owned(wing) && !cleanBy[wing] && A.tank[wing].water < 0.65) { yield* clean(e, wing); continue; } yield* home(); } },
      *chemist() { for (;;) {
        const t = wing;
        if (owned(t) && !cleanBy[t] && (A.tank[t].water < 0.4 || ownedSp(t).some(s => A.sp[s.id].fail > 0))) { cleanBy[t] = e; yield* goTo(e, t); yield* walkRoom(e, ...ROOMS[t].spot); yield* work(e, 2); A.tank[t].water = Math.max(A.tank[t].water, 0.9); cleanBy[t] = null; popup(e, 'Water fixed', 'good'); continue; }
        yield* home(); } },
      *vet() { for (;;) { const s = Object.keys(A.sp).find(id => A.sp[id].sick && !sickBy[id] && mine(SP[id].ex)); if (s) { yield* treat(e, s); continue; } yield* home(); } },
      *ccash() { for (;;) { if (!tillBy) yield* tillShift(e); yield* idle(); } },
      *ccook() { for (;;) { if (cafeOrders.some(o => !o.by) && grillBy.some(x => !x)) { yield* cookOrder(e); continue; } yield* walkRoom(e, -2 + crew.ccook.indexOf(e) * 3, -6.2); yield* idle(); } },
      *cjan() { for (;;) { const t = CAFE.tables.find(x => x.dirty && !x.by); if (t) { yield* clearTable(e, t); continue; } yield* walkRoom(e, 12, 0); yield* idle(); } },
      *buyer() { for (;;) {
        if (!truck && A.stock < stockMax() * 0.4 && !millCovers() && S.cash >= FISH_ORDER.price) { orderFish(true); popup(e, 'Fish ordered', 'good'); continue; }
        if (crates()) { yield* unload(e); continue; }
        if (e.room !== 'back') yield* goTo(e, 'back');
        yield* idle(); } },
      *guide() { for (;;) { for (const b of TOUR) { if (b.id !== 'lobby' && b.id !== 'gift' && !owned(b.id)) continue; yield* goTo(e, b.id); const r = ROOMS[b.id]; yield* walkRoom(e, r.samples[40].x, r.samples[40].z); yield* wait(e, 5); } } },
      *security() { for (;;) { const v = tappers()[0]; if (v) { yield* calm(e, v); continue; } yield* idle(); } },
      *host() { for (;;) { if (showReady) { yield* startShow(e); continue; } yield* idle(); } },
    };
    e.task = loops[id]();
  }
  // saves from before the opening-crew rule: a venue that was already running gets its missing crew for free, once
  if (!A.crewGift) { if ((A.total || 0) > 0 || AQ_STAFF.some(s => A.staff[s.id] > 0)) for (const id of ['clerk', 'buyer']) if (!A.staff[id]) A.staff[id] = 1; A.crewGift = 1; }
  for (const s of AQ_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  // every open exhibit comes with its keepers: an aquarist, plus a diver for a big tank nobody else can clean
  const keepers = id => { const w = (A.wing[id] ||= {}); w.aquarist = 1; if (byId[id].big) w.diver = 1; };
  for (const id of TANKS) if (owned(id)) keepers(id);
  syncTotals();
  for (const id of TANKS) for (const w of WING_STAFF) if (A.wing[id][w.id]) spawnStaff(w.id, id);
  function hireWing(role, wing) {
    const w = WING_STAFF.find(x => x.id === role);
    if (!w || !owned(wing) || A.wing[wing][role]) return '';
    const price = wingCost(w, wing);
    if (S.cash < price) return `${w.name} costs ${money(price)}`;
    S.cash -= price; A.wing[wing][role] = 1; syncTotals(); spawnStaff(role, wing);
    game.refresh(); game.save(); renderPanel();
    return `${w.name} hired for ${byId[wing].name}`;
  }
  // bigger wings pay more
  const wingCost = (w, wing) => Math.round(w.cost * (byId[wing].big ? 1.5 : 1) / 50) * 50;
  // the opening crew: hired before anything else, and visitors only come in once both are on
  const CREW = { clerk: 'a ticket clerk', buyer: 'a food buyer' };
  const crewReady = () => Object.keys(CREW).every(id => A.staff[id] > 0);
  const crewLeft = () => Object.keys(CREW).filter(id => !A.staff[id]).map(id => CREW[id]).join(' and ');
  function lockReason(s) {
    if (!crewReady() && !(s.id in CREW && !A.staff[s.id])) return 'Hire the opening crew first';
    if (s.needs === 'show' && !owned('show')) return 'Needs the Show arena';
    if (s.needsFarm && !unlocked('farm')) return 'Needs the Farm';
    if (s.needsAF && !game.animalfarm?.()) return 'Needs the Animal Farm';
    if (s.boss && AQ_STAFF.some(x => !x.boss && !x.cafe && !x.extra && !A.staff[x.id])) return 'Hire everyone else first';
    return '';
  }

  // ---------- visitors ----------
  let nextId = 1;
  const visitors = () => ents.filter(e => e.visitor);
  const inRoom = id => ents.reduce((a, e) => a + (e.visitor && e.room === id ? 1 : 0), 0);
  function* walkCurve(v, u0, u1, mul = 1) {
    const rec = ROOMS[v.room], len = rec.len;
    let u = u0;
    yield () => {
      if (v.frozen) return false;
      u = Math.min(u1, u + (v.speed * mul * v.dt) / len);
      const p = rec.curve.getPointAt(u), tg = rec.curve.getTangentAt(u);
      v.mesh.position.set(p.x - tg.z * v.off, rec.walkY, p.z + tg.x * v.off);
      v.mesh.rotation.y = Math.atan2(tg.x, tg.z);
      return u >= u1;
    };
  }
  function freeSeat(list, maxLevel) { const f = list.filter(s => !s.by && s.level <= maxLevel); return f.length ? f[(Math.random() * f.length) | 0] : null; }
  function* sit(v, seat, dur, until) {
    seat.by = v; v.sitting = true;
    yield* walk(v, seat.x, seat.z, v.visitor ? 1.8 : 1);
    v.mesh.position.y = seat.y; v.mesh.rotation.y = seat.rot; sitPose(v.mesh, true);
    if (until) { let t = 0; yield () => (t += v.dt) > dur || until(); } else yield* wait(v, dur);
    sitPose(v.mesh, false); v.mesh.position.y = v.room === 'map' ? MAP_Y : ROOMS[v.room].walkY;
    seat.by = null; v.sitting = false;
  }
  function spawnVisitor(group = false) {
    const kid = Math.random() < (group ? 0.7 : 0.25);
    const v = makeEnt(person(SHIRTS[(Math.random() * SHIRTS.length) | 0], { kid }), 'map', [ARRIVE[0] + (Math.random() - 0.5) * 2, ARRIVE[1] + (Math.random() - 0.5) * 2], 2.3 + Math.random() * 0.5,
      { visitor: true, id: nextId++, off: (Math.random() - 0.5) * 2.2, seen: 0, water: 0, rooms: 0, sat: 0, waited: 0, crowd: 0 });
    v.task = visitorTask(v);
  }
  // ---------- the Reef cafe: the till, the grills and the tables ----------
  const cafeQ = [], cafeOrders = [], grillBy = [null, null, null];
  let tillBy = null;
  const cafeSpot = i => { const j = Math.min(i, 8); return V(CAFE.till[0] - 0.4 - j * 0.55, CAFE.till[1] + 0.8 + j * 0.95); }; // the line runs from the till toward the door
  const cafePatience = () => 1 + (cafeDecor() >= 1 ? 0.25 : 0) + (cafeDecor() >= 3 ? 0.25 : 0);
  function* tillShift(w) {
    if (tillBy) return;
    tillBy = w;
    yield* goTo(w, 'cafe');
    yield* walkRoom(w, ...CAFE.tillStaff); w.mesh.rotation.y = 0;
    let idle = 0;
    for (;;) {
      if (w === player && (player.todo.length || idle > 6)) break;
      if (w.mgr && idle > 4) break;
      const v = cafeQ[0];
      if (v && v.atTill) { idle = 0; yield* work(w, w === player ? 1.0 : 0.8); takeOrder(v); }
      else { idle += w.dt; yield* wait(w, 0.1); }
    }
    tillBy = null;
  }
  function takeOrder(v) {
    if (cafeQ[0] !== v) return;
    cafeQ.shift();
    const [dish, price] = CAFE_MENU[(Math.random() * CAFE_MENU.length) | 0];
    const extra = Math.random() < (cafeDecor() >= 2 ? 0.65 : 0.4); // a drink or dessert on the side
    const fresh = A.staff.ctruck > 0;
    const total = price + (extra ? 4 : 0) + (cafeDecor() >= 3 ? 3 : 0) + (fresh ? 2 : 0);
    S.cash += total; stats.cafe = (stats.cafe || 0) + total; stats.cafeN = (stats.cafeN || 0) + 1;
    popup(v, `+${money(total)}`, 'good'); game.refresh();
    v.order = { v, dish: dish + (extra ? ' + drink' : ''), by: null, ready: false };
    // what they ordered floats over their head until it is ready
    v.otag = css(`<b>${v.order.dish}</b>`, 'aqtag'); v.otag.position.set(0, 3.1, 0); v.mesh.add(v.otag);
    cafeOrders.push(v.order);
  }
  function* cookOrder(w) {
    const o = cafeOrders.find(x => !x.by); if (!o) return;
    o.by = w;
    yield* goTo(w, 'cafe');
    let gi = grillBy.findIndex(x => !x); if (gi < 0) gi = 0;
    grillBy[gi] = w;
    const g2 = CAFE.grills[gi];
    yield* walkRoom(w, g2[0], g2[1] + 0.3); w.mesh.rotation.y = Math.PI;
    yield* work(w, w === player ? 2.4 : 2.8);
    grillBy[gi] = null;
    yield* walkRoom(w, ...CAFE.passStaff); w.mesh.rotation.y = 0;
    yield* work(w, 0.3);
    o.ready = true;
    popup(w, `${o.dish} up!`, 'good');
  }
  function* clearTable(w, t) {
    if (t.by || !t.dirty) return;
    t.by = w;
    yield* goTo(w, 'cafe');
    yield* walkRoom(w, t.x, t.z + 1.4);
    yield* work(w, 1.2);
    t.dirty = false; t.plate.visible = false; t.by = null;
    popup(w, 'Table clean', 'good');
  }
  const cafeStaffed = () => crew.ccash.length > 0 && crew.ccook.length > 0 && crew.cjan.length > 0;
  const cafeOpen = () => cafeQ.length < 8 && cafeStaffed(); // no diners until the café has its staff
  // a visitor stops at the cafe on their way round the park: order, wait at the pass, eat, leave
  function* visitCafe(v, from) {
    v.ate = true; // one café stop a visit, whether or not they get served
    yield* walkRoom(v, ...ROOMS[from.id].doors.P);
    place(v, 'map', [from.x, from.z]);
    yield* walk(v, ...doorPt(from), 1.2);
    yield* walk(v, ...cafeDoor(from), 1.2);
    place(v, 'cafe', ROOMS.cafe.doors.L);
    cafeQ.push(v);
    let patience = (26 + Math.random() * 10) * cafePatience();
    yield () => {
      const i = cafeQ.indexOf(v);
      if (i < 0) return true;
      const there = step(v, cafeSpot(i), v.speed * v.dt);
      v.atTill = i === 0 && there;
      patience -= v.dt;
      return patience <= 0 || closing();
    };
    v.atTill = false;
    if (!v.order) { // gave up on the line
      const i = cafeQ.indexOf(v); if (i >= 0) cafeQ.splice(i, 1);
      stats.cafeLost = (stats.cafeLost || 0) + 1; v.crowd++;
      popup(v, 'Line too long', 'bad');
    } else {
      // wait by the pass for the food
      yield* walkRoom(v, CAFE.pass[0] + (Math.random() - 0.5) * 3, CAFE.pass[1] + 0.6 + Math.random() * 1.2);
      let wait2 = 0;
      yield () => { wait2 += v.dt; return v.order.ready || wait2 > 45 * cafePatience() || closing(); };
      const o = v.order; v.order = null;
      if (v.otag) { v.otag.element.remove(); v.mesh.remove(v.otag); v.otag = null; }
      const oi = cafeOrders.indexOf(o); if (oi >= 0) cafeOrders.splice(oi, 1);
      if (!o.ready) { stats.cafeLost = (stats.cafeLost || 0) + 1; v.crowd++; popup(v, 'Food took too long', 'bad'); }
      else {
        const t = CAFE.tables.find(x => !x.dirty && !x.by && x.seats.some(st => !st.by));
        if (t) {
          const seat = t.seats.find(st => !st.by);
          yield* sit(v, seat, 8 + Math.random() * 6, closing);
          v.sat++; v.ate = true;
          if (!t.seats.some(st => st.by)) { t.dirty = true; t.plate.visible = true; }
        } else { v.ate = true; v.toGo = true; }
      }
    }
    yield* walkRoom(v, ...ROOMS.cafe.doors.L);
    place(v, 'map', cafeDoor(from));
    if (v.toGo) { // no table inside: eat on a park bench if there is one free
      v.toGo = false;
      const seat = freeSeat(parkSeats, A.seats.park || 0);
      if (seat) { yield* sit(v, seat, 6 + Math.random() * 5, closing); v.sat++; }
      else popup(v, 'No table: ate standing', 'bad');
    }
  }
  // the Hotel concierge and the Bus Station send people over: they arrive at the plaza a moment later
  function sendGuests(n, from) {
    if (!daytime() || closing() || visitors().length >= capacity()) return;
    for (let i = 0; i < Math.min(n, 4); i++) setTimeout(() => { if (visitors().length < capacity()) spawnVisitor(n > 2); }, 1500 + i * 450);
    stats[from === 'hotel' ? 'fromHotel' : 'fromBus'] = (stats[from === 'hotel' ? 'fromHotel' : 'fromBus'] || 0) + n;
  }
  // both also advertise the Aquarium around the city: more people come on their own
  const promo = () => 1 + (game.hotel?.()?._t?.concs?.length ? 0.15 : 0) + (game.bus?.() ? 0.1 + (S.bus?.up?.ads ? 0.1 : 0) : 0);
  function* visitorTask(v) {
    // arrive across the plaza and come in the entrance hall
    yield* walk(v, P.x, P.z, 1.2);
    yield* walk(v, byId.lobby.x, byId.lobby.z, 1.2);
    place(v, 'lobby', ROOMS.lobby.doors.L);
    yield* walkCurve(v, 0, 0.2, 1.8);
    // online ticketing (with the Airport): 8 in 10 bought their ticket at home and walk straight past the desk
    if (A.up.online && game.isUnlocked?.('airport') && Math.random() < 0.8) { sell(v); stats.online = (stats.online || 0) + 1; }
    // queue for a ticket, unless the line is hopelessly long: then they come back another day (no harm to the rating)
    const L = v.ticket ? null : lines.slice(0, nLines()).reduce((a, b) => (b.length < a.length ? b : a)); // the shortest open line
    if (L && L.length >= LINE_MAX) {
      stats.full = (stats.full || 0) + 1;
      popup(v, 'Line too long', 'bad');
      yield* walkRoom(v, ...ROOMS.lobby.doors.L);
      place(v, 'map', [byId.lobby.x, byId.lobby.z]);
      yield* walk(v, P.x, P.z, 1.2); yield* walk(v, ...ARRIVE, 1.2);
      removeEnt(v); return;
    }
    if (L) { L.push(v); v.line = lines.indexOf(L); }
    let patience = (22 + Math.random() * 10) * (hasHall('arch') ? 1.3 : 1);
    if (L) yield () => {
      const i = lines[v.line].indexOf(v);
      // being served: step up to your clerk's window; otherwise keep your place in your line
      const p = v.claimed != null ? windowPt(v.claimed) : linePt(v.line, Math.max(0, i));
      const there = step(v, p, v.speed * v.dt);
      v.atFront = i === 0 && there;
      v.waited += v.dt; patience -= v.dt;
      return v.ticket || patience <= 0 || closing();
    };
    if (!v.ticket) { // gave up waiting, or the doors are closing
      const i = lines[v.line].indexOf(v); if (i >= 0) lines[v.line].splice(i, 1);
      if (closing()) popup(v, 'Closed for the night', 'bad'); else { stats.lost++; popup(v, 'Gave up waiting', 'bad'); }
      yield* walkRoom(v, ...ROOMS.lobby.doors.L);
      place(v, 'map', [byId.lobby.x, byId.lobby.z]);
      yield* walk(v, P.x, P.z, 1.2); yield* walk(v, ...ARRIVE, 1.2);
      removeEnt(v); return;
    }
    // From the Entrance hall: 30% start at the Reef gallery, 20% each go straight to the Jellyfish tower, the Deep
    // ocean hall or the Show arena, and 10% stop at the Reef cafe first (then pick again).
    const tidx = id => TOUR.findIndex(b => b.id === id);
    let start = 'reef';
    for (;;) {
      if (closing()) break;
      const late = (game.dayInfo?.()?.frac ?? 0) > 0.6;
      const opts = HUB_PICK.filter(([id]) => id === 'reef' || (id === 'cafe' ? !v.ate && !late && cafeOpen() : owned(id) && inRoom(id) <= ROOM_FULL));
      let r = Math.random() * opts.reduce((a, o) => a + o[1], 0);
      start = (opts.find(o => (r -= o[1]) < 0) || opts[0])[0];
      if (start !== 'cafe') break;
      stats.hubCafe = (stats.hubCafe || 0) + 1;
      yield* visitCafe(v, byId.lobby);
      yield* walk(v, ...doorPt(byId.lobby), 1.2); yield* walk(v, byId.lobby.x, byId.lobby.z, 1.2);
      place(v, 'lobby', ROOMS.lobby.doors.P);
    }
    // Then they see every exhibit they have not seen yet: first the ones further along the route from where they
    // started, then (if they took a shortcut) back through the Entrance hall for the ones they skipped, then out
    // through the gift shop.
    const done = new Set();
    let s0 = 1, looping = false;
    if (start === 'reef' || closing()) yield* walkCurve(v, 0.43, 1, 1.8);
    else { stats.hubShort = (stats.hubShort || 0) + 1; s0 = tidx(start); }
    const todo = () => TOUR.filter((b, k) => k > 0 && b.id !== 'gift' && owned(b.id) && !done.has(b.id));
    for (;;) {
      if (closing()) { v.cut = true; popup(v, 'Closing time', 'bad'); break; } // the doors are closing: head straight out
      const left = todo(), roomy = left.filter(b => inRoom(b.id) <= ROOM_FULL), pool = roomy.length ? roomy : left;
      const next = left.find(b => tidx(b.id) >= s0) || left[0], t = pool.find(b => tidx(b.id) >= s0) || pool[0];
      if (!t) break;
      if (t !== next) stats.crowdSkip = (stats.crowdSkip || 0) + 1; // the next one is packed: see another first
      if (tidx(t.id) < s0 && !looping) { looping = true; stats.hubLoop = (stats.hubLoop || 0) + 1; yield* travel(v, 'lobby'); }
      const door = yield* travel(v, t.id);
      done.add(t.id);
      yield* visitRoom(v, t.id, door === 'P');
    }
    if (!closing()) { yield* travel(v, 'gift'); yield* walkCurve(v, 0, 1, 1.8); v.shop = true; }
    // out through the gift shop and back round to the plaza
    if (unlocked('giftshop')) { const spend = 6 + Math.round(Math.random() * 10 + (lastShow ? 3 : 0)) + (hasGift('books') ? 2 : 0); S.cash += spend; stats.merch += spend; popup(v, `+${money(spend)}`, 'good'); }
    finishVisit(v);
    place(v, 'map', OUT[0]);
    for (const p of OUT.slice(1, 4)) yield* walk(v, p[0], p[1], 1.2);
    yield* walk(v, ...ARRIVE, 1.2);
    removeEnt(v);
  }
  function* visitRoom(v, id, fromPark) {
    const rec = ROOMS[id];
    if (fromPark) yield* walkRoom(v, rec.samples[30].x, rec.samples[30].z);
    const u0 = fromPark ? 0.38 : 0;
    if (id === 'gift' || id === 'lobby' || !owned(id)) { yield* walkCurve(v, u0, 1, owned(id) || id === 'gift' ? 1 : 1.6); return; }
    v.rooms++; v.seen += healthy(id).length; v.water += A.tank[id].water;
    A.seen[id] = (A.seen[id] || 0) + 1;
    if (inRoom(id) > 42) v.crowd++;
    yield* walkCurve(v, u0, Math.max(u0, 0.5), ROOM_PACE);
    if (id === 'show' && (showOn > 0 || (showReady || nextShow < 18) && performers().length)) {
      const seat = freeSeat(SEATS.show.spots, A.seats.show || 0);
      if (seat) { const seq = showSeq; v.showSeat = true; yield* sit(v, seat, 40, () => (showSeq > seq && showOn <= 0) || closing()); v.showSeat = false; v.sat++; v.seen += 2; }
    } else if (Math.random() < 0.3) {
      const seat = freeSeat(SEATS[id]?.spots || [], A.seats[id] || 0);
      if (seat) { const back = rec.curve.getPointAt(0.5); yield* sit(v, seat, 1.5 + Math.random() * 1.5 + healthy(id).length * 0.3, closing); v.sat++; yield* walk(v, back.x, back.z, 1.8); }
    }
    yield* walkCurve(v, Math.max(u0, 0.5), 1, ROOM_PACE);
  }
  function finishVisit(v) {
    const nEx = TANKS.filter(owned).length || 1;
    if (!v.rooms && closing()) { stats.visitors++; return; } // the doors closed before they reached an exhibit: no verdict either way
    const h = THREE.MathUtils.clamp(0.3 + 0.35 * (v.cut ? 1 : Math.min(1, v.rooms / nEx)) + (v.rooms ? (v.water / v.rooms - 0.6) * 0.35 : -0.1) + Math.min(0.12, v.sat * 0.04)
      + (A.staff.guide ? 0.08 : 0) + (v.shop || v.cut ? giftHappy() : 0) - v.crowd * 0.03 - Math.max(0, v.waited - 8) * 0.01, 0, 1);
    stats.happy += h; stats.happyN++; stats.visitors++;
    S.rep = THREE.MathUtils.clamp(S.rep + (h - 0.55) * 0.003, 1, 5);
  }
  const draw = () => EXHIBITS.filter(b => owned(b.id)).reduce((a, b) => a + healthy(b.id).reduce((x, s) => x + s.draw, 0) * (SPECIES[b.id].every(s => A.sp[s.id]) ? 1.25 : 1), 0);

  // =====================================================================
  // VIEWS: the map or one building at a time
  // =====================================================================
  const fadeEl = document.getElementById('aqfade');
  function show(id) {
    cur = id;
    const v = VIEWS[id];
    for (const k2 in VIEWS) VIEWS[k2].root.visible = k2 === id;
    hemi.intensity = v.light[0]; sun.intensity = v.light[1]; scene.background.set(v.bg);
    game.focus?.(v.at[0], v.at[1], v.zoom);
    renderPanel();
  }
  function go(id) {
    if (id === cur) return;
    if (!active || !fadeEl) { show(id); return; }
    fadeEl.classList.add('on');
    setTimeout(() => { show(id); fadeEl.classList.remove('on'); }, 200);
  }

  // ---------- buying ----------
  function buyExhibit(id) {
    const b = byId[id];
    if (owned(id)) return;
    if (b.needs && !unlocked(b.needs)) { toast(`${b.name} needs ${b.needName}`); return; }
    if (S.cash < b.price) { toast(`${b.name} costs ${money(b.price)}`); return; }
    S.cash -= b.price; A.ex[id] = 1; A.tank[id] = { food: 1, water: 1 }; A.buzz = Math.max(A.buzz, 150);
    for (const r of ['aquarist', 'diver']) { const had = A.wing[id]?.[r]; keepers(id); if (!had && A.wing[id][r]) spawnStaff(r, id); }
    syncTotals();
    toast(`${b.name} is open, with its own ${b.big ? 'aquarist and diver' : 'aquarist'}. The Aquarium now holds ${capacity()} visitors. Buy its first species from the collection book`);
    game.refresh(); game.save(); renderPanel();
  }
  function buySpecies(spId) {
    const s = SP[spId];
    if (A.sp[spId] || !owned(s.ex)) return;
    if (!condOk(s)) { toast(`Needs: ${s.cond}${s.prog ? ` (${Math.min(...s.prog(A).slice(0, 2))} / ${s.prog(A)[1]} so far)` : ''}`); return; }
    if (S.cash < s.price) { toast(`${s.name} costs ${money(s.price)}`); return; }
    S.cash -= s.price; A.sp[spId] = { sick: 0, fail: 0 }; A.buzz = Math.max(A.buzz, 90);
    toast(`${s.name} added to ${byId[s.ex].name}`);
    if (SPECIES[s.ex].every(x => A.sp[x.id])) toast(`${byId[s.ex].name} page complete: visitors love it`);
    game.refresh(); game.save(); renderPanel();
  }
  function buySeats(id) {
    const lv = A.seats[id] || 0, cost = (id === 'park' ? PARK_SEAT_COST : SEAT_COST)[lv];
    if (cost == null) return;
    if (S.cash < cost) { toast(`More seats cost ${money(cost)}`); return; }
    S.cash -= cost; A.seats[id] = lv + 1; A.buzz = Math.max(A.buzz, 45);
    toast('More seats added');
    game.refresh(); game.save(); renderPanel();
  }
  function hire(id) {
    const s = AQ_STAFF.find(x => x.id === id);
    const price = s?.cost[A.staff[id]];
    if (price == null) return 'Already hired';
    const lock = lockReason(s); if (lock) return lock;
    if (S.cash < price) return `${s.name} costs ${money(price)}`;
    S.cash -= price; A.staff[id]++; spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired`;
  }

  // ---------- clicks ----------
  // your staff do the work: clicking a tank just says who looks after it (or buys it, if it isn't open yet)
  function tankJob(id) {
    if (!owned(id)) { buyExhibit(id); return; }
    const w = A.wing[id] || {}, t = A.tank[id];
    toast(`${byId[id].name}: food ${Math.round(t.food * 100)}%, water ${Math.round(t.water * 100)}% · ${w.aquarist ? 'the aquarist feeds it' : 'no aquarist'}${byId[id].big ? (w.diver ? ', the diver cleans it' : ', needs a diver to clean it') : ''}${w.vet ? ', a vet treats it' : ''}`);
  }
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'building') go(a.id);
    else if (a.type === 'tank') tankJob(a.id);
    else if (a.type === 'tapper') toast(crew.security.length ? 'Security is on the way' : 'Hire a security guard to stop glass-tappers');
    else if (a.type === 'dock') toast(truck?.phase === 'dock' ? (crew.buyer.length ? 'The food buyer is unloading it' : 'Hire a food buyer to unload the fish truck') : truck ? 'The truck is still on its way' : 'No delivery right now');
    else if (a.type === 'prep') toast(`${A.stock} buckets in the freezer`);
    else if (a.type === 'desk') toast(crew.clerk.length ? 'Your ticket clerk sells tickets here' : 'Hire a ticket clerk to sell tickets');
    else if (a.type === 'till' || a.type === 'grill' || a.type === 'ctable') toast('The café staff handle the till, the grills and the tables');
  }
  addHit(7, 3, 7, 0, 1.2, 0, { type: 'desk' }, VIEWS.lobby.root);
  function hover() {}
  const pops = [];
  function popup(e, text, cls) { text = popText(text, cls); if (text == null) return;
    if (!active || e.room !== cur) return;
    const o = css(text, `pop ${cls}`); o.position.copy(e.mesh.position); o.position.y = 3; VIEWS[cur].root.add(o); pops.push({ o, t: 1.4 });
  }
  const toastEl = document.getElementById('aqtoast');
  let toastT = 0;
  function toast(msg) { if (!active || !toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.6; }

  // ---------- panel ----------
  let stats;
  const resetStats = () => { stats = { visitors: 0, tickets: 0, merch: 0, shows: 0, showMoney: 0, lost: 0, happy: 0, happyN: 0, sick: 0, died: [], tappers: 0, spent: 0 }; };
  resetStats();
  const $ = id => document.getElementById(id);
  const btn = (attr, price, text = money(price), extra = '') => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''} ${extra}>${text}</button>`;
  const bar = (v, cls = '') => `<span class="aqbar ${cls}"><i style="width:${Math.round(v * 100)}%;background:${v < 0.25 ? '#ef4444' : v < 0.5 ? '#f59e0b' : '#22c55e'}"></i></span>`;
  const stars = n => '&#9733;'.repeat(Math.round(n)) + '&#9734;'.repeat(5 - Math.round(n));
  function renderPanel() {
    if (!active || !$('aqp')) return;
    $('aqnav').innerHTML = [['map', '&#9873; Map'], ['cafe', 'Reef caf&eacute;'], ...TOUR.map(b => [b.id, b.name]), ['back', 'Back room']].map(([id, n]) => `<button class="aqchip ${id === cur ? 'on' : ''}" data-go="${id}">${n}</button>`).join('');
    $('aqnav').querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    let h = '';
    if (cur === 'map') {
      h = `<h4>Exhibits</h4>` + EXHIBITS.map(b => {
        if (!owned(b.id)) { const lock = b.needs && !unlocked(b.needs); return `<div class="srow"><div class="grow"><b>${b.name}</b><div class="sub">${lock ? `Needs ${b.needName}` : 'Not open yet'}</div></div>${lock ? `<span class="lockd">Locked</span>` : btn(`data-buy="${b.id}"`, b.price)}</div>`; }
        const t = A.tank[b.id], sick = ownedSp(b.id).filter(s => A.sp[s.id].sick).length;
        return `<div class="srow aqgo" data-go="${b.id}"><div class="grow"><b>${b.name}</b><div class="sub">${ownedSp(b.id).length}/${SPECIES[b.id].length} species${sick ? ` &middot; <span class="aqbad">${sick} sick</span>` : ''} &middot; staff ${WING_STAFF.filter(w => A.wing[b.id][w.id]).length}/4</div></div><div class="aqm">&#127860;${bar(t.food)}<br>&#128167;${bar(t.water)}</div></div>`;
      }).join('') + `<div class="srow"><div class="grow"><b>Fountain park benches</b><div class="sub">Reef café diners eat here when the café tables are full</div></div>${PARK_SEAT_COST[A.seats.park || 0] != null ? btn('data-seats="park"', PARK_SEAT_COST[A.seats.park || 0]) : '<span class="hired">Full</span>'}</div>`;
    } else if (cur === 'back') {
      const sick = Object.keys(A.sp).filter(id => A.sp[id].sick);
      h = `<h4>Back room</h4><div class="rsub">Take a bucket from the prep counter to feed a tank, medicine from the cabinet to treat a sick animal. Unload the fish truck at the dock.</div>
        <div class="rsub"><b>Sick:</b> ${sick.length ? sick.map(id => `${SP[id].name} (${byId[SP[id].ex].name})`).join(', ') : 'nobody'}</div>`;
    } else if (TANKS.includes(cur)) {
      const b = byId[cur];
      if (!owned(cur)) {
        const lock = b.needs && !unlocked(b.needs);
        h = `<h4>${b.name}</h4><div class="rsub">${lock ? `Needs ${b.needName}.` : `This exhibit is not open yet. Buying it opens its tank, then you buy species from its page.`}</div>${lock ? '' : `<div class="srow"><div class="grow"><b>Open ${b.name}</b></div>${btn(`data-buy="${cur}"`, b.price)}</div>`}`;
      } else {
        const t = A.tank[cur];
        h = `<h4>${b.name}</h4>
          <div class="aqmeters"><span>&#127860; Food ${bar(t.food, 'big')}</span><span>&#128167; Water ${bar(t.water, 'big')}</span></div>

          <h4 style="margin-top:8px">Collection book</h4>` + SPECIES[cur].map(s => {
            const o = A.sp[s.id];
            if (o) return `<div class="srow"><div class="grow"><b>${s.name}</b><div class="sub">${o.sick ? `<span class="aqbad">Sick: ${sickBy[s.id] ? 'the vet is treating it' : (A.wing[s.ex]?.vet ? 'the vet is on the way' : 'hire a vet for this wing')}</span>` : o.fail ? `<span class="aqbad">Failing: ${s.liveText || s.cond}. ${Math.ceil(DAY - o.fail)}s left</span>` : s.starter ? 'Starter species' : 'Healthy'}</div></div>${o.sick ? '<span class="lockd">Sick</span>' : '<span class="hired">&#10003;</span>'}</div>`;
            const ok = condOk(s);
            return `<div class="srow ${ok ? '' : 'aqsil'}"><div class="grow"><b>${ok ? s.name : '???'}</b><div class="sub">${s.cond ? (ok ? 'Condition met' : s.cond + progText(s)) : 'Always available'}</div></div>${ok ? btn(`data-sp="${s.id}"`, s.price) : `<span class="lockd">Locked</span>`}</div>`;
          }).join('') + `<h4 style="margin-top:8px">Wing staff</h4>` + WING_STAFF.map(w => {
            const p = wingCost(w, cur);
            return `<div class="srow"><div class="grow"><b>${w.name}</b><div class="sub">${w.role} &middot; ${money(w.wage)}/day</div></div>${A.wing[cur][w.id] ? '<span class="hired">Hired</span>' : btn(`data-whire="${w.id}"`, p)}</div>`;
          }).join('') + `<div class="srow"><div class="grow"><b>More seats</b><div class="sub">Level ${(A.seats[cur] || 0) + 1}/3: visitors sit and stay longer${cur === 'show' ? ', and more come to shows' : ''}</div></div>${SEAT_COST[A.seats[cur] || 0] != null ? btn(`data-seats="${cur}"`, SEAT_COST[A.seats[cur] || 0]) : '<span class="hired">Full</span>'}</div>`;
      }
    } else if (cur === 'lobby') {
      h = `<h4>Entrance hall</h4><div class="rsub">${A.up.online && game.isUnlocked?.('airport') ? `<b>Online ticketing:</b> 8 in 10 visitors bought online and walk straight in (${stats.online || 0} today). ` : ''}<b>Inside now: ${visitors().length} of ${capacity()}</b> (each exhibit you open makes room for more; with all of them open, ${MAX_VIS.toLocaleString()})${stats.capFull ? ` &middot; <span class="aqbad">${stats.capFull} turned away: full</span>` : ''}. Visitors queue at the round desk for a ${money(ticketPrice())} entry ticket. Each ticket clerk runs their own line of up to 20, so up to 3 lines; when every open line is full, newcomers turn back. Exhibits with 20 people already inside get walked past.</div><div class="rsub">From here, 30% start at the Reef gallery, 20% each take the park straight to the Jellyfish tower, Deep ocean hall or Show arena, and 10% go to the Reef café first.${stats.hubShort ? ` Today ${stats.hubShort} took a shortcut and ${stats.hubLoop || 0} came back through to see what they skipped.` : ''}</div><div class="rsub">The ticket covers every exhibit.${promo() > 1.01 ? ` Hotel and Bus Station promotion: +${Math.round((promo() - 1) * 100)}% visitors.` : ''}${stats.fromHotel || stats.fromBus ? ` Today the Hotel concierge sent ${stats.fromHotel || 0} and the Bus Station ${stats.fromBus || 0}.` : ''}${A.opening > 0 ? ` <b>Grand opening: 60% more visitors for ${Math.ceil(A.opening)}s</b>` : ''}${A.buzz > 0 ? ` <b>New arrival buzz: 30% more visitors for ${Math.ceil(A.buzz)}s</b>` : ''}</div><div class="rsub">In line: ${lines.slice(0, nLines()).map(l => `${l.length}/${LINE_MAX}`).join(' · ')}${stats.crowdSkip ? ` &middot; ${stats.crowdSkip} exhibit visits skipped for crowding today` : ''}${deskBusy() ? ` &middot; ${desks.filter(Boolean).length} selling` : ''}</div>
        <h4 style="margin-top:8px">Decorate the hall</h4>${HALL_DECOR.map(d => `<div class="srow"><div class="grow"><b>${d.name}</b><div class="sub">${d.sub}</div></div>${hasHall(d.id) ? '<span class="hired">Done</span>' : btn(`data-hdecor="${d.id}"`, d.price)}</div>`).join('')}${hallDraw() > 1.001 ? `<div class="rsub">Decorations draw ${Math.round((hallDraw() - 1) * 100)}% more visitors${stats.photos ? ` &middot; photos today ${money(stats.photos)}` : ''}</div>` : ''}`;
    } else if (cur === 'cafe') {
      const dirty = CAFE.tables.filter(t => t.dirty).length;
      h = `<h4>Reef caf&eacute;</h4><div class="rsub">Visitors stop here on their way round the park. Take orders at the till, cook them on the grills, and clear the tables after people eat. Or hire a cashier, cooks and a janitor (Staff, below).</div>
        <div class="rsub">In line: ${cafeQ.length} &middot; orders cooking: ${cafeOrders.filter(o => !o.ready).length} &middot; tables to clear: ${dirty}</div>
        <div class="rsub">${A.staff.ctruck ? '&#128666; The Café trucker brings fresh Farm produce: +$2 an order' : unlocked('farm') ? 'Hire a Café trucker (Staff, below) for fresh Farm produce: +$2 an order and more diners' : 'Open the Farm, then hire a Café trucker for farm-fresh food'}</div>
        <div class="rsub">Today: ${stats.cafeN || 0} orders, ${money(stats.cafe || 0)}${stats.cafeLost ? ` &middot; <span class="aqbad">${stats.cafeLost} gave up</span>` : ''}</div>
        <div class="rsub">Staff: ${crew.ccash.length ? 'cashier' : '<span class="aqbad">no cashier</span>'} &middot; ${crew.ccook.length ? `${crew.ccook.length} cook${crew.ccook.length > 1 ? 's' : ''}` : '<span class="aqbad">no cook</span>'} &middot; ${crew.cjan.length ? 'janitor' : '<span class="aqbad">no janitor</span>'}</div>
        <h4 style="margin-top:8px">Decorations</h4>${CAFE_DECOR.map((d, j) => `<div class="srow"><div class="grow"><b>${d.name}</b><div class="sub">${d.sub}</div></div>${cafeDecor() > j ? '<span class="hired">Done</span>' : cafeDecor() === j ? btn(`data-cdecor="${j}"`, d.price) : '<span class="lockd">Buy the one above first</span>'}</div>`).join('')}
        <div class="aqjobs"><button class="hire" data-cjob="till">Work the till</button><button class="hire" data-cjob="cook" ${cafeOrders.some(o => !o.by) ? '' : 'disabled'}>Cook</button><button class="hire" data-cjob="clear" ${dirty ? '' : 'disabled'}>Clear a table</button></div>`;
    } else if (cur === 'gift') {
      h = `<h4>Gift shop</h4><div class="rsub">${unlocked('giftshop') ? 'Every visitor stops for a souvenir on the way out.' : 'Shelves are empty until the city has a General Store: then every visitor buys a souvenir on the way out.'}</div>
        <h4 style="margin-top:8px">Upgrade the shop</h4><div class="rsub">Everyone who leaves through the shop goes home happier, which lifts the Aquarium rating.</div>${GIFT_UPS.map(u => `<div class="srow"><div class="grow"><b>${u.name}</b><div class="sub">${u.sub}</div></div>${hasGift(u.id) ? '<span class="hired">Done</span>' : btn(`data-gup="${u.id}"`, u.price)}</div>`).join('')}${giftHappy() ? `<div class="rsub">Visitors leave ${Math.round(giftHappy() * 100)} points happier</div>` : ''}`;
    }
    $('aqroom').innerHTML = h;
    $('aqroom').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buyExhibit(b.dataset.buy));
    $('aqroom').querySelectorAll('[data-sp]').forEach(b => b.onclick = () => buySpecies(b.dataset.sp));
    $('aqroom').querySelectorAll('[data-seats]').forEach(b => b.onclick = () => buySeats(b.dataset.seats));
    $('aqroom').querySelectorAll('[data-gup]').forEach(b => b.onclick = () => {
      const u = GIFT_UPS.find(x => x.id === b.dataset.gup);
      if (!u || hasGift(u.id) || S.cash < u.price) return;
      S.cash -= u.price; A.gup[u.id] = 1; showGift(); toast(`${u.name} added to the gift shop`);
      game.refresh(); game.save(); renderPanel();
    });
    $('aqroom').querySelectorAll('[data-hdecor]').forEach(b => b.onclick = () => {
      const d = HALL_DECOR.find(x => x.id === b.dataset.hdecor);
      if (!d || hasHall(d.id) || S.cash < d.price) return;
      S.cash -= d.price; A.hall[d.id] = 1; showHall(); toast(`${d.name} added to the Entrance hall`);
      game.refresh(); game.save(); renderPanel();
    });
    $('aqroom').querySelectorAll('[data-cdecor]').forEach(b => b.onclick = () => {
      const d = CAFE_DECOR[+b.dataset.cdecor];
      if (cafeDecor() !== +b.dataset.cdecor || S.cash < d.price) return;
      S.cash -= d.price; A.cafeDecor = cafeDecor() + 1; A.buzz = Math.max(A.buzz, 45);
      showCafeDecor(); toast(`${d.name} added to the Reef café`);
      game.refresh(); game.save(); renderPanel();
    });
    $('aqroom').querySelectorAll('[data-cjob]').forEach(b => b.onclick = () => {
      const j = b.dataset.cjob;
      if (j === 'till') click({ userData: { act: { type: 'till' } } });
      if (j === 'cook') click({ userData: { act: { type: 'grill', gi: 0 } } });
      if (j === 'clear') { const t = CAFE.tables.find(x => x.dirty && !x.by); if (t) click({ userData: { act: { type: 'ctable', t } } }); }
    });
    $('aqroom').querySelectorAll('[data-whire]').forEach(b => b.onclick = () => { const m = hireWing(b.dataset.whire, cur); if (m) toast(m); });
    $('aqroom').querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    $('aqstock').innerHTML = `<div class="srow"><div class="grow"><b>&#128031; ${A.stock} / ${stockMax()} buckets</b><div class="sub">${truck ? (truck.phase === 'dock' ? `<span class="aqbad">${truck.crates} crates waiting at the dock</span>` : truck.phase === 'in' ? 'Truck on its way' : 'Truck leaving') : unlocked('warehouse') && S.warehouse?.staff?.driver ? 'The Food Warehouse delivery driver restocks you when you run low' : `${FISH_ORDER.n} buckets a delivery`}${A.staff.ftruck ? `<br>&#128666; ${ftruckText()}` : ''}</div></div>${btn('id="aqorder"', FISH_ORDER.price, `Order ${money(FISH_ORDER.price)}`, truck ? 'disabled' : '')}</div>`;
    $('aqorder').onclick = () => toast(orderFish(false));
    $('aqshowc').hidden = !owned('show');
    if (owned('show')) $('aqshow').innerHTML = `<div class="rsub">${!performers().length ? 'No healthy performers: buy sea lions in the arena' : showOn > 0 ? 'Show running!' : showReady ? '<b>Show time: walk to the podium to start it</b>' : `Next show in ${Math.ceil(nextShow)}s`}</div>${lastShow ? `<div class="rsub">Last show: ${lastShow.aud} watched, ${money(lastShow.pay)}</div>` : ''}`;
    $('aqstaff').innerHTML = AQ_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.support ? 'support' : ''}"><div class="grow"><b>${s.name}${n > 1 ? ` &times;${n}` : ''}</b><div class="sub">${s.role} &middot; ${money(s.wage)}/day</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-hire="${s.id}"`, price)}</div>`;
    }).join('') + `<div class="srow"><div class="grow"><b>Wing staff</b><div class="sub">Each wing hires its own aquarist, diver, vet and water chemist: go into a wing to hire them. ${TANKS.filter(owned).map(id => `${byId[id].name} ${WING_STAFF.filter(w => A.wing[id][w.id]).length}/4`).join(' &middot; ')}</div></div></div>`;
    $('aqstaff').querySelectorAll('[data-hire]').forEach(b => b.onclick = () => toast(hire(b.dataset.hire)));
    $('aqups').innerHTML = UPGRADES.map(u => {
      const lock = u.venue ? !game.isUnlocked?.(u.venue) : u.needs && !owned(u.needs);
      return `<div class="srow"><div class="grow"><b>${u.name}</b><div class="sub">${u.sub}</div></div>${A.up[u.id] ? '<span class="hired">Done</span>' : lock ? `<span class="lockd">Needs ${u.venue ? u.venueName : byId[u.needs].name}</span>` : btn(`data-up="${u.id}"`, u.price)}</div>`;
    }).join('');
    $('aqups').querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
      const u = UPGRADES.find(x => x.id === b.dataset.up);
      if (A.up[u.id] || (u.venue && !game.isUnlocked?.(u.venue))) return;
      if (S.cash < u.price) { toast(`${u.name} costs ${money(u.price)}`); return; }
      S.cash -= u.price; A.up[u.id] = 1; toast(`${u.name} installed`);
      game.refresh(); game.save(); renderPanel();
    });
    updatePanel();
  }
  function updatePanel() {
    if (!active || !$('aqp')) return;
    const inside = visitors().filter(v => v.ticket).length;
    $('aqstars').innerHTML = `<span class="hstar">${stars(A.stars)}</span> ${A.stars.toFixed(1)} Aquarium rating`;
    $('aqsum').textContent = `Ticket ${money(ticketPrice())} (grows as the collection does) · ${inside} visitors inside, ${inLine()} in line · today ${stats.sold || 0} entries, ${money(stats.tickets + stats.merch + stats.showMoney)} taken`;
    if ($('aqwho')) {
      const own = TANKS.filter(owned), cov = r => own.filter(id => A.wing[id][r]).length, part = (r, name) => (cov(r) === own.length && own.length ? `${name}s` : cov(r) ? `!${name}s in ${cov(r)} of ${own.length} wings` : '');
      const h = whoRows([['Sell tickets', crew.clerk.length ? 'Ticket clerk' : A.up.kiosk ? 'Kiosk, slowly' : ''], ['Feed tanks', part('aquarist', 'Aquarist')], ['Clean tanks', own.length && own.every(id => A.wing[id].diver || (!byId[id].big && A.wing[id].aquarist)) ? 'Aquarists and divers' : '!Some tanks have nobody'], ['Treat sick animals', part('vet', 'Vet')],
        ['Order and unload fish', crew.buyer.length ? 'Food buyer' : ''], ['Calm glass-tappers', crew.security.length ? 'Security guard' : ''], ['Start shows', crew.host.length ? 'Show host' : ''],
        ['Run the café', cafeStaffed() ? 'Café staff' : '!Closed: hire a cashier, a cook and a janitor']]);
      if ($('aqwho').dataset.h !== h) { $('aqwho').innerHTML = h; $('aqwho').dataset.h = h; }
    }
    $('aqyou').textContent = !crewReady() ? `Hire your opening crew first: ${crewLeft()}. Visitors come in once they are on.` : A.staff.manager ? `Manager: ${player.doing ? player.doing.toLowerCase() : 'keeping an eye on things'}` : '';
    $('aqday').textContent = game.dayInfo?.()?.text || '';
    document.querySelectorAll('#aqp [data-whire]').forEach(b => { b.disabled = S.cash < wingCost(WING_STAFF.find(w => w.id === b.dataset.whire), cur); });
    document.querySelectorAll('#aqp [data-hire], #aqp [data-up], #aqp [data-sp], #aqp [data-buy], #aqp [data-seats]').forEach(b => {
      const s = AQ_STAFF.find(x => x.id === b.dataset.hire), u = UPGRADES.find(x => x.id === b.dataset.up), sp2 = SP[b.dataset.sp], ex = byId[b.dataset.buy];
      const seatId = b.dataset.seats, seatP = seatId ? (seatId === 'park' ? PARK_SEAT_COST : SEAT_COST)[A.seats[seatId] || 0] : null;
      const p = s ? s.cost[A.staff[s.id]] : u ? u.price : sp2 ? sp2.price : ex ? ex.price : seatP;
      if (p != null) b.disabled = S.cash < p;
    });
  }

  // =====================================================================
  // UPDATE
  // =====================================================================
  const daytime = () => game.dayRunning?.() ?? true;
  // after closing time no one new comes in, and the people inside head for the exit
  const closing = () => game.closing?.() ?? false;
  // the end-of-day sweep: anyone still inside is shown out, and the lines and seats are cleared
  function closeOut() {
    for (const v of visitors()) {
      if (v.otag) { v.otag.element.remove(); v.mesh.remove(v.otag); v.otag = null; }
      removeEnt(v);
    }
    for (const l of lines) l.length = 0; cafeQ.length = 0; serving = 0;
    for (let i = cafeOrders.length - 1; i >= 0; i--) if (!cafeOrders[i].v || !ents.includes(cafeOrders[i].v)) cafeOrders.splice(i, 1);
    const free = st => { if (st && st.by && st.by.visitor) st.by = null; };
    for (const k in SEATS) (SEATS[k].spots || []).forEach(free);
    parkSeats.forEach(free); CAFE.tables.forEach(t => t.seats.forEach(free));
  }
  let spawnT = 2, tripT = 80, uiT = 0, pinT = 0, saleWas = '', cafeT = 0;
  function update(dt) {
    clock += dt;
    gkiosk?.sync();
    const running = daytime();
    if (running) {
      // tanks: food and water drain, and long neglect makes something sick
      for (const id of TANKS) {
        if (!owned(id)) continue;
        const t = A.tank[id], n = ownedSp(id).length;
        if (n) t.food = Math.max(0, t.food - dt * (0.0035 + 0.0013 * n));
        t.water = Math.max(0, t.water - dt * (0.003 + 0.0005 * inRoom(id)) * (A.wing[id].chemist ? 0.7 : 1) * (A.up.filters ? 0.75 : 1));
        t.wSum = (t.wSum || 0) + t.water * dt; t.fSum = (t.fSum || 0) + t.food * dt; t.n = (t.n || 0) + dt;
        if (n && (t.food < 0.25 || t.water < 0.25)) { t.bad = (t.bad || 0) + dt; if (t.bad > 14) { t.bad = 0; const hs = healthy(id); if (hs.length) makeSick(hs[(Math.random() * hs.length) | 0].id); } } else t.bad = 0;
      }
      // visitors arrive; school field trips come by coach once there is a Bus Station
      spawnT -= dt;
      A.buzz = Math.max(0, A.buzz - dt); A.opening = Math.max(0, A.opening - dt);
      const rate = (A.opening > 0 ? 1.6 : 1) * promo() * hallDraw() * (0.16 + draw() * 0.03) * (1 + 0.04 * seatLevels()) * (A.buzz > 0 ? 1.3 : 1) * (0.6 + 0.15 * S.rep) * (0.55 + A.stars * 0.15) * (S.city?.festival > 0 ? 1.3 : 1) * (game.transit?.()?.boost?.('aquarium') ?? 1);
      if (spawnT <= 0) { spawnT = 1 / rate * (0.6 + Math.random() * 0.8); if (crewReady() && !closing()) { if (visitors().length < capacity()) spawnVisitor(); else stats.capFull = (stats.capFull || 0) + 1; } }
      if (game.bus?.()) { tripT -= dt; if (tripT <= 0) { tripT = 90 + Math.random() * 60; if (visitors().length < capacity() && !closing()) { for (let i = 0; i < 6; i++) setTimeout(() => spawnVisitor(true), i * 400); toast('A school field trip just arrived'); } } }
      // the kiosk sells when nobody is at the desk
      if (A.up.kiosk && !deskBusy() && lineFront()) { kioskT += dt; if (kioskT >= 3.5) { kioskT = 0; sell(lineFront()); } } else kioskT = 0;
      // shows
      if (owned('show') && performers().length && !showReady && showOn <= 0) { nextShow -= dt; if (nextShow <= 0) { showReady = true; nextShow = SHOW_EVERY; toast('Show time! Walk to the arena podium to start the show'); renderPanel(); } }
      // glass-tappers
      tapT -= dt;
      if (tapT <= 0) { tapT = 60 + Math.random() * 70; if (visitors().length > 5) spawnTapper(); }
      // automatic fish orders through the Food Warehouse
      if (unlocked('warehouse') && S.warehouse?.staff?.driver && !truck && A.stock < 6 && !millCovers()) orderFish(true);
      farmRun(dt);
    }
    if (showOn > 0) { showOn -= dt; if (showOn <= 0) { showOn = 0; endShow(); renderPanel(); } }
    for (const v of ents) if (v.tapper) { v.tapper.t += dt; if (v.tapper.t > 20 && !v.tapper.by) endTap(v, false); }
    // sickness and failing conditions
    for (const id in A.sp) {
      const o = A.sp[id], s = SP[id];
      if (!s) { delete A.sp[id]; continue; }
      if (o.sick) { o.sick += dt; if (o.sick > (game.hospital?.()?.healing?.() ? 60 : 120) && !sickBy[id]) o.sick = 0; } // without a vet it recovers on its own, slowly (twice as fast with the Hospital's vets)
      if (!s.starter && !condOk(s, true)) {
        o.fail = (o.fail || 0) + dt;
        if (o.fail >= DAY) { delete A.sp[id]; stats.died.push(s.name); toast(`The ${s.name.toLowerCase()} died: its condition stopped being met`); renderPanel(); }
      } else o.fail = 0;
    }
    // the fish truck
    if (truck) {
      truck.t += dt;
      if (truck.phase === 'in' && truck.t > 8) { truck.phase = 'dock'; toast('The fish truck is at the loading dock: unload it in the back room'); renderPanel(); }
      if (truck.phase === 'out' && truck.t > 6) { truck = null; renderPanel(); }
    }
    // people
    for (const e of ents.slice()) {
      e.dt = dt * (e.pace || 1);
      if (!e.task || dt === 0) continue;
      if (!e.cond) { const n = e.task.next(); if (n.done) { e.task = null; continue; } e.cond = n.value; }
      if (e.cond && e.cond()) e.cond = null;
      const body = e.mesh.userData.body;
      if (body && active && e.room === cur) {
        const p = e.mesh.position, mv = e.lx !== undefined && Math.hypot(p.x - e.lx, p.z - e.lz) > 0.001;
        e.lx = p.x; e.lz = p.z;
        if (!e.mesh.userData.sitting) body.position.y = mv ? Math.abs(Math.sin(clock * 11 + e.mesh.id)) * 0.06 : 0;
        body.rotation.x = e.working ? Math.sin(clock * 10) * 0.1 : e.frozen ? Math.sin(clock * 14) * 0.08 : 0;
      }
    }
    if (!active) return;
    // what you see
    for (const a of anim) if (a.root.visible) a.fn(clock, dt);
    for (const id in spVis) spVis[id].visible = !!A.sp[id];
    for (const id in SEATS) SEATS[id].groups.forEach((g, i) => { if (g) g.visible = i <= (A.seats[id] || 0); });
    parkSeatGroups.forEach((g, i) => g.visible = i <= (A.seats.park || 0));
    ROOMS.show.screen.visible = !!A.up.screen; ROOMS.show.splash.visible = !!A.up.splash;
    const back = ROOMS.back;
    back.truck.visible = truck?.phase === 'dock';
    const nc = truck?.phase === 'dock' ? truck.crates : 0;
    if (back.crates.children.length !== nc) { back.crates.clear(); for (let i = 0; i < nc; i++) k.box(back.crates, 0.9, 0.7, 0.9, 0x9a6236, DOCK[0] - 1 + (i % 3), (i / 3 | 0) * 0.72, DOCK[1] + 2.4 - (i % 2)); }
    setTag(back.stockTag, `<div class="sc">&#128031; ${A.stock} / ${stockMax()}</div>`);
    if (truck && truck.phase !== 'dock' && cur === 'map') { const u = truck.phase === 'in' ? Math.min(1, truck.t / 8) : Math.max(0, 1 - truck.t / 6); const p = roadCurve.getPointAt(u), tg = roadCurve.getTangentAt(u); mapTruck.position.set(p.x, 0.1, p.z); mapTruck.rotation.y = Math.atan2(tg.x, tg.z) + (truck.phase === 'out' ? Math.PI : 0); mapTruck.visible = true; }
    else if (truck?.phase === 'dock') { const p = roadCurve.getPointAt(1); mapTruck.position.set(p.x, 0.1, p.z); mapTruck.visible = true; } else mapTruck.visible = false;
    youTag.visible = true;
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= dt; p.o.position.y += dt * 1.2; if (p.t <= 0) { p.o.parent?.remove(p.o); p.o.element.remove(); pops.splice(i, 1); } }
    if (toastT > 0 && (toastT -= dt) <= 0) toastEl.hidden = true;
    pinT -= dt;
    if (pinT <= 0) {
      pinT = 0.4;
      for (const id of TANKS) {
        const rec = ROOMS[id], t = A.tank[id];
        for (const m of roomWater[id] || []) m.color.copy(m.userData.base).lerp(new THREE.Color(0x4d7c0f), owned(id) ? (1 - t.water) * 0.75 : 0);
        if (owned(id)) {
          const sick = ownedSp(id).filter(s => A.sp[s.id].sick), fail = ownedSp(id).filter(s => A.sp[s.id].fail > 0);
          setTag(rec.meter, `<div class="sc">&#127860;<div class="bar"><i style="width:${t.food * 100}%;${t.food < 0.25 ? 'background:#ef4444' : ''}"></i></div>&#128167;<div class="bar"><i style="width:${t.water * 100}%;${t.water < 0.25 ? 'background:#ef4444' : ''}"></i></div></div>${sick.length ? `<div class="sn" style="background:#dc2626;color:#fff">&#10010; Sick: ${sick.map(s => s.name).join(', ')}${sick.some(x => sickBy[x.id]) ? ' (medicine coming)' : ''}</div>` : ''}${fail.length ? `<div class="sn">&#9888; ${fail.map(s => s.name).join(', ')} failing</div>` : ''}${id === 'show' && showReady ? '<div class="sn">Show time!</div>' : ''}`);
          rec.sale.visible = false;
        } else {
          setTag(rec.meter, '');
          const b = byId[id], lock = b.needs && !unlocked(b.needs);
          const html = `<b>${lock ? `Needs ${b.needName}` : `Open for ${money(b.price)}`}</b>`;
          if (rec.sale.element.dataset.h !== html) { rec.sale.element.innerHTML = html; rec.sale.element.dataset.h = html; }
          rec.sale.visible = true;
        }
        if (forSale[id]) forSale[id].visible = !owned(id);
      }
      setTag(ROOMS.gift.closed, unlocked('giftshop') ? '' : '<b>Shelves fill once the city has a General Store</b>');
      for (const b of [...TOUR, BACK]) {
        let sub = '';
        if (b.price != null && !owned(b.id)) sub = b.needs && !unlocked(b.needs) ? `<i class="lock">Needs ${b.needName}</i>` : `<i class="lock">${money(b.price)}</i>`;
        else if (TANKS.includes(b.id)) { const t = A.tank[b.id], ic = [t.food < 0.3 && ownedSp(b.id).length ? '&#127860;' : '', t.water < 0.3 ? '&#128167;' : '', ownedSp(b.id).some(s => A.sp[s.id].sick) ? '&#10010;' : '', ownedSp(b.id).some(s => A.sp[s.id].fail) ? '&#9888;' : '', b.id === 'show' && showReady ? '&#127908;' : ''].join(''); sub = ic ? `<i class="warn">${ic}</i>` : ''; }
        else if (b.id === 'back' && truck?.phase === 'dock') sub = '<i class="warn">&#128666; unload</i>';
        else if (b.id === 'lobby' && inLine() > 2 && !deskBusy()) sub = `<i class="warn">${inLine()} waiting</i>`;
        const html = `<b>${b.name}</b>${sub}`;
        const el = mapPins[b.id].element; if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
      }
    }
    uiT -= dt;
    if (uiT <= 0) {
      uiT = 0.3; updatePanel();
      const ready = cafeOrders.filter(o => o.ready).length;
      CAFE.passPlates.forEach((m, j) => { m.visible = j < ready; });
      // the cafe panel's counts move all the time: redraw it now and then while you're there
      if (cur === 'cafe' && active) { cafeT -= 0.3; if (cafeT <= 0) { cafeT = 1.2; renderPanel(); } }
    }
  }
  function enter() { active = true; show(cur); }
  function leave() { active = false; if (toastEl) toastEl.hidden = true; game.save(); }
  // who is on the payroll: the hall staff, then each exhibit's own aquarist, diver, vet and water chemist
  function wageParts() {
    const hallN = AQ_STAFF.reduce((a, s) => a + A.staff[s.id], 0), hall = AQ_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);
    let wingN = 0, wing = 0, tanks = 0;
    for (const id of TANKS) { let any = 0; for (const w of WING_STAFF) if (A.wing[id][w.id]) { wingN++; wing += w.wage; any = 1; } tanks += any; }
    return { hallN, hall, wingN, wing, tanks };
  }
  const wages = () => { const p = wageParts(); return p.hall + p.wing; };
  function nightly() {
    const s = stats, starsWas = A.stars;
    for (const id of TANKS) {
      if (!owned(id)) continue;
      const t = A.tank[id], d = (A.days[id] ||= { w70: 0, f70: 0, clean: 0 });
      d.w70 = t.n && t.wSum / t.n >= 0.7 ? d.w70 + 1 : 0;
      d.f70 = t.n && t.fSum / t.n >= 0.7 ? d.f70 + 1 : 0;
      d.clean = ownedSp(id).some(x => A.sp[x.id].sick) ? 0 : d.clean + 1;
      t.wSum = t.fSum = t.n = 0;
    }
    const avgH = s.happyN ? s.happy / s.happyN : 0.5;
    const sickNow = Object.values(A.sp).filter(o => o.sick).length;
    const nSp = Object.keys(A.sp).length;
    const target = THREE.MathUtils.clamp(0.9 + avgH * 3.4 + Math.min(0.7, nSp * 0.04) - sickNow * 0.15 - Math.min(0.8, s.lost * 0.04) - s.died.length * 0.3 - s.tappers * 0.05, 1, 5);
    if (s.happyN || nSp) A.stars = THREE.MathUtils.clamp(A.stars + (target - A.stars) * 0.4, 1, 5);
    A.best = Math.max(A.best || 0, s.tickets + s.merch + s.showMoney);
    const out = { ...s, died: s.died.slice(), stars: A.stars, starsWas };
    resetStats();
    return out;
  }
  const jobs = () => AQ_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const buys = () => { const ex = EXHIBITS.filter(avail); return [
    ...ex.map(b => owned(b.id)), ...ex.flatMap(b => SPECIES[b.id].map(x => !!A.sp[x.id])),
    ...ex.flatMap(b => WING_STAFF.map(w => !!A.wing[b.id]?.[w.id])), ...ex.map(b => SEAT_COST[A.seats[b.id] || 0] == null),
    PARK_SEAT_COST[A.seats.park || 0] == null, ...UPGRADES.filter(u => !byId[u.needs] || avail(byId[u.needs])).map(u => !!A.up[u.id]), ...GIFT_UPS.map(u => hasGift(u.id))]; };
  return { buys, peek: () => stats, closeOut, busy: () => visitors().length,
    scene, hits: () => hits.filter(visibleUp), update, click, hover, enter, leave, hire, jobs, wages, wageParts, nightly, dayStats: () => stats, zoom: 0.94,
    alert() {
      if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft()}`, bad: true };
      if (!daytime()) return null;
      const hungry = TANKS.filter(id => owned(id) && ownedSp(id).length && A.tank[id].food < 0.3).length;
      if (A.stock <= 0 && hungry) return { text: 'Fish freezer empty and tanks are hungry: order fish', bad: true };
      const ill = Object.keys(A.sp).find(id => A.sp[id].sick);
      if (ill) return { text: `Sick ${SP[ill].name.toLowerCase()} in ${byId[SP[ill].ex].name}: ${sickBy[ill] ? 'being treated' : A.wing[SP[ill].ex]?.vet ? 'the Vet is on it' : 'hire a Vet for that wing'}`, bad: !sickBy[ill] };
      const shortest = Math.min(...lines.slice(0, nLines()).map(l => l.length));
      if (shortest >= 12 || stats.full) return { text: `${inLine()} in line at the ticket desk${stats.full ? `, ${stats.full} turned back today (each line holds ${LINE_MAX})` : ''}${crew.clerk.length < 3 ? ': hire another ticket clerk to open another line' : ''}`, bad: shortest >= 16 || stats.full > 10 };
      if (hungry >= 2) return { text: `${hungry} tanks are hungry`, bad: false };
      if (A.stock <= 2) return { text: `Only ${A.stock} fish buckets left`, bad: false };
      return null;
    },
    view: () => VIEWS[cur], go,
    sendGuests,
    _t: { A, ents, player, lines, inLine, ROOMS, VIEWS, SEATS, spawnVisitor, spawnTapper, makeSick, orderFish, truck: () => truck, show, go, cur: () => cur, buyExhibit, buySpecies, buySeats, tankJob, addJob, feed, unload, startShow, showReady: () => showReady, setShow: () => { showReady = true; }, stats: () => stats, route, crew, clock: () => clock },
  };
}
