import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Merge the static meshes under `root` into one mesh per material, so a building made of 200 boxes draws in a
// handful of calls instead of 200 (and the same again for its shadow). Anything in `skip`, or under it, is left
// alone (flags that wave, things that move). The merged meshes are added to `root`, in its own space.
export function bakeStatic(root, skip = []) {
  const skipSet = new Set(skip), holds = new Set(); // holds: parents of skipped things, kept so those keep their place
  for (const o of skip) for (let p = o.parent; p && p !== root; p = p.parent) holds.add(p);
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map();
  const ok = o => {
    for (let p = o; p; p = p.parent) {
      if (!p.visible || skipSet.has(p)) return false;
      if (p === root) return true;
    }
    return false;
  };
  root.traverse(o => {
    const line = o.isLineSegments;
    if (!(o.isMesh || line) || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences || !ok(o)) return;
    const g = o.geometry, names = Object.keys(g.attributes).sort().join(',');
    if (!g.attributes.position || Object.keys(g.morphAttributes).length || holds.has(o)) return;
    const key = `${line ? 'L' : 'M'}|${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${names}|${o.renderOrder}`;
    (buckets.get(key) || buckets.set(key, []).get(key)).push(o);
  });
  const m = new THREE.Matrix4();
  let removed = 0;
  const gone = new Set();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.clearGroups(); // a box's per-face groups mean nothing with one material
      g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
      if (!o.isLineSegments && o.matrixWorld.determinant() < 0) flip(g); // a mirrored part would turn inside out
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach(g => g.dispose());
    if (!merged) continue;
    const src = list[0], mesh = src.isLineSegments ? new THREE.LineSegments(merged, src.material) : new THREE.Mesh(merged, src.material);
    mesh.castShadow = src.castShadow; mesh.receiveShadow = src.receiveShadow; mesh.renderOrder = src.renderOrder;
    mesh.name = 'baked';
    root.add(mesh);
    list.forEach(o => gone.add(o));
  }
  // take the merged parts out; anything else still hanging under one moves up first, where it stays put
  for (const o of gone) for (const c of [...o.children]) if (!gone.has(c)) root.attach(c);
  for (const o of gone) { o.parent?.remove(o); removed++; }
  // groups left with nothing in them are dropped too
  const empty = [];
  root.traverse(o => { if (o !== root && o.isGroup && !o.children.length) empty.push(o); });
  empty.forEach(o => o.parent?.remove(o));
  return removed;
}

// swap the winding of each triangle in a non-indexed geometry
function flip(g) {
  for (const a of Object.values(g.attributes)) {
    const s = a.itemSize, arr = a.array;
    for (let i = 0; i < a.count; i += 3) for (let k = 0; k < s; k++) {
      const t = arr[(i + 1) * s + k]; arr[(i + 1) * s + k] = arr[(i + 2) * s + k]; arr[(i + 2) * s + k] = t;
    }
  }
}
