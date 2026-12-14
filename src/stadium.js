import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';
import { branchKiosk } from './kiosk.js';
import { dealRows, buyDeal, has, WH_DEAL } from './deals.js';

// The Stadium: events, not a daily trade. The home team, the City Stars, plays at home every other day and climbs from a
// local team to the minor and major leagues by winning; on other days you book concerts, the circus, monster trucks or a
// festival on the days in between. Fans are dots: they queue at the gates, buy food on the
// concourse, fill the seats, and stream out when it ends.
export const LEAGUES = [
  { name: 'Local team', ticket: 15, draw: 90, needs: null },
  { name: 'Minor league', ticket: 30, draw: 170, needs: 'upper' },
  { name: 'Major league', ticket: 60, draw: 260, needs: 'club' },
];
export const EVENTS = {
  band:     { name: 'Concert: local band', icon: '🎤', fee: 2000, ticket: 45, draw: 110, food: 0.5 },
  rising:   { name: 'Concert: rising star', icon: '🎤', fee: 5000, ticket: 60, draw: 180, food: 0.5 },
  pop:      { name: 'Concert: pop sensation', icon: '🎤', fee: 9000, ticket: 70, draw: 250, food: 0.5 },
  superstar:{ name: 'Concert: superstar', icon: '🌟', fee: 13000, ticket: 80, draw: 320, food: 0.55 },
  circus:   { name: 'Circus', icon: '🎪', fee: 3000, ticket: 30, draw: 200, food: 0.85 },
  trucks:   { name: 'Monster trucks', icon: '🚚', fee: 4000, ticket: 35, draw: 220, food: 0.6, field: -40 },
  festival: { name: 'Festival', icon: '🎡', fee: 6000, ticket: 40, draw: 260, food: 1.0, twice: true },
  // the Animal Farm's trained horses (needs its riding ring and a Horse trainer): no fee, and the farm is paid for the show
  horses:   { name: 'Horse show', icon: '🐎', fee: 0, ticket: 38, draw: 230, food: 0.7, farm: true },
};
const GAME = { name: 'Home game', icon: '⚽', fee: 0, food: 0.6 };
export const ST_STAFF = [
  { id: 'taker', name: 'Ticket taker', role: 'Scans fans in at a gate (Gate A, then B and C). Opening crew', cost: [2200, 3800, 5200], wage: 30, kind: 'job' },
  { id: 'vendor', name: 'Concession worker', role: 'Runs a food stand on the concourse. Opening crew', cost: [2200, 3800, 5200, 6800], wage: 30, kind: 'job' },
  { id: 'janitor', name: 'Janitor', role: 'Cleans the stands after the crowds. Opening crew', cost: [1800, 3300], wage: 25, kind: 'job' },
  { id: 'usher', name: 'Usher', role: 'Gets fans through the gates and to their seats 15% faster', cost: [3000, 4500, 6000], wage: 30, kind: 'job' },
  { id: 'security', name: 'Security', role: 'Keeps the peace: each one covers 120 fans', cost: [3800, 5200, 6800], wage: 40, kind: 'job' },
  { id: 'coach', name: 'Head coach', role: 'The City Stars win 10% more often', cost: [22000], wage: 150, kind: 'team', win: 0.10 },
  { id: 'ocoord', name: 'Offensive coordinator', role: 'The City Stars win 6% more often', cost: [12000], wage: 90, kind: 'team', win: 0.06 },
  { id: 'dcoord', name: 'Defensive coordinator', role: 'The City Stars win 6% more often', cost: [12000], wage: 90, kind: 'team', win: 0.06 },
  { id: 'analyst', name: 'Sports analyst', role: 'Studies the other team: 4% more wins each', cost: [7500, 10000], wage: 60, kind: 'team', win: 0.04 },
  { id: 'scout', name: 'Scout', role: 'Brings in better players: 5% more wins', cost: [9000], wage: 70, kind: 'team', win: 0.05 },
  { id: 'grounds', name: 'Groundskeeper', role: 'Keeps the field in shape (4% more wins) and fixes it fast after monster trucks', cost: [6000], wage: 50, kind: 'team', win: 0.04 },
  { id: 'manager', name: 'Event manager', role: 'Books events on their own whenever a day is free and you can afford it', cost: [12000], wage: 120, kind: 'boss' },
];
const GATE = ['taker', 'vendor', 'janitor'];
const UPS = {
  upper: { name: 'Upper deck', cost: 90000, sub: '150 more seats. The Minor league needs it' },
  club: { name: 'Club seats', cost: 120000, sub: '30 seats at double the ticket price. The Major league needs them', needs: 'upper' },
  suites: { name: 'Luxury suites', cost: 180000, sub: '10 suites, $300 each per event' },
  jumbo: { name: 'Jumbotron', cost: 38000, sub: '$600 of ads every event, and happier fans' },
  lights: { name: 'Stadium lights', cost: 60000, sub: 'Night events: 15% bigger crowds' },
  store: { name: 'Team store', cost: 45000, sub: 'Fans buy jerseys ($25, more as the team climbs)' },
};
const SEATS = { lower: 120, upper: 150, club: 30 }, SUITE = 300, ADS = 600;
const SNACK_PACK = 100, SNACK_COST = 250, SNACK_PRICE = 8;
const WEEK = 7, GAME_EVERY = 2;
const OPEN = 0.25, START = 0.5, END = 0.85, LAST_IN = 0.47; // the event day, as fractions of the city day
const GATE_RATE = 3, SERVE_RATE = 1.3, FOOD_WAIT = 10, GATE_WAIT = 25;
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const CAM = new THREE.Vector3(1, 1.7, 1).normalize().multiplyScalar(300);

