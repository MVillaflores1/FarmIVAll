import * as THREE from 'three';
import { HOUSE as H, D } from '../../config/poultry.js';
import { cutPlane } from '../../shared/helpers.js';

// Particles: teal cross breeze through the sides, coral warm air rising out the ridge vent.
export function buildAirflow(group) {
  const P = 1100;
  const pos = new Float32Array(P * 3), col = new Float32Array(P * 3), type = [];
  const cool = new THREE.Color(0x18b394), warm = new THREE.Color(0xff7a45);
  const span = D.length - 1, edge = D.hw + 2.5;

  function seed(i, first) {
    const j = i * 3;
    pos[j] = -span / 2 + Math.random() * span;
    if (type[i] === 0) {
      pos[j + 1] = H.bedHeight + 0.3 + Math.random() * (H.eave - H.bedHeight - 0.5);
      pos[j + 2] = first ? -edge + Math.random() * edge * 2 : -edge - Math.random() * 2;
    } else {
      pos[j + 1] = first ? 1 + Math.random() * (H.ridge - 0.6) : 1 + Math.random() * 1.2;
      pos[j + 2] = -D.hw + 1 + Math.random() * (D.hw - 1) * 2;
    }
  }
  for (let i = 0; i < P; i++) {
    type[i] = i < P * 0.62 ? 0 : 1;
    seed(i, true);
    const c = type[i] ? warm : cool;
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // Round dots, fixed pixel size so particles near the camera don't balloon.
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(16, 16, 14, 0, Math.PI * 2);
  g.fill();
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 4, sizeAttenuation: false, map: new THREE.CanvasTexture(c), alphaTest: 0.5,
    vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, clippingPlanes: [cutPlane],
  }));
  group.add(points);

  // curtainFraction 0 = fully open, 1 = fully lowered.
  function update(dt, curtainFraction) {
    const open = 1 - curtainFraction * 0.95;
    for (let i = 0; i < P; i++) {
      const j = i * 3;
      if (type[i] === 0) {
        pos[j + 2] += dt * 2.2 * open;
        pos[j + 1] += Math.sin(pos[j + 2] * 0.8 + i) * dt * 0.15;
        if (pos[j + 2] > edge + 0.5) seed(i, false);
      } else {
        pos[j + 1] += dt * 0.9;
        pos[j + 2] *= 1 - dt * 0.35;
        if (pos[j + 1] > H.ridge + 1.2) seed(i, false);
      }
    }
    geo.attributes.position.needsUpdate = true;
  }

  return { points, update };
}
