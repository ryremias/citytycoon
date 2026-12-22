import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit, rng, roundedRectShape } from './kit.js';
import { VENUES, ROADS, coastV, harborWeight } from './venues.js';
import { BUILDERS, buildHouse } from './buildings.js';
import { bakeStatic, bakeTagged } from './bake.js';
import { INTERIORS } from './interiors.js';
import { createRestaurant } from './restaurant.js';
import { TRATTORIA } from './trattoria.js';
import { STEAKHOUSE } from './steakhouse.js';
import { createAnimalFarm, AF_COST } from './animalfarm.js';
import { createMoney } from './money.js';
import { addSurroundings, footprint } from './surround.js';
import { createCityHall } from './cityhall.js';
import { createFarm } from './farm.js';
import { createHotel, TRATT_COST } from './hotel.js';
import { createTutorial } from './tutorial.js';
import { createBusStation } from './busstation.js';
import { createGarage } from './garage.js';
import { createAquarium } from './aquarium.js';
import { createTheater } from './theater.js';
import { createGiftShop } from './giftshop.js';
import { createWarehouse } from './warehouse.js';
import { createHospital } from './hospital.js';
import { createFactory } from './factory.js';
import { createTransit } from './transit.js';
import { createStadium } from './stadium.js';
import { createMall } from './mall.js';
import { createAirport } from './airport.js';
import { createHarbor } from './harbor.js';
import { createThemePark } from './themepark.js';
import { createZoo } from './zoo.js';
import { createUniversity } from './university.js';
import { createCollege } from './college.js';
import { chooseSlot } from './home.js';
import { saveSlot, flush } from './saves.js';

// ---------- coordinates ----------
// The map is laid out in (u, v): u runs left/right on screen, v runs up/down (sea at the top).
const R2 = Math.SQRT1_2;
const W = (u, v, y = 0) => new THREE.Vector3((u + v) * R2, y, (v - u) * R2);
const UV = (x, z) => [(x - z) * R2, (x + z) * R2];
const DEG = Math.PI / 180;

// ---------- state and saving ----------
const state = { cash: 350, rep: 1.0, meals: 0, day: 1, staff: {}, tables: 3, stock: 30, unlocked: [],
  speed: 1, mode: 'city', hovered: null, selected: null, busy: false };
const SAVED = ['cash', 'rep', 'meals', 'day', 'staff', 'tables', 'stock', 'unlocked', 'credit', 'booths', 'up', 'recipes', 'autoBuy', 'city', 'farm', 'fresh', 'hotel', 'trattoria', 'luxury', 'bus', 'bestDay', 'garage', 'aquarium', 'theater', 'animalfarm', 'giftshop', 'warehouse', 'factory', 'stadium', 'mall', 'hospital', 'zoo', 'transit', 'university', 'airport', 'cfootball', 'cbasket', 'harbor', 'themepark', 'tut'];
// The home page picks one of three save slots before the city is built.
const { slot, data: loaded } = await chooseSlot();
if (loaded) for (const key of SAVED) if (key in loaded) state[key] = loaded[key];
function save() {
  saveSlot(slot, Object.fromEntries(SAVED.filter(key => state[key] !== undefined).map(key => [key, state[key]])));
}
for (const id of state.unlocked) { const v = VENUES.find(x => x.id === id); if (v) v.unlocked = true; }
VENUES.find(v => v.id === 'trattoria').unlocked = !!state.trattoria?.open; // the Trattoria opens from the Hotel, not by permit
// the Animal Farm opens from the Farm's gate; saves where it was a permit keep it, with its opening crew
// merged and removed venues: the Subway is part of City Transit, the Cargo Port part of the Harbor, the Textile Mill is gone
{ const MERGED = { subway: 'tram', cargoport: 'cruise', textile: null };
  state.unlocked = [...new Set(state.unlocked.map(id => (id in MERGED ? MERGED[id] : id)).filter(Boolean))]; }
if (state.unlocked.includes('animalfarm')) { state.animalfarm ??= { open: true, gift: 1 }; state.unlocked = state.unlocked.filter(id => id !== 'animalfarm'); }
VENUES.find(v => v.id === 'animalfarm').unlocked = !!state.animalfarm?.open;
for (const id of ['cfootball', 'cbasket']) VENUES.find(v => v.id === id).unlocked = !!state[id]?.open; // opened from the University
addEventListener('pagehide', save);
if (!loaded) save();

const BOUNDS = { u: [-150, 170], v: [-82, 112] };

// ---------- renderer, camera, controls ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.className = 'labels';
app.appendChild(labelRenderer.domElement);
const gameLabels = new CSS2DRenderer();
gameLabels.setSize(innerWidth, innerHeight);
gameLabels.domElement.className = 'labels';
gameLabels.domElement.style.display = 'none';
app.appendChild(gameLabels.domElement);

const VIEW = 64;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1200);
const camOffset = new THREE.Vector3(1, 0.82, 1).normalize().multiplyScalar(300);
const CAM_BASE = camOffset.clone(); // a venue can look down more steeply (the Zoo's map)
camera.position.copy(camOffset);
camera.zoom = 0.8;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableRotate = false;
controls.screenSpacePanning = false;
controls.enableDamping = true;
controls.dampingFactor = 0.12;
controls.zoomToCursor = true;
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
const CITY_LIMITS = { minZoom: 0.3, maxZoom: 4 };
const VENUE_LIMITS = { minZoom: 1.1, maxZoom: 6 };
let limits = CITY_LIMITS;
const applyLimits = () => { controls.minZoom = limits.minZoom; controls.maxZoom = limits.maxZoom; };
applyLimits();

function clampTarget() {
  const off = camera.position.clone().sub(controls.target);
  if (state.mode === 'city') {
    let [u, v] = UV(controls.target.x, controls.target.z);
    u = THREE.MathUtils.clamp(u, BOUNDS.u[0], BOUNDS.u[1]);
    v = THREE.MathUtils.clamp(v, BOUNDS.v[0], BOUNDS.v[1]);
    controls.target.copy(W(u, v));
  } else {
    const pan = activeGame?.pan || { x: [-10, 10], z: [-10, 10] };
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, pan.x[0], pan.x[1]);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, pan.z[0], pan.z[1]);
  }
  controls.target.y = 0;
  camera.position.copy(controls.target).add(off);
}
controls.addEventListener('change', clampTarget);

