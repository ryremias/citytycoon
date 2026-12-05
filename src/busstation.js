import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';

// ---------- the Bus Station (framework) ----------
// Passengers come in, queue at the ticket windows and buy a ticket, then wait on the benches
// for a coach. Coaches pull into the bays on a timer, drop off arriving riders (some head
// straight to the Hotel), board whoever has a ticket, and pull out again.
const TICKET = 8;
const SNACK = 4;                     // the snack kiosk's sale                    // dollars a passenger
const BAY_X = [2, 6.5, 11];          // nose-in bays along the front
const BAY_COST = [6000, 12000];      // 2nd and 3rd bay
const DOCK_Z = 7.2, ROAD_Z = 24;     // where a coach stops, and where it drives in from
const CAP = [12, 20], COACH_COST = 8000;
const HALL_COST = 3000;
const KIOSK_COST = 1500, BOARD_COST = 2500; // snack kiosk, city ad campaign
const GAP = 34, DWELL = 13;          // seconds between coaches per bay, and time at the curb
const WIN_X = [-9.6, -7, -4.4], WIN_Z = -5.2; // ticket windows: you work the first one
const LINE_X = -7, LINE_Z0 = -3.9, LINE_DZ = 0.85;
const DOOR = V(-12.6, 2.2), HOTEL_DOOR = V(11.5, -8.2), CITY_DOOR = V(-12.6, 5.2);
const SELL_YOU = 1.6, SELL_AGENT = 2.2;
const BUS_STAFF = [
  { id: 'agent', name: 'Ticket agent', role: 'Opens another ticket window and sells tickets on their own', cost: [900, 1500], wage: 25, kind: 'job' },
  { id: 'porter', name: 'Porter', role: 'Loads bags: passengers board faster and tip $2', cost: [1500], wage: 25, kind: 'job' },
  { id: 'dispatcher', name: 'Dispatcher', role: 'Support: coaches come 25% more often and turn round faster', cost: [2500], wage: 40, kind: 'support' },
];
function V(x, z) { return new THREE.Vector3(x, 0, z); }
const money = n => `$${Math.round(n).toLocaleString('en-US')}`;
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls; el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createBusStation(game) {
  const S = game.state;
  S.bus = { sold: 0, riders: 0, staff: {}, up: {}, ...(S.bus || {}) };
  const B = S.bus;
  for (const s of BUS_STAFF) B.staff[s.id] ??= 0;
  B.stars ??= 2.5; // the station's own rating
  for (const id of ['bays', 'hall', 'coach', 'kiosk', 'ads', 'aqbus', 'thbus', 'zoobus', 'parkbus']) B.up[id] ??= 0;
  // dedicated buses: they run riders straight to attractions with no seat limit, where more visitors always means more money
  const LINES = [
    { id: 'aqbus', name: 'Aquarium Express', venue: 'aquarium', label: 'Aquarium', price: 4000, col: 0x0ea5e9, every: 22, n: [3, 6] },
    { id: 'thbus', name: 'Theater Express', venue: 'theater', label: 'Grand Movie Theater', price: 6000, col: 0x7c2d12, every: 26, n: [3, 6] },
    { id: 'zoobus', name: 'Zoo Express', venue: 'zoo', label: 'Zoo', price: 12000, col: 0x65a30d, every: 24, n: [4, 8] },
    { id: 'parkbus', name: 'Theme Park Express', venue: 'themepark', label: 'Theme Park', price: 20000, col: 0xe11d48, every: 24, n: [5, 9] },
  ];
  const lineGame = l => (l.venue === 'aquarium' ? game.aquarium?.() : l.venue === 'theater' ? game.theater?.() : game[l.venue]?.());
  const nBays = () => 1 + B.up.bays;
  const lineMax = () => (B.up.hall ? 10 : 6);
  const cap = () => CAP[B.up.coach];

  // ---------- scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe7f3);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b28f, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(12, 22, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group(); scene.add(world);
  let hits = [];
  const addHit = (w, h, d, x, y, z, act, parent = world) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z); m.userData.act = act;
    parent.add(m); hits.push(m);
    return m;
  };

  // hall floor, walls, the road and the bays
  k.box(world, 27, 0.2, 13.6, 0xe7e2d6, 0, -0.2, -2.2, { edges: false });
  for (let x = -12; x <= 12; x += 2) for (let z = -8; z <= 3; z += 2) if ((x + z) % 4 === 0) k.box(world, 2, 0.02, 2, 0xd6cfbf, x + 1, 0, z + 1, { edges: false });
  k.box(world, 27, 4.2, 0.4, 0xf4efe2, 0, 0, -9.2);
  k.box(world, 0.4, 4.2, 13.6, 0xf4efe2, -13.3, 0, -2.2);
  k.box(world, 27, 0.3, 0.5, 0x0ea5a4, 0, 4.2, -9.2);
  k.box(world, 0.5, 0.3, 13.6, 0x0ea5a4, -13.3, 4.2, -2.2);
  k.box(world, 27, 0.25, 1.2, 0xbfc5cc, 0, -0.1, 4.6); // the curb
  k.box(world, 27, 0.1, 0.12, C.gold, 0, 0.15, 4.0, { edges: false });
  k.box(world, 28, 0.05, 11, 0x4a5563, 0, -0.3, 10.6, { edges: false }); // the apron
  const bayDeco = [];
  BAY_X.forEach((x, i) => {
    const g = new THREE.Group(); world.add(g);
    for (const dx of [-1.8, 1.8]) k.box(g, 0.14, 0.02, 8.5, C.white, x + dx, -0.24, 9.4, { edges: false });
    k.cyl(g, 0.08, 0.08, 3, C.steel, x - 1.9, 0, 4.4, 8);
    k.sign(g, `BAY ${i + 1}`, 1.4, 0.5, x - 1.9, 2.6, 4.5, { bg: '#0ea5a4', fg: '#ffffff' });
    k.box(g, 3.2, 0.12, 1.4, 0x0ea5a4, x, 3.1, 4.4); // a little canopy
    for (const dx of [-1.4, 1.4]) k.cyl(g, 0.06, 0.06, 3.1, C.steel, x + dx, 0, 3.9, 6);
    bayDeco.push(g);
  });
  // a closed bay shows cones across it
  const coneSets = BAY_X.map(x => { const g = new THREE.Group(); for (const dx of [-1, 0, 1]) k.cone(g, 0.25, 0.7, C.orange, x + dx, -0.2, 5.6, 8); world.add(g); return g; });

  // ticket counter and windows
  k.box(world, 8.4, 1.1, 1.0, C.wood, -7, 0, -6.2);
  k.box(world, 8.6, 0.1, 1.2, C.woodLight, -7, 1.1, -6.2);
  const pane = k.box(world, 8.6, 2.0, 0.1, C.glass, -7, 1.2, -5.8, { edges: false });
  pane.material = pane.material.clone(); pane.material.transparent = true; pane.material.opacity = 0.35;
  k.box(world, 8.6, 0.6, 0.4, 0x0ea5a4, -7, 3.2, -6.4);
  k.sign(world, 'TICKETS', 3, 0.5, -7, 3.25, -6.15, { bg: '#0ea5a4', fg: '#ffffff' });
  const winTags = WIN_X.map((x, i) => {
    k.box(world, 0.06, 2.0, 1.0, C.wood, x + 1.3, 1.2, -6.2);
    const t = label('', 'sb'); t.position.set(x, 3.0, -5.4); world.add(t);
    if (i === 0) addHit(2.4, 2.4, 1.4, x, 1.2, -5.6, { type: 'sell' });
    return t;
  });
  const winClosed = WIN_X.map(x => k.box(world, 2.3, 1.8, 0.06, 0x94a3b8, x, 1.25, -5.72));
  // the departures board
  k.box(world, 6.4, 2.4, 0.2, 0x111827, 3, 1.6, -9.0);
  const board = label('', 'sb bboard'); board.position.set(3, 3.4, -8.8); world.add(board);
  // benches (the waiting hall upgrade adds a second block)
  const SEATS = [];
  const benchBlock = (x0, z0, on) => {
    const g = new THREE.Group(); world.add(g);
    for (let r = 0; r < 2; r++) {
      const z = z0 + r * 2.1;
      k.box(g, 3.6, 0.45, 0.7, 0x0e7490, x0, 0, z);
      k.box(g, 3.6, 0.7, 0.15, 0x0e7490, x0, 0.45, z - 0.35);
      for (let s = 0; s < 3; s++) SEATS.push({ at: V(x0 - 1.2 + s * 1.2, z + 0.15), by: null, on });
    }
    return g;
  };
  benchBlock(-1, -5.2, () => true);
  const hallBench = benchBlock(4.8, -5.2, () => !!B.up.hall);
  const hallPlants = new THREE.Group(); world.add(hallPlants);
  for (const [x, z] of [[8.6, -7.6], [-12.2, -7.8], [8.6, -1]]) { k.cyl(hallPlants, 0.45, 0.35, 0.6, C.terracotta, x, 0, z, 8); k.ball(hallPlants, 0.6, C.leaf, x, 1.0, z); }
  // doors: to the street on the left, through to the Hotel at the back right
  k.box(world, 0.2, 2.8, 2.2, 0x334155, -13.1, 0, DOOR.z);
  k.box(world, 0.2, 2.8, 2.2, 0x334155, -13.1, 0, CITY_DOOR.z);
  k.box(world, 2.2, 2.8, 0.2, 0x334155, HOTEL_DOOR.x, 0, -9.0);
  k.sign(world, 'TO HOTEL', 2.2, 0.45, HOTEL_DOOR.x, 3.0, -8.85, { bg: '#7c2d12', fg: '#fde68a' });
  // the snack kiosk (upgrade): riders grab a snack while they wait
  const kiosk = new THREE.Group(); world.add(kiosk);
  k.box(kiosk, 2.2, 1.1, 1.2, 0xf59e0b, 0, 0, 0);
  k.box(kiosk, 2.4, 0.12, 1.4, C.white, 0, 1.1, 0);
  for (const [x, c] of [[-0.6, C.red], [0, C.green], [0.6, C.blue]]) k.box(kiosk, 0.35, 0.35, 0.35, c, x, 1.22, 0.1);
  k.box(kiosk, 0.08, 1.3, 0.08, C.ink, -1.05, 1.1, -0.55); k.box(kiosk, 0.08, 1.3, 0.08, C.ink, 1.05, 1.1, -0.55);
  k.box(kiosk, 2.5, 0.12, 1.0, C.red, 0, 2.4, -0.3);
  k.sign(kiosk, 'SNACKS', 1.8, 0.4, 0, 2.75, -0.3, { bg: '#dc2626', fg: '#ffffff' });
  kiosk.position.set(9.8, 0, -4.2); kiosk.rotation.y = -Math.PI / 2;
  const clock = new THREE.Group(); world.add(clock);
  k.cyl(clock, 0.7, 0.7, 0.12, C.white, 0, 0, 0, 20).rotation.x = Math.PI / 2;
  clock.position.set(-1, 3.0, -9.0);

  // ---------- people ----------
  const SKINS = [0xe0ac69, 0xc68642, 0xf1c27d, 0x8d5524];
  const SHIRTS = [0x0ea5e9, 0x84cc16, 0xf43f5e, 0xa855f7, 0xf59e0b, 0x64748b, 0x14b8a6];
  function person(shirt, opts = {}) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    k.box(body, 0.22, 0.8, 0.26, opts.pants ?? 0x1f2937, -0.14, 0, 0);
    k.box(body, 0.22, 0.8, 0.26, opts.pants ?? 0x1f2937, 0.14, 0, 0);
    k.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    if (opts.vest) k.box(body, 0.66, 0.5, 0.4, opts.vest, 0, 1.08, 0, { edges: false });
    k.ball(body, 0.31, opts.skin ?? SKINS[(Math.random() * 4) | 0], 0, 1.92, 0);
    if (opts.hat) k.cyl(body, 0.3, 0.3, 0.14, opts.hat, 0, 2.12, 0, 10);
    if (opts.bag) k.box(body, 0.42, 0.55, 0.24, opts.bag, 0.56, 0, 0);
    g.userData.body = body;
    return g;
  }
  const ents = [];
  function makeEnt(mesh, pos, speed, extra = {}) {
    const e = { mesh, speed, dt: 0, task: null, ...extra };
    mesh.position.copy(pos); scene.add(mesh); ents.push(e);
    return e;
  }
  function removeEnt(e) {
    scene.remove(e.mesh);
    if (e.tag) e.tag.element.remove();
    if (e.hit) hits = hits.filter(h => h !== e.hit);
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
  function* work(e, dur, onTick) { let t = 0; yield () => { t += e.dt; onTick?.(t / dur); e.working = true; return t >= dur; }; e.working = false; }

  // staff behind the windows
  const wins = WIN_X.map((x, i) => ({ i, x, by: null, pax: null, prog: 0 }));
  const youMesh = person(0x0ea5a4, { vest: C.gold, hat: 0x0ea5a4 });
  const youTag = label('You', 'ytag'); youTag.position.set(0, 2.8, 0); youMesh.add(youTag);
  const YOU_HOME = V(-12, -7.6), STAFF_GAP = [V(-2, -7.6), V(-2, -4.6)], WIN_SPOT = V(WIN_X[0], -6.9);
  const agents = [], porters = [], disps = [];
  function spawnStaff(id) {
    if (id === 'agent') {
      const w = wins[1 + agents.length];
      const m = person(0x0e7490, { vest: C.paper, hat: 0x0e7490 }); m.position.set(w.x, 0, -6.9); scene.add(m);
      w.by = m; agents.push(m);
    }
    if (id === 'porter') {
      const e = makeEnt(person(C.red, { hat: C.red }), V(BAY_X[0] - 3.2, 3.2), 3.6, { name: 'Porter' });
      e.home = e.mesh.position.clone(); porters.push(e);
      e.task = porterLoop(e);
    }
    if (id === 'dispatcher') {
      const m = person(0xf59e0b, { vest: 0xfde047, hat: 0x111827 }); m.position.set(BAY_X[0] + 2.6, 0, 3.4); m.rotation.y = Math.PI; scene.add(m);
      disps.push(m);
    }
  }
  for (const s of BUS_STAFF) for (let n = 0; n < B.staff[s.id]; n++) spawnStaff(s.id);
  // you walk to every job: the ticket window behind the counter, or out round its end to a coach
  const you = makeEnt(youMesh, YOU_HOME, 4.2, { name: 'You' });
  const youJobs = []; let youDoing = '';
  const behind = p => p.z < -6.5;
  function* youGo(p) {
    const from = you.mesh.position;
    if (behind(from) !== behind(p)) { const [a, b] = behind(from) ? STAFF_GAP : [...STAFF_GAP].reverse(); yield* walk(you, a); yield* walk(you, b); }
    yield* walk(you, p);
  }
  function* youSell() {
    yield* youGo(WIN_SPOT); you.mesh.rotation.y = Math.PI;
    wins[0].by = 'you'; showUps();
    let quiet = 0; // keep selling while people line up; step away when the line has been empty a while or another job waits
    yield () => { quiet = line.length || wins[0].pax ? 0 : quiet + you.dt; return !wins[0].pax && (youJobs.length || quiet > 8); };
    wins[0].by = null; showUps();
  }
  function* youBags(b) {
    if (b.state !== 'dock') return;
    yield* youGo(V(b.x - 1.4, 4.2));
    yield () => { if (b.state === 'dock') { b.helped = true; you.working = true; } return b.state !== 'dock' || youJobs.length; };
    you.working = false; b.helped = false;
  }
  you.task = (function* () {
    for (;;) {
      if (!youJobs.length) { if (you.mesh.position.distanceTo(YOU_HOME) > 0.3) yield* youGo(YOU_HOME); yield () => youJobs.length > 0; continue; }
      const j = youJobs.shift(); youDoing = j.label;
      yield* j.run();
      youDoing = '';
    }
  })();
  function addYouJob(label, run) {
    if (youDoing === label || youJobs.some(j => j.label === label)) { toast('Already on your list'); return; }
    if (youJobs.length >= 3) { toast('Your to-do list is full'); return; }
    youJobs.push({ label, run });
  }
  function* porterLoop(e) {
    for (;;) {
      const bay = bays.find(b => b.state === 'dock');
      if (!bay) { yield* walk(e, e.home); yield () => bays.some(b => b.state === 'dock'); continue; }
      yield* walk(e, V(bay.x - 1.4, 4.4));
      yield* work(e, 1.2);
    }
  }

  // ---------- coaches ----------
  const COACH_COLS = [0x0ea5a4, 0x2563eb, 0xdc2626, 0x7c3aed];
  function coachMesh(col) {
    const g = new THREE.Group();
    k.box(g, 2.6, 2.5, 7.4, col, 0, 0.45, 0);
    k.box(g, 2.66, 0.8, 6.6, C.glass, 0, 1.6, -0.2, { edges: false });
    k.box(g, 2.2, 0.9, 0.06, C.glass, 0, 1.5, -3.72, { edges: false });
    k.box(g, 2.7, 0.18, 7.5, C.white, 0, 2.95, 0, { edges: false });
    for (const z of [-2.5, 2.4]) for (const x of [-1.3, 1.3]) { const w = k.cyl(g, 0.45, 0.45, 0.3, 0x111827, x, 0.45, z, 12); w.rotation.z = Math.PI / 2; w.position.y = 0.45; }
    return g;
  }
  const bays = BAY_X.map((x, i) => ({ i, x, state: 'empty', t: 3 + i * 9, mesh: null, aboard: 0, off: 0, z: ROAD_Z, tag: null, dest: '' }));
  const DESTS = ['Airport', 'Beach', 'Old Town', 'Harbor', 'University', 'Stadium', 'Downtown', 'Lakeside'];
  const gapFor = () => GAP * (disps.length ? 0.75 : 1) * (0.85 + Math.random() * 0.3) * (8 / (6 + B.stars));
  function bayTick(b, dt) {
    if (b.i >= nBays()) return;
    b.t -= dt;
    if (b.state === 'empty' && b.t <= 0) {
      b.mesh = coachMesh(COACH_COLS[(Math.random() * COACH_COLS.length) | 0]);
      b.mesh.position.set(b.x, 0, ROAD_Z); b.mesh.rotation.y = Math.PI; scene.add(b.mesh);
      b.tag = label('', 'sb'); b.tag.position.set(0, 3.8, 0); b.mesh.add(b.tag);
      b.hit = addHit(2.8, 3, 7.6, 0, 1.5, 0, { type: 'bags', bay: b }, b.mesh);
      b.state = 'in'; b.aboard = 0; b.dest = DESTS[(Math.random() * DESTS.length) | 0];
      b.off = 1 + Math.floor(Math.random() * Math.min(5, cap() / 3) * (1 + 0.1 * B.stars));
    } else if (b.state === 'in') {
      b.mesh.position.z = Math.max(DOCK_Z, b.mesh.position.z - dt * 9);
      if (b.mesh.position.z <= DOCK_Z) { b.state = 'dock'; b.t = DWELL * (disps.length ? 0.7 : 1); unload(b); }
    } else if (b.state === 'dock') {
      if (b.t <= 0 && !ents.some(e => e.bay === b)) { b.state = 'out'; stats.coaches++; }
    } else if (b.state === 'out') {
      b.mesh.position.z += dt * 10;
      if (b.mesh.position.z > ROAD_Z) { b.tag.element.remove(); hits = hits.filter(h => h !== b.hit); scene.remove(b.mesh); b.mesh = null; b.state = 'empty'; b.t = gapFor(); }
    }
    if (b.tag) setTag(b.tag, b.state === 'empty' ? '' : `<div class="sn">${b.state === 'dock' ? `To ${b.dest} &middot; ${b.aboard}/${cap()}` : b.state === 'in' ? 'Arriving' : `Off to ${b.dest}`}</div>`);
  }
  function unload(b) {
    for (let j = 0; j < b.off; j++) {
      const e = makeEnt(person(SHIRTS[(Math.random() * SHIRTS.length) | 0], { bag: C.purple }), V(b.x - 1.6, 3.6 + j * 0.2), 2.8, { name: 'Arriving' });
      e.task = (function* () {
        yield* work(e, j * 0.5);
        const toHotel = !!game.hotel?.() && Math.random() < 0.5;
        yield* walk(e, V(b.x - 1.6, 2.2));
        yield* walk(e, toHotel ? V(HOTEL_DOOR.x, HOTEL_DOOR.z + 0.6) : CITY_DOOR);
        B.riders++; stats.riders++;
        if (!toHotel) arrived++; // riders heading into town eat out
        // the station's posters promote the Aquarium: some riders head straight there
        if (!toHotel && game.aquarium?.() && Math.random() < (B.up.ads ? 0.4 : 0.25)) { game.aquarium().sendGuests(1, 'bus'); stats.toAquarium++; }
        else if (!toHotel && game.theater?.() && Math.random() < (B.up.ads ? 0.25 : 0.15)) game.theater().sendGuests(1, 'bus');
        if (toHotel) { stats.toHotel++; game.hotel?.()?.tourBus?.(1); }
        removeEnt(e);
      })();
    }
  }

  // ---------- passengers ----------
  const line = [];
  let spawnT = 2;
  const drain = () => (B.up.hall ? 0.7 : 1);
  function spawnPax() {
    if (line.length >= lineMax()) { stats.turned++; return; }
    const e = makeEnt(person(SHIRTS[(Math.random() * SHIRTS.length) | 0], { bag: Math.random() < 0.6 ? 0x7c2d12 : undefined }), DOOR, 2.8, { pax: true, patience: 1, sold: false, seat: null, bay: null });
    e.tag = label('', 'sb'); e.tag.position.set(0, 2.7, 0); e.mesh.add(e.tag);
    e.hit = addHit(1.2, 2.3, 1.2, 0, 1.1, 0, { type: 'sell' }, e.mesh);
    line.push(e);
    e.task = paxTask(e);
  }
  const slot = e => V(LINE_X, LINE_Z0 + line.indexOf(e) * LINE_DZ);
  const benchesFull = () => { const on = SEATS.filter(s => s.on()); return on.length > 0 && on.every(s => s.by) && ents.filter(x => x.sold && !x.bay && !x.seat).length >= 2; };
  function* paxTask(e) {
    // queue for a window
    yield () => {
      if (e.win) return true;
      step(e.mesh, slot(e), e.speed * e.dt);
      if (line.indexOf(e) < 3) e.patience -= e.dt * drain() / 45;
      if (e.patience <= 0) return true;
      // no ticket sales while every bench is taken: nobody pays for a seat they can't have
      if (line[0] === e && !benchesFull()) { const w = wins.find(w => w.by && !w.pax); if (w) { w.pax = e; e.win = w; line.shift(); } }
      return false;
    };
    if (!e.win) { line.splice(line.indexOf(e), 1); stats.lost++; S.rep = Math.max(1, S.rep - 0.01); popup(e.mesh.position, 'Gave up waiting', 'bad'); yield* walk(e, DOOR); removeEnt(e); return; }
    hits = hits.filter(h => h !== e.hit);
    const w = e.win;
    yield* walk(e, V(w.x, WIN_Z + 0.4));
    e.mesh.rotation.y = Math.PI;
    yield* work(e, w.i === 0 ? SELL_YOU : SELL_AGENT, p => { w.prog = p; });
    w.pax = null; w.prog = 0; e.win = null;
    e.sold = true; B.sold++; stats.sold++; stats.tickets += TICKET; S.cash += TICKET;
    popup(e.mesh.position, `+${money(TICKET)}`, 'good');
    if (B.up.kiosk && Math.random() < 0.5) { S.cash += SNACK; stats.snacks += SNACK; stats.tickets += SNACK; setTimeout(() => e.mesh && popup(e.mesh.position, `Snack +${money(SNACK)}`, 'good'), 600); }
    game.refresh();
    // wait on a bench for a coach
    const seat = SEATS.find(s => s.on() && !s.by);
    if (seat) { seat.by = e; e.seat = seat; yield* walk(e, seat.at); e.mesh.rotation.y = Math.PI; }
    let waited = 0;
    yield () => { waited += e.dt; return waited > 120 || bays.some(b => b.state === 'dock' && b.aboard < cap() && b.t > 1); };
    if (e.seat) { e.seat.by = null; e.seat = null; }
    const bay = bays.find(b => b.state === 'dock' && b.aboard < cap());
    if (!bay) { // no coach had room: give the money back
      stats.lost++; S.cash -= TICKET; stats.tickets -= TICKET; stats.refunds = (stats.refunds || 0) + 1;
      popup(e.mesh.position, `Refund -${money(TICKET)}`, 'bad'); game.refresh();
      yield* walk(e, CITY_DOOR); removeEnt(e); return;
    }
    bay.aboard++; e.bay = bay;
    yield* walk(e, V(bay.x - 0.6, 3.6));
    yield* walk(e, V(bay.x - 0.6, DOCK_Z - 3.6));
    const help = porters.length || bay.helped;
    yield* work(e, help ? 0.3 : 0.9);
    if (help) { S.cash += 2; stats.tips += 2; }
    B.riders++; stats.riders++; stats.boarded++;
    removeEnt(e);
  }

  // ---------- input ----------
  let active = false;
  const daytime = () => game.dayRunning?.() ?? true;
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (!daytime()) { toast('The station is quiet until the next day starts'); return; }
    if (a.type === 'sell') addYouJob('Selling tickets', youSell);
    if (a.type === 'bags') { const b = a.bay; if (b.state !== 'dock') { toast('That coach is not boarding'); return; } addYouJob(`Loading bags at bay ${b.i + 1}`, () => youBags(b)); }
  }
  const ringGeo = new THREE.RingGeometry(1.0, 1.2, 32); ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) {
    const a = hit?.userData.act;
    ring.visible = !!a;
    if (a) { if (a.type === 'bags') ring.position.set(a.bay.x - 1.4, 0.05, 4.2); else ring.position.set(WIN_X[0], 0.05, WIN_Z + 0.4); }
  }
  const pops = [];
  function popup(pos, text, cls) {
    if (!active) return;
    const o = label(text, `pop ${cls}`);
    o.position.set(pos.x, 3.2, pos.z); scene.add(o); pops.push({ o, t: 1.4 });
  }
  const toastEl = document.getElementById('btoast');
  let toastT = 0;
  function toast(msg) { if (!active) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.4; }
  function setTag(tag, html) {
    tag.visible = !!html;
    if (tag.element.dataset.h !== html) { tag.element.innerHTML = html; tag.element.dataset.h = html; }
  }

  // ---------- panel ----------
  let stats;
  const resetStats = () => { stats = { sold: 0, tickets: 0, tips: 0, riders: 0, boarded: 0, toHotel: 0, toAquarium: 0, lost: 0, turned: 0, coaches: 0, snacks: 0 }; };
  resetStats();
  const $ = id => document.getElementById(id);
  const btn = (attr, price, text = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${text}</button>`;
  const upList = () => [
    { id: 'bays', name: `Bay ${nBays() + 1}`, price: BAY_COST[B.up.bays] ?? null, sub: 'Another coach bay: more coaches, more riders' },
    { id: 'hall', name: 'Waiting hall', price: B.up.hall ? null : HALL_COST, sub: 'Six more bench seats, room for 10 in line, and people wait 30% longer' },
    { id: 'coach', name: 'Bigger coaches', price: B.up.coach ? null : COACH_COST, sub: `Coaches seat ${CAP[1]} instead of ${CAP[0]}, and bring more riders` },
    { id: 'kiosk', name: 'Snack kiosk', price: B.up.kiosk ? null : KIOSK_COST, sub: `Half of ticket buyers add a ${money(SNACK)} snack, and 15% more people come` },
    { id: 'ads', name: 'City ad campaign', price: B.up.ads ? null : BOARD_COST, sub: 'Posters all over town: 30% more people take the bus' },
    ...LINES.map(l => ({ id: l.id, name: l.name, price: B.up[l.id] ? null : l.price,
      lock: game.isUnlocked(l.venue) ? '' : `Opens with the ${l.label}`,
      sub: `A dedicated bus that drops ${l.n[0]}-${l.n[1]} riders at the ${l.label} every ${l.every}s. It has no seat limit, so every rider is a paying visitor` })),
  ];
  function hire(id) {
    const s = BUS_STAFF.find(x => x.id === id);
    const price = s?.cost[B.staff[id]];
    if (price == null || S.cash < price) return 'Not enough cash';
    S.cash -= price; B.staff[id]++; spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return '';
  }
  function renderPanel() {
    if (!active) return;
    $('bstaff').innerHTML = BUS_STAFF.map(s => {
      const n = B.staff[s.id], max = s.cost.length, price = s.cost[n];
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : btn(`data-hire="${s.id}"`, price)}</div>`;
    }).join('');
    $('bstaff').querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.hire); if (m) toast(m); });
    $('bups').innerHTML = upList().map(u => `<div class="srow"><div class="grow"><b>${u.name}</b><div class="sub">${u.sub}</div></div>
      ${u.price == null ? `<span class="hired">${LINES.some(l => l.id === u.id) ? 'Running' : 'Purchased'}</span>` : u.lock ? `<span class="lockd">${u.lock}</span>` : btn(`data-up="${u.id}"`, u.price)}</div>`).join('');
    $('bups').querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
      const u = upList().find(x => x.id === b.dataset.up);
      if (!u || u.price == null || u.lock || S.cash < u.price) return;
      S.cash -= u.price; B.up[u.id]++;
      showUps(); game.refresh(); game.save(); renderPanel();
    });
  }
  function updatePanel() {
    if (!active) return;
    $('bday').textContent = `Day ${S.day}`;
    $('bsum').innerHTML = `${line.length} in line (room for ${lineMax()}) &middot; ${ents.filter(e => e.sold && !e.bay).length} waiting for a coach<br>
      Tickets ${money(TICKET)} &middot; today ${stats.sold} sold, ${stats.riders} riders${stats.toHotel ? `, ${stats.toHotel} sent to the Hotel` : ''}${stats.toAquarium ? `, ${stats.toAquarium} to the Aquarium` : ''}${stats.lost ? `, ${stats.lost} gave up` : ''}${diners() > 1.01 ? ` &middot; arriving riders bring restaurants ${Math.round((diners() - 1) * 100)}% more guests` : ''}`;
    $('btotal').innerHTML = `All time: ${B.sold.toLocaleString('en-US')} tickets sold, ${B.riders.toLocaleString('en-US')} riders`;
    $('byou').textContent = youDoing ? `You: ${youDoing.toLowerCase()}${youJobs.length ? ` · next: ${youJobs.map(j => j.label.toLowerCase()).join(', ')}` : ''}` : 'You: free. Click the ticket window or a passenger to walk over and sell tickets, or a boarding coach to load bags';
    $('bstars').innerHTML = `${'&#9733;'.repeat(Math.round(B.stars))}${'&#9734;'.repeat(5 - Math.round(B.stars))} Bus Station rating ${B.stars.toFixed(1)} &middot; short lines and nobody giving up raise it`;
    document.querySelectorAll('#bstaff [data-hire], #bups [data-up]').forEach(b => {
      const s = BUS_STAFF.find(x => x.id === b.dataset.hire), u = upList().find(x => x.id === b.dataset.up);
      const p = s ? s.cost[B.staff[s.id]] : u?.price;
      b.disabled = p == null || S.cash < p || !!u?.lock;
    });
  }
  function showUps() {
    bayDeco.forEach((g, i) => { g.visible = i < nBays(); coneSets[i].visible = i >= nBays(); });
    hallBench.visible = !!B.up.hall; hallPlants.visible = !!B.up.hall; kiosk.visible = !!B.up.kiosk;
    winClosed.forEach((m, i) => { m.visible = !wins[i].by; });
  }
  showUps();

  // ---------- update ----------
  let clockT = 0, uiT = 0;
  // every venue you open is somewhere to go: more of the city takes the bus
  const openVenues = () => ['farm', 'hotel', 'trattoria', 'parking', 'aquarium'].filter(id => game.isUnlocked(id)).length;
  // riders who just got off a coach are hungry: restaurants get more guests for a while
  let arrived = 0;
  const diners = () => 1 + Math.min(0.3, arrived * 0.015);
  const expressT = {}, expressVans = [];
  function expressTick(l, dt) {
    if (!B.up[l.id] || !lineGame(l)?.sendGuests) return;
    expressT[l.id] = (expressT[l.id] ?? l.every * Math.random()) - dt;
    if (expressT[l.id] > 0) return;
    expressT[l.id] = l.every * (0.85 + Math.random() * 0.3) / (B.up.ads ? 1.15 : 1);
    const n = l.n[0] + Math.floor(Math.random() * (l.n[1] - l.n[0] + 1) * (0.8 + 0.1 * B.stars));
    if (l.venue === 'theater') for (let i = 0; i < Math.ceil(n / 2.5); i++) lineGame(l).sendGuests(1, 'bus'); else lineGame(l).sendGuests(n, 'bus');
    stats.express = (stats.express || 0) + n; B.riders += n; stats.riders += n;
    if (l.venue === 'aquarium') stats.toAquarium += n;
    if (active) { // a little bus drives past along the street
      const mesh = new THREE.Group(); k.box(mesh, 4.2, 1.8, 2.0, l.col, 0, 0.35, 0); k.box(mesh, 3.6, 0.6, 2.04, C.glass, 0.2, 1.2, 0, { edges: false });
      mesh.position.set(-30, 0, ROAD_Z + 3); scene.add(mesh); expressVans.push({ mesh, p: 0 });
    }
  }
  function update(dt) {
    clockT += dt;
    arrived *= Math.exp(-dt / 90);
    const running = daytime();
    if (!running) dt = 0;
    if (running) {
      if (game.dayInfo?.()?.phase === 'open') {
        spawnT -= dt;
        if (spawnT <= 0) { spawnT = (30 / (4 + 1.4 * B.stars + nBays() + 0.6 * openVenues())) * (0.6 + Math.random() * 0.8) * (S.city?.festival > 0 ? 0.7 : 1) / ((B.up.kiosk ? 1.15 : 1) * (B.up.ads ? 1.3 : 1)); spawnPax(); }
      }
      for (const b of bays) bayTick(b, dt);
      if (game.dayInfo?.()?.phase === 'open') for (const l of LINES) expressTick(l, dt);
    }
    for (const x of expressVans) { x.p += dt / 6; x.mesh.position.x = -30 + x.p * 60; if (x.p >= 1) { scene.remove(x.mesh); x.dead = true; } }
    for (let i = expressVans.length - 1; i >= 0; i--) if (expressVans[i].dead) expressVans.splice(i, 1);
    for (const e of [...ents]) {
      e.dt = dt;
      if (!e.task || dt === 0) continue;
      if (!e.cond) { const n = e.task.next(); if (n.done) { e.task = null; continue; } e.cond = n.value; }
      if (e.cond()) e.cond = null;
      const body = e.mesh.userData.body;
      if (body) {
        const p = e.mesh.position, moving = e.lx !== undefined && Math.hypot(p.x - e.lx, p.z - e.lz) > 0.001;
        e.lx = p.x; e.lz = p.z;
        body.position.y = moving ? Math.abs(Math.sin(clockT * 11 + e.mesh.id)) * 0.06 : 0;
        body.rotation.x = e.working ? Math.sin(clockT * 10) * 0.1 : 0;
      }
    }
    if (!active) return;
    for (const e of ents) if (e.pax && e.tag) setTag(e.tag, !e.sold && !e.win && line.indexOf(e) < 3 ? `<div class="sc"><div class="bar"><i style="width:${Math.max(0, e.patience) * 100}%"></i></div></div>` : '');
    wins.forEach((w, i) => setTag(winTags[i], w.pax ? `<div class="sc">Ticket<div class="bar"><i style="width:${w.prog * 100}%"></i></div></div>` : i === 0 && !w.by && line.length ? '<div class="sn">Sell</div>' : ''));
    winTags[0].element.classList.toggle('want', !wins[0].by && !!line.length);
    setTag(board, `<div class="sn">${bays.slice(0, nBays()).map(b => `Bay ${b.i + 1}: ${b.state === 'dock' ? `${b.dest}, boarding` : b.state === 'in' ? 'arriving' : b.state === 'out' ? `${b.dest}, departed` : `next in ${Math.max(0, Math.ceil(b.t))}s`}`).join('<br>')}</div>`);
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t -= 1 / 60; p.o.position.y += 0.015;
      if (p.t <= 0) { scene.remove(p.o); p.o.element.remove(); pops.splice(i, 1); }
    }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  function enter() { active = true; renderPanel(); updatePanel(); }
  function leave() { active = false; ring.visible = false; toastEl.hidden = true; game.save(); }
  const wages = () => BUS_STAFF.reduce((a, s) => a + s.wage * B.staff[s.id], 0);
  // end of the city day: the rating moves halfway toward how today went
  function nightly() {
    const s = stats, starsWas = B.stars, seen = s.sold + s.lost + s.turned;
    const target = 3.3 - (seen ? (s.lost / seen) * 2.2 + (s.turned / seen) * 1.2 : 0) + 0.15 * agents.length + 0.2 * porters.length + 0.2 * disps.length + 0.2 * B.up.hall + 0.1 * B.up.bays + (s.coaches >= 6 ? 0.2 : 0);
    if (seen) B.stars = Math.max(1, Math.min(5, B.stars + (target - B.stars) * 0.5));
    resetStats();
    return { ...s, stars: B.stars, starsWas };
  }
  const jobs = () => BUS_STAFF.map(s => ({ ...s, n: B.staff[s.id], price: s.cost[B.staff[s.id]] }));
  const alert = () => (!daytime() ? null : line.length >= lineMax() ? { text: 'The ticket line is full: riders are turning away', bad: true } : line.length >= lineMax() - 2 && !wins.some(w => w.by) ? { text: 'Riders waiting and nobody selling tickets', bad: false } : null);
  return { scene, hits: () => hits, update, click, hover, enter, leave, hire, jobs, wages, nightly, diners, alert, dayStats: () => stats, zoom: 2.0,
    _t: { line, bays, ents, spawnPax, wins, B, you, youJobs, sell: () => addYouJob('Selling tickets', youSell), bags: b => addYouJob(`Loading bags at bay ${b.i + 1}`, () => youBags(b)) } };
}
