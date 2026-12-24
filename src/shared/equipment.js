// Equipment and fittings that go inside or on a structure: ventilation, lighting, electrical, solar, water, feeding,
// animal housing, furniture, safety and waste. Plain JS so the design tool, pictures and the site plan all draw the same things.
// Sizes and wattages are typical starting values for planning. Edit each item to match the product you buy.
import * as THREE from 'three';

export const SYSTEMS = {
  Ventilation: '#0e7490', Lighting: '#ca8a04', Electrical: '#d97706', 'Solar and power': '#1e3a8a', 'Water and plumbing': '#2563eb',
  'Poultry equipment': '#92400e', 'Swine equipment': '#9d174d', 'Cattle equipment': '#3f6212', 'Furniture and storage': '#57534e', 'Safety and biosecurity': '#dc2626', 'Waste and drainage': '#44403c',
};
// Mounting: floor (sits on the floor), wall (fixed at a height), ceiling (hangs from the top of the walls), roof (on the roof), line (a run between points).
// [key, label, system, mount, width, depth, height, height above floor, shape, spec name, spec value, spec unit]
const P = (key, label, sys, mount, w, d, h, z, shape = 'box', spec = '', val = '', unit = '') => ({ key, label, sys, mount, w, d, h, z, shape, spec, val, unit });
const LINE = (key, label, sys, z, thick, spec = '', val = '', unit = '') => ({ key, label, sys, mount: 'line', w: thick, d: thick, h: thick, z, shape: 'line', spec, val, unit });

