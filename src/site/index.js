import * as THREE from 'three';
import { SITE, px } from '../config/site.js';
import { V } from '../shared/helpers.js';
import { FM, fmat, road, fence } from '../shared/build.js';
import trees from '../data/trees.json';

// Ground, satellite underlay, boundary fence, main gate, farm road, trees and sunlight.
export function buildSite(scene) {
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x6b7a4a, 2.2));
  const sun = new THREE.DirectionalLight(0xfff3dd, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 260 });
  scene.add(sun, sun.target);
  // Keep the shadow box centered on what the camera is looking at.
  const sunOffset = V(-60, 90, 45);
  // Snap to whole shadow-map texels so shadow edges don't crawl as the camera moves.
  const texel = 180 / 4096, snapped = new THREE.Vector3();
  const followSun = (target) => {
    snapped.set(Math.round(target.x / texel) * texel, 0, Math.round(target.z / texel) * texel);
    sun.position.copy(snapped).add(sunOffset);
    sun.target.position.copy(snapped);
  };

  const s = SITE.metersPerPx;
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), fmat(0x6f9442, { roughness: 1 }));
  outside.rotation.x = -Math.PI / 2;
  outside.position.y = -0.05;
  outside.receiveShadow = true;
  scene.add(outside);

  // Farm land inside the boundary (shown when the satellite map is off or missing).
  const ring = SITE.boundaryPx.map(px);
  const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
  const land = new THREE.Mesh(new THREE.ShapeGeometry(shape), fmat(0x8db35a, { roughness: 1 }));
  land.rotation.x = -Math.PI / 2;
  land.position.y = 0.01;
  land.receiveShadow = true;
  scene.add(land);

  // Satellite screenshot as the ground, if public/site-map.jpg exists.
  const [mw, mh] = SITE.mapPx;
  const sat = new THREE.Mesh(new THREE.PlaneGeometry(mw * s, mh * s), fmat(0xffffff, { roughness: 1 }));
  sat.rotation.x = -Math.PI / 2;
  sat.position.set((mw / 2 - SITE.originPx[0]) * s, 0.02, (mh / 2 - SITE.originPx[1]) * s);
  sat.receiveShadow = true;
  sat.visible = false;
  scene.add(sat);
  let satReady = false, satWanted = true;
  new THREE.TextureLoader().load('./site-map.jpg', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    sat.material.map = tex;
    sat.material.needsUpdate = true;
    satReady = true;
    sat.visible = satWanted;
  }, undefined, () => { satReady = false; });

  // Boundary: bright line + post-and-wire fence.
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(ring.map(([x, z]) => V(x, 0.25, z))),
    new THREE.LineBasicMaterial({ color: 0xffc21a }),
  );
  scene.add(line);
  const gate = px(SITE.gatePx);
  fence(scene, ring, { spacing: 5, height: 1.4 });

  // Main gate: two pillars and a sign bar.
  [-3, 3].forEach((dz) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.6, 0.6), FM.wallGray);
    p.position.set(gate[0], 1.3, gate[1] + dz);
    p.castShadow = true;
    scene.add(p);
  });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 6.6), FM.dark);
  bar.position.set(gate[0], 2.9, gate[1]);
  scene.add(bar);

  // Farm road.
  const pts = SITE.roadPx.map(px);
  for (let i = 0; i < pts.length - 1; i++) road(scene, pts[i], pts[i + 1], 4, FM.gravel);

  // Trees detected from the satellite image.
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 1, 6), fmat(0x6b4f33), trees.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), fmat(0xffffff, { flatShading: true }), trees.length);
  const d = new THREE.Object3D(), c = new THREE.Color();
  trees.forEach(([x, z, size], i) => {
    const h = size * 0.9;
    d.position.set(x, h * 0.35, z); d.scale.set(1, h * 0.7, 1); d.rotation.set(0, 0, 0); d.updateMatrix();
    trunk.setMatrixAt(i, d.matrix);
    d.position.set(x, h * 0.75, z); d.scale.set(size * 0.55, size * 0.5, size * 0.55); d.rotation.y = i; d.updateMatrix();
    crown.setMatrixAt(i, d.matrix);
    crown.setColorAt(i, c.setHSL(0.27 + (i % 7) * 0.01, 0.45, 0.22 + (i % 5) * 0.025));
  });
  [trunk, crown].forEach((m) => { m.castShadow = true; m.receiveShadow = true; scene.add(m); });

  const parts = [
    ['Farm boundary', V(...xz(ring[0], 2)), `The 22-acre (about 8.9 ha) boundary traced from your satellite screenshot, with a post-and-wire fence along it.`],
    ['Main gate', V(gate[0], 3.5, gate[1]), 'Assumed main entrance at the southeast tip, off the public road. One controlled entrance makes biosecurity easier.'],
    ['Farm road', V(...xz(pts[3], 1)), 'Assumed gravel road from the gate along the northeast side to the existing buildings and the poultry zone.'],
    ['Tree crops', V(...xz(px([600, 560]), 6)), 'Trees placed where the satellite image shows tree crowns, including the planted rows in the southern part. Trees inside the poultry zone footprint are left out (they would need clearing).'],
  ];
  return {
    ring,
    followSun,
    parts,
    setSatellite(on) { satWanted = on; sat.visible = on && satReady; land.visible = !(on && satReady); },
    get hasSatellite() { return satReady; },
  };
}

const xz = ([x, z], y) => [x, y, z];
