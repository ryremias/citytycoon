import * as THREE from 'three';
import { bakeStatic } from './bake.js';
import { popText, mergePop } from './pop.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit } from './kit.js';

// City Transit: Central Station is the screen. Riders come in off the street, pay at the gates, then wait for a tram at
// the street stop or go down the escalator to the metro platform below. Trams and trains run on a timer, each needing a
// driver. Stations at the big attractions bring them extra visitors (see boost), and every rider pays a fare.
export const STATIONS = [
  { id: 'aquarium', name: 'Aquarium' }, { id: 'theater', name: 'Movie Theater' }, { id: 'stadium', name: 'Stadium' },
  { id: 'zoo', name: 'Zoo' }, { id: 'mall', name: 'Shopping Mall' },
  { id: 'university', name: 'University' }, { id: 'airport', name: 'Airport' },
  { id: 'cruise', name: 'Harbor' }, { id: 'themepark', name: 'Theme Park' },
];
export const TR_STAFF = [
  { id: 'driver', name: 'Tram driver', role: 'Drives one tram. The first one opens the station', cost: [1200, 2200, 3800], wage: 35, kind: 'job' },
  { id: 'attendant', name: 'Station attendant', role: 'Works a ticket gate. The first one opens the station', cost: [900, 1800, 3000], wage: 25, kind: 'job' },
  { id: 'operator', name: 'Train operator', role: 'Drives one metro train', cost: [2200, 3800, 6000], wage: 50, kind: 'job' },
  { id: 'mech', name: 'Maintenance crew', role: 'Repairs worn trams and trains on their own, for free', cost: [4500, 7500], wage: 50, kind: 'job' },
  { id: 'inspector', name: 'Fare inspector', role: 'Without one, about 1 rider in 8 slips through without paying', cost: [3800], wage: 40, kind: 'support' },
  { id: 'dispatcher', name: 'Dispatcher', role: 'Support: at rush hour the trams and trains run closer together', cost: [6000], wage: 60, kind: 'support' },
  { id: 'manager', name: 'Manager', role: 'Keeps the station moving: gates 10% faster, a better rating', cost: [10000], wage: 100, kind: 'boss' },
];
const GATE = ['driver', 'attendant'];
const FARE = { tram: 5, metro: 8 };
const TRAM_COST = [22000, 38000], TRAIN_COST = [60000, 90000], REPAIR = 400, WEAR = 3;
const STOP_COST = [38000, 52000, 75000, 105000, 142000], METRO_STOP = 90000;
const BOOST = { 1: 0.1, 2: 0.2 }; // extra visitors at a venue with a tram stop / a metro station
const UPS = {
  metro: { name: 'Metro line', cost: 180000, sub: 'Dig the metro: the underground platform opens with one train. Metro riders pay $8, and stations can be upgraded to metro stations' },
  tap: { name: 'Tap-to-ride cards', cost: 30000, sub: 'The gates work twice as fast, so the line moves' },
  long: { name: 'Longer platforms', cost: 38000, sub: 'More riders fit on each platform, and every tram and train carries more' },
  express: { name: 'Express metro', cost: 75000, needs: 'metro', sub: 'More riders choose the metro, and 15% more riders overall' },
  doors: { name: 'Platform screen doors', cost: 52000, needs: 'metro', sub: 'Faster boarding at both platforms, and a better rating' },
  night: { name: 'Night service', cost: 45000, sub: 'Trains run after closing: 15% extra fares at the end of each day' },
  news: { name: 'Newsstand', cost: 12000, sub: 'A newsstand by the gates: about 1 rider in 4 buys a paper ($3)' },
  coffee: { name: 'Coffee cart', cost: 18000, sub: 'A coffee cart on the plaza: about 1 rider in 3 buys a coffee ($4)' },
};
// the layout: street in front (z > 4), the plaza and gates in the middle, the metro pit behind (z < -2, floor at y = -4)
const ROAD_Z = 10, TRAM_PLAT_Z = 6.9, GATE_Z = 1.4, GATE_X = [-2.4, 0, 2.4];
const PIT_Y = -4, MET_Z = -11.6, MET_PLAT = [-9.6, -3.2];
const ESC_TOP = new THREE.Vector3(-1.2, 0, -1.6), ESC_BOT = new THREE.Vector3(-1.2, PIT_Y, -6.4);
const UP_TOP = new THREE.Vector3(1.2, 0, -1.6), UP_BOT = new THREE.Vector3(1.2, PIT_Y, -6.4);
const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7, 0x14b8a6, 0xf472b6, 0x64748b, 0xfde047, 0x0ea5e9];

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

