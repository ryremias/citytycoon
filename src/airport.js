import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { makeKit, C } from './kit.js';
import { branchKiosk } from './kiosk.js';

// The Airport. The main screen is the whole airport from above: the runway, the terminal, the three concourses and
// baggage claim. Five sections open close up, each a hall cut open toward you with people as real models:
// check-in and security, the regional, domestic and international terminals (planes park at the gates outside the
// glass), and baggage claim. Every gate flies to its own city. Departing passengers check in, drop their bags, clear
// security, shop airside and board; arriving passengers collect their bags and head into the city as tourists, who
// pay the tourist price at your other venues.
const DAY_LEN = 150;
const OVX = -170, SECX = 0, BAGX = 380;
export const TERMS = {
  reg: { name: 'Regional terminal', short: 'Regional', x: 72, gates: 2, cost: 0, seats: 40, ticket: 30, cycle: 38, plane: 'prop', group: 3, w: 30 },
  dom: { name: 'Domestic terminal', short: 'Domestic', x: 150, gates: 4, cost: 375000, seats: 120, ticket: 30, cycle: 72, plane: 'narrow', group: 14, w: 46 },
  int: { name: 'International terminal', short: 'International', x: 258, gates: 8, cost: 900000, seats: 250, ticket: 30, cycle: 140, plane: 'wide', group: 28, w: 84, needs: 'runway', demand: 0.75 },
};
// every gate flies to its own city; a terminal comes with its first gates open
export const GATES = [
  { id: 'R1', term: 'reg', dest: 'Norfolk', code: 'ORF', cost: 0 },
  { id: 'R2', term: 'reg', dest: 'Richmond', code: 'RIC', cost: 60000 },
  { id: 'D1', term: 'dom', dest: 'Los Angeles', code: 'LAX', cost: 0 },
  { id: 'D2', term: 'dom', dest: 'New York City', code: 'JFK', cost: 105000, busy: 1.15 },
  { id: 'D3', term: 'dom', dest: 'Dallas', code: 'DFW', cost: 105000 },
  { id: 'D4', term: 'dom', dest: 'Miami', code: 'MIA', cost: 105000 },
  { id: 'I1', term: 'int', dest: 'London', code: 'LHR', cost: 0, busy: 1.15 },
  { id: 'I2', term: 'int', dest: 'Paris', code: 'CDG', cost: 0 },
  { id: 'I3', term: 'int', dest: 'Rome', code: 'FCO', cost: 500000 },
  { id: 'I4', term: 'int', dest: 'Tokyo', code: 'HND', cost: 500000, long: 1 },
  { id: 'I5', term: 'int', dest: 'Hong Kong', code: 'HKG', cost: 500000, long: 1 },
  { id: 'I6', term: 'int', dest: 'Sydney', code: 'SYD', cost: 500000, long: 1 },
  { id: 'I7', term: 'int', dest: 'Rio de Janeiro', code: 'GIG', cost: 500000 },
  { id: 'I8', term: 'int', dest: 'Cape Town', code: 'CPT', cost: 500000 },
];
const AIRLINES = ['SKY', 'BLU', 'AER', 'NOR', 'SUN'];
GATES.forEach((g, i) => { g.flight = `${AIRLINES[i % 5]} ${100 + ((i * 37) % 800)}`; const T = TERMS[g.term], k = GATES.filter(x => x.term === g.term).indexOf(g); g.k = k; g.gx = T.x - T.w / 2 + (k + 0.5) * (T.w / T.gates); });
// airside shops: price per shopper and the share of passengers who stop
export const SHOPS = {
  snack: { name: 'Snack stand', term: 'reg', cost: 22000, spend: 7, p: 0.35, col: 0xf97316 },
  cafe: { name: 'Café', term: 'dom', cost: 45000, spend: 9, p: 0.4, col: 0x92400e },
  news: { name: 'Newsstand', term: 'dom', cost: 30000, spend: 8, p: 0.3, col: 0x1d4ed8 },
  duty: { name: 'Duty-free', term: 'int', cost: 135000, spend: 40, p: 0.3, col: 0x7c3aed },
  bar: { name: 'Sports bar', term: 'int', cost: 75000, spend: 18, p: 0.3, col: 0x15803d },
  lounge: { name: 'Business lounge', term: 'int', cost: 500000, spend: 60, p: 0.15, col: 0x111827 },
};
export const AP_STAFF = [
  { id: 'checkin', name: 'Check-in agent', role: 'Staffs a check-in desk. Opening crew', cost: [2200, 3800, 5200, 7500], wage: 40 },
  { id: 'security', name: 'Security officer', role: 'Runs one security lane (X-ray and scanner). Opening crew', cost: [3000, 4500, 6000, 7500], wage: 45 },
  { id: 'gateagent', name: 'Gate agent', role: 'Boards one flight at a time: one for every open gate. Opening crew', cost: [2200, 3800, 5200, 6800, 8200, 9800, 12000, 14000, 16000, 18000, 20000, 22000, 24000, 26000], wage: 40 },
  { id: 'baggage', name: 'Baggage handler', role: 'Unloads bags onto the carousels and loads departing bags: faster bags, fewer lost', cost: [2200, 3800, 5200, 6800], wage: 35 },
  { id: 'ground', name: 'Ground crew', role: 'Cleans and refuels one plane at a time between flights: one for every open gate. A plane with no crew takes twice as long to turn around', cost: [3000, 4500, 6000, 7500, 9000, 10500, 12000, 13500, 15000, 16500, 18000, 19500, 21000, 22500], wage: 40 },
  { id: 'atc', name: 'Air traffic controller', role: 'Planes come and go 15% more often, and fewer delays', cost: [22000], wage: 150 },
  { id: 'retail', name: 'Shop staff', role: 'Runs one airside shop or the lounge', cost: [1200, 1200, 1400, 1400, 1500, 1500], wage: 25 },
  { id: 'manager', name: 'Airport manager', role: 'Fuller flights (+5%) and a better rating', cost: [30000], wage: 200, boss: true },
];
const GATE_CREW = ['checkin', 'security', 'gateagent'];
const UPS = {
  lane2: [45000, 'Second security lane', 'Another X-ray belt and scanner (needs a second officer)'],
  lane3: [68000, 'Third security lane', 'Needs a third officer', 'lane2'],
  lane4: [90000, 'Fourth security lane', 'Needs a fourth officer', 'lane3'],
  online: [60000, 'Online check-in', 'Half of passengers skip the check-in line'],
  selfbag: [45000, 'Self-service bag drop', 'Check-in takes half the time'],
  car2: [38000, 'Second baggage carousel', 'Two flights can collect bags at once'],
  car3: [60000, 'Third baggage carousel', 'Three flights at once', 'car2'],
  runway: [450000, 'Long runway', 'Needed for the International terminal'],
  tower: [120000, 'Control tower upgrade', 'Weather delays half as often, and shorter'],
  shuttle: [75000, 'Hotel shuttle', 'More arriving tourists stay at your Hotel'],
};
const SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899, 0x64748b, 0xf97316, 0xfde047];
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const kmoney = n => n >= 1000000 ? `$${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M` : `$${Math.round(n / 1000)}k`;
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function label(html, cls) { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return new CSS2DObject(el); }
const CAM_DIR = new THREE.Vector3(0, 0.62, 1).normalize();
const aim = (x, y, z) => V(x, 0, z - y * CAM_DIR.z / CAM_DIR.y);
const VIEWS = {
  ov: { name: 'Overview', center: aim(OVX, 1, 2), fit: [84, 44], panX: [OVX - 20, OVX + 20] },
  sec: { name: 'Check-in & security', center: aim(SECX, 2.5, -1), fit: [66, 16], panX: [SECX - 8, SECX + 8] },
  reg: { name: 'Regional', center: aim(TERMS.reg.x, 2.5, -2.5), fit: [40, 18], panX: [TERMS.reg.x - 4, TERMS.reg.x + 4] },
  dom: { name: 'Domestic', center: aim(TERMS.dom.x, 2.5, -2.5), fit: [54, 18], panX: [TERMS.dom.x - 6, TERMS.dom.x + 6] },
  int: { name: 'International', center: aim(TERMS.int.x, 2.5, -2.5), fit: [62, 18], panX: [TERMS.int.x - 26, TERMS.int.x + 26] },
  bag: { name: 'Baggage claim', center: aim(BAGX, 2.5, -1), fit: [56, 16], panX: [BAGX - 6, BAGX + 6] },
};
// check-in and security layout (x relative to SECX)
const DESK_X = [-24, -20, -16, -12], DESK_Z = -4.6;
const LANE_Z = [-4.6, -2.2, 0.2, 2.6], LANE_X0 = 12, ARCH_X = 18, LANE_X1 = 25;
const CAR_X = [-15, 0, 15];

