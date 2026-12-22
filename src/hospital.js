import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';

// The Hospital: a lobby like the Hotel's. Patients check in at reception, a nurse triages them in the triage area next to it,
// then they wait in the chairs until a room and the right staff are free. Rooms aren't drawn: patients go through a door and
// the Rooms card lists who is in each one, like the Hotel's room board. Free doctors, nurses, janitors and the surgeon wait
// in the triage area until they're needed.
// Patients: walk-ins $40 (doctor), standard visits $90 (doctor and a nurse), emergencies by ambulance $250 (skip triage,
// transferred elsewhere if not seen fast), surgery $600 (surgeon and a nurse in the operating room), air-lifts $900.
const KINDS = {
  walk: { name: 'Walk-in', pay: 40, time: 7, short: 'Walk-in' },
  std:  { name: 'Standard visit', pay: 90, time: 10, short: 'Standard' },
  er:   { name: 'Emergency', pay: 250, time: 11, short: 'Emergency' },
  surg: { name: 'Surgery', pay: 600, time: 18, short: 'Surgery' },
  air:  { name: 'Air-lift', pay: 900, time: 14, short: 'Air-lift' },
};
export const HP_STAFF = [
  { id: 'receptionist', name: 'Receptionist', role: 'Checks patients in at the desk. Opening crew', cost: [1800], wage: 25, kind: 'job' },
  { id: 'nurse', name: 'Nurse', role: 'Triages patients, and goes in with standard visits and surgery. Opening crew', cost: [2700, 4500, 8000, 12000], wage: 35, kind: 'job' },
  { id: 'doctor', name: 'Doctor', role: 'Treats patients in the ER rooms. Opening crew; each ER-room upgrade unlocks one more, and a 4th comes with all 8 rooms and a Senior physician', cost: [6000, 10000, 15000, 21000], wage: 70, kind: 'job' },
  { id: 'janitor', name: 'Janitor', role: 'Cleans a room after every patient. Opening crew', cost: [1500, 4000], wage: 20, kind: 'job' },
  { id: 'paramedic', name: 'Paramedic', role: 'Brings emergencies in by ambulance (and from the helipad)', cost: [9000], wage: 45, kind: 'job' },
  { id: 'surgeon', name: 'Surgeon', role: 'Operates in the operating room: some standard patients need surgery', cost: [24000], wage: 140, kind: 'job' },
  { id: 'pharmacist', name: 'Pharmacist', role: 'Like the Hotel concierge, with prescriptions: most patients buy one on the way out (+$15–30)', cost: [7500], wage: 40, kind: 'job' },
  { id: 'senior', name: 'Senior physician', role: 'Oversees the ER: every treatment is 25% quicker and standard visits pay $20 more. Needs 3 doctors', cost: [36000], wage: 160, kind: 'job' },
  { id: 'manager', name: 'Manager', role: 'Check-in and triage go 15% faster', cost: [15000], wage: 90, kind: 'boss' },
];
const GATE = ['receptionist', 'nurse', 'doctor', 'janitor'];
const ROOMS = [4, 6, 8], ROOM_COST = [12000, 30000];
const CHAIRS = [6, 10, 14, 18], CHAIR_COST = [6000, 12000, 21000];
const TRIAGE_COST = [18000, 39000];
const UPS = {
  bay: [21000, 'Ambulance bay', 'Emergencies arrive by ambulance ($250 each). Needed for a paramedic'],
  pharm: [18000, 'Pharmacy', 'A window by the exit. Needed for a pharmacist'],
  xray: [27000, 'X-ray room', 'Standard visits pay +$40'],
  or: [51000, 'Operating room', 'Surgery ($600). Needed for a surgeon'],
  heli: [99000, 'Helipad', 'Air-lifted emergencies ($900), a few a day. Needs a paramedic'],
  vets: [45000, 'Vet training program', 'Vets train here: sick animals at the Aquarium, Animal Farm and Zoo heal twice as fast'],
};
const CHECKIN = 1.6, TRIAGE = 5, CLEAN = 3.5, PATIENCE_SEAT = 100, PATIENCE_STAND = 45, ER_PATIENCE = 25, AIR_PATIENCE = 35;

