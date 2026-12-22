import * as THREE from 'three';
import { makeKit } from './kit.js';
import { branchKiosk } from './kiosk.js';
import { bakeStatic } from './bake.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SEC, SEC_IDS, EX, EXHIBITS, exById, toWorld, cells, pens, blob, graph, inPoly, clipTo } from './zoomap.js';
import { buildZooTerrain } from './zooterrain.js';
import { critterGeo, CRITTER_MAT, EX_SPECIES } from './critters.js';

// The Zoo: the illustrated map is the venue. Six habitats and the Entrance Plaza, seen from above. Visitors are dots
// on the paths and staff are little people; click the Entrance Plaza to go down into it, where people look like people.
// Visitors pay at the gate ($20, +$1 per exhibit), tour a few exhibits (the stars draw the most), and spend on food, carts, the carousel
// and the zoo train. Two keepers per habitat feed and clean the exhibits; vets treat sick animals (twice as fast with
// the Hospital). Feed comes from the Food Warehouse when its delivery driver is hired, or you buy it here.
const TICKET = 20; // the gate price before exhibits: +$1 for every exhibit you own
const FEED = { meat: { name: 'Meat', price: 3 }, plants: { name: 'Hay and greens', price: 1 }, fish: { name: 'Fish', price: 2.5 } };
const FEED_PACK = 50, FEED_USE = 3, FEED_USE_TWO = 2;
const EX_UPS = { deck: [9000, 'Viewing deck', 'Visitors see more: +20% draw and happier visitors'], enrich: [15000, 'Enrichment', 'Toys and puzzles: +2% visitors to the whole zoo, and the animals may have babies'], hab: [23000, null, '+25% draw'] };
const PLAZA = {
  food: [60000, 'Food court', 'Burgers and fries, $14 a visitor. Needs a cook and a cashier'],
  carts: [22000, 'Balloon and snack carts', 'Balloons $5, face paint $6, snacks $4. Needs a cart vendor'],
  strollers: [12000, 'Stroller rental', 'Families rent a stroller for $6 at the snack cart. Needs the carts'],
  carousel: [45000, 'Carousel', 'Rides are $4. Needs a carousel operator'],
  train: [90000, 'Zoo train', 'A loop round the plaza, $5 a ride. Needs a train driver'],
};
export const ZOO_STAFF = [
  { id: 'clerk', name: 'Ticket clerk', role: 'Sells tickets at the gate ($20, +$1 per exhibit). Opening crew', cost: [1200], wage: 25, kind: 'job' },
  { id: 'janitor', name: 'Janitor', role: 'Keeps the paths clean. Opening crew', cost: [900, 1800, 2700], wage: 20, kind: 'job' },
  { id: 'vet', name: 'Vet', role: 'Treats sick animals (twice as fast with the Hospital\'s Vet training program)', cost: [6000, 10000], wage: 90, kind: 'job' },
  { id: 'cook', name: 'Food court cook', role: 'Cooks at the food court', cost: [2200], wage: 30, kind: 'job' },
  { id: 'cashier', name: 'Food court cashier', role: 'Rings up the food court', cost: [1200], wage: 20, kind: 'job' },
  { id: 'vendor', name: 'Cart vendor', role: 'Runs the balloon, face-paint and snack carts, and the strollers', cost: [1200], wage: 20, kind: 'job' },
  { id: 'operator', name: 'Carousel operator', role: 'Runs the carousel', cost: [1800], wage: 25, kind: 'job' },
  { id: 'driver', name: 'Train driver', role: 'Drives the zoo train round the plaza', cost: [3000], wage: 35, kind: 'job' },
  { id: 'guide', name: 'Tour guide', role: 'Leads groups round the habitats: happier visitors who spend more', cost: [4500, 7500], wage: 50, kind: 'job' },
  { id: 'manager', name: 'Manager', role: 'Keepers and vets work 20% faster', cost: [14000], wage: 140, kind: 'boss' },
];
const KEEPER_COST = [2200, 3800], KEEPER_WAGE = 35;
const NEEDS = { cook: 'food', cashier: 'food', vendor: 'carts', operator: 'carousel', driver: 'train' };
const DOT_COLS = [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0xffdbac, 0x5c3a21, 0xa0673f, 0xd9a066]; // skin tones: the crowd reads as people without fighting the map's colours
const TOKEN = { clerk: 0x0ea5e9, keeper: 0x15803d, janitor: 0xeab308, vet: 0xf8fafc, cook: 0xf97316, cashier: 0xfb923c, vendor: 0xec4899, operator: 0xa855f7, driver: 0xdc2626, guide: 0x7c3aed, manager: 0x111827 };
const SHIRTS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0x14b8a6, 0xec4899, 0x64748b, 0xf97316];
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
const IDX = Object.fromEntries(EX.map((e, i) => [e.id, i]));
const W = toWorld;
const baseDraw = e => (6 + e.price / 4000) * (e.star ? 1.6 : 1);
// the plaza, in map units: the gate, the stalls, the carousel and the train loop
const P = { fountain: W(800, 470), food: W(655, 600), kiosk: W(950, 600), balloons: W(680, 780), snacks: W(925, 770), carousel: [0, 8.5], booths: [[-2.4, 21.2], [2.4, 21.2]], train: { c: [0, 8], rx: 11.25, rz: 9.5 } };
const PLAZA_BOX = { x0: -12.5, x1: 12.5, z0: -7, z1: 26 };
const inPlaza = (x, z) => x > PLAZA_BOX.x0 && x < PLAZA_BOX.x1 && z > PLAZA_BOX.z0 && z < PLAZA_BOX.z1;
const CAM = new THREE.Vector3(1, 2.2, 1).normalize().multiplyScalar(300);

