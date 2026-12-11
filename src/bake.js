import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Merge the static meshes under `root` into one mesh per material, so a building made of 200 boxes draws in a
// handful of calls instead of 200 (and the same again for its shadow). Anything in `skip`, or under it, is left
// alone (flags that wave, things that move). The merged meshes are added to `root`, in its own space.
const shapeCache = new Map();
export function bakeStatic(root, skip = []) {
  const skipSet = new Set(skip), holds = new Set(); // holds: parents of skipped things, kept so those keep their place
  for (const o of skip) for (let p = o.parent; p && p !== root; p = p.parent) holds.add(p);
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map();
  const ok = o => {
    for (let p = o; p; p = p.parent) {
      if (!p.visible || skipSet.has(p) || p.userData.act || p.userData.keep) return false;
      if (p === root) return true;
    }
    return false;
  };
  root.traverse(o => {
    const line = o.isLineSegments;
    if (!(o.isMesh || line) || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences || !ok(o)) return;
    if (o.material.colorWrite === false || o.material.transparent && o.material.opacity < 0.05) return; // click targets stay clickable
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
    // small sets (a person's body) repeat a lot: the merged shape is made once and shared
    let ck = null;
    if (list.length <= 24) {
      const parts = [];
      for (const o of list) {
        const pg = o.isLineSegments ? o.parent?.geometry : o.geometry;
        if (!pg?.parameters) { parts.length = 0; break; }
        m.multiplyMatrices(inv, o.matrixWorld);
        parts.push((o.isLineSegments ? 'E' : '') + pg.type + JSON.stringify(pg.parameters) + m.elements.map(v => Math.round(v * 1000)).join(','));
      }
      if (parts.length) ck = parts.join('|');
    }
    const hit = ck && shapeCache.get(ck);
    if (hit) {
      const src = list[0], mesh = src.isLineSegments ? new THREE.LineSegments(hit, src.material) : new THREE.Mesh(hit, src.material);
      mesh.castShadow = src.castShadow; mesh.receiveShadow = src.receiveShadow; mesh.renderOrder = src.renderOrder;
      mesh.name = 'baked';
      root.add(mesh);
      list.forEach(o => gone.add(o));
      continue;
    }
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
    if (ck && shapeCache.size < 4000) shapeCache.set(ck, merged);
    const src = list[0], mesh = src.isLineSegments ? new THREE.LineSegments(merged, src.material) : new THREE.Mesh(merged, src.material);
    mesh.castShadow = src.castShadow; mesh.receiveShadow = src.receiveShadow; mesh.renderOrder = src.renderOrder;
    mesh.name = 'baked';
    root.add(mesh);
    list.forEach(o => gone.add(o));
  }
  // take the merged parts out; anything else still hanging under one moves up first, where it stays put
  const parents = new Set();
  for (const o of gone) if (o.parent && o.parent !== root) parents.add(o.parent);
  for (const o of gone) for (const c of [...o.children]) if (!gone.has(c)) root.attach(c);
  for (const o of gone) { o.parent?.remove(o); removed++; }
  // groups emptied by the merge are dropped too (never one that was empty before, or one asked to stay)
  for (let p of parents) while (p && p !== root && p.isGroup && !p.children.length && !skipSet.has(p) && !p.userData.keep && !gone.has(p)) { const up = p.parent; up?.remove(p); p = up; }
  return removed;
}

// Merge, inside each group, the parts made with the kit's static helpers (k.S.*) into one mesh per material, added
// to that same group. Groups keep their identity, so moving, hiding or clearing a group still works; only parts
// nobody holds a reference to are merged. Cheap to call again: a group is only touched when it gains new parts.
const _m = new THREE.Matrix4();
export function bakeTagged(root) {
  const byParent = new Map();
  root.traverse(o => {
    if (!o.userData.st || !o.isMesh || !o.visible || Array.isArray(o.material) || o.userData.act) return;
    const p = o.parent;
    if (!p || p.userData.keep) return;
    if (o.children.some(c => !c.isLineSegments)) return;
    (byParent.get(p) || byParent.set(p, []).get(p)).push(o);
  });
  let n = 0;
  for (const [p, list] of byParent) {
    if (list.length < 2) continue;
    const buckets = new Map();
    const put = (key, o, matrix, line) => { (buckets.get(key) || buckets.set(key, { line, src: o, parts: [] }).get(key)).parts.push([o.geometry, matrix.clone()]); };
    for (const o of list) {
      if (o.material.colorWrite === false) continue;
      o.updateMatrix();
      const names = Object.keys(o.geometry.attributes).sort().join(',');
      put(`M|${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${names}|${o.renderOrder}`, o, o.matrix, false);
      for (const c of o.children) { c.updateMatrix(); put(`L|${c.material.uuid}|${c.renderOrder}`, c, _m.multiplyMatrices(o.matrix, c.matrix), true); }
    }
    for (const b of buckets.values()) {
      const geos = b.parts.map(([g0, mx]) => {
        const g = g0.index ? g0.toNonIndexed() : g0.clone();
        g.clearGroups();
        for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
        g.applyMatrix4(mx);
        if (!b.line && mx.determinant() < 0) flip(g);
        return g;
      });
      const merged = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
      if (geos.length > 1) geos.forEach(g => g.dispose());
      if (!merged) continue;
      const src = b.src, mesh = b.line ? new THREE.LineSegments(merged, src.material) : new THREE.Mesh(merged, src.material);
      if (!b.line) { mesh.castShadow = src.castShadow; mesh.receiveShadow = src.receiveShadow; }
      mesh.renderOrder = src.renderOrder; mesh.name = 'baked';
      p.add(mesh);
    }
    for (const o of list) if (o.material.colorWrite !== false) { p.remove(o); n++; }
  }
  return n;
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