function resize() {
  const a = innerWidth / innerHeight;
  camera.left = (-VIEW * a) / 2; camera.right = (VIEW * a) / 2;
  camera.top = VIEW / 2; camera.bottom = -VIEW / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labelRenderer.setSize(innerWidth, innerHeight);
  gameLabels.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

// ---------- city scene ----------
const city = new THREE.Scene();
city.background = new THREE.Color(C.sky);
city.add(new THREE.HemisphereLight(0xffffff, 0x9cc77a, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 260 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
city.add(sun, sun.target);
const SUN_OFFSET = new THREE.Vector3(40, 90, 20);

let activeScene = city;
let bakeT = 0, bakedScene = null;
let activeGame = null;
let here = null; // the venue you're in
let tut = null, restaurant = null, farm = null, hotel = null, trattoria = null, luxury = null, animalfarm = null, bus = null, garage = null, aquarium = null, theater = null, giftshop = null;
// newer venues live in one registry: each has its module and its side panel
const EXTRA = { warehouse: { make: createWarehouse, ui: 'whui', hello: 'Food Warehouse unlocked! Hire a forklift driver to start taking in the farms\' extra.' },
  mall: { make: createMall, ui: 'mlui', hello: 'Shopping Mall unlocked! Hire a janitor, a security guard and a customer service desk, then lease your first shops.' },
  stadium: { make: createStadium, ui: 'stui', hello: 'Stadium unlocked! Hire a ticket taker, a concession worker and a janitor. The City Stars play their first home game tomorrow.' },
  factory: { make: createFactory, ui: 'fcui', hello: 'Industrial Factory unlocked! Hire a line worker to start making toys. The General Store now buys its goods at the normal price.' },
  hospital: { make: createHospital, ui: 'hpui', hello: 'Hospital unlocked! Hire a receptionist, a nurse, a doctor and a janitor to open the doors.' },
  tram: { make: createTransit, ui: 'trui', hello: 'City Transit unlocked! Hire a tram driver and a station attendant to open Central Station, then build stations at your big attractions.' },
  zoo: { make: createZoo, ui: 'zooui', hello: 'Zoo unlocked! Hire a ticket clerk, a Savanna keeper and a janitor to open the gates.' },
  university: { make: createUniversity, ui: 'uniui', hello: 'University unlocked! Hire an admissions officer, a professor and a groundskeeper, then build dorm floors and classrooms.' },
  cfootball: { make: g => createCollege(g, 'cfootball'), ui: 'cfui', sub: true, hello: 'College Football Stadium opened! Hire a ticket taker, a concession worker and a janitor.' },
  cbasket: { make: g => createCollege(g, 'cbasket'), ui: 'cbui', sub: true, hello: 'College Basketball Arena opened! Hire a ticket taker, a concession worker and a janitor.' },
  airport: { make: createAirport, ui: 'apui', hello: 'Airport unlocked! Hire a check-in agent, a security officer and a gate agent, and the first flights to Norfolk take off.' },
  themepark: { make: createThemePark, ui: 'tpui', hello: 'Theme Park unlocked! Hire a ticket clerk, a Fairytale ride operator and a janitor to open the gates: the Spinning Teacups are ready to go.' },
  cruise: { make: createHarbor, ui: 'hbui', hello: 'Harbor unlocked! Hire a check-in agent and a crane operator: the Island Hopper calls every day, and a container ship every other day.' } };
const extra = {};
const ext = id => (extra[id] ||= EXTRA[id].make(game));
let pickables = [];
const venueGroups = new Map();
const animated = { flags: [], boats: [] };

// ---------- land and sea ----------
function landShape(offset) {
  const s = new THREE.Shape();
  const far = 420;
  const pts = [];
  for (let u = -far; u <= far; u += 2) pts.push(W(u, coastV(u) + offset * (1 - harborWeight(u))));
  pts.push(W(far, far), W(-far, far));
  pts.forEach((p, i) => (i ? s.lineTo(p.x, -p.z) : s.moveTo(p.x, -p.z)));
  return s;
}

function buildTerrain() {
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({ color: C.water }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.2;
  water.receiveShadow = true;
  city.add(water);
  const shallow = new THREE.ExtrudeGeometry(landShape(-9), { depth: 0.1, bevelEnabled: false });
  shallow.rotateX(-Math.PI / 2);
  const sh = new THREE.Mesh(shallow, new THREE.MeshLambertMaterial({ color: 0xa9e2f2 }));
  sh.position.y = -1.15;
  city.add(sh);
  const slab = (offset, top, color) => {
    const geo = new THREE.ExtrudeGeometry(landShape(offset), { depth: 4, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
    m.position.y = top - 4;
    m.receiveShadow = true;
    city.add(m);
  };
  slab(-5, -0.35, C.sand);
  slab(0, 0, C.grass);
  const pts = [];
  for (let u = -420; u <= 420; u += 3) pts.push(W(u, coastV(u), 0.01));
  city.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: C.ink })));
}

// ---------- streets ----------
const roadSamples = [];
let roadCurves = [];

// Straight runs joined by rounded corners, like real streets.
function streetPath(pts, r = 0, closed = false) {
  const P = pts.map(p => W(p[0], p[1]));
  const n = P.length;
  const path = new THREE.CurvePath();
  const corner = i => {
    const prev = P[(i - 1 + n) % n], cur = P[i], next = P[(i + 1) % n];
    const d1 = prev.clone().sub(cur), d2 = next.clone().sub(cur);
    const rr = Math.min(r, d1.length() / 2, d2.length() / 2);
    return [cur.clone().add(d1.normalize().multiplyScalar(rr)), cur, cur.clone().add(d2.normalize().multiplyScalar(rr))];
  };
  if (closed) {
    const cs = P.map((_, i) => corner(i));
    for (let i = 0; i < n; i++) {
      path.add(new THREE.QuadraticBezierCurve3(...cs[i]));
      path.add(new THREE.LineCurve3(cs[i][2], cs[(i + 1) % n][0]));
    }
  } else {
    let start = P[0];
    for (let i = 1; i < n - 1; i++) {
      const [a, c, b] = corner(i);
      path.add(new THREE.LineCurve3(start, a));
      path.add(new THREE.QuadraticBezierCurve3(a, c, b));
      start = b;
    }
    path.add(new THREE.LineCurve3(start, P[n - 1]));
  }
  return path;
}

function ribbon(curve, w, closed) {
  const n = Math.max(2, Math.ceil(curve.getLength() / 0.8));
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = closed ? (i % n) / n : i / n;
    const p = curve.getPointAt(t), tan = curve.getTangentAt(t);
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize().multiplyScalar(w / 2);
    pos.push(p.x + side.x, 0, p.z + side.z, p.x - side.x, 0, p.z - side.z);
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const asphalt = new THREE.MeshLambertMaterial({ color: C.slate });
const curbMat = new THREE.MeshLambertMaterial({ color: 0xe8e1cf });
const discGeo = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);

function addRoad(curve, w, closed) {
  const curb = new THREE.Mesh(ribbon(curve, w + 1.4, closed), curbMat);
  curb.position.y = 0.03; curb.receiveShadow = true;
  const road = new THREE.Mesh(ribbon(curve, w, closed), asphalt);
  road.position.y = 0.06; road.receiveShadow = true;
  city.add(curb, road);
}

function buildRoads() {
  roadCurves = ROADS.map(r => {
    const curve = streetPath(r.pts, r.r || 0, !!r.closed);
    addRoad(curve, r.w, r.closed);
    const len = curve.getLength();
    for (let d = 0; d <= len; d += 1.2) roadSamples.push({ p: curve.getPointAt(Math.min(1, d / len)), w: r.w, road: r.name });
    return { ...r, curve, len };
  });
  // intersections: a clean asphalt patch with crosswalk stripes on each approach
  const found = [];
  const byRoad = name => roadSamples.filter(s => s.road === name);
  for (const a of roadCurves) {
    const pts = [];
    for (let d = 0; d <= a.len; d += 0.6) pts.push(a.curve.getPointAt(Math.min(1, d / a.len)));
    for (const b of roadCurves) {
      if (a === b) continue;
      const bs = byRoad(b.name);
      for (const p of pts) {
        if (found.some(f => f.p.distanceToSquared(p) < 49)) continue;
        if (bs.some(s => s.p.distanceToSquared(p) < 0.8)) found.push({ p, w: Math.max(a.w, b.w) });
      }
    }
  }
  const stripes = [];
  for (const f of found) {
    const patch = new THREE.Mesh(discGeo, asphalt);
    patch.scale.setScalar(f.w / 2 + 0.6);
    patch.position.set(f.p.x, 0.065, f.p.z);
    city.add(patch);
    for (const r of roadCurves) {
      for (let d = 0; d <= r.len; d += 0.5) {
        const t = Math.min(1, d / r.len);
        const p = r.curve.getPointAt(t);
        const dist = p.distanceTo(f.p);
        if (Math.abs(dist - (f.w / 2 + 2.4)) > 0.25) continue;
        const tan = r.curve.getTangentAt(t);
        if (Math.abs(tan.dot(p.clone().sub(f.p).normalize())) < 0.8) continue;
        if (stripes.some(s => (s[0] - p.x) ** 2 + (s[1] - p.z) ** 2 < 4)) continue;
        stripes.push([p.x, p.z, -Math.atan2(tan.z, tan.x), r.w]);
      }
    }
  }
  const zebra = [];
  for (const [x, z, rot, w] of stripes) {
    for (let q = -w / 2 + 0.5; q <= w / 2 - 0.4; q += 0.7) zebra.push([x - Math.sin(rot) * q, z - Math.cos(rot) * q, rot]);
  }
  const o = new THREE.Object3D();
  const zm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.02, 0.36), new THREE.MeshBasicMaterial({ color: 0xfffbea }), Math.max(1, zebra.length));
  zm.count = zebra.length;
  zebra.forEach(([x, z, r], i) => { o.position.set(x, 0.08, z); o.rotation.set(0, r, 0); o.updateMatrix(); zm.setMatrixAt(i, o.matrix); });
  city.add(zm);

  // dashed center lines, skipping intersections
  const dashes = [];
  for (const r of roadCurves) {
    for (let d = 2; d < r.len - 2; d += 2.8) {
      const t = d / r.len, p = r.curve.getPointAt(t);
      if (found.some(f => f.p.distanceToSquared(p) < (f.w / 2 + 3.6) ** 2)) continue;
      const tan = r.curve.getTangentAt(t);
      dashes.push([p.x, p.z, -Math.atan2(tan.z, tan.x)]);
    }
  }
  const dm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.02, 0.16), new THREE.MeshBasicMaterial({ color: 0xfffbea }), dashes.length);
  dashes.forEach(([x, z, r], i) => { o.position.set(x, 0.08, z); o.rotation.set(0, r, 0); o.updateMatrix(); dm.setMatrixAt(i, o.matrix); });
  city.add(dm);
}

function nearestRoadPoint(p) {
  let best = null, bd = Infinity;
  for (const s of roadSamples) { const d = s.p.distanceToSquared(p); if (d < bd) { bd = d; best = s; } }
  return best;
}

// ---------- free-space checks ----------
const houseSpots = [];
function venueLocal(v, x, z) {
  const c = W(v.at[0], v.at[1]), th = v.rot * DEG;
  const dx = x - c.x, dz = z - c.z;
  return [dx * Math.cos(th) - dz * Math.sin(th), dx * Math.sin(th) + dz * Math.cos(th)];
}
function isFree(x, z, margin = 2) {
  const [u, v] = UV(x, z);
  if (v < coastV(u) + 7) return false;
  if (Math.abs(u) < 16.5 + margin && Math.abs(v) < 14.5 + margin) return false;
  for (const ven of VENUES) {
    const [lx, lz] = venueLocal(ven, x, z);
    const extra = ven.id === 'cruise' ? 8 : 0;
    if (Math.abs(lx) < ven.pad[0] / 2 + margin + extra && Math.abs(lz) < ven.pad[1] / 2 + margin + extra) return false;
  }
  for (const s of roadSamples) {
    const r = s.w / 2 + margin + 0.7;
    const dx = s.p.x - x, dz = s.p.z - z;
    if (dx * dx + dz * dz < r * r) return false;
  }
  for (const h of houseSpots) if ((h.x - x) ** 2 + (h.z - z) ** 2 < (margin + 2) ** 2) return false;
  return true;
}

// ---------- the town square around City Hall ----------
function buildSquare() {
  const k = makeKit(false);
  const g = new THREE.Group();
  g.rotation.y = 45 * DEG; // align with (u, v)
  city.add(g);
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(23.4, 19.4, 3), { depth: 0.1, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  k.mesh(g, geo, 0xf3d3ae, 0, 0, 0).castShadow = false;
  for (const [x, z] of [[-9.6, -7.6], [9.6, -7.6], [-9.6, 7.6], [9.6, 7.6]]) {
    k.cyl(g, 1.4, 1.4, 0.3, C.paper, x, 0.1, z, 12);
    k.cyl(g, 1.2, 1.2, 0.32, C.grass, x, 0.1, z, 12, { edges: false });
    k.tree(g, x, z, 0.85, 0.4);
  }
  for (const [x, z] of [[-9.6, 0], [9.6, 0], [0, -8.6], [0, 8.6]]) {
    k.cyl(g, 0.08, 0.1, 2.6, C.ink, x, 0.1, z, 6);
    k.ball(g, 0.3, C.gold, x, 2.8, z);
  }
  for (const x of [-6.6, 6.6]) k.box(g, 1.6, 0.4, 0.5, C.wood, x, 0.1, 7.9);
}

// ---------- venues ----------
const ICONS = {
  lock: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><rect x="5" y="11" width="14" height="9.5" rx="2.5" fill="currentColor" stroke="none"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  store: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10l1.5-5h13L20 10M4 10v10h16V10M4 10h16M10 20v-5h4v5"/></svg>',
  hall: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/></svg>',
  open: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};

function hallScene() { // City Hall's interior is rebuilt each time a decoration is bought
  const owned = VENUES.filter(x => x.unlocked && x.id !== 'cityhall' && (x.level || x.counted || x.id === 'restaurant')).map(x => ({ id: x.id, name: x.name, color: new THREE.Color(x.color || '#e5484d').getHex() }));
  const decor = state.city?.decor || {}, key = owned.length + JSON.stringify(decor);
  if (interiorCache.cityhallN !== key) {
    const was = interiorCache.cityhall;
    interiorCache.cityhall = INTERIORS.cityhall.build(owned, decor); interiorCache.cityhallN = key;
    if (was && activeScene === was) activeScene = interiorCache.cityhall;
  }
}
// faint gold glow under a venue where everything has been bought
const GLOW_MAT = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  grd.addColorStop(0, 'rgba(250,204,21,0.55)'); grd.addColorStop(0.6, 'rgba(250,204,21,0.3)'); grd.addColorStop(1, 'rgba(250,204,21,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
})();
function makeLabel(v) {
  const el = document.createElement('div');
  if (v.unlocked) {
    el.className = `pin open ${v.icon === 'hall' ? 'hall' : ''}`;
    el.innerHTML = `<span class="pin-ic">${ICONS[v.icon] || ICONS.open}</span><span class="pin-name">${v.name}</span><span class="pin-star" title="Everything bought">&#9733;</span>`;
  } else {
    el.className = 'pin locked';
    el.innerHTML = `<span class="pin-ic">${ICONS.lock}</span><span class="pin-lv">${v.level ? `Level ${v.level}` : `With the ${VENUES.find(x => x.id === v.sub)?.name || 'Hotel'}`}</span><span class="pin-name">${v.name}</span>`;
  }
  el.addEventListener('pointerenter', () => setHover(v));
  el.addEventListener('pointerleave', () => setHover(null));
  el.addEventListener('click', e => { e.stopPropagation(); onVenueClick(v); });
  return el;
}

