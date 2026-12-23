// PROTOTYPE project data: structure library, structures with history, tasks. Kept in this browser only.
// In the real product: tables in Azure SQL (StructureType, Structure, StructureEvent, Task), scoped to the organisation.

export const MATERIALS = {
  frame: ['Steel', 'Coco lumber', 'Bamboo', 'Reinforced concrete', 'Concrete hollow blocks', 'None'],
  roof: ['GI corrugated sheet', 'Long-span colour roofing', 'Nipa or cogon', 'Concrete slab', 'None'],
  walls: ['Open sides with curtains', 'Concrete hollow blocks', 'Wood or bamboo slats', 'Steel mesh', 'None'],
  floor: ['Raised slatted floor', 'Concrete slab', 'Compacted soil', 'Gravel', 'None'],
};
export const PHASES = ['Phase 1', 'Phase 2', 'Phase 3', 'Phase 4'];
export const STATUSES = ['Planned', 'Approved', 'In progress', 'Done', 'On hold'];
export const STATUS_COLOR = { Planned: 'informative', Approved: 'brand', 'In progress': 'warning', Done: 'success', 'On hold': 'danger' };
export const TASK_COLS = ['To do', 'In progress', 'Blocked', 'Done'];

const m = (frame, roof, walls, floor) => ({ frame, roof, walls, floor });
// Built-in structure types. `planner` is the 3D model used on the site plan; `line` types are drawn as a straight run.
export const BUILT_IN = [
  { key: 'broilerHouse', label: 'Broiler house', category: 'Poultry', planner: 'broilerHouse', mat: m('Steel', 'GI corrugated sheet', 'Open sides with curtains', 'Raised slatted floor'), dims: { length: 28, width: 12, height: 4 }, capacity: '2,000 birds' },
  { key: 'piggery', label: 'Piggery', category: 'Swine', planner: 'piggery', mat: m('Steel', 'GI corrugated sheet', 'Concrete hollow blocks', 'Concrete slab'), dims: { length: 44, width: 6, height: 2.6 }, capacity: '60 pigs' },
  { key: 'cattleShed', label: 'Cattle shed', category: 'Cattle', planner: 'cattleShed', mat: m('Steel', 'GI corrugated sheet', 'Open sides with curtains', 'Concrete slab'), dims: { length: 20, width: 8, height: 3.5 } },
  { key: 'corral', label: 'Cattle corral', category: 'Cattle', planner: 'corral', mat: m('Coco lumber', 'None', 'Wood or bamboo slats', 'Compacted soil'), dims: { length: 40, width: 25, height: 1.5 }, capacity: '10 head' },
  { key: 'feedStore', label: 'Feed storage', category: 'Buildings', planner: 'feedStore', mat: m('Steel', 'GI corrugated sheet', 'Concrete hollow blocks', 'Concrete slab'), dims: { length: 10, width: 7, height: 4 } },
  { key: 'guardhouse', label: 'Guardhouse or quarters', category: 'Buildings', planner: 'guardhouse', mat: m('Reinforced concrete', 'Long-span colour roofing', 'Concrete hollow blocks', 'Concrete slab'), dims: { length: 8, width: 6, height: 3 } },
  { key: 'compostShed', label: 'Manure or compost shed', category: 'Buildings', planner: 'compostShed', mat: m('Steel', 'GI corrugated sheet', 'Open sides with curtains', 'Concrete slab'), dims: { length: 10, width: 6, height: 3 } },
  { key: 'pumpHouse', label: 'Water well and pump house', category: 'Water', planner: 'pumpHouse', mat: m('Concrete hollow blocks', 'GI corrugated sheet', 'Concrete hollow blocks', 'Concrete slab'), dims: { length: 3.5, width: 3, height: 2.5 } },
  { key: 'waterTank', label: 'Elevated water tank', category: 'Water', planner: 'waterTank', mat: m('Steel', 'None', 'None', 'Concrete slab'), dims: { length: 3, width: 3, height: 8 }, capacity: '5,000 L' },
  { key: 'batteryRoom', label: 'Battery and inverter room', category: 'Power', planner: 'batteryRoom', mat: m('Concrete hollow blocks', 'GI corrugated sheet', 'Concrete hollow blocks', 'Concrete slab'), dims: { length: 6, width: 4, height: 3 } },
  { key: 'solarRow', label: 'Solar panel row', category: 'Power', planner: 'solarRow', mat: m('Steel', 'None', 'None', 'Compacted soil'), dims: { length: 20, width: 2, height: 2 } },
  { key: 'generator', label: 'Backup generator shed', category: 'Power', planner: 'generator', mat: m('Steel', 'GI corrugated sheet', 'Steel mesh', 'Concrete slab'), dims: { length: 5, width: 4, height: 2.8 } },
  { key: 'lagoon', label: 'Waste lagoon', category: 'Swine', planner: 'lagoon', mat: m('None', 'None', 'None', 'Compacted soil'), dims: { length: 20, width: 12, height: 0 } },
  { key: 'road', label: 'Farm road', category: 'Access', planner: 'roadPath', line: true, mat: m('None', 'None', 'None', 'Gravel'), dims: { length: 50, width: 4, height: 0 } },
  { key: 'fence', label: 'Fence', category: 'Access', planner: 'fencePath', line: true, mat: m('Coco lumber', 'None', 'Steel mesh', 'None'), dims: { length: 50, width: 0, height: 1.4 } },
  { key: 'building', label: 'Other building', category: 'Buildings', planner: 'building', mat: m('Steel', 'GI corrugated sheet', 'Concrete hollow blocks', 'Concrete slab'), dims: { length: 10, width: 6, height: 3 } },
];

