// The University's illustrated campus map (docs/university-map.html, made into the game's own ground): every building
// drawn as a little raised building, the unbuilt ones greyed out with their price. Map pixels are 1600 x 1100; world
// units are pixels / 20, centred on (800, 550). This file holds the building list, the paths students walk on, and
// paints the map (SVG, filters and all) into a canvas for the ground texture.
export const toWorld = (x, y) => [(x - 800) / 20, (y - 550) / 20];
// the box each building covers on the map (x0, y0, x1, y1), for clicks and the hover glow
export const BOX = {
  welcome: [715, 818, 885, 948], store: [556, 866, 674, 942], parking: [108, 845, 492, 955], transit: [1078, 892, 1252, 955],
  rotunda: [732, 108, 868, 252], library: [596, 256, 704, 424], english: [116, 100, 274, 232], math: [326, 110, 444, 214],
  science: [116, 256, 274, 360], engineering: [326, 254, 544, 374], observatory: [420, 395, 520, 478],
  business: [106, 486, 274, 638], medical: [316, 536, 514, 664], arts: [136, 676, 314, 764],
  commons: [616, 680, 774, 794], study: [826, 694, 934, 784], health: [936, 648, 1050, 716], rec: [961, 728, 1050, 800],
  fresh: [1096, 500, 1254, 668], upper: [1296, 488, 1474, 690], football: [1138, 96, 1462, 338], basketball: [1033, 378, 1227, 502],
  aquatics: [1356, 340, 1524, 460], pond: [846, 432, 1052, 626],
};
// student paths: polylines in map pixels (the same routes the painted paths follow)
export const ROUTES = [
  [[800, 975], [800, 860], [800, 700], [800, 640], [800, 560], [800, 420], [800, 230]],
  [[800, 860], [330, 850], [150, 860]],
  [[800, 860], [1250, 850], [1480, 860]],
  [[800, 560], [560, 520], [320, 470], [150, 420]],
  [[320, 470], [300, 300], [280, 170]],
  [[560, 520], [420, 640], [250, 700]],
  [[800, 420], [1060, 380], [1250, 300], [1420, 250]],
  [[1060, 560], [1200, 600], [1456, 640]],
  [[800, 700], [900, 740], [1000, 720]],
  [[150, 420], [140, 650], [150, 860]],
  [[1420, 250], [1460, 520], [1456, 640], [1450, 860]],
];

