import * as THREE from 'three';
import { makeKit } from './kit.js';
import { dealRows, buyDeal, has, WH_DEAL } from './deals.js';

// The college football stadium and the college basketball arena: two venues of their own, opened from the University
// (the way the Trattoria opens from the Hotel). Each has a college team that plays at home on a fixed rhythm, a cheap
// student section filled from the University, city fans at full price, concessions, and donor suites that open once
// the team wins. After a home game a donor may give a big one-day donation: 10%, +5% for every win in a row, at most
// once a week. Fans are dots; each dot is a group of fans.
const KINDS = {
  cfootball: {
    title: 'College Football Stadium', short: 'football stadium', team: 'City U Owls', p: 'cf', every: 3, per: 10,
    ticket: 13, student: 5, food: 6, donor: 1500, nDonor: 10, suite: 900, nSuite: 10, gift: [50000, 100000], tv: 8000, ads: 2000,
    seats: { student: 120, lower: 160, upper: 220 }, colors: [0x7f1d1d, 0x991b1b], up2: [0x1e3a8a, 0x1d4ed8], ground: 0x9fcf86,
    ring: { field: [30, 16, 2], loIn: [34, 20, 4], loOut: [48, 34, 12], upIn: [52, 38, 14], upOut: [62, 48, 18], conIn: [62, 48, 18], conOut: [70, 56, 22] },
    coaches: [['coach', 'Head coach', 75000, 160, 0.10], ['ocoord', 'Offensive coordinator', 45000, 100, 0.06], ['dcoord', 'Defensive coordinator', 45000, 100, 0.06], ['trainer', 'Trainer', 30000, 70, 0.05]],
    events: {},
  },
  cbasket: {
    title: 'College Basketball Arena', short: 'basketball arena', team: 'City U Hawks', p: 'cb', every: 2, per: 8,
    ticket: 15, student: 5, food: 6, donor: 1200, nDonor: 8, suite: 700, nSuite: 8, gift: [40000, 80000], tv: 5000, ads: 1500,
    seats: { student: 80, lower: 140, upper: 160 }, colors: [0xea580c, 0xc2410c], up2: [0x1e3a8a, 0x1d4ed8], ground: 0xa8c49a,
    ring: { field: [16, 9, 0.6], loIn: [20, 13, 3], loOut: [32, 25, 9], upIn: [35, 28, 11], upOut: [44, 37, 15], conIn: [44, 37, 15], conOut: [52, 45, 19] },
    coaches: [['coach', 'Head coach', 60000, 140, 0.12], ['assistant', 'Assistant coach', 35000, 80, 0.07], ['trainer', 'Trainer', 30000, 70, 0.05]],
    events: {
      concert: { name: 'Concert', icon: '🎤', fee: 4000, ticket: 6, draw: 0.5, food: 0.5 },
      showcase: { name: 'High-school showcase', icon: '🏀', fee: 1500, ticket: 5, draw: 0.5, food: 0.7 },
    },
  },
};
const UPS = {
  upper: { name: 'Upper deck', cost: 1250000, sub: 'Many more seats for city fans' },
  students: { name: 'Bigger student section', cost: 600000, sub: 'Half again as many student seats' },
  board: { name: 'Video board', cost: 450000, sub: 'Ads every game, and happier fans' },
  lights: { name: 'Lights', cost: 400000, sub: 'Night games: 15% bigger crowds' },
  store: { name: 'Team store', cost: 350000, sub: 'Fans buy jerseys ($30 a group, more on a winning streak)' },
  tv: { name: 'TV rights', cost: 1500000, sub: 'A TV fee every home game', needs: 'board' },
  suites: { name: 'Luxury suites', cost: 900000, sub: 'Private boxes over the near sideline, sold to city fans every home game' },
  donor: { name: 'Donor suites', cost: 1200000, sub: 'Big donors pay to sit here every home game, and may give a large donation after a game', win: true },
};
const SNACK_PACK = 100, SNACK_COST = 250;
const WEEK = 7;
const OPEN = 0.25, START = 0.5, END = 0.85, LAST_IN = 0.47;
const GATE_RATE = 3, SERVE_RATE = 1.4, FOOD_WAIT = 10, GATE_WAIT = 25;
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const CAM = new THREE.Vector3(1, 1.7, 1).normalize().multiplyScalar(300);
function rrShape(w, h, r, hole = false) {
  const s = hole ? new THREE.Path() : new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const inRR = (x, z, w, h, r) => { const dx = Math.max(0, Math.abs(x) - (w / 2 - r)), dz = Math.max(0, Math.abs(z) - (h / 2 - r)); return dx * dx + dz * dz <= r * r; };
function rayRR(a, w, h, r) { let lo = 0, hi = 200; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (inRR(Math.cos(a) * m, Math.sin(a) * m, w, h, r)) lo = m; else hi = m; } return lo; }
const lerp3 = (A, B, t) => A.map((v, i) => v + (B[i] - v) * t);
function ringPoint(a, inner, outer, t) { const d = lerp3(inner, outer, t); const m = rayRR(a, ...d); return [Math.cos(a) * m, Math.sin(a) * m]; }

export const collegeStaff = id => {
  const K = KINDS[id];
  return [
    { id: 'taker', name: 'Ticket taker', role: 'Scans fans in at a gate. Opening crew', cost: [10000, 15000, 20000], wage: 30, kind: 'job' },
    { id: 'vendor', name: 'Concession worker', role: 'Runs a food stand. Opening crew', cost: [10000, 15000, 20000, 25000], wage: 30, kind: 'job' },
    { id: 'janitor', name: 'Janitor', role: 'Cleans the stands after the crowds. Opening crew', cost: [7500, 12000], wage: 25, kind: 'job' },
    { id: 'usher', name: 'Usher', role: 'Gets fans to their seats 15% faster', cost: [12000, 18000, 22000], wage: 30, kind: 'job' },
    { id: 'security', name: 'Security', role: 'Keeps the peace: each covers 1,200 fans', cost: [15000, 20000, 25000], wage: 40, kind: 'job' },
    ...K.coaches.map(([cid, name, cost, wage, win]) => ({ id: cid, name, role: `The ${K.team} win ${Math.round(win * 100)}% more often`, cost: [cost], wage, kind: 'team', win })),
    { id: 'manager', name: 'Athletic director', role: Object.keys(K.events).length ? 'Orders snacks and books events on free days' : 'Orders snacks before every game', cost: [100000], wage: 180, kind: 'boss' },
  ];
};

