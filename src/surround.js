import * as THREE from 'three';

// The world around a venue: grass, a sidewalk, a street, trees and a few houses, so a building you step into
// doesn't float in an empty colour. Kept cheap: a handful of draw calls (trees and houses are instanced), no shadows.
const rng = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const mat = c => new THREE.MeshLambertMaterial({ color: c });

// box: the venue's footprint (x/z) and its floor height (y)
export function addSurroundings(scene, box, seed = 7) {
  const g = new THREE.Group();
  g.name = 'surround';
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const hw = (box.max.x - box.min.x) / 2, hd = (box.max.z - box.min.z) / 2;
  const y = box.min.y;
  const flat = (w, d, color, x, z, dy) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + dy, z); m.receiveShadow = true;
    g.add(m); return m;
  };
  flat(380, 380, 0x8fbf6a, cx, cz, -0.06);                       // grass
  const pad = 2.6;
  flat(hw * 2 + pad * 2, hd * 2 + pad * 2, 0xe3e6ea, cx, cz, -0.04); // sidewalk round the building
  // streets along the two sides facing the camera, with dashed lines
  const rw = 5, rz = cz + hd + pad + rw / 2, rx = cx + hw + pad + rw / 2;
  flat(380, rw, 0x4b5563, cx, rz, -0.03);
  flat(rw, 380, 0x4b5563, rx, cz, -0.031);
  const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 0.18), mat(0xf8fafc), 120);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2)), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 60; i++) { // dashes every 5 units, ±150 round the venue
    dashes.setMatrixAt(i, m4.compose(new THREE.Vector3(cx - 150 + i * 5, y - 0.02, rz), q, one));
    dashes.setMatrixAt(60 + i, m4.compose(new THREE.Vector3(rx, y - 0.021, cz - 150 + i * 5), q2, one));
  }
  g.add(dashes);
  flat(380, 1.6, 0xe3e6ea, cx, rz + rw / 2 + 0.8, -0.035); // the far sidewalks
  flat(1.6, 380, 0xe3e6ea, rx + rw / 2 + 0.8, cz, -0.036);

  // trees and houses scattered round, clear of the building and the streets
  const rand = rng(seed);
  const free = (x, z, r) => !(Math.abs(x - cx) < hw + pad + r && Math.abs(z - cz) < hd + pad + r)
    && Math.abs(z - rz) > rw / 2 + 1.6 + r && Math.abs(x - rx) > rw / 2 + 1.6 + r;
  const spots = [];
  const place = (n, r, near, far) => {
    const out = [];
    for (let t = 0; out.length < n && t < n * 30; t++) {
      const a = rand() * Math.PI * 2, d = near + rand() * (far - near);
      const x = cx + Math.cos(a) * (hw + d), z = cz + Math.sin(a) * (hd + d);
      if (!free(x, z, r) || spots.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < (s.r + r) ** 2)) continue;
      const s = { x, z, r }; spots.push(s); out.push(s);
    }
    return out;
  };
  const houses = place(14, 2.6, 6, 30);
  const colors = [0xf4efe2, 0xfde68a, 0xbfdbfe, 0xfecaca, 0xd9f99d, 0xe9d5ff].map(c => new THREE.Color(c));
  const roofs = [0xc4383d, 0x475569, 0x9a6236, 0x2f80ed].map(c => new THREE.Color(c));
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 2.4, 3.2), mat(0xffffff), houses.length);
  const roof = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 1.5, 4), mat(0xffffff), houses.length);
  houses.forEach((h, i) => {
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * Math.PI, 0));
    const sc = 0.8 + rand() * 0.5, s = new THREE.Vector3(sc, sc, sc);
    body.setMatrixAt(i, m4.compose(new THREE.Vector3(h.x, y + 1.2 * sc, h.z), rot, s));
    roof.setMatrixAt(i, m4.compose(new THREE.Vector3(h.x, y + (2.4 + 0.75) * sc, h.z), rot.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 4, 0))), s));
    body.setColorAt(i, colors[i % colors.length]); roof.setColorAt(i, roofs[i % roofs.length]);
  });
  g.add(body, roof);
  const trees = place(70, 1.1, 2.5, 45);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.24, 1, 6), mat(0x8a5a33), trees.length);
  const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(1.1, 2.6, 7), mat(0xffffff), trees.length);
  const greens = [0x3cb371, 0x2a9459, 0x4caf50].map(c => new THREE.Color(c));
  trees.forEach((t, i) => {
    const sc = 0.8 + rand() * 0.6, s = new THREE.Vector3(sc, sc, sc), q0 = new THREE.Quaternion();
    trunk.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, y + 0.5 * sc, t.z), q0, s));
    crown.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, y + (1 + 1.3) * sc, t.z), q0, s));
    crown.setColorAt(i, greens[i % greens.length]);
  });
  g.add(trunk, crown);
  g.traverse(o => { o.castShadow = false; o.updateMatrix(); o.matrixAutoUpdate = false; }); // nothing here moves
  g.updateMatrixWorld(true);
  scene.add(g);
  scene.background = new THREE.Color(0xbfe3f2);
  return g;
}

// the footprint of a venue scene: every mesh in it, ignoring very thin or far-flung things
export function footprint(scene) {
  const box = new THREE.Box3(), b = new THREE.Box3();
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh || !o.visible || o.parent?.name === 'surround') return;
    b.setFromObject(o);
    if (b.isEmpty() || Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 200) return;
    box.union(b);
  });
  return box;
}
