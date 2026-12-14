import * as THREE from 'three';
import { HOUSE as H, D, FLOCK } from '../../config/poultry.js';
import { M } from '../../shared/materials.js';

// One instanced bird per head, spread evenly over both beds with a little jitter.
export function buildFlock(house) {
  const N = FLOCK.heads;
  const birds = [];
  const perSide = Math.ceil(N / 2);
  const cols = Math.round(Math.sqrt(perSide * D.bedLength / D.bedWidth));
  const rows = Math.ceil(perSide / cols);
  const dx = D.bedLength / cols, dz = (D.bedWidth - 0.45) / rows;
  for (let i = 0; i < N; i++) {
    const s = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    const c = k % cols, r = Math.floor(k / cols);
    birds.push([
      -D.bedLength / 2 + (c + 0.5) * dx + (Math.random() - 0.5) * dx * 0.8,
      s * (D.bedInner + 0.25 + (r + 0.5) * dz + (Math.random() - 0.5) * dz * 0.8),
      Math.random() * Math.PI * 2,
    ]);
  }

  const body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), M.bird, N);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), M.bird, N);
  const comb = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), M.comb, N);
  [body, head, comb].forEach((m) => { m.castShadow = m.receiveShadow = true; house.add(m); });

  const chick = new THREE.Color(0xf6d96b), white = new THREE.Color(0xffffff);
  const dummy = new THREE.Object3D(), fwd = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function grow(day) {
    const k = (day - 1) / (FLOCK.days - 1), s = 0.33 + 0.67 * k;
    M.bird.color.copy(chick).lerp(white, Math.min(1, (day - 1) / 12));
    birds.forEach(([x, z, r], i) => {
      const rx = 0.15 * s, ry = 0.12 * s, rz = 0.19 * s, y = H.bedHeight + 0.085 + ry;
      dummy.rotation.set(0, r, 0);
      dummy.position.set(x, y, z);
      dummy.scale.set(rx, ry, rz);
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);
      fwd.set(0, 0, 1).applyAxisAngle(up, r);
      dummy.position.set(x + fwd.x * rz * 0.85, y + ry * 0.75, z + fwd.z * rz * 0.85);
      dummy.scale.setScalar(0.07 * s + 0.015);
      dummy.updateMatrix();
      head.setMatrixAt(i, dummy.matrix);
      dummy.position.y += 0.075 * s + 0.01;
      dummy.scale.set(0.02 * s + 0.005, 0.035 * s + 0.005, 0.03 * s + 0.005);
      dummy.updateMatrix();
      comb.setMatrixAt(i, dummy.matrix);
    });
    [body, head, comb].forEach((m) => (m.instanceMatrix.needsUpdate = true));
    comb.visible = day > 10;
  }

  return { grow, count: N };
}