export function createCollege(game, id) {
  const K = KINDS[id], P = K.p, R = K.ring;
  const STAFF = collegeStaff(id);
  const S = game.state;
  S[id] = { open: true, staff: {}, up: {}, sched: {}, snacks: 300, litter: 0, ...(S[id] || {}) };
  const A = S[id];
  A.stars ??= 2.5;
  A.team ??= { results: [], wins: 0, losses: 0, streak: 0 };
  A.g0 ??= S.day + 1;
  if (A.donors) { A.up.donor = 1; A.won = 1; }
  if (A.team.wins) A.won = 1;
  for (const s of STAFF) A.staff[s.id] ??= 0;
  const GATE = ['taker', 'vendor', 'janitor'];
  const crewReady = () => GATE.every(x => A.staff[x] > 0);
  const crewLeft = () => STAFF.filter(s => GATE.includes(s.id) && !A.staff[s.id]).map(s => s.name.toLowerCase());
  const T = A.team;
  const frac = () => game.dayInfo?.()?.frac ?? 0;
  const studentSeats = () => Math.round(K.seats.student * (A.up.students ? 1.5 : 1));
  const cityCap = () => K.seats.lower + (A.up.upper ? K.seats.upper : 0);
  const capacity = () => studentSeats() + cityCap() + (A.donors ? K.nDonor : 0) + (A.up.suites ? K.nSuite : 0);
  const isGame = d => d >= A.g0 && (d - A.g0) % K.every === 0;
  const eventOn = d => isGame(d) ? 'game' : A.sched[d] || null;
  const evDef = e => e === 'game' ? { name: `Home game: ${K.team}`, icon: id === 'cfootball' ? '🏈' : '🏀', ticket: K.ticket, food: 0.6 } : K.events[e];
  const form = () => { const r = T.results.slice(-5); return r.length ? r.filter(x => x === 'W').length / r.length : 0; };
  function winChance() {
    let p = 0.38;
    for (const s of STAFF) if (s.win) p += s.win * A.staff[s.id];
    return Math.max(0.05, Math.min(0.9, p));
  }
  const uniStudents = () => game.university?.()?.students?.() || 0;
  // how many dots of fans want to come: students from the University, city fans by form and rating
  function demand(e) {
    const lights = (A.up.lights ? 1.15 : 1);
    const stud = Math.min(studentSeats(), Math.round(uniStudents() * 2.5 / K.per)); // each dot is K.per fans: students bring their friends
    if (e === 'game') return { stud, city: Math.round(cityCap() * (0.5 + 0.25 * form() + 0.05 * (A.stars - 2.5)) * lights) };
    return { stud: Math.round(stud * 0.5), city: Math.round(cityCap() * K.events[e].draw * lights) };
  }
  const canBook = d => d >= S.day && d < S.day + WEEK && !eventOn(d) && !(d === S.day && (phase !== 'idle' || frac() >= LAST_IN - 0.12));

  // ---------- scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(K.ground);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7aa35f, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(30, 50, 26); scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group(); scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT); m.position.set(x, y, z); m.userData.act = act; world.add(m); hits.push(m); return m; };
  const lams = new Map(), lam = c => lams.get(c) || lams.set(c, new THREE.MeshLambertMaterial({ color: c, flatShading: true })).get(c);
  function ringMesh(inner, outer, y0, y1, color, parent = world) {
    const sh = rrShape(...outer); sh.holes.push(rrShape(...inner, true));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
    const m = new THREE.Mesh(geo, lam(color)); parent.add(m); return m;
  }
  function bowl(inner, outer, y0, y1, n, colors, parent = world) { for (let i = 0; i < n; i++) ringMesh(lerp3(inner, outer, i / n), lerp3(inner, outer, (i + 1) / n), 0, y0 + (y1 - y0) * (i + 1) / n, colors[i % colors.length], parent); }
  const W2 = R.conOut[0] / 2, H2 = R.conOut[1] / 2;
  const box = (p, w, h, d, c, x, y, z, o) => k.S.box(p, w, h, d, c, x, y, z, { edges: false, ...o });
  (function build() {
    box(world, W2 * 2 + 50, 0.3, H2 * 2 + 44, K.ground, 0, -0.6, 4);
    box(world, W2 * 2 + 50, 0.32, 8, 0x4b5563, 0, -0.32, H2 + 14);
    box(world, 20, 0.04, 10, 0xe7dcc6, 0, 0, H2 + 5);
    ringMesh(R.conIn, R.conOut, -0.02, 0.06, 0xe7dcc6);
    ringMesh(R.conOut, [R.conOut[0] + 1, R.conOut[1] + 1, R.conOut[2] + 0.5], 0, 1.4, 0x94a3b8);
    const f = R.field;
    ringMesh([0.01, 0.01, 0.004], R.loIn, -0.02, 0.05, id === 'cfootball' ? 0x166534 : 0x7c5a3a);
    const line = (w, d, x, z, c = 0xffffff) => box(world, w, 0.03, d, c, x, 0.08, z);
    if (id === 'cfootball') {
      for (let i = 0; i < 10; i++) box(world, f[0] / 10, 0.02, f[1], i % 2 ? 0x16a34a : 0x15803d, -f[0] / 2 + f[0] / 20 + i * f[0] / 10, 0.05, 0);
      box(world, 3, 0.03, f[1], 0x7f1d1d, -f[0] / 2 - 1.5, 0.06, 0); box(world, 3, 0.03, f[1], 0x1e3a8a, f[0] / 2 + 1.5, 0.06, 0); // end zones
      for (let i = 0; i <= 10; i++) line(0.12, f[1], -f[0] / 2 + i * f[0] / 10, 0);
      line(f[0] + 6, 0.15, 0, -f[1] / 2); line(f[0] + 6, 0.15, 0, f[1] / 2);
      for (const s of [-1, 1]) { k.S.cyl(world, 0.12, 0.12, 3, 0xfacc15, s * (f[0] / 2 + 3.1), 0, 0, 6); box(world, 0.15, 0.15, 3, 0xfacc15, s * (f[0] / 2 + 3.1), 3, 0); for (const z of [-1.5, 1.5]) k.S.cyl(world, 0.08, 0.08, 2.4, 0xfacc15, s * (f[0] / 2 + 3.1), 3, z, 6); }
    } else {
      box(world, f[0], 0.04, f[1], 0xd6a35c, 0, 0.05, 0);
      for (let i = 0; i < 12; i++) line(0.03, f[1], -f[0] / 2 + i * f[0] / 12, 0, 0xc4914a);
      line(f[0], 0.1, 0, -f[1] / 2); line(f[0], 0.1, 0, f[1] / 2); line(0.1, f[1], -f[0] / 2, 0); line(0.1, f[1], f[0] / 2, 0); line(0.1, f[1], 0, 0);
      for (const s of [-1, 1]) { box(world, 3, 0.035, 3.4, 0xea580c, s * (f[0] / 2 - 1.5), 0.07, 0); k.S.cyl(world, 0.1, 0.1, 3, 0x374151, s * (f[0] / 2 + 0.4), 0, 0, 6); box(world, 0.1, 1.0, 1.6, 0xffffff, s * (f[0] / 2 + 0.25), 2.6, 0); }
      const c = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.55, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); c.position.y = 0.09; world.add(c);
    }
    // the lower bowl, with the student section on the near sideline in gold
    bowl(R.loIn, R.loOut, 0.4, 3.2, 4, K.colors);
    for (const [x, z] of [[-W2 + 3, -H2 + 3], [W2 - 3, -H2 + 3], [-W2 + 3, H2 - 3], [W2 - 3, H2 - 3]]) { k.S.cyl(world, 0.35, 0.5, 12, 0x6b7280, x, 0, z, 8); box(world, 3.2, 1.4, 0.6, 0x374151, x, 12, z); }
    k.sign(world, `★ ${K.title.toUpperCase()} ★`, 18, 1.4, 0, 1.6, H2 + 0.7, { bg: id === 'cfootball' ? '#7f1d1d' : '#c2410c', fg: '#fde68a' });
  })();
  const studG = new THREE.Group(), upperG = new THREE.Group(), donorG = new THREE.Group(), boardG = new THREE.Group(), storeG = new THREE.Group(), suiteG = new THREE.Group();
  world.add(studG, upperG, donorG, boardG, storeG, suiteG);
  // student section: gold seats over the near sideline
  { const [, z] = ringPoint(Math.PI / 2, R.loIn, R.loOut, 0.5); for (let i = 0; i < 3; i++) box(studG, R.loIn[0] * 0.55, 0.9 + i * 0.9, 1.2, i % 2 ? 0xfacc15 : 0xeab308, 0, 0, z - 2 + i * 1.6); }
  bowl(R.upIn, R.upOut, 4.2, 7.4, 3, K.up2, upperG);
  ringMesh(R.loOut, R.upIn, 0, 3.4, 0xcbd5e1, upperG);
  // donor suites along the far sideline, in gold
  { const n = K.nDonor, z = -(R.loOut[1] / 2) - 0.6; for (let i = 0; i < n; i++) { box(donorG, 2.0, 1.6, 1.6, 0xfacc15, (i - (n - 1) / 2) * 2.2, 3.4, z); box(donorG, 1.7, 0.6, 0.08, 0x92400e, (i - (n - 1) / 2) * 2.2, 4.0, z + 0.82); } k.sign(donorG, 'DONOR SUITES', 6, 0.7, 0, 5.4, z, { bg: '#a16207', fg: '#ffffff' }); }
  // luxury suites: a row of glass boxes over the near sideline, behind the student section
  { const n = K.nSuite, z = (R.loOut[1] / 2) + 0.6; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 2.2; box(suiteG, 2.0, 1.6, 1.6, 0x4338ca, x, 3.4, z); box(suiteG, 1.7, 0.7, 0.08, 0x93c5fd, x, 4.0, z - 0.82); } k.sign(suiteG, 'LUXURY SUITES', 6, 0.7, 0, 5.4, z, { bg: '#312e81', fg: '#ffffff' }); }
  // the video board at the far end
  const boardCanvas = document.createElement('canvas'); boardCanvas.width = 512; boardCanvas.height = 200;
  const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace;
  for (const x of [-4, 4]) k.S.cyl(boardG, 0.4, 0.4, 9, 0x374151, x, 0, -H2 + 1, 8);
  box(boardG, 11, 4.6, 0.8, 0x0f172a, 0, 8.4, -H2 + 1);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 4.1), new THREE.MeshBasicMaterial({ map: boardTex })); board.position.set(0, 10.7, -H2 + 1.42); boardG.add(board);
  let boardKey = '';
  function paintBoard(top, a, b, sub) {
    const key = [top, a, b, sub].join('|'); if (key === boardKey) return; boardKey = key;
    const g = boardCanvas.getContext('2d');
    g.fillStyle = '#0f172a'; g.fillRect(0, 0, 512, 200); g.strokeStyle = '#facc15'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 192);
    g.textAlign = 'center'; g.font = '800 30px Fredoka, sans-serif';
    if (a != null) {
      g.fillStyle = '#fb923c'; g.fillText(K.team.replace('City U ', '').toUpperCase(), 140, 52); g.fillStyle = '#e2e8f0'; g.fillText('VISITORS', 380, 52);
      g.font = '900 72px Fredoka, sans-serif'; g.fillStyle = '#fef08a'; g.fillText(String(a), 140, 132); g.fillText(String(b), 380, 132);
      g.font = '700 26px Fredoka, sans-serif'; g.fillStyle = '#4ade80'; g.fillText(sub || '', 256, 180);
    } else { g.fillStyle = '#fb923c'; g.fillText(top, 256, 84); g.font = '700 26px Fredoka, sans-serif'; g.fillStyle = '#e2e8f0'; g.fillText(sub || '', 256, 140); }
    boardTex.needsUpdate = true;
  }
  box(storeG, 5, 2.6, 3, 0x7c3aed, 9, 0, H2 + 2.5, { edges: true }); k.sign(storeG, 'TEAM STORE', 4, 0.6, 9, 2.0, H2 + 4.05, { bg: '#4c1d95', fg: '#ffffff' });
  function drawUps() { studG.visible = !!A.up.students; upperG.visible = !!A.up.upper; donorG.visible = !!A.donors; boardG.visible = !!A.up.board; storeG.visible = !!A.up.store; suiteG.visible = !!A.up.suites; }

  // gates: A at the front, B on the left, C on the right
  const GATES = [
    { name: 'GATE A', out: new THREE.Vector3(0, 0, H2 + 4), in: new THREE.Vector3(0, 0, H2 - 1.5), spawn: () => new THREE.Vector3((Math.random() - 0.5) * 30, 0, H2 + 13), rot: 0 },
    { name: 'GATE B', out: new THREE.Vector3(-W2 - 4, 0, 0), in: new THREE.Vector3(-W2 + 1.5, 0, 0), spawn: () => new THREE.Vector3(-W2 - 14, 0, (Math.random() - 0.5) * 30), rot: Math.PI / 2 },
    { name: 'GATE C', out: new THREE.Vector3(W2 + 4, 0, 0), in: new THREE.Vector3(W2 - 1.5, 0, 0), spawn: () => new THREE.Vector3(W2 + 14, 0, (Math.random() - 0.5) * 20), rot: -Math.PI / 2 },
  ];
  GATES.forEach((g, i) => {
    const G = new THREE.Group(); G.position.copy(g.out).lerp(g.in, 0.45); G.rotation.y = g.rot; world.add(G);
    for (const s of [-1, 1]) k.S.box(G, 0.6, 3.2, 0.6, 0x1e3a8a, s * 3, 0, 0);
    k.sign(G, g.name, 6.6, 0.9, 0, 3.2, 0, { bg: '#1e3a8a', fg: '#facc15' });
    g.q = []; g.acc = 0;
    addHit(7, 4, 4, G.position.x, 2, G.position.z, { type: 'gate', i, x: G.position.x, z: G.position.z });
  });
  const STANDS = [['HOT DOGS', 0xef4444, 0.9], ['DRINKS', 0x0ea5e9, 2.3], ['NACHOS', 0x16a34a, 3.9], ['PRETZELS', 0xb45309, 5.4]].map(([name, c, a]) => {
    const [x, z] = ringPoint(a, R.conIn, R.conOut, 0.72), G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = -a + Math.PI / 2; world.add(G);
    k.S.box(G, 4, 2.2, 2, c, 0, 0, 0); k.sign(G, name, 3.4, 0.6, 0, 2.6, 1.0, { bg: '#1f2937', fg: '#ffffff' });
    const [sx, sz] = ringPoint(a, R.conIn, R.conOut, 0.42);
    return { G, a, at: new THREE.Vector3(sx, 0, sz) };
  });
  addHit(R.field[0], 6, R.field[1], 0, 2, 0, { type: 'field', x: 0, z: 0 });
  // players: dots of team colours on the field during a game
  const players = [];
  const homeCol = id === 'cfootball' ? 0x7f1d1d : 0xea580c;
  const NP = id === 'cfootball' ? 22 : 10;
  for (let i = 0; i < NP; i++) { const m = k.ball(world, id === 'cfootball' ? 0.45 : 0.4, i < NP / 2 ? homeCol : 0xf8fafc, 0, 0.5, 0); m.visible = false; players.push({ m, home: i < NP / 2, x: 0, z: 0, tx: 0, tz: 0 }); }
  // the marching band on the field before kick-off (football only)
  const band = [];
  if (id === 'cfootball') for (let i = 0; i < 24; i++) { const m = k.ball(world, 0.35, i % 6 ? 0xfde68a : 0x7f1d1d, 0, 0.4, 0); m.visible = false; band.push(m); }

  // ---------- fans and staff as dots ----------
  const MAXF = 560;
  const fanDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 6, 4), new THREE.MeshLambertMaterial({ color: 0xffffff }), MAXF); fanDots.count = 0; fanDots.frustumCulled = false; scene.add(fanDots);
  const staffDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), 40); staffDots.count = 0; staffDots.frustumCulled = false; scene.add(staffDots);
  const staffRings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.62, 0.14, 4, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x111827 }), 40); staffRings.count = 0; staffRings.frustumCulled = false; scene.add(staffRings);
  const FAN_COLS = id === 'cfootball' ? [0x7f1d1d, 0xfde68a, 0xffffff, 0x991b1b] : [0xea580c, 0x1e3a8a, 0xffffff, 0xfb923c];
  const _m = new THREE.Matrix4(), _c = new THREE.Color(), _p = new THREE.Vector3();
  const seats = [];
  (function seatMap() {
    const rows = (inner, outer, y0, y1, nRows, n, kind, a0 = 0, a1 = Math.PI * 2) => { const per = Math.ceil(n / nRows); for (let r = 0; r < nRows; r++) for (let i = 0; i < per; i++) { const a = a0 + (i + 0.5 + (r % 2) * 0.3) / per * (a1 - a0), t = (r + 0.5) / nRows; const [x, z] = ringPoint(a, inner, outer, t); seats.push({ x, z, y: y0 + (y1 - y0) * (r + 1) / nRows + 0.32, a, kind }); } };
    rows(R.loIn, R.loOut, 0.4, 3.2, 3, Math.round(K.seats.student * 1.5), 'student', Math.PI * 0.32, Math.PI * 0.68);
    rows(R.loIn, R.loOut, 0.4, 3.2, 4, K.seats.lower, 'lower', Math.PI * 0.72, Math.PI * 2.28);
    rows(R.upIn, R.upOut, 4.2, 7.4, 3, K.seats.upper, 'upper');
    for (let i = 0; i < K.nDonor; i++) seats.push({ x: (i - (K.nDonor - 1) / 2) * 2.2, z: -(R.loOut[1] / 2) - 0.6, y: 3.6, a: -Math.PI / 2, kind: 'donor' });
    for (let i = 0; i < K.nSuite; i++) seats.push({ x: (i - (K.nSuite - 1) / 2) * 2.2, z: (R.loOut[1] / 2) + 0.6, y: 3.6, a: Math.PI / 2, kind: 'suite' });
  })();
  const seatFree = seats.map(() => true);
  let studentsLeft = 0, studSeatsUsed = 0;
  function takeSeat(kind) {
    const ok = s => s.kind === kind && (kind !== 'upper' || A.up.upper);
    let free = []; for (let i = 0; i < seats.length; i++) if (seatFree[i] && ok(seats[i])) free.push(i);
    if (kind === 'student' && studSeatsUsed >= studentSeats()) free = [];
    if (!free.length && kind === 'lower' && A.up.upper) return takeSeat('upper');
    if (!free.length) return -1;
    const i = free[(Math.random() * free.length) | 0]; seatFree[i] = false; if (kind === 'student') studSeatsUsed++; return i;
  }
  const conAt = a => ringPoint(a, R.conIn, R.conOut, 0.5);
  const angOf = v => Math.atan2(v.z, v.x);
  let fans = [], phase = 'idle', today = null, ev = null;
  const freshStats = () => ({ events: 0, fans: 0, students: 0, tickets: 0, studentT: 0, donors: 0, suites: 0, gift: 0, food: 0, store: 0, ads: 0, tv: 0, fees: 0, snacks: 0, lostFood: 0, gaveUp: 0, incidents: 0, parking: 0, result: '', name: '' });
  let stats = freshStats();
  function newFan(gi, kind) {
    const g = GATES[gi], p = g.spawn();
    return { gi, kind, x: p.x, z: p.z, y: 0, st: 'walkIn', path: [g.out.clone()], seat: -1, col: kind === 'student' ? 0xfacc15 : FAN_COLS[(Math.random() * FAN_COLS.length) | 0], wait: 0, food: Math.random() < (ev?.food ?? 0.6), speed: 6 + Math.random() * 2, done: false };
  }
  const openGates = () => Math.max(1, Math.min(3, A.staff.taker));
  const usherMul = () => 1 + 0.15 * A.staff.usher;
  function moveTo(f, dt) {
    if (!f.path.length) return true;
    const t = f.path[0], dx = t.x - f.x, dz = t.z - f.z, d = Math.hypot(dx, dz), s = f.speed * dt * usherMul();
    if (d <= s) { f.x = t.x; f.z = t.z; if (t.y != null) f.y = t.y; f.path.shift(); } else { f.x += dx / d * s; f.z += dz / d * s; }
    return !f.path.length;
  }
  function conPath(a0, a1) {
    let d = a1 - a0; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    const n = Math.max(1, Math.ceil(Math.abs(d) / 0.35)), out = [];
    for (let i = 1; i <= n; i++) { const [x, z] = conAt(a0 + d * i / n); out.push(new THREE.Vector3(x, 0, z)); }
    return out;
  }
  let foodQ = [], serveAcc = 0;
  function toSeat(f) { const s = seats[f.seat]; f.st = 'toSeat'; f.path = [new THREE.Vector3(s.x, 0, s.z)]; f.path[0].y = s.y; }
  function fanTick(f, dt) {
    const g = GATES[f.gi];
    if (f.st === 'walkIn') { if (moveTo(f, dt)) { f.st = 'queue'; g.q.push(f); } return; }
    if (f.st === 'queue') { f.wait += dt; if (f.wait > GATE_WAIT && frac() > START) { f.st = 'leave'; stats.gaveUp++; g.q.splice(g.q.indexOf(f), 1); f.path = [g.spawn()]; } return; }
    if (f.st === 'enter') { if (moveTo(f, dt)) { f.path = conPath(angOf(g.in), seats[f.seat].a); f.st = 'concourse'; } return; }
    if (f.st === 'concourse') { if (moveTo(f, dt)) { if (f.food && phase !== 'out') { f.st = 'food'; f.wait = 0; foodQ.push(f); } else toSeat(f); } return; }
    if (f.st === 'food') { f.wait += dt; if (f.wait > FOOD_WAIT) { stats.lostFood++; foodQ.splice(foodQ.indexOf(f), 1); toSeat(f); } return; }
    if (f.st === 'toSeat') { if (moveTo(f, dt)) f.st = 'seat'; return; }
    if (f.st === 'seat') return;
    if (f.st === 'exit') { if (moveTo(f, dt)) { f.st = 'leave'; f.path = [g.out.clone(), g.spawn()]; } return; }
    if (f.st === 'leave') { if (moveTo(f, dt)) f.done = true; }
  }
  function serveFood(dt) {
    serveAcc += dt * SERVE_RATE * A.staff.vendor;
    while (serveAcc >= 1 && foodQ.length) {
      serveAcc -= 1;
      const f = foodQ.shift();
      if (A.snacks >= K.per / 2) { A.snacks -= Math.round(K.per / 2); const pay = K.food * K.per; S.cash += pay; stats.food += pay; }
      else stats.lostFood++;
      if (A.up.store && Math.random() < 0.15) { const p = 30 * K.per * (T.streak >= 3 ? 1.3 : 1); S.cash += p; stats.store += p; }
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
        const si = takeSeat(f.kind);
        if (si < 0) { f.st = 'leave'; f.path = [g.spawn()]; continue; }
        f.seat = si;
        const kind = seats[si].kind;
        const pr = kind === 'student' ? K.student * K.per : kind === 'donor' ? K.donor : kind === 'suite' ? K.suite : (ev.ticket) * K.per;
        S.cash += pr; stats.fans += kind === 'donor' || kind === 'suite' ? 4 : K.per;
        if (kind === 'student') { stats.studentT += pr; stats.students += K.per; } else if (kind === 'donor') stats.donors += pr; else if (kind === 'suite') stats.suites += pr; else stats.tickets += pr;
        f.st = 'enter'; f.path = [g.in.clone()];
      }
      if (!g.q.length) g.acc = Math.min(g.acc, 1);
    });
  }

  // ---------- the game (or event) day ----------
  let spawn = [], spawnAcc = 0, score = [0, 0], plan = null, fireT = 0;
  function startDay() {
    today = eventOn(S.day);
    if (!today) { phase = 'idle'; return; }
    ev = evDef(today);
    if (!crewReady()) { phase = 'cancelled'; stats.name = ev.name; stats.result = 'Cancelled: no opening crew'; if (today === 'game') { score = [0, 1]; record('L', true); } return; }
    if (today !== 'game') {
      if (S.cash < ev.fee) { phase = 'cancelled'; stats.name = ev.name; stats.result = `Cancelled: not enough cash for the ${money(ev.fee)} fee`; return; }
      S.cash -= ev.fee; stats.fees += ev.fee; game.refresh();
    }
    phase = 'gates'; stats.events++; stats.name = ev.name;
    const d = demand(today);
    spawn = [...Array(Math.min(d.stud, studentSeats())).fill('student'), ...Array(Math.min(d.city, cityCap())).fill('lower'), ...(A.donors && today === 'game' ? Array(K.nDonor).fill('donor') : []), ...(A.up.suites && today === 'game' ? Array(K.nSuite).fill('suite') : [])];
    for (let i = spawn.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [spawn[i], spawn[j]] = [spawn[j], spawn[i]]; }
    spawnAcc = 0; studSeatsUsed = 0;
    if (A.litter > 40) stats.dirty = true;
    if (today === 'game') {
      const win = Math.random() < winChance();
      const pts = id === 'cfootball' ? () => 7 * ((Math.random() * 5) | 0) + 3 * ((Math.random() * 2) | 0) : () => 55 + ((Math.random() * 35) | 0);
      let a = pts(), b = pts(); if (a === b) a += id === 'cfootball' ? 3 : 2;
      plan = win ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
      score = [0, 0];
    }
  }
  function record(r, forfeit = false) {
    T.results.push(r); if (r === 'W') { T.wins++; T.streak++; } else { T.losses++; T.streak = 0; }
    if (T.results.length > 30) T.results.splice(0, T.results.length - 30);
    stats.result = forfeit ? `Forfeit: the ${K.team} lost` : r === 'W' ? `${K.team} win ${score[0]}-${score[1]}!` : `${K.team} lose ${score[0]}-${score[1]}`;
    if (r === 'W' && !A.won) { A.won = 1; toast('First win! You can now build Donor suites (Upgrades)'); stats.donorsOpen = 1; }
    // a donor may give a big donation after a home game: 10%, +5% for every win in a row, once a week at most
    if (A.donors && !forfeit && (A.lastGift == null || S.day - A.lastGift >= 7)) {
      const chance = 0.10 + 0.05 * Math.max(0, T.streak - 1);
      if (Math.random() < chance) {
        const g = Math.round((K.gift[0] + Math.random() * (K.gift[1] - K.gift[0])) / 1000) * 1000;
        S.cash += g; stats.gift += g; A.lastGift = S.day; toast(`A donor gave ${money(g)} after the game!`); game.flash?.(`A donor gave the ${K.team} ${money(g)}!`);
      }
    }
  }
  const donateChance = () => A.donors ? Math.round((0.10 + 0.05 * Math.max(0, T.streak - 1 + 1)) * 100) : 0; // chance after the next win
  function eventTick(dt) {
    const f = frac();
    if (phase === 'idle' || phase === 'cancelled' || phase === 'done') return;
    if (phase === 'gates') {
      if (f >= OPEN && spawn.length && f < LAST_IN) {
        const left = Math.max(0.01, LAST_IN - f), perSec = spawn.length / (left * 150);
        spawnAcc += dt * perSec;
        while (spawnAcc >= 1 && spawn.length && fans.length < MAXF) { spawnAcc--; const kind = spawn.pop(), r = Math.random(), g = openGates(); fans.push(newFan(g === 1 ? 0 : g === 2 ? (r < 0.6 ? 0 : 1) : (r < 0.5 ? 0 : r < 0.75 ? 1 : 2), kind)); }
      }
      if (f >= START) {
        phase = 'live';
        if (today === 'game') {
          if (A.up.board) { S.cash += K.ads; stats.ads += K.ads; }
          if (A.up.tv) { S.cash += K.tv; stats.tv += K.tv; }
        }
        const cover = A.staff.security * 1200 / K.per, uncovered = Math.max(0, stats.fans / K.per - cover);
        if (uncovered > 40 && Math.random() < 0.5 * uncovered * K.per / Math.max(1, stats.fans)) { stats.incidents++; toast('A scuffle in the stands: hire more security'); }
      }
    }
    if (phase === 'live') {
      if (today === 'game' && plan) {
        const want = Math.min(1, (f - START) / (END - START));
        score = [Math.floor(plan[0] * want), Math.floor(plan[1] * want)];
      }
      if (f >= END) {
        phase = 'out';
        if (today === 'game') { score = [...plan]; record(score[0] > score[1] ? 'W' : 'L'); if (score[0] > score[1]) fireT = 4; }
        else stats.result = `${stats.fans.toLocaleString('en-US')} fans came`;
        stats.parking += game.university?.()?.parkFans?.(stats.fans) || 0;
        A.litter += stats.fans / K.per * 0.25;
        for (const fa of fans) {
          if (fa.st === 'queue') { GATES[fa.gi].q.splice(GATES[fa.gi].q.indexOf(fa), 1); fa.st = 'leave'; fa.path = [GATES[fa.gi].spawn()]; }
          else if (fa.st === 'food') { foodQ.splice(foodQ.indexOf(fa), 1); fa.st = 'leave'; fa.path = [GATES[fa.gi].spawn()]; }
          else if (fa.seat >= 0 && fa.st !== 'leave') fa.delay = Math.random() * 8;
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
    if ((phase === 'gates' || phase === 'live') && today === 'game' && plan) { score = [...plan]; record(score[0] > score[1] ? 'W' : 'L'); }
    if (phase !== 'idle' && phase !== 'cancelled') phase = 'done';
  }

  // ---------- drawing ----------
  let clockT = 0;
  function drawDots() {
    let n = 0;
    for (const f of fans) { if (n >= MAXF) break; let x = f.x, z = f.z, y = f.y + 0.32;
      if (f.st === 'queue') { const g = GATES[f.gi], i = g.q.indexOf(f), dir = g.out.clone().sub(g.in).normalize(); x = g.out.x + dir.x * (1 + Math.floor(i / 5) * 0.9) + (dir.z !== 0 ? ((i % 5) - 2) * 0.9 : 0); z = g.out.z + dir.z * (1 + Math.floor(i / 5) * 0.9) + (dir.x !== 0 ? ((i % 5) - 2) * 0.9 : 0); y = 0.32; }
      if (f.st === 'food') { const s = STANDS[(foodQ.indexOf(f) % Math.max(1, A.staff.vendor))] || STANDS[0], i = Math.floor(foodQ.indexOf(f) / Math.max(1, A.staff.vendor)); x = s.at.x - Math.cos(s.a) * (0.9 + i * 0.8); z = s.at.z - Math.sin(s.a) * (0.9 + i * 0.8); y = 0.32; }
      if (f.st === 'seat') { const s = seats[f.seat]; x = s.x; z = s.z; y = s.y + (phase === 'live' && Math.random() < 0.02 ? 0.4 : 0); }
      fanDots.setMatrixAt(n, _m.makeTranslation(_p.set(x, y, z))); fanDots.setColorAt(n, _c.setHex(f.col)); n++; }
    fanDots.count = n; fanDots.instanceMatrix.needsUpdate = true; if (fanDots.instanceColor) fanDots.instanceColor.needsUpdate = true;
    const crew = [];
    for (let i = 0; i < A.staff.taker; i++) { const g = GATES[Math.min(i, 2)]; crew.push([g.in.x, g.in.z + 1.2, 0xfacc15]); }
    for (let i = 0; i < A.staff.vendor; i++) { const s = STANDS[i]; crew.push([s.at.x, s.at.z, 0xef4444]); }
    for (let i = 0; i < A.staff.janitor; i++) { const [x, z] = conAt(clockT * 0.05 + i * Math.PI); crew.push([x, z, 0x10b981]); }
    for (let i = 0; i < A.staff.security; i++) { const [x, z] = conAt(1.2 + i * 2.1); crew.push([x, z, 0x111827]); }
    let bx = -5;
    for (const s of STAFF) if (s.kind === 'team') for (let i = 0; i < A.staff[s.id]; i++) { crew.push([bx, R.field[1] / 2 + 1.2, 0x0f172a]); bx += 1.4; }
    if (A.staff.manager) crew.push([4, H2 + 2, 0xffffff]);
    let m = 0;
    for (const [x, z, c] of crew) { if (m >= 40) break; staffDots.setMatrixAt(m, _m.makeTranslation(_p.set(x, 0.62, z))); staffDots.setColorAt(m, _c.setHex(c)); staffRings.setMatrixAt(m, _m.makeTranslation(_p.set(x, 0.62, z))); m++; }
    staffDots.count = staffRings.count = m; staffDots.instanceMatrix.needsUpdate = staffRings.instanceMatrix.needsUpdate = true; if (staffDots.instanceColor) staffDots.instanceColor.needsUpdate = true;
  }
  function fieldTick(dt) {
    const gameOn = today === 'game' && (phase === 'gates' || phase === 'live');
    const f = R.field;
    players.forEach((p, i) => {
      p.m.visible = gameOn;
      if (!gameOn) return;
      if (phase !== 'live') { p.tx = (p.home ? -1 : 1) * (2 + (i % (NP / 2)) * f[0] / NP); p.tz = ((i % 3) - 1) * f[1] / 4; }
      else if (Math.random() < dt * 0.8) { p.tx = (Math.random() - 0.5) * f[0]; p.tz = (Math.random() - 0.5) * f[1]; }
      p.x += (p.tx - p.x) * Math.min(1, dt * 1.5); p.z += (p.tz - p.z) * Math.min(1, dt * 1.5); p.m.position.set(p.x, 0.5, p.z);
    });
    // the band marches in a block before kick-off
    const bandOn = id === 'cfootball' && today === 'game' && phase === 'gates' && frac() > START - 0.08;
    band.forEach((m, i) => { m.visible = bandOn; if (bandOn) m.position.set(-6 + (i % 6) * 2.4 + Math.sin(clockT * 2) * 0.6, 0.4, -3 + Math.floor(i / 6) * 2); });
  }
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 4, 3), new THREE.MeshBasicMaterial({ color: 0xffffff }), 60); sparks.count = 0; sparks.frustumCulled = false; scene.add(sparks);
  function fireTick(dt) {
    if (fireT <= 0) { sparks.count = 0; return; }
    fireT -= dt; const t = 4 - fireT;
    for (let i = 0; i < 60; i++) { const b = i % 3, a = i * 2.4, r = (t % 1.3) * 7, cx = (b - 1) * 12; sparks.setMatrixAt(i, _m.makeTranslation(_p.set(cx + Math.cos(a) * r, 18 + Math.sin(a) * r * 0.6 - (t % 1.3) * 2, -6 + Math.sin(a * 1.7) * r * 0.5))); sparks.setColorAt(i, _c.setHex([0xfacc15, 0xf97316, 0x60a5fa, 0xf472b6][i % 4])); }
    sparks.count = 60; sparks.instanceMatrix.needsUpdate = true; if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
  }

  // ---------- input ----------
  const $ = x => document.getElementById(P + x);
  function click(hit) {
    const a = hit?.userData.act; if (!a) return;
    if (a.type === 'gate') { const g = GATES[a.i]; toast(a.i >= openGates() ? `${g.name} is closed: hire another ticket taker` : `${g.name}: ${g.q.length} in line`); }
    else if (a.type === 'field') toast(today ? `${evDef(today).name} today` : `No game today: the next home game is in ${nextGame()} day${nextGame() === 1 ? '' : 's'}`);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a && a.type === 'gate'; if (a) ring.position.set(a.x, 0.1, a.z); }
  let toastT = 0;
  { const b = $('uni'); if (b) b.onclick = () => game.goVenue?.('university'); }
  function toast(msg) { const el = $('toast'); if (!el || !active) return; el.textContent = msg; el.hidden = false; toastT = 2.8; }
  const nextGame = () => { for (let d = S.day; d < S.day + 10; d++) if (isGame(d) && (d > S.day || phase === 'idle')) return d - S.day; return K.every; };

  // ---------- buying, hiring, booking ----------
  A.deals ??= {};
  const CO_DEALS = [WH_DEAL(id === 'cfootball' ? 120000 : 90000, 'Snacks')];
  const whDeal = () => has(game, A.deals, CO_DEALS[0]);
  const snackCost = () => Math.round(SNACK_PACK * SNACK_COST / 100 * (whDeal() ? 0.85 : 1));
  const snacksNeeded = () => { const e = eventOn(S.day); if (!e) return 0; const d = demand(e); return Math.ceil((d.stud + d.city) * (evDef(e).food ?? 0.6) * K.per / 2 * 1.15) + 20; };
  let snackT = 0;
  function autoSnacks(dt) {
    if (!(A.autoSnack ?? true) || (snackT -= dt) > 0) return; snackT = 1;
    if (!eventOn(S.day) || phase === 'out' || phase === 'done') return;
    let n = 0;
    while (A.snacks < snacksNeeded() && S.cash >= snackCost() + 500 && n < 20) { const c = snackCost(); S.cash -= c; A.snacks += SNACK_PACK; stats.snacks += c; n++; }
    if (n) { toast(`Ordered ${n * SNACK_PACK} snacks for ${money(n * snackCost())}`); game.refresh(); }
  }
  function buySnacks() { const c = snackCost(); if (S.cash < c) return `Snacks cost ${money(c)}`; S.cash -= c; A.snacks += SNACK_PACK; stats.snacks += c; game.refresh(); renderPanel(); return `${SNACK_PACK} snacks bought for ${money(c)}`; }
  function upgrade(u) {
    const U = UPS[u]; if (!U || A.up[u] || S.cash < U.cost || !crewReady() || (U.needs && !A.up[U.needs]) || (U.win && !A.won)) return;
    S.cash -= U.cost; A.up[u] = 1; if (u === 'donor') A.donors = 1; drawUps(); game.university?.()?.repaint?.(); toast(`${U.name} built`); game.refresh(); game.save(); renderPanel();
  }
  const lockReason = s => (!crewReady() && !GATE.includes(s.id) ? 'Hire the opening crew first' : '');
  function hire(sid) {
    const s = STAFF.find(x => x.id === sid), pr = s?.cost[A.staff[sid]];
    if (pr == null || S.cash < pr || lockReason(s)) return '';
    S.cash -= pr; A.staff[sid]++; game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the ${K.short}`;
  }
  function book(d, e) {
    const E = K.events[e]; if (!E || !canBook(d) || S.cash < E.fee || !crewReady()) return '';
    A.sched[d] = e; game.save(); renderPanel(); return `${E.name} booked for day ${d}`;
  }
  let autoT = 0;
  function managerTick(dt) {
    if (!A.staff.manager || !crewReady() || !Object.keys(K.events).length) return;
    autoT -= dt; if (autoT > 0) return; autoT = 3;
    for (let d = S.day + 1; d < S.day + WEEK; d++) if (canBook(d)) { const best = Object.entries(K.events).filter(([, E]) => S.cash >= E.fee + 5000).sort((a, b) => b[1].ticket * b[1].draw - a[1].ticket * a[1].draw)[0]; if (best) { book(d, best[0]); return; } }
  }

  // ---------- panel ----------
  const btn = (attr, pr, txt = money(pr)) => `<button class="hire" ${attr} ${S.cash < pr ? 'disabled' : ''}>${txt}</button>`;
  function renderPanel() {
    if (!$('team')) return;
    const l10 = T.results.slice(-10);
    $('team').innerHTML = `<div class="rrow"><span class="grow"><b>${K.team}</b></span><b>${T.wins}-${T.losses}</b></div>
      <div class="rsub">Last 10: ${l10.length ? l10.map(r => `<b style="color:${r === 'W' ? '#16a34a' : 'var(--coral, #e5484d)'}">${r}</b>`).join(' ') : 'no games yet'} &middot; win chance ${Math.round(winChance() * 100)}%${T.streak > 1 ? ` &middot; ${T.streak} wins in a row` : ''}</div>
      <div class="rsub">Home games every ${K.every} days &middot; ${today === 'game' && (phase === 'gates' || phase === 'live') ? 'game on now' : `next ${nextGame() ? `in ${nextGame()} day${nextGame() === 1 ? '' : 's'}` : 'today'}`}. Students pay ${money(K.student)}, city fans ${money(K.ticket)}.</div>
      <div class="rsub">${A.donors ? `<b>Donor suites open:</b> ${K.nDonor} suites at ${money(K.donor)} a game. After a home game a donor may give ${money(K.gift[0])}–${money(K.gift[1])}: ${Math.round((0.10 + 0.05 * Math.max(0, T.streak - 1)) * 100)}% now (+5% for every win in a row), once a week at most${A.lastGift != null ? `; last gift on day ${A.lastGift}` : ''}.` : 'Win a game to open the donor suites.'}</div>`
      + (id === 'cfootball' ? '<div class="rsub">The stadium lends the City Stars its training ground: +5% win chance at the Stadium.</div>' : '');
    const evs = Object.entries(K.events);
    if ($('events')) {
      const rows = [];
      for (let d = S.day; d < S.day + WEEK; d++) {
        const on = eventOn(d), label = d === S.day ? `Today (day ${d})` : `Day ${d}`;
        if (on) { const e = evDef(on); rows.push(`<div class="srow"><div class="grow"><b>${label}</b><div class="sub">${e.icon} ${e.name}${on === 'game' ? '' : ' · booked'}</div></div></div>`); continue; }
        if (!evs.length) { rows.push(`<div class="srow"><div class="grow"><b>${label}</b><div class="sub">${id === 'cfootball' ? 'Practice day' : 'Free'}</div></div></div>`); continue; }
        if (!canBook(d)) { rows.push(`<div class="srow"><div class="grow"><b>${label}</b><div class="sub">Too late to book today</div></div></div>`); continue; }
        const opts = evs.map(([eid, E]) => `<option value="${eid}" ${S.cash < E.fee ? 'disabled' : ''}>${E.icon} ${E.name} ($${(E.fee / 1000).toFixed(1)}k)</option>`).join('');
        rows.push(`<div class="srow"><div class="grow"><b>${label}</b><div class="sub"><select data-sel="${d}" style="width:100%;max-width:190px">${opts}</select></div></div>${crewReady() ? `<button class="hire" data-book="${d}">Book</button>` : '<span class="lockd">Crew first</span>'}</div>`);
      }
      $('events').innerHTML = rows.join('') + (evs.length ? `<div class="rsub">Book events on the days between home games. Each fee is paid on its day.</div>` : '<div class="rsub">The team practises between home games.</div>');
      $('events').querySelectorAll('[data-book]').forEach(b => b.onclick = () => { const d = +b.dataset.book, e = $('events').querySelector(`[data-sel="${d}"]`).value; toast(book(d, e) || 'Can\'t book that'); });
    }
    $('food').innerHTML = `<div class="rrow"><span class="grow">Snacks in stock</span><b>${A.snacks}</b></div>
      <div class="srow"><div class="grow"><b>Order ${SNACK_PACK} snacks</b><div class="sub">A group of fans pays ${money(K.food * K.per)}${whDeal() ? ' · 15% off through the Food Warehouse' : ''}</div></div>${btn('data-snack', snackCost(), `Buy &middot; ${money(snackCost())}`)}</div>
      <label class="srow" style="cursor:pointer"><input type="checkbox" data-auto ${(A.autoSnack ?? true) ? 'checked' : ''}> <span class="grow"><b>Order snacks automatically</b><div class="sub">On game days the stands are topped up to what the crowd needs</div></span></label>`;
    $('food').insertAdjacentHTML('beforeend', `<div class="rsub" style="margin-top:8px"><b>Partner deals</b></div>` + dealRows(game, A.deals, CO_DEALS, S.cash));
    $('food').querySelectorAll('[data-deal]').forEach(b => b.onclick = () => { const m = buyDeal(game, S, A.deals, CO_DEALS, b.dataset.deal); if (m) { toast(m); renderPanel(); } });
    $('food').querySelector('[data-auto]')?.addEventListener('change', e => { A.autoSnack = e.target.checked; game.save(); });
    $('food').querySelector('[data-snack]')?.addEventListener('click', () => toast(buySnacks()));
    const group = (title, kinds) => `<div class="rsub" style="margin-top:6px"><b>${title}</b></div>` + STAFF.filter(s => kinds.includes(s.kind)).map(s => {
      const n = A.staff[s.id], max = s.cost.length, pr = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind === 'boss' ? 'boss' : 'job'}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-hire="${s.id}"`, pr)}</div>`;
    }).join('');
    $('staff').innerHTML = group('Game-day crew', ['job', 'boss']) + group('Coaches: raise the win chance', ['team']) + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> ${crewLeft().join(', ')}. Games are forfeited without them.</div>` : '');
    $('staff').querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.hire); if (m) toast(m); });
    $('ups').innerHTML = Object.entries(UPS).map(([u, U]) => {
      const lock = !crewReady() ? 'Crew first' : U.needs && !A.up[U.needs] ? `${UPS[U.needs].name} first` : U.win && !A.won ? 'Needs a first win' : '';
      return `<div class="srow"><div class="grow"><b>${U.name}</b><div class="sub">${U.sub}${u === 'suites' ? ` &middot; ${K.nSuite} suites at ${money(K.suite)} a game` : u === 'donor' ? ` &middot; ${K.nDonor} suites at ${money(K.donor)} a game, donations ${money(K.gift[0])}–${money(K.gift[1])}` : ''}</div></div>${A.up[u] ? '<span class="hired">Done</span>' : lock ? `<span class="lockd">${lock}</span>` : btn(`data-up="${u}"`, U.cost)}</div>`;
    }).join('') + `<div class="rsub">${(capacity() * K.per).toLocaleString('en-US')} seats now (${(studentSeats() * K.per).toLocaleString('en-US')} for students). Each dot is a group of ${K.per} fans.</div>`;
    $('ups').querySelectorAll('[data-up]').forEach(b => b.onclick = () => upgrade(b.dataset.up));
    lastCash = S.cash;
  }
  const PHASE_TEXT = { idle: 'No game today', gates: 'Gates open: fans are arriving', live: 'Game on', out: 'Fans heading home', done: 'Over for today', cancelled: 'Cancelled' };
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('sum')) return;
    $('day').textContent = `Day ${S.day}`;
    $('stars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; full stands, short lines and wins raise it`;
    const inLine = GATES.reduce((a, g) => a + g.q.length, 0), seated = fans.filter(f => f.st === 'seat').length;
    const take = stats.tickets + stats.studentT + stats.donors + stats.suites + stats.food + stats.store + stats.ads + stats.tv + stats.gift;
    $('sum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${today ? `${evDef(today).icon} <b>${evDef(today).name}</b> &middot; ` : ''}${PHASE_TEXT[phase]}${phase === 'gates' || phase === 'live' ? ` &middot; ${seated} groups seated, ${inLine} at the gates` : ''}${take ? ` &middot; ${money(take)} today` : ''}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); }
  }

  // ---------- update ----------
  let active = false, dayWas = -1, startedDay = false;
  function update(dt) {
    clockT += dt;
    if (S.day !== dayWas) { dayWas = S.day; phase = 'idle'; today = null; startedDay = false; }
    const run = game.dayRunning?.() ?? true;
    if (run && !startedDay && frac() < OPEN + 0.05) { startedDay = true; startDay(); }
    else if (run && !startedDay) { startedDay = true; today = eventOn(S.day); if (today) { ev = evDef(today); phase = 'done'; stats.name = ev.name; stats.result = 'Missed: the day started without the venue'; } }
    else if (run && phase === 'idle' && !today && eventOn(S.day) && eventOn(S.day) !== 'game' && frac() < LAST_IN - 0.12) startDay();
    if (run) { eventTick(dt); gateTick(dt); serveFood(dt); for (const f of fans) fanTick(f, dt); fans = fans.filter(f => !f.done); managerTick(dt); autoSnacks(dt); }
    A.litter = Math.max(0, A.litter - dt * 0.12 * A.staff.janitor);
    if (!active) return;
    fieldTick(dt); fireTick(dt); drawDots();
    if (A.up.board) {
      if (today === 'game' && phase !== 'idle' && phase !== 'gates') paintBoard('', score[0], score[1], phase === 'live' ? 'LIVE' : 'FINAL');
      else paintBoard(today ? evDef(today).name.toUpperCase() : K.team.toUpperCase(), null, null, today ? PHASE_TEXT[phase] : `${T.wins}-${T.losses}`);
    }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) $('toast').hidden = true; }
    uiT -= 1 / 60; if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  drawUps();
  function enter() { active = true; drawUps(); renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; game.save(); }
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    if (s.events) {
      const fill = s.fans / Math.max(1, capacity() * K.per);
      const target = 2.8 + 1.4 * Math.min(1, fill) - Math.min(1, s.gaveUp / 20) - Math.min(0.8, s.lostFood / 30) - 0.4 * s.incidents - (s.dirty ? 0.5 : 0) + (A.up.board ? 0.2 : 0) + (today === 'game' && T.results.at(-1) === 'W' ? 0.3 : 0) + 0.15 * (A.staff.manager > 0);
      A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    }
    A.litter = Math.max(0, A.litter - 30 * A.staff.janitor);
    for (const d of Object.keys(A.sched)) if (+d <= S.day) delete A.sched[d];
    stats = freshStats();
    const rev = s.tickets + s.studentT + s.donors + s.suites + s.food + s.store + s.ads + s.tv + s.gift;
    return { rev, cost: s.fees + s.snacks, stars: A.stars, starsWas,
      flag: s.gaveUp > 10 ? 'Long lines at the gates: hire another ticket taker' : s.lostFood > 15 ? 'Fans gave up on food: more concession workers or snacks' : s.dirty ? 'The stands were dirty: another janitor' : '',
      lines: s.events || s.name ? [
        `${s.name}: ${s.result || ''}`,
        s.fans && `${s.fans.toLocaleString('en-US')} fans (${s.students.toLocaleString('en-US')} students) · tickets ${money(s.tickets + s.studentT)}, food ${money(s.food)}${s.store ? `, jerseys ${money(s.store)}` : ''}${s.donors ? `, donor suites ${money(s.donors)}` : ''}${s.ads + s.tv ? `, ads and TV ${money(s.ads + s.tv)}` : ''}`,
        s.gift && `<b>A donor gave ${money(s.gift)}!</b>`,
        s.donorsOpen && 'First win: Donor suites can now be built (Upgrades)',
        s.suites && `Luxury suites ${money(s.suites)}`,
        (s.gaveUp || s.lostFood) && `${s.gaveUp ? `${s.gaveUp} groups gave up at the gates` : ''}${s.gaveUp && s.lostFood ? ' · ' : ''}${s.lostFood ? `${s.lostFood} groups went without food` : ''}`,
        s.incidents && 'A scuffle in the stands',
      ] : [`No game today: the ${K.team} play in ${nextGame()} day${nextGame() === 1 ? '' : 's'}`] };
  }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    if (eventOn(S.day) && A.snacks < 40 && !(A.autoSnack ?? true)) return { text: 'Game today and the stands are nearly out of snacks', bad: true };
    const inLine = GATES.reduce((a, g) => a + g.q.length, 0);
    if (inLine > 25) return { text: `${inLine} groups waiting at the gates: hire another ticket taker`, bad: false };
    return null;
  }
  const summary = () => `${K.team} ${T.wins}-${T.losses} · ${A.stars.toFixed(1)}★ · next game ${nextGame() ? `in ${nextGame()} day${nextGame() === 1 ? '' : 's'}` : 'today'}`;
  return { buys: () => [...Object.keys(UPS).map(id => !!A.up[id]), ...CO_DEALS.map(d => !!A.deals[d.id]), ...STAFF.map(s => s.cost[A.staff[s.id] || 0] == null)], title: K.title, peek: () => stats, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, wages: () => STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0), nightly, alert, closeOut, busy: () => fans.length, crewReady,
    form, summary, gameToday: () => isGame(S.day),
    _t: { A, T, fans: () => fans, phase: () => phase, stats: () => stats, upgrade, buySnacks, winChance, capacity, demand, book, donateChance },
    zoom: 1.3, fit: [W2 * 2 + 30, H2 * 2 + 24], center: new THREE.Vector3(0, 0, 4), cam: CAM };
}
