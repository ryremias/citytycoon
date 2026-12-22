import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText, mergePop } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit, whoRows } from './kit.js';
import { branchKiosk } from './kiosk.js';

// ---------- the Hotel lobby (v1) ----------
// The lobby is how you run the hotel: guests check in at reception, ride the elevator up,
// stay one or more city days, then come back down to check out. Rooms are shown on the
// room board instead of being drawn one by one. A room can only be sold once it is clean.
const FLOORS = 10, PER_FLOOR = 3, ROOMS = FLOORS * PER_FLOOR; // the Standard floors
const DELUXE_FLOORS = 5, TOP = FLOORS + DELUXE_FLOORS, DLX_END = TOP * PER_FLOOR;
const LUX_FLOORS = 5, LUX_PER = 2, TOP2 = TOP + LUX_FLOORS, ALL_ROOMS = DLX_END + LUX_FLOORS * LUX_PER; // Luxury suites, floors 16-20
const SUITE_RATE = 180, LUX_COST = 40000, SUITE_CLEAN = 1.75;
const PH = ALL_ROOMS, PH_FLOOR = TOP2 + 1, N_ROOMS = ALL_ROOMS + 1; // the Penthouse: one room on floor 21
const PH_RATE = 800, PH_COST = 75000, PH_CLEAN = 2.5;
const MINIBAR_COST = 2000, MINIBAR = 6; // per occupied night
const RATE = 45, DELUXE_RATE = 90;     // per night, billed at the end of each city day
const DELUXE_COST = 15000, DELUXE_STARS = 3, ELEV2_COST = 3000;
const DELUXE_CLEAN = 1.35;             // a deluxe room takes longer to make up
const CHECKIN = 4, CHECKOUT = 3;       // seconds at the desk
// check-out runs all morning; check-in opens a little later, so rooms can be made up in between
const CHECKOUT_BY = 36, CHECKIN_FROM = 40; // seconds into the day (about 1:25 pm and 1:40 pm)
const CLEAN_YOU = 12, CLEAN_MAID = 12; // seconds to clean a room
const QUEUE = 4, WAIT_SEATS = 6;
const CAR_CAP = [4, 6, 8], CAR_COST = [1500, 3500];
const FLOOR_T = [0.6, 0.4, 0.25], MOTOR_COST = [2000, 5000]; // seconds per floor
const CARGO_FT = 0.3;
const WASH = { load: [6, 12], time: [15, 9] }, WASHER_COST = 1500;
const LINEN_START = 4, LINEN_STEP = 6, LINEN_COST = [400, 900, 1600, 2500], LINEN_MAX = 4, LINEN_PCT = 5; // each set of fine linen: more sets and a 5% dearer night
const tierOf = i => (i < ROOMS ? 'std' : i < DLX_END ? 'dlx' : i < PH ? 'suite' : 'ph');
const isDeluxe = i => tierOf(i) === 'dlx';
const isSuite = i => i >= DLX_END && i < PH;
const isPH = i => i === PH;
const rateOf = i => ({ std: RATE, dlx: DELUXE_RATE, suite: SUITE_RATE, ph: PH_RATE })[tierOf(i)];
const TIER_RANGE = { std: [0, ROOMS], dlx: [ROOMS, DLX_END], suite: [DLX_END, ALL_ROOMS], ph: [PH, N_ROOMS] };
const UPS = { waiting: 1000, lounge: 2500, cargo: 2500 };
export const TRATT_COST = 6000;
const SKYVIEW_COST = 25000, SKY_TICKET = 12, SKY_STAY = 22; // the roof deck: anyone in the city can buy a ticket
const RS_MARKUP = 1.3;  // room service is billed at 30% over the Trattoria's menu price
const TOUR = { tourist: 18, family: 15, couple: 12, business: 8 }; // what the concierge earns on a city tour
export const HOTEL_STAFF = [
  { id: 'receptionist', name: 'Receptionist', role: 'Checks guests in and out at their own desk spot', cost: [600, 1100, 2800], wage: 30, kind: 'job' },
  { id: 'maid', name: 'Maid', role: 'Cleans dirty rooms, lowest floors first. Needs clean linen', cost: [500, 750, 1500, 2500], wage: 25, kind: 'job' },
  { id: 'dmaid', name: 'Deluxe maid', role: 'Only makes up the deluxe rooms, suites and penthouse, 25% faster than a maid, so the expensive rooms are ready first', cost: [1800, 3000], wage: 35, kind: 'job', needs: 'deluxe' },
  { id: 'bellhop', name: 'Bellhop', role: 'Takes guests\' bags up, so they take one elevator spot and tip 15% more', cost: [800, 1400], wage: 25, kind: 'job' },
  { id: 'laundry', name: 'Laundry attendant', role: 'Loads the washer whenever dirty linen piles up', cost: [1200], wage: 25, kind: 'job' },
  { id: 'concierge', name: 'Concierge', role: 'Sells city tours after check-in and books most guests into your attractions (Aquarium, Theater), which have no seat limit', cost: [3500], wage: 50, kind: 'job' },
  { id: 'doorman', name: 'Doorman', role: 'Greets everyone at the door: guests in line lose patience 10% slower', cost: [1000], wage: 20, kind: 'job' },
  { id: 'hk', name: 'Housekeeping lead', role: 'Support: maids clean 20% faster', cost: [3000], wage: 45, kind: 'support', needs: 'maid' },
  { id: 'auditor', name: 'Night auditor', role: 'Support: closes the books overnight for 5% more on every night\'s room bill', cost: [2000], wage: 35, kind: 'support' },
  { id: 'security', name: 'Security guard', role: 'Walks troublemakers out of the lobby before they upset anyone. Celebrities need one', cost: [2200], wage: 35, kind: 'job' },
  { id: 'butler', name: 'Butler', role: 'Looks after the Penthouse guest; needed to sell the Penthouse', cost: [6000], wage: 90, kind: 'job', needs: 'luxury' },
  { id: 'manager', name: 'Hotel manager', role: 'Fills in wherever the hotel needs a hand: the desk, troublemakers, the washer and dirty rooms', cost: [8000], wage: 120, kind: 'boss' },
  { id: 'runner', name: 'Room-service runner', role: 'Guests order Trattoria dishes to their rooms; a runner takes them up, billed at +30%', cost: [1200, 1900], wage: 30, kind: 'job', needs: 'trattoria' },
];
// guest types: party size, nights, how fast they lose patience, how often they come
const GUESTS = {
  tourist:  { name: 'Tourist',           size: 2, nights: [2, 3], drain: 1,   w: 4, shirt: 0x22d3ee, hat: 'sun', lux: 0.2, suite: 0.05 },
  business: { name: 'Business traveler', size: 1, nights: [1, 1], drain: 1.5, w: 3, shirt: 0x334155, tie: true, lux: 0.6, suite: 0.15 },
  family:   { name: 'Family',            size: 3, nights: [2, 2], drain: 0.8, w: 2, shirt: 0xf97316, lux: 0.15, suite: 0 },
  honeymoon: { name: 'Honeymooners',    size: 2, nights: [3, 3], drain: 0.9, w: 0, shirt: 0xf8fafc, lux: 1, suite: 1, needs: 'luxury' },
  celebrity: { name: 'Celebrity',       size: 2, nights: [2, 2], drain: 1.3, w: 0, shirt: 0x111827, lux: 1, suite: 1, ph: 1, needs: 'ph' },
  couple:   { name: 'Couple',            size: 2, nights: [1, 3], drain: 1,   w: 2, shirt: 0xec4899, lux: 0.5, suite: 0.25 },
};

