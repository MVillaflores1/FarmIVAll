// "Add a structure": 1. Type (from the library, or a new type you create), 2. Design (size, materials and, for buildings,
// a floor plan with rooms and a 3D preview), 3. Details (name, phase, status, schedule, cost).
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Dropdown, Field, Input,
  MessageBar, MessageBarActions, MessageBarBody, Option, SpinButton, Text, Textarea, tokens,
} from '@fluentui/react-components';
import { AddRegular, SearchRegular, DismissRegular } from '@fluentui/react-icons';
import { MATERIALS, PHASES, STATUSES, LAYOUTS, ROOMY, library, addType } from './project.js';
import { FloorPlan } from './FloorPlan.jsx';
import { MANGO } from './theme.js';

import { SpecFields, SpecCheck } from './SpecPanel.jsx';
import { ruleFor, defaultsOf, evaluate } from './typeRules.js';
import { templates } from './project.js';
import { DESIGNED_ITEMS } from '../shared/design.js';

const STEPS = ['Type', 'Design', 'Details'];
const MAT_LABEL = { frame: 'Frame', roof: 'Roof', walls: 'Walls or sides', floor: 'Floor' };
const today = () => new Date().toISOString().slice(0, 10);
const BLANK = { name: '', phase: 'Phase 1', status: 'Planned', start: today(), days: 30, cost: '', notes: '' };