const LIB_KEY = 'PROTOTYPE-farmivall-library';
const projKey = (id) => `PROTOTYPE-farmivall-project-v2-${id}`;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } };

export const library = () => [...BUILT_IN, ...read(LIB_KEY, [])];
export function addType(t) { const own = read(LIB_KEY, []); own.push({ ...t, custom: true, created: Date.now() }); write(LIB_KEY, own); }

const DAY = 86400000, now = Date.now();
const ev = (daysAgo, text) => ({ at: now - daysAgo * DAY, text });
function seedDemo() {
  const lib = Object.fromEntries(BUILT_IN.map((t) => [t.key, t]));
  const s = (key, name, phase, status, start, days, hist) => ({ id: name.replace(/\W+/g, '-').toLowerCase(), type: key, typeLabel: lib[key].label, name, mat: { ...lib[key].mat }, dims: { ...lib[key].dims }, capacity: lib[key].capacity || '', phase, status, start, days, cost: null, notes: '', history: hist });
  const iso = (d) => new Date(now + d * DAY).toISOString().slice(0, 10);
  return {
    structures: [
      s('broilerHouse', 'House 1', 'Phase 1', 'Approved', iso(14), 45, [ev(20, 'Created'), ev(6, 'Status: Planned → Approved')]),
      s('broilerHouse', 'House 2', 'Phase 1', 'Planned', iso(30), 45, [ev(20, 'Created')]),
      s('broilerHouse', 'House 3', 'Phase 2', 'Planned', iso(75), 45, [ev(20, 'Created')]),
      s('pumpHouse', 'Deep well and pump house', 'Phase 1', 'In progress', iso(-5), 20, [ev(25, 'Created'), ev(12, 'Status: Approved → In progress'), ev(4, 'Note: well drilled to 60 m')]),
      s('waterTank', 'Main water tank', 'Phase 1', 'Approved', iso(10), 14, [ev(25, 'Created'), ev(6, 'Status: Planned → Approved')]),
      s('feedStore', 'Feed storage', 'Phase 1', 'Planned', iso(40), 21, [ev(20, 'Created')]),
      s('guardhouse', 'Guardhouse', 'Phase 1', 'Planned', iso(20), 30, [ev(20, 'Created')]),
      s('solarRow', 'Solar row 1', 'Phase 2', 'Planned', iso(60), 7, [ev(18, 'Created')]),
      s('compostShed', 'Compost shed', 'Phase 2', 'Planned', iso(80), 14, [ev(18, 'Created')]),
      s('piggery', 'Existing piggery', 'Phase 1', 'Done', iso(-400), 60, [ev(400, 'Built before this plan'), ev(20, 'Added to the plan; pens and head count to fill in')]),
      s('corral', 'Cattle corral', 'Phase 3', 'Planned', iso(150), 30, [ev(18, 'Created')]),
    ],
    logs: [
      { id: 'l1', date: iso(-3), weather: 'Sunny', crew: 6, structure: 'house-1', work: 'Cleared brush and leveled the pad for Houses 1 and 2.', issues: '' },
      { id: 'l2', date: iso(-1), weather: 'Light rain', crew: 3, structure: 'deep-well-and-pump-house', work: 'Well casing set; pump house footing dug.', issues: 'Rain stopped work at 2 pm.' },
    ],
    tasks: [
      { id: 't1', title: 'Get quotes for GI roof sheets', structure: 'house-1', who: 'Mark', due: iso(5), col: 'To do' },
      { id: 't2', title: 'Water test after drilling', structure: 'deep-well-and-pump-house', who: 'Site foreman', due: iso(2), col: 'In progress' },
      { id: 't3', title: 'Building permit from the municipality', structure: '', who: 'Mark', due: iso(9), col: 'Blocked', note: 'Waiting on the zoning certificate' },
      { id: 't4', title: 'Clear brush for Houses 1 and 2', structure: 'house-1', who: 'Site foreman', due: iso(-3), col: 'Done' },
      { id: 't5', title: 'Order 5,000 L tank', structure: 'main-water-tank', who: 'Mark', due: iso(7), col: 'To do' },
    ],
  };
}
// Caretaker's quarters: a 9 × 9 m concrete bungalow, 7 m enclosed plus a 2 m front porch, two bedrooms.
const room = (id, kind, name, x, y, w, d) => ({ id, kind, name, x, y, w, d });
export function caretakerQuarters() {
  return {
    id: 'caretakers-quarters', type: 'guardhouse', typeLabel: 'Guardhouse or quarters', name: 'Caretaker’s quarters',
    mat: { frame: 'Reinforced concrete', roof: 'Long-span colour roofing', walls: 'Concrete hollow blocks', floor: 'Concrete slab' },
    dims: { length: 9, width: 9, height: 3 }, capacity: '2 bedrooms', phase: 'Phase 1', status: 'Planned', start: new Date(Date.now() + 45 * DAY).toISOString().slice(0, 10), days: 75, cost: null,
    notes: 'Concrete bungalow for the caretaker or workers, near the gate.',
    design: { wallH: 2.7, rooms: [
      room('r1', 'Bedroom', 'Bedroom 1', 0, 0, 3, 3.5), room('r2', 'Bedroom', 'Bedroom 2', 0, 3.5, 3, 3.5),
      room('r3', 'Toilet and bath', 'Toilet and bath', 3, 0, 2, 2.5), room('r4', 'Hallway', 'Hall', 3, 2.5, 2, 1.5),
      room('r5', 'Kitchen', 'Kitchen', 5, 0, 4, 4), room('r6', 'Living and dining', 'Living and dining', 3, 4, 6, 3),
      room('r7', 'Porch', 'Porch', 0, 7, 9, 2)] },
    history: [{ at: Date.now(), text: 'Created' }, { at: Date.now(), text: 'Floor plan drafted: 2 bedrooms, 63 m² enclosed, 18 m² porch' }],
  };
}
export function loadProject(farm) {
  const p = read(projKey(farm.id), null) || (farm.id === 'demo' ? seedDemo() : { structures: [], tasks: [], logs: [] });
  if (farm.id === 'demo' && !p.structures.some((x) => x.id === 'caretakers-quarters') && !read(`${projKey(farm.id)}-caretaker`, false)) {
    const c = caretakerQuarters(); p.structures.push(c); queueForPlanner(farm.id, c);
    write(`${projKey(farm.id)}-caretaker`, true); write(projKey(farm.id), p);
  }
  return p;
}
export const saveProject = (farmId, p) => write(projKey(farmId), p);

