import * as THREE from 'three';
import { V, box } from '../shared/helpers.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FM, pad, road, building, fence, wallOf, roofOf } from '../shared/build.js';

// Farm-wide item types: buildings, utilities, access and trees.
// Every type builds itself centered on (0, 0, 0) in its own group; length runs along local X.
const wd = (d) => [d.w, d.d];

// Shared bits for lines you draw (roads, pipes, fences): points are [x, z] in the item's own space.
const lineBox = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
});
// A thin box along every segment, so only the line itself can be clicked.
function lineHit(pts, width, height) {
  const parts = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 0.01) continue;
    const g = new THREE.BoxGeometry(len + width, height, Math.max(width, 1.5));
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(-(z2 - z1), x2 - x1)));
    g.translate((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
    parts.push(g);
  }
  return parts.length ? mergeGeometries(parts) : new THREE.BoxGeometry(1, height, 1);
}
const lineType = (extra) => ({
  marker: false, flat: true, draw: 'open', noTint: true, openOutline: true,
  footprint: (d) => { const b = lineBox(d.points); return [Math.max(b.x1 - b.x0, 0.5), Math.max(b.z1 - b.z0, 0.5)]; },
  center: (d) => { const b = lineBox(d.points); return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; },
  outlinePts: (d) => d.points,
  ...extra,
});
export const lineLength = (pts) => pts.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const zoneBox = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
});

