import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { BOX, ROUTES, toWorld } from './campusmap.js';
import { buildCampus, foot, BLD_H } from './campusterrain.js';
import { dealRows, buyDeal, has, WH_DEAL } from './deals.js';
const U_DEALS = [WH_DEAL(60000, 'Commons food')];

// The University: the illustrated campus map is the venue. Students live in the dorms, take classes in the schools,
// eat at the Commons and pay tuition and rent every day. Each term (10 days) a class graduates on the Lawn and new
// students enroll. Graduating enough students in a subject switches on a perk for the city, for good. The college
// football stadium and basketball arena on the map are venues of their own, opened from here.
const TERM = 10;
const PER_PROF = 30;
// id, name, area, price, and what it does: seats (and a subject) for schools, beds for dorm floors
export const UNI_B = {
  welcome: { name: 'Welcome & Admissions', area: 'Front gate', cost: 0, start: 1, sub: 'Where students enroll' },
  english: { name: 'English building', area: 'Academic row', cost: 0, start: 1, seats: 70, subj: 'english', sub: 'Literature and writing' },
  commons: { name: 'Campus Commons', area: 'Student life', cost: 0, start: 1, sub: 'The dining hall: students buy meals. Needs dining staff' },
  fresh: { name: 'Freshman dorm', area: 'Housing', cost: 0, start: 1, dorm: 4, beds: 60, rent: 13, floorCost: [0, 135000, 195000, 255000], sub: '60 beds a floor, $13 a bed each day' },
  math: { name: 'Math building', area: 'Academic row', cost: 180000, seats: 70, subj: 'math', sub: 'Math and economics' },
  science: { name: 'Science building', area: 'Academic row', cost: 270000, seats: 70, subj: 'science', sub: 'Biology and chemistry' },
  library: { name: 'University Library', area: 'The Lawn', cost: 225000, needs: 'librarian', sub: 'More students graduate each term (with a librarian), and happier students' },
  store: { name: 'Campus store', area: 'Front gate', cost: 120000, needs: 'clerk', sub: 'Textbooks and hoodies: about $3 a student a day, more on game days' },
  rec: { name: 'Rec center', area: 'Student life', cost: 180000, needs: 'attendant', sub: 'Happier students' },
  health: { name: 'Student Health Center', area: 'Student life', cost: 150000, needs: 'nurse', sub: 'Half as many students drop out' },
  study: { name: 'Study hall', area: 'Student life', cost: 90000, sub: 'The smaller library: more graduates and happier students' },
  parking: { name: 'Parking lot', area: 'Front gate', cost: 75000, needs: 'parker', sub: 'Fans pay to park on college game days' },
  engineering: { name: 'Engineering wing', area: 'Academic row', cost: 450000, seats: 70, subj: 'engineering', sub: 'Engineering' },
  business: { name: 'Business school', area: 'Professional schools', cost: 525000, seats: 70, subj: 'business', sub: 'Business' },
  arts: { name: 'Arts & Music school', area: 'Professional schools', cost: 375000, seats: 70, subj: 'arts', sub: 'Art and music, and a student concert every 4 days' },
  upper: { name: 'Upperclass dorm', area: 'Housing', cost: 0, dorm: 5, beds: 50, rent: 19, floorCost: [300000, 360000, 420000, 480000, 540000], sub: '50 beds a floor, $19 a bed each day' },
  aquatics: { name: 'Aquatics center', area: 'Athletics', cost: 600000, needs: 'lifeguard', sub: 'Happier students, and a swim meet every 5 days' },
  medical: { name: 'Medical school', area: 'Professional schools', cost: 900000, seats: 70, subj: 'medicine', sub: 'Medicine' },
  observatory: { name: 'Space observatory', area: 'Academic row', cost: 675000, seats: 30, subj: 'astronomy', needs: 'astronomer', sub: 'Astronomy, and public stargazing nights (with an astronomer)' },
  rotunda: { name: 'The Rotunda', area: 'The Lawn', cost: 1500000, sub: 'The campus landmark: more applicants, a higher rating, graduation on its steps, and a 15% chance each day of a $60k-$100k alumni gift' },
};
const B_IDS = Object.keys(UNI_B);
export const SUBJECTS = {
  english: { name: 'English', need: 75, perk: 'The Theater draws 10% more moviegoers' },
  math: { name: 'Math', need: 75, perk: 'Every venue\'s daily wages are 5% lower' },
  science: { name: 'Science', need: 75, perk: 'Zoo and Aquarium animals get sick 25% less often' },
  engineering: { name: 'Engineering', need: 75, perk: 'Factory lines run 10% faster' },
  business: { name: 'Business', need: 75, perk: 'New venue permits cost 10% less' },
  arts: { name: 'Arts & Music', need: 75, perk: 'Stadium concerts draw 10% bigger crowds' },
  medicine: { name: 'Medicine', need: 75, perk: 'Hospital treatments are 15% faster' },
  astronomy: { name: 'Astronomy', need: 40, perk: 'Stargazing nights sell twice as many tickets' },
};
const POND = { bridge: [20000, 'Footbridge'], ducks: [10000, 'Ducks'], fountain: [30000, 'Fountain'], boats: [40000, 'Paddle boats', '$400 a day in rentals'] };
export const UNI_STAFF = [
  { id: 'admissions', name: 'Admissions officer', role: 'Enrolls students at the Welcome Center. Opening crew', cost: [3000], wage: 40, kind: 'job' },
  { id: 'prof', name: 'Professor', role: `Teaches ${PER_PROF} students. Opening crew (one)`, cost: [3800, 4500, 5200, 6000, 6800, 7500, 9000, 10000, 12000, 14000, 15000, 16000, 18000, 20000, 21000, 22000, 24000, 26000, 27000, 30000], wage: 110, kind: 'job' },
  { id: 'grounds', name: 'Groundskeeper', role: 'Keeps the Lawn and paths tidy. Opening crew', cost: [1800, 3600], wage: 25, kind: 'job' },
  { id: 'dining', name: 'Dining staff', role: 'Cooks and serves at the Commons: each covers 160 students', cost: [2200, 3800, 5200, 6800], wage: 30, kind: 'job' },
  { id: 'librarian', name: 'Librarian', role: 'Runs the University Library', cost: [4500], wage: 45, kind: 'job', b: 'library' },
  { id: 'clerk', name: 'Store clerk', role: 'Runs the campus store', cost: [2200], wage: 25, kind: 'job', b: 'store' },
  { id: 'ra', name: 'RA', role: 'One per dorm: fewer dropouts and happier students', cost: [3000, 4500], wage: 35, kind: 'job' },
  { id: 'nurse', name: 'Campus nurse', role: 'Runs the Student Health Center', cost: [4500], wage: 50, kind: 'job', b: 'health' },
  { id: 'attendant', name: 'Rec center attendant', role: 'Opens the Rec center', cost: [2200], wage: 25, kind: 'job', b: 'rec' },
  { id: 'lifeguard', name: 'Lifeguard', role: 'Needed to open the aquatics center', cost: [3000], wage: 30, kind: 'job', b: 'aquatics' },
  { id: 'astronomer', name: 'Astronomer', role: 'Runs stargazing nights at the observatory', cost: [7500], wage: 80, kind: 'job', b: 'observatory' },
  { id: 'parker', name: 'Parking attendant', role: 'Runs the campus lot on game days', cost: [1800], wage: 25, kind: 'job', b: 'parking' },
  { id: 'dean', name: 'Dean', role: '10% more applicants, and a higher rating', cost: [60000], wage: 250, kind: 'boss' },
];
const CREW = ['admissions', 'prof', 'grounds'];
const MEAL = 7, MEAL_COST = 2.5, MEALS = 1.5;
const SPORT = { cfootball: { name: 'College football stadium', short: 'Football', map: 'football' }, cbasket: { name: 'College basketball arena', short: 'Basketball', map: 'basketball' } };
export const SPORT_COST = 1000000;
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const kmoney = n => n >= 1000000 ? `$${(n / 1000000).toFixed(n % 1000000 ? 1 : 0)}M` : `$${Math.round(n / 1000)}k`;
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
const CAM = new THREE.Vector3(1, 2.2, 1).normalize().multiplyScalar(300);
const DOT_COLS = [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0xffdbac, 0x5c3a21, 0xa0673f, 0xd9a066]; // skin tones: the crowd reads as people without fighting the map's colours
const W = toWorld;