function buildPad(v, group) {
  const locked = !v.unlocked;
  const [w, d] = v.pad;
  const k = makeKit(false);
  const color = v.id === 'restaurant' ? 0xf6d9b8 : locked ? 0xc9ced6 : C.cream;
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, d, Math.min(2.2, w / 6)), { depth: 0.16, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  k.mesh(group, geo, color, 0, 0, 0).castShadow = false;
  if (!locked) return;
  const lk = makeKit(true);
  const step = 1.8;
  const post = (x, z) => lk.box(group, 0.16, 1.0, 0.16, C.paper, x, 0.16, z);
  for (let x = -w / 2 + 0.4; x <= w / 2 - 0.4; x += step) { post(x, -d / 2 + 0.4); post(x, d / 2 - 0.4); }
  for (let z = -d / 2 + 0.4 + step; z < d / 2 - 0.4; z += step) { post(-w / 2 + 0.4, z); post(w / 2 - 0.4, z); }
  const bk = makeKit(false);
  for (let i = 0; i < 6; i++) bk.box(group, 0.5, 0.28, 0.16, i % 2 ? C.paper : C.orange, -1.25 + i * 0.5, 0.85, d / 2 + 0.3);
  for (const x of [-1.4, 1.4]) bk.box(group, 0.16, 1.0, 0.16, C.slate, x, 0.16, d / 2 + 0.3);
}

function buildDriveway(v) {
  if (v.id === 'cityhall') return;
  const c = W(v.at[0], v.at[1]);
  const near = nearestRoadPoint(c);
  if (!near) return;
  addRoad(new THREE.LineCurve3(new THREE.Vector3(c.x, 0, c.z), new THREE.Vector3(near.p.x, 0, near.p.z)), 3, false);
}

function buildVenue(v, popAt) {
  const group = new THREE.Group();
  group.position.copy(W(v.at[0], v.at[1]));
  group.rotation.y = v.rot * DEG;
  buildPad(v, group);
  const b = BUILDERS[v.id](makeKit(!v.unlocked), v);
  b.position.y = 0.16;
  group.add(b);
  city.add(group);
  const box = new THREE.Box3().setFromObject(b);
  const label = new CSS2DObject(makeLabel(v));
  label.position.set(0, Math.min(box.max.y + 0.8, 7), v.id === 'cruise' ? 1 : 0);
  group.add(label);
  bakeStatic(group, b.userData.flags || []); // one mesh per material: far fewer draw calls on the map
  group.traverse(o => { if (o.isMesh) { o.userData.venueId = v.id; pickables.push(o); } });
  if (v.unlocked) (b.userData.flags || []).forEach(f => animated.flags.push(f));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(v.pad[0] + 7, v.pad[1] + 7), GLOW_MAT);
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; glow.visible = false; glow.renderOrder = -1; group.add(glow);
  group.scale.setScalar(0.001);
  venueGroups.set(v.id, { v, group, label, glow, lift: 0, popAt, size: Math.max(...v.pad) });
}
function buildVenues() {
  VENUES.forEach(buildDriveway);
  VENUES.forEach((v, i) => buildVenue(v, 250 + i * 70));
}
function rebuildVenue(v) {
  const rec = venueGroups.get(v.id);
  if (rec) {
    const old = new Set();
    rec.group.traverse(o => old.add(o));
    pickables = pickables.filter(p => !old.has(p));
    city.remove(rec.group);
    rec.label.element.remove(); // a label left in the page keeps showing (and catching clicks) after its group is gone
  }
  buildVenue(v, elapsed);
}

// ---------- neighborhoods ----------
function buildHouses() {
  const k = makeKit(false);
  const rand = rng(11);
  for (const r of roadCurves) {
    for (let d = 3; d < r.len - 3; d += 6) {
      const t = d / r.len, p = r.curve.getPointAt(t), tan = r.curve.getTangentAt(t);
      const [u, v] = UV(p.x, p.z);
      if (u < -105 || u > 90 || v > 80) continue;
      for (const side of [-1, 1]) {
        if (rand() > 0.6) continue;
        const n = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(side * (r.w / 2 + 3.4));
        const pos = p.clone().add(n);
        if (!isFree(pos.x, pos.z, 1.7)) continue;
        const h = buildHouse(k, rand);
        h.position.set(pos.x, 0, pos.z);
        h.rotation.y = Math.atan2(p.x - pos.x, p.z - pos.z); // front door faces the street
        city.add(h);
        houseSpots.push(pos);
      }
    }
  }
}

// ---------- countryside ----------
function buildCountryside() {
  const rand = rng(5);
  const k = makeKit(false);
  const fieldCols = [0xc9d97a, 0xe8c66a, 0x9cc65a, 0xb7d27f, 0xd9b45a, 0x86b850];
  for (let i = 0; i < 60; i++) {
    const u = -150 + rand() * 80, v = -30 + rand() * 110;
    const p = W(u, v);
    const w = 10 + rand() * 10, d = 8 + rand() * 8;
    if (!isFree(p.x, p.z, Math.max(w, d) / 2 + 1)) continue;
    const f = k.box(city, w, 0.08, d, fieldCols[i % fieldCols.length], p.x, 0, p.z, { edges: false });
    f.rotation.y = Math.PI / 4;
    f.castShadow = false;
    houseSpots.push(p);
  }
  const hillMat = [0x84b862, 0x7aae58, 0x8fc06a].map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2, r = 135 + rand() * 90;
    const u = Math.cos(a) * r * 1.2, v = 20 + Math.sin(a) * r;
    if (v < coastV(u) + 20) continue;
    const hill = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), hillMat[i % 3]);
    const s = 14 + rand() * 18;
    hill.scale.set(s, s * (0.25 + rand() * 0.2), s);
    hill.position.copy(W(u, v, -1));
    hill.receiveShadow = true; hill.castShadow = true;
    city.add(hill);
  }
  for (let i = 0; i < 16; i++) {
    const u = -230 + i * 32 + rand() * 12, v = 205 + rand() * 40;
    const h = 14 + rand() * 10, r = 20 + rand() * 12;
    const p = W(u, v);
    k.cone(city, r, h, 0x8a9a86, p.x, -1, p.z, 7);
    k.cone(city, r * 0.32, h * 0.32, C.paper, p.x, h * 0.68 - 1, p.z, 7);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.9, 6); trunkGeo.translate(0, 0.45, 0);
  const lowGeo = new THREE.ConeGeometry(1.0, 1.6, 7); lowGeo.translate(0, 1.5, 0);
  const topGeo = new THREE.ConeGeometry(0.72, 1.3, 7); topGeo.translate(0, 2.15, 0);
  const MAX = 2600;
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: C.trunk, flatShading: true }), MAX);
  const lows = new THREE.InstancedMesh(lowGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), MAX);
  const tops = new THREE.InstancedMesh(topGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), MAX);
  const greens = [0x3cb371, 0x2a9459, 0x4caf50, 0x2e8b57, 0x5cb85c].map(c => new THREE.Color(c));
  const o = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < 16000 && n < MAX; i++) {
    const u = -230 + rand() * 470, v = -70 + rand() * 270;
    const dist = Math.hypot(u / 1.15, v - 10);
    const clump = (Math.sin(u * 0.06) + Math.sin(v * 0.075 + 1.3) + Math.sin((u + v) * 0.043)) / 3;
    const p = THREE.MathUtils.smoothstep(dist, 55, 125) * 0.85 + 0.05;
    if (rand() > p * (0.55 + 0.7 * clump)) continue;
    const pos = W(u, v);
    if (!isFree(pos.x, pos.z, 1.2)) continue;
    const s = 0.75 + rand() * 0.75;
    o.position.copy(pos); o.rotation.set(0, rand() * Math.PI, 0); o.scale.setScalar(s); o.updateMatrix();
    trunks.setMatrixAt(n, o.matrix); lows.setMatrixAt(n, o.matrix); tops.setMatrixAt(n, o.matrix);
    lows.setColorAt(n, greens[Math.floor(rand() * greens.length)]);
    tops.setColorAt(n, greens[Math.floor(rand() * greens.length)]);
    n++;
  }
  for (const m of [trunks, lows, tops]) { m.count = n; m.castShadow = true; m.receiveShadow = true; city.add(m); }
  for (let i = 0; i < 6; i++) {
    const u = -110 + i * 42 + rand() * 12, v = coastV(u) - 22 - rand() * 30;
    const g = new THREE.Group();
    k.box(g, 3, 0.7, 1.1, C.paper, 0, -0.2, 0);
    k.cyl(g, 0.06, 0.06, 3.2, C.wood, 0.2, 0.5, 0, 5);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(1.8, 0); sail.lineTo(0, 2.8); sail.closePath();
    k.mesh(g, new THREE.ShapeGeometry(sail), [C.red, C.paper, C.blue, C.gold][i % 4], 0.3, 0.7, 0, { side: THREE.DoubleSide });
    g.position.copy(W(u, v, -1.2));
    g.rotation.y = rand() * Math.PI;
    city.add(g);
    animated.boats.push({ g, phase: rand() * 6 });
  }
}

// ---------- traffic ----------
const cars = [];
function buildCars() {
  const k = makeKit(false);
  const colors = [C.red, C.blue, C.gold, C.green, C.purple, C.orange, C.paper, C.pink];
  const plan = [['square', 0], ['square', 0.5], ['loop', 0.15], ['loop', 0.55], ['main_e', 0.3], ['airport', 0.4], ['south', 0.3],
    ['north', 0.5], ['main_w', 0.3], ['market', 0.6], ['main_w', 0.75], ['loop', 0.85], ['airport', 0.8]];
  plan.forEach(([name, start], i) => {
    const r = roadCurves.find(x => x.name === name);
    const g = new THREE.Group();
    if (i === 4) { // the supply truck
      k.box(g, 0.9, 0.9, 0.9, C.red, 0.85, 0.15, 0);
      k.box(g, 1.6, 1.1, 0.95, C.paper, -0.4, 0.15, 0);
    } else if (i === 5) { // an intercity bus
      k.box(g, 3.2, 1.2, 1.0, 0x0ea5a4, 0, 0.15, 0);
      k.box(g, 3.22, 0.4, 1.02, C.glass, 0, 0.8, 0, { edges: false });
    } else {
      k.box(g, 1.5, 0.5, 0.8, colors[i % colors.length], 0, 0.15, 0);
      k.box(g, 0.8, 0.4, 0.72, C.glass, -0.1, 0.65, 0);
    }
    city.add(g);
    cars.push({ g, r, d: start * r.len, dir: i % 2 ? -1 : 1, speed: 6 + (i % 3) * 1.5 });
  });
}
function updateCars(dt) {
  for (const c of cars) {
    c.d += c.speed * dt * c.dir;
    if (c.r.closed) c.d = (c.d + c.r.len) % c.r.len;
    else if (c.d > c.r.len - 1) { c.d = c.r.len - 1; c.dir = -1; }
    else if (c.d < 1) { c.d = 1; c.dir = 1; }
    const t = c.d / c.r.len;
    const p = c.r.curve.getPointAt(t), tan = c.r.curve.getTangentAt(t).multiplyScalar(c.dir);
    const right = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(c.r.w / 4);
    c.g.position.set(p.x + right.x, 0.08, p.z + right.z);
    c.g.rotation.y = Math.atan2(-tan.z, tan.x);
  }
}

