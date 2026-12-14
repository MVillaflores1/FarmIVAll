// Sun position by date and time, and the two monsoon winds as moving streaks over the farm.
import * as THREE from 'three';

// Solar elevation and azimuth (degrees) for a latitude, day of year and local solar hour.
export function sunPosition(lat, date, hour) {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date - start) / 864e5);
  const decl = 23.44 * Math.sin(((2 * Math.PI) / 365) * (day - 81));
  const ha = 15 * (hour - 12);
  const r = Math.PI / 180, φ = lat * r, δ = decl * r, h = ha * r;
  const sinEl = Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(h);
  const el = Math.asin(sinEl);
  let az = Math.acos(THREE.MathUtils.clamp((Math.sin(δ) - Math.sin(el) * Math.sin(φ)) / (Math.cos(el) * Math.cos(φ)), -1, 1));
  if (ha > 0) az = 2 * Math.PI - az;            // afternoon: sun in the west
  return { elevation: el / r, azimuth: az / r };
}
// Direction toward the sun in farm space (+X east, -Z north).
export function sunVector({ elevation, azimuth }) {
  const r = Math.PI / 180, e = elevation * r, a = azimuth * r;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

// Philippine monsoons: amihan from the north-east (about Nov–Mar), habagat from the south-west (about Jun–Oct).
export const WINDS = {
  amihan: { label: 'Amihan (north-east monsoon, about Nov–Mar)', from: 45 },
  habagat: { label: 'Habagat (south-west monsoon, about Jun–Oct)', from: 225 },
};

export function createWind(scene, bounds, ground = () => 0) {
  const N = 2200;
  const pos = new Float32Array(N * 6);
  const life = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);
  let dir = new THREE.Vector2(0, 1), active = null;
  const [x0, z0, x1, z1] = bounds;
  const seed = (i) => {
    pos[i * 6] = x0 + Math.random() * (x1 - x0);
    pos[i * 6 + 2] = z0 + Math.random() * (z1 - z0);
    pos[i * 6 + 1] = ground(pos[i * 6], pos[i * 6 + 2]) + 4 + Math.random() * 10;
    life[i] = Math.random();
  };
  for (let i = 0; i < N; i++) seed(i);
  return {
    set(key) {
      active = WINDS[key] ? key : null;
      lines.visible = !!active;
      if (!active) return;
      const r = (WINDS[key].from * Math.PI) / 180;   // blowing toward the opposite bearing
      dir = new THREE.Vector2(-Math.sin(r), Math.cos(r));
    },
    get key() { return active; },
    update(dt) {
      if (!active) return;
      for (let i = 0; i < N; i++) {
        const j = i * 6;
        pos[j] += dir.x * dt * 14; pos[j + 2] += dir.y * dt * 14;
        pos[j + 1] += (ground(pos[j], pos[j + 2]) + 6 - pos[j + 1]) * Math.min(1, dt * 0.6);
        life[i] -= dt * 0.25;
        if (life[i] <= 0 || pos[j] < x0 || pos[j] > x1 || pos[j + 2] < z0 || pos[j + 2] > z1) seed(i);
        pos[j + 3] = pos[j] - dir.x * 9; pos[j + 4] = pos[j + 1]; pos[j + 5] = pos[j + 2] - dir.y * 9;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
