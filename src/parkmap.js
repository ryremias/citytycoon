// The Theme Park's layout: a hexagon with Main Street Plaza in the middle and six lands round it, one on each side.
// Map units are the design drawing's pixels (docs/themepark-map.html); toWorld turns them into scene units.
// Every attraction has a cell (Voronoi, cut to its own land); the gaps between cells are the walkways.
export const CX = 900, CY = 1000, R = 960, RI = 330;
const RAD = Math.PI / 180;
export const at = (r, a) => [CX + Math.cos(a * RAD) * r, CY + Math.sin(a * RAD) * r];
const hex = r => [90, 150, 210, 270, 330, 30].map(a => at(r, a));
export const OUT = hex(R), IN = hex(RI);
export const toWorld = (x, y) => [(x - CX) / 20, (y - CY) / 20];

export const LANDS = {
  plaza:   { name: 'Main Street Plaza', short: 'Main Street', n: 1, col: ['#f6e3c3', '#f1dab4', '#f9ead0', '#eed3a8'], ban: '#be123c', permit: 0 },
  fairy:   { name: 'Fairytale Kingdom', short: 'Fairytale', n: 2, dir: 120, col: ['#f9a8d4', '#f6b8de', '#f0a0cc', '#e9b5f0'], ban: '#a21caf', permit: 0 },
  dino:    { name: 'Dino Valley', short: 'Dino Valley', n: 3, dir: 180, col: ['#9bb04a', '#8aa23d', '#a9bd5a', '#7f9636'], ban: '#3f6212', permit: 175000 },
  pirate:  { name: 'Pirate Cove', short: 'Pirate Cove', n: 4, dir: 60, col: ['#2fb3a8', '#22a399', '#40c0b5', '#1b958c'], ban: '#134e4a', permit: 250000 },
  haunted: { name: 'Haunted Hollow', short: 'Haunted Hollow', n: 5, dir: 240, col: ['#5b4a7a', '#4f3f6d', '#685687', '#463862'], ban: '#ea580c', permit: 300000 },
  frost:   { name: 'Frost Peak', short: 'Frost Peak', n: 6, dir: 300, col: ['#cfeafb', '#bde2f8', '#def1fc', '#b0dbf5'], ban: '#0369a1', permit: 350000 },
  galaxy:  { name: 'Galaxy Zone', short: 'Galaxy Zone', n: 7, dir: 0, col: ['#7c5ccf', '#6d4dc2', '#8a6ad8', '#6243b4'], ban: '#3b0764', permit: 450000 },
};
export const LAND_IDS = ['fairy', 'dino', 'pirate', 'haunted', 'frost', 'galaxy'];
export const region = k => { if (k === 'plaza') return IN; const c = LANDS[k].dir; return [at(RI, c - 30), at(R, c - 30), at(R, c + 30), at(RI, c + 30)]; };
// a point in a land: d = degrees off its centre line, t = 0 (plaza side) .. 1 (outer edge)
const AP = Math.cos(30 * RAD);
export const inLand = (k, d, t) => at((RI * AP + t * (R - RI) * AP) / Math.cos(d * RAD), LANDS[k].dir + d);