// ---------- hover / click ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDirty = false, downAt = null;
renderer.domElement.addEventListener('pointermove', e => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  pointerDirty = true;
});
renderer.domElement.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!downAt || state.busy) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 6) return;
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (state.mode === 'venue') { if (activeGame) activeGame.click(gameHit()); return; }
  const v = pick();
  if (v) onVenueClick(v); else closePanel();
});
function pick() {
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(pickables, false)[0];
  return hit ? VENUES.find(v => v.id === hit.object.userData.venueId) : null;
}
function gameHit() {
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(activeGame.hits(), false)[0]?.object || null;
}
function setHover(v) {
  if (state.hovered === v) return;
  if (state.hovered) venueGroups.get(state.hovered.id)?.label.element.classList.remove('hover');
  state.hovered = v;
  if (v) venueGroups.get(v.id)?.label.element.classList.add('hover');
  renderer.domElement.style.cursor = v ? 'pointer' : '';
}

// ---------- the bank ----------
// City Hall's bank vault caps how much cash the city can hold. The cap is twice the next
// permit's price (at least $5,000), so it rises with every venue you open.
const nextPermit = () => VENUES.filter(v => v.level && !v.unlocked).sort((a, b) => a.req.money - b.req.money)[0];
const capFor = v => (v ? Math.max(5000, Math.ceil((v.req.money * 2) / 1000) * 1000) : Infinity);
const bankCap = () => capFor(nextPermit());
let vaultNoteT = 0;
function checkVault(dt) {
  const cap = bankCap();
  vaultNoteT -= dt;
  if (state.cash <= cap) return;
  const over = state.cash - cap;
  state.city ||= {};
  state.city.vaultLost = (state.city.vaultLost || 0) + over;
  state.cash = cap;
  if (vaultNoteT <= 0) { vaultNoteT = 20; flash(`The bank vault is full at ${money(cap)}: spend it or open the next venue to raise the limit`); }
  refreshHUD();
}

// ---------- HUD ----------
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
// After closing time: every venue still emptying out, for the bell's "Still closing" list
function closingVenues() {
  const out = [];
  const rest = (id, r) => { const c = r?.closingLeft?.(); if (c?.all) out.push([id, c.tables ? `${c.tables} table${c.tables === 1 ? '' : 's'} eating` : 'last guests leaving']); };
  rest('restaurant', restaurant);
  if (state.trattoria?.open) rest('trattoria', trattoria);
  if (game.isUnlocked('luxury')) rest('luxury', luxury);
  const others = { aquarium, giftshop, theater, farm, animalfarm, ...extra };
  for (const [id, v] of Object.entries(others)) {
    if (!v?.busy || (id !== 'animalfarm' && !game.isUnlocked(id) && !state[id]?.open)) continue;
    let n = 0; try { n = v.busy() || 0; } catch { n = 0; }
    if (n > 0) out.push([id, `${n} heading out`]);
  }
  return out;
}
function refreshHUD() {
  document.getElementById('cash').textContent = money(state.cash);
  const cap = bankCap(), capEl = document.getElementById('cashcap');
  capEl.textContent = cap === Infinity ? 'Cash' : state.cash >= cap ? `Vault full · ${money(cap)}` : `Cash · max ${money(cap)}`;
  capEl.classList.toggle('full', state.cash >= cap);
  document.getElementById('rep').textContent = state.rep.toFixed(1);
  const lv = VENUES.filter(v => v.level || v.counted);
  document.getElementById('unlocked').textContent = `${lv.filter(v => v.unlocked).length} / ${lv.length}`;
  const d = restaurant?.dayInfo();
  if (d) {
    document.getElementById('dayval').textContent = `Day ${d.day}`;
    document.getElementById('daytime').textContent = d.text;
    document.getElementById('dayfill').style.width = `${Math.round((d.frac || 0) * 100)}%`;
    document.querySelector('.daypill').classList.toggle('late', d.phase === 'open' && d.frac > 0.85);
    document.getElementById('daystart').hidden = d.phase !== 'morning';
  }
  const sk = document.getElementById('skipbtn');
  sk.hidden = !restaurant?.canSkip();
  sk.classList.toggle('active', !!restaurant?.skipping());
}
document.getElementById('skipbtn').onclick = () => { restaurant?.skipToClose(); refreshHUD(); };
// Money earned at a venue you're not in: the cash counter updates.
function income(amount, from) {
  refreshHUD(); // (the running income chips under the cash counter are gone: the Money screen has the totals)
}
let flashT = null;
function flash(msg) {
  const hint = document.getElementById('hint');
  hint.textContent = msg;
  clearTimeout(flashT);
  flashT = setTimeout(() => { hint.innerHTML = 'Tap a venue to visit it &middot; drag to explore &middot; scroll to zoom'; }, 3200);
}

// ---------- locked venue card ----------
const panel = document.getElementById('panel');
const zoomFor = v => THREE.MathUtils.clamp(20 / Math.max(...v.pad), 0.45, 1.5);
// hotel goals read the hotel's running totals: guests checked in, best day, most rooms taken at once
// permit goals that count something the city already tracks
const TRACK = {
  hotelTotal: () => state.hotel?.total || 0,
  hotelPeak: () => state.hotel?.peak || 0,
  hotelBest: () => state.hotel?.best || 0,
  hotelStars: () => state.hotel?.stars || 0,
  busSold: () => state.bus?.sold || 0,
  busRiders: () => state.bus?.riders || 0,
  aqVisitors: () => state.aquarium?.total || 0,
  farmBoss: () => state.farm?.staff?.foreman || 0,
  trattMeals: () => state.trattoria?.meals || 0,
  bestDay: () => state.bestDay || 0,
  managers: () => [state.staff?.manager, state.trattoria?.staff?.manager, state.farm?.staff?.foreman, state.hotel?.staff?.manager].filter(n => n > 0).length,
};
// permit goals: something bought in an earlier venue
const OWN = {
  cantinaDish: () => state.up?.machine > 0,
  farmSprinkler: () => state.farm?.sprinkler > 0,
  hotelLounge: () => state.hotel?.up?.lounge > 0,
  aqTouch: () => !!state.aquarium?.ex?.touch,
  busHall: () => state.bus?.up?.hall > 0,
  garageEV: () => state.garage?.up?.ev > 0,
  gsWindow: () => !!state.giftshop?.up?.window,
  thImax: () => !!state.theater?.rooms?.imax,
  luxAging: () => state.luxury?.up?.aging > 0,
  whCold: () => !!state.warehouse?.up?.cold,
  hpOR: () => !!state.hospital?.up?.or,
  aqShark: () => !!state.aquarium?.ex?.shark,
  hotelPenthouse: () => state.hotel?.up?.penthouse > 0,
  thVip: () => !!state.theater?.rooms?.vip,
  zooPolar: () => !!state.zoo?.sec?.polar,
  zooMountain: () => !!state.zoo?.sec?.mountain,
  hpHeli: () => !!state.hospital?.up?.heli,
  zooRain: () => !!state.zoo?.sec?.rain,
  fcLine3: () => !!state.factory?.up?.line3,
  zooTrain: () => !!state.zoo?.plaza?.train,
};
// where each permit goal is done: the goals list sends you there
const OWN_AT = { cantinaDish: 'restaurant', farmSprinkler: 'farm', hotelLounge: 'hotel', aqTouch: 'aquarium', busHall: 'busstation', garageEV: 'parking', gsWindow: 'giftshop', thImax: 'theater', luxAging: 'luxury',
  whCold: 'warehouse', hpOR: 'hospital', aqShark: 'aquarium', hotelPenthouse: 'hotel', thVip: 'theater', zooPolar: 'zoo', zooMountain: 'zoo', hpHeli: 'hospital', zooRain: 'zoo', fcLine3: 'factory', zooTrain: 'zoo' };
const have = v => TRACK[v.req.track]();
const fmtGoal = (v, n) => (v.req.cash ? money(n) : v.req.stars ? `${n.toFixed(1)}★` : Math.floor(n).toLocaleString('en-US'));
const goalMet = v => v.req.own ? !!OWN[v.req.own]?.() : (v.req.track ? have(v) >= v.req.need : v.req.meals ? state.meals >= v.req.meals : false) && (!v.req.manager || state.staff?.manager > 0);
const goalText = v => v.req.own ? (goalMet(v) ? 'Done' : 'Not yet') : (v.req.track ? `${fmtGoal(v, Math.min(have(v), v.req.need))} / ${fmtGoal(v, v.req.need)}` : v.req.meals ? `${Math.min(state.meals, v.req.meals).toLocaleString('en-US')} / ${v.req.meals.toLocaleString('en-US')} meals${v.req.manager ? (state.staff?.manager ? ' · manager hired' : ' · no manager yet') : ''}` : 'Not yet');
const afterOk = v => !v.req?.after || !!VENUES.find(x => x.id === v.req.after)?.unlocked;
// University Business graduates: new venue permits cost 10% less once their milestone is reached
const PERMIT_BASE = new Map(VENUES.filter(v => v.req).map(v => [v.id, v.req.money]));
function permitDiscount() { const f = extra.university?.perk?.('business') ? 0.9 : 1; for (const v of VENUES) if (v.req && PERMIT_BASE.has(v.id)) { const m = PERMIT_BASE.get(v.id) * f; v.req.money = f === 1 ? PERMIT_BASE.get(v.id) : m < 10000 ? Math.round(m / 25) * 25 : Math.round(m / 1000) * 1000; } } // exact list prices; only the Business discount rounds
const goalAt = v => (v.req?.own && !goalMet(v) ? OWN_AT[v.req.own] : 'cityhall') || 'cityhall';
const canUnlock = v => !v.unlocked && !!v.req && state.cash >= v.req.money && state.rep >= v.req.rep && goalMet(v) && afterOk(v);

