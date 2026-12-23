// Build sheet for one structure: the crew (daily rates) and the materials (quantity, unit cost), totalled in PHP and USD.
// Costs are only what the user enters. The exchange rate is editable and dated.
import { Fragment, useMemo, useState } from 'react';
import { Button, Input, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, Text, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular, PeopleRegular, BoxRegular, PlayRegular, SaveRegular } from '@fluentui/react-icons';
import { quantities } from './FloorPlan.jsx';
import { resolveDesign } from '../shared/design.js';
import { equipTotals, storedProducts } from '../shared/equipment.js';
import { designable } from './project.js';

// Materials you have used before, with the unit and the last price you entered, so the next build sheet starts filled in.
const PRICE_KEY = 'PROTOTYPE-farmivall-materials';
const priceList = () => { try { return JSON.parse(localStorage.getItem(PRICE_KEY)) || {}; } catch (e) { return {}; } };
const remember = (mats) => {
  const all = priceList();
  mats.forEach((m) => { if (m.item?.trim()) all[m.item.trim()] = { unit: m.unit, cost: m.cost !== '' && m.cost != null ? m.cost : all[m.item.trim()]?.cost ?? '', maker: m.maker || all[m.item.trim()]?.maker || '', at: Date.now() }; });
  try { localStorage.setItem(PRICE_KEY, JSON.stringify(all)); } catch (e) { /* storage full */ }
};
// What has actually been paid: materials with a bought date, plus other payments recorded.
export function spentOf(st) {
  const mats = (st.build?.materials || []).filter((m) => m.bought).reduce((t, m) => t + (+m.qty || 0) * (+m.cost || 0), 0);
  const other = (st.spent || []).reduce((t, x) => t + (+x.amount || 0), 0);
  return { mats, other, total: mats + other };
}
// Quantities counted from the design: blocks, roofing, slab, doors, windows, posts.
export function takeoff(st) {
  if (!designable(st)) return [];
  const d = resolveDesign(st), q = quantities(d.rooms, d.L, d.W, d.H, d.openings, d.walls, d.defWall), out = [];
  if (q.blocks > 0) out.push(['Concrete hollow blocks (4")', 'pcs', q.blocks, `${q.blockArea.toFixed(0)} m² of block wall at 12.5 per m²`]);
  if (d.roof !== 'None') {
    const o = d.roofP.over, cos = Math.cos((d.roofP.pitch * Math.PI) / 180), run = d.roof === 'Gable' ? 2 * (d.W / 2 + o) : d.W + 2 * o;
    out.push([st.mat?.roof && st.mat.roof !== 'None' ? st.mat.roof : 'Roofing', 'm²', Math.ceil((run / cos) * (d.L + 2 * o)), `${d.roof.toLowerCase()} roof at ${d.roofP.pitch}°, ${o} m overhang, no laps or waste`]);
  }
  out.push([d.floorP.elev >= 0.3 ? 'Raised floor' : 'Floor slab', 'm²', Math.ceil(d.L * d.W), `${d.L} × ${d.W} m`]);
  if (d.floorP.elev >= 0.3) { const nx = Math.max(1, Math.ceil(d.L / 2.5)), nz = Math.max(1, Math.ceil(d.W / 2.5)); out.push(['Floor posts', 'pcs', (nx + 1) * (nz + 1), `about every 2.5 m, ${d.floorP.elev} m tall`]); }
  const doors = d.openings.filter((x) => x.type === 'door').length, wins = d.openings.filter((x) => x.type === 'window').length;
  if (doors) out.push(['Doors', 'pcs', doors, 'as drawn']);
  if (wins) out.push(['Windows', 'pcs', wins, 'as drawn']);
  equipTotals(d.equipment).rows.forEach((r) => out.push([r.name, r.unit, r.qty, `${r.sys.toLowerCase()}, as placed in the design`]));
  return out;
}

