import * as THREE from 'three';
import { V, box } from '../shared/helpers.js';
import { FM, pad, road, building, fence } from '../shared/build.js';

// Farm-wide item types: buildings, utilities, access and trees.
// Every type builds itself centered on (0, 0, 0) in its own group; length runs along local X.
const wd = (d) => [d.w, d.d];
const zoneBox = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
});

export const siteTypes = {
  // ---------- buildings ----------
  guardhouse: {
    label: 'Guardhouse / quarters', group: 'Buildings', marker: true, height: 4.5,
    dims: { w: 8, d: 6 }, footprint: wd,
    info: 'Caretaker quarters and office by a gate, so whoever comes in is checked and logged.',
    build: (g, d) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: 3, roof: FM.roofRust }),
  },
  feedStore: {
    label: 'Feed storage', group: 'Buildings', marker: true, height: 5.5,
    dims: { w: 10, d: 7 }, footprint: wd,
    info: 'Dry, raised feed storage near a gate so feed trucks never drive past the animal houses.',
    build: (g, d) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: 4, wall: FM.wallGray }),
  },
  compostShed: {
    label: 'Manure / compost shed', group: 'Buildings', marker: true, height: 4.5,
    dims: { w: 10, d: 6 }, footprint: wd,
    info: 'Roofed shed where manure is composted between flocks or herds.',
    build: (g, d) => { building(g, { x: 0, z: 0, w: d.w, d: d.d, h: 3, open: true }); pad(g, 0, 0, d.w - 1, d.d - 1, FM.compost, 0.1); },
  },
  building: {
    label: 'Other building', group: 'Buildings', marker: true, height: 4.5,
    dims: { w: 10, d: 6 }, footprint: wd,
    info: 'A general building. Rename it and set its size in the editor.',
    build: (g, d) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: 3 }),
  },

  // ---------- utilities ----------
  waterTank: {
    label: 'Elevated water tank', group: 'Utilities', marker: true, height: 9.5,
    footprint: () => [3.6, 3.6],
    info: 'Elevated tank that gives gravity pressure to the drinker lines and a buffer if the pump or power stops.',
    build: (g) => {
      const th = 6;
      [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].forEach(([a, b]) => box(g, [0.2, th, 0.2], FM.steel, [a, th / 2, b]));
      box(g, [3.6, 0.2, 3.6], FM.steel, [0, th, 0]);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 2.6, 32), FM.water);
      t.position.y = th + 1.4; t.castShadow = true; g.add(t);
    },
  },
  pumpHouse: {
    label: 'Deep well + pump house', group: 'Utilities', marker: true, height: 3.6,
    dims: { w: 3.5, d: 3 }, footprint: wd,
    info: 'Well pump that fills the water tanks. Running it on solar during the day saves the batteries.',
    build: (g, d) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: 2.5, wall: FM.wallGray }),
  },
  solarRow: {
    label: 'Solar panel row', group: 'Utilities', marker: false, height: 2,
    dims: { length: 20 }, footprint: (d) => [d.length, 2.4],
    info: 'Ground-mounted solar row tilted about 15° toward the south. Add or lengthen rows to match the fan, light and pump load.',
    build: (g, d) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(d.length, 0.05, 2.2), FM.solar);
      p.position.y = 1.35; p.rotation.x = 0.26; p.castShadow = true; g.add(p);
      for (let x = -d.length / 2 + 1; x <= d.length / 2 - 0.9; x += 4) {
        box(g, [0.08, 1.7, 0.08], FM.steel, [x, 0.85, -0.7]);
        box(g, [0.08, 1.0, 0.08], FM.steel, [x, 0.5, 0.7]);
      }
    },
  },
  batteryRoom: {
    label: 'Battery + inverter room', group: 'Utilities', marker: true, height: 4.5,
    dims: { w: 6, d: 4 }, footprint: wd,
    info: 'Stores solar power for night lighting and fans.',
    build: (g, d) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: 3, roof: FM.roofWhite }),
  },
  generator: {
    label: 'Backup generator', group: 'Utilities', marker: true, height: 3.8,
    dims: { w: 5, d: 4 }, footprint: wd,
    info: 'Takes over during long cloudy spells or outages. Keep it away from the houses for noise and fumes.',
    build: (g, d) => { building(g, { x: 0, z: 0, w: d.w, d: d.d, h: 2.8, open: true }); box(g, [2.2, 1.3, 1.1], FM.genset, [0, 0.65, 0]); },
  },
  pipeRun: {
    label: 'Water pipe', group: 'Utilities', marker: false, flat: true, height: 0.5,
    dims: { length: 20 }, footprint: (d) => [d.length, 0.6],
    info: 'Water supply line. Lengthen and turn pieces to connect tanks to houses.',
    build: (g, d) => road(g, [-d.length / 2, 0], [d.length / 2, 0], 0.12, FM.pipe, 0.12),
  },

  // ---------- access ----------
  roadSegment: {
    label: 'Road', group: 'Access', marker: false, flat: true, height: 0.3,
    dims: { length: 20, width: 5 }, footprint: (d) => [d.length, d.width],
    info: 'Gravel road piece. Set its length and width, and turn it to join other pieces.',
    build: (g, d) => road(g, [-d.length / 2, 0], [d.length / 2, 0], d.width, FM.gravel),
  },
  gravelPad: {
    label: 'Gravel pad / parking', group: 'Access', marker: true, flat: true, height: 1,
    dims: { w: 9, d: 9 }, footprint: wd,
    info: 'Gravel area for parking, loading or a work yard.',
    build: (g, d) => pad(g, 0, 0, d.w, d.d, FM.gravel),
  },
  vehicleDip: {
    label: 'Vehicle disinfection dip', group: 'Access', marker: false, flat: true, height: 0.5,
    dims: { w: 5, d: 4.4 }, footprint: wd,
    info: 'Shallow disinfectant bath that every vehicle rolls through at a gate.',
    build: (g, d) => pad(g, 0, 0, d.w, d.d, FM.dip, 0.08),
  },
  gatePosts: {
    label: 'Gate', group: 'Access', marker: true, flat: true, height: 3,
    dims: { width: 8 }, footprint: (d) => [1, d.width + 1],
    info: 'Gate in a fence. Line it up with a fence gap and a road.',
    build: (g, d) => [-1, 1].forEach((s) => box(g, [0.4, 2.2, 0.4], FM.wallGray, [0, 1.1, (s * d.width) / 2])),
  },
  fenceRun: {
    label: 'Fence', group: 'Access', marker: false, flat: true, height: 1.8,
    dims: { length: 20 }, footprint: (d) => [d.length, 0.5],
    info: 'Post-and-wire fence piece. Lengthen and turn pieces to fence off a zone.',
    build: (g, d) => fence(g, [[-d.length / 2, 0], [d.length / 2, 0]], { closed: false, spacing: 4, height: 1.8 }),
  },

  // ---------- zones you draw ----------
  zone: {
    label: 'Zone', group: 'Zones', hidden: true, marker: false, flat: true, noTint: true, height: 0.4,
    dims: { points: [[-10, -10], [10, -10], [10, 10], [-10, 10]] },
    footprint: (d) => { const b = zoneBox(d.points); return [b.x1 - b.x0, b.z1 - b.z0]; },
    center: (d) => { const b = zoneBox(d.points); return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; },
    outlinePts: (d) => d.points,
    info: 'An area you drew and named.',
    build(g, d, item) {
      const color = new THREE.Color(item?.color || '#2f9e6b');
      const shape = new THREE.Shape(d.points.map(([x, z]) => new THREE.Vector2(x, -z)));
      const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }));
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = 0.22;
      fill.renderOrder = 1;
      g.add(fill);
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(d.points.map(([x, z]) => V(x, 0.3, z))),
        new THREE.LineBasicMaterial({ color }));
      g.add(line);
      return { fill, line };
    },
  },

  // ---------- nature ----------
  tree: {
    label: 'Tree', group: 'Nature', marker: false, pooled: true, height: 5,
    dims: { size: 5 }, footprint: (d) => [d.size * 1.1, d.size * 1.1],
    info: 'A tree. Trees from the satellite image were placed where tree crowns show; move, add or remove them freely.',
  },
};

