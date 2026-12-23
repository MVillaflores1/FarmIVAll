// One structure, from plan to built: summary, design, build sheet, tasks and history on one page.
import { useEffect, useMemo, useState } from 'react';
import {
  Badge, Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Dropdown, Field, Input, Option, ProgressBar, Tab, TabList,
  Text, Textarea, Title2, Tooltip, tokens,
} from '@fluentui/react-components';
import {
  ArrowLeftRegular, EditRegular, CopyRegular, DeleteRegular, MapRegular, CheckmarkCircleFilled, CircleRegular, AddRegular, BuildingRegular, ArrowRightRegular, DesignIdeasRegular,
} from '@fluentui/react-icons';
import { BuildSheet, spentOf } from './BuildSheet.jsx';
import { PHASES, STATUSES, STATUS_COLOR, MATERIALS, money, size, designable } from './project.js';
import { thumbOf } from './thumb.js';
import { SpecFields, SpecCheck } from './SpecPanel.jsx';
import { ruleFor, defaultsOf, evaluate } from './typeRules.js';
import { addTemplate } from './project.js';
import { resolveDesign } from '../shared/design.js';
import { MANGO } from './theme.js';

const dfmt = (iso) => (iso ? new Date(iso + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const today = () => new Date().toISOString().slice(0, 10);

// Where a structure stands on the way from plan to built.
export function stagesOf(st) {
  const can = designable(st), b = st.build || {};
  const estimated = st.cost != null || (b.crew?.length || 0) + (b.materials?.length || 0) > 0;
  const steps = [
    { k: 'plan', label: 'Planned', done: true },
    ...(can ? [{ k: 'design', label: 'Designed', done: !!st.design }] : []),
    { k: 'estimate', label: 'Estimated', done: estimated },
    { k: 'approve', label: 'Approved', done: ['Approved', 'In progress', 'Done'].includes(st.status) },
    { k: 'build', label: 'Under construction', done: ['In progress', 'Done'].includes(st.status) },
    { k: 'done', label: 'Built', done: st.status === 'Done' },
  ];
  if (st.status === 'Done') steps.forEach((x) => { x.done = true; });   // already built: earlier paperwork no longer blocks it
  const next = steps.find((x) => !x.done) || null;
  return { steps, next, pct: Math.round((steps.filter((x) => x.done).length - 1) / (steps.length - 1) * 100) };
}

export function Thumb({ st, w = 96, h = 66 }) {
  const url = useMemo(() => (designable(st) ? thumbOf(st) : null), [st.dims, st.design, st.mat]);
  return (
    <span style={{ width: w, height: h, flex: 'none', borderRadius: 8, background: tokens.colorNeutralBackground3, display: 'inline-grid', placeItems: 'center', overflow: 'hidden' }} aria-hidden>
      {url ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <BuildingRegular fontSize={Math.round(h * 0.42)} style={{ color: tokens.colorNeutralForeground4 }} />}
    </span>
  );
}

export function StructurePage({ s, st, tasks, fx, setFx, edit, onBack, openDesign, showOnPlan, addTask, editTask, duplicate, remove }) {
  const [tab, setTab] = useState('summary');
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { setTab('summary'); setNote(''); }, [st.id]);
  const can = designable(st), linked = tasks.filter((t) => t.structure === st.id), { steps, next, pct } = stagesOf(st);
  const d = can ? resolveDesign(st) : null;
  const rule = ruleFor(st.type), spec = { ...defaultsOf(rule), ...(st.spec || {}) };
  const [tpl, setTpl] = useState(null);
  const paidOut = spentOf(st);
  const act = {
    design: ['Open the design tool', () => openDesign(st.id)],
    estimate: ['Fill in the build sheet', () => setTab('build')],
    approve: ['Mark as approved', () => edit(st.id, { status: 'Approved' }, `Status: ${st.status} → Approved`)],
    build: ['Start construction', () => edit(st.id, { status: 'In progress', start: today() }, `Construction started (Status: ${st.status} → In progress)`)],
    done: ['Mark as built', () => edit(st.id, { status: 'Done' }, `Status: ${st.status} → Done`)],
  }[next?.k];
  const why = { design: 'No design has been saved yet.', estimate: 'There is no cost or build sheet yet.', approve: 'Designed and estimated. Approve it to schedule the build.', build: 'Approved and ready to build.', done: 'Construction is under way.' }[next?.k];
  const row = (k, v) => <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 12, padding: '7px 0', borderBottom: `1px solid ${tokens.colorNeutralStroke3}` }}><Text className={s.muted}>{k}</Text><Text>{v || '—'}</Text></div>;
  const sheet = st.build ? (st.build.crew || []).reduce((t, c) => t + (+c.rate || 0) * (+c.days || 0), 0) + (st.build.materials || []).reduce((t, m) => t + (+m.qty || 0) * (+m.cost || 0), 0) : 0;

  return (
    <div className={s.page}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
        <Tooltip content="Back to Structures" relationship="label"><Button appearance="subtle" icon={<ArrowLeftRegular />} onClick={onBack} /></Tooltip>
        <Thumb st={st} w={120} h={82} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <Title2 as="h1">{st.name}</Title2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 2 }}>
            <Text className={s.muted}>{st.typeLabel}{st.capacity ? ` · ${st.capacity}` : ''}</Text>
            <Badge appearance="tint" color={STATUS_COLOR[st.status]}>{st.status}</Badge>
            <Text size={200} className={s.muted}>{st.phase}</Text>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button icon={<EditRegular />} onClick={() => setEditing(true)}>Edit details</Button>
          <Button icon={<MapRegular />} onClick={showOnPlan}>Site plan</Button>
          <Button icon={<CopyRegular />} onClick={duplicate}>Duplicate</Button>
          <Tooltip content="Delete this structure" relationship="label"><Button icon={<DeleteRegular />} onClick={() => setConfirm(true)} /></Tooltip>
        </div>
      </div>

      <div className={s.panel} style={{ marginBottom: 18 }}>
        <ol aria-label="Progress" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {steps.map((x, i) => (
            <li key={x.k} aria-current={next?.k === x.k ? 'step' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 120px', minWidth: 0 }}>
              {x.done ? <CheckmarkCircleFilled fontSize={20} style={{ color: tokens.colorPaletteGreenForeground1, flex: 'none' }} /> : <CircleRegular fontSize={20} style={{ color: next?.k === x.k ? MANGO : tokens.colorNeutralForeground4, flex: 'none' }} />}
              <Text weight={next?.k === x.k ? 'semibold' : 'regular'} style={{ color: x.done || next?.k === x.k ? undefined : tokens.colorNeutralForeground3, whiteSpace: 'nowrap' }}>{x.label}</Text>
              {i < steps.length - 1 && <span style={{ flex: 1, height: 2, minWidth: 8, background: x.done ? tokens.colorPaletteGreenForeground1 : tokens.colorNeutralStroke2, borderRadius: 2 }} />}
            </li>
          ))}
        </ol>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14, flexWrap: 'wrap' }}>
          <ProgressBar value={pct / 100} thickness="large" style={{ flex: '1 1 160px', maxWidth: 260 }} aria-label="Progress" />
          <Text size={200} className={s.muted} style={{ fontVariantNumeric: 'tabular-nums' }}>{pct}%</Text>
          {st.status === 'On hold' ? <Text style={{ flex: '2 1 240px' }}>On hold. Change the status in Edit details to continue.</Text>
            : next ? <><Text style={{ flex: '2 1 240px' }}><Text weight="semibold">Next: {next.label.toLowerCase()}.</Text> {why}</Text>
              <Button appearance="primary" icon={<ArrowRightRegular />} iconPosition="after" onClick={act[1]}>{act[0]}</Button></>
              : <Text style={{ flex: '2 1 240px' }}>Built. Nothing left to do here.</Text>}
        </div>
      </div>

      <TabList selectedValue={tab} onTabSelect={(_, v) => setTab(v.value)} style={{ marginBottom: 16 }}>
        <Tab value="summary">Summary</Tab>
        {can && <Tab value="design">Design</Tab>}
        <Tab value="build">Build sheet</Tab>
        <Tab value="tasks">Tasks{linked.length ? ` (${linked.length})` : ''}</Tab>
        <Tab value="history">History ({st.history.length})</Tab>
      </TabList>

      {tab === 'summary' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18, alignItems: 'start' }}>
          <div className={s.panel}>
            <Text weight="semibold" block style={{ marginBottom: 6 }}>Details</Text>
            {row('Type', st.typeLabel)}{row('Size', size(st.dims))}{row('Capacity', st.capacity)}{row('Phase', st.phase)}
            {row('Start', dfmt(st.start))}{row('Build time', st.days ? `About ${st.days} days` : '')}
            {row('Frame', st.mat.frame)}{row('Roof', st.mat.roof)}{row('Walls or sides', st.mat.walls)}{row('Floor', st.mat.floor)}{row('Notes', st.notes)}
          </div>
          <div style={{ display: 'grid', gap: 18 }}>
            {rule && <div className={s.panel}>
              <Text weight="semibold" block style={{ marginBottom: 6 }}>{rule.title}</Text>
              {rule.ask.map((q) => row(q.label, typeof spec[q.k] === 'number' ? spec[q.k].toLocaleString() : spec[q.k]))}
              <div style={{ marginTop: 10 }}><SpecCheck typeKey={st.type} spec={spec} dims={st.dims} apply={(rec) => edit(st.id, { dims: { ...st.dims, ...rec } }, `Resized to the recommended ${rec.length} × ${rec.width} m`)} /></div>
            </div>}
            <div className={s.panel}>
              <Text weight="semibold" block style={{ marginBottom: 6 }}>Cost</Text>
              {row('Estimate', st.cost != null ? `${money(st.cost)} · $${Math.round(st.cost / fx.rate).toLocaleString()}` : 'No estimate yet')}
              {row('Build sheet total', sheet ? money(sheet) : 'Not filled in')}
              {row('Spent so far', paidOut.total ? `${money(paidOut.total)}${st.cost ? ` · ${Math.round((paidOut.total / st.cost) * 100)}% of the estimate` : ''}` : 'Nothing recorded')}
              <Button style={{ marginTop: 12 }} onClick={() => setTab('build')}>Open build sheet</Button>
            </div>
            <div className={s.panel}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}><Text weight="semibold" style={{ flex: 1 }}>Tasks</Text><Button size="small" appearance="subtle" icon={<AddRegular />} onClick={() => addTask(st.id)}>Add task</Button></div>
              {linked.length ? linked.slice(0, 5).map((t) => <Text key={t.id} block size={300} style={{ padding: '3px 0' }}>{t.col === 'Done' ? '✓ ' : '• '}{t.title} <Text size={200} className={s.muted}>{t.col}</Text></Text>)
                : <Text size={300} className={s.muted}>No tasks for this structure yet.</Text>}
            </div>
          </div>
        </div>
      )}

      {tab === 'design' && can && (
        <div className={s.panel} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24, alignItems: 'center' }}>
          <Thumb st={st} w="100%" h={300} />
          <div>
            <Text weight="semibold" block style={{ marginBottom: 6 }}>{st.design ? 'Design' : 'Starting design'}</Text>
            {!st.design && <Text block size={300} className={s.muted} style={{ marginBottom: 8 }}>Nothing has been drawn yet, so this is the standard {st.typeLabel.toLowerCase()} at this size. The site plan shows the same model.</Text>}
            {row('Footprint', `${d.L} × ${d.W} m`)}{row('Wall height', `${d.H} m`)}{row('Rooms', d.rooms.length ? d.rooms.map((r) => r.name).join(', ') : 'One open space')}
            {row('Doors and windows', `${d.openings.filter((o) => o.type === 'door').length} doors, ${d.openings.filter((o) => o.type === 'window').length} windows`)}
            {row('Roof', d.roof === 'None' ? 'Not drawn' : `${d.roof}, ${d.roofP.pitch}° pitch`)}{row('Floor', d.floorP.elev >= 0.3 ? `Raised ${d.floorP.elev} m on posts` : 'On the ground')}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
              <Button appearance="primary" icon={<DesignIdeasRegular />} onClick={() => openDesign(st.id)}>Open the design tool: 2D and 3D</Button>
              <Button onClick={() => setTpl(`${st.typeLabel}, ${st.dims.length} × ${st.dims.width} m`)}>Save as a template</Button>
            </div>
          </div>
        </div>
      )}

      {tab === 'build' && <div className={s.panel}><BuildSheet key={st.id} st={st} edit={edit} fx={fx} setFx={setFx} /></div>}

      {tab === 'tasks' && (
        <div className={s.panel}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}><Text weight="semibold" style={{ flex: 1 }}>Tasks for {st.name}</Text><Button appearance="primary" icon={<AddRegular />} onClick={() => addTask(st.id)}>Add task</Button></div>
          {linked.length ? linked.map((t) => (
            <button key={t.id} onClick={() => editTask(t)} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 12, width: '100%', textAlign: 'left', padding: '9px 4px', border: 0, borderTop: `1px solid ${tokens.colorNeutralStroke3}`, background: 'transparent', font: 'inherit', color: 'inherit', cursor: 'pointer' }}>
              <Text>{t.title}</Text><Text size={200} className={s.muted}>{t.who || 'Unassigned'}{t.due ? ` · due ${dfmt(t.due)}` : ''}</Text><Badge appearance="tint" color={t.col === 'Done' ? 'success' : t.col === 'Blocked' ? 'danger' : 'informative'}>{t.col}</Badge>
            </button>
          )) : <Text className={s.muted}>No tasks yet. Add the first one, such as ordering materials or pouring the slab.</Text>}
        </div>
      )}

      {tab === 'history' && (
        <div className={s.panel}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <Textarea value={note} onChange={(_, v) => setNote(v.value)} placeholder="Add a note, such as a delivery received" style={{ flex: 1 }} resize="vertical" />
            <Button disabled={!note.trim()} onClick={() => { edit(st.id, {}, `Note: ${note.trim()}`); setNote(''); }}>Add note</Button>
          </div>
          <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {[...st.history].reverse().map((h, i) => (
              <li key={i} style={{ display: 'grid', gridTemplateColumns: '12px 1fr', gap: 10, padding: '7px 0' }}>
                <span style={{ width: 8, height: 8, borderRadius: 8, marginTop: 6, background: i ? tokens.colorNeutralStroke1 : MANGO }} />
                <span><Text block size={300}>{h.text}</Text><Text size={200} className={s.muted}>{new Date(h.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</Text></span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <Dialog open={tpl != null} onOpenChange={(_, v) => !v.open && setTpl(null)}>
        <DialogSurface style={{ maxWidth: 440 }}><DialogBody>
          <DialogTitle>Save this design as a template</DialogTitle>
          <DialogContent><Field label="Template name" hint="It appears under “Start from a layout or saved template” when you add a structure."><Input value={tpl || ''} onChange={(_, v) => setTpl(v.value)} /></Field></DialogContent>
          <DialogActions><Button onClick={() => setTpl(null)}>Cancel</Button><Button appearance="primary" disabled={!tpl?.trim()} onClick={() => {
            addTemplate({ name: tpl.trim(), type: st.type, typeLabel: st.typeLabel, dims: { ...st.dims }, mat: { ...st.mat }, design: { rooms: d.rooms, openings: d.openings, wallH: d.H, roof: d.roof, walls: d.walls, roofP: d.roofP, floorP: d.floorP } });
            edit(st.id, {}, `Design saved as the template “${tpl.trim()}”`); setTpl(null);
          }}>Save template</Button></DialogActions>
        </DialogBody></DialogSurface>
      </Dialog>
      {editing && <EditDetails st={st} close={() => setEditing(false)} save={(patch, text) => { edit(st.id, patch, text); setEditing(false); }} />}
      <Dialog open={confirm} onOpenChange={(_, v) => setConfirm(v.open)}>
        <DialogSurface style={{ maxWidth: 460 }}><DialogBody>
          <DialogTitle>Delete {st.name}?</DialogTitle>
          <DialogContent>
            <Text block>This removes the structure, its design, build sheet and history, and takes it off the site plan.{linked.length ? ` Its ${linked.length} task${linked.length > 1 ? 's' : ''} stay on the board, no longer linked.` : ''}</Text>
            <Text block style={{ marginTop: 8 }}>It can’t be undone. Save the farm to a file first if you might want it back.</Text>
          </DialogContent>
          <DialogActions><Button onClick={() => setConfirm(false)}>Keep it</Button><Button appearance="primary" style={{ background: tokens.colorPaletteRedBackground3 }} onClick={() => { setConfirm(false); remove(); }}>Delete structure</Button></DialogActions>
        </DialogBody></DialogSurface>
      </Dialog>
    </div>
  );
}

const LABEL = { name: 'Name', capacity: 'Capacity', length: 'Length', width: 'Width', height: 'Height', phase: 'Phase', status: 'Status', start: 'Start', days: 'Build days', cost: 'Cost', notes: 'Notes', frame: 'Frame', roof: 'Roof', walls: 'Walls', floor: 'Floor' };
function EditDetails({ st, close, save }) {
  const rule = ruleFor(st.type);
  const [spec, setSpec] = useState({ ...defaultsOf(rule), ...(st.spec || {}) });
  const [f, setF] = useState({ name: st.name, capacity: st.capacity || '', length: st.dims.length ?? '', width: st.dims.width ?? '', height: st.dims.height ?? '', phase: st.phase, status: st.status, start: st.start || '', days: st.days ?? '', cost: st.cost ?? '', notes: st.notes || '', ...st.mat });
  const set = (k) => (_, v) => setF({ ...f, [k]: v.value ?? v.optionValue });
  const n = (v) => (v === '' || v == null ? null : +v);
  const bad = !f.name.trim() || !(+f.length > 0) || !(+f.width > 0);
  const submit = () => {
    const before = { name: st.name, capacity: st.capacity || '', length: st.dims.length ?? '', width: st.dims.width ?? '', height: st.dims.height ?? '', phase: st.phase, status: st.status, start: st.start || '', days: st.days ?? '', cost: st.cost ?? '', notes: st.notes || '', ...st.mat };
    const changed = Object.keys(LABEL).filter((k) => String(f[k] ?? '') !== String(before[k] ?? ''));
    const specChanged = rule && JSON.stringify(spec) !== JSON.stringify({ ...defaultsOf(rule), ...(st.spec || {}) });
    if (!changed.length && !specChanged) { close(); return; }
    const patch = { name: f.name.trim(), capacity: f.capacity.trim(), dims: { ...st.dims, length: +f.length, width: +f.width, height: n(f.height) ?? st.dims.height }, phase: f.phase, status: f.status, start: f.start, days: n(f.days), cost: n(f.cost), notes: f.notes,
      mat: { frame: f.frame, roof: f.roof, walls: f.walls, floor: f.floor }, ...(rule ? { spec } : {}) };
    if (specChanged) { const e = evaluate(st.type, spec, patch.dims); if (e?.capacity && f.capacity === (st.capacity || '')) patch.capacity = e.capacity; }
    save(patch, 'Edited: ' + [...(specChanged ? [`${rule.title.toLowerCase()} details`] : []), ...changed.map((k) => (k === 'notes' ? 'notes' : `${LABEL[k].toLowerCase()} ${before[k] === '' ? 'none' : before[k]} → ${f[k] === '' ? 'none' : f[k]}`))].join('; '));
  };
  const pick = (label, k, opts) => <Field label={label}><Dropdown value={f[k]} selectedOptions={[f[k]]} onOptionSelect={set(k)} style={{ minWidth: 0 }}>{opts.map((o) => <Option key={o}>{o}</Option>)}</Dropdown></Field>;
  const two = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }, three = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 };
  return (
    <Dialog open onOpenChange={(_, v) => !v.open && close()}>
      <DialogSurface style={{ maxWidth: 620 }}><DialogBody>
        <DialogTitle>Edit {st.name}</DialogTitle>
        <DialogContent style={{ display: 'grid', gap: 12 }}>
          <div style={two}>
            <Field label="Name" required validationMessage={f.name.trim() ? undefined : 'Give it a name'}><Input value={f.name} onChange={set('name')} /></Field>
            <Field label="Capacity" hint="Such as 2,000 birds or 5,000 L"><Input value={f.capacity} onChange={set('capacity')} /></Field>
          </div>
          <div style={three}>
            <Field label="Length (m)" required><Input type="number" min="0.5" step="0.5" value={f.length} onChange={set('length')} /></Field>
            <Field label="Width (m)" required><Input type="number" min="0.5" step="0.5" value={f.width} onChange={set('width')} /></Field>
            <Field label="Height (m)"><Input type="number" min="0" step="0.1" value={f.height} onChange={set('height')} /></Field>
          </div>
          {rule && <div style={{ padding: 12, borderRadius: 8, background: tokens.colorNeutralBackground3, display: 'grid', gap: 10 }}>
            <Text weight="semibold">{rule.title}</Text>
            <SpecFields typeKey={st.type} spec={spec} onChange={setSpec} size="medium" cols={3} />
            <SpecCheck typeKey={st.type} spec={spec} dims={{ length: +f.length, width: +f.width }} apply={(rec) => setF({ ...f, length: rec.length, width: rec.width })} />
          </div>}
          {st.design && (+f.length !== st.dims.length || +f.width !== st.dims.width) && <Text size={200} style={{ color: tokens.colorPaletteDarkOrangeForeground1 }}>This structure has a drawn design. Rooms keep their position, so check the design after changing the size.</Text>}
          <div style={two}>{pick('Phase', 'phase', PHASES)}{pick('Status', 'status', STATUSES)}</div>
          <div style={three}>
            <Field label="Start date"><Input type="date" value={f.start} onChange={set('start')} /></Field>
            <Field label="Build days"><Input type="number" min="0" value={f.days} onChange={set('days')} /></Field>
            <Field label="Cost (₱)"><Input type="number" min="0" value={f.cost} onChange={set('cost')} /></Field>
          </div>
          <div style={two}>{pick('Frame', 'frame', MATERIALS.frame)}{pick('Roof', 'roof', MATERIALS.roof)}{pick('Walls or sides', 'walls', MATERIALS.walls)}{pick('Floor', 'floor', MATERIALS.floor)}</div>
          <Field label="Notes"><Textarea value={f.notes} onChange={set('notes')} resize="vertical" /></Field>
        </DialogContent>
        <DialogActions><Button onClick={close}>Cancel</Button><Button appearance="primary" disabled={bad} onClick={submit}>Save changes</Button></DialogActions>
      </DialogBody></DialogSurface>
    </Dialog>
  );
}
