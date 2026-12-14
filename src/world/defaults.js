import { D, LAYOUT as Y, POULTRY_ZONE as Z, HOUSE_POS } from '../config/poultry.js';
import { SITE, ZONES, px } from '../config/site.js';
import trees from '../data/trees.json';

// The starting farm layout, built from the config. The editor saves changes on top of this.
export function defaultLayout() {
  const out = [];
  const [cx, cz] = ZONES.poultry.center;
  // Everything in the poultry zone starts as a Phase 1 plan.
  const at = (type, x, z, extra = {}) => out.push({ type, x: cx + x, z: cz + z, status: 'planned', phase: 1, ...extra });
  // A straight piece between two zone-local points (roads, pipes, fences).
  const run = (type, a, b, dims = {}) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    at(type, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { ry: Math.round(Math.atan2(-dz, dx) * 1800 / Math.PI) / 10, dims: { ...dims, length: +Math.hypot(dx, dz).toFixed(1) } });
  };

  // Poultry zone.
  HOUSE_POS.forEach(([x, z, ry], i) => at('broilerHouse', x, z, { ry, name: `House ${i + 1}` }));
  const f = Z.fence, g = Y.gate;
  run('fenceRun', [-f, -f], [f, -f]);
  run('fenceRun', [-f, f], [f, f]);
  run('fenceRun', [-f, -f], [-f, f]);
  run('fenceRun', [f, 4], [f, f]);
  run('fenceRun', [f, -f], [f, -4]);
  at('gatePosts', g[0], g[1], { name: 'Poultry zone gate' });
  at('vehicleDip', g[0] - 4, 0);
  const zs = HOUSE_POS.map((p) => p[1]);
  const zMin = Math.min(...zs) - 8, zMax = Math.max(...zs) + 8;
  run('roadSegment', [g[0] + 2, 0], [Y.spineX, 0], { width: 5 });
  run('roadSegment', [Y.spineX, zMin], [Y.spineX, zMax], { width: 5 });
  HOUSE_POS.forEach(([x, z]) => run('roadSegment', [x + D.hl + 0.5, z], [Y.spineX, z], { width: 3 }));
  at('guardhouse', ...Y.guardhouse);
  at('gravelPad', ...Y.parking, { name: 'Parking' });
  at('feedStore', ...Y.feedStore);
  at('pumpHouse', ...Y.well);
  at('waterTank', ...Y.tank, { name: 'Main water tank' });
  at('compostShed', ...Y.compost);
  const [sx1, sx2] = Y.solar.x;
  Y.solar.rows.forEach((rz) => at('solarRow', (sx1 + sx2) / 2, rz, { dims: { length: sx2 - sx1 } }));
  at('batteryRoom', ...Y.battery);
  at('generator', ...Y.generator);
  const pipeX = Y.spineX + 3.2, [tx, tz] = Y.tank;
  run('pipeRun', [tx, tz], [pipeX, tz]);
  run('pipeRun', [pipeX, zMin + 4], [pipeX, tz]);
  HOUSE_POS.forEach(([x, z]) => run('pipeRun', [x + D.hl + 0.3, z + D.bedCenter], [pipeX, z + D.bedCenter]));

  // Existing buildings (swine) and the planned corral (cattle), in farm coordinates.
  ZONES.swine.buildings.forEach((b, i) => out.push({
    type: i === 0 ? 'piggery' : 'building', x: b.at[0], z: b.at[1], dims: { w: b.size[0], d: b.size[1] }, name: b.name, status: 'existing',
  }));
  const yard = ZONES.swine.buildings[0].at;
  out.push({ type: 'gravelPad', x: yard[0] + 10, z: yard[1] - 6, dims: { w: 70, d: 30 }, name: 'Farmyard', status: 'existing' });
  const ring = ZONES.cattle.corralPx.map(px);
  const xs = ring.map((p) => p[0]), zz = ring.map((p) => p[1]);
  out.push({
    type: 'corral', name: 'Cattle corral (placeholder)', status: 'planned', phase: 2,
    x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zz) + Math.max(...zz)) / 2,
    dims: { w: +(Math.max(...xs) - Math.min(...xs)).toFixed(1), d: +(Math.max(...zz) - Math.min(...zz)).toFixed(1) },
  });

  // Farm road from the main gate.
  const road = SITE.roadPx.map(px);
  for (let i = 0; i < road.length - 1; i++) {
    const [a, b] = [road[i], road[i + 1]];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    out.push({ type: 'roadSegment', x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ry: Math.round(Math.atan2(-dz, dx) * 1800 / Math.PI) / 10, dims: { length: +(Math.hypot(dx, dz) + 3).toFixed(1), width: 4 }, name: 'Farm road', status: 'planned', phase: 1 });
  }

  // Trees detected from the satellite image.
  trees.forEach(([x, z, size]) => out.push({ type: 'tree', x, z, dims: { size } }));

  return out.map((o, i) => ({ id: i + 1, ...o }));
}