function openPanel(v) {
  state.selected = v;
  const r = v.req;
  const pct = Math.min(100, (state.cash / r.money) * 100);
  const ok = (cond, txt) => `<span class="need" style="${cond ? 'color:var(--jade-dark)' : ''}">${txt}</span>`;
  const buyLabel = canUnlock(v) ? `Buy permit &middot; ${money(r.money)}` : `${ICONS.lock} Buy permit`;
  panel.innerHTML = `
    <div class="ph" style="--c:${v.color}">
      <div class="lvb">${v.level}</div>
      <div><div class="kick">${ICONS.lock} Locked &middot; Level ${v.level}</div><h2>${v.name}</h2></div>
      <button class="x" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
    <div class="pb">
      <p>${v.adds}</p>
      <h3>To unlock</h3>
      <div class="req"><span class="ic" style="background:var(--marigold)">$</span>
        <div class="grow">Cash<div class="meter"><div style="width:${pct}%"></div></div></div>
        ${ok(state.cash >= r.money, `${money(state.cash)} / ${money(r.money)}`)}</div>
      <div class="req"><span class="ic" style="background:var(--coral)">&#9733;</span>
        <div class="grow">City reputation<div class="sub">The city-wide ★ at the top of the screen. Happy guests at any venue raise it</div></div>${ok(state.rep >= r.rep, `${state.rep.toFixed(1)} / ${r.rep.toFixed(1)}`)}</div>
      <div class="req"><span class="ic" style="background:var(--jade)">&#10003;</span>
        <div class="grow">${r.goal}<div class="sub">Venue goal</div></div>${ok(goalMet(v), goalText(v))}</div>
      ${r.after ? `<div class="req"><span class="ic" style="background:${v.color}">+</span>
        <div class="grow">Open the ${VENUES.find(x => x.id === r.after).name} first<div class="sub">The ${v.name} is part of it</div></div>${ok(afterOk(v), afterOk(v) ? 'Open' : 'Not yet')}</div>` : ''}
      <h3>Connects to</h3>
      <p>${v.connects}</p>
      <button class="cta" ${canUnlock(v) ? '' : 'disabled'}>${buyLabel}</button>
    </div>`;
  panel.hidden = false;
  panel.querySelector('.x').onclick = closePanel;
  panel.querySelector('.cta').onclick = () => unlockVenue(v);
  const zoom = zoomFor(v);
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
  const shift = innerWidth > 720 ? (panel.offsetWidth + 24) / 2 * (VIEW / innerHeight) / zoom : 0;
  flyTo(W(v.at[0], v.at[1]).addScaledVector(right, shift), zoom, 550);
}
function closePanel() { panel.hidden = true; state.selected = null; }
function unlockVenue(v) {
  if (!canUnlock(v)) return;
  state.cash -= v.req.money;
  const ids = [v.id];
  for (const id of ids) {
    const x = VENUES.find(y => y.id === id);
    x.unlocked = true;
    if (!state.unlocked.includes(id)) state.unlocked.push(id);
    rebuildVenue(x);
  }
  if (v.id === 'farm') farm ||= createFarm(game);
  if (v.id === 'hotel') hotel ||= createHotel(game);
  if (v.id === 'busstation') bus ||= createBusStation(game);
  if (v.id === 'parking') garage ||= createGarage(game);
  if (v.id === 'aquarium') aquarium ||= createAquarium(game);
  if (v.id === 'theater') theater ||= createTheater(game);
  if (v.id === 'giftshop') giftshop ||= createGiftShop(game);
  if (EXTRA[v.id]) ext(v.id);
  if (v.id === 'luxury') { state.luxury ||= { open: true }; luxury ||= createRestaurant(game, STEAKHOUSE); }
  closePanel();
  refreshHUD();
  save();
  flash(EXTRA[v.id] ? EXTRA[v.id].hello : v.id === 'farm' ? 'Farm unlocked! Visit it to plant your first crops.' : v.id === 'hotel' ? 'Hotel unlocked! Visit the lobby to check in your first guests.' : v.id === 'busstation' ? 'Bus Station unlocked! Sell tickets and send coach riders to your Hotel.' : v.id === 'parking' ? 'Parking Garage unlocked! Keep the cars moving and set your parking fee.' : v.id === 'aquarium' ? 'Aquarium unlocked! Feed the reef tank and sell your first tickets.' : v.id === 'theater' ? 'Grand Movie Theater unlocked! Sell tickets, keep the screens clean and pick the films.' : v.id === 'giftshop' ? 'General Store unlocked! Hire a cashier and a stocker to open the doors.' : v.id === 'luxury' ? 'Steakhouse unlocked! Hire a waiter, a maître d\', a grill chef and a busser to open.' : `${v.name} unlocked! It becomes playable in a later prototype.`);
}
const SURROUNDED = new Set(['restaurant', 'trattoria', 'luxury', 'hotel', 'busstation', 'parking', 'giftshop', 'theater', 'cityhall', 'warehouse', 'hospital', 'factory', 'stadium', 'mall']);
let afAsk = 0;
function onVenueClick(v) {
  if (state.busy || state.mode !== 'city') return;
  if (v.id === 'trattoria' && !v.unlocked) { flash(state.unlocked.includes('hotel') ? `Open the Trattoria from the Hotel lobby` : 'The Trattoria opens with the Hotel: unlock the Hotel first'); return; }
  if (v.id === 'trattoria') { game.goTrattoria(); return; }
  if (EXTRA[v.id]?.sub && !v.unlocked) { flash(state.unlocked.includes('university') ? `Build the ${v.name} from the University's campus map` : `The ${v.name} opens from the University: unlock the University first`); return; }
  if (v.id === 'animalfarm' && !v.unlocked) {
    // click once to see the price, again within 4 seconds to buy it
    const can = state.unlocked.includes('farm') && state.cash >= AF_COST;
    if (!can || performance.now() - afAsk > 4000) {
      afAsk = performance.now();
      flash(can ? `Click the Animal Farm again to buy it for ${money(AF_COST)}` : !state.unlocked.includes('farm') ? 'The Animal Farm opens next to the Farm: unlock the Farm first' : `The Animal Farm costs ${money(AF_COST)}: you have ${money(state.cash)}`);
      return;
    }
    afAsk = 0;
    const why = game.buyAnimalFarm();
    flash(why || 'The Animal Farm is open! Click it to go in and hire its keeper and collector.');
    return;
  }
  if (!v.unlocked) { openPanel(v); return; }
  if (v.id === 'restaurant' || v.id === 'farm' || v.id === 'hotel' || v.id === 'busstation' || v.id === 'parking' || v.id === 'aquarium' || v.id === 'theater' || v.id === 'animalfarm' || v.id === 'luxury' || v.id === 'giftshop' || EXTRA[v.id] || INTERIORS[v.id]) enterVenue(v);
  else flash(`The ${v.name} is open. Its gameplay comes in a later prototype.`);
}