export const CATALOG = [
  // Ventilation and cooling
  P('fan36', 'Exhaust fan, 36 in', 'Ventilation', 'wall', 1.0, 0.35, 1.0, 1.0, 'fan', 'Power', 370, 'W'),
  P('fan50', 'Tunnel fan, 50 in', 'Ventilation', 'wall', 1.4, 0.45, 1.4, 0.5, 'fan', 'Power', 1100, 'W'),
  P('fanStir', 'Circulation fan', 'Ventilation', 'ceiling', 0.6, 0.3, 0.6, null, 'fan', 'Power', 250, 'W'),
  P('fanCeil', 'Ceiling fan', 'Ventilation', 'ceiling', 1.4, 1.4, 0.3, null, 'cyl', 'Power', 75, 'W'),
  P('fanWall', 'Wall fan', 'Ventilation', 'wall', 0.5, 0.3, 0.5, 2.0, 'fan', 'Power', 60, 'W'),
  P('coolPad', 'Evaporative cooling pad', 'Ventilation', 'wall', 2.0, 0.15, 1.5, 0.5, 'box', 'Pad area', 3, 'm²'),
  P('inlet', 'Air inlet or vent', 'Ventilation', 'wall', 0.9, 0.1, 0.3, 2.0),
  P('ridgeVent', 'Ridge ventilator', 'Ventilation', 'roof', 0.6, 0.6, 0.5, null, 'cyl'),
  P('curtainWinch', 'Curtain winch', 'Ventilation', 'wall', 0.3, 0.2, 0.3, 1.2),
  P('climate', 'Climate controller', 'Ventilation', 'wall', 0.4, 0.15, 0.5, 1.4, 'box', 'Power', 20, 'W'),
  P('thermo', 'Thermometer and humidity sensor', 'Ventilation', 'wall', 0.15, 0.05, 0.15, 1.5),
  P('fogger', 'Fogger nozzle', 'Ventilation', 'ceiling', 0.1, 0.1, 0.1, null, 'cyl'),
  LINE('mistLine', 'Misting line', 'Ventilation', 2.2, 0.03),
  // Lighting
  P('bulb', 'LED bulb', 'Lighting', 'ceiling', 0.12, 0.12, 0.15, null, 'bulb', 'Power', 9, 'W'),
  P('tube', 'LED tube light, 1.2 m', 'Lighting', 'ceiling', 1.2, 0.08, 0.06, null, 'box', 'Power', 18, 'W'),
  P('poultryLight', 'Dimmable poultry light', 'Lighting', 'ceiling', 0.15, 0.15, 0.15, null, 'bulb', 'Power', 10, 'W'),
  P('flood', 'Flood light', 'Lighting', 'wall', 0.3, 0.15, 0.25, 2.6, 'box', 'Power', 50, 'W'),
  P('emergLight', 'Emergency light', 'Lighting', 'wall', 0.3, 0.1, 0.15, 2.2, 'box', 'Power', 5, 'W'),
  P('solarLamp', 'Solar street light', 'Lighting', 'floor', 0.3, 0.3, 5.0, 0, 'pole', 'Power', 60, 'W'),
  P('switch', 'Light switch', 'Lighting', 'wall', 0.09, 0.04, 0.12, 1.2),
  P('dimmer', 'Dimmer or light timer', 'Lighting', 'wall', 0.12, 0.06, 0.12, 1.3),
  // Electrical
  P('socket', 'Electric socket, duplex', 'Electrical', 'wall', 0.09, 0.04, 0.12, 0.3),
  P('socketWp', 'Weatherproof socket', 'Electrical', 'wall', 0.12, 0.08, 0.15, 1.2),
  P('panel', 'Distribution panel', 'Electrical', 'wall', 0.4, 0.12, 0.6, 1.4),
  P('breaker', 'Main breaker', 'Electrical', 'wall', 0.25, 0.12, 0.35, 1.5),
  P('meter', 'Electric meter', 'Electrical', 'wall', 0.2, 0.15, 0.25, 1.6),
  P('jbox', 'Junction box', 'Electrical', 'wall', 0.1, 0.06, 0.1, 2.3),
  P('ats', 'Automatic transfer switch', 'Electrical', 'wall', 0.5, 0.2, 0.7, 1.2),
  P('surge', 'Surge protector', 'Electrical', 'wall', 0.15, 0.1, 0.2, 1.5),
  P('ground', 'Grounding rod', 'Electrical', 'floor', 0.05, 0.05, 0.3, 0, 'cyl'),
  LINE('wire', 'Wire run in conduit', 'Electrical', 2.4, 0.025),
  LINE('cable', 'Service cable', 'Electrical', 2.6, 0.04),
  // Solar and power
  P('pv', 'Solar panel', 'Solar and power', 'roof', 1.13, 2.28, 0.04, null, 'box', 'Power', 550, 'Wp'),
  P('inverter', 'Hybrid inverter', 'Solar and power', 'wall', 0.5, 0.2, 0.6, 1.2, 'box', 'Rating', 5, 'kW'),
  P('mppt', 'Charge controller', 'Solar and power', 'wall', 0.3, 0.12, 0.4, 1.3, 'box', 'Rating', 60, 'A'),
  P('battLi', 'Lithium battery', 'Solar and power', 'floor', 0.5, 0.45, 0.6, 0, 'box', 'Storage', 5, 'kWh'),
  P('battLead', 'Lead-acid battery', 'Solar and power', 'floor', 0.5, 0.24, 0.24, 0, 'box', 'Storage', 2.4, 'kWh'),
  P('battRack', 'Battery rack', 'Solar and power', 'floor', 1.2, 0.6, 1.8, 0),
  P('combiner', 'Solar combiner box', 'Solar and power', 'wall', 0.3, 0.15, 0.4, 1.5),
  P('genset', 'Generator set', 'Solar and power', 'floor', 2.0, 0.9, 1.2, 0, 'box', 'Rating', 25, 'kVA'),
  P('fuelTank', 'Fuel tank', 'Solar and power', 'floor', 1.0, 1.0, 1.2, 0, 'cyl', 'Volume', 200, 'L'),
  // Water and plumbing
  LINE('pipeHalf', 'Water pipe, 1/2 in', 'Water and plumbing', 0.3, 0.03),
  LINE('pipe1', 'Water pipe, 1 in', 'Water and plumbing', 0.3, 0.045),
  LINE('pipe2', 'Water main, 2 in', 'Water and plumbing', 0.1, 0.07),
  LINE('drain4', 'Drain pipe, 4 in', 'Waste and drainage', 0.05, 0.11),
  P('valve', 'Gate or ball valve', 'Water and plumbing', 'wall', 0.12, 0.08, 0.12, 0.4),
  P('waterMeter', 'Water meter', 'Water and plumbing', 'floor', 0.25, 0.12, 0.15, 0),
  P('pressTank', 'Pressure tank', 'Water and plumbing', 'floor', 0.5, 0.5, 1.2, 0, 'cyl', 'Volume', 100, 'L'),
  P('pump', 'Water pump', 'Water and plumbing', 'floor', 0.5, 0.3, 0.35, 0, 'box', 'Power', 750, 'W'),
  P('subPump', 'Submersible pump', 'Water and plumbing', 'floor', 0.15, 0.15, 0.8, 0, 'cyl', 'Power', 1100, 'W'),
  P('tank1000', 'Water storage tank', 'Water and plumbing', 'floor', 1.1, 1.1, 1.4, 0, 'cyl', 'Volume', 1000, 'L'),
  P('filter', 'Water filter', 'Water and plumbing', 'wall', 0.2, 0.2, 0.5, 0.8, 'cyl'),
  P('doser', 'Medicator or doser', 'Water and plumbing', 'wall', 0.2, 0.15, 0.4, 1.0),
  P('regulator', 'Pressure regulator', 'Water and plumbing', 'wall', 0.15, 0.1, 0.2, 1.0),
  P('faucet', 'Faucet or hose bib', 'Water and plumbing', 'wall', 0.1, 0.12, 0.12, 0.7),
  P('sink', 'Sink', 'Water and plumbing', 'floor', 0.6, 0.5, 0.85, 0),
  P('toilet', 'Toilet', 'Water and plumbing', 'floor', 0.4, 0.7, 0.75, 0),
  P('shower', 'Shower', 'Water and plumbing', 'wall', 0.2, 0.2, 0.2, 2.0),
  P('heater', 'Water heater', 'Water and plumbing', 'wall', 0.35, 0.2, 0.5, 1.6, 'box', 'Power', 3500, 'W'),
  P('floorDrain', 'Floor drain', 'Waste and drainage', 'floor', 0.15, 0.15, 0.02, 0),
  // Poultry
  LINE('drinkLine', 'Nipple drinker line', 'Poultry equipment', 0.35, 0.04),
  LINE('feedLine', 'Pan feeder line', 'Poultry equipment', 0.3, 0.2),
  LINE('auger', 'Feed auger line', 'Poultry equipment', 2.2, 0.09),
  P('raisedBed', 'Raised bed for broilers, slatted', 'Poultry equipment', 'floor', 2.4, 1.25, 0.75, 0, 'bed'),
  P('raisedBedLong', 'Raised bed for broilers, 6 m run', 'Poultry equipment', 'floor', 6.0, 1.25, 0.75, 0, 'bed'),
  P('bellDrinker', 'Bell drinker', 'Poultry equipment', 'floor', 0.35, 0.35, 0.3, 0.1, 'cyl'),
  P('tubeFeeder', 'Tube feeder', 'Poultry equipment', 'floor', 0.4, 0.4, 0.5, 0.05, 'cyl', 'Holds', 10, 'kg'),
  P('hopper', 'Feed hopper', 'Poultry equipment', 'floor', 0.8, 0.8, 1.2, 0, 'box', 'Holds', 150, 'kg'),
  P('silo', 'Feed bin or silo', 'Poultry equipment', 'floor', 2.2, 2.2, 4.5, 0, 'cyl', 'Holds', 6, 't'),
  P('brooderGas', 'Gas brooder', 'Poultry equipment', 'ceiling', 0.9, 0.9, 0.3, null, 'cyl'),
  P('heatLamp', 'Heat lamp', 'Poultry equipment', 'ceiling', 0.25, 0.25, 0.25, null, 'bulb', 'Power', 250, 'W'),
  P('chickRing', 'Chick guard ring', 'Poultry equipment', 'floor', 3.0, 3.0, 0.45, 0, 'ring'),
  P('nest', 'Nest box', 'Poultry equipment', 'floor', 1.2, 0.5, 0.5, 0.5),
  P('scale', 'Weighing scale', 'Poultry equipment', 'floor', 0.6, 0.5, 0.9, 0),
  P('crates', 'Crate stack', 'Poultry equipment', 'floor', 0.8, 0.6, 1.2, 0),
  // Swine
  P('farrow', 'Farrowing crate', 'Swine equipment', 'floor', 2.1, 1.5, 1.0, 0, 'frame'),
  P('gestStall', 'Gestation stall', 'Swine equipment', 'floor', 2.1, 0.6, 1.0, 0, 'frame'),
  LINE('penWall', 'Pen partition', 'Swine equipment', 0, 0.1),
  LINE('pigTrough', 'Pig feed trough', 'Swine equipment', 0, 0.35),
  P('selfFeeder', 'Self-feeder', 'Swine equipment', 'floor', 0.9, 0.5, 0.9, 0, 'box', 'Holds', 60, 'kg'),
  P('pigNipple', 'Pig nipple drinker', 'Swine equipment', 'wall', 0.06, 0.12, 0.06, 0.5),
  P('creepLamp', 'Creep heat lamp', 'Swine equipment', 'ceiling', 0.25, 0.25, 0.25, null, 'bulb', 'Power', 175, 'W'),
  P('slat', 'Slatted floor panel', 'Swine equipment', 'floor', 1.2, 0.6, 0.05, 0),
  // Cattle
  LINE('feedBunk', 'Feed bunk', 'Cattle equipment', 0, 0.7),
  P('waterTrough', 'Water trough', 'Cattle equipment', 'floor', 2.0, 0.6, 0.6, 0, 'box', 'Volume', 500, 'L'),
  P('chute', 'Squeeze chute and head gate', 'Cattle equipment', 'floor', 2.4, 0.9, 1.9, 0, 'frame'),
  P('ramp', 'Loading ramp', 'Cattle equipment', 'floor', 3.6, 1.0, 1.2, 0, 'ramp'),
  P('mineral', 'Mineral feeder', 'Cattle equipment', 'floor', 0.8, 0.8, 0.6, 0, 'cyl'),
  P('hayRack', 'Hay rack', 'Cattle equipment', 'floor', 2.0, 0.8, 1.3, 0, 'frame'),
  LINE('gateRail', 'Gate or rail', 'Cattle equipment', 0, 0.06),
  // Furniture and storage
  P('table', 'Table', 'Furniture and storage', 'floor', 1.5, 0.75, 0.75, 0, 'table'),
  P('bench', 'Work bench', 'Furniture and storage', 'floor', 1.8, 0.7, 0.9, 0, 'table'),
  P('desk', 'Desk', 'Furniture and storage', 'floor', 1.2, 0.6, 0.75, 0, 'table'),
  P('chair', 'Chair', 'Furniture and storage', 'floor', 0.45, 0.45, 0.85, 0),
  P('shelf', 'Shelf or rack', 'Furniture and storage', 'floor', 1.2, 0.45, 1.8, 0, 'frame'),
  P('cabinet', 'Storage cabinet', 'Furniture and storage', 'floor', 0.9, 0.45, 1.8, 0),
  P('bed', 'Bed, single', 'Furniture and storage', 'floor', 2.0, 0.95, 0.5, 0),
  P('bunk', 'Bunk bed', 'Furniture and storage', 'floor', 2.0, 0.95, 1.7, 0, 'frame'),
  P('pallet', 'Pallet', 'Furniture and storage', 'floor', 1.2, 1.0, 0.15, 0),
  P('sacks', 'Feed sack stack', 'Furniture and storage', 'floor', 1.2, 1.0, 1.2, 0.15, 'box', 'Holds', 20, 'sacks'),
  P('fridge', 'Refrigerator, vaccines', 'Furniture and storage', 'floor', 0.6, 0.65, 1.6, 0, 'box', 'Power', 120, 'W'),
  P('freezer', 'Chest freezer', 'Furniture and storage', 'floor', 1.2, 0.65, 0.85, 0, 'box', 'Power', 150, 'W'),
  P('stove', 'Stove', 'Furniture and storage', 'floor', 0.6, 0.6, 0.85, 0),
  P('counter', 'Kitchen counter', 'Furniture and storage', 'floor', 1.8, 0.6, 0.9, 0),
  // Safety and biosecurity
  P('extinguisher', 'Fire extinguisher', 'Safety and biosecurity', 'wall', 0.15, 0.15, 0.5, 1.0, 'cyl'),
  P('firstAid', 'First-aid kit', 'Safety and biosecurity', 'wall', 0.3, 0.1, 0.3, 1.5),
  P('footbath', 'Footbath', 'Safety and biosecurity', 'floor', 0.8, 0.6, 0.1, 0),
  P('handWash', 'Hand-wash station', 'Safety and biosecurity', 'floor', 0.5, 0.4, 0.9, 0),
  P('sprayArch', 'Disinfection spray arch', 'Safety and biosecurity', 'floor', 3.5, 0.3, 3.0, 0, 'frame'),
  P('cctv', 'Security camera', 'Safety and biosecurity', 'wall', 0.1, 0.2, 0.1, 2.6, 'box', 'Power', 8, 'W'),
  P('alarm', 'Alarm or siren', 'Safety and biosecurity', 'wall', 0.15, 0.1, 0.15, 2.5, 'box', 'Power', 10, 'W'),
  P('exitSign', 'Exit sign', 'Safety and biosecurity', 'wall', 0.35, 0.05, 0.15, 2.2),
  // Waste and drainage
  LINE('canal', 'Drainage canal', 'Waste and drainage', 0, 0.3),
  LINE('scraper', 'Manure scraper or belt', 'Waste and drainage', 0, 0.6),
  P('septic', 'Septic tank', 'Waste and drainage', 'floor', 2.4, 1.2, 0.2, 0, 'box', 'Volume', 3, 'm³'),
  P('biogas', 'Biogas digester', 'Waste and drainage', 'floor', 3.0, 3.0, 1.5, 0, 'cyl', 'Volume', 8, 'm³'),
  P('compostBin', 'Compost bin', 'Waste and drainage', 'floor', 1.5, 1.5, 1.2, 0, 'frame'),
  P('mortality', 'Mortality bin', 'Waste and drainage', 'floor', 0.8, 0.6, 0.9, 0),
];

