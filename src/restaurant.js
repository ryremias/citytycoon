import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { C, makeKit, textMaterial } from './kit.js';

// ---------- menu, layout and staff ----------
export const DISHES = {
  taco:        { name: 'Tacos',       price: 8,  time: 4, station: 'comal' },
  quesadilla:  { name: 'Quesadilla',  price: 9,  time: 5, station: 'comal' },
  burrito:     { name: 'Burrito',     price: 12, time: 6, station: 'wrap' },
  chimichanga: { name: 'Chimichanga', price: 15, time: 8, station: 'fryer' },
};
const DISH_KEYS = Object.keys(DISHES);
const DISH_WEIGHTS = [3, 2, 2.5, 2.5];

const ICON = {
  taco: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 17a9 9 0 0 1 18 0z" fill="#f2c94c" stroke="#2f3b4a" stroke-width="1.6" stroke-linejoin="round"/><path d="M6.6 14c1.5-1.6 3.3-2.4 5.4-2.4s3.9.8 5.4 2.4" fill="none" stroke="#3cb371" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="12.9" r="1.1" fill="#e5484d"/><circle cx="14.2" cy="12.9" r="1.1" fill="#e5484d"/></svg>',
  quesadilla: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 18.5L12 5l8 13.5z" fill="#f6c768" stroke="#2f3b4a" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.4 15h7.2M10.2 12h3.6" stroke="#e08a1e" stroke-width="1.6" stroke-linecap="round"/></svg>',
  burrito: '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="2.5" y="8" width="19" height="8.5" rx="4.2" fill="#ecd3a0" stroke="#2f3b4a" stroke-width="1.6"/><path d="M9 8.3l-2.2 8M14.5 8.3l-2.2 8" stroke="#c89b6a" stroke-width="1.5"/><circle cx="19" cy="12.2" r="1.6" fill="#3cb371"/></svg>',
  chimichanga: '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="2.5" y="8" width="19" height="8.5" rx="4.2" fill="#e08a1e" stroke="#2f3b4a" stroke-width="1.6"/><circle cx="8" cy="11" r=".9" fill="#fde68a"/><circle cx="12" cy="13.4" r=".9" fill="#fde68a"/><circle cx="16" cy="10.8" r=".9" fill="#fde68a"/><path d="M10 6.2c1.4-1 3-1 4.2 0" stroke="#fffdf7" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>',
};

const TABLES = [[-6, -1], [-1.5, -1], [-6, 4.5], [-1.5, 4.5], [3.6, 0.6], [3.6, 5.2]];
const TABLE_COST = [0, 0, 0, 150, 300, 500];
const CHAIR_COLORS = [C.red, C.green, C.orange, C.blue, C.purple, C.gold];
const STATIONS = [
  { id: 'comal', name: 'Comal', x: -7.2, dishes: 'Tacos, quesadillas' },
  { id: 'wrap', name: 'Burrito bar', x: -3.8, dishes: 'Burritos' },
  { id: 'fryer', name: 'Fryer', x: -0.4, dishes: 'Chimichangas' },
];
const COUNTER_Z = -6.8, STAND_Z = -5.2;
const PASS_X = [3.2, 4.4, 5.6];
const EXIT = new THREE.Vector3(13, 0, 6.6);
const DAY_LEN = 150;
const MAX_QUEUE = 4;

export const STAFF = [
  // cost = price of the 1st, 2nd, 3rd hire; wage is per worker per day
  { id: 'server', name: 'Server', role: 'Takes orders, serves food, collects cash', cost: [90, 220, 400], wage: 15, kind: 'job', shirt: C.green },
  { id: 'host', name: 'Host', role: 'Seats waiting guests for you', cost: [80], wage: 10, kind: 'job', shirt: C.purple },
  { id: 'cook', name: 'Cook', role: 'Starts orders at free stations', cost: [140, 320], wage: 20, kind: 'job', shirt: C.paper },
  { id: 'prep', name: 'Prep cook', role: 'Support: cooking is 30% faster', cost: [180], wage: 15, kind: 'support', shirt: C.orange },
  { id: 'mariachi', name: 'Mariachi band', role: 'Support: guests stay patient 30% longer', cost: [240], wage: 20, kind: 'support', shirt: C.ink },
  { id: 'trucker', name: 'Trucker', role: 'Support: hauls farm produce, ingredients 40% cheaper', cost: [350], wage: 25, kind: 'support', needs: 'farm', shirt: C.blue },
];
const COOK_HOMES = [[-3.8, -4.4], [-6.4, -4.4]];
const SERVER_HOMES = [[6.6, -4.2], [7.8, -3.0], [5.4, -3.0]];
const ORDINAL = ['1st', '2nd', '3rd'];

const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const HAIR = [C.ink, 0x5a3b22, 0x3b2a1a, 0xc9a05a, 0x8a3b2a];
const SHIRTS = [C.red, C.blue, C.gold, C.green, C.pink, C.purple, C.orange, 0x14b8a6];
const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const pickWeighted = () => {
  let r = Math.random() * DISH_WEIGHTS.reduce((a, b) => a + b, 0);
  for (let i = 0; i < DISH_KEYS.length; i++) { r -= DISH_WEIGHTS[i]; if (r <= 0) return DISH_KEYS[i]; }
  return DISH_KEYS[0];
};
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

function label(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return new CSS2DObject(el);
}

