// PROTOTYPE (branch prototype/saas-shell). Lets the planner open a farm made in the SaaS prototype.
// ?farm=<id> picks a farm saved by the wizard in this browser; no id (or "demo") is Mark's farm.
// ?embed=1 hides the planner's own brand block when it sits inside the product shell.
// Farms live in localStorage under PROTOTYPE_KEY: wipe it freely.
export const PROTOTYPE_KEY = 'PROTOTYPE-farmivall-farms';
const q = new URLSearchParams(location.search);
export const FARM_ID = q.get('farm') || 'demo';
export const EMBED = q.has('embed');

export function farmRecord() {
  if (FARM_ID === 'demo') return null;
  try { return (JSON.parse(localStorage.getItem(PROTOTYPE_KEY)) || []).find((f) => f.id === FARM_ID) || null; } catch (e) { return null; }
}

// Starter items for a new farm, placed around the middle of its boundary.
export function starterItems(f) {
  const xs = f.ring.map((p) => p[0]), zs = f.ring.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const out = [], at = (type, x, z, extra = {}) => out.push({ type, x: cx + x, z: cz + z, status: 'planned', phase: 1, ...extra });
  const n = f.raise?.broilerHouses || 0;
  for (let i = 0; i < n; i++) at('broilerHouse', 0, (i - (n - 1) / 2) * 22, { name: `House ${i + 1}` });
  if (n) { at('waterTank', -26, 0, { name: 'Water tank' }); at('feedStore', 26, 0); }
  if (f.raise?.pigs) at('piggery', 0, (n / 2 + 1.5) * 22, { name: 'Piggery', dims: { heads: f.raise.pigs } });
  if (f.raise?.cattle) at('corral', 40, (n / 2 + 1.5) * 22, { name: 'Cattle corral', dims: { heads: f.raise.cattle } });
  return out;
}
