import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit, whoRows } from './kit.js';

// ---------- the Parking Garage ----------
// Cars queue on the street, take a ticket at the entry barrier, drive a one-way loop to a free
// bay (ground floor here, upper floors up the ramp), stay a while, then pay at the toll booth
// and leave. Your job is keeping the traffic moving: work the booth, push broken-down cars,
// pick up trash, walk off prowlers, and set the fee so the floors stay busy but not full.
const BAYS = 12;                                  // bays per floor
const FLOOR_COST = [4000, 8000, 15000, 250000, 400000]; // floors 2 to 6 (5 needs the Stadium, 6 the College Basketball Arena)
const MAX_FLOORS = 6;
const ENTRY2_X = -16.6;                           // the second entrance, once the College Football Stadium is open
const AUTOEXIT_PRICE = 500000, AUTOEXIT_DECOR = 10; // plate-reading exit: needs 10 City Hall decorations
const FEE0 = 4, FEE_MIN = 1, FEE_MAX = 12;        // dollars an hour
const HOUR = 15;                                  // seconds of stay billed as one hour
const ENTRY_X = -9, AISLE_Z = -3.5, LOOP_X = 13, EXIT_Z = 4.0, LANE_Z = 10.6, FAR_Z = 12.8;
const GATE_STOP = V(ENTRY_X, 5.4), EXIT_STOP = V(LOOP_X, EXIT_Z);
const RAMP = V(LOOP_X, -7.6);
const BAY_X = [-5.5, -3, -0.5, 2, 4.5, 7];
const BAY_N = -7.0, BAY_S = 0.0;                  // the two rows either side of the aisle
const QMAX = 6;                                   // cars waiting outside before others drive on
const BOOTH = V(11.2, 4.0), STAIRS = V(-12.2, -7.6), GATE_POST = V(-10.6, 5.0), HOME = V(-7, 2.2);
const BREAK_RATE = 0.0045;                        // breakdowns per second of driving in the lot
const GARAGE_STAFF = [
  { id: 'gate', name: 'Gate attendant', role: 'Takes tickets at the entry barrier: cars get in three times faster', cost: [700], wage: 20, kind: 'job' },
  { id: 'cashier', name: 'Toll booth cashier', role: 'Works the toll booth so drivers can pay and leave', cost: [900], wage: 25, kind: 'job' },
  { id: 'janitor', name: 'Janitor', role: 'Picks up the trash drivers leave, on every floor', cost: [800, 1250], wage: 20, kind: 'job' },
  { id: 'tow', name: 'Tow truck driver', role: 'Fixes broken-down cars on their own, or tows them clear, so traffic keeps moving', cost: [1200], wage: 25, kind: 'job' },
  { id: 'security', name: 'Security guard', role: 'Walks prowlers out before they break into cars', cost: [1800], wage: 30, kind: 'job' },
  { id: 'enforcer', name: 'Parking enforcer', role: 'Tickets cars that overstay: frees the bay and earns a $15 fine', cost: [1500], wage: 30, kind: 'job' },
  { id: 'shuttle', name: 'Shuttle driver', role: 'Runs a shuttle from the garage to your attractions (Aquarium, Theater): 3-5 visitors each loop, and 10% more drivers here', cost: [2500], wage: 40, kind: 'job' },
  { id: 'valet', name: 'Valet', role: 'Parks Hotel guests\' cars for tips; the Hotel rates higher with a valet', cost: [1500], wage: 30, kind: 'job', needs: 'hotel' },
  { id: 'manager', name: 'Garage manager', role: 'Fills in wherever needed: the booth, breakdowns, prowlers and trash', cost: [6000], wage: 90, kind: 'boss', needs: 'all' },
];
const UPGRADES = [
  { id: 'machine', name: 'Fast ticket machine', price: 1500, sub: 'Drivers take a ticket in 1 second instead of 2' },
  { id: 'signs', name: 'Wayfinding signs', price: 2000, sub: 'Cars find their bay quicker and drive 25% faster in the garage' },
  { id: 'ev', name: 'EV chargers', price: 6000, sub: '$2 more from every car that parks' },
];
const FINE = 15, VALET_TIP = 5;
function V(x, z) { return new THREE.Vector3(x, 0, z); }
const money = n => `$${Math.round(n).toLocaleString('en-US')}`;
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls; el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createGarage(game) {
  const S = game.state;
  S.garage = { fee: FEE0, floors: 1, staff: {}, up: {}, stars: 2.5, total: 0, ...(S.garage || {}) };
  const G = S.garage;
  for (const s of GARAGE_STAFF) G.staff[s.id] ??= 0;
  for (const u of UPGRADES) G.up[u.id] ??= 0;
  const nBays = () => G.floors * BAYS;
  // bay[f][i] = the car in it, or null. Kept out of the save: the garage starts each visit empty
  const bays = Array.from({ length: MAX_FLOORS }, () => Array(BAYS).fill(null));
  const trash = Array(MAX_FLOORS).fill(0);       // pieces of trash on each upper floor (ground floor trash is drawn)
  const used = () => bays.slice(0, G.floors).reduce((a, f) => a + f.filter(Boolean).length, 0);

  // ---------- scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe7f3);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b28f, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(12, 22, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22 });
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
  const dropHit = h => { hits = hits.filter(x => x !== h); h.parent?.remove(h); };

  // concrete deck, walls, columns, lines
  k.S.box(world, 29, 0.2, 15.6, 0xb8bec6, 0.5, -0.2, -1.6, { edges: false });
  k.S.box(world, 29, 3.2, 0.4, 0x9aa3ad, 0.5, 0, -9.6);
  k.S.box(world, 29, 0.35, 0.45, 0xf2c94c, 0.5, 3.2, -9.6);
  for (const x of [-11, -4.25, 3.25, 10.5]) for (const z of [-9.1, 5.6]) k.S.box(world, 0.6, 3.2, 0.6, 0x9aa3ad, x, 0, z);
  k.S.box(world, 29, 0.6, 0.6, 0x9aa3ad, 0.5, 2.8, 5.6); // the edge beam over the open front
  for (const x of BAY_X) {
    for (const [z0, z1] of [[-9.2, -5.0], [-2.0, 2.0]]) {
      for (const dx of [-1.25, 1.25]) k.S.box(world, 0.1, 0.02, z1 - z0, C.white, x + dx, 0, (z0 + z1) / 2, { edges: false });
    }
  }
  // one-way arrows on the aisle and the loop
  const arrow = (x, z, rot) => { const a = k.cone(world, 0.45, 0.9, C.white, x, 0.02, z, 3, { edges: false }); a.rotation.set(Math.PI / 2, 0, rot); a.scale.y = 0.15; };
  for (const x of [-7, 0.5, 9]) arrow(x, AISLE_Z, Math.PI / 2);
  arrow(LOOP_X, 0.5, 0); arrow(ENTRY_X, 0.5, Math.PI);
  // the ramp to the upper floors (closed off until there is a floor 2)
  const ramp = new THREE.Group(); world.add(ramp);
  const slope = k.box(ramp, 2.6, 0.3, 4.2, 0x8a939e, LOOP_X, 0.6, -8.2); slope.rotation.x = -0.32;
  k.S.box(ramp, 0.2, 1.2, 4.2, C.gold, LOOP_X - 1.4, 0, -8.0); k.S.box(ramp, 0.2, 1.2, 4.2, C.gold, LOOP_X + 1.4, 0, -8.0);
  k.sign(ramp, 'UP', 1.4, 0.5, LOOP_X, 2.4, -9.35, { bg: '#1f2937', fg: '#f2c94c' });
  const rampCones = new THREE.Group(); world.add(rampCones);
  for (const dx of [-0.8, 0, 0.8]) k.S.cone(rampCones, 0.25, 0.7, C.orange, LOOP_X + dx, 0, -6.4, 8);
  // stairs for you and the staff
  k.S.box(world, 2.2, 3.0, 2.2, 0x64748b, STAIRS.x, 0, STAIRS.z - 0.6);
  k.sign(world, 'STAIRS', 1.6, 0.45, STAIRS.x, 2.4, STAIRS.z + 0.55, { bg: '#0ea5a4', fg: '#ffffff' });
  // the street out front
  k.S.box(world, 46, 0.05, 5.2, 0x4a5563, 0, -0.3, 11.7, { edges: false });
  for (let x = -22; x < 23; x += 3) k.S.box(world, 1.4, 0.02, 0.14, C.white, x, -0.26, 11.7, { edges: false });
  k.S.box(world, 46, 0.25, 1.1, 0xd9dde3, 0, -0.3, 14.7, { edges: false });
  // entry and exit driveways
  k.S.box(world, 3, 0.05, 6, 0x4a5563, ENTRY_X, -0.28, 8.2, { edges: false });
  k.S.box(world, 3, 0.05, 6, 0x4a5563, LOOP_X, -0.28, 8.2, { edges: false });

  // barriers: a striped arm on a post that swings up for each car
  function barrier(x, z, side) {
    const post = k.box(world, 0.45, 1.1, 0.45, 0xfacc15, x + side * 1.6, 0, z);
    const pivot = new THREE.Group(); pivot.position.set(x + side * 1.6, 0.95, z); world.add(pivot);
    for (let i = 0; i < 6; i++) k.S.box(pivot, 0.5, 0.14, 0.14, i % 2 ? C.white : C.red, -side * (0.25 + i * 0.5), -0.07, 0, { edges: false });
    return { post, pivot, open: 0, want: false, side };
  }
  const entryArm = barrier(ENTRY_X, 4.4, -1), exitArm = barrier(LOOP_X, 4.6, 1);
  // the west wing: a wider deck with a second entrance (College Football Stadium)
  const wing = new THREE.Group(); world.add(wing);
  const wingWall = k.box(world, 0.4, 3.2, 15.6, 0x9aa3ad, -14.2, 0, -1.6);
  k.S.box(wing, 4.6, 0.2, 15.6, 0xb8bec6, -16.3, -0.2, -1.6, { edges: false });
  k.S.box(wing, 4.6, 3.2, 0.4, 0x9aa3ad, -16.3, 0, -9.6);
  k.S.box(wing, 0.4, 3.2, 15.6, 0x9aa3ad, -18.7, 0, -1.6);
  k.S.box(wing, 4.6, 0.35, 0.45, 0xf2c94c, -16.3, 3.2, -9.6);
  k.S.box(wing, 3, 0.05, 6, 0x4a5563, ENTRY2_X, -0.28, 8.2, { edges: false });
  const wingArrow = k.cone(wing, 0.45, 0.9, C.white, ENTRY2_X, 0.02, 0.5, 3, { edges: false }); wingArrow.rotation.set(Math.PI / 2, 0, Math.PI); wingArrow.scale.y = 0.15;
  k.S.box(wing, 0.6, 1.3, 0.5, 0x334155, ENTRY2_X - 1.6, 0, 5.4);
  k.sign(wing, 'IN 2', 1.2, 0.45, ENTRY2_X, 3.0, 5.7, { bg: '#0ea5a4', fg: '#ffffff' });
  const entryArm2 = barrier(ENTRY2_X, 4.4, -1); wing.add(entryArm2.post, entryArm2.pivot);
  const twoGates = () => !!game.isUnlocked?.('cfootball');
  const floorCap = () => 4 + (game.isUnlocked?.('stadium') ? 1 : 0) + (game.isUnlocked?.('cbasket') ? 1 : 0);
  const decorN = () => Object.values(S.city?.decor || {}).reduce((a, b) => a + (b || 0), 0);
  // the fee is set by the city, not by you: $4 an hour, plus $5 for every City Hall decoration past 10. It doesn't put drivers off
  const fee = () => FEE0 + 5 * Math.max(0, decorN() - 10);
  // ticket machine at the entry
  k.S.box(world, 0.6, 1.3, 0.5, 0x334155, GATE_POST.x, 0, GATE_POST.z + 0.4);
  k.S.box(world, 0.4, 0.3, 0.05, 0x22d3ee, GATE_POST.x, 1.0, GATE_POST.z + 0.67, { edges: false });
  const gateTag = label('', 'sb'); gateTag.position.set(ENTRY_X, 3.0, 4.6); world.add(gateTag);
  const fullSign = label('', 'sb'); fullSign.position.set(ENTRY_X, 4.4, 5.6); world.add(fullSign);
  // toll booth at the exit
  k.S.box(world, 1.6, 2.4, 1.6, 0xf4efe2, BOOTH.x - 0.2, 0, BOOTH.z);
  k.S.box(world, 1.8, 0.2, 1.8, 0xe5484d, BOOTH.x - 0.2, 2.4, BOOTH.z);
  k.S.box(world, 0.05, 0.8, 1.0, C.glass, BOOTH.x + 0.61, 1.2, BOOTH.z, { edges: false });
  k.sign(world, 'PAY', 1.0, 0.4, BOOTH.x - 0.2, 2.65, BOOTH.z + 0.8, { bg: '#e5484d', fg: '#ffffff' });
  addHit(2.2, 2.6, 2.2, BOOTH.x - 0.2, 1.3, BOOTH.z, { type: 'booth' });
  const boothTag = label('', 'sb'); boothTag.position.set(BOOTH.x - 0.2, 3.6, BOOTH.z); world.add(boothTag);
  // the floors board on the back wall
  k.S.box(world, 6.8, 2.2, 0.15, 0x111827, -1, 0.6, -9.35);
  const board = label('', 'sb gboard'); board.position.set(-1, 3.2, -9.2); world.add(board);
  // valet stand and shuttle stop, shown once hired
  const valetStand = new THREE.Group(); world.add(valetStand);
  k.S.box(valetStand, 0.9, 1.1, 0.6, 0x7c2d12, -11.6, 0, 8.0); k.sign(valetStand, 'VALET', 1.2, 0.4, -11.6, 1.5, 8.35, { bg: '#7c2d12', fg: '#fde68a' });
  const shuttleStop = new THREE.Group(); world.add(shuttleStop);
  k.S.cyl(shuttleStop, 0.07, 0.07, 2.4, C.steel, 1, 0, 14.0, 6); k.sign(shuttleStop, 'SHUTTLE', 1.6, 0.45, 1, 2.2, 14.1, { bg: '#0ea5a4', fg: '#ffffff' });

  // ---------- people and cars ----------
  const SKINS = [0xe0ac69, 0xc68642, 0xf1c27d, 0x8d5524];
  function person(shirt, opts = {}) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, opts.pants ?? 0x1f2937, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, opts.pants ?? 0x1f2937, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    if (opts.vest) k.S.box(body, 0.66, 0.5, 0.4, opts.vest, 0, 1.08, 0, { edges: false });
    k.S.ball(body, 0.31, opts.skin ?? SKINS[(Math.random() * 4) | 0], 0, 1.92, 0);
    if (opts.hat) k.S.cyl(body, 0.3, 0.3, 0.14, opts.hat, 0, 2.12, 0, 10);
    bakeStatic(body);
    g.userData.body = body;
    return g;
  }
  const CAR_COLS = [0xe5484d, 0x2f80ed, 0xf2c94c, 0x3cb371, 0xf4f4f5, 0x1f2937, 0x9b51e0, 0xf4a52a, 0x64748b];
  function carMesh(col, kind) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const long = kind === 'van' ? 3.0 : 2.5;
    k.S.box(body, 1.4, 0.6, long, col, 0, 0.25, 0);
    k.S.box(body, 1.25, 0.5, long * 0.52, kind === 'van' ? col : 0xdbeafe, 0, 0.85, kind === 'van' ? -0.1 : -0.15);
    if (kind === 'van') k.S.box(body, 1.3, 0.3, 0.06, 0xdbeafe, 0, 1.0, long / 2 - 0.05, { edges: false });
    for (const z of [-long * 0.32, long * 0.32]) for (const x of [-0.7, 0.7]) { const w = k.cyl(body, 0.27, 0.27, 0.2, 0x111827, x, 0, z, 10, { edges: false }); w.rotation.z = Math.PI / 2; w.position.y = 0.27; }
    g.userData.body = body;
    return g;
  }
  const ents = [];  // people
  const cars = [];
  let nextId = 1;
  function makeEnt(mesh, pos, speed, extra = {}) {
    const e = { mesh, speed, dt: 0, task: null, todo: [], up: false, ...extra };
    mesh.position.copy(pos); scene.add(mesh); ents.push(e);
    return e;
  }
  function removeEnt(e) {
    scene.remove(e.mesh);
    if (e.tag) e.tag.element.remove();
    if (e.hit) dropHit(e.hit);
    const list = e.car ? cars : ents;
    const i = list.indexOf(e); if (i >= 0) list.splice(i, 1);
  }
  const hide = e => { e.mesh.visible = false; e.up = true; };
  const show = (e, at) => { e.mesh.visible = true; e.up = false; if (at) e.mesh.position.copy(at); };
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
  function* wait(e, dur) { let t = 0; yield () => (t += e.dt) >= dur; }
  // stairs: off screen while on an upper floor, a second per floor each way
  function* goUp(e, f) { yield* walk(e, STAIRS); hide(e); yield* wait(e, f * 1.0); }
  function* goDown(e, f) { yield* wait(e, f * 1.0); show(e, V(STAIRS.x + 0.6, STAIRS.z + 1.4)); }

  // ---------- traffic ----------
  // A car only moves when nobody is close in front of it. Two cars that see each other at a
  // corner would wait forever, so the older one goes first.
  const ahead = (c, o) => {
    const dx = o.mesh.position.x - c.mesh.position.x, dz = o.mesh.position.z - c.mesh.position.z, d = Math.hypot(dx, dz);
    if (d > 2.9 || d < 0.01) return false;
    const r = c.mesh.rotation.y;
    return (dx * Math.sin(r) + dz * Math.cos(r)) / d > 0.55;
  };
  const moving = o => o.mesh.visible && o.state !== 'parked' && o.state !== 'up';
  function blocked(c) {
    for (const o of cars) {
      if (o === c || !moving(o) || !ahead(c, o)) continue;
      if (ahead(o, c) && moving(c) && c.id < o.id && !o.broken) continue;
      // a jam that has gone on too long (cars nosed into each other) clears itself: the waiting car squeezes past.
      // Only a broken-down car keeps everyone waiting, and even then not forever
      if ((c.jam || 0) > (o.broken ? 25 : 5)) continue;
      return true;
    }
    return false;
  }
  const carSpeed = () => 4.2 * (G.up.signs ? 1.25 : 1);
  function* drive(c, pts, inLot = true) {
    for (const p of pts) {
      yield () => {
        if (c.broken) return false;
        if (blocked(c)) { c.stuck += c.dt; c.jam = (c.jam || 0) + c.dt; return false; }
        c.jam = Math.max(0, (c.jam || 0) - c.dt * 0.5);
        if (inLot && Math.random() < c.dt * BREAK_RATE && !breakdowns.length) breakDown(c);
        return step(c.mesh, p, c.speed * c.dt);
      };
    }
  }
  function spawnCar(kind = 'car') {
    const mesh = carMesh(CAR_COLS[(Math.random() * CAR_COLS.length) | 0], Math.random() < 0.15 ? 'van' : 'car');
    const c = makeEnt(mesh, V(-24, LANE_Z), carSpeed(), { car: true, id: nextId++, kind, state: 'queue', stuck: 0, broken: false, waited: 0 });
    ents.pop(); cars.push(c);
    c.mesh.rotation.y = Math.PI / 2;
    return c;
  }
  function freeBay() {
    for (let f = 0; f < G.floors; f++) { const i = bays[f].findIndex(b => !b); if (i >= 0) return { f, i }; }
    return null;
  }
  const waitingOutside = () => cars.filter(c => c.state === 'queue').length;
  const qMax = () => QMAX * (twoGates() ? 2 : 1);
  function arrive() {
    const valet = G.staff.valet > 0 && !!game.hotel?.() && Math.random() < 0.2;
    if (!freeBay() || waitingOutside() >= qMax()) { // full, or the line is out of the street: they drive on
      stats.turned++;
      const c = spawnCar('passing');
      c.mesh.position.z = FAR_Z; c.state = 'passing';
      c.task = (function* () { yield* drive(c, [V(24, FAR_Z)], false); removeEnt(c); })();
      return;
    }
    const c = spawnCar(valet ? 'valet' : 'car');
    c.task = carTask(c);
  }
  function* carTask(c) {
    // with two entrances, each car takes the one with fewer cars heading for it
    const n2 = cars.filter(o => o !== c && o.gate2 && (o.state === 'queue' || o.state === 'gate')).length;
    const n1 = cars.filter(o => o !== c && !o.gate2 && (o.state === 'queue' || o.state === 'gate')).length;
    c.gate2 = twoGates() && n2 < n1;
    const GX = c.gate2 ? ENTRY2_X : ENTRY_X, arm = c.gate2 ? entryArm2 : entryArm;
    yield* drive(c, [V(GX, LANE_Z), V(GX, GATE_STOP.z)], false);
    // take a ticket: the barrier only lifts once the car has one
    c.state = 'gate';
    const tTicket = c.kind === 'valet' ? 0.3 : G.staff.gate ? 0.6 : G.up.machine ? 1.0 : 2.0;
    let t = 0;
    yield () => { t += c.dt; c.waited += c.dt; return t >= tTicket; };
    const bay = freeBay();
    if (!bay) { // filled up while they waited: back out onto the street
      stats.turned++; c.state = 'passing';
      yield* drive(c, [V(GX, LANE_Z), V(24, LANE_Z)], false); removeEnt(c); return;
    }
    bays[bay.f][bay.i] = c; c.bay = bay;
    arm.want = true;
    yield () => arm.open > 0.85;
    c.state = 'drive';
    yield* drive(c, [V(GX, 2.4)]);
    arm.want = false;
    const row = bay.i < 6 ? BAY_N : BAY_S, bx = BAY_X[bay.i % 6];
    if (bay.f === 0) {
      yield* drive(c, [V(GX, AISLE_Z), V(bx, AISLE_Z), V(bx, row)]);
      c.mesh.position.set(bx, 0, row);
    } else {
      yield* drive(c, [V(GX, AISLE_Z), V(LOOP_X, AISLE_Z), RAMP]);
      hide(c);
    }
    c.state = bay.f === 0 ? 'parked' : 'up';
    G.total++; stats.cars++;
    if (c.kind === 'valet') { stats.tips += VALET_TIP; S.cash += VALET_TIP; }
    c.parkedAt = clock; c.stay = 25 + Math.random() * 55;
    c.over = c.kind !== 'valet' && Math.random() < 0.15; // some drivers overstay
    if (c.over) c.stay *= 2.4;
    c.hit = addHit(1.8, 1.6, 2.8, 0, 0.8, 0, { type: 'car', c }, c.mesh);
    yield () => clock - c.parkedAt >= c.stay || c.ticketed;
    dropHit(c.hit); c.hit = null;
    if (c.tag && !c.broken) c.tag.visible = false;
    // drivers leave some trash behind
    if (Math.random() < 0.3) { if (bay.f === 0) dropTrash(bx + (Math.random() - 0.5), row + (row < 0 ? 2.2 : -2.2)); else trash[bay.f]++; }
    const hours = Math.max(1, Math.round((clock - c.parkedAt) / HOUR));
    bays[bay.f][bay.i] = null; c.bay = null;
    c.state = 'drive';
    if (bay.f === 0) { yield* drive(c, [V(bx, AISLE_Z), V(LOOP_X, AISLE_Z), EXIT_STOP]); }
    else { show(c, RAMP.clone()); c.mesh.rotation.y = 0; yield* drive(c, [EXIT_STOP]); }
    // pay at the toll booth
    c.state = 'exit'; c.bill = fee() * hours + (G.up.ev ? 2 : 0);
    if (G.up.autoexit) { // the plate reader bills them as they roll up: no stop at the booth
      S.cash += c.bill; stats.fees += c.bill; c.paid = true; stats.auto = (stats.auto || 0) + 1;
    } else exitQ.push(c);
    yield () => { if (!c.paid) c.waited += c.dt; return !!c.paid; };
    exitArm.want = true;
    yield () => exitArm.open > 0.85;
    c.state = 'drive';
    yield* drive(c, [V(LOOP_X, 7.5)], false);
    exitArm.want = false;
    yield* drive(c, [V(LOOP_X, LANE_Z), V(24, LANE_Z)], false);
    stats.wait += c.waited; stats.waitN++;
    removeEnt(c);
  }
  const exitQ = [];
  function payNext(w) { // the front car pays; returns the generator for whoever takes the money
    const c = exitQ[0];
    return (function* () {
      yield* work(w, w === player ? 1.4 : 1.1, p => { boothProg = p; });
      boothProg = 0;
      exitQ.shift();
      S.cash += c.bill; stats.fees += c.bill;
      popup(c.mesh.position, `+${money(c.bill)}`, 'good');
      c.paid = true;
      game.refresh();
    })();
  }
  let boothProg = 0, boothBy = null;

  // ---------- breakdowns: a stalled car blocks everyone behind it ----------
  const breakdowns = [];
  function breakDown(c) {
    c.broken = true; c.fixBy = null; breakdowns.push(c);
    c.tag ||= label('', 'sb'); c.tag.position.set(0, 2.4, 0); c.mesh.add(c.tag);
    c.tag.visible = true; setTag(c.tag, '<div class="sn">&#9888; Broken down</div>');
    c.fixHit = addHit(2, 1.8, 3, 0, 0.9, 0, { type: 'fix', c }, c.mesh);
    stats.breaks++;
    c.brokeAt = clock;
    toast(crew.tow.length ? 'A car broke down: the tow driver is on the way' : 'A car broke down and is blocking traffic: its driver will get it going (a tow truck driver is faster)');
  }
  function* fixCar(w, c) {
    if (!c.broken || c.fixBy) return;
    c.fixBy = w;
    yield* walk(w, V(c.mesh.position.x - 1.2, c.mesh.position.z));
    yield* work(w, 2.4, p => { c.fixP = p; });
    fixed(c);
  }
  function fixed(c) {
    c.broken = false; c.fixBy = null; c.fixP = 0;
    const i = breakdowns.indexOf(c); if (i >= 0) breakdowns.splice(i, 1);
    if (c.fixHit) { dropHit(c.fixHit); c.fixHit = null; }
    c.tag.visible = false;
  }

  // ---------- trash ----------
  const litter = []; // ground floor pieces
  function dropTrash(x, z) {
    const g = new THREE.Group();
    k.S.box(g, 0.35, 0.25, 0.3, [0xfacc15, 0xe5484d, 0xf4f4f5][(Math.random() * 3) | 0], 0, 0, 0);
    k.S.cyl(g, 0.12, 0.12, 0.3, 0x93c5fd, 0.35, 0, 0.15, 6);
    g.position.set(x, 0, z); g.rotation.y = Math.random() * 6; world.add(g);
    const t = { g, by: null };
    t.hit = addHit(1.2, 1, 1.2, 0, 0.4, 0, { type: 'trash', t }, g);
    litter.push(t);
  }
  function* pickUp(w, t) {
    if (t.by) return;
    t.by = w;
    yield* walk(w, V(t.g.position.x + 0.5, t.g.position.z + 0.5));
    yield* work(w, 0.8);
    dropHit(t.hit); world.remove(t.g);
    const i = litter.indexOf(t); if (i >= 0) litter.splice(i, 1);
    stats.cleaned++;
  }
  const floorBy = [];
  function* cleanFloor(w, f) {
    if (floorBy[f] || !trash[f]) return;
    floorBy[f] = w;
    yield* goUp(w, f);
    while (trash[f] > 0) { yield* work(w, 0.9); trash[f]--; stats.cleaned++; }
    floorBy[f] = null;
    yield* goDown(w, f);
  }

  // ---------- prowlers: someone trying car doors ----------
  let prowler = null, prowlT = 60;
  function spawnProwler() {
    const targets = cars.filter(c => c.state === 'parked');
    if (!targets.length) return;
    const car = targets[(Math.random() * targets.length) | 0];
    const e = makeEnt(person(0x1f2937, { hat: 0x111827, pants: 0x111827 }), V(-2, 13.5), 2.6, { name: 'Prowler', handled: false, by: null, t: 0 });
    e.tag = label('<div class="sn">&#9888; Prowler</div>', 'sb'); e.tag.position.set(0, 2.6, 0); e.mesh.add(e.tag);
    e.hit = addHit(1.2, 2.2, 1.2, 0, 1.1, 0, { type: 'prowler' }, e.mesh);
    e.task = (function* () {
      yield* walk(e, V(car.mesh.position.x + 1.3, car.mesh.position.z));
      yield () => { e.t += e.dt; e.mesh.userData.body.rotation.z = Math.sin(clock * 9) * 0.12; return e.handled || e.t > 18; };
      e.mesh.userData.body.rotation.z = 0;
      if (!e.handled) { stats.breakins++; S.rep = Math.max(1, S.rep - 0.03); popup(e.mesh.position, 'A car was broken into: -0.03 rep', 'bad'); }
      else popup(e.mesh.position, 'Walked out', 'good');
      e.handled = true;
      yield* walk(e, V(-2, 13.5));
      removeEnt(e); prowler = null;
    })();
    prowler = e;
  }
  function* walkOut(w) {
    const e = prowler; if (!e || e.handled || e.by) return;
    e.by = w;
    yield* walk(w, V(e.mesh.position.x - 0.9, e.mesh.position.z));
    yield* work(w, 1.3);
    e.handled = true;
  }
  const prowlerOpen = () => prowler && !prowler.handled && !prowler.by && prowler.t > 1;

  // ---------- you ----------
  // the garage manager (once hired) fills whichever gap is open; until then they stay out of sight
  const player = makeEnt(person(0x1e3a5f, { vest: 0xfacc15, hat: 0x1e3a5f }), HOME, 4.6, { name: 'Manager' });
  const youTag = label('Manager', 'ytag mgr'); youTag.position.set(0, 2.8, 0); player.mesh.add(youTag);
  const trainYou = () => { player.pace = 1.2; player.mesh.visible = !!G.staff.manager; };
  trainYou();
  function autoJob() {
    const b = breakdowns.find(c => !c.fixBy && !crew.tow.length); if (b) return { label: 'Pushing a broken-down car', run: () => fixCar(player, b) };
    if (prowlerOpen() && !crew.security.length) return { label: 'Walking a prowler out', run: () => walkOut(player) };
    if (exitQ.length && !boothBy) return { label: 'Working the toll booth', run: () => boothShift(player) };
    const t = !crew.janitor.length && litter.find(x => !x.by); if (t) return { label: 'Picking up trash', run: () => pickUp(player, t) };
    return null;
  }
  function* playerLoop() {
    for (;;) {
      let job = null;
      yield () => !!(G.staff.manager && (job = autoJob()));
      player.doing = job.label;
      yield* job.run();
      player.doing = '';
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
  // working the booth: stay and take money while cars keep coming, until another job is waiting
  function* boothShift(w) {
    yield () => !boothBy || boothBy === w; // one person at the booth at a time
    yield* walk(w, BOOTH);
    w.mesh.rotation.y = Math.PI / 2;
    boothBy = w;
    let idle = 0;
    for (;;) {
      if (exitQ.length && exitQ[0].mesh.position.distanceTo(EXIT_STOP) < 0.3) { idle = 0; yield* payNext(w); continue; }
      if (w === player && otherWork()) break;
      if (w !== player && w.mgr && (otherWork() || idle > 4)) break;
      let t = 0; yield () => (t += w.dt) > 0.25; idle += 0.25;
      if (w === player && idle > 6) break;
    }
    boothBy = null;
  }

  // ---------- staff ----------
  const crew = { gate: [], cashier: [], janitor: [], tow: [], security: [], enforcer: [], shuttle: [], valet: [], manager: [] };
  function spawnStaff(id) {
    if (id === 'gate') { const m = person(0x0e7490, { vest: 0xfacc15, hat: 0x0e7490 }); m.position.copy(V(GATE_POST.x - 0.6, GATE_POST.z - 0.4)); m.rotation.y = Math.PI / 2; scene.add(m); crew.gate.push(m); }
    if (id === 'cashier') { const e = makeEnt(person(0xe5484d, { hat: 0xe5484d }), V(BOOTH.x - 0.4, BOOTH.z - 1.6), 3.6, { name: 'Cashier' }); crew.cashier.push(e); e.task = (function* () { for (;;) { yield* boothShift(e); } })(); }
    if (id === 'janitor') {
      const e = makeEnt(person(0x15803d, { pants: 0x15803d, hat: 0x15803d }), V(STAIRS.x + 1.2 + crew.janitor.length, STAIRS.z + 2), 3.6, { name: 'Janitor' });
      e.home = e.mesh.position.clone(); crew.janitor.push(e);
      e.task = (function* () {
        for (;;) {
          const t = litter.find(x => !x.by);
          if (t) { yield* pickUp(e, t); continue; }
          const f = trash.findIndex((n, i) => i > 0 && n > 0 && !floorBy[i]);
          if (f > 0) { yield* cleanFloor(e, f); continue; }
          yield* walk(e, e.home);
          yield () => litter.some(x => !x.by) || trash.some((n, i) => i > 0 && n > 0 && !floorBy[i]);
        }
      })();
    }
    if (id === 'tow') {
      const e = makeEnt(person(0xf97316, { vest: 0xfacc15, hat: 0xf97316 }), V(1.5, 3.3), 4.2, { name: 'Tow driver' });
      e.home = e.mesh.position.clone(); crew.tow.push(e);
      e.task = (function* () {
        for (;;) {
          yield* walk(e, e.home);
          yield () => breakdowns.some(c => !c.fixBy);
          const c = breakdowns.find(x => !x.fixBy);
          if (c) yield* fixCar(e, c);
        }
      })();
    }
    if (id === 'security') {
      const e = makeEnt(person(0x111827, { pants: 0x111827, hat: 0x111827 }), V(-6, 3.4), 4, { name: 'Security' });
      e.home = e.mesh.position.clone(); crew.security.push(e);
      e.task = (function* () { for (;;) { yield* walk(e, e.home); yield () => prowlerOpen(); yield* walkOut(e); } })();
    }
    if (id === 'enforcer') {
      const e = makeEnt(person(0x1d4ed8, { vest: 0xfde047, hat: 0x1d4ed8 }), V(9.5, 2.6), 3.6, { name: 'Enforcer' });
      e.home = e.mesh.position.clone(); crew.enforcer.push(e);
      e.task = (function* () {
        for (;;) {
          yield* walk(e, e.home);
          yield () => cars.some(overdue);
          const c = cars.find(overdue);
          if (!c) continue;
          c.ticketBy = e;
          const f = c.bay?.f || 0;
          if (f === 0) yield* walk(e, V(c.mesh.position.x + 1.4, c.mesh.position.z + (c.mesh.position.z < 0 ? 1.6 : -1.6)));
          else yield* goUp(e, f);
          yield* work(e, 1.0);
          if (f > 0) yield* goDown(e, f);
          if (c.state === 'parked' || c.state === 'up') ticket(c); else c.ticketBy = null;
        }
      })();
    }
    if (id === 'shuttle') {
      const van = carMesh(0x0ea5a4, 'van'); van.position.set(-1.5, 0, LANE_Z + 2.2); van.rotation.y = Math.PI / 2; scene.add(van);
      const d = person(0x0ea5a4, { hat: 0x0ea5a4 }); d.position.set(0.3, 0, 13.9); scene.add(d);
      crew.shuttle.push({ van, d, t: 0 });
    }
    if (id === 'valet') { const m = person(0x7c2d12, { vest: C.paper, hat: 0x7c2d12 }); m.position.set(-11.6, 0, 7.1); scene.add(m); crew.valet.push(m); }
    if (id === 'manager') trainYou(); // the manager figure is already here, out of sight until hired
  }
  const overdue = c => c.over && !c.ticketed && !c.ticketBy && (c.state === 'parked' || c.state === 'up') && clock - c.parkedAt > c.stay / 2.4 + 4;
  function ticket(c) {
    c.ticketed = true; c.ticketBy = null;
    S.cash += FINE; stats.fines += FINE;
    if (c.state === 'parked') popup(c.mesh.position, `Ticketed: +${money(FINE)}`, 'good');
  }
  const otherWork = () => breakdowns.some(c => !c.fixBy) || prowlerOpen();
  // saves from before the opening-crew rule: a venue that was already running gets its missing crew for free, once
  if (!G.crewGift) { if (GARAGE_STAFF.some(s => G.staff[s.id] > 0) || (G.total || G.cars || 0) > 0) for (const id of ['cashier']) if (!G.staff[id]) G.staff[id] = 1; G.crewGift = 1; }
  for (const s of GARAGE_STAFF) for (let n = 0; n < G.staff[s.id]; n++) spawnStaff(s.id);
  // the opening crew: a toll booth cashier, before anything else; drivers only come in once they are on
  const crewReady = () => G.staff.cashier > 0;
  function lockReason(s) {
    if (!crewReady() && s.id !== 'cashier') return 'Hire a toll booth cashier first';
    if (s.needs === 'hotel' && !game.hotel?.()) return 'Needs the Hotel';
    if (s.needs === 'all' && GARAGE_STAFF.some(x => x.id !== 'manager' && !G.staff[x.id])) return 'Hire everyone else first';
    return '';
  }

  // ---------- input ----------
  let active = false;
  const daytime = () => game.dayRunning?.() ?? true;
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    // the staff do the work: clicks say who handles it
    if (a.type === 'booth') toast(crew.cashier.length ? 'Your cashier works the toll booth' : 'Hire a toll booth cashier so drivers can pay and leave');
    else if (a.type === 'fix') toast(crew.tow.length ? 'The tow driver is on the way' : 'The driver will get it going again soon. A tow truck driver clears breakdowns fast');
    else if (a.type === 'trash') toast(crew.janitor.length ? 'Your janitor picks up trash' : 'Hire a janitor to pick up trash');
    else if (a.type === 'prowler') toast(crew.security.length ? 'Security is on it' : 'Hire a security guard to walk prowlers out');
    else if (a.type === 'car') { const c = a.c; toast(c.over ? (crew.enforcer.length ? 'Overstayed: the parking enforcer will ticket it' : 'Overstayed: a parking enforcer would ticket it') : `Parked ${Math.round(clock - c.parkedAt)}s`); }
  }
  function floorJob(f) {
    toast(!trash[f] ? `Floor ${f + 1} is clean` : crew.janitor.length ? 'Your janitor cleans the floors' : 'Hire a janitor to clean the floors');
  }
  const ringGeo = new THREE.RingGeometry(1.0, 1.2, 32); ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) {
    const a = hit?.userData.act;
    ring.visible = !!a;
    if (!a) return;
    const p = new THREE.Vector3(); hit.getWorldPosition(p);
    ring.position.set(p.x, 0.05, p.z);
  }
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null) return;
    if (!active) return;
    const o = label(text, `pop ${cls}`);
    o.position.set(pos.x, 3.0, pos.z); scene.add(o); pops.push({ o, t: 1.4 });
  }
  const toastEl = document.getElementById('gtoast');
  let toastT = 0;
  function toast(msg) { if (!active) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.4; }
  function setTag(tag, html) {
    tag.visible = !!html;
    if (tag.element.dataset.h !== html) { tag.element.innerHTML = html; tag.element.dataset.h = html; }
  }

  // ---------- rush hours, tied to what is happening around the city ----------
  let rush = null, rushT = 50 + Math.random() * 60;
  function rushReason() {
    const r = ['Office lunch rush'];
    if (game.hotel?.()) r.push('Conference at the Hotel');
    if (S.trattoria?.open) r.push('Dinner rush at the Trattoria');
    if (game.bus?.()) r.push('Coaches delayed: everyone drove');
    if (S.city?.festival > 0) r.push('City festival');
    if (game.isUnlocked?.('aquarium')) r.push('Big day at the Aquarium');
    return r[(Math.random() * r.length) | 0];
  }

  // ---------- panel ----------
  let stats;
  const resetStats = () => { stats = { cars: 0, fees: 0, fines: 0, tips: 0, turned: 0, breaks: 0, breakins: 0, cleaned: 0, wait: 0, waitN: 0, blockedT: 0 }; };
  resetStats();
  const $ = id => document.getElementById(id);
  const btn = (attr, price, text = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${text}</button>`;
  const upList = () => [
    { id: 'floor', name: `Floor ${G.floors + 1}`, price: G.floors < floorCap() ? FLOOR_COST[G.floors - 1] : null, sub: `${BAYS} more bays up the ramp`, done: G.floors >= MAX_FLOORS,
      lock: G.floors < MAX_FLOORS && G.floors >= floorCap() ? (G.floors === 4 && !game.isUnlocked?.('stadium') ? 'Needs the Stadium' : 'Needs the College Basketball Arena') : '' },
    ...UPGRADES.map(u => ({ ...u, price: G.up[u.id] ? null : u.price })),
    { id: 'autoexit', name: 'Automatic exit', sub: 'A plate reader bills drivers as they reach the exit: no stop at the toll booth, the barrier lifts at once', price: G.up.autoexit || decorN() < AUTOEXIT_DECOR ? null : AUTOEXIT_PRICE,
      lock: !G.up.autoexit && decorN() < AUTOEXIT_DECOR ? `${decorN()} / ${AUTOEXIT_DECOR} City Hall decorations` : '' },
  ];
  function hire(id) {
    const s = GARAGE_STAFF.find(x => x.id === id);
    const price = s?.cost[G.staff[id]];
    if (price == null) return 'Fully staffed';
    if (lockReason(s)) return lockReason(s);
    if (S.cash < price) return 'Not enough cash';
    S.cash -= price; G.staff[id]++; spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return '';
  }
  function renderPanel() {
    if (!active) return;
    $('gstaff').innerHTML = GARAGE_STAFF.map(s => {
      const n = G.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-hire="${s.id}"`, price)}</div>`;
    }).join('');
    $('gstaff').querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.hire); if (m) toast(m); });
    $('gups').innerHTML = upList().map(u => `<div class="srow"><div class="grow"><b>${u.done ? 'All floors open' : u.name}</b><div class="sub">${u.done ? `${MAX_FLOORS} floors, ${nBays()} bays` : u.sub}</div></div>
      ${u.lock ? `<span class="lockd">${u.lock}</span>` : u.price == null ? '<span class="hired">Done</span>' : btn(`data-up="${u.id}"`, u.price)}</div>`).join('');
    $('gups').querySelectorAll('[data-up]').forEach(b => b.onclick = () => {
      const u = upList().find(x => x.id === b.dataset.up);
      if (!u || u.price == null || S.cash < u.price) return;
      S.cash -= u.price;
      if (u.id === 'floor') G.floors++; else G.up[u.id] = 1;
      showUps(); game.refresh(); game.save(); renderPanel();
    });
    updatePanel();
  }
  function updatePanel() {
    if (!active) return;
    $('gday').textContent = `Day ${S.day}`;
    $('gstars').innerHTML = `${'&#9733;'.repeat(Math.round(G.stars))}${'&#9734;'.repeat(5 - Math.round(G.stars))} Garage rating ${G.stars.toFixed(1)} &middot; short waits at the barriers, free bays and clean floors raise it`;
    $('gsum').innerHTML = `Fee <b>${money(fee())} an hour</b>${decorN() > 10 ? ` (+${money(5 * (decorN() - 10))} for City Hall decorations)` : ''} &middot; ${used()} of ${nBays()} bays taken &middot; ${waitingOutside()} waiting outside &middot; ${exitQ.length} at the booth<br>
      Today: ${stats.cars} cars, ${money(stats.fees + stats.fines + stats.tips)} taken${stats.turned ? `, ${stats.turned} drove on (full or long line)` : ''}${rush ? `<br><b>Rush hour: ${rush.why}</b>` : ''}`;
    if ($('gwho')) { const h = whoRows([['Take payment at the booth', crew.cashier.length ? 'Cashier' : ''], ['Hand out tickets at the gate', crew.gate.length ? 'Gate attendant' : '!Drivers, slowly'], ['Clear broken-down cars', crew.tow.length ? 'Tow driver' : '!Their drivers, slowly'],
      ['Pick up trash', crew.janitor.length ? 'Janitor' : ''], ['Walk out prowlers', crew.security.length ? 'Security guard' : ''], ['Ticket overstaying cars', crew.enforcer.length ? 'Enforcer' : '']]); if ($('gwho').dataset.h !== h) { $('gwho').innerHTML = h; $('gwho').dataset.h = h; } }
    $('gyou').textContent = !crewReady() ? 'Hire your opening crew first: a toll booth cashier. Drivers come in once they are on.' : G.staff.manager ? `Manager: ${player.doing ? player.doing.toLowerCase() : 'keeping an eye on things'}` : '';
    $('gfloors').innerHTML = Array.from({ length: MAX_FLOORS }, (_, j) => MAX_FLOORS - 1 - j).map(f => {
      const open = f < G.floors;
      return `<div class="gfl${open ? '' : ' locked'}"><span class="gfn">${f + 1}</span><div class="gbays">${bays[f].map(c => `<i class="${!open ? 'x' : !c ? 'free' : c.over && clock - c.parkedAt > c.stay / 2.4 + 4 && !c.ticketed ? 'over' : 'taken'}"></i>`).join('')}</div>
        ${open && f > 0 ? `<button class="hire gclean" data-floor="${f}" ${trash[f] ? '' : 'disabled'}>${trash[f] ? `&#128465; ${trash[f]}` : 'Clean'}</button>` : `<span class="gtr">${f === 0 && litter.length ? `&#128465; ${litter.length}` : ''}</span>`}</div>`;
    }).join('');
    $('gfloors').querySelectorAll('[data-floor]').forEach(b => b.onclick = () => floorJob(+b.dataset.floor));
    document.querySelectorAll('#gstaff [data-hire], #gups [data-up]').forEach(b => {
      const s = GARAGE_STAFF.find(x => x.id === b.dataset.hire), u = upList().find(x => x.id === b.dataset.up);
      const p = s ? s.cost[G.staff[s.id]] : u?.price;
      b.disabled = p == null || S.cash < p;
    });
  }
  function showUps() {
    ramp.visible = G.floors > 1; rampCones.visible = G.floors <= 1;
    wing.visible = twoGates(); wingWall.visible = !twoGates();
    valetStand.visible = G.staff.valet > 0; shuttleStop.visible = G.staff.shuttle > 0;
  }
  showUps();

  // ---------- update ----------
  let clock = 0, uiT = 0, spawnT = 2;
  function update(dt) {
    const running = daytime();
    if (!running) dt = 0;
    clock += dt;
    if (running) {
      if (game.dayInfo?.()?.doors) {
        // demand: reputation, the fee you set, the shuttle and rush hours
        const feeF = 1;
        const demand = (0.7 + 0.14 * S.rep + 0.12 * G.floors + 0.04 * (game.openCount?.() || 0)) * feeF * (crew.shuttle.length ? 1.1 : 1) * (rush ? 2.8 : 1) * (S.city?.festival > 0 ? 1.3 : 1);
        spawnT -= dt;
        if (spawnT <= 0) { spawnT = (4 / demand) * (0.6 + Math.random() * 0.8); if (crewReady()) arrive(); }
        for (const c of [...breakdowns]) if (!c.fixBy && clock - (c.brokeAt ?? clock) > 30) fixed(c); // with no tow driver, the driver gets it going in the end
        rushT -= dt;
        if (rushT <= 0) {
          if (rush) { rush = null; rushT = 60 + Math.random() * 90; }
          else { rush = { why: rushReason() }; rushT = 20 + Math.random() * 12; toast(`Rush hour: ${rush.why}`); }
        }
        prowlT -= dt;
        if (prowlT <= 0) { prowlT = 70 + Math.random() * 80; if (!prowler && G.total >= 15) spawnProwler(); }
      }
      if (breakdowns.length) stats.blockedT += dt;
    }
    if (wing.visible !== twoGates()) showUps();
    for (const arm of [entryArm, entryArm2, exitArm]) {
      arm.open += ((arm.want ? 1 : 0) - arm.open) * Math.min(1, dt * 6);
      arm.pivot.rotation.z = -arm.side * arm.open * 1.45;
    }
    for (const s of crew.shuttle) { // the shuttle van loops off to the venues and back
      s.t += dt;
      const ph = s.t % 34;
      if (s.ph < 22 && ph >= 22 && game.dayInfo?.()?.phase === 'open') { // the van pulls out full of drivers heading to an attraction
        const dest = [game.aquarium?.(), game.theater?.()].filter(Boolean);
        const v = dest[(Math.random() * dest.length) | 0], n = 3 + ((Math.random() * 3) | 0);
        if (v === game.theater?.()) { v.sendGuests(1, 'bus'); v.sendGuests(1, 'bus'); } else v?.sendGuests(n, 'bus');
        if (v) stats.shuttled = (stats.shuttled || 0) + n;
      }
      s.ph = ph;
      s.van.position.x = ph < 22 ? -1.5 : ph < 28 ? -1.5 + (ph - 22) * 5 : -1.5 - (34 - ph) * 5;
      s.d.visible = ph < 22;
    }
    for (const e of [...ents, ...cars]) {
      e.dt = dt * (e.pace || 1);
      if (!e.task || dt === 0) continue;
      if (!e.cond) { const n = e.task.next(); if (n.done) { e.task = null; continue; } e.cond = n.value; }
      if (e.cond()) e.cond = null;
      const body = e.mesh.userData.body;
      if (body && !e.car) {
        const p = e.mesh.position, mv = e.lx !== undefined && Math.hypot(p.x - e.lx, p.z - e.lz) > 0.001;
        e.lx = p.x; e.lz = p.z;
        body.position.y = mv ? Math.abs(Math.sin(clock * 11 + e.mesh.id)) * 0.06 : 0;
        body.rotation.x = e.working ? Math.sin(clock * 10) * 0.1 : 0;
      }
    }
    if (!active) return;
    youTag.visible = player.mesh.visible;
    for (const c of breakdowns) if (c.fixP) setTag(c.tag, `<div class="sc">Pushing<div class="bar"><i style="width:${c.fixP * 100}%"></i></div></div>`);
    const gc = cars.find(c => c.state === 'gate');
    setTag(gateTag, gc ? '<div class="sn">Ticket</div>' : '');
    setTag(fullSign, !freeBay() ? '<div class="sc full">FULL</div>' : `<div class="sn">${nBays() - used()} free</div>`);
    setTag(boothTag, boothProg ? `<div class="sc">Paying<div class="bar"><i style="width:${boothProg * 100}%"></i></div></div>` : exitQ.length && !boothBy ? `<div class="sn">Pay booth <span class="q">${exitQ.length}</span></div>` : '');
    boothTag.element.classList.toggle('want', !!exitQ.length && !boothBy);
    setTag(board, `<div class="sn">${Array.from({ length: G.floors }, (_, f) => G.floors - 1 - f).map(f => `Floor ${f + 1}: ${bays[f].filter(Boolean).length}/${BAYS}`).join('<br>')}</div>`);
    for (const c of cars) if (c.state === 'parked' && !c.broken) {
      const late = overdue(c);
      if (late && !c.tag) { c.tag = label('', 'sb'); c.tag.position.set(0, 2.2, 0); c.mesh.add(c.tag); }
      if (c.tag) setTag(c.tag, late ? '<div class="sn">Overstayed</div>' : '');
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t -= 1 / 60; p.o.position.y += 0.015;
      if (p.t <= 0) { scene.remove(p.o); p.o.element.remove(); pops.splice(i, 1); }
    }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  function enter() { active = true; renderPanel(); }
  function leave() { active = false; ring.visible = false; toastEl.hidden = true; game.save(); }
  const wages = () => GARAGE_STAFF.reduce((a, s) => a + s.wage * G.staff[s.id], 0);
  // end of the city day: the garage rating moves toward how today went
  function nightly() {
    const s = stats, starsWas = G.stars;
    const seen = s.cars + s.turned;
    const avgWait = s.waitN ? s.wait / s.waitN : 0;
    const left = litter.length + trash.reduce((a, n) => a + n, 0);
    const target = 3.2 - (seen ? (s.turned / seen) * 2 : 0) - Math.min(1.2, Math.max(0, avgWait - 3) * 0.12) - Math.min(0.8, left * 0.08)
      - s.breakins * 0.3 - Math.min(0.6, s.blockedT / 60) + 0.15 * (G.staff.gate > 0) + 0.15 * (G.staff.janitor > 0) + 0.15 * (G.staff.security > 0) + 0.2 * G.up.signs + 0.2 * (G.staff.valet > 0);
    if (seen) G.stars = Math.max(1, Math.min(5, G.stars + (target - G.stars) * 0.5));
    resetStats();
    return { ...s, stars: G.stars, starsWas };
  }
  const jobs = () => GARAGE_STAFF.map(s => ({ ...s, n: G.staff[s.id], price: s.cost[G.staff[s.id]], lock: lockReason(s) }));
  const diners = () => 1;
  const valet = () => G.staff.valet > 0;
  const alert = () => (!crewReady() ? { text: 'Hire a toll booth cashier to open the garage', bad: true } : breakdowns.length && stats.blockedT > 6 ? { text: 'A broken-down car is blocking the lane', bad: true } : exitQ.length >= 4 && !boothBy ? { text: `${exitQ.length} cars waiting to pay`, bad: false } : null);
  return { buys: () => upList().map(u => u.price == null), peek: () => stats, scene, hits: () => hits.filter(h => h.parent?.visible !== false), update, click, hover, enter, leave, hire, jobs, wages, nightly, alert, dayStats: () => stats, diners, valet, zoom: 1.9,
    _t: { cars, ents, bays, trash, litter, player, exitQ, arrive, breakDown, spawnProwler, G, floorJob, rush: () => rush, setRush: on => { rush = on ? { why: 'Test' } : null; rushT = on ? 30 : 60; } } };
}