// ---------- geometry of the bowl: rounded rectangles around the field ----------
const RING = { field: [26, 16, 3], loIn: [30, 20, 4], loOut: [42, 32, 10], upIn: [46, 36, 12], upOut: [56, 46, 16], conIn: [56, 46, 16], conOut: [64, 54, 20] };
function rrShape(w, h, r, hole = false) {
  const s = hole ? new THREE.Path() : new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const inRR = (x, z, w, h, r) => { const dx = Math.max(0, Math.abs(x) - (w / 2 - r)), dz = Math.max(0, Math.abs(z) - (h / 2 - r)); return dx * dx + dz * dz <= r * r; };
// the point where a ray from the centre at angle a leaves the rounded rectangle
function rayRR(a, w, h, r) { let lo = 0, hi = 200; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (inRR(Math.cos(a) * m, Math.sin(a) * m, w, h, r)) lo = m; else hi = m; } return lo; }
const lerp3 = (A, B, t) => A.map((v, i) => v + (B[i] - v) * t);
function ringPoint(a, inner, outer, t) { const d = lerp3(inner, outer, t); const m = rayRR(a, ...d); return [Math.cos(a) * m, Math.sin(a) * m]; }

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createStadium(game) {
  const S = game.state;
  S.stadium = { staff: {}, up: {}, sched: {}, snacks: 120, field: 100, litter: 0, autoSnack: true, ...(S.stadium || {}) };
  const A = S.stadium;
  A.deals ??= {};
  const ST_DEALS = [WH_DEAL(25000, 'Snacks')];
  const whDeal = () => has(game, A.deals, ST_DEALS[0]);
  A.stars ??= 2.5;
  A.team ??= { league: 0, results: [], wins: 0, losses: 0 };
  A.g0 ??= S.day + 1; // the first home game is tomorrow
  for (const s of ST_STAFF) A.staff[s.id] ??= 0;
  const crewReady = () => GATE.every(id => A.staff[id] > 0);
  const crewLeft = () => ST_STAFF.filter(s => GATE.includes(s.id) && !A.staff[s.id]).map(s => s.name.toLowerCase());
  const T = A.team, L = () => LEAGUES[T.league];
  const frac = () => game.dayInfo?.()?.frac ?? 0;
  const capacity = () => SEATS.lower + (A.up.upper ? SEATS.upper : 0) + (A.up.club ? SEATS.club : 0);
  const isGame = d => d >= A.g0 && (d - A.g0) % GAME_EVERY === 0;
  const eventOn = d => isGame(d) ? 'game' : A.sched[d] || null;
  const evDef = id => id === 'game' ? { ...GAME, ticket: L().ticket, name: `Home game · ${L().name}` } : EVENTS[id];
  const last10 = () => T.results.slice(-10);
  const winsIn = arr => arr.filter(x => x === 'W').length;
  function winChance() {
    let p = 0.35 - 0.08 * T.league;
    for (const s of ST_STAFF) if (s.win) p += s.win * A.staff[s.id];
    p += (A.field - 70) / 300;
    if (S.cfootball?.open) p += 0.05; // the college football stadium shares its training facilities
    return Math.max(0.05, Math.min(0.9, p));
  }
  // any free day in the next week can be booked: home games take every other day
  const canBook = d => d >= S.day && d < S.day + WEEK && !eventOn(d) && !(d === S.day && (phase !== 'idle' || frac() >= LAST_IN - 0.12));
  function demand(id) {
    const lights = (A.up.lights ? 1.15 : 1) * (game.transit?.()?.boost?.('stadium') ?? 1); // a transit station brings more fans
    if (id === 'game') { const r = T.results.slice(-5), form = r.length ? winsIn(r) / r.length : 0.5; return Math.round(L().draw * (0.75 + 0.5 * form) * lights); }
    return Math.round(EVENTS[id].draw * lights * (['band', 'rising', 'pop', 'superstar'].includes(id) && game.university?.()?.perk?.('arts') ? 1.1 : 1) * (0.9 + 0.2 * (A.stars - 2.5) / 2.5));
  }

  // ---------- scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fcf86);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7aa35f, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(30, 50, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group(); scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT); m.position.set(x, y, z); m.userData.act = act; world.add(m); hits.push(m); return m; };
  const lams = new Map(), lam = c => lams.get(c) || lams.set(c, new THREE.MeshLambertMaterial({ color: c, flatShading: true })).get(c);
  const AISLE_MAT = new THREE.MeshLambertMaterial({ color: 0xffffff });
  // a ring between two rounded rectangles, as a solid block from y0 to y1
  function ringMesh(inner, outer, y0, y1, color, parent = world) {
    const sh = rrShape(...outer); sh.holes.push(rrShape(...inner, true));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
    const m = new THREE.Mesh(geo, lam(color)); m.castShadow = true; m.receiveShadow = true; parent.add(m);
    return m;
  }
  // tiers rising from inner to outer
  function bowl(inner, outer, y0, y1, n, colors, parent = world) {
    for (let i = 0; i < n; i++) ringMesh(lerp3(inner, outer, i / n), lerp3(inner, outer, (i + 1) / n), 0, y0 + (y1 - y0) * (i + 1) / n, colors[i % colors.length], parent);
  }
  // aisles: thin white strips from the inner edge to the outer edge
  function aisles(inner, outer, y0, y1, n, off, parent = world) {
    for (let i = 0; i < n; i++) {
      const a = off + i * Math.PI * 2 / n, [x0, z0] = ringPoint(a, inner, outer, 0), [x1, z1] = ringPoint(a, inner, outer, 1);
      const len = Math.hypot(x1 - x0, z1 - z0), m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.35), AISLE_MAT);
      // a white stripe laid over the tiers, rising with them
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.05, (z0 + z1) / 2); m.rotation.order = 'YZX'; m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.rotation.z = Math.atan2(y1 - y0, len);
      parent.add(m);
    }
  }
  (function buildBowl() {
    // ground, plaza and street
    k.S.box(world, 110, 0.3, 96, 0x9fcf86, 0, -0.6, 4, { edges: false }).castShadow = false;
    k.S.box(world, 110, 0.32, 8, 0x4b5563, 0, -0.32, 43, { edges: false }).castShadow = false;
    for (let x = -52; x < 54; x += 6) k.S.box(world, 3, 0.02, 0.3, 0xfde68a, x, 0.01, 43, { edges: false }).castShadow = false;
    k.S.box(world, 20, 0.04, 12, 0xe7dcc6, 0, 0, 33, { edges: false }).castShadow = false;            // front plaza
    for (const s of [-1, 1]) k.S.box(world, 10, 0.04, 14, 0xe7dcc6, s * 37, 0, 0, { edges: false }).castShadow = false;
    // fan parking on the left
    k.S.box(world, 12, 0.05, 56, 0x4b5563, -49, 0, 2, { edges: false }).castShadow = false;
    for (let z = -24; z < 28; z += 3.4) for (const x of [-52, -46]) if (Math.sin(z * 7 + x) > -0.3) k.S.box(world, 2.2, 1.0, 1.4, [0xef4444, 0x3b82f6, 0xf8fafc, 0xfacc15, 0x10b981][Math.abs(Math.round(z * 3 + x)) % 5], x, 0, z);
    for (const [x, z, s] of [[44, -36, 1.3], [48, 30, 1.1], [-40, -38, 1.2], [40, 36, 1], [-30, 38, 0.9], [50, -10, 1.1]]) k.S.tree(world, x, z, s);
    // concourse ring and outer wall
    ringMesh(RING.conIn, RING.conOut, -0.02, 0.06, 0xe7dcc6);
    ringMesh(RING.conOut, [65, 55, 20.5], 0, 1.4, 0x94a3b8);
    // the field
    const f = RING.field;
    ringMesh([0.01, 0.01, 0.004], RING.loIn, -0.02, 0.05, 0x166534);
    for (let i = 0; i < 10; i++) k.S.box(world, f[0] / 10, 0.02, f[1], i % 2 ? 0x16a34a : 0x15803d, -f[0] / 2 + f[0] / 20 + i * f[0] / 10, 0.05, 0, { edges: false }).castShadow = false;
    const line = (w, d, x, z) => k.S.box(world, w, 0.03, d, 0xffffff, x, 0.07, z, { edges: false }).castShadow = false;
    line(f[0], 0.15, 0, -f[1] / 2); line(f[0], 0.15, 0, f[1] / 2); line(0.15, f[1], -f[0] / 2, 0); line(0.15, f[1], f[0] / 2, 0); line(0.15, f[1], 0, 0);
    for (const s of [-1, 1]) { line(0.15, 7, s * (f[0] / 2 - 3.5), 0); line(3.5, 0.15, s * (f[0] / 2 - 1.75), -3.5); line(3.5, 0.15, s * (f[0] / 2 - 1.75), 3.5);
      k.S.box(world, 0.2, 1.4, 3, 0xffffff, s * (f[0] / 2 + 0.3), 0, 0); }
    // benches on the near sideline
    for (const s of [-1, 1]) k.S.box(world, 5, 0.6, 0.8, s < 0 ? 0xf97316 : 0x64748b, s * 5, 0, f[1] / 2 + 1.3);
    // the lower bowl, orange, with the gold club section on the near sideline behind it
    bowl(RING.loIn, RING.loOut, 0.4, 3.2, 4, [0xf97316, 0xea580c]);
    aisles(RING.loIn, RING.loOut, 0.4, 3.2, 16, Math.PI / 16);
    // light towers
    for (const [x, z] of [[-30, -25], [30, -25], [-30, 25], [30, 25]]) { k.S.cyl(world, 0.35, 0.5, 12, 0x6b7280, x, 0, z, 8); k.S.box(world, 3.2, 1.4, 0.6, 0x374151, x, 12, z); k.S.box(world, 2.9, 1.1, 0.1, 0xfef9c3, x, 12.15, z + (z > 0 ? -0.36 : 0.36), { edges: false, emissive: 0xfde68a }); }
    k.sign(world, '★ CITY STARS STADIUM ★', 14, 1.4, 0, 1.6, 27.7, { bg: '#f97316', fg: '#ffffff' });
  })();
  // the upper deck, the club seats and the suites appear with their upgrades
  const upperG = new THREE.Group(), clubG = new THREE.Group(), suitesG = new THREE.Group(), jumboG = new THREE.Group(), storeG = new THREE.Group();
  world.add(upperG, clubG, suitesG, jumboG, storeG);
  bowl(RING.upIn, RING.upOut, 4.2, 7.4, 3, [0x3b82f6, 0x2563eb], upperG);
  aisles(RING.upIn, RING.upOut, 4.2, 7.4, 22, 0.03, upperG);
  ringMesh(RING.loOut, RING.upIn, 0, 3.4, 0xcbd5e1, upperG); // the wall between the decks
  // club seats: a gold block on the near sideline between the decks
  for (let i = 0; i < 3; i++) k.S.box(clubG, 18, 3.6 + i * 0.3, 1.2, i % 2 ? 0xf59e0b : 0xd97706, 0, 0, 16.6 + i * 1.2);
  k.sign(clubG, 'CLUB', 3, 0.6, 0, 4.6, 19.0, { bg: '#b45309', fg: '#ffffff' });
  // ten luxury suites along the far sideline
  for (let i = 0; i < 10; i++) { k.S.box(suitesG, 2.2, 1.6, 1.8, 0x7c3aed, -10 + i * 2.25, 3.4, -17.2); k.S.box(suitesG, 1.9, 0.6, 0.08, 0xc4b5fd, -10 + i * 2.25, 4.0, -16.28, { edges: false }); }
  // the jumbotron at the far end, on posts above the upper deck
  for (const x of [-5, 5]) k.S.cyl(jumboG, 0.4, 0.4, 9, 0x374151, x, 0, -25, 8);
  k.S.box(jumboG, 13, 5.2, 0.8, 0x0f172a, 0, 8.4, -25);
  const boardCanvas = document.createElement('canvas'); boardCanvas.width = 512; boardCanvas.height = 200;
  const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 4.6), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(0, 11, -24.58); scene.add(board);
  let boardKey = '';
  function paintBoard(top, a, b, sub) {
    const key = [top, a, b, sub].join('|'); if (key === boardKey) return; boardKey = key;
    const g = boardCanvas.getContext('2d');
    g.fillStyle = '#0f172a'; g.fillRect(0, 0, 512, 200); g.strokeStyle = '#facc15'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 192);
    g.textAlign = 'center'; g.font = '800 30px Fredoka, sans-serif';
    if (a != null) {
      g.fillStyle = '#fb923c'; g.fillText('CITY STARS', 140, 52); g.fillStyle = '#e2e8f0'; g.fillText('VISITORS', 380, 52);
      g.font = '900 72px Fredoka, sans-serif'; g.fillStyle = '#fef08a'; g.fillText(String(a), 140, 132); g.fillText(String(b), 380, 132);
      g.font = '700 26px Fredoka, sans-serif'; g.fillStyle = '#4ade80'; g.fillText(sub || '', 256, 180);
    } else { g.fillStyle = '#fb923c'; g.fillText(top, 256, 84); g.font = '700 26px Fredoka, sans-serif'; g.fillStyle = '#e2e8f0'; g.fillText(sub || '', 256, 140); }
    boardTex.needsUpdate = true;
  }
  // the team store by Gate A
  k.S.box(storeG, 5, 2.6, 3, 0x7c3aed, 9, 0, 29.6); k.sign(storeG, 'TEAM STORE', 4, 0.6, 9, 2.0, 31.15, { bg: '#4c1d95', fg: '#ffffff' });
  function drawUps() { upperG.visible = !!A.up.upper; clubG.visible = !!A.up.club; suitesG.visible = !!A.up.suites; jumboG.visible = board.visible = !!A.up.jumbo; storeG.visible = !!A.up.store; }

  // gates: A at the front, B on the left, C on the right
  const GATES = [
    { name: 'GATE A', out: new THREE.Vector3(0, 0, 31), in: new THREE.Vector3(0, 0, 25.5), spawn: () => new THREE.Vector3((Math.random() - 0.5) * 30, 0, 40), rot: 0 },
    { name: 'GATE B', out: new THREE.Vector3(-35, 0, 0), in: new THREE.Vector3(-30.5, 0, 0), spawn: () => new THREE.Vector3(-44, 0, (Math.random() - 0.5) * 30), rot: Math.PI / 2 },
    { name: 'GATE C', out: new THREE.Vector3(35, 0, 0), in: new THREE.Vector3(30.5, 0, 0), spawn: () => new THREE.Vector3(48, 0, (Math.random() - 0.5) * 20), rot: -Math.PI / 2 },
  ];
  GATES.forEach((g, i) => {
    const G = new THREE.Group(); G.position.copy(g.out).lerp(g.in, 0.45); G.rotation.y = g.rot; world.add(G);
    for (const s of [-1, 1]) k.S.box(G, 0.6, 3.2, 0.6, 0x1e3a8a, s * 3, 0, 0);
    k.sign(G, g.name, 6.6, 0.9, 0, 3.2, 0, { bg: '#1e3a8a', fg: '#facc15' });
    for (let t = -2; t <= 2; t++) k.S.box(G, 0.3, 0.9, 0.8, 0xcbd5e1, t * 1.1, 0, 0.6);
    g.root = G; g.q = []; g.acc = 0;
    addHit(7, 4, 4, G.position.x, 2, G.position.z, { type: 'gate', i, x: G.position.x, z: G.position.z });
  });
  // concourse stands, shown as concession workers are hired
  const CON_MID = lerp3(RING.conIn, RING.conOut, 0.5);
  const STANDS = [['HOT DOGS', 0xef4444, 0.9], ['DRINKS', 0x0ea5e9, 2.3], ['NACHOS', 0x16a34a, 3.9], ['BURGERS', 0xb45309, 5.4]].map(([name, c, a]) => {
    const [x, z] = ringPoint(a, RING.conIn, RING.conOut, 0.72), G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = -a + Math.PI / 2; world.add(G);
    k.S.box(G, 4, 2.2, 2, c, 0, 0, 0); k.S.box(G, 4.3, 0.3, 2.4, 0xfffdf7, 0, 2.2, 0, { edges: false }); k.sign(G, name, 3.4, 0.6, 0, 2.6, 1.0, { bg: '#1f2937', fg: '#ffffff' });
    const [sx, sz] = ringPoint(a, RING.conIn, RING.conOut, 0.42);
    return { G, a, at: new THREE.Vector3(sx, 0, sz) };
  });
  const gk = branchKiosk(game, 'stadium', { x: -9, z: 29.6, scale: 1.3 }); world.add(gk.g);
  addHit(24, 6, 22, 0, 2, 0, { type: 'field', x: 0, z: 0 });
  addHit(14, 10, 3, 0, 8, -25, { type: 'board', x: 0, z: -22 });

  // ---------- what's on the field ----------
  const props = {};
  props.game = new THREE.Group();
  props.concert = new THREE.Group(); k.S.box(props.concert, 12, 1.2, 6, 0x111827, -6, 0, 0); k.S.box(props.concert, 12, 0.2, 6, 0x7c3aed, -6, 6, 0); for (const z of [-2.8, 2.8]) k.S.cyl(props.concert, 0.2, 0.2, 6, 0x374151, -11.6, 0, z, 6); for (const z of [-2.2, 2.2]) k.S.box(props.concert, 1.2, 2.4, 1.2, 0x1f2937, -1, 1.2, z);
  props.circus = new THREE.Group(); { const c = k.cyl(props.circus, 6, 6, 3, 0xef4444, 0, 0, 0, 16); for (let i = 0; i < 8; i++) { const st = k.box(props.circus, 0.6, 3.02, 0.2, 0xfffdf7, Math.cos(i / 8 * Math.PI * 2) * 6, 0, Math.sin(i / 8 * Math.PI * 2) * 6, { edges: false }); st.rotation.y = -i / 8 * Math.PI * 2; } k.cone(props.circus, 6.8, 4, 0xfacc15, 0, 3, 0, 16); k.cyl(props.circus, 0.08, 0.08, 1.6, 0x374151, 0, 7, 0, 4); void c; }
  props.trucks = new THREE.Group(); for (const s of [-1, 1]) { const r = k.box(props.trucks, 4, 1.2, 4, 0x78350f, s * 6, 0, 0); r.rotation.z = s * 0.25; }
  const monster = [0, 1].map(i => { const g = new THREE.Group(); k.S.box(g, 2.6, 1.0, 1.6, i ? 0x22c55e : 0xf97316, 0, 1.2, 0); for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) { const w = k.cyl(g, 0.7, 0.7, 0.5, 0x111827, x, 0.7, z, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.7; } props.trucks.add(g); return g; });
  props.festival = new THREE.Group(); for (let i = 0; i < 6; i++) { const x = -9 + (i % 3) * 9, z = i < 3 ? -4 : 4; k.S.box(props.festival, 4, 2, 3, [0xf43f5e, 0x22c55e, 0x3b82f6, 0xf59e0b, 0xa855f7, 0x14b8a6][i], x, 0, z); k.S.cone(props.festival, 2.8, 1.4, 0xfffdf7, x, 2, z, 4); }
  { const w = k.cyl(props.festival, 0.2, 0.2, 7, 0x6b7280, 0, 0, 0, 6); void w; }
  props.horses = new THREE.Group(); for (let i = 0; i < 6; i++) { const j = new THREE.Group(), x = -12 + i * 4.8, z = i % 2 ? -3 : 3; for (const dx of [-1, 1]) k.S.box(j, 0.2, 1.4, 0.2, 0xfffdf7, dx, 0, 0); for (const y of [0.6, 1.1]) k.S.box(j, 2.2, 0.14, 0.14, i % 2 ? 0x2563eb : 0xef4444, 0, y, 0, { edges: false }); j.position.set(x, 0, z); props.horses.add(j); }
  for (const g of Object.values(props)) { g.visible = false; world.add(g); }
  // players: 7 a side, City Stars in orange, visitors in white
  const players = [];
  for (let i = 0; i < 14; i++) { const m = k.ball(props.game, 0.55, i < 7 ? 0xf97316 : 0xf8fafc, 0, 0.6, 0); players.push({ m, home: i < 7, x: 0, z: 0, tx: 0, tz: 0 }); }
  const ball = k.ball(props.game, 0.3, 0xffffff, 0, 0.35, 0);

  // ---------- fans and staff as dots ----------
  const MAXF = 420;
  const dotGeo = new THREE.SphereGeometry(0.34, 6, 4);
  const fanDots = new THREE.InstancedMesh(dotGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAXF); fanDots.count = 0; fanDots.frustumCulled = false; scene.add(fanDots);
  const staffDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), 40); staffDots.count = 0; staffDots.frustumCulled = false; scene.add(staffDots);
  const staffRings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.62, 0.14, 4, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x111827 }), 40); staffRings.count = 0; staffRings.frustumCulled = false; scene.add(staffRings);
  const FAN_COLS = [0xf97316, 0x1e3a8a, 0xffffff, 0xfbbf24, 0xef4444];
  const _m = new THREE.Matrix4(), _c = new THREE.Color(), _p = new THREE.Vector3();
  // seats: a position for every seat, lower bowl first, then the club, then the upper deck
  const seats = [];
  (function seatMap() {
    const rows = (inner, outer, y0, y1, nRows, per, kind) => { for (let r = 0; r < nRows; r++) for (let i = 0; i < per; i++) { const a = (i + 0.5 + (r % 2) * 0.5) / per * Math.PI * 2, t = (r + 0.5) / nRows; const [x, z] = ringPoint(a, inner, outer, t); seats.push({ x, z, y: y0 + (y1 - y0) * (r + 1) / nRows + 0.32, a, kind }); } };
    rows(RING.loIn, RING.loOut, 0.4, 3.2, 4, 30, 'lower');
    for (let i = 0; i < SEATS.club; i++) seats.push({ x: -8.5 + (i % 15) * 1.2, z: 16.6 + Math.floor(i / 15) * 1.2, y: 3.6 + Math.floor(i / 15) * 0.3 + 0.35, a: Math.PI / 2, kind: 'club' });
    rows(RING.upIn, RING.upOut, 4.2, 7.4, 3, 50, 'upper');
  })();
  const seatFree = seats.map(() => true);
  function takeSeat(club) {
    const ok = s => s.kind === 'lower' || (s.kind === 'club' && A.up.club) || (s.kind === 'upper' && A.up.upper);
    const order = club ? seats.map((s, i) => i).filter(i => seats[i].kind === 'club') : seats.map((s, i) => i).filter(i => seats[i].kind !== 'club');
    const free = order.filter(i => seatFree[i] && ok(seats[i]));
    if (!free.length) return -1;
    const i = free[(Math.random() * free.length) | 0]; seatFree[i] = false; return i;
  }
  // the concourse loop: fans walk round it from their gate to the stairs nearest their seat
  const CON = CON_MID, conAt = a => ringPoint(a, RING.conIn, RING.conOut, 0.5);
  const angOf = v => Math.atan2(v.z, v.x);
  let fans = [], phase = 'idle', today = null, ev = null;
  const freshStats = () => ({ events: 0, fans: 0, tickets: 0, club: 0, suites: 0, food: 0, store: 0, ads: 0, fees: 0, snacks: 0, lostFood: 0, gaveUp: 0, late: 0, incidents: 0, result: '', name: '' });
  let stats = freshStats();
  function newFan(gi) {
    const g = GATES[gi], p = g.spawn();
    return { gi, x: p.x, z: p.z, y: 0, st: 'walkIn', path: [g.out.clone()], seat: -1, col: FAN_COLS[(Math.random() * FAN_COLS.length) | 0], wait: 0, food: Math.random() < (ev?.food ?? 0.6) * (ev?.twice ? 1.6 : 1), speed: 6 + Math.random() * 2, done: false };
  }
  const openGates = () => Math.max(1, Math.min(3, A.staff.taker));
  const usherMul = () => 1 + 0.15 * A.staff.usher;
  function moveTo(f, dt) {
    if (!f.path.length) return true;
    const t = f.path[0], dx = t.x - f.x, dz = t.z - f.z, d = Math.hypot(dx, dz), s = f.speed * dt * usherMul();
    if (d <= s) { f.x = t.x; f.z = t.z; if (t.y != null) f.y = t.y; f.path.shift(); } else { f.x += dx / d * s; f.z += dz / d * s; }
    return !f.path.length;
  }
  // a path round the concourse from angle a0 to a1, the short way
  function conPath(a0, a1) {
    let d = a1 - a0; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    const n = Math.max(1, Math.ceil(Math.abs(d) / 0.35)), out = [];
    for (let i = 1; i <= n; i++) { const [x, z] = conAt(a0 + d * i / n); out.push(new THREE.Vector3(x, 0, z)); }
    return out;
  }
  let foodQ = [], serveAcc = 0;
  function fanTick(f, dt) {
    const g = GATES[f.gi];
    if (f.st === 'walkIn') { if (moveTo(f, dt)) { f.st = 'queue'; g.q.push(f); } return; }
    if (f.st === 'queue') { f.wait += dt; if (f.wait > GATE_WAIT && frac() > START) { f.st = 'leave'; stats.gaveUp++; g.q.splice(g.q.indexOf(f), 1); f.path = [g.spawn()]; } return; }
    if (f.st === 'enter') { if (moveTo(f, dt)) { const s = seats[f.seat]; f.path = conPath(angOf(g.in), s.a); f.st = 'concourse'; } return; }
    if (f.st === 'concourse') { if (moveTo(f, dt)) { if (f.food && phase !== 'out') { f.st = 'food'; f.wait = 0; foodQ.push(f); } else toSeat(f); } return; }
    if (f.st === 'food') { f.wait += dt; if (f.wait > FOOD_WAIT) { stats.lostFood++; foodQ.splice(foodQ.indexOf(f), 1); toSeat(f); } return; }
    if (f.st === 'toSeat') { if (moveTo(f, dt)) f.st = 'seat'; return; }
    if (f.st === 'seat') return;
    if (f.st === 'exit') { if (moveTo(f, dt)) { f.st = 'leave'; f.path = [g.out.clone(), g.spawn()]; } return; }
    if (f.st === 'leave') { if (moveTo(f, dt)) f.done = true; }
  }
  function toSeat(f) { const s = seats[f.seat]; f.st = 'toSeat'; f.path = [new THREE.Vector3(s.x, 0, s.z)]; f.path[0].y = s.y; }
  function serveFood(dt) {
    serveAcc += dt * SERVE_RATE * A.staff.vendor;
    while (serveAcc >= 1 && foodQ.length) {
      serveAcc -= 1;
      const f = foodQ.shift();
      if (A.snacks > 0) { A.snacks--; const n = ev?.twice ? 2 : 1; const pay = SNACK_PRICE * n; S.cash += pay; stats.food += pay; if (ev?.twice && A.snacks > 0) A.snacks--; }
      else stats.lostFood++;
      if (A.up.store && Math.random() < 0.15) { const p = 25 + 10 * T.league; S.cash += p; stats.store += p; }
      toSeat(f);
    }
    if (!foodQ.length) serveAcc = Math.min(serveAcc, 1);
  }
  function gateTick(dt) {
    GATES.forEach((g, gi) => {
      if (gi >= openGates()) { if (g.q.length) { const moved = g.q.splice(0); for (const f of moved) { f.gi = 0; f.st = 'walkIn'; f.path = [GATES[0].out.clone()]; } } return; }
      g.acc += dt * GATE_RATE * usherMul();
      while (g.acc >= 1 && g.q.length) {
        g.acc -= 1;
        const f = g.q.shift();
        const club = A.up.club && Math.random() < 0.12;
        let si = takeSeat(club); if (si < 0 && club) si = takeSeat(false);
        if (si < 0) { f.st = 'leave'; f.path = [g.spawn()]; continue; }
        f.seat = si;
        const price = ev.ticket * (seats[si].kind === 'club' ? 2 : 1);
        S.cash += price; stats.tickets += seats[si].kind === 'club' ? 0 : price; stats.club += seats[si].kind === 'club' ? price : 0; stats.fans++;
        if (frac() > START) stats.late++;
        f.st = 'enter'; f.path = [g.in.clone()];
      }
      if (!g.q.length) g.acc = Math.min(g.acc, 1);
    });
  }

  // ---------- the event day ----------
  let spawnLeft = 0, spawnAcc = 0, score = [0, 0], plan = null, playT = 0, fireT = 0;
  function startDay() {
    today = eventOn(S.day);
    if (!today) { phase = 'idle'; return; }
    ev = evDef(today);
    if (!crewReady()) { phase = 'cancelled'; stats.name = ev.name; stats.result = 'Cancelled: no opening crew'; if (today === 'game') record('L', true); return; }
    if (today !== 'game') {
      if (S.cash < ev.fee) { phase = 'cancelled'; stats.name = ev.name; stats.result = `Cancelled: not enough cash for the ${money(ev.fee)} fee`; return; }
      if (ev.farm && !canStage(today)) { phase = 'cancelled'; stats.name = ev.name; stats.result = 'Cancelled: the Animal Farm has no Horse trainer'; return; }
      S.cash -= ev.fee; stats.fees += ev.fee; game.refresh();
      if (ev.farm) game.animalfarm?.()?.horseShow?.();
    }
    phase = 'gates';
    stats.events++; stats.name = ev.name;
    spawnLeft = Math.min(capacity() + 20, demand(today)); spawnAcc = 0;
    if (A.litter > 40) stats.dirty = true;
    if (today === 'game') { const win = Math.random() < winChance(); const a = 1 + ((Math.random() * 3) | 0), b = Math.max(0, a - 1 - ((Math.random() * 2) | 0)); plan = win ? [a, b] : [b, a]; if (plan[0] === plan[1]) plan[win ? 0 : 1]++; score = [0, 0]; }
    for (const p of Object.keys(props)) props[p].visible = p === (today === 'game' ? 'game' : ['band', 'rising', 'pop', 'superstar'].includes(today) ? 'concert' : today);
  }
  function record(r, forfeit = false) {
    T.results.push(r); if (r === 'W') T.wins++; else T.losses++;
    if (T.results.length > 30) T.results.splice(0, T.results.length - 30);
    stats.result = forfeit ? 'Forfeit: the City Stars lost' : r === 'W' ? `City Stars win ${score[0]}-${score[1]}!` : `City Stars lose ${score[0]}-${score[1]}`;
    const l10 = last10();
    if (l10.length >= 10 && winsIn(l10) >= 7 && T.league < 2) {
      const nx = LEAGUES[T.league + 1];
      if (!nx.needs || A.up[nx.needs]) { T.league++; T.results = []; toast(`Promoted! The City Stars move up to the ${nx.name}`); stats.promoted = nx.name; }
      else stats.held = `The City Stars earned promotion, but the ${nx.name} needs the ${UPS[nx.needs].name.toLowerCase()}`;
    } else if (l10.length >= 10 && winsIn(l10) <= 2 && T.league > 0) { T.league--; T.results = []; toast(`Relegated: the City Stars drop to the ${L().name}`); stats.relegated = L().name; }
  }
  function eventTick(dt) {
    const f = frac();
    if (phase === 'idle' || phase === 'cancelled' || phase === 'done') return;
    if (phase === 'gates') {
      if (f >= OPEN && spawnLeft > 0 && f < LAST_IN) {
        const left = Math.max(0.01, LAST_IN - f), perSec = spawnLeft / (left * 150);
        spawnAcc += dt * perSec;
        while (spawnAcc >= 1 && spawnLeft > 0 && fans.length < MAXF) { spawnAcc--; spawnLeft--; const r = Math.random(), g = openGates(); fans.push(newFan(g === 1 ? 0 : g === 2 ? (r < 0.6 ? 0 : 1) : (r < 0.5 ? 0 : r < 0.75 ? 1 : 2))); }
      }
      if (f >= START) {
        phase = 'live'; playT = 0;
        if (A.up.suites) { const n = 10; S.cash += n * SUITE; stats.suites += n * SUITE; }
        if (A.up.jumbo) { S.cash += ADS; stats.ads += ADS; }
        // security: crowds beyond what security covers can turn rowdy
        const cover = A.staff.security * 120, uncovered = Math.max(0, stats.fans - cover);
        if (uncovered > 30 && Math.random() < 0.5 * uncovered / Math.max(1, stats.fans)) { stats.incidents++; toast('A scuffle broke out in the stands: hire more security'); }
      }
    }
    if (phase === 'live') {
      playT += dt;
      if (today === 'game' && plan) {
        const want = Math.min(1, (f - START) / (END - START)), goals = plan[0] + plan[1], due = Math.floor(want * goals + 0.001);
        while (score[0] + score[1] < due) { const left0 = plan[0] - score[0], left1 = plan[1] - score[1]; if (Math.random() * (left0 + left1) < left0) score[0]++; else score[1]++; }
      }
      if (f >= END) {
        phase = 'out';
        if (today === 'game') { score = [...plan]; record(score[0] > score[1] ? 'W' : 'L'); if (score[0] > score[1]) fireT = 4; }
        else stats.result = `${stats.fans} fans came`;
        if (ev.field) A.field = Math.max(0, A.field + ev.field);
        A.litter += stats.fans * (ev.twice ? 0.4 : 0.25);
        for (const fa of fans) {
          if (fa.st === 'queue') { GATES[fa.gi].q.splice(GATES[fa.gi].q.indexOf(fa), 1); fa.st = 'leave'; fa.path = [GATES[fa.gi].spawn()]; }
          else if (fa.st === 'food') { foodQ.splice(foodQ.indexOf(fa), 1); fa.st = 'leave'; fa.path = [GATES[fa.gi].spawn()]; }
          else if (fa.seat >= 0 && fa.st !== 'leave') { fa.delay = Math.random() * 8; }
        }
      }
    }
    if (phase === 'out') {
      for (const fa of fans) if (fa.delay != null && fa.st !== 'exit' && fa.st !== 'leave') {
        fa.delay -= dt; if (fa.delay > 0) continue;
        if (fa.seat >= 0) seatFree[fa.seat] = true;
        const s = fa.seat >= 0 ? seats[fa.seat] : null;
        fa.st = 'exit'; fa.y = 0; fa.path = [...(s ? conPath(s.a, angOf(GATES[fa.gi].in)) : []), GATES[fa.gi].in.clone()];
      }
      if (!fans.length) phase = 'done';
    }
  }
  function closeOut() {
    for (const g of GATES) g.q.length = 0;
    fans = []; foodQ = []; seatFree.fill(true);
    if (phase === 'gates' || phase === 'live') { if (today === 'game' && plan) { score = [...plan]; record(score[0] > score[1] ? 'W' : 'L'); } }
    if (phase !== 'idle' && phase !== 'cancelled') phase = 'done';
  }

  // ---------- staff dots ----------
  const crewSpots = () => {
    const out = [];
    for (let i = 0; i < A.staff.taker; i++) { const g = GATES[Math.min(i, 2)]; out.push([g.in.x + (i > 2 ? 1.5 : 0), g.in.z + 1.2, 0xfacc15]); }
    for (let i = 0; i < A.staff.vendor; i++) { const s = STANDS[i]; out.push([s.at.x, s.at.z, 0xef4444]); }
    const t = clockT * 0.05;
    for (let i = 0; i < A.staff.janitor; i++) { const [x, z] = conAt(t + i * Math.PI); out.push([x, z, 0x10b981]); }
    for (let i = 0; i < A.staff.security; i++) { const [x, z] = conAt(1.2 + i * 2.1 + Math.sin(clockT * 0.3 + i) * 0.2); out.push([x, z, 0x111827]); }
    for (let i = 0; i < A.staff.usher; i++) { const [x, z] = ringPoint(0.8 + i * 2.1, RING.loIn, RING.loOut, 1.02); out.push([x, z, 0x8b5cf6]); }
    let bx = -9;
    for (const id of ['coach', 'ocoord', 'dcoord', 'analyst', 'scout']) for (let i = 0; i < A.staff[id]; i++) { out.push([bx, 10.2, 0x0f172a]); bx += 1.4; }
    if (A.staff.grounds) out.push([12 + Math.sin(clockT * 0.4) * 1.5, 9.6, 0x65a30d]);
    if (A.staff.manager) out.push([4, 27, 0xffffff]);
    return out;
  };
  function drawDots() {
    let n = 0;
    for (const f of fans) { if (n >= MAXF) break; let x = f.x, z = f.z, y = f.y + 0.32;
      if (f.st === 'queue') { const g = GATES[f.gi], i = g.q.indexOf(f), dir = g.out.clone().sub(g.in).normalize(); x = g.out.x + dir.x * (1 + Math.floor(i / 5) * 0.9) + (dir.z !== 0 ? ((i % 5) - 2) * 0.9 : 0); z = g.out.z + dir.z * (1 + Math.floor(i / 5) * 0.9) + (dir.x !== 0 ? ((i % 5) - 2) * 0.9 : 0); y = 0.32; }
      if (f.st === 'food') { const s = STANDS[(foodQ.indexOf(f) % Math.max(1, A.staff.vendor))] || STANDS[0], i = Math.floor(foodQ.indexOf(f) / Math.max(1, A.staff.vendor)); x = s.at.x - Math.cos(s.a) * (0.9 + i * 0.8); z = s.at.z - Math.sin(s.a) * (0.9 + i * 0.8); y = 0.32; }
      if (f.st === 'seat') { const s = seats[f.seat]; x = s.x; z = s.z; y = s.y + (phase === 'live' && Math.random() < 0.02 ? 0.4 : 0); }
      fanDots.setMatrixAt(n, _m.makeTranslation(_p.set(x, y, z))); fanDots.setColorAt(n, _c.setHex(f.col)); n++; }
    fanDots.count = n; fanDots.instanceMatrix.needsUpdate = true; if (fanDots.instanceColor) fanDots.instanceColor.needsUpdate = true;
    const crew = crewSpots(); let m = 0;
    for (const [x, z, c] of crew) { if (m >= 40) break; staffDots.setMatrixAt(m, _m.makeTranslation(_p.set(x, 0.62, z))); staffDots.setColorAt(m, _c.setHex(c)); staffRings.setMatrixAt(m, _m.makeTranslation(_p.set(x, 0.62, z))); m++; }
    staffDots.count = staffRings.count = m; staffDots.instanceMatrix.needsUpdate = staffRings.instanceMatrix.needsUpdate = true; if (staffDots.instanceColor) staffDots.instanceColor.needsUpdate = true;
  }
  // players run about while a game is on; monster trucks circle
  function fieldTick(dt) {
    if (props.game.visible) {
      const live = phase === 'live';
      players.forEach((p, i) => {
        if (!live) { p.tx = (p.home ? -1 : 1) * (3 + (i % 7) * 1.4); p.tz = ((i % 7) - 3) * 1.8; }
        else if (Math.random() < dt * 0.8) { p.tx = (Math.random() - 0.5) * 22; p.tz = (Math.random() - 0.5) * 13; }
        p.x += (p.tx - p.x) * Math.min(1, dt * 1.5); p.z += (p.tz - p.z) * Math.min(1, dt * 1.5); p.m.position.set(p.x, 0.6, p.z);
      });
      const q = players[(Math.floor(clockT / 2.5)) % 14]; ball.position.set(q.x + 0.6, 0.35, q.z);
    }
    if (props.trucks.visible) monster.forEach((g, i) => { const a = clockT * 0.6 + i * Math.PI; g.position.set(Math.cos(a) * 9, 0, Math.sin(a) * 5); g.rotation.y = -a; });
  }
  // fireworks after a home win
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 4, 3), new THREE.MeshBasicMaterial({ color: 0xffffff }), 60); sparks.count = 0; sparks.frustumCulled = false; scene.add(sparks);
  function fireTick(dt) {
    if (fireT <= 0) { sparks.count = 0; return; }
    fireT -= dt; const t = 4 - fireT;
    for (let i = 0; i < 60; i++) { const b = i % 3, a = i * 2.4, r = (t % 1.3) * 7, cx = (b - 1) * 14; sparks.setMatrixAt(i, _m.makeTranslation(_p.set(cx + Math.cos(a) * r, 18 + Math.sin(a) * r * 0.6 - (t % 1.3) * 2, -6 + Math.sin(a * 1.7) * r * 0.5))); sparks.setColorAt(i, _c.setHex([0xfacc15, 0xf97316, 0x60a5fa, 0xf472b6][i % 4])); }
    sparks.count = 60; sparks.instanceMatrix.needsUpdate = true; if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
  }

  // ---------- input ----------
  const $ = id => document.getElementById(id);
  function click(hit) {
    const a = hit?.userData.act; if (!a) return;
    if (a.type === 'gate') { const g = GATES[a.i]; toast(a.i >= openGates() ? `${g.name} is closed: hire another ticket taker` : `${g.name}: ${g.q.length} in line`); }
    else if (a.type === 'field') toast(today ? `${evDef(today).name} today` : 'No event today: book one in Events');
    else if (a.type === 'board') toast(`City Stars: ${T.wins} wins, ${T.losses} losses · ${L().name}`);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a && a.type === 'gate'; if (a) ring.position.set(a.x, 0.1, a.z); }
  const toastEl = document.getElementById('sttoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- booking, buying, hiring ----------
  const canStage = id => !EVENTS[id]?.farm || !!game.animalfarm?.()?.horseShowReady?.();
  const bookable = () => Object.entries(EVENTS).filter(([id]) => canStage(id));
  function book(d, id) {
    const e = EVENTS[id];
    if (!e || !canStage(id) || !canBook(d) || S.cash < e.fee || !crewReady()) return '';
    A.sched[d] = id; // the fee is paid on the day of the event
    game.save(); renderPanel();
    return `${e.name} booked for day ${d}`;
  }
  const snackCost = () => Math.round(SNACK_PACK * SNACK_COST / 100 * (whDeal() ? 0.85 : 1));
  // how many snacks today's crowd should eat, with some to spare
  const snacksNeeded = () => { const id = eventOn(S.day); if (!id) return 0; const e = evDef(id); return Math.ceil(Math.min(capacity(), demand(id) * 1.2) * (e.food ?? 0.6) * (e.twice ? 1.6 : 1)) + 20; };
  let snackT = 0;
  // the boss restocks the stands before (and during) an event day, if auto-ordering is on
  function autoSnacks(dt) {
    if (!A.autoSnack || (snackT -= dt) > 0) return; snackT = 1;
    if (!eventOn(S.day) || phase === 'out' || phase === 'done') return;
    let n = 0;
    while (A.snacks < snacksNeeded() && S.cash >= snackCost() + 500 && n < 10) { const c = snackCost(); S.cash -= c; A.snacks += SNACK_PACK; stats.snacks += c; n++; }
    if (n) { toast(`The boss ordered ${n * SNACK_PACK} snacks for ${money(n * snackCost())}`); game.refresh(); }
  }
  function buySnacks() {
    const c = snackCost(); if (S.cash < c) return `Snacks cost ${money(c)}`;
    S.cash -= c; A.snacks += SNACK_PACK; stats.snacks += c; game.refresh(); renderPanel(); return `${SNACK_PACK} snacks bought for ${money(c)}`;
  }
  function upgrade(id) {
    const u = UPS[id]; if (!u || A.up[id] || S.cash < u.cost || !crewReady() || (u.needs && !A.up[u.needs])) return;
    S.cash -= u.cost; A.up[id] = 1; drawUps(); toast(`${u.name} built`); game.refresh(); game.save(); renderPanel();
  }
  const lockReason = s => (!crewReady() && !GATE.includes(s.id) ? 'Hire the opening crew first' : s.id === 'manager' && !GATE.every(id => A.staff[id] > 0) ? 'Hire the opening crew first' : '');
  function hire(id) {
    const s = ST_STAFF.find(x => x.id === id), price = s?.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++; game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Stadium`;
  }
  // the event manager fills free days with the best event you can afford
  let autoT = 0;
  function managerTick(dt) {
    if (!A.staff.manager || !crewReady()) return;
    autoT -= dt; if (autoT > 0) return; autoT = 3;
    for (let d = S.day + 1; d < S.day + WEEK; d++) {
      if (!canBook(d)) continue;
      const prev = A.sched[d - 1] || A.sched[d + 1];
      const best = bookable().filter(([id, e]) => S.cash >= e.fee + 3000 && id !== prev)
        .map(([id, e]) => [id, Math.min(capacity(), demand(id)) * (e.ticket + SNACK_PRICE * e.food) - e.fee]).sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] > 0) { book(d, best[0]); return; }
    }
  }

  // ---------- panel ----------
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  function renderPanel() {
    if (!$('stevents')) return;
    const l10 = last10();
    $('stteam').innerHTML = `<div class="rrow"><span class="grow"><b>City Stars</b> &middot; ${L().name}</span><b>${T.wins}-${T.losses}</b></div>
      <div class="rsub">Last 10: ${l10.length ? l10.map(r => `<b style="color:${r === 'W' ? 'var(--green, #16a34a)' : 'var(--coral, #e5484d)'}">${r}</b>`).join(' ') : 'no games yet'} &middot; win chance ${Math.round(winChance() * 100)}% &middot; field ${Math.round(A.field)}%</div>
      <div class="rsub">${T.league < 2 ? `Win 7 of the last 10 to move up to the ${LEAGUES[T.league + 1].name}${LEAGUES[T.league + 1].needs && !A.up[LEAGUES[T.league + 1].needs] ? ` (it needs the ${UPS[LEAGUES[T.league + 1].needs].name.toLowerCase()})` : ''}.` : 'Top league.'} ${T.league > 0 ? 'Win 2 or fewer of the last 10 and they drop a league.' : ''} Tickets ${money(L().ticket)}, crowds of about ${demand('game')}.</div>`;
    const rows = [];
    for (let d = S.day; d < S.day + WEEK; d++) {
      const on = eventOn(d), label = d === S.day ? `Today (day ${d})` : `Day ${d}`;
      if (on) { const e = evDef(on); rows.push(`<div class="srow"><div class="grow"><b>${label}</b><div class="sub">${e.icon} ${e.name}${on === 'game' ? '' : ' · booked'}</div></div></div>`); continue; }
      if (!canBook(d)) { rows.push(`<div class="srow"><div class="grow"><b>${label}</b><div class="sub">${d === S.day ? 'Too late to book today' : 'Home game day'}</div></div></div>`); continue; }
      const opts = bookable().map(([id, e]) => `<option value="${id}" ${S.cash < e.fee ? 'disabled' : ''}>${e.icon} ${e.name.replace('Concert: ', '')} (${e.fee ? `$${(e.fee / 1000).toFixed(0)}k` : 'no fee'})</option>`).join('');
      rows.push(`<div class="srow"><div class="grow"><b>${label}</b><div class="sub"><select data-stsel="${d}" style="width:100%;max-width:190px">${opts}</select></div></div>${crewReady() ? `<button class="hire" data-stbook="${d}">Book</button>` : '<span class="lockd">Crew first</span>'}</div>`);
    }
    $('stevents').innerHTML = rows.join('') + `<div class="rsub">The City Stars play at home every other day; book the days in between. Each event's fee is paid on its day. ${A.staff.manager ? 'Your event manager books free days on their own.' : 'An Event manager (Staff) books on their own.'}</div>`
      + `<div class="rsub">${bookable().map(([, e]) => e).map(e => `${e.icon} ${e.name}: ${money(e.ticket)} tickets, about ${Math.min(capacity(), Math.round(e.draw * (A.up.lights ? 1.15 : 1)))} fans`).join(' &middot; ')}</div>`;
    $('stevents').querySelectorAll('[data-stbook]').forEach(b => b.onclick = () => { const d = +b.dataset.stbook, id = $('stevents').querySelector(`[data-stsel="${d}"]`).value; const m = book(d, id); toast(m || `Can't book that: ${S.cash < EVENTS[id].fee ? 'not enough cash' : 'that day is full'}`); });

    $('stfood').innerHTML = `<div class="rrow"><span class="grow">Snacks in stock</span><b>${A.snacks}</b></div>
      <div class="srow"><div class="grow"><b>Order ${SNACK_PACK} snacks</b><div class="sub">Fans pay ${money(SNACK_PRICE)} each${whDeal() ? ' · 15% off through the Food Warehouse' : ''} &middot; ${A.staff.vendor} stand${A.staff.vendor === 1 ? '' : 's'} open</div></div>${btn('data-stsnack', snackCost(), `Buy &middot; ${money(snackCost())}`)}</div>
      <label class="srow" style="cursor:pointer"><input type="checkbox" data-stauto ${A.autoSnack ? 'checked' : ''}> <span class="grow"><b>Order snacks automatically</b><div class="sub">On event days the boss tops the stands up to ${snacksNeeded() || 'what the crowd needs'}${snacksNeeded() ? ' snacks' : ''}</div></span></label>`;
    $('stfood').insertAdjacentHTML('beforeend', `<div class="rsub" style="margin-top:8px"><b>Partner deals</b></div>` + dealRows(game, A.deals, ST_DEALS, S.cash));
    $('stfood').querySelectorAll('[data-deal]').forEach(b => b.onclick = () => { const m = buyDeal(game, S, A.deals, ST_DEALS, b.dataset.deal); if (m) { toast(m); renderPanel(); } });
    $('stfood').querySelector('[data-stauto]')?.addEventListener('change', e => { A.autoSnack = e.target.checked; game.save(); renderPanel(); });
    $('stfood').querySelector('[data-stsnack]')?.addEventListener('click', () => toast(buySnacks()));

    const group = (title, kinds) => `<div class="rsub" style="margin-top:6px"><b>${title}</b></div>` + ST_STAFF.filter(s => kinds.includes(s.kind)).map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind === 'boss' ? 'boss' : 'job'}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-sthire="${s.id}"`, price)}</div>`;
    }).join('');
    $('ststaff').innerHTML = group('Game-day crew', ['job', 'boss']) + group('The team: raises the win chance', ['team'])
      + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> ${crewLeft().join(', ')}. Events can't run without them.</div>` : '');
    $('ststaff').querySelectorAll('[data-sthire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.sthire); if (m) toast(m); });

    $('stups').innerHTML = Object.entries(UPS).map(([id, u]) => {
      const lock = !crewReady() ? 'Crew first' : u.needs && !A.up[u.needs] ? `${UPS[u.needs].name} first` : '';
      return `<div class="srow"><div class="grow"><b>${u.name}</b><div class="sub">${u.sub}</div></div>${A.up[id] ? '<span class="hired">Done</span>' : lock ? `<span class="lockd">${lock}</span>` : btn(`data-stup="${id}"`, u.cost)}</div>`;
    }).join('') + `<div class="rsub">${capacity()} seats now.</div>`;
    $('stups').querySelectorAll('[data-stup]').forEach(b => b.onclick = () => upgrade(b.dataset.stup));
    lastCash = S.cash;
  }
  const PHASE_TEXT = { idle: 'No event today', gates: 'Gates open: fans are arriving', live: 'Event on', out: 'Fans heading home', done: 'Event over', cancelled: 'Event cancelled' };
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('stsum')) return;
    $('stday').textContent = `Day ${S.day}`;
    $('ststars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Stadium rating ${A.stars.toFixed(1)} &middot; full seats, short lines, clean stands and wins raise it`;
    const inLine = GATES.reduce((a, g) => a + g.q.length, 0), seated = fans.filter(f => f.st === 'seat').length;
    $('stsum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${today ? `${evDef(today).icon} <b>${evDef(today).name}</b> &middot; ` : ''}${PHASE_TEXT[phase]}${phase === 'gates' || phase === 'live' ? ` &middot; ${seated} seated, ${inLine} at the gates, ${foodQ.length} at the stands` : ''}${stats.fans ? ` &middot; ${money(stats.tickets + stats.club + stats.food + stats.suites + stats.ads + stats.store)} today` : ''}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); }
  }

  // ---------- update ----------
  let active = false, clockT = 0, dayWas = -1, running = false;
  function update(dt) {
    clockT += dt;
    if (S.day !== dayWas) { dayWas = S.day; phase = 'idle'; today = null; startedDay = false; }
    const run = game.dayRunning?.() ?? true;
    if (run && !startedDay && frac() < OPEN + 0.05) { startedDay = true; startDay(); }
    else if (run && !startedDay) { startedDay = true; today = eventOn(S.day); if (today) { ev = evDef(today); phase = 'done'; stats.name = ev.name; stats.result = 'Missed: the day started without the stadium'; } }
    // an event booked for today after the day began still runs, if fans have time to arrive
    else if (run && phase === 'idle' && !today && eventOn(S.day) && frac() < LAST_IN - 0.12) startDay();
    running = run;
    if (run) { eventTick(dt); gateTick(dt); serveFood(dt); for (const f of fans) fanTick(f, dt); fans = fans.filter(f => !f.done); managerTick(dt); autoSnacks(dt); }
    // janitors clean during the day
    A.litter = Math.max(0, A.litter - dt * 0.12 * A.staff.janitor);
    gk.sync();
    if (!active) return;
    fieldTick(dt); fireTick(dt); drawDots();
    if (A.up.jumbo) {
      if (today === 'game' && (phase === 'live' || phase === 'out' || phase === 'done')) paintBoard('', score[0], score[1], phase === 'live' ? 'LIVE' : 'FINAL');
      else if (today) paintBoard(evDef(today).name.toUpperCase(), null, null, PHASE_TEXT[phase]);
      else paintBoard('CITY STARS', null, null, `${T.wins}-${T.losses} · ${L().name}`);
    }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  let startedDay = false;
  drawUps();
  function enter() { active = true; drawUps(); renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; game.save(); }
  // end of the city day: the rating moves halfway toward how the event went
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    if (s.events) {
      const fill = s.fans / Math.max(1, capacity());
      const target = 2.4 + 1.4 * Math.min(1, fill) - Math.min(1, s.gaveUp / 20) - Math.min(0.8, s.lostFood / 30) - 0.4 * s.incidents - (s.dirty ? 0.5 : 0) - Math.min(0.5, s.late / 40)
        + (A.up.jumbo ? 0.2 : 0) + (today === 'game' && T.results.at(-1) === 'W' ? 0.3 : 0) + 0.15 * (A.staff.manager > 0);
      A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    }
    A.litter = Math.max(0, A.litter - 30 * A.staff.janitor);
    A.field = Math.min(100, A.field + (A.staff.grounds ? 25 : 6));
    for (const d of Object.keys(A.sched)) if (+d <= S.day) delete A.sched[d];
    stats = freshStats();
    const rev = s.tickets + s.club + s.food + s.suites + s.ads + s.store;
    return { rev, cost: s.fees + s.snacks, stars: A.stars, starsWas,
      flag: s.gaveUp > 10 ? 'Long lines at the gates: hire another ticket taker' : s.lostFood > 15 ? 'Fans gave up on food: more concession workers or snacks' : s.dirty ? 'The stands were dirty: another janitor' : '',
      lines: s.events || s.name ? [
        `${s.name}: ${s.result || ''}`,
        s.fans && `${s.fans} fans · ${money(s.tickets + s.club)} in tickets${s.club ? ` (${money(s.club)} club)` : ''}, ${money(s.food)} food${s.store ? `, ${money(s.store)} jerseys` : ''}${s.suites ? `, ${money(s.suites)} suites` : ''}${s.ads ? `, ${money(s.ads)} ads` : ''}`,
        (s.gaveUp || s.lostFood) && `${s.gaveUp ? `${s.gaveUp} gave up at the gates` : ''}${s.gaveUp && s.lostFood ? ' · ' : ''}${s.lostFood ? `${s.lostFood} went without food` : ''}`,
        s.incidents && 'A scuffle in the stands',
        s.promoted && `<b>Promoted to the ${s.promoted}!</b>`, s.relegated && `Relegated to the ${s.relegated}`, s.held,
      ] : ['No event today'] };
  }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    if (eventOn(S.day) && A.snacks < 20) return { text: 'Event today and the stands are nearly out of snacks', bad: true };
    const inLine = GATES.reduce((a, g) => a + g.q.length, 0);
    if (inLine > 25) return { text: `${inLine} fans waiting at the gates: hire another ticket taker`, bad: false };
    if (!Object.keys(A.sched).length && !A.staff.manager) return { text: 'Nothing booked at the Stadium: book an event', bad: false };
    return null;
  }
  const peek = () => stats;
  return { buys: () => [...Object.keys(UPS).map(id => !!A.up[id]), ...ST_DEALS.map(d => !!A.deals[d.id])], title: 'Stadium', peek, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs: () => ST_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) })),
    wages: () => ST_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0), nightly, alert, closeOut, busy: () => fans.length, crewReady,
    _t: { dbg: () => ({ frac: frac() }), A, T, fans: () => fans, phase: () => phase, stats: () => stats, book, upgrade, buySnacks, winChance, capacity, demand, eventOn, canBook, gates: GATES },
    zoom: 1.3, fit: [96, 78], center: new THREE.Vector3(0, 0, 4), cam: CAM };
}
