import * as THREE from 'three';
import { ZONES, px } from '../../config/site.js';
import { V } from '../../shared/helpers.js';

// Planned cattle corral: a dashed outline only, until the corral is designed.
export function buildCattleZone(scene) {
  const ring = ZONES.cattle.corralPx.map(px);
  const pts = [...ring, ring[0]].map(([x, z]) => V(x, 0.3, z));
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 3, gapSize: 2 }),
  );
  line.computeLineDistances();
  scene.add(line);
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color: 0xc58a3a, transparent: true, opacity: 0.28, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.2;
  scene.add(fill);
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  return [['Future cattle corral', V(cx, 3, cz),
    'Placeholder for the cattle corral you plan to build later. I put it in the open strip by the southeast road, far from the poultry. Tell me where it really goes and how many head, and it will be modeled.']];
}