// kind: what gets built. thrill: 0 kids, 1 family, 2 thrill. cap riders a cycle, cyc seconds a cycle.
// big: the land's headline coaster (needs two of the land's other rides first). star: draws visitors from across the city.
// spend: food and shops (no ride, visitors pay this). show: a timetabled show (needs an entertainer).
const A = (id, land, emo, name, kind, price, o = {}) => ({ id, land, emo, name, kind, price, cap: 20, cyc: 6, thrill: 1, ...o });
const LIST = {
  fairy: [
    A('castle', 'fairy', '🏰', 'Castle Walkthrough', 'castle', 50000, { cap: 30, thrill: 0 }),
    A('teacups', 'fairy', '☕', 'Spinning Teacups', 'spinner', 0, { cap: 24, cyc: 5, thrill: 0 }),
    A('dipper', 'fairy', '🐛', 'Little Dipper', 'kidcoaster', 70000, { cap: 16, cyc: 4, thrill: 0 }),
    A('swans', 'fairy', '🦢', 'Swan Boats', 'boats', 45000, { cap: 20, thrill: 0 }),
    A('toybox', 'fairy', '🧸', "Giant's Toy Box", 'ballpit', 40000, { cap: 30, cyc: 7, thrill: 0, kids: 1 }),
    A('dragon', 'fairy', '🐉', "Dragon's Den", 'coaster', 250000, { cap: 20, cyc: 5, big: 1 }),
    A('beanstalk', 'fairy', '🌱', 'Beanstalk Climb', 'ropes', 55000, { cap: 20, cyc: 7, thrill: 0, kids: 1 }),
  ],
  dino: [
    A('fossil', 'dino', '🦴', 'Fossil Dig', 'dig', 40000, { cap: 24, cyc: 7, thrill: 0, kids: 1 }),
    A('ptero', 'dino', '🪁', 'Pterosaur Swings', 'swing', 70000, { cap: 24, cyc: 5 }),
    A('safari', 'dino', '🚙', 'Dino Safari', 'safari', 85000, { cap: 24, cyc: 7 }),
    A('amphi', 'dino', '🎭', 'Dino Amphitheater', 'show', 140000, { cap: 120, cyc: 14, show: 1 }),
    A('brachio', 'dino', '🦕', 'Brachio Tower', 'tower', 90000, { cap: 16, cyc: 4, thrill: 2 }),
    A('raptor', 'dino', '🦖', 'Raptor Run', 'coaster', 380000, { cap: 24, cyc: 5, thrill: 2, big: 1 }),
    A('volcano', 'dino', '🌋', 'Volcano Blast', 'flume', 300000, { cap: 20, cyc: 5, thrill: 2 }),
  ],
  pirate: [
    A('splashpad', 'pirate', '🐳', 'Splash Pad', 'splash', 45000, { cap: 30, cyc: 7, thrill: 0, kids: 1 }),
    A('galleon', 'pirate', '🏴‍☠️', 'Swinging Galleon', 'galleon', 80000, { cap: 30, cyc: 5 }),
    A('lagoon', 'pirate', '🦜', 'Lagoon Stage', 'show', 160000, { cap: 140, cyc: 14, show: 1 }),
    A('battle', 'pirate', '💦', 'Splash Battle', 'boats', 75000, { cap: 20, cyc: 6 }),
    A('rapids', 'pirate', '🛶', 'Shipwreck Rapids', 'rapids', 120000, { cap: 24, cyc: 6 }),
    A('kraken', 'pirate', '🐙', "Kraken's Revenge", 'coaster', 450000, { cap: 24, cyc: 5, thrill: 2, big: 1 }),
  ],
  haunted: [
    A('pumpkin', 'haunted', '🎃', 'Pumpkin Spinner', 'spinner', 60000, { cap: 24, cyc: 5 }),
    A('horseman', 'haunted', '🏇', 'Headless Horseman', 'pendulum', 110000, { cap: 32, cyc: 5, thrill: 2 }),
    A('ghost', 'haunted', '👻', 'Ghost Town', 'town', 70000, { cap: 30, cyc: 6 }),
    A('manor', 'haunted', '🏚️', 'Haunted Manor', 'manor', 150000, { cap: 28, cyc: 6 }),
    A('bats', 'haunted', '🦇', 'Bat Flyers', 'coaster', 220000, { cap: 20, cyc: 5 }),
    A('grave', 'haunted', '🪦', 'Grave Digger', 'coaster', 520000, { cap: 28, cyc: 5, thrill: 2, big: 1, star: 1, wood: 1 }),
  ],
  frost: [
    A('cocoa', 'frost', '🍫', 'Cocoa Lodge', 'lodge', 60000, { spend: 8 }),
    A('plunge', 'frost', '🏔️', 'Frostbite Plunge', 'chute', 160000, { cap: 20, cyc: 5, thrill: 2 }),
    A('bobsled', 'frost', '🛷', 'Bobsled Run', 'bobsled', 140000, { cap: 16, cyc: 4, thrill: 2 }),
    A('icepalace', 'frost', '⛸️', 'Ice Palace', 'show', 150000, { cap: 120, cyc: 14, show: 1, indoor: 1 }),
    A('globe', 'frost', '🔮', 'Snow Globe Swings', 'swing', 85000, { cap: 24, cyc: 5 }),
    A('avalanche', 'frost', '🎢', 'Avalanche', 'coaster', 500000, { cap: 28, cyc: 5, thrill: 2, big: 1, star: 1 }),
    A('alpine', 'frost', '⛷️', 'Alpine Slide', 'slide', 75000, { cap: 16, cyc: 4 }),
  ],
  galaxy: [
    A('moon', 'galaxy', '🌕', 'Moon Bounce', 'bounce', 45000, { cap: 24, cyc: 6, thrill: 0, kids: 1 }),
    A('asteroid', 'galaxy', '☄️', 'Asteroid Spin', 'spinner', 80000, { cap: 24, cyc: 5 }),
    A('starfighter', 'galaxy', '🛸', 'Starfighter Sim', 'sim', 120000, { cap: 24, cyc: 5 }),
    A('orbit', 'galaxy', '🪐', 'Orbit Drop', 'tower', 130000, { cap: 20, cyc: 4, thrill: 2 }),
    A('lasertag', 'galaxy', '⚡', 'Laser Tag Arena', 'arena', 110000, { cap: 30, cyc: 7 }),
    A('rocket', 'galaxy', '🚀', 'Rocket Launch', 'coaster', 600000, { cap: 28, cyc: 4, thrill: 2, big: 1, star: 1 }),
    A('blackhole', 'galaxy', '🌌', 'Black Hole', 'dome', 280000, { cap: 20, cyc: 5, thrill: 2 }),
  ],
};
const SPOT7 = [[-13, .2], [13, .2], [-21, .53], [0, .5], [21, .53], [-14, .84], [14, .84]];
const SPOT6 = [[-13, .2], [13, .2], [-15, .52], [15, .52], [-14, .84], [14, .84]];
export const RIDES = [];
for (const k of LAND_IDS) { const sp = LIST[k].length === 7 ? SPOT7 : SPOT6; LIST[k].forEach((r, i) => { const [x, y] = inLand(k, sp[i][0], sp[i][1]); RIDES.push({ ...r, x, y }); }); }
// Main Street: the Sky Wheel in the middle, a ring round it, the gate at the bottom where the grand avenue comes in
for (const [r, a, o] of [
  [0, 0, A('wheel', 'plaza', '🎡', 'Sky Wheel', 'wheel', 120000, { cap: 36, cyc: 9, star: 1 })],
  [205, 270, A('carousel', 'plaza', '🎠', 'Grand Carousel', 'carousel', 60000, { cap: 24, cyc: 5, thrill: 0 })],
  [205, 210, A('festhaus', 'plaza', '🥨', 'Festhaus', 'festhaus', 200000, { spend: 24 })],
  [205, 330, A('laugh', 'plaza', '😂', 'Laugh Factory', 'laugh', 150000, { cap: 80, cyc: 12, show: 1, indoor: 1 })],
  [215, 15, A('bumper', 'plaza', '🚗', 'Bumper Cars', 'bumper', 70000, { cap: 16, cyc: 5 })],
  [215, 165, A('food', 'plaza', '🍔', 'Food stands', 'stall', 50000, { spend: 12 })],
  [200, 125, A('arcade', 'plaza', '🕹️', 'Games arcade', 'arcade', 40000, { spend: 6 })],
  [200, 55, A('souvenir', 'plaza', '🛍️', 'Souvenir shop', 'shop', 60000, { spend: 15 })],
  [250, 90, A('gate', 'plaza', '🎟️', 'Gate & guest services', 'gate', 0)],
]) { const [x, y] = at(r, a); RIDES.push({ ...o, x, y }); }
export const rideById = Object.fromEntries(RIDES.map(r => [r.id, r]));
export const isRide = r => !r.spend && r.kind !== 'gate';