// Products the farm added itself sit beside the built-in catalog under "My products".
export const productDef = (p) => ({ key: p.id, label: p.name, sys: p.sys || 'Furniture and storage', mount: p.mount || 'floor', w: +p.w || 0.5, d: +p.d || 0.5, h: +p.h || 0.5, z: p.z ?? (p.mount === 'wall' ? 1.2 : 0), shape: p.shape || 'box', spec: p.spec || '', val: p.val ?? '', unit: p.unit || '', product: true });
// Products the farm added are kept in this browser with the rest of the farm.
export const PRODUCTS_KEY = 'PROTOTYPE-farmivall-products';
export const storedProducts = () => { try { return JSON.parse(localStorage.getItem(PRODUCTS_KEY)) || []; } catch (e) { return []; } };
export const defOf = (key, products = storedProducts()) => CATALOG.find((c) => c.key === key) || (products.find((p) => p.id === key) ? productDef(products.find((p) => p.id === key)) : null);
export const colorOf = (def) => SYSTEMS[def?.sys] || '#57534e';
export const isLine = (def) => def?.mount === 'line';
// An item's own size and height win over the catalog's.
export const sized = (it, def, H = 2.7) => {
  const w = it.w ?? def.w, d = it.d ?? def.d, h = it.h ?? def.h;
  const z = it.z ?? (def.mount === 'ceiling' ? Math.max(0, H - h - 0.05) : def.mount === 'roof' ? H + 0.05 : def.z ?? 0);
  return { w, d, h, z, turn: (it.rot || 0) % 180 !== 0 };
};
export const lineLen = (it) => (it.pts || []).slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - it.pts[i][0], p[1] - it.pts[i][1]), 0);
export const newId = () => 'e' + Math.random().toString(36).slice(2, 8);