export function createTransit(game) {
  const S = game.state;
  S.transit = { staff: {}, up: {}, st: {}, trams: 1, trains: 0, wearT: [100], wearM: [], ...(S.transit || {}) };
  const A = S.transit;
  A.stars ??= 2.5; A.q ??= 1;
  for (const s of TR_STAFF) A.staff[s.id] ??= 0;
  const crewReady = () => GATE.every(id => A.staff[id] > 0);
  const isUnl = id => !!game.isUnlocked?.(id);
  const tramStops = () => STATIONS.filter(s => A.st[s.id] >= 1).length;
  const metroStops = () => STATIONS.filter(s => A.st[s.id] === 2).length;
  const working = (wear, n) => wear.slice(0, n).map((w, i) => [w, i]).filter(([w]) => w > 0).map(([, i]) => i);
  const runningTrams = () => working(A.wearT, A.trams).slice(0, A.staff.driver);
  const runningTrains = () => (A.up.metro ? working(A.wearM, A.trains).slice(0, A.staff.operator) : []);
  const dayOn = () => game.dayRunning?.() ?? true;
  const doors = () => game.dayInfo?.()?.doors ?? true;
  const frac = () => game.dayInfo?.()?.frac ?? 0.5;
  const platCap = kind => (kind === 'tram' ? 24 : 40) * (A.up.long ? 1.5 : 1);
  const carCap = kind => Math.round((kind === 'tram' ? 20 : 34) * (A.up.long ? 1.4 : 1));

  // ---------- the scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe3ee);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa5b1, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(10, 26, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const k = makeKit(false);
  const world = new THREE.Group(); scene.add(world);
  const hits = [];
  const addHit = (w, h, d, x, y, z, act) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z); m.userData.act = act; world.add(m); hits.push(m); return m;
  };

  (function build() {
    // the street, the tram rails and the far sidewalk with its row of buildings
    k.S.box(world, 70, 0.3, 5, 0x4b5563, 0, -0.32, ROAD_Z, { edges: false }).castShadow = false;
    for (const dz of [-0.45, 0.45]) k.S.box(world, 70, 0.04, 0.12, C.steel, 0, -0.02, ROAD_Z + dz, { edges: false }).castShadow = false;
    for (let x = -34; x < 35; x += 4) k.S.box(world, 1.8, 0.02, 0.12, 0xf8fafc, x, -0.01, ROAD_Z + 2.0, { edges: false }).castShadow = false;
    k.S.box(world, 70, 0.3, 3, 0xd1d5db, 0, -0.3, ROAD_Z + 4, { edges: false }).castShadow = false;
    for (let x = -30; x <= 30; x += 7.5) k.S.tree(world, x, ROAD_Z + 4.2, 0.8);
    k.S.box(world, 70, 0.3, 6, 0xd1d5db, 0, -0.3, -18.5, { edges: false }).castShadow = false;
    [[-24, 0xfca5a5, 5], [-15, 0xfde68a, 7], [-6, 0xbfdbfe, 4.5], [4, 0xc7d2fe, 6], [13, 0xbbf7d0, 5], [23, 0xfed7aa, 7.5]].forEach(([x, col, h]) => {
      // the city skyline behind the station, so nothing stands between you and the platforms
      k.S.box(world, 8, h + 4, 4, col, x, 0, -19);
      for (let fx = -2.5; fx <= 2.5; fx += 2.5) for (let fy = 1.2; fy < h + 3.4; fy += 1.6) k.S.box(world, 1.1, 0.8, 0.06, C.glass, x + fx, fy, -16.96, { edges: false });
    });
    // the plaza and the near sidewalk
    k.S.box(world, 70, 0.3, 5.4, 0xe5e7eb, 0, -0.3, 5.0, { edges: false }).castShadow = false;
    k.S.box(world, 38, 0.3, 5.0, 0xd6cfc4, 0, -0.3, 0.2, { edges: false }).castShadow = false;
    for (const x of [-26, -21, 21, 26]) k.S.tree(world, x, 1.5, 1.1);
    // the tram stop: a raised platform with a shelter
    k.S.box(world, 14, 0.25, 2.2, 0xcbd5e1, 0, 0, TRAM_PLAT_Z + 0.6);
    k.S.box(world, 14, 0.06, 0.16, 0xfacc15, 0, 0.25, TRAM_PLAT_Z + 1.62, { edges: false });
    for (const x of [-5, 5]) k.S.box(world, 0.16, 2.6, 0.16, 0x166534, x, 0.25, TRAM_PLAT_Z);
    k.S.box(world, 11, 0.16, 1.6, 0x16a34a, 0, 2.85, TRAM_PLAT_Z + 0.2);
    k.sign(world, 'TRAM · GREEN LINE', 4.2, 0.55, 0, 3.05, TRAM_PLAT_Z + 1.0, { bg: '#166534', fg: '#ffffff' });
    // the station hall: a glass canopy over the gates
    k.S.box(world, 30, 0.3, 0.3, 0x334155, 0, 4.0, -1.4);
    for (const x of [-14.8, -5, 5, 14.8]) k.S.box(world, 0.3, 4.0, 0.3, 0x334155, x, 0, -1.4);
    k.sign(world, 'CENTRAL STATION', 9, 1.1, 0, 4.3, -1.3, { bg: '#1e3a8a', fg: '#ffffff' });
    // the gates
    for (const x of GATE_X) { k.S.box(world, 0.5, 1.1, 1.0, 0x94a3b8, x - 0.9, 0, GATE_Z); k.S.box(world, 0.5, 1.1, 1.0, 0x94a3b8, x + 0.9, 0, GATE_Z); }
    k.S.box(world, 3.2, 1.1, 1.0, 0x94a3b8, -5.6, 0, GATE_Z); k.S.box(world, 3.2, 1.1, 1.0, 0x94a3b8, 5.6, 0, GATE_Z);
    // the metro pit: back and side walls, the platform, the track bed, and a glass rail along the front edge
    k.S.box(world, 38, 0.3, 12.6, 0x52525b, 0, PIT_Y - 0.6, -8.3, { edges: false });
    k.S.box(world, 38, 0.6, 6.4, 0xd4d4d8, 0, PIT_Y - 0.6, (MET_PLAT[0] + MET_PLAT[1]) / 2, { edges: false });
    k.S.box(world, 38, 0.04, 0.2, 0xfacc15, 0, PIT_Y, MET_PLAT[0] + 0.1, { edges: false });
    for (const dz of [-0.5, 0.5]) k.S.box(world, 38, 0.06, 0.12, C.steel, 0, PIT_Y - 0.3, MET_Z + dz, { edges: false });
    k.S.box(world, 38.6, 4.6, 0.3, 0xe0f2fe, 0, PIT_Y - 0.6, -14.6);
    for (const x of [-19.2, 19.2]) k.S.box(world, 0.3, 4.6, 12.6, 0xe0f2fe, x, PIT_Y - 0.6, -8.3);
    for (let x = -16; x <= 16; x += 8) k.S.box(world, 4.2, 1.6, 0.08, [0xfca5a5, 0xfde68a, 0x93c5fd, 0xa7f3d0, 0xf9a8d4][((x + 16) / 8) % 5], x, PIT_Y + 0.8, -14.42, { edges: false });
    k.sign(world, 'CENTRAL · BLUE LINE', 6, 0.8, 0, PIT_Y + 2.8, -14.4, { bg: '#1d4ed8', fg: '#ffffff' });
    k.S.box(world, 38, 0.9, 0.08, C.glass, 0, 0, -2.0, { edges: false });
    // the escalators down and up
    for (const [top, bot, col] of [[ESC_TOP, ESC_BOT, 0x475569], [UP_TOP, UP_BOT, 0x64748b]]) {
      const len = top.distanceTo(bot), g = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, len), new THREE.MeshLambertMaterial({ color: col }));
      g.position.copy(top).add(bot).multiplyScalar(0.5); g.lookAt(bot.x, bot.y + 0.0, bot.z); g.position.y -= 0.1;
      world.add(g);
    }
    k.sign(world, 'METRO ↓', 1.8, 0.45, -1.2, 2.1, -1.5, { bg: '#1d4ed8', fg: '#ffffff' });
    addHit(15, 3, 3, 0, 1.2, TRAM_PLAT_Z + 0.6, { type: 'tram', x: 0, z: TRAM_PLAT_Z + 0.6 });
    addHit(38, 3, 7, 0, PIT_Y + 1, -6.4, { type: 'metro', x: 0, z: -6.4, y: PIT_Y });
    addHit(9, 2, 2, 0, 0.8, GATE_Z, { type: 'gates', x: 0, z: GATE_Z });
    // the depot, where the maintenance crew works
    k.S.box(world, 5, 3, 3.4, 0x78716c, 26, 0, 1.0);
    k.sign(world, 'DEPOT', 2.2, 0.5, 26, 3.1, 2.75, { bg: '#44403c', fg: '#facc15' });
    addHit(5, 3, 3.4, 26, 1.5, 1.0, { type: 'depot', x: 26, z: 1.0 });
    // the Bus Station link at the left end
    k.sign(world, '← BUS STATION', 3.4, 0.55, -24, 2.2, 3.0, { bg: '#b45309', fg: '#ffffff' });
    k.S.box(world, 0.14, 2.2, 0.14, 0x334155, -24, 0, 2.9);
  })();
  // the departures board over the gates: painted on a canvas
  const boardC = document.createElement('canvas'); boardC.width = 512; boardC.height = 160;
  const boardTex = new THREE.CanvasTexture(boardC); boardTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.0), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(0, 2.9, -1.2); world.add(board);
  addHit(6.4, 2, 0.4, 0, 2.9, -1.2, { type: 'board', x: 0, z: -0.8 });
  let boardWas = '';
  function paintBoard() {
    const rows = [['TRAM', lines.tram], ['METRO', lines.metro]].map(([n, l]) => {
      const run = l.kind === 'tram' ? runningTrams().length : runningTrains().length;
      const t = !run ? (l.kind === 'metro' && !A.up.metro ? 'NOT BUILT' : 'NO SERVICE') : l.ph === 'dwell' ? 'BOARDING' : l.ph === 'in' ? 'ARRIVING' : `${Math.max(1, Math.ceil(l.t))} s`;
      const dest = STATIONS.filter(s => A.st[s.id] >= (l.kind === 'tram' ? 1 : 2)).map(s => s.name.replace('Movie ', '').replace('Shopping ', '')).join(' · ') || 'City loop';
      return [n, t, dest];
    });
    const key = rows.flat().join('|');
    if (key === boardWas) return;
    boardWas = key;
    const x = boardC.getContext('2d');
    x.fillStyle = '#0f172a'; x.fillRect(0, 0, 512, 160);
    x.font = 'bold 30px monospace'; x.textBaseline = 'middle';
    rows.forEach(([n, t, d], i) => {
      const y = 44 + i * 70;
      x.fillStyle = i ? '#60a5fa' : '#4ade80'; x.fillText(n, 16, y);
      x.fillStyle = '#facc15'; x.textAlign = 'right'; x.fillText(t, 496, y); x.textAlign = 'left';
      x.fillStyle = '#e2e8f0'; x.font = 'bold 20px monospace'; x.fillText(d.slice(0, 40), 16, y + 26); x.font = 'bold 30px monospace';
    });
    boardTex.needsUpdate = true;
  }
  // the shops, shown once bought
  const news = new THREE.Group(); world.add(news);
  k.box(news, 2.2, 1.6, 1.4, 0x1e40af, -9.5, 0, 2.4); k.box(news, 2.4, 0.2, 1.6, 0xfacc15, -9.5, 1.6, 2.4);
  k.sign(news, 'NEWS', 1.4, 0.36, -9.5, 2.0, 3.2, { bg: '#1e40af', fg: '#ffffff' });
  const coffee = new THREE.Group(); world.add(coffee);
  k.box(coffee, 1.8, 1.1, 1.0, 0x7c2d12, 9.5, 0, 2.4); k.cyl(coffee, 0.05, 0.05, 1.6, 0x334155, 9.5, 1.1, 2.4);
  k.cone(coffee, 1.3, 0.5, 0xf5f5f4, 9.5, 2.6, 2.4, 10);
  k.sign(coffee, 'COFFEE', 1.4, 0.34, 9.5, 1.3, 2.95, { bg: '#7c2d12', fg: '#ffffff' });
  const doorsG = new THREE.Group(); world.add(doorsG);
  for (let x = -17; x <= 17; x += 2.2) k.box(doorsG, 1.9, 1.8, 0.08, 0x93c5fd, x, PIT_Y, MET_PLAT[0] + 0.05, { edges: false });
  function drawUps() { news.visible = !!A.up.news; coffee.visible = !!A.up.coffee; doorsG.visible = !!A.up.doors; pit.visible = true; }
  const pit = new THREE.Group(); world.add(pit);
  // a "dig here" cover over the platform until the metro line is built
  const cover = new THREE.Group(); world.add(cover);
  k.box(cover, 38, 0.2, 12.4, 0xa8a29e, 0, -0.2, -8.3, { edges: false });
  k.sign(cover, 'METRO LINE · COMING SOON', 8, 1.0, 0, 0.01, -8.0, { bg: '#78716c', fg: '#ffffff' }).rotation.x = -Math.PI / 2;
  for (const x of [-12, 12]) { k.box(cover, 0.5, 0.9, 0.5, 0xf97316, x, 0, -4); k.box(cover, 0.5, 0.9, 0.5, 0xf97316, x, 0, -12); }

  // ---------- trams and trains ----------
  function vehicle(kind) {
    const g = new THREE.Group(), cars = kind === 'tram' ? 2 : 3, L = kind === 'tram' ? 5.2 : 6.4, col = kind === 'tram' ? 0x16a34a : 0x2563eb;
    for (let i = 0; i < cars; i++) {
      const x = (i - (cars - 1) / 2) * (L + 0.3);
      k.box(g, L, 2.3, 2.2, 0xf8fafc, x, 0.2, 0);
      k.box(g, L + 0.02, 0.5, 2.22, col, x, 0.3, 0, { edges: false });
      k.box(g, L - 0.6, 0.8, 2.24, C.glass, x, 1.3, 0, { edges: false });
      k.box(g, L + 0.02, 0.18, 2.22, col, x, 2.5, 0, { edges: false });
    }
    if (kind === 'tram') { k.box(g, 0.1, 1.4, 0.1, 0x334155, 0, 2.7, 0); k.box(g, 1.6, 0.06, 0.4, 0x334155, 0, 4.1, 0); }
    const drv = person(0x1e3a8a, 0x1e3a8a); scene.remove(drv); drv.position.set(((cars - 1) / 2) * (L + 0.3) + L / 2 - 0.8, 0.2, 0); drv.rotation.y = Math.PI / 2; g.add(drv);
    g.visible = false; world.add(g);
    return { g, len: cars * (L + 0.3), doors: [...Array(cars * 2)].map((_, j) => (Math.floor(j / 2) - (cars - 1) / 2) * (L + 0.3) + (j % 2 ? 1.4 : -1.4)) };
  }
  const lines = {
    tram: { kind: 'tram', v: null, ph: 'away', t: 4, x: -50, y: 0, z: ROAD_Z, who: -1, rr: 0 },
    metro: { kind: 'metro', v: null, ph: 'away', t: 6, x: -50, y: PIT_Y - 0.3, z: MET_Z, who: -1, rr: 0 },
  };
  const IN_T = 3, OUT_T = 3;
  const dwell = () => (A.up.doors ? 3.5 : 5);
  const rush = () => { const f = frac(); return Math.exp(-(((f - 0.22) / 0.08) ** 2)) + Math.exp(-(((f - 0.72) / 0.08) ** 2)); };
  const gap = kind => {
    const n = kind === 'tram' ? runningTrams().length : runningTrains().length;
    return (kind === 'tram' ? 20 : 18) / Math.max(1, n) * (A.staff.dispatcher && rush() > 0.4 ? 0.75 : 1);
  };
  function lineTick(l, dt) {
    const run = l.kind === 'tram' ? runningTrams() : runningTrains();
    if (!l.v) l.v = vehicle(l.kind);
    if (l.ph === 'away') {
      l.v.g.visible = false;
      if (!run.length || !crewReady()) return;
      l.t -= dt;
      if (l.t > 0) return;
      l.who = run[l.rr++ % run.length]; l.ph = 'in'; l.t = IN_T;
    }
    l.t -= dt;
    const e = Math.max(0, l.t) / (l.ph === 'in' ? IN_T : OUT_T);
    if (l.ph === 'in') { l.x = -45 * e * e; if (l.t <= 0) { l.ph = 'dwell'; l.t = dwell(); arrive(l); } }
    else if (l.ph === 'dwell') { l.x = 0; if (l.t <= 0) { l.ph = 'out'; l.t = OUT_T; depart(l); } }
    else if (l.ph === 'out') { l.x = 45 * (1 - e) * (1 - e); if (l.t <= 0) { l.ph = 'away'; l.t = Math.max(2, gap(l.kind) - IN_T - dwell() - OUT_T); } }
    l.v.g.visible = active;
    l.v.g.position.set(l.x, l.y, l.z);
  }
  // a tram or train pulls in: people get off, and whoever is waiting walks to a door
  function arrive(l) {
    const n = Math.min(8, Math.round(Math.random() * (2 + (l.kind === 'tram' ? tramStops() : metroStops()) * 1.4)));
    if (doors()) for (let i = 0; i < n; i++) alight(l);
    const cap = carCap(l.kind);
    const wait = riders.filter(r => r.st === 'wait' && r.mode === l.kind).sort((a, b) => b.wait - a.wait).slice(0, cap);
    wait.forEach((r, i) => { r.st = 'board'; const dx = l.v.doors[i % l.v.doors.length]; r.path = [V(dx, l.kind === 'tram' ? ROAD_Z - 1.0 : MET_Z + 1.0, l.kind === 'tram' ? 0.25 : PIT_Y)]; });
    stats.trips++;
  }
  function depart(l) {
    for (const r of riders) if (r.st === 'board' && r.mode === l.kind) { r.done = true; stats.rode++; }
    const wear = l.kind === 'tram' ? A.wearT : A.wearM;
    if (l.who >= 0) { wear[l.who] = Math.max(0, wear[l.who] - WEAR); if (wear[l.who] <= 0) toast(`${l.kind === 'tram' ? 'Tram' : 'Train'} ${l.who + 1} has broken down: repair it`); }
  }

  // ---------- people ----------
  function person(shirt, hat) {
    const g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, 0x334155, -0.14, 0, 0);
    k.S.box(body, 0.22, 0.8, 0.26, 0x334155, 0.14, 0, 0);
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0);
    if (hat != null) k.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    bakeStatic(body);
    g.userData.body = body;
    scene.add(g);
    return g;
  }
  let riders = [];
  const MAX_RIDERS = 80;
  const freshStats = () => ({ riders: 0, tramF: 0, metroF: 0, shop: 0, dodged: 0, gaveUp: 0, rode: 0, trips: 0, repairs: 0, repairsN: 0, night: 0, turned: 0 });
  let stats = freshStats();
  const ends = () => (Math.random() < 0.5 ? -30 : 30);
  function spawnRider(fromBus) {
    const x = fromBus ? -30 : ends(), z = 4.4 + Math.random() * 1.2;
    const r = { mesh: person(SHIRTS[(Math.random() * SHIRTS.length) | 0]), st: 'toQ', path: [], wait: 0, size: 1 + (Math.random() < 0.45 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0), mode: null, done: false, speed: 3.6 + Math.random() * 0.8 };
    r.mesh.position.set(x, 0, z);
    r.mesh.visible = active;
    riders.push(r);
  }
  function alight(l) {
    const dx = l.v.doors[(Math.random() * l.v.doors.length) | 0];
    const r = { mesh: person(SHIRTS[(Math.random() * SHIRTS.length) | 0]), st: 'out', path: [], wait: 0, size: 1, mode: l.kind, done: false, speed: 3.8 };
    if (l.kind === 'tram') { r.mesh.position.set(dx, 0.25, ROAD_Z - 1.2); r.path = [V(dx, 5, 0), V(ends(), 4.6 + Math.random())]; }
    else { r.mesh.position.set(dx, PIT_Y, MET_Z + 1.2); r.path = [V(UP_BOT.x, UP_BOT.z, PIT_Y), UP_TOP.clone(), V(UP_TOP.x + 3, 3.8, 0), V(ends(), 4.6 + Math.random())]; }
    r.mesh.visible = active;
    riders.push(r);
  }
  const qSpot = i => V(0.6 + (i % 14) * 0.75, 3.1 + Math.floor(i / 14) * 0.7);
  const queue = [];
  const gates = [null, null, null];
  function platSpot(kind, i) {
    if (kind === 'tram') return V(-5.4 + (i % 14) * 0.8, TRAM_PLAT_Z + 0.2 + Math.floor(i / 14) * 0.7, 0.25);
    return V(-15 + (i % 30) * 1.0, -4.0 - Math.floor(i / 30) * 1.1, PIT_Y);
  }
  const onPlat = kind => riders.filter(r => r.mode === kind && (r.st === 'toPlat' || r.st === 'wait')).length;
  function chooseMode() {
    const t = runningTrams().length > 0, m = runningTrains().length > 0;
    if (!t && !m) return null;
    if (!m) return 'tram';
    if (!t) return 'metro';
    const pm = Math.min(0.9, 0.35 + 0.1 * metroStops() + (A.up.express ? 0.1 : 0));
    return Math.random() < pm ? 'metro' : 'tram';
  }
  const gateTime = () => (A.up.tap ? 0.45 : 0.9) * (A.staff.manager ? 0.9 : 1);
  function riderTick(r, dt) {
    if (r.st === 'toQ') {
      const i = queue.indexOf(r);
      if (i < 0) { if (queue.length >= 28 || !doors()) { if (doors()) stats.turned++; leave(r, false); return; } queue.push(r); }
      r.path = [qSpot(queue.indexOf(r))];
    } else if (r.st === 'gate') {
      // the gate starts on a rider as they step up, so the walk from the line overlaps the tap
      r.t -= dt; if (walk(r, dt) && r.t <= 0) passGate(r);
      return;
    } else if (r.st === 'wait') {
      r.wait += dt;
      if (r.wait > 50) { stats.gaveUp++; leave(r, true); popup(r.mesh.position, 'Gave up waiting', 'bad'); return; }
    }
    walk(r, dt);
    if (r.st === 'toPlat' && !r.path.length) r.st = 'wait';
    if (r.st === 'out' && !r.path.length) r.done = true;
    if (r.st === 'board' && !r.path.length) r.mesh.visible = false;
  }
  function passGate(r) {
    gates[r.gate] = null;
    const mode = chooseMode();
    if (!mode || onPlat(mode) >= platCap(mode)) { stats.turned++; leave(r, true); popup(r.mesh.position, mode ? 'Platform full' : 'No service', 'bad'); return; }
    r.mode = mode;
    const dodge = !A.staff.inspector && Math.random() < 0.125;
    if (dodge) stats.dodged++;
    else {
      const pay = FARE[mode] * r.size;
      S.cash += pay; stats[mode === 'tram' ? 'tramF' : 'metroF'] += pay; if (!active) bgCash += pay;
      popup(r.mesh.position, `+${money(pay)}`, 'good');
    }
    if (A.up.news && Math.random() < 0.25) { S.cash += 3; stats.shop += 3; }
    if (A.up.coffee && Math.random() < 0.33) { S.cash += 4; stats.shop += 4; }
    stats.riders += r.size;
    const spot = platSpot(mode, onPlat(mode));
    r.st = 'toPlat'; r.wait = 0;
    r.path = mode === 'tram' ? [V(r.mesh.position.x, 4.6), spot] : [V(ESC_TOP.x, ESC_TOP.z + 0.6), ESC_TOP.clone(), ESC_BOT.clone(), spot];
  }
  function leave(r, walkOut) {
    const qi = queue.indexOf(r); if (qi >= 0) queue.splice(qi, 1);
    if (r.gate != null && gates[r.gate] === r) gates[r.gate] = null;
    if (!walkOut) { r.done = true; return; }
    const p = r.mesh.position;
    r.st = 'out';
    r.path = p.y < -1 ? [UP_BOT.clone(), UP_TOP.clone(), V(UP_TOP.x + 3, 3.8, 0), V(ends(), 4.8)] : [V(p.x, 4.8), V(ends(), 4.8)];
  }
  function gateTick() {
    for (let g = 0; g < Math.min(3, A.staff.attendant); g++) {
      if (gates[g] || !queue.length) continue;
      const r = queue.shift();
      gates[g] = r; r.gate = g; r.st = 'gate'; r.t = gateTime(); r.path = [V(GATE_X[g], GATE_Z + 1.0), V(GATE_X[g], GATE_Z)];
    }
  }
  function walk(r, dt) {
    if (!r.path.length) { r.mesh.userData.body.position.y = 0; return true; }
    const m = r.mesh.position, t = r.path[0];
    const d = m.distanceTo(t), s = r.speed * dt;
    if (d <= s) { m.copy(t); r.path.shift(); }
    else { const dx = t.x - m.x, dz = t.z - m.z; m.lerp(t, s / d); if (Math.abs(dx) + Math.abs(dz) > 0.01) r.mesh.rotation.y = Math.atan2(dx, dz); }
    if (active) r.mesh.userData.body.position.y = r.path.length ? Math.abs(Math.sin(clockT * 11 + r.speed)) * 0.06 : 0;
    return !r.path.length;
  }
  function removeDone() {
    if (!riders.some(r => r.done)) return;
    riders = riders.filter(r => { if (r.done) { scene.remove(r.mesh); return false; } return true; });
  }

  // ---------- staff ----------
  const team = { attendant: [], inspector: [], mech: [], manager: [], dispatcher: [] };
  const LOOK = { attendant: [0x1e3a8a, 0xdc2626], inspector: [0x0f172a, 0x0f172a], mech: [0xf97316, 0x1f2937], manager: [0x1f2937, null], dispatcher: [0x334155, null] };
  function spawnStaff(id) {
    if (!team[id]) return;
    const n = team[id].length;
    const home = id === 'attendant' ? V(GATE_X[n] + 0.9, GATE_Z - 1.0) : id === 'inspector' ? V(-8, -5, PIT_Y) : id === 'mech' ? V(24.2 - n * 1.2, 3.3) : id === 'dispatcher' ? V(12, -0.6) : V(-12, -0.4);
    const a = { id, mesh: person(...LOOK[id]), home, path: [], t: Math.random() * 5, speed: 2.6 };
    a.mesh.position.copy(home);
    if (id === 'manager') { const tag = label('Manager', 'ytag mgr'); tag.position.set(0, 2.8, 0); a.mesh.add(tag); }
    team[id].push(a);
  }
  for (const s of TR_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  function staffTick(dt) {
    // the inspector patrols the metro platform (or the tram stop before there is a metro), the manager walks the plaza
    for (const a of team.inspector) {
      if (walk(a, dt) && (a.t -= dt) <= 0) { a.t = 3 + Math.random() * 3; a.path = [A.up.metro ? V(-14 + Math.random() * 28, -4.5 - Math.random() * 3, PIT_Y) : V(-5 + Math.random() * 10, 4.4)]; }
    }
    for (const a of team.manager) if (walk(a, dt) && (a.t -= dt) <= 0) { a.t = 4 + Math.random() * 4; a.path = [V(-12 + Math.random() * 24, -0.6 + Math.random() * 2.4)]; }
    for (const a of [...team.attendant, ...team.mech, ...team.dispatcher]) walk(a, dt);
  }
  // the maintenance crew fixes the most worn vehicle that is off the line
  let mechT = 0;
  function mechTick(dt) {
    if (!A.staff.mech || (mechT -= dt) > 0) return;
    mechT = 8 / A.staff.mech;
    const cands = [...A.wearT.slice(0, A.trams).map((w, i) => ['tram', i, w]), ...A.wearM.slice(0, A.trains).map((w, i) => ['metro', i, w])]
      .filter(([kind, i, w]) => w < 45 && !(lines[kind].ph !== 'away' && lines[kind].who === i)).sort((a, b) => a[2] - b[2]);
    if (cands[0]) { const [kind, i] = cands[0]; (kind === 'tram' ? A.wearT : A.wearM)[i] = 100; stats.repairsN++; renderPanel(); }
  }
  function repair(kind, i) {
    const wear = kind === 'tram' ? A.wearT : A.wearM;
    if (wear[i] == null || wear[i] >= 100) return '';
    if (S.cash < REPAIR) return `A repair costs ${money(REPAIR)}`;
    S.cash -= REPAIR; stats.repairs += REPAIR; stats.repairsN++; wear[i] = 100;
    game.refresh(); renderPanel();
    return `${kind === 'tram' ? 'Tram' : 'Train'} ${i + 1} repaired`;
  }

  // ---------- how much the stations help the rest of the city ----------
  // a venue with a station gets more visitors while the line serving it runs
  function boost(id) {
    const s = A.st[id];
    if (!s || !crewReady()) return 1;
    const metroOk = s === 2 && runningTrains().length > 0, tramOk = runningTrams().length > 0;
    const pct = metroOk ? BOOST[2] : tramOk ? BOOST[1] : 0;
    return 1 + pct * A.q;
  }

  // ---------- input ----------
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.type === 'tram') toast(`Tram stop: ${onPlat('tram')} waiting · ${runningTrams().length} of ${A.trams} tram${A.trams > 1 ? 's' : ''} running`);
    else if (a.type === 'metro') toast(A.up.metro ? `Metro platform: ${onPlat('metro')} waiting · ${runningTrains().length} of ${A.trains} train${A.trains > 1 ? 's' : ''} running` : 'Build the Metro line (Upgrades) to open the platform below');
    else if (a.type === 'gates') toast(`${queue.length} in line at ${Math.min(3, A.staff.attendant)} gate${A.staff.attendant === 1 ? '' : 's'}${A.up.tap ? ' · tap-to-ride' : ''}`);
    else if (a.type === 'depot') toast(A.staff.mech ? 'The maintenance crew repairs worn trams and trains on their own' : 'The depot: hire a maintenance crew in Staff');
    else if (a.type === 'board') openTab('Lines');
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.92, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d4ed8, transparent: true, opacity: 0.9 }));
  ring.visible = false; scene.add(ring);
  function hover(hit) { const a = hit?.userData.act; ring.visible = !!a; if (a) ring.position.set(a.x, (a.y ?? 0) + 0.05, a.z); }

  // ---------- floating text, toasts ----------
  const pops = [];
  function popup(pos, text, cls) { text = popText(text, cls); if (text == null || !active || mergePop(pops, pos, text)) return;
    const o = label(text, `pop ${cls}`); o.position.set(pos.x, pos.y + 2.6, pos.z); scene.add(o); pops.push({ o, t: 1.3 }); }
  const toastEl = document.getElementById('trtoast');
  let toastT = 0;
  function toast(msg) { if (!toastEl || !msg) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  function openTab(name) { const nav = $('trp')?.querySelector('nav.ptabs'); [...(nav?.children || [])].find(b => b.textContent === name)?.click(); }
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const lockReason = s => (!crewReady() && !GATE.includes(s.id) ? 'Hire a tram driver and an attendant first'
    : s.id === 'driver' && A.staff.driver >= A.trams ? 'Buy another tram first'
    : s.id === 'operator' && !A.up.metro ? 'Needs the Metro line'
    : s.id === 'operator' && A.staff.operator >= A.trains ? 'Buy another train first'
    : s.id === 'manager' && !['driver', 'attendant', 'mech', 'inspector', 'dispatcher'].every(x => A.staff[x] > 0) ? 'Hire the rest of the team first' : '');
  const stopCost = () => STOP_COST[Math.min(STOP_COST.length - 1, tramStops())];
  function wearRow(kind, i) {
    const w = Math.round((kind === 'tram' ? A.wearT : A.wearM)[i]);
    const crew = kind === 'tram' ? A.staff.driver > i : A.staff.operator > i;
    const st = w <= 0 ? 'broken down' : !crew ? `needs a ${kind === 'tram' ? 'tram driver' : 'train operator'}` : 'in service';
    return `<div class="srow"><div class="grow"><b>${kind === 'tram' ? 'Tram' : 'Train'} ${i + 1}</b><div class="sub">${st} &middot; condition ${w}%</div></div>${w < 80 ? btn(`data-trfix="${kind}:${i}"`, REPAIR, `Repair &middot; ${money(REPAIR)}`) : ''}</div>`;
  }
  function renderPanel() {
    if (!$('trlines')) return;
    const tCount = A.trams, mCount = A.trains;
    $('trlines').innerHTML = `<div class="rrow"><span class="grow"><b style="color:#16a34a">Green Tram Line</b> &middot; ${money(FARE.tram)} a rider</span><b>${runningTrams().length ? `every ${Math.round(gap('tram'))} s` : 'No service'}</b></div>`
      + [...Array(tCount)].map((_, i) => wearRow('tram', i)).join('')
      + (tCount < 3 ? `<div class="srow"><div class="grow"><b>Buy tram ${tCount + 1}</b><div class="sub">More trams, more often (each needs a driver)</div></div>${!crewReady() ? '<span class="lockd">Opening crew first</span>' : btn('data-trbuy="tram"', TRAM_COST[tCount - 1])}</div>` : '')
      + `<div class="rrow" style="margin-top:8px"><span class="grow"><b style="color:#1d4ed8">Blue Metro Line</b> &middot; ${money(FARE.metro)} a rider</span><b>${!A.up.metro ? 'Not built' : runningTrains().length ? `every ${Math.round(gap('metro'))} s` : 'No service'}</b></div>`
      + (A.up.metro ? [...Array(mCount)].map((_, i) => wearRow('metro', i)).join('') + (mCount < 3 ? `<div class="srow"><div class="grow"><b>Buy train ${mCount + 1}</b><div class="sub">Each needs a train operator</div></div>${btn('data-trbuy="metro"', TRAIN_COST[mCount - 1])}</div>` : '')
        : '<div class="rsub">Build the Metro line in Upgrades to open the platform below.</div>')
      + `<div class="rsub">Each departure wears a vehicle a little; at 0% it stops until repaired. ${A.staff.mech ? 'Your maintenance crew repairs them on their own.' : 'A Maintenance crew (Staff) repairs them for free.'}</div>`;
    $('trlines').querySelectorAll('[data-trfix]').forEach(b => b.onclick = () => { const [kind, i] = b.dataset.trfix.split(':'); toast(repair(kind, +i)); });
    $('trlines').querySelectorAll('[data-trbuy]').forEach(b => b.onclick = () => toast(buyVehicle(b.dataset.trbuy)));

    $('trstations').innerHTML = STATIONS.map(s => {
      const lvl = A.st[s.id] || 0;
      let right;
      if (s.soon) right = '<span class="lockd">Coming soon</span>';
      else if (!isUnl(s.id)) right = `<span class="lockd">Unlock the ${s.name} first</span>`;
      else if (!crewReady()) right = '<span class="lockd">Opening crew first</span>';
      else if (lvl === 0) right = btn(`data-trst="${s.id}"`, stopCost(), `Tram stop &middot; ${money(stopCost())}`);
      else if (lvl === 1) right = A.up.metro ? btn(`data-trst="${s.id}"`, METRO_STOP, `Metro &middot; ${money(METRO_STOP)}`) : '<span class="hired">Tram stop</span>';
      else right = '<span class="hired">Metro station</span>';
      const sub = lvl === 2 ? `+${Math.round((boost(s.id) - 1) * 100)}% visitors (metro station)` : lvl === 1 ? `+${Math.round((boost(s.id) - 1) * 100)}% visitors (tram stop)${A.up.metro ? ' · a metro station doubles it' : ''}` : s.soon ? 'Opens when this venue is built' : 'Tram stop: +10% visitors · metro station: +20%';
      return `<div class="srow"><div class="grow"><b>${s.name}</b><div class="sub">${sub}</div></div>${right}</div>`;
    }).join('') + '<div class="rsub">Stations go at the city\'s big attractions. More stations also bring more riders to Central Station. The boost needs the line to be running, and drops if riders give up waiting.</div>';
    $('trstations').querySelectorAll('[data-trst]').forEach(b => b.onclick = () => toast(buildStation(b.dataset.trst)));

    $('trstaff').innerHTML = TR_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, price = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-trhire="${s.id}"`, price)}</div>`;
    }).join('') + (!crewReady() ? '<div class="rsub"><b>Opening crew:</b> a tram driver and a station attendant.</div>' : '');
    $('trstaff').querySelectorAll('[data-trhire]').forEach(b => b.onclick = () => toast(hire(b.dataset.trhire)));

    $('trups').innerHTML = Object.entries(UPS).map(([id, u]) => {
      const lock = !crewReady() ? 'Opening crew first' : u.needs && !A.up[u.needs] ? 'Needs the Metro line' : '';
      return `<div class="srow"><div class="grow"><b>${u.name}</b><div class="sub">${u.sub}</div></div>
        ${A.up[id] ? '<span class="hired">Done</span>' : lock ? `<span class="lockd">${lock}</span>` : btn(`data-trup="${id}"`, u.cost)}</div>`;
    }).join('');
    $('trups').querySelectorAll('[data-trup]').forEach(b => b.onclick = () => toast(upgrade(b.dataset.trup)));
    lastCash = S.cash;
  }
  function buyVehicle(kind) {
    const n = kind === 'tram' ? A.trams : A.trains, cost = (kind === 'tram' ? TRAM_COST : TRAIN_COST)[n - 1];
    if (cost == null || !crewReady() || (kind === 'metro' && !A.up.metro)) return '';
    if (S.cash < cost) return `It costs ${money(cost)}`;
    S.cash -= cost;
    if (kind === 'tram') { A.trams++; A.wearT[A.trams - 1] = 100; } else { A.trains++; A.wearM[A.trains - 1] = 100; }
    game.refresh(); game.save(); renderPanel();
    return `${kind === 'tram' ? 'Tram' : 'Train'} ${n + 1} bought: hire a ${kind === 'tram' ? 'tram driver' : 'train operator'} for it`;
  }
  function buildStation(id) {
    const s = STATIONS.find(x => x.id === id), lvl = A.st[id] || 0;
    if (!s || s.soon || !isUnl(id) || !crewReady() || lvl >= 2 || (lvl === 1 && !A.up.metro)) return '';
    const cost = lvl === 0 ? stopCost() : METRO_STOP;
    if (S.cash < cost) return `It costs ${money(cost)}`;
    S.cash -= cost; A.st[id] = lvl + 1;
    game.refresh(); game.save(); renderPanel(); paintBoard();
    return lvl === 0 ? `Tram stop built at the ${s.name}: +10% visitors there` : `Metro station opened at the ${s.name}: +20% visitors there`;
  }
  function upgrade(id) {
    const u = UPS[id];
    if (!u || A.up[id] || !crewReady() || (u.needs && !A.up[u.needs])) return '';
    if (S.cash < u.cost) return `It costs ${money(u.cost)}`;
    S.cash -= u.cost; A.up[id] = 1;
    if (id === 'metro') { A.trains = Math.max(1, A.trains); A.wearM[0] ??= 100; }
    drawUps(); drawPit();
    game.refresh(); game.save(); renderPanel();
    return id === 'metro' ? 'The metro is open: hire a train operator to run it' : `${u.name}: done`;
  }
  function hire(id) {
    const s = TR_STAFF.find(x => x.id === id);
    const price = s.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++;
    spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for City Transit`;
  }
  function drawPit() { cover.visible = !A.up.metro; }
  const jobs = () => TR_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) }));
  const wages = () => TR_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);
  // end of the city day: night service fares, then the rating moves halfway toward how today went
  function nightly() {
    if (A.up.night && crewReady()) { const extra = Math.round((stats.tramF + stats.metroF) * 0.15); S.cash += extra; stats.night = extra; }
    const s = { ...stats }, starsWas = A.stars;
    const total = s.rode + s.gaveUp + s.turned, lost = total ? (s.gaveUp + s.turned) / total : 0;
    A.q = Math.max(0.5, Math.min(1, 1 - lost * 1.5));
    const broken = [...A.wearT.slice(0, A.trams), ...A.wearM.slice(0, A.trains)].filter(w => w <= 0).length;
    const target = 2.6 + Math.min(1, s.rode / 150) - Math.min(1.2, lost * 3) - 0.3 * broken + (A.up.doors ? 0.2 : 0) + (A.staff.manager ? 0.15 : 0) + Math.min(0.5, 0.1 * tramStops());
    if (total) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    stats = freshStats();
    const fares = s.tramF + s.metroF;
    return { rev: fares + s.shop + s.night, cost: s.repairs, stars: A.stars, starsWas,
      flag: lost > 0.15 ? (s.turned > s.gaveUp ? 'Platforms were full or the line was down: more trams or trains' : 'Riders gave up waiting: more trams or trains, or a dispatcher') : broken ? 'A tram or train is broken down: repair it' : '',
      lines: [
        `${s.riders} riders · ${money(fares)} in fares${s.metroF ? ` (${money(s.metroF)} on the metro)` : ''}`,
        s.night && `${money(s.night)} from night service`,
        s.shop && `${money(s.shop)} at the newsstand and coffee cart`,
        (s.gaveUp || s.turned) && `${s.gaveUp + s.turned} gave up or were turned away`,
        s.dodged && `${s.dodged} rode without paying: hire a fare inspector`,
      ] };
  }
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('trsum')) return;
    $('trday').textContent = `Day ${S.day}`;
    $('trstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; frequent service, short waits and working vehicles raise it`;
    $('trsum').innerHTML = !crewReady() ? '<b style="color:var(--coral)">Hire your opening crew: a tram driver and a station attendant</b>'
      : `${stats.riders} riders today &middot; ${money(stats.tramF + stats.metroF)} in fares &middot; ${tramStops()} station${tramStops() === 1 ? '' : 's'}${rush() > 0.4 && dayOn() ? ' &middot; <b>rush hour</b>' : ''}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); }
  }

  // ---------- update ----------
  let active = false, clockT = 0, spawnAcc = 0, bgCash = 0, bgT = 0;
  function rate() {
    const base = 0.75 + 0.12 * tramStops() + 0.1 * metroStops() + (isUnl('busstation') ? 0.12 : 0);
    return base * (1 + 0.8 * rush()) * (0.6 + 0.12 * A.stars) * (A.up.express ? 1.15 : 1);
  }
  function update(dt) {
    clockT += dt;
    if (crewReady() && dayOn() && doors()) {
      spawnAcc += rate() * dt;
      while (spawnAcc >= 1) { spawnAcc--; if (riders.length < MAX_RIDERS) spawnRider(isUnl('busstation') && Math.random() < 0.15); }
    }
    gateTick();
    for (const r of riders) riderTick(r, dt);
    for (let i = 0; i < queue.length; i++) if (queue[i].st === 'toQ') queue[i].path = [qSpot(i)];
    removeDone();
    lineTick(lines.tram, dt); lineTick(lines.metro, dt);
    staffTick(dt); mechTick(dt);
    bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'City Transit'); bgCash = 0; }
    if (!active) return;
    paintBoard();
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= 1 / 60; p.o.position.y += 0.015; if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); } }
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  drawUps(); drawPit();
  function setVis(v) { for (const r of riders) r.mesh.visible = v && r.st !== 'board'; }
  function enter() { active = true; setVis(true); boardWas = ''; paintBoard(); renderPanel(); updatePanel(); }
  function leaveV() { active = false; ring.visible = false; setVis(false); for (const l of Object.values(lines)) if (l.v) l.v.g.visible = false; for (const p of pops) scene.remove(p.o); pops.length = 0; game.save(); }
  // closing: anyone still here heads home
  function closeOut() { for (const r of riders) r.done = true; queue.length = 0; gates.fill(null); removeDone(); }
  function alert() {
    if (!crewReady()) return { text: 'Hire a tram driver and a station attendant to open City Transit', bad: true };
    if (!runningTrams().length && !runningTrains().length) return { text: 'No trams or trains are running: repair them or hire drivers', bad: true };
    const broken = A.wearT.slice(0, A.trams).some(w => w <= 0) || A.wearM.slice(0, A.trains).some(w => w <= 0);
    if (broken) return { text: 'A tram or train has broken down: repair it', bad: true };
    if (queue.length >= 20) return { text: 'A long line at the gates: hire another station attendant', bad: true };
    if (A.up.metro && !A.staff.operator) return { text: 'The metro has no train operator', bad: false };
    return null;
  }
  const peek = () => stats;
  return { buys: () => [...Object.keys(UPS).map(id => !!A.up[id]), A.trams > TRAM_COST.length, A.trains > TRAIN_COST.length, ...STATIONS.filter(s => !s.soon).map(s => (A.st[s.id] || 0) >= 2)], title: 'City Transit', peek, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, crewReady, closeOut, boost, hasStation: id => !!A.st[id],
    busy: () => riders.length,
    _t: { A, stats: () => stats, riders: () => riders, queue, lines, upgrade, buildStation, buyVehicle, repair, rate },
    zoom: 1.7, fit: [46, 30], center: V(0, -1.5) };
}