export function StructureWizard({ open, onClose, onCreate, structures, onOpenExisting }) {
  const [step, setStep] = useState(0);
  const [q, setQ] = useState('');
  const [type, setType] = useState(null);
  const [newType, setNewType] = useState(null);
  const [saveType, setSaveType] = useState(true);
  const [mat, setMat] = useState({});
  const [dims, setDims] = useState({ length: 10, width: 6, height: 3 });
  const [capacity, setCapacity] = useState('');
  const [design, setDesign] = useState(null);       // { rooms, wallH } for buildings
  const [layout, setLayout] = useState('blank');
  const [planKey, setPlanKey] = useState(0);         // remounts the floor plan when a layout is applied
  const [d, setD] = useState(BLANK);
  const [spec, setSpec] = useState({});              // answers to the type's own questions
  const tpls = useMemo(() => templates(), [open]);
  const lib = useMemo(() => library(), [open]);
  const search = useRef(null);
  useEffect(() => { if (open && step === 0) { const t = setTimeout(() => search.current?.focus(), 50); return () => clearTimeout(t); } }, [open, step, newType]);
  const cats = [...new Set(lib.map((t) => t.category))];
  const hits = lib.filter((t) => (t.label + ' ' + t.category).toLowerCase().includes(q.trim().toLowerCase()));
  const exact = lib.some((t) => t.label.toLowerCase() === q.trim().toLowerCase());
  const existing = type ? structures.filter((s) => s.type === type.key) : [];
  const roomy = type && (ROOMY.includes(type.planner) || DESIGNED_ITEMS.includes(type.planner) || newType || type.custom) && !type.line;
  const rule = type && !newType ? ruleFor(type.key) : null;

  const reset = () => { setStep(0); setQ(''); setType(null); setNewType(null); setSaveType(true); setDesign(null); setLayout('blank'); setD(BLANK); setSpec({}); };
  const close = () => { reset(); onClose(); };
  const choose = (t) => {
    const r = ruleFor(t.key), a = defaultsOf(r), e = evaluate(t.key, a, t.dims);
    setSpec(a);
    setType(t); setNewType(null); setMat({ ...t.mat }); setDims({ height: 3, ...t.dims, ...(e?.rec && !e.ok ? e.rec : {}) }); setCapacity(e?.capacity || t.capacity || '');
    setDesign(t.design ? JSON.parse(JSON.stringify(t.design)) : { rooms: [], wallH: 2.7 }); setLayout('blank'); setPlanKey((k) => k + 1);
    const n = structures.filter((s) => s.type === t.key).length;
    setD((x) => ({ ...x, name: `${t.label}${n ? ` ${n + 1}` : ''}` }));
  };
  const startNew = () => {
    const label = q.trim().replace(/^./, (c) => c.toUpperCase());
    const t = { key: 'custom-' + label.toLowerCase().replace(/\W+/g, '-'), label, category: 'Other', planner: 'building', mat: { frame: 'None', roof: 'None', walls: 'None', floor: 'None' }, dims: { length: 3, width: 1, height: 1 } };
    setNewType({ label, category: 'Other' }); setType(t); setMat({ ...t.mat }); setDims({ ...t.dims }); setCapacity(''); setSpec({}); setDesign({ rooms: [], wallH: 2.7 }); setPlanKey((k) => k + 1); setD((x) => ({ ...x, name: label }));
  };
  const applyLayout = (key) => {
    const tp = tpls.find((x) => x.id === key); setLayout(key);
    if (tp) { setDims((x) => ({ ...x, ...tp.dims })); setDesign(JSON.parse(JSON.stringify(tp.design || { rooms: [], wallH: 2.7 }))); if (tp.mat) setMat({ ...tp.mat }); setPlanKey((k) => k + 1); return; }
    const l = LAYOUTS.find((x) => x.key === key);
    if (l.dims) setDims((x) => ({ ...x, ...l.dims })); setDesign({ rooms: l.rooms(), wallH: 2.7 }); setPlanKey((k) => k + 1);
  };
  const answer = (a) => {
    setSpec(a); const e = evaluate(type.key, a, dims); if (e?.capacity) setCapacity(e.capacity);
    if (a.style) { setMat((m0) => ({ ...m0, floor: /on the ground/i.test(a.style) ? 'Concrete slab' : 'Raised slatted floor' })); setPlanKey((k) => k + 1); }
  };
  const useSize = (rec) => { setDims((x) => ({ ...x, ...rec })); setPlanKey((k) => k + 1); };
  const needs = rule && <div style={{ display: 'grid', gap: 10, paddingBottom: 12, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` }}>
    <Text weight="semibold">{rule.title}</Text>
    <SpecFields typeKey={type.key} spec={spec} onChange={answer} />
    <SpecCheck typeKey={type.key} spec={spec} dims={dims} apply={useSize} />
  </div>;
  const can = [!!type && (!newType || newType.label), dims.length > 0, d.name.trim()][step];
  const finish = () => {
    let t = type;
    if (newType) { t = { ...type, label: newType.label, category: newType.category, mat, dims, capacity, design: roomy && design?.rooms?.length ? design : undefined }; if (saveType) addType(t); }
    const hist = [{ at: Date.now(), text: 'Created' }];
    if (roomy && design?.rooms?.length) hist.push({ at: Date.now(), text: `Designed: ${design.rooms.length} rooms` });
    onCreate({ type: t.key, typeLabel: t.label, name: d.name.trim(), mat, dims, capacity, design: roomy && (design?.rooms?.length || design?.openings?.length) ? design : undefined, spec: rule ? spec : undefined,
      phase: d.phase, status: d.status, start: d.start, days: +d.days || 0, cost: d.cost === '' ? null : +d.cost, notes: d.notes, history: hist });
    close();
  };
  const num = (k) => (_, v) => setDims({ ...dims, [k]: Math.max(0, +(v.value ?? v.displayValue) || 0) });
  const matFields = (cols) => (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 8 }}>
      {Object.keys(MATERIALS).map((k) => (
        <Field key={k} label={MAT_LABEL[k]} size="small">
          <Dropdown size="small" value={mat[k]} selectedOptions={[mat[k]]} onOptionSelect={(_, v) => setMat({ ...mat, [k]: v.optionValue })} style={{ minWidth: 0 }}>
            {MATERIALS[k].map((o) => <Option key={o}>{o}</Option>)}
          </Dropdown>
        </Field>
      ))}
    </div>
  );
  const big = step === 1;

  return (
    <Dialog open={open} onOpenChange={(_, v) => !v.open && close()}>
      <DialogSurface style={big ? { maxWidth: 1320, width: 'calc(100vw - 32px)', height: 'calc(100vh - 48px)', padding: 0, display: 'flex' } : { maxWidth: 640, width: 'calc(100vw - 32px)' }}>
        <DialogBody style={big ? { gridTemplateRows: 'auto minmax(0, 1fr) auto', gap: 0, width: '100%', maxHeight: 'none', height: '100%' } : undefined}>
          <DialogTitle style={big ? { padding: '18px 24px 0' } : undefined} action={<Button appearance="subtle" aria-label="Close" icon={<DismissRegular />} onClick={close} style={big ? { marginRight: 16, marginTop: 12 } : undefined} />}>
            {step === 0 ? 'Add a structure' : `${d.name || type?.label}`}
          </DialogTitle>
          <DialogContent style={big ? { padding: 0, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' } : { minWidth: 0, overflowX: 'hidden' }}>
            <ol style={{ listStyle: 'none', display: 'flex', margin: big ? '0 24px' : '0 0 18px', flex: 'none', padding: 0, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` }}>
              {STEPS.map((t, i) => <li key={t} aria-current={i === step ? 'step' : undefined} style={{ padding: '6px 14px 8px', fontWeight: 600, fontSize: 13, color: i === step ? tokens.colorNeutralForeground1 : tokens.colorNeutralForeground3, borderBottom: `2px solid ${i === step ? MANGO : 'transparent'}` }}>{i + 1}. {t}</li>)}
            </ol>

            {step === 0 && <div style={{ display: 'grid', gap: 12 }}>
              <Field label="What are you building?">
                <Input ref={search} contentBefore={<SearchRegular />} placeholder="e.g. water well, workers' quarters, water trough" value={q} onChange={(_, v) => setQ(v.value)} />
              </Field>
              {newType ? <div style={{ display: 'grid', gap: 12, padding: 14, borderRadius: 8, background: tokens.colorNeutralBackground3 }}>
                <Text weight="semibold">New structure type</Text>
                <Field label="Name"><Input value={newType.label} onChange={(_, v) => setNewType({ ...newType, label: v.value })} /></Field>
                <Field label="Group"><Dropdown value={newType.category} selectedOptions={[newType.category]} onOptionSelect={(_, v) => setNewType({ ...newType, category: v.optionValue })}>
                  {[...cats, 'Other'].filter((c, i, a) => a.indexOf(c) === i).map((c) => <Option key={c}>{c}</Option>)}</Dropdown></Field>
                <Checkbox checked={saveType} onChange={(_, v) => setSaveType(!!v.checked)} label="Save to the structure library, with the design, so I can pick it next time" />
              </div> : <>
                <div role="listbox" aria-label="Structure types" style={{ maxHeight: 300, overflowY: 'auto', border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: 8 }}>
                  {hits.map((t) => {
                    const n = structures.filter((s) => s.type === t.key).length, on = type?.key === t.key;
                    return (
                      <button key={t.key} role="option" aria-selected={on} onClick={() => choose(t)}
                        style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 12, padding: '10px 14px', border: 0, borderBottom: `1px solid ${tokens.colorNeutralStroke3}`, background: on ? tokens.colorBrandBackground2 : 'transparent', font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer' }}>
                        <span style={{ flex: 1 }}><Text weight="semibold" block>{t.label}</Text><Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{t.category}{t.custom ? ' · your type' : ''}</Text></span>
                        {n > 0 && <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{n} on this farm</Text>}
                      </button>
                    );
                  })}
                  {!hits.length && <Text block style={{ padding: 14, color: tokens.colorNeutralForeground3 }}>Nothing in the library matches “{q}”.</Text>}
                </div>
                {q.trim() && !exact && (hits.length
                  ? <Button appearance="transparent" size="small" icon={<AddRegular />} onClick={startNew} style={{ justifySelf: 'start' }}>Not listed? Create a new type called “{q.trim()}”</Button>
                  : <Button icon={<AddRegular />} onClick={startNew} style={{ justifySelf: 'start' }}>Create a new type: “{q.trim()}”</Button>)}
                {existing.length > 0 && <MessageBar intent="info" layout="multiline">
                  <MessageBarBody>This farm already has {existing.length === 1 ? 'one' : existing.length}: {existing.map((s) => `${s.name} (${s.status.toLowerCase()})`).join(', ')}.</MessageBarBody>
                  <MessageBarActions><Button size="small" onClick={() => { onOpenExisting(existing[0].id); close(); }}>Open {existing[0].name}</Button></MessageBarActions>
                </MessageBar>}
              </>}
            </div>}

            {step === 1 && roomy && <FloorPlan key={planKey} embedded
              st={{ name: d.name, type: type.key, typeLabel: type.label, mat, dims: { ...dims }, design, spec }}
              onChange={(x) => { setDims((o) => ({ ...o, length: x.dims.length, width: x.dims.width })); setDesign(x.design); }}
              extraLeft={<div style={{ display: 'grid', gap: 10, paddingBottom: 12, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` }}>
                {needs}
                <Field label="Start from a layout or saved template" size="small">
                  <Dropdown size="small" value={(LAYOUTS.find((l) => l.key === layout) || { label: `Template: ${tpls.find((x) => x.id === layout)?.name}` }).label} selectedOptions={[layout]} onOptionSelect={(_, v) => applyLayout(v.optionValue)} style={{ minWidth: 0 }}>
                    {tpls.map((x) => <Option key={x.id} value={x.id} text={`Template: ${x.name}`}>{`Template: ${x.name} (${x.dims.length} × ${x.dims.width} m)`}</Option>)}
                    {LAYOUTS.map((l) => <Option key={l.key} value={l.key}>{l.label}</Option>)}</Dropdown>
                </Field>
                <Text weight="semibold">Made of</Text>
                {matFields(2)}
                <Field label="Capacity" size="small"><Input size="small" value={capacity} placeholder="e.g. 2 bedrooms, 8 workers" onChange={(_, v) => setCapacity(v.value)} /></Field>
              </div>} />}

            {step === 1 && !roomy && <div style={{ display: 'grid', gridTemplateColumns: '360px minmax(0, 1fr)', minHeight: 0, flex: 1 }}>
              <div style={{ padding: 20, display: 'grid', gap: 14, alignContent: 'start', overflowY: 'auto', borderRight: `1px solid ${tokens.colorNeutralStroke2}` }}>
                {needs}
                <Text weight="semibold">Size</Text>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                  <Field label="Length (m)" size="small"><SpinButton size="small" value={dims.length} min={0} max={500} step={0.5} onChange={num('length')} /></Field>
                  <Field label="Width (m)" size="small"><SpinButton size="small" value={dims.width} min={0} max={200} step={0.5} onChange={num('width')} /></Field>
                  <Field label="Height (m)" size="small"><SpinButton size="small" value={dims.height} min={0} max={30} step={0.1} onChange={num('height')} /></Field>
                </div>
                <Field label="Capacity" size="small" hint="e.g. 2,000 birds, 60 pigs or 5,000 L"><Input size="small" value={capacity} onChange={(_, v) => setCapacity(v.value)} /></Field>
                <Text weight="semibold">Made of</Text>
                {matFields(2)}
              </div>
              <div style={{ display: 'grid', placeItems: 'center', background: tokens.colorNeutralBackground2, padding: 24 }}>
                <Footprint L={dims.length} W={dims.width} label={type.label} />
              </div>
            </div>}

            {step === 2 && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <Field label="Name" required style={{ gridColumn: '1 / -1' }}><Input value={d.name} onChange={(_, v) => setD({ ...d, name: v.value })} /></Field>
              <Field label="Phase"><Dropdown value={d.phase} selectedOptions={[d.phase]} onOptionSelect={(_, v) => setD({ ...d, phase: v.optionValue })}>{PHASES.map((p) => <Option key={p}>{p}</Option>)}</Dropdown></Field>
              <Field label="Status"><Dropdown value={d.status} selectedOptions={[d.status]} onOptionSelect={(_, v) => setD({ ...d, status: v.optionValue })}>{STATUSES.map((p) => <Option key={p}>{p}</Option>)}</Dropdown></Field>
              <Field label="Start"><Input type="date" value={d.start} onChange={(_, v) => setD({ ...d, start: v.value })} /></Field>
              <Field label="Days to build"><SpinButton value={d.days} min={0} max={720} onChange={(_, v) => setD({ ...d, days: Math.max(0, +(v.value ?? v.displayValue) || 0) })} /></Field>
              <Field label="Cost (₱)" hint="Leave blank until you have a quote, or build it up in the build sheet" style={{ gridColumn: '1 / -1' }}><Input type="number" min="0" value={d.cost} onChange={(_, v) => setD({ ...d, cost: v.value })} /></Field>
              <Field label="Notes" style={{ gridColumn: '1 / -1' }}><Textarea value={d.notes} onChange={(_, v) => setD({ ...d, notes: v.value })} resize="vertical" /></Field>
              <Text size={200} style={{ gridColumn: '1 / -1', color: tokens.colorNeutralForeground3 }}>
                {type?.label} · {dims.length} × {dims.width} m · {[mat.frame, mat.walls, mat.roof].filter((m) => m && m !== 'None').join(', ') || 'materials not set'}{design?.rooms?.length && roomy ? ` · ${design.rooms.length} rooms` : ''}
              </Text>
            </div>}
          </DialogContent>
          <DialogActions style={big ? { padding: '12px 24px', borderTop: `1px solid ${tokens.colorNeutralStroke2}` } : undefined}>
            <Button onClick={() => (step ? setStep(step - 1) : close())}>{step ? 'Back' : 'Cancel'}</Button>
            {step < 2 ? <Button appearance="primary" disabled={!can} onClick={() => setStep(step + 1)}>Next</Button>
              : <Button appearance="primary" disabled={!can} onClick={finish}>Add structure</Button>}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}

// Top-down outline with dimensions, for structures sized as a whole.
function Footprint({ L, W, label }) {
  const k = Math.min(520 / Math.max(L, 1), 340 / Math.max(W, 1)), P = 40, w = L * k, h = W * k;
  return (
    <svg viewBox={`0 0 ${w + P * 2} ${h + P * 2}`} style={{ width: '100%', maxWidth: w + P * 2, height: 'auto', background: '#fff', borderRadius: 8, boxShadow: tokens.shadow4 }} role="img" aria-label={`${label}, ${L} by ${W} metres`}>
      <rect x={P} y={P} width={w} height={h} fill="#e6efe7" stroke="#1c2620" strokeWidth="3" />
      <text x={P + w / 2} y={P - 12} textAnchor="middle" fontSize="13" fill="#5b665f">{L} m</text>
      <text x={P - 12} y={P + h / 2} textAnchor="middle" fontSize="13" fill="#5b665f" transform={`rotate(-90 ${P - 12} ${P + h / 2})`}>{W} m</text>
      <text x={P + w / 2} y={P + h / 2} textAnchor="middle" fontSize="15" fontWeight="600" fill="#1c2620">{label}</text>
      <text x={P + w / 2} y={P + h / 2 + 20} textAnchor="middle" fontSize="13" fill="#5b665f">{(L * W).toLocaleString(undefined, { maximumFractionDigits: 1 })} m²</text>
    </svg>
  );
}