export function createUniversity(game) {
  const S = game.state;
  S.university = { open: true, staff: {}, b: {}, floors: { fresh: 1, upper: 0 }, stu: {}, grads: {}, pond: {}, stars: 2.5, ...(S.university || {}) };
  const A = S.university;
  for (const s of UNI_STAFF) A.staff[s.id] ??= 0;
  A.deals ??= {};
  for (const id of B_IDS) if (UNI_B[id].start) A.b[id] = 1;
  for (const k of Object.keys(SUBJECTS)) { A.stu[k] ??= 0; A.grads[k] ??= 0; }
  A.term0 ??= S.day + 1; // the first term starts tomorrow
  A.perks ??= {};
  const built = id => !!A.b[id] || (UNI_B[id]?.dorm && A.floors[id] > 0);
  const on = id => built(id) && (!UNI_B[id].needs || A.staff[UNI_B[id].needs] > 0);
  const crewReady = () => CREW.every(id => A.staff[id] > 0);
  const crewLeft = () => UNI_STAFF.filter(s => CREW.includes(s.id) && !A.staff[s.id]).map(s => s.name.toLowerCase());
  const schools = () => B_IDS.filter(id => UNI_B[id].subj && built(id));
  const beds = () => ['fresh', 'upper'].reduce((a, id) => a + (A.floors[id] || 0) * UNI_B[id].beds, 0);
  const seats = () => schools().reduce((a, id) => a + UNI_B[id].seats, 0);
  const capacity = () => Math.min(beds(), seats(), A.staff.prof * PER_PROF);
  const students = () => Object.values(A.stu).reduce((a, n) => a + n, 0);
  const tuition = () => 12 + 2 * schools().length;
  const termDay = () => (S.day - A.term0) % TERM;
  const daysToTerm = () => { const d = TERM - ((S.day - A.term0) % TERM + TERM) % TERM; return d === TERM ? 0 : d; };
  const perk = id => (A.grads[id] || 0) >= SUBJECTS[id].need;
  const sportOpen = id => !!S[id]?.open;
  const frac = () => game.dayInfo?.()?.frac ?? 0;
  const transitBoost = () => game.transit?.()?.boost?.('university') ?? 1;
  // how much students like it here: meals, things to do, help when they need it
  function happiness() {
    const n = Math.max(1, students());
    let h = 0.4;
    if (on('commons') && A.staff.dining * 160 >= n) h += 0.15; else if (A.staff.dining) h += 0.07;
    if (on('rec')) h += 0.08;
    if (on('library')) h += 0.05;
    if (built('study')) h += 0.04;
    if (on('health')) h += 0.04;
    if (on('aquatics')) h += 0.06;
    h += 0.025 * Object.keys(POND).filter(k => A.pond[k]).length;
    const dorms = ['fresh', 'upper'].filter(id => A.floors[id] > 0).length;
    if (dorms) h += 0.05 * Math.min(1, A.staff.ra / dorms);
    if (A.litter > 40) h -= 0.08;
    return Math.max(0.1, Math.min(1, h));
  }
  // how many of the places on offer fill up when term starts
  function appeal() {
    let a = 0.55 + 0.1 * (A.stars - 2.5) + (built('rotunda') ? 0.12 : 0) + (A.staff.dean ? 0.1 : 0) + 0.1 * (transitBoost() - 1) * 5;
    for (const id of ['cfootball', 'cbasket']) if (sportOpen(id)) a += 0.03 + 0.05 * (game.college?.(id)?.form?.() || 0);
    return Math.max(0.3, Math.min(1, a));
  }

  // ---------- the scene: the painted campus ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfdca6);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4a0, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(10, 30, 16); scene.add(sun);
  const mapG = new THREE.Group(); mapG.rotation.y = Math.PI / 4; scene.add(mapG); // the campus's north faces the top of the screen
  const price = id => {
    const b = UNI_B[id];
    if (!b) return SPORT[id === 'football' ? 'cfootball' : id === 'basketball' ? 'cbasket' : ''] ? kmoney(SPORT_COST) : null;
    if (b.dorm) return A.floors[id] ? null : kmoney(b.floorCost[0]);
    return built(id) ? null : kmoney(b.cost);
  };
  // the campus in 3D, rebuilt whenever something is bought; a name tag over every building
  let terrain = null;
  const css = (html, cls) => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return new CSS2DObject(el); };
  const TAG_NAME = { football: 'Football stadium', basketball: 'Basketball arena', transit: 'City Transit stop', pond: 'The giant pond' };
  const tags = Object.fromEntries(Object.keys(BOX).map(id => { const f = foot(id), t = css('', 'aqtag'); t.position.set(f.x, (BLD_H[id] || 1) + 0.9, f.z); mapG.add(t); return [id, t]; }));
  function repaint() {
    const look = {
      built: id => id === 'football' ? sportOpen('cfootball') : id === 'basketball' ? sportOpen('cbasket') : id === 'transit' ? !!game.transit?.()?.hasStation?.('university') : built(id),
      floors: id => A.floors[id] || 0, price: id => id === 'transit' ? null : price(id), has: id => !!A.pond[id],
      donors: !!S.cfootball?.donors,
      venueSub: id => { const k = id === 'football' ? 'cfootball' : 'cbasket'; return sportOpen(k) ? 'its own venue · click to go in' : `its own venue · ${money(SPORT_COST)}`; },
    };
    if (terrain) { mapG.remove(terrain); terrain.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); }
    terrain = buildCampus(look); mapG.add(terrain);
    for (const [id, t] of Object.entries(tags)) {
      const name = UNI_B[id]?.name || TAG_NAME[id] || id, p = look.price(id), sport = id === 'football' || id === 'basketball';
      if (id === 'transit' && !look.built(id)) { t.visible = false; continue; }
      const html = `<b>${sport ? '★ ' : ''}${name}</b>${sport ? `<i>${look.venueSub(id)}</i>` : p ? `<i>${p}</i>` : ''}`;
      t.visible = true; if (t.element.dataset.h !== html) { t.element.innerHTML = html; t.element.dataset.h = html; }
    }
  }
  // a clickable box over every building
  const hits = [];
  const boxGeo = {};
  for (const [id, [x0, y0, x1, y1]] of Object.entries(BOX)) {
    const f = foot(id, 0.15), h = Math.max(0.5, (BLD_H[id] || 1) * (id === 'fresh' || id === 'upper' ? 1.05 : 1.08));
    const geo = new THREE.BoxGeometry(f.w, h, f.d); geo.translate(f.x, h / 2, f.z);
    boxGeo[id] = geo;
    const m = new THREE.Mesh(geo, HIT_MAT); m.userData.act = { id }; mapG.add(m); hits.push(m);
  }
  const glow = new THREE.Mesh(boxGeo.welcome, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }));
  glow.visible = false; mapG.add(glow);
  const pick = new THREE.Mesh(boxGeo.welcome, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.2, depthWrite: false }));
  pick.visible = false; mapG.add(pick);

  // ---------- students and staff: dots walking the paths ----------
  // the path network: every route point is a node, joined to the next one along its route
  const nodes = [], adj = [];
  const nodeAt = p => { let i = nodes.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 4); if (i < 0) { i = nodes.length; nodes.push(p); adj.push([]); } return i; };
  for (const r of ROUTES) for (let i = 1; i < r.length; i++) { const a = nodeAt(r[i - 1]), b = nodeAt(r[i]); adj[a].push(b); adj[b].push(a); }
  const wn = nodes.map(p => W(p[0], p[1]));
  const MAXD = 260, _c0 = new THREE.Color();
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 6, 4), new THREE.MeshLambertMaterial(), MAXD);
  dots.count = 0; dots.frustumCulled = false; mapG.add(dots);
  { const c = new THREE.Color(); for (let n = 0; n < MAXD; n++) dots.setColorAt(n, c.setHex(DOT_COLS[n % DOT_COLS.length])); }
  // staff are little people in their uniform colour (students stay dots): legs, a shirt, a head and a cap, one instanced mesh each
  const MAXS = 60;
  const part = (geo, col) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(col == null ? {} : { color: col }), MAXS); m.count = 0; m.frustumCulled = false; m.castShadow = true; mapG.add(m); return m; };
  const sLegs = part(new THREE.BoxGeometry(0.3, 0.46, 0.16).translate(0, 0.23, 0), 0x334155);
  const sShirt = part(new THREE.BoxGeometry(0.38, 0.46, 0.22).translate(0, 0.68, 0));
  const sHead = part(new THREE.SphereGeometry(0.17, 8, 6).translate(0, 1.08, 0));
  const sCap = part(new THREE.BoxGeometry(0.36, 0.07, 0.36).translate(0, 1.25, 0));
  { const skin = [0xe0ac69, 0xc68642, 0x8d5524, 0xf1c27d]; for (let n = 0; n < MAXS; n++) sHead.setColorAt(n, _c0.setHex(skin[n % 4])); }
  const walkers = [];
  function newWalker() { const a = (Math.random() * nodes.length) | 0, b = adj[a][(Math.random() * adj[a].length) | 0]; return { a, b, t: Math.random(), prev: -1, sp: 2.2 + Math.random() * 1.4, jit: [(Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7], lawn: Math.random() < 0.18 }; }
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _c = new THREE.Color();
  const center = (id, dx = 0, dz = 0) => { const [x0, y0, x1, y1] = BOX[id]; const [x, z] = W((x0 + x1) / 2, y1 - 8); return [x + dx, z + dz]; };
  const STAFF_SPOT = { admissions: 'welcome', prof: null, dining: 'commons', librarian: 'library', clerk: 'store', nurse: 'health', attendant: 'rec', lifeguard: 'aquatics', astronomer: 'observatory', parker: 'parking', dean: 'rotunda' };
  const STAFF_COL = { admissions: 0xb91c1c, prof: 0x3730a3, grounds: 0x16a34a, dining: 0xf97316, librarian: 0x1e3a8a, clerk: 0x7f1d1d, ra: 0x6d28d9, nurse: 0x0d9488, attendant: 0x047857, lifeguard: 0x0284c7, astronomer: 0x0f172a, parker: 0x475569, dean: 0xfacc15 };
  let clockT = 0;
  function drawPeople(dt) {
    // how many dots: students out and about in the day, a few at night
    const n = students(), want = Math.min(MAXD, Math.round(n * (running ? 0.45 : 0.12)));
    while (walkers.length < want) walkers.push(newWalker());
    if (walkers.length > want) walkers.length = want;
    const grad = graduation > 0;
    let k = 0;
    for (const w of walkers) {
      const P = wn[w.a], Q = wn[w.b], len = Math.max(0.01, Math.hypot(Q[0] - P[0], Q[1] - P[1]));
      w.t += dt * w.sp / len;
      if (w.t >= 1) { const opts = adj[w.b].filter(x => x !== w.a); w.prev = w.a; w.a = w.b; w.b = opts.length ? opts[(Math.random() * opts.length) | 0] : w.prev; w.t = 0; }
      let x = P[0] + (Q[0] - P[0]) * w.t + w.jit[0], z = P[1] + (Q[1] - P[1]) * w.t + w.jit[1];
      // on graduation day the whole class gathers on the Lawn
      if (grad && k % 2 === 0) { const [lx, lz] = W(735 + (k * 37 % 130), 280 + (k * 53 % 320)); x = lx; z = lz; }
      else if (w.lawn) { const [lx, lz] = W(740 + (k * 41 % 120), 300 + (k * 67 % 300)); x = lx + Math.sin(clockT * 0.3 + k) * 0.3; z = lz; }
      dots.setMatrixAt(k++, _m.makeTranslation(_p.set(x, 0.22, z)));
    }
    dots.count = k; dots.instanceMatrix.needsUpdate = true;
    // staff stand at their buildings; professors at the schools, groundskeepers walk the Lawn
    let m = 0;
    const put = (x, z, col, rot = 0, bob = 0) => {
      if (m >= MAXS) return;
      _m.makeRotationY(rot).setPosition(x, bob, z);
      for (const p of [sLegs, sShirt, sHead, sCap]) p.setMatrixAt(m, _m);
      sShirt.setColorAt(m, _c.setHex(col)); sCap.setColorAt(m, _c.setHex(col === 0xfacc15 ? 0x1f2937 : col)); m++;
    };
    const sch = schools();
    for (let i = 0; i < A.staff.prof; i++) { const id = sch[i % Math.max(1, sch.length)] || 'english', [x, z] = center(id, (Math.floor(i / sch.length) - 1) * 0.9, 0.8); put(x, z, STAFF_COL.prof); }
    for (let i = 0; i < A.staff.grounds; i++) { const [x, z] = W(800 + Math.sin(clockT * 0.15 + i * 2) * 70, 440 + Math.cos(clockT * 0.11 + i) * 160); const [nx, nz] = W(800 + Math.sin((clockT + 0.2) * 0.15 + i * 2) * 70, 440 + Math.cos((clockT + 0.2) * 0.11 + i) * 160); put(x, z, STAFF_COL.grounds, Math.atan2(nx - x, nz - z), Math.abs(Math.sin(clockT * 8 + i)) * 0.06); }
    for (let i = 0; i < A.staff.ra; i++) { const [x, z] = center(i ? 'upper' : 'fresh', 0, 0.9); put(x, z, STAFF_COL.ra); }
    for (const [id, b] of Object.entries(STAFF_SPOT)) if (b) for (let i = 0; i < A.staff[id]; i++) { const [x, z] = center(b, (i - (A.staff[id] - 1) / 2) * 0.9, 0.9); put(x, z, STAFF_COL[id]); }
    for (const p of [sLegs, sShirt, sHead, sCap]) { p.count = m; p.instanceMatrix.needsUpdate = true; if (p.instanceColor) p.instanceColor.needsUpdate = true; }
  }

  // ---------- the day: tuition, rent, meals, and the term calendar ----------
  const fresh = () => ({ tuition: 0, rent: 0, meals: 0, food: 0, store: 0, extras: 0, parking: 0, enrolled: 0, dropped: 0, graduated: 0, upkeep: 0, events: [] });
  let stats = fresh();
  let lastF = 0, dayWas = -1, running = false, graduation = 0, dropAcc = 0;
  function dayStart() {
    // term day: last term's class graduates in the morning, then the new class enrolls
    if (S.day >= A.term0 && termDay() === 0 && S.day !== A.lastTerm) {
      A.lastTerm = S.day;
      if (S.day > A.term0) graduate();
      enroll(1);
    } else enroll(0.3); // late enrollment fills some open places on other days
    // things that happen on a schedule
    if (on('aquatics') && S.day % 5 === 0) stats.events.push(['Swim meet', 4000]);
    if (built('arts') && S.day % 4 === 1) stats.events.push(['Student concert', 3000]);
    if (on('observatory')) stats.events.push(['Stargazing night', 1000 * (perk('astronomy') ? 2 : 1)]);
    if (A.pond.boats) stats.events.push(['Paddle boats', 400]);
  }
  // fill open places, each new student picking a school with free seats
  function enroll(share) {
    if (!crewReady() || !A.staff.admissions) return;
    const target = Math.floor(capacity() * appeal()), open = Math.max(0, target - students());
    let n = Math.ceil(open * share);
    const free = () => schools().map(id => [UNI_B[id].subj, UNI_B[id].seats - A.stu[UNI_B[id].subj]]).filter(([, f]) => f > 0);
    while (n > 0) { const f = free(); if (!f.length) break; const tot = f.reduce((a, [, x]) => a + x, 0); let r = Math.random() * tot; const pickS = f.find(([, x]) => (r -= x) < 0) || f[0]; A.stu[pickS[0]]++; n--; stats.enrolled++; }
  }
  function graduate() {
    const rate = 0.35 + (on('library') ? 0.1 : 0) + (built('study') ? 0.05 : 0);
    const newly = [];
    for (const k of Object.keys(A.stu)) {
      const g = Math.round(A.stu[k] * rate); if (!g) continue;
      const before = perk(k);
      A.stu[k] -= g; A.grads[k] += g; stats.graduated += g;
      if (!before && perk(k)) { A.perks[k] = S.day; newly.push(k); }
    }
    graduation = 1;
    if (stats.graduated) toast(`Graduation on the Lawn: ${stats.graduated} students graduated`);
    if (newly.includes('business')) game.permitDiscount?.();
    for (const k of newly) { toast(`${SUBJECTS[k].name} milestone reached: ${SUBJECTS[k].perk}`); game.flash?.(`University milestone: ${SUBJECTS[k].perk}`); }
  }
  // money comes in through the day, in step with the clock
  function accrue(df) {
    if (df <= 0) return;
    const n = students();
    const tu = n * tuition() * df;
    const fb = (A.floors.fresh || 0) * UNI_B.fresh.beds, ub = (A.floors.upper || 0) * UNI_B.upper.beds; // freshman beds fill first
    const rent = (Math.min(n, fb) * UNI_B.fresh.rent + Math.min(Math.max(0, n - fb), ub) * UNI_B.upper.rent) * df;
    const fed = on('commons') ? Math.min(n, A.staff.dining * 160) : 0;
    const meals = fed * MEALS * MEAL * df, food = fed * MEALS * MEAL_COST * (has(game, A.deals, U_DEALS[0]) ? 0.85 : 1) * df;
    const gameDay = ['cfootball', 'cbasket'].some(id => game.college?.(id)?.gameToday?.());
    const store = on('store') ? n * 3 * (gameDay ? 1.6 : 1) * df : 0;
    let ex = 0; for (const [, v] of stats.events) ex += v * df;
    const upkeep = B_IDS.filter(id => built(id) && !UNI_B[id].start).length * 50 * df;
    const got = tu + rent + meals + store + ex - food - upkeep;
    S.cash += got;
    stats.tuition += tu; stats.rent += rent; stats.meals += meals; stats.food += food; stats.store += store; stats.extras += ex; stats.upkeep += upkeep;
    // students who aren't happy drift away through the day
    dropAcc += n * 0.03 * (1 - happiness()) * (on('health') ? 0.5 : 1) * df;
    while (dropAcc >= 1) { dropAcc--; const k = Object.keys(A.stu).filter(x => A.stu[x] > 0); if (!k.length) break; A.stu[k[(Math.random() * k.length) | 0]]--; stats.dropped++; }
    // groundskeepers keep the litter down; students drop it
    A.litter = Math.max(0, Math.min(100, (A.litter || 0) + df * (n * 0.25 - 60 * A.staff.grounds)));
  }
  // the college venues ask how many fans parked here
  function parkFans(n) {
    if (!on('parking') || n <= 0) return 0;
    const cars = Math.round(n * 0.12), fee = cars * 10;
    S.cash += fee; return fee; // counted in the stadium's own books
  }

  // ---------- buying and hiring ----------
  function buy(id) {
    const b = UNI_B[id]; if (!b || built(id) || b.dorm || !crewReady() || S.cash < b.cost) return '';
    S.cash -= b.cost; A.b[id] = 1;
    repaint(); game.refresh(); game.save(); renderPanel();
    return `${b.name} built${b.needs && !A.staff[b.needs] ? `: hire a ${UNI_STAFF.find(s => s.id === b.needs).name.toLowerCase()} to open it` : ''}`;
  }
  const floorCost = id => UNI_B[id].floorCost[A.floors[id] || 0];
  function buildFloor(id) {
    const b = UNI_B[id], c = floorCost(id);
    if (!b?.dorm || c == null || !crewReady() || S.cash < c) return '';
    S.cash -= c; A.floors[id] = (A.floors[id] || 0) + 1;
    repaint(); game.refresh(); game.save(); renderPanel();
    return `${b.name}: floor ${A.floors[id]} built (${A.floors[id] * b.beds} beds)`;
  }
  function buyPond(id) {
    const p = POND[id]; if (!p || A.pond[id] || S.cash < p[0] || !crewReady()) return '';
    S.cash -= p[0]; A.pond[id] = 1; repaint(); game.refresh(); game.save(); renderPanel();
    return `${p[1]} added to the pond`;
  }
  // professors stop at enough to teach every classroom seat, RAs at one per dorm: that counts as fully staffed
  function staffCapped(s) {
    if (s.id === 'prof') return Object.keys(UNI_B).every(id => !UNI_B[id].seats || built(id)) && A.staff.prof >= Math.ceil(seats() / PER_PROF);
    if (s.id === 'ra') return A.floors.fresh > 0 && A.floors.upper > 0 && A.staff.ra >= 2;
    return false;
  }
  function lockReason(s) {
    if (!crewReady() && !CREW.includes(s.id)) return 'Hire the opening crew first';
    if (s.b && !built(s.b)) return `Needs the ${UNI_B[s.b].name}`;
    if (s.id === 'ra' && A.staff.ra >= ['fresh', 'upper'].filter(id => A.floors[id] > 0).length) return 'One per dorm';
    if (s.id === 'prof' && A.staff.prof >= Math.max(1, Math.ceil(seats() / PER_PROF))) return staffCapped(s) ? 'Every classroom seat is taught' : 'More schools first';
    return '';
  }
  function hire(id) {
    const s = UNI_STAFF.find(x => x.id === id), p = s?.cost[A.staff[id]];
    if (p == null || S.cash < p || lockReason(s)) return '';
    S.cash -= p; A.staff[id]++;
    if (crewReady() && !students()) enroll(1); // the first class enrolls as soon as the doors open
    else if (id === 'prof' && crewReady()) enroll(0.5); // a new professor opens places straight away
    game.refresh(); game.save(); renderPanel();
    return `${s.name} hired for the University`;
  }
  function openSport(id) {
    if (sportOpen(id) || !crewReady() || S.cash < SPORT_COST) return '';
    S.cash -= SPORT_COST;
    game.openSub?.(id);
    repaint(); game.refresh(); game.save(); renderPanel();
    return `The ${SPORT[id].name} is open! Go in to hire its crew.`;
  }

  // ---------- input ----------
  const $ = id => document.getElementById(id);
  let sel = null;
  function click(hit) {
    const a = hit?.userData.act; if (!a) return;
    if (a.id === 'football' || a.id === 'basketball') {
      const k = a.id === 'football' ? 'cfootball' : 'cbasket';
      if (sportOpen(k)) { game.goVenue?.(k); return; }
    }
    sel = a.id; pick.geometry = boxGeo[a.id]; pick.visible = true;
    renderSel(); openTab('Building');
  }
  function hover(hit) { const a = hit?.userData.act; glow.visible = !!a; if (a) glow.geometry = boxGeo[a.id]; }
  const toastEl = $('utoast'); let toastT = 0;
  function toast(msg) { if (!toastEl || !active) return; toastEl.textContent = msg; toastEl.hidden = false; toastT = 3; }
  function openTab(name) { const nav = $('up')?.querySelector('nav.ptabs'); [...(nav?.children || [])].find(b => b.textContent === name)?.click(); }

  // ---------- panel ----------
  const btn = (attr, p, txt = money(p)) => `<button class="hire" ${attr} ${S.cash < p ? 'disabled' : ''}>${txt}</button>`;
  const bar = (v, col = '#22c55e') => `<span class="zbar"><i style="width:${Math.round(Math.min(1, v) * 100)}%;background:${col}"></i></span>`;
  function bRow(id) {
    const b = UNI_B[id];
    if (b.dorm) {
      const f = A.floors[id] || 0, c = floorCost(id);
      return `<div class="srow" data-usel="${id}"><div class="grow"><b>${b.name}</b> <span class="cnt">${f} of ${b.dorm} floors</span><div class="sub">${b.sub} &middot; ${f * b.beds} beds now</div></div>
        ${c == null ? '<span class="hired">All floors</span>' : !crewReady() ? '<span class="lockd">Crew first</span>' : btn(`data-ufloor="${id}"`, c, `${f ? 'Floor' : 'Build'} &middot; ${money(c)}`)}</div>`;
    }
    const st = built(id) ? (b.needs && !A.staff[b.needs] ? `<span class="lockd">Hire a ${UNI_STAFF.find(s => s.id === b.needs).name.toLowerCase()}</span>` : '<span class="hired">Open</span>') : !crewReady() ? '<span class="lockd">Crew first</span>' : btn(`data-ubuy="${id}"`, b.cost);
    return `<div class="srow" data-usel="${id}"><div class="grow"><b>${b.name}</b>${b.seats ? ` <span class="cnt">${b.seats} seats</span>` : ''}<div class="sub">${b.sub}</div></div>${st}</div>`;
  }
  function renderSel() {
    if (!$('usel')) return;
    if (!sel) { $('usel').innerHTML = '<div class="rsub">Click a building on the campus map.</div>'; return; }
    if (sel === 'football' || sel === 'basketball') {
      const k = sel === 'football' ? 'cfootball' : 'cbasket', s = SPORT[k];
      $('usel').innerHTML = `<div class="rrow"><b class="grow">★ ${s.name}</b></div><div class="rsub">A venue of its own, with its own team, staff, money and rating. Home games every ${k === 'cfootball' ? 3 : 2} days; students fill the student section.</div>`
        + (sportOpen(k) ? `<button class="hire" data-ugo="${k}" style="width:100%;margin-top:6px">Go to the ${s.short.toLowerCase()} ${k === 'cfootball' ? 'stadium' : 'arena'}</button>`
          : `<div class="srow"><div class="grow"><b>Open it</b><div class="sub">${money(SPORT_COST)}</div></div>${crewReady() ? btn(`data-usport="${k}"`, SPORT_COST, `Open &middot; ${money(SPORT_COST)}`) : '<span class="lockd">Crew first</span>'}</div>`);
    } else if (sel === 'pond') {
      $('usel').innerHTML = `<div class="rrow"><b class="grow">The giant pond</b></div><div class="rsub">Students sit on its banks between classes. Each upgrade makes them happier.</div>`
        + Object.entries(POND).map(([id, p]) => `<div class="srow"><div class="grow"><b>${p[1]}</b>${p[2] ? `<div class="sub">${p[2]}</div>` : ''}</div>${A.pond[id] ? '<span class="hired">Done</span>' : btn(`data-upond="${id}"`, p[0])}</div>`).join('');
    } else if (sel === 'transit') {
      $('usel').innerHTML = `<div class="rrow"><b class="grow">City Transit stop</b></div><div class="rsub">${game.transit?.()?.hasStation?.('university') ? 'Open: riders come to campus, and more students apply.' : game.isUnlocked?.('tram') ? 'Build the University station from City Transit\'s Stations list.' : 'Comes with City Transit.'}</div>`;
    } else {
      const b = UNI_B[sel];
      const subj = b.subj ? `<div class="rsub">${A.stu[b.subj]} of ${b.seats} seats taken &middot; ${A.grads[b.subj]} graduates so far</div>` : '';
      $('usel').innerHTML = `<div class="rrow"><b class="grow">${b.name}</b><span class="cnt">${b.area}</span></div>${subj}` + bRow(sel);
    }
    wire($('usel'));
  }
  function wire(el) {
    el.querySelectorAll('[data-ubuy]').forEach(x => x.onclick = e => { e.stopPropagation(); const m = buy(x.dataset.ubuy); if (m) toast(m); renderSel(); });
    el.querySelectorAll('[data-ufloor]').forEach(x => x.onclick = e => { e.stopPropagation(); const m = buildFloor(x.dataset.ufloor); if (m) toast(m); renderSel(); });
    el.querySelectorAll('[data-upond]').forEach(x => x.onclick = () => { const m = buyPond(x.dataset.upond); if (m) toast(m); renderSel(); });
    el.querySelectorAll('[data-usport]').forEach(x => x.onclick = () => { const m = openSport(x.dataset.usport); if (m) toast(m); renderSel(); });
    el.querySelectorAll('[data-udeal]').forEach(x => x.onclick = () => { const m = buyDeal(game, S, A.deals, U_DEALS, x.dataset.udeal); if (m) { toast(m); renderPanel(); } });
    el.querySelectorAll('[data-ugo]').forEach(x => x.onclick = () => game.goVenue?.(x.dataset.ugo));
    el.querySelectorAll('[data-uhire]').forEach(x => x.onclick = () => { const m = hire(x.dataset.uhire); if (m) toast(m); });
    el.querySelectorAll('[data-usel]').forEach(x => x.onclick = () => { sel = x.dataset.usel; if (boxGeo[sel]) { pick.geometry = boxGeo[sel]; pick.visible = true; } renderSel(); openTab('Building'); });
  }
  function renderPanel() {
    if (!$('ubld')) return;
    const areas = [...new Set(B_IDS.map(id => UNI_B[id].area))];
    $('ubld').innerHTML = areas.map(ar => `<div class="rsub" style="margin-top:6px"><b>${ar}</b></div>` + B_IDS.filter(id => UNI_B[id].area === ar).map(bRow).join('')).join('')
      + `<div class="rsub" style="margin-top:6px"><b>The giant pond</b></div>` + Object.entries(POND).map(([id, p]) => `<div class="srow"><div class="grow"><b>${p[1]}</b><div class="sub">${p[2] || 'Happier students'}</div></div>${A.pond[id] ? '<span class="hired">Done</span>' : btn(`data-upond="${id}"`, p[0])}</div>`).join('')
      + `<div class="rsub" style="margin-top:6px"><b>Partner deals</b></div>` + dealRows(game, A.deals, U_DEALS, S.cash, 'data-udeal');
    const cap = capacity(), lim = cap === beds() ? 'beds' : cap === seats() ? 'classroom seats' : 'professors';
    $('ustu').innerHTML = `<div class="rrow"><span class="grow">Students</span><b>${students()} / ${cap}</b></div>
      <div class="rsub">Beds ${beds()} &middot; classroom seats ${seats()} &middot; professors teach ${A.staff.prof * PER_PROF}. The limit now: <b>${lim}</b>.</div>
      <div class="rsub">Happiness ${bar(happiness())} &middot; ${Math.round(appeal() * 100)}% of open places fill each term</div>
      <div class="rsub">Tuition ${money(tuition())} a student a day (+$2 for every school) &middot; ${daysToTerm() ? `next term in ${daysToTerm()} day${daysToTerm() === 1 ? '' : 's'}` : 'term starts today'}</div>`
      + Object.entries(SUBJECTS).map(([k, s]) => { const id = B_IDS.find(x => UNI_B[x].subj === k); return `<div class="srow"><div class="grow"><b>${s.name}</b><div class="sub">${built(id) ? `${A.stu[k]} of ${UNI_B[id].seats} seats` : `Needs the ${UNI_B[id].name}`}</div></div></div>`; }).join('');
    $('ugrads').innerHTML = `<div class="rsub">Each term about ${Math.round((0.35 + (on('library') ? 0.1 : 0) + (built('study') ? 0.05 : 0)) * 100)}% of students graduate. Reach a subject's milestone and its perk is on for good.</div>`
      + Object.entries(SUBJECTS).map(([k, s]) => `<div class="srow"><div class="grow"><b>${s.name}</b> <span class="cnt">${Math.min(A.grads[k], s.need)} / ${s.need}</span><div class="sub">${perk(k) ? '<b style="color:#16a34a">On:</b> ' : ''}${s.perk}</div>${perk(k) ? '' : `<span class="aqprog"><i style="width:${Math.round(100 * A.grads[k] / s.need)}%"></i></span>`}</div></div>`).join('');
    $('ustaff').innerHTML = UNI_STAFF.map(s => {
      const n = A.staff[s.id], max = s.cost.length, p = s.cost[n], lock = lockReason(s);
      return `<div class="srow ${s.kind === 'boss' ? 'boss' : 'job'}"><div class="grow"><b>${s.name}</b>${max > 1 && n ? ` <span class="cnt">&times;${n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day${max > 1 ? ' each' : ''}</div></div>
        ${n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>` : lock ? `<span class="lockd">${lock}</span>` : btn(`data-uhire="${s.id}"`, p)}</div>`;
    }).join('') + (!crewReady() ? `<div class="rsub"><b>Opening crew:</b> ${crewLeft().join(', ')}. No students enroll without them.</div>` : '');
    $('usports').innerHTML = Object.entries(SPORT).map(([k, s]) => {
      const c = game.college?.(k);
      return `<div class="srow"><div class="grow"><b>★ ${s.name}</b><div class="sub">${sportOpen(k) ? (c?.summary?.() || 'Open') : `A venue of its own: home games every ${k === 'cfootball' ? 3 : 2} days, a student section, donor suites once the team wins`}</div></div>
        ${sportOpen(k) ? `<button class="hire" data-ugo="${k}">Go &#10148;</button>` : !crewReady() ? '<span class="lockd">Crew first</span>' : btn(`data-usport="${k}"`, SPORT_COST)}</div>`;
    }).join('') + `<div class="rsub">Winning teams bring the University more applicants. The football stadium also lends the City Stars its training ground: +5% win chance.</div>`;
    for (const id of ['ubld', 'ustaff', 'usports']) wire($(id));
    lastCash = S.cash;
  }
  let lastCash = null, uiT = 0, panelT = 0;
  function updatePanel() {
    if (!$('usum')) return;
    $('uday').textContent = `Day ${S.day}`;
    $('ustars').innerHTML = `${'&#9733;'.repeat(Math.round(A.stars))}${'&#9734;'.repeat(5 - Math.round(A.stars))} Rating ${A.stars.toFixed(1)} &middot; happy students and full classes raise it`;
    const today = stats.tuition + stats.rent + stats.meals + stats.store + stats.extras + stats.parking;
    $('usum').innerHTML = !crewReady() ? `<b style="color:var(--coral)">Hire your opening crew: ${crewLeft().join(', ')}</b>`
      : `${students()} students &middot; ${money(today)} today &middot; ${daysToTerm() ? `term ends in ${daysToTerm()} day${daysToTerm() === 1 ? '' : 's'}` : 'graduation and enrollment today'}`;
    panelT -= 0.3;
    if (S.cash !== lastCash || panelT <= 0) { panelT = 2; renderPanel(); if (sel) renderSel(); }
  }

  // ---------- update ----------
  let active = false;
  function update(dt) {
    clockT += dt;
    const run = game.dayRunning?.() ?? true, f = frac();
    if (S.day !== dayWas) { dayWas = S.day; lastF = 0; stats.events = []; started = false; }
    if (run && !started) { started = true; dayStart(); lastF = f; }
    if (run) { accrue(f - lastF); lastF = f; }
    running = run && !game.closing?.();
    if (graduation > 0) graduation -= dt / 60;
    if (!active) return;
    drawPeople(dt);
    if (toastT > 0) { toastT -= 1 / 60; if (toastT <= 0) toastEl.hidden = true; }
    uiT -= 1 / 60; if (uiT <= 0) { uiT = 0.3; updatePanel(); }
  }
  let started = false;
  repaint();
  const MAP_C = new THREE.Vector3(0, 0, 0);
  const world = v => { mapG.updateMatrixWorld(true); return mapG.localToWorld(v.clone()); };
  function enter() { active = true; repaint(); renderPanel(); renderSel(); updatePanel(); }
  function leaveV() { active = false; glow.visible = false; game.save(); }
  function nightly() {
    const s = { ...stats }, starsWas = A.stars;
    const n = students(), fill = n / Math.max(1, capacity());
    if (crewReady()) {
      const target = 1.6 + 2.6 * happiness() + 0.5 * Math.min(1, fill) + (built('rotunda') ? 0.3 : 0) + (A.staff.dean ? 0.2 : 0) - (s.dropped > 5 ? 0.3 : 0);
      A.stars = Math.max(1, Math.min(5, A.stars + (target - A.stars) * 0.4));
    }
    A.litter = Math.max(0, (A.litter || 0) - 40 * A.staff.grounds);
    // the Rotunda draws big alumni gifts: a 15% chance each day of $60k-$100k
    let gift = 0;
    if (crewReady() && built('rotunda') && Math.random() < 0.15) {
      gift = Math.round((60000 + Math.random() * 40000) / 1000) * 1000;
      S.cash += gift; game.flash?.(`An alumnus gave the University ${money(gift)} at the Rotunda`);
    }
    stats = fresh();
    const rev = s.tuition + s.rent + s.meals + s.store + s.extras + s.parking + gift;
    return { rev, cost: s.food + s.upkeep, stars: A.stars, starsWas,
      flag: !crewReady() ? 'Hire the opening crew' : happiness() < 0.5 ? 'Students are unhappy: dining staff, the Rec center or pond upgrades' : capacity() === A.staff.prof * PER_PROF && capacity() < Math.min(beds(), seats()) ? 'Hire more professors' : '',
      lines: [
        `${n} students &middot; tuition ${money(s.tuition)}, dorm rent ${money(s.rent)}`,
        (s.meals || s.store) && `Commons meals ${money(s.meals)}${s.store ? ` &middot; campus store ${money(s.store)}` : ''}`,
        s.events.length && s.events.map(([nm, v]) => `${nm} ${money(v)}`).join(' &middot; '),
        s.parking && `Game-day parking ${money(s.parking)}`,
        gift && `<b>Alumni gift at the Rotunda ${money(gift)}</b>`,
        (s.enrolled || s.graduated) && `${s.enrolled ? `${s.enrolled} enrolled` : ''}${s.enrolled && s.graduated ? ' &middot; ' : ''}${s.graduated ? `${s.graduated} graduated` : ''}`,
        s.dropped && `<span class="neg">${s.dropped} dropped out</span>`,
      ] };
  }
  function alert() {
    if (!crewReady()) return { text: `Hire your opening crew: ${crewLeft().join(', ')}`, bad: true };
    if (on('commons') && A.staff.dining * 160 < students()) return { text: A.staff.dining ? 'The Commons can\'t feed every student: hire more dining staff' : 'Nobody is cooking at the Commons: hire dining staff', bad: !A.staff.dining };
    const unstaffed = B_IDS.find(id => built(id) && UNI_B[id].needs && !A.staff[UNI_B[id].needs]);
    if (unstaffed) return { text: `The ${UNI_B[unstaffed].name} is built but closed: hire its staff`, bad: false };
    return null;
  }
  const wages = () => UNI_STAFF.reduce((a, s) => a + s.wage * A.staff[s.id], 0);
  const buys = () => [...B_IDS.map(id => UNI_B[id].dorm ? floorCost(id) == null : !!(UNI_B[id].start || built(id))),
    ...Object.keys(POND).map(id => !!A.pond[id]), ...U_DEALS.map(d => !!A.deals[d.id]), ...Object.keys(SPORT).map(id => !!sportOpen(id)), ...UNI_STAFF.map(s => s.cost[A.staff[s.id] || 0] == null || staffCapped(s))];
  return { buys, title: 'University', peek: () => stats, scene, hits: () => hits, update, click, hover, enter, leave: leaveV, hire, wages, nightly, alert, crewReady,
    busy: () => 0, perk, students, parkFans, repaint,
    _t: { A, buy, buildFloor, buyPond, openSport, capacity, beds, seats, happiness, appeal, stats: () => stats, graduate, enroll },
    zoom: 3, fit: [74, 52], center: world(MAP_C), cam: CAM, limits: { minZoom: 0.4, maxZoom: 7 } };
}