// ---------- tweens ----------
const tweens = [];
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const tween = (dur, onUpdate) => new Promise(res => tweens.push({ t: 0, dur, onUpdate, res }));
function updateTweens(dtMs) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t = Math.min(1, tw.t + dtMs / tw.dur);
    tw.onUpdate(ease(tw.t));
    if (tw.t >= 1) { tweens.splice(i, 1); tw.res(); }
  }
}
function flyTo(target, zoom, dur) {
  const t0 = controls.target.clone(), z0 = camera.zoom;
  const off = camera.position.clone().sub(controls.target);
  return tween(dur, e => {
    controls.target.lerpVectors(t0, target, e);
    camera.position.copy(controls.target).add(off);
    camera.zoom = z0 + (zoom - z0) * e;
    camera.updateProjectionMatrix();
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- entering and leaving venues ----------
const iris = document.getElementById('iris');
const interiorCache = {};
let saved = null, rotAngle = 0, hall = null;
const show = (id, on) => { document.getElementById(id).hidden = !on; };
const game = { state, save, refresh: refreshHUD, openCount: () => VENUES.filter(v => v.unlocked).length, restaurant: () => (restaurant ||= createRestaurant(game)), farm: () => farm, hotel: () => hotel, trattoria: () => trattoria, luxury: () => luxury, animalfarm: () => animalfarm, giftshop: () => giftshop, warehouse: () => extra.warehouse, hospital: () => extra.hospital, factory: () => extra.factory, stadium: () => extra.stadium, mall: () => extra.mall, permitDiscount: () => permitDiscount(), university: () => extra.university, airport: () => extra.airport, harbor: () => extra.cruise, themepark: () => extra.themepark, college: id => extra[id], transit: () => extra.tram, zoo: () => extra.zoo, extras: () => Object.entries(extra), bus: () => bus, garage: () => garage, aquarium: () => aquarium, theater: () => theater,
  // the Aquarium moves the camera itself, between its map and each building
  // zoom to fit a fw x fh area at (x, z), the way a venue is framed when you walk in
  setCam: v => { camOffset.copy(v || CAM_BASE); }, // a venue view can look down more or less steeply
  fitTo: (x, z, fw, fh, max = 6) => { const side = innerWidth > 720 ? 318 : 0; game.focus(x, z, Math.min(max, ((innerWidth - side - 20) * VIEW) / (fw * innerHeight), ((innerHeight - 90) * VIEW) / (fh * innerHeight))); },
  focus: (x, z, zoom) => { const f = venueFocus(x, z, zoom); controls.target.copy(f.target); camera.position.copy(f.target).add(camOffset); camera.zoom = f.zoom; camera.updateProjectionMatrix(); },
  openTrattoria() {
    state.trattoria = { open: true }; trattoria ||= createRestaurant(game, TRATTORIA);
    const v = VENUES.find(x => x.id === 'trattoria'); v.unlocked = true; rebuildVenue(v); // its building on the map lights up
    save(); refreshHUD();
  },
  openAnimalFarm() {
    state.animalfarm = { open: true }; animalfarm ||= createAnimalFarm(game);
    const v = VENUES.find(x => x.id === 'animalfarm'); v.unlocked = true; rebuildVenue(v);
    save(); refreshHUD();
  },
  goTrattoria: () => enterVenue(VENUES.find(v => v.id === 'trattoria')),
  // the college football stadium and basketball arena open from the University's campus map
  openSub(id) {
    state[id] = { ...(state[id] || {}), open: true };
    const v = VENUES.find(x => x.id === id); v.unlocked = true; rebuildVenue(v);
    ext(id); save(); refreshHUD();
  },
  // buy the Animal Farm from the map or City Hall (it also opens from the Farm's gate): '' when bought, otherwise why not
  buyAnimalFarm() {
    if (state.animalfarm?.open) return '';
    if (!state.unlocked.includes('farm')) return 'The Animal Farm opens next to the Farm: unlock the Farm first';
    if (state.cash < AF_COST) return `The Animal Farm costs ${money(AF_COST)}: you have ${money(state.cash)}`;
    state.cash -= AF_COST;
    game.openAnimalFarm();
    return '';
  },
  // walk through a door to the venue next door (the Trattoria and the Hotel share a wall)
  goVenue: id => (id === 'trattoria' ? game.goTrattoria() : enterVenue(VENUES.find(v => v.id === id))),
  // screen position of a point in the scene on show (tips point arrows at it)
  project(w) { const v = w.clone().project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, on: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 }; },
  // a venue's building on the city map, in world coordinates
  venueAt(id) { const rec = venueGroups.get(id); if (!rec) return null; const p = new THREE.Vector3(); rec.group.getWorldPosition(p); p.y += 3; return p; },
  mode: () => state.mode,
  alerts: () => alertList,
  dayRunning: () => !!restaurant?.dayRunning(), dayInfo: () => restaurant?.dayInfo(),
  // closing time and after: public venues stop letting people in and send them home
  // closing: from last call at 8pm visitors start heading home, and nobody new comes in
  closing: () => { const d = restaurant?.dayInfo(); return d?.phase === 'closing' || d?.phase === 'paused' || (d?.phase === 'open' && !d.doors); },
  // every venue that has visitors walking out says how many are still inside; the day ends once they have all gone
  venuesIdle: () => [aquarium, giftshop, theater, farm, animalfarm, ...Object.values(extra)].every(v => !(v?.busy?.() > 0)),
  // the end-of-day sweep: whoever is still inside any venue is shown out
  closeVenues: () => { for (const v of [aquarium, giftshop, theater, farm, animalfarm, ...Object.values(extra)]) v?.closeOut?.(); }, income, flash: msg => { if (state.mode === 'city') flash(msg); }, isUnlocked: id => !!VENUES.find(v => v.id === id)?.unlocked };

// where to point the camera in a venue, leaving room for the side panel
// the direction that is 'right' on screen for the current camera, along the ground
const screenRight = () => new THREE.Vector3(camOffset.z, 0, -camOffset.x).normalize();
function venueFocus(x, z, zoom) {
  const side = innerWidth > 720 ? 318 : 0;
  const target = new THREE.Vector3(x, 0, z);
  if (side) target.add(screenRight().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom));
  return { target, zoom };
}

async function enterVenue(v) {
  if (state.busy) return;
  state.busy = true;
  const hop = state.mode === 'venue'; // straight from one venue to another, e.g. the Hotel to its Trattoria
  if (!hop) { closePanel(); setHover(null); saved = { target: controls.target.clone(), zoom: camera.zoom }; }
  document.getElementById('irisk').textContent = 'Heading into';
  document.getElementById('irisd').textContent = v.name;
  if (!hop) await flyTo(W(v.at[0], v.at[1]), 4, 650);
  iris.classList.add('on');
  await sleep(450);
  if (hop) {
    if (activeGame) { activeGame.leave(); activeGame = null; save(); }
    show('restui', false); show('hallui', false); show('farmui', false); show('hotelui', false); show('busui', false); show('garageui', false); show('aqui', false); show('thui', false); show('afui', false); show('gsui', false); show('whui', false); show('hpui', false); show('fcui', false); show('stui', false); show('mlui', false); show('trui', false); show('zooui', false); show('uniui', false); show('apui', false); show('hbui', false); show('tpui', false); show('cfui', false); show('cbui', false);
  }
  state.mode = 'venue'; here = v.id;
  tut?.entered(v.id);
  limits = VENUE_LIMITS; applyLimits();
  // The Cantina and the Farm share one label layer: drop the last venue's labels
  // (the new scene's labels are added back on its first render).
  gameLabels.domElement.replaceChildren();
  let zoom = 3.3, target = new THREE.Vector3();
  camOffset.copy(CAM_BASE);
  const note = document.getElementById('venuenote');
  if (v.id === 'restaurant' || v.id === 'trattoria' || v.id === 'luxury') {
    const r = v.id === 'trattoria' ? (trattoria ||= createRestaurant(game, TRATTORIA)) : v.id === 'luxury' ? (luxury ||= createRestaurant(game, STEAKHOUSE)) : (restaurant ||= createRestaurant(game));
    activeGame = r;
    activeScene = r.scene;
    const side = innerWidth > 720 ? 318 : 0;
    const [fw, fh] = r.fit;
    zoom = Math.min(r.zoom, ((innerWidth - side - 20) * VIEW) / (fw * innerHeight), ((innerHeight - 90) * VIEW) / (fh * innerHeight));
    target = r.center.clone();
    if (side) target.add(new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom));
    show('restui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    r.enter();
  } else if (v.id === 'farm') {
    farm ||= createFarm(game);
    activeGame = farm;
    activeScene = farm.scene;
    const side = innerWidth > 720 ? 318 : 0;
    const south = state.unlocked.includes('warehouse'); // the south fields make the farm deeper
    zoom = Math.min(farm.zoom, ((innerWidth - side - 20) * VIEW) / ((south ? 42 : 38) * innerHeight), ((innerHeight - 90) * VIEW) / ((south ? 40 : 30) * innerHeight));
    target = new THREE.Vector3(0, 0, south ? 7 : 0);
    if (side) target.add(new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom));
    show('farmui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    farm.enter();
  } else if (v.id === 'animalfarm') {
    animalfarm ||= createAnimalFarm(game);
    activeGame = animalfarm;
    activeScene = animalfarm.scene;
    const side = innerWidth > 720 ? 318 : 0;
    const [fw, fh] = animalfarm.fit || [38, 30];
    zoom = Math.min(animalfarm.zoom, ((innerWidth - side - 20) * VIEW) / (fw * innerHeight), ((innerHeight - 90) * VIEW) / (fh * innerHeight));
    target = (animalfarm.center || new THREE.Vector3()).clone();
    if (side) target.add(new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom));
    show('afui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    animalfarm.enter();
  } else if (EXTRA[v.id]) {
    const g = ext(v.id);
    activeGame = g;
    activeScene = g.scene;
    const side = innerWidth > 720 ? 318 : 0;
    const [fw, fh] = g.fit;
    zoom = Math.min(g.zoom, ((innerWidth - side - 20) * VIEW) / (fw * innerHeight), ((innerHeight - 90) * VIEW) / (fh * innerHeight));
    target = g.center.clone();
    if (g.cam) camOffset.copy(g.cam);
    if (side) target.add(screenRight().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom));
    if (g.limits) { limits = g.limits; applyLimits(); }
    show(EXTRA[v.id].ui, true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    g.enter();
  } else if (v.id === 'giftshop') {
    giftshop ||= createGiftShop(game);
    activeGame = giftshop;
    activeScene = giftshop.scene;
    const side = innerWidth > 720 ? 318 : 0;
    const [fw, fh] = giftshop.fit;
    zoom = Math.min(giftshop.zoom, ((innerWidth - side - 20) * VIEW) / (fw * innerHeight), ((innerHeight - 90) * VIEW) / (fh * innerHeight));
    target = giftshop.center.clone();
    if (side) target.add(new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom));
    show('gsui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    giftshop.enter();
  } else if (v.id === 'hotel') {
    hotel ||= createHotel(game);
    activeGame = hotel;
    activeScene = hotel.scene;
    const side = innerWidth > 720 ? 318 : 0;
    zoom = Math.min(hotel.zoom, ((innerWidth - side - 20) * VIEW) / (34 * innerHeight), ((innerHeight - 90) * VIEW) / (28 * innerHeight));
    if (side) target = new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom);
    show('hotelui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    hotel.enter();
  } else if (v.id === 'busstation') {
    bus ||= createBusStation(game);
    activeGame = bus;
    activeScene = bus.scene;
    const side = innerWidth > 720 ? 318 : 0;
    zoom = Math.min(bus.zoom, ((innerWidth - side - 20) * VIEW) / (36 * innerHeight), ((innerHeight - 90) * VIEW) / (30 * innerHeight));
    if (side) target = new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom);
    show('busui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    bus.enter();
  } else if (v.id === 'parking') {
    garage ||= createGarage(game);
    activeGame = garage;
    activeScene = garage.scene;
    const side = innerWidth > 720 ? 318 : 0;
    zoom = Math.min(garage.zoom, ((innerWidth - side - 20) * VIEW) / (40 * innerHeight), ((innerHeight - 90) * VIEW) / (32 * innerHeight));
    if (side) target = new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom);
    show('garageui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    garage.enter();
  } else if (v.id === 'theater') {
    theater ||= createTheater(game);
    activeGame = theater;
    activeScene = theater.scene;
    const side = innerWidth > 720 ? 318 : 0;
    const [fw, fh] = theater.fit;
    zoom = Math.min(theater.zoom, ((innerWidth - side - 20) * VIEW) / (fw * innerHeight), ((innerHeight - 90) * VIEW) / (fh * innerHeight));
    target = theater.center.clone();
    if (side) target.add(new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom));
    limits = { minZoom: 0.5, maxZoom: 5 }; applyLimits();
    show('thui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    theater.enter();
  } else if (v.id === 'aquarium') {
    aquarium ||= createAquarium(game);
    activeGame = aquarium;
    activeScene = aquarium.scene;
    limits = { minZoom: 0.6, maxZoom: 6 }; applyLimits();
    const f = aquarium.view();
    ({ target, zoom } = venueFocus(f.at[0], f.at[1], f.zoom));
    show('aqui', true);
    gameLabels.domElement.style.display = '';
    note.hidden = true;
    aquarium.enter();
  } else {
    if (v.id === 'cityhall') hallScene();
    interiorCache[v.id] ||= INTERIORS[v.id].build();
    activeScene = interiorCache[v.id];
    if (v.id === 'cityhall') {
      hall ||= createCityHall(game, { redecorate: hallScene, complete, buyAnimalFarm: () => game.buyAnimalFarm(), canUnlock, unlockVenue, goalMet, goalText, restaurant: game.restaurant, farm: () => farm, hotel: () => hotel, trattoria: () => trattoria, luxury: () => luxury, animalfarm: () => animalfarm, giftshop: () => giftshop, bankCap, capFor, nextPermit });
      hall.render();
      show('hallui', true);
      note.hidden = true;
      const side = innerWidth > 720 ? 318 : 0;
      zoom = Math.min(3.3, ((innerWidth - side - 20) * VIEW) / (24 * innerHeight));
      if (side) target = new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(side / 2 * (VIEW / innerHeight) / zoom);
    } else {
      note.textContent = INTERIORS[v.id].note;
      note.hidden = false;
    }
  }
  // the street outside: grass, sidewalk, roads, trees and houses round the building (once per venue)
  if (SURROUNDED.has(v.id) && !activeScene.userData.surround) { activeScene.userData.surround = true; const fb = footprint(activeScene); window.__fp = { ...(window.__fp || {}), [v.id]: [fb.min.toArray().map(n => +n.toFixed(1)), fb.max.toArray().map(n => +n.toFixed(1))] }; addSurroundings(activeScene, fb, v.id.length * 7 + 3); }
  controls.target.copy(target);
  camera.position.copy(target).add(camOffset);
  camera.zoom = zoom; camera.updateProjectionMatrix();
  labelRenderer.domElement.style.display = 'none';
  show('hint', false); show('rotate', false); show('venuebar', true);
  document.getElementById('venuetitle').textContent = v.name;
  await sleep(200);
  iris.classList.remove('on');
  await sleep(420);
  state.busy = false;
}

async function leaveVenue() {
  if (state.busy || state.mode !== 'venue') return;
  state.busy = true;
  document.getElementById('irisk').textContent = 'Back to';
  document.getElementById('irisd').textContent = 'the city';
  iris.classList.add('on');
  await sleep(450);
  if (activeGame) { activeGame.leave(); activeGame = null; save(); }
  show('restui', false); show('hallui', false); show('farmui', false); show('hotelui', false); show('busui', false); show('garageui', false); show('aqui', false); show('thui', false); show('afui', false); show('gsui', false); show('whui', false); show('hpui', false); show('fcui', false); show('stui', false); show('mlui', false); show('trui', false); show('zooui', false); show('uniui', false); show('apui', false); show('hbui', false); show('tpui', false); show('cfui', false); show('cbui', false);
  gameLabels.domElement.style.display = 'none';
  activeScene = city;
  state.mode = 'city';
  tut?.left(); here = null;
  camOffset.copy(CAM_BASE);
  limits = CITY_LIMITS; applyLimits();
  controls.target.copy(saved.target);
  camera.position.copy(saved.target).add(camOffset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rotAngle));
  camera.zoom = 4; camera.updateProjectionMatrix();
  labelRenderer.domElement.style.display = '';
  renderer.domElement.style.cursor = '';
  show('hint', true); show('rotate', true); show('venuebar', false); show('venuenote', false);
  refreshHUD();
  iris.classList.remove('on');
  await flyTo(saved.target, saved.zoom, 700);
  state.busy = false;
}
document.getElementById('back').onclick = leaveVenue;
document.getElementById('daystart').onclick = () => { restaurant?.startFromHud(); refreshHUD(); };
addEventListener('keydown', e => { if (e.key === 'Escape') { if (state.mode === 'venue') leaveVenue(); else closePanel(); } });