// ---------- Voronoi cells, each cut to its own land ----------
function clipHalf(poly, a, b) { // keep points closer to a than to b
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1];
  const side = p => (p[0] - mx) * nx + (p[1] - my) * ny; const out = [];
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp <= 0) out.push(p); if ((sp < 0) !== (sq < 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  return out;
}
export function clipConvex(poly, reg) {
  const c = reg.reduce((s, p) => [s[0] + p[0] / reg.length, s[1] + p[1] / reg.length], [0, 0]);
  for (let i = 0; i < reg.length && poly.length; i++) { const a = reg[i], b = reg[(i + 1) % reg.length], nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const sg = Math.sign((c[0] - a[0]) * nx + (c[1] - a[1]) * ny), side = p => ((p[0] - a[0]) * nx + (p[1] - a[1]) * ny) * sg; const out = [];
    for (let j = 0; j < poly.length; j++) { const p = poly[j], q = poly[(j + 1) % poly.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p); if ((sp < 0) !== (sq < 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
    poly = out; }
  return poly;
}
const BOX = [[-200, -200], [2000, -200], [2000, 2300], [-200, 2300]];
export const cells = RIDES.map((e, i) => { let poly = BOX; for (let j = 0; j < RIDES.length; j++) if (j !== i && RIDES[j].land === e.land) poly = clipHalf(poly, [e.x, e.y], [RIDES[j].x, RIDES[j].y]); return clipConvex(poly, region(e.land)); });
export const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
export const shrink = (poly, c, k) => poly.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
// pull a convex polygon in by d map pixels on every side
export function inset(poly, d) {
  const n = poly.length, lines = [];
  let area = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * s, ny = dx / l * s; lines.push([[a[0] + nx * d, a[1] + ny * d], [dx, dy]]); }
  const out = [];
  for (let i = 0; i < n; i++) { const [p, r] = lines[(i - 1 + n) % n], [q, t] = lines[i], den = r[0] * t[1] - r[1] * t[0];
    if (Math.abs(den) < 1e-6) { out.push(q); continue; }
    const u = ((q[0] - p[0]) * t[1] - (q[1] - p[1]) * t[0]) / den; out.push([p[0] + r[0] * u, p[1] + r[1] * u]); }
  return out.filter(p => Number.isFinite(p[0]));
}

// ---------- the walkway graph: cell corners are junctions, cell edges are paths; borders between lands join up ----------
export const graph = (() => {
  const nodes = [], key = new Map(), adj = [];
  const id = p => { const k = `${Math.round(p[0])},${Math.round(p[1])}`; if (!key.has(k)) { key.set(k, nodes.length); nodes.push([p[0], p[1]]); adj.push(new Set()); } return key.get(k); };
  const link = (a, b) => { if (a !== b) { adj[a].add(b); adj[b].add(a); } };
  const inside = p => inPoly(p, shrink(OUT, [CX, CY], 0.975));
  for (const c of cells) for (let i = 0; i < c.length; i++) {
    const a = c[i], b = c[(i + 1) % c.length];
    if (!inside(a) || !inside(b) || Math.hypot(a[0] - b[0], a[1] - b[1]) < 1) continue;
    link(id(a), id(b));
  }
  // borders: the plaza's edge and the lines between lands; chain every junction that lies on one
  const segs = [];
  for (let i = 0; i < 6; i++) segs.push([IN[i], IN[(i + 1) % 6]]);
  for (let i = 0; i < 6; i++) segs.push([IN[i], OUT[i]]);
  for (const [a, b] of segs) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), on = [];
    nodes.forEach((p, i) => { const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L); const off = Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L; if (off < 2 && t > -0.01 && t < 1.01 && inside(p)) on.push([t, i]); });
    on.sort((p, q) => p[0] - q[0]);
    for (let j = 1; j < on.length; j++) link(on[j - 1][1], on[j][1]);
  }
  const near = (p, n) => nodes.map((q, i) => [i, Math.hypot(q[0] - p[0], q[1] - p[1])]).filter(([i]) => adj[i].size).sort((a, b) => a[1] - b[1]).slice(0, n).map(([i]) => i);
  // the gate just inside the bottom corner, the street outside it
  const gp = [CX, CY + R - 50];
  const gate = nodes.length; nodes.push(gp); adj.push(new Set());
  for (const j of near(gp, 2)) link(gate, j);
  const street = nodes.length; nodes.push([CX, CY + R + 40]); adj.push(new Set()); link(gate, street);
  const seen = new Set([gate]), q = [gate];
  while (q.length) for (const j of adj[q.shift()]) if (!seen.has(j)) { seen.add(j); q.push(j); }
  // where the line for each attraction starts: its reachable corner nearest the ride
  const view = RIDES.map((e, i) => {
    let best = -1, bd = 1e9;
    for (const p of cells[i]) { const k = key.get(`${Math.round(p[0])},${Math.round(p[1])}`); if (k == null || !seen.has(k)) continue;
      const d = Math.hypot(p[0] - e.x, p[1] - e.y); if (d < bd) { bd = d; best = k; } }
    if (best < 0) best = [...seen].sort((a, b) => Math.hypot(nodes[a][0] - e.x, nodes[a][1] - e.y) - Math.hypot(nodes[b][0] - e.x, nodes[b][1] - e.y))[0];
    return best;
  });
  const wn = nodes.map(p => toWorld(p[0], p[1]));
  const len = (a, b) => Math.hypot(wn[a][0] - wn[b][0], wn[a][1] - wn[b][1]);
  const cache = new Map();
  function route(a, b) {
    const k = a * 8192 + b; if (cache.has(k)) return cache.get(k);
    const N = nodes.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    dist[a] = 0;
    for (;;) {
      let u = -1, du = Infinity;
      for (let i = 0; i < N; i++) if (!done[i] && dist[i] < du) { du = dist[i]; u = i; }
      if (u < 0 || u === b) break;
      done[u] = 1;
      for (const v of adj[u]) { const d = du + len(u, v); if (d < dist[v]) { dist[v] = d; prev[v] = u; } }
    }
    const path = []; for (let u = b; u >= 0; u = prev[u]) { path.unshift(u); if (u === a) break; }
    const out = path[0] === a ? path : [a, b];
    cache.set(k, out);
    return out;
  }
  return { nodes, wn, adj, gate, street, view, route, reach: seen, edges: () => { const out = []; adj.forEach((s, i) => s.forEach(j => { if (j > i) out.push([i, j]); })); return out; } };
})();
