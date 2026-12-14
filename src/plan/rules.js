// Spacing rules: "A must be at least N m from B". B can be another kind of item or the boundary.
import { TYPES } from '../catalog.js';
import { settings } from '../settings.js';

export const TARGETS = () => [
  ['@building', 'Any building'],
  ['@boundary', 'Farm boundary'],
  ...Object.entries(TYPES).filter(([, t]) => !t.hidden && !t.flat && !t.pooled).map(([k, t]) => [k, t.label]),
];
export const targetLabel = (k) => (TARGETS().find(([key]) => key === k) || [k, k])[1];

const isBuilding = (i) => !TYPES[i.type].flat && !TYPES[i.type].pooled && i.type !== 'zone';
const matches = (i, key) => (key === '@building' ? isBuilding(i) : i.type === key);

const bbox = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
});
function gap(a, b) {
  const gx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0), gz = Math.max(a.z0 - b.z1, b.z0 - a.z1, 0);
  return Math.hypot(gx, gz);
}
function toEdge([x, z], ring) {
  let m = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, z1] = ring[j], [x2, z2] = ring[i], dx = x2 - x1, dz = z2 - z1, L = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / L));
    m = Math.min(m, Math.hypot(x - x1 - t * dx, z - z1 - t * dz));
  }
  return m;
}

// Every broken rule: { rule, a, b (item or null for the boundary), dist }.
export function checkRules(world, ring, visible = () => true) {
  const items = world.list().filter((i) => isBuilding(i) && visible(i));
  const boxes = new Map(items.map((i) => [i.id, bbox(world.corners(i))]));
  const out = [];
  settings.rules.filter((r) => r.on && +r.min > 0).forEach((rule) => {
    const as = items.filter((i) => matches(i, rule.a));
    if (rule.b === '@boundary') {
      as.forEach((a) => {
        const dist = Math.min(...world.corners(a).map((p) => toEdge(p, ring)));
        if (dist < rule.min) out.push({ rule, a, b: null, dist });
      });
      return;
    }
    const bs = items.filter((i) => matches(i, rule.b));
    as.forEach((a) => bs.forEach((b) => {
      if (a === b || (rule.a === rule.b && a.id > b.id)) return;
      const dist = gap(boxes.get(a.id), boxes.get(b.id));
      if (dist < rule.min) out.push({ rule, a, b, dist });
    }));
  });
  return out;
}