// Queue a structure for the 3D site plan; the planner places queued items when it loads or is told to.
export const pendingKey = (farmId) => `PROTOTYPE-farmivall-pending-${farmId}`;
export function queueForPlanner(farmId, s) {
  const t = library().find((x) => x.key === s.type) || {};
  const p = t.planner || 'building', d = s.dims || {};
  const item = { type: p, name: s.name, status: 'planned', phase: Math.max(1, PHASES.indexOf(s.phase) + 1), structureId: s.id };
  if (t.line) item.dims = { points: [[-d.length / 2, 0], [d.length / 2, 0]], ...(p === 'roadPath' ? { width: d.width || 4 } : {}) };
  else if (['building', 'feedStore', 'guardhouse', 'compostShed', 'pumpHouse', 'batteryRoom', 'generator', 'cattleShed', 'piggery'].includes(p)) item.dims = { w: d.length, d: d.width, h: d.height || 3 };
  else if (['corral', 'lagoon'].includes(p)) item.dims = { w: d.length, d: d.width };
  else if (p === 'solarRow') item.dims = { length: d.length };
  const q = read(pendingKey(farmId), []); q.push(item); write(pendingKey(farmId), q);
  return item;
}
// Structures that are drawn as a building (design tool, picture, drawn on the site plan from their design).
export const designable = (st) => !['roadPath', 'fencePath', 'solarRow', 'lagoon', 'waterTank', 'corral'].includes(library().find((t) => t.key === st.type)?.planner);
// Structures removed in the workspace wait here until the site plan takes them off the map.
export const removedKey = (farmId) => `PROTOTYPE-farmivall-removed-${farmId}`;
export function queueRemoval(farmId, st) { const q = read(removedKey(farmId), []); q.push({ id: st.id, name: st.name }); write(removedKey(farmId), q); }
// Designs saved for reuse when adding the next structure.
const TPL_KEY = 'PROTOTYPE-farmivall-templates';
export const templates = () => read(TPL_KEY, []);
export function addTemplate(t) { const all = read(TPL_KEY, []).filter((x) => x.name.toLowerCase() !== t.name.toLowerCase()); all.push({ ...t, id: 'tpl-' + Date.now().toString(36), created: Date.now() }); write(TPL_KEY, all); }
export const money = (n) => (n == null || n === '' ? '—' : `₱${Math.round(+n).toLocaleString()}`);
export const size = (d) => [d.length && `${d.length} m`, d.width && `${d.width} m`, d.height && `${d.height} m high`].filter(Boolean).join(' × ').replace(' × ' + `${d.height} m high`, `, ${d.height} m high`);

