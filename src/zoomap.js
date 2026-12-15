// The Zoo's illustrated map (docs/zoo-map.html, made into the game's own ground): the six habitats and the
// Entrance Plaza are a Voronoi map of exhibits, the gaps between the cells are the paths. This file holds the
// exhibit list, the shapes, the path graph visitors walk on, and paints the map (as SVG, filters and all) into a
// canvas for the ground texture. Map pixels: 1600 x 1100; world units are pixels / 20, centered on (800, 520).

export const SEC = {
  savanna:  { name: 'AFRICAN SAVANNA', short: 'Savanna', n: 1, col: ['#f2a93b', '#eda032', '#f5b64e', '#e8962a'], ban: '#b45309', at: [360, 170], permit: 0, habitat: ['Shade trees', 'Acacia shade and a dust wallow'] },
  rain:     { name: 'RAINFOREST', short: 'Rainforest', n: 2, col: ['#2f9e4f', '#278a45', '#38ad59', '#23803f'], ban: '#14532d', at: [730, 95], permit: 300000, habitat: ['Misting system', 'Warm mist through the canopy'] },
  polar:    { name: 'POLAR', short: 'Polar', n: 3, col: ['#bfe6fb', '#a8dcf7', '#d3eefc', '#9fd4f3'], ban: '#0369a1', at: [1150, 110], permit: 200000, habitat: ['Chilled pool', 'Ice-cold water and snow machines'] },
  mountain: { name: 'MOUNTAIN FOREST', short: 'Mountain Forest', n: 4, col: ['#6f9f73', '#5f9065', '#7cab7f', '#58885d'], ban: '#365314', at: [1270, 450], permit: 250000, habitat: ['Rock den', 'A cool cave den to sleep in'] },
  outback:  { name: 'OUTBACK', short: 'Outback', n: 5, col: ['#d4683a', '#c65b2e', '#de7648', '#bf5427'], ban: '#7c2d12', at: [1390, 900], permit: 150000, habitat: ['Shade shelter', 'A shelter from the midday sun'] },
  desert:   { name: 'DESERT', short: 'Desert', n: 6, col: ['#f1d394', '#ecc982', '#f5dca6', '#e6c077'], ban: '#a16207', at: [140, 612], permit: 100000, habitat: ['Heat lamps', 'Warm basking rocks for cool nights'] },
  plaza:    { name: 'ENTRANCE PLAZA', short: 'Entrance Plaza', n: 7, col: ['#ead8bd', '#e4cfb0', '#efdfc7', '#e0c9a6'], ban: '#78350f', at: [800, 402], permit: 0 },
};
export const SEC_IDS = ['savanna', 'rain', 'polar', 'mountain', 'outback', 'desert'];

