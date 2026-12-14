// Farm-wide settings saved with the layout: material prices, estimating rates, spacing rules, display units.

// Starting estimates for quantities. Rough planning figures, not engineering values: every one is
// editable in Plan › Materials › Estimating rates.
export const DEFAULT_RATES = {
  sheetArea: { value: 1.92, label: 'Roof covered per GI sheet', unit: 'm²' },
  roofSlope: { value: 1.09, label: 'Roof slope factor (sloped ÷ flat area)', unit: '×' },
  postSpacing: { value: 4, label: 'Post / truss spacing', unit: 'm' },
  purlinSpacing: { value: 0.6, label: 'Purlin spacing', unit: 'm' },
  purlinLength: { value: 6, label: 'Purlin stock length', unit: 'm' },
  blocksPerM2: { value: 12.5, label: 'Hollow blocks per m² of wall', unit: 'pcs' },
  cementPerM2Wall: { value: 0.55, label: 'Cement for wall mortar + plaster', unit: 'bags/m²' },
  slabThickness: { value: 0.1, label: 'Floor slab thickness', unit: 'm' },
  cementPerM3: { value: 9, label: 'Cement per m³ of concrete', unit: 'bags' },
  sandPerM3: { value: 0.5, label: 'Sand per m³ of concrete', unit: 'm³' },
  gravelPerM3: { value: 1, label: 'Gravel per m³ of concrete', unit: 'm³' },
  roadDepth: { value: 0.15, label: 'Road gravel depth', unit: 'm' },
  padDepth: { value: 0.1, label: 'Gravel pad depth', unit: 'm' },
  fencePostSpacing: { value: 4, label: 'Fence post spacing', unit: 'm' },
  fenceStrands: { value: 4, label: 'Fence wire strands', unit: 'lines' },
  panelWidth: { value: 1.15, label: 'Solar panel width along a row', unit: 'm' },
};

// Example spacing rules to start from. Set them to your local requirements.
export const DEFAULT_RULES = [
  { id: 'r1', a: 'broilerHouse', b: 'piggery', min: 50, on: true },
  { id: 'r3', a: '@building', b: '@boundary', min: 5, on: true },
  { id: 'r4', a: 'compostShed', b: 'pumpHouse', min: 30, on: true },
];

export const settings = {
  prices: {},                                   // material key -> price per unit (₱)
  rates: Object.fromEntries(Object.entries(DEFAULT_RATES).map(([k, r]) => [k, r.value])),
  rules: DEFAULT_RULES.map((r) => ({ ...r })),
  units: 'm',                                   // 'm' or 'ft'
  currency: '₱',
  scenario: 'Main plan',
  // Livestock and utility sizing assumptions (rough figures; edit in the Livestock tab).
  sizing: {
    waterBroiler: 0.3, waterPig: 10, waterCattle: 45,        // litres per head per day, near peak
    manureBroiler: 0.1, manurePig: 4, manureCattle: 25,      // kg fresh manure per head per day
    storageDays: 2,                                          // days of water to keep in tanks
    fanW: 370, fanHours: 12, bulbW: 9, bulbHours: 12, pumpW: 750, pumpHours: 4, otherKwh: 2,
    panelW: 550, sunHours: 4.5, losses: 0.8, nightShare: 0.5, batteryDays: 1, dod: 0.8,
    growDays: 45, cleanDays: 14, liveKg: 1.8, mortalityPct: 4, fcr: 1.65, feedBagKg: 50, stagger: 1,   // broiler production cycle
  },
  boundary: null,                               // surveyed boundary [[x, z], ...] replacing the traced one
  latitude: 13,                                 // for the sun; about right for the Philippines
};

export const rate = (k) => +settings.rates[k] || DEFAULT_RATES[k].value;

export function applySettings(obj) {
  if (!obj || typeof obj !== 'object') return;
  if (obj.prices && typeof obj.prices === 'object') settings.prices = { ...obj.prices };
  if (obj.rates && typeof obj.rates === 'object') settings.rates = { ...settings.rates, ...obj.rates };
  if (Array.isArray(obj.rules)) settings.rules = obj.rules.map((r) => ({ ...r }));
  if (obj.units === 'm' || obj.units === 'ft') settings.units = obj.units;
  if (typeof obj.currency === 'string' && obj.currency.length <= 4) settings.currency = obj.currency;
  if (typeof obj.scenario === 'string') settings.scenario = obj.scenario.slice(0, 60);
  if (obj.sizing && typeof obj.sizing === 'object') Object.keys(settings.sizing).forEach((k) => { if (Number.isFinite(+obj.sizing[k]) && +obj.sizing[k] >= 0) settings.sizing[k] = +obj.sizing[k]; });
  settings.boundary = Array.isArray(obj.boundary) && obj.boundary.length >= 3 ? obj.boundary.map((p) => [+p[0], +p[1]]) : null;
  if (Number.isFinite(+obj.latitude)) settings.latitude = Math.max(-60, Math.min(60, +obj.latitude));
}
export const serializeSettings = () => JSON.parse(JSON.stringify(settings));

// Display helpers that follow the unit setting.
const FT = 3.28084;
export const len = (m, d = 1) => (settings.units === 'ft' ? `${(m * FT).toFixed(d)} ft` : `${(+m).toFixed(d)} m`);
export const area = (m2) => (settings.units === 'ft'
  ? `${Math.round(m2 * FT * FT).toLocaleString()} ft² · ${(m2 / 4046.86).toFixed(2)} ac`
  : `${Math.round(m2).toLocaleString()} m² · ${(m2 / 4046.86).toFixed(2)} ac`);
export const money = (n) => `${settings.currency}${Math.round(n).toLocaleString('en-PH')}`;
