import * as THREE from 'three';
import { makeKit, textMaterial } from './kit.js';

// A General Store branch kiosk, built inside the venue that hosts it: a small cart with a striped awning, a sign and
// souvenirs on the counter. It shows once the kiosk is bought at the General Store, and its clerk stands behind it once hired.
const kit = makeKit();
const STRIPE = [0xf472b6, 0xfffdf7];
const GOODS = [0x60a5fa, 0xf59e0b, 0x22c55e, 0xdc2626, 0xa855f7];

export function branchKiosk(game, id, { x = 0, z = 0, y = 0, rot = 0, scale = 1 } = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = rot; g.scale.setScalar(scale);
  // the counter, open toward +z
  kit.box(g, 2.0, 0.95, 0.85, 0x0f766e, 0, 0, 0);
  kit.box(g, 2.1, 0.08, 0.95, 0xfffdf7, 0, 0.95, 0);
  // souvenirs on the counter
  for (let i = 0; i < 5; i++) kit.box(g, 0.24, 0.18 + (i % 2) * 0.12, 0.24, GOODS[i], -0.76 + i * 0.38, 1.03, 0.08, { edges: false });
  // four posts and a striped awning
  for (const [px, pz] of [[-0.95, -0.38], [0.95, -0.38], [-0.95, 0.38], [0.95, 0.38]]) kit.cyl(g, 0.04, 0.04, 1.25, 0xe5e7eb, px, 1.03, pz, 6, { edges: false });
  for (let i = 0; i < 6; i++) kit.box(g, 0.38, 0.1, 1.15, STRIPE[i % 2], -0.95 + 0.38 * i, 2.28, 0, { edges: false });
  // the sign on top
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), textMaterial('GIFTS', { bg: '#0f766e', fg: '#fffdf7', aspect: 4 }));
  sign.position.set(0, 2.62, 0.02); g.add(sign);
  const back = sign.clone(); back.rotation.y = Math.PI; back.position.z = -0.02; g.add(back);
  // the clerk behind the counter
  const clerk = new THREE.Group();
  kit.cyl(clerk, 0.2, 0.24, 0.85, 0x1e3a8a, 0, 0, 0, 8, { edges: false });
  kit.cyl(clerk, 0.24, 0.26, 0.6, 0xf472b6, 0, 0.8, 0, 8, { edges: false });
  kit.ball(clerk, 0.2, 0xf1c27d, 0, 1.6, 0, { edges: false });
  clerk.position.set(0, 0, -0.75);
  g.add(clerk);
  const own = () => game.state.giftshop?.kiosks?.[id];
  // call from the venue's update or enter: shows the kiosk once it is bought, and the clerk once one is hired
  function sync() {
    const k = own();
    g.visible = !!k?.own;
    clerk.visible = !!k?.clerk;
    if (clerk.visible) clerk.rotation.y = Math.sin(performance.now() / 900) * 0.25;
  }
  sync();
  return { g, sync };
}
