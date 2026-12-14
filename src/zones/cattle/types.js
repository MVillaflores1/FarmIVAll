import * as THREE from 'three';
import { box } from '../../shared/helpers.js';
import { FM, building, fence, wallOf, roofOf } from '../../shared/build.js';

export const cattleTypes = {
  corral: {
    label: 'Cattle corral', group: 'Cattle', marker: true, height: 3,
    dims: { w: 40, d: 25 }, footprint: (d) => [d.w, d.d],
    info: 'Fenced corral for the cattle. Size it to the herd; add a cattle shed for shade and a water tank nearby.',
    build(g, d) {
      const x = d.w / 2, z = d.d / 2;
      fence(g, [[-x, -z], [x, -z], [x, z], [-x, z]], { spacing: 3, height: 1.6 });
      const fill = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.d),
        new THREE.MeshBasicMaterial({ color: 0xc58a3a, transparent: true, opacity: 0.3, depthWrite: false }));
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = 0.15;
      g.add(fill);
      box(g, [3, 0.6, 0.8], FM.concrete, [x - 3, 0.3, z - 2]);   // water trough
    },
  },
  cattleShed: {
    openSides: true,
    label: 'Cattle shed', group: 'Cattle', marker: true, height: 5,
    dims: { w: 20, d: 8, h: 3.5 }, paint: true, footprint: (d) => [d.w, d.d],
    info: 'Open-sided roof for shade and rain cover, with room for feed troughs.',
    build: (g, d, it) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it), roof: roofOf(it), open: true }),
  },
};
