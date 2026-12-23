import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit, whoRows } from './kit.js';
import { branchKiosk } from './kiosk.js';
import { dealRows, buyDeal, has, WH_DEAL } from './deals.js';

// ---------- the Grand Movie Theater ----------
// Guests come in off the street, buy tickets at the box office, maybe stop at the concessions
// stand, get their ticket checked at the usher podium and wait by their screen. A show only
// starts once a janitor has cleaned the room since the last one. You license films, put one on
// each screen, unlock more rooms and, once the Grand Hall is open, stage premieres with stars on
// the red carpet. Every job is done by walking to it; staff take the jobs over.
const SHOW = 26, BOARD = 10, EXIT_T = 4, LATE_IN = 12; // LATE_IN: seconds into a show that latecomers can still slip in           // seconds: a show, doors open before it, emptying after
const ROOMS = [
  { id: 's1', name: 'Screen 1', seats: 40, cost: 0, x: -5.5 },
  { id: 's2', name: 'Screen 2', seats: 40, cost: 0, x: -0.5 },
  { id: 's3', name: 'Screen 3', seats: 60, cost: 16000, x: 4.5 },
  { id: 'kids', name: 'Kids Room', seats: 50, cost: 24000, x: 9.5, needs: 3, sub: 'Bean bags: family films earn 30% more here' },
  { id: 'imax', name: 'IMAX', seats: 80, cost: 50000, x: 14.5, needs: 4, sub: '+$6 a ticket: action and sci-fi earn 40% more here' },
  { id: 'vip', name: 'VIP Lounge', seats: 24, cost: 70000, x: 19.5, needs: 'imax', sub: 'Recliners and seat-side service: $30 tickets' },
  { id: 'grand', name: 'Grand Hall', seats: 200, cost: 120000, x: -15.5, needs: 'grand', sub: 'Plays your biggest film at +$4, and hosts premieres' },
];
const GENRES = {
  action: { name: 'Action', col: '#e5484d', snacks: ['popcorn', 'soda'] },
  family: { name: 'Family', col: '#22c55e', snacks: ['candy', 'combo', 'popcorn'] },
  comedy: { name: 'Comedy', col: '#f59e0b', snacks: ['popcorn', 'soda'] },
  romance: { name: 'Romance', col: '#ec4899', snacks: ['candy', 'soda'] },
  horror: { name: 'Horror', col: '#7c3aed', snacks: ['nachos', 'soda'] },
  scifi: { name: 'Sci-fi', col: '#0ea5e9', snacks: ['hotdog', 'soda'] },
};
const NAMES = {
  action: [['Steel', 'Iron', 'Red', 'Last', 'Night'], ['Comet', 'Protocol', 'Run', 'Strike', 'Horizon']],
  family: [['The Lighthouse', 'Captain', 'Little', 'Brave', 'The Lost'], ['Cat', 'Pudding', 'Dragon', 'Penguins', 'Kite']],
  comedy: [['Totally', 'My Big', 'Two Weeks', 'The Wrong', 'Uncle'], ['Fine', 'Wedding', 'Notice', 'Holiday', 'Barry']],
  romance: [['Letters from', 'Summer in', 'Under the', 'Always', 'A Song for'], ['Lisbon', 'Paris', 'Orchard', 'Tomorrow', 'June']],
  horror: [['The Hollow', 'Do Not', 'Whispers in', 'The Thing in', 'Room'], ['House', 'Open It', 'the Walls', 'the Lake', '13']],
  scifi: [['Orbit', 'Beyond', 'Signal', 'Last Light of', 'Quantum'], ['Nine', 'Andromeda', 'Lost', 'Mars', 'Garden']],
};
const KINDS = [ // who comes to the movies, and what they like
  { id: 'family', n: [3, 5], w: 3, likes: ['family', 'family', 'comedy', 'scifi'] },
  { id: 'teens', n: [2, 4], w: 3, likes: ['action', 'horror', 'horror', 'comedy'] },
  { id: 'couple', n: [2, 2], w: 3, likes: ['romance', 'romance', 'comedy', 'action'] },
  { id: 'adults', n: [1, 3], w: 2, likes: ['scifi', 'action', 'comedy', 'romance'] },
  { id: 'fan', n: [1, 1], w: 1, likes: Object.keys(GENRES) },
];
const MENU = [
  { id: 'popcorn', name: 'Popcorn', price: 6, at: 'popcorn', t: 1.6 },
  { id: 'soda', name: 'Soda', price: 4, at: 'soda', t: 1.0 },
  { id: 'candy', name: 'Candy', price: 3, at: null, t: 0 },
  { id: 'nachos', name: 'Nachos', price: 6, at: 'warmer', t: 1.6, cost: 3000 },
  { id: 'hotdog', name: 'Hot dog', price: 6, at: 'grill', t: 2.0, cost: 4000 },
  { id: 'combo', name: 'Kids combo', price: 9, at: 'popcorn', t: 2.0, cost: 2000, needs: 'kids' },
  { id: 'wine', name: 'Wine and dessert', price: 14, at: null, t: 0, cost: 3000, needs: 'vip' },
];
const DECOR = [
  { name: 'Neon marquee and film posters', price: 5000, sub: 'Guests wait 25% longer in the snack line' },
  { name: 'Candy wall and popcorn smell', price: 8000, sub: 'More guests add a second snack' },
  { name: 'Retro soda bar', price: 12000, sub: 'Every snack order is $2 more' },
];
const ROOM_UPS = [
  { id: 'seats', name: 'Seats', max: 3, price: [3000, 6000, 10000], sub: '+10% seats and calmer guests per level' },
  { id: 'sound', name: 'Sound', max: 3, price: [4000, 8000, 14000], sub: '+$1 a ticket and better reviews per level' },
  { id: 'clean', name: 'Cleaning station', max: 1, price: [3000], sub: 'Janitors clean this room 40% faster' },
];
const PREP = [
  { id: 'carpet', name: 'Red carpet and rope line', price: 3000, sub: '10% more premiere guests' },
  { id: 'lights', name: 'Spotlights and photo wall', price: 5000, sub: '15% more premiere guests' },
  { id: 'press', name: 'Press pen', price: 4000, sub: 'Premiere reviews count double' },
];
// partner deals: perks other venues make possible, bought here
const TH_DEALS = [
  { id: 'online', name: 'Online ticketing', price: 60000, sub: '8 in 10 groups buy their tickets online and walk straight past the box office', needs: 'airport', needsName: 'the Airport' },
  WH_DEAL(15000, 'Snack stock crates'),
  { id: 'farm', name: 'Farm supply deal', price: 6000, sub: 'Snack stock costs 10% less: corn and fruit straight from the Farm', needs: 'farm', needsName: 'the Farm' },
];
// online reservations: every guest books ahead, skips the box office and the usher. Very expensive; every screen must be open
const ERES_PRICE = 600000;
const RUN_DAYS = 2, PREM_EVERY = 3;            // films change every 2 days; the Grand Hall holds a premiere every 3
const POPPER_PRICE = 45000, POPPER_CORN = 2000; // automatic popcorn maker: needs 2000 corn harvested at the Farm
const STARS_TIER = [0, 3000, 6000, 10000];   // star appearances: 0 to 3 stars on the carpet
const CATER = 1200, FINE = 20, STOCK_MAX = 120, CRATE = 10, CRATES = 4;
const STAFF = [
  { id: 'clerk', name: 'Box office clerk', role: 'Sells tickets at the box office', cost: [1600], wage: 25 },
  { id: 'usher', name: 'Usher', role: 'Checks tickets at the podium and shows guests in. A second usher checks the next ticket in line at the same time', cost: [1400, 2200], wage: 20 },
  { id: 'janitor', name: 'Janitor', role: 'Cleans each screen before its next show. A show cannot start in a dirty room', cost: [1400, 2200, 3200], wage: 20 },
  { id: 'security', name: 'Security guard', role: 'Walks out unruly fans, stops people sneaking in, holds the rope line at premieres', cost: [3000, 4400], wage: 30 },
  { id: 'cashier', name: 'Concession cashier', role: 'Takes snack orders at the till', cost: [1600], wage: 25 },
  { id: 'cook', name: 'Concession cook', role: 'Makes popcorn, nachos and hot dogs: one per machine', cost: [1800, 2600, 3600], wage: 25 },
  { id: 'stock', name: 'Stock clerk', role: 'Carries snack deliveries into the stockroom', cost: [1400], wage: 20 },
  { id: 'proj', name: 'Projectionist', role: 'Starts every show on time. Without one, shows start 10 seconds late', cost: [3000], wage: 35 },
  { id: 'coord', name: 'Event coordinator', role: 'Escorts stars down the red carpet on premiere nights', cost: [5000], wage: 50, needs: 'grand' },
  { id: 'manager', name: 'Theater manager', role: 'Fills in wherever needed: tickets, the podium, the till, cleaning, crates and stars', cost: [12000], wage: 100, needs: 'all' },
];
const MGR_NEEDS = ['clerk', 'usher', 'janitor', 'security', 'cashier', 'cook', 'proj'];

// the floor plan (see the design doc): screens across the back, lobby in front, street outside
const DOOR_Z = -3, ENTRY = V(2, 9.6), STREET_Z = 12.4;
const EDGE_X = 14; // moviegoers appear and vanish this far along the sidewalk, so no long parade outside
const BOX = V(-7.6, 5.5), BOXQ = x => V(-5.6 + x, 5.5);
const POD = V(2, 0.5), PODQ = x => V(3.0 + x, 0.5);
const TILL = V(14, 6.2), SNACKQ = x => V(14 - x, 3.6), SHELF = V(16.6, 3.8);
const MACH = { popcorn: V(11.8, 7.8), soda: V(13.4, 7.8), warmer: V(15.0, 7.8), grill: V(16.6, 7.8) };
const STOCKROOM = V(20.4, 5.5), LOAD = V(20.4, 10.8), BOOTH = V(-20, 1.6), CARPET0 = V(-15.5, 12.2);
function V(x, z) { return new THREE.Vector3(x, 0, z); }
const money = n => `$${Math.round(n).toLocaleString('en-US')}`;
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const pick = a => a[(Math.random() * a.length) | 0];
function label(html, cls) { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return new CSS2DObject(el); }

