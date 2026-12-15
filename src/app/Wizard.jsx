import { useState } from 'react';
import { Button, Dropdown, Field, Input, Option, SpinButton, Text, Title2, makeStyles, tokens, MessageBar, MessageBarBody } from '@fluentui/react-components';
import { DismissRegular, ArrowUndoRegular } from '@fluentui/react-icons';
import { PROVINCES, ringArea, fmtArea } from './data.js';
import { MANGO } from './theme.js';

const STEPS = ['Farm', 'Land', 'Animals', 'Review'];
const W = 560, H = 360, M_W = 400;            // drawing pad: 400 m across
const K = W / M_W;                            // pixels per metre
const useS = makeStyles({
  page: { minHeight: '100vh', background: tokens.colorNeutralBackground2, display: 'grid', placeItems: 'start center', padding: '40px 16px' },
  panel: { width: 'min(720px, 100%)', background: tokens.colorNeutralBackground1, borderRadius: tokens.borderRadiusXLarge, boxShadow: tokens.shadow8, overflow: 'hidden' },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 28px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  steps: { display: 'flex', gap: '0', padding: '0 28px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  body: { padding: '28px', display: 'grid', gap: '16px' },
  foot: { display: 'flex', justifyContent: 'space-between', padding: '16px 28px', borderTop: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground2 },
  pad: { width: '100%', maxWidth: `${W}px`, aspectRatio: `${W} / ${H}`, border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, background: '#eef1ea', cursor: 'crosshair', touchAction: 'none' },
});

export function Wizard({ onCancel, onCreate }) {
  const s = useS();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [province, setProvince] = useState('');
  const [town, setTown] = useState('');
  const [mode, setMode] = useState('draw');
  const [pts, setPts] = useState([]);
  const [ha, setHa] = useState(2);
  const [raise, setRaise] = useState({ broilerHouses: 2, pigs: 0, cattle: 0 });

  const rectRing = () => { const a = Math.sqrt(ha * 10000 * 1.5), b = (ha * 10000) / a; return [[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]]; };
  // Pad points (pixels) → metres, centred on the shape.
  const drawnRing = () => {
    if (pts.length < 3) return null;
    const m = pts.map(([x, y]) => [x / K, y / K]);
    const cx = m.reduce((t, p) => t + p[0], 0) / m.length, cz = m.reduce((t, p) => t + p[1], 0) / m.length;
    return m.map(([x, z]) => [+(x - cx).toFixed(1), +(z - cz).toFixed(1)]);
  };
  const ring = mode === 'draw' ? drawnRing() : rectRing();
  const ok = [name.trim() && province, !!ring, true, true][step];

  const click = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPts([...pts, [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]]);
  };
  const create = () => onCreate({ id: 'f' + Date.now().toString(36), name: name.trim(), province, town: town.trim(), ring, raise,
    stage: 'Planning', next: 'Place your buildings in the planner', done: 1, steps: 10, updated: Date.now() });
  const set = (k) => (_, d) => setRaise({ ...raise, [k]: Math.max(0, Math.round(d.value ?? (+d.displayValue || 0))) });

  return (
    <div className={s.page}>
      <section className={s.panel} aria-labelledby="wz-title">
        <div className={s.head}>
          <Title2 as="h1" id="wz-title">New farm</Title2>
          <Button appearance="subtle" icon={<DismissRegular />} aria-label="Cancel" onClick={onCancel} />
        </div>
        <ol className={s.steps} style={{ listStyle: 'none', margin: 0 }}>
          {STEPS.map((t, i) => (
            <li key={t} aria-current={i === step ? 'step' : undefined} style={{ padding: '12px 16px 10px', fontWeight: 600, fontSize: 13, color: i === step ? tokens.colorNeutralForeground1 : tokens.colorNeutralForeground3, borderBottom: `2px solid ${i === step ? MANGO : 'transparent'}` }}>
              {i + 1}. {t}
            </li>
          ))}
        </ol>

        <div className={s.body}>
          {step === 0 && <>
            <Field label="Farm name" required><Input value={name} onChange={(_, d) => setName(d.value)} placeholder="e.g. Reyes Family Farm" /></Field>
            <Field label="Province" required>
              <Dropdown placeholder="Choose a province" value={province} selectedOptions={province ? [province] : []} onOptionSelect={(_, d) => setProvince(d.optionValue)}>
                {Object.keys(PROVINCES).sort().map((p) => <Option key={p}>{p}</Option>)}
              </Dropdown>
            </Field>
            <Field label="Town or municipality"><Input value={town} onChange={(_, d) => setTown(d.value)} /></Field>
          </>}

          {step === 1 && <>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button appearance={mode === 'draw' ? 'primary' : 'secondary'} onClick={() => setMode('draw')}>Draw the boundary</Button>
              <Button appearance={mode === 'size' ? 'primary' : 'secondary'} onClick={() => setMode('size')}>Enter the size</Button>
            </div>
            {mode === 'draw' ? <>
              <Text>Click each corner of your land in order. Each square is 50 m.</Text>
              <svg className={s.pad} viewBox={`0 0 ${W} ${H}`} onClick={click} role="img" aria-label="Boundary drawing pad">
                {Array.from({ length: Math.floor(M_W / 50) + 1 }, (_, i) => <line key={'v' + i} x1={i * 50 * K} x2={i * 50 * K} y1="0" y2={H} stroke="#d5dccf" />)}
                {Array.from({ length: Math.floor(H / (50 * K)) + 1 }, (_, i) => <line key={'h' + i} y1={i * 50 * K} y2={i * 50 * K} x1="0" x2={W} stroke="#d5dccf" />)}
                {pts.length > 1 && <polygon points={pts.map((p) => p.join(',')).join(' ')} fill="rgba(46,107,63,.16)" stroke={MANGO} strokeWidth="2.5" strokeLinejoin="round" />}
                {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill="#fff" stroke={MANGO} strokeWidth="2" />)}
              </svg>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Button icon={<ArrowUndoRegular />} disabled={!pts.length} onClick={() => setPts(pts.slice(0, -1))}>Undo corner</Button>
                <Button disabled={!pts.length} onClick={() => setPts([])}>Clear</Button>
                <Text weight="semibold" style={{ marginLeft: 'auto' }}>{ring ? fmtArea(ringArea(ring)) : `${pts.length} of 3+ corners`}</Text>
              </div>
            </> : <>
              <Field label="Farm size (hectares)" hint={fmtArea(ha * 10000)}>
                <SpinButton value={ha} min={0.1} max={500} step={0.5} onChange={(_, d) => setHa(Math.max(0.1, +(d.value ?? d.displayValue) || 0.1))} />
              </Field>
              <Text style={{ color: tokens.colorNeutralForeground3 }}>You get a rectangle you can reshape in the planner.</Text>
            </>}
            <MessageBar intent="info"><MessageBarBody>In the full version you search your address and trace the boundary on live satellite imagery (Azure Maps), or import it from Google Earth.</MessageBarBody></MessageBar>
          </>}

          {step === 2 && <>
            <Text>We place starter buildings for these, and you can change everything later.</Text>
            <Field label="Broiler houses (2,000 birds each)"><SpinButton value={raise.broilerHouses} min={0} max={20} onChange={set('broilerHouses')} /></Field>
            <Field label="Pigs"><SpinButton value={raise.pigs} min={0} max={2000} step={5} onChange={set('pigs')} /></Field>
            <Field label="Cattle"><SpinButton value={raise.cattle} min={0} max={500} onChange={set('cattle')} /></Field>
          </>}

          {step === 3 && <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '10px 24px', margin: 0 }}>
            <dt style={{ color: tokens.colorNeutralForeground3 }}>Farm</dt><dd style={{ margin: 0, fontWeight: 600 }}>{name}</dd>
            <dt style={{ color: tokens.colorNeutralForeground3 }}>Location</dt><dd style={{ margin: 0 }}>{town ? `${town}, ` : ''}{province}</dd>
            <dt style={{ color: tokens.colorNeutralForeground3 }}>Land</dt><dd style={{ margin: 0 }}>{fmtArea(ringArea(ring))}</dd>
            <dt style={{ color: tokens.colorNeutralForeground3 }}>Starter buildings</dt><dd style={{ margin: 0 }}>{[raise.broilerHouses && `${raise.broilerHouses} broiler house${raise.broilerHouses > 1 ? 's' : ''}, a water tank and feed storage`, raise.pigs && 'a piggery', raise.cattle && 'a cattle corral'].filter(Boolean).join('; ') || 'None, start empty'}</dd>
          </dl>}
        </div>

        <div className={s.foot}>
          <Button onClick={() => (step ? setStep(step - 1) : onCancel())}>{step ? 'Back' : 'Cancel'}</Button>
          {step < 3 ? <Button appearance="primary" disabled={!ok} onClick={() => setStep(step + 1)}>Next</Button>
            : <Button appearance="primary" onClick={create}>Create farm and open planner</Button>}
        </div>
      </section>
    </div>
  );
}