const ROLES = ['Foreman', 'Mason', 'Carpenter', 'Laborer', 'Welder', 'Electrician', 'Plumber'];
const MATS = [['Concrete hollow blocks (4")', 'pcs'], ['Portland cement (40 kg)', 'bags'], ['Sand', 'm³'], ['Gravel', 'm³'], ['Rebar 10 mm × 6 m', 'pcs'],
  ['GI corrugated sheet', 'sheets'], ['Long-span roofing', 'm'], ['Coco lumber', 'board ft'], ['Steel purlins', 'pcs'], ['Common nails', 'kg'], ['Paint', 'gal']];
const id = () => Math.random().toString(36).slice(2, 8);
const n = (v) => (Number.isFinite(+v) && v !== '' ? +v : 0);
const php = (v) => `₱${Math.round(v).toLocaleString()}`;
const usd = (v) => `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export function BuildSheet({ st, edit, fx, setFx }) {
  const [crew, setCrew] = useState(() => st.build?.crew || []);
  const [mats, setMats] = useState(() => st.build?.materials || []);
  const [spent, setSpent] = useState(() => st.spent || []);
  const [dirty, setDirty] = useState(false);
  const known = useMemo(() => priceList(), [st.id, dirty]);
  const counted = useMemo(() => takeoff(st), [st]);
  const rate = n(fx.rate) || 1;
  const labor = crew.reduce((t, c) => t + n(c.rate) * n(c.days), 0);
  const material = mats.reduce((t, m) => t + n(m.qty) * n(m.cost), 0);
  const total = labor + material;
  const q = useMemo(() => (st.design?.rooms?.length ? quantities(st.design.rooms, st.dims.length, st.dims.width, st.design.wallH || 2.7, st.design.openings || [], st.design.walls || {}, st.mat?.walls) : null), [st]);
  const chg = (set, list, i, k, v) => { set(list.map((r, j) => (j === i ? { ...r, [k]: v } : r))); setDirty(true); };
  // What is already known about a material: the last price entered, or the catalog product's price and maker.
  const seed = (item) => { const prod = storedProducts().find((x) => x.name === item); return known[item]?.cost !== undefined && known[item].cost !== '' ? known[item] : prod ? { unit: known[item]?.unit || 'pcs', cost: prod.price ?? '', maker: [prod.brand, prod.model].filter(Boolean).join(' ') } : known[item]; };
  const addMat = (item, unit) => {
    // Hollow blocks: start from the floor plan's estimate when there is one.
    const c = counted.find((x) => x[0] === item), k = seed(item);
    setMats([...mats, { id: id(), item, unit: k?.unit || unit, qty: c ? c[2] : '', cost: k?.cost ?? '', maker: k?.maker || '' }]); setDirty(true);
  };
  const bought = mats.filter((m) => m.bought).length;
  const paid = mats.filter((m) => m.bought).reduce((t, m) => t + n(m.qty) * n(m.cost), 0), other = spent.reduce((t, x) => t + n(x.amount), 0), out = paid + other;
  const save = () => { remember(mats); edit(st.id, { build: { crew, materials: mats }, spent }, `Build sheet saved: ${crew.length} crew, ${mats.length} materials${bought ? ` (${bought} bought)` : ''}, ${php(total)} (${usd(total / rate)})${out ? `; spent so far ${php(out)}` : ''}`); setDirty(false); };
  const cell = { padding: '4px 4px' }, head = { ...cell, fontSize: 12, color: tokens.colorNeutralForeground3, fontWeight: 600, textAlign: 'left' };
  const num = (v, on, w = 84) => <Input size="small" type="number" min="0" value={v} onChange={(_, d) => on(d.value)} style={{ width: w, minWidth: 0 }} input={{ style: { textAlign: 'right' } }} />;

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <section aria-label="Crew">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}><PeopleRegular /><Text weight="semibold">Crew</Text>
          <Menu><MenuTrigger disableButtonEnhancement><Button size="small" appearance="subtle" icon={<AddRegular />} style={{ marginLeft: 'auto' }}>Add person</Button></MenuTrigger>
            <MenuPopover><MenuList>{ROLES.map((r) => <MenuItem key={r} onClick={() => { setCrew([...crew, { id: id(), name: '', role: r, rate: '', days: st.days || '' }]); setDirty(true); }}>{r}</MenuItem>)}</MenuList></MenuPopover></Menu>
        </div>
        {crew.length ? <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={head}>Name</th><th style={head}>Role</th><th style={{ ...head, textAlign: 'right' }}>₱ per day</th><th style={{ ...head, textAlign: 'right' }}>Days</th><th style={{ ...head, textAlign: 'right' }}>Total</th><th /></tr></thead>
          <tbody>{crew.map((c, i) => (
            <tr key={c.id} style={{ borderTop: `1px solid ${tokens.colorNeutralStroke3}` }}>
              <td style={cell}><Input size="small" value={c.name} placeholder="Name" onChange={(_, d) => chg(setCrew, crew, i, 'name', d.value)} style={{ width: '100%', minWidth: 0 }} /></td>
              <td style={cell}><Text size={200}>{c.role}</Text></td>
              <td style={{ ...cell, textAlign: 'right' }}>{num(c.rate, (v) => chg(setCrew, crew, i, 'rate', v))}</td>
              <td style={{ ...cell, textAlign: 'right' }}>{num(c.days, (v) => chg(setCrew, crew, i, 'days', v), 60)}</td>
              <td style={{ ...cell, textAlign: 'right', whiteSpace: 'nowrap' }}><Text size={200}>{php(n(c.rate) * n(c.days))}</Text></td>
              <td style={cell}><Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label={`Remove ${c.name || c.role}`} onClick={() => { setCrew(crew.filter((_, j) => j !== i)); setDirty(true); }} /></td>
            </tr>))}</tbody>
        </table> : <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>No crew yet. Add the foreman, masons, carpenters and laborers with their daily rate.</Text>}
      </section>

      <section aria-label="Materials">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}><BoxRegular /><Text weight="semibold">Materials</Text>
          <Menu><MenuTrigger disableButtonEnhancement><Button size="small" appearance="subtle" icon={<AddRegular />} style={{ marginLeft: 'auto' }}>Add material</Button></MenuTrigger>
            <MenuPopover><MenuList>{Object.keys(known).filter((k) => !MATS.some(([m]) => m === k)).map((k) => <MenuItem key={k} secondaryContent={known[k].cost !== '' ? `₱${known[k].cost} last time` : undefined} onClick={() => addMat(k, known[k].unit || 'pcs')}>{k}</MenuItem>)}
              {MATS.map(([m, u]) => <MenuItem key={m} secondaryContent={known[m]?.cost !== undefined && known[m].cost !== '' ? `₱${known[m].cost} last time` : undefined} onClick={() => addMat(m, u)}>{m}</MenuItem>)}<MenuItem onClick={() => addMat('', 'pcs')}>Other…</MenuItem></MenuList></MenuPopover></Menu>
        </div>
        {counted.length > 0 && <div style={{ background: tokens.colorNeutralBackground3, borderRadius: 8, padding: '8px 10px', margin: '4px 0 8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Text size={200} weight="semibold" style={{ flex: 1 }}>Counted from the design</Text>
            <Button size="small" appearance="subtle" disabled={counted.every((c) => mats.some((m) => m.item === c[0]))} onClick={() => { const add = counted.filter((c) => !mats.some((m) => m.item === c[0])).map((c) => { const k = seed(c[0]); return { id: id(), item: c[0], unit: k?.unit || c[1], qty: c[2], cost: k?.cost ?? '', maker: k?.maker || '' }; }); setMats([...mats, ...add]); setDirty(true); }}>Add all</Button></div>
          {counted.map((c) => { const row = mats.find((m) => m.item === c[0]), off = row && n(row.qty) !== c[2]; return (
            <div key={c[0]} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', gap: 10, alignItems: 'center', padding: '2px 0' }}>
              <Text size={200}>{c[0]} <span style={{ color: tokens.colorNeutralForeground3 }}>· {c[3]}</span></Text>
              <Text size={200} style={{ fontVariantNumeric: 'tabular-nums' }}>{c[2].toLocaleString()} {c[1]}</Text>
              {!row ? <Button size="small" appearance="subtle" onClick={() => addMat(c[0], c[1])}>Add</Button>
                : off ? <Button size="small" appearance="subtle" onClick={() => chg(setMats, mats, mats.indexOf(row), 'qty', c[2])}>Update from {n(row.qty).toLocaleString()}</Button>
                  : <Text size={200} style={{ color: tokens.colorNeutralForeground3, padding: '0 8px' }}>In the list</Text>}
            </div>); })}
          <Text size={200} block style={{ color: tokens.colorNeutralForeground3, marginTop: 4 }}>Net quantities from the drawing. Add your own allowance for waste, laps and breakage.</Text>
        </div>}
        {mats.length ? <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={head}>Item</th><th style={{ ...head, textAlign: 'right' }}>Qty</th><th style={head}>Unit</th><th style={{ ...head, textAlign: 'right' }}>₱ each</th><th style={{ ...head, textAlign: 'right' }}>Total</th><th /></tr></thead>
          <tbody>{mats.map((m, i) => (
            <Fragment key={m.id}>
            <tr style={{ borderTop: `1px solid ${tokens.colorNeutralStroke3}` }}>
              <td style={cell}><Input size="small" value={m.item} placeholder="Material" onChange={(_, d) => chg(setMats, mats, i, 'item', d.value)} style={{ width: '100%', minWidth: 0 }} /></td>
              <td style={{ ...cell, textAlign: 'right' }}>{num(m.qty, (v) => chg(setMats, mats, i, 'qty', v), 70)}</td>
              <td style={cell}><Input size="small" value={m.unit} onChange={(_, d) => chg(setMats, mats, i, 'unit', d.value)} style={{ width: 64, minWidth: 0 }} /></td>
              <td style={{ ...cell, textAlign: 'right' }}>{num(m.cost, (v) => chg(setMats, mats, i, 'cost', v), 80)}</td>
              <td style={{ ...cell, textAlign: 'right', whiteSpace: 'nowrap' }}><Text size={200}>{php(n(m.qty) * n(m.cost))}</Text></td>
              <td style={cell}><Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label={`Remove ${m.item || 'material'}`} onClick={() => { setMats(mats.filter((_, j) => j !== i)); setDirty(true); }} /></td>
            </tr>
            <tr>
              <td colSpan={6} style={{ padding: '0 4px 8px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) 200px minmax(0, 2fr)', gap: 6 }}>
                  <Input size="small" value={m.maker || ''} placeholder="Manufacturer or brand" aria-label={`Manufacturer of ${m.item || 'material'}`} onChange={(_, d) => chg(setMats, mats, i, 'maker', d.value)} style={{ minWidth: 0 }} />
                  <Input size="small" type="date" contentBefore={<Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>Bought</Text>} value={m.bought || ''} aria-label={`Date ${m.item || 'material'} was bought`} title="Date bought" onChange={(_, d) => chg(setMats, mats, i, 'bought', d.value)} style={{ minWidth: 0 }} />
                  <Input size="small" value={m.notes || ''} placeholder="Notes, e.g. supplier, receipt number" aria-label={`Notes on ${m.item || 'material'}`} onChange={(_, d) => chg(setMats, mats, i, 'notes', d.value)} style={{ minWidth: 0 }} />
                </div>
              </td>
            </tr>
            </Fragment>))}</tbody>
        </table> : <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>No materials yet. Add them from the list, or from what was counted from the design. Prices you enter are remembered for next time.</Text>}
      </section>

      <section aria-label="Money spent">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}><Text weight="semibold">Money spent</Text>
          <Button size="small" appearance="subtle" icon={<AddRegular />} style={{ marginLeft: 'auto' }} onClick={() => { setSpent([...spent, { id: id(), date: new Date().toISOString().slice(0, 10), what: '', amount: '' }]); setDirty(true); }}>Add payment</Button></div>
        <Text size={200} block style={{ color: tokens.colorNeutralForeground3, marginBottom: 4 }}>Materials with a bought date count as spent ({php(paid)}). Record wages paid and anything else here.</Text>
        {spent.map((x, i) => (
          <div key={x.id} style={{ display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr) 110px 32px', gap: 6, padding: '3px 0' }}>
            <Input size="small" type="date" value={x.date} aria-label="Date paid" onChange={(_, d) => chg(setSpent, spent, i, 'date', d.value)} style={{ minWidth: 0 }} />
            <Input size="small" value={x.what} placeholder="Paid for, such as week 1 wages" aria-label="What was paid for" onChange={(_, d) => chg(setSpent, spent, i, 'what', d.value)} style={{ minWidth: 0 }} />
            <Input size="small" type="number" min="0" value={x.amount} contentBefore="₱" aria-label="Amount paid in pesos" onChange={(_, d) => chg(setSpent, spent, i, 'amount', d.value)} style={{ minWidth: 0 }} input={{ style: { textAlign: 'right' } }} />
            <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label="Remove payment" onClick={() => { setSpent(spent.filter((_, j) => j !== i)); setDirty(true); }} />
          </div>))}
      </section>

      <section aria-label="Totals" style={{ background: tokens.colorNeutralBackground3, borderRadius: 8, padding: 12 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th /><th style={{ ...head, textAlign: 'right' }}>PHP</th><th style={{ ...head, textAlign: 'right' }}>USD</th></tr></thead>
          <tbody>
            {[['Labor', labor], ['Materials', material]].map(([l, v]) => <tr key={l}><td style={cell}>{l}</td><td style={{ ...cell, textAlign: 'right' }}>{php(v)}</td><td style={{ ...cell, textAlign: 'right' }}>{usd(v / rate)}</td></tr>)}
            <tr style={{ borderTop: `1px solid ${tokens.colorNeutralStroke2}` }}><td style={cell}><Text weight="semibold">Estimate</Text></td><td style={{ ...cell, textAlign: 'right' }}><Text weight="semibold">{php(total)}</Text></td><td style={{ ...cell, textAlign: 'right' }}><Text weight="semibold">{usd(total / rate)}</Text></td></tr>
            <tr><td style={cell}>Spent so far</td><td style={{ ...cell, textAlign: 'right' }}>{php(out)}</td><td style={{ ...cell, textAlign: 'right' }}>{usd(out / rate)}</td></tr>
            {(total > 0 || st.cost != null) && out > 0 && (() => { const base = total || st.cost, left = base - out; return (
              <tr><td style={cell}><Text style={{ color: left < 0 ? tokens.colorPaletteRedForeground1 : undefined }}>{left < 0 ? 'Over the estimate' : 'Left to spend'}</Text></td>
                <td style={{ ...cell, textAlign: 'right' }}><Text style={{ color: left < 0 ? tokens.colorPaletteRedForeground1 : undefined }}>{php(Math.abs(left))}</Text></td>
                <td style={{ ...cell, textAlign: 'right' }}><Text style={{ color: left < 0 ? tokens.colorPaletteRedForeground1 : undefined }}>{usd(Math.abs(left) / rate)} · {Math.round((out / base) * 100)}% used</Text></td></tr>); })()}
          </tbody>
        </table>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <Text size={200}>₱ per US$1</Text>
          <Input size="small" type="number" min="1" step="0.01" value={fx.rate} onChange={(_, d) => setFx({ rate: d.value, asOf: new Date().toISOString().slice(0, 10), source: 'entered' })} style={{ width: 90, minWidth: 0 }} aria-label="Pesos per US dollar" />
          <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{fx.source === 'entered' ? `set ${fx.asOf}` : `reference rate from ${fx.asOf}; update it to today's`}</Text>
        </div>
      </section>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button appearance="primary" icon={<SaveRegular />} disabled={!dirty} onClick={save}>Save build sheet</Button>
        <Button disabled={!total || total === st.cost} onClick={() => { if (dirty) save(); edit(st.id, { cost: Math.round(total) }, `Cost set from build sheet: ${php(total)} (${usd(total / rate)})`); }}>Use total as cost</Button>
        {st.status !== 'In progress' && st.status !== 'Done' && <Button icon={<PlayRegular />} disabled={!crew.length}
          onClick={() => { if (dirty) save(); edit(st.id, { status: 'In progress', start: new Date().toISOString().slice(0, 10) }, `Construction started: ${crew.length} crew on site (Status: ${st.status} → In progress)`); }}>Start construction</Button>}
      </div>
    </div>
  );
}