// the lobby: x -14..14, z -10..9, the front door at x 0; rooms are through the doors in the back wall
const XW = -14, XE = 14, ZB = -10, ZF = 9;
const V = (x, z) => new THREE.Vector3(x, 0, z);
const ENTRY = V(0, ZF + 2.4), INSIDE = V(0, 7.6);
const DESK = V(-6.5, 5.0), RECEP = V(-6.5, 3.8), CHECK = V(-6.5, 6.4);
const BAYS = [{ chair: V(-12.4, 2.6), nurse: V(-10.9, 2.6) }, { chair: V(-12.4, -0.8), nurse: V(-10.9, -0.8) }];
const STAFF_SPOTS = [V(-12.6, -3.4), V(-11.2, -3.4), V(-9.8, -3.4), V(-12.6, -4.8), V(-11.2, -4.8), V(-9.8, -4.8), V(-12.6, -6.2), V(-11.2, -6.2), V(-9.8, -6.2)];
const SEATS = []; for (const z of [5.4, 3.0, 0.6]) for (let c = 0; c < 6; c++) SEATS.push(V(2.0 + c * 1.5, z));
const STAND = []; for (const z of [-1.6, -2.8]) for (let c = 0; c < 7; c++) STAND.push(V(2.0 + c * 1.3, z));
const ER_DOOR = V(-2.5, ZB + 0.8), OR_DOOR = V(5, ZB + 0.8), XRAY_DOOR = V(10.5, ZB + 0.8);
const PHARM = V(11.0, 6.2), PHARMACIST = V(13.0, 6.2);
const SIDE = V(XE - 1, -6.5), BAY_AT = V(XE + 4.6, -6.5), HELI_AT = V(XE + 5.2, 3.5);
const SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899, 0x64748b, 0xf97316];
const STAFF_LOOK = { receptionist: [0x0ea5e9, null], nurse: [0x60a5fa, 0x60a5fa], doctor: [0xf8fafc, null], janitor: [0xa16207, 0x78350f],
  paramedic: [0xf97316, null], surgeon: [0x16a34a, 0x16a34a], pharmacist: [0x8b5cf6, null], senior: [0xf8fafc, 0x1e3a8a], manager: [0x1f2937, null] };
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createHospital(game) {
  const S = game.state;
  S.hospital = { open: true, staff: {}, up: {}, er: 0, chairs: 0, triage: 0, ...(S.hospital || {}) };
  const A = S.hospital;
  A.stars ??= 2.5;
  for (const s of HP_STAFF) A.staff[s.id] ??= 0;
  const crewReady = () => GATE.every(id => A.staff[id] > 0);
  const crewLeft = () => GATE.filter(id => !A.staff[id]).map(id => HP_STAFF.find(s => s.id === id).name.toLowerCase());
  const nChairs = () => CHAIRS[A.chairs];
  const speed = () => (1 + 0.3 * A.triage) * (A.staff.manager ? 1.15 : 1);
  const isOpen = id => !!game.isUnlocked?.(id);
  const daytime = () => game.dayRunning?.() ?? true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe2e8f0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4d6, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(12, 24, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group();
  scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z);
    m.userData.act = act;
    world.add(m); hits.push(m);
    return m;
  };

  // ---------- the lobby ----------
  const extras = new THREE.Group(); world.add(extras);
  (function buildLobby() {
    const W = XE - XW, CX = (XE + XW) / 2, D = ZF - ZB, CZ = (ZF + ZB) / 2;
    k.S.box(world, W + 22, 0.3, D + 8, 0x9ca3af, CX + 3, -0.62, CZ + 1, { edges: false }).castShadow = false; // the street and lot
    k.S.box(world, W, 0.32, D, 0xf1f5f9, CX, -0.32, CZ, { edges: false }).castShadow = false;                // lobby floor
    k.S.box(world, 6, 0.02, 9.2, 0xbfdbfe, -11, 0, -1.6, { edges: false }).castShadow = false;               // the triage area
    k.S.box(world, 2.4, 0.02, D, 0xe2e8f0, 0, 0, CZ, { edges: false }).castShadow = false;                   // the center aisle
    // walls: back full height with the doors to the rooms, the right with the ambulance door, the front low
    const doors = [ER_DOOR.x, OR_DOOR.x, XRAY_DOOR.x];
    let x0 = XW;
    for (const dx of doors) { k.S.box(world, dx - 1.2 - x0, 4.2, 0.3, 0xe5e7eb, (x0 + dx - 1.2) / 2, 0, ZB); k.S.box(world, 2.4, 1.2, 0.3, 0xe5e7eb, dx, 3.0, ZB); x0 = dx + 1.2; }
    k.S.box(world, XE - x0, 4.2, 0.3, 0xe5e7eb, (x0 + XE) / 2, 0, ZB);
    k.S.box(world, 0.3, 4.2, ZF - XW, 0xe5e7eb, XW, 0, CZ);
    k.S.box(world, 0.3, 4.2, SIDE.z - 1.4 - ZB, 0xe5e7eb, XE, 0, (ZB + SIDE.z - 1.4) / 2);
    k.S.box(world, 0.3, 4.2, ZF - (SIDE.z + 1.4), 0xe5e7eb, XE, 0, (ZF + SIDE.z + 1.4) / 2);
    k.S.box(world, 0.3, 1.2, 2.8, 0xe5e7eb, XE, 3.0, SIDE.z);
    for (const [a, b] of [[XW, -1.6], [1.6, XE]]) k.S.box(world, b - a, 0.6, 0.3, 0xe5484d, (a + b) / 2, 0, ZF);
    k.sign(world, 'HOSPITAL', 4.2, 0.9, 0, 1.3, ZF + 0.2, { bg: '#e5484d', fg: '#ffffff' });
    k.sign(world, 'ER', 1.4, 0.5, ER_DOOR.x, 3.6, ZB + 0.2, { bg: '#e5484d', fg: '#ffffff' });
    k.sign(world, 'TRIAGE', 2.0, 0.42, -11, 3.6, ZB + 0.2, { bg: '#2563eb', fg: '#ffffff' });
    k.sign(world, 'AMBULANCE', 2.4, 0.4, XE + 0.2, 3.9, SIDE.z, { bg: '#e5484d', fg: '#ffffff' }).rotation.y = Math.PI / 2;
    // the red cross on the roof line
    k.S.box(world, 1.6, 0.5, 0.2, 0xe5484d, -9, 4.3, ZB); k.S.box(world, 0.5, 1.6, 0.2, 0xe5484d, -9, 3.85, ZB);
    // reception: the desk, a computer, a sign
    k.S.box(world, 3.6, 1.1, 1.0, 0xffffff, DESK.x, 0, DESK.z);
    k.S.box(world, 3.7, 0.08, 1.1, 0x2563eb, DESK.x, 1.1, DESK.z, { edges: false });
    k.S.box(world, 0.7, 0.5, 0.08, 0x1f2937, DESK.x + 0.8, 1.18, DESK.z - 0.3, { edges: false });
    k.sign(world, 'RECEPTION', 2.0, 0.38, DESK.x, 1.6, DESK.z + 0.56, { bg: '#2563eb', fg: '#ffffff' });
    // the triage bays: a stool for the patient, a cart for the nurse, a curtain between them
    for (const b of BAYS) {
      k.S.cyl(world, 0.36, 0.36, 0.5, 0x60a5fa, b.chair.x, 0, b.chair.z, 12);
      k.S.box(world, 0.7, 0.9, 0.5, C.steel, b.nurse.x + 0.2, 0, b.nurse.z - 0.9, { edges: false });
      k.S.box(world, 2.6, 2.2, 0.06, 0xbfdbfe, -11.5, 0, b.chair.z - 1.6, { edges: false });
    }
    // the staff bench in the triage area
    k.S.box(world, 4.4, 0.45, 0.6, 0x64748b, -11.2, 0, -7.2);
    k.sign(world, 'STAFF', 1.4, 0.34, -11.2, 1.3, -7.6, { bg: '#475569', fg: '#ffffff' });
    // plants and the ambulance bay outside
    for (const [x, z, s] of [[XW - 4, ZF - 1, 1.0], [XW - 3.5, ZB + 2, 1.1], [XE + 4, ZF + 2.5, 0.9]]) k.S.tree(world, x, z, s);
    addHit(4, 2, 2, DESK.x, 1, DESK.z, { type: 'desk', x: DESK.x, z: DESK.z });
    addHit(6, 2, 9, -11, 1, -1.6, { type: 'triage', x: -11, z: -1.6 });
    addHit(10, 2, 7, 5.8, 1, 2.6, { type: 'chairs', x: 5.8, z: 2.6 });
    addHit(3, 3.5, 1.4, ER_DOOR.x, 1.7, ZB + 0.4, { type: 'rooms', x: ER_DOOR.x, z: ZB + 1 });
  })();
  // waiting chairs, drawn to the number you own
  const chairG = new THREE.Group(); world.add(chairG);
  function drawChairs() {
    chairG.clear();
    for (let i = 0; i < nChairs(); i++) {
      const p = SEATS[i];
      k.S.box(chairG, 1.0, 0.5, 0.8, 0x2563eb, p.x, 0, p.z, { edges: false });
      k.S.box(chairG, 1.0, 0.8, 0.14, 0x1d4ed8, p.x, 0.5, p.z - 0.36, { edges: false });
    }
  }
  function buildExtras() {
    extras.clear();
    if (A.up.or) { k.sign(extras, 'SURGERY', 1.8, 0.42, OR_DOOR.x, 3.6, ZB + 0.2, { bg: '#16a34a', fg: '#ffffff' }); }
    else k.S.box(extras, 2.4, 3.0, 0.2, 0xe5e7eb, OR_DOOR.x, 0, ZB);
    if (A.up.xray) k.sign(extras, 'X-RAY', 1.4, 0.42, XRAY_DOOR.x, 3.6, ZB + 0.2, { bg: '#7c3aed', fg: '#ffffff' });
    else k.S.box(extras, 2.4, 3.0, 0.2, 0xe5e7eb, XRAY_DOOR.x, 0, ZB);
    if (A.up.pharm) {
      k.S.box(extras, 1.0, 1.1, 2.6, 0xffffff, 12.0, 0, PHARM.z);
      k.S.box(extras, 1.1, 0.08, 2.7, 0x8b5cf6, 12.0, 1.1, PHARM.z, { edges: false });
      for (const dz of [-1, 0, 1]) k.S.box(extras, 0.5, 2.4, 0.8, 0xf5f3ff, XE - 0.5, 0, PHARM.z + dz * 0.9);
      k.sign(extras, 'PHARMACY', 1.8, 0.38, 12.0, 1.6, PHARM.z + 1.4, { bg: '#8b5cf6', fg: '#ffffff' });
    }
    if (A.up.bay) {
      k.S.box(extras, 8, 0.04, 4.6, 0xfde68a, BAY_AT.x - 0.6, -0.3, BAY_AT.z, { edges: false }).castShadow = false;
      k.S.box(extras, 8.4, 0.2, 5.2, 0xe5484d, BAY_AT.x - 0.6, 3.8, BAY_AT.z);
      for (const dx of [-4, 3]) for (const dz of [-2.3, 2.3]) k.S.box(extras, 0.2, 3.8, 0.2, 0x94a3b8, BAY_AT.x + dx, 0, BAY_AT.z + dz, { edges: false });
    }
    if (A.up.heli) {
      k.S.cyl(extras, 3.2, 3.2, 0.06, 0x334155, HELI_AT.x, -0.3, HELI_AT.z, 28).castShadow = false;
      k.S.box(extras, 0.4, 0.02, 2.4, 0xffffff, HELI_AT.x - 0.8, -0.22, HELI_AT.z, { edges: false });
      k.S.box(extras, 0.4, 0.02, 2.4, 0xffffff, HELI_AT.x + 0.8, -0.22, HELI_AT.z, { edges: false });
      k.S.box(extras, 1.6, 0.02, 0.4, 0xffffff, HELI_AT.x, -0.22, HELI_AT.z, { edges: false });
    }
    ambulance.visible = !!A.up.bay;
  }

  // ---------- vehicles ----------
  const ambulance = new THREE.Group();
  k.S.box(ambulance, 3.4, 2.0, 2.0, 0xffffff, -0.5, 0.4, 0);
  k.S.box(ambulance, 1.2, 1.4, 2.0, 0xffffff, 1.8, 0.4, 0);
  k.S.box(ambulance, 3.42, 0.3, 2.02, 0xe5484d, -0.5, 1.2, 0, { edges: false });
  k.S.box(ambulance, 0.06, 0.6, 1.7, C.glass, 2.42, 1.1, 0, { edges: false });
  const siren = k.box(ambulance, 0.5, 0.2, 0.9, 0x3b82f6, 1.6, 1.8, 0, { edges: false });
  for (const [x, z] of [[-1.6, -1.0], [-1.6, 1.0], [1.6, -1.0], [1.6, 1.0]]) { const w = k.cyl(ambulance, 0.36, 0.36, 0.22, 0x1f2937, x, 0.36, z, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.36; }
  const AMB_FAR = V(BAY_AT.x, ZF + 20);
  ambulance.rotation.y = Math.PI / 2; ambulance.position.copy(BAY_AT); world.add(ambulance);
  let ambT = 0; // > 0 while the ambulance drives in
  const heli = new THREE.Group();
  k.S.box(heli, 3.0, 1.4, 1.4, 0xe5484d, 0, 0.4, 0);
  k.S.box(heli, 2.6, 0.3, 0.3, 0xe5484d, -2.6, 1.0, 0, { edges: false });
  k.S.box(heli, 0.08, 0.8, 1.2, C.glass, 1.52, 0.9, 0, { edges: false });
  for (const z of [-0.6, 0.6]) k.S.box(heli, 2.6, 0.1, 0.12, 0x1f2937, 0, 0, z, { edges: false });
  const rotor = new THREE.Group(); rotor.position.set(0, 2.0, 0); heli.add(rotor);
  k.S.box(rotor, 6.2, 0.06, 0.3, 0x1f2937, 0, 0, 0, { edges: false }); k.S.box(rotor, 0.3, 0.06, 6.2, 0x1f2937, 0, 0, 0, { edges: false });
  heli.position.set(HELI_AT.x, 0, HELI_AT.z); heli.visible = false; world.add(heli);
  let heliT = 0;

  // ---------- people ----------
  function person(shirt, hat, pants = 0x334155) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, pants, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, pants, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0);
    if (hat != null) k.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    bakeStatic(body);
    g.userData.body = body;
    scene.add(g);
    return g;
  }
  // a gurney with a patient lying on it and a paramedic pushing
  function gurney() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    k.S.box(body, 0.9, 0.12, 2.1, 0xffffff, 0, 0.8, 0);
    for (const [x, z] of [[-0.35, -0.9], [0.35, -0.9], [-0.35, 0.9], [0.35, 0.9]]) k.S.box(body, 0.06, 0.8, 0.06, C.steel, x, 0, z, { edges: false });
    k.S.box(body, 0.6, 0.3, 1.3, SHIRTS[Math.floor(Math.random() * SHIRTS.length)], 0, 0.92, 0.2, { edges: false });
    k.S.ball(body, 0.26, 0xe0ac69, 0, 1.08, -0.7);
    const pusher = person(0xf97316, null); scene.remove(pusher); pusher.position.set(0, 0, 1.6); body.add(pusher);
    g.userData.body = body;
    scene.add(g);
    return g;
  }
  const staff = [];   // everyone on staff, each { id, mesh, home, path, task }
  const patients = [];
  function spawnStaff(id) {
    const [shirt, hat] = STAFF_LOOK[id];
    const a = { id, mesh: person(shirt, hat, id === 'surgeon' || id === 'nurse' ? shirt : 0x334155), path: [], task: null, speed: 3.6 };
    if (id === 'doctor') k.S.box(a.mesh.userData.body, 0.66, 0.5, 0.4, 0xf8fafc, 0, 0.5, 0, { edges: false }); // the long white coat
    a.home = id === 'receptionist' ? RECEP.clone() : id === 'pharmacist' ? PHARMACIST.clone() : id === 'paramedic' ? V(BAY_AT.x - 2.2, BAY_AT.z + 3) : id === 'manager' ? V(-4, 1.6) : id === 'senior' ? V(-2.4, 1.6) : null;
    if (!a.home) { const used = new Set(staff.map(s => s.spot)); a.spot = STAFF_SPOTS.findIndex((_, i) => !used.has(i)); a.home = STAFF_SPOTS[Math.max(0, a.spot)].clone(); }
    if (id === 'manager') { const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); a.mesh.add(tag); }
    a.mesh.position.copy(a.home);
    staff.push(a);
    return a;
  }
  for (const s of HP_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  const free = id => staff.filter(a => a.id === id && !a.task);
  function walkTo(a, pts) { a.path = (Array.isArray(pts) ? pts : [pts]).map(p => p.clone()); }
  function walk(a, dt) {
    if (!a.path.length) return true;
    const m = a.mesh, t = a.path[0];
    const dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz), s = a.speed * dt;
    if (d <= s) { m.position.set(t.x, 0, t.z); a.path.shift(); }
    else { m.position.x += dx / d * s; m.position.z += dz / d * s; m.rotation.y = Math.atan2(dx, dz); }
    return !a.path.length;
  }
  const near = (a, p, r = 0.3) => !a.path.length && Math.hypot(a.mesh.position.x - p.x, a.mesh.position.z - p.z) < r;
  function goHome(a) { a.task = null; a.mesh.visible = true; walkTo(a, a.home); }

  // ---------- rooms ----------
  const rooms = [];
  function syncRooms() {
    const want = [...Array(ROOMS[A.er])].map((_, i) => ({ name: `ER ${i + 1}`, kind: 'er' }));
    if (A.up.or) want.push({ name: 'OR', kind: 'or' });
    for (const w of want) if (!rooms.find(r => r.name === w.name)) rooms.push({ ...w, s: 'free', t: 0, task: null, by: null });
    rooms.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, 'en', { numeric: true }) : a.kind === 'er' ? -1 : 1));
  }
  syncRooms();
  const doorOf = r => (r.kind === 'or' ? OR_DOOR : ER_DOOR);

  // ---------- patients ----------
  const freshStats = () => ({ walk: 0, std: 0, er: 0, surg: 0, air: 0, rx: 0, seen: 0, left: 0, turned: 0, transferred: 0, waitSum: 0, waitN: 0, byKind: {} });
  let stats = freshStats();
  let nextId = 1;
  function spawnPatient(kind) {
    const gur = kind === 'er' || kind === 'air';
    const p = { id: nextId++, kind, mesh: gur ? gurney() : person(SHIRTS[Math.floor(Math.random() * SHIRTS.length)], Math.random() < 0.3 ? 0x1f2937 : null),
      path: [], speed: gur ? 3.2 : 2.6, state: 'in', t: 0, wait: 0, seat: -1, stand: -1 };
    if (kind === 'er') { p.mesh.position.copy(V(BAY_AT.x - 2, BAY_AT.z)); walkTo(p, [SIDE, V(ER_DOOR.x + 1.4, ER_DOOR.z + 1.6)]); p.state = 'erwait'; }
    else if (kind === 'air') { p.mesh.position.copy(V(HELI_AT.x - 2.6, HELI_AT.z)); walkTo(p, [V(XE + 1.6, SIDE.z), SIDE, V(ER_DOOR.x + 1.4, ER_DOOR.z + 1.6)]); p.state = 'erwait'; }
    else { p.mesh.position.copy(ENTRY); p.state = 'checkq'; }
    patients.push(p);
    return p;
  }
  // where each queue's people stand
  const checkQ = () => patients.filter(p => p.state === 'checkq');
  const triageQ = () => patients.filter(p => p.state === 'triageq');
  const waiting = () => patients.filter(p => p.state === 'wait');
  const checkSpot = i => (i === 0 ? CHECK : V(-6.5 + i * 1.0, 7.6));
  const triageSpot = i => (i < 5 ? V(-9.2 - i * 0.9, 7.6) : V(-9.2 - (i - 5) * 0.9, 8.4));
  function lineUp() {
    checkQ().forEach((p, i) => { const s = checkSpot(i); if (!p.goal || !p.goal.equals(s)) { p.goal = s.clone(); walkTo(p, p.mesh.position.z > 8 ? [INSIDE, s] : s); } });
    triageQ().forEach((p, i) => { if (p.inBay) return; const s = triageSpot(i); if (!p.goal || !p.goal.equals(s)) { p.goal = s.clone(); walkTo(p, s); } });
  }
  function sit(p) {
    const used = new Set(patients.map(q => q.seat)), usedS = new Set(patients.map(q => q.stand));
    const seat = [...Array(nChairs()).keys()].find(i => !used.has(i));
    p.state = 'wait'; p.wait = 0;
    if (seat != null) { p.seat = seat; walkTo(p, [V(SEATS[seat].x, SEATS[seat].z + 0.9), SEATS[seat]]); }
    else { p.stand = STAND.findIndex((_, i) => !usedS.has(i)); walkTo(p, STAND[Math.max(0, p.stand)]); }
  }
  function leave(p, why) {
    p.state = 'out'; p.seat = -1; p.stand = -1; p.mesh.userData.body.position.y = 0;
    if (why) { stats[why]++; popup(p.mesh.position, why === 'left' ? 'Left' : why === 'transferred' ? 'Transferred' : 'Turned away', 'bad'); }
    walkTo(p, p.mesh.position.x > 1 && p.mesh.position.z < 6 ? [V(0.6, p.mesh.position.z), INSIDE, ENTRY] : [INSIDE, ENTRY]);
  }
  function earn(n, from) {
    S.cash += n;
    if (!active) bgCash += n;
    popup(from, `+${money(n)}`, 'good');
    game.refresh();
  }

  // check-in at reception
  let checkT = 0;
  function checkinTick(dt) {
    const p = checkQ()[0];
    const rec = staff.find(a => a.id === 'receptionist');
    if (!p || !rec || !near(p, CHECK)) { checkT = 0; return; }
    checkT += dt * (A.staff.manager ? 1.15 : 1);
    if (checkT < CHECKIN) return;
    checkT = 0;
    p.state = 'triageq'; p.goal = null;
    lineUp();
  }
  // triage: a free nurse takes the next patient to a bay
  function triageTick() {
    const q = triageQ().filter(p => !p.inBay);
    for (let b = 0; b < BAYS.length && q.length; b++) {
      if (staff.some(a => a.task?.bay === b)) continue;
      const n = free('nurse')[0];
      if (!n) return;
      const p = q.shift();
      p.inBay = b + 1; p.goal = null;
      walkTo(p, BAYS[b].chair);
      n.task = { bay: b, p, t: 0 };
      walkTo(n, BAYS[b].nurse);
      lineUp();
    }
  }
  function triageRun(a, dt) {
    const T = a.task, p = T.p;
    if (!patients.includes(p) || p.state !== 'triageq') { goHome(a); return; }
    if (!near(a, BAYS[T.bay].nurse) || !near(p, BAYS[T.bay].chair)) return;
    a.mesh.rotation.y = -Math.PI / 2; p.mesh.rotation.y = Math.PI / 2;
    T.t += dt * speed();
    if (T.t < TRIAGE) return;
    // the nurse sorts them: walk-in, standard, or (with an operating room and a surgeon) surgery
    if (p.kind === 'std' && A.up.or && A.staff.surgeon && Math.random() < 0.13) p.kind = 'surg';
    p.inBay = 0;
    sit(p);
    goHome(a);
    triageTick();
  }
  // a room, the staff it needs, then the patient: all meet at the door and go in together
  function needs(p, r) {
    if (p.kind === 'surg') return r.kind === 'or' && ['surgeon', 'nurse'];
    if (p.kind === 'air' && r.kind === 'or') return ['surgeon'];
    return r.kind === 'er' && (p.kind === 'std' ? ['doctor', 'nurse'] : ['doctor']);
  }
  function dispatch() {
    const cands = [...patients.filter(p => p.state === 'erwait'), ...waiting()].filter(p => !p.room);
    cands.sort((a, b) => (b.kind === 'air' || b.kind === 'er' ? 1 : 0) - (a.kind === 'air' || a.kind === 'er' ? 1 : 0) || b.wait - a.wait);
    for (const p of cands) {
      for (const r of rooms) {
        if (r.s !== 'free' || r.task) continue;
        const want = needs(p, r);
        if (!want) continue;
        const team = [];
        for (const id of want) { const a = free(id).find(x => !team.includes(x)); if (a) team.push(a); }
        if (team.length < want.length) continue;
        const door = doorOf(r);
        r.task = { p, team };
        p.room = r; p.state = 'toroom'; p.seat = -1; p.stand = -1; p.mesh.userData.body.position.y = 0;
        stats.waitSum += p.wait; stats.waitN++;
        walkTo(p, p.mesh.position.x > 1 ? [V(0.6, Math.min(p.mesh.position.z, -3.6)), door] : door);
        team.forEach((a, i) => { a.task = { room: r }; walkTo(a, V(door.x + (i ? 0.9 : -0.9), door.z + 0.6)); });
        break;
      }
    }
  }
  function roomTick(r, dt) {
    if (r.s === 'free' && r.task) {
      const { p, team } = r.task;
      const door = doorOf(r);
      if (!near(p, door, 0.4) || !team.every(a => !a.path.length)) return;
      p.mesh.visible = false; team.forEach(a => { a.mesh.visible = false; });
      r.s = 'occ'; r.t = 0;
    } else if (r.s === 'occ') {
      r.t += dt * (A.staff.senior ? 1.25 : 1) * (game.university?.()?.perk?.('medicine') ? 1.15 : 1);
      const { p, team } = r.task;
      if (r.t < KINDS[p.kind].time) return;
      // done: they come back out; the patient pays and heads for the pharmacy or the door
      const door = doorOf(r);
      const pay = KINDS[p.kind].pay + (p.kind === 'std' && A.up.xray ? 40 : 0) + (p.kind === 'std' && A.staff.senior ? 20 : 0);
      earn(pay, door);
      stats[p.kind] += pay; stats.seen++; stats.byKind[p.kind] = (stats.byKind[p.kind] || 0) + 1;
      team.forEach(goHome);
      if (p.kind === 'er' || p.kind === 'air') { scene.remove(p.mesh); p.mesh = person(SHIRTS[Math.floor(Math.random() * SHIRTS.length)], null); p.speed = 2.6; }
      p.mesh.position.copy(door); p.mesh.visible = true;
      p.room = null;
      if (A.staff.pharmacist && A.up.pharm) { p.state = 'rx'; walkTo(p, [V(12.2, -3.0), V(PHARM.x, PHARM.z - 1.2), PHARM]); }
      else { p.state = 'out'; walkTo(p, [V(0, -3), INSIDE, ENTRY]); }
      r.s = 'dirty'; r.task = null;
    } else if (r.s === 'dirty' && !r.by) {
      const j = free('janitor')[0];
      if (!j) return;
      r.by = j; j.task = { clean: r, t: 0 };
      walkTo(j, V(doorOf(r).x, doorOf(r).z + 0.6));
    }
  }
  function cleanRun(a, dt) {
    const r = a.task.clean;
    if (a.path.length) return;
    a.mesh.visible = false; r.s = 'cleaning';
    a.task.t += dt;
    if (a.task.t < CLEAN) return;
    r.s = 'free'; r.by = null;
    a.mesh.visible = true;
    // straight on to the next dirty room, or back to the triage area
    const next = rooms.find(x => x.s === 'dirty' && !x.by);
    if (next) { next.by = a; a.task = { clean: next, t: 0 }; walkTo(a, V(doorOf(next).x, doorOf(next).z + 0.6)); }
    else goHome(a);
  }
  function patientTick(p, dt) {
    const done = walk(p, dt);
    if (p.state === 'wait') {
      p.wait += dt;
      if (done && p.seat >= 0) { p.mesh.userData.body.position.y = -0.38; p.mesh.rotation.y = Math.PI; }
      if (p.wait > (p.seat >= 0 ? PATIENCE_SEAT : PATIENCE_STAND)) leave(p, 'left');
    } else if (p.state === 'checkq' || p.state === 'triageq') {
      p.wait += dt;
      if (p.wait > PATIENCE_SEAT && !p.inBay) { leave(p, 'left'); lineUp(); }
    } else if (p.state === 'erwait') {
      p.wait += dt;
      if (p.wait > (p.kind === 'air' ? AIR_PATIENCE : ER_PATIENCE)) { p.state = 'out'; stats.transferred++; popup(p.mesh.position, 'Transferred', 'bad'); walkTo(p, p.kind === 'air' ? [SIDE, V(XE + 1.6, SIDE.z), V(HELI_AT.x - 2.6, HELI_AT.z)] : [SIDE, V(BAY_AT.x - 2, BAY_AT.z)]); }
    } else if (p.state === 'rx' && done) {
      // the pharmacist fills a prescription for most patients
      if (Math.random() < 0.7) { const n = 15 + Math.floor(Math.random() * 4) * 5; stats.rx += n; earn(n, PHARM); }
      p.state = 'out'; walkTo(p, [V(PHARM.x - 1, 7.6), INSIDE, ENTRY]);
    } else if (p.state === 'out' && done) {
      scene.remove(p.mesh); patients.splice(patients.indexOf(p), 1);
    }
  }

  // arrivals
  let spawnT = 3, ambSpawnT = 20, airSpawnT = 60, bgCash = 0, bgT = 10;
  function spawnEvery() {
    const m = (0.45 + 0.1 * (S.rep || 0) + 0.08 * A.stars) * (isOpen('busstation') ? 1.08 : 1) * (isOpen('hotel') ? 1.05 : 1) * (S.city?.festival > 0 ? 1.2 : 1);
    return 4.5 / m;
  }
  function arrivals(dt) {
    spawnT -= dt;
    if (spawnT <= 0) {
      spawnT = spawnEvery() * (0.6 + Math.random() * 0.8);
      const queued = checkQ().length + triageQ().length + waiting().length;
      if (queued > nChairs() + 6) stats.turned++;
      else spawnPatient(Math.random() < 0.4 ? 'std' : 'walk');
      lineUp();
    }
    if (A.up.bay && A.staff.paramedic) {
      ambSpawnT -= dt;
      if (ambSpawnT <= 0) { ambSpawnT = 40 * (0.7 + Math.random() * 0.6); ambT = 3; pendingER++; }
    }
    if (A.up.heli && A.staff.paramedic) {
      airSpawnT -= dt;
      if (airSpawnT <= 0) { airSpawnT = 110 * (0.7 + Math.random() * 0.6); heliT = 9; pendingAir = true; }
    }
  }
  let pendingER = 0, pendingAir = false;
  function vehicles(dt) {
    // the ambulance pulls in, drops its patient, and parks
    if (ambT > 0) {
      ambT -= dt;
      ambulance.position.lerpVectors(BAY_AT, AMB_FAR, Math.max(0, ambT / 3));
      siren.material.color.setHex(Math.floor(ambT * 6) % 2 ? 0xe5484d : 0x3b82f6);
      if (ambT <= 0 && pendingER) { pendingER--; spawnPatient('er'); }
    }
    if (heliT > 0) {
      heliT -= dt;
      heli.visible = true;
      rotor.rotation.y += dt * 18;
      const y = heliT > 6 ? (heliT - 6) * 5 : heliT < 2 ? (2 - heliT) * 7 : 0;
      heli.position.y = y;
      if (heliT < 6 && pendingAir) { pendingAir = false; spawnPatient('air'); }
      if (heliT <= 0) heli.visible = false;
    }
  }

  // ---------- input ----------
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'desk') toast(A.staff.receptionist ? `${checkQ().length} waiting to check in` : 'Hire a receptionist to check patients in');
    else if (a.type === 'triage') toast(`${triageQ().length} waiting for triage. Free staff wait here until they're needed`);
    else if (a.type === 'chairs') toast(`${waiting().length} waiting for a room, ${nChairs()} chairs. More chairs: Upgrades`);
    else if (a.type === 'rooms') toast(`${rooms.filter(r => r.s === 'occ').length} of ${rooms.length} rooms with a patient. See the Rooms card`);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.92, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe5484d, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a; if (a) ring.position.set(a.x, 0.05, a.z); }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null || !active) return;
    const o = label(text, `pop ${cls}`); o.position.set(pos.x, 2.6, pos.z); scene.add(o); pops.push({ o, t: 1.3 }); }
  const toastEl = document.getElementById('hptoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  function lockReason(s) {
    if (!crewReady() && !GATE.includes(s.id)) return 'Hire the opening crew first';
    if (s.id === 'doctor' && A.staff.doctor >= 1 + A.er) return A.staff.doctor >= 3 ? (A.staff.senior ? '' : 'Needs a Senior physician') : 'Needs more ER rooms';
    if (s.id === 'senior' && A.staff.doctor < 3) return 'Needs 3 doctors';
    if (s.id === 'paramedic' && !A.up.bay) return 'Needs the ambulance bay';
    if (s.id === 'surgeon' && !A.up.or) return 'Needs the operating room';
    if (s.id === 'pharmacist' && !A.up.pharm) return 'Needs the pharmacy';
    return '';
  }
  const STATE_NAME = { free: 'Free', occ: 'Patient', dirty: 'Needs cleaning', cleaning: 'Cleaning' };
  function renderBoard() {
    if (!$('hpboard')) return;
    const html = rooms.map(r => {
      const p = r.task?.p, sub = r.s === 'occ' ? `${KINDS[p.kind].short} ${Math.max(0, Math.ceil(KINDS[p.kind].time - r.t))}s` : r.s === 'free' && r.task ? 'Heading in' : STATE_NAME[r.s];
      return `<div class="hproom ${r.s === 'free' ? 'clean' : r.s}${r.kind === 'or' ? ' or' : ''}" title="${r.name}: ${sub}"><b>${r.name}</b><small>${sub}</small></div>`;
    }).join('');
    if ($('hpboard').dataset.h !== html) { $('hpboard').innerHTML = html; $('hpboard').dataset.h = html; }
    const er = patients.filter(p => p.state === 'erwait').length;
    const free2 = ['doctor', 'nurse', 'janitor', 'surgeon'].filter(id => A.staff[id]).map(id => `${free(id).length}/${A.staff[id]} ${HP_STAFF.find(s => s.id === id).name.toLowerCase()}${A.staff[id] > 1 ? 's' : ''}`).join(', ');
    const w = `<div class="rrow"><span class="grow">Checking in</span><b>${checkQ().length}</b></div>
      <div class="rrow"><span class="grow">Waiting for triage</span><b>${triageQ().length}</b></div>
      <div class="rrow"><span class="grow">Waiting for a room</span><b>${waiting().length} &middot; ${waiting().filter(p => p.seat >= 0).length}/${nChairs()} chairs</b></div>
      ${er ? `<div class="rrow"><span class="grow" style="color:var(--coral)">Emergencies at the ER door</span><b>${er}</b></div>` : ''}
      <div class="rsub">Free now: ${free2 || 'nobody yet'}. Patients without a chair give up sooner.</div>`;
    if ($('hpwait').dataset.h !== w) { $('hpwait').innerHTML = w; $('hpwait').dataset.h = w; }
  }
  // every upgrade, with its next price (null once it is bought)
  const upRows = () => [
    ['er', 'More ER rooms', ROOM_COST[A.er] ?? null, `${ROOMS[A.er]} rooms${A.er < 2 ? ` &middot; next: ${ROOMS[A.er + 1]}, and one more doctor` : ''}`],
    ['chairs', 'Waiting chairs', CHAIR_COST[A.chairs] ?? null, `${nChairs()} seats${A.chairs < 3 ? ` &middot; next: ${CHAIRS[A.chairs + 1]}` : ''}. Seated patients wait longer before leaving`],
    ['triage', 'Triage station', TRIAGE_COST[A.triage] ?? null, A.triage ? `Triage ${A.triage * 30}% faster${A.triage < 2 ? ' &middot; next: 60%' : ''}` : 'Triage 30% faster: walk-ins and standard visits are seen sooner'],
    ...Object.entries(UPS).map(([id, [price, name, sub]]) => [id, name, A.up[id] ? null : price, sub]),
  ];
  function renderPanel() {
    if (!$('hpstaff')) return;
    $('hpstaff').innerHTML = HP_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-hphire="${s.id}"`, price)}</div>`;
    }).join('') + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> hire ${crewLeft().join(', ')}. The doors open once they're on.</div>` : '');
    $('hpstaff').querySelectorAll('[data-hphire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.hphire); if (m) toast(m); });
    const ups = upRows();
    $('hpups').innerHTML = ups.map(([id, name, price, sub]) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>
      ${price == null ? '<span class="hired">Done</span>' : !crewReady() ? '<span class="lockd">Opening crew first</span>' : btn(`data-hpup="${id}"`, price)}</div>`).join('')
      + '<div class="rsub"><b>Vet training program</b> (above): sick animals at the Aquarium, Animal Farm and Zoo heal twice as fast.</div>';
    $('hpups').querySelectorAll('[data-hpup]').forEach(b => b.onclick = () => upgrade(b.dataset.hpup));
    lastCash = S.cash;
  }
  function upgrade(id) {
    const price = id === 'er' ? ROOM_COST[A.er] : id === 'chairs' ? CHAIR_COST[A.chairs] : id === 'triage' ? TRIAGE_COST[A.triage] : A.up[id] ? null : UPS[id]?.[0];
    if (price == null || S.cash < price || !crewReady()) return;
    S.cash -= price;
    if (id === 'er' || id === 'chairs' || id === 'triage') A[id]++; else A.up[id] = 1;
    syncRooms(); drawChairs(); buildExtras();
    toast(id === 'er' ? `${ROOMS[A.er]} ER rooms. You can hire another doctor` : 'Upgrade done');
    game.refresh(); game.save(); renderPanel();
  }
  function hire(id) {
    const s = HP_STAFF.find(x => x.id === id);
    const price = s.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++;
    spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Hospital`;
  }
  const jobs = () => HP_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const wages = () => HP_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);
  // end of the city day: the rating moves halfway toward how today went
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    const lost = s.left + s.transferred, served = s.seen;
    const avgWait = s.waitN ? s.waitSum / s.waitN : 0;
    const target = 2.4 + 1.6 * (served / Math.max(1, served + lost)) - Math.min(0.8, avgWait / 90) - Math.min(0.4, s.turned / 20)
      + 0.2 * (A.staff.manager > 0) + 0.1 * A.er + 0.1 * A.triage + 0.05 * A.chairs + 0.1 * (A.up.xray ? 1 : 0) + 0.1 * (A.staff.pharmacist ? 1 : 0) + 0.15 * (A.staff.senior ? 1 : 0);
    if (served || lost) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    stats = freshStats();
    const rev = s.walk + s.std + s.er + s.surg + s.air + s.rx;
    const by = Object.entries(s.byKind).map(([kd, n]) => `${n} ${KINDS[kd].short.toLowerCase()}`).join(', ');
    return { rev, cost: 0, stars: A.stars, starsWas, flag: s.left > 4 ? 'Patients are leaving: more doctors, nurses or chairs' : s.transferred ? 'Emergencies were transferred: free up a doctor' : '',
      lines: [
        `${served} patient${served === 1 ? '' : 's'} seen${by ? ` (${by})` : ''}${s.rx ? ` &middot; prescriptions ${money(s.rx)}` : ''}`,
        s.waitN && `Average wait for a room: ${Math.round(avgWait)}s`,
        (s.left || s.transferred || s.turned) && `<span class="neg">${[s.left && `${s.left} left before being seen`, s.transferred && `${s.transferred} transferred elsewhere`, s.turned && `${s.turned} turned away (full)`].filter(Boolean).join(' &middot; ')}</span>`,
      ] };
  }
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('hpsum')) return;
    $('hpday').textContent = `Day ${S.day}`;
    $('hpstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; short waits and nobody leaving raise it`;
    const today = stats.walk + stats.std + stats.er + stats.surg + stats.air + stats.rx;
    $('hpsum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${stats.seen} seen today &middot; ${money(today)}${stats.left ? ` &middot; <span style="color:var(--coral)">${stats.left} left</span>` : ''}`;
    renderBoard();
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); }
  }

  // ---------- update ----------
  let active = false, clockT = 0, dispT = 0;
  function update(dt) {
    clockT += dt;
    const open = crewReady();
    if (open && daytime() && (game.dayInfo?.()?.doors ?? true)) arrivals(dt);
    vehicles(dt);
    checkinTick(dt);
    dispT -= dt;
    if (dispT <= 0) { dispT = 0.25; if (open) { triageTick(); dispatch(); } }
    for (const r of rooms) roomTick(r, dt);
    for (const a of staff) {
      if (a.task?.bay != null) { walk(a, dt); triageRun(a, dt); }
      else if (a.task?.clean) { walk(a, dt); cleanRun(a, dt); }
      else walk(a, dt);
      if (!a.task && !a.path.length && a.id === 'manager' && Math.random() < dt * 0.15) walkTo(a, V(-4 + Math.random() * 8, 0 + Math.random() * 3));
    }
    for (const p of [...patients]) patientTick(p, dt);
    bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'Hospital'); bgCash = 0; }
    if (!active) return;
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= 1 / 60; p.o.position.y += 0.015; if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); } }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  drawChairs(); buildExtras();
  function enter() { active = true; renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    if (patients.some(p => p.state === 'erwait' && p.wait > 12)) return { text: 'An emergency is waiting at the ER door: free up a doctor', bad: true };
    if (waiting().length > nChairs()) return { text: 'Patients are standing: more chairs, doctors or ER rooms', bad: true };
    if (rooms.filter(r => r.s === 'dirty').length >= 3) return { text: 'Rooms are waiting to be cleaned', bad: false };
    return null;
  }
  // the Aquarium and Animal Farm ask this: vets train here, so sick animals heal twice as fast
  const healing = () => crewReady() && !!A.up.vets;
  const peek = () => stats;
  return { buys: () => upRows().map(r => r[2] == null), title: 'Hospital', peek, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, crewReady, healing,
    _t: { A, patients, staff, rooms, stats: () => stats }, zoom: 1.9, fit: [38, 26], center: V(2.5, 0) };
}
