import * as THREE from 'three';
import { V, beam } from './helpers.js';

// Site-level material: not affected by the house cutaway.
export const fmat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...opts });

export const FM = {
  wall: fmat(0xe9e4d8),
  wallGray: fmat(0xb8b4aa),
  roofGI: fmat(0xa7adb3, { metalness: 0.55, roughness: 0.45, side: THREE.DoubleSide }),
  roofWhite: fmat(0xf1f1ee, { side: THREE.DoubleSide }),
  roofRust: fmat(0xb5643c, { side: THREE.DoubleSide }),
  steel: fmat(0x5b6168, { metalness: 0.5, roughness: 0.5 }),
  door: fmat(0x3d3a36),
  gravel: fmat(0xcbbf9f, { roughness: 1 }),
  concrete: fmat(0xc9c5bb, { roughness: 1 }),
  dip: fmat(0x4f9bd6, { roughness: 0.2 }),
  fence: fmat(0x6e6a62),
  wire: fmat(0x9a9890, { metalness: 0.4 }),
  water: fmat(0x1c5fae, { roughness: 0.5 }),
  pipe: fmat(0x3a7bd5),
  solar: fmat(0x1b3558, { metalness: 0.4, roughness: 0.25 }),
  genset: fmat(0xf2b705, { roughness: 0.5 }),
  dark: fmat(0x2b2f33),
  compost: fmat(0x5e4630, { roughness: 1 }),
};

// Flat ground overlays draw on top of the map without fighting it for depth.
[FM.gravel, FM.concrete, FM.dip, FM.compost].forEach((m) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

// Per-item paint: a material like the default but in the item's chosen color (cached per color).
const paintCache = new Map();
function painted(base, color) {
  const key = base.uuid + color;
  if (!paintCache.has(key)) { const m = base.clone(); m.color.set(color); paintCache.set(key, m); }
  return paintCache.get(key);
}
export const wallOf = (item, base = FM.wall) => (item?.wallColor ? painted(base, item.wallColor) : base);
export const roofOf = (item, base = FM.roofGI) => (item?.roofColor ? painted(base, item.roofColor) : base);

const shadow = (m) => { m.castShadow = m.receiveShadow = true; return m; };

// Flat pad on the ground: roads, parking, yards.
export function pad(parent, x, z, w, d, material, y = 0.04) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), material);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Road strip between two [x, z] points.
export function road(parent, a, b, width, material, y = 0.07) {
  const m = beam(parent, V(a[0], y, a[1]), V(b[0], y, b[1]), width, 0.06, material);
  m.castShadow = false;
  return m;
}

// Simple gable-roofed building. Length runs along local X; ry rotates it.
export function building(parent, { x, z, w, d, h = 3, wall = FM.wall, roof = FM.roofGI, ry = 0, open = false }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  g.updateMatrixWorld(true);
  if (open) {
    const posts = [];
    for (let px = -w / 2; px <= w / 2 + 0.01; px += Math.max(3, w / Math.ceil(w / 4))) posts.push(px);
    posts.forEach((px) => [-d / 2, d / 2].forEach((pz) => {
      const p = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, h, 0.15), FM.steel));
      p.position.set(px, h / 2, pz);
      g.add(p);
    }));
  } else {
    const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall));
    body.position.y = h / 2;
    g.add(body);
    const door = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.2, w / 3), Math.min(2.1, h * 0.75), 0.05), FM.door);
    door.position.set(0, Math.min(2.1, h * 0.75) / 2, d / 2 + 0.03);
    g.add(door);
  }
  const rise = d * 0.22;
  [-1, 1].forEach((sd) => beam(g, V(0, h + rise, 0), V(0, h - 0.1, sd * (d / 2 + 0.5)), w + 0.8, 0.07, roof));
  return g;
}

// Post-and-wire fence along a closed or open list of [x, z] points.
export function fence(parent, points, { closed = true, spacing = 4, height = 1.4, gaps = [] } = {}) {
  const posts = [];
  const n = closed ? points.length : points.length - 1;
  const inGap = (x, z) => gaps.some(([gx, gz, r]) => Math.hypot(x - gx, z - gz) < r);
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(len / spacing));
    for (let k = 0; k < steps; k++) {
      const t = k / steps, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      if (!inGap(x, z)) posts.push([x, z]);
    }
    if (!gaps.length) [0.45, 0.95].forEach((f) => {
      const w = beam(parent, V(a[0], height * f, a[1]), V(b[0], height * f, b[1]), 0.03, 0.03, FM.wire);
      w.castShadow = false;
    });
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, height, 0.12), FM.fence, posts.length);
  const d = new THREE.Object3D();
  posts.forEach(([x, z], i) => { d.position.set(x, height / 2, z); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.castShadow = true;
  parent.add(im);
  return im;
}
