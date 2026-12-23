// What each structure type needs to know, and how big it has to be for that.
// Floor-space figures are the minimums in the Philippine Agricultural Engineering Standards (PAES); they are
// planning figures for sizing, not construction specs. Confirm with your engineer or builder.
const n0 = (v) => Math.round(+v || 0).toLocaleString();
const SWINE = [['Growers, 21 to 40 kg', 0.35], ['Growers, 41 to 60 kg', 0.5], ['Finishers, 61 to 80 kg', 0.7], ['Finishers, 81 to 100 kg', 0.85], ['Weaners, 11 to 20 kg', 0.2], ['Gilts up to mating', 1.0], ['Gestating sows', 1.2], ['Adult pigs in groups', 2.5]];
const num = (k, label, def, extra = {}) => ({ k, label, def, min: 0, step: 1, ...extra });
const opt = (k, label, opts) => ({ k, label, opts, def: opts[0] });

export const RULES = {
  broilerHouse: {
    title: 'Flock', ask: [num('heads', 'Birds per flock', 2000, { step: 100 }), opt('stage', 'Kept until', ['Over 4 weeks (harvest size)', 'Up to 4 weeks (brooding only)']), opt('style', 'House style', ['Raised slatted floor', 'Litter floor on the ground'])],
    perHead: (a) => (a.stage?.startsWith('Up to') ? 0.0625 : 0.125), unit: 'bird', source: 'PAES 402:2001, Table 1 (6.25 m² per 100 birds to 4 weeks, 12.5 m² after)', width: 12,
    capacity: (a) => `${n0(a.heads)} birds`,
  },
  piggery: {
    title: 'Herd', ask: [num('heads', 'Pigs housed', 60, { step: 5 }), opt('class', 'Mostly', SWINE.map((x) => x[0]))],
    perHead: (a) => (SWINE.find((x) => x[0] === a.class) || SWINE[3])[1], unit: 'pig', source: 'PAES 401:2001, Table 1', capacity: (a) => `${n0(a.heads)} pigs`,
  },
  cattleShed: { title: 'Herd', ask: [num('heads', 'Cattle housed', 10)], perHead: () => 4, unit: 'head', source: 'PAES 405:2001, Table 1 (shed area, 4 m² per animal)', capacity: (a) => `${n0(a.heads)} head` },
  corral: { title: 'Herd', ask: [num('heads', 'Cattle held', 10)], perHead: () => 5, unit: 'head', source: 'PAES 405:2001, Table 1 (loafing area, 5 m² per animal)', capacity: (a) => `${n0(a.heads)} head` },
  waterTank: { title: 'Tank', ask: [num('litres', 'Volume (L)', 5000, { step: 500 }), num('tower', 'Tower height (m)', 6, { step: 0.5 })], capacity: (a) => `${n0(a.litres)} L`, facts: (a) => [['Pressure at ground level', `about ${(a.tower * 9.81).toFixed(0)} kPa (${(a.tower * 1.42).toFixed(1)} psi) from a ${a.tower} m tower`]] },
  pumpHouse: { title: 'Well and pump', ask: [num('depth', 'Well depth (m)', 60, { step: 5 }), num('hp', 'Pump power (hp)', 1.5, { step: 0.5 }), opt('pump', 'Pump type', ['Submersible', 'Jet pump', 'Centrifugal'])], capacity: (a) => `${a.hp} hp ${String(a.pump || '').toLowerCase()}, ${a.depth} m well` },
  solarRow: {
    title: 'Array', ask: [num('panels', 'Number of panels', 18), num('watts', 'Watts per panel', 550, { step: 10 }), num('panelW', 'Panel width (m)', 1.13, { step: 0.01 })],
    capacity: (a) => `${((a.panels * a.watts) / 1000).toFixed(1)} kWp`, length: (a) => Math.ceil(a.panels * a.panelW * 2) / 2, facts: (a) => [['Row length', `${(a.panels * a.panelW).toFixed(1)} m with panels side by side`]],
  },
  batteryRoom: { title: 'Power storage', ask: [num('kwh', 'Battery storage (kWh)', 20, { step: 5 }), num('kw', 'Inverter size (kW)', 10)], capacity: (a) => `${a.kwh} kWh battery, ${a.kw} kW inverter` },
  generator: { title: 'Generator', ask: [num('kva', 'Generator size (kVA)', 25, { step: 5 }), opt('fuel', 'Fuel', ['Diesel', 'Gasoline', 'LPG'])], capacity: (a) => `${a.kva} kVA ${String(a.fuel || '').toLowerCase()}` },
  feedStore: { title: 'Storage', ask: [num('sacks', 'Feed stored (50 kg sacks)', 200, { step: 20 })], capacity: (a) => `${n0(a.sacks)} sacks (${(a.sacks * 0.05).toFixed(1)} t)` },
  guardhouse: { title: 'People', ask: [num('people', 'People living or working here', 2)], capacity: (a) => `${a.people} ${a.people === 1 ? 'person' : 'people'}` },
  lagoon: { title: 'Lagoon', ask: [num('depth', 'Depth (m)', 2, { step: 0.5 })], volume: true },
  road: { title: 'Road', ask: [opt('surface', 'Surface', ['Gravel', 'Concrete', 'Compacted soil', 'Asphalt'])], capacity: (a) => a.surface },
  fence: { title: 'Fence', ask: [num('spacing', 'Post spacing (m)', 2.5, { step: 0.5 }), opt('kind', 'Fence type', ['Steel mesh', 'Barbed wire', 'Hollow block wall', 'Bamboo'])], posts: true, capacity: (a) => a.kind },
};

export const ruleFor = (typeKey) => RULES[typeKey] || null;
export const defaultsOf = (rule) => Object.fromEntries((rule?.ask || []).map((q) => [q.k, q.def]));

// Checks the answers against the size. Returns { capacity, need, have, ok, rec, facts, source }.
export function evaluate(typeKey, spec, dims) {
  const r = RULES[typeKey]; if (!r) return null;
  const a = { ...defaultsOf(r), ...(spec || {}) }, L = +dims.length || 0, W = +dims.width || 0, out = { capacity: r.capacity?.(a) || '', facts: r.facts?.(a) || [], source: r.source || '' };
  if (r.perHead) {
    const per = r.perHead(a); out.per = per; out.unit = r.unit; out.need = +(a.heads * per).toFixed(1); out.have = +(L * W).toFixed(1); out.ok = out.have + 1e-6 >= out.need;
    const w = r.width || W || 6; out.rec = { width: w, length: Math.max(1, Math.ceil((out.need / w) * 2) / 2) };
    out.fits = per ? Math.floor(out.have / per) : 0;
  }
  if (r.length) { const len = r.length(a); out.rec = { length: len, width: W || 2 }; out.ok = Math.abs(L - len) < 0.26; }
  if (r.volume) { const v = L * W * (a.depth || 0); out.capacity = `${n0(v)} m³`; out.facts.push(['Volume', `${n0(v)} m³ at ${a.depth} m deep (straight sides)`]); }
  if (r.posts && a.spacing > 0) out.facts.push(['Posts', `${Math.ceil(L / a.spacing) + 1} posts at ${a.spacing} m`]);
  return out;
}