export function createAirport(game) {
  const S = game.state;
  S.airport = { staff: {}, up: {}, gates: { R1: 1 }, terms: { reg: 1 }, shops: {}, stars: 2.5, ...(S.airport || {}) };
  const A = S.airport;
  for (const s of AP_STAFF) A.staff[s.id] ??= 0;
  const crewReady = () => GATE_CREW.every(id => A.staff[id] > 0);
  const crewLeft = () => GATE_CREW.filter(id => !A.staff[id]).map(id => AP_STAFF.find(s => s.id === id).name.toLowerCase());
  const daytime = () => game.dayRunning?.() ?? true;
  const closing = () => !!game.closing?.();
  const termOpen = t => !!A.terms[t];
  const gateOpen = g => termOpen(g.term) && !!A.gates[g.id];
  const nLanes = () => 1 + ['lane2', 'lane3', 'lane4'].filter(u => A.up[u]).length;
  const openLanes = () => Math.min(nLanes(), A.staff.security);
  const nCar = () => 1 + ['car2', 'car3'].filter(u => A.up[u]).length;
  const shopOpen = id => { if (!A.shops[id] || !termOpen(SHOPS[id].term)) return false; const owned = Object.keys(SHOPS).filter(s => A.shops[s] && termOpen(SHOPS[s].term)); return owned.indexOf(id) < A.staff.retail; };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe6f5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4cc, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(20, 40, 30); scene.add(sun);
  const k = makeKit(false), kl = makeKit(true);
  const world = new THREE.Group(); scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT); m.position.set(x, y + h / 2, z); m.userData.act = act; world.add(m); hits.push(m); return m; };
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe7f5, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false });

  // ---------- planes ----------
  const PLANE = { prop: { len: 7, span: 9, r: 0.55, col: 0x1d4ed8 }, narrow: { len: 11, span: 12, r: 0.8, col: 0x0f766e }, wide: { len: 15, span: 17, r: 1.15, col: 0xb91c1c } };
  function plane(type) {
    const p = PLANE[type], g = new THREE.Group();
    const body = k.cyl(g, p.r, p.r, p.len, 0xf8fafc, 0, 0, 0, 12); body.rotation.x = Math.PI / 2; body.position.set(0, p.r + 0.6, 0);
    const nose = k.cone(g, p.r, p.r * 1.6, 0xf8fafc, 0, 0, 0, 12); nose.rotation.x = Math.PI / 2; nose.position.set(0, p.r + 0.6, p.len / 2 + p.r * 0.8);
    const tail = k.cone(g, p.r, p.r * 2.2, 0xf8fafc, 0, 0, 0, 12); tail.rotation.x = -Math.PI / 2; tail.position.set(0, p.r + 0.6, -p.len / 2 - p.r * 1.1);
    k.box(g, 0.12, p.r * 2.4, p.r * 2, p.col, 0, p.r * 1.6 + 0.6, -p.len / 2 - p.r * 0.6);
    k.box(g, p.span, 0.14, p.len * 0.18, 0xe2e8f0, 0, p.r + 0.4, -p.len * 0.05);
    k.box(g, p.span * 0.35, 0.1, p.len * 0.1, 0xe2e8f0, 0, p.r * 1.6 + 0.6, -p.len / 2 - p.r * 0.4);
    k.box(g, 0.05, 0.22, p.len * 0.8, p.col, p.r * 0.98, p.r + 0.7, 0, { edges: false }); k.box(g, 0.05, 0.22, p.len * 0.8, p.col, -p.r * 0.98, p.r + 0.7, 0, { edges: false });
    for (const s of [-1, 1]) {
      if (type === 'prop') { k.cyl(g, 0.22, 0.22, 0.8, 0x64748b, s * p.span * 0.25, p.r + 0.2, p.len * 0.05).rotation.x = Math.PI / 2; k.box(g, 1.4, 0.08, 0.06, 0x111827, s * p.span * 0.25, p.r + 0.2, p.len * 0.05 + 0.45); }
      else { const e = k.cyl(g, p.r * 0.38, p.r * 0.38, p.len * 0.14, 0x94a3b8, s * p.span * 0.22, 0, 0, 10); e.rotation.x = Math.PI / 2; e.position.set(s * p.span * 0.22, p.r + 0.05, p.len * 0.02); }
    }
    for (const [gx, gz] of [[0, p.len * 0.4], [-p.r, -p.len * 0.08], [p.r, -p.len * 0.08]]) k.cyl(g, 0.12, 0.12, 0.6, 0x111827, gx, 0, gz, 6);
    bakeStatic(g);
    return g;
  }

  // ---------- the overview: the whole airport from above ----------
  const ovG = new THREE.Group(); world.add(ovG);
  const ovTags = {};
  const ovDyn = new THREE.Group(); world.add(ovDyn);
  const ovPlanes = [];
  function buildOverview() {
    ovDyn.clear(); ovPlanes.length = 0;
    const X = OVX;
    const kk = t => (t === true || termOpen(t) ? k : kl);
    // terminal buildings (rebuilt when a terminal opens)
    const piers = [['reg', X - 24, 8], ['dom', X - 4, 12], ['int', X + 22, 18]];
    for (const [t, px, len] of piers) {
      const kt = kk(t);
      kt.box(ovDyn, len, 1.8, 3, t === 'reg' ? 0x93c5fd : t === 'dom' ? 0x5eead4 : 0xfca5a5, px, 0, -2);
      kt.box(ovDyn, len + 0.4, 0.2, 3.4, 0x334155, px, 1.8, -2);
      const n = TERMS[t].gates;
      for (let i = 0; i < n; i++) {
        const gx = px - len / 2 + (i + 0.5) * len / n;
        kt.box(ovDyn, 0.4, 0.5, 1.6, 0x94a3b8, gx, 0.8, -4.2);
        const gate = GATES.find(g => g.term === t && g.k === i);
        if (termOpen(t) && gateOpen(gate)) { const pl = plane(TERMS[t].plane); pl.scale.setScalar(t === 'int' ? 0.16 : t === 'dom' ? 0.2 : 0.26); pl.position.set(gx, 0, -6.5); pl.rotation.y = Math.PI; ovDyn.add(pl); ovPlanes.push({ gate, m: pl }); }
      }
    }
    for (const [t, px] of piers) { const T = TERMS[t]; let tag = ovTags[t]; if (!tag) { tag = ovTags[t] = label('', 'aqtag'); tag.position.set(px, 3.4, -2); world.add(tag); }
      tag.element.innerHTML = `<b>${T.name}</b>${termOpen(t) ? `<i>${GATES.filter(g => g.term === t && gateOpen(g)).length}/${T.gates} gates</i>` : `<i>${kmoney(T.cost)}${T.needs && !A.up.runway ? ' · needs the long runway' : ''}</i>`}`; }
    if (!A.up.runway) { kl.box(ovDyn, 30, 0.05, 2.4, 0x6b7280, X + 52, 0.02, -16); }
  }
  (function buildOverviewFixed() {
    const X = OVX;
    k.S.box(ovG, 120, 0.3, 64, C.grass, X, -0.3, 0, { edges: false }).castShadow = false;
    // runway and taxiway
    k.S.box(ovG, 90, 0.05, 2.4, 0x374151, X, 0, -16, { edges: false });
    for (let x = X - 42; x < X + 44; x += 4) k.S.box(ovG, 2, 0.02, 0.2, 0xffffff, x, 0.05, -16, { edges: false });
    k.S.box(ovG, 70, 0.04, 1.2, 0x4b5563, X, 0, -10, { edges: false });
    k.S.box(ovG, 74, 0.04, 6, 0x9ca3af, X, 0, -6.5, { edges: false });
    // the main terminal (check-in & security) and baggage claim in front
    k.S.box(ovG, 16, 2.6, 6, 0xe2e8f0, X - 2, 0, 4);
    for (let i = 0; i < 6; i++) k.S.box(ovG, 2, 1.6, 0.06, 0x7dd3fc, X - 8 + i * 2.4, 0.5, 7.02, { edges: false });
    const r = k.S.cyl(ovG, 3, 3, 16.4, 0x94a3b8, X - 2, 2.2, 4, 12); r.rotation.z = Math.PI / 2; r.scale.set(0.35, 1, 1);
    k.S.box(ovG, 12, 1.8, 5, 0xfde68a, X + 16, 0, 5); k.S.box(ovG, 12.4, 0.2, 5.4, 0x92400e, X + 16, 1.8, 5);
    k.S.box(ovG, 3, 0.4, 5, 0xe2e8f0, X - 2, 0, 0.3); // walkway to the piers
    // control tower
    k.S.cyl(ovG, 0.6, 0.8, 7, 0xe5e7eb, X - 36, 0, 2, 10); k.S.cyl(ovG, 1.6, 1.2, 1.4, 0x0ea5e9, X - 36, 7, 2, 10); k.S.cyl(ovG, 1.7, 1.7, 0.2, 0x334155, X - 36, 8.4, 2, 10);
    // road and car park
    k.S.box(ovG, 120, 0.06, 3.4, 0x374151, X, 0, 12, { edges: false });
    for (let x = X - 56; x < X + 58; x += 4) k.S.box(ovG, 1.8, 0.02, 0.18, 0xffffff, x, 0.07, 12, { edges: false });
    k.S.box(ovG, 26, 0.05, 6, 0x6b7280, X + 34, 0, 6, { edges: false });
    for (let i = 0; i < 16; i++) k.S.box(ovG, 0.9, 0.5, 1.6, SHIRTS[i % 10], X + 23 + (i % 8) * 3, 0.05, 4.2 + Math.floor(i / 8) * 3.4);
    for (let i = 0; i < 18; i++) k.S.tree(ovG, X - 56 + i * 6.5, 18 + (i % 3), 0.8);
    bakeStatic(ovG);
    const tag = (t, x, y, z, txt) => { const o = label(`<b>${txt}</b>`, 'aqtag'); o.position.set(x, y, z); world.add(o); };
    tag('sec', X - 2, 4.4, 4, 'Check-in &amp; security'); tag('bag', X + 16, 3.4, 5, 'Baggage claim');
    addHit(16, 3, 6, X - 2, 0, 4, { type: 'view', v: 'sec' });
    addHit(12, 2.5, 5, X + 16, 0, 5, { type: 'view', v: 'bag' });
    addHit(8, 2.5, 6, X - 24, 0, -3.5, { type: 'view', v: 'reg' });
    addHit(12, 2.5, 6, X - 4, 0, -3.5, { type: 'view', v: 'dom' });
    addHit(18, 2.5, 6, X + 22, 0, -3.5, { type: 'view', v: 'int' });
  })();
  // a plane that lands and one that takes off, on a loop
  const ovFly = plane('narrow'); ovFly.scale.setScalar(0.25); world.add(ovFly);
  let ovT = 0;

  // ---------- a hall: floor, glass back wall, side walls, sign ----------
  function hall(x0, x1, title, bg, { glassBack = true, apron = true } = {}) {
    const W = x1 - x0, CX = (x0 + x1) / 2;
    k.S.box(world, W + 20, 0.3, 40, apron ? 0x9ca3af : 0xb6c2cc, CX, -0.62, -8, { edges: false }).castShadow = false;
    k.S.box(world, W, 0.32, 14, 0xf3f1ec, CX, -0.32, -1, { edges: false }).castShadow = false;
    for (let x = x0 + 2; x < x1; x += 4) k.S.box(world, 0.05, 0.02, 14, 0xe2ddd2, x, 0, -1, { edges: false }).castShadow = false;
    if (glassBack) {
      k.S.box(world, W, 0.8, 0.4, 0xcbd5e1, CX, 0, -8);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(W, 5.6, 0.1), glass); gl.position.set(CX, 3.6, -8); world.add(gl);
      for (let x = x0; x <= x1 + 0.01; x += 3) k.S.box(world, 0.12, 5.6, 0.14, 0x64748b, x, 0.8, -8, { edges: false });
      k.S.box(world, W, 0.25, 0.3, 0x475569, CX, 6.4, -8, { edges: false });
    } else k.S.box(world, W, 6.6, 0.4, 0xe7e2d6, CX, 0, -8);
    for (const x of [x0, x1]) k.S.box(world, 0.4, 3, 14, 0xd9d3c6, x, 0, -1);
    k.sign(world, title, Math.min(12, W * 0.4), 1, CX, 6.9, -7.8, { bg, fg: '#ffffff' });
    if (apron) for (let x = x0 - 8; x < x1 + 8; x += 6) k.S.box(world, 2.5, 0.02, 0.2, 0xfacc15, x, -0.28, -22, { edges: false });
  }

  // ---------- check-in & security ----------
  (function buildSecurity() {
    const X = SECX;
    hall(X - 33, X + 33, 'CHECK-IN · SECURITY', '#0f766e', { glassBack: false, apron: false });
    k.S.box(world, 80, 0.06, 6, 0x374151, X, -0.32, 10, { edges: false }).castShadow = false; // the kerb road
    k.S.box(world, 80, 0.12, 2, 0xd6d3d1, X, -0.32, 7, { edges: false });
    // entrance doors on the left
    k.S.box(world, 0.6, 4, 4, 0x334155, X - 33, 0, 3.5, { edges: false });
    // check-in desks and the bag belt behind them
    k.S.box(world, 18, 0.7, 0.8, 0x475569, X - 18, 0, DESK_Z - 1.6);
    for (const dx of DESK_X) { k.S.box(world, 2.6, 1.1, 0.9, 0x0f766e, X + dx, 0, DESK_Z); k.S.box(world, 2.7, 0.08, 1, 0xfffdf7, X + dx, 1.1, DESK_Z); k.S.box(world, 0.9, 0.3, 0.8, 0x111827, X + dx + 1.4, 0, DESK_Z + 0.2); }
    k.sign(world, 'CHECK-IN', 5, 0.9, X - 18, 4.4, -7.7, { bg: '#0f766e', fg: '#fff' });
    // the rope maze before security
    for (const z of [-2.15, -0.45, 1.25, 2.95]) { for (let x = -4; x <= 8; x += 2) k.S.cyl(world, 0.06, 0.08, 1, 0x94a3b8, X + x, 0, z, 6, { edges: false }); k.S.box(world, 12, 0.06, 0.06, 0x1d4ed8, X + 2, 0.9, z, { edges: false }); }
    k.sign(world, 'SECURITY', 5, 0.9, X + 18, 4.4, -7.7, { bg: '#1e293b', fg: '#fff' });
    k.sign(world, 'TO GATES →', 4.4, 0.8, X + 30, 3.6, -7.7, { bg: '#0369a1', fg: '#fff' });
    k.S.box(world, 0.6, 4, 4, 0x334155, X + 33, 0, 0, { edges: false });
    k.S.box(world, 2.2, 0.9, 0.9, 0x64748b, X + LANE_X1 + 2.5, 0, -5.4); // hand-check table
  })();
  const laneG = [];
  function buildLanes() {
    for (const g of laneG) world.remove(g); laneG.length = 0;
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(); world.add(g); laneG.push(g);
      const kk = i < nLanes() ? k : kl, z = LANE_Z[i], X = SECX;
      kk.box(g, LANE_X1 - LANE_X0, 0.75, 0.8, 0x475569, X + (LANE_X0 + LANE_X1) / 2, 0, z - 0.7);
      kk.box(g, 2.2, 1.5, 1.0, 0x94a3b8, X + ARCH_X, 0.2, z - 0.7);
      kk.box(g, 2.3, 0.1, 1.05, 0x1e293b, X + ARCH_X, 1.7, z - 0.7);
      kk.box(g, 0.14, 2.3, 0.14, 0xcbd5e1, X + ARCH_X - 0.6, 0, z + 0.4); kk.box(g, 0.14, 2.3, 0.14, 0xcbd5e1, X + ARCH_X + 0.6, 0, z + 0.4); kk.box(g, 1.34, 0.18, 0.14, 0xcbd5e1, X + ARCH_X, 2.3, z + 0.4);
      kk.box(g, 0.6, 1.1, 0.5, 0x111827, X + ARCH_X - 2, 0, z - 1.4);
    }
  }
  buildLanes();

  // ---------- the terminals ----------
  const termG = {}, boards = {}, gateDecor = {};
  function buildTerminal(t) {
    const T = TERMS[t], x0 = T.x - T.w / 2, x1 = T.x + T.w / 2;
    if (termG[t]) world.remove(termG[t]);
    const g = new THREE.Group(); world.add(g); termG[t] = g;
    const kk = termOpen(t) ? k : kl;
    // the hall's own floor and signs live in the fixed world; the gates and seats change
    for (const gate of GATES.filter(x => x.term === t)) {
      const on = gateOpen(gate), kg = on ? k : kl, gx = gate.gx;
      kg.box(g, 1.8, 1.1, 0.7, on ? 0x1e3a8a : 0x9ca3af, gx + 2, 0, -5.6);
      kg.sign(g, `GATE ${gate.id}`, 2.4, 0.6, gx, 5.2, -7.85, { bg: on ? '#1e3a8a' : '#9ca3af', fg: '#fff' });
      kg.box(g, 1.6, 2.6, 0.3, on ? 0x334155 : 0x9ca3af, gx, 0, -7.9);
      // the jet bridge out to the plane
      kg.box(g, 1.4, 1.8, 3.4, 0xcbd5e1, gx, 1.6, -9.8);
      for (let r = 0; r < 2; r++) for (let i = 0; i < Math.min(5, Math.floor(T.w / T.gates / 1.2)); i++) kg.box(g, 0.9, 0.5, 0.8, on ? 0x2563eb : 0xbfc5cc, gx - 3 + i * 1.2, 0, -1.5 + r * 2.2);
      addHit(T.w / T.gates - 0.4, 3, 5, gx, 0, -5.5, { type: 'gate', id: gate.id });
    }
    // airside shops along the front
    const shops = Object.entries(SHOPS).filter(([, s]) => s.term === t);
    shops.forEach(([id, s], i) => {
      const sx = x0 + 4 + i * 7, on = !!A.shops[id] && termOpen(t), ks = on ? k : kl;
      ks.box(g, 5, 2.4, 1.6, on ? s.col : 0xd1d5db, sx, 0, 3.8);
      ks.box(g, 5.2, 0.15, 1.8, 0xfffdf7, sx, 2.4, 3.8);
      ks.box(g, 4, 1.0, 0.7, 0xfffdf7, sx, 0, 2.6);
      ks.sign(g, on ? s.name.toUpperCase() : `${s.name.toUpperCase()} · ${kmoney(s.cost)}`, 4.8, 0.6, sx, 2.6, 4.72, { bg: on ? '#111827' : '#9ca3af', fg: '#fff' });
      addHit(5, 3, 3, sx, 0, 3.4, { type: 'shop', id });
    });
    if (!termOpen(t)) kk.sign(g, `${T.name.toUpperCase()} · ${kmoney(T.cost)}`, Math.min(16, T.w * 0.5), 1.4, T.x, 3, 0, { bg: '#6b7280', fg: '#fff' });
    bakeStatic(g);
  }
  for (const [t, T] of Object.entries(TERMS)) {
    const x0 = T.x - T.w / 2, x1 = T.x + T.w / 2;
    hall(x0, x1, `${T.short.toUpperCase()} GATES`, t === 'reg' ? '#1d4ed8' : t === 'dom' ? '#0f766e' : '#b91c1c');
    k.sign(world, '← FROM SECURITY', 3.8, 0.7, x0 + 2.4, 3.4, -7.6, { bg: '#0369a1', fg: '#fff' });
    k.sign(world, 'BAGGAGE CLAIM →', 3.8, 0.7, x1 - 2.4, 3.4, -7.6, { bg: '#92400e', fg: '#fff' });
    // the flight board
    // the flight board hangs out front, below the hall, so it never covers the gates or the shops
    const b = label('', 'apboard'); b.position.set(Math.max(x0 + 9, T.x - 20), 0, 13); world.add(b); boards[t] = b;
    buildTerminal(t);
  }

  // ---------- baggage claim ----------
  const carG = [], bagsMesh = [];
  (function buildBag() {
    const X = BAGX;
    hall(X - 26, X + 26, 'BAGGAGE CLAIM', '#92400e', { glassBack: false, apron: false });
    k.S.box(world, 70, 0.06, 6, 0x374151, X, -0.32, 10, { edges: false }).castShadow = false;
    k.sign(world, 'EXIT TO THE CITY →', 5, 0.8, X + 22, 3.4, -7.6, { bg: '#0f766e', fg: '#fff' });
    k.S.box(world, 0.6, 4, 4, 0x334155, X + 26, 0, 3.5, { edges: false });
    k.S.box(world, 0.6, 4, 4, 0x334155, X - 26, 0, -4, { edges: false });
  })();
  function buildCarousels() {
    for (const g of carG) world.remove(g); carG.length = 0;
    CAR_X.forEach((cx, i) => {
      const g = new THREE.Group(); world.add(g); carG.push(g);
      const kk = i < nCar() ? k : kl, X = BAGX + cx;
      kk.box(g, 9, 0.7, 3.6, 0x64748b, X, 0, -1.6);
      kk.box(g, 8, 0.1, 2.6, 0x1f2937, X, 0.7, -1.6);
      kk.box(g, 6.8, 0.25, 1.4, 0x94a3b8, X, 0.72, -1.6);
      kk.box(g, 1.6, 2.2, 1.2, 0x475569, X, 0, -4.4); // the chute from below
      kk.sign(g, `${i + 1}`, 1, 1, X, 3.2, -4.4, { bg: i < nCar() ? '#92400e' : '#9ca3af', fg: '#fff' });
      addHit(9, 2, 4, X, 0, -1.6, { type: 'car', i });
    });
  }
  buildCarousels();
  const carLabels = CAR_X.map(cx => { const o = label('', 'aqtag'); o.position.set(BAGX + cx, 3.9, -1.6); world.add(o); return o; });
  const BAG_MAX = 120;
  const bagInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.35, 0.45), new THREE.MeshLambertMaterial(), BAG_MAX);
  bagInst.count = 0; bagInst.frustumCulled = false; world.add(bagInst);
  { const c = new THREE.Color(); for (let i = 0; i < BAG_MAX; i++) bagInst.setColorAt(i, c.setHex(SHIRTS[(i * 7) % SHIRTS.length])); }
  const carPt = (i, u) => { // a point round carousel i's oval belt, u in [0,1)
    const X = BAGX + CAR_X[i], a = u * Math.PI * 2;
    return [X + Math.cos(a) * 3.6, -1.6 + Math.sin(a) * 1.05];
  };

  // ---------- gift kiosk (international terminal) ----------
  const gk = branchKiosk(game, 'airport', { x: TERMS.int.x + 30, z: 3.6, rot: 0 }); world.add(gk.g);

  // ---------- people ----------
  function person(shirt, hat, pants = 0x334155) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, pants, -0.14, 0, 0); k.S.box(body, 0.22, 0.8, 0.26, pants, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0);
    if (hat != null) k.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    bakeStatic(body);
    const bag = new THREE.Group(); k.box(bag, 0.5, 0.7, 0.3, SHIRTS[Math.floor(Math.random() * 10)], 0.55, 0, -0.1, { edges: false }); k.box(bag, 0.06, 0.4, 0.06, 0x111827, 0.55, 0.7, -0.1, { edges: false }); g.add(bag);
    g.userData = { bag };
    scene.add(g);
    return g;
  }
  const STAFF_LOOK = { checkin: [0x0f766e, null], security: [0x1e293b, 0x111827], gateagent: [0x1e3a8a, null], baggage: [0xf97316, 0xfacc15], ground: [0xfacc15, 0xf97316], atc: [0x334155, null], retail: [0xffffff, null], manager: [0x111827, null] };
  const staffM = [];
  function staffHome(id, i) {
    if (id === 'checkin') return DESK_X[i] != null ? V(SECX + DESK_X[i], 0, DESK_Z - 0.9) : null;
    if (id === 'security') return i < 4 ? V(SECX + ARCH_X + 1.6, 0, LANE_Z[i] + 0.4) : null;
    if (id === 'gateagent') { const open = GATES.filter(gateOpen); const g = open[i % Math.max(1, open.length)]; return g ? V(g.gx + 2, 0, -6.4) : null; }
    if (id === 'baggage') return V(BAGX + CAR_X[i % 3] - 1, 0, -5.4);
    if (id === 'ground') { const open = GATES.filter(gateOpen); const g = open[i % Math.max(1, open.length)]; return g ? V(g.gx + 3, 0, -13) : null; }
    if (id === 'manager') return V(SECX - 2, 0, 4.6);
    if (id === 'atc') return null;
    if (id === 'retail') { const ids = Object.keys(SHOPS).filter(s => A.shops[s] && termOpen(SHOPS[s].term)); const s = ids[i]; if (!s) return null; const sh = SHOPS[s], T = TERMS[sh.term]; const j = Object.keys(SHOPS).filter(x => SHOPS[x].term === sh.term).indexOf(s); return V(T.x - T.w / 2 + 4 + j * 7, 0, 3.4); }
    return null;
  }
  function syncStaff() {
    for (const m of staffM) scene.remove(m.mesh); staffM.length = 0;
    for (const s of AP_STAFF) for (let i = 0; i < A.staff[s.id]; i++) {
      const home = staffHome(s.id, i); if (!home) continue;
      const look = STAFF_LOOK[s.id], m = person(look[0], look[1]); m.userData.bag.visible = false;
      if (s.id === 'manager') { const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); m.add(tag); }
      m.position.copy(home); m.rotation.y = s.id === 'checkin' || s.id === 'retail' ? 0 : s.id === 'security' ? -Math.PI / 2 : 0;
      staffM.push({ id: s.id, mesh: m, home, t: Math.random() * 6 });
    }
  }

  // ---------- flights ----------
  const flights = {}; // gate id -> state
  const gateDelay = () => (A.staff.atc ? 0.85 : 1);
  function loadFactor(g) {
    const T = TERMS[g.term];
    const f = (0.55 + 0.09 * (A.stars - 2.5) + (A.staff.manager ? 0.05 : 0)) * (g.busy || 1) * (T.demand || 1) * (game.transit?.()?.boost?.('airport') ?? 1);
    return Math.max(0.25, Math.min(0.97, f));
  }
  function newFlight(g, first = false) {
    const T = TERMS[g.term], cyc = T.cycle * (g.long ? 1.3 : 1) * gateDelay();
    const away = first ? 3 + Math.random() * cyc * 0.5 : cyc * 0.42;
    const book = Math.round(T.seats * loadFactor(g));
    const groups = Math.max(1, Math.round(book / T.group));
    const f = { g, phase: 'away', t: away, away, book, groups, spawn: [], sent: 0, atGate: 0, boarded: 0, missed: 0, arr: Math.round(T.seats * loadFactor(g) * (0.9 + Math.random() * 0.2)), arrived: 0, plane: null, gate: null };
    // departing passengers turn up through the away time and the turnaround
    const window = away + 14;
    for (let i = 0; i < groups; i++) f.spawn.push(window * (0.42 * (i / groups)) + Math.random() * 1.5);
    f.clock = 0;
    return f;
  }
  function syncFlights() { for (const g of GATES) if (gateOpen(g) && !flights[g.id]) flights[g.id] = newFlight(g, true); }
  const planeM = {};
  function placePlane(g, u) { // u: 0 at the gate, 1 far out on the taxiway
    let m = planeM[g.id];
    if (!m) { m = planeM[g.id] = plane(TERMS[g.term].plane); world.add(m); }
    const p = PLANE[TERMS[g.term].plane], z0 = -9.8 - 1.7 - p.len / 2 - p.r * 1.6;
    m.visible = u < 1;
    m.position.set(g.gx + u * 40, 0, z0 - u * 8);
    m.rotation.y = u > 0.05 ? Math.PI / 2 * Math.min(1, u * 4) : 0;
  }
  let weather = 0, weatherDone = -1;
  const statusText = f => !f ? '' : f.phase === 'away' ? (weather > 0 && f.t < 6 ? 'Delayed' : f.t < 10 ? 'On approach' : 'Scheduled') : f.phase === 'landing' ? 'Landing' : f.phase === 'unload' ? 'Unloading' : f.phase === 'clean' ? 'Cleaning' : f.phase === 'board' ? (f.late ? 'Final call' : 'Boarding') : 'Departed';
  function flightTick(f, dt) {
    f.t -= dt; f.clock += dt;
    // departing passengers for this flight arrive at the kerb
    while (f.spawn.length && f.clock >= f.spawn[0]) { f.spawn.shift(); if (!closing() && daytime() && crewReady()) spawnFlyer(f); }
    const g = f.g;
    if (f.phase === 'away') {
      if (weather > 0 && f.t < 6) { f.t = Math.max(f.t, 0.5); return; }
      if (closing() && !f.sent) return; // no more flights after last call unless someone is waiting for it
      if (f.t <= 0) { f.phase = 'landing'; f.t = 4; }
    } else if (f.phase === 'landing') { placePlane(g, Math.max(0, f.t / 4)); if (f.t <= 0) { f.phase = 'unload'; f.t = 6 / (1 + 0.25 * A.staff.baggage); placePlane(g, 0); spawnArrivals(f); } }
    else if (f.phase === 'unload') { if (f.t <= 0) { const crews = Object.values(flights).filter(x => x.phase === 'clean' && x.crew).length; f.phase = 'clean'; f.crew = crews < A.staff.ground; f.t = f.crew ? 5 : 10; } }
    else if (f.phase === 'clean') { if (f.t <= 0) { f.phase = 'board'; f.t = 0; f.agent = null; } }
    else if (f.phase === 'board') {
      // a gate agent boards one flight at a time
      if (!f.agent) { const busy = Object.values(flights).filter(x => x.phase === 'board' && x.agent).length; if (busy < A.staff.gateagent) f.agent = true; else { f.waitAgent = (f.waitAgent || 0) + dt; return; } }
      f.boardT = (f.boardT || 0) + dt;
      const waiting = flyers.filter(a => a.f === f && !a.gone);
      const inTerm = waiting.filter(a => a.stage === 'gate');
      if (f.boardT > 18) f.late = true;
      // the doors wait a little longer for anyone already through security and walking to the gate
      const closeAt = waiting.some(a => a.stage === 'terminal' || a.stage === 'scan') ? 24 : 14;
      if ((!waiting.length && !f.spawn.length) || f.boardT > closeAt) {
        // doors close: anyone not here missed it, and the ones still in line go home
        for (const a of waiting) if (a.stage !== 'gate') { a.missed = true; f.missed += a.n; stats.missed += a.n; sendHome(a); }
        for (const a of inTerm) a.board = true;
        f.phase = 'depart'; f.t = 4;
        stats.flights++;
        if (f.boardT > 18) stats.late++;
      } else for (const a of inTerm) a.board = true;
    } else if (f.phase === 'depart') { placePlane(g, Math.min(1, 1 - f.t / 4)); if (f.t <= 0) { flights[g.id] = newFlight(g); placePlane(g, 1); } }
  }

  // ---------- passengers ----------
  const flyers = [], arrivals = [];
  const MAX_AGENTS = 220;
  let stats = freshStats();
  function freshStats() { return { flyers: 0, fares: 0, shops: 0, lounge: 0, tourists: 0, touristExtra: 0, toHotel: 0, flights: 0, late: 0, missed: 0, lost: 0, gaveUp: 0, arrivals: 0, byShop: {} }; }
  const ckQ = [], secQ = [];
  const desks = DESK_X.map(() => ({ a: null })), lanes = LANE_Z.map(() => ({ a: null, t: 0 }));
  function walkTo(a, pts) { a.path = (Array.isArray(pts) ? pts : [pts]).map(p => p.clone()); }
  function walk(a, dt) {
    if (!a.path.length) return true;
    const m = a.mesh, t = a.path[0];
    const dx = t.x - m.position.x, dz = t.z - m.position.z, d = Math.hypot(dx, dz), s = a.speed * dt;
    if (d <= s) { m.position.set(t.x, m.position.y, t.z); a.path.shift(); }
    else { m.position.x += dx / d * s; m.position.z += dz / d * s; m.rotation.y = Math.atan2(dx, dz); }
    return !a.path.length;
  }
  // the queue spots: check-in line runs left along the front of the desks; the security line snakes through the ropes
  const ckSpot = i => V(SECX - 18 - (i % 12) * 0.95, 0, -1.7 + Math.floor(i / 12) * 1.1);
  // the security line: front at the right end of the back row, snaking forward toward you; newcomers join at the left
  const SNAKE_Z = [-3.0, -1.3, 0.4, 2.1, 3.8];
  const SNAKE = []; for (let r = 0; r < SNAKE_Z.length; r++) for (let i = 0; i < 14; i++) SNAKE.push(V(SECX + (r % 2 ? -5 + i : 8 - i), 0, SNAKE_Z[r]));
  const secSpot = i => (i < SNAKE.length ? SNAKE[i] : V(SECX - 6 - (i - SNAKE.length) * 0.8, 0, 5.6));
  // a passenger who missed their flight leaves the line and walks back out
  function sendHome(a) {
    let j = ckQ.indexOf(a); if (j >= 0) ckQ.splice(j, 1);
    j = secQ.indexOf(a); if (j >= 0) secQ.splice(j, 1);
    if (desks.some(d => d.a === a) || lanes.some(l => l.a === a)) return; // mid check-in or scan: they finish, then find out
    a.path = []; a.sleep = 0; a.until = null; a.stage = 'home';
    const out = a.mesh.visible && a.mesh.position.x < SECX + 30 ? V(SECX - 36, 0, 3.5) : V(a.mesh.position.x - 3, 0, 2.4);
    a.co = (function* () { walkTo(a, out); yield 0; })();
  }
  function spawnFlyer(f) {
    if (flyers.length + arrivals.length >= MAX_AGENTS) { stats.gaveUp += Math.round(f.book / f.groups); return; }
    const T = TERMS[f.g.term], n = Math.max(1, Math.round(f.book / f.groups));
    const a = { f, n, mesh: person(SHIRTS[Math.floor(Math.random() * 10)], Math.random() < 0.2 ? SHIRTS[Math.floor(Math.random() * 10)] : null), path: [], speed: 3.8 + Math.random() * 0.6, stage: 'kerb', sleep: 0, until: null };
    a.mesh.position.set(SECX - 36, 0, 3.5);
    a.co = flyerScript(a); flyers.push(a); f.sent++; stats.flyers += n;
    a.term = T;
  }
  function* flyerScript(a) {
    walkTo(a, V(SECX - 31, 0, 3.5)); yield 0;
    // check-in, unless they did it online
    if (!(A.up.online && Math.random() < 0.5)) {
      ckQ.push(a);
      while (true) {
        const i = ckQ.indexOf(a), d = i === 0 ? desks.findIndex((x, j) => !x.a && j < A.staff.checkin) : -1;
        if (d >= 0) { ckQ.shift(); desks[d].a = a; walkTo(a, V(SECX + DESK_X[d], 0, DESK_Z + 1.1)); yield 0; a.mesh.rotation.y = Math.PI;
          yield (0.7 + 0.06 * a.n) * (A.up.selfbag ? 0.5 : 1);
          a.mesh.userData.bag.visible = false; desks[d].a = null; belt.push({ x: SECX + DESK_X[d], t: 0 });
          break; }
        const spot = ckSpot(Math.max(0, i));
        if (!a.path.length && a.mesh.position.distanceTo(spot) > 0.3) walkTo(a, spot);
        yield 0.3;
      }
    } else a.mesh.userData.bag.visible = false;
    // pay: the ticket
    const fare = TERMS[a.f.g.term].ticket * (a.f.g.fare || 1) * a.n;
    S.cash += fare; stats.fares += fare; popup(a.mesh.position, `+$${Math.round(fare)}`, 'good');
    // security
    secQ.push(a); a.stage = 'security';
    while (true) {
      const i = secQ.indexOf(a), l = i === 0 ? lanes.findIndex((x, j) => !x.a && j < openLanes()) : -1;
      if (l >= 0) {
        secQ.shift(); lanes[l].a = a;
        a.stage = 'scan';
        walkTo(a, [V(SECX + 9, 0, LANE_Z[l] + 0.4), V(SECX + LANE_X0, 0, LANE_Z[l] + 0.4)]); yield 0;
        lanes[l].tray = 0; // their tray rides the X-ray belt
        yield 0.15;
        lanes[l].a = null; // the next passenger steps up while this one walks through the scanner
        walkTo(a, V(SECX + ARCH_X - 1.2, 0, LANE_Z[l] + 0.4)); yield 0;
        yield 0.3;
        walkTo(a, V(SECX + ARCH_X + 1.4, 0, LANE_Z[l] + 0.4)); yield 0;
        if (Math.random() < 0.08) { walkTo(a, V(SECX + LANE_X1 + 2.5, 0, -4.3)); yield 0; popup(a.mesh.position, 'Bag check', 'info'); yield 2.5; }
        else yield 0.2;
        break;
      }
      const spot = secSpot(Math.max(0, i));
      if (!a.path.length && a.mesh.position.distanceTo(spot) > 0.3) walkTo(a, spot);
      yield 0.3;
    }
    if (a.missed) return;
    walkTo(a, V(SECX + 32, 0, 0)); yield 0;
    // through to the terminal
    a.mesh.visible = false; yield 1.2;
    const T = a.term, x0 = T.x - T.w / 2;
    a.mesh.position.set(x0 + 0.8, 0, 2); a.mesh.visible = true; a.stage = 'terminal';
    if (a.missed || a.f.phase === 'depart' || a.f.phase === 'away') { a.missed = true; return; }
    // a stop at a shop if there's time
    const shops = Object.entries(SHOPS).filter(([id, s]) => s.term === a.f.g.term && shopOpen(id));
    for (const [id, s] of shops) {
      if (Math.random() >= s.p || a.f.phase === 'board') continue;
      const j = Object.keys(SHOPS).filter(x => SHOPS[x].term === a.f.g.term).indexOf(id);
      walkTo(a, V(x0 + 4 + j * 7 + (Math.random() - 0.5), 0, 1.7)); yield 0; a.mesh.rotation.y = 0; yield 1.5;
      const pay = s.spend * a.n * (id === 'lounge' ? 1 : 1);
      S.cash += pay; stats.shops += pay; stats.byShop[id] = (stats.byShop[id] || 0) + pay; if (id === 'lounge') stats.lounge += pay;
      popup(a.mesh.position, `+$${Math.round(pay)}`, 'good');
    }
    const g = a.f.g;
    walkTo(a, V(g.gx + (Math.random() - 0.5) * 5, 0, -0.4 + (Math.random() - 0.5) * 2.6)); yield 0;
    a.stage = 'gate'; a.mesh.rotation.y = Math.PI;
    yield () => a.board || a.f.phase === 'depart' || a.f.phase === 'away';
    if (!a.board) { a.missed = true; return; }
    walkTo(a, [V(g.gx, 0, -6.2), V(g.gx, 0, -7.6)]); yield 0;
    a.f.boarded += a.n;
  }
  const belt = []; // bags riding the belt behind check-in
  function spawnArrivals(f) {
    const T = TERMS[f.g.term], groups = Math.max(1, Math.round(f.arr / T.group));
    stats.arrivals += f.arr;
    const car = carFor();
    let made = 0;
    for (let i = 0; i < groups; i++) {
      if (flyers.length + arrivals.length >= MAX_AGENTS) break;
      made++;
      const n = Math.max(1, Math.round(f.arr / groups));
      const a = { f, n, intl: f.g.term === 'int', mesh: person(SHIRTS[Math.floor(Math.random() * 10)], Math.random() < 0.3 ? 0xfde68a : null), path: [], speed: 2.8 + Math.random() * 0.6, sleep: i * 0.45, until: null, car };
      a.mesh.position.set(f.g.gx, 0, -7.6); a.mesh.userData.bag.visible = false; a.mesh.visible = false;
      a.co = arrivalScript(a, i); arrivals.push(a);
    }
    carBusy[car] = (carBusy[car] || 0) + made;
  }
  const carBusy = [0, 0, 0];
  const carFor = () => { let best = 0; for (let i = 1; i < nCar(); i++) if (carBusy[i] < carBusy[best]) best = i; return best; };
  const carBags = [[], [], []];
  function* arrivalScript(a, i) {
    a.mesh.visible = true;
    const T = TERMS[a.f.g.term], x1 = T.x + T.w / 2;
    walkTo(a, [V(a.f.g.gx, 0, -5), V(x1 - 1, 0, -2.5 + (i % 4) * 0.6)]); yield 0;
    a.mesh.visible = false; yield 1.5;
    // baggage claim: wait round the carousel for the bag
    a.mesh.position.set(BAGX - 25, 0, -4); a.mesh.visible = true;
    const c = a.car, cx = BAGX + CAR_X[c];
    const ang = Math.random() * Math.PI * 2;
    walkTo(a, [V(BAGX - 20, 0, 1.5), V(cx + Math.cos(ang) * 5.2, 0, -1.6 + Math.max(0.6, Math.abs(Math.sin(ang))) * 2.4)]); yield 0;
    a.mesh.rotation.y = Math.PI;
    // the bag comes up the chute after the handlers unload the plane
    const wait = (A.staff.baggage ? 4 / (1 + 0.3 * (A.staff.baggage - 1)) : 14) + i * 0.5;
    yield wait;
    const bag = { u: 0.75, laps: 0.4 + Math.random() * 0.9 }; carBags[c].push(bag);
    yield () => bag.laps <= 0;
    carBags[c].splice(carBags[c].indexOf(bag), 1);
    if (Math.random() < (A.staff.baggage ? 0.005 : 0.04)) { stats.lost++; popup(a.mesh.position, 'Lost bag!', 'bad'); }
    else a.mesh.userData.bag.visible = true;
    carBusy[c] = Math.max(0, carBusy[c] - 1);
    walkTo(a, [V(cx, 0, 2.6), V(BAGX + 27, 0, 3.5)]); yield 0;
    tourist(a);
  }
  // arriving tourists head into the city and pay the tourist price there
  const TOURIST_SPEND = 10;
  function tourist(a) {
    const n = a.n; stats.tourists += n;
    const prem = a.intl ? 0.25 : 0.2;
    const extra = n * TOURIST_SPEND * prem;
    S.cash += extra; stats.touristExtra += extra;
    const hotelShare = A.up.shuttle ? 0.45 : 0.25;
    const hotel = game.hotel?.();
    if (hotel && Math.random() < hotelShare) { hotel.tourBus?.(Math.max(1, Math.round(n / 4))); stats.toHotel += n; }
    else {
      const opts = ['aquarium', 'zoo', 'theater'].map(id => game[id]?.()).filter(v => v?.sendGuests);
      if (opts.length) opts[Math.floor(Math.random() * opts.length)].sendGuests(Math.min(4, Math.max(1, Math.round(n / 3))), 'bus');
    }
  }
  function agentTick(a, dt) {
    if (a.path.length) { walk(a, dt); return; }
    if (a.sleep > 0) { a.sleep -= dt; return; }
    if (a.until) { if (!a.until(dt)) return; a.until = null; }
    const r = a.co.next();
    if (r.done) { a.gone = true; return; }
    if (typeof r.value === 'number') a.sleep = r.value; else if (typeof r.value === 'function') a.until = r.value;
  }

  // ---------- weather ----------
  function weatherTick(dt) {
    if (weather > 0) { weather -= dt; if (weather <= 0) toast('The weather has cleared: flights are moving again'); return; }
    if (weatherDone === S.day || !daytime() || closing()) return;
    const fr = game.dayInfo?.()?.frac ?? 0;
    if (fr > 0.2 && fr < 0.7 && Math.random() < dt * (A.up.tower ? 0.0012 : 0.003)) { weather = A.up.tower ? 6 : 12; weatherDone = S.day; stats.weather = 1; toast('Bad weather: flights are delayed'); }
    if (fr >= 0.7) weatherDone = S.day;
  }

  // ---------- clicks ----------
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15 })); ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a && view !== 'ov'; if (a) ring.position.set(hit.position.x, 0.06, hit.position.z + 1); }
  function click(hit) {
    const a = hit?.userData.act; if (!a) return;
    if (a.type === 'view') { setView(a.v); return; }
    if (a.type === 'gate') { const g = GATES.find(x => x.id === a.id), f = flights[g.id]; toast(gateOpen(g) ? `Gate ${g.id} to ${g.dest}: ${statusText(f)}` : !termOpen(g.term) ? `Open the ${TERMS[g.term].name} first` : `Gate ${g.id} to ${g.dest}: unlock it for ${money(g.cost)} in the panel`); }
    if (a.type === 'shop') { const s = SHOPS[a.id]; toast(A.shops[a.id] ? (shopOpen(a.id) ? `${s.name}: ${money(stats.byShop[a.id] || 0)} today` : `${s.name} needs shop staff`) : `${s.name}: ${money(s.cost)} in the panel`); }
    if (a.type === 'car') toast(a.i < nCar() ? `Carousel ${a.i + 1}` : 'Buy another carousel in the upgrades');
  }

  // ---------- buying ----------
  function refreshAll() { buildOverview(); for (const t of Object.keys(TERMS)) buildTerminal(t); buildLanes(); buildCarousels(); syncFlights(); syncStaff(); game.refresh(); game.save(); renderPanel(); }
  function buyTerm(t) {
    const T = TERMS[t]; if (termOpen(t) || S.cash < T.cost || !crewReady() || (T.needs && !A.up[T.needs])) return '';
    S.cash -= T.cost; A.terms[t] = 1; for (const g of GATES.filter(x => x.term === t && !x.cost)) A.gates[g.id] = 1;
    refreshAll(); return `${T.name} opened`;
  }
  function buyGate(id) {
    const g = GATES.find(x => x.id === id); if (!g || A.gates[id] || !termOpen(g.term) || S.cash < g.cost || !crewReady()) return '';
    S.cash -= g.cost; A.gates[id] = 1; refreshAll(); return `Gate ${id} now flies to ${g.dest}`;
  }
  function buyShop(id) {
    const s = SHOPS[id]; if (!s || A.shops[id] || !termOpen(s.term) || S.cash < s.cost || !crewReady()) return '';
    S.cash -= s.cost; A.shops[id] = 1; refreshAll(); return `${s.name} opened${A.staff.retail < Object.keys(A.shops).length ? ': hire shop staff to run it' : ''}`;
  }
  function upgrade(id) {
    const u = UPS[id]; if (!u || A.up[id] || S.cash < u[0] || !crewReady() || (u[3] && !A.up[u[3]])) return '';
    S.cash -= u[0]; A.up[id] = 1; refreshAll(); return `${u[1]} done`;
  }
  function lockReason(s) {
    if (!crewReady() && !GATE_CREW.includes(s.id)) return 'Hire the opening crew first';
    if (s.id === 'security' && A.staff.security >= nLanes()) return 'Needs another security lane';
    if (s.id === 'retail' && A.staff.retail >= Object.keys(A.shops).length) return 'Buy a shop first';
    if ((s.id === 'gateagent' || s.id === 'ground') && A.staff[s.id] >= GATES.filter(gateOpen).length) return 'One per open gate: open another gate first';
    return '';
  }
  function hire(id) {
    const s = AP_STAFF.find(x => x.id === id), price = s?.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++; syncStaff(); syncFlights(); game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Airport`;
  }

  // ---------- views ----------
  let view = 'ov';
  function setView(v, fly = true) {
    if (!VIEWS[v]) return;
    view = v;
    if (fly && active) { const c = VIEWS[v].center; game.fitTo?.(c.x, c.z, ...VIEWS[v].fit, 2.2); }
    renderPanel();
  }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null || !active) return;
    const o = label(text, `pop ${cls}`); o.position.set(pos.x, pos.y + 2.6, pos.z); scene.add(o); pops.push({ o, t: 1.3 }); }
  const toastEl = document.getElementById('aptoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl || !msg) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- boards ----------
  function boardHTML(t) {
    const rows = GATES.filter(g => g.term === t).map(g => {
      if (!termOpen(t)) return '';
      if (!gateOpen(g)) return `<tr class="off"><td>${g.id}</td><td>${g.dest}</td><td colspan="2">Locked · ${kmoney(g.cost)}</td></tr>`;
      const f = flights[g.id], st = statusText(f), off = f && f.phase !== 'away' ? f.arr : 0, on = f ? f.boarded || 0 : 0;
      return `<tr><td>${g.id}</td><td>${g.flight} ${g.dest}</td><td class="st ${st.replace(/ /g, '').toLowerCase()}">${st}</td><td>${off} off / ${on}${f && f.phase !== 'depart' ? `<small>/${f.book}</small>` : ''} on</td></tr>`;
    }).join('');
    return termOpen(t) ? `<div class="apb"><div class="apbh">DEPARTURES · ${TERMS[t].short.toUpperCase()}</div><table>${rows}</table></div>` : '';
  }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const row = (name, sub, right) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>${right}</div>`;
  const crewLock = '<span class="lockd">Opening crew first</span>';
  function gateRows(t) {
    return GATES.filter(g => g.term === t).map(g => {
      const f = flights[g.id], T = TERMS[g.term];
      const sub = gateOpen(g) ? `${g.flight} &middot; ${statusText(f)} &middot; ${f ? `${f.book}/${T.seats} booked` : ''}` : `${T.seats} seats &middot; $${Math.round(T.ticket * (g.fare || 1))} a passenger${g.long ? ' &middot; long-haul' : ''}${g.busy ? ' &middot; busy route' : ''}`;
      return row(`Gate ${g.id} &middot; ${g.dest}`, sub, gateOpen(g) ? '<span class="hired">Open</span>' : !termOpen(t) ? '<span class="lockd">Terminal first</span>' : !crewReady() ? crewLock : btn(`data-apgate="${g.id}"`, g.cost));
    }).join('');
  }
  function shopRows(t) {
    return Object.entries(SHOPS).filter(([, s]) => s.term === t).map(([id, s]) => row(s.name, `$${s.spend} a passenger &middot; ${Math.round(s.p * 100)}% stop${A.shops[id] ? ` &middot; ${shopOpen(id) ? `${money(stats.byShop[id] || 0)} today` : '<span style="color:var(--coral)">needs shop staff</span>'}` : ''}`,
      A.shops[id] ? '<span class="hired">Open</span>' : !termOpen(t) ? '<span class="lockd">Terminal first</span>' : !crewReady() ? crewLock : btn(`data-apshop="${id}"`, s.cost))).join('');
  }
  function termRow(t) {
    const T = TERMS[t];
    return row(T.name, `${T.gates} gates &middot; ${T.seats}-seat planes &middot; $${T.ticket} a passenger`, termOpen(t) ? '<span class="hired">Open</span>' : T.needs && !A.up[T.needs] ? '<span class="lockd">Needs the long runway</span>' : !crewReady() ? crewLock : btn(`data-apterm="${t}"`, T.cost));
  }
  function viewCard() {
    if (view === 'ov') return `<h4>Terminals</h4>${Object.keys(TERMS).map(termRow).join('')}
      <div class="rsub">Click a building on the map, or a button above, to see it close up. Today: ${stats.flights} flights, ${stats.flyers} passengers flew, ${stats.tourists} tourists into the city.</div>`;
    if (view === 'sec') {
      const busyD = desks.filter(d => d.a).length;
      return `<h4>Check-in &amp; security</h4><div class="rsub">${ckQ.length} in the check-in line &middot; ${busyD}/${A.staff.checkin} desks busy<br>${secQ.length} in the security line &middot; ${openLanes()}/${nLanes()} lanes open${A.staff.security < nLanes() ? ' (hire an officer for each lane)' : ''}<br>${stats.missed ? `<span style="color:var(--coral)">${stats.missed} passengers missed their flight today</span>` : 'Nobody has missed a flight today'}</div>
        ${['lane2', 'lane3', 'lane4', 'online', 'selfbag'].map(upRow).join('')}`;
    }
    if (view === 'bag') return `<h4>Baggage claim</h4><div class="rsub">${arrivals.length} arriving passengers in the building &middot; ${nCar()} carousel${nCar() > 1 ? 's' : ''}${A.staff.baggage ? '' : ' &middot; <span style="color:var(--coral)">no baggage handlers: bags are slow and some get lost</span>'}<br>Today ${stats.tourists} tourists left for the city, paying ${money(stats.touristExtra)} extra at your venues (tourist price)${stats.lost ? ` &middot; <span style="color:var(--coral)">${stats.lost} lost bags</span>` : ''}</div>
      ${['car2', 'car3', 'shuttle'].map(upRow).join('')}`;
    const T = TERMS[view];
    return `<h4>${T.name}</h4>${termOpen(view) ? '' : termRow(view)}${gateRows(view)}<h4>Shops</h4>${shopRows(view)}${view === 'int' ? `<div class="rsub"><b>Gift kiosk:</b> ${S.giftshop?.kiosks?.airport?.own ? 'open, selling souvenirs for the General Store.' : 'buy it at the General Store to sell souvenirs here.'}</div>${['runway'].map(upRow).join('')}` : ''}`;
  }
  function upRow(id) {
    const [price, name, sub, after] = UPS[id];
    return row(name, sub, A.up[id] ? '<span class="hired">Done</span>' : !crewReady() ? crewLock : after && !A.up[after] ? `<span class="lockd">Needs the ${UPS[after][1].toLowerCase()}</span>` : btn(`data-apup="${id}"`, price));
  }
  function renderPanel() {
    if (!$('apstaff')) return;
    $('apnav').innerHTML = Object.entries(VIEWS).map(([id, v]) => `<button class="aqchip ${id === view ? 'on' : ''}" data-apview="${id}">${v.name}</button>`).join('');
    $('apnav').querySelectorAll('[data-apview]').forEach(b => b.onclick = () => setView(b.dataset.apview));
    $('apview').innerHTML = viewCard();
    const on = (sel, fn) => $('apview').querySelectorAll(sel).forEach(b => b.onclick = () => fn(b));
    on('[data-apterm]', b => toast(buyTerm(b.dataset.apterm)));
    on('[data-apgate]', b => toast(buyGate(b.dataset.apgate)));
    on('[data-apshop]', b => toast(buyShop(b.dataset.apshop)));
    on('[data-apup]', b => toast(upgrade(b.dataset.apup)));
    $('apstaff').innerHTML = AP_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.boss ? 'boss' : 'job'}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-aphire="${s.id}"`, price)}</div>`;
    }).join('') + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> hire ${crewLeft().join(', ')}. Flights start once they're on.</div>` : '');
    $('apstaff').querySelectorAll('[data-aphire]').forEach(b => b.onclick = () => toast(hire(b.dataset.aphire)));
    $('apups').innerHTML = ['tower', 'runway', 'online', 'selfbag', 'lane2', 'lane3', 'lane4', 'car2', 'car3', 'shuttle'].map(upRow).join('');
    $('apups').querySelectorAll('[data-apup]').forEach(b => b.onclick = () => toast(upgrade(b.dataset.apup)));
    lastCash = S.cash;
  }
  const today = () => stats.fares + stats.shops + stats.touristExtra;
  let lastCash = null, uiT = 0, panelT = 0, boardT = 0;
  function updatePanel() {
    if (!$('apsum')) return;
    $('apday').textContent = `Day ${S.day}`;
    $('apstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Airport rating ${A.stars.toFixed(1)} &middot; flights on time and nobody missing them raise it`;
    $('apsum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${stats.flights} flights &middot; ${stats.flyers} passengers &middot; ${money(today())} today${weather > 0 ? ' &middot; <span style="color:var(--coral)">weather delay</span>' : ''}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 1.5; renderPanel(); }
  }

  // ---------- nightly ----------
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    const pax = Math.max(20, s.flyers);
    const target = 3.0 + 0.12 * GATES.filter(gateOpen).length ** 0.7 + 0.12 * Object.keys(SHOPS).filter(shopOpen).length + (A.staff.manager ? 0.2 : 0) + (A.up.tower ? 0.1 : 0)
      - Math.min(1, s.missed / pax * 4) - Math.min(0.5, s.late * 0.1) - Math.min(0.4, s.lost * 0.05) - (s.weather ? 0.1 : 0);
    if (s.flyers) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    stats = freshStats();
    const rev = s.fares + s.shops + s.touristExtra;
    return { rev, cost: 0, stars: A.stars, starsWas,
      flag: s.missed > pax * 0.08 ? 'Passengers missed flights: more check-in agents, security officers or lanes' : s.lost > 3 ? 'Bags got lost: hire baggage handlers' : s.late > 2 ? 'Flights left late: more gate agents and ground crew' : '',
      lines: [
        `${s.flights} flights &middot; ${s.flyers} passengers flew out &middot; tickets ${money(s.fares)}`,
        s.shops && `Airside shops ${money(s.shops)}${s.lounge ? ` (lounge ${money(s.lounge)})` : ''}`,
        s.tourists && `${s.tourists} tourists arrived and paid ${money(s.touristExtra)} extra at your venues${s.toHotel ? `; ${s.toHotel} stayed at the Hotel` : ''}`,
        (s.missed || s.lost) && `<span class="neg">${[s.missed && `${s.missed} missed their flight`, s.lost && `${s.lost} lost bags`].filter(Boolean).join(' &middot; ')}</span>`,
      ] };
  }
  const jobs = () => AP_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const wages = () => AP_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);

  // ---------- update ----------
  let active = false, bgT = 0, bgCash = 0;
  const tmp = new THREE.Object3D();
  function update(dt) {
    const c0 = S.cash;
    if (crewReady() && daytime()) { weatherTick(dt); for (const f of Object.values(flights)) flightTick(f, dt); }
    for (const a of flyers) agentTick(a, dt);
    for (const a of arrivals) agentTick(a, dt);
    for (const list of [flyers, arrivals]) for (let i = list.length - 1; i >= 0; i--) if (list[i].gone) { const a = list[i]; scene.remove(a.mesh); let j = ckQ.indexOf(a); if (j >= 0) ckQ.splice(j, 1); j = secQ.indexOf(a); if (j >= 0) secQ.splice(j, 1); for (const d of desks) if (d.a === a) d.a = null; for (const l of lanes) if (l.a === a) l.a = null; list.splice(i, 1); }
    // bags on the carousels go round until their owner picks them up
    for (let c = 0; c < 3; c++) for (const b of carBags[c]) { b.u = (b.u + dt * 0.09) % 1; b.laps -= dt * 0.09; }
    for (let i = belt.length - 1; i >= 0; i--) { belt[i].t += dt; if (belt[i].t > 4) belt.splice(i, 1); }
    bgCash += S.cash - c0; bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'Airport'); bgCash = 0; }
    gk.sync();
    if (!active) return;
    // bags: on the carousels and on the check-in belt
    let n = 0;
    for (let c = 0; c < 3; c++) for (const b of carBags[c]) { if (n >= BAG_MAX) break; const [x, z] = carPt(c, b.u); tmp.position.set(x, 0.95, z); tmp.rotation.set(0, b.u * 6.28, 0); tmp.updateMatrix(); bagInst.setMatrixAt(n++, tmp.matrix); }
    for (const b of belt) { if (n >= BAG_MAX) break; tmp.position.set(b.x - b.t * 1.5, 0.9, DESK_Z - 1.6); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); bagInst.setMatrixAt(n++, tmp.matrix); }
    // trays on the X-ray belts
    for (let l = 0; l < lanes.length; l++) if (lanes[l].a && n < BAG_MAX) { lanes[l].tray = (lanes[l].tray || 0) + 1 / 60; tmp.position.set(SECX + LANE_X0 + 0.5 + Math.min(1, lanes[l].tray / 2) * (LANE_X1 - LANE_X0 - 1), 0.95, LANE_Z[l] - 0.7); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); bagInst.setMatrixAt(n++, tmp.matrix); }
    bagInst.count = n; bagInst.instanceMatrix.needsUpdate = true;
    // the plane on the overview: land, taxi, take off
    ovT = (ovT + 1 / 60) % 24;
    const u = ovT / 24; ovFly.position.set(OVX - 50 + u * 100, u < 0.3 ? 6 * (1 - u / 0.3) : u > 0.7 ? 6 * (u - 0.7) / 0.3 : 0, -16); ovFly.rotation.y = Math.PI / 2;
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= 1 / 60; p.o.position.y += 0.015; if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); } }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    for (let i = 0; i < 3; i++) { carLabels[i].element.innerHTML = i < nCar() ? (carBusy[i] ? `<b>Carousel ${i + 1}</b><i>${carBusy[i]} waiting</i>` : '') : ''; }
    boardT -= 1 / 60;
    if (boardT <= 0) { boardT = 0.5; for (const t of Object.keys(TERMS)) { const h = boardHTML(t); if (boards[t].element.dataset.h !== h) { boards[t].element.innerHTML = h; boards[t].element.dataset.h = h; } } }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  function closeOut() {
    for (const a of [...flyers, ...arrivals]) scene.remove(a.mesh);
    flyers.length = 0; arrivals.length = 0; ckQ.length = 0; secQ.length = 0;
    for (const d of desks) d.a = null; for (const l of lanes) l.a = null;
    for (let c = 0; c < 3; c++) { carBags[c].length = 0; carBusy[c] = 0; }
    for (const g of GATES) if (flights[g.id]) { flights[g.id] = newFlight(g, true); placePlane(g, 1); }
  }
  buildOverview(); syncFlights(); syncStaff();
  for (const g of GATES) placePlane(g, 1);
  function enter() { active = true; renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    if (Object.keys(A.shops).some(id => termOpen(SHOPS[id].term) && !shopOpen(id))) return { text: 'An airside shop needs shop staff', bad: true };
    if (secQ.length > 40) return { text: 'Long security line: open another lane', bad: true };
    if (ckQ.length > 25) return { text: 'Long check-in line: hire another check-in agent', bad: false };
    return null;
  }
  const busy = () => flyers.length + arrivals.length;
  return { buys: () => [...Object.keys(UPS).map(id => !!A.up[id]), ...Object.keys(TERMS).map(t => !!termOpen(t)), ...GATES.map(g => !!A.gates[g.id]), ...Object.keys(SHOPS).map(id => !!A.shops[id])], title: 'Airport', peek: () => stats, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, closeOut, busy, crewReady,
    _t: { A, flights, flyers, arrivals, ckQ, secQ, stats: () => stats, buyTerm, buyGate, buyShop, upgrade, setView, view: () => view },
    zoom: 2.2, get fit() { return VIEWS[view].fit; }, get center() { return VIEWS[view].center; }, get pan() { const c = VIEWS[view]; return { x: [c.panX[0], c.panX[1] + 12], z: [c.center.z - 5, c.center.z + 5] }; }, cam: CAM_DIR.clone().multiplyScalar(300), limits: { minZoom: 0.4, maxZoom: 5 } };
}
