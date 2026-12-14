// Terrain from spot heights: an interpolated ground surface, contour lines and downhill arrows.
import * as THREE from 'three';
import { SITE } from '../config/site.js';

export function createTerrain({ scene, satMaterial, landColor = 0x8db35a }) {
  const s = SITE.metersPerPx, [mw, mh] = SITE.mapPx;
  const W = mw * s, H = mh * s;
  const x0 = -SITE.originPx[0] * s, z0 = -SITE.originPx[1] * s;   // map's north-west corner
  const NX = 150, NZ = Math.round(150 * H / W);
  const dx = W / NX, dz = H / NZ;
  let heights = new Float32Array((NX + 1) * (NZ + 1));
  let exag = 1, on = false;

  const geo = new THREE.PlaneGeometry(W, H, NX, NZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(x0 + W / 2, 0, z0 + H / 2);
  const grass = new THREE.MeshStandardMaterial({ color: landColor, roughness: 1 });
  const mesh = new THREE.Mesh(geo, satMaterial || grass);
  mesh.receiveShadow = true;
  mesh.visible = false;
  scene.add(mesh);

  const contours = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x5a3e1b, transparent: true, opacity: 0.75 }));
  const majors = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x3b2810 }));
  const arrowGeo = new THREE.ConeGeometry(0.9, 3.2, 6);
  arrowGeo.rotateX(Math.PI / 2);                 // point along +Z, then aim with lookAt
  const arrows = new THREE.InstancedMesh(arrowGeo, new THREE.MeshBasicMaterial({ color: 0x1f6fd1 }), 3000);
  [contours, majors, arrows].forEach((o) => { o.visible = false; o.frustumCulled = false; scene.add(o); });

  const idx = (i, k) => k * (NX + 1) + i;
  const H0 = () => heights;

  // Inverse-distance weighting of the spot heights onto the grid.
  function interpolate(points) {
    const out = new Float32Array((NX + 1) * (NZ + 1));
    for (let k = 0; k <= NZ; k++) for (let i = 0; i <= NX; i++) {
      const x = x0 + i * dx, z = z0 + k * dz;
      let num = 0, den = 0, exact = null;
      for (const [px, pz, e] of points) {
        const d2 = (x - px) ** 2 + (z - pz) ** 2;
        if (d2 < 0.25) { exact = e; break; }
        const w = 1 / d2;
        num += w * e; den += w;
      }
      out[idx(i, k)] = exact ?? num / den;
    }
    return out;
  }

  // Height in metres (with exaggeration) at a farm point; 0 when terrain is off.
  function heightAt(x, z) {
    if (!on) return 0;
    const fi = THREE.MathUtils.clamp((x - x0) / dx, 0, NX - 0.001), fk = THREE.MathUtils.clamp((z - z0) / dz, 0, NZ - 0.001);
    const i = Math.floor(fi), k = Math.floor(fk), u = fi - i, v = fk - k, h = H0();
    const a = h[idx(i, k)], b = h[idx(i + 1, k)], c = h[idx(i, k + 1)], d = h[idx(i + 1, k + 1)];
    return ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v - base) * exag;
  }
  let base = 0;                                 // lowest point, so the ground stays near y = 0

  // Marching squares for one contour level.
  function contourAt(level, out) {
    const h = heights;
    for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
      const v = [h[idx(i, k)], h[idx(i + 1, k)], h[idx(i + 1, k + 1)], h[idx(i, k + 1)]];
      const p = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]];
      const cross = [];
      for (let e = 0; e < 4; e++) {
        const a = v[e], b = v[(e + 1) % 4];
        if ((a < level) !== (b < level)) {
          const t = (level - a) / (b - a), [ai, ak] = p[e], [bi, bk] = p[(e + 1) % 4];
          const gx = x0 + (ai + (bi - ai) * t) * dx, gz = z0 + (ak + (bk - ak) * t) * dz;
          cross.push([gx, (level - base) * exag + 0.25, gz]);
        }
      }
      if (cross.length >= 2) out.push(...cross[0], ...cross[1]);
      if (cross.length === 4) out.push(...cross[2], ...cross[3]);
    }
  }

  const state = { contours: true, arrows: true, interval: 0.5 };
  function rebuild() {
    const pos = geo.attributes.position;
    for (let k = 0; k <= NZ; k++) for (let i = 0; i <= NX; i++) pos.setY(idx(i, k), on ? (heights[idx(i, k)] - base) * exag : 0);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    // Contours: thin every interval, bold every 5th.
    const minor = [], major = [];
    if (on && state.contours) {
      let lo = Infinity, hi = -Infinity;
      for (const h of heights) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const step = state.interval;
      for (let lv = Math.ceil(lo / step) * step; lv <= hi && (hi - lo) / step < 400; lv += step) {
        const isMajor = Math.abs(lv / (step * 5) - Math.round(lv / (step * 5))) < 1e-6;
        contourAt(lv, isMajor ? major : minor);
      }
    }
    contours.geometry.dispose(); contours.geometry = new THREE.BufferGeometry();
    contours.geometry.setAttribute('position', new THREE.Float32BufferAttribute(minor, 3));
    majors.geometry.dispose(); majors.geometry = new THREE.BufferGeometry();
    majors.geometry.setAttribute('position', new THREE.Float32BufferAttribute(major, 3));
    contours.visible = majors.visible = on && state.contours;
    // Downhill arrows on a coarse grid, sized by slope.
    let n = 0;
    if (on && state.arrows) {
      const d = new THREE.Object3D(), step = 6;
      for (let k = step; k < NZ - 1; k += step) for (let i = step; i < NX - 1; i += step) {
        const gx = (heights[idx(i + 1, k)] - heights[idx(i - 1, k)]) / (2 * dx), gz = (heights[idx(i, k + 1)] - heights[idx(i, k - 1)]) / (2 * dz);
        const slope = Math.hypot(gx, gz);
        if (slope < 0.002 || n >= 3000) continue;
        const x = x0 + i * dx, z = z0 + k * dz, y = (heights[idx(i, k)] - base) * exag + 1.2;
        d.position.set(x, y, z);
        d.lookAt(x - gx, y, z - gz);
        d.scale.setScalar(THREE.MathUtils.clamp(slope * 60, 0.6, 2.4));
        d.updateMatrix();
        arrows.setMatrixAt(n++, d.matrix);
      }
    }
    arrows.count = n;
    arrows.instanceMatrix.needsUpdate = true;
    arrows.visible = n > 0;
  }

  return {
    mesh,
    get on() { return on; },
    // points: [[x, z, elevation], ...]; returns false when there aren't enough to make a surface.
    setPoints(points) {
      if (points.length < 3) { on = false; mesh.visible = false; rebuild(); return false; }
      heights = interpolate(points);
      base = Math.min(...heights);
      return true;
    },
    enable(v) { on = v; mesh.visible = v; rebuild(); },
    setExaggeration(v) { exag = v; rebuild(); },
    setOptions(o) { Object.assign(state, o); rebuild(); },
    setMaterial(m) { mesh.material = m; },
    heightAt,
    range() { let lo = Infinity, hi = -Infinity; for (const h of heights) { lo = Math.min(lo, h); hi = Math.max(hi, h); } return [lo, hi]; },
  };
}
