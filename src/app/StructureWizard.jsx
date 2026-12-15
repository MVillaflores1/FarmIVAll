// "Add a structure" quiz: what it is (from the library, or a new type you create), what it is made of, its size, then name and plan.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Dropdown, Field, Input,
  MessageBar, MessageBarActions, MessageBarBody, Option, SpinButton, Text, Textarea, tokens,
} from '@fluentui/react-components';
import { AddRegular, SearchRegular, DismissRegular } from '@fluentui/react-icons';
import { MATERIALS, PHASES, STATUSES, library, addType } from './project.js';
import { MANGO } from './theme.js';

const STEPS = ['Type', 'Materials', 'Size', 'Details'];
const MAT_LABEL = { frame: 'Frame', roof: 'Roof', walls: 'Walls or sides', floor: 'Floor' };
const today = () => new Date().toISOString().slice(0, 10);

export function StructureWizard({ open, onClose, onCreate, structures, onOpenExisting }) {
  const [step, setStep] = useState(0);
  const [q, setQ] = useState('');
  const [type, setType] = useState(null);          // a library entry
  const [newType, setNewType] = useState(null);    // { label, category } when creating one
  const [saveType, setSaveType] = useState(true);
  const [mat, setMat] = useState({});
  const [dims, setDims] = useState({ length: 10, width: 6, height: 3 });
  const [capacity, setCapacity] = useState('');
  const [d, setD] = useState({ name: '', phase: 'Phase 1', status: 'Planned', start: today(), days: 30, cost: '', notes: '' });
  const lib = useMemo(() => library(), [open]);
  const search = useRef(null);
  // Put the cursor in "What are you building?" (Fluent would otherwise focus the close button).
  useEffect(() => { if (open && step === 0) { const t = setTimeout(() => search.current?.focus(), 50); return () => clearTimeout(t); } }, [open, step, newType]);
  const cats = [...new Set(lib.map((t) => t.category))];
  const hits = lib.filter((t) => (t.label + ' ' + t.category).toLowerCase().includes(q.trim().toLowerCase()));
  const exact = lib.some((t) => t.label.toLowerCase() === q.trim().toLowerCase());
  const existing = type ? structures.filter((s) => s.type === type.key) : [];

  const reset = () => { setStep(0); setQ(''); setType(null); setNewType(null); setSaveType(true); setD({ name: '', phase: 'Phase 1', status: 'Planned', start: today(), days: 30, cost: '', notes: '' }); };
  const close = () => { reset(); onClose(); };
  const choose = (t) => {
    setType(t); setNewType(null);
    setMat({ ...t.mat }); setDims({ ...t.dims }); setCapacity(t.capacity || '');
    const n = structures.filter((s) => s.type === t.key).length;
    setD((x) => ({ ...x, name: `${t.label}${n ? ` ${n + 1}` : ''}` }));
  };
  const startNew = () => {
    const label = q.trim().replace(/^./, (c) => c.toUpperCase());
    const t = { key: 'custom-' + label.toLowerCase().replace(/\W+/g, '-'), label, category: 'Other', planner: 'building', mat: { frame: 'None', roof: 'None', walls: 'None', floor: 'None' }, dims: { length: 3, width: 1, height: 1 } };
    setNewType({ label, category: 'Other' }); setType(t); setMat({ ...t.mat }); setDims({ ...t.dims }); setCapacity(''); setD((x) => ({ ...x, name: label }));
  };
  const can = [!!type && (!newType || newType.label), true, dims.length > 0, d.name.trim()][step];
  const finish = () => {
    let t = type;
    if (newType) { t = { ...type, label: newType.label, category: newType.category, mat, dims, capacity }; if (saveType) addType(t); }
    onCreate({ type: t.key, typeLabel: t.label, name: d.name.trim(), mat, dims, capacity, phase: d.phase, status: d.status, start: d.start, days: +d.days || 0, cost: d.cost === '' ? null : +d.cost, notes: d.notes });
    close();
  };
  const num = (k) => (_, v) => setDims({ ...dims, [k]: Math.max(0, +(v.value ?? v.displayValue) || 0) });

  return (
    <Dialog open={open} onOpenChange={(_, v) => !v.open && close()}>
      <DialogSurface style={{ maxWidth: 640, width: 'calc(100vw - 32px)' }}>
        <DialogBody>
          <DialogTitle action={<Button appearance="subtle" aria-label="Close" icon={<DismissRegular />} onClick={close} />}>Add a structure</DialogTitle>
          <DialogContent style={{ minWidth: 0, overflowX: 'hidden' }}>
            <ol style={{ listStyle: 'none', display: 'flex', gap: 0, margin: '0 0 18px', padding: 0, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` }}>
              {STEPS.map((t, i) => <li key={t} aria-current={i === step ? 'step' : undefined} style={{ padding: '6px 14px 8px', fontWeight: 600, fontSize: 13, color: i === step ? tokens.colorNeutralForeground1 : tokens.colorNeutralForeground3, borderBottom: `2px solid ${i === step ? MANGO : 'transparent'}` }}>{i + 1}. {t}</li>)}
            </ol>

            {step === 0 && <div style={{ display: 'grid', gap: 12 }}>
              <Field label="What are you building?">
                <Input ref={search} contentBefore={<SearchRegular />} placeholder="e.g. water well, broiler house, water trough" value={q} onChange={(_, v) => setQ(v.value)} />
              </Field>
              {newType ? <div style={{ display: 'grid', gap: 12, padding: 14, borderRadius: 8, background: tokens.colorNeutralBackground3 }}>
                <Text weight="semibold">New structure type</Text>
                <Field label="Name"><Input value={newType.label} onChange={(_, v) => setNewType({ ...newType, label: v.value })} /></Field>
                <Field label="Group">
                  <Dropdown value={newType.category} selectedOptions={[newType.category]} onOptionSelect={(_, v) => setNewType({ ...newType, category: v.optionValue })}>
                    {[...cats, 'Other'].filter((c, i, a) => a.indexOf(c) === i).map((c) => <Option key={c}>{c}</Option>)}
                  </Dropdown>
                </Field>
                <Checkbox checked={saveType} onChange={(_, v) => setSaveType(!!v.checked)} label="Save to the structure library so I can pick it next time" />
                <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>On the 3D site plan it appears as a simple block at the size you give it.</Text>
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

            {step === 1 && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {Object.keys(MATERIALS).map((k) => (
                <Field key={k} label={MAT_LABEL[k]}>
                  <Dropdown value={mat[k]} selectedOptions={[mat[k]]} onOptionSelect={(_, v) => setMat({ ...mat, [k]: v.optionValue })}>
                    {MATERIALS[k].map((o) => <Option key={o}>{o}</Option>)}
                  </Dropdown>
                </Field>
              ))}
              <Text size={200} style={{ gridColumn: '1 / -1', color: tokens.colorNeutralForeground3 }}>{newType ? 'Pick what this is made of.' : `Filled in with what a ${type.label.toLowerCase()} is usually made of. Change anything that differs.`}</Text>
            </div>}

            {step === 2 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
              <Field label="Length (m)"><SpinButton value={dims.length} min={0} max={500} step={0.5} onChange={num('length')} /></Field>
              <Field label="Width (m)"><SpinButton value={dims.width} min={0} max={200} step={0.5} onChange={num('width')} /></Field>
              <Field label="Height (m)"><SpinButton value={dims.height} min={0} max={30} step={0.1} onChange={num('height')} /></Field>
              <Field label="Capacity" hint="Optional, e.g. 2,000 birds or 5,000 L" style={{ gridColumn: '1 / -1' }}><Input value={capacity} onChange={(_, v) => setCapacity(v.value)} /></Field>
              {dims.length > 0 && dims.width > 0 && <Text style={{ gridColumn: '1 / -1' }}>Footprint: {(dims.length * dims.width).toLocaleString(undefined, { maximumFractionDigits: 1 })} m²</Text>}
            </div>}

            {step === 3 && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <Field label="Name" required style={{ gridColumn: '1 / -1' }}><Input value={d.name} onChange={(_, v) => setD({ ...d, name: v.value })} /></Field>
              <Field label="Phase"><Dropdown value={d.phase} selectedOptions={[d.phase]} onOptionSelect={(_, v) => setD({ ...d, phase: v.optionValue })}>{PHASES.map((p) => <Option key={p}>{p}</Option>)}</Dropdown></Field>
              <Field label="Status"><Dropdown value={d.status} selectedOptions={[d.status]} onOptionSelect={(_, v) => setD({ ...d, status: v.optionValue })}>{STATUSES.map((p) => <Option key={p}>{p}</Option>)}</Dropdown></Field>
              <Field label="Start"><Input type="date" value={d.start} onChange={(_, v) => setD({ ...d, start: v.value })} /></Field>
              <Field label="Days to build"><SpinButton value={d.days} min={0} max={720} onChange={(_, v) => setD({ ...d, days: Math.max(0, +(v.value ?? v.displayValue) || 0) })} /></Field>
              <Field label="Cost (₱)" hint="Leave blank until you have a quote" style={{ gridColumn: '1 / -1' }}><Input type="number" min="0" value={d.cost} onChange={(_, v) => setD({ ...d, cost: v.value })} /></Field>
              <Field label="Notes" style={{ gridColumn: '1 / -1' }}><Textarea value={d.notes} onChange={(_, v) => setD({ ...d, notes: v.value })} resize="vertical" /></Field>
            </div>}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => (step ? setStep(step - 1) : close())}>{step ? 'Back' : 'Cancel'}</Button>
            {step < 3 ? <Button appearance="primary" disabled={!can} onClick={() => setStep(step + 1)}>Next</Button>
              : <Button appearance="primary" disabled={!can} onClick={finish}>Add structure</Button>}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