// id, section, x, y, animal, name, price, feed, extra: { star, two: [second animal, name], kind: 'pond' | 'pool' | 'house' }
const E = (id, sec, x, y, emo, name, price, feed, o = {}) => ({ id, sec, x, y, emo, name, price, feed, ...o });
export const EX = [
  E('lions', 'savanna', 210, 300, '🦁', 'Lions', 50000, 'meat', { star: 1 }),
  E('giraffes', 'savanna', 380, 270, '🦒', 'Giraffes & gazelles', 30000, 'plants', { two: ['🦌', 'Gazelles'] }),
  E('zebras', 'savanna', 545, 330, '🦓', 'Zebras', 25000, 'plants'),
  E('rhinos', 'savanna', 175, 470, '🦏', 'Rhinos', 35000, 'plants'),
  E('elephants', 'savanna', 365, 440, '🐘', 'Elephants', 60000, 'plants', { star: 1 }),
  E('hippos', 'savanna', 520, 500, '🦛', 'Hippos & crocs', 40000, 'plants', { kind: 'pond', two: ['🐊', 'Crocodiles'] }),
  E('flamingos', 'savanna', 300, 590, '🦩', 'Flamingos', 20000, 'fish', { kind: 'pond' }),
  E('cheetahs', 'savanna', 470, 205, '🐆', 'Cheetahs & hyenas', 40000, 'meat', { two: ['🐕', 'Hyenas'] }),
  E('gorillas', 'rain', 640, 210, '🦍', 'Gorillas', 55000, 'plants', { star: 1 }),
  E('tigers', 'rain', 800, 180, '🐅', 'Tigers', 55000, 'meat', { star: 1 }),
  E('orangutans', 'rain', 700, 345, '🦧', 'Orangutans', 40000, 'plants'),
  E('sloths', 'rain', 880, 330, '🦥', 'Sloths', 25000, 'plants'),
  E('toucans', 'rain', 955, 205, '🦜', 'Toucans & parrots', 20000, 'plants', { two: ['🐦', 'Parrots'] }),
  E('snakes', 'rain', 765, 265, '🐍', 'Anacondas & king cobras', 35000, 'meat', { two: ['🐍', 'King cobras'] }),
  E('jaguars', 'rain', 1000, 330, '🐆', 'Jaguars & black panthers', 45000, 'meat', { two: ['🐈‍⬛', 'Black panthers'] }),
  E('polarbears', 'polar', 1090, 230, '🐻‍❄️', 'Polar bears', 60000, 'fish', { star: 1, kind: 'pool' }),
  E('arcticfoxes', 'polar', 1255, 205, '🦊', 'Arctic foxes', 25000, 'meat'),
  E('owls', 'polar', 1390, 280, '🦉', 'Snowy owls', 20000, 'meat'),
  E('reindeer', 'polar', 1080, 380, '🦌', 'Reindeer', 25000, 'plants'),
  E('walruses', 'polar', 1245, 370, '🦭', 'Walruses', 40000, 'fish'),
  E('penguins', 'polar', 1170, 305, '🐧', 'Emperor penguins', 35000, 'fish', { kind: 'pool' }),
  E('grizzlies', 'mountain', 1440, 470, '🐻', 'Grizzly bears', 45000, 'fish', { kind: 'pool' }),
  E('wolves', 'mountain', 1300, 510, '🐺', 'Gray wolves', 35000, 'meat'),
  E('leopards', 'mountain', 1170, 540, '🐆', 'Snow leopards', 45000, 'meat'),
  E('eagles', 'mountain', 1450, 640, '🦅', 'Eagles & hawks', 20000, 'meat', { two: ['🦅', 'Hawks'] }),
  E('redpandas', 'mountain', 1300, 670, '🦝', 'Red pandas', 30000, 'plants'),
  E('pandas', 'mountain', 1180, 625, '🐼', 'Giant pandas', 60000, 'plants', { star: 1 }),
  E('moose', 'mountain', 1510, 560, '🦌', 'Moose & bison', 35000, 'plants', { two: ['🦬', 'Bison'] }),
  E('kangaroos', 'outback', 1130, 720, '🦘', 'Kangaroos & wallabies', 30000, 'plants', { two: ['🦘', 'Wallabies'] }),
  E('koalas', 'outback', 1300, 800, '🐨', 'Koalas', 30000, 'plants'),
  E('emus', 'outback', 1250, 740, '🦤', 'Emus & ostriches', 25000, 'plants', { two: ['🐦', 'Ostriches'] }),
  E('wombats', 'outback', 1060, 860, '🦫', 'Wombats', 20000, 'plants'),
  E('devils', 'outback', 1205, 865, '🦡', 'Tasmanian devils', 25000, 'meat'),
  E('komodo', 'outback', 1385, 745, '🦎', 'Komodo dragons', 55000, 'meat', { star: 1 }),
  E('camels', 'desert', 170, 700, '🐪', 'Camels', 35000, 'plants', { star: 1 }),
  E('meerkats', 'desert', 330, 750, '🦦', 'Meerkats & warthogs', 20000, 'plants', { two: ['🐗', 'Warthogs'] }),
  E('fennec', 'desert', 480, 690, '🦊', 'Fennec foxes', 20000, 'meat'),
  E('tortoises', 'desert', 380, 660, '🐢', 'Tortoises', 15000, 'plants'),
  E('insects', 'desert', 420, 870, '🦂', 'Insect house', 25000, 'plants', { kind: 'house' }),
  E('rattlers', 'desert', 545, 820, '🐍', 'Rattlesnakes', 20000, 'meat'),
  // the Entrance Plaza
  E('fountain', 'plaza', 800, 470, '⛲', 'Fountain square'), E('food', 'plaza', 655, 600, '🍔', 'Food court'),
  E('kiosk', 'plaza', 950, 600, '🎁', 'Gift kiosk'), E('balloons', 'plaza', 680, 780, '🎈', 'Balloons & face paint'),
  E('snacks', 'plaza', 925, 770, '🍦', 'Snacks & strollers'), E('gate', 'plaza', 800, 900, '🎟️', 'Gate & tickets'),
];
export const EXHIBITS = EX.filter(e => e.sec !== 'plaza');
export const exById = Object.fromEntries(EX.map(e => [e.id, e]));
export const toWorld = (x, y) => [(x - 800) / 20, (y - 520) / 20];

