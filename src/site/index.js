import * as THREE from 'three';
import { SITE, px } from '../config/site.js';
import { V } from '../shared/helpers.js';
import { FM, fmat, fence } from '../shared/build.js';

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

  const parts = [
    ['Farm boundary', V(...xz(ring[0], 2)), `The 22-acre (about 8.9 ha) boundary traced from your satellite screenshot, with a post-and-wire fence along it.`],
    ['Main gate', V(gate[0], 3.5, gate[1]), 'Assumed main entrance at the southeast tip, off the public road. One controlled entrance makes biosecurity easier.'],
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
