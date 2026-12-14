// Bill of materials: rough quantities for each item from its size, priced with the user's unit prices.
import { TYPES } from '../catalog.js';
import { HOUSE as H, D, EQUIP } from '../config/poultry.js';
import { rate, settings } from '../settings.js';
import { polyLength } from '../editor/shapeTool.js';

export const MATERIALS = [
  { key: 'roofSheet', label: 'GI roof sheet', unit: 'sheet' },
  { key: 'post', label: 'Steel post / column', unit: 'pc' },
  { key: 'truss', label: 'Steel roof truss', unit: 'pc' },
  { key: 'purlin', label: 'Purlin (stock length)', unit: 'pc' },
  { key: 'block', label: 'Concrete hollow block 4"', unit: 'pc' },
  { key: 'cement', label: 'Cement, 40 kg', unit: 'bag' },
  { key: 'sand', label: 'Sand', unit: 'm³' },
  { key: 'gravel', label: 'Gravel', unit: 'm³' },
  { key: 'slat', label: 'Plastic floor slats', unit: 'm²' },
  { key: 'mesh', label: 'Wire mesh (sides)', unit: 'm²' },
  { key: 'tarp', label: 'Tarp curtain', unit: 'm²' },
  { key: 'feeder', label: 'Tube feeder', unit: 'pc' },
  { key: 'nipple', label: 'Nipple drinker', unit: 'pc' },
  { key: 'pipe', label: 'Water pipe', unit: 'm' },
  { key: 'fencePost', label: 'Fence post', unit: 'pc' },
  { key: 'wire', label: 'Fence wire', unit: 'm' },
  { key: 'panel', label: 'Solar panel', unit: 'pc' },
  { key: 'tank', label: 'Water tank', unit: 'pc' },
  { key: 'tunnelFan', label: 'Tunnel exhaust fan', unit: 'pc' },
  { key: 'coolingPad', label: 'Evaporative cooling pad', unit: 'm²' },
];
export const MAT = Object.fromEntries(MATERIALS.map((m) => [m.key, m]));

const ceil = Math.ceil;

// A gable roof on posts: sheets, posts, trusses, purlins.
function roofFrame(len, width, out) {
  const roof = (len + 0.8) * (width + 1) * rate('roofSlope');
  const bays = ceil(len / rate('postSpacing'));
  out.roofSheet += ceil(roof / rate('sheetArea'));
  out.post += 2 * (bays + 1);
  out.truss += bays + 1;
  const rows = 2 * ceil(((width / 2 + 0.5) * rate('roofSlope')) / rate('purlinSpacing'));
  out.purlin += ceil((rows * (len + 0.8)) / rate('purlinLength'));
}
function slab(areaM2, thick, out) {
  const v = areaM2 * thick;
  out.cement += v * rate('cementPerM3');
  out.sand += v * rate('sandPerM3');
  out.gravel += v * rate('gravelPerM3');
}

export function bom(item) {
  const T = TYPES[item.type], d = { ...(T.dims || {}), ...(item.dims || {}) };
  const out = Object.fromEntries(MATERIALS.map((m) => [m.key, 0]));
  if (item.type === 'broilerHouse') {
    const L = D.length, bays = ceil(L / H.bay);
    const roof = (L + 1.6) * 2 * Math.hypot(D.run, H.ridge - D.eaveLow);
    out.roofSheet += ceil(roof / rate('sheetArea'));
    out.post += 2 * (bays + 1);
    out.truss += bays + 1;
    out.purlin += ceil((2 * ceil(Math.hypot(D.run, H.ridge - D.eaveLow) / rate('purlinSpacing')) * (L + 1.6)) / rate('purlinLength'));
    const knee = 2 * L * 0.5;
    out.block += ceil(knee * rate('blocksPerM2'));
    out.cement += knee * rate('cementPerM2Wall');
    slab((L + 0.6) * (H.width + 0.6), 0.15, out);
    out.slat += D.bedArea;
    out.mesh += 2 * L * (H.eave - 0.6);
    out.tarp += 2 * L * (H.eave - 0.55);
    const perRow = ceil(D.bedLength / EQUIP.feederSpacing);
    out.feeder += 2 * EQUIP.feederRows * perRow;
    out.nipple += 2 * EQUIP.drinkerLines * ceil((D.bedLength - 0.5) / EQUIP.nippleSpacing);
    if (item.design === 'tunnel') { out.tunnelFan += 4; out.coolingPad += 2 * 6 * 1.8; out.tarp = 0; }
  } else if (T.paint) {
    roofFrame(d.w, d.d, out);
    if (!T.openSides) {
      const wall = Math.max(0, 2 * (d.w + d.d) * (T.wallH ?? d.h) - 2.5);
      out.block += ceil(wall * rate('blocksPerM2'));
      out.cement += wall * rate('cementPerM2Wall');
    }
    slab(d.w * d.d, rate('slabThickness'), out);
  } else if (item.type === 'roadPath') {
    out.gravel += polyLength(d.points) * d.width * rate('roadDepth');
  } else if (item.type === 'pipePath') {
    out.pipe += polyLength(d.points);
  } else if (item.type === 'fencePath') {
    const l = polyLength(d.points);
    out.fencePost += ceil(l / rate('fencePostSpacing')) + 1;
    out.wire += l * rate('fenceStrands');
  } else if (item.type === 'paddock') {
    const l = polyLength([...d.points, d.points[0]]);
    out.fencePost += ceil(l / rate('fencePostSpacing'));
    out.wire += l * rate('fenceStrands');
  } else if (item.type === 'waterTrough') {
    slab(d.w * d.d, 0.25, out);
  } else if (item.type === 'corral') {
    const per = 2 * (d.w + d.d);
    out.fencePost += ceil(per / 3);
    out.wire += per * rate('fenceStrands');
  } else if (item.type === 'gravelPad') {
    out.gravel += d.w * d.d * rate('padDepth');
  } else if (item.type === 'vehicleDip') {
    slab(d.w * d.d, 0.2, out);
  } else if (item.type === 'solarRow') {
    out.panel += Math.floor(d.length / rate('panelWidth'));
    out.post += 2 * ceil(d.length / 4);
  } else if (item.type === 'waterTank') {
    out.tank += 1;
    out.post += 4;
  } else if (item.type === 'gatePosts') {
    out.post += 2;
  }
  return Object.entries(out).filter(([, q]) => q > 0).map(([key, qty]) => ({ key, qty: MAT[key].unit === 'm³' || MAT[key].unit === 'm²' || MAT[key].unit === 'm' ? +qty.toFixed(1) : Math.ceil(qty) }));
}

const price = (k) => +settings.prices[k] || 0;
export const bomCost = (list) => list.reduce((t, { key, qty }) => t + qty * price(key), 0);
// What an item costs: the amount typed in, otherwise the priced materials estimate.
export const itemCost = (item) => (+item.cost > 0 ? +item.cost : bomCost(bom(item)));
export const costSource = (item) => (+item.cost > 0 ? 'entered' : bomCost(bom(item)) > 0 ? 'estimated' : 'none');

// Totals across many items, per material.
export function bomTotals(items) {
  const t = {};
  items.forEach((i) => bom(i).forEach(({ key, qty }) => { t[key] = (t[key] || 0) + qty; }));
  return MATERIALS.filter((m) => t[m.key]).map((m) => ({ ...m, qty: m.unit.startsWith('m') ? +t[m.key].toFixed(1) : Math.ceil(t[m.key]) }));
}
