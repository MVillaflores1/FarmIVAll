import { D, LAYOUT as Y, POULTRY_ZONE as Z, HOUSE_POS } from '../config/poultry.js';
import { SITE, ZONES, px } from '../config/site.js';
import trees from '../data/trees.json';

// The starting farm layout, built from the config. The editor saves changes on top of this.
export function defaultLayout() {
  const out = [];
  const [cx, cz] = ZONES.poultry.center;
  // Everything in the poultry zone starts as a Phase 1 plan.
  const at = (type, x, z, extra = {}) => out.push({ type, x: cx + x, z: cz + z, status: 'planned', phase: 1, ...extra });
  // A drawn line (road, pipe, fence) through farm-space points, stored around its own center.
  const line = (type, pts, extra = {}) => {
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const { dims, ...rest } = extra;
    out.push({ type, x: +mx.toFixed(2), z: +mz.toFixed(2), status: 'planned', phase: 1, ...rest,
      dims: { ...dims, points: pts.map(([x, z]) => [+(x - mx).toFixed(2), +(z - mz).toFixed(2)]) } });
  };
  const Zp = (pts) => pts.map(([x, z]) => [cx + x, cz + z]);   // zone-local to farm space

  // Poultry zone.
  HOUSE_POS.forEach(([x, z, ry], i) => at('broilerHouse', x, z, { ry, name: `House ${i + 1}` }));
  const f = Z.fence, g = Y.gate;
  line('fencePath', Zp([[f, 4], [f, f], [-f, f], [-f, -f], [f, -f], [f, -4]]), { name: 'Poultry fence' });
  at('gatePosts', g[0], g[1], { name: 'Poultry gate' });
  at('vehicleDip', g[0] - 4, 0);
  const zs = HOUSE_POS.map((p) => p[1]);
  const zMin = Math.min(...zs) - 8, zMax = Math.max(...zs) + 8;
  line('roadPath', Zp([[g[0] + 2, 0], [Y.spineX, 0]]), { dims: { width: 5 }, name: 'Entry road' });
  line('roadPath', Zp([[Y.spineX, zMin], [Y.spineX, zMax]]), { dims: { width: 5 }, name: 'Service road' });
  HOUSE_POS.forEach(([x, z], i) => line('roadPath', Zp([[x + D.hl + 0.5, z], [Y.spineX, z]]), { dims: { width: 3 }, name: `House ${i + 1} driveway` }));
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
  line('pipePath', Zp([[tx, tz], [pipeX, tz], [pipeX, zMin + 4]]), { name: 'Main water line' });
  HOUSE_POS.forEach(([x, z], i) => line('pipePath', Zp([[x + D.hl + 0.3, z + D.bedCenter], [pipeX, z + D.bedCenter]]), { name: `House ${i + 1} water line` }));

  // Existing buildings (swine) and the planned corral (cattle), in farm coordinates.
  ZONES.swine.buildings.forEach((b, i) => out.push({
    type: i === 0 ? 'piggery' : 'building', x: b.at[0], z: b.at[1], dims: { w: b.size[0], d: b.size[1] }, name: b.name, status: 'existing',
  }));
  const yard = ZONES.swine.buildings[0].at;
  out.push({ type: 'gravelPad', x: yard[0] + 10, z: yard[1] - 6, dims: { w: 70, d: 30 }, name: 'Farmyard', status: 'existing' });
  // Farm road from the main gate.
  line('roadPath', SITE.roadPx.map(px), { dims: { width: 4 }, name: 'Farm road' });

  // Trees detected from the satellite image.
  trees.forEach(([x, z, size]) => out.push({ type: 'tree', x, z, dims: { size } }));

  return out.map((o, i) => ({ id: i + 1, ...o }));
}