// Starting layouts for buildings people live or work in. Sizes in metres; x along the length, y from the back wall.
export const LAYOUTS = [
  { key: 'quarters2', label: 'Caretaker bungalow, 2 bedrooms', dims: { length: 9, width: 9 }, rooms: () => caretakerQuarters().design.rooms },
  { key: 'bunkhouse', label: 'Workers’ bunkhouse, 2 bunk rooms', dims: { length: 12, width: 8 }, rooms: () => [
    room('b1', 'Bedroom', 'Bunk room 1', 0, 0, 5, 4), room('b2', 'Bedroom', 'Bunk room 2', 0, 4, 5, 4),
    room('b3', 'Toilet and bath', 'Toilet and bath 1', 5, 0, 2.5, 2.5), room('b4', 'Toilet and bath', 'Toilet and bath 2', 5, 2.5, 2.5, 2),
    room('b5', 'Storage', 'Lockers and storage', 5, 4.5, 2.5, 3.5), room('b6', 'Kitchen', 'Kitchen', 7.5, 0, 4.5, 3.5), room('b7', 'Living and dining', 'Dining', 7.5, 3.5, 4.5, 4.5)] },
  { key: 'office', label: 'Farm office and store room', dims: { length: 8, width: 6 }, rooms: () => [
    room('o1', 'Office', 'Office', 0, 0, 4, 3.5), room('o2', 'Toilet and bath', 'Toilet and bath', 4, 0, 2, 2), room('o3', 'Laundry', 'Utility', 6, 0, 2, 2),
    room('o4', 'Storage', 'Store room', 4, 2, 4, 4), room('o5', 'Living and dining', 'Meeting area', 0, 3.5, 4, 2.5)] },
  { key: 'blank', label: 'Blank: draw your own rooms', dims: null, rooms: () => [] },
];
// Types whose design is a floor plan with rooms (everything else is sized as a whole).
export const ROOMY = ['guardhouse', 'building', 'feedStore', 'pumpHouse', 'compostShed', 'batteryRoom', 'generator'];
