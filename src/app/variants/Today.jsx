// Variant C: today. Phone-first. Opens on what to do next on one farm; other farms one tap away.
import { useState } from 'react';
import { Avatar, Button, Checkbox, Dropdown, Option, ProgressBar, Text, Title2, makeStyles, tokens } from '@fluentui/react-components';
import { AddRegular, HomeRegular, BuildingRegular, PeopleTeamRegular, PersonRegular, OpenRegular } from '@fluentui/react-icons';
import { Silhouette } from '../Silhouette.jsx';
import { ringArea, livestock, ago } from '../data.js';

// A simple build checklist per farm, ticked up to `done`.
const STEPS = ['Farm and boundary set up', 'Buildings placed', 'Spacing checks pass', 'Material prices entered', 'Budget approved',
  'Site cleared', 'Posts and roofing', 'Water and power', 'Equipment installed', 'First flock placed'];
const useS = makeStyles({
  page: { minHeight: '100vh', background: tokens.colorNeutralBackground2, paddingBottom: '140px', '@media (min-width: 861px)': { paddingBottom: '80px' } },
  top: { position: 'sticky', top: 0, zIndex: 2, display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', background: tokens.colorNeutralBackground1, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  col: { maxWidth: '640px', margin: '0 auto', padding: '20px 16px', display: 'grid', gap: '24px' },
  block: { background: tokens.colorNeutralBackground1, borderRadius: tokens.borderRadiusXLarge, padding: '18px' },
  tabs: { '@media (min-width: 861px)': { display: 'none' }, position: 'fixed', left: 0, right: 0, bottom: 0, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', background: tokens.colorNeutralBackground1, borderTop: `1px solid ${tokens.colorNeutralStroke2}`, padding: '6px 0 72px' },
  tab: { border: 0, background: 'transparent', font: 'inherit', display: 'grid', justifyItems: 'center', gap: '2px', fontSize: '11px', fontWeight: 600, cursor: 'pointer', padding: '4px 0', color: tokens.colorNeutralForeground3 },
});

export function Today({ farms, onOpen, onNew }) {
  const s = useS();
  const [id, setId] = useState(farms[0]?.id);
  const f = farms.find((x) => x.id === id) || farms[0];
  return (
    <div className={s.page}>
      <header className={s.top}>
        <Silhouette ring={f.ring} size={30} />
        <Dropdown aria-label="Farm" value={f.name} selectedOptions={[f.id]} onOptionSelect={(_, d) => setId(d.optionValue)} appearance="filled-lighter" style={{ minWidth: 0, flex: 1, maxWidth: 320 }}>
          {farms.map((x) => <Option key={x.id} value={x.id}>{x.name}</Option>)}
        </Dropdown>
        <Avatar name="Mark Villaflores" size={32} style={{ marginLeft: 'auto' }} />
      </header>
      <div className={s.col}>
        <div>
          <Text style={{ color: tokens.colorNeutralForeground3 }}>{f.town ? `${f.town}, ` : ''}{f.province} · {(ringArea(f.ring) / 10000).toFixed(1)} ha · {livestock(f)}</Text>
          <Title2 as="h1" block style={{ marginTop: 6 }}>{f.next}</Title2>
          <Button appearance="primary" size="large" icon={<OpenRegular />} style={{ marginTop: 14 }} onClick={() => onOpen(f.id)}>Open planner</Button>
        </div>
        <section className={s.block} aria-labelledby="prog">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text id="prog" weight="semibold" size={400}>Getting to the first flock</Text>
            <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{f.done} of {f.steps}</Text>
          </div>
          <ProgressBar value={f.done / f.steps} thickness="large" style={{ margin: '12px 0 8px' }} aria-label="Progress" />
          <div style={{ display: 'grid' }}>
            {STEPS.slice(0, f.steps).map((t, i) => <Checkbox key={t} label={t} checked={i < f.done} readOnly />)}
          </div>
        </section>
        <section aria-labelledby="others">
          <Text id="others" weight="semibold" size={400} block style={{ marginBottom: 8 }}>Your farms</Text>
          <div style={{ display: 'grid', gap: 2 }}>
            {farms.map((x) => (
              <button key={x.id} onClick={() => setId(x.id)} style={{ border: 0, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'center', padding: '10px 12px', borderRadius: 8, background: x.id === f.id ? tokens.colorBrandBackground2 : 'transparent' }}>
                <Silhouette ring={x.ring} size={36} />
                <span style={{ flex: 1 }}><Text weight="semibold" block>{x.name}</Text><Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{x.stage} · {ago(x.updated)}</Text></span>
              </button>
            ))}
          </div>
          <Button appearance="subtle" icon={<AddRegular />} onClick={onNew} style={{ marginTop: 8 }}>Add a farm</Button>
        </section>
      </div>
      <nav className={s.tabs} aria-label="Main">
        {[[HomeRegular, 'Today', true], [BuildingRegular, 'Farms'], [AddRegular, 'Add', false, onNew], [PeopleTeamRegular, 'Team'], [PersonRegular, 'Account']].map(([I, l, on, fn]) => (
          <button key={l} className={s.tab} style={on ? { color: tokens.colorBrandForeground1 } : undefined} onClick={fn} aria-current={on ? 'page' : undefined}><I fontSize={22} />{l}</button>
        ))}
      </nav>
    </div>
  );
}
