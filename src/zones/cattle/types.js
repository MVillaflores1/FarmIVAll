import * as THREE from 'three';
import { box } from '../../shared/helpers.js';
import { FM, fmat, building, fence, wallOf, roofOf } from '../../shared/build.js';
import { createHerd, inPolygon, randomInPolygon } from '../../shared/animals.js';

const grass = new THREE.MeshBasicMaterial({ color: 0x5fae3a, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
const waterMat = fmat(0x3a7bd5, { roughness: 0.2 });
const pBox = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
});

export const cattleTypes = {
  corral: {
    label: 'Cattle corral', group: 'Cattle', marker: true, height: 3,
    dims: { w: 40, d: 25, heads: 10 }, footprint: (d) => [d.w, d.d],
    info: 'Fenced corral for handling and holding cattle. Set the headcount; water and manure sizing use it.',
    build(g, d) {
      const x = d.w / 2, z = d.d / 2;
      fence(g, [[-x, -z], [x, -z], [x, z], [-x, z]], { spacing: 3, height: 1.6 });
      const fill = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.d),
        new THREE.MeshBasicMaterial({ color: 0xc58a3a, transparent: true, opacity: 0.3, depthWrite: false }));
      fill.rotation.x = -Math.PI / 2; fill.position.y = 0.15; g.add(fill);
      box(g, [3, 0.6, 0.8], FM.concrete, [x - 3, 0.3, z - 2]);   // water trough
      const herd = createHerd(g, 'cow', d.heads || 0, () => [(Math.random() - 0.5) * (d.w - 4), (Math.random() - 0.5) * (d.d - 4)],
        (px, pz) => Math.abs(px) < x - 1.5 && Math.abs(pz) < z - 1.5);
      return { animate: herd.animate };
    },
  },
  paddock: {
    label: 'Paddock (pasture)', group: 'Cattle', marker: true, draw: 'closed', height: 1.6, flat: true, openOutline: false,
    dims: { points: [[-30, -20], [30, -20], [30, 20], [-30, 20]], heads: 8 },
    footprint: (d) => { const b = pBox(d.points); return [b.x1 - b.x0, b.z1 - b.z0]; },
    center: (d) => { const b = pBox(d.points); return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; },
    outlinePts: (d) => d.points,
    info: 'Fenced pasture for grazing. Draw it corner by corner and set the headcount to see the stocking rate. Split pasture into several paddocks to rotate grazing.',
    build(g, d) {
      fence(g, d.points, { spacing: 4, height: 1.5 });
      const f = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(d.points.map(([x, z]) => new THREE.Vector2(x, -z)))), grass);
      f.rotation.x = -Math.PI / 2; f.position.y = 0.18; g.add(f);
      const herd = createHerd(g, 'cow', d.heads || 0, () => randomInPolygon(d.points), (x, z) => inPolygon(x, z, d.points));
      return { animate: herd.animate };
    },
  },
  cattleShed: {
    openSides: true,
    label: 'Cattle shed', group: 'Cattle', marker: true, height: 5,
    dims: { w: 20, d: 8, h: 3.5 }, paint: true, footprint: (d) => [d.w, d.d],
    info: 'Open-sided roof for shade and rain cover, with room for feed troughs.',
    build: (g, d, it) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it), roof: roofOf(it), open: true }),
  },
  waterTrough: {
    label: 'Water trough', group: 'Cattle', marker: false, height: 1,
    dims: { w: 3, d: 0.8 }, footprint: (d) => [d.w, d.d],
    info: 'Concrete trough. Put one in every paddock or corral, fed from a tank by a water pipe.',
    build(g, d) {
      box(g, [d.w, 0.6, d.d], FM.concrete, [0, 0.3, 0]);
      box(g, [d.w - 0.2, 0.04, d.d - 0.2], waterMat, [0, 0.58, 0]);
    },
  },
};