export function createZoo(game) {
  const S = game.state;
  S.zoo = { staff: {}, keepers: {}, sec: { savanna: 1 }, ex: {}, plaza: {}, feed: { meat: 30, plants: 60, fish: 30 }, litter: 0, ...(S.zoo || {}) };
  const A = S.zoo;
  A.stars ??= 2.5;
  for (const s of ZOO_STAFF) A.staff[s.id] ??= 0;
  for (const id of SEC_IDS) A.keepers[id] ??= 0;
  A.sec.savanna = 1;
  const fresh = () => ({ food: 1, clean: 1, sick: 0, bad: 0, two: 0, deck: 0, enrich: 0, hab: 0, baby: 0 });
  A.ex.zebras ??= fresh();
  for (const id of Object.keys(A.ex)) A.ex[id] = { ...fresh(), ...A.ex[id] };
  const owned = id => !!A.ex[id];
  const secOpen = id => id === 'plaza' || !!A.sec[id];
  const ownedEx = () => EXHIBITS.filter(e => owned(e.id));
  const ticket = () => TICKET + ownedEx().length; // $20, +$1 per exhibit
  const enrichBoost = () => 1 + 0.02 * ownedEx().filter(e => A.ex[e.id].enrich).length; // each enriched exhibit: +2% visitors
  const crewReady = () => A.staff.clerk > 0 && A.staff.janitor > 0 && A.keepers.savanna > 0;
  const crewLeft = () => [!A.staff.clerk && 'a ticket clerk', !A.keepers.savanna && 'a Savanna keeper', !A.staff.janitor && 'a janitor'].filter(Boolean);
  const daytime = () => game.dayRunning?.() ?? true;
  const closing = () => !!game.closing?.();
  const plazaOn = id => !!A.plaza[id] && (id === 'strollers' ? A.plaza.carts && A.staff.vendor : id === 'food' ? A.staff.cook && A.staff.cashier : A.staff[{ carts: 'vendor', carousel: 'operator', train: 'driver' }[id]]);
  const fast = () => A.staff.manager ? 1.2 : 1;

  // ---------- the scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe6b8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4a0, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(10, 30, 16); scene.add(sun);
  const k = makeKit(false);
  const mapG = new THREE.Group(); mapG.rotation.y = Math.PI / 4; scene.add(mapG); // map north faces the top of the screen
  const hits = [];
  // the grounds, built from low-poly pieces: rebuilt when a habitat or exhibit is bought
  let terrain = null;
  const css = (html, cls) => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return new CSS2DObject(el); };
  const tags = EX.map(e => { if (e.sec === 'plaza') return null; const t = css('', 'aqtag'); const [x, z] = W(e.x, e.y + 30); t.position.set(x, 0.4, z); mapG.add(t); return t; });
  const banners = Object.fromEntries(Object.entries(SEC).map(([id, sc]) => { const t = css('', 'aqtag zban'); const [x, z] = W(sc.at[0], sc.at[1]); t.position.set(x, 1.2, z); mapG.add(t); return [id, t]; }));
  const kfmt = n => n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`;
  function setTag(t, html) { t.visible = !!html; if (html && t.element.dataset.h !== html) { t.element.innerHTML = html; t.element.dataset.h = html; } }
  // everything in an exhibit bought: the animals, its second species and every upgrade
  const exDone = e => { const x = A.ex[e.id]; return !!x && (!e.two || !!x.two) && Object.keys(EX_UPS).every(u => !!x[u]); };
  function repaint() {
    if (terrain) { mapG.remove(terrain); terrain.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); }
    terrain = buildZooTerrain({ owned, open: secOpen, train: A.plaza.train }); mapG.add(terrain);
    EX.forEach((e, i) => { if (!tags[i]) return; const own = owned(e.id), open = secOpen(e.sec);
      setTag(tags[i], !open ? '' : own ? '' : `<i>${kfmt(e.price)}</i>`); }); // no names on the map, just a price on exhibits for sale
    for (const [id, sc] of Object.entries(SEC)) { const locked = id !== 'plaza' && !secOpen(id);
      setTag(banners[id], `<b style="background:${locked ? '#6b7280' : sc.ban};color:#fff;font-size:13px;letter-spacing:.5px">${locked ? '&#128274; ' : ''}${sc.short}</b>${locked ? (secLock(id) ? `<i>${secLock(id)}</i>` : `<i>${kfmt(sc.permit)} permit</i>`) : ''}`); }
  }
  // a clickable shape over every cell; the hover glow uses the same shapes
  const rim = blob.map(p => [800 + (p[0] - 800) * 1.025, 520 + (p[1] - 520) * 1.025]); // the painted edge wobbles a little past the outline
  const cellGeo = cells.map((c, i) => {
    let poly = clipTo(c, rim); if (poly.length < 3) poly = c; // cut to the zoo's edge, so the glow never spills off the map
    const sh = new THREE.Shape(poly.map(p => { const [x, z] = W(p[0], p[1]); return new THREE.Vector2(x, -z); }));
    return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
  });
  EX.forEach((e, i) => { const m = new THREE.Mesh(cellGeo[i], HIT_MAT); m.position.y = 0.16; m.userData.act = { i }; mapG.add(m); hits.push(m); });
  const glow = new THREE.Mesh(cellGeo[0], new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  glow.position.y = 0.17; glow.visible = false; mapG.add(glow);
  const pick = new THREE.Mesh(cellGeo[0], new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  pick.position.y = 0.18; pick.visible = false; mapG.add(pick);

  // billboards face the camera: the same turn for every sprite, worked out once
  const faceQ = (() => { const d = new THREE.Object3D(); d.lookAt(CAM); return mapG.quaternion.clone().invert().multiply(d.quaternion); })();
  const emojiTex = new Map();
  function emojiMat(emo) {
    if (!emojiTex.has(emo)) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '100px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; x.fillText(emo, 64, 72);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      emojiTex.set(emo, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.35 }));
    }
    return emojiTex.get(emo);
  }
  const QUAD = new THREE.PlaneGeometry(1, 1);

  // ---------- animals: each owned exhibit's animals wander in its pen ----------
  const penW = pens.map(p => p.map(q => W(q[0], q[1])));
  function inPen(i) {
    const p = penW[i], xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    for (let t = 0; t < 30; t++) { const x = Math.min(...xs) + Math.random() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + Math.random() * (Math.max(...zs) - Math.min(...zs)); if (inPoly([x, z], p)) return [x, z]; }
    return W(EX[i].x, EX[i].y);
  }
  let animals = [];
  const animalG = new THREE.Group(); mapG.add(animalG);
  const herd = new Map(); // species -> instanced mesh
  function rebuildAnimals() {
    animals = [];
    for (const e of ownedEx()) {
      const i = IDX[e.id], x = A.ex[e.id], size = e.star ? 1.9 : 1.6, [sp, sp2] = EX_SPECIES[e.id] || ['zebra'];
      for (let n = 0; n < 3; n++) animals.push({ i, emo: sp, size, at: inPen(i), to: inPen(i), wait: Math.random() * 3, yaw: Math.random() * 6.3 });
      if (x.two && sp2) for (let n = 0; n < 2; n++) animals.push({ i, emo: sp2, size, at: inPen(i), to: inPen(i), wait: Math.random() * 3, yaw: Math.random() * 6.3 });
      if (x.baby > 0) animals.push({ i, emo: sp, size: size * 0.55, at: inPen(i), to: inPen(i), wait: 0, baby: 1, yaw: 0 });
    }
    for (const m of herd.values()) { animalG.remove(m); m.dispose(); }
    herd.clear();
    const count = {};
    for (const a of animals) count[a.emo] = (count[a.emo] || 0) + 1;
    for (const [emo, n] of Object.entries(count)) { const m = new THREE.InstancedMesh(critterGeo(emo), CRITTER_MAT, n); m.castShadow = true; m.frustumCulled = false; m.userData.n = 0; herd.set(emo, m); animalG.add(m); }
    drawAnimals(0);
  }
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 1.3);
  function drawAnimals(dt) {
    for (const m of herd.values()) m.userData.n = 0;
    for (const a of animals) {
      if (dt) {
        if (a.wait > 0) a.wait -= dt;
        else { const dx = a.to[0] - a.at[0], dz = a.to[1] - a.at[1], d = Math.hypot(dx, dz), s = 0.7 * dt;
          if (d <= s) { a.at = a.to; a.to = inPen(a.i); a.wait = 1.5 + Math.random() * 4; } else { a.at = [a.at[0] + dx / d * s, a.at[1] + dz / d * s]; a.yaw = Math.atan2(dx, dz); } }
      }
      const m = herd.get(a.emo), sick = A.ex[EX[a.i].id]?.sick;
      _p.set(a.at[0], 0.14 + (a.wait <= 0 && !sick ? Math.abs(Math.sin(clockT * 8 + a.i)) * 0.06 : 0), a.at[1]);
      _s.setScalar(a.size * (sick ? 0.85 : 1)); _q.setFromAxisAngle(_up, a.yaw + (sick ? 0 : 0));
      if (sick) _q.multiply(_tilt);
      m.setMatrixAt(m.userData.n++, _m.compose(_p, _q, _s));
    }
    for (const m of herd.values()) { m.count = m.userData.n; m.instanceMatrix.needsUpdate = true; }
  }
  // a status badge over exhibits that need you: sick, hungry, a new baby
  const BADGE = { sick: '🤒', hungry: '🍽️', dirty: '💩', baby: '🍼' };
  const badges = Object.fromEntries(Object.entries(BADGE).map(([key, emo]) => { const m = new THREE.InstancedMesh(QUAD, emojiMat(emo), EXHIBITS.length); m.count = 0; m.frustumCulled = false; mapG.add(m); return [key, m]; }));
  function drawBadges() {
    const n = { sick: 0, hungry: 0, dirty: 0, baby: 0 };
    for (const e of ownedEx()) {
      const x = A.ex[e.id], key = x.sick ? 'sick' : x.food < 0.25 ? 'hungry' : x.clean < 0.25 ? 'dirty' : x.baby > 0 ? 'baby' : null;
      if (!key) continue;
      const [wx, wz] = W(e.x, e.y - 34);
      _p.set(wx, 3.6 + Math.sin(clockT * 3) * 0.2, wz); _s.setScalar(1.6);
      badges[key].setMatrixAt(n[key]++, _m.compose(_p, faceQ, _s));
    }
    for (const [key, m] of Object.entries(badges)) { m.count = n[key]; m.instanceMatrix.needsUpdate = true; }
  }

  // ---------- the plaza in 3D: gate booths, fountain, food court, carts, carousel, train ----------
  const plazaG = new THREE.Group(); mapG.add(plazaG);
  const fx = new THREE.Group(); plazaG.add(fx); // the parts you buy, rebuilt on purchase
  (function buildFixed() {
    const [fx0, fz0] = P.fountain;
    k.S.cyl(plazaG, 1.8, 1.9, 0.45, 0xd6d3d1, fx0, 0, fz0, 20);
    k.S.cyl(plazaG, 1.55, 1.55, 0.06, 0x60a5fa, fx0, 0.42, fz0, 20, { edges: false });
    k.S.cyl(plazaG, 0.25, 0.35, 1.3, 0xd6d3d1, fx0, 0.4, fz0, 10);
    k.S.ball(plazaG, 0.45, 0x93c5fd, fx0, 1.9, fz0, { edges: false });
    for (const [bx, bz] of P.booths) {
      k.S.box(plazaG, 1.6, 1.5, 1.3, 0xfef3c7, bx, 0, bz);
      k.S.box(plazaG, 1.9, 0.18, 1.6, 0xb45309, bx, 1.5, bz);
      k.S.box(plazaG, 1.2, 0.5, 0.06, 0x1f2937, bx, 0.8, bz + 0.66, { edges: false });
    }
    k.sign(plazaG, 'TICKETS', 3.6, 0.6, 0, 2.2, 21.0, { bg: '#78350f', fg: '#ffffff' });
    for (const [x, z] of [[-9, 2], [9, 2], [-4.5, -6], [4.5, -6], [-9.5, 17], [9.5, 18]]) k.S.tree(plazaG, x, z, 0.8);
    for (const [x, z] of [[-3.2, 1.5], [3.2, 1.5], [-2.6, -5.4], [2.6, -5.4]]) k.S.box(plazaG, 1.6, 0.4, 0.5, 0x8b5a2b, x, 0, z); // benches
  })();
  const gk = branchKiosk(game, 'zoo', { x: P.kiosk[0], z: P.kiosk[1], scale: 0.9 }); plazaG.add(gk.g);
  const carousel = new THREE.Group(); carousel.position.set(P.carousel[0], 0, P.carousel[1]);
  const spin = new THREE.Group(); carousel.add(spin);
  k.S.cyl(carousel, 2.2, 2.3, 0.3, 0xfde68a, 0, 0, 0, 20);
  k.S.cyl(carousel, 0.2, 0.2, 2.6, 0xfacc15, 0, 0.3, 0, 8);
  k.S.cone(carousel, 2.5, 1.2, 0xef4444, 0, 2.8, 0, 12);
  for (let n = 0; n < 6; n++) { const a = n / 6 * Math.PI * 2, x = Math.cos(a) * 1.6, z = Math.sin(a) * 1.6;
    k.S.cyl(spin, 0.04, 0.04, 2.5, 0xe5e7eb, x, 0.3, z, 4, { edges: false });
    k.S.box(spin, 0.3, 0.45, 0.8, [0xffffff, 0x8b5a2b, 0xf472b6][n % 3], x, 0.9, z, { edges: false }).rotation.y = -a; }
  plazaG.add(carousel);
  const train = new THREE.Group(); plazaG.add(train);
  const cars = [0xdc2626, 0xfacc15, 0x22c55e].map((c, n) => { const g = new THREE.Group(); k.S.box(g, 0.9, 0.7, 1.5, c, 0, 0.1, 0); if (!n) k.S.box(g, 0.5, 0.5, 0.4, 0x1f2937, 0, 0.8, 0.3, { edges: false }); train.add(g); return g; });
  function buildPlaza() {
    fx.clear();
    const [cx, cz] = P.food;
    if (A.plaza.food) {
      k.S.box(fx, 3.4, 1.1, 1.1, 0xffffff, cx, 0, cz - 1.8); k.S.box(fx, 3.5, 0.1, 1.2, 0xef4444, cx, 1.1, cz - 1.8, { edges: false });
      k.sign(fx, 'FOOD COURT', 3.0, 0.6, cx, 2.1, cz - 1.8, { bg: '#ef4444', fg: '#ffffff' });
      for (const [dx, dz] of [[-1.6, 0.6], [1.6, 0.6], [-1.6, 2.6], [1.6, 2.6]]) {
        k.S.cyl(fx, 0.6, 0.6, 0.7, 0xf8fafc, cx + dx, 0, cz + dz, 10);
        k.S.cyl(fx, 0.04, 0.04, 1.6, 0x6b7280, cx + dx, 0.7, cz + dz, 4, { edges: false });
        k.S.cone(fx, 0.9, 0.45, [0xef4444, 0x3b82f6, 0xf59e0b, 0x22c55e][(dx > 0) + 2 * (dz > 1)], cx + dx, 2.2, cz + dz, 8);
      }
    }
    if (A.plaza.carts) {
      const [bx, bz] = P.balloons;
      k.S.box(fx, 1.6, 0.9, 0.9, 0xfde7c7, bx, 0, bz);
      for (let n = 0; n < 5; n++) { k.S.cyl(fx, 0.02, 0.02, 1.4, 0x6b7280, bx - 0.5 + n * 0.25, 0.9, bz, 3, { edges: false }); k.S.ball(fx, 0.28, [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xec4899][n], bx - 0.5 + n * 0.25, 2.4, bz, { edges: false }); }
      const [sx, sz] = P.snacks;
      k.S.box(fx, 1.6, 0.9, 0.9, 0xfde7c7, sx, 0, sz);
      for (let n = 0; n < 4; n++) k.S.box(fx, 0.42, 0.1, 1.1, n % 2 ? 0xffffff : 0x3b82f6, sx - 0.63 + n * 0.42, 2.0, sz, { edges: false });
      k.S.cyl(fx, 0.04, 0.04, 1.1, 0x6b7280, sx, 0.9, sz, 4, { edges: false });
      if (A.plaza.strollers) for (let n = 0; n < 3; n++) { k.S.box(fx, 0.5, 0.45, 0.8, 0x0ea5e9, sx + 1.6 + n * 0.65, 0.15, sz + 0.4); k.S.box(fx, 0.5, 0.35, 0.3, 0x0369a1, sx + 1.6 + n * 0.65, 0.6, sz + 0.1, { edges: false }); }
    }
    carousel.visible = !!A.plaza.carousel;
    train.visible = !!A.plaza.train;
  }

  // ---------- the Entrance Plaza up close: its own built area, like the Aquarium's rooms ----------
  // The plaza part of the map, built out full size: the same paths and stalls, with people instead of dots.
  // Room units are map units x K, centered on the plaza's middle; visitors walk the same routes as on the map.
  const K = 1.3, PZ = 9.5;
  const R = (x, z) => [x * K, (z - PZ) * K];
  const roomG = new THREE.Group(); roomG.rotation.y = Math.PI / 4; roomG.visible = false; scene.add(roomG);
  const roomStatic = new THREE.Group(); roomG.add(roomStatic);
  const roomTrack = new THREE.Group(); roomG.add(roomTrack);
  const roomHits = [];
  const roomHit = (w, d, x, z, act) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), HIT_MAT); m.position.set(x, 1.5, z); m.userData.act = { ...act, rx: x, rz: z, r: Math.max(w, d) * 0.6 }; roomG.add(m); roomHits.push(m); };
  const flat = (poly, color, y) => { const sh = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color })); m.position.y = y; roomStatic.add(m); return m; };
  const clipRect = (poly, b) => { let out = poly;
    for (const [ax, val, keepGreater] of [[0, b.x0, true], [0, b.x1, false], [1, b.z0, true], [1, b.z1, false]]) {
      const inp = out; out = []; const ins = p => keepGreater ? p[ax] >= val : p[ax] <= val;
      for (let j = 0; j < inp.length; j++) { const p = inp[j], q = inp[(j + 1) % inp.length];
        if (ins(p)) out.push(p); if (ins(p) !== ins(q)) { const t = (val - p[ax]) / (q[ax] - p[ax]); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
      if (!out.length) break; }
    return out; };
  const clipSeg = (a, b, B) => { let t0 = 0, t1 = 1; const dx = b[0] - a[0], dz = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - B.x0], [dx, B.x1 - a[0]], [-dz, a[1] - B.z0], [dz, B.z1 - a[1]]]) {
      if (p === 0) { if (q < 0) return null; continue; } const t = q / p; if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; } }
    return [[a[0] + dx * t0, a[1] + dz * t0], [a[0] + dx * t1, a[1] + dz * t1], t0 > 0, t1 < 1]; };
  const BOXP = { x0: PLAZA_BOX.x0, x1: PLAZA_BOX.x1, z0: PLAZA_BOX.z0, z1: 24.2 };
  (function buildRoom() {
    const g = roomStatic;
    const [gx0, gz0] = R(BOXP.x0, BOXP.z0), [gx1, gz1] = R(BOXP.x1, 26.5);
    k.S.box(g, gx1 - gx0 + 120, 0.3, gz1 - gz0 + 90, 0x8fbf6a, (gx0 + gx1) / 2, -0.62, (gz0 + gz1) / 2, { edges: false }).castShadow = false; // grass round it
    // the ground: every cell the plaza area touches, in its own colors; the plaza's own cells are paving
    EX.forEach((e, i) => {
      const poly = clipRect(cells[i].map(p => W(p[0], p[1])), BOXP);
      if (poly.length < 3) return;
      const col = e.sec === 'plaza' ? '#e8d6b8' : SEC[e.sec].col[0];
      flat(poly.map(([x, z]) => R(x, z)), new THREE.Color(col).getHex(), -0.3);
    });
    // the paths, along the same lines visitors walk; signs where they lead off to the habitats
    const exits = [];
    for (const [ia, ib] of graph.edges()) {
      const c = clipSeg(graph.wn[ia], graph.wn[ib], BOXP);
      if (!c) continue;
      const [a, b] = [R(...c[0]), R(...c[1])], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const m = k.box(g, 2.4, 0.06, len + 2.4, 0xf6ecd6, (a[0] + b[0]) / 2, -0.28, (a[1] + b[1]) / 2, { edges: false }); m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); m.castShadow = false;
      for (const [cut, p, far] of [[c[2], c[0], graph.wn[ia]], [c[3], c[1], graph.wn[ib]]]) if (cut) exits.push({ p, far });
    }
    // low hedges round the edge, open where a path leaves
    const open = (x, z) => exits.some(({ p }) => Math.hypot(p[0] - x, p[1] - z) < 1.6);
    for (let x = BOXP.x0; x < BOXP.x1; x += 1) for (const z of [BOXP.z0]) if (!open(x + 0.5, z)) { const [rx, rz] = R(x + 0.5, z); k.S.box(g, K, 0.9, 0.7, 0x3f7a35, rx, -0.3, rz, { edges: false }); }
    for (let z = BOXP.z0; z < 22; z += 1) for (const x of [BOXP.x0, BOXP.x1]) if (!open(x, z + 0.5)) { const [rx, rz] = R(x, z + 0.5); k.S.box(g, 0.7, 0.9, K, 0x3f7a35, rx, -0.3, rz, { edges: false }); }
    const signs = [];
    for (const { p, far } of exits) {
      if (p[1] > 22) continue;
      let best = null, bd = 1e9; for (const e of EXHIBITS) { const [ex, ez] = W(e.x, e.y), d = Math.hypot(ex - far[0], ez - far[1]); if (d < bd) { bd = d; best = e; } }
      const [rx, rz] = R(p[0], p[1]), s = SEC[best.sec];
      if (signs.some(q => q.sec === best.sec && Math.hypot(q.x - rx, q.z - rz) < 14)) continue; // one sign per habitat and side
      signs.push({ sec: best.sec, x: rx, z: rz });
      k.S.cyl(g, 0.08, 0.08, 2.4, 0x6b4423, rx + 1.6, -0.3, rz, 6);
      k.sign(g, `${s.short} →`, 3.4, 0.7, rx + 1.6, 1.8, rz, { bg: s.ban, fg: '#ffffff' });
    }
    // the street and the gate arch
    const [, sz] = R(0, 25.2);
    k.S.box(g, gx1 - gx0 + 120, 0.04, 4.6, 0x8f949b, (gx0 + gx1) / 2, -0.3, sz, { edges: false }).castShadow = false;
    for (let x = gx0 - 60; x < gx1 + 60; x += 4) k.S.box(g, 2, 0.02, 0.25, 0xffffff, x, -0.25, sz, { edges: false });
    const [, gz] = R(0, 22.9);
    for (const x of [-4.6, 4.6]) { k.S.box(g, 1.4, 5, 1.4, 0xa0522d, x, -0.3, gz); k.S.box(g, 1.7, 0.4, 1.7, 0x78350f, x, 4.7, gz); }
    k.S.box(g, 10.6, 0.6, 1.0, 0x2f7d32, 0, 4.4, gz);
    k.sign(g, 'CITY ZOO', 6.4, 1.4, 0, 4.9, gz + 0.1, { bg: '#b07a3a', fg: '#ffffff' });
    for (const x of [-9, -7.6, 7.6, 9]) k.S.box(g, 1.4, 1.6, 0.4, 0x6b4423, x, -0.3, gz); // fence by the gate
    // ticket booths
    for (const [bx, bz] of P.booths) { const [x, z] = R(bx, bz);
      k.S.box(g, 2.4, 2.4, 1.8, 0xfef3c7, x, -0.3, z); k.S.box(g, 2.8, 0.3, 2.2, 0xb45309, x, 2.1, z);
      k.S.box(g, 1.8, 0.8, 0.06, 0x1f2937, x, 0.9, z + 0.92, { edges: false });
      k.sign(g, 'TICKETS', 2.4, 0.5, x, 2.45, z + 1.0, { bg: '#78350f', fg: '#ffffff' }); }
    // the fountain
    { const [x, z] = R(...P.fountain);
      k.S.cyl(g, 3.2, 3.4, 0.8, 0xd6d3d1, x, -0.3, z, 24); k.S.cyl(g, 2.8, 2.8, 0.06, 0x60a5fa, x, 0.48, z, 24, { edges: false });
      k.S.cyl(g, 0.4, 0.6, 2.2, 0xd6d3d1, x, 0.4, z, 12); k.S.cyl(g, 1.2, 1.2, 0.3, 0xd6d3d1, x, 2.4, z, 16); k.S.ball(g, 0.6, 0x93c5fd, x, 3.1, z, { edges: false }); }
    // trees, benches and flowerbeds
    for (const [mx, mz] of [[-10, -4], [10, -4], [-10.5, 9], [10.5, 9], [-4, -5.5], [4, -5.5], [-10.5, 19], [10.5, 19], [-3.5, 15], [3.5, 15]]) { const [x, z] = R(mx, mz); k.S.tree(g, x, z, 1.3); }
    for (const [mx, mz, r] of [[-3.2, -1], [3.2, -1], [-4.2, 12.4], [4.2, 12.4], [-2.2, 18], [2.2, 18]]) { const [x, z] = R(mx, mz); const b = k.box(g, 2.2, 0.5, 0.7, 0x8b5a2b, x, -0.3, z); b.rotation.y = r || 0; k.S.box(g, 2.2, 0.6, 0.15, 0x8b5a2b, x, 0.2, z - 0.3); }
    for (const [mx, mz] of [[-6.5, 8.5], [6.5, 8.5], [0, 2.5], [-9.5, 14], [9.5, 14]]) { const [x, z] = R(mx, mz);
      k.S.cyl(g, 1.3, 1.3, 0.35, 0x86b85a, x, -0.3, z, 14); for (let n = 0; n < 6; n++) k.S.ball(g, 0.2, [0xf43f5e, 0xfacc15, 0xa855f7, 0xfb923c, 0xec4899, 0xffffff][n], x + Math.cos(n) * 0.8, 0.15, z + Math.sin(n) * 0.8, { edges: false }); }
    // the train track
    { const { c, rx, rz } = P.train;
      for (let n = 0; n < 90; n++) { const a = n / 90 * Math.PI * 2, [x, z] = R(c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * rz);
        const s = k.box(roomTrack, 1.6, 0.08, 0.3, 0x7c4a1e, x, -0.28, z, { edges: false }); s.rotation.y = Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz) + Math.PI / 2; s.castShadow = false; } }
    roomHit(10, 3, 0, gz, { i: IDX.gate });
    for (const [bx, bz] of P.booths) roomHit(2.6, 2.2, ...R(bx, bz), { i: IDX.gate });
    roomHit(7, 7, ...R(...P.fountain), { i: IDX.fountain });
    roomHit(8, 8, ...R(...P.food), { i: IDX.food });
    roomHit(4, 3, ...R(...P.kiosk), { i: IDX.kiosk });
    roomHit(4, 3, ...R(...P.balloons), { i: IDX.balloons });
    roomHit(5, 4, ...R(...P.snacks), { i: IDX.snacks });
    roomHit(8, 8, ...R(...P.carousel), { plaza: 'carousel' });
  })();
  const roomFx = new THREE.Group(); roomG.add(roomFx);
  const rgk = branchKiosk(game, 'zoo', { x: R(...P.kiosk)[0], z: R(...P.kiosk)[1], scale: 1.4 }); roomG.add(rgk.g);
  const rCarousel = new THREE.Group(), rSpin = new THREE.Group(); rCarousel.add(rSpin);
  { const [x, z] = R(...P.carousel); rCarousel.position.set(x, -0.3, z);
    k.S.cyl(rCarousel, 3.6, 3.7, 0.4, 0xfde68a, 0, 0, 0, 24); k.S.cyl(rCarousel, 0.35, 0.35, 4.2, 0xfacc15, 0, 0.4, 0, 10);
    k.S.cone(rCarousel, 4.1, 1.8, 0xef4444, 0, 4.5, 0, 16); k.S.cyl(rCarousel, 4.1, 4.1, 0.4, 0xfffdf7, 0, 4.2, 0, 16, { edges: false });
    for (let n = 0; n < 8; n++) { const a = n / 8 * Math.PI * 2, px = Math.cos(a) * 2.7, pz = Math.sin(a) * 2.7;
      k.S.cyl(rSpin, 0.06, 0.06, 3.8, 0xe5e7eb, px, 0.4, pz, 5, { edges: false });
      const h = new THREE.Group(); h.position.set(px, 1.3, pz); h.rotation.y = -a; rSpin.add(h);
      const c = [0xffffff, 0x8b5a2b, 0xf472b6, 0x60a5fa][n % 4];
      k.S.box(h, 0.5, 0.6, 1.3, c, 0, 0, 0); k.S.box(h, 0.4, 0.7, 0.35, c, 0, 0.4, 0.55); }
    roomG.add(rCarousel); }
  const rTrain = new THREE.Group(); roomG.add(rTrain);
  const rCars = [0xdc2626, 0xfacc15, 0x22c55e, 0x3b82f6].map((c, n) => { const g = new THREE.Group();
    k.S.box(g, 1.7, 1.0, 2.6, c, 0, 0, 0); if (!n) { k.S.box(g, 1.5, 1.2, 0.9, 0x1f2937, 0, 1.0, -0.6); k.S.cyl(g, 0.25, 0.3, 0.9, 0x1f2937, 0, 1.0, 0.8, 8); }
    else { k.S.box(g, 1.7, 0.08, 2.6, 0xfffdf7, 0, 2.2, 0, { edges: false }); for (const [x, z] of [[-0.8, -1.2], [0.8, -1.2], [-0.8, 1.2], [0.8, 1.2]]) k.S.cyl(g, 0.05, 0.05, 1.2, 0xe5e7eb, x, 1.0, z, 4, { edges: false }); }
    for (const x of [-0.85, 0.85]) for (const z of [-0.8, 0.8]) { const w = k.cyl(g, 0.35, 0.35, 0.2, 0x1f2937, x, 0, z, 10, { edges: false }); w.rotation.z = Math.PI / 2; w.position.y = 0.05; }
    g.position.y = -0.3; rTrain.add(g); return g; });
  function buildRoomFx() {
    roomFx.clear();
    if (A.plaza.food) { const [cx, cz] = R(...P.food);
      k.S.box(roomFx, 5.2, 1.2, 1.4, 0xffffff, cx, -0.3, cz - 3.4); k.S.box(roomFx, 5.3, 0.12, 1.5, 0xef4444, cx, 0.9, cz - 3.4, { edges: false });
      k.S.box(roomFx, 5.2, 2.6, 0.3, 0xfef2f2, cx, -0.3, cz - 4.4); k.sign(roomFx, 'FOOD COURT', 4.4, 0.8, cx, 2.5, cz - 4.2, { bg: '#ef4444', fg: '#ffffff' });
      for (const [dx, dz] of [[-2.2, 0], [2.2, 0], [-2.2, 3.2], [2.2, 3.2]]) {
        k.S.cyl(roomFx, 0.9, 0.9, 0.1, 0xf8fafc, cx + dx, 0.55, cz + dz, 14); k.S.cyl(roomFx, 0.1, 0.1, 0.85, 0x6b7280, cx + dx, -0.3, cz + dz, 6, { edges: false });
        k.S.cyl(roomFx, 0.05, 0.05, 2.4, 0x6b7280, cx + dx, 0.6, cz + dz, 4, { edges: false });
        k.S.cone(roomFx, 1.4, 0.6, [0xef4444, 0x3b82f6, 0xf59e0b, 0x22c55e][(dx > 0) + 2 * (dz > 1)], cx + dx, 2.7, cz + dz, 10);
        for (const s of [-1, 1]) k.S.box(roomFx, 0.5, 0.5, 0.5, 0xfbbf24, cx + dx + s * 1.3, -0.3, cz + dz); } }
    if (A.plaza.carts) {
      const [bx, bz] = R(...P.balloons);
      k.S.box(roomFx, 2.2, 1.1, 1.2, 0xfde7c7, bx, -0.3, bz);
      for (const w of [-0.8, 0.8]) { const wh = k.cyl(roomFx, 0.3, 0.3, 0.15, 0x1f2937, bx + w, -0.3, bz + 0.65, 10, { edges: false }); wh.rotation.x = Math.PI / 2; wh.position.y = 0; }
      for (let n = 0; n < 7; n++) { const x = bx - 0.9 + n * 0.3; k.S.cyl(roomFx, 0.015, 0.015, 2.2, 0x6b7280, x, 0.8, bz, 3, { edges: false }); k.S.ball(roomFx, 0.38, [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xec4899, 0xa855f7, 0xf97316][n], x, 3.1 + (n % 2) * 0.3, bz, { edges: false }); }
      k.sign(roomFx, 'FACE PAINT $6', 2.2, 0.45, bx, 0.5, bz + 0.62, { bg: '#ec4899', fg: '#ffffff' });
      const [sx, sz] = R(...P.snacks);
      k.S.box(roomFx, 2.2, 1.1, 1.2, 0xfde7c7, sx, -0.3, sz);
      for (let n = 0; n < 5; n++) k.S.box(roomFx, 0.5, 0.12, 1.6, n % 2 ? 0xffffff : 0x3b82f6, sx - 1 + n * 0.5, 2.3, sz, { edges: false });
      k.S.cyl(roomFx, 0.05, 0.05, 1.6, 0x6b7280, sx, 0.8, sz, 4, { edges: false });
      k.sign(roomFx, 'SNACKS', 2.0, 0.45, sx, 0.5, sz + 0.62, { bg: '#3b82f6', fg: '#ffffff' });
      if (A.plaza.strollers) for (let n = 0; n < 3; n++) { const x = sx + 2.4 + n * 0.9; k.S.box(roomFx, 0.7, 0.55, 1.1, 0x0ea5e9, x, -0.05, sz + 0.5); k.S.box(roomFx, 0.7, 0.5, 0.4, 0x0369a1, x, 0.5, sz + 0.1, { edges: false }); for (const w of [-0.35, 0.35]) k.S.cyl(roomFx, 0.18, 0.18, 0.08, 0x1f2937, x + w, -0.3, sz + 0.5, 8, { edges: false }); }
    }
    rCarousel.visible = !!A.plaza.carousel;
    rTrain.visible = roomTrack.visible = !!A.plaza.train;
  }
  bakeStatic(roomStatic);

  // ---------- people ----------
  function person(shirt, hat) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    k.S.box(body, 0.22, 0.8, 0.26, 0x334155, -0.14, 0, 0, { edges: false }); k.S.box(body, 0.22, 0.8, 0.26, 0x334155, 0.14, 0, 0, { edges: false });
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0, { edges: false });
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0, { edges: false });
    if (hat != null) k.S.box(body, 0.6, 0.12, 0.6, hat, 0, 2.18, 0, { edges: false });
    bakeStatic(body);
    g.visible = false; g.userData.body = body;
    roomG.add(g);
    return g;
  }
  // the plaza's visitors, drawn as people (only while you're down in the plaza)
  const crowd = [...Array(140)].map(() => person(SHIRTS[Math.floor(Math.random() * SHIRTS.length)]));
  const freeCrowd = crowd.map((_, i) => i).reverse(); // each visitor keeps the same person while they're in the plaza
  const MAXV = 1500; // the most visitors inside the zoo at once
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.33, 8, 6), new THREE.MeshLambertMaterial(), MAXV);
  dots.count = 0; dots.frustumCulled = false; mapG.add(dots);
  { const c = new THREE.Color(); for (let n = 0; n < MAXV; n++) dots.setColorAt(n, c.setHex(DOT_COLS[n % DOT_COLS.length])); }
  const nodeAt = (x, z) => { let best = graph.gate, bd = 1e9; for (const i of graph.reach) { const [nx, nz] = graph.wn[i], d = Math.hypot(nx - x, nz - z); if (d < bd) { bd = d; best = i; } } return best; };
  const STOP = { food: graph.view[IDX.food], kiosk: graph.view[IDX.kiosk], cart: graph.view[IDX.balloons], snacks: graph.view[IDX.snacks], carousel: nodeAt(...P.carousel), train: nodeAt(6.5, 15.5), fountain: graph.view[IDX.fountain] };
  const STOP_AT = { food: P.food, kiosk: P.kiosk, cart: P.balloons, snacks: P.snacks, carousel: P.carousel, train: [6.8, 16.6], fountain: P.fountain };

  // staff: special dots on the map; the ones with a post stand there as people in the plaza
  const staff = [];
  const POST = { clerk: n => [P.booths[n % 2][0], P.booths[n % 2][1] - 0.4], cook: () => [P.food[0] - 0.6, P.food[1] - 2.7], cashier: () => [P.food[0] + 0.9, P.food[1] - 2.7], vendor: () => [P.balloons[0], P.balloons[1] - 1.0], operator: () => [P.carousel[0] + 2.6, P.carousel[1]], driver: () => null };
  function spawnStaff(id, sec) {
    // on the map too, staff are little people in their uniform (visitors stay dots)
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const col = TOKEN[id], shirt = id === 'vet' ? 0xf8fafc : col;
    k.S.box(body, 0.22, 0.8, 0.26, 0x334155, -0.14, 0, 0, { edges: false }); k.S.box(body, 0.22, 0.8, 0.26, 0x334155, 0.14, 0, 0, { edges: false });
    k.S.box(body, 0.64, 0.82, 0.38, shirt, 0, 0.8, 0, { edges: false });
    k.S.ball(body, 0.31, [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)], 0, 1.92, 0, { edges: false });
    k.S.box(body, 0.62, 0.14, 0.62, id === 'vet' ? 0xdc2626 : id === 'manager' ? 0xfacc15 : id === 'keeper' ? 0x854d0e : col, 0, 2.18, 0, { edges: false });
    if (id === 'keeper') k.S.box(body, 0.3, 0.36, 0.3, 0xd9c27a, 0.42, 0.9, 0.1, { edges: false }); // a feed bucket
    if (id === 'janitor') k.S.cyl(body, 0.05, 0.05, 1.6, 0x78350f, 0.45, 0.1, 0.15, 6, { edges: false }); // a broom
    g.userData.body = body; g.scale.setScalar(0.95);
    mapG.add(g);
    const n = staff.filter(a => a.id === id).length;
    const post = POST[id]?.(n);
    const start = post || graph.wn[sec ? graph.view[IDX[ownedEx().find(e => e.sec === sec)?.id ?? 'zebras']] : STOP.fountain];
    const a = { id, sec, mesh: g, x: start[0], z: start[1], node: nodeAt(start[0], start[1]), path: [], task: null, post, wait: Math.random() * 2 };
    a.body = person(id === 'vet' ? 0xf8fafc : TOKEN[id], id === 'cook' || id === 'vet' ? 0xffffff : id === 'keeper' ? 0x854d0e : id === 'manager' ? null : TOKEN[id]); // how they look in the plaza
    staff.push(a);
    return a;
  }
  for (const s of ZOO_STAFF) for (let n = 0; n < A.staff[s.id]; n++) spawnStaff(s.id);
  for (const sec of SEC_IDS) for (let n = 0; n < A.keepers[sec]; n++) spawnStaff('keeper', sec);
  // walk along the path graph to node `to`, then (optionally) step off to a spot
  function goTo(a, to, spot) {
    const r = graph.route(a.node, to);
    a.path = r.slice(r[0] === a.node ? 1 : 0).map(i => ({ x: graph.wn[i][0], z: graph.wn[i][1], i }));
    if (spot) a.path.push({ x: spot[0], z: spot[1], i: to });
    a.dest = to;
  }
  function step(a, dt, speed) {
    if (!a.path.length) return true;
    const t = a.path[0], dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz), s = speed * dt;
    if (d <= s) { a.x = t.x; a.z = t.z; a.node = t.i; a.path.shift(); } else { a.x += dx / d * s; a.z += dz / d * s; a.dir = Math.atan2(dx, dz); }
    return !a.path.length;
  }
  // a spot just off the path, toward the animals
  const lookSpot = (i, k2 = 0.3) => { const [nx, nz] = graph.wn[graph.view[i]], [ex, ez] = W(EX[i].x, EX[i].y); return [nx + (ex - nx) * k2 + (Math.random() - 0.5) * 1.2, nz + (ez - nz) * k2 + (Math.random() - 0.5) * 1.2]; };

  // ---------- visitors ----------
  const visitors = [];
  let stats = freshStats(), bgCash = 0, bgT = 10;
  function freshStats() { return { tickets: 0, food: 0, carts: 0, carousel: 0, train: 0, strollers: 0, spent: 0, visitors: 0, satSum: 0, satN: 0, bus: 0, talks: 0, babies: [], sickN: 0, fromWh: 0 }; }
  function earn(n, key) { S.cash += n; stats[key] += n; if (!active) bgCash += n; }
  function draw(e) {
    const x = A.ex[e.id]; if (!x) return 0;
    const care = Math.min(1, (x.food + x.clean) / 2 + 0.2);
    return baseDraw(e) * (1 + 0.2 * x.deck + 0.25 * x.hab) * (x.two && e.two ? 1.3 : 1) * (x.baby > 0 ? 2 : 1) * (x.sick ? 0.3 : 1) * (0.6 + 0.4 * care);
  }
  const totalDraw = () => ownedEx().reduce((s, e) => s + draw(e), 0);
  function plan() {
    const pool = ownedEx().map(e => ({ e, w: draw(e) })), out = [];
    let n = Math.min(pool.length, 2 + Math.floor(Math.random() * 3) + (pool.length > 8 ? 2 : 0));
    while (n-- > 0 && pool.length) { let r = Math.random() * pool.reduce((s, p) => s + p.w, 0), j = 0; while (j < pool.length - 1 && (r -= pool[j].w) > 0) j++; out.push({ ex: IDX[pool[j].e.id] }); pool.splice(j, 1); }
    // nearest next, from the gate
    const ordered = []; let at = graph.wn[graph.gate];
    while (out.length) { out.sort((a, b) => { const pa = graph.wn[graph.view[a.ex]], pb = graph.wn[graph.view[b.ex]]; return Math.hypot(pa[0] - at[0], pa[1] - at[1]) - Math.hypot(pb[0] - at[0], pb[1] - at[1]); }); const s = out.shift(); ordered.push(s); at = graph.wn[graph.view[s.ex]]; }
    const g = A.staff.guide ? 1.15 : 1;
    const extras = [];
    if (plazaOn('food') && Math.random() < 0.45 * g) extras.push({ x: 'food' });
    if (plazaOn('carts') && Math.random() < 0.4 * g) extras.push({ x: 'cart' });
    if (plazaOn('carousel') && Math.random() < 0.3 * g) extras.push({ x: 'carousel' });
    if (plazaOn('train') && Math.random() < 0.35 * g) extras.push({ x: 'train' });
    for (const x of extras) ordered.splice(Math.floor(Math.random() * (ordered.length + 1)), 0, x);
    return ordered;
  }
  function spawnVisitor(from) {
    if (visitors.length >= MAXV) return;
    const v = { x: graph.wn[graph.street][0] + (Math.random() - 0.5) * 6, z: graph.wn[graph.street][1] + 1.5, node: graph.street, path: [], state: 'in', t: 0, sat: 0, satN: 0,
      off: [(Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8], col: Math.floor(Math.random() * 700), from };
    v.path = [{ x: graph.wn[graph.street][0], z: graph.wn[graph.street][1], i: graph.street }];
    goToAfter(v, graph.gate);
    visitors.push(v);
  }
  function goToAfter(v, to) { const r = graph.route(v.path.at(-1)?.i ?? v.node, to); for (const i of r.slice(1)) v.path.push({ x: graph.wn[i][0], z: graph.wn[i][1], i }); }
  function next(v) {
    if (closing() || !v.plan.length) { v.state = 'out'; goTo(v, graph.gate); goToAfter(v, graph.street); return; }
    v.stop = v.plan.shift();
    v.state = 'walk';
    if (v.stop.ex != null) goTo(v, graph.view[v.stop.ex], lookSpot(v.stop.ex));
    else { const at = STOP_AT[v.stop.x]; goTo(v, STOP[v.stop.x], [at[0] + (Math.random() - 0.5) * 2.4, at[1] + 1.4 + Math.random() * 1.2]); }
  }
  function arrive(v) {
    if (v.state === 'in') {
      if (!crewReady() || closing()) { v.state = 'out'; goToAfter(v, graph.street); return; }
      earn(ticket(), 'tickets'); stats.visitors++;
      if (plazaOn('strollers') && Math.random() < 0.12) earn(6, 'strollers');
      v.plan = plan(); next(v); return;
    }
    if (v.state === 'walk') {
      const s = v.stop;
      if (s.ex != null) {
        const x = A.ex[EX[s.ex].id];
        if (x) { v.sat += x.sick ? 0.2 : Math.min(1, (x.food + x.clean) / 2 + 0.15) * (1 + 0.1 * x.deck + 0.05 * x.hab); v.satN++; }
        v.state = 'view'; v.t = 4 + Math.random() * 3; return;
      }
      if (s.x === 'food' && plazaOn('food')) { earn(14, 'food'); A.litter += 0.1; v.state = 'view'; v.t = 7; return; }
      if (s.x === 'cart' && plazaOn('carts')) { earn([5, 6, 4][Math.floor(Math.random() * 3)], 'carts'); v.state = 'view'; v.t = 2.5; return; }
      if (s.x === 'carousel' && plazaOn('carousel')) { earn(4, 'carousel'); v.state = 'ride'; v.t = 8; return; }
      if (s.x === 'train' && plazaOn('train')) { earn(5, 'train'); v.state = 'ride'; v.t = 14; return; }
      next(v); return;
    }
    if (v.state === 'out') {
      if (v.satN) { const sat = Math.max(0, Math.min(1.2, v.sat / v.satN + (A.staff.guide ? 0.1 : 0) - A.litter / 250)); stats.satSum += sat; stats.satN++; }
      A.litter = Math.min(100, A.litter + 0.12); // halved when the zoo grew to 1,500 visitors
      v.gone = true;
    }
  }
  function visitorTick(v, dt) {
    if (v.state === 'view' || v.state === 'ride') { if (closing()) v.t = Math.min(v.t, 1); v.t -= dt; if (v.t <= 0) next(v); return; }
    if (step(v, dt, 3.2)) arrive(v);
  }
  function sendGuests(n, from = 'bus') { if (!crewReady() || closing()) return; for (let i = 0; i < n; i++) spawnVisitor(from); if (from === 'bus') stats.bus += n; }

  // ---------- keepers, vets, janitors, the guide ----------
  function feedFor(e) { return FEED_USE + (A.ex[e.id].two && e.two ? FEED_USE_TWO : 0); }
  function staffTick(a, dt) {
    const sp = 3.4 * (a.id === 'keeper' || a.id === 'vet' ? fast() : 1);
    if (a.post) { a.x = a.post[0]; a.z = a.post[1]; return; }
    if (a.id === 'driver') { a.x = cars[0].position.x; a.z = cars[0].position.z; return; }
    if (a.task?.work != null) { // at the exhibit, working
      a.task.work -= dt * (a.id === 'vet' && game.hospital?.()?.healing?.() ? 2 : 1) * fast();
      if (a.task.work > 0) return;
      const e = EX[a.task.ex], x = A.ex[e.id];
      if (x && a.id === 'keeper') {
        const need = feedFor(e);
        if (x.food < 0.8 && A.feed[e.feed] >= need) { A.feed[e.feed] -= need; x.food = 1; if (e.star && daytime()) talk(a.task.ex); }
        x.clean = 1;
      }
      if (x && a.id === 'vet') { x.sick = 0; x.bad = 0; }
      a.task = null; return;
    }
    if (a.path.length) { if (step(a, dt, sp) && a.task) a.task.work = a.id === 'vet' ? 5 : 2.6; return; }
    a.wait -= dt;
    if (a.wait > 0) return;
    a.wait = 0.6;
    if (a.id === 'keeper') {
      const mine = ownedEx().filter(e => e.sec === a.sec && !staff.some(b => b !== a && b.task?.ex === IDX[e.id]));
      const job = mine.map(e => ({ e, need: 1 - Math.min(A.ex[e.id].clean, A.feed[e.feed] >= feedFor(e) ? A.ex[e.id].food : 1) })).filter(j => j.need > 0.3).sort((p, q) => q.need - p.need)[0];
      if (job) { const i = IDX[job.e.id]; a.task = { ex: i }; goTo(a, graph.view[i], lookSpot(i, 0.55)); }
    } else if (a.id === 'vet') {
      const e = ownedEx().find(e => A.ex[e.id].sick && !staff.some(b => b !== a && b.task?.ex === IDX[e.id]));
      if (e) { const i = IDX[e.id]; a.task = { ex: i }; goTo(a, graph.view[i], lookSpot(i, 0.5)); }
      else if (a.node !== STOP.fountain) goTo(a, STOP.fountain);
    } else { // janitors, the guide and the manager wander
      const pool = a.id === 'guide' ? ownedEx().map(e => graph.view[IDX[e.id]]) : a.id === 'manager' ? [STOP.fountain, STOP.food, STOP.cart, STOP.snacks, graph.gate] : [...graph.reach];
      goTo(a, pool[Math.floor(Math.random() * pool.length)]);
      a.wait = a.id === 'janitor' ? 0.3 : 3;
    }
  }
  // feeding a star animal draws a crowd
  function talk(i) {
    const [ex, ez] = W(EX[i].x, EX[i].y);
    const near = visitors.filter(v => !v.gone && Math.hypot(v.x - ex, v.z - ez) < 10);
    for (const v of near) { v.sat += 0.3; v.satN += 0.2; }
    if (near.length >= 3) { stats.talks++; if (active) toast(`Feeding talk at the ${EX[i].name}: ${near.length} visitors watched`); }
  }

  // ---------- animal care: food and cleanliness run down, neglected animals fall sick ----------
  function careTick(dt) {
    const heal = game.hospital?.()?.healing?.() ? 60 : 120;
    for (const e of ownedEx()) {
      const x = A.ex[e.id];
      x.food = Math.max(0, x.food - dt * 0.010); x.clean = Math.max(0, x.clean - dt * 0.007);
      if (x.sick) { x.sick += dt; if (x.sick > heal && !staff.some(a => a.task?.ex === IDX[e.id])) { x.sick = 0; x.bad = 0; } continue; }
      if (x.food < 0.2 || x.clean < 0.2) x.bad += dt; else x.bad = Math.max(0, x.bad - dt);
      if ((x.bad > 25 || Math.random() < dt * 0.00004) && !(game.university?.()?.perk?.('science') && Math.random() < 0.25)) { x.sick = 1; x.bad = 0; stats.sickN++; if (active) toast(`The ${e.name.toLowerCase()} are sick: ${A.staff.vet ? 'a vet is on the way' : 'hire a vet'}`); }
    }
    const jan = staff.filter(a => a.id === 'janitor').length;
    A.litter = Math.max(0, A.litter - dt * 0.6 * jan);
  }
  // the Food Warehouse restocks feed once its delivery driver is hired: its own stock first, the rest 15% off
  let feedT = 3;
  function feedTick(dt) {
    feedT -= dt; if (feedT > 0) return; feedT = 3;
    const wh = game.warehouse?.();
    if (!wh?.crewReady?.() || !S.warehouse?.staff?.driver) return;
    for (const kind of Object.keys(FEED)) {
      if (A.feed[kind] >= 25 || !ownedEx().some(e => e.feed === kind)) continue;
      const got = wh.feedOut?.(kind, 60) || 0, buy = 60 - got, cost = Math.round(buy * FEED[kind].price * 0.85);
      if (S.cash < cost) continue;
      S.cash -= cost; stats.spent += cost; stats.fromWh += got; A.feed[kind] += 60;
      if (active) toast(`The Food Warehouse delivered 60 ${FEED[kind].name.toLowerCase()}${got ? ` (${got} from its own stock)` : ''}`);
    }
  }
  function buyFeed(kind) {
    const cost = Math.round(FEED_PACK * FEED[kind].price);
    if (S.cash < cost) return;
    S.cash -= cost; stats.spent += cost; A.feed[kind] += FEED_PACK;
    game.refresh(); game.save(); renderPanel();
  }

  // ---------- views: the whole map, or down in the Entrance Plaza ----------
  let view = 'map';
  const MAP_C = new THREE.Vector3(0, 0, 1.2);
  const world = v => { mapG.updateMatrixWorld(true); return mapG.localToWorld(v.clone()); };
  // the map, or down in the Entrance Plaza: one shows at a time, like the Aquarium's rooms
  function setView(v) {
    view = v;
    mapG.visible = v === 'map'; roomG.visible = v === 'plaza';
    glow.visible = false; ring.visible = false;
    game.setCam?.(v === 'plaza' ? null : CAM);
    if (v === 'plaza') { roomG.updateMatrixWorld(true); const c = roomG.localToWorld(new THREE.Vector3(0, 0, 0)); game.fitTo?.(c.x, c.z, 50, 32, 5); }
    else { const c = world(MAP_C); game.fitTo?.(c.x, c.z, 82, 48, 3); }
    if ($('zview')) $('zview').textContent = v === 'plaza' ? '← Back to the zoo map' : 'Visit the Entrance Plaza';
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }));
  ring.visible = false; roomG.add(ring);

  // ---------- click and hover ----------
  let sel = null;
  function click(hit) {
    const a = hit?.userData.act;
    if (!a) return;
    if (a.plaza) { openTab('Plaza'); toast(`${PLAZA[a.plaza][1]}: ${A.plaza[a.plaza] ? (plazaOn(a.plaza) ? 'open' : 'built, hire its staff') : `build it for ${money(PLAZA[a.plaza][0])} (Plaza tab)`}`); return; }
    const e = EX[a.i];
    if (e.sec === 'plaza' && view === 'map') { setView('plaza'); }
    sel = a.i; pick.geometry = cellGeo[a.i]; pick.visible = view === 'map';
    renderSel(); openTab('Exhibit');
  }
  function hover(hit) {
    const a = hit?.userData.act;
    if (view === 'plaza') { ring.visible = !!a; if (a) { ring.position.set(a.rx, 0.05 - 0.25, a.rz); ring.scale.setScalar(a.r); } return; }
    glow.visible = !!a; if (a) glow.geometry = cellGeo[a.i];
  }

  // ---------- panel ----------
  const $ = id => document.getElementById(id);
  const btn = (attr, price, txt = money(price)) => `<button class="hire" ${attr} ${S.cash < price ? 'disabled' : ''}>${txt}</button>`;
  const toastEl = $('ztoast'); let toastT = 0;
  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 2.8; }
  function openTab(name) { const nav = $('zp')?.querySelector('nav.ptabs'); [...(nav?.children || [])].find(b => b.textContent === name)?.click(); }
  const bar = (v, col) => `<span class="zbar"><i style="width:${Math.round(v * 100)}%;background:${v < 0.25 ? '#e5484d' : col}"></i></span>`;
  function lockReason(s) {
    if (!crewReady() && s.id !== 'clerk' && s.id !== 'janitor') return 'Hire the opening crew first';
    if (NEEDS[s.id] && !A.plaza[NEEDS[s.id]]) return `Needs the ${PLAZA[NEEDS[s.id]][1].toLowerCase()}`;
    return '';
  }
  // some animals only come once another venue can look after them or fly them in
  const GATED = {
    penguins: ["the Aquarium's Cold waters", () => !!S.aquarium?.ex?.cold],
    gorillas: ["the Hospital's operating room", () => !!S.hospital?.up?.or],
    snakes: ["the Hospital's pharmacy (antivenom)", () => !!S.hospital?.up?.pharm],
    insects: ["the University's Science building", () => !!S.university?.b?.science],
    pandas: ['the Airport', () => !!game.isUnlocked?.('airport')],
    komodo: ['the Airport', () => !!game.isUnlocked?.('airport')],
  };
  // habitats that open only once another venue is unlocked
  const SEC_GATE = { mountain: ['the University', () => !!game.isUnlocked?.('university')] };
  const secLock = sec => (SEC_GATE[sec] && !SEC_GATE[sec][1]() ? `Needs ${SEC_GATE[sec][0]}` : '');
  const gateLock = id => (GATED[id] && !GATED[id][1]() ? `Needs ${GATED[id][0]}` : '');
  const keeperLock = sec => !A.sec[sec] ? 'Needs the permit' : sec !== 'savanna' && !crewReady() ? 'Hire the opening crew first' : A.keepers[sec] >= 1 && !crewReady() ? 'Hire the opening crew first' : '';
  function exRow(e) {
    const x = A.ex[e.id];
    if (!x) return `<div class="srow"><div class="grow"><b>${e.emo} ${e.name}</b>${e.star ? ' <span class="cnt">&#9733; star</span>' : ''}<div class="sub">Eats ${FEED[e.feed].name.toLowerCase()}</div></div>
      ${!secOpen(e.sec) ? '<span class="lockd">Needs the permit</span>' : gateLock(e.id) ? `<span class="lockd">${gateLock(e.id)}</span>` : !crewReady() ? '<span class="lockd">Opening crew first</span>' : btn(`data-zbuy="${e.id}"`, e.price)}</div>`;
    const st = x.sick ? '<span style="color:var(--coral)">Sick</span>' : x.baby > 0 ? 'A baby!' : '';
    return `<div class="srow zex" data-zsel="${IDX[e.id]}"><div class="grow"><b>${exDone(e) ? '<span style="color:#f59e0b" title="Everything bought">&#9733;</span> ' : ''}${e.emo} ${e.name}</b> ${st}<div class="sub">Food ${bar(x.food, '#22c55e')} Clean ${bar(x.clean, '#0ea5e9')}</div></div><span class="cnt">${Math.round(draw(e))} draw</span></div>`;
  }
  function renderPanel() {
    if (!$('zstaff')) return;
    // staff
    const rows = ZOO_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, lock = lockReason(s);
      return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-zhire="${s.id}"`, s.cost[n])}</div>`;
    });
    const keepers = SEC_IDS.map(sec => {
      const n = A.keepers[sec], lock = keeperLock(sec);
      return `<div class="srow job"><div class="grow"><b>${SEC[sec].short} keeper</b>${n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">Feeds and cleans the ${SEC[sec].short} exhibits${sec === 'savanna' ? '. Opening crew' : ''} &middot; ${money(KEEPER_WAGE)}/day each</div></div>
        ${n >= 2 ? '<span class="hired">Full team</span>' : lock ? `<span class="lockd">${lock}</span>` : btn(`data-zhire="keeper_${sec}"`, KEEPER_COST[n])}</div>`;
    });
    $('zstaff').innerHTML = rows.slice(0, 2).join('') + keepers.join('') + rows.slice(2).join('')
      + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> hire ${crewLeft().join(', ')}. The gates open once they're on.</div>` : '')
      + '<div class="rsub">On the map, visitors are dots and staff are little people: green keepers with a feed bucket, vets in white with a red cap, yellow janitors with a broom, purple guides.</div>';
    $('zstaff').querySelectorAll('[data-zhire]').forEach(b => b.onclick = () => { const m = hire(b.dataset.zhire); if (m) toast(m); });
    // exhibits, habitat by habitat
    $('zex').innerHTML = SEC_IDS.map(sec => {
      const s = SEC[sec], list = EXHIBITS.filter(e => e.sec === sec);
      const head = `<div class="zsec" style="border-color:${s.ban}"><b style="color:${s.ban}">${s.n}. ${s.short}</b><span>${A.sec[sec] ? `${list.filter(e => owned(e.id)).length} of ${list.length} exhibits &middot; ${A.keepers[sec]} keeper${A.keepers[sec] === 1 ? '' : 's'}` : ''}</span></div>`;
      if (!A.sec[sec]) return head + `<div class="srow"><div class="grow"><b>Habitat permit</b><div class="sub">${list.map(e => e.emo).join(' ')}</div></div>${secLock(sec) ? `<span class="lockd">${secLock(sec)}</span>` : !crewReady() ? '<span class="lockd">Opening crew first</span>' : btn(`data-zpermit="${sec}"`, s.permit)}</div>`;
      return head + list.map(exRow).join('');
    }).join('');
    $('zex').querySelectorAll('[data-zbuy]').forEach(b => b.onclick = () => buyEx(b.dataset.zbuy));
    $('zex').querySelectorAll('[data-zpermit]').forEach(b => b.onclick = () => permit(b.dataset.zpermit));
    $('zex').querySelectorAll('[data-zsel]').forEach(r => r.onclick = () => { sel = +r.dataset.zsel; pick.geometry = cellGeo[sel]; pick.visible = true; renderSel(); openTab('Exhibit'); });
    // the plaza
    $('zplaza').innerHTML = Object.entries(PLAZA).map(([id, [price, name, sub]]) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>
      ${A.plaza[id] ? `<span class="hired">${plazaOn(id) ? 'Open' : 'Built'}</span>` : !crewReady() ? '<span class="lockd">Opening crew first</span>' : id === 'strollers' && !A.plaza.carts ? '<span class="lockd">Needs the carts</span>' : btn(`data-zplaza="${id}"`, price)}</div>`).join('')
      + `<div class="rsub"><b>Gift kiosk:</b> ${S.giftshop?.kiosks?.zoo?.own ? 'open, selling zoo plushies for the General Store.' : 'buy it at the General Store to sell zoo plushies here.'}</div>`;
    $('zplaza').querySelectorAll('[data-zplaza]').forEach(b => b.onclick = () => buyPlaza(b.dataset.zplaza));
    // feed
    const wh = !!S.warehouse?.staff?.driver && game.warehouse?.()?.crewReady?.();
    $('zfeed').innerHTML = Object.entries(FEED).map(([kind, f]) => {
      const eats = ownedEx().filter(e => e.feed === kind).length;
      return `<div class="srow"><div class="grow"><b>${f.name}</b> <span class="cnt">${A.feed[kind]}</span><div class="sub">${eats ? `${eats} exhibit${eats === 1 ? '' : 's'} eat this` : 'Nobody eats this yet'} &middot; ${money(f.price)} a unit</div></div>${btn(`data-zfeed="${kind}"`, Math.round(FEED_PACK * f.price), `Buy ${FEED_PACK} &middot; ${money(FEED_PACK * f.price)}`)}</div>`;
    }).join('') + `<div class="rsub">${wh ? 'The Food Warehouse restocks feed when it runs low: meat and greens from its own stock first, the rest 15% off.' : 'Hire the Food Warehouse\'s delivery driver and it restocks feed for you (15% off).'} A keeper uses ${FEED_USE} units a feeding (more for shared exhibits).</div>`;
    $('zfeed').querySelectorAll('[data-zfeed]').forEach(b => b.onclick = () => buyFeed(b.dataset.zfeed));
    renderSel();
    lastCash = S.cash;
  }
  function renderSel() {
    if (!$('zsel')) return;
    if (sel == null) { $('zsel').innerHTML = '<div class="rsub">Click an exhibit on the map to see its animals, or a stall in the Entrance Plaza.</div>'; return; }
    const e = EX[sel], s = SEC[e.sec], x = A.ex[e.id];
    let h = `<div class="rtop"><b>${e.emo} ${e.name}</b><span style="color:${s.ban}">${s.short}</span></div>`;
    if (e.sec === 'plaza') {
      const key = { food: 'food', balloons: 'carts', snacks: 'carts', gate: null, fountain: null, kiosk: null }[e.id];
      h += e.id === 'gate' ? `<div class="rsub">Tickets are ${money(ticket())} ($20, +$1 for each of your ${ownedEx().length} exhibits).${enrichBoost() > 1 ? ` Enrichment: +${Math.round((enrichBoost() - 1) * 100)}% visitors.` : ''} ${A.staff.clerk ? `${stats.visitors} visitors today.` : 'Hire a ticket clerk to open the gates.'}</div>`
        : e.id === 'fountain' ? `<div class="rsub">The heart of the plaza. ${visitors.filter(v => !v.gone && inPlaza(v.x, v.z)).length} people in the plaza right now.</div>`
        : e.id === 'kiosk' ? `<div class="rsub">${S.giftshop?.kiosks?.zoo?.own ? 'The General Store\'s zoo kiosk: its takings go to the General Store.' : 'Buy the zoo kiosk at the General Store.'}</div>`
        : `<div class="rsub">${PLAZA[key][2]}. ${A.plaza[key] ? (plazaOn(key) ? 'Open.' : 'Built: hire its staff (Staff tab).') : ''}</div>${!A.plaza[key] && crewReady() ? `<div class="srow"><div class="grow"><b>Build the ${PLAZA[key][1].toLowerCase()}</b></div>${btn(`data-zplaza="${key}"`, PLAZA[key][0])}</div>` : ''}`;
    } else if (!secOpen(e.sec)) {
      h += `<div class="rsub">The ${s.short} habitat needs its permit first.</div><div class="srow"><div class="grow"><b>${s.short} permit</b></div>${secLock(e.sec) ? `<span class="lockd">${secLock(e.sec)}</span>` : crewReady() ? btn(`data-zpermit="${e.sec}"`, s.permit) : '<span class="lockd">Opening crew first</span>'}</div>`;
    } else if (!x) {
      h += `<div class="rsub">${e.star ? '&#9733; A star animal: draws far more visitors. ' : ''}Eats ${FEED[e.feed].name.toLowerCase()}.</div><div class="srow"><div class="grow"><b>Buy the ${e.two ? e.name.split(' & ')[0].toLowerCase() : e.name.toLowerCase()}</b></div>${gateLock(e.id) ? `<span class="lockd">${gateLock(e.id)}</span>` : crewReady() ? btn(`data-zbuy="${e.id}"`, e.price) : '<span class="lockd">Opening crew first</span>'}</div>`;
    } else {
      const here = visitors.filter(v => v.state === 'view' && v.stop?.ex === sel).length;
      h += `<div class="rsub">Food ${bar(x.food, '#22c55e')} Clean ${bar(x.clean, '#0ea5e9')}</div>
        <div class="rsub">${x.sick ? `<b style="color:var(--coral)">Sick</b>: draws a third of the crowd until ${A.staff.vet ? 'a vet treats it' : 'it recovers, or hire a vet'}` : 'Healthy'}${x.baby > 0 ? ` &middot; <b>A baby!</b> Twice the crowd for ${x.baby} more day${x.baby === 1 ? '' : 's'}` : ''}</div>
        <div class="rsub">${e.star ? '&#9733; Star animal &middot; ' : ''}Draw ${Math.round(draw(e))} &middot; ${here} watching now &middot; eats ${FEED[e.feed].name.toLowerCase()} (${A.feed[e.feed]} in stock)</div>`;
      const ups = [];
      if (e.two) ups.push(['two', `Add the ${e.two[1].toLowerCase()} ${e.two[0]}`, 'A second species in the same exhibit: +30% draw', x.two ? null : Math.round(e.price * 0.4)]);
      for (const [id, [price, name, sub]] of Object.entries(EX_UPS)) ups.push([id, name || s.habitat[0], name ? sub : `${s.habitat[1]}: ${sub}`, x[id] ? null : price]);
      h += ups.map(([id, name, sub, price]) => `<div class="srow"><div class="grow"><b>${name}</b><div class="sub">${sub}</div></div>${price == null ? '<span class="hired">Done</span>' : btn(`data-zup="${id}"`, price)}</div>`).join('');
    }
    if ($('zsel').dataset.h === h) return;
    $('zsel').innerHTML = h; $('zsel').dataset.h = h;
    $('zsel').querySelectorAll('[data-zup]').forEach(b => b.onclick = () => upgrade(EX[sel].id, b.dataset.zup));
    $('zsel').querySelectorAll('[data-zbuy]').forEach(b => b.onclick = () => buyEx(b.dataset.zbuy));
    $('zsel').querySelectorAll('[data-zpermit]').forEach(b => b.onclick = () => permit(b.dataset.zpermit));
    $('zsel').querySelectorAll('[data-zplaza]').forEach(b => b.onclick = () => buyPlaza(b.dataset.zplaza));
  }
  const done = msg => { toast(msg); game.refresh(); game.save(); renderPanel(); };
  function permit(sec) {
    const price = SEC[sec].permit;
    if (A.sec[sec] || secLock(sec) || S.cash < price || !crewReady()) return;
    S.cash -= price; A.sec[sec] = 1; repaint();
    done(`${SEC[sec].short} habitat open! Buy its first exhibit, and hire a ${SEC[sec].short} keeper`);
  }
  function buyEx(id) {
    const e = exById[id];
    if (owned(id) || !secOpen(e.sec) || gateLock(id) || S.cash < e.price || !crewReady()) return;
    S.cash -= e.price; A.ex[id] = fresh(); repaint(); rebuildAnimals();
    done(`The ${e.two ? e.name.split(' & ')[0].toLowerCase() : e.name.toLowerCase()} have arrived${A.keepers[e.sec] ? '' : `: hire a ${SEC[e.sec].short} keeper to look after them`}`);
  }
  function upgrade(id, kind) {
    const e = exById[id], x = A.ex[id];
    const price = kind === 'two' ? Math.round(e.price * 0.4) : EX_UPS[kind]?.[0];
    if (!x || x[kind] || price == null || S.cash < price) return;
    S.cash -= price; x[kind] = 1;
    if (kind === 'two') rebuildAnimals();
    repaint();
    done(kind === 'two' ? `The ${e.two[1].toLowerCase()} have moved in with them` : 'Upgrade done');
  }
  function buyPlaza(id) {
    const price = PLAZA[id]?.[0];
    if (price == null || A.plaza[id] || S.cash < price || !crewReady() || (id === 'strollers' && !A.plaza.carts)) return;
    S.cash -= price; A.plaza[id] = 1; buildPlaza(); buildRoomFx(); if (id === 'train') repaint();
    const who = { food: 'a cook and a cashier', carts: 'a cart vendor', carousel: 'a carousel operator', train: 'a train driver' }[id];
    done(`${PLAZA[id][1]} built${who ? `: hire ${who}` : ''}`);
  }
  function hire(id) {
    if (id.startsWith('keeper_')) {
      const sec = id.slice(7), n = A.keepers[sec], price = KEEPER_COST[n];
      if (price == null || keeperLock(sec) || S.cash < price) return '';
      S.cash -= price; A.keepers[sec]++; spawnStaff('keeper', sec);
      game.refresh(); game.save(); renderPanel();
      return `${SEC[sec].short} keeper hired`;
    }
    const s = ZOO_STAFF.find(x => x.id === id);
    const price = s?.cost[A.staff[id]];
    if (price == null || S.cash < price || lockReason(s)) return '';
    S.cash -= price; A.staff[id]++; spawnStaff(id);
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the Zoo`;
  }
  const jobs = () => [...ZOO_STAFF.map(s => ({ ...s, n: A.staff[s.id], price: s.cost[A.staff[s.id]], lock: lockReason(s) })),
    ...SEC_IDS.map(sec => ({ id: `keeper_${sec}`, name: `${SEC[sec].short} keeper`, role: `Feeds and cleans the ${SEC[sec].short}`, cost: KEEPER_COST, wage: KEEPER_WAGE, kind: 'job', n: A.keepers[sec], price: KEEPER_COST[A.keepers[sec]], lock: keeperLock(sec) }))];
  const wages = () => ZOO_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0) + KEEPER_WAGE * SEC_IDS.reduce((a, sec) => a + A.keepers[sec], 0);

  // end of the city day: rating, babies, and the day's numbers
  function nightly() {
    const s = { ...stats, babies: [...stats.babies] }, starsWas = A.stars;
    const sat = s.satN ? s.satSum / s.satN : 0;
    const sickNow = ownedEx().filter(e => A.ex[e.id].sick).length;
    const target = 2.2 + 2.2 * Math.min(1, sat) - Math.min(0.6, A.litter / 150) - 0.15 * sickNow + 0.2 * (A.staff.manager > 0) + 0.1 * Math.min(2, A.staff.guide) + 0.05 * Object.keys(A.plaza).length;
    if (s.visitors) A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.5));
    A.litter = 0; // the night crew sweeps the paths
    for (const e of ownedEx()) {
      const x = A.ex[e.id];
      if (x.baby > 0) { x.baby--; continue; }
      if (x.enrich && !x.sick && x.food > 0.4 && x.clean > 0.4 && Math.random() < 0.04) { x.baby = 3; s.babies.push(e.name.toLowerCase()); }
    }
    if (s.babies.length) rebuildAnimals();
    stats = freshStats();
    const rev = s.tickets + s.food + s.carts + s.carousel + s.train + s.strollers;
    const extras = s.food + s.carts + s.carousel + s.train + s.strollers;
    return { rev, cost: s.spent, stars: A.stars, starsWas,
      flag: sickNow ? 'Sick animals draw a third of the crowd: hire a vet' : A.litter > 50 ? 'Litter on the paths: hire another janitor' : '',
      lines: [
        `${s.visitors} visitor${s.visitors === 1 ? '' : 's'} &middot; tickets ${money(s.tickets)}${extras ? ` &middot; food, carts and rides ${money(extras)}` : ''}${s.bus ? ` &middot; ${s.bus} came by bus` : ''}`,
        s.talks && `${s.talks} feeding talk${s.talks === 1 ? '' : 's'}`,
        s.babies.length && `<b>New babies:</b> ${s.babies.join(', ')}! Twice the crowd for 3 days`,
        s.spent && `Feed ${money(s.spent)}`,
      ] };
  }

  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('zsum')) return;
    $('zday').textContent = `Day ${S.day}`;
    $('zstars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; healthy, fed animals and clean paths raise it`;
    const today = stats.tickets + stats.food + stats.carts + stats.carousel + stats.train + stats.strollers;
    const inside = visitors.filter(v => !v.gone && v.state !== 'in').length;
    $('zsum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${stats.visitors} visitors today &middot; ${money(today)} &middot; ${inside} in the zoo now${A.litter > 40 ? ` &middot; <span style="color:var(--coral)">litter ${Math.round(A.litter)}%</span>` : ''}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); } else renderSel();
  }

  // ---------- update ----------
  let active = false, clockT = 0, spawnAcc = 0;
  function update(dt) {
    clockT += dt;
    const open = crewReady() && daytime() && !closing();
    if (open) {
      // every habitat you open lets visitors in faster: +15% for each one past the Savanna
      const secBoost = 1 + 0.15 * Math.max(0, SEC_IDS.filter(k => A.sec[k]).length - 1);
      const rate = (0.12 + 2.3 * (1 - Math.exp(-totalDraw() / 140))) * (0.7 + 0.12 * A.stars) * enrichBoost() * secBoost * (game.transit?.()?.boost?.('zoo') ?? 1);
      spawnAcc += rate * dt;
      while (spawnAcc >= 1) { spawnAcc--; spawnVisitor('gate'); }
    }
    careTick(dt); feedTick(dt);
    for (const a of staff) staffTick(a, dt);
    for (const v of visitors) visitorTick(v, dt);
    for (let i = visitors.length - 1; i >= 0; i--) if (visitors[i].gone) visitors.splice(i, 1);
    if (A.plaza.train) { const t = clockT * 0.3, { c, rx, rz } = P.train;
      cars.forEach((g, n) => { const a = t - n * 0.13; g.position.set(c[0] + Math.cos(a) * rx, 0, c[1] + Math.sin(a) * rz); g.rotation.y = Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz); }); }
    bgT -= dt;
    if (bgT <= 0) { bgT = 10; if (bgCash >= 1 && !active) game.income?.(Math.round(bgCash), 'Zoo'); bgCash = 0; }
    if (!active) return;
    render(dt);
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60;
    if (uiT <= 0) { uiT = 0.3; updatePanel(); drawBadges(); }
  }
  // draw this frame: dots on the map, people in the plaza
  function render(dt) {
    if (A.plaza.carousel) { const r = dt * (A.staff.operator ? 1.2 : 0); spin.rotation.y += r; rSpin.rotation.y += r * 0.6; }
    if (view === 'map') {
      drawAnimals(dt);
      gk.sync();
      let n = 0;
      for (const v of visitors) {
        if (v.state === 'ride') continue;
        _p.set(v.x + v.off[0], 0.33, v.z + v.off[1]); dots.setMatrixAt(n, _m.makeTranslation(_p)); dots.setColorAt(n, _c.setHex(DOT_COLS[v.col % DOT_COLS.length])); n++;
      }
      dots.count = n; dots.instanceMatrix.needsUpdate = true; if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
      for (const a of staff) { a.mesh.position.set(a.x, a.id === 'driver' ? 0.5 : 0, a.z); a.mesh.visible = a.id !== 'driver' || !!A.plaza.train; if (a.dir != null && !a.post) a.mesh.rotation.y = a.dir; a.mesh.userData.body.position.y = a.path.length ? Math.abs(Math.sin(clockT * 9 + a.x)) * 0.14 : 0; }
      return;
    }
    // down in the plaza: everyone in it as a person, nobody as a dot
    rgk.sync();
    if (A.plaza.train) { const { c, rx, rz } = P.train, t = clockT * 0.3;
      rCars.forEach((g, n) => { const a = t - n * 0.11, [x, z] = R(c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * rz); g.position.x = x; g.position.z = z; g.rotation.y = Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz); }); }
    const out = (x, z) => x < BOXP.x0 - 0.5 || x > BOXP.x1 + 0.5 || z < BOXP.z0 - 0.5 || z > 26;
    const used = new Set();
    for (const v of visitors) {
      const x = v.x + v.off[0], z = v.z + v.off[1];
      const here = v.state !== 'ride' && !v.gone && !out(x, z);
      if (!here) { if (v.pm != null) { freeCrowd.push(v.pm); v.pm = null; } continue; }
      if (v.pm == null) { if (!freeCrowd.length) continue; v.pm = freeCrowd.pop(); crowd[v.pm].rotation.y = v.dir ?? Math.PI; }
      used.add(v.pm);
      const g = crowd[v.pm], [rx, rz] = R(x, z);
      g.visible = true; g.position.set(rx, -0.3, rz); if (v.dir != null) g.rotation.y = v.dir;
      g.userData.body.position.y = v.state === 'walk' || v.state === 'in' || v.state === 'out' ? Math.abs(Math.sin(clockT * 9 + v.col)) * 0.14 : 0;
    }
    // people whose visitor has gone home (or left the list) go back to the pool
    for (let i = 0; i < crowd.length; i++) if (!used.has(i)) { crowd[i].visible = false; if (!freeCrowd.includes(i)) freeCrowd.push(i); }
    for (const a of staff) {
      const b = a.body;
      if (a.id === 'driver') { b.visible = !!A.plaza.train; if (b.visible) { b.position.copy(rCars[0].position); b.position.y += 0.4; b.rotation.y = rCars[0].rotation.y + Math.PI; } continue; }
      const on = !out(a.x, a.z); b.visible = on; if (!on) continue;
      const [rx, rz] = R(a.x, a.z); b.position.set(rx, -0.3, rz);
      if (a.post) b.rotation.y = 0; else if (a.dir != null) b.rotation.y = a.dir;
      b.userData.body.position.y = a.path.length ? Math.abs(Math.sin(clockT * 9 + rx)) * 0.14 : 0;
    }
  }
  const _c = new THREE.Color();
  buildPlaza(); buildRoomFx(); rebuildAnimals(); repaint();
  let gateSeen = null;
  function enter() { const g = Object.keys(SEC_GATE).map(secLock).join(); if (g !== gateSeen) { gateSeen = g; repaint(); } // a habitat may have just become available
    active = true; view = 'map'; mapG.visible = true; roomG.visible = false; renderPanel(); updatePanel(); drawBadges(); if ($('zview')) { $('zview').onclick = () => setView(view === 'map' ? 'plaza' : 'map'); $('zview').textContent = 'Visit the Entrance Plaza'; } }
  function leaveV() { active = false; glow.visible = false; ring.visible = false; game.save(); }
  // closing time: everyone still in the zoo heads home
  function closeOut() { for (const v of visitors) v.gone = true; visitors.length = 0; spawnAcc = 0; }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    const sick = ownedEx().filter(e => A.ex[e.id].sick);
    if (sick.length && !A.staff.vet) return { text: `Sick animals (${sick.map(e => e.name.toLowerCase()).join(', ')}): hire a vet`, bad: true };
    const out = Object.keys(FEED).filter(kind => A.feed[kind] < FEED_USE && ownedEx().some(e => e.feed === kind));
    if (out.length) return { text: `Out of ${out.map(kind => FEED[kind].name.toLowerCase()).join(' and ')}: buy feed (Feed tab)`, bad: true };
    const noKeeper = SEC_IDS.find(sec => A.sec[sec] && !A.keepers[sec] && ownedEx().some(e => e.sec === sec));
    if (noKeeper) return { text: `Nobody looks after the ${SEC[noKeeper].short}: hire a keeper`, bad: true };
    if (ownedEx().some(e => A.ex[e.id].food < 0.15)) return { text: 'Hungry animals: more keepers, or more feed', bad: false };
    if (A.litter > 60) return { text: 'Litter on the paths: hire another janitor', bad: false };
    return null;
  }
  const peek = () => stats;
  const buys = () => [...SEC_IDS.filter(k => A.sec[k] || !secLock(k)).map(k => !!A.sec[k]), ...EX.filter(e => e.sec !== 'plaza' && (A.sec[e.sec] || !secLock(e.sec))).flatMap(e => { const x = A.ex[e.id]; return [!!x, ...(e.two ? [!!x?.two] : []), ...Object.keys(EX_UPS).map(u => !!x?.[u])]; }),
    ...Object.keys(PLAZA).map(id => !!A.plaza[id]), ...SEC_IDS.map(k => (A.keepers[k] || 0) >= 2)];
  return { buys, title: 'Zoo', peek, scene, hits: () => view === 'plaza' ? roomHits : hits, update, click, hover, enter, leave: leaveV, hire, jobs, wages, nightly, alert, closeOut, busy: () => visitors.length, crewReady, sendGuests,
    _t: { A, visitors, staff, stats: () => stats, setView, view: () => view, draw: totalDraw },
    zoom: 3, fit: [82, 48], center: world(MAP_C), cam: CAM, limits: { minZoom: 0.4, maxZoom: 7 } };
}