export function createTheater(game) {
  const S = game.state;
  S.theater = { rooms: { s1: 1, s2: 1 }, up: {}, staff: {}, films: [], show: {}, menu: {}, decor: 0, stock: 60, prep: {}, prem: null, lastPrem: -9, stars: 2.5, total: 0, opening: 720, market: null, ...(S.theater || {}) };
  const H = S.theater;
  for (const s of STAFF) H.staff[s.id] ??= 0;
  for (const r of ROOMS) H.up[r.id] ||= { seats: 0, sound: 0, clean: 0 };
  H.deals ??= {};
  const deal = id => has(game, H.deals, TH_DEALS.find(d => d.id === id));
  const isOpen = id => !!H.rooms[id];
  const screens = () => ROOMS.filter(r => r.id !== 'grand' && isOpen(r.id)).length;
  const cap = r => Math.round(r.seats * (1 + 0.1 * H.up[r.id].seats));
  const film = id => H.films.find(f => f.id === id);

  // ---------- films ----------
  let filmN = H.films.reduce((a, f) => Math.max(a, f.id), 0) + 1;
  function newFilm() {
    const g = pick(Object.keys(GENRES)), [a, b] = NAMES[g];
    const hype = 2 + ((Math.random() * 4) | 0);
    return { id: filmN++, name: `${pick(a)} ${pick(b)}`, genre: g, hype, cost: [0, 500, 900, 1600, 2600, 4000][hype] };
  }
  function refreshMarket(force) {
    if (force || !H.market || S.day - H.market.day >= 2) { H.market = { day: S.day, list: Array.from({ length: 4 }, newFilm) }; return; }
    while (H.market.list.length < 4) H.market.list.push(newFilm()); // top up what was bought
  }
  if (!H.films.length) { // two starter films so the doors can open
    const a = { ...newFilm(), genre: 'comedy', name: 'My Big Holiday', hype: 3 }, b = { ...newFilm(), genre: 'action', name: 'Steel Comet', hype: 3 };
    H.films.push(a, b); H.show.s1 = a.id; H.show.s2 = b.id;
  }
  let newRelease = 0;
  // films are no longer bought: every open screen gets a new film every 2 days, free (the Kids Room always gets a family film)
  function freshFilm(genre) {
    const f = newFilm();
    if (genre) { const [a, b] = NAMES[genre]; f.genre = genre; f.name = `${pick(a)} ${pick(b)}`; }
    f.hype = 3 + ((Math.random() * 3) | 0); delete f.cost;
    return f;
  }
  function placeFilm(r, used) {
    const left = Object.keys(GENRES).filter(g => g !== 'family' && !used.has(g));
    const g = r.id === 'kids' ? 'family' : pick(left.length ? left : Object.keys(GENRES));
    used.add(g);
    const f = freshFilm(g); H.films.push(f); H.show[r.id] = f.id;
  }
  function fillScreens() { // any open screen without a film gets one straight away
    const used = new Set(Object.values(H.show).map(id => film(id)?.genre).filter(Boolean));
    let n = 0;
    for (const r of ROOMS) if (r.id !== 'grand' && isOpen(r.id) && !film(H.show[r.id])) { placeFilm(r, used); n++; }
    if (n) game.save?.();
  }
  function rotateFilms() {
    const keep = H.prem?.film;
    H.films = H.films.filter(f => f.id === keep);
    H.show = {};
    const used = new Set();
    for (const r of ROOMS) if (r.id !== 'grand' && isOpen(r.id)) placeFilm(r, used);
    H.filmDays = 0; newRelease = 60;
  }
  // permission for you (the manager) to buy a new film when a screen's film drops below the stars you choose
  H.filmAuto = { on: false, below: 3, ...(H.filmAuto || {}) };
  let filmT = 0;
  function autoFilms(dt) {
    filmT -= dt; if (filmT > 0) return; filmT = 3; fillScreens(); return;
    for (const r of ROOMS) {
      if (r.id === 'grand' || !isOpen(r.id)) continue;
      const f = film(H.show[r.id]);
      if (f && Math.round(f.hype) >= H.filmAuto.below) continue;
      const best = H.market.list.map((m, i) => ({ m, i })).filter(({ m }) => m.hype > (f?.hype ?? 0) && S.cash >= m.cost).sort((a, b) => b.m.hype - a.m.hype)[0];
      if (best) { const msg = license(best.i); toast(`You bought a new film: ${msg}`); return; }
    }
  }
  // drop a film you own: any screen showing it moves on to your best film that isn't on another screen
  function dropFilm(id) {
    const f = film(id); if (!f) return;
    H.films = H.films.filter(x => x.id !== id);
    for (const r of ROOMS) if (H.show[r.id] === id) {
      const on = new Set(Object.values(H.show));
      H.show[r.id] = H.films.filter(x => !on.has(x.id)).sort((a, b) => b.hype - a.hype)[0]?.id ?? null;
    }
    toast(`${f.name} removed from your films`);
    game.save(); renderPanel();
  }
  function license(i) {
    const f = H.market.list[i];
    if (!f || S.cash < f.cost) return 'Not enough cash';
    S.cash -= f.cost; H.market.list.splice(i, 1);
    H.films.push({ id: f.id, name: f.name, genre: f.genre, hype: f.hype });
    if (f.hype >= 4) { (H.premQ ||= []).push(f.id); autoPremiere(); } // a 4 or 5 star film gets its premiere automatically
    // put it straight on an empty screen, or on the screen with the oldest film
    const free = ROOMS.filter(r => r.id !== 'grand' && isOpen(r.id));
    const empty = free.find(r => !film(H.show[r.id]));
    const oldest = free.slice().sort((x, y) => (film(H.show[x.id])?.hype ?? 0) - (film(H.show[y.id])?.hype ?? 0))[0];
    const to = empty || (oldest && (film(H.show[oldest.id])?.hype ?? 0) < f.hype ? oldest : null);
    if (to) H.show[to.id] = f.id;
    newRelease = 90;
    game.refresh(); game.save(); renderPanel();
    return to ? `${f.name} is now showing on ${to.name}` : `${f.name} licensed: put it on a screen below`;
  }
  const showing = r => r.id === 'grand' ? H.films.slice().sort((a, b) => b.hype - a.hype)[0] : film(H.show[r.id]);

  // ---------- scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b1530);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7c6a9a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(10, 24, 14); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 26, bottom: -26 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group(); scene.add(world);
  // the General Store's branch kiosk, once bought
  const gkiosk = branchKiosk(game, 'theater', { x: 8, z: 8 }); world.add(gkiosk.g);
  let hits = [];
  const addHit = (w, h, d, x, y, z, act, parent = world) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z); m.userData.act = act; parent.add(m); hits.push(m); return m;
  };
  const dropHit = h => { hits = hits.filter(x => x !== h); h.parent?.remove(h); };

  // floors: patterned lobby carpet, dark screen rooms, the street
  k.S.box(world, 45, 0.2, 12.4, 0x7f1d1d, 0, -0.2, 3, { edges: false });
  for (let x = -21; x <= 21; x += 3) for (let z = -2; z <= 8; z += 3) k.S.box(world, 0.6, 0.02, 0.6, 0xfbbf24, x, 0, z, { edges: false });
  // the back wall of the lobby: every screen opens off it through its own door, like the Hotel's rooms off its lobby
  k.S.box(world, 45.2, 4.2, 0.5, 0x3b2f52, 0, 0, DOOR_Z - 0.45);
  k.S.box(world, 45.2, 0.3, 0.6, 0xfbbf24, 0, 4.2, DOOR_Z - 0.45, { edges: false });
  // film posters between the doors
  const POSTER = [0xe5484d, 0x22c55e, 0xf59e0b, 0xec4899, 0x7c3aed, 0x0ea5e9];
  [-8, -3, 2, 7, 12, 17].forEach((x, i) => { k.S.box(world, 1.1, 1.6, 0.08, 0xfbbf24, x, 1.0, DOOR_Z - 0.16, { edges: false }); k.S.box(world, 0.95, 1.45, 0.1, POSTER[i], x, 1.07, DOOR_Z - 0.14, { edges: false }); });
  // lobby seating: two rows of benches by the screen doors, where guests wait for doors to open
  for (const x of [-7.6, -2.6, 2.4, 7.4]) { k.S.box(world, 2.6, 0.45, 0.7, 0x7f1d1d, x, 0, 1.0); k.S.box(world, 2.6, 0.6, 0.18, 0x7f1d1d, x, 0.45, 0.72); }
  for (const x of [-8, 12]) { k.S.cyl(world, 0.45, 0.5, 0.6, 0x4c3d66, x, 0, 7.4, 10); k.S.cone(world, 0.7, 1.4, 0x3cb371, x, 0.6, 7.4, 7); }
  k.S.box(world, 60, 0.05, 6, 0x4a5563, 0, -0.3, 13.6, { edges: false });
  for (let x = -28; x < 29; x += 3) k.S.box(world, 1.4, 0.02, 0.14, C.white, x, -0.26, 14.2, { edges: false });
  k.S.box(world, 60, 0.22, 1.6, 0xd9dde3, 0, -0.3, 10.4, { edges: false });
  // outer walls (low at the front so you can see in), with the main door and the premiere door
  k.S.box(world, 45, 3.6, 0.4, 0x3b2f52, 0, 0, -16.2);
  k.S.box(world, 0.4, 3.6, 25.8, 0x3b2f52, -22.4, 0, -3.3);
  k.S.box(world, 0.4, 3.6, 14, 0x3b2f52, 22.4, 0, -9.2);
  k.S.box(world, 0.4, 3.6, 9.8, 0x3b2f52, 22.4, 0, 4.7);
  k.sign(world, 'EXIT', 0.9, 0.35, 22.7, 2.2, -1.2, { bg: '#16a34a', fg: '#ffffff' });
  for (const [x0, x1] of [[-22.4, -17], [-14, 0.4], [3.6, 19], [21.8, 22.4]]) k.S.box(world, x1 - x0, 1.0, 0.4, 0x3b2f52, (x0 + x1) / 2, 0, 9.2);
  k.S.box(world, 4, 0.5, 1.6, 0xfbbf24, 2, 3.2, 10.0, { emissive: 0x7a5c00 });
  k.sign(world, 'GRAND CINEMA', 5.6, 0.9, 2, 4.1, 10.4, { bg: '#1b1530', fg: '#fbbf24' });
  // marquee lights along the front
  for (let x = -21; x <= 21; x += 1.5) k.S.ball(world, 0.12, 0xfde68a, x, 1.15, 9.42, { emissive: 0xb58b00 });

  // ---------- rooms ----------
  const R = {}; // live state per room
  for (const r of ROOMS) {
    const big = r.id === 'grand', w = big ? 13 : 5, x0 = r.x - w / 2;
    const g = new THREE.Group(); world.add(g);
    // the auditorium itself is not drawn: the Screens board lists what is on. Only its door shows in the lobby
    const inner = new THREE.Group();
    const dw = big ? 2.6 : 1.6;
    k.S.box(g, dw + 0.3, 2.5, 0.12, 0xfbbf24, r.x, 0, DOOR_Z - 0.2, { edges: false });
    k.S.box(g, dw, 2.3, 0.14, 0x111827, r.x, 0, DOOR_Z - 0.18, { edges: false });
    const scr = k.box(inner, w - 1, 2.4, 0.15, 0xe5e7eb, r.x, 0.9, -15.8, { emissive: 0x111111 });
    scr.material = scr.material.clone();
    const rows = big ? 9 : 6, cols = big ? 5 : 2;
    const seatCol = r.id === 'vip' ? 0x1e3a5f : r.id === 'kids' ? 0x22c55e : 0x9f1239;
    for (let i = 0; i < rows; i++) k.S.box(inner, w - 1.2, 0.45, 0.6, seatCol, r.x, 0, -12.6 + i * (big ? 1.0 : 1.3), { edges: false });
    const slots = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) slots.push(V(r.x + (cols === 1 ? 0 : (j - (cols - 1) / 2) * ((w - 2) / (cols - 1 || 1))), -12.2 + i * (big ? 1.0 : 1.3)));
    const lock = new THREE.Group(); g.add(lock);
    k.S.box(lock, dw, 2.3, 0.15, 0x6b7280, r.x, 0, DOOR_Z - 0.1, { edges: false });
    k.sign(lock, r.cost ? money(r.cost) : '', 1.4, 0.45, r.x, 1.2, DOOR_Z + 0.05, { bg: '#111827', fg: '#fbbf24' });
    k.sign(g, r.name.toUpperCase(), Math.min(w - 0.6, 3.6), 0.5, r.x, 2.9, DOOR_Z - 0.15, { bg: big ? '#7f1d1d' : '#1b1530', fg: '#fde68a' });
    const mess = new THREE.Group(); inner.add(mess);
    for (let i = 0; i < (big ? 10 : 5); i++) { const s = pick(slots); k.S.box(mess, 0.25, 0.2, 0.25, pick([0xfacc15, 0xe5484d, 0xf4f4f5]), s.x + (Math.random() - 0.5), 0.45, s.z + 0.5); }
    const tag = label('', 'sb'); tag.position.set(r.x, 3.4, DOOR_Z); world.add(tag);
    const hit = addHit(dw + 1, 3, 1.4, r.x, 1.5, DOOR_Z + 0.2, { type: 'room', id: r.id });
    // the auditorium seen from above: its own roof block behind the lobby, colour-coded, with its name across the front.
    // A room you haven't opened yet is a bare concrete shell with scaffolding.
    const roof = new THREE.Group(); g.add(roof);
    const RZ0 = -16.2, RZ1 = DOOR_Z - 0.7, rd = RZ1 - RZ0, rz = (RZ0 + RZ1) / 2, rw = w - 0.1;
    const theme = { grand: [0x7f1d1d, '#7f1d1d'], imax: [0x0f172a, '#0ea5e9'], vip: [0x1e3a5f, '#d4af37'], kids: [0x15803d, '#facc15'] }[r.id] || [0x4c1d95, '#e5484d'];
    const rh = big ? 6.2 : r.id === 'imax' ? 6.8 : 5.2;
    k.S.box(roof, rw, rh, rd, 0x2a2340, r.x, 0, rz);                                   // the hall's walls
    k.S.box(roof, rw + 0.2, 0.35, rd + 0.2, theme[0], r.x, rh, rz, { edges: false });  // coloured parapet
    k.S.box(roof, rw - 0.6, 0.06, rd - 0.6, 0x4b4560, r.x, rh + 0.35, rz, { edges: false }); // the roof membrane, inside the coloured rim
    k.sign(roof, r.name.toUpperCase(), Math.min(rw - 0.6, big ? 8 : 4.2), big ? 1.3 : 0.9, r.x, rh + 0.35, RZ1 - 0.35, { bg: '#1b1530', fg: theme[1] }); // name board on the roof's front edge
    // rooftop kit: air handlers, vents, a skylight strip
    for (const [dx, dz] of big ? [[-3.5, -3], [3.5, -3], [0, -6]] : [[-0.9, -4.5]]) {
      k.S.box(roof, 1.3, 0.8, 1.0, 0x9ca3af, r.x + dx, rh + 0.25, rz + dz);
      k.S.cyl(roof, 0.38, 0.38, 0.06, 0x4b5563, r.x + dx, rh + 1.06, rz + dz, 12);
    }
    for (const dz of [-1, 1.5]) k.S.cyl(roof, 0.16, 0.16, 0.6, 0x6b7280, r.x + (big ? 5 : 1.4), rh + 0.25, rz + dz, 8);
    k.S.box(roof, big ? 6 : 1.6, 0.14, 0.9, 0x93c5fd, r.x + (big ? -1 : 0.6), rh + 0.28, rz + 2.6, { edges: false, emissive: 0x1e3a8a });
    if (big) { // the Grand Hall's rooftop billboard
      k.S.box(roof, 0.25, 2.2, 0.25, 0x374151, r.x - 3, rh + 0.25, rz - 1.8); k.S.box(roof, 0.25, 2.2, 0.25, 0x374151, r.x + 3, rh + 0.25, rz - 1.8);
      k.sign(roof, 'NOW SHOWING', 7.2, 1.6, r.x, rh + 2.2, rz - 1.8, { bg: '#fbbf24', fg: '#7f1d1d' });
      for (let i = -3; i <= 3; i += 1) k.S.ball(roof, 0.12, 0xfde68a, r.x + i, rh + 3.15, rz - 1.66, { emissive: 0xb58b00 });
    }
    if (r.id === 'imax') { k.S.cyl(roof, 1.4, 1.6, 0.5, 0x0ea5e9, r.x, rh + 0.25, rz - 2, 16, { emissive: 0x0c4a6e }); k.S.ball(roof, 1.2, 0x7dd3fc, r.x, rh + 0.7, rz - 2, { emissive: 0x075985 }); }
    if (r.id === 'kids') for (const [dx, col] of [[-1.3, 0xe5484d], [0, 0x3b82f6], [1.3, 0xfacc15]]) k.S.ball(roof, 0.35, col, r.x + dx, rh + 2.2, rz + 0.5);
    if (r.id === 'kids') for (const dx of [-1.3, 0, 1.3]) k.S.box(roof, 0.03, 1.8, 0.03, 0xffffff, r.x + dx, rh + 0.3, rz + 0.5, { edges: false });
    if (r.id === 'vip') for (const dx of [-1.4, 1.4]) { k.S.cyl(roof, 0.5, 0.6, 0.5, 0x92400e, r.x + dx, rh + 0.25, rz + 0.5, 10); k.S.cone(roof, 0.7, 1.4, 0x15803d, r.x + dx, rh + 0.75, rz + 0.5, 7); }
    // not opened yet: a low concrete shell behind scaffolding
    k.S.box(lock, rw, 4.6, rd, 0x9ca3af, r.x, 0, rz);
    for (const dx of [-rw / 2 + 0.3, rw / 2 - 0.3]) for (const dz of [RZ0 + 0.4, RZ1 - 0.4]) k.S.box(lock, 0.12, 5.6, 0.12, 0xf59e0b, r.x + dx, 0, rz + dz - rz, { edges: false });
    k.S.box(lock, rw, 0.12, 0.12, 0xf59e0b, r.x, 5.4, RZ1 - 0.4, { edges: false });
    k.sign(lock, 'COMING SOON', Math.min(rw - 0.6, 3.6), 0.7, r.x, 4.65, RZ1 - 0.4, { bg: '#f59e0b', fg: '#111827' });
    R[r.id] = { r, g, scr, slots, lock, roof, mess, tag, hit, state: 'ready', t: 0, next: 0, inShow: 0, groups: [], late: 0, cleanBy: null, filmNow: null };
  }
  // the projection booth stairs, the usher podium, the box office, the schedule board
  k.S.box(world, 2.6, 2.4, 2.2, 0x312e81, BOOTH.x, 0, BOOTH.z - 0.8);
  k.sign(world, 'PROJECTION', 2.2, 0.45, BOOTH.x, 2.6, BOOTH.z + 0.4, { bg: '#312e81', fg: '#ffffff' });
  addHit(3, 2.6, 2.6, BOOTH.x, 1.3, BOOTH.z - 0.8, { type: 'booth' });
  k.S.box(world, 0.9, 1.1, 0.6, 0x7f1d1d, POD.x, 0, POD.z - 0.5);
  k.S.box(world, 1.0, 0.1, 0.7, 0xfbbf24, POD.x, 1.1, POD.z - 0.5);
  addHit(1.8, 2, 1.6, POD.x, 1, POD.z - 0.2, { type: 'podium' });
  k.S.box(world, 2.4, 2.4, 2.4, 0xb91c1c, BOX.x - 0.6, 0, BOX.z);
  k.S.box(world, 2.6, 0.25, 2.6, 0xfbbf24, BOX.x - 0.6, 2.4, BOX.z);
  k.S.box(world, 0.05, 0.9, 1.6, C.glass, BOX.x + 0.62, 1.1, BOX.z, { edges: false });
  k.sign(world, 'TICKETS', 1.8, 0.45, BOX.x - 0.6, 2.9, BOX.z + 1.3, { bg: '#b91c1c', fg: '#ffffff' });
  addHit(3, 2.8, 3, BOX.x - 0.4, 1.4, BOX.z, { type: 'box' });
  const boxTag = label('', 'sb'); boxTag.position.set(BOX.x - 0.4, 3.8, BOX.z); world.add(boxTag);
  const podTag = label('', 'sb'); podTag.position.set(POD.x, 2.8, POD.z); world.add(podTag);
  // concessions: counter, machines, pick-up shelf, stockroom and loading door
  k.S.box(world, 6.4, 1.1, 0.9, 0xfbbf24, 14, 0, 5.0);
  k.S.box(world, 6.6, 0.12, 1.1, 0x7f1d1d, 14, 1.1, 5.0);
  k.S.box(world, 0.7, 0.35, 0.5, 0x334155, TILL.x, 1.2, 5.0);
  addHit(1.6, 2, 2.6, TILL.x, 1, 5.4, { type: 'till' });
  const machCol = { popcorn: 0xfde047, soda: 0x0ea5e9, warmer: 0xf97316, grill: 0x9ca3af };
  const machines = {};
  for (const [id, p] of Object.entries(MACH)) {
    const mg = new THREE.Group(); world.add(mg);
    k.S.box(mg, 1.1, 1.5, 0.8, machCol[id], p.x, 0, p.z + 0.6);
    if (id === 'popcorn') k.S.box(mg, 0.9, 0.7, 0.6, 0xfef9c3, p.x, 1.5, p.z + 0.6, { edges: false });
    machines[id] = { g: mg, hit: addHit(1.4, 2.2, 1.4, p.x, 1, p.z + 0.4, { type: 'machine', id }), by: null };
  }
  const shelf = k.box(world, 1.2, 0.2, 0.7, 0xe5e7eb, SHELF.x, 1.25, 5.0);
  const plates = new THREE.Group(); plates.userData.keep = 1; world.add(plates);
  for (let i = 0; i < 4; i++) { const p = new THREE.Group(); k.S.box(p, 0.28, 0.35, 0.28, 0xef4444, 0, 0, 0); k.S.box(p, 0.3, 0.12, 0.3, 0xfef9c3, 0, 0.35, 0, { edges: false }); p.position.set(SHELF.x - 0.45 + i * 0.3, 1.45, 5.0); p.visible = false; plates.add(p); }
  k.S.box(world, 0.25, 2.2, 4, 0x4c3d66, 18.5, 0, 5.0, { edges: false });
  k.S.box(world, 3.6, 2.2, 0.25, 0x4c3d66, 20.6, 0, 3.0, { edges: false });
  for (let i = 0; i < 3; i++) k.S.box(world, 2.6, 0.12, 0.7, 0x8b5e34, 20.6, 0.5 + i * 0.6, 4.0);
  const stockBoxes = new THREE.Group(); stockBoxes.userData.keep = 1; world.add(stockBoxes);
  for (let i = 0; i < 12; i++) { const b = k.box(stockBoxes, 0.5, 0.4, 0.45, 0xc08a4b, 19.6 + (i % 4) * 0.55, 0.62 + Math.floor(i / 4) * 0.6, 4.0); b.visible = false; }
  k.sign(world, 'STOCK', 1.4, 0.4, 20.4, 2.4, 3.2, { bg: '#4c3d66', fg: '#ffffff' });
  const snackTag = label('', 'sb'); snackTag.position.set(13, 3.2, 4.6); world.add(snackTag);
  const shelfTag = label('', 'sb'); shelfTag.position.set(SHELF.x + 0.6, 2.6, 4.6); world.add(shelfTag);
  // the red carpet, rope line and press pen (shown once bought)
  const carpet = new THREE.Group(); world.add(carpet);
  k.S.box(carpet, 2, 0.04, 16, 0xb91c1c, -15.5, 0.02, 5, { edges: false });
  for (let z = 9.8; z <= 13; z += 1.1) for (const x of [-16.9, -14.1]) { k.S.cyl(carpet, 0.07, 0.07, 1.0, 0xfbbf24, x, 0, z, 6); }
  for (const x of [-16.9, -14.1]) { const rope = k.box(carpet, 0.06, 0.06, 3.3, 0x7f1d1d, x, 0.85, 11.45, { edges: false }); rope.castShadow = false; }
  const lights = new THREE.Group(); world.add(lights);
  for (const x of [-18.2, -12.8]) { k.S.cyl(lights, 0.2, 0.3, 1.4, 0x111827, x, 0, 12.6, 8); k.S.ball(lights, 0.25, 0xfffbeb, x, 1.5, 12.6, { emissive: 0xfff3c4 }); }
  k.S.box(lights, 0.2, 2.2, 3.2, 0x111827, -18.6, 0, 6.8);
  const press = new THREE.Group(); world.add(press);
  k.S.box(press, 2.4, 0.1, 2, 0x374151, -20.2, 0.02, 11.6, { edges: false });
  for (let i = 0; i < 3; i++) { const p = new THREE.Group(); k.S.box(p, 0.5, 0.8, 0.3, 0x111827, 0, 0, 0); k.S.ball(p, 0.25, 0xe0ac69, 0, 1.05, 0); k.S.box(p, 0.3, 0.22, 0.3, 0x111827, 0.25, 1.0, 0.2); p.position.set(-21 + i * 0.8, 0, 11.6); p.rotation.y = Math.PI / 2; press.add(p); }
  const partyBar = new THREE.Group(); world.add(partyBar);
  k.S.box(partyBar, 3.4, 1.1, 0.8, 0x111827, -9.5, 0, 6.5); k.sign(partyBar, 'AFTERPARTY', 2.4, 0.4, -9.5, 1.7, 6.9, { bg: '#7f1d1d', fg: '#fde68a' });
  const crates = new THREE.Group(); world.add(crates);
  const crateList = [];

  // ---------- people ----------
  const SKINS = [0xe0ac69, 0xc68642, 0xf1c27d, 0x8d5524];
  const SHIRTS = [0xe5484d, 0x2f80ed, 0xf2c94c, 0x3cb371, 0x9b51e0, 0xf4a52a, 0x64748b, 0xec4899, 0x14b8a6];
  function person(shirt, opts = {}) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const s = opts.s ?? 1;
    k.S.box(body, 0.22 * s, 0.8 * s, 0.26 * s, opts.pants ?? 0x1f2937, -0.14 * s, 0, 0);
    k.S.box(body, 0.22 * s, 0.8 * s, 0.26 * s, opts.pants ?? 0x1f2937, 0.14 * s, 0, 0);
    k.S.box(body, 0.64 * s, 0.82 * s, 0.38 * s, shirt, 0, 0.8 * s, 0);
    if (opts.vest) k.S.box(body, 0.66 * s, 0.5 * s, 0.4 * s, opts.vest, 0, 1.08 * s, 0, { edges: false });
    k.S.ball(body, 0.31 * s, opts.skin ?? pick(SKINS), 0, 1.92 * s, 0);
    if (opts.hat) k.S.cyl(body, 0.3 * s, 0.3 * s, 0.14 * s, opts.hat, 0, 2.12 * s, 0, 10);
    bakeStatic(body);
    g.userData.body = body;
    return g;
  }
  function groupMesh(n, kind) { // a group of moviegoers walking together
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    for (let i = 0; i < n; i++) {
      const kid = kind === 'family' && i >= 2, p = person(pick(SHIRTS), { s: kid ? 0.62 : 0.8 });
      p.position.set((i % 3 - 1) * 0.42, 0, Math.floor(i / 3) * 0.45 - 0.2);
      body.add(p);
    }
    g.userData.body = body;
    return g;
  }
  const ents = [];
  function makeEnt(mesh, pos, speed, extra = {}) {
    const e = { mesh, speed, dt: 0, task: null, todo: [], ...extra };
    mesh.position.copy(pos); scene.add(mesh); ents.push(e); return e;
  }
  function removeEnt(e) {
    scene.remove(e.mesh); if (e.tag) e.tag.element.remove(); if (e.hit) dropHit(e.hit);
    const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1);
  }
  function step(obj, t, dist) {
    const dx = t.x - obj.position.x, dz = t.z - obj.position.z, d = Math.hypot(dx, dz);
    if (d < 0.04) return true;
    const m = Math.min(dist, d);
    obj.position.x += (dx / d) * m; obj.position.z += (dz / d) * m;
    obj.rotation.y = Math.atan2(dx, dz);
    return m >= d;
  }
  function* walk(e, p) { yield () => step(e.mesh, p, e.speed * e.dt); }
  // through a screen's door: walls only have a gap at the door
  function* walkIn(e, rid, p) { const x = R[rid].r.x; yield* walk(e, V(x, DOOR_Z + 0.9)); yield* walk(e, V(x, DOOR_Z - 0.9)); yield* walk(e, p); }
  function* walkOutOf(e, rid) { const x = R[rid].r.x; yield* walk(e, V(x, DOOR_Z - 0.9)); yield* walk(e, V(x, DOOR_Z + 0.9)); }
  const inRoom = e => e.mesh.position.z < DOOR_Z - 0.3 ? ROOMS.find(r => Math.abs(e.mesh.position.x - r.x) < (r.id === 'grand' ? 6.5 : 2.5))?.id : null;
  function* leaveRoomIfIn(e) { const rid = inRoom(e); if (rid) yield* walkOutOf(e, rid); }
  // the snack stand sits behind its counter: staff and you walk round its left end
  const behind = p => p.z > 5.5 && p.x > 10.6 && p.x < 18.5;
  function* walkTo(e, p) {
    yield* leaveRoomIfIn(e);
    const a = behind(e.mesh.position), b = behind(p);
    if (a !== b) { yield* walk(e, V(10.3, a ? 6.8 : 4.0)); yield* walk(e, V(10.3, b ? 6.8 : 4.0)); }
    yield* walk(e, p);
  }
  function* work(e, dur, onTick) { let t = 0; yield () => { t += e.dt; onTick?.(t / dur); e.working = true; return t >= dur; }; e.working = false; }
  function* wait(e, dur) { let t = 0; yield () => (t += e.dt) >= dur; }

  // ---------- guests ----------
  let stats;
  const resetStats = () => { stats = { groups: 0, people: 0, tickets: 0, snacks: 0, snackN: 0, fines: 0, upset: 0, lostSnack: 0, sneaked: 0, caught: 0, unruly: 0, late: 0, shows: 0, reviews: [], fromHotel: 0, fromBus: 0, premiere: null }; };
  resetStats();
  const boxQ = [], podQ = [], snackQ = [];
  const KSUM = KINDS.reduce((a, x) => a + x.w, 0);
  function rollKind() { let r = Math.random() * KSUM; for (const x of KINDS) { if ((r -= x.w) < 0) return x; } return KINDS[0]; }
  function spawnGroup(from) {
    const kind = rollKind(), n = kind.n[0] + ((Math.random() * (kind.n[1] - kind.n[0] + 1)) | 0);
    const g = makeEnt(groupMesh(n, kind.id), V(from === 'hotel' ? -EDGE_X : EDGE_X, STREET_Z + (Math.random() - 0.5)), 2.8, { guest: true, kind: kind.id, n, likes: pick(kind.likes), patience: 0, mood: 0, from });
    g.unruly = Math.random() < 1 / 12;
    g.task = guestTask(g);
    stats.groups++;
    return g;
  }
  function* queueAt(g, q, spot, max, patience) {
    q.push(g);
    g.patience = patience * (q === snackQ && H.decor >= 1 ? 1.25 : 1);
    for (;;) {
      const i = q.indexOf(g);
      if (i < 0) return true;           // served: someone took us out of the line
      step(g.mesh, spot(Math.min(i, max)), g.speed * g.dt);
      g.patience -= g.dt;
      if (g.patience <= 0) { q.splice(q.indexOf(g), 1); return false; }
      yield () => true;
    }
  }
  function choose(g) { // the soonest show of the genre they want, else any big film, else nothing
    const booked = s => (s.state === 'board' && s.t < 9 ? s.later : s.next);
    const open = ROOMS.filter(r => isOpen(r.id) && showing(r) && !(r.id === 'grand' && premDay()) && booked(R[r.id]) + g.n <= cap(r))
      .filter(r => !game.closing?.() || (R[r.id].state === 'board' && R[r.id].t >= 9)); // closing: only shows already boarding
    const eta = r => { const s = R[r.id]; return s.state === 'board' ? s.t : s.state === 'play' ? s.t + 40 : s.state === 'exit' ? 30 : 25; };
    const want = open.filter(r => showing(r).genre === g.likes).sort((a, b) => eta(a) - eta(b));
    if (want.length) return { r: want[0], match: true };
    const any = open.filter(r => showing(r).hype >= 3).sort((a, b) => eta(a) - eta(b));
    return any.length ? { r: any[0], match: false } : null;
  }
  function price(r, g) {
    const f = showing(r);
    if (r.id === 'vip') return 30;
    let p = 10 + screens() + H.up[r.id].sound + 2 * Math.round(f.hype) + (r.id === 'imax' ? 6 : 0) + (r.id === 'grand' ? 4 : 0);
    if (r.id === 'kids' && f.genre === 'family') p *= 1.3;
    if (r.id === 'imax' && (f.genre === 'action' || f.genre === 'scifi')) p *= 1.4;
    if (f.hype <= 1.01) p *= 0.5; // an old film: matinee price
    return Math.round(p);
  }
  function* guestTask(g) {
    yield* walk(g, V(ENTRY.x + (g.from === 'hotel' ? -1 : 1), STREET_Z - 1));
    yield* walk(g, ENTRY);
    // the box office
    // online ticketing (with the Airport): 8 in 10 groups bought ahead and skip the box office
    const online = !!H.eres || (deal('online') && Math.random() < 0.8);
    if (online) { ticket(g); stats.online = (stats.online || 0) + 1; }
    const ok = online || (yield* queueAt(g, boxQ, BOXQ, 8, 40));
    if (ok && !g.room && game.closing?.()) { yield* walk(g, ENTRY); yield* walk(g, V(EDGE_X, STREET_Z)); removeEnt(g); return; } // closing: nothing left to show, no hard feelings
    if (!ok || !g.room) { yield* walkAway(g, ok ? 'Nothing they want to see' : 'Gave up at the box office'); return; }
    const rid = g.room.id;
    // snacks
    if (Math.random() < 0.6 && H.stock > 0 && rid !== 'vip' && crew.cashier.length && crew.cook.length) { // the snack bar opens once it has a cashier and a cook
      const got = yield* queueAt(g, snackQ, SNACKQ, 7, 22);
      if (got && g.order) {
        yield () => g.order.ready || tooLate(g);
        if (g.order.ready) { yield* walk(g, SHELF); pickUp(g); }
        else { stats.lostSnack++; g.mood -= 0.3; dropOrder(g.order); }
      } else if (!got) { stats.lostSnack++; g.mood -= 0.4; }
    }
    if (rid === 'vip' && isMenu('wine')) { const p = 14 + (H.decor >= 3 ? 2 : 0); S.cash += p; stats.snacks += p; stats.snackN++; H.stock = Math.max(0, H.stock - 1); }
    // ticket check at the podium
    const checked = H.eres || (yield* queueAt(g, podQ, PODQ, 8, 30)); // reserved online: the e-ticket scans at the door
    if (!checked) { yield* walkAway(g, 'Stuck at the ticket check'); return; }
    // wait by the door for this room's doors to open
    const s = R[rid];
    const spot = V(s.r.x + (Math.random() - 0.5) * (rid === 'grand' ? 6 : 2.6), DOOR_Z + 1.6 + Math.random() * 1.4);
    yield* walk(g, spot);
    g.patience = 70;
    let missed = false;
    yield () => {
      if (s.state === 'board' && g.forShow === s.showN + 1) return true;
      if (s.state === 'play' && g.forShow === s.showN && s.t > 3) return true; // late is fine: anyone with a ticket walks in and sits down
      if (g.forShow < s.showN || (g.forShow === s.showN && s.state !== 'play')) { // their show is over: the same ticket gets the next one
        if (!game.closing?.()) { g.forShow = s.showN + 1; s.next += g.n; g.patience = 70; }
      }
      if (game.closing?.() && s.state !== 'board' && s.state !== 'play') { g.refund = true; return true; } // closing: their show won't start
      g.patience -= g.dt;
      if (g.patience <= 0) { if (s.state === 'dirty') { missed = true; return true; } g.patience = 30; } // only a room nobody cleans sends them home
      return false;
    };
    if (g.refund) { const p = price(s.r, g) * g.n; S.cash -= p; stats.tickets -= p; if (g.forShow > s.showN) s.next = Math.max(0, s.next - g.n); yield* walk(g, ENTRY); yield* walk(g, V(EDGE_X, STREET_Z)); removeEnt(g); return; }
    if (missed) { if (g.forShow > s.showN) s.next = Math.max(0, s.next - g.n); yield* walkAway(g, s.state === 'dirty' ? 'The room was never cleaned' : 'Missed the show'); return; }
    // take a seat
    const slot = s.slots.find(p => !s.groups.some(o => o.slot === p)) || pick(s.slots);
    g.slot = slot; s.groups.push(g);
    yield* walkIn(g, rid, slot);
    g.mesh.rotation.y = Math.PI;
    g.seated = true;
    yield () => s.state === 'exit' || g.thrownOut;
    g.seated = false;
    s.groups.splice(s.groups.indexOf(g), 1);
    if (g.thrownOut) { stats.unruly++; yield* walkOutOf(g, rid); yield* walk(g, ENTRY); yield* walk(g, V(EDGE_X, STREET_Z)); removeEnt(g); return; }
    // review: waits, a dirty room, late starts, unruly neighbours, the film they wanted
    let review = 4.4 + g.mood + 0.12 * H.up[rid].sound + 0.06 * H.up[rid].seats + 0.08 * H.decor + (g.match ? 0.2 : -0.5) - (g.late ? 0.4 : 0) - Math.min(1.2, g.annoyed * 0.08);
    if (rid === 'vip') review += 0.3;
    stats.reviews.push(Math.max(1, Math.min(5, review)));
    H.total += g.n; stats.people += g.n;
    yield* walkOutOf(g, rid);
    yield* walk(g, ENTRY);
    yield* walk(g, V(g.from === 'hotel' ? -EDGE_X : EDGE_X, STREET_Z));
    removeEnt(g);
  }
  function* walkAway(g, why) {
    stats.upset++; stats.reviews.push(1.2); (stats.why ||= {})[why] = (stats.why[why] || 0) + 1;
    popup(g.mesh.position, why, 'bad');
    yield* walk(g, ENTRY);
    yield* walk(g, V(EDGE_X, STREET_Z));
    removeEnt(g);
  }
  const tooLate = g => { const s = R[g.room.id]; return g.forShow < s.showN || (g.forShow === s.showN && s.state === 'play' && s.t < 8); }; // late is fine; only skip the snack if the film is nearly over

  // the box office: sell to the front group, a shift until something else needs you
  let boxBy = null, boxProg = 0, podBy = null, podProg = 0, tillBy = null, tillProg = 0;
  function sell(w) {
    return (function* () {
      const g = boxQ[0];
      yield* work(w, w === player ? 1.5 : 1.1, p => { boxProg = p; });
      boxProg = 0;
      if (boxQ[0] !== g) return;
      boxQ.shift();
      ticket(g);
    })();
  }
  // pick the show and take the money: at the box office, or online (with the Airport)
  function ticket(g) {
    {
      const c = choose(g);
      if (!c) { g.room = null; return; }
      const s = R[c.r.id];
      // doors about to close: too late to make this show, so they take the one after
      const soon = s.state === 'board' && s.t < 9;
      g.room = c.r; g.match = c.match; g.forShow = s.showN + (soon ? 2 : 1);
      if (soon) s.later += g.n; else s.next += g.n;
      g.annoyed = 0;
      const p = price(c.r, g) * g.n;
      S.cash += p; stats.tickets += p;
      popup(g.mesh.position, `+${money(p)}`, 'good');
      game.refresh();
    }
  }
  function* shift(w, kind) {
    const lock = { box: () => boxBy, pod: () => podBy, till: () => tillBy }[kind];
    const set = { box: v => { boxBy = v; }, pod: v => { podBy = v; }, till: v => { tillBy = v; } }[kind];
    const at = { box: BOX, pod: V(POD.x - 0.9, POD.z - 0.2), till: TILL }[kind];
    const q = { box: boxQ, pod: podQ, till: snackQ }[kind];
    yield () => !lock() || lock() === w;
    set(w);
    yield* walkTo(w, at);
    w.mesh.rotation.y = kind === 'box' ? Math.PI / 2 : kind === 'pod' ? Math.PI / 2 : Math.PI;
    let idle = 0;
    for (;;) {
      if (q.length && q[0].mesh.position.distanceTo(kind === 'box' ? BOXQ(0) : kind === 'pod' ? PODQ(0) : SNACKQ(0)) < 0.5) {
        idle = 0;
        if (kind === 'box') yield* sell(w);
        else if (kind === 'pod') yield* check(w);
        else yield* takeOrder(w);
        continue;
      }
      if (w === player && player.todo.length) break;
      if (w.mgr && (mgrWork(kind) || idle > 4)) break;
      yield* wait(w, 0.25); idle += 0.25;
      if (w === player && idle > 20) break;
    }
    set(null);
  }
  function check(w) {
    return (function* () {
      const g = podQ[0];
      yield* work(w, w === player ? 0.6 : 0.45, p => { podProg = p; });
      podProg = 0;
      if (podQ[0] === g) podQ.shift();
    })();
  }
  // nobody at the podium: guests check themselves in, slowly
  let selfCheck = 0;

  // ---------- concessions ----------
  const orders = [];                // waiting to be made or picked up
  const isMenu = id => { const m = MENU.find(x => x.id === id); return !m.cost || (H.menu[id] && (!m.needs || isOpen(m.needs))); };
  function takeOrder(w) {
    return (function* () {
      const g = snackQ[0];
      yield* work(w, w === player ? 1.0 : 0.8, p => { tillProg = p; });
      tillProg = 0;
      if (snackQ[0] !== g) return;
      snackQ.shift();
      const habits = GENRES[showing(g.room)?.genre || 'comedy'].snacks.filter(isMenu);
      const opts = MENU.filter(m => isMenu(m.id) && m.id !== 'wine');
      const n = Math.min(H.stock, 1 + (g.n > 2 ? 1 : 0) + (H.decor >= 2 && Math.random() < 0.4 ? 1 : 0));
      if (n <= 0) { g.order = null; return; }
      const items = Array.from({ length: n }, () => { const id = habits.length && Math.random() < 0.7 ? pick(habits) : null; return id ? MENU.find(m => m.id === id) : pick(opts); });
      H.stock -= n;
      const o = { g, items: items.map(m => ({ m, done: !m.at || (H.popper && m.id === 'popcorn'), by: null })), ready: false }; // the popcorn maker has popcorn waiting
      o.ready = o.items.every(i => i.done);
      g.order = o; orders.push(o);
    })();
  }
  function pickUp(g) {
    const o = g.order; dropOrder(o);
    const p = o.items.reduce((a, i) => a + i.m.price + (H.decor >= 3 ? 2 : 0), 0);
    S.cash += p; stats.snacks += p; stats.snackN += o.items.length;
    popup(SHELF, `+${money(p)}`, 'good');
  }
  function dropOrder(o) { const i = orders.indexOf(o); if (i >= 0) orders.splice(i, 1); }
  const nextItem = mid => { for (const o of orders) for (const it of o.items) if (!it.done && !it.by && (!mid || it.m.at === mid)) return [o, it]; return null; };
  function* cook(w, mid) {
    const job = nextItem(mid); if (!job) return;
    const [o, it] = job, mc = machines[it.m.at];
    if (mc.by && mc.by !== w) return;
    it.by = w; mc.by = w;
    yield* walkTo(w, V(MACH[it.m.at].x, MACH[it.m.at].z - 0.8));
    w.mesh.rotation.y = 0;
    yield* work(w, it.m.t * (w === player ? 1.2 : 1) * (H.popper ? 0.5 : 1)); // with the popcorn maker, cooks only make the rest: twice as fast
    mc.by = null;
    yield* walkTo(w, V(SHELF.x, 6.0));
    it.done = true; it.by = null;
    if (o.items.every(i => i.done)) o.ready = true;
  }

  // stock: crates come to the loading door and someone carries them in
  let stockOrdered = 0;
  function orderStock() {
    const cost = stockCost();
    if (crateList.length || stockOrdered > 0) return 'A delivery is already on its way';
    if (S.cash < cost) return 'Not enough cash';
    S.cash -= cost; stockOrdered = 6;
    game.refresh(); renderPanel();
    return 'Snack delivery ordered';
  }
  const stockCost = () => Math.round(CRATES * CRATE * 4 * (deal('wh') ? 0.85 : 1) * (deal('farm') ? 0.9 : 1));
  function dropCrates() {
    if (!crew.stock.length) { H.stock = Math.min(STOCK_MAX, H.stock + CRATES * CRATE); return; } // no stock clerk: the driver brings it straight in
    for (let i = 0; i < CRATES; i++) {
      const c = new THREE.Group(); k.S.box(c, 0.7, 0.55, 0.6, 0xc08a4b, 0, 0, 0); k.S.box(c, 0.72, 0.06, 0.62, 0x8b5e34, 0, 0.3, 0, { edges: false });
      c.position.set(LOAD.x - 0.9 + i * 0.6, 0, LOAD.z); crates.add(c);
      const o = { g: c, by: null }; o.hit = addHit(0.9, 1, 0.9, 0, 0.4, 0, { type: 'crate', o }, c); crateList.push(o);
    }
  }
  function* toStock(w) { if (w.mesh.position.x < 18.6) { yield* walkTo(w, V(18.0, 3.6)); yield* walk(w, V(18.0, 8.0)); } yield* walk(w, V(19.8, 8.0)); }
  function* carry(w, o) {
    if (o.by) return; o.by = w;
    yield* toStock(w);
    yield* walk(w, V(o.g.position.x, o.g.position.z - 0.7));
    yield* work(w, 0.5);
    w.mesh.add(o.g); o.g.position.set(0, 1.2, 0.45); dropHit(o.hit);
    yield* walk(w, V(20.4, 8.4)); yield* walk(w, STOCKROOM);
    yield* work(w, 0.5);
    w.mesh.remove(o.g);
    crateList.splice(crateList.indexOf(o), 1);
    H.stock = Math.min(STOCK_MAX, H.stock + CRATE);
  }

  // ---------- trouble: unruly fans and people sneaking in ----------
  const sneaks = [];
  function spawnSneak() {
    const targets = ROOMS.filter(r => isOpen(r.id) && R[r.id].state === 'play');
    if (!targets.length) return;
    const r = pick(targets);
    const e = makeEnt(person(0x111827, { hat: 0x374151, pants: 0x111827, s: 0.85 }), V(28, STREET_Z), 1.7, { name: 'Sneaker', caught: false, by: null, rid: r.id });
    e.tag = label('<div class="sn">&#9888; Sneaking in</div>', 'sb'); e.tag.position.set(0, 2.4, 0); e.mesh.add(e.tag);
    e.hit = addHit(1.2, 2.2, 1.2, 0, 1.1, 0, { type: 'sneak', e }, e.mesh);
    function* sw(p) { yield () => e.caught || step(e.mesh, p, e.speed * e.dt); }
    e.task = (function* () {
      for (const p of [V(23.4, STREET_Z - 1.6), V(23.4, -1.2), V(21.6, -1.2), V(r.x, -1.2)]) { if (!e.caught) yield* sw(p); }
      if (!e.caught) { yield* walkIn(e, r.id, V(r.x, -6)); stats.sneaked++; e.tag.visible = false; yield* wait(e, SHOW); yield* walkOutOf(e, r.id); }
      else {
        popup(e.mesh.position, `Caught: ticket + ${money(FINE)} fine`, 'good');
        const p = 14 + FINE; S.cash += p; stats.fines += p; stats.caught++; game.refresh();
      }
      yield* walk(e, ENTRY); yield* walk(e, V(EDGE_X, STREET_Z));
      sneaks.splice(sneaks.indexOf(e), 1); removeEnt(e);
    })();
    sneaks.push(e);
  }
  function* stopSneak(w, e) {
    if (e.by || e.caught) return; e.by = w;
    for (let i = 0; i < 40 && !e.caught; i++) {
      yield* leaveRoomIfIn(w);
      yield () => { const p = e.mesh.position; step(w.mesh, V(p.x - 0.7, p.z), w.speed * w.dt); return w.mesh.position.distanceTo(p) < 1.0 || e.task == null; };
      if (w.mesh.position.distanceTo(e.mesh.position) < 1.1 && e.mesh.position.z > DOOR_Z) { yield* work(w, 0.6); e.caught = true; e.tag.visible = false; dropHit(e.hit); e.hit = null; }
      else break;
    }
    e.by = null;
  }
  const unrulyNow = () => ROOMS.flatMap(r => R[r.id].groups.filter(g => g.unruly && g.seated && !g.thrownOut && !g.outBy));
  function* walkOutFan(w, g) {
    if (g.outBy || g.thrownOut || !g.seated) return; g.outBy = w;
    const rid = g.room.id;
    yield* walkTo(w, V(R[rid].r.x, DOOR_Z + 1.2));
    yield* walkIn(w, rid, V(g.mesh.position.x + 0.7, g.mesh.position.z + 0.4));
    yield* work(w, 1.0);
    if (g.seated) { g.thrownOut = true; popup(g.mesh.position, 'Walked out', 'good'); }
    g.outBy = null;
    yield* walkOutOf(w, rid);
  }

  // ---------- shows ----------
  let projBy = null;
  const cleanTime = rid => (rid === 'grand' ? 5 : 3) * (H.up[rid].clean ? 0.6 : 1);
  function* clean(w, rid) {
    const s = R[rid]; if (s.cleanBy || s.state !== 'dirty') return;
    s.cleanBy = w;
    yield* walkTo(w, V(s.r.x, DOOR_Z + 1.0));
    yield* walkIn(w, rid, V(s.r.x + (Math.random() - 0.5), -9));
    yield* work(w, cleanTime(rid) * (w === player ? 1.2 : 1), p => { s.cleanP = p; });
    s.cleanP = 0; s.cleanBy = null;
    if (s.state === 'dirty') { s.state = 'ready'; s.mess.visible = false; }
    yield* walkOutOf(w, rid);
  }
  const lateStart = s => !crew.proj.length && !s.forced;
  function* startShows(w) { // up to the booth: start every show that is waiting on a projectionist
    if (projBy) return; projBy = w;
    yield* walkTo(w, V(BOOTH.x + 1.8, BOOTH.z));
    yield* work(w, 0.8);
    for (const r of ROOMS) { const s = R[r.id]; if (s.state === 'board' && s.t <= 0) s.forced = true; }
    projBy = null;
  }
  function tickRoom(s, dt) {
    const r = s.r;
    if (!isOpen(r.id)) return;
    if (r.id === 'grand' && prem) return;
    if (s.state === 'ready') {
      if (showing(r) && daytime() && !game.closing?.() && !(r.id === 'grand' && premDay())) { s.state = 'board'; s.t = BOARD; s.late = 0; s.forced = false; s.filmNow = showing(r); }
    } else if (s.state === 'board') {
      s.t -= dt;
      if (s.t <= 0) {
        if (lateStart(s) && s.late < 10) { s.late += dt; return; }
        s.state = 'play'; s.t = SHOW; s.showN++; stats.shows++;
        s.inShow = s.next; s.next = s.later; s.later = 0;
        if (s.late >= 10) { stats.late++; for (const g of s.groups) g.late = true; }
      }
    } else if (s.state === 'play') {
      s.t -= dt;
      const bad = s.groups.filter(g => g.unruly && g.seated && !g.thrownOut);
      if (bad.length) for (const g of s.groups) if (!g.unruly) g.annoyed += dt;
      if (s.t <= 0) { s.state = 'exit'; s.t = EXIT_T; }
    } else if (s.state === 'exit') {
      s.t -= dt;
      if (s.t <= 0) { s.state = 'dirty'; s.mess.visible = true; s.inShow = 0; }
    }
  }
  for (const r of ROOMS) { const s = R[r.id]; s.showN = 0; s.later = 0; s.state = 'ready'; s.mess.visible = false; }

  // ---------- premieres ----------
  let prem = null;              // tonight's event while it runs
  const premDay = () => !!prem || (!!H.prem && H.prem.day <= S.day);
  const premFans = [], premStars = [];
  function canBook() {
    if (!isOpen('grand')) return 'Open the Grand Hall first';
    if (H.prem) return 'A premiere is already booked';
    if (S.day + 1 - H.lastPrem < PREM_EVERY) return `Premieres run every ${PREM_EVERY} days`;
    return '';
  }
  function book(fid, tier, cater) {
    const f = film(fid), why = canBook();
    if (why) return why;
    if (!f || f.hype < 4 || f.premiered) return 'Pick a 4 or 5 star film that has not premiered';
    const cost = rights(f) + STARS_TIER[tier] + (cater ? CATER : 0);
    if (S.cash < cost) return 'Not enough cash';
    S.cash -= cost; f.premiered = true;
    H.prem = { film: fid, day: S.day + 1, tier, cater: !!cater };
    game.refresh(); game.save(); renderPanel();
    return `Premiere booked for tomorrow: ${f.name}`;
  }
  const rights = f => [0, 500, 900, 1600, 2600, 4000][Math.round(f.hype)] * 2;
  // every 4 or 5 star film you license queues its own premiere: booked as soon as the Grand Hall is free
  // (one star on the carpet, no catering), paid when it's booked
  // once the Grand Hall is open, a brand-new 5 star film premieres there every 3 days, like the Stadium's games (free)
  function autoPremiere() {
    if (!isOpen('grand') || prem || canBook()) return;
    const f = { ...freshFilm(), hype: 5, premiere: true, premiered: true };
    H.films = H.films.filter(x => !x.premiere || Object.values(H.show).includes(x.id)); // the last premiere film leaves the Grand Hall
    H.films.push(f);
    H.prem = { film: f.id, day: S.day + 1, tier: 1, cater: false, auto: true };
    toast(`Premiere booked for tomorrow: ${f.name}`); game.flash?.(`Theater premiere booked for tomorrow: ${f.name}`);
    game.refresh(); game.save(); renderPanel();
  }
  // a premiere booked in an older version can point at a film that has since been dropped: give it a fresh 5 star film
  function premFilm() {
    let f = H.prem && film(H.prem.film);
    if (H.prem && !f) { f = { ...freshFilm(), hype: 5, premiere: true, premiered: true }; H.films.push(f); H.prem.film = f.id; }
    return f;
  }
  premFilm();
  function startPremiere() {
    const f = premFilm();
    prem = { ...H.prem, f, stage: 'gather', t: 18, score: 5, starsLeft: Math.max(1, H.prem.tier), wait: [], pushT: 6, pushed: 0, guests: 0 };
    toast(`Premiere night: ${f.name}! Fans are gathering at the red carpet`);
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? -17.6 : -13.4;
      const e = makeEnt(person(pick(SHIRTS)), V(side + (Math.random() - 0.5) * 0.6, 26), 3, { fan: true });
      e.task = (function* () { yield* walk(e, V(side, 10.0 + (i >> 1) * 0.8)); e.mesh.rotation.y = side < -15.5 ? Math.PI / 2 : -Math.PI / 2; for (;;) { yield* wait(e, 0.4 + Math.random()); e.mesh.userData.body.position.y = Math.random() < 0.5 ? 0.15 : 0; } })();
      premFans.push(e);
    }
  }
  function spawnStar() {
    const limo = new THREE.Group();
    k.S.box(limo, 5, 0.7, 1.5, 0x111827, 0, 0.25, 0); k.S.box(limo, 3.4, 0.55, 1.35, 0x1f2937, -0.3, 0.95, 0);
    limo.position.set(-34, 0, 13.4); scene.add(limo);
    const e = makeEnt(person(pick([0xf4f4f5, 0x111827, 0xb91c1c]), { vest: 0xfbbf24 }), V(-34, 12.4), 2.4, { star: true, waitT: 0, escort: null, limo });
    e.mesh.visible = false;
    e.tag = label('', 'sb'); e.tag.position.set(0, 2.8, 0); e.mesh.add(e.tag);
    e.task = (function* () {
      yield () => { limo.position.x = Math.min(-15.5, limo.position.x + 9 * e.dt); return limo.position.x >= -15.5; };
      e.mesh.visible = true; e.mesh.position.copy(CARPET0);
      e.hit = addHit(1.2, 2.2, 1.2, 0, 1.1, 0, { type: 'star', e }, e.mesh);
      e.tag.element.innerHTML = '<div class="sn">&#9733; Escort me in</div>';
      yield () => { e.waitT += e.dt; if (e.waitT > 30 && !e.escort) { e.walking = true; e.self = true; } return !!e.walking; };
      e.tag.element.innerHTML = '';
      if (e.self) {
        if (e.hit) { dropHit(e.hit); e.hit = null; }
        if (prem) prem.score -= 1;
        yield* walk(e, V(-15.5, -1.8)); yield* walkIn(e, 'grand', V(-15.5, -8)); e.inside = true;
      }
      yield () => e.inside;
      e.mesh.visible = false;
      yield () => { limo.position.x += 9 * e.dt; return limo.position.x > 34; };
      scene.remove(limo); removeEnt(e);
    })();
    // the star has their own entity loop; the limo leaves with it
    premStars.push(e);
    return e;
  }
  function* escort(w, e) {
    if (e.escort || e.inside) return; e.escort = w;
    yield* walkTo(w, V(CARPET0.x + 0.8, CARPET0.z));
    if (!e.hit) { e.escort = null; return; }
    yield* work(w, 0.5);
    if (e.waitT > 15) { prem.score -= 0.6; popup(e.mesh.position, 'Kept waiting', 'bad'); } else popup(e.mesh.position, 'Photos!', 'good');
    e.walking = true; dropHit(e.hit); e.hit = null;
    for (const tz of [9.6, 4, -1.8]) yield () => { step(e.mesh, V(-15.5, tz), 2.4 * w.dt); return step(w.mesh, V(-14.7, tz), 2.4 * w.dt); };
    yield* walkIn(e, 'grand', V(-15.5, -8)); e.inside = true;
  }
  let pushFan = null;
  function* calmFan(w) {
    const e = pushFan; if (!e || e.calmBy) return; e.calmBy = w;
    yield* walkTo(w, V(e.mesh.position.x + 0.8, e.mesh.position.z));
    yield* work(w, 0.6);
    if (pushFan === e) { e.mesh.position.x = e.home.x; e.mesh.position.z = e.home.z; e.tag.visible = false; pushFan = null; }
    e.calmBy = null;
  }
  function tickPremiere(dt) {
    const p = prem;
    if (!p) return;
    const pg = R.grand;
    if (p.stage === 'gather') {
      p.t -= dt;
      if (p.t <= 0) { p.stage = 'arrive'; p.t = 0; p.spawned = 0; }
    } else if (p.stage === 'arrive') {
      p.t -= dt;
      if (p.spawned < p.starsLeft && p.t <= 0) { spawnStar(); p.spawned++; p.t = 7; }
      for (const e of premStars) if (e.mesh.visible && !e.walking && e.waitT > 15 && !e.toldLate) { e.toldLate = true; toast('A star is waiting on the carpet: an event coordinator would escort them in'); }
      // fans push past the rope line now and then
      p.pushT -= dt;
      if (p.pushT <= 0 && !pushFan) {
        p.pushT = 6 + Math.random() * 6;
        const e = pick(premFans.filter(f => f.mesh.visible));
        if (e) { pushFan = e; e.charged = false; e.home = e.mesh.position.clone(); e.mesh.position.x = -15.5 + (Math.random() - 0.5); e.pushT = 0; e.tag ||= label('<div class="sn">&#9888; On the carpet</div>', 'sb'); e.tag.position.set(0, 2.6, 0); e.mesh.add(e.tag); e.tag.visible = true; e.hit = e.hit || addHit(1.2, 2.2, 1.2, 0, 1.1, 0, { type: 'fan' }, e.mesh); }
      }
      if (pushFan) {
        pushFan.pushT += dt;
        if (pushFan.pushT > 4 && !pushFan.charged) { pushFan.charged = true; p.score -= 0.3; p.pushed++; }
        if (pushFan.pushT > 12 && !pushFan.calmBy) { pushFan.mesh.position.copy(pushFan.home); pushFan.tag.visible = false; pushFan = null; }
      }
      if (p.spawned >= p.starsLeft && premStars.every(e => e.inside)) {
        p.stage = 'show'; p.t = SHOW * 1.4;
        const hall = cap(ROOMS.find(r => r.id === 'grand'));
        p.guests = Math.min(hall, Math.round((70 + 40 * p.tier + 12 * p.score) * (H.prep.lights ? 1.15 : 1) * (H.prep.carpet ? 1.1 : 1) * (0.7 + 0.1 * H.stars)));
        const tix = p.guests * (p.tier ? 60 : 25);
        S.cash += tix; stats.tickets += tix; H.total += p.guests; stats.people += p.guests;
        popup(V(-15.5, 0, -3), `Sold out: +${money(tix)}`, 'good');
        pg.mess.visible = false; pg.state = 'play';
        if (pushFan) { pushFan.tag.visible = false; pushFan = null; }
        for (const f of premFans) { f.task = (function* () { yield* walk(f, V(f.mesh.position.x, 26)); removeEnt(f); })(); }
        premFans.length = 0;
        game.refresh();
      }
    } else if (p.stage === 'show') {
      p.t -= dt;
      if (pg.groups.length) pg.groups.length = 0;
      if (p.t <= 0) { pg.state = 'dirty'; pg.mess.visible = true; p.stage = p.cater ? 'party' : 'end'; p.t = 18; if (p.cater) toast('Afterparty in the lobby!'); }
    } else if (p.stage === 'party') {
      p.t -= dt;
      if (p.t <= 0) { const m = p.guests * 15; S.cash += m; stats.snacks += m; popup(V(-9.5, 0, 6.5), `Afterparty: +${money(m)}`, 'good'); p.stage = 'end'; game.refresh(); }
    }
    if (p.stage === 'end') {
      p.score = Math.max(1, Math.min(5, p.score));
      const weight = H.prep.press ? 6 : 3;
      for (let i = 0; i < weight; i++) stats.reviews.push(p.score);
      S.rep = Math.min(5, S.rep + 0.02 * p.score * (H.prep.press ? 1.5 : 1));
      stats.premiere = { film: p.f.name, score: p.score, guests: p.guests };
      toast(`Premiere over: event score ${p.score.toFixed(1)} stars`);
      H.lastPrem = S.day; H.prem = null;
      premStars.length = 0;
      prem = null;
      game.save();
    }
  }

  // ---------- you ----------
  // the theater manager (once hired) fills whichever gap is open; until then they stay out of sight
  const player = makeEnt(person(0x4c1d95, { vest: 0x1e1b4b, hat: 0x4c1d95 }), V(0, 6), 4.6, { name: 'Manager', mgr: true });
  const youTag = label('Manager', 'ytag mgr'); youTag.position.set(0, 2.8, 0); player.mesh.add(youTag);
  const trainYou = () => { player.pace = 1.2; player.mesh.visible = !!H.staff.manager; };
  trainYou();
  function autoJob() {
    const d = ROOMS.find(r => isOpen(r.id) && R[r.id].state === 'dirty' && !R[r.id].cleanBy);
    if (d && !crew.janitor.length) return { label: `Cleaning ${d.name}`, run: () => clean(player, d.id) };
    if (boxQ.length && !boxBy) return { label: 'Selling tickets', run: () => shift(player, 'box') };
    if (podQ.length && !podBy) return { label: 'Checking tickets', run: () => shift(player, 'pod') };
    if (snackQ.length && !tillBy) return { label: 'Taking snack orders', run: () => shift(player, 'till') };
    const o = !crew.stock.length && crateList.find(c => !c.by); if (o) return { label: 'Carrying snack stock', run: () => carry(player, o) };
    const st = !crew.coord.length && premStars.find(x => x.hit && !x.escort); if (st) return { label: 'Escorting a star', run: () => escort(player, st) };
    return null;
  }
  player.task = (function* () {
    for (;;) {
      let job = null;
      yield () => !!(H.staff.manager && (job = autoJob()));
      player.doing = job.label;
      yield* job.run();
      player.doing = '';
      renderPanel();
    }
  })();
  function addJob(lbl, run) {
    if (player.todo.length >= 5) { toast('Your to-do list is full'); return false; }
    if (player.todo.some(j => j.label === lbl) || player.doing === lbl) { toast('Already on your list'); return false; }
    player.todo.push({ label: lbl, run }); renderPanel(); return true;
  }

  // ---------- staff ----------
  const crew = {}; for (const s of STAFF) crew[s.id] = [];
  const posted = (id, pos, rot, col, opts) => { const e = makeEnt(person(col, opts), pos, 3.8, { name: id }); e.mesh.rotation.y = rot; return e; };
  function spawnStaff(id) {
    let e;
    if (id === 'clerk') { e = posted(id, V(BOX.x - 1, BOX.z), Math.PI / 2, 0xb91c1c, { hat: 0xb91c1c }); e.task = (function* () { for (;;) yield* shift(e, 'box'); })(); }
    if (id === 'usher' && !crew.usher.length) { e = posted(id, V(POD.x - 0.9, POD.z - 0.2), Math.PI / 2, 0x7f1d1d, { vest: 0xfbbf24 }); e.task = (function* () { for (;;) yield* shift(e, 'pod'); })(); }
    else if (id === 'usher') { // the second usher works the line: checks the next ticket while the podium usher checks the first
      e = posted(id, V(PODQ(1).x, PODQ(1).z - 1.0), 0, 0x7f1d1d, { vest: 0xfbbf24 });
      e.task = (function* () {
        for (;;) {
          const i = podBy ? 1 : 0, g = podQ[i];
          if (g && g.mesh.position.distanceTo(PODQ(i)) < 0.6) { yield* work(e, 0.45, () => {}); const j = podQ.indexOf(g); if (j > 0 || (j === 0 && !podBy)) podQ.splice(j, 1); continue; }
          yield* wait(e, 0.25);
        }
      })();
    }
    if (id === 'cashier') { e = posted(id, TILL, Math.PI, 0xef4444, { hat: 0xfef3c7 }); e.task = (function* () { for (;;) yield* shift(e, 'till'); })(); }
    if (id === 'janitor') {
      e = posted(id, V(-8.4 + crew.janitor.length, -1.2), 0, 0x15803d, { pants: 0x15803d, hat: 0x15803d }); e.home = e.mesh.position.clone();
      e.task = (function* () { for (;;) { const s = ROOMS.map(r => R[r.id]).find(x => isOpen(x.r.id) && x.state === 'dirty' && !x.cleanBy && !(x.r.id === 'grand' && prem)); if (s) { yield* clean(e, s.r.id); continue; } yield* walkTo(e, e.home); yield* wait(e, 0.5); } })();
    }
    if (id === 'cook') {
      const mids = ['popcorn', 'soda', 'warmer', 'grill'], mine = mids[crew.cook.length % 4];
      e = posted(id, V(MACH[mine].x, 6.8), 0, 0xf4f4f5, { hat: 0xf4f4f5, pants: 0x374151 }); e.home = e.mesh.position.clone();
      e.task = (function* () { for (;;) { const j = nextItem(null); if (j && !machines[j[1].m.at].by) { yield* cook(e, j[1].m.at); continue; } yield* walkTo(e, e.home); yield* wait(e, 0.3); } })();
    }
    if (id === 'stock') {
      e = posted(id, V(20.4, 6.8), 0, 0x92400e, { hat: 0x92400e }); e.home = e.mesh.position.clone();
      e.task = (function* () { for (;;) { const o = crateList.find(c => !c.by); if (o) { yield* carry(e, o); continue; } yield* walkTo(e, e.home); yield* wait(e, 0.5); } })();
    }
    if (id === 'security') {
      e = posted(id, V(6 + crew.security.length * 6, -1.4), 0, 0x111827, { pants: 0x111827, hat: 0x111827 }); e.home = e.mesh.position.clone();
      e.task = (function* () {
        for (;;) {
          const sn = sneaks.find(x => !x.by && !x.caught && x.mesh.position.x < 22.2);
          if (sn) { yield* stopSneak(e, sn); continue; }
          const g = unrulyNow()[0]; if (g) { yield* walkOutFan(e, g); continue; }
          if (pushFan && !pushFan.calmBy) { yield* calmFan(e); continue; }
          yield* walkTo(e, prem && crew.security.indexOf(e) === 0 ? V(-13.2, 9.0) : e.home); yield* wait(e, 0.4);
        }
      })();
    }
    if (id === 'proj') { e = posted(id, V(BOOTH.x + 1.6, BOOTH.z + 0.6), Math.PI / 2, 0x312e81, { hat: 0x312e81 }); }
    if (id === 'coord') {
      e = posted(id, V(-13, 7), Math.PI, 0x111827, { vest: 0xf4f4f5 }); e.home = e.mesh.position.clone();
      e.task = (function* () { for (;;) { const st = premStars.find(x => x.hit && !x.escort); if (st) { yield* escort(e, st); continue; } yield* walkTo(e, e.home); yield* wait(e, 0.4); } })();
    }
    if (id === 'manager') { trainYou(); return; } // the manager figure is already in the lobby, out of sight until hired
    crew[id].push(e);
  }
  // the manager restocks, swaps out old films, and fills whatever gap is open
  function mgrWork(kind) {
    return (!boxBy && kind !== 'box' && boxQ.length > 2) || (!podBy && !crew.usher.length && kind !== 'pod' && podQ.length > 2)
      || ROOMS.some(r => isOpen(r.id) && R[r.id].state === 'dirty' && !R[r.id].cleanBy && !crew.janitor.length);
  }
  // saves from before the opening-crew rule: a venue that was already running gets its missing crew for free, once
  if (!H.crewGift) { if (STAFF.some(s => H.staff[s.id] > 0) || (H.total || 0) > 0) for (const id of ['clerk', 'usher', 'janitor']) if (!H.staff[id]) H.staff[id] = 1; H.crewGift = 1; }
  for (const s of STAFF) for (let n = 0; n < H.staff[s.id]; n++) spawnStaff(s.id);
  // the opening crew: hired before anything else, and no guests come until all three are on
  const CREW = { clerk: 'a box office clerk', usher: 'an usher', janitor: 'a janitor' };
  const crewReady = () => Object.keys(CREW).every(id => H.staff[id] > 0);
  const crewLeft = () => Object.keys(CREW).filter(id => !H.staff[id]).map(id => CREW[id]).join(', ');
  function lockReason(s) {
    if (!crewReady() && !(s.id in CREW && !H.staff[s.id])) return 'Hire the opening crew first';
    if (s.needs === 'grand' && !isOpen('grand')) return 'Needs the Grand Hall';
    if (s.needs === 'all' && MGR_NEEDS.some(id => !H.staff[id])) return 'Hire the core team first';
    return '';
  }
  function hire(id) {
    const s = STAFF.find(x => x.id === id), price = s?.cost[H.staff[id]];
    if (price == null) return 'Fully staffed';
    if (lockReason(s)) return lockReason(s);
    if (S.cash < price) return 'Not enough cash';
    S.cash -= price; H.staff[id]++; spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return '';
  }
  function roomLock(r) {
    if (r.needs === 'grand') return screens() < 3 ? 'Needs 3 screens' : H.stars < 3.5 ? 'Needs a 3.5★ theater rating' : '';
    if (r.needs === 'imax') return isOpen('imax') ? '' : 'Needs the IMAX';
    if (typeof r.needs === 'number' && screens() < r.needs) return `Needs ${r.needs} screens`;
    return '';
  }
  function unlockRoom(id) {
    const r = ROOMS.find(x => x.id === id);
    if (!r || isOpen(id)) return 'Already open';
    if (roomLock(r)) return roomLock(r);
    if (S.cash < r.cost) return 'Not enough cash';
    S.cash -= r.cost; H.rooms[id] = 1; R[id].state = 'ready';
    // put the best film that is not already on a screen into the new room
    fillScreens(); if (id === 'grand') autoPremiere();
    showRooms(); newRelease = 60;
    toast(`${r.name} is open! ${id === 'grand' ? `A premiere happens here every ${PREM_EVERY} days.` : `Now showing: ${showing(r)?.name || 'a new film'}`}`);
    game.refresh(); game.save(); renderPanel();
    return '';
  }
  function showRooms() {
    for (const r of ROOMS) { const s = R[r.id], o = isOpen(r.id); s.lock.visible = !o; s.roof.visible = o; s.scr.material.emissive?.setHex(o && s.state === 'play' ? 0x444444 : 0x111111); }
    carpet.visible = !!H.prep.carpet; lights.visible = !!H.prep.lights; press.visible = !!H.prep.press;
  }
  showRooms();

  // ---------- input ----------
  let active = false;
  const daytime = () => game.dayRunning?.() ?? true;
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    // the staff do the work: clicks pick a screen or say who handles it
    const who = (id, job) => crew[id].length ? `Your ${STAFF.find(x => x.id === id).name.toLowerCase()} ${job}` : `Hire a ${STAFF.find(x => x.id === id).name.toLowerCase()}: they ${job}`;
    if (a.type === 'box') toast(who('clerk', 'sells tickets here'));
    else if (a.type === 'podium') toast(who('usher', 'check tickets here'));
    else if (a.type === 'till') toast(who('cashier', 'take snack orders here'));
    else if (a.type === 'machine') toast(who('cook', 'make the snacks'));
    else if (a.type === 'room') { const s = R[a.id]; selectRoom(a.id); toast(isOpen(a.id) ? `${s.r.name}: ${roomStatus(s)}` : `${s.r.name}: unlock it in the panel`); }
    else if (a.type === 'booth') toast(crew.proj.length ? 'Your projectionist starts every show on time' : 'Without a projectionist, shows start 10 seconds late');
    else if (a.type === 'crate') toast(crew.stock.length ? 'Your stock clerk carries the crates in' : 'The driver carries the crates in');
    else if (a.type === 'sneak' || a.type === 'fan') toast(who('security', 'deal with trouble'));
    else if (a.type === 'star') toast(who('coord', 'escort stars down the carpet'));
  }
  const ringGeo = new THREE.RingGeometry(1.0, 1.2, 32); ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) {
    const a = hit?.userData.act; ring.visible = !!a && a.type !== 'room';
    if (!ring.visible) return;
    const p = new THREE.Vector3(); hit.getWorldPosition(p); ring.position.set(p.x, 0.05, p.z);
  }
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null) return; if (!active) return; const o = label(text, `pop ${cls}`); o.position.set(pos.x, 3.0, pos.z); scene.add(o); pops.push({ o, t: 1.4 }); }
  const toastEl = document.getElementById('thtoast');
  let toastT = 0;
  function toast(msg) { if (!active) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.6; }
  function setTag(tag, html) { tag.visible = !!html; if (tag.element.dataset.h !== html) { tag.element.innerHTML = html; tag.element.dataset.h = html; } }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  const eresRow = () => `<div class="rsub" style="margin-top:10px"><b>Online reservations</b></div><div class="srow"><div class="grow"><b>Online reservations</b><div class="sub">Every guest books a seat online: nobody queues at the box office or the ticket check, they walk straight to their screen</div></div>${H.eres ? '<span class="hired">Done</span>' : !ROOMS.every(r => isOpen(r.id)) ? '<span class="lockd">Open every screen first</span>' : btn('data-eres="1"', ERES_PRICE)}</div>`;
  const btn = (attr, p, text = money(p)) => `<button class="hire" ${attr} ${S.cash < p ? 'disabled' : ''}>${text}</button>`;
  let sel = 's1';
  function selectRoom(id) { sel = id; renderPanel(); }
  function roomStatus(s) {
    if (!isOpen(s.r.id)) return 'Locked';
    if (s.r.id === 'grand' && prem) return 'Premiere night';
    if (!showing(s.r)) return 'No film';
    if (s.state === 'dirty') return s.cleanBy ? 'Being cleaned' : 'Needs cleaning';
    if (s.state === 'ready') return 'Ready';
    if (s.state === 'board') return s.t > 0 ? `Doors open: starts in ${Math.ceil(s.t)}s` : 'Waiting for the projectionist';
    if (s.state === 'play') return `Playing: ${Math.ceil(s.t)}s left`;
    return 'Emptying';
  }
  const stars = n => `${'&#9733;'.repeat(Math.round(n))}${'&#9734;'.repeat(5 - Math.round(n))}`;
  const filmTag = f => f ? `<span class="thg" style="background:${GENRES[f.genre].col}">${GENRES[f.genre].name}</span> ${f.name} <span class="cnt">${stars(f.hype)}</span>` : '<i>No film</i>';
  let filmsOpen = false; // the films-for-sale list stays folded away unless you open it
  function renderPanel() {
    if (!active) return;
    refreshMarket();
    // rooms: a chip per room, then the selected room's film, status and upgrades
    $('throoms').innerHTML = `<select id="throomsel" class="thsel">${ROOMS.map(r => `<option value="${r.id}" ${sel === r.id ? 'selected' : ''}>${r.name}${isOpen(r.id) ? ` · ${roomStatus(R[r.id])}` : ' · locked'}</option>`).join('')}</select>${roomCard()}${eresRow()}`;
    $('throomsel').onchange = e => selectRoom(e.target.value);
    $('throoms').querySelector('[data-eres]')?.addEventListener('click', () => {
      if (H.eres || S.cash < ERES_PRICE || !ROOMS.every(r => isOpen(r.id))) return;
      S.cash -= ERES_PRICE; H.eres = 1; toast('Online reservations are live: guests skip the box office and the usher'); game.refresh(); game.save(); renderPanel();
    });
    $('throoms').querySelectorAll('[data-unlock]').forEach(b => b.onclick = () => { const m = unlockRoom(b.dataset.unlock); if (m) toast(m); });
    $('throoms').querySelectorAll('[data-rup]').forEach(b => b.onclick = () => {
      const u = ROOM_UPS.find(x => x.id === b.dataset.rup), lv = H.up[sel][u.id], p = u.price[lv];
      if (p == null || S.cash < p) return;
      S.cash -= p; H.up[sel][u.id]++; game.refresh(); game.save(); renderPanel();
    });
    const fs = $('thfilm'); if (fs) fs.onchange = () => { H.show[sel] = +fs.value || null; game.save(); renderPanel(); };
    // the film market
    { const next = RUN_DAYS - (H.filmDays || 0);
      $('thmarket').innerHTML = `<div class="rsub">Films are assigned automatically: every screen gets a new film every ${RUN_DAYS} days (next change ${next <= 1 ? 'tomorrow' : `in ${next} days`}). The Kids Room always shows a family film.</div>` +
        ROOMS.filter(r => isOpen(r.id)).map(r => `<div class="srow"><div class="grow"><b>${r.name}</b><div class="sub">${filmTag(showing(r))}</div></div></div>`).join(''); }
    // concessions
    $('thsnacks').innerHTML = `<div class="srow"><div class="grow"><b>Snack stock</b> <span class="cnt">${H.stock} / ${STOCK_MAX}</span><div class="sub">${CRATES} crates of ${CRATE}. Each snack uses 1. ${crateList.length ? `${crateList.length} crates waiting at the loading door` : stockOrdered > 0 ? 'Delivery on its way' : ''}</div></div>${btn('id="thorder"', stockCost(), `Order ${money(stockCost())}`)}</div>` + popperRow() +
      MENU.map(m => { const lk = m.needs && !isOpen(m.needs); return `<div class="srow"><div class="grow"><b>${m.name}</b> <span class="cnt">${money(m.price)}</span><div class="sub">${m.at ? `Made at the ${m.at === 'popcorn' ? 'popcorn machine' : m.at === 'soda' ? 'soda fountain' : m.at}` : m.id === 'wine' ? 'Served at the seats in the VIP Lounge' : 'Handed over at the till'}</div></div>${!m.cost || H.menu[m.id] ? '<span class="hired">On the menu</span>' : lk ? `<span class="lockd">Needs the ${ROOMS.find(r => r.id === m.needs).name}</span>` : btn(`data-menu="${m.id}"`, m.cost)}</div>`; }).join('') +
      DECOR.map((d, i) => `<div class="srow"><div class="grow"><b>${d.name}</b><div class="sub">${d.sub}</div></div>${H.decor > i ? '<span class="hired">Done</span>' : H.decor === i ? btn(`data-decor="${i}"`, d.price) : '<span class="lockd">Earlier first</span>'}</div>`).join('')
      + `<div class="rsub" style="margin-top:8px"><b>Partner deals</b></div>` + dealRows(game, H.deals, TH_DEALS, S.cash);
    $('thorder').onclick = () => toast(orderStock());
    $('thsnacks').querySelectorAll('[data-deal]').forEach(b => b.onclick = () => { const m = buyDeal(game, S, H.deals, TH_DEALS, b.dataset.deal); if (m) { toast(m); renderPanel(); } });
    $('thsnacks').querySelectorAll('[data-menu]').forEach(b => b.onclick = () => { const m = MENU.find(x => x.id === b.dataset.menu); if (S.cash < m.cost) return; S.cash -= m.cost; H.menu[m.id] = 1; game.refresh(); game.save(); renderPanel(); });
    $('thsnacks').querySelectorAll('[data-popper]').forEach(b => b.onclick = () => { if (H.popper || S.cash < POPPER_PRICE || (S.farm?.cornTotal || 0) < POPPER_CORN) return; S.cash -= POPPER_PRICE; H.popper = 1; toast('The popcorn maker is running'); game.refresh(); game.save(); renderPanel(); });
    $('thsnacks').querySelectorAll('[data-decor]').forEach(b => b.onclick = () => { const d = DECOR[+b.dataset.decor]; if (S.cash < d.price) return; S.cash -= d.price; H.decor++; game.refresh(); game.save(); renderPanel(); });
    // premieres
    $('thprem').innerHTML = premCard();
    $('thprem').querySelectorAll('[data-prep]').forEach(b => b.onclick = () => { const p = PREP.find(x => x.id === b.dataset.prep); if (S.cash < p.price) return; S.cash -= p.price; H.prep[p.id] = 1; showRooms(); game.refresh(); game.save(); renderPanel(); });
    const bk = $('thbook'); if (bk) bk.onclick = () => toast(book(+$('thpfilm').value, +$('thptier').value, $('thpcater').checked));
    // staff
    $('thstaff').innerHTML = STAFF.map(s => {
      const n = H.staff[s.id], max = s.cost.length, p = s.cost[n], lock = lockReason(s);
      return `<div class="srow"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-hire="${s.id}"`, p)}</div>`;
    }).join('');
    $('thstaff').querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.hire); if (m) toast(m); });
    updatePanel();
  }
  function popperRow() {
    const corn = Math.floor(S.farm?.cornTotal || 0);
    const right = H.popper ? '<span class="hired">Bought</span>' : corn < POPPER_CORN ? `<span class="lockd">${corn} / ${POPPER_CORN} corn</span>` : btn('data-popper="1"', POPPER_PRICE);
    return `<div class="srow"><div class="grow"><b>Automatic popcorn maker</b><div class="sub">Popcorn is ready the moment it's ordered, and cooks make everything else twice as fast. Unlocks after ${POPPER_CORN} corn harvested at the Farm.</div></div>${right}</div>`;
  }
  function roomCard() {
    const r = ROOMS.find(x => x.id === sel), s = R[sel];
    if (!isOpen(sel)) {
      const lock = roomLock(r);
      return `<div class="srow"><div class="grow"><b>${r.name}</b> <span class="cnt">${cap(r)} seats</span><div class="sub">${r.sub || 'A standard screen'}</div></div>${lock ? `<span class="lockd">${lock}</span>` : btn(`data-unlock="${r.id}"`, r.cost)}</div>`;
    }
    const chooser = sel === 'grand' ? `<div class="sub">Always plays your biggest film: ${filmTag(showing(r))}</div>`
      : `<div class="sub">Now showing: ${filmTag(showing(r))}</div>`;
    return `<div class="srow"><div class="grow"><b>${r.name}</b> <span class="cnt">${cap(r)} seats${showing(r) ? ` &middot; ${money(price(r, {}))} a ticket` : ''}</span><div class="sub" id="thrst">${roomStatus(s)}</div></div></div>${chooser}` +
      ROOM_UPS.map(u => { const lv = H.up[sel][u.id], p = u.price[lv]; return `<div class="srow"><div class="grow"><b>${u.name}</b>${u.max > 1 ? ` <span class="cnt">Lv ${lv}/${u.max}</span>` : ''}<div class="sub">${u.sub}</div></div>${p == null ? '<span class="hired">Done</span>' : btn(`data-rup="${u.id}"`, p)}</div>`; }).join('');
  }
  function premCard() {
    if (!isOpen('grand')) return '<div class="rsub">Open the Grand Hall (Rooms, above) to stage premieres and red carpet nights.</div>';
    const prep = PREP.map(p => `<div class="srow"><div class="grow"><b>${p.name}</b><div class="sub">${p.sub}</div></div>${H.prep[p.id] ? '<span class="hired">Bought</span>' : btn(`data-prep="${p.id}"`, p.price)}</div>`).join('');
    if (prem) return `<div class="rsub"><b>Tonight: ${prem.f.name}</b><br>${{ gather: 'Fans are gathering at the rope line', arrive: 'Stars are arriving: escort each one down the carpet', show: `The premiere is playing to ${prem.guests} guests`, party: 'Afterparty in the lobby' }[prem.stage] || ''}<br>Event score so far: ${prem.score.toFixed(1)}★</div>`;
    if (H.prem) { const f = film(H.prem.film); return `<div class="rsub"><b>Booked:</b> ${f?.name} premieres ${H.prem.day === S.day ? 'today' : 'tomorrow'} with ${H.prem.tier || 'no'} star appearance${H.prem.tier === 1 ? '' : 's'}${H.prem.cater ? ' and an afterparty' : ''}.</div>${prep}`; }
    const nextDay = Math.max(S.day + 1, H.lastPrem + PREM_EVERY);
    return `<div class="rsub">A brand-new 5 star film premieres in the Grand Hall every ${PREM_EVERY} days, booked automatically. Next premiere: <b>day ${nextDay}</b>. Stars on the carpet need escorting in; fans who push onto the carpet need moving back.</div>${prep}`;
    const why = canBook(), ok = H.films.filter(f => f.hype >= 4 && !f.premiered);
    return `<div class="rsub">Book a 4 or 5 star film for tomorrow. Premiere rights cost twice the film's price. Stars on the carpet need escorting in; fans who push onto the carpet need moving back. <b>Every 4 or 5 star film you license gets its own premiere automatically</b> (one star on the carpet), as soon as the Grand Hall is free${(H.premQ || []).length ? `: ${H.premQ.length} waiting` : ''}.</div>${prep}` +
      (why ? `<div class="rsub"><b>${why}</b></div>` : !ok.length ? '<div class="rsub"><b>License a 4 or 5 star film to premiere it</b></div>' :
        `<select id="thpfilm" class="thsel">${ok.map(f => `<option value="${f.id}">${f.name}: rights ${money(rights(f))}</option>`).join('')}</select>
        <select id="thptier" class="thsel">${STARS_TIER.map((p, i) => `<option value="${i}">${i ? `${i} star${i > 1 ? 's' : ''} on the carpet: ${money(p)} ($60 tickets)` : 'No stars ($25 tickets)'}</option>`).join('')}</select>
        <label class="rsub"><input type="checkbox" id="thpcater"> Afterparty catering ${money(CATER)}: +$15 a guest</label>
        <button class="hire" id="thbook" style="width:100%">Book the premiere</button>`);
  }
  // the Screens board: every screen, its film, what is happening and the seats sold, like the Hotel's room board
  function boardHtml() {
    return ROOMS.filter(r => isOpen(r.id)).map(r => {
      const s = R[r.id], f = showing(r);
      const on = s.state === 'play' || s.state === 'exit';
      const seats = on ? `${s.inShow || 0} watching &middot; ${s.next || 0} booked next` : `${s.next || 0} / ${cap(r)} seats sold`;
      const col = !f ? 'locked' : s.state === 'play' ? 'occ' : s.state === 'dirty' ? (s.cleanBy ? 'cleaning' : 'dirty') : 'clean';
      return `<button class="hproom thscr ${col}" data-room="${r.id}"><b>${r.name}</b><small>${f ? f.name : 'No film'}</small><small>${roomStatus(s)}</small><small>${seats}</small></button>`;
    }).join('');
  }
  function updatePanel() {
    if (!active) return;
    if ($('thboard')) { const h = boardHtml(); if ($('thboard').dataset.h !== h) { $('thboard').dataset.h = h; $('thboard').innerHTML = h; $('thboard').querySelectorAll('[data-room]').forEach(b => b.onclick = () => selectRoom(b.dataset.room)); } }
    $('thday').textContent = `Day ${S.day}`;
    $('thstars').innerHTML = `${stars(H.stars)} Theater rating ${H.stars.toFixed(1)} &middot; short lines, clean rooms, shows on time and the films people want raise it`;
    const inside = ents.filter(e => e.guest).length;
    $('thsum').innerHTML = `${inside} groups inside &middot; ${boxQ.length} at the box office${deal('online') ? ` (${stats.online || 0} groups bought online today)` : ''} &middot; ${snackQ.length} at snacks<br>Today: ${stats.people} moviegoers, ${money(stats.tickets + stats.snacks + stats.fines)} taken${stats.upset ? `, ${stats.upset} left upset` : ''}${H.opening > 0 ? `<br><b>Grand opening: 60% more guests for ${Math.ceil(H.opening)}s</b>` : newRelease > 0 ? `<br><b>New release buzz: 30% more guests for ${Math.ceil(newRelease)}s</b>` : ''}`;
    if ($('thwho')) { const h = whoRows([['Sell tickets', crew.clerk.length ? 'Ticket clerk' : ''], ['Check tickets', crew.usher.length ? 'Usher' : ''], ['Take snack orders', crew.cashier.length ? 'Cashier' : ''],
      ['Clean screens', crew.janitor.length ? 'Janitors' : ''], ['Carry snack crates', crew.stock.length ? 'Stock clerk' : ''], ['Start shows on time', crew.proj.length ? 'Projectionist' : '!Nobody: shows start late'],
      ['Order snacks', 'Automatic'], ['New films', `Automatic, every ${RUN_DAYS} days`]]); if ($('thwho').dataset.h !== h) { $('thwho').innerHTML = h; $('thwho').dataset.h = h; } }
    $('thyou').textContent = !crewReady() ? `Hire your opening crew first: ${crewLeft()}. Guests come once they are on.` : H.staff.manager ? `Manager: ${player.doing ? player.doing.toLowerCase() : 'keeping an eye on things'}` : '';
    const st = $('thrst'); if (st) st.textContent = roomStatus(R[sel]);
    if (prem || $('thprem').dataset.live) { $('thprem').innerHTML = premCard(); $('thprem').dataset.live = prem ? '1' : ''; if (!prem) renderPanel(); }
    document.querySelectorAll('#thui [data-hire], #thui [data-lic], #thui [data-unlock], #thui [data-rup], #thui [data-menu], #thui [data-decor], #thui [data-prep], #thui [data-eres], #thorder').forEach(b => {
      const s = STAFF.find(x => x.id === b.dataset.hire);
      const p = s ? s.cost[H.staff[s.id]] : b.dataset.lic != null ? H.market.list[+b.dataset.lic]?.cost : b.dataset.unlock ? ROOMS.find(r => r.id === b.dataset.unlock).cost
        : b.dataset.rup ? ROOM_UPS.find(u => u.id === b.dataset.rup).price[H.up[sel][b.dataset.rup]] : b.dataset.menu ? MENU.find(m => m.id === b.dataset.menu).cost
        : b.dataset.decor ? DECOR[+b.dataset.decor].price : b.dataset.prep ? PREP.find(x => x.id === b.dataset.prep).price : b.dataset.eres ? (H.eres ? null : ERES_PRICE) : stockCost();
      b.disabled = p == null || S.cash < p;
    });
  }

  // ---------- update ----------
  let clock = 0, uiT = 0, spawnT = 3, sneakT = 50, prevDay = S.day;
  const draw = () => {
    const fs = ROOMS.filter(r => isOpen(r.id) && r.id !== 'grand').map(r => showing(r)).filter(Boolean);
    return fs.length ? fs.reduce((a, f) => a + 0.3 + 0.7 * f.hype / 5, 0) / fs.length : 0;
  };
  function update(dt) {
    gkiosk.sync();
    const running = daytime();
    if (!running) dt = 0;
    clock += dt;
    if (running) {
      autoFilms(dt);
      // you reorder snacks before they run out
      if (H.stock < 30 && !crateList.length && stockOrdered <= 0 && S.cash > stockCost() * 3) orderStock();
      const phase = game.dayInfo?.()?.phase;
      if (game.dayInfo?.()?.doors) {
        H.opening = Math.max(0, H.opening - dt); newRelease = Math.max(0, newRelease - dt);
        const rate = (game.university?.()?.perk?.('english') ? 1.1 : 1) * (0.06 + 0.045 * screens() + (isOpen('grand') ? 0.05 : 0)) * draw() * (0.6 + 0.15 * S.rep) * (0.55 + 0.15 * H.stars)
          * (H.opening > 0 ? 1.6 : 1) * (newRelease > 0 ? 1.3 : 1) * (S.city?.festival > 0 ? 1.3 : 1) * (game.transit?.()?.boost?.('theater') ?? 1);
        spawnT -= dt;
        if (spawnT <= 0 && rate > 0) { spawnT = (1 / rate) * (0.6 + Math.random() * 0.8); if (boxQ.length < 10 && crewReady() && !game.closing?.()) spawnGroup(); }
        sneakT -= dt;
        if (sneakT <= 0) { sneakT = 45 + Math.random() * 50; if (H.total >= 40 && sneaks.length < 2) spawnSneak(); }
        if (H.prem && H.prem.day <= S.day && !prem && clock > 25) startPremiere();
      }
      if (stockOrdered > 0) { stockOrdered -= dt; if (stockOrdered <= 0) dropCrates(); }
      for (const r of ROOMS) tickRoom(R[r.id], dt);
      tickPremiere(dt);
      // nobody at the podium: the front guest checks in on their own after a while
      if (podQ.length && !podBy) { selfCheck += dt; if (selfCheck > 3) { selfCheck = 0; podQ.shift(); } } else selfCheck = 0;
    }
    if (S.day !== prevDay) { prevDay = S.day; clock = 0; }
    for (const e of ents) {
      e.dt = dt * (e.pace || 1);
      if (!e.task || dt === 0) continue;
      if (!e.cond) { const n = e.task.next(); if (n.done) { e.task = null; continue; } e.cond = n.value; }
      if (e.cond()) e.cond = null;
      const behind = e.mesh.position.z < DOOR_Z - 0.3; // through a screen door: inside the auditorium, out of sight
      if (behind !== !!e.behind) { e.behind = behind; e.mesh.visible = !behind; if (e.tag) e.tag.visible = !behind; }
      const body = e.mesh.userData.body;
      if (body && !e.fan) {
        const p = e.mesh.position, mv = e.lx !== undefined && Math.hypot(p.x - e.lx, p.z - e.lz) > 0.001;
        e.lx = p.x; e.lz = p.z;
        body.position.y = mv ? Math.abs(Math.sin(clock * 11 + e.mesh.id)) * 0.06 : 0;
        body.rotation.x = e.working ? Math.sin(clock * 10) * 0.1 : 0;
      }
    }
    if (!active) return;
    youTag.visible = player.mesh.visible;
    for (const r of ROOMS) {
      const s = R[r.id];
      s.scr.material.emissive?.setHex(isOpen(r.id) && s.state === 'play' ? 0x6b6b80 : 0x111111);
      const bad = s.groups.some(g => g.unruly && g.seated && !g.thrownOut);
      setTag(s.tag, !isOpen(r.id) ? '' : s.cleanP ? `<div class="sc">Cleaning<div class="bar"><i style="width:${s.cleanP * 100}%"></i></div></div>`
        : bad ? '<div class="sn">&#9888; Unruly fan</div>' : s.state === 'dirty' && !(r.id === 'grand' && prem) ? '<div class="sn">&#129529; Needs cleaning</div>'
        : s.state === 'board' && s.t <= 0 ? '<div class="sn">Waiting to start</div>' : s.state === 'play' ? `<div class="sn">${showing(r)?.name || ''} &middot; ${Math.ceil(s.t)}s</div>` : s.state === 'board' ? `<div class="sn">Doors open &middot; ${Math.ceil(s.t)}s</div>` : '');
      s.tag.element.classList.toggle('want', bad || s.state === 'dirty');
    }
    for (const g of ents) if (g.guest && g.unruly && g.seated && !g.thrownOut && !g.hit) { g.hit = addHit(1.4, 2, 1.4, 0, 1, 0, { type: 'room', id: g.room.id }, g.mesh); }
    setTag(boxTag, boxProg ? `<div class="sc">Selling<div class="bar"><i style="width:${boxProg * 100}%"></i></div></div>` : boxQ.length && !boxBy ? `<div class="sn">Tickets <span class="q">${boxQ.length}</span></div>` : '');
    boxTag.element.classList.toggle('want', !!boxQ.length && !boxBy);
    setTag(podTag, podQ.length && !podBy ? `<div class="sn">Ticket check <span class="q">${podQ.length}</span></div>` : '');
    setTag(snackTag, tillProg ? `<div class="sc">Order<div class="bar"><i style="width:${tillProg * 100}%"></i></div></div>` : snackQ.length && !tillBy ? `<div class="sn">Snacks <span class="q">${snackQ.length}</span></div>` : H.stock <= 0 ? '<div class="sn">Out of stock</div>' : '');
    snackTag.element.classList.toggle('want', !!snackQ.length && !tillBy);
    const cooking = orders.reduce((a, o) => a + o.items.filter(i => !i.done).length, 0);
    setTag(shelfTag, cooking ? `<div class="sn">To cook <span class="q">${cooking}</span></div>` : '');
    const ready = orders.filter(o => o.ready).length;
    plates.children.forEach((p, i) => { p.visible = i < ready; });
    stockBoxes.children.forEach((b, i) => { b.visible = i < Math.ceil(H.stock / 10); });
    partyBar.visible = !!prem && prem.stage === 'party';
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= 1 / 60; p.o.position.y += 0.015; if (p.t <= 0) { scene.remove(p.o); p.o.element.remove(); pops.splice(i, 1); } }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  function enter() { active = true; renderPanel(); }
  function leave() { active = false; ring.visible = false; toastEl.hidden = true; game.save(); }
  const wages = () => STAFF.reduce((a, s) => a + s.wage * H.staff[s.id], 0);
  // end of the city day: hype fades, new films arrive, the rating moves toward the day's reviews
  function nightly() {
    if (prem) { prem.stage = 'end'; tickPremiere(0); }
    const s = stats, starsWas = H.stars;
    H.filmDays = (H.filmDays || 0) + 1;
    if (H.filmDays >= RUN_DAYS) rotateFilms();
    else { const on = new Set([...Object.values(H.show), H.prem?.film]); H.films = H.films.filter(f => on.has(f.id) || f.premiere); }
    if (s.reviews.length) { const avg = s.reviews.reduce((a, b) => a + b, 0) / s.reviews.length; H.stars = Math.max(1, Math.min(5, H.stars + (avg - H.stars) * 0.5)); }
    // the night crew sweeps every room, so each day starts clean
    for (const r of ROOMS) { const x = R[r.id]; x.state = 'ready'; x.mess.visible = false; x.next = 0; x.later = 0; x.inShow = 0; x.groups.length = 0; x.cleanBy = null; x.cleanP = 0; }
    for (const e of ents.filter(x => x.guest || x.fan || x.star || x.name === 'Sneaker')) { if (e.limo) scene.remove(e.limo); removeEnt(e); }
    boxQ.length = 0; podQ.length = 0; snackQ.length = 0; orders.length = 0; sneaks.length = 0; premFans.length = 0; pushFan = null;
    resetStats();
    autoPremiere(); // a queued premiere goes on the books for tomorrow
    return { ...s, stars: H.stars, starsWas };
  }
  // other venues send moviegoers: the Hotel concierge and the Bus Station
  function sendGuests(n, from) {
    if (!daytime() || game.dayInfo?.()?.phase !== 'open' || game.closing?.() || boxQ.length >= 10) return;
    const g = spawnGroup(from);
    if (from === 'hotel') stats.fromHotel++; else stats.fromBus++;
    return g;
  }
  const diners = () => 1 + Math.min(0.08, (stats.people / 400)); // dinner and a movie
  const jobs = () => STAFF.map(s => ({ ...s, n: H.staff[s.id], price: s.cost[H.staff[s.id]], lock: lockReason(s) }));
  const buys = () => [...ROOMS.map(r => !!H.rooms[r.id]), ...ROOMS.flatMap(r => ROOM_UPS.map(u => (H.up[r.id]?.[u.id] || 0) >= u.max)),
    ...MENU.filter(m => m.cost).map(m => !!H.menu[m.id]), H.decor >= DECOR.length, ...PREP.map(p => !!H.prep[p.id]), ...TH_DEALS.map(d => !!H.deals[d.id]), !!H.eres, ...(game.isUnlocked?.('farm') ? [!!H.popper] : [])];
  return { buys, peek: () => stats, scene, hits: () => hits.filter(h => h.parent?.visible !== false), update, click, hover, enter, leave, hire, jobs, wages, nightly, busy: () => ents.filter(e => e.guest).length, sendGuests, diners, dayStats: () => stats, zoom: 1.9, fit: [34, 24], center: V(0, 3),
    _t: { showRooms, R, ents, boxQ, podQ, snackQ, orders, crateList, player, H, spawnGroup, spawnSneak, license, unlockRoom, book, orderStock, startPremiere: () => { H.prem ||= { film: H.films[0].id, day: S.day, tier: 1, cater: true }; startPremiere(); }, prem: () => prem, stats: () => stats, crew } };
}