document.querySelectorAll('#speed button[data-speed]').forEach(b => b.addEventListener('click', () => {
  state.speed = +b.dataset.speed;
  document.querySelectorAll('#speed button[data-speed]').forEach(x => x.classList.toggle('active', x === b));
}));
document.getElementById('home-btn').onclick = async () => {
  if (state.busy || state.mode !== 'city') return;
  state.busy = true;
  save();
  document.getElementById('loading').textContent = 'Saving your city…';
  document.getElementById('loading').hidden = false;
  await flush();
  location.reload();
};
document.querySelectorAll('#rotate button[data-rot]').forEach(b => b.addEventListener('click', async () => {
  if (state.busy) return;
  state.busy = true;
  const from = rotAngle, to = rotAngle + (+b.dataset.rot) * (Math.PI / 2);
  const up = new THREE.Vector3(0, 1, 0);
  await tween(450, e => {
    camera.position.copy(controls.target).add(camOffset.clone().applyAxisAngle(up, from + (to - from) * e));
    camera.lookAt(controls.target);
  });
  rotAngle = to;
  state.busy = false;
}));

// ---------- main loop ----------
const clock = new THREE.Clock();
let elapsed = 0, simTime = 0;
const popEase = t => { const c = 1.70158 * 1.3; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

// ---------- alerts: a venue that has stalled (out of stock, a line nobody serves) gets a chip under the top bar ----------
let alertList = [], alertT = 0, hudT = 0;
const alertSince = {};
const ALERT_SRC = [['restaurant', () => restaurant], ['trattoria', () => trattoria], ['luxury', () => luxury], ['farm', () => farm], ['animalfarm', () => animalfarm], ['hotel', () => hotel], ['busstation', () => bus], ['parking', () => garage], ['aquarium', () => aquarium], ['theater', () => theater], ['giftshop', () => giftshop], ['warehouse', () => extra.warehouse], ['hospital', () => extra.hospital], ['factory', () => extra.factory], ['stadium', () => extra.stadium], ['mall', () => extra.mall], ['tram', () => extra.tram], ['zoo', () => extra.zoo], ['university', () => extra.university], ['airport', () => extra.airport], ['cruise', () => extra.cruise], ['themepark', () => extra.themepark], ['cfootball', () => extra.cfootball], ['cbasket', () => extra.cbasket]];
function checkAlerts() {
  const now = performance.now(), list = [];
  // nothing to report until the day is under way (and nothing on day 1 before you press Start)
  const ph = restaurant?.dayInfo()?.phase, live = ph === 'open' || ph === 'closing';
  for (const [id, get] of ALERT_SRC) {
    let a = null; if (live) try { a = get()?.alert?.() || null; } catch { a = null; }
    if (!a) { delete alertSince[id]; continue; }
    alertSince[id] ??= now;
    if (now - alertSince[id] > (a.bad ? 1500 : 4000)) list.push({ venue: id, name: id === 'restaurant' ? 'Cantina' : VENUES.find(v => v.id === id)?.name || id, ...a });
  }
  list.sort((a, b) => b.bad - a.bad);
  alertList = list;
  const closingNow = ph === 'closing' ? closingVenues() : [];
  // the bell in the top bar counts them; its list opens only when you click it
  const bell = document.getElementById('bellbtn'), cnt = document.getElementById('bcount');
  cnt.hidden = !list.length; cnt.textContent = list.length;
  bell.classList.toggle('has', list.length > 0); bell.classList.toggle('bad', list.some(a => a.bad));
  bell.classList.toggle('closing', closingNow.length > 0); document.getElementById('bclose').hidden = !closingNow.length;
  const nameOf = id => (id === 'restaurant' ? 'Cantina' : VENUES.find(v => v.id === id)?.name || id);
  const closingHtml = closingNow.length ? `<div class="ahead">Still closing</div>` + closingNow.map(([id, t]) => `<button class="alert closing" data-go="${id}"><b>${nameOf(id)}</b><span>${t}</span>${here === id ? '' : '<em>Go &#10148;</em>'}</button>`).join('') : '';
  const html = closingHtml + `<div class="ahead">Notifications</div>` + (list.length ? list.map(a => `<button class="alert ${a.bad ? 'bad' : ''}" data-go="${a.venue}"><b>${a.name}</b><span>${a.text}</span>${here === a.venue ? '' : '<em>Go &#10148;</em>'}</button>`).join('') : `<div class="aok">${live ? 'All good: nothing needs you right now.' : 'Nothing yet: notifications start once the day is under way.'}</div>`);
  const box = document.getElementById('alerts');
  if (box.dataset.h !== html) {
    box.dataset.h = html; box.innerHTML = html;
    box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { box.hidden = true; if (here !== b.dataset.go) game.goVenue(b.dataset.go); });
  }
}
document.getElementById('bellbtn').onclick = e => {
  e.stopPropagation();
  const box = document.getElementById('alerts');
  checkAlerts();
  box.hidden = !box.hidden;
  const r = document.getElementById('bellbtn').getBoundingClientRect();
  box.style.top = `${r.bottom + 8}px`; box.style.left = `${Math.max(8, Math.min(innerWidth - 300, r.left))}px`;
};
document.addEventListener('pointerdown', e => { const box = document.getElementById('alerts'); if (!box.hidden && !box.contains(e.target) && !e.target.closest('#bellbtn')) box.hidden = true; });
// Goals open from the top bar, like the notifications
document.getElementById('goalbtn').onclick = e => {
  e.stopPropagation();
  const box = document.getElementById('goals');
  tut?.renderGoals?.();
  box.hidden = !box.hidden;
  const r = document.getElementById('goalbtn').getBoundingClientRect();
  box.style.top = `${r.bottom + 8}px`; box.style.left = `${Math.max(8, Math.min(innerWidth - 330, r.left))}px`;
};
document.addEventListener('pointerdown', e => { const box = document.getElementById('goals'); if (!box.hidden && !box.contains(e.target) && !e.target.closest('#goalbtn')) box.hidden = true; });
// venue side panels: the live status cards stay on top, everything else (staff, upgrades, menu...) sits behind tabs
// so the panel is one short card instead of a long scroll
const panelTabs = [];
for (const id of ['rest', 'farmp', 'afp', 'hotelp', 'busp', 'garagep', 'aqp', 'thp', 'gsp', 'zp', 'trp', 'up', 'cfp', 'cbp', 'airp']) {
  const aside = document.getElementById(id);
  const secs = [...aside.children].filter(x => x.tagName === 'SECTION' && !x.hasAttribute('data-keep') && x.querySelector(':scope > h4'));
  if (secs.length < 2) continue;
  const nav = document.createElement('nav'); nav.className = 'ptabs frost';
  aside.insertBefore(nav, aside.children[1]); // right under the status card, so the tabs are always in reach
  const key = `ptab-${id}`;
  let cur = +(localStorage.getItem(key) || 0);
  const btns = secs.map((sec, i) => {
    const b = document.createElement('button'); b.textContent = sec.querySelector(':scope > h4').textContent;
    b.onclick = () => { cur = i; localStorage.setItem(key, i); show(); aside.scrollTop = 0; };
    nav.appendChild(b); return b;
  });
  const show = () => {
    if (secs[cur]?.hidden) cur = 0;
    secs.forEach((sec, i) => { sec.classList.toggle('tabhid', i !== cur); btns[i].classList.toggle('on', i === cur); btns[i].hidden = sec.hidden; });
  };
  show();
  panelTabs.push(show);
}
// the Venues pill opens a quick list of every venue you can walk into
const PLAYABLE = ['restaurant', 'trattoria', 'luxury', 'farm', 'animalfarm', 'hotel', 'busstation', 'parking', 'aquarium', 'theater', 'giftshop', 'warehouse', 'hospital', 'factory', 'stadium', 'mall', 'zoo', 'tram', 'university', 'airport', 'cruise', 'themepark', 'cfootball', 'cbasket', 'cityhall'];
function venueMenu() {
  let m = document.getElementById('vmenu');
  if (m) { m.remove(); return; }
  m = document.createElement('div'); m.id = 'vmenu'; m.className = 'frost';
  const list = PLAYABLE.map(id => VENUES.find(v => v.id === id)).filter(v => v && (v.unlocked || v.id === 'cityhall') && (v.id !== 'trattoria' || state.trattoria?.open));
  m.innerHTML = list.map(v => `<button data-go="${v.id}" class="${here === v.id ? 'on' : ''}">${v.id === 'restaurant' ? 'Cantina' : v.name}</button>`).join('') + (here ? '<button data-go="map">City map</button>' : '');
  const r = document.getElementById('unlocked').closest('.stat').getBoundingClientRect();
  m.style.left = `${r.left}px`; m.style.top = `${r.bottom + 6}px`;
  document.body.appendChild(m);
  m.querySelectorAll('button').forEach(b => b.onclick = () => { m.remove(); if (state.busy) return; if (b.dataset.go === 'map') leaveVenue(); else if (here !== b.dataset.go) game.goVenue(b.dataset.go); });
}
document.getElementById('unlocked').closest('.stat').onclick = venueMenu;
// the money screen: click your cash for where today's money comes from and where it goes, venue by venue
const simOf = id => ({ restaurant, trattoria, luxury, farm, animalfarm, hotel, busstation: bus, parking: garage, aquarium, theater, giftshop, warehouse: extra.warehouse, hospital: extra.hospital, factory: extra.factory, stadium: extra.stadium, mall: extra.mall, tram: extra.tram, zoo: extra.zoo, university: extra.university, airport: extra.airport, cruise: extra.cruise, themepark: extra.themepark, cfootball: extra.cfootball, cbasket: extra.cbasket })[id];
// a venue is complete once every staff slot is filled and everything it sells you has been bought
function complete(id) {
  const v = game.isUnlocked(id) && simOf(id); if (!v?.buys) return false;
  try { return v.buys().every(Boolean) && (v.jobs?.() || []).every(j => j.price == null); } catch { return false; }
}
game.complete = complete;
const COMPLETE = new Set();
game.isComplete = id => COMPLETE.has(id); // cheap: last result of the gold-star check
function syncComplete() {
  for (const rec of venueGroups.values()) {
    const on = rec.v.unlocked && complete(rec.v.id);
    if (on) COMPLETE.add(rec.v.id); else COMPLETE.delete(rec.v.id);
    rec.glow.visible = on; rec.label.element.classList.toggle('done', on);
  }
}
game.completeSet = () => COMPLETE;
setInterval(syncComplete, 2000);
const ledger = createMoney(game, { here: () => here, get: simOf });
game.dayClosing = () => ledger.closing();
game.dayStarted = () => ledger.reset();
document.getElementById('cash').closest('.stat').onclick = () => (ledger.isOpen() ? ledger.hide() : ledger.show());