export function paintCampus(look, scale = 2) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('xmlns', NS); svg.setAttribute('viewBox', '0 0 1600 1100');
  svg.setAttribute('width', 1600 * scale); svg.setAttribute('height', 1100 * scale);
  svg.innerHTML = `<defs>
    <filter id="wob" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="5" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="22" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="wob2" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="9" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="2" dy="4" stdDeviation="3" flood-opacity=".28"/></filter>
    <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7f1d1d"/><stop offset="1" stop-color="#5b1414"/></linearGradient>
    <radialGradient id="pondG" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0284c7"/></radialGradient>
    <pattern id="brick" width="10" height="6" patternUnits="userSpaceOnUse"><rect width="10" height="6" fill="#b45309"/><path d="M0 3h10M5 0v3M0 6V3M10 6V3" stroke="#92400e" stroke-width=".8"/></pattern>
    <pattern id="lot" width="22" height="40" patternUnits="userSpaceOnUse"><rect width="22" height="40" fill="#4b5563"/><path d="M0 0v18M0 22v18" stroke="#f8fafc" stroke-width="1.5"/></pattern>
    <filter id="gray" x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix type="saturate" values="0.05"/><feComponentTransfer><feFuncR type="linear" slope=".6" intercept=".35"/><feFuncG type="linear" slope=".6" intercept=".35"/><feFuncB type="linear" slope=".6" intercept=".35"/></feComponentTransfer></filter>
    <style>text { font-family: Arial, Helvetica, sans-serif; } .lbl { font-size: 12.5px; font-weight: 800; fill: #1f2937; } .sub { font-size: 10.5px; font-weight: 600; fill: #475569; } .ttl { font-size: 34px; font-weight: 900; fill: #fff7ed; letter-spacing: 2px; }</style>
  </defs>
  <rect width="1600" height="1100" fill="#bfdca6"/><g id="road"></g><g id="zones" filter="url(#wob)"></g><g id="paths" filter="url(#wob2)"></g>
  <g id="water" filter="url(#wob2)"></g><g id="trees"></g><g id="bld"></g><g id="top"></g>`;
  const $ = id => svg.querySelector('#' + id);
  const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
  const txt = (p, x, y, s, a = {}) => { const t = el('text', { x, y, 'text-anchor': 'middle', ...a }, p); t.textContent = s; return t; };
  let seed = 17; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const Z = $('zones'), PA = $('paths'), W = $('water'), T = $('trees'), B = $('bld'), TOP = $('top');
  const has = id => !!look.has?.(id), floors = id => look.floors?.(id) || 0, venueSub = id => look.venueSub?.(id) || '';
  const FS = [1300, 225], BA = [1130, 430];
  const DRAW = {};
  let cur = null;
  // ---------- area zones (soft coloured ground) ----------
  const zones = [
    { d: 'M60 120 L520 90 L560 470 L90 520 Z', c: '#c7d2fe' },          // academic row (indigo)
    { d: 'M70 520 L560 480 L600 760 L80 790 Z', c: '#fbcfe8' },          // professional schools (pink)
    { d: 'M560 70 L1020 60 L1040 640 L580 660 Z', c: '#d9f99d' },        // the lawn (green)
    { d: 'M1040 60 L1540 80 L1540 470 L1060 470 Z', c: '#fed7aa' },      // athletics (orange)
    { d: 'M1060 470 L1540 470 L1540 800 L1060 800 Z', c: '#e9d5ff' },    // housing (purple)
    { d: 'M600 660 L1060 640 L1060 820 L620 830 Z', c: '#bbf7d0' },      // student life (mint)
    { d: 'M60 800 L1540 810 L1540 960 L60 960 Z', c: '#e7e5e4' },        // front gate (stone)
  ];
  for (const z of zones) el('path', { d: z.d, fill: z.c, opacity: .85 }, Z);

  // ---------- road and gate ----------
  const road = $('road');
  el('rect', { x: 0, y: 975, width: 1600, height: 80, fill: '#374151' }, road);
  for (let x = 20; x < 1600; x += 70) el('rect', { x, y: 1012, width: 36, height: 5, fill: '#f8fafc' }, road);
  el('rect', { x: 0, y: 963, width: 1600, height: 12, fill: '#d6d3d1' }, road);
  el('rect', { x: 0, y: 1055, width: 1600, height: 45, fill: '#bfdca6' }, road);

  // ---------- paths ----------
  const P = (pts, w = 16, c = '#f5e6c8') => el('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, PA);
  const routes = [
    [[800, 975], [800, 860], [800, 640], [800, 230]],                  // main axis up the lawn
    [[800, 860], [330, 850], [150, 860]],                               // gate row west
    [[800, 860], [1250, 850], [1480, 860]],                             // gate row east
    [[800, 560], [560, 520], [320, 470], [150, 420]],                   // to academic row
    [[320, 470], [300, 300], [280, 170]],                               // up academic row
    [[560, 520], [420, 640], [250, 700]],                               // to professional schools
    [[800, 420], [1060, 380], [1250, 300], [1420, 250]],                // to athletics
    [[1060, 560], [1200, 600], [1456, 640]],                            // to housing
    [[800, 700], [900, 740], [1000, 720]],                              // student life loop
    [[150, 420], [140, 650], [150, 860]],                               // west loop
    [[1420, 250], [1460, 520], [1450, 860]],                            // east loop
  ];
  for (const r of routes) { P(r, 22, '#d6c39b'); }
  for (const r of routes) { P(r, 15); }
  // the lawn itself, terraced
  el('rect', { x: 715, y: 250, width: 170, height: 380, rx: 10, fill: '#86c76a', stroke: '#5a9a45', 'stroke-width': 3 }, PA);
  for (let y = 300; y < 620; y += 64) el('line', { x1: 720, y1: y, x2: 880, y2: y, stroke: '#6fb257', 'stroke-width': 3 }, PA);
  el('line', { x1: 800, y1: 250, x2: 800, y2: 630, stroke: '#f5e6c8', 'stroke-width': 10 }, PA);

  // ---------- the giant pond ----------
  const pond = 'M880 470 C 930 420, 1010 430, 1030 480 C 1050 540, 1010 600, 960 610 C 900 625, 860 600, 850 560 C 840 520, 850 490, 880 470 Z';
  el('path', { d: pond, fill: '#a8d5ba', transform: 'translate(0,6) scale(1.0)' }, W);
  el('path', { d: pond, fill: 'url(#pondG)', stroke: '#e0f2fe', 'stroke-width': 4 }, W);
  // footbridge, fountain, boats, ducks (pond upgrades)
  if (has('bridge')) el('rect', { x: 905, y: 528, width: 110, height: 12, fill: '#a16207', stroke: '#713f12', 'stroke-width': 2, transform: 'rotate(-18 960 534)' }, B);
  if (has('fountain')) for (let i = 0; i < 8; i++) el('circle', { cx: 958 + Math.cos(i / 8 * 6.28) * 10, cy: 500 + Math.sin(i / 8 * 6.28) * 10, r: 3, fill: '#e0f2fe' }, B);
  if (has('fountain')) el('circle', { cx: 958, cy: 500, r: 6, fill: '#fff' }, B);
  if (has('boats')) for (const [x, y, c] of [[900, 575, '#f87171'], [995, 585, '#facc15'], [1005, 470, '#34d399']]) { el('ellipse', { cx: x, cy: y, rx: 11, ry: 6, fill: c, stroke: '#1f2937', 'stroke-width': 1.2 }, B); }
  if (has('ducks')) for (const [x, y] of [[880, 510], [888, 516], [1018, 520]]) { el('circle', { cx: x, cy: y, r: 3.5, fill: '#fef3c7', stroke: '#92400e', 'stroke-width': .8 }, B); }

  // ---------- trees ----------
  function tree(x, y, s = 1) { el('circle', { cx: x + 2, cy: y + 4, r: 11 * s, fill: '#000', opacity: .15 }, T); el('circle', { cx: x, cy: y, r: 11 * s, fill: rnd() < .5 ? '#15803d' : '#166534' }, T); el('circle', { cx: x - 3 * s, cy: y - 3 * s, r: 4 * s, fill: '#22c55e', opacity: .6 }, T); }
  for (let y = 270; y < 620; y += 42) { tree(700, y, .9); tree(900, y, .9); }        // the lawn's tree rows
  const avoid = [[60, 90, 1540, 960]];
  for (let i = 0; i < 160; i++) {
    const x = 70 + rnd() * 1460, y = 90 + rnd() * 860;
    if (x > 690 && x < 910 && y > 240 && y < 640) continue;
    if (x > 830 && x < 1050 && y > 420 && y < 630) continue;
    if (rnd() < .55) tree(x, y, .6 + rnd() * .5);
  }

  // ---------- buildings: raised 2.5D, each with its own shape ----------
  // A block's footprint is (x, y, w, d); it rises h: the roof is drawn h higher and the front wall shows below it.
  const LINE = '#3f3a36';
  const G = () => cur || el('g', { filter: 'url(#sh)' }, B);
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  function wall(g, x, y, w, d, h, c) { el('rect', { x, y: y + d - h, width: w, height: h, fill: c, stroke: LINE, 'stroke-width': 1.2 }, g); }
  function roof(g, x, y, w, d, h, c, kind = 'flat') {
    if (kind === 'gable') { // ridge runs left to right: back slope lit, front slope in shade
      el('rect', { x, y: y - h, width: w, height: d / 2, fill: shade(c, 1.15), stroke: LINE, 'stroke-width': 1.2 }, g);
      el('rect', { x, y: y - h + d / 2, width: w, height: d / 2, fill: shade(c, .85), stroke: LINE, 'stroke-width': 1.2 }, g);
      el('line', { x1: x, y1: y - h + d / 2, x2: x + w, y2: y - h + d / 2, stroke: shade(c, .6), 'stroke-width': 2 }, g);
    } else if (kind === 'hip') {
      el('rect', { x, y: y - h, width: w, height: d, fill: shade(c, .9), stroke: LINE, 'stroke-width': 1.2 }, g);
      el('polygon', { points: `${x},${y - h} ${x + w},${y - h} ${x + w - d / 3},${y - h + d / 2} ${x + d / 3},${y - h + d / 2}`, fill: shade(c, 1.15) }, g);
      el('line', { x1: x + d / 3, y1: y - h + d / 2, x2: x + w - d / 3, y2: y - h + d / 2, stroke: shade(c, .6), 'stroke-width': 2 }, g);
    } else {
      el('rect', { x, y: y - h, width: w, height: d, fill: c, stroke: LINE, 'stroke-width': 1.2 }, g);
      el('rect', { x: x + 3, y: y - h + 3, width: w - 6, height: d - 6, fill: 'none', stroke: shade(c, .8), 'stroke-width': 1.5 }, g);
    }
  }
  function block(g, x, y, w, d, h, wallC, roofC, kind) { wall(g, x, y, w, d, h, wallC); roof(g, x, y, w, d, h, roofC, kind); }
  function windows(g, x, y, w, d, h, o = {}) { // on the front wall
    const rows = o.rows || 1, cols = o.cols || Math.floor(w / 14), c = o.c || '#bfdbfe', top = y + d - h;
    const cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      if (o.skip && o.skip(r, k)) continue;
      const wx = x + k * cw + cw * .22, wy = top + r * rh + rh * .22, ww = cw * .56, wh = rh * .5;
      if (o.arch) el('path', { d: `M${wx} ${wy + wh} V${wy + ww / 2} A${ww / 2} ${ww / 2} 0 0 1 ${wx + ww} ${wy + ww / 2} V${wy + wh} Z`, fill: c, stroke: shade(c, .6), 'stroke-width': .8 }, g);
      else el('rect', { x: wx, y: wy, width: ww, height: wh, fill: c, stroke: shade(c, .6), 'stroke-width': .6 }, g);
    }
  }
  function door(g, cx, by, w = 12, h = 12, c = '#7c2d12') { el('rect', { x: cx - w / 2, y: by - h, width: w, height: h, fill: c, stroke: LINE, 'stroke-width': 1 }, g); }
  function columns(g, x, y, w, h, n, c = '#ffffff') { for (let i = 0; i < n; i++) el('rect', { x: x + i * (w / (n - 1)) - 2, y: y - h, width: 4, height: h, fill: c, stroke: '#a8a29e', 'stroke-width': .6 }, g); }
  function sign(g, cx, cy, s, bg, fg = '#fff', fs = 8) { const w = s.length * fs * .62 + 8; el('rect', { x: cx - w / 2, y: cy - fs * .8, width: w, height: fs * 1.4, rx: 2, fill: bg, stroke: shade(bg, .6), 'stroke-width': .8 }, g); txt(g, cx, cy + fs * .32, s, { style: `font-size:${fs}px;font-weight:900;fill:${fg}` }); }
  function dome(g, cx, cy, r, c, o = {}) {
    el('ellipse', { cx, cy: cy + r * .15, rx: r, ry: r * .35, fill: shade(c, .7) }, g);
    el('path', { d: `M${cx - r} ${cy + r * .15} A${r} ${r * 1.05} 0 0 1 ${cx + r} ${cy + r * .15} Z`, fill: c, stroke: LINE, 'stroke-width': 1.2 }, g);
    for (const t of [-.55, 0, .55]) el('path', { d: `M${cx + t * r} ${cy + r * .15} Q${cx + t * r * .55} ${cy - r * .55} ${cx} ${cy - r * .9}`, fill: 'none', stroke: shade(c, .8), 'stroke-width': 1 }, g);
    el('ellipse', { cx: cx - r * .35, cy: cy - r * .35, rx: r * .22, ry: r * .14, fill: '#ffffff', opacity: .5 }, g);
    if (o.slit) el('path', { d: `M${cx - 3} ${cy + r * .15} L${cx - 2} ${cy - r * .85} L${cx + 2} ${cy - r * .85} L${cx + 3} ${cy + r * .15} Z`, fill: '#0f172a' }, g);
    if (o.top) el('circle', { cx, cy: cy - r * .95, r: 3, fill: o.top, stroke: LINE, 'stroke-width': .8 }, g);
  }
  function cyl(g, cx, y, rx, ry, h, c, top = shade(c, 1.12)) { // a round building: front wall is a band, the roof an ellipse
    el('path', { d: `M${cx - rx} ${y - h} V${y} A${rx} ${ry} 0 0 0 ${cx + rx} ${y} V${y - h} Z`, fill: c, stroke: LINE, 'stroke-width': 1.2 }, g);
    el('ellipse', { cx, cy: y - h, rx, ry, fill: top, stroke: LINE, 'stroke-width': 1.2 }, g);
  }
  function banner(x, y, s, c) {
    const w = s.length * 7.6 + 18;
    el('rect', { x: x - w / 2, y: y - 13, width: w, height: 19, rx: 4, fill: c, filter: 'url(#sh)' }, TOP);
    txt(TOP, x, y + 1.5, s, { class: 'lbl', style: 'fill:#fff;font-size:11.5px' });
  }
  function label(x, y, name, sub, c, sy = y - 20) { banner(x, y, name, c); if (sub) txt(TOP, x, sy, sub, { class: 'sub', style: 'paint-order:stroke;stroke:#fffbeb;stroke-width:3px' }); }
  function lawnTree(g, x, y, s = 1) { el('circle', { cx: x, cy: y, r: 7 * s, fill: '#15803d', stroke: '#14532d', 'stroke-width': .8 }, g); }

  // ===== front gate =====
  DRAW.welcome = () => { // Welcome & Admissions: red brick with white trim, a clock tower and flags
    const g = G(), x = 720, y = 880, w = 160, d = 56, h = 26;
    block(g, x, y, w, d, h, 'url(#brick)', '#334155', 'gable');
    windows(g, x, y, w, d, h, { cols: 10, arch: true, c: '#e0f2fe', skip: (r, k) => k === 4 || k === 5 });
    el('rect', { x: x - 2, y: y + d - h - 3, width: w + 4, height: 4, fill: '#f8fafc', stroke: LINE, 'stroke-width': .6 }, g);
    columns(g, 784, y + d, 32, 18, 4); el('polygon', { points: `780,${y + d - 18} 820,${y + d - 18} 800,${y + d - 28}`, fill: '#f8fafc', stroke: LINE, 'stroke-width': .8 }, g);
    block(g, 788, y + 6, 24, 18, 64, '#b45309', '#1e293b', 'hip'); // the tower
    el('circle', { cx: 800, cy: y + 24 - 50, r: 7, fill: '#fef9c3', stroke: LINE, 'stroke-width': 1 }, g);
    el('path', { d: `M800 ${y - 26} v-5 M800 ${y - 26} h4`, stroke: LINE, 'stroke-width': 1.2 }, g);
    for (const fx of [736, 864]) { el('line', { x1: fx, y1: y + d, x2: fx, y2: y + d - 50, stroke: '#57534e', 'stroke-width': 1.5 }, g); el('rect', { x: fx, y: y + d - 50, width: 16, height: 10, fill: '#b91c1c' }, g); }
    label(800, y - 66, 'WELCOME & ADMISSIONS', 'start here', '#b91c1c', 960);
    // gate arch on the road
    el('rect', { x: 760, y: 950, width: 8, height: 30, fill: '#7f1d1d' }, B); el('rect', { x: 832, y: 950, width: 8, height: 30, fill: '#7f1d1d' }, B);
    el('path', { d: 'M756 952 Q800 925 844 952', fill: 'none', stroke: '#7f1d1d', 'stroke-width': 7 }, B);
  }
  DRAW.store = () => { // Campus store: shopfront with display windows and a striped awning
    const g = G(), x = 560, y = 892, w = 110, d = 46, h = 22;
    block(g, x, y, w, d, h, '#fde68a', '#7f1d1d', 'flat');
    for (let i = 0; i < 3; i++) el('rect', { x: x + 8 + i * 34, y: y + d - 16, width: 26, height: 14, fill: '#bae6fd', stroke: LINE, 'stroke-width': .8 }, g);
    for (let i = 0; i < 11; i++) el('path', { d: `M${x + i * 10} ${y + d - h} h10 l-2 6 h-6 z`, fill: i % 2 ? '#fef3c7' : '#b91c1c', stroke: LINE, 'stroke-width': .4 }, g);
    sign(g, x + w / 2, y - h + 14, 'HOODIES · BOOKS', '#fbbf24', '#7f1d1d', 7.5);
    label(x + w / 2, y - h - 10, 'CAMPUS STORE', '', '#7f1d1d');
  }
  // parking lot
  DRAW.parking = () => {
  el('rect', { x: 110, y: 860, width: 380, height: 92, rx: 6, fill: 'url(#lot)', stroke: '#d6d3d1', 'stroke-width': 4 }, G());
  for (let i = 0; i < 14; i++) if (rnd() < .7) el('rect', { x: 117 + i * 22 + (i > 7 ? 30 : 0), y: rnd() < .5 ? 866 : 914, width: 14, height: 26, rx: 4, fill: ['#ef4444', '#3b82f6', '#f8fafc', '#22c55e', '#eab308', '#111827'][(rnd() * 6) | 0] }, G());
  { const g = G(); block(g, 470, 900, 16, 14, 16, '#e5e7eb', '#64748b'); } // pay booth
  label(300, 852, 'PARKING', 'paid on game days', '#475569');
  }
  DRAW.transit = () => { // City Transit stop: a glass canopy over the platform
    const g = G();
    el('rect', { x: 1080, y: 930, width: 170, height: 22, rx: 4, fill: '#94a3b8', stroke: '#475569', 'stroke-width': 2 }, g);
    for (const px of [1092, 1165, 1238]) el('rect', { x: px - 2, y: 908, width: 4, height: 26, fill: '#475569' }, g);
    el('rect', { x: 1086, y: 900, width: 158, height: 12, rx: 3, fill: '#5eead4', opacity: .85, stroke: '#0f766e', 'stroke-width': 1.5 }, g);
    sign(g, 1165, 922, 'CITY TRANSIT', '#0f766e', '#fff', 8);
    el('rect', { x: 1090, y: 984, width: 150, height: 28, rx: 8, fill: '#14b8a6', stroke: '#0f766e', 'stroke-width': 2 }, B);
    for (let i = 0; i < 6; i++) el('rect', { x: 1098 + i * 23, y: 990, width: 15, height: 10, rx: 2, fill: '#e0f2fe' }, B);
    label(1165, 884, 'CITY TRANSIT STOP', '', '#0f766e');
  }

  // ===== the Lawn =====
  DRAW.rotunda = () => { // the Rotunda: a white drum under a great dome, with a columned portico and steps down to the Lawn
    const g = G(), cx = 800, by = 228;
    for (let i = 0; i < 4; i++) el('rect', { x: 748 - i * 4, y: by + 6 + i * 5, width: 104 + i * 8, height: 5, fill: '#e7e5e4', stroke: '#a8a29e', 'stroke-width': .6 }, g); // steps
    cyl(g, cx, by - 6, 66, 22, 40, '#f5f5f4', '#e7e5e4');
    windows(g, cx - 60, by - 52, 120, 40, 22, { cols: 8, arch: true, c: '#cbd5e1' });
    dome(g, cx, by - 58, 60, '#f8fafc', { top: '#e2e8f0' });
    el('ellipse', { cx, cy: by - 104, rx: 9, ry: 4, fill: '#bae6fd', stroke: LINE, 'stroke-width': .8 }, g); // oculus
    // portico
    el('rect', { x: 752, y: by - 36, width: 96, height: 36, fill: '#fafaf9', stroke: LINE, 'stroke-width': 1 }, g);
    columns(g, 758, by, 84, 30, 6);
    el('polygon', { points: `748,${by - 36} 852,${by - 36} 800,${by - 56}`, fill: '#f5f5f4', stroke: LINE, 'stroke-width': 1.2 }, g);
    el('polygon', { points: `760,${by - 39} 840,${by - 39} 800,${by - 52}`, fill: 'none', stroke: '#d6d3d1', 'stroke-width': 1 }, g);
    label(800, 100, 'THE ROTUNDA', 'campus landmark · graduation on the Lawn', '#1e3a8a', 78);
  }
  DRAW.library = () => { // University Library: a long neoclassical hall, copper roof with a skylight, a colonnade facing the Lawn
    const g = G(), x = 600, y = 290, w = 95, d = 130, h = 30;
    block(g, x, y, w, d, h, '#f5f5f4', '#4d7c6f', 'hip');
    el('rect', { x: x + 30, y: y - h + 20, width: 35, height: d - 40, fill: '#bae6fd', opacity: .7, stroke: '#0e7490', 'stroke-width': 1 }, g);
    for (let i = 0; i < 6; i++) el('line', { x1: x + 30, y1: y - h + 25 + i * 15, x2: x + 65, y2: y - h + 25 + i * 15, stroke: '#0e7490', 'stroke-width': .8 }, g);
    columns(g, x + 8, y + d, w - 16, h - 6, 7);
    el('polygon', { points: `${x + 4},${y + d - h} ${x + w - 4},${y + d - h} ${x + w / 2},${y + d - h - 10}`, fill: '#e7e5e4', stroke: LINE, 'stroke-width': 1 }, g);
    for (let yy = y - h + 6; yy < y + d - h - 4; yy += 13) el('rect', { x: x + w - 2, y: yy, width: 6, height: 9, fill: '#fafaf9', stroke: '#a8a29e', 'stroke-width': .6 }, g); // side colonnade
    label(x + w / 2, y - h - 12, 'UNIVERSITY LIBRARY', '', '#1e3a8a');
  }

  // ===== academic row =====
  DRAW.english = () => { // English: red brick U-shape with a slate gabled roof, arched windows and a white cupola
    const g = G(), x = 120, y = 150, w = 150, d = 46, h = 26;
    block(g, x, y + 46, 34, 34, h, 'url(#brick)', '#475569', 'gable'); block(g, x + w - 34, y + 46, 34, 34, h, 'url(#brick)', '#475569', 'gable');
    block(g, x, y, w, d, h, 'url(#brick)', '#475569', 'gable');
    windows(g, x, y, w, d, h, { cols: 9, arch: true, c: '#fef3c7' });
    windows(g, x, y + 46, 34, 34, h, { cols: 2, arch: true, c: '#fef3c7' }); windows(g, x + w - 34, y + 46, 34, 34, h, { cols: 2, arch: true, c: '#fef3c7' });
    block(g, x + w / 2 - 8, y + 10, 16, 12, 44, '#f8fafc', '#94a3b8', 'flat'); dome(g, x + w / 2, y - 36, 9, '#e2e8f0');
    lawnTree(g, x + 60, y + 80); lawnTree(g, x + 90, y + 80);
    label(x + w / 2, y - h - 22, 'ENGLISH', '', '#3730a3');
  }
  DRAW.math = () => { // Math: a crisp white cube, a grid of windows and a glass pyramid skylight
    const g = G(), x = 330, y = 150, w = 110, d = 60, h = 36;
    block(g, x, y, w, d, h, '#e5e7eb', '#cbd5e1', 'flat');
    windows(g, x, y, w, d, h, { rows: 2, cols: 8, c: '#93c5fd' });
    const px = x + w / 2, py = y - h + d / 2;
    el('polygon', { points: `${px - 22},${py + 12} ${px + 22},${py + 12} ${px},${py - 14}`, fill: '#bae6fd', stroke: '#0369a1', 'stroke-width': 1.2 }, g);
    el('polygon', { points: `${px},${py - 14} ${px + 22},${py + 12} ${px + 6},${py + 12}`, fill: '#7dd3fc' }, g);
    txt(g, x + 18, y - h + 18, 'π', { style: 'font-size:16px;font-weight:900;fill:#1e40af' });
    label(x + w / 2, y - h - 12, 'MATH', '', '#3730a3');
  }
  DRAW.science = () => { // Science: labs with fume stacks, a rooftop greenhouse and solar panels
    const g = G(), x = 120, y = 290, w = 150, d = 66, h = 30;
    block(g, x, y, w, d, h, '#e2e8f0', '#94a3b8', 'flat');
    windows(g, x, y, w, d, h, { rows: 2, cols: 10, c: '#a7f3d0' });
    el('rect', { x: x + 8, y: y - h + 8, width: 58, height: 32, fill: '#bbf7d0', opacity: .85, stroke: '#15803d', 'stroke-width': 1.2 }, g);
    for (let i = 1; i < 5; i++) el('line', { x1: x + 8 + i * 11.6, y1: y - h + 8, x2: x + 8 + i * 11.6, y2: y - h + 40, stroke: '#15803d', 'stroke-width': .7 }, g);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) el('rect', { x: x + 80 + i * 21, y: y - h + 8 + j * 18, width: 18, height: 14, fill: '#1e3a8a', stroke: '#93c5fd', 'stroke-width': .8 }, g);
    for (const sx of [x + 18, x + 36, x + 54]) cyl(g, sx, y - h + 52, 4, 2, 14, '#9ca3af');
    label(x + w / 2, y - h - 12, 'SCIENCE', '', '#3730a3');
  }
  DRAW.engineering = () => { // Engineering: a workshop hall with a sawtooth glass roof, corrugated walls, a big gear and a wind turbine
    const g = G(), x = 330, y = 290, w = 170, d = 80, h = 32;
    wall(g, x, y, w, d, h, '#9ca3af');
    for (let i = 0; i < w; i += 6) el('line', { x1: x + i, y1: y + d - h, x2: x + i, y2: y + d, stroke: '#6b7280', 'stroke-width': .6 }, g);
    for (let i = 0; i < 6; i++) { const yy = y - h + i * (d / 6); el('rect', { x, y: yy, width: w, height: d / 6, fill: i % 2 ? '#64748b' : '#7dd3fc', stroke: LINE, 'stroke-width': .8 }, g); }
    el('rect', { x: x + 70, y: y + d - 22, width: 30, height: 22, fill: '#f59e0b', stroke: LINE, 'stroke-width': 1 }, g); // bay door
    for (let i = 0; i < 4; i++) el('line', { x1: x + 70, y1: y + d - 22 + i * 5.5, x2: x + 100, y2: y + d - 22 + i * 5.5, stroke: '#b45309', 'stroke-width': .8 }, g);
    const gx = x + 30, gy = y + d - 16;
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; el('rect', { x: gx + Math.cos(a) * 9 - 2.5, y: gy + Math.sin(a) * 9 - 2.5, width: 5, height: 5, fill: '#f97316' }, g); }
    el('circle', { cx: gx, cy: gy, r: 8, fill: '#f97316', stroke: LINE, 'stroke-width': .8 }, g); el('circle', { cx: gx, cy: gy, r: 3, fill: '#9ca3af' }, g);
    const tx = x + w + 18, ty = y + d;
    el('line', { x1: tx, y1: ty, x2: tx, y2: ty - 70, stroke: '#e5e7eb', 'stroke-width': 3 }, g);
    for (const a of [0, 2.094, 4.189]) el('line', { x1: tx, y1: ty - 70, x2: tx + Math.cos(a - 1.2) * 26, y2: ty - 70 + Math.sin(a - 1.2) * 26, stroke: '#f8fafc', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    el('circle', { cx: tx, cy: ty - 70, r: 3, fill: '#94a3b8' }, g);
    label(x + w / 2, y - h - 12, 'ENGINEERING WING', '', '#3730a3');
  }
  DRAW.observatory = () => { // Space observatory: a round tower with a silver dome and its slit open, on a grassy hill
    el('ellipse', { cx: 470, cy: 452, rx: 82, ry: 36, fill: '#a3b18a', opacity: .85 }, B);
    const g = G();
    cyl(g, 470, 458, 30, 11, 26, '#e2e8f0', '#cbd5e1');
    dome(g, 470, 428, 28, '#cbd5e1', { slit: true });
    el('line', { x1: 470, y1: 412, x2: 486, y2: 392, stroke: '#1e293b', 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    label(470, 490, 'SPACE OBSERVATORY', '', '#3730a3');
  }

  // ===== professional schools =====
  DRAW.business = () => { // Business: a glass tower on a podium, mirrored windows and a stock ticker band
    const g = G(), x = 110, y = 580, w = 160, d = 54, h = 16;
    block(g, x, y, w, d, h, '#cbd5e1', '#94a3b8', 'flat');
    windows(g, x, y, w, d, h, { cols: 12, c: '#60a5fa' });
    const tx = x + 14, ty = y - h + 6, tw = 66, td = 40, th = 72;
    block(g, tx, ty, tw, td, th, '#1d4ed8', '#1e3a8a', 'flat');
    windows(g, tx, ty, tw, td, th, { rows: 7, cols: 5, c: '#93c5fd' });
    el('polygon', { points: `${tx + 6},${ty + td - th + 4} ${tx + 22},${ty + td - th + 4} ${tx + 6},${ty + td - 20}`, fill: '#fff', opacity: .25 }, g);
    el('rect', { x: x + 90, y: y + d - h - 2, width: 66, height: 9, fill: '#0f172a' }, g);
    txt(g, x + 123, y + d - h + 5, '▲ +2.4%  ▲ +0.8%', { style: 'font-size:6.5px;font-weight:800;fill:#4ade80' });
    label(x + w / 2, ty - th - 12, 'BUSINESS SCHOOL', '', '#9d174d');
  }
  DRAW.medical = () => { // Medical: a white H-shaped hospital block, a red cross and a helipad on the roof
    const g = G(), x = 320, y = 590, w = 190, d = 70, h = 36;
    block(g, x, y - 14, 50, d + 14, h, '#f8fafc', '#e2e8f0', 'flat'); block(g, x + w - 50, y - 14, 50, d + 14, h, '#f8fafc', '#e2e8f0', 'flat');
    block(g, x + 50, y + 10, w - 100, d - 20, h - 8, '#f1f5f9', '#cbd5e1', 'flat');
    windows(g, x, y - 14, 50, d + 14, h, { rows: 2, cols: 3, c: '#7dd3fc' }); windows(g, x + w - 50, y - 14, 50, d + 14, h, { rows: 2, cols: 3, c: '#7dd3fc' });
    windows(g, x + 50, y + 10, w - 100, d - 20, h - 8, { rows: 2, cols: 6, c: '#7dd3fc' });
    el('rect', { x: x + 19, y: y - 14 - h + 22, width: 12, height: 34, fill: '#dc2626' }, g); el('rect', { x: x + 8, y: y - 14 - h + 33, width: 34, height: 12, fill: '#dc2626' }, g);
    const hx = x + w - 25, hy = y - 14 - h + 42; el('circle', { cx: hx, cy: hy, r: 18, fill: '#475569', stroke: '#facc15', 'stroke-width': 2 }, g);
    txt(g, hx, hy + 6, 'H', { style: 'font-size:17px;font-weight:900;fill:#facc15' });
    label(x + w / 2, y - 14 - h - 12, 'MEDICAL SCHOOL', '', '#9d174d');
  }
  DRAW.arts = () => { // Arts & Music: a wavy roof, a piano-key band along the front and a little outdoor stage
    const g = G(), x = 140, y = 708, w = 170, d = 52, h = 24;
    wall(g, x, y, w, d, h, '#fce7f3');
    for (let i = 0; i < 24; i++) el('rect', { x: x + i * (w / 24), y: y + d - h, width: w / 24, height: 10, fill: '#fff', stroke: '#1f2937', 'stroke-width': .6 }, g);
    for (let i = 0; i < 24; i++) if (![2, 6, 9, 13, 16, 20, 23].includes(i % 24)) el('rect', { x: x + i * (w / 24) + w / 48, y: y + d - h, width: w / 40, height: 6, fill: '#1f2937' }, g);
    el('path', { d: `M${x} ${y - h + d} L${x} ${y - h + 10} Q${x + w * .25} ${y - h - 12} ${x + w * .5} ${y - h + 8} T${x + w} ${y - h + 2} L${x + w} ${y - h + d} Z`, fill: '#db2777', stroke: LINE, 'stroke-width': 1.2 }, g);
    el('path', { d: `M${x + 6} ${y - h + 18} Q${x + w * .25} ${y - h} ${x + w * .5} ${y - h + 16} T${x + w - 6} ${y - h + 10}`, fill: 'none', stroke: '#f9a8d4', 'stroke-width': 3 }, g);
    txt(g, x + w * .5, y - h + 36, '♪ ♫', { style: 'font-size:15px;font-weight:900;fill:#fff' });
    label(x + w / 2, y - h - 22, 'ARTS & MUSIC', '', '#9d174d');
  }

  // ===== student life =====
  DRAW.commons = () => { // Campus Commons: a long dining hall, red gabled roof, tall glass front and a patio of umbrellas
    const g = G(), x = 620, y = 712, w = 150, d = 56, h = 28;
    block(g, x, y, w, d, h, 'url(#brick)', '#b91c1c', 'gable');
    el('rect', { x: x + 20, y: y + d - h + 4, width: w - 40, height: h - 6, fill: '#bae6fd', stroke: LINE, 'stroke-width': 1 }, g);
    for (let i = 1; i < 8; i++) el('line', { x1: x + 20 + i * (w - 40) / 8, y1: y + d - h + 4, x2: x + 20 + i * (w - 40) / 8, y2: y + d - 2, stroke: '#64748b', 'stroke-width': .8 }, g);
    for (let i = 0; i < 5; i++) { const ux = x + 12 + i * 31; el('circle', { cx: ux, cy: y + d + 18, r: 9, fill: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6'][i], stroke: LINE, 'stroke-width': .8 }, g); el('circle', { cx: ux, cy: y + d + 18, r: 2, fill: '#fff' }, g); }
    label(x + w / 2, y - h - 12, 'CAMPUS COMMONS · DINING', '', '#166534');
  }
  DRAW.study = () => { // Study hall: a small brick cottage, steep roof, chimney and a reading garden
    const g = G(), x = 830, y = 720, w = 100, d = 48, h = 22;
    block(g, x, y, w, d, h, 'url(#brick)', '#1f2937', 'gable');
    windows(g, x, y, w, d, h, { cols: 6, arch: true, c: '#fef9c3', skip: (r, k) => k === 2 || k === 3 });
    door(g, x + w / 2, y + d, 12, 14, '#14532d');
    block(g, x + 74, y - 4, 10, 8, 40, '#b45309', '#57534e');
    for (const bx of [x + 8, x + 40, x + 72]) el('rect', { x: bx, y: y + d + 8, width: 18, height: 5, rx: 1, fill: '#a16207' }, g);
    label(x + w / 2, y - h - 12, 'STUDY HALL', 'smaller library', '#166534', y + d + 28);
  }
  DRAW.health = () => { // Health center: a clean white clinic, green cross and an ambulance at the door
    const g = G(), x = 965, y = 672, w = 82, d = 42, h = 22;
    block(g, x, y, w, d, h, '#f8fafc', '#cbd5e1', 'flat');
    windows(g, x, y, w, d, h, { cols: 5, c: '#a5f3fc', skip: (r, k) => k === 2 });
    el('rect', { x: x + w / 2 - 5, y: y - h + 6, width: 10, height: 28, fill: '#16a34a' }, g); el('rect', { x: x + w / 2 - 14, y: y - h + 15, width: 28, height: 10, fill: '#16a34a' }, g);
    el('rect', { x: x - 26, y: y + d - 14, width: 24, height: 12, rx: 2, fill: '#fff', stroke: LINE, 'stroke-width': .8 }, g); el('rect', { x: x - 26, y: y + d - 9, width: 24, height: 3, fill: '#dc2626' }, g);
    label(x + w / 2, y - h - 12, 'HEALTH CENTER', '', '#0f766e');
  }
  DRAW.rec = () => { // Rec center: a broad gym with round skylights and a court out front
    const g = G(), x = 965, y = 752, w = 82, d = 46, h = 20;
    block(g, x, y, w, d, h, '#d1fae5', '#059669', 'flat');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) el('circle', { cx: x + 16 + i * 25, cy: y - h + 12 + j * 18, r: 6, fill: '#a7f3d0', stroke: '#065f46', 'stroke-width': .8 }, g);
    windows(g, x, y, w, d, h, { cols: 6, c: '#bbf7d0' });
    label(x + w / 2, y - h - 12, 'REC CENTER', '', '#047857');
  }
  txt(TOP, 955, 428, 'THE GIANT POND', { class: 'lbl', style: 'font-size:13px;fill:#075985;letter-spacing:2px' });

  // ===== housing: dorm towers built floor by floor =====
  function dorm(x, y, w, d, floors, built, name, sub, c) {
    const g = G(), fh = 22, h = built * fh;
    block(g, x, y, w, d, h, c, shade(c, .8), 'flat');
    for (let f = 0; f < built; f++) { const fy = y + d - (f + 1) * fh; for (let k = 0; k < 7; k++) { el('rect', { x: x + 6 + k * (w - 12) / 7, y: fy + 4, width: (w - 12) / 7 - 5, height: 9, fill: '#fef3c7', stroke: shade(c, .6), 'stroke-width': .6 }, g); el('rect', { x: x + 4 + k * (w - 12) / 7, y: fy + 14, width: (w - 12) / 7 - 1, height: 3, fill: '#e5e7eb' }, g); } }
    // unbuilt floors: scaffolding outline above the roof
    for (let f = built; f < floors; f++) { const fy = y + d - (f + 1) * fh; el('rect', { x, y: fy, width: w, height: fh, fill: 'none', stroke: '#a78bfa', 'stroke-width': 1.4, 'stroke-dasharray': '5 3' }, B); }
    if (built < floors) { const top = y + d - floors * fh; for (let k = 0; k <= 6; k++) el('line', { x1: x + k * w / 6, y1: y + d - h, x2: x + k * w / 6, y2: top, stroke: '#c4b5fd', 'stroke-width': 1 }, B); }
    cyl(g, x + w - 22, y - h + 26, 9, 4, 14, '#78716c'); // water tank
    label(x + w / 2, y + d - floors * fh - 12, name, sub, '#6d28d9', y + d + 15);
  }
  DRAW.fresh = () => dorm(1100, 590, 150, 76, 4, Math.max(1, floors('fresh')), 'FRESHMAN DORM', `${floors('fresh')} of 4 floors built`, '#c4b5fd');
  DRAW.upper = () => dorm(1300, 600, 170, 86, 5, Math.max(1, floors('upper')), 'UPPERCLASS DORM', `${floors('upper')} of 5 floors built`, '#a78bfa');
  { const g = el('g', {}, B); el('rect', { x: 1130, y: 720, width: 300, height: 50, rx: 6, fill: '#ede9fe', stroke: '#c4b5fd', 'stroke-width': 2 }, g); for (let i = 0; i < 6; i++) lawnTree(g, 1150 + i * 52, 745, .9); txt(TOP, 1280, 785, 'dorm courtyard', { class: 'sub' }); }

  // ===== athletics =====

  DRAW.football = () => { // college football stadium: bowl, press box, light towers and the donor suites
    const g = G();
    el('rect', { x: FS[0] - 160, y: FS[1] - 110, width: 320, height: 220, rx: 100, fill: '#9ca3af', stroke: '#4b5563', 'stroke-width': 3 }, g);
    el('rect', { x: FS[0] - 140, y: FS[1] - 92, width: 280, height: 184, rx: 84, fill: '#7f1d1d' }, g);
    for (let i = 0; i < 3; i++) el('rect', { x: FS[0] - 130 + i * 6, y: FS[1] - 82 + i * 6, width: 260 - i * 12, height: 164 - i * 12, rx: 76 - i * 6, fill: 'none', stroke: '#991b1b', 'stroke-width': 2 }, g);
    el('rect', { x: FS[0] - 100, y: FS[1] - 52, width: 200, height: 104, fill: '#16a34a', stroke: '#fff', 'stroke-width': 2 }, g);
    for (let i = 1; i < 10; i++) el('line', { x1: FS[0] - 100 + i * 20, y1: FS[1] - 52, x2: FS[0] - 100 + i * 20, y2: FS[1] + 52, stroke: '#ffffff88', 'stroke-width': 1.2 }, g);
    el('rect', { x: FS[0] - 100, y: FS[1] - 52, width: 16, height: 104, fill: '#7f1d1d', opacity: .8 }, g);
    el('rect', { x: FS[0] + 84, y: FS[1] - 52, width: 16, height: 104, fill: '#1e3a8a', opacity: .8 }, g);
    block(g, FS[0] - 70, FS[1] - 126, 140, 14, 14, '#e5e7eb', '#475569'); // press box over the home stands
    el('rect', { x: FS[0] - 66, y: FS[1] - 124, width: 132, height: 6, fill: '#93c5fd' }, g);
    el('rect', { x: FS[0] - 60, y: FS[1] - 104, width: 120, height: 12, rx: 3, fill: '#facc15', stroke: '#a16207', 'stroke-width': 1 }, g);
    if (look.donors) txt(g, FS[0], FS[1] - 95, 'DONOR SUITES', { style: 'font-size:8.5px;font-weight:900;fill:#713f12' });
    for (const [lx, ly] of [[-150, -100], [150, -100], [-150, 100], [150, 100]]) { el('line', { x1: FS[0] + lx, y1: FS[1] + ly, x2: FS[0] + lx, y2: FS[1] + ly - 36, stroke: '#64748b', 'stroke-width': 3 }, g); el('rect', { x: FS[0] + lx - 10, y: FS[1] + ly - 44, width: 20, height: 9, fill: '#fef9c3', stroke: '#64748b', 'stroke-width': 1.2 }, g); }
    el('rect', { x: FS[0] - 30, y: FS[1] + 88, width: 60, height: 18, fill: '#111827', stroke: '#64748b', 'stroke-width': 1.5 }, g); // scoreboard
    txt(g, FS[0], FS[1] + 101, 'HOME 21 · 14', { style: 'font-size:8px;font-weight:900;fill:#fbbf24' });
    label(FS[0], FS[1] - 152, '★ COLLEGE FOOTBALL STADIUM', venueSub('football'), '#b45309', FS[1] - 172);
  }

  DRAW.basketball = () => { // basketball arena: a ribbed oval dome over the court, entrance canopy
    const g = G();
    cyl(g, BA[0], BA[1] + 20, 95, 50, 18, '#c2410c', '#ea580c');
    el('ellipse', { cx: BA[0], cy: BA[1] + 2, rx: 88, ry: 46, fill: '#fb923c', stroke: LINE, 'stroke-width': 1.2 }, g);
    for (let i = -3; i <= 3; i++) el('path', { d: `M${BA[0] + i * 26} ${BA[1] + 2 - Math.sqrt(Math.max(0, 1 - (i * 26 / 88) ** 2)) * 46} Q${BA[0] + i * 20} ${BA[1] + 2} ${BA[0] + i * 26} ${BA[1] + 2 + Math.sqrt(Math.max(0, 1 - (i * 26 / 88) ** 2)) * 46}`, fill: 'none', stroke: '#c2410c', 'stroke-width': 1.4 }, g);
    el('ellipse', { cx: BA[0], cy: BA[1] + 2, rx: 40, ry: 20, fill: '#fdba74', stroke: '#c2410c', 'stroke-width': 1.2 }, g);
    el('circle', { cx: BA[0], cy: BA[1] + 2, r: 9, fill: '#ea580c', stroke: '#1f2937', 'stroke-width': 1 }, g);
    el('path', { d: `M${BA[0] - 9} ${BA[1] + 2} h18 M${BA[0]} ${BA[1] - 7} v18`, stroke: '#1f2937', 'stroke-width': 1 }, g);
    el('rect', { x: BA[0] - 22, y: BA[1] + 62, width: 44, height: 10, fill: '#1e293b' }, g); sign(g, BA[0], BA[1] + 67, 'ARENA', '#1e293b', '#fb923c', 7);
    label(BA[0], BA[1] - 62, '★ BASKETBALL ARENA', venueSub('basketball'), '#b45309', BA[1] + 88);
  }
  DRAW.aquatics = () => { // aquatics center: a vaulted glass roof over the pool and a diving tower
    const g = G(), x = 1360, y = 372, w = 160, d = 84, h = 22;
    wall(g, x, y, w, d, h, '#e0f2fe');
    windows(g, x, y, w, d, h, { cols: 12, c: '#7dd3fc' });
    el('rect', { x, y: y - h, width: w, height: d, fill: '#0ea5e9', stroke: LINE, 'stroke-width': 1.2 }, g);
    for (let i = 1; i < 6; i++) el('line', { x1: x + 8, y1: y - h + i * d / 6, x2: x + w - 8, y2: y - h + i * d / 6, stroke: '#e0f2fe', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, g);
    el('path', { d: `M${x} ${y - h + d} L${x} ${y - h + 6} Q${x + w / 2} ${y - h - 22} ${x + w} ${y - h + 6} L${x + w} ${y - h + d} Z`, fill: '#e0f2fe', opacity: .35, stroke: '#38bdf8', 'stroke-width': 1.5 }, g);
    for (let i = 1; i < 8; i++) el('line', { x1: x + i * w / 8, y1: y - h + d, x2: x + i * w / 8, y2: y - h + 6 - Math.sin(i / 8 * Math.PI) * 14, stroke: '#38bdf8', 'stroke-width': 1 }, g);
    block(g, x + w - 20, y - h + 20, 10, 10, 26, '#94a3b8', '#e5e7eb'); // diving tower
    label(x + w / 2, y - h - 26, 'AQUATICS CENTER', '', '#0369a1');
  }


    // every building: drawn in colour when built, greyed out with its price when not
    for (const id of Object.keys(DRAW)) {
      const built = look.built ? look.built(id) : true;
      cur = el('g', built ? { filter: 'url(#sh)' } : { filter: 'url(#gray)', opacity: 0.8 }, B);
      DRAW[id]();
      cur = null;
      const p = !built && look.price?.(id);
      if (p) {
        const bx = BOX[id] || [0, 0, 0, 0], cx = (bx[0] + bx[2]) / 2, cy = (bx[1] + bx[3]) / 2 + 4, w = p.length * 7.4 + 18;
        el('rect', { x: cx - w / 2, y: cy - 12, width: w, height: 20, rx: 10, fill: 'rgba(255,251,235,.95)', stroke: '#a16207', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, TOP);
        txt(TOP, cx, cy + 3, p, { style: 'font-size:11.5px;font-weight:900;fill:#78350f' });
      }
    }
  // ---------- title and legend ----------
  el('rect', { x: 40, y: 22, width: 470, height: 58, rx: 10, fill: 'url(#wood)', filter: 'url(#sh)' }, TOP);
  txt(TOP, 275, 63, 'CITY UNIVERSITY', { class: 'ttl' });
  const LG = el('g', {}, TOP);
  el('rect', { x: 1215, y: 830, width: 0, height: 0 }, LG);
  const lg = [['#c7d2fe', 'Academic row'], ['#fbcfe8', 'Professional schools'], ['#d9f99d', 'The Lawn'], ['#bbf7d0', 'Student life'], ['#e9d5ff', 'Housing'], ['#fed7aa', 'Athletics'], ['#e7e5e4', 'Front gate']];
  el('rect', { x: 1300, y: 880, width: 280, height: 86, rx: 8, fill: '#fffbeb', stroke: '#a16207', 'stroke-width': 2, filter: 'url(#sh)', opacity: .96 }, LG);
  lg.forEach(([c, n], i) => { const x = 1312 + (i % 2) * 135, y = 896 + Math.floor(i / 2) * 18; el('rect', { x, y: y - 9, width: 14, height: 12, rx: 2, fill: c, stroke: '#78716c' }, LG); txt(LG, x + 20, y + 1, n, { 'text-anchor': 'start', style: 'font-size:10.5px;font-weight:700;fill:#44403c' }); });
  el('circle', { cx: 1460, cy: 950, r: 3.4, fill: '#3b82f6', stroke: '#1f2937', 'stroke-width': .6 }, LG); txt(LG, 1468, 954, 'student', { 'text-anchor': 'start', style: 'font-size:10px;fill:#44403c' });
  el('circle', { cx: 1520, cy: 950, r: 6, fill: '#7c2d12', stroke: '#fff', 'stroke-width': 2 }, LG); txt(LG, 1530, 954, 'staff', { 'text-anchor': 'start', style: 'font-size:10px;fill:#44403c' });
  txt(TOP, 1440, 1085, '★ = a venue of its own, opened from the University', { style: 'font-size:11px;font-weight:700;fill:#365314' });

  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = 1600 * scale; c.height = 1100 * scale; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c); };
    img.onerror = fail;
    img.src = url;
  });
}
