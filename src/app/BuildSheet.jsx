// Build sheet for one structure: the crew (daily rates) and the materials (quantity, unit cost), totalled in PHP and USD.
// Costs are only what the user enters. The exchange rate is editable and dated.
import { Fragment, useMemo, useState } from 'react';
import { Button, Input, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, Text, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular, PeopleRegular, BoxRegular, PlayRegular, SaveRegular } from '@fluentui/react-icons';
import { quantities } from './FloorPlan.jsx';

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
  const [dirty, setDirty] = useState(false);
  const rate = n(fx.rate) || 1;
  const labor = crew.reduce((t, c) => t + n(c.rate) * n(c.days), 0);
  const material = mats.reduce((t, m) => t + n(m.qty) * n(m.cost), 0);
  const total = labor + material;
  const q = useMemo(() => (st.design?.rooms?.length ? quantities(st.design.rooms, st.dims.length, st.dims.width, st.design.wallH || 2.7, st.design.openings || [], st.design.walls || {}, st.mat?.walls) : null), [st]);
  const chg = (set, list, i, k, v) => { set(list.map((r, j) => (j === i ? { ...r, [k]: v } : r))); setDirty(true); };
  const addMat = (item, unit) => {
    // Hollow blocks: start from the floor plan's estimate when there is one.
    const qty = q && item.startsWith('Concrete hollow') ? q.blocks : '';
    setMats([...mats, { id: id(), item, unit, qty, cost: '' }]); setDirty(true);
  };
  const bought = mats.filter((m) => m.bought).length;
  const save = () => { edit(st.id, { build: { crew, materials: mats } }, `Build sheet saved: ${crew.length} crew, ${mats.length} materials${bought ? ` (${bought} bought)` : ''}, ${php(total)} (${usd(total / rate)})`); setDirty(false); };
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
            <MenuPopover><MenuList>{MATS.map(([m, u]) => <MenuItem key={m} onClick={() => addMat(m, u)}>{m}</MenuItem>)}<MenuItem onClick={() => addMat('', 'pcs')}>Other…</MenuItem></MenuList></MenuPopover></Menu>
        </div>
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
        </table> : <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>No materials yet. Hollow blocks start from the floor plan's estimate when the structure has one.</Text>}
      </section>

      <section aria-label="Totals" style={{ background: tokens.colorNeutralBackground3, borderRadius: 8, padding: 12 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th /><th style={{ ...head, textAlign: 'right' }}>PHP</th><th style={{ ...head, textAlign: 'right' }}>USD</th></tr></thead>
          <tbody>
            {[['Labor', labor], ['Materials', material]].map(([l, v]) => <tr key={l}><td style={cell}>{l}</td><td style={{ ...cell, textAlign: 'right' }}>{php(v)}</td><td style={{ ...cell, textAlign: 'right' }}>{usd(v / rate)}</td></tr>)}
            <tr style={{ borderTop: `1px solid ${tokens.colorNeutralStroke2}` }}><td style={cell}><Text weight="semibold">Total</Text></td><td style={{ ...cell, textAlign: 'right' }}><Text weight="semibold">{php(total)}</Text></td><td style={{ ...cell, textAlign: 'right' }}><Text weight="semibold">{usd(total / rate)}</Text></td></tr>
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
