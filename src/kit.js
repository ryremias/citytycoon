import * as THREE from 'three';

// Skyways USA palette plus a few theme colors.
export const C = {
  sky: 0xbfe3f2, water: 0x8fd3ee, sand: 0xf4e3b5, grass: 0x8fbf6a, grassDark: 0x7aae58,
  slate: 0x4a5563, concrete: 0xd9dde3, paper: 0xfffdf7, cream: 0xf4efe2, ink: 0x2f3b4a,
  green: 0x3cb371, greenDark: 0x2a9459, gold: 0xf2c94c, orange: 0xf4a52a, red: 0xe5484d,
  redDark: 0xb4232a, blue: 0x2f80ed, glass: 0x9fd8f5, purple: 0x9b51e0, pink: 0xed93b1,
  adobe: 0xf3c99a, terracotta: 0xc7643a, roofRed: 0xc4383d, wood: 0x9a6236, woodLight: 0xc89b6a,
  tan: 0xe9c27a, steel: 0x8a94a3, white: 0xffffff, leaf: 0x3cb371, leafDark: 0x2a9459, trunk: 0x8a5a33,
};

const INK = 0x2f3b4a;
const LOCK_EDGE = 0x8a93a0;

function toGrey(hex) {
  const c = new THREE.Color(hex);
  const s = {};
  c.getRGB(s, THREE.SRGBColorSpace);
  const l = 0.299 * s.r + 0.587 * s.g + 0.114 * s.b;
  const v = 0.6 + 0.3 * l;
  return new THREE.Color().setRGB(v, v * 1.01, v * 1.045, THREE.SRGBColorSpace);
}

const matCache = new Map();
export function mat(hex, locked = false, opts = {}) {
  const key = `${hex}|${locked}|${opts.side || 0}|${opts.emissive || 0}`;
  if (!matCache.has(key)) {
    const m = new THREE.MeshLambertMaterial({
      color: locked ? toGrey(hex) : hex,
      flatShading: true,
      side: opts.side || THREE.FrontSide,
    });
    if (opts.emissive && !locked) m.emissive = new THREE.Color(opts.emissive);
    matCache.set(key, m);
  }
  return matCache.get(key);
}

const edgeMats = {
  false: new THREE.LineBasicMaterial({ color: INK }),
  true: new THREE.LineBasicMaterial({ color: LOCK_EDGE }),
};

export function makeKit(locked = false) {
  let tagging = 0; // inside a k.S.* call: the part is never touched again, so it may be merged (see bake.js bakeTagged)
  const add = (g, geo, color, x, y, z, { edges = true, side, emissive } = {}) => {
    const m = new THREE.Mesh(geo, mat(color, locked, { side, emissive }));
    if (tagging) m.userData.st = 1;
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), edgeMats[locked]));
    g.add(m);
    return m;
  };

  const kit = {
    locked,
    add,
    // y is the bottom of the shape for box / cyl / cone / prism.
    box: (g, w, h, d, color, x = 0, y = 0, z = 0, o) => add(g, new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o),
    cyl: (g, rt, rb, h, color, x = 0, y = 0, z = 0, seg = 8, o) =>
      add(g, new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y + h / 2, z, o),
    cone: (g, r, h, color, x = 0, y = 0, z = 0, seg = 6, o) => add(g, new THREE.ConeGeometry(r, h, seg), color, x, y + h / 2, z, o),
    // Gabled roof: ridge runs along x, triangle ends face +x / -x.
    prism: (g, w, h, d, color, x = 0, y = 0, z = 0, o) => {
      const s = new THREE.Shape();
      s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);
      geo.translate(-w / 2, 0, 0);
      return add(g, geo, color, x, y, z, o);
    },
    dome: (g, r, color, x = 0, y = 0, z = 0, seg = 10, o) =>
      add(g, new THREE.SphereGeometry(r, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2), color, x, y, z, o),
    ball: (g, r, color, x = 0, y = 0, z = 0, o) => add(g, new THREE.IcosahedronGeometry(r, 0), color, x, y, z, o),
    mesh: (g, geo, color, x = 0, y = 0, z = 0, o) => add(g, geo, color, x, y, z, o),
    flag: (g, w, h, color, x, y, z) => {
      const m = add(g, new THREE.PlaneGeometry(w, h), color, x, y, z, { edges: false, side: THREE.DoubleSide });
      m.castShadow = false;
      return m;
    },
    tree: (g, x, z, s = 1, y = 0) => {
      kit.cyl(g, 0.16 * s, 0.22 * s, 0.9 * s, C.trunk, x, y, z, 6);
      kit.cone(g, 1.0 * s, 1.6 * s, C.leaf, x, y + 0.7 * s, z, 7);
      kit.cone(g, 0.72 * s, 1.3 * s, C.leafDark, x, y + 1.5 * s, z, 7);
    },
    bush: (g, x, z, s = 1) => kit.ball(g, 0.55 * s, C.leaf, x, 0.4 * s, z),
    cactus: (g, x, z, s = 1) => {
      kit.cyl(g, 0.38 * s, 0.3 * s, 0.45 * s, C.terracotta, x, 0, z, 8);
      kit.cyl(g, 0.2 * s, 0.22 * s, 1.5 * s, C.greenDark, x, 0.45 * s, z, 6);
      kit.cyl(g, 0.12 * s, 0.12 * s, 0.6 * s, C.greenDark, x + 0.3 * s, 1.1 * s, z, 6);
      kit.cyl(g, 0.12 * s, 0.12 * s, 0.5 * s, C.greenDark, x - 0.3 * s, 0.9 * s, z, 6);
    },
    // A sign board whose front (+z) face shows text (only drawn when unlocked).
    sign: (g, text, w, h, x, y, z, opts = {}) => {
      const m = kit.box(g, w, h, 0.18, opts.bg ? parseInt(opts.bg.slice(1), 16) : C.paper, x, y, z);
      if (!locked) {
        const face = textMaterial(text, { ...opts, aspect: w / h });
        const base = m.material;
        m.material = [base, base, base, base, face, base];
      }
      return m;
    },
  };
  // the same helpers, for parts whose result is thrown away: fixed scenery that can be merged into fewer draws
  kit.S = {};
  for (const [name, fn] of Object.entries(kit)) if (typeof fn === 'function' && name !== 'sign' && name !== 'add') kit.S[name] = (...a) => { tagging++; try { return fn(...a); } finally { tagging--; } };
  return kit;
}

export function textMaterial(text, { bg = '#fffdf7', fg = '#2f3b4a', aspect = 4, weight = 700 } = {}) {
  const h = 128, w = Math.round(h * aspect);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 80;
  ctx.font = `${weight} ${size}px Fredoka, sans-serif`;
  while (ctx.measureText(text).width > w * 0.86 && size > 20) {
    size -= 4;
    ctx.font = `${weight} ${size}px Fredoka, sans-serif`;
  }
  ctx.fillText(text, w / 2, h / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: tex });
}

// Deterministic random numbers so the city looks the same every load.
export function rng(seed = 1) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// "Who does what" rows for a venue's side panel: [job, who]. who '' = you do it on your own (slowly),
// who starting with '!' = nobody covers it unless you click it yourself
export function whoRows(list) {
  // rows of [job, who]: who is a staff name (green), '' for nobody yet (red), or '!text' (red, with that text)
  return list.map(([job, by]) => `<div class="who ${by && by[0] !== '!' ? 'staff' : 'none'}"><span>${job}</span><b>${!by ? 'Nobody yet' : by[0] === '!' ? by.slice(1) : by}</b></div>`).join('');
}