export const siteTypes = {
  // ---------- buildings ----------
  guardhouse: {
    label: 'Guardhouse / quarters', group: 'Buildings', marker: true, height: 4.5,
    dims: { w: 8, d: 6, h: 3 }, paint: true, footprint: wd,
    info: 'Caretaker quarters and office by a gate, so whoever comes in is checked and logged.',
    build: (g, d, it) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it), roof: roofOf(it, FM.roofRust) }),
  },
  feedStore: {
    label: 'Feed storage', group: 'Buildings', marker: true, height: 5.5,
    dims: { w: 10, d: 7, h: 4 }, paint: true, footprint: wd,
    info: 'Dry, raised feed storage near a gate so feed trucks never drive past the animal houses.',
    build: (g, d, it) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it, FM.wallGray), roof: roofOf(it) }),
  },
  compostShed: {
    openSides: true,
    label: 'Manure / compost shed', group: 'Buildings', marker: true, height: 4.5,
    dims: { w: 10, d: 6, h: 3 }, paint: true, footprint: wd,
    info: 'Roofed shed where manure is composted between flocks or herds.',
    build: (g, d, it) => { building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it), roof: roofOf(it), open: true }); pad(g, 0, 0, d.w - 1, d.d - 1, FM.compost, 0.1); },
  },
  building: {
    label: 'Other building', group: 'Buildings', marker: true, height: 4.5,
    dims: { w: 10, d: 6, h: 3 }, paint: true, footprint: wd,
    info: 'A general building. Rename it and set its size in the editor.',
    build: (g, d, it) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it), roof: roofOf(it) }),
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
    dims: { w: 3.5, d: 3, h: 2.5 }, paint: true, footprint: wd,
    info: 'Well pump that fills the water tanks. Running it on solar during the day saves the batteries.',
    build: (g, d, it) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it, FM.wallGray), roof: roofOf(it) }),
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
    dims: { w: 6, d: 4, h: 3 }, paint: true, footprint: wd,
    info: 'Stores solar power for night lighting and fans.',
    build: (g, d, it) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it), roof: roofOf(it, FM.roofWhite) }),
  },
  generator: {
    openSides: true,
    label: 'Backup generator', group: 'Utilities', marker: true, height: 3.8,
    dims: { w: 5, d: 4, h: 2.8 }, paint: true, footprint: wd,
    info: 'Takes over during long cloudy spells or outages. Keep it away from the houses for noise and fumes.',
    build: (g, d, it) => { building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it), roof: roofOf(it), open: true }); box(g, [2.2, 1.3, 1.1], FM.genset, [0, 0.65, 0]); },
  },
  pipeRun: {
    hidden: true,
    label: 'Water pipe', group: 'Utilities', marker: false, flat: true, height: 0.5,
    dims: { length: 20 }, footprint: (d) => [d.length, 0.6],
    info: 'Water supply line. Lengthen and turn pieces to connect tanks to houses.',
    build: (g, d) => road(g, [-d.length / 2, 0], [d.length / 2, 0], 0.12, FM.pipe, 0.12),
  },

  // ---------- lines you draw ----------
  roadPath: lineType({
    label: 'Road', group: 'Access', height: 0.3,
    dims: { points: [[-10, 0], [10, 0]], width: 4 },
    info: 'Gravel road. Click points to draw it; drag the white handles to bend it, or drag a small handle to add a bend.',
    hitGeometry: (d) => lineHit(d.points, d.width, 0.3),
    build(g, d) {
      for (let i = 0; i < d.points.length - 1; i++) road(g, d.points[i], d.points[i + 1], d.width, FM.gravel);
      d.points.forEach(([x, z]) => {
        const j = new THREE.Mesh(new THREE.CylinderGeometry(d.width / 2, d.width / 2, 0.06, 20), FM.gravel);
        j.position.set(x, 0.07, z); j.receiveShadow = true; g.add(j);
      });
    },
  }),
  pipePath: lineType({
    label: 'Water pipe', group: 'Utilities', height: 0.5,
    dims: { points: [[-10, 0], [10, 0]] },
    info: 'Water supply line from a tank or pump to where it is used.',
    hitGeometry: (d) => lineHit(d.points, 0.4, 0.5),
    build(g, d) { for (let i = 0; i < d.points.length - 1; i++) road(g, d.points[i], d.points[i + 1], 0.14, FM.pipe, 0.12); },
  }),
  fencePath: lineType({
    label: 'Fence', group: 'Access', height: 1.8,
    dims: { points: [[-10, 0], [10, 0]] },
    info: 'Post-and-wire fence. Draw it point by point, around a zone or along a boundary.',
    hitGeometry: (d) => lineHit(d.points, 0.6, 1.8),
    build(g, d) { fence(g, d.points, { closed: false, spacing: 4, height: 1.8 }); },
  }),

  // ---------- access ----------
  roadSegment: {
    hidden: true,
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
    hidden: true,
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

  // ---------- survey ----------
  spotHeight: {
    label: 'Spot height', group: 'Survey', marker: false, flat: true, noTint: true, height: 2,
    dims: { elev: 10 }, footprint: () => [1.5, 1.5],
    info: 'A surveyed ground elevation. Place three or more, then turn on Terrain in Layers to see slopes, contours and where water drains.',
    build(g, d) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), FM.steel);
      stake.position.y = 0.8; g.add(stake);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.03), new THREE.MeshStandardMaterial({ color: 0xff6a00 }));
      flag.position.set(0.3, 1.45, 0); g.add(flag);
    },
  },

  note: {
    label: 'Map note', group: 'Survey', marker: true, height: 3.4, noTint: true,
    footprint: () => [1.5, 1.5],
    info: 'A pinned note. Give it a name and write the details in Notes; it shows in the Farm marker list for anyone you share the plan with.',
    build(g, d, it) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3, 6), FM.steel);
      pole.position.y = 1.5; g.add(pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshStandardMaterial({ color: it?.color || 0xe0392b, roughness: 0.4 }));
      head.position.y = 3.2; head.castShadow = true; g.add(head);
    },
  },

  // ---------- nature ----------
  tree: {
    label: 'Tree', group: 'Nature', marker: false, pooled: true, height: 5,
    dims: { size: 5 }, footprint: (d) => [d.size * 1.1, d.size * 1.1],
    info: 'A tree. Trees from the satellite image were placed where tree crowns show; move, add or remove them freely.',
  },
};