const SPEED_BASE = 3;
// A slow computer gets fewer pixels: when frames keep taking longer than ~1/30 s, the picture is drawn at a lower
// resolution (it only ever steps down, so it never flickers back and forth).
const perf = { t: 0, n: 0 };
function watchFrames(raw) {
  if (raw > 0.25) return; // a hidden tab or a hitch says nothing about the computer
  perf.t += raw; perf.n++;
  if (perf.t < 3) return;
  const avg = perf.t / perf.n, pr = renderer.getPixelRatio();
  perf.t = perf.n = 0;
  // never below one pixel per screen pixel: under that, the painted maps and every label go blurry
  const floor = Math.min(1, devicePixelRatio);
  if (avg > 1 / 30 && pr > floor) renderer.setPixelRatio(Math.max(floor, pr >= 1.5 ? pr - 0.5 : pr - 0.25));
}
function animate() {
  const raw = clock.getDelta();
  watchFrames(raw);
  const dt = Math.min(raw, 0.05);
  elapsed += dt * 1000;
  tut?.tick(dt);
  ledger.outside(here); ledger.tick(dt);
  alertT -= dt; if (alertT <= 0) { alertT = 0.5; checkAlerts(); }
  // inside a venue, fixed scenery (including anything just bought) is merged into a few draws every so often
  bakeT -= raw; if (activeScene !== bakedScene) { bakedScene = activeScene; bakeT = 0; }
  if (bakeT <= 0) { bakeT = 1.5; if (activeScene !== city) bakeTagged(activeScene); }
  hudT -= dt; if (hudT <= 0) { hudT = 0.25; refreshHUD(); panelTabs.forEach(f => f()); }
  // 1x is the old 3x; after last call the player can click Skip to close to run the rest of the day fast
  const mul = state.speed * SPEED_BASE;
  const sdt = tut?.paused() ? 0 : dt * (mul && restaurant?.fastForward() ? Math.max(mul, 12) : mul);
  simTime += sdt;
  updateTweens(dt * 1000);

  if (state.mode === 'city') {
    if (pointerDirty && !state.busy) { pointerDirty = false; setHover(pick()); }
    for (const rec of venueGroups.values()) {
      const pt = THREE.MathUtils.clamp((elapsed - rec.popAt) / 550, 0, 1);
      const pop = pt <= 0 ? 0.001 : popEase(pt);
      const target = state.hovered === rec.v || state.selected === rec.v ? 1 : 0;
      rec.lift += (target - rec.lift) * Math.min(1, dt * 12);
      rec.group.scale.setScalar(pop * (1 + rec.lift * (rec.size > 20 ? 0.015 : 0.04)));
      rec.group.position.y = rec.lift * 0.5;
    }
    updateCars(sdt);
    for (const f of animated.flags) f.rotation.x = Math.sin(simTime * 3 + f.userData.phase) * 0.35;
    for (const b of animated.boats) { b.g.position.y = -1.2 + Math.sin(simTime * 1.5 + b.phase) * 0.12; b.g.rotation.z = Math.sin(simTime + b.phase) * 0.05; }
    sun.position.copy(controls.target).add(SUN_OFFSET);
    sun.target.position.copy(controls.target);
  } else if (activeGame) {
    if (pointerDirty && !state.busy) {
      pointerDirty = false;
      const hit = gameHit();
      activeGame.hover(hit);
      renderer.domElement.style.cursor = hit ? 'pointer' : '';
    }
    safely(activeGame, sdt);
  } else {
    const s = activeScene.userData;
    (s.flags || []).forEach(f => { f.rotation.x = Math.sin(simTime * 3 + f.userData.phase) * 0.3; });
    if (s.spin) s.spin.rotation.y += dt * 0.8;
    if (hall && state.mode === 'venue' && activeScene === interiorCache.cityhall) hall.update(dt);
  }

  // the Cantina runs the city's day, so it keeps going while you are somewhere else
  if (restaurant && activeGame !== restaurant) safely(restaurant, sdt);
  // crops keep growing (and farmhands keep working) wherever you are
  if (farm && activeGame !== farm) safely(farm, sdt);
  if (animalfarm && activeGame !== animalfarm) safely(animalfarm, sdt);
  // hotel guests keep checking in and out too
  if (hotel && activeGame !== hotel) safely(hotel, sdt);
  // the Trattoria follows the Cantina's day
  if (trattoria && activeGame !== trattoria) safely(trattoria, sdt);
  if (luxury && activeGame !== luxury) safely(luxury, sdt);
  if (bus && activeGame !== bus) safely(bus, sdt);
  if (garage && activeGame !== garage) safely(garage, sdt);
  if (aquarium && activeGame !== aquarium) safely(aquarium, sdt);
  if (theater && activeGame !== theater) safely(theater, sdt);
  if (giftshop && activeGame !== giftshop) safely(giftshop, sdt);
  for (const g of Object.values(extra)) if (activeGame !== g) safely(g, sdt);

  checkVault(dt);
  ledger.sync();
  controls.update();
  renderer.render(activeScene, camera);
  if (state.mode === 'city') labelRenderer.render(city, camera);
  else if (activeGame) gameLabels.render(activeScene, camera);
  requestAnimationFrame(animate);
}

// One venue hitting a bug must not stop the whole game: log it (once a second at most) and keep going.
let lastBug = 0;
function safely(v, dt) {
  const c0 = state.cash;
  try { const n = Math.max(1, Math.ceil(dt / 0.15 - 1e-6)); for (let i = 0; i < n; i++) v.update(dt / n); } // big steps are cut up so fast speeds play the same
  catch (e) { if (performance.now() - lastBug > 1000) { lastBug = performance.now(); console.error('venue update failed', e); } }
  ledger.track(v, state.cash - c0);
}

// ---------- clicks that survive a panel refresh ----------
// The side panels redraw a few times a second while the clock runs. A press that lands just before a redraw
// would release on a brand-new copy of the button, and the browser drops that click. So if the button pressed
// is gone by the time the mouse comes up, click its replacement under the pointer (same data, same id or label).
{
  const keyOf = b => {
    const attrs = [...b.attributes].filter(x => x.name === 'id' || x.name.startsWith('data-')).map(x => `${x.name}=${x.value}`).sort().join('&');
    return attrs || 'text=' + b.textContent.trim().replace(/\s+/g, ' ');
  };
  let down = null;
  document.addEventListener('pointerdown', e => {
    const b = e.button === 0 && e.target.closest?.('button');
    down = b ? { b, key: keyOf(b) } : null;
  }, true);
  document.addEventListener('pointerup', e => {
    const d = down; down = null;
    if (!d || d.b.isConnected) return; // still there: the normal click goes through
    const twin = document.elementFromPoint(e.clientX, e.clientY)?.closest('button');
    if (twin && twin !== d.b && !twin.disabled && keyOf(twin) === d.key) twin.click();
  }, true);
}

// ---------- boot ----------
(async () => {
  try { await Promise.race([document.fonts.load('700 64px Fredoka'), sleep(2500)]); } catch {}
  refreshHUD();
  buildTerrain();
  buildRoads();
  buildSquare();
  buildVenues();
  buildHouses();
  buildCountryside();
  buildCars();
  // houses, trees, roads and hills never move: merge them by material (venues are baked on their own, cars and boats move)
  bakeStatic(city, [...[...venueGroups.values()].map(r => r.group), ...animated.boats.map(b => b.g), ...cars.map(c => c.g)]);
  if (state.cash > bankCap()) state.cash = bankCap(); // older saves: trim to the vault without counting it as lost
  restaurant = createRestaurant(game); // its day is the city's day
  refreshHUD();
  if (state.unlocked.includes('farm')) farm = createFarm(game);
  if (state.animalfarm?.open) animalfarm = createAnimalFarm(game);
  if (state.unlocked.includes('hotel')) hotel = createHotel(game);
  if (state.trattoria?.open) trattoria = createRestaurant(game, TRATTORIA);
  if (state.unlocked.includes('luxury')) { state.luxury ||= { open: true }; luxury = createRestaurant(game, STEAKHOUSE); }
  if (state.unlocked.includes('busstation')) bus = createBusStation(game);
  if (state.unlocked.includes('parking')) garage = createGarage(game);
  if (state.unlocked.includes('aquarium')) aquarium = createAquarium(game);
  if (state.unlocked.includes('theater')) theater = createTheater(game);
  if (state.unlocked.includes('giftshop')) giftshop = createGiftShop(game);
  for (const id of Object.keys(EXTRA)) if (state.unlocked.includes(id) || (EXTRA[id].sub && state[id]?.open)) ext(id);
  permitDiscount();
  tut = createTutorial(game, { venues: VENUES, canUnlock, goalMet, goalText, goalAt, bankCap, trattCost: TRATT_COST, afCost: AF_COST, hello: Object.fromEntries(Object.entries(EXTRA).map(([id, e]) => [id, e.hello])) });
  document.getElementById('loading').hidden = true;
  clock.start();
  animate();
})();
