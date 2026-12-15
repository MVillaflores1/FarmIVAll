// PROTOTYPE data layer for the SaaS shell. Farms live in this browser (PROTOTYPE_KEY); nothing is sent anywhere.
// In the real product this becomes an API over Azure SQL, scoped to the signed-in organisation.
import { SITE, px } from '../config/site.js';
import { PROTOTYPE_KEY } from '../prototype/farmContext.js';

// Approximate province centres (lat, lon) for the atlas view and the location picker.
export const PROVINCES = {
  'Oriental Mindoro': [12.95, 121.3], 'Occidental Mindoro': [12.9, 120.9], Batangas: [13.76, 121.06], Cavite: [14.28, 120.87],
  Laguna: [14.17, 121.33], Quezon: [13.94, 121.62], Bulacan: [14.79, 120.88], Pampanga: [15.08, 120.62], Tarlac: [15.48, 120.59],
  'Nueva Ecija': [15.58, 121.0], Pangasinan: [15.9, 120.3], Isabela: [16.97, 121.81], Iloilo: [10.72, 122.56],
  'Negros Occidental': [10.67, 122.95], Cebu: [10.32, 123.89], Bohol: [9.85, 124.14], Bukidnon: [8.05, 125.1],
  'Davao del Sur': [6.77, 125.36], 'South Cotabato': [6.27, 124.85], 'Misamis Oriental': [8.5, 124.62],
};

export const ringArea = (r) => Math.abs(r.reduce((t, [x1, z1], i) => { const [x2, z2] = r[(i + 1) % r.length]; return t + x1 * z2 - x2 * z1; }, 0)) / 2;
export const fmtArea = (m2) => `${(m2 / 10000).toFixed(1)} ha · ${(m2 / 4046.86).toFixed(1)} acres`;

// Rough irregular parcel of about `ha` hectares, for sample farms.
function parcel(ha, seed) {
  const side = Math.sqrt(ha * 10000), r = [], n = 7;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, j = 0.78 + 0.32 * Math.abs(Math.sin(seed * 7.1 + k * 2.3));
    r.push([+(Math.cos(a) * side * 0.62 * j).toFixed(1), +(Math.sin(a) * side * 0.5 * j).toFixed(1)]);
  }
  const k = Math.sqrt((ha * 10000) / ringArea(r));
  return r.map(([x, z]) => [+(x * k).toFixed(1), +(z * k).toFixed(1)]);
}

const DAY = 86400000;
const SEED = [
  { id: 'demo', name: 'Villaflores Farm', province: 'Oriental Mindoro', town: 'Bongabong', ring: SITE.boundaryPx.map(px),
    raise: { broilerHouses: 3, pigs: 0, cattle: 0 }, stage: 'Planning', next: 'Enter material prices for Phase 1', done: 6, steps: 10, updated: Date.now() - DAY / 3, demo: true },
  { id: 'sample-batangas', name: 'Dela Cruz Poultry (sample)', province: 'Batangas', town: 'Rosario', ring: parcel(2.4, 1),
    raise: { broilerHouses: 2, pigs: 0, cattle: 0 }, stage: 'Building', next: 'Roof sheets for House 2', done: 7, steps: 9, updated: Date.now() - 3 * DAY, sample: true },
  { id: 'sample-pampanga', name: 'Santos Mixed Farm (sample)', province: 'Pampanga', town: 'Magalang', ring: parcel(5.1, 2),
    raise: { broilerHouses: 1, pigs: 40, cattle: 6 }, stage: 'Operating', next: 'Flock 14 placement on Friday', done: 9, steps: 9, updated: Date.now() - 8 * DAY, sample: true },
];

export function loadFarms() {
  try {
    const own = JSON.parse(localStorage.getItem(PROTOTYPE_KEY)) || [];
    return [...SEED, ...own];
  } catch (e) { return SEED; }
}
export function addFarm(f) {
  let own = [];
  try { own = JSON.parse(localStorage.getItem(PROTOTYPE_KEY)) || []; } catch (e) { /* empty */ }
  own.push(f);
  try { localStorage.setItem(PROTOTYPE_KEY, JSON.stringify(own)); } catch (e) { /* storage full */ }
}
export const livestock = (f) => [
  f.raise.broilerHouses && `${(f.raise.broilerHouses * 2000).toLocaleString()} broilers`,
  f.raise.pigs && `${f.raise.pigs} pigs`, f.raise.cattle && `${f.raise.cattle} cattle`,
].filter(Boolean).join(', ') || 'No livestock yet';
export const ago = (t) => { const d = Math.round((Date.now() - t) / DAY); return d < 1 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`; };
