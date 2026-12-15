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
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  // Snap to whole shadow-map texels so shadow edges don't crawl as the camera moves.
  const texel = 180 / 4096, snapped = new THREE.Vector3();
  const followSun = (target) => {
    snapped.set(Math.round(target.x / texel) * texel, 0, Math.round(target.z / texel) * texel);
    sun.position.copy(snapped).add(sunOffset);
    sun.target.position.copy(snapped);
  };

  const s = SITE.metersPerPx;
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), fmat(0xa7b39a, { roughness: 1 }));   // muted field around the farm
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

  // Boundary: bright line + post-and-wire fence (rebuilt if a surveyed boundary is imported).
  const boundary = new THREE.Group();
  scene.add(boundary);
  const traced = ring.map((p) => [...p]);
  const veil = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x24302a, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  veil.rotation.x = -Math.PI / 2;
  veil.position.y = 0.045;
  veil.renderOrder = 1;
  scene.add(veil);
  let veilWanted = true;
  let lift = null;                              // ground height when terrain is on
  function drawBoundary() {
    boundary.children.slice().forEach((c) => { boundary.remove(c); c.traverse((o) => o.geometry?.dispose()); });
    if (!lift) {
      boundary.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring.map(([x, z]) => V(x, 0.25, z))), new THREE.LineBasicMaterial({ color: 0xe8a317 })));
      fence(boundary, ring, { spacing: 5, height: 1.4 });
    } else {
      // On terrain: sample the line every few metres so it follows the ground, and set posts on the surface.
      const pts = [], posts = [];
      ring.forEach(([x1, z1], i) => {
        const [x2, z2] = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 5));
        for (let k = 0; k < n; k++) { const x = x1 + ((x2 - x1) * k) / n, z = z1 + ((z2 - z1) * k) / n; pts.push(V(x, lift(x, z) + 0.4, z)); posts.push([x, z]); }
      });
      boundary.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe8a317 })));
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), FM.fence, posts.length), d = new THREE.Object3D();
      posts.forEach(([x, z], k) => { d.position.set(x, lift(x, z) + 0.7, z); d.updateMatrix(); im.setMatrixAt(k, d.matrix); });
      im.castShadow = true;
      boundary.add(im);
    }
    land.geometry.dispose();
    land.geometry = new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z))));
    // Veil: dims the satellite outside the boundary so the farm reads first. Flat only; off on terrain.
    veil.geometry.dispose();
    const outer = new THREE.Shape([[-2000, -2000], [2000, -2000], [2000, 2000], [-2000, 2000]].map(([x, y]) => new THREE.Vector2(x, y)));
    outer.holes.push(new THREE.Path(ring.map(([x, z]) => new THREE.Vector2(x, -z))));
    veil.geometry = new THREE.ShapeGeometry(outer);
    veil.visible = !lift && veilWanted;
  }
  drawBoundary();
  const gate = px(SITE.gatePx);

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
  let sunLift = 1;
  return {
    ring,
    followSun,
    sun,
    satMesh: sat,
    landMesh: land,
    // Point the sun along a direction (toward the sun); dims the light when it is low or down.
    setSun(dir) {
      if (!dir) { sunOffset.set(-60, 90, 45); sun.intensity = 3.2; if (hemi) hemi.intensity = 2.2; return; }
      sunOffset.copy(dir).normalize().multiplyScalar(160);
      if (sunOffset.y < 4) sunOffset.y = 4;
      sunLift = Math.max(0, Math.min(1, dir.y * 3));
      sun.intensity = 3.2 * sunLift;
      if (hemi) hemi.intensity = 0.5 + 1.7 * Math.max(0, Math.min(1, dir.y * 2 + 0.2));
    },
    // Replace the boundary in place (callers keep the same array).
    setBoundary(newRing) { ring.length = 0; (newRing || traced).forEach((p) => ring.push([...p])); drawBoundary(); },
    setLift(fn) { lift = fn; drawBoundary(); },
    setVeil(on) { veilWanted = on; veil.visible = on && !lift; },
    get boundaryIsTraced() { return ring.length === traced.length && ring.every((p, i) => p[0] === traced[i][0] && p[1] === traced[i][1]); },
    parts,
    setSatellite(on) { satWanted = on; sat.visible = on && satReady; land.visible = !(on && satReady); },
    get hasSatellite() { return satReady; },
  };
}

const xz = ([x, z], y) => [x, y, z];