const V = (x, z) => new THREE.Vector3(x, 0, z);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const floorOf = r => (r === PH ? PH_FLOOR : r < DLX_END ? Math.floor(r / PER_FLOOR) + 1 : TOP + Math.floor((r - DLX_END) / LUX_PER) + 1);
const colOf = r => (r >= PH ? 0 : r < DLX_END ? r % PER_FLOOR : (r - DLX_END) % LUX_PER);
const perFloor = f => (f === PH_FLOOR ? 1 : f > TOP ? LUX_PER : PER_FLOOR);
const roomAt = (f, c) => (f === PH_FLOOR ? PH : f > TOP ? DLX_END + (f - TOP - 1) * LUX_PER + c : (f - 1) * PER_FLOOR + c);
const roomName = r => (r === PH ? 'PH' : `${floorOf(r)}0${colOf(r) + 1}`);
const starText = v => { const n = Math.round(v); return '&#9733;'.repeat(n) + '<span style="opacity:.3">' + '&#9733;'.repeat(5 - n) + '</span>'; };
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// where things are in the lobby
const DOOR = V(6.5, 11.5), INSIDE = V(6.5, 8.2);
const ELEV = V(3, -9.2), ELEV2 = V(6.3, -9.2), ELEV_WAIT = V(3, -7.2);
const CARGO = V(9.2, -9.2);
const CONC = V(-11.2, -3.0);         // the concierge desk, by the left wall
const RS_HOME = V(10.6, -7.0), RS_PICK = V(11.2, -5.5); // runners wait by the Trattoria archway
const TRATT_DOOR = V(12.9, -5.5); // the archway through to the Trattoria
const SPOT_X = [-7, -5, -3];
const STAFF_Z = -5.7, FRONT_Z = -3.1;
const BELL = V(0.6, -2.6);
const WASHER = V(-11.4, -7.6), BIN = V(-8.9, -8.2), CLOSET = V(-7.4, -8.4);
const BOARD = { x0: -6.2, dx: 1.35, y0: 1.5, dy: 0.21, z: -9.75 };
const STATE_COL = { clean: 0x22c55e, occ: 0x3b82f6, due: 0xf59e0b, dirty: 0xb45309, cleaning: 0x14b8a6, locked: 0x64748b };
const STATE_NAME = { locked: 'Not open yet', clean: 'Clean', occ: 'Occupied', due: 'Checks out today', dirty: 'Dirty', cleaning: 'Cleaning' };

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createHotel(game) {
  const S = game.state;
  S.hotel = { rooms: [], staff: {}, up: {}, linen: LINEN_START, dirtyLinen: 0, ...(S.hotel || {}) };
  const H = S.hotel;
  let trouble = null; // a troublemaker in the lobby, if any
  let busGuests = 0;   // riders the Bus Station sent over
  H.stars ??= 2; // the hotel's rating, 1 to 5 stars
  const openTier = i => i < ROOMS || (i < DLX_END ? H.up?.deluxe : i < PH ? H.up?.luxury : H.up?.penthouse);
  while (H.rooms.length < N_ROOMS) H.rooms.push({ s: openTier(H.rooms.length) ? 'clean' : 'locked', n: 0, stay: 0, mood: 1, bell: 0 });
  for (const s of HOTEL_STAFF) H.staff[s.id] ??= 0;
  for (const id of ['waiting', 'lounge', 'cargo', 'cars', 'motors', 'washer', 'linen', 'elev2', 'deluxe', 'skyview', 'luxury', 'penthouse', 'minibar', 'online']) H.up[id] ??= 0;
  for (const r of H.rooms) if (r.s === 'cleaning') r.s = 'dirty'; // nobody is mid-clean after a reload
  const rooms = H.rooms;
  // who is cleaning which room, and how far along: kept out of the save
  const roomBy = [], roomProg = [];
  const count = s => rooms.filter(r => r.s === s).length;
  // running totals for the city's permit goals: guests checked in, most rooms taken at once, best day
  function tally() {
    H.total = (H.total || 0) + 1;
    H.peak = Math.max(H.peak || 0, rooms.filter(r => r.s === 'occ' || r.s === 'due').length);
  }
  const nRooms = () => ROOMS + (H.up.deluxe ? DLX_END - ROOMS : 0) + (H.up.luxury ? ALL_ROOMS - DLX_END : 0) + (H.up.penthouse ? 1 : 0);
  const topFloor = () => (H.up.penthouse ? PH_FLOOR : H.up.luxury ? TOP2 : H.up.deluxe ? TOP : FLOORS);
  // the closet: a set for every other room you own (made beds keep theirs), a few spares and the Fine linen upgrades.
  // Opening a new floor of rooms adds its sets.
  const linenTotal = () => Math.ceil(nRooms() / 2) + LINEN_START + LINEN_STEP * H.up.linen;
  // older saves had 12-36 sets for up to 56 rooms: top the closet up to the new total (sets in the bin or washer count)
  // and saves from before v0.45 had 10 more spares than now: the closet holds exactly the total (sets in the bin or washer count)
  { const have = (H.linen || 0) + (H.dirtyLinen || 0), t = linenTotal(); if (have < t) H.linen = (H.linen || 0) + t - have; else if (have > t) H.linen = Math.max(0, (H.linen || 0) - (have - t)); }

  // ---------- scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe7f3);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b28f, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(12, 22, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group();
  scene.add(world);
  // the General Store's branch kiosk, once bought
  const gkiosk = branchKiosk(game, 'hotel', { x: -6, z: 3.5, rot: Math.PI / 4 }); world.add(gkiosk.g);
  let hits = [];
  const addHit = (w, h, d, x, y, z, act) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z);
    m.userData.act = act;
    world.add(m); hits.push(m);
    return m;
  };
  const decor = {};
  let cargoGroup;
  const lifts = []; // the guest elevators' doors and floor signs
  const tiles = [];

  (function buildLobby() {
    // marble floor with a rug down the middle
    for (let i = 0; i < 13; i++) for (let j = 0; j < 10; j++) {
      k.S.box(world, 2, 0.3, 2, (i + j) % 2 ? 0xf1ece2 : 0xe2d9c8, -12 + i * 2, -0.3, -9 + j * 2, { edges: false }).castShadow = false;
    }
    k.S.box(world, 26.4, 0.5, 20.4, C.ink, 0, -0.8, 0);
    k.S.box(world, 3, 0.03, 15, 0x9f1239, 3.8, 0, 1.5, { edges: false }).castShadow = false;
    k.S.box(world, 2.4, 0.04, 14.4, 0xbe123c, 3.8, 0, 1.5, { edges: false }).castShadow = false;
    // cutaway walls, back and left
    k.S.box(world, 26.4, 6.2, 0.4, 0xf6efe0, 0, 0, -10.2);
    k.S.box(world, 0.4, 6.2, 20.4, 0xf6efe0, -13.2, 0, 0);
    k.S.box(world, 26.4, 0.6, 0.45, 0x1e3a5f, 0, 0, -10.2);
    k.S.box(world, 0.45, 0.6, 20.4, 0x1e3a5f, -13.2, 0, 0);
    k.S.box(world, 26.4, 0.25, 0.5, C.gold, 0, 6.0, -10.2, { edges: false });
    k.S.box(world, 0.5, 0.25, 20.4, C.gold, -13.2, 6.0, 0, { edges: false });
    for (const z of [1.5, 6.5]) k.S.box(world, 0.2, 2.6, 3, C.glass, -12.95, 1.8, z);
    k.sign(world, 'GRAND HOTEL', 5, 0.8, 9.0, 4.4, -9.95, { bg: '#1e3a5f', fg: '#f2c94c' });

    // reception desk
    k.S.box(world, 7.4, 1.25, 1.1, 0x7c4a2a, -5, 0, -4.4);
    k.S.box(world, 7.6, 0.12, 1.3, 0xf2e8d5, -5, 1.25, -4.4);
    for (const x of SPOT_X) { k.S.box(world, 0.5, 0.35, 0.4, C.ink, x, 1.37, -4.6); k.S.cyl(world, 0.08, 0.08, 0.12, C.gold, x + 0.5, 1.37, -4.2, 8); }
    k.sign(world, 'RECEPTION', 2.6, 0.5, -5, 0.5, -3.83, { bg: '#1e3a5f', fg: '#f2c94c' });
    addHit(7.6, 2, 2.4, -5, 1, -4.4, { type: 'desk' });

    // room board behind the desk: one tile per room, top floor at the top
    k.S.box(world, PER_FLOOR * BOARD.dx + 0.5, PH_FLOOR * BOARD.dy + 0.5, 0.12, 0x1f2937, BOARD.x0 + BOARD.dx, BOARD.y0 - 0.3, -9.95);
    for (const [f, col] of [[FLOORS, C.gold], [TOP, 0xc084fc], [TOP2, 0xf43f5e]]) k.S.box(world, PER_FLOOR * BOARD.dx + 0.3, 0.03, 0.05, col, BOARD.x0 + BOARD.dx, BOARD.y0 + (f - 0.5) * BOARD.dy - 0.015, -9.86, { edges: false });
    for (let r = 0; r < N_ROOMS; r++) {
      const f = floorOf(r) - 1, c = colOf(r), w = BOARD.dx * (isPH(r) ? 3 : isSuite(r) ? 1.5 : 1); // suites take half a row, the Penthouse all of it
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.18, BOARD.dy - 0.07), new THREE.MeshBasicMaterial({ color: STATE_COL.clean }));
      m.position.set(BOARD.x0 - BOARD.dx / 2 + w * (c + 0.5), BOARD.y0 + f * BOARD.dy, -9.87);
      world.add(m);
      tiles.push(m);
      addHit(w - 0.1, BOARD.dy - 0.03, 0.3, m.position.x, m.position.y, -9.8, { type: 'room', r });
    }

    // guest elevators: the second one is an upgrade
    for (const at of [ELEV, ELEV2]) {
      const g = new THREE.Group();
      k.S.box(g, 2.8, 3.6, 0.3, C.gold, at.x, 0, -9.95);
      k.S.box(g, 2.2, 3.1, 0.3, 0x374151, at.x, 0, -9.85);
      const doorL = k.box(g, 1.05, 3.0, 0.12, 0xcbd5e1, at.x - 0.55, 0, -9.68);
      const doorR = k.box(g, 1.05, 3.0, 0.12, 0xcbd5e1, at.x + 0.55, 0, -9.68);
      const tag = label('', 'sb');
      tag.position.set(at.x, 4.4, -9.6);
      g.add(tag);
      k.S.cyl(g, 0.12, 0.12, 0.08, C.paper, at.x + 1.6, 1.4, -9.95, 10).rotation.x = Math.PI / 2;
      world.add(g);
      lifts.push({ g, doorL, doorR, tag, x: at.x });
    }

    // cargo elevator (staff only), shown once bought
    cargoGroup = new THREE.Group();
    k.S.box(cargoGroup, 2.6, 3.4, 0.3, C.steel, 0, 0, 0);
    k.S.box(cargoGroup, 2.2, 3.0, 0.12, 0x64748b, 0, 0, 0.18);
    for (let i = 0; i < 4; i++) k.S.box(cargoGroup, 2.2, 0.08, 0.05, C.gold, 0, 0.4 + i * 0.7, 0.26, { edges: false });
    k.sign(cargoGroup, 'STAFF', 1.4, 0.4, 0, 3.5, 0.1, { bg: '#f2c94c', fg: '#1f2937' });
    cargoGroup.position.set(CARGO.x, 0, -9.95);
    world.add(cargoGroup);

    // bell stand and luggage cart
    k.S.box(world, 0.9, 1.1, 0.7, 0x7c4a2a, BELL.x - 1, 0, BELL.z - 0.4);
    k.S.ball(world, 0.14, C.gold, BELL.x - 1, 1.2, BELL.z - 0.4);
    k.S.box(world, 1.4, 0.12, 0.8, C.gold, BELL.x + 0.6, 0.35, BELL.z - 1.2);
    for (const x of [-0.6, 0.6]) k.S.cyl(world, 0.04, 0.04, 1.6, C.gold, BELL.x + 0.6 + x, 0.35, BELL.z - 1.2, 6);
    k.S.box(world, 1.4, 0.06, 0.06, C.gold, BELL.x + 0.6, 1.95, BELL.z - 1.2);

    // laundry corner: washer, dirty-linen bin, linen cart, the housekeeping closet
    decor.washer = new THREE.Group();
    world.add(decor.washer);
    k.S.box(world, 1.6, 0.9, 1.1, 0x94a3b8, BIN.x, 0, BIN.z - 0.6);
    decor.binPile = k.box(world, 1.4, 0.3, 0.9, C.paper, BIN.x, 0.6, BIN.z - 0.6);
    k.S.box(world, 1.3, 0.1, 0.8, C.steel, CLOSET.x - 0.2, 0.3, CLOSET.z - 0.8);
    decor.linen = new THREE.Group();
    world.add(decor.linen);
    k.S.box(world, 3.2, 4.0, 0.3, 0x7c4a2a, -11.4, 0, -9.95);
    k.sign(world, 'LAUNDRY', 2.0, 0.45, -11.4, 4.4, -9.95, { bg: '#fffdf7', fg: '#1e3a5f' });
    addHit(2.4, 2.4, 2.4, WASHER.x, 1, WASHER.z - 0.6, { type: 'washer' });
    addHit(2, 2, 1.8, BIN.x, 1, BIN.z - 0.6, { type: 'washer' });

    // the concierge desk (shown once hired) and the Skyview sign over the elevators (once built)
    decor.conc = new THREE.Group();
    k.S.box(decor.conc, 1.0, 1.15, 2.4, 0x7c4a2a, CONC.x, 0, CONC.z);
    k.S.box(decor.conc, 1.2, 0.1, 2.6, 0xf2e8d5, CONC.x, 1.15, CONC.z);
    k.S.ball(decor.conc, 0.13, C.gold, CONC.x, 1.3, CONC.z + 0.8);
    k.S.box(decor.conc, 0.08, 0.8, 0.6, 0x0f766e, CONC.x + 0.1, 1.25, CONC.z - 0.6); // a rack of city brochures
    const cs = k.sign(decor.conc, 'CONCIERGE', 2.4, 0.5, -12.95, 3.4, CONC.z, { bg: '#1e3a5f', fg: '#f2c94c' });
    cs.rotation.y = Math.PI / 2;
    world.add(decor.conc);
    decor.sky = new THREE.Group();
    k.sign(decor.sky, 'SKYVIEW · ROOF DECK', 4.6, 0.6, (ELEV.x + ELEV2.x) / 2, 5.0, -9.95, { bg: '#0ea5e9', fg: '#fffdf7' });
    world.add(decor.sky);

    // the waiting area and the lounge are upgrades
    decor.waiting = new THREE.Group();
    for (const [x, z, r] of [[-11.6, 1.8, Math.PI / 2], [-9.2, 6.6, Math.PI]]) {
      const s = new THREE.Group();
      k.S.box(s, 3.6, 0.6, 1.1, 0x1e3a5f, 0, 0, 0);
      k.S.box(s, 3.6, 0.9, 0.3, 0x1e3a5f, 0, 0.6, -0.4);
      k.S.box(s, 0.3, 0.9, 1.1, 0x172b46, -1.8, 0, 0); k.S.box(s, 0.3, 0.9, 1.1, 0x172b46, 1.8, 0, 0);
      s.position.set(x, 0, z); s.rotation.y = r;
      decor.waiting.add(s);
    }
    k.S.cyl(decor.waiting, 0.6, 0.6, 0.5, 0x7c4a2a, -10, 0, 3.6, 12);
    world.add(decor.waiting);
    decor.lounge = new THREE.Group();
    for (const [x, z] of [[8.4, 3.4], [10.8, 3.4], [8.4, 6.4], [10.8, 6.4]]) {
      k.S.box(decor.lounge, 1.2, 0.6, 1.2, 0x0f766e, x, 0, z);
      k.S.box(decor.lounge, 1.2, 0.8, 0.25, 0x0f766e, x, 0.6, z + (z < 5 ? -0.5 : 0.5));
    }
    k.S.cyl(decor.lounge, 0.7, 0.7, 0.55, C.woodLight, 9.6, 0, 4.9, 14);
    k.S.box(decor.lounge, 2.4, 1.1, 0.8, 0x7c4a2a, 12, 0, 1.2);
    k.S.cyl(decor.lounge, 0.2, 0.2, 0.5, C.paper, 12, 1.1, 1.2, 8);
    world.add(decor.lounge);

    // plants, columns and the front doors
    decor.plant2 = new THREE.Group(); // stands where the 2nd elevator goes
    k.S.cyl(decor.plant2, 0.45, 0.35, 0.7, C.terracotta, 6.4, 0, -9.2, 8);
    k.S.ball(decor.plant2, 0.7, C.leaf, 6.4, 1.2, -9.2);
    world.add(decor.plant2);
    for (const [x, z] of [[-1.2, -9.2], [12, -9], [-12.2, 9]]) {
      k.S.cyl(world, 0.45, 0.35, 0.7, C.terracotta, x, 0, z, 8);
      k.S.ball(world, 0.7, C.leaf, x, 1.2, z);
    }
    for (const [x, z] of [[1.0, 7.8], [8.8, -2.6]]) { k.S.cyl(world, 0.5, 0.5, 6, 0xf6efe0, x, 0, z, 12); k.S.cyl(world, 0.62, 0.62, 0.3, C.gold, x, 0, z, 12); }
    k.S.box(world, 3.6, 0.03, 1.6, 0x1e3a5f, DOOR.x, 0, 9.6, { edges: false }).castShadow = false;
    for (const x of [-2.1, 2.1]) k.S.box(world, 0.3, 3.4, 0.3, C.gold, DOOR.x + x, 0, 10.1);
    k.S.box(world, 4.5, 0.3, 0.3, C.gold, DOOR.x, 3.4, 10.1);

    // on the right, an archway through to the Trattoria
    for (const z of [TRATT_DOOR.z - 1.6, TRATT_DOOR.z + 1.6]) {
      k.S.box(world, 0.5, 3.8, 0.4, C.gold, TRATT_DOOR.x, 0, z);
      k.S.cyl(world, 0.35, 0.3, 0.5, C.terracotta, TRATT_DOOR.x - 0.9, 0, z + (z < TRATT_DOOR.z ? -0.4 : 0.4), 8);
      k.S.ball(world, 0.45, C.leafDark, TRATT_DOOR.x - 0.9, 0.9, z + (z < TRATT_DOOR.z ? -0.4 : 0.4));
    }
    k.S.box(world, 0.5, 0.4, 3.6, C.gold, TRATT_DOOR.x, 3.8, TRATT_DOOR.z);
    k.sign(world, 'TRATTORIA', 2.6, 0.5, TRATT_DOOR.x + 0.1, 4.3, TRATT_DOOR.z, { bg: '#4d6b2f', fg: '#fffdf7' }).rotation.y = Math.PI / 2;
    k.S.box(world, 3.4, 0.03, 2.4, 0x4d6b2f, TRATT_DOOR.x - 1.6, 0, TRATT_DOOR.z, { edges: false }).castShadow = false;
    addHit(2.4, 3.6, 3.4, TRATT_DOOR.x - 0.6, 1.8, TRATT_DOOR.z, { type: 'tratt' });
  })();
  function drawUpgrades() {
    decor.waiting.visible = !!H.up.waiting;
    decor.lounge.visible = !!H.up.lounge;
    cargoGroup.visible = !!H.up.cargo;
    lifts[1].g.visible = !!H.up.elev2; decor.plant2.visible = !H.up.elev2;
    decor.conc.visible = H.staff.concierge > 0; decor.sky.visible = !!H.up.skyview;
    tiles.forEach((t, i) => { t.visible = !!openTier(i); });
    decor.washer.clear();
    const n = H.up.washer ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? WASHER.x : WASHER.x - 0.7 + i * 1.4;
      k.S.box(decor.washer, 1.4, 1.4, 1.2, C.paper, x, 0, WASHER.z - 0.7);
      const w = k.cyl(decor.washer, 0.42, 0.42, 0.08, 0x60a5fa, x, 0.7, WASHER.z, 16, { edges: false });
      w.rotation.x = Math.PI / 2; w.position.y = 0.7;
    }
  }
  drawUpgrades();
  function drawLinen() {
    decor.linen.clear();
    const n = Math.min(8, Math.ceil(H.linen / 2));
    for (let i = 0; i < n; i++) k.S.box(decor.linen, 0.9, 0.16, 0.6, C.paper, CLOSET.x - 0.2, 0.42 + i * 0.17, CLOSET.z - 0.8, { edges: i === n - 1 });
    decor.binPile.scale.y = 0.2 + Math.min(1, H.dirtyLinen / 8) * 1.6;
    decor.binPile.visible = H.dirtyLinen > 0;
  }
  drawLinen();
  const washer = { n: 0, t: 0 }; // a running wash cycle
  const washerTag = label('', 'sb');
  washerTag.position.set(WASHER.x, 2.4, WASHER.z);
  world.add(washerTag);
  const linenTag = label('', 'sb');
  linenTag.position.set(CLOSET.x - 0.2, 2.2, CLOSET.z - 0.8);
  world.add(linenTag);

  // ---------- people ----------
  function person(shirt, opts = {}) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    const small = opts.kid ? 0.72 : 1;
    body.scale.setScalar(small);
    k.S.box(body, 0.22, 0.8, 0.26, opts.pants ?? 0x1f2937, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, opts.pants ?? 0x1f2937, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    if (opts.tie) k.S.box(body, 0.1, 0.5, 0.04, C.red, 0, 1.05, 0.2, { edges: false });
    if (opts.vest) k.S.box(body, 0.66, 0.5, 0.4, opts.vest, 0, 1.08, 0, { edges: false });
    k.S.ball(body, 0.31, opts.skin ?? 0xe0ac69, 0, 1.92, 0);
    if (opts.hat === 'sun') k.S.cyl(body, 0.5, 0.5, 0.05, C.tan, 0, 2.12, 0, 12);
    if (opts.hat === 'pill') k.S.cyl(body, 0.24, 0.24, 0.3, opts.hatCol ?? C.red, 0, 2.1, 0, 10);
    if (opts.hat === 'cap') k.S.cyl(body, 0.3, 0.3, 0.14, opts.hatCol ?? C.paper, 0, 2.12, 0, 10);
    bakeStatic(body);
    g.userData.body = body;
    return g;
  }
  function bag(g) { const b = k.box(g, 0.42, 0.55, 0.24, C.purple, 0.56, 0, 0); g.userData.bag = b; return b; }
  const SKINS = [0xe0ac69, 0xc68642, 0xf1c27d, 0x8d5524];

  // an entity is anything that walks around: guests and workers
  const ents = [];
  function makeEnt(mesh, pos, speed, extra = {}) {
    const e = { mesh, speed, dt: 0, task: null, todo: [], up: false, ...extra };
    mesh.position.copy(pos);
    scene.add(mesh);
    ents.push(e);
    return e;
  }
  function removeEnt(e) {
    scene.remove(e.mesh);
    if (e.tag) e.tag.element.remove();
    const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1);
  }
  const hide = e => { e.mesh.visible = false; e.up = true; };
  const show = (e, at) => { e.mesh.visible = true; e.up = false; if (at) e.mesh.position.copy(at); };

  function step(obj, target, dist) {
    const dx = target.x - obj.position.x, dz = target.z - obj.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.04) return true;
    const m = Math.min(dist, d);
    obj.position.x += (dx / d) * m; obj.position.z += (dz / d) * m;
    obj.rotation.y = Math.atan2(dx, dz);
    return m >= d;
  }
  // task helpers: a task is a generator that yields "am I done yet?" checks
  // behind the reception desk (the staff side and the laundry corner): anyone walking past goes round the desk's front corner, never through it
  const BACK = { x0: -9.6, x1: -0.7, z0: -10.5, z1: -3.6 }, DESK_CORNER = V(-0.2, -3.0);
  const inBack = (x, z) => x > BACK.x0 && x < BACK.x1 && z > BACK.z0 && z < BACK.z1;
  const crossesBack = (a, b) => { for (let i = 1; i < 20; i++) { const t = i / 20; if (inBack(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return true; } return false; };
  function* walk(e, p) {
    const at = e.mesh.position;
    if (!inBack(at.x, at.z) && !inBack(p.x, p.z) && crossesBack(at, p)) yield () => step(e.mesh, DESK_CORNER, e.speed * e.dt);
    yield () => step(e.mesh, p, e.speed * e.dt);
  }
  function* work(e, dur, onTick) { let t = 0; yield () => { t += e.dt; onTick?.(t / dur); e.working = true; return t >= dur; }; e.working = false; }

  // ---------- elevators ----------
  // riders wait in one line for whichever car opens first
  const lift = { waiting: [], calls: [] };
  const cars = lifts.map(l => ({ x: l.x, state: 'open', t: 0, dur: 0, board: 0, up: [], down: [], max: 1 }));
  const nCars = () => (H.up.elev2 ? 2 : 1);
  const waitX = () => (H.up.elev2 ? (ELEV.x + ELEV2.x) / 2 : ELEV_WAIT.x);
  const carCap = () => CAR_CAP[H.up.cars];
  const floorT = () => FLOOR_T[H.up.motors];
  // ask for a ride up from the lobby (rider is already standing at the doors)
  function callUp(e, floor, seats = 1) { const r = { e, floor, seats, arrived: false }; lift.waiting.push(r); return r; }
  // ask for a ride down from a floor
  function callDown(e, floor, seats = 1) { const r = { e, floor, seats, arrived: false }; lift.calls.push(r); return r; }
  function updateCar(car, dt) {
    if (car.state === 'open') {
      if (!lift.waiting.length && !lift.calls.length) { car.board = 0; return; }
      car.board += dt;
      if (car.board < 1.2) return;
      // board as many lobby riders as fit, then pick up calls on the way back down
      let room = carCap();
      car.up = [];
      for (const r of [...lift.waiting]) {
        if (r.seats > room) continue;
        room -= r.seats; car.up.push(r);
        lift.waiting.splice(lift.waiting.indexOf(r), 1);
        hide(r.e);
      }
      room = carCap();
      car.down = [];
      for (const r of [...lift.calls]) {
        if (r.seats > room) continue;
        room -= r.seats; car.down.push(r);
        lift.calls.splice(lift.calls.indexOf(r), 1);
      }
      if (!car.up.length && !car.down.length) { car.board = 0; return; }
      const stops = new Set([...car.up, ...car.down].map(r => r.floor));
      car.max = Math.max(...stops);
      car.dur = car.max * floorT() * 2 + stops.size * 0.8;
      car.t = 0; car.state = 'trip'; car.board = 0;
      stats.rides++;
    } else {
      car.t += dt;
      if (car.up.length && car.t >= car.dur / 2) { for (const r of car.up) r.arrived = true; car.up = []; }
      if (car.t >= car.dur) {
        car.down.forEach((r, i) => { show(r.e, V(car.x - 0.8 + (i % 3) * 0.8, ELEV.z + 0.6)); r.arrived = true; });
        car.down = [];
        car.state = 'open';
      }
    }
  }
  const carFloor = car => {
    if (car.state === 'open') return 0;
    const half = car.dur / 2, x = car.t < half ? car.t / half : (car.dur - car.t) / half;
    return Math.max(0, Math.round(x * car.max));
  };
  // staff go up and down by the cargo elevator if there is one, or share the guest car
  function* goUp(e, floor, seats = 1) {
    if (H.up.cargo) {
      yield* walk(e, CARGO);
      hide(e);
      let t = 0; yield () => (t += e.dt) >= floor * CARGO_FT + 0.6;
    } else {
      yield* walk(e, V(waitX() + (Math.random() - 0.5) * 2, ELEV_WAIT.z));
      const r = callUp(e, floor, seats);
      yield () => r.arrived;
    }
  }
  function* goDown(e, floor, seats = 1) {
    if (H.up.cargo) {
      let t = 0; yield () => (t += e.dt) >= floor * CARGO_FT + 0.6;
      show(e, V(CARGO.x, CARGO.z + 0.6));
    } else {
      const r = callDown(e, floor, seats);
      yield () => r.arrived;
    }
  }

  // ---------- the front desk ----------
  const spots = SPOT_X.map((x, i) => ({ i, staff: V(x, STAFF_Z), front: V(x, FRONT_Z), by: null, guest: null }));
  let queue = [];
  const queueCap = () => QUEUE + (H.up.waiting ? WAIT_SEATS : 0);
  const SEATS = [V(-11.6, 0.9), V(-11.6, 1.8), V(-11.6, 2.7), V(-10.1, 6.6), V(-9.2, 6.6), V(-8.3, 6.6)];
  const slotPos = i => (i >= QUEUE && H.up.waiting && SEATS[i - QUEUE]) || V(-5 + (i % 2) * 0.2, -1.6 + Math.min(i, 9) * 1.15);
  const freeIn = (a, b) => { for (let i = a; i < b; i++) if (rooms[i].s === 'clean') return i; return -1; };
  // deluxe guests want a deluxe room but will settle for a standard one; everyone else books standard
  // a guest takes the best tier they asked for that has a clean room, trading down if they must
  // and when their own tier is full they are upgraded to any free room above it (never the Penthouse, kept for celebrities)
  const TRADE = { ph: ['ph', 'suite', 'dlx', 'std'], suite: ['suite', 'dlx', 'std'], dlx: ['dlx', 'std', 'suite'], std: ['std', 'dlx', 'suite'] };
  const soonIn = (a, b) => { for (let i = a; i < b; i++) if (rooms[i].s === 'dirty' || rooms[i].s === 'cleaning' || rooms[i].s === 'due') return true; return false; };
  const PATIENT_FOR_TIER = 30; // seconds a deluxe or suite guest waits for their own kind of room before taking another
  const roomFor = g => {
    const want = g.want || 'std';
    const own = freeIn(...TIER_RANGE[want]);
    if (own >= 0) return own;
    if (want !== 'std' && !g.out && (g.waitT || 0) < PATIENT_FOR_TIER && soonIn(...TIER_RANGE[want])) return -1;
    for (const t of TRADE[want]) { const i = freeIn(...TIER_RANGE[t]); if (i >= 0) return i; }
    return -1;
  };
  const wantOf = t => (H.up.penthouse && t.ph ? 'ph' : H.up.luxury && Math.random() < (t.suite || 0) ? 'suite' : H.up.deluxe && Math.random() < t.lux ? 'dlx' : 'std');
  // the first guest in line the desk can help: check-outs always, check-ins only with a clean room
  const serviceable = () => queue.find(g => g.out || roomFor(g) >= 0);
  function* serve(w, spot) {
    yield* walk(w, spot.staff);
    w.mesh.rotation.y = 0;
    const g = serviceable();
    if (!g) return;
    queue.splice(queue.indexOf(g), 1);
    g.spot = spot; spot.guest = g;
    if (!g.out) { g.room = roomFor(g); rooms[g.room].s = 'occ'; rooms[g.room].n = g.nights; }
    yield () => g.ready || g.gone;
    if (!g.gone) yield* work(w, g.out ? CHECKOUT : CHECKIN, p => { g.prog = p; });
    g.done = true; spot.guest = null;
  }
  // a receptionist works one desk spot all day
  function* receptionist(w, spot) {
    for (;;) {
      yield* walk(w, spot.staff);
      w.mesh.rotation.y = 0;
      yield () => !!serviceable() && !spot.guest;
      yield* serve(w, spot);
    }
  }

  // ---------- guests ----------
  let spawnT = 3;
  const typeOf = () => {
    // honeymooners come once there are suites; a celebrity only when the Penthouse is free
    const w = t => (t.needs === 'luxury' ? (H.up.luxury ? 2 : 0) : t.needs === 'ph' ? (H.up.penthouse && rooms[PH].s === 'clean' && !ents.some(e => e.type === 'celebrity') ? 0.5 : 0) : t.w);
    let r = Math.random() * Object.values(GUESTS).reduce((a, t) => a + w(t), 0);
    for (const [id, t] of Object.entries(GUESTS)) { r -= w(t); if (r <= 0) return id; }
    return 'tourist';
  };
  function guestMesh(type) {
    const t = GUESTS[type];
    const g = new THREE.Group();
    for (let j = 0; j < t.size; j++) {
      const kid = type === 'family' && j === 2;
      const p = person(j ? (type === 'couple' || type === 'honeymoon' ? 0x8b5cf6 : kid ? C.gold : 0x60a5fa) : t.shirt, { kid, tie: t.tie && j === 0, hat: t.hat, skin: SKINS[(j + type.length) % 4] });
      p.position.set((j - (t.size - 1) / 2) * 0.7, 0, j === 2 ? 0.5 : 0);
      g.add(p);
      if (j === 0) bag(p);
    }
    g.userData.body = g.children[0].userData.body;
    return g;
  }
  function makeGuest(type, out, room) {
    const t = GUESTS[type];
    const g = makeEnt(guestMesh(type), out ? ELEV : DOOR, 2.6, {
      guest: true, type, out, room, want: out ? 'std' : wantOf(t), patience: 1, nights: rand(...t.nights), drain: t.drain,
      bags: true, spot: null, ready: false, done: false, prog: 0, gone: false });
    g.tag = label('', 'sb');
    g.tag.position.set(0, 2.9, 0);
    g.mesh.add(g.tag);
    g.hit = addHit(1.8, 2.4, 1.4, 0, 1.2, 0, { type: 'guest', g });
    g.mesh.add(g.hit);
    if (out) hide(g); // they start upstairs
    return g;
  }
  function dropGuest(g) {
    g.gone = true;
    hits = hits.filter(h => h !== g.hit);
    const qi = queue.indexOf(g); if (qi >= 0) queue.splice(qi, 1);
    removeEnt(g);
  }
  // every room has a guest staying in it: anyone waiting to check in goes elsewhere (no harm to the rating)
  const hotelFull = () => { for (let i = 0; i < nRooms(); i++) if (rooms[i].s !== 'occ') return false; return true; };
  const lobbyDrain = () => (H.up.lounge ? 0.6 : 1) * (trouble && !trouble.handled ? 1.5 : 1); // a troublemaker upsets everyone
  // one line, in the order people arrived: nobody walks off to another spot when rooms change.
  // The desk calls the first guest it can help, so someone waiting for their kind of room keeps their place.
  const lineOrder = () => queue;
  function* waitInLine(g) {
    queue.push(g);
    yield () => {
      if (g.spot) return true;
      if (!g.out && hotelFull()) { g.full = true; return true; }
      const i = queue.indexOf(g);
      g.waitT = (g.waitT || 0) + g.dt;
      const seated = i >= QUEUE && H.up.waiting;
      step(g.mesh, slotPos(i), g.speed * g.dt);
      g.waitingRoom = !g.out && roomFor(g) < 0;
      g.patience -= g.dt * g.drain * (seated ? 0.6 : 1) * (g.waitingRoom ? (online() ? 0.25 : 0.7) : 1) * lobbyDrain() * (H.staff.doorman ? 0.9 : 1) / (g.out ? 90 : 42);
      if (!g.out && g.patience <= 0) return true;
      g.patience = Math.max(0, g.patience);
      return false;
    };
  }
  function* guestIn(g) {
    yield* walk(g, INSIDE);
    if (!g.out && hotelFull()) {
      stats.full++;
      popup(g.mesh.position, 'Hotel full', 'bad');
      yield* walk(g, DOOR); dropGuest(g); return;
    }
    if (lineOrder().length >= queueCap()) {
      stats.turned++;
      popup(g.mesh.position, 'No room in line', 'bad');
      yield* walk(g, DOOR); dropGuest(g); return;
    }
    yield* waitInLine(g);
    if (!g.spot && g.full) { // every room is taken: they go elsewhere, and the rating doesn't suffer
      stats.full++;
      popup(g.mesh.position, 'Hotel full', 'bad');
      const qi = queue.indexOf(g); if (qi >= 0) queue.splice(qi, 1);
      yield* walk(g, DOOR); dropGuest(g); return;
    }
    if (!g.spot) { // gave up
      stats.lost++;
      S.rep = Math.max(1, S.rep - 0.03);
      popup(g.mesh.position, 'Left upset', 'bad');
      const qi = queue.indexOf(g); if (qi >= 0) queue.splice(qi, 1);
      yield* walk(g, DOOR); dropGuest(g); game.refresh(); return;
    }
    yield* walk(g, g.spot.front);
    g.mesh.rotation.y = Math.PI;
    g.ready = true;
    yield () => g.done;
    const room = rooms[g.room];
    stats.checkins++; tally();
    // a deluxe guest put in a standard room is let down
    const RANK = { std: 0, dlx: 1, suite: 2, ph: 3 };
    const settled = RANK[tierOf(g.room)] < RANK[g.want || 'std'];
    room.mood = g.patience * (settled ? 0.75 : 1); room.stay = g.nights; room.bell = 0; room.type = g.type;
    if (settled) stats.settled = (stats.settled || 0) + 1; // took a lesser room: counted, without a red popup over the desk
    // a free bellhop takes the bags
    const bh = bellhops.find(b => !b.job);
    if (bh) {
      bh.job = g; g.bellBy = bh;
      yield () => !g.bags;
      room.bell = 1;
    }
    // the concierge sells most guests a city tour on their way up
    const cg = concs[0];
    if (cg && Math.random() < (g.type === 'business' ? 0.35 : 0.7) && !cg.busy) {
      cg.busy = true;
      yield* walk(g, V(CONC.x + 1.3, CONC.z + 0.2));
      g.mesh.rotation.y = -Math.PI / 2;
      let t = 0; yield () => (t += g.dt) >= 2.2;
      cg.busy = false;
      const fee = TOUR[g.type] || 12;
      S.cash += fee; stats.tours += fee;
      if (!active) game.income?.(fee, 'Hotel');
      // the concierge also books Aquarium tickets: the party heads over there during their stay
      const aq = game.aquarium?.(), th = game.theater?.(), r = Math.random();
      if (aq && (!th ? r < 0.75 : r < 0.45)) { aq.sendGuests(GUESTS[g.type]?.size || 1, 'hotel'); stats.toAquarium = (stats.toAquarium || 0) + 1; }
      // and movie tickets at the Grand Movie Theater
      else if (th && r < 0.85) { th.sendGuests(GUESTS[g.type]?.size || 1, 'hotel'); stats.toTheater = (stats.toTheater || 0) + 1; }
    }
    yield* walk(g, V(waitX() + (Math.random() - 0.5) * 2.4, ELEV_WAIT.z + Math.random() * 1.2));
    const r = callUp(g, floorOf(g.room), g.bags ? 2 : 1);
    yield () => { g.patience = Math.max(0, g.patience - g.dt * lobbyDrain() / 120); return r.arrived; };
    room.mood = (room.mood + g.patience) / 2;
    dropGuest(g);
  }
  function* guestOut(g) {
    hide(g);
    const r = callDown(g, floorOf(g.room), 2);
    yield () => r.arrived;
    yield* walk(g, slotPos(queue.length)); // round the desk, not through the office behind it
    yield* waitInLine(g);
    yield* walk(g, g.spot.front);
    g.mesh.rotation.y = Math.PI;
    g.ready = true;
    yield () => g.done;
    const room = rooms[g.room];
    const tip = Math.round(rateOf(g.room) * room.stay * 0.2 * (0.3 + room.mood * 0.7) * (0.5 + g.patience * 0.5) * (room.bell ? 1.15 : 1));
    S.cash += tip; stats.tips += tip;
    if (!active) game.income?.(tip, 'Hotel');
    if (tip) popup(g.mesh.position, `Tip +${money(tip)}`, 'good');
    if (room.mood > 0.55 && g.patience > 0.4) S.rep = Math.min(5, S.rep + 0.006);
    stats.sat += room.mood * 0.6 + g.patience * 0.4; stats.satN++;
    if (g.type === 'celebrity') { // a celebrity's review moves the whole city
      const good = room.mood > 0.6 && g.patience > 0.4;
      S.rep = Math.max(1, Math.min(5, S.rep + (good ? 0.15 : -0.1)));
      popup(V(g.mesh.position.x, g.mesh.position.z - 1), good ? 'Celebrity rave review! +0.15 rep' : 'Celebrity complained: -0.1 rep', good ? 'good' : 'bad');
    }
    Object.assign(room, { s: 'dirty', n: 0, stay: 0 });
    stats.checkouts++;
    game.refresh();
    yield* walk(g, INSIDE);
    yield* walk(g, DOOR);
    dropGuest(g);
  }
  function spawnGuest(type) {
    const g = makeGuest(type || typeOf(), false, -1);
    g.task = guestIn(g);
  }
  // check-outs: everyone due out today comes down sometime in the morning
  let outPlan = [], plannedDay = -1, dayClock = 0;
  // online reservations (with the General Store): exactly as many guests come as there are rooms free today
  const ONLINE_COST = 40000;
  const online = () => !!H.up.online && !!game.isUnlocked?.('giftshop'); // bought in Upgrades once the General Store is open
  let booked = Infinity, arrived = 0;
  function planCheckouts() {
    plannedDay = S.day; dayClock = 0;
    arrived = 0; booked = rooms.filter((r, i) => i < nRooms() && r.s !== 'occ').length;
    outPlan = rooms.map((r, i) => (r.s === 'due' ? { i, at: 3 + Math.random() * (CHECKOUT_BY - 3) } : null)).filter(Boolean);
  }
  function arrivalGap() {
    const st = H.staff;
    const perDay = (6 + 2.5 * st.receptionist + 1.5 * st.bellhop + 1.6 * S.rep + (H.up.lounge ? 2 : 0) + (H.up.waiting ? 1 : 0)
      + 1.5 * (H.stars - 2) + (H.up.deluxe ? 5 : 0) + (H.up.luxury ? 3 : 0))
      * (S.city?.adDays > 0 ? 1.25 : 1) * (S.city?.festival > 0 ? 1.5 : 1);
    const free = rooms.filter(r => r.s === 'clean').length + 0.5 * rooms.filter(r => r.s === 'dirty' || r.s === 'cleaning').length;
    const roomFactor = Math.max(0.15, Math.min(1, free / 6));
    return (150 / Math.max(0.5, perDay * roomFactor)) * (0.6 + Math.random() * 0.8);
  }

  // ---------- workers ----------
  // the hotel manager (once hired) fills whichever gap is open; until then they stay out of sight
  const player = makeEnt(person(0x312e81, { vest: 0x1e1b4b, pants: 0x111827, tie: true }), V(-1, -6), 4.6, { name: 'Manager' });
  const youTag = label('Manager', 'ytag mgr');
  const trainYou = () => { if (H.staff.manager) show(player); else hide(player); };
  youTag.position.set(0, 2.8, 0);
  player.mesh.add(youTag);
  const receps = [], maids = [], dmaids = [], bellhops = [], laundry = [], concs = [], runners = [], guards = [];
  let orders = []; // room-service orders waiting for a runner
  function spawnStaff(id) {
    if (id === 'receptionist') {
      const spot = spots[receps.length];
      const w = makeEnt(person(0x1e3a5f, { vest: C.gold, pants: 0x111827 }), spot.staff, 4, { name: 'Receptionist' });
      spot.by = w; receps.push(w);
      w.task = receptionist(w, spot);
    }
    if (id === 'dmaid') {
      const w = makeEnt(person(0x1e1b4b, { pants: 0x1e1b4b, vest: C.gold, hat: 'cap', hatCol: C.gold }), V(CLOSET.x + 0.4 + dmaids.length * 0.8, CLOSET.z + 1.8), 3.6, { name: 'Deluxe maid' });
      w.home = w.mesh.position.clone(); dmaids.push(w);
      w.task = maidLoop(w, true);
    }
    if (id === 'maid') {
      const w = makeEnt(person(0x0f766e, { pants: 0x0f766e, hat: 'cap', hatCol: C.paper }), V(CLOSET.x + maids.length * 0.8, CLOSET.z + 1), 3.6, { name: 'Maid' });
      w.home = w.mesh.position.clone(); maids.push(w);
      w.task = maidLoop(w);
    }
    if (id === 'bellhop') {
      const w = makeEnt(person(C.red, { hat: 'pill', hatCol: C.red, pants: 0x111827 }), V(BELL.x + bellhops.length * 0.8, BELL.z), 4.2, { name: 'Bellhop', job: null });
      w.home = w.mesh.position.clone(); bellhops.push(w);
      w.task = bellLoop(w);
    }
    if (id === 'concierge') {
      const w = makeEnt(person(0x1e3a5f, { vest: 0x0f766e, pants: 0x111827, tie: true }), V(CONC.x - 0.9, CONC.z), 3.8, { name: 'Concierge', busy: false });
      w.mesh.rotation.y = Math.PI / 2;
      concs.push(w);
    }
    if (id === 'runner') {
      const w = makeEnt(person(C.paper, { vest: 0x7f1d1d, pants: 0x111827 }), V(RS_HOME.x - runners.length * 0.8, RS_HOME.z), 4.2, { name: 'Runner' });
      w.home = w.mesh.position.clone(); runners.push(w);
      w.task = runnerLoop(w);
    }
    if (id === 'doorman') {
      const w = makeEnt(person(0x7f1d1d, { vest: C.gold, pants: 0x111827, hat: 'pill', hatCol: 0x7f1d1d }), V(DOOR.x - 1.6, DOOR.z - 1.4), 3.6, { name: 'Doorman' });
      w.mesh.rotation.y = 0;
    }
    if (id === 'security') {
      const w = makeEnt(person(0x111827, { pants: 0x111827, hat: 'cap', hatCol: 0x111827 }), V(DOOR.x + 1.8, DOOR.z - 2.2), 4, { name: 'Security' });
      w.home = w.mesh.position.clone(); guards.push(w);
      w.task = guardLoop(w);
    }
    if (id === 'butler') {
      const w = makeEnt(person(0x111827, { vest: C.paper, pants: 0x111827, tie: true }), V(ELEV2.x + 1.4, ELEV_WAIT.z), 3.6, { name: 'Butler' });
      w.mesh.rotation.y = 0;
    }
    if (id === 'hk') {
      const w = makeEnt(person(0x0f766e, { vest: C.paper, pants: 0x0f766e, tie: true }), V(CLOSET.x - 1.4, CLOSET.z + 1.4), 3.6, { name: 'Housekeeping lead' });
      w.mesh.rotation.y = 0;
    }
    if (id === 'manager') trainYou();
    if (id === 'laundry') {
      const w = makeEnt(person(0x93c5fd, { pants: 0x475569 }), V(BIN.x + 1, BIN.z + 1.4), 3.6, { name: 'Laundry' });
      w.home = w.mesh.position.clone(); laundry.push(w);
      w.task = laundryLoop(w);
    }
  }
  // clean a room: take fresh linen, go up, make the room, come down, drop the dirty linen in the bin
  function nextDirty(fancy = false) {
    const ok = (r, j) => r.s === 'dirty' && !roomBy[j] && (!fancy || tierOf(j) !== 'std');
    const rush = rooms.findIndex((r, j) => r.rush && ok(r, j)); // a room you picked on the board goes first
    return rush >= 0 ? rush : rooms.findIndex(ok);
  }
  function* cleanRoom_(w, i, dur) {
    const room = rooms[i];
    roomBy[i] = w;
    yield* walk(w, V(CLOSET.x - 0.2, CLOSET.z - 0.1));
    if (H.linen <= 0) { roomBy[i] = null; if (w === player) toast('No clean linen: load the washer'); return; }
    H.linen--; drawLinen();
    yield* goUp(w, floorOf(i));
    room.s = 'cleaning'; roomProg[i] = 0;
    yield* work(w, dur * (isPH(i) ? PH_CLEAN : isSuite(i) ? SUITE_CLEAN : isDeluxe(i) ? DELUXE_CLEAN : 1) * (w !== player && H.staff.hk ? 0.8 : 1), p => { roomProg[i] = p; });
    room.s = 'clean'; roomBy[i] = null; room.rush = false;
    stats.cleaned++;
    yield* goDown(w, floorOf(i));
    yield* walk(w, V(BIN.x, BIN.z + 0.7));
    H.dirtyLinen++; drawLinen();
  }
  function* maidLoop(w, fancy = false) {
    for (;;) {
      yield* walk(w, w.home);
      w.mesh.rotation.y = Math.PI;
      yield () => nextDirty(fancy) >= 0 && H.linen > 0;
      const i = nextDirty(fancy); // another maid may have taken the last one since we looked
      if (i >= 0) yield* cleanRoom_(w, i, CLEAN_MAID * (fancy ? 0.75 : 1));
    }
  }
  function* bellLoop(w) {
    for (;;) {
      yield* walk(w, w.home);
      yield () => !!w.job;
      const g = w.job;
      yield* walk(w, V(g.mesh.position.x + 0.9, g.mesh.position.z + 0.4));
      yield* work(w, 0.8);
      g.bags = false;
      const b = g.mesh.children[0]?.userData.bag; if (b) b.visible = false;
      const carry = bag(w.mesh);
      const floor = floorOf(g.room);
      yield* goUp(w, floor, 2);
      yield* work(w, 1.5);
      carry.visible = false;
      yield* goDown(w, floor, 1);
      w.mesh.remove(carry);
      w.job = null;
    }
  }
  // room service: fetch the plate at the Trattoria archway, take it up, bill the room
  function* runnerLoop(w) {
    for (;;) {
      yield* walk(w, w.home);
      w.mesh.rotation.y = Math.PI;
      yield () => orders.length > 0;
      const o = orders.shift();
      if (!o) continue;
      yield* walk(w, RS_PICK);
      w.mesh.rotation.y = Math.PI / 2;
      w.label = 'Waiting for the kitchen';
      yield* work(w, 4);
      w.label = '';
      const tray = k.box(w.mesh, 0.7, 0.08, 0.5, C.steel, 0, 1.35, 0.45);
      k.S.cyl(tray, 0.22, 0.22, 0.25, C.paper, 0, 0.05, 0, 10);
      const floor = floorOf(o.i);
      yield* goUp(w, floor);
      yield* work(w, 1.2);
      w.mesh.remove(tray);
      const room = rooms[o.i];
      if (room.s === 'occ' || room.s === 'due') {
        const bill = Math.round(o.price * RS_MARKUP);
        S.cash += bill; stats.rs += bill; stats.rsN++;
        if (!active) game.income?.(bill, 'Hotel');
        room.mood = Math.min(1, room.mood + 0.1);
      }
      yield* goDown(w, floor);
    }
  }
  function orderRoomService(dt) {
    if (!runners.length || !S.trattoria?.open || orders.length >= 4 + runners.length * 2) return;
    const kitchen = game.trattoria?.();
    if (!kitchen?.roomService) return;
    rooms.forEach((r, i) => {
      if (r.s !== 'occ' || orders.some(o => o.i === i)) return;
      const want = (r.type === 'business' ? 1.4 : r.type === 'honeymoon' ? 1.8 : r.type === 'couple' ? 1.2 : 0.8) * (isSuite(i) ? 2.2 : isDeluxe(i) ? 1.5 : 1);
      if (Math.random() > dt * want / 160) return;
      const d = kitchen.roomService();
      if (!d) return;
      orders.push({ i, ...d });
    });
  }
  // ---------- the Skyview: day visitors ride all the way up ----------
  const roofFloor = () => topFloor() + 1;
  let skyT = 8;
  function* skyVisit(v) {
    yield* walk(v, INSIDE);
    if (lift.waiting.length > 8) { stats.skyLost++; popup(v.mesh.position, 'Line too long', 'bad'); yield* walk(v, DOOR); dropGuest(v); return; }
    const fee = SKY_TICKET * v.size;
    S.cash += fee; stats.sky += fee;
    if (!active) game.income?.(fee, 'Hotel');
    popup(v.mesh.position, `Skyview +${money(fee)}`, 'good');
    yield* walk(v, V(waitX() + (Math.random() - 0.5) * 2.4, ELEV_WAIT.z + 0.4 + Math.random()));
    const up = callUp(v, roofFloor(), v.size);
    yield () => up.arrived;
    let t = 0; yield () => (t += v.dt) >= SKY_STAY;
    const down = callDown(v, roofFloor(), v.size);
    yield () => down.arrived;
    yield* walk(v, INSIDE);
    yield* walk(v, DOOR);
    dropGuest(v);
  }
  function spawnVisitor() {
    const size = Math.random() < 0.5 ? 1 : 2;
    const g = new THREE.Group();
    for (let j = 0; j < size; j++) {
      const p = person(SHIRTS_SKY[(Math.random() * SHIRTS_SKY.length) | 0], { skin: SKINS[(Math.random() * 4) | 0], hat: Math.random() < 0.3 ? 'sun' : undefined });
      p.position.set((j - (size - 1) / 2) * 0.7, 0, 0);
      g.add(p);
    }
    g.userData.body = g.children[0].userData.body;
    const v = makeEnt(g, DOOR, 2.8, { guest: true, visitor: true, size, out: false, room: -2, patience: 1, gone: false });
    v.task = skyVisit(v);
  }
  const SHIRTS_SKY = [0x0ea5e9, 0x84cc16, 0xf43f5e, 0xa855f7, 0xf59e0b];
  function* loadWasher(w) {
    yield* walk(w, V(BIN.x, BIN.z + 0.7));
    yield* work(w, 0.6);
    yield* walk(w, V(WASHER.x, WASHER.z + 0.9));
    if (washer.n || !H.dirtyLinen) return;
    yield* work(w, 0.8);
    const n = Math.min(H.dirtyLinen, WASH.load[H.up.washer]);
    H.dirtyLinen -= n; washer.n = n; washer.t = 0;
    drawLinen();
  }
  function* laundryLoop(w) {
    for (;;) {
      yield* walk(w, w.home);
      yield () => !washer.n && H.dirtyLinen > 0;
      yield* loadWasher(w);
    }
  }
  // ---------- troublemakers: someone loud in the lobby. Security (or you) walks them out ----------
  let troubleT = 90;
  const TROUBLE_SPOT = [V(-2.5, 2.5), V(2.5, 4.5), V(-6, 5.5), V(4.5, 1.5)];
  function spawnTrouble() {
    const g = new THREE.Group(); const p = person(0xdc2626, { skin: SKINS[(Math.random() * 4) | 0], hat: 'cap', hatCol: 0x111827 }); g.add(p);
    g.userData.body = p.userData.body;
    const e = makeEnt(g, DOOR, 3, { name: 'Troublemaker', handled: false, by: null, t: 0 });
    e.tag = label('<div class="sn">&#9888; Troublemaker</div>', 'sb'); e.tag.position.set(0, 2.6, 0); g.add(e.tag);
    e.hit = addHit(1.2, 2.2, 1.2, 0, 1.1, 0, { type: 'trouble' }); g.add(e.hit);
    e.task = (function* () {
      yield* walk(e, TROUBLE_SPOT[(Math.random() * TROUBLE_SPOT.length) | 0]);
      yield () => { e.t += e.dt; e.mesh.userData.body.rotation.z = Math.sin(clockT * 8) * 0.15; return e.handled || e.t > 25; };
      e.mesh.userData.body.rotation.z = 0;
      if (!e.handled) { stats.trouble++; S.rep = Math.max(1, S.rep - 0.05); popup(V(e.mesh.position.x, e.mesh.position.z - 1), 'A troublemaker upset the lobby: -0.05 rep', 'bad'); }
      else popup(V(e.mesh.position.x, e.mesh.position.z - 1), 'Walked out quietly', 'good');
      e.handled = true;
      yield* walk(e, DOOR);
      hits = hits.filter(h => h !== e.hit); removeEnt(e); trouble = null;
    })();
    trouble = e;
  }
  function* walkOut(w) { // a guard (or you) escorts the troublemaker out
    const e = trouble; if (!e || e.handled || e.by) return;
    e.by = w;
    yield* walk(w, V(e.mesh.position.x + 0.8, e.mesh.position.z));
    yield* work(w, 1.5);
    e.handled = true;
  }
  function* guardLoop(w) {
    for (;;) {
      yield* walk(w, w.home); w.mesh.rotation.y = 0;
      yield () => trouble && !trouble.handled && !trouble.by && trouble.t > 1;
      yield* walkOut(w);
    }
  }
  function troubleJob() {
    if (!trouble || trouble.handled) return;
    if (trouble.by) { toast('Someone is already on it'); return; }
    addJob('Walking a troublemaker out', () => walkOut(player));
  }
  // saves from before the opening-crew rule: a venue that was already running gets its missing crew for free, once
  if (!H.crewGift) { if (HOTEL_STAFF.some(s => H.staff[s.id] > 0) || (H.total || 0) > 0) for (const id of ['receptionist', 'maid', 'laundry']) if (!H.staff[id]) H.staff[id] = 1; H.crewGift = 1; }
  for (const s of HOTEL_STAFF) for (let n = 0; n < H.staff[s.id]; n++) spawnStaff(s.id);
  // the opening crew: hired before anything else, and no guest checks in until all three are on
  const CREW = { receptionist: 'a receptionist', maid: 'a maid', laundry: 'a laundry attendant' };
  const crewReady = () => Object.keys(CREW).every(id => H.staff[id] > 0);
  const crewLeft = () => Object.keys(CREW).filter(id => !H.staff[id]).map(id => CREW[id]).join(', ');
  function lockReason(s) {
    if (s && !crewReady() && !(s.id in CREW && !H.staff[s.id])) return 'Hire the opening crew first';
    if (s?.needs === 'trattoria' && !S.trattoria?.open) return 'Needs the Trattoria';
    if (s?.needs === 'luxury' && !H.up.luxury) return 'Needs the Luxury suites';
    if (s?.needs === 'maid' && !H.staff.maid) return 'Needs a maid';
    if (s?.needs === 'deluxe' && !H.up.deluxe) return 'Needs the deluxe floors';
    if (s?.needs === 'all' && HOTEL_STAFF.some(x => x.id !== 'manager' && !H.staff[x.id])) return 'Hire everyone else first';
    return '';
  }

  // ---------- your own to-do list ----------
  // with nothing lined up you fill whichever gap is open: trouble, the desk, the washer, a dirty room
  function autoJob() {
    if (trouble && !trouble.handled && !trouble.by && trouble.t > 1) return { label: 'Walking a troublemaker out', run: () => walkOut(player) };
    if (queue.length && serviceable() && spots.some(s => !s.by && !s.guest)) return { label: 'Working the desk', run: function* () {
      const spot = spots.filter(s => !s.by && !s.guest).sort((a, b) => a.staff.distanceTo(player.mesh.position) - b.staff.distanceTo(player.mesh.position))[0];
      if (!spot) return;
      spot.by = player; yield* serve(player, spot); spot.by = null;
    } };
    if (!washer.n && H.dirtyLinen >= 4 && !laundry.length) return { label: 'Loading the washer', run: () => loadWasher(player) };
    const i = H.linen > 0 ? nextDirty() : -1;
    if (i >= 0) { roomBy[i] = player; return { label: `Cleaning room ${roomName(i)}`, run: function* () { roomBy[i] = null; if (rooms[i].s === 'dirty') yield* cleanRoom_(player, i, CLEAN_YOU); } }; }
    return null;
  }
  function* playerLoop() {
    for (;;) {
      let job = null;
      yield () => !!(H.staff.manager && daytime() && (job = autoJob()));
      player.doing = job.label;
      yield* job.run();
      player.doing = '';
      renderPanel();
    }
  }
  player.task = playerLoop();
  trainYou();
  function addJob(label, run) {
    if (player.todo.length >= 5) { toast('Your to-do list is full'); return false; }
    player.todo.push({ label, run });
    return true;
  }
  function deskJob() {
    const free = spots.filter(s => !s.by);
    if (!free.length) { toast('Your receptionists cover every desk spot'); return; }
    if (!queue.length) { toast('Nobody is waiting at the desk'); return; }
    if (!serviceable()) { toast('No clean rooms: clean one on the room board first'); return; }
    addJob('Working the desk', function* () {
      const spot = spots.filter(s => !s.by && !s.guest).sort((a, b) => a.staff.distanceTo(player.mesh.position) - b.staff.distanceTo(player.mesh.position))[0];
      if (!spot) return;
      spot.by = player;
      yield* serve(player, spot);
      spot.by = null;
    });
  }
  function cleanJob(i) {
    const r = rooms[i];
    if (r.s !== 'dirty' || roomBy[i]) { toast(r.s === 'dirty' ? 'Someone is already on it' : `Room ${roomName(i)} is ${STATE_NAME[r.s].toLowerCase()}`); return; }
    if (H.linen <= 0) { toast('No clean linen: load the washer'); return; }
    if (!H.staff.maid) { toast('Hire a maid to clean rooms'); return; }
    r.rush = true; // the maids do this room next
    toast(`Room ${roomName(i)} is next for the maids`);
    renderPanel();
  }
  function washJob() {
    if (washer.n) { toast(`The washer is running: ${Math.ceil(WASH.time[H.up.washer] - washer.t)}s left`); return; }
    if (!H.dirtyLinen) { toast('No dirty linen to wash yet'); return; }
    addJob('Loading the washer', () => loadWasher(player));
  }

  // ---------- input ----------
  let active = false, trattAsk = 0;
  function buyTratt() {
    if (S.trattoria?.open || S.cash < TRATT_COST) return;
    S.cash -= TRATT_COST;
    game.openTrattoria();
    toast('The Trattoria is open! Walk through the archway on the right');
    renderPanel();
  }
  // a sign over the archway until the Trattoria is bought
  const trattTag = label('', 'sb');
  trattTag.position.set(TRATT_DOOR.x - 0.6, 4.2, TRATT_DOOR.z);
  world.add(trattTag);
  const daytime = () => game.dayRunning?.() ?? true;
  const running0 = () => game.dayInfo?.()?.phase === 'open';
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'tratt') { // the archway: walk through, or buy the Trattoria right here (click twice to confirm)
      if (S.trattoria?.open) { game.goTrattoria(); return; }
      if (S.cash < TRATT_COST) { toast(`The Trattoria costs ${money(TRATT_COST)}: you have ${money(S.cash)}`); return; }
      if (performance.now() - (trattAsk || 0) > 4000) { trattAsk = performance.now(); toast(`Click the archway again to open the Trattoria for ${money(TRATT_COST)}`); return; }
      trattAsk = 0; buyTratt(); return;
    }
    // everything else is your staff's job: clicks just say who handles it
    if (a.type === 'desk' || a.type === 'guest') toast(receps.length ? 'Your receptionists work the desk' : 'Hire a receptionist to check guests in');
    else if (a.type === 'room') toast(maids.length ? 'Your maids clean dirty rooms' : 'Hire a maid to clean rooms');
    else if (a.type === 'washer') toast(laundry.length ? 'Your laundry attendant runs the washer' : 'Hire a laundry attendant to wash linen');
    else if (a.type === 'trouble') toast(guards.length ? 'Security is on it' : 'Hire a security guard to walk troublemakers out');
  }
  const ringGeo = new THREE.RingGeometry(1.0, 1.2, 32); ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) {
    const a = hit?.userData.act;
    ring.visible = !!a && a.type !== 'room';
    if (!ring.visible) return;
    const p = a.type === 'guest' ? a.g.mesh.position : a.type === 'desk' ? V(-5, -3) : a.type === 'tratt' ? V(TRATT_DOOR.x - 1.2, TRATT_DOOR.z) : V(WASHER.x + 0.8, WASHER.z + 0.6);
    ring.position.set(p.x, 0.05, p.z);
  }

  // ---------- popups and toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null || mergePop(pops, pos, text)) return;
    const o = label(text, `pop ${cls}`);
    o.position.set(pos.x, 3.2, pos.z);
    scene.add(o); pops.push({ o, t: 1.4 });
  }
  const toastEl = document.getElementById('htoast');
  let toastT = 0;
  function toast(msg) { if (!active) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.4; }

  // ---------- panel ----------
  let stats;
  const resetStats = () => { stats = { trouble: 0, tours: 0, rs: 0, rsN: 0, sky: 0, skyLost: 0, sat: 0, satN: 0, checkins: 0, checkouts: 0, tips: 0, lost: 0, turned: 0, full: 0, cleaned: 0, rides: 0 }; };
  resetStats();
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  function renderPanel() {
    if (!$('hboard')) return;
    // room board, top floor first
    let html = '';
    for (let f = PH_FLOOR; f >= 1; f--) {
      html += `<span class="hfl">${f}</span>`;
      for (let c = 0; c < perFloor(f); c++) {
        const i = roomAt(f, c), r = rooms[i];
        const claimed = r.s === 'dirty' && roomBy[i];
        html += `<button style="grid-column: span ${isPH(i) ? 6 : isSuite(i) ? 3 : 2}" class="hroom ${r.s}${claimed ? ' claimed' : ''}${isDeluxe(i) ? ' lux' : isSuite(i) ? ' suite' : isPH(i) ? ' ph' : ''}" data-room="${i}" title="Room ${roomName(i)}: ${STATE_NAME[r.s]}${r.s === 'occ' ? `, ${r.n} more night${r.n === 1 ? '' : 's'}` : ''}" aria-label="Room ${roomName(i)}, ${STATE_NAME[r.s]}">${roomName(i)}</button>`;
      }
    }
    $('hboard').innerHTML = html;

    $('hlinen').innerHTML = `<div class="srow"><div class="grow"><b>Clean linen</b> <span class="cnt">${H.linen} / ${linenTotal()}</span>
        <div class="sub">Every room cleaned uses a set. Dirty sets go to the laundry bin</div></div></div>
      <div class="srow"><div class="grow"><b>Washer</b> <span class="cnt">${washer.n ? `washing ${washer.n}` : `${H.dirtyLinen} dirty`}</span>
        <div class="sub">${WASH.load[H.up.washer]} sets per load, ${WASH.time[H.up.washer]}s a cycle${laundry.length ? ' &middot; your attendant loads it' : ''}</div></div>
</div>`;

    $('hstaff').innerHTML = HOTEL_STAFF.map(s => {
      const n = H.staff[s.id], max = s.cost.length, price = s.cost[n];
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lockReason(s) ? `<span class="lockd">${lockReason(s)}</span>` : btn(`data-hire="${s.id}"`, price, `${max > 1 && n ? `${['', '2nd', '3rd', '4th'][n]} &middot; ` : ''}${money(price)}`)}</div>`;
    }).join('');
    $('hstaff').querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.hire); if (m) toast(m); });

    const ups = upList();
    $('hups').innerHTML = ups.map(u => `<div class="srow"><div class="grow"><b>${u.name}</b><div class="sub">${u.sub}</div></div>
      ${u.price == null ? '<span class="hired">Done</span>' : (u.lock || (!crewReady() && 'Hire the opening crew first')) ? `<span class="lockd">${u.lock || 'Hire the opening crew first'}</span>` : btn(`data-up="${u.id}"`, u.price)}</div>`).join('');
    $('hups').querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
      const u = upList().find(x => x.id === b.dataset.up);
      if (!u || u.price == null || u.lock || !crewReady() || S.cash < u.price) return;
      S.cash -= u.price;
      H.up[u.id]++;
      const tier = { deluxe: 'dlx', luxury: 'suite', penthouse: 'ph' }[u.id];
      if (tier) for (let i = TIER_RANGE[tier][0]; i < TIER_RANGE[tier][1]; i++) if (rooms[i].s === 'locked') rooms[i].s = 'clean';
      if (tier) { const have = H.linen + (H.dirtyLinen || 0), t = linenTotal(); if (have < t) H.linen += t - have; } // new rooms come with their linen
      drawUpgrades(); drawLinen();
      if (u.id === 'linen') H.linen += LINEN_STEP;
      drawLinen();
      toast(`${u.name}: done`);
      game.refresh(); game.save(); renderPanel();
    });
    // the hotel's restaurant
    const tr = S.trattoria?.open;
    if ($('htratt')) {
      $('htratt').innerHTML = `<div class="srow"><div class="grow"><b>${tr ? 'Trattoria' : 'Open the Trattoria'}</b>
        <div class="sub">${tr ? 'Italian restaurant and cocktail bar, through the archway on the right' : 'An Italian restaurant with a cocktail bar, for your hotel guests and the town'}</div></div>
        ${tr ? '<button class="hire" id="htgo">Go</button>' : btn('id="htbuy"', TRATT_COST)}</div>`;
      if ($('htgo')) $('htgo').onclick = () => game.goTrattoria();
      if ($('htbuy')) $('htbuy').onclick = buyTratt;
    }
    lastCash = S.cash;
  }
  function upList() {
    const u = H.up;
    return [
      { id: 'waiting', name: 'Waiting area', price: u.waiting ? null : UPS.waiting, sub: `Seats ${WAIT_SEATS} more guests in line; seated guests lose patience slower` },
      { id: 'elev2', name: 'Second guest elevator', price: u.elev2 ? null : ELEV2_COST, sub: 'Two cars share the line: whichever opens first takes the next riders' },
      { id: 'deluxe', name: 'Deluxe floors 11&ndash;15', price: u.deluxe ? null : DELUXE_COST, lock: deluxeLock(),
        sub: `${DELUXE_FLOORS * PER_FLOOR} rooms at ${money(DELUXE_RATE)} a night. Business travelers and couples ask for them; they take longer to clean` },
      { id: 'luxury', name: 'Luxury suites, floors 16&ndash;20', price: u.luxury ? null : LUX_COST, lock: luxuryLock(),
        sub: `${LUX_FLOORS * LUX_PER} suites at ${money(SUITE_RATE)} a night. Honeymooners come for them and order lots of room service; a suite takes a long time to clean` },
      { id: 'penthouse', name: 'The Penthouse, floor 21', price: u.penthouse ? null : PH_COST, lock: phLock(),
        sub: `One room at ${money(PH_RATE)} a night, for celebrities only. A good stay lifts the whole city's reputation; a bad one costs it` },
      { id: 'minibar', name: 'Minibars', price: u.minibar ? null : MINIBAR_COST, sub: `${money(MINIBAR)} more for every occupied room each night` },
      { id: 'skyview', name: 'Skyview roof deck', price: u.skyview ? null : SKYVIEW_COST, lock: u.skyview || game.isUnlocked?.('parking') ? '' : 'Needs the Parking Garage',
        sub: `Day visitors from all over the city buy ${money(SKY_TICKET)} tickets and ride the guest elevators to the roof` },
      { id: 'online', name: 'Online reservations', price: u.online ? null : ONLINE_COST, lock: u.online || game.isUnlocked?.('giftshop') ? '' : 'Needs the General Store',
        sub: 'Guests book ahead online: only as many come as there are rooms free, so nobody is turned away when the hotel is full' },
      { id: 'cargo', name: 'Cargo elevator', price: u.cargo ? null : UPS.cargo, sub: 'Maids and bellhops ride it, leaving the guest car to guests' },
      { id: 'cars', name: 'Bigger elevator car', price: CAR_COST[u.cars] ?? null, sub: `Holds ${carCap()}${u.cars < 2 ? ` &middot; next: ${CAR_CAP[u.cars + 1]}` : ''}` },
      { id: 'motors', name: 'Faster elevator', price: MOTOR_COST[u.motors] ?? null, sub: `${floorT()}s per floor${u.motors < 2 ? ` &middot; next: ${FLOOR_T[u.motors + 1]}s` : ''}` },
      { id: 'lounge', name: 'Lobby lounge', price: u.lounge ? null : UPS.lounge, sub: 'Everyone waiting in the lobby loses patience 40% slower; draws more guests' },
      { id: 'washer', name: 'Industrial washer', price: u.washer ? null : WASHER_COST, sub: `${WASH.load[1]} sets a load in ${WASH.time[1]}s` },
      { id: 'linen', name: 'Fine linen', price: u.linen < LINEN_MAX ? LINEN_COST[u.linen] : null, sub: `${LINEN_STEP} more sets and every night ${LINEN_PCT}% dearer &middot; now ${linenTotal()} sets, nights +${LINEN_PCT * u.linen}%` },
    ];
  }
  function deluxeLock() {
    if (H.up.deluxe) return '';
    if (H.stars < DELUXE_STARS - 0.05) return `Needs ${DELUXE_STARS}&#9733; rating`;
    if (!H.up.elev2) return 'Needs a 2nd elevator';
    return '';
  }
  function phLock() {
    if (H.up.penthouse) return '';
    if (!H.up.luxury) return 'Needs the Luxury suites';
    if (!game.isUnlocked?.('warehouse')) return 'Needs the Food Warehouse';
    if (!H.staff.butler) return 'Needs a butler';
    if (!H.staff.security) return 'Needs a security guard';
    return '';
  }
  function luxuryLock() {
    if (H.up.luxury) return '';
    if (!H.up.deluxe) return 'Needs the Deluxe floors';
    if (!game.isUnlocked?.('aquarium')) return 'Needs the Aquarium';
    if (!S.trattoria?.open) return 'Needs the Trattoria';
    if (!concs.length) return 'Needs a concierge';
    if (!runners.length) return 'Needs room service';
    return '';
  }
  function hire(id) {
    const s = HOTEL_STAFF.find(x => x.id === id);
    const price = s.cost[H.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; H.staff[id]++;
    spawnStaff(id); drawUpgrades();
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Hotel`;
  }
  const jobs = () => HOTEL_STAFF.map(s => ({ ...s, n: H.staff[s.id], price: s.cost[H.staff[s.id]], lock: lockReason(s) }));
  const wages = () => HOTEL_STAFF.reduce((a, s) => a + s.wage * H.staff[s.id], 0);

  let lastCash = null, uiT = 0, lastBoard = '';
  function updatePanel() {
    if (!$('hsum')) return;
    const occ = count('occ') + count('due'), clean = count('clean'), dirty = count('dirty') + count('cleaning');
    $('hday').textContent = `Day ${S.day}`;
    $('hstars').innerHTML = `<span class="hstar">${starText(H.stars)}</span> Hotel rating ${H.stars.toFixed(1)} &middot; the hotel's own score: happy guests, short waits and clean rooms raise it`;
    $('hsum').innerHTML = `<b>${occ}</b> of ${nRooms()} rooms taken &middot; ${clean} clean &middot; ${dirty ? `<b style="color:var(--coral)">${dirty} to clean</b>` : '0 to clean'}`;
    const bill = rooms.reduce((a, r, i) => a + (r.s === 'occ' || r.s === 'due' ? rateOf(i) : 0), 0);
    $('hnight').textContent = `Tonight's room bill: ${money(bill)} (${money(RATE)} a night${H.up.deluxe ? `, deluxe ${money(DELUXE_RATE)}` : ' per room'}${H.up.luxury ? `, suites ${money(SUITE_RATE)}` : ''}${H.up.penthouse ? `, penthouse ${money(PH_RATE)}` : ''})`;
    const waitIn = queue.filter(g => !g.out).length, waitOut = queue.filter(g => g.out).length, noRoom = queue.filter(g => g.waitingRoom).length;
    $('hline').textContent = (game.dayInfo?.()?.phase === 'closing' ? 'Done for today: no new arrivals. The city day ends as soon as the restaurants serve their last tables (it runs fast now) · ' : '') + (running0() && dayClock < CHECKIN_FROM ? `Check-out time · check-in opens in ${Math.ceil(CHECKIN_FROM - dayClock)}s · ` : '') + `${waitIn} checking in, ${waitOut} checking out, ${queue.length} of ${queueCap()} in line${noRoom ? `, ${noRoom} waiting for a clean room` : ''}` + (lift.calls.length ? ` · ${lift.calls.length} waiting upstairs` : '') + (orders.length ? ` · ${orders.length} room-service order${orders.length > 1 ? 's' : ''}` : '') + (online() && booked < Infinity ? ` · Online reservations: ${Math.min(arrived, booked)} of ${booked} booked guests here` : '');
    if ($('hwho')) { const h = whoRows([['Check guests in and out', receps.length ? 'Receptionists' : ''], ['Clean rooms', maids.length ? 'Maids' : ''], ['Load the washer', laundry.length ? 'Laundry attendant' : ''],
      ['Walk out troublemakers', guards.length ? 'Security guard' : ''], ['Carry bags up', bellhops.length ? 'Bellhops' : '!Guests carry their own']]); if ($('hwho').dataset.h !== h) { $('hwho').innerHTML = h; $('hwho').dataset.h = h; } }
    $('hyou').textContent = H.staff.manager ? `Manager: ${player.doing ? player.doing.toLowerCase() : 'keeping an eye on things'}` : (crewReady() ? '' : `Hire your opening crew first: ${crewLeft()}. Guests check in once they are on.`);
    const sig = rooms.map((r, i) => r.s + (roomBy[i] ? 1 : 0)).join('');
    if (S.cash !== lastCash || sig !== lastBoard) { lastBoard = sig; renderPanel(); }
  }

  // ---------- tags ----------
  function guestTag(g) {
    let html = '';
    if (g.mesh.visible) {
      if (g.spot && g.ready && !g.done) html = `<div class="sc">${g.out ? 'Checking out' : 'Checking in'}<div class="bar"><i style="width:${g.prog * 100}%;background:var(--sky)"></i></div></div>`;
      else if (!g.done && !g.spot && queue.includes(g) && (g.patience < 0.6 || g.waitingRoom)) {
        const col = g.patience < 0.3 ? 'var(--coral)' : g.patience < 0.6 ? 'var(--marigold)' : 'var(--jade)';
        html = `<div class="sc">${g.waitingRoom ? `Needs a ${g.want === 'suite' ? 'suite' : g.want === 'ph' ? 'penthouse' : g.want === 'dlx' ? 'deluxe room' : 'clean room'}` : ''}<div class="bar"><i style="width:${g.patience * 100}%;background:${col}"></i></div></div>`;
      }
    }
    g.tag.visible = !!html;
    if (g.tag.element.dataset.h !== html) { g.tag.element.innerHTML = html; g.tag.element.dataset.h = html; }
  }
  function setTag(tag, html) {
    tag.visible = !!html;
    if (tag.element.dataset.h !== html) { tag.element.innerHTML = html; tag.element.dataset.h = html; }
  }

  // ---------- the night: called by the Cantina when the city day ends ----------
  function nightly() {
    // the rating: how today's guests felt, anyone lost, rooms left dirty, and the amenities
    const left = rooms.filter(r => r.s === 'dirty' || r.s === 'cleaning').length / nRooms();
    const before = H.stars;
    if (stats.satN || stats.lost || stats.turned) {
      const sat = stats.satN ? stats.sat / stats.satN : 0.6;
      const amen = 0.2 * H.up.lounge + 0.1 * H.up.waiting + 0.2 * H.up.elev2 + (S.trattoria?.open ? 0.3 : 0)
        + 0.2 * H.up.skyview + 0.2 * H.up.luxury + 0.1 * H.up.minibar + 0.1 * (H.staff.doorman > 0) + 0.1 * (H.staff.security > 0) - (stats.trouble || 0) * 0.3 + (concs.length ? 0.15 : 0) + (runners.length ? 0.15 : 0) + (game.garage?.()?.valet?.() ? 0.1 : 0);
      const today = Math.max(1, Math.min(5, 0.6 + 4.2 * sat - 0.3 * stats.lost - 0.12 * stats.turned - 1.6 * left + amen));
      H.stars = Math.max(1, Math.min(5, H.stars * 0.7 + today * 0.3));
    }
    // anyone still due out is checked out by the night clerk; their room needs cleaning
    for (const r of rooms) if (r.s === 'due') Object.assign(r, { s: 'dirty', n: 0, stay: 0 });
    // the lobby empties: guests still in line are checked in by the night clerk if a room is clean
    for (const g of [...ents.filter(e => e.guest)]) {
      if (!g.visitor && !g.out && g.room < 0) {
        const i = roomFor(g);
        if (i >= 0) { Object.assign(rooms[i], { s: 'occ', n: g.nights, stay: g.nights, mood: g.patience * 0.7, bell: 0 }); stats.checkins++; tally(); }
      }
      dropGuest(g);
    }
    orders = []; concs.forEach(c => { c.busy = false; });
    queue = []; lift.waiting = lift.waiting.filter(r => !r.e.guest); lift.calls = lift.calls.filter(r => !r.e.guest);
    spots.forEach(s => { s.guest = null; if (s.by === player) s.by = null; });
    // rooms taken tonight pay a night; a guest whose last night this is comes down tomorrow
    let nights = 0, bill = 0;
    rooms.forEach((r, i) => { if (r.s === 'occ') { nights++; bill += rateOf(i) + (H.up.minibar ? MINIBAR : 0); r.n--; if (r.n <= 0) r.s = 'due'; } });
    if (H.staff.auditor) bill = Math.round(bill * 1.05);
    bill = Math.round(bill * (1 + LINEN_PCT * H.up.linen / 100)); // guests pay more for fine linen
    S.cash += bill;
    H.best = Math.max(H.best || 0, bill + stats.tips + stats.tours + stats.rs + stats.sky);
    const s = { ...stats, nights, bill, stars: H.stars, starsWas: before };
    resetStats();
    plannedDay = -1;
    game.save();
    if (active) renderPanel();
    return s;
  }

  // ---------- update ----------
  let clockT = 0;
  function update(dt) {
    gkiosk.sync();
    clockT += dt;
    const running = daytime();
    if (!running) dt = 0;
    if (running) {
      if (plannedDay !== S.day) planCheckouts();
      dayClock += dt;
      for (let j = outPlan.length - 1; j >= 0; j--) {
        const o = outPlan[j];
        if (dayClock < o.at) continue;
        outPlan.splice(j, 1);
        if (rooms[o.i].s !== 'due') continue;
        const g = makeGuest(rooms[o.i].type || 'tourist', true, o.i);
        g.task = guestOut(g);
      }
      // new arrivals only while the city is open for business
      if (game.dayInfo?.()?.phase === 'open') {
        spawnT -= dt;
        if (busGuests > 0 && spawnT > 2.5) spawnT = 2.5; // coach riders from the Bus Station come straight over
        // nobody arrives before check-in opens, and arrivals slow down while the lobby is already packed
        const packed = queue.filter(x => !x.out).length >= Math.max(4, queueCap() - 1) && !rooms.some((r, i) => i < nRooms() && r.s === 'clean');
        if (dayClock < CHECKIN_FROM) spawnT = Math.max(spawnT, 0.5);
        else if (spawnT <= 0) { if (packed || !crewReady()) spawnT = 5; else if (online() && (arrived >= booked || lineOrder().length >= queueCap())) spawnT = 2; else { spawnT = arrivalGap(); if (busGuests > 0) busGuests--; arrived++; spawnGuest(); } }
        if (H.up.skyview) {
          skyT -= dt;
          if (skyT <= 0) { skyT = (150 / (9 + 1.5 * S.rep + 2 * H.stars)) * (0.6 + Math.random() * 0.8) * (S.city?.festival > 0 ? 0.6 : 1); spawnVisitor(); }
        }
        orderRoomService(dt);
        troubleT -= dt;
        if (troubleT <= 0) { troubleT = 70 + Math.random() * 80; if (!trouble && H.total >= 20) spawnTrouble(); }
      }
      for (let c = 0; c < nCars(); c++) updateCar(cars[c], dt);
      if (washer.n) {
        washer.t += dt;
        if (washer.t >= WASH.time[H.up.washer]) { H.linen += washer.n; washer.n = 0; washer.t = 0; drawLinen(); if (active) renderPanel(); }
      }
    }
    for (const e of [...ents]) {
      e.dt = dt * (e.pace || 1);
      if (!e.task || dt === 0) continue;
      if (!e.cond) { const n = e.task.next(); if (n.done) { e.task = null; continue; } e.cond = n.value; }
      if (e.cond()) e.cond = null;
      if (e.mesh.visible && e.mesh.userData.body) {
        const p = e.mesh.position, moving = e.lx !== undefined && Math.hypot(p.x - e.lx, p.z - e.lz) > 0.001;
        e.lx = p.x; e.lz = p.z;
        e.mesh.userData.body.position.y = moving ? Math.abs(Math.sin(clockT * 11 + e.mesh.id)) * 0.06 : 0;
        e.mesh.userData.body.rotation.x = e.working ? Math.sin(clockT * 10) * 0.1 : 0;
      }
    }
    if (!active) return;
    // visuals
    for (const e of ents) if (e.guest && e.tag) guestTag(e);
    youTag.visible = player.mesh.visible;
    rooms.forEach((r, i) => tiles[i].material.color.setHex(STATE_COL[r.s]));
    for (let c = 0; c < nCars(); c++) {
      const car = cars[c], l = lifts[c];
      const gap = car.state === 'open' ? 0.95 : 0;
      l.doorL.position.x += (car.x - 0.55 - gap - l.doorL.position.x) * 0.15;
      l.doorR.position.x += (car.x + 0.55 + gap - l.doorR.position.x) * 0.15;
      const fl = carFloor(car), q = c === 0 && lift.waiting.length;
      setTag(l.tag, `<div class="sn">${car.state === 'open' ? 'Lobby' : `${car.t < car.dur / 2 ? '&#9650;' : '&#9660;'} ${fl || 'L'}`}${q ? ` <span class="q">${q}</span>` : ''}</div>`);
    }
    setTag(washerTag, washer.n ? `<div class="sc">Washing<div class="bar"><i style="width:${(washer.t / WASH.time[H.up.washer]) * 100}%"></i></div></div>`
      : H.dirtyLinen >= 4 && !laundry.length ? '<div class="sn">Load the washer</div>' : '');
    washerTag.element.classList.toggle('want', !washer.n && H.dirtyLinen >= 4 && !laundry.length);
    setTag(linenTag, `<div class="${H.linen ? 'sn' : 'sc full'}">Linen ${H.linen}</div>`);
    setTag(trattTag, S.trattoria?.open ? '' : `<div class="sn">Trattoria &middot; ${money(TRATT_COST)}</div><div class="sc">Click the archway to open it</div>`);
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t -= 1 / 60; p.o.position.y += 0.015;
      if (p.t <= 0) { scene.remove(p.o); p.o.element.remove(); pops.splice(i, 1); }
    }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); game.refresh(); }
  }
  function enter() { active = true; renderPanel(); updatePanel(); }
  function leave() { active = false; ring.visible = false; toastEl.hidden = true; game.save(); }
  const dayStats = () => stats;
  const diners = () => (concs.length ? 1.03 : 1); // a few hotel guests still ask for a dinner table
  const tourBus = n => { busGuests = Math.min(12, busGuests + n); };
  const alert = () => { if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft()}`, bad: true }; const n = queue.length, w = queue.filter(g => g.waitingRoom).length; if (H.linen <= 0 && rooms.some(r => r.s === 'dirty')) return { text: washer.n ? 'Out of clean linen: the washer is running' : 'Out of clean linen: rooms cannot be made up', bad: !washer.n }; return n >= queueCap() ? { text: 'The check-in line is full: guests are turning away', bad: true } : w >= 3 ? { text: `${w} guests waiting for a clean room: hire more maids`, bad: w >= 5 } : n >= Math.max(3, queueCap() - 2) ? { text: `${n} guests waiting at the desk`, bad: false } : null; };
  return { buys: () => upList().map(u => u.price == null), peek: () => stats, scene, hits: () => hits.filter(h => h.parent?.visible !== false), update, click, hover, enter, leave, hire, jobs, wages, nightly, dayStats, diners, tourBus, alert, zoom: 2.0,
    // for tests
    _t: { orders: () => orders, spawnVisitor, concs, runners, rooms, queue: () => queue, cars, lift, player, spawnGuest, spawnTrouble, ents, washer, H, cleanJob, deskJob } };
}
