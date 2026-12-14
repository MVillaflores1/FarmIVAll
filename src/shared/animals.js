// Simple animated livestock: instanced bodies that wander inside their pen or paddock.
import * as THREE from 'three';

const KINDS = {
  pig: { body: [0.55, 0.32, 0.32], head: 0.2, y: 0.38, speed: 0.35, colors: [0xf2b8ae, 0xe9a89c, 0xf5c4b8, 0x6b4a3a] },
  cow: { body: [1.05, 0.62, 0.48], head: 0.3, y: 0.95, speed: 0.45, colors: [0x7a4b2a, 0x2b2622, 0xeee6d8, 0x9c6a3c, 0x5a3a22] },
};

// region(): a random [x, z] inside the area; inside(x, z): whether a point is still in it.
export function createHerd(parent, kind, count, region, inside) {
  const K = KINDS[kind], n = Math.max(0, Math.min(Math.round(count), 400));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), mat, Math.max(n, 1));
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), mat, Math.max(n, 1));
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x3a2a20 }), Math.max(n, 1));
  [body, head, legs].forEach((m) => { m.count = n; m.castShadow = true; m.frustumCulled = false; parent.add(m); });
  const c = new THREE.Color();
  const herd = Array.from({ length: n }, (_, i) => {
    const [x, z] = region();
    body.setColorAt(i, c.setHex(K.colors[i % K.colors.length]));
    head.setColorAt(i, c);
    return { x, z, a: Math.random() * Math.PI * 2, v: 0, t: Math.random() * 3 };
  });
  if (n) { body.instanceColor.needsUpdate = true; head.instanceColor.needsUpdate = true; }
  const d = new THREE.Object3D();
  function draw() {
    herd.forEach((h, i) => {
      d.position.set(h.x, K.y, h.z); d.rotation.set(0, h.a, 0); d.scale.set(K.body[2], K.body[1], K.body[0]); d.updateMatrix(); body.setMatrixAt(i, d.matrix);
      const fx = Math.sin(h.a) * K.body[0] * 0.95, fz = Math.cos(h.a) * K.body[0] * 0.95;
      d.position.set(h.x + fx, K.y + K.body[1] * 0.35, h.z + fz); d.scale.setScalar(K.head); d.updateMatrix(); head.setMatrixAt(i, d.matrix);
      d.position.set(h.x, K.y / 2, h.z); d.scale.set(K.body[2] * 1.2, K.y, K.body[0] * 1.3); d.updateMatrix(); legs.setMatrixAt(i, d.matrix);
    });
    [body, head, legs].forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }
  draw();
  return {
    count: n,
    // Wander: walk a while, stop and graze, turn away from fences.
    animate(dt) {
      if (!n) return;
      herd.forEach((h) => {
        h.t -= dt;
        if (h.t <= 0) { h.v = Math.random() < 0.45 ? 0 : K.speed * (0.6 + Math.random() * 0.8); h.a += (Math.random() - 0.5) * 2; h.t = 1.5 + Math.random() * 4; }
        if (!h.v) return;
        const nx = h.x + Math.sin(h.a) * h.v * dt, nz = h.z + Math.cos(h.a) * h.v * dt;
        if (inside(nx, nz)) { h.x = nx; h.z = nz; } else { h.a += Math.PI * (0.6 + Math.random() * 0.8); }
      });
      draw();
    },
  };
}

// Point-in-polygon for [x, z] rings.
export function inPolygon(x, z, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
export function randomInPolygon(ring) {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  for (let k = 0; k < 200; k++) { const x = x0 + Math.random() * (x1 - x0), z = z0 + Math.random() * (z1 - z0); if (inPolygon(x, z, ring)) return [x, z]; }
  return [(x0 + x1) / 2, (z0 + z1) / 2];
}
