import * as THREE from 'three';
import { box } from '../../shared/helpers.js';
import { FM, fmat, building, wallOf, roofOf } from '../../shared/build.js';
import { createHerd } from '../../shared/animals.js';

const water = fmat(0x5b6b3a, { roughness: 0.25, metalness: 0.1 });
const bank = fmat(0x8a6a45, { roughness: 1 });
const dome = fmat(0x3d4a3f, { roughness: 0.6 });

export const swineTypes = {
  piggery: {
    label: 'Piggery', group: 'Swine', marker: true, height: 4.5, paint: true, wallH: 1.1,
    dims: { w: 44, d: 6, h: 2.6, pens: 12, heads: 60 }, footprint: (d) => [d.w, d.d],
    info: 'Pig house with pens either side of a center aisle, low walls and an open top for airflow. Set the number of pens and pigs; water and manure sizing use the headcount.',
    build(g, d, it) {
      // Roof on posts, low perimeter wall so the pens stay airy and visible.
      building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it, FM.wallGray), roof: roofOf(it), open: true });
      const wall = wallOf(it, FM.wallGray), wh = 1.1;
      box(g, [d.w, wh, 0.15], wall, [0, wh / 2, -d.d / 2]);
      box(g, [d.w, wh, 0.15], wall, [0, wh / 2, d.d / 2]);
      [-1, 1].forEach((s) => box(g, [0.15, wh, d.d], wall, [(s * d.w) / 2, wh / 2, 0]));
      box(g, [d.w, 0.08, d.d], FM.concrete, [0, 0.04, 0]);
      // Pens in two rows either side of a 1.2 m aisle.
      const aisle = 1.2, perRow = Math.max(1, Math.ceil((d.pens || 1) / 2)), penL = d.w / perRow, penD = (d.d - aisle) / 2;
      const pens = [];
      [-1, 1].forEach((s) => {
        const zc = s * (aisle / 2 + penD / 2);
        box(g, [d.w, 0.9, 0.08], FM.steel, [0, 0.45, s * (aisle / 2)]);
        for (let k = 0; k < perRow; k++) {
          const x0 = -d.w / 2 + k * penL;
          if (k) box(g, [0.08, 0.9, penD], FM.steel, [x0, 0.45, zc]);
          if (pens.length < (d.pens || 1)) pens.push([x0 + 0.4, x0 + penL - 0.4, zc - penD / 2 + 0.35, zc + penD / 2 - 0.35]);
        }
      });
      let k = 0;
      const herd = createHerd(g, 'pig', d.heads || 0, () => { const p = pens[k++ % pens.length]; return [p[0] + Math.random() * (p[1] - p[0]), p[2] + Math.random() * (p[3] - p[2])]; },
        (x, z) => pens.some((p) => x > p[0] && x < p[1] && z > p[2] && z < p[3]));
      return { animate: herd.animate };
    },
  },
  lagoon: {
    label: 'Waste lagoon', group: 'Swine', marker: true, height: 1.5,
    dims: { w: 20, d: 12 }, footprint: (d) => [d.w + 3, d.d + 3],
    info: 'Settling pond for pig-house washwater and manure. Keep it downhill and downwind of the houses and well away from the well.',
    build(g, d) {
      box(g, [d.w + 3, 0.6, d.d + 3], bank, [0, 0.3, 0]);
      const w = new THREE.Mesh(new THREE.BoxGeometry(d.w, 0.06, d.d), water);
      w.position.y = 0.62; g.add(w);
    },
  },
  biogasDigester: {
    label: 'Biogas digester', group: 'Swine', marker: true, height: 3.5,
    dims: { size: 6 }, footprint: (d) => [d.size + 1, d.size + 1],
    info: 'Dome digester that turns pig manure into gas for cooking or a generator, plus liquid fertilizer. Size it from the daily manure (Livestock tab).',
    build(g, d) {
      const r = d.size / 2;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.4, r + 0.5, 0.5, 32), FM.concrete);
      ring.position.y = 0.25; ring.castShadow = ring.receiveShadow = true; g.add(ring);
      const top = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), dome);
      top.scale.y = 0.55; top.position.y = 0.5; top.castShadow = true; g.add(top);
      box(g, [0.2, 1.2, 0.2], FM.steel, [r * 0.3, 0.5 + r * 0.55, 0]);
    },
  },
};