// ---------- shapes ----------
export const blob = (() => { const pts = []; const cx = 800, cy = 520, n = 40;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const rx = 760 + 22 * Math.sin(a * 3) + 14 * Math.cos(a * 5), ry = 450 + 20 * Math.cos(a * 4); pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return pts; })();
const BOX = [[0, 0], [1600, 0], [1600, 1100], [0, 1100]];
function clip(poly, a, b) { // keep points closer to a than to b
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1];
  const side = p => (p[0] - mx) * nx + (p[1] - my) * ny; const out = [];
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp <= 0) out.push(p); if ((sp < 0) !== (sq < 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  return out;
}
export const cells = EX.map((e, i) => { let poly = BOX; for (let j = 0; j < EX.length; j++) if (j !== i) poly = clip(poly, [e.x, e.y], [EX[j].x, EX[j].y]); return poly; });
export const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const shrink = (poly, c, k) => poly.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
// a cell cut to the zoo's edge (Sutherland-Hodgman against the blob, which is convex enough)
export function clipTo(poly, edge) {
  let out = poly;
  for (let i = 0; i < edge.length; i++) {
    const a = edge[i], b = edge[(i + 1) % edge.length], inp = out; out = [];
    const side = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    for (let j = 0; j < inp.length; j++) { const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p); if ((sp < 0) !== (sq < 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
    if (!out.length) break;
  }
  return out;
}
// the part of each cell the animals live in: cut to the zoo's edge and pulled in from the paths
export const pens = EX.map((e, i) => shrink(clipTo(cells[i], blob), [e.x, e.y], 0.62));

// ---------- the path graph: cell corners inside the zoo are junctions, cell edges are paths ----------
export const graph = (() => {
  const nodes = [], key = new Map(), adj = [];
  const id = p => { const k = `${Math.round(p[0])},${Math.round(p[1])}`; if (!key.has(k)) { key.set(k, nodes.length); nodes.push([p[0], p[1]]); adj.push(new Set()); } return key.get(k); };
  const inside = p => inPoly(p, shrink(blob, [800, 520], 0.97));
  for (const c of cells) for (let i = 0; i < c.length; i++) {
    const a = c[i], b = c[(i + 1) % c.length];
    if (!inside(a) || !inside(b) || Math.hypot(a[0] - b[0], a[1] - b[1]) < 1) continue;
    const ia = id(a), ib = id(b); if (ia !== ib) { adj[ia].add(ib); adj[ib].add(ia); }
  }
  // the gate: just inside the arch, joined to the nearest junctions; the street outside
  const near = (p, n) => nodes.map((q, i) => [i, Math.hypot(q[0] - p[0], q[1] - p[1])]).filter(([i]) => adj[i].size).sort((a, b) => a[1] - b[1]).slice(0, n).map(([i]) => i);
  const gate = nodes.length; nodes.push([800, 958]); adj.push(new Set());
  for (const j of near([800, 958], 2)) { adj[gate].add(j); adj[j].add(gate); }
  const street = nodes.length; nodes.push([800, 1010]); adj.push(new Set([gate])); adj[gate].add(street);
  // keep only what the gate can reach
  const seen = new Set([gate]), q = [gate];
  while (q.length) for (const j of adj[q.shift()]) if (!seen.has(j)) { seen.add(j); q.push(j); }
  // where you stand to look at each exhibit: its reachable corner nearest the animals
  const view = EX.map((e, i) => {
    let best = -1, bd = 1e9;
    for (const p of cells[i]) { const k = key.get(`${Math.round(p[0])},${Math.round(p[1])}`); if (k == null || !seen.has(k)) continue;
      const d = Math.hypot(p[0] - e.x, p[1] - e.y); if (d < bd) { bd = d; best = k; } }
    if (best < 0) best = [...seen].sort((a, b) => Math.hypot(nodes[a][0] - e.x, nodes[a][1] - e.y) - Math.hypot(nodes[b][0] - e.x, nodes[b][1] - e.y))[0];
    return best;
  });
  const wn = nodes.map(p => toWorld(p[0], p[1]));
  const len = (a, b) => Math.hypot(wn[a][0] - wn[b][0], wn[a][1] - wn[b][1]);
  const cache = new Map();
  // shortest path, node ids from a to b (both included)
  function route(a, b) {
    const k = a * 4096 + b; if (cache.has(k)) return cache.get(k);
    const dist = new Float64Array(nodes.length).fill(Infinity), prev = new Int32Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length);
    dist[a] = 0;
    for (;;) {
      let u = -1, du = Infinity;
      for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < du) { du = dist[i]; u = i; }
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

// ---------- painting ----------
const grey = (hex, k = 0.75) => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, l = 0.3 * r + 0.59 * g + 0.11 * b;
  const m = c => Math.round((c + (l - c) * k) * 0.55 + 200 * 0.45); return `rgb(${m(r)},${m(g)},${m(b)})`; };
const kfmt = n => n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`;

// look = { owned: id => bool, open: sec => bool, plaza: { train } }; resolves to a canvas `scale` x the map
export function paintMap(look, scale = 2) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('xmlns', NS); svg.setAttribute('viewBox', '0 0 1600 1100');
  svg.setAttribute('width', 1600 * scale); svg.setAttribute('height', 1100 * scale);
  svg.innerHTML = `<defs>
    <filter id="wob" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="34" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="wob2" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".25"/></filter>
    <clipPath id="zooClip"><path id="zooShape" d=""/></clipPath>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a45f"/><stop offset="1" stop-color="#b07a3a"/></linearGradient></defs>
    <rect width="1600" height="1100" fill="#cfe6b8"/><g id="outside"></g><g id="ground" filter="url(#wob2)"></g>
    <g clip-path="url(#zooClip)"><g id="cells" filter="url(#wob)"></g><g id="water" filter="url(#wob2)"></g><g id="deco"></g></g><g id="top"></g>`;
  const $ = id => svg.querySelector('#' + id);
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
  const txt = (p, x, y, s, a = {}) => { const t = el('text', { x, y, 'text-anchor': 'middle', 'font-family': 'Arial, Helvetica, sans-serif', ...a }, p); t.textContent = s; return t; };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const smooth = pts => { let d = ''; const n = pts.length; for (let i = 0; i < n; i++) { const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    if (!i) d += `M${p1[0]},${p1[1]}`; d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`; } return d + 'Z'; };
  const zooD = smooth(blob);
  $('zooShape').setAttribute('d', zooD);
  el('path', { d: zooD, fill: '#e9dcc0', stroke: '#7a5a34', 'stroke-width': 10 }, $('ground'));
  el('path', { d: zooD, fill: 'none', stroke: '#3f7a35', 'stroke-width': 22, 'stroke-dasharray': '2 12', 'stroke-linecap': 'round' }, $('ground'));
  const open = e => look.open(e.sec);
  const G = $('cells');
  EX.forEach((e, i) => {
    const s = SEC[e.sec], col = s.col[i % s.col.length];
    el('path', { d: 'M' + cells[i].map(p => p.join(',')).join('L') + 'Z', fill: open(e) ? col : grey(col), stroke: '#f6ecd6', 'stroke-width': 18, 'stroke-linejoin': 'round' }, G);
  });
  EX.forEach((e, i) => EX.forEach((f, j) => {
    if (j <= i || e.sec === f.sec) return;
    const a = cells[i], shared = a.filter(p => cells[j].some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.5));
    if (shared.length >= 2) el('line', { x1: shared[0][0], y1: shared[0][1], x2: shared[1][0], y2: shared[1][1], stroke: '#f3e3c3', 'stroke-width': 34, 'stroke-linecap': 'round' }, G);
  }));
  const W = $('water');
  const river = (d, w) => { el('path', { d, fill: 'none', stroke: '#3b8fd1', 'stroke-width': w, 'stroke-linecap': 'round' }, W); el('path', { d, fill: 'none', stroke: '#7cc4f0', 'stroke-width': w * 0.45, 'stroke-linecap': 'round' }, W); };
  river('M760 60 C 720 160, 760 260, 650 300 S 560 420, 540 500', 26);
  river('M1350 120 C 1330 240, 1420 330, 1440 470', 16);
  const pond = (x, y, rx, ry) => { el('ellipse', { cx: x, cy: y, rx, ry, fill: '#3b8fd1' }, W); el('ellipse', { cx: x, cy: y - 3, rx: rx * 0.8, ry: ry * 0.7, fill: '#7cc4f0' }, W); };
  pond(540, 520, 70, 42); pond(300, 610, 60, 30); pond(1090, 250, 58, 34); pond(1440, 490, 46, 28); pond(800, 470, 46, 30);
  for (const [x, y, r] of [[1075, 240, 12], [1105, 255, 9]]) el('ellipse', { cx: x, cy: y, rx: r, ry: r * 0.6, fill: '#ffffff' }, W);
  const D = $('deco');
  const acacia = (x, y, s = 1) => { el('rect', { x: x - 2 * s, y: y - 4 * s, width: 4 * s, height: 16 * s, fill: '#6b4423' }, D); el('ellipse', { cx: x, cy: y - 8 * s, rx: 22 * s, ry: 7 * s, fill: '#5d8a2b' }, D); };
  const jungleTree = (x, y, s = 1) => { for (const [dx, dy, r, c] of [[-9, 2, 13, '#166534'], [9, 0, 14, '#15803d'], [0, -10, 15, '#16a34a']]) el('circle', { cx: x + dx * s, cy: y + dy * s, r: r * s, fill: c }, D); };
  const pine = (x, y, s = 1, snow = false) => { el('path', { d: `M${x} ${y - 26 * s} L${x + 12 * s} ${y + 4 * s} L${x - 12 * s} ${y + 4 * s}Z`, fill: '#1f5f3a' }, D); if (snow) el('path', { d: `M${x} ${y - 26 * s} L${x + 5 * s} ${y - 14 * s} L${x - 5 * s} ${y - 14 * s}Z`, fill: '#fff' }, D); };
  const mountainPk = (x, y, s = 1, c = '#8a9a8f') => { el('path', { d: `M${x - 40 * s} ${y} L${x} ${y - 52 * s} L${x + 40 * s} ${y}Z`, fill: c }, D); el('path', { d: `M${x - 13 * s} ${y - 35 * s} L${x} ${y - 52 * s} L${x + 13 * s} ${y - 35 * s} L${x + 4 * s} ${y - 31 * s} L${x - 5 * s} ${y - 36 * s}Z`, fill: '#fff' }, D); };
  const cactus = (x, y, s = 1) => { el('rect', { x: x - 4 * s, y: y - 26 * s, width: 8 * s, height: 26 * s, rx: 4 * s, fill: '#4d8a3a' }, D); el('rect', { x: x - 14 * s, y: y - 18 * s, width: 7 * s, height: 12 * s, rx: 3.5 * s, fill: '#4d8a3a' }, D); el('rect', { x: x + 7 * s, y: y - 22 * s, width: 7 * s, height: 12 * s, rx: 3.5 * s, fill: '#4d8a3a' }, D); };
  const rock = (x, y, s = 1, c = '#9a6b4a') => el('path', { d: `M${x - 24 * s} ${y} Q${x - 22 * s} ${y - 20 * s} ${x - 6 * s} ${y - 24 * s} Q${x + 14 * s} ${y - 26 * s} ${x + 24 * s} ${y}Z`, fill: c, stroke: 'rgba(0,0,0,.15)' }, D);
  const gum = (x, y, s = 1) => { el('rect', { x: x - 2 * s, y: y - 6 * s, width: 4 * s, height: 18 * s, fill: '#e7e0d3' }, D); el('circle', { cx: x - 6 * s, cy: y - 10 * s, r: 9 * s, fill: '#7a9a63' }, D); el('circle', { cx: x + 7 * s, cy: y - 12 * s, r: 9 * s, fill: '#8aa873' }, D); };
  const iceBerg = (x, y, s = 1) => el('path', { d: `M${x - 20 * s} ${y} L${x - 10 * s} ${y - 18 * s} L${x + 4 * s} ${y - 12 * s} L${x + 18 * s} ${y - 22 * s} L${x + 24 * s} ${y}Z`, fill: '#f8fdff', stroke: '#9fd4f3' }, D);
  const dune = (x, y, s = 1) => el('path', { d: `M${x - 40 * s} ${y} Q${x - 10 * s} ${y - 26 * s} ${x + 40 * s} ${y}Z`, fill: '#e3b86a', opacity: 0.8 }, D);
  const SCEN = {
    savanna: [acacia, acacia, acacia, (x, y) => el('path', { d: `M${x - 8} ${y} l4 -10 l4 10 M${x} ${y} l4 -12 l4 12`, stroke: '#a16207', 'stroke-width': 2, fill: 'none' }, D)],
    rain: [jungleTree, jungleTree, jungleTree, jungleTree],
    polar: [iceBerg, (x, y) => pine(x, y, 0.8, true), iceBerg],
    mountain: [pine, pine, (x, y) => mountainPk(x, y, 0.9), pine],
    outback: [gum, (x, y) => rock(x, y, 1.1, '#a4462a'), gum],
    desert: [cactus, dune, (x, y) => rock(x, y, 1, '#c08a4a'), cactus],
    plaza: [(x, y, s) => { el('circle', { cx: x, cy: y, r: 11 * s, fill: '#4c9a3f' }, D); el('circle', { cx: x - 4 * s, cy: y - 4 * s, r: 5 * s, fill: '#6cbf5a' }, D); },
      (x, y, s) => { el('ellipse', { cx: x, cy: y, rx: 18 * s, ry: 9 * s, fill: '#86b85a', stroke: '#6b8e4e' }, D); for (let k = 0; k < 5; k++) el('circle', { cx: x - 12 * s + k * 6 * s, cy: y - 2 + (k % 2) * 4, r: 2.6 * s, fill: ['#f43f5e', '#facc15', '#a855f7', '#fb923c', '#ec4899'][k] }, D); }],
  };
  EX.forEach((e, i) => {
    const poly = shrink(cells[i], [e.x, e.y], 0.82), f = SCEN[e.sec];
    let placed = 0, tries = 0;
    while (placed < (e.sec === 'plaza' ? 3 : 7) && tries++ < 400) {
      const x = e.x + (rnd() - 0.5) * 300, y = e.y + (rnd() - 0.5) * 240;
      if (!inPoly([x, y], poly) || Math.hypot(x - e.x, y - e.y) < 52 || !inPoly([x, y], blob)) continue;
      f[Math.floor(rnd() * f.length)](x, y, 0.8 + rnd() * 0.5); placed++;
    }
  });
  mountainPk(1380, 590, 1.5); mountainPk(1490, 560, 1.1, '#7d8f84'); mountainPk(1340, 160, 1.2, '#c9dfee');
  rock(1400, 880, 2.6, '#b4532f');
  el('path', { d: 'M925 225 A 34 34 0 0 1 990 225', fill: 'rgba(255,255,255,.35)', stroke: '#fff', 'stroke-width': 3 }, D);
  el('rect', { x: 395, y: 880, width: 60, height: 30, rx: 4, fill: '#a8a29e', stroke: '#57534e' }, D); el('path', { d: 'M390 882 L425 862 L460 882Z', fill: '#7c2d12' }, D);
  // the zoo train's track round the plaza, once it's built
  if (look.plaza?.train) el('ellipse', { cx: 800, cy: 680, rx: 225, ry: 190, fill: 'none', stroke: '#7c4a1e', 'stroke-width': 6, 'stroke-dasharray': '14 7' }, D);
  // a lock over every closed habitat
  const T = $('top');
  // exhibit names: owned ones plain; ones for sale with their price; closed habitats faded
  EX.forEach(e => {
    if (e.sec === 'plaza') return;
    const own = look.owned(e.id), sec = open(e);
    if (!own) txt(T, e.x, e.y + 16, e.emo, { 'font-size': 40, opacity: sec ? 0.45 : 0.28, 'font-family': 'Noto Color Emoji, Apple Color Emoji, Segoe UI Emoji, sans-serif' });
    const name = own ? e.name : sec ? `${e.name} · ${kfmt(e.price)}` : e.name;
    const w = name.length * 7.6 + 18;
    el('rect', { x: e.x - w / 2, y: e.y + 26, width: w, height: 22, rx: 11, fill: own ? 'rgba(255,255,255,.92)' : sec ? 'rgba(255,251,235,.9)' : 'rgba(255,255,255,.55)', stroke: own ? 'rgba(0,0,0,.15)' : sec ? '#b45309' : 'rgba(0,0,0,.1)', 'stroke-dasharray': own ? '' : '4 3' }, T);
    txt(T, e.x, e.y + 41, name, { 'font-size': 13, 'font-weight': 800, fill: own ? '#1f2937' : sec ? '#92400e' : '#6b7280' });
  });
  for (const [id, s] of Object.entries(SEC)) {
    const locked = !look.open(id), title = locked ? `${s.name} · ${kfmt(s.permit)} PERMIT` : s.name;
    const [x, y] = s.at, w = title.length * 13 + 70;
    const g = el('g', { filter: 'url(#sh)' }, T);
    const ban = locked ? '#6b7280' : s.ban;
    el('path', { d: `M${x - w / 2 - 14} ${y + 6} l14 -14 l0 28Z M${x + w / 2 + 14} ${y + 6} l-14 -14 l0 28Z`, fill: ban, opacity: 0.75 }, g);
    el('rect', { x: x - w / 2, y: y - 17, width: w, height: 34, rx: 6, fill: ban }, g);
    el('circle', { cx: x - w / 2 + 20, cy: y, r: 15, fill: '#fff' }, g);
    txt(g, x - w / 2 + 20, y + 6, locked ? '🔒' : String(s.n), { 'font-size': locked ? 15 : 17, 'font-weight': 900, fill: ban });
    txt(g, x + 14, y + 7, title, { 'font-size': 19, 'font-weight': 900, fill: '#fff', 'letter-spacing': 1 });
  }
  const O = $('outside');
  el('rect', { x: 0, y: 985, width: 1600, height: 115, fill: '#8f949b' }, O);
  el('line', { x1: 0, y1: 1042, x2: 1600, y2: 1042, stroke: '#fff', 'stroke-width': 5, 'stroke-dasharray': '36 26' }, O);
  { const g = el('g', { transform: 'translate(800,975)', filter: 'url(#sh)' }, T);
    for (const x of [-120, 90]) el('rect', { x, y: -40, width: 30, height: 60, fill: '#a0522d', stroke: '#5b2e12', 'stroke-width': 2 }, g);
    el('path', { d: 'M-105 -38 Q0 -120 105 -38', fill: 'none', stroke: '#2f7d32', 'stroke-width': 16, 'stroke-linecap': 'round' }, g);
    el('rect', { x: -90, y: -98, width: 180, height: 40, rx: 8, fill: 'url(#wood)', stroke: '#6b3f1f', 'stroke-width': 3 }, g);
    txt(g, 0, -71, 'CITY ZOO', { 'font-size': 24, 'font-weight': 900, fill: '#fff', stroke: '#6b3f1f', 'stroke-width': 1 }); }
  { const g = el('g', { transform: 'translate(1050,1000)' }, T);
    el('rect', { width: 330, height: 88, rx: 10, fill: '#6b7280' }, g);
    const cols = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#e5e7eb', '#14b8a6', '#f43f5e'];
    for (let i = 0; i < 8; i++) { el('rect', { x: 14 + i * 39, y: 10, width: 26, height: 30, rx: 6, fill: cols[i] }, g); el('rect', { x: 14 + i * 39, y: 48, width: 26, height: 30, rx: 6, fill: cols[(i + 3) % 8] }, g); }
    el('circle', { cx: -26, cy: 44, r: 20, fill: '#facc15' }, g); txt(g, -26, 52, 'P', { 'font-size': 24, 'font-weight': 900, fill: '#1f2937' }); }
  { const g = el('g', { transform: 'translate(250,1018)' }, T);
    for (let i = 0; i < 3; i++) { el('rect', { x: i * 86, y: 0, width: 80, height: 38, rx: 10, fill: '#16a34a', stroke: '#14532d', 'stroke-width': 2 }, g); for (let k = 0; k < 4; k++) el('rect', { x: i * 86 + 8 + k * 18, y: 7, width: 12, height: 12, rx: 2, fill: '#dcfce7' }, g); }
    txt(g, 125, -8, 'City Transit stop', { 'font-size': 14, 'font-weight': 800, fill: '#14532d' }); }
  { const g = el('g', { transform: 'translate(40,30) rotate(-3)', filter: 'url(#sh)' }, T);
    el('rect', { width: 250, height: 92, rx: 10, fill: 'url(#wood)', stroke: '#6b3f1f', 'stroke-width': 4 }, g);
    for (const [x, y] of [[12, 12], [238, 12], [12, 80], [238, 80]]) el('circle', { cx: x, cy: y, r: 4, fill: '#6b3f1f' }, g);
    txt(g, 125, 44, 'City Zoo', { 'font-size': 34, 'font-weight': 900, fill: '#fff', stroke: '#6b3f1f', 'stroke-width': 1.5 });
    txt(g, 125, 72, 'six habitats · one big day out', { 'font-size': 14, 'font-weight': 700, fill: '#fff7e6' }); }
  { const g = el('g', { transform: 'translate(1520,95)' }, T);
    el('circle', { r: 40, fill: '#fffbea', stroke: '#b08968', 'stroke-width': 3 }, g);
    el('path', { d: 'M0 -34 L8 0 L0 34 L-8 0Z', fill: '#7c2d12' }, g); el('path', { d: 'M-34 0 L0 -8 L34 0 L0 8Z', fill: '#b08968' }, g);
    txt(g, 0, -45, 'N', { 'font-size': 15, 'font-weight': 900, fill: '#7c2d12' }); }
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = 1600 * scale; c.height = 1100 * scale; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c); };
    img.onerror = fail;
    img.src = url;
  });
}