// Counts, run lengths and connected load, for the checks panel and the build sheet.
export function equipTotals(equipment = [], products = storedProducts()) {
  const rows = new Map(); let watts = 0, pvWp = 0, storage = 0;
  equipment.forEach((it) => {
    const def = defOf(it.key, products); if (!def) return;
    const name = it.name || def.label, r = rows.get(name) || { name, sys: def.sys, qty: 0, unit: isLine(def) ? 'm' : 'pcs' };
    r.qty += isLine(def) ? lineLen(it) : 1; rows.set(name, r);
    const v = +(it.val ?? def.val) || 0, u = def.unit;
    if (u === 'W') watts += v; if (u === 'Wp') pvWp += v; if (u === 'kWh') storage += v;
  });
  return { rows: [...rows.values()].map((r) => ({ ...r, qty: r.unit === 'm' ? Math.ceil(r.qty * 10) / 10 : r.qty })), watts, pvWp, storage, count: equipment.length };
}

// ---------- 3D ----------
// Draws every item into group `g` (floor top at y = 0, building centred on the origin, length along X).
export function drawEquipment(g, equipment, { L, W, H, clip = [], selId = null, products = storedProducts() }) {
  const ox = -L / 2, oz = -W / 2, mats = new Map();
  const M = (hex, extra) => { const k = hex + JSON.stringify(extra || ''); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75, clippingPlanes: clip, ...extra })); return mats.get(k); };
  let cur = null;   // every mesh carries its item's id, so a click or drag in 3D knows what it hit
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.userData.eq = cur; g.add(m); return m; };
  equipment.forEach((it) => {
    cur = it.id;
    const def = defOf(it.key, products); if (!def) return;
    const on = it.id === selId, col = on ? '#e8a317' : colorOf(def), mat = M(col);
    if (isLine(def)) {
      const t = it.w ?? def.w, z = it.z ?? def.z ?? 0, tall = ['penWall', 'gateRail'].includes(def.key) ? 1.0 : ['feedBunk', 'pigTrough'].includes(def.key) ? 0.35 : t;
      (it.pts || []).slice(1).forEach((p, i) => {
        const a = it.pts[i], len = Math.hypot(p[0] - a[0], p[1] - a[1]); if (len < 0.02) return;
        add(new THREE.BoxGeometry(len, tall, t), mat, ox + (a[0] + p[0]) / 2, z + tall / 2, oz + (a[1] + p[1]) / 2, -Math.atan2(p[1] - a[1], p[0] - a[0]));
      });
      return;
    }
    const s = sized(it, def, H), ry = -((it.rot || 0) * Math.PI) / 180, x = ox + it.x, zz = oz + it.y, y0 = s.z;
    const part = (geo, m2, dx, dy, dz) => { const v = new THREE.Vector3(dx, 0, dz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry); return add(geo, m2, x + v.x, y0 + dy, zz + v.z, ry); };
    const dark = M('#2b3a33'), metal = M('#9aa3a8', { metalness: 0.4, roughness: 0.5 });
    switch (def.shape) {
      case 'cyl': part(new THREE.CylinderGeometry(s.w / 2, s.w / 2, s.h, 20), mat, 0, s.h / 2, 0); break;
      case 'bulb': part(new THREE.SphereGeometry(s.w / 2, 12, 8), on ? mat : M('#fde68a', { emissive: '#fbbf24', emissiveIntensity: 0.6 }), 0, s.h / 2, 0); break;
      case 'pole': part(new THREE.CylinderGeometry(0.05, 0.07, s.h, 8), metal, 0, s.h / 2, 0); part(new THREE.BoxGeometry(0.6, 0.08, 0.25), mat, 0.25, s.h, 0); break;
      case 'ring': part(new THREE.CylinderGeometry(s.w / 2, s.w / 2, s.h, 28, 1, true), M(col, { side: THREE.DoubleSide }), 0, s.h / 2, 0); break;
      case 'fan': {
        part(new THREE.BoxGeometry(s.w, s.h, s.d), M(on ? col : '#cfd6da', { metalness: 0.3 }), 0, s.h / 2, 0);
        const hg = new THREE.CylinderGeometry(Math.min(s.w, s.h) * 0.42, Math.min(s.w, s.h) * 0.42, s.d + 0.04, 18); hg.rotateX(Math.PI / 2); part(hg, mat, 0, s.h / 2, 0); break;
      }
      case 'table': {
        part(new THREE.BoxGeometry(s.w, 0.05, s.d), mat, 0, s.h - 0.025, 0);
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => part(new THREE.BoxGeometry(0.06, s.h - 0.05, 0.06), dark, a * (s.w / 2 - 0.06), (s.h - 0.05) / 2, b * (s.d / 2 - 0.06)));
        break;
      }
      case 'frame': {
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => part(new THREE.BoxGeometry(0.05, s.h, 0.05), metal, a * (s.w / 2 - 0.025), s.h / 2, b * (s.d / 2 - 0.025)));
        [0.25, 0.6, 1].forEach((k) => { part(new THREE.BoxGeometry(s.w, 0.04, 0.04), mat, 0, s.h * k - 0.02, s.d / 2 - 0.02); part(new THREE.BoxGeometry(s.w, 0.04, 0.04), mat, 0, s.h * k - 0.02, -s.d / 2 + 0.02); });
        break;
      }
      case 'bed': {   // a slatted platform on legs with a low guard rail, for raising broilers off the ground
        const deck = Math.max(0.3, s.h - 0.3), wood = M(on ? col : '#b98a52'), nl = Math.max(2, Math.round(s.w / 1.2) + 1);
        for (let i = 0; i < nl; i++) [1, -1].forEach((b) => part(new THREE.BoxGeometry(0.07, s.h, 0.07), dark, -s.w / 2 + 0.035 + (i * (s.w - 0.07)) / (nl - 1), s.h / 2, b * (s.d / 2 - 0.035)));
        [1, -1].forEach((b) => { part(new THREE.BoxGeometry(s.w, 0.07, 0.05), wood, 0, deck - 0.035, b * (s.d / 2 - 0.025)); part(new THREE.BoxGeometry(s.w, 0.04, 0.04), wood, 0, s.h - 0.02, b * (s.d / 2 - 0.02)); });
        [1, -1].forEach((a) => { part(new THREE.BoxGeometry(0.05, 0.07, s.d), wood, a * (s.w / 2 - 0.025), deck - 0.035, 0); part(new THREE.BoxGeometry(0.04, 0.04, s.d), wood, a * (s.w / 2 - 0.02), s.h - 0.02, 0); });
        const ns = Math.max(4, Math.round(s.w / 0.075));   // 38 mm slats with a 38 mm gap, running across the bed
        for (let i = 0; i < ns; i++) part(new THREE.BoxGeometry(s.w / ns / 2, 0.025, s.d - 0.1), wood, -s.w / 2 + ((i + 0.5) * s.w) / ns, deck + 0.0125, 0);
        break;
      }
      case 'ramp': { const m = part(new THREE.BoxGeometry(Math.hypot(s.w, s.h), 0.08, s.d), mat, 0, s.h / 2, 0); m.rotateZ(Math.atan2(s.h, s.w)); break; }
      default: part(new THREE.BoxGeometry(s.w, s.h, s.d), mat, 0, s.h / 2, 0);
    }
  });
}

export function saveProducts(list) { try { localStorage.setItem(PRODUCTS_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