// ---------- the game ----------
export function createRestaurant(game) {
  const S = game.state;
  S.staff ||= {};
  for (const s of STAFF) S.staff[s.id] = Math.min(s.cost.length, +S.staff[s.id] || 0); // older saves stored true/false
  S.tables ??= 3;
  S.stock ??= 30;
  S.credit ??= 0; // owed to the supplier, paid back at the end of the day
  const CREDIT_LIMIT = 40;
  S.meals ??= 0;
  S.day ??= 1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf6e7cf);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9b48a, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(14, 22, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const k = makeKit(false);
  const room = new THREE.Group();
  scene.add(room);
  let hits = [];
  const addHit = (parent, w, h, d, x, y, z, act) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_MAT);
    m.position.set(x, y, z);
    m.userData.act = act;
    parent.add(m);
    hits.push(m);
    return m;
  };
  const dropHit = m => { hits = hits.filter(h => h !== m); m.parent?.remove(m); };

  // ---------- room ----------
  const flags = [];
  (function buildRoom() {
    for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) {
      const x = -9 + i * 2, z = -7 + j * 2;
      const kitchen = z < -5;
      const col = kitchen ? ((i + j) % 2 ? 0xd9dde3 : 0xeef0f3) : ((i + j) % 2 ? 0xd9774a : 0xf3b27a);
      k.box(room, 2, 0.3, 2, col, x, -0.3, z, { edges: false }).castShadow = false;
    }
    k.box(room, 20.4, 0.5, 16.4, C.ink, 0, -0.8, 0);
    k.box(room, 20.4, 5, 0.4, C.adobe, 0, 0, -8.2);
    k.box(room, 0.4, 5, 16.4, C.adobe, -10.2, 0, 0);
    k.box(room, 20.4, 0.5, 0.45, C.terracotta, 0, 0, -8.2);
    k.box(room, 0.45, 0.5, 16.4, C.terracotta, -10.2, 0, 0);
    for (const z of [-1, 4.5]) k.box(room, 0.2, 1.6, 2.4, C.glass, -9.95, 2, z);
    // low front walls with a doorway on the right
    k.box(room, 0.3, 1.0, 9.6, C.adobe, 10.05, 0, -3.4);
    k.box(room, 0.3, 1.0, 2.0, C.adobe, 10.05, 0, 7.2);
    k.box(room, 16.6, 1.0, 0.3, C.adobe, 1.6, 0, 8.05);
    for (const z of [1.5, 6.1]) k.box(room, 0.35, 3.4, 0.35, C.wood, 10.05, 0, z);
    k.box(room, 0.4, 0.5, 5.0, C.wood, 10.05, 3.4, 3.8);
    k.sign(room, 'ABIERTO', 2.4, 0.5, 10.2, 2.7, 3.8, { bg: '#3cb371', fg: '#fffdf7' }).rotation.y = Math.PI / 2;
    // papel picado
    const cols = [C.red, C.orange, C.gold, C.green, C.blue, C.purple, C.pink];
    for (const z of [-3.4, 2.0, 6.6]) {
      k.box(room, 19.6, 0.03, 0.03, C.ink, 0, 4.78, z, { edges: false });
      for (let i = 0; i < 24; i++) {
        const f = k.flag(room, 0.55, 0.6, cols[(i + Math.round(z)) % cols.length], -9.5 + i * 0.82, 4.5, z);
        f.userData.phase = i * 0.6 + z;
        flags.push(f);
      }
    }
    // kitchen line along the back wall
    k.box(room, 11.2, 1.3, 1.6, C.paper, -3.8, 0, COUNTER_Z);
    k.box(room, 11.4, 0.12, 1.7, C.steel, -3.8, 1.3, COUNTER_Z);
    // comal
    k.box(room, 2.6, 0.2, 1.2, 0x3a3a3a, -7.2, 1.42, COUNTER_Z);
    k.box(room, 2.3, 0.04, 0.9, C.orange, -7.2, 1.62, COUNTER_Z, { edges: false, emissive: 0x7a2a00 });
    for (const x of [-7.9, -6.6]) k.cyl(room, 0.32, 0.32, 0.04, C.tan, x, 1.66, COUNTER_Z, 10, { edges: false });
    // burrito bar: bins of fillings
    [[C.red, -4.8], [C.green, -4.1], [0x6b3f1f, -3.4], [C.gold, -2.7]].forEach(([c, x]) => {
      k.box(room, 0.6, 0.25, 0.8, C.steel, x, 1.42, COUNTER_Z - 0.1);
      k.box(room, 0.5, 0.05, 0.7, c, x, 1.62, COUNTER_Z - 0.1, { edges: false });
    });
    k.cyl(room, 0.4, 0.4, 0.3, C.tan, -3.8, 1.42, COUNTER_Z + 0.55, 10);
    // fryer
    k.box(room, 2.0, 0.9, 1.2, C.steel, -0.4, 1.42, COUNTER_Z);
    k.box(room, 1.6, 0.06, 0.8, 0xd9a520, -0.4, 2.3, COUNTER_Z, { edges: false, emissive: 0x553300 });
    k.box(room, 0.6, 0.3, 0.5, C.ink, -0.8, 2.36, COUNTER_Z);
    k.box(room, 0.6, 0.3, 0.5, C.ink, 0.0, 2.36, COUNTER_Z);
    // pass counter with heat lamps and the menu board
    k.box(room, 4.0, 1.3, 1.6, C.wood, 4.4, 0, COUNTER_Z);
    k.box(room, 4.2, 0.12, 1.7, C.woodLight, 4.4, 1.3, COUNTER_Z);
    for (const x of PASS_X) {
      k.cyl(room, 0.03, 0.03, 1.6, C.ink, x, 2.6, COUNTER_Z, 4, { edges: false });
      k.cone(room, 0.35, 0.3, C.red, x, 2.5, COUNTER_Z, 8);
    }
    const menu = k.box(room, 5.2, 1.5, 0.15, C.ink, 4.4, 2.8, -7.95);
    menu.material = [menu.material, menu.material, menu.material, menu.material,
      textMaterial('TACOS 8 · QUESADILLA 9 · BURRITO 12 · CHIMICHANGA 15', { bg: '#2f3b4a', fg: '#f2c94c', aspect: 5.2 / 1.5 }), menu.material];
    // host stand, plants, prep table, stage
    k.box(room, 1.0, 1.4, 0.8, C.wood, 8.4, 0, 2.2);
    k.box(room, 1.2, 0.1, 1.0, C.red, 8.4, 1.4, 2.2);
    k.box(room, 2.4, 1.1, 1.2, C.woodLight, -8.8, 0, -3.4);
    k.box(room, 1.4, 0.08, 0.8, C.paper, -8.8, 1.1, -3.4);
    k.box(room, 2.4, 0.3, 2.4, C.wood, -8.6, 0, 1.6);
    k.cactus(room, -9.2, -7.4, 1.3);
    k.cactus(room, -9.2, 7.2, 1.2);
    k.cactus(room, 9.3, -7.4, 1.1);
    k.cactus(room, 9.2, 0.3, 0.9);
  })();

  // ---------- people ----------
  function person(shirt, { apron = false, hat = null, skin, hair } = {}) {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    k.box(body, 0.22, 0.8, 0.26, C.ink, -0.14, 0, 0);
    k.box(body, 0.22, 0.8, 0.26, C.ink, 0.14, 0, 0);
    k.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0);
    if (apron) k.box(body, 0.5, 0.7, 0.05, C.paper, 0, 0.62, 0.21, { edges: false });
    k.ball(body, 0.31, skin ?? SKIN[Math.floor(Math.random() * SKIN.length)], 0, 1.92, 0);
    if (hat === 'chef') k.cyl(body, 0.3, 0.25, 0.5, C.paper, 0, 2.08, 0, 8);
    else if (hat === 'sombrero') { k.cyl(body, 0.7, 0.7, 0.06, C.gold, 0, 2.12, 0, 14); k.cone(body, 0.28, 0.42, C.gold, 0, 2.15, 0, 8); }
    else k.box(body, 0.52, 0.18, 0.52, hair ?? HAIR[Math.floor(Math.random() * HAIR.length)], 0, 2.12, -0.04);
    g.userData.body = body;
    return g;
  }
  const bob = (m, moving, t) => { m.userData.body.position.y = moving ? Math.abs(Math.sin(t * 11)) * 0.07 : 0; };
  function step(obj, target, dist) {
    const dx = target.x - obj.position.x, dz = target.z - obj.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.04) return true;
    const m = Math.min(dist, d);
    obj.position.x += (dx / d) * m;
    obj.position.z += (dz / d) * m;
    obj.rotation.y = Math.atan2(dx, dz);
    return m >= d;
  }

  function dishMesh(d) {
    const g = new THREE.Group();
    k.cyl(g, 0.36, 0.3, 0.06, C.paper, 0, 0, 0, 12, { edges: false });
    if (d === 'taco') {
      for (const z of [-0.1, 0.12]) {
        const s = new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8, 1, false, 0, Math.PI);
        s.rotateZ(Math.PI / 2); s.rotateX(Math.PI);
        k.mesh(g, s, C.gold, 0, 0.22, z, { edges: false, side: THREE.DoubleSide });
        k.box(g, 0.36, 0.06, 0.1, C.green, 0, 0.2, z, { edges: false });
      }
    } else if (d === 'quesadilla') {
      k.cyl(g, 0.3, 0.3, 0.08, 0xf6c768, 0, 0.06, 0, 3, { edges: false });
    } else {
      const r = new THREE.CylinderGeometry(0.13, 0.13, 0.56, 8); r.rotateZ(Math.PI / 2);
      k.mesh(g, r, d === 'burrito' ? 0xecd3a0 : 0xe08a1e, 0, 0.19, 0, { edges: false });
      if (d === 'chimichanga') k.ball(g, 0.08, C.paper, 0.1, 0.33, 0, { edges: false });
    }
    return g;
  }

  // ---------- tables ----------
  const tables = TABLES.map(([x, z], i) => {
    const t = { i, x, z, owned: i < S.tables, group: null, cash: 0, dirty: false, food: [], root: new THREE.Group(), hit: null };
    t.root.position.set(x, 0, z);
    room.add(t.root);
    t.cashTag = label('', 'tcash');
    t.cashTag.position.set(0, 2.1, 0);
    t.cashTag.visible = false;
    t.root.add(t.cashTag);
    buildTable(t);
    return t;
  });
  function buildTable(t) {
    [...t.root.children].forEach(c => { if (c !== t.cashTag) t.root.remove(c); });
    if (t.hit) { dropHit(t.hit); t.hit = null; }
    if (!t.owned) {
      const rug = k.box(t.root, 3.6, 0.04, 1.8, 0xc9a27a, 0, 0, 0, { edges: false });
      rug.material = rug.material.clone(); rug.material.transparent = true; rug.material.opacity = 0.45;
      rug.castShadow = false;
      return;
    }
    const chair = CHAIR_COLORS[t.i % CHAIR_COLORS.length];
    k.cyl(t.root, 0.12, 0.2, 1.0, C.wood, 0, 0, 0, 6);
    k.cyl(t.root, 0.9, 0.9, 0.12, C.woodLight, 0, 1.0, 0, 12);
    k.cyl(t.root, 0.1, 0.1, 0.14, C.red, 0, 1.12, 0, 8);
    for (const s of [-1, 1]) {
      k.box(t.root, 0.7, 0.6, 0.7, chair, s * 1.3, 0, 0);
      k.box(t.root, 0.12, 0.9, 0.7, chair, s * 1.62, 0.6, 0);
    }
    t.hit = addHit(t.root, 3.8, 2.4, 2.2, 0, 1.2, 0.2, { type: 'table', t });
  }
  const tableFree = t => t.owned && !t.group && !t.dirty && !t.cash;
  const standAt = t => V(t.x, t.z + 1.35);
  const seatPos = (t, j) => V(t.x + (j ? 1.3 : -1.3), t.z);

  // ---------- stations and the pass ----------
  const stations = STATIONS.map(s => {
    const st = { ...s, ticket: null, t: 0, dur: 1, done: false, by: null };
    st.tag = label('', 'sb');
    st.tag.position.set(s.x, 3.2, COUNTER_Z);
    room.add(st.tag);
    addHit(room, 3.0, 2.6, 2.4, s.x, 1.3, COUNTER_Z + 0.3, { type: 'station', s: st });
    return st;
  });
  const slots = PASS_X.map(x => {
    const sl = { x, plate: null };
    addHit(room, 1.15, 1.2, 1.8, x, 1.6, COUNTER_Z + 0.2, { type: 'plate', sl });
    return sl;
  });

  // ---------- actors (you and your staff) ----------
  const actors = [];
  function makeActor(mesh, home, speed = 4.4, name = '') {
    const a = { mesh, home, speed, queue: [], cur: null, t: 0, hands: [], name };
    mesh.position.copy(home || V(6, 2));
    scene.add(mesh);
    actors.push(a);
    return a;
  }
  const player = makeActor(person(C.red, { apron: true, skin: 0xe0ac69, hair: C.ink }), null, 4.6, 'You');
  player.mesh.position.set(6.5, 0, 1.5);
  const youTag = label('You', 'ytag');
  youTag.position.set(0, 2.75, 0);
  player.mesh.add(youTag);

  const workers = { host: [], cook: [], server: [] };
  const decor = {};
  function spawnStaff(id) {
    const def = STAFF.find(s => s.id === id);
    if (id === 'host') workers.host.push(makeActor(person(def.shirt, { hair: C.ink }), V(8.4, 1.1), 3, 'Host'));
    if (id === 'cook') { const [x, z] = COOK_HOMES[workers.cook.length]; workers.cook.push(makeActor(person(def.shirt, { hat: 'chef', apron: true }), V(x, z), 4.0, 'Cook')); }
    if (id === 'server') { const [x, z] = SERVER_HOMES[workers.server.length]; workers.server.push(makeActor(person(def.shirt, { apron: true }), V(x, z), 4.2, 'Server')); }
    if (id === 'prep') {
      const p = person(def.shirt, { hat: 'chef' }); p.position.set(-8.8, 0, -2.3); p.rotation.y = Math.PI; scene.add(p); decor.prep = p;
    }
    if (id === 'mariachi') {
      const band = new THREE.Group();
      [[-0.6, C.ink], [0.6, C.redDark]].forEach(([dz, c]) => {
        const m = person(c, { hat: 'sombrero' }); m.position.set(0, 0.3, dz); m.rotation.y = Math.PI / 2; band.add(m);
        const gtr = k.box(m, 0.5, 0.7, 0.15, C.woodLight, 0.15, 0.7, 0.3); gtr.rotation.z = 0.6;
      });
      band.position.set(-8.6, 0, 1.6); scene.add(band); decor.mariachi = band;
    }
  }
  for (const s of STAFF) for (let n = 0; n < S.staff[s.id]; n++) spawnStaff(s.id);

  // ---------- guests ----------
  let groups = [], queue = [], tickets = [], selected = null;
  let gid = 0;
  function spawnGroup() {
    if (queue.length >= MAX_QUEUE) { stats.lost++; toast('A guest saw the long line and walked away'); return; }
    const size = Math.random() < 0.55 ? 1 : 2;
    const g = { id: ++gid, size, state: 'enter', patience: 1, table: null, orders: [], served: 0, timer: 0, anchor: EXIT.clone(), people: [] };
    for (let j = 0; j < size; j++) {
      const p = person(SHIRTS[Math.floor(Math.random() * SHIRTS.length)]);
      p.position.copy(EXIT);
      scene.add(p);
      g.people.push(p);
    }
    g.tag = label('', 'gb');
    scene.add(g.tag);
    g.hit = addHit(scene, 1.4, 2.4, 1.2, EXIT.x, 1.2, EXIT.z, { type: 'group', g });
    groups.push(g);
    queue.push(g);
  }
  const queueSpot = i => V(8.9 - (i > 2 ? (i - 2) * 1.7 : 0), 3.6 + Math.min(i, 2) * 1.7);
  function moveGroup(g, target, dt) {
    const done = step({ position: g.anchor, rotation: {} }, target, 2.8 * dt);
    const dx = target.x - g.anchor.x, dz = target.z - g.anchor.z;
    const moving = !done;
    g.people.forEach((p, j) => {
      const off = g.size === 2 ? (j ? 0.38 : -0.38) : 0;
      p.position.set(g.anchor.x + off, 0, g.anchor.z + (g.size === 2 ? (j ? 0.15 : -0.15) : 0));
      if (moving && (dx || dz)) p.rotation.y = Math.atan2(dx, dz);
      bob(p, moving, clockT + j);
    });
    if (g.hit) g.hit.position.set(g.anchor.x, 1.2, g.anchor.z);
    return done;
  }
  function seatGroup(g, t) {
    queue = queue.filter(q => q !== g);
    if (selected === g) selected = null;
    g.table = t;
    t.group = g;
    g.state = 'toTable';
    dropHit(g.hit); g.hit = null;
  }
  function sitDown(g) {
    const t = g.table;
    g.people.forEach((p, j) => {
      p.position.copy(seatPos(t, j));
      p.rotation.y = j ? -Math.PI / 2 : Math.PI / 2;
      p.userData.body.position.y = -0.32;
    });
  }
  function standUp(g) {
    g.anchor.copy(standAt(g.table));
    g.people.forEach(p => { p.userData.body.position.y = 0; });
  }
  function drain(g, amt) {
    g.patience -= amt;
    if (g.patience <= 0) angry(g);
  }
  function angry(g) {
    stats.lost++;
    S.rep = Math.max(0, S.rep - (g.table ? 0.03 : 0.015));
    popup(g.table ? V(g.table.x, g.table.z) : g.anchor, 'Left upset  -★', 'bad');
    tickets = tickets.filter(tk => tk.g !== g);
    for (const s of stations) if (s.ticket?.g === g) s.ticket.dead = true;
    for (const sl of slots) if (sl.plate?.g === g) { room.remove(sl.plate.mesh); sl.plate = null; }
    for (const a of actors) a.hands = a.hands.filter(pl => { if (pl.g === g) { pl.mesh.parent?.remove(pl.mesh); return false; } return true; });
    if (g.table) { standUp(g); g.table.group = null; g.table.food.forEach(f => f.parent?.remove(f)); g.table.food = []; }
    if (g.hit) { dropHit(g.hit); g.hit = null; }
    queue = queue.filter(q => q !== g);
    if (selected === g) selected = null;
    g.state = 'leave';
    g.mad = true;
  }
  function takeOrder(g) {
    g.state = 'waitFood';
    g.patience = Math.min(1, g.patience + 0.1);
    g.orders.forEach(d => tickets.push({ dish: d, g }));
  }
  function serve(a, g) {
    const t = g.table;
    a.hands = a.hands.filter(pl => {
      if (pl.g !== g) return true;
      pl.mesh.parent?.remove(pl.mesh);
      const m = dishMesh(pl.dish);
      const j = g.served;
      m.position.set(t.x + (g.size === 1 ? -0.45 : (j ? 0.45 : -0.45)), 1.13, t.z);
      room.add(m);
      t.food.push(m);
      g.served++;
      return false;
    });
    if (g.served >= g.orders.length) { g.state = 'eating'; g.timer = 5 + Math.random() * 2; g.patience = Math.min(1, g.patience + 0.1); }
  }
  function finishMeal(g) {
    const t = g.table;
    const total = g.orders.reduce((s, d) => s + DISHES[d].price, 0);
    const tip = Math.round(total * 0.4 * g.patience);
    t.cash = total + tip;
    t.tip = tip;
    t.dirty = true;
    t.group = null;
    S.meals += g.size;
    stats.meals += g.size;
    stats.guests += g.size;
    const dr = g.patience > 0.6 ? 0.03 : g.patience > 0.3 ? 0.01 : -0.01;
    S.rep = Math.min(5, Math.max(0, S.rep + dr));
    standUp(g);
    g.state = 'leave';
  }
  function collect(t) {
    if (!t.cash && !t.dirty) return;
    S.cash += t.cash;
    stats.revenue += t.cash - (t.tip || 0);
    stats.tips += t.tip || 0;
    if (t.cash) popup(V(t.x, t.z), `+${money(t.cash)}`, 'good');
    t.cash = 0; t.tip = 0; t.dirty = false;
    t.food.forEach(f => f.parent?.remove(f));
    t.food = [];
    game.refresh();
  }
  function removeGroup(g) {
    g.people.forEach(p => scene.remove(p));
    scene.remove(g.tag);
    if (g.hit) dropHit(g.hit);
    groups = groups.filter(x => x !== g);
  }

  // ---------- actions (walk somewhere, then do something) ----------
  const claim = (obj, a) => { obj.by = a; };
  const release = (act, a) => { if (act.claim && act.claim.by === a) act.claim.by = null; };
  function enqueue(a, act) {
    if (act.claim) {
      if (act.claim.by && act.claim.by !== a) { if (a === player) toast('Someone is already on it'); return false; }
      if (act.claim.by === a) return false;
      claim(act.claim, a);
    }
    a.queue.push(act);
    return true;
  }
  const actTakeOrder = g => ({ claim: g, at: standAt(g.table), dur: 0.5, ok: () => g.state === 'ready', run: () => takeOrder(g) });
  const actServe = g => ({ at: standAt(g.table), dur: 0.35, ok: a => g.state === 'waitFood' && a.hands.some(p => p.g === g), run: a => serve(a, g) });
  const actCollect = t => ({ claim: t, at: standAt(t), dur: 0.45, ok: () => t.dirty || t.cash > 0, run: () => collect(t) });
  const actPickup = sl => {
    const plate = sl.plate;
    return { claim: plate, at: V(sl.x, STAND_Z), dur: 0.25,
      ok: a => sl.plate === plate && a.hands.length < 2,
      run: a => {
        sl.plate = null;
        plate.mesh.parent?.remove(plate.mesh);
        plate.mesh.position.set(a.hands.length ? 0.42 : -0.42, 1.3, 0.32);
        a.mesh.add(plate.mesh);
        a.hands.push(plate);
      } };
  };
  const pendingFor = s => tickets.find(tk => DISHES[tk.dish].station === s.id);
  const actCook = s => ({ claim: s, at: V(s.x, STAND_Z), dur: 0.4,
    ok: () => !s.ticket && !!pendingFor(s) && S.stock > 0,
    run: () => {
      const tk = pendingFor(s);
      tickets = tickets.filter(x => x !== tk);
      s.ticket = tk; s.t = 0; s.done = false;
      s.dur = DISHES[tk.dish].time * (S.staff.prep ? 0.7 : 1);
      S.stock--;
    } });

  function updActor(a, dt) {
    if (!a.cur && a.queue.length) {
      a.cur = a.queue.shift();
      a.t = 0;
      if (!a.cur.ok(a)) { release(a.cur, a); a.cur = null; return; }
    }
    const target = a.cur ? a.cur.at : a.home;
    if (!target) { bob(a.mesh, false, 0); return; }
    const arrived = step(a.mesh, target, a.speed * dt);
    bob(a.mesh, !arrived, clockT);
    if (!a.cur || !arrived) return;
    if (a.cur.claim?.table || a.cur.at.z > -4) a.mesh.rotation.y = Math.PI; // face the table
    else a.mesh.rotation.y = Math.PI;
    a.t += dt;
    if (a.t >= a.cur.dur) {
      if (a.cur.ok(a)) a.cur.run(a);
      release(a.cur, a);
      a.cur = null;
    }
  }
  const busy = a => a.cur || a.queue.length;

  // ---------- staff AI ----------
  let hostT = 0;
  function staffAI(dt) {
    if (workers.host.length) {
      hostT -= dt;
      const t = tables.find(tableFree);
      if (hostT <= 0 && queue[0]?.state === 'queue' && t) { seatGroup(queue[0], t); hostT = 1.2; }
    }
    for (const cook of workers.cook) {
      if (busy(cook)) continue;
      const s = stations.find(s => !s.ticket && !s.by && pendingFor(s));
      if (s && S.stock > 0) enqueue(cook, actCook(s));
    }
    workers.server.forEach(serverAI);
  }
  function serverAI(sv) {
    if (!busy(sv)) {
      if (sv.hands.length) {
        const g = sv.hands[0].g;
        if (g.state === 'waitFood') enqueue(sv, actServe(g));
        return;
      }
      const t = tables.find(t => (t.cash || t.dirty) && !t.by);
      if (t) { enqueue(sv, actCollect(t)); return; }
      const sl = slots.find(sl => sl.plate && !sl.plate.by && sl.plate.g.state === 'waitFood');
      if (sl) { enqueue(sv, actPickup(sl)); return; }
      const g = groups.find(g => g.state === 'ready' && !g.by);
      if (g) enqueue(sv, actTakeOrder(g));
    }
  }

  // ---------- player input ----------
  function click(hit) {
    const act = hit?.userData.act;
    if (!act || !running) return;
    const a = player;
    if (a.queue.length >= 5) { toast('Your to-do list is full'); return; }
    if (act.type === 'group') {
      if (act.g.state !== 'queue' && act.g.state !== 'enter') return;
      selected = selected === act.g ? null : act.g;
      return;
    }
    if (act.type === 'table') {
      const t = act.t;
      if (tableFree(t)) {
        const g = selected || queue.find(q => q.state === 'queue');
        if (g) seatGroup(g, t); else toast('No guests waiting yet');
        return;
      }
      if (t.cash || t.dirty) { enqueue(a, actCollect(t)); return; }
      const g = t.group;
      if (!g) return;
      if (g.state === 'ready') { enqueue(a, actTakeOrder(g)); return; }
      if (g.state === 'waitFood') {
        const willHave = a.hands.some(p => p.g === g) || a.queue.some(q => q.claim?.g === g);
        if (willHave) a.queue.push(actServe(g));
        else toast(slots.some(sl => sl.plate?.g === g) ? 'Grab their plate from the pass first' : 'Their food is not ready yet');
        return;
      }
      if (g.state === 'menu') toast('They are still reading the menu');
      return;
    }
    if (act.type === 'station') {
      const s = act.s;
      if (s.ticket) { toast(`The ${s.name.toLowerCase()} is busy`); return; }
      if (!pendingFor(s)) { toast(`No orders waiting for the ${s.name.toLowerCase()}`); return; }
      if (S.stock <= 0) { toast('Out of ingredients: buy more in the pantry'); return; }
      enqueue(a, actCook(s));
      return;
    }
    if (act.type === 'plate') {
      const sl = act.sl;
      if (!sl.plate) return;
      const carrying = a.hands.length + a.queue.filter(q => q.claim && 'dish' in q.claim).length;
      if (carrying >= 2) { toast('Your hands are full'); return; }
      enqueue(a, actPickup(sl));
    }
  }

  // ---------- hover ring ----------
  const ringGeo = new THREE.RingGeometry(0.85, 1.05, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }));
  ring.visible = false;
  scene.add(ring);
  const selRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x0f9d8a }));
  selRing.visible = false;
  scene.add(selRing);
  function hover(hit) {
    const act = hit?.userData.act;
    ring.visible = !!act;
    if (!act) return;
    let p, s = 1;
    if (act.type === 'table') { p = V(act.t.x, act.t.z); s = 2.1; }
    if (act.type === 'station') { p = V(act.s.x, STAND_Z + 0.2); s = 1.4; }
    if (act.type === 'plate') { p = V(act.sl.x, STAND_Z + 0.2); s = 0.6; }
    if (act.type === 'group') { p = act.g.anchor.clone(); s = act.g.size === 2 ? 1.1 : 0.8; }
    ring.position.set(p.x, 0.03, p.z);
    ring.scale.setScalar(s);
  }

  // ---------- floating text and toasts ----------
  const pops = [];
  function popup(pos, text, cls) {
    const o = label(text, `pop ${cls}`);
    o.position.set(pos.x, 2.6, pos.z);
    scene.add(o);
    pops.push({ o, t: 1.3 });
  }
  const toastEl = document.getElementById('rtoast');
  let toastT = 0;
  function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.4; }

  // ---------- the day ----------
  let clock = 0, open = false, running = false, spawnT = 2, clockT = 0, uiT = 0;
  let stats;

  // How busy the town is right now: quiet morning, lunch rush, afternoon lull, dinner rush.
  const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  function demand() {
    const x = Math.min(1, clock / DAY_LEN);
    return 0.45 + 0.6 * bump(x, 0.2, 0.09) + 0.75 * bump(x, 0.75, 0.12);
  }
  const demandName = () => {
    const d = demand();
    return d > 0.95 ? (clock / DAY_LEN < 0.5 ? 'Lunch rush' : 'Dinner rush') : d > 0.7 ? 'Getting busy' : 'Quiet';
  };
  // Guests arrive about as fast as you can serve them: more tables and staff mean more guests,
  // reputation brings more people in, and the time of day sets the demand.
  function nextArrival() {
    const st = S.staff;
    const speed = 1 + 0.35 * st.server + 0.2 * st.cook + 0.12 * st.host + 0.1 * st.prep;
    const groupsPerSec = (S.tables * speed) / 36;
    const repFactor = 0.55 + 0.2 * S.rep;
    const waitingTooLong = queue.length >= 2 ? 1.8 : 1; // a visible line puts people off
    const interval = waitingTooLong / (groupsPerSec * repFactor * demand());
    return THREE.MathUtils.clamp(interval, 3, 40) * (0.75 + Math.random() * 0.5);
  }
  const resetStats = () => { stats = { meals: 0, guests: 0, revenue: 0, tips: 0, lost: 0, spent: 0, rep0: S.rep }; };
  resetStats();
  const card = document.getElementById('daycard');
  function showCard(html, btn, onGo) {
    card.innerHTML = `<div class="dc">${html}<button class="cta" id="dcgo">${btn}</button></div>`;
    card.hidden = false;
    running = false;
    card.querySelector('#dcgo').onclick = () => { card.hidden = true; onGo(); };
  }
  function startDay() {
    resetStats();
    clock = 0; open = true; running = true; spawnT = 1.5;
  }
  function endDay() {
    open = false;
    tables.forEach(t => { if (t.cash || t.dirty) collect(t); });
    const wages = STAFF.reduce((a, s) => a + s.wage * S.staff[s.id], 0);
    S.cash -= wages;
    const bill = S.credit;
    S.cash -= bill;
    S.credit = 0;
    const net = stats.revenue + stats.tips - stats.spent - wages - bill;
    const dRep = S.rep - stats.rep0;
    const day = S.day;
    S.day++;
    game.save(); game.refresh();
    showCard(`
      <div class="dck">Day ${day} is done</div>
      <h2>${stats.meals} meals served</h2>
      <div class="dcrows">
        <div><span>Food sales</span><b>${money(stats.revenue)}</b></div>
        <div><span>Tips</span><b>${money(stats.tips)}</b></div>
        <div><span>Ingredients bought</span><b class="neg">-${money(stats.spent)}</b></div>
        <div><span>Staff wages</span><b class="neg">-${money(wages)}</b></div>
        ${bill ? `<div><span>Supplier credit paid back</span><b class="neg">-${money(bill)}</b></div>` : ''}
        <div class="tot"><span>Profit today</span><b class="${net < 0 ? 'neg' : ''}">${money(net)}</b></div>
        <div><span>Guests who left upset</span><b>${stats.lost}</b></div>
        <div><span>Reputation</span><b class="${dRep < 0 ? 'neg' : ''}">${S.rep.toFixed(2)} (${dRep >= 0 ? '+' : ''}${dRep.toFixed(2)})</b></div>
      </div>`, `Open day ${S.day}`, startDay);
  }

  // ---------- side panel ----------
  const $ = id => document.getElementById(id);
  $('rbuy').onclick = () => {
    const cost = buyCost();
    if (S.cash >= cost) { S.cash -= cost; stats.spent += cost; }
    else if (S.credit + cost <= CREDIT_LIMIT) { S.credit += cost; toast(`The supplier delivered on credit. You'll pay ${money(S.credit)} at the end of the day.`); }
    else { toast('Not enough cash, and your supplier credit is used up'); return; }
    S.stock += 10;
    game.refresh(); game.save(); renderPanel();
  };
  const buyCost = () => (S.staff.trucker ? 12 : 20);
  function renderPanel() {
    const farm = game.isUnlocked('farm');
    $('rstaff').innerHTML = STAFF.map(s => {
      const locked = s.needs && !game.isUnlocked(s.needs);
      const n = S.staff[s.id], max = s.cost.length, price = s.cost[n];
      const count = max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : '';
      const btn = n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>`
        : locked ? '<span class="lockd">Needs the Farm</span>'
        : `<button class="hire" data-id="${s.id}" ${S.cash < price ? 'disabled' : ''}>${n && max > 1 ? `${ORDINAL[n]} &middot; ` : ''}${money(price)}</button>`;
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${count}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ` each, up to ${max}` : ''}</div></div>${btn}</div>`;
    }).join('');
    $('rstaff').querySelectorAll('.hire').forEach(b => b.onclick = () => {
      const s = STAFF.find(x => x.id === b.dataset.id);
      const price = s.cost[S.staff[s.id]];
      if (price == null || S.cash < price) return;
      S.cash -= price; S.staff[s.id]++;
      spawnStaff(s.id);
      toast(`${s.name} hired`);
      game.refresh(); game.save(); renderPanel();
    });
    const nextCost = TABLE_COST[S.tables];
    $('rtables').innerHTML = S.tables >= TABLES.length
      ? `<div class="srow"><div class="grow"><b>${S.tables} tables</b><div class="sub">The dining room is full</div></div></div>`
      : `<div class="srow"><div class="grow"><b>${S.tables} of ${TABLES.length} tables</b><div class="sub">More tables, more guests at once</div></div><button class="hire" id="raddt" ${S.cash < nextCost ? 'disabled' : ''}>Add &middot; ${money(nextCost)}</button></div>`;
    const add = $('raddt');
    if (add) add.onclick = () => {
      if (S.cash < nextCost) return;
      S.cash -= nextCost;
      const t = tables[S.tables];
      S.tables++;
      t.owned = true;
      buildTable(t);
      toast('New table added');
      game.refresh(); game.save(); renderPanel();
    };
    const cost = buyCost();
    const onCredit = S.cash < cost;
    $('rbuy').textContent = onCredit ? '+10 on credit' : `+10 for ${money(cost)}`;
    $('rbuy').disabled = onCredit && S.credit + cost > CREDIT_LIMIT;
    $('rtruck').textContent = S.credit ? `Owed to supplier: ${money(S.credit)} (paid at closing)`
      : S.staff.trucker ? 'Trucker delivers from the Farm' : farm ? 'Hire the Trucker for cheaper farm produce' : 'Short on cash? The supplier gives credit.';
    lastCash = S.cash;
  }
  let lastCash = -1;
  function updatePanel() {
    const hour = 11 + Math.min(1, clock / DAY_LEN) * 10;
    const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60 / 15) * 15;
    $('rday').textContent = `Day ${S.day}`;
    $('rclock').textContent = `${hh > 12 ? hh - 12 : hh}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'pm' : 'am'}`;
    $('rdaybar').style.width = `${Math.min(100, (clock / DAY_LEN) * 100)}%`;
    $('rdoors').textContent = open ? `${demandName()} · ${queue.length} waiting` : groups.length ? 'Closing: finish serving' : 'Closed';
    const goal = Math.min(S.meals, 100);
    $('rgoal').textContent = `${goal} / 100`;
    $('rgoalbar').style.width = `${goal}%`;
    $('rstock').textContent = S.stock;
    $('rstock').classList.toggle('low', S.stock < 5);
    if (Math.abs(lastCash - S.cash) > 0.5) renderPanel();
  }

  // ---------- labels ----------
  function groupTag(g) {
    const el = g.tag.element;
    if (g.state === 'leave') { el.className = 'gb' + (g.mad ? ' mad' : ' gone'); el.innerHTML = g.mad ? '<div class="bub">Hmph!</div>' : ''; return; }
    const pct = Math.max(0, g.patience) * 100;
    const col = g.patience > 0.6 ? '#22c55e' : g.patience > 0.3 ? '#f59e0b' : '#f43f5e';
    let body = '', cls = 'gb';
    if (g.state === 'queue' || g.state === 'enter') body = `<span class="pp">${'<i></i>'.repeat(g.size)}</span>${queue[0] === g ? 'Table?' : ''}`;
    else if (g.state === 'toTable') body = '';
    else if (g.state === 'menu') body = '<span class="dots"><i></i><i></i><i></i></span>';
    else if (g.state === 'ready') { body = 'Order!'; cls += ' ready'; }
    else if (g.state === 'waitFood') body = g.orders.map((d, i) => `<span class="${i < g.served ? 'done' : ''}">${ICON[d]}</span>`).join('');
    else if (g.state === 'eating') body = 'Yum';
    if (g === selected) cls += ' sel';
    const html = `<div class="pat"><i style="width:${pct}%;background:${col}"></i></div>${body ? `<div class="bub">${body}</div>` : ''}`;
    if (el.className !== cls) el.className = cls;
    if (el.innerHTML !== html) el.innerHTML = html;
  }
  function stationTag(s) {
    const pend = tickets.filter(tk => DISHES[tk.dish].station === s.id).length;
    let html = `<div class="sn">${s.name}${pend ? `<span class="q">${pend}</span>` : ''}</div>`;
    if (s.ticket) {
      const pct = Math.min(100, (s.t / s.dur) * 100);
      html += `<div class="sc">${ICON[s.ticket.dish]}<div class="bar"><i style="width:${pct}%"></i></div></div>`;
      if (s.done) html = `<div class="sn">${s.name}</div><div class="sc full">Pass is full</div>`;
    }
    const el = s.tag.element;
    el.classList.toggle('want', !s.ticket && pend > 0);
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  }

  // ---------- main update ----------
  function update(dt) {
    clockT += dt;
    for (const f of flags) f.rotation.x = Math.sin(clockT * 3 + f.userData.phase) * 0.3;
    if (decor.mariachi) decor.mariachi.children.forEach((m, i) => { m.userData.body.position.y = Math.abs(Math.sin(clockT * 6 + i)) * 0.08; });
    if (decor.prep) decor.prep.userData.body.rotation.x = Math.sin(clockT * 12) * 0.06;
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t -= dt;
      p.o.position.y += dt * 0.9;
      if (p.t <= 0) { scene.remove(p.o); pops.splice(i, 1); }
    }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastEl.hidden = true; }
    if (!running) return;

    if (open) {
      clock += dt;
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnGroup();
        spawnT = nextArrival();
      }
      if (clock >= DAY_LEN) { open = false; toast('Closing time: finish serving your guests'); }
    }
    const pm = S.staff.mariachi ? 0.7 : 1;
    for (const g of [...groups]) {
      const qi = queue.indexOf(g);
      switch (g.state) {
        case 'enter': if (moveGroup(g, queueSpot(qi), dt)) g.state = 'queue'; break;
        case 'queue': moveGroup(g, queueSpot(qi), dt); drain(g, 0.016 * pm * dt); break;
        case 'toTable':
          if (moveGroup(g, standAt(g.table), dt)) {
            sitDown(g); g.state = 'menu'; g.timer = 2.5 + Math.random() * 2;
            g.patience = Math.min(1, g.patience + 0.15);
          }
          break;
        case 'menu':
          g.timer -= dt;
          if (g.timer <= 0) { g.state = 'ready'; g.orders = Array.from({ length: g.size }, pickWeighted); }
          break;
        case 'ready': drain(g, 0.026 * pm * dt); break;
        case 'waitFood': drain(g, 0.012 * pm * dt); break;
        case 'eating': g.timer -= dt; if (g.timer <= 0) finishMeal(g); break;
        case 'leave': if (moveGroup(g, EXIT, dt)) removeGroup(g); break;
      }
      if (!groups.includes(g)) continue;
      const seated = ['menu', 'ready', 'waitFood', 'eating'].includes(g.state);
      const p = seated ? V(g.table.x, g.table.z) : g.anchor;
      g.tag.position.set(p.x, seated ? 2.9 : 2.75, p.z);
      groupTag(g);
    }
    for (const s of stations) {
      if (s.ticket && !s.done) { s.t += dt; if (s.t >= s.dur) s.done = true; }
      if (s.ticket && s.done) {
        if (s.ticket.dead) { s.ticket = null; }
        else {
          const sl = slots.find(x => !x.plate);
          if (sl) {
            const mesh = dishMesh(s.ticket.dish);
            mesh.position.set(sl.x, 1.42, COUNTER_Z + 0.2);
            room.add(mesh);
            sl.plate = { dish: s.ticket.dish, g: s.ticket.g, mesh, by: null };
            s.ticket = null;
          }
        }
      }
      stationTag(s);
    }
    staffAI(dt);
    for (const a of actors) updActor(a, dt);
    if (selected) { selRing.visible = true; selRing.position.set(selected.anchor.x, 0.025, selected.anchor.z); selRing.scale.setScalar(selected.size === 2 ? 1.1 : 0.8); }
    else selRing.visible = false;
    for (const t of tables) {
      const show = t.cash > 0;
      t.cashTag.visible = show;
      if (show) {
        const h = `<span>${money(t.cash)}</span>`; // the bounce animates the inner span; the outer element is positioned by the label renderer
        if (t.cashTag.element.innerHTML !== h) t.cashTag.element.innerHTML = h;
      }
    }
    if (!open && clock >= DAY_LEN && groups.length === 0) endDay();
    uiT -= dt;
    if (uiT <= 0) { uiT = 0.2; updatePanel(); game.refresh(); }
  }

  function enter() {
    renderPanel();
    updatePanel();
    if (!running && card.hidden) {
      if (clock === 0 && !open) {
        showCard(`
          <div class="dck">Day ${S.day}</div>
          <h2>Open the Cantina</h2>
          <ol class="how">
            <li>Click a waiting guest, then a free table. Or just click a table.</li>
            <li>Click a table that says <b>Order!</b> to take the order.</li>
            <li>Click the <b>comal</b>, <b>burrito bar</b> or <b>fryer</b> to cook what's waiting.</li>
            <li>Click a finished plate on the pass, then click its table.</li>
            <li>Click the cash on the table when they leave.</li>
          </ol>
          <p class="note">Hire staff to take jobs off your hands. Support staff like the mariachi band make everything run better.</p>`,
          'Open the doors', startDay);
      } else running = true;
    }
  }
  function leave() { if (card.hidden) running = false; else running = false; ring.visible = false; }

  return { scene, hits: () => hits, update, click, hover, enter, leave, zoom: 2.4 };
}
