// Variant B: atlas. The map of your farms is the home screen; a side panel shows the one you pick.
import { useState } from 'react';
import { Avatar, Badge, Button, Divider, Input, Text, Title3, makeStyles, tokens } from '@fluentui/react-components';
import { AddRegular, SearchRegular, OpenRegular, LocationRegular } from '@fluentui/react-icons';
import { Silhouette } from '../Silhouette.jsx';
import { PROVINCES, ringArea, fmtArea, livestock, ago } from '../data.js';
import { STAGE_COLOR } from './Workspace.jsx';
import { MANGO } from '../theme.js';

const LON = [116.8, 127.2], LAT = [4.6, 19.2];       // Philippines bounding box
const MW = 520, MH = 720;
const xy = ([lat, lon]) => [((lon - LON[0]) / (LON[1] - LON[0])) * MW, ((LAT[1] - lat) / (LAT[1] - LAT[0])) * MH];
const useS = makeStyles({
  shell: { height: '100vh', display: 'grid', gridTemplateRows: '52px 1fr', background: '#1c2620' },
  top: { display: 'flex', alignItems: 'center', gap: '16px', padding: '0 16px', background: tokens.colorNeutralBackground1, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  body: { display: 'grid', gridTemplateColumns: '1fr 380px', minHeight: 0, '@media (max-width: 860px)': { gridTemplateColumns: '1fr', gridTemplateRows: '50vh auto', overflowY: 'auto' } },
  map: { position: 'relative', overflow: 'hidden', display: 'grid', placeItems: 'center' },
  side: { background: tokens.colorNeutralBackground1, overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' },
});

export function Atlas({ farms, onOpen, onNew }) {
  const s = useS();
  const [sel, setSel] = useState(farms[0]?.id);
  const [q, setQ] = useState('');
  const f = farms.find((x) => x.id === sel) || farms[0];
  const shown = farms.filter((x) => (x.name + x.province).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className={s.shell}>
      <header className={s.top}>
        <Text weight="bold" size={400}>FarmIVAll</Text>
        <Input contentBefore={<SearchRegular />} placeholder="Find a farm" value={q} onChange={(_, d) => setQ(d.value)} style={{ width: 280 }} aria-label="Find a farm" />
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 12, alignItems: 'center' }}>
          <Button appearance="primary" icon={<AddRegular />} onClick={onNew}>New farm</Button>
          <Avatar name="Mark Villaflores" size={32} />
        </div>
      </header>
      <div className={s.body}>
        <div className={s.map}>
          <svg viewBox={`0 0 ${MW} ${MH}`} style={{ height: '100%', maxHeight: '100%', width: 'auto' }} role="img" aria-label="Map of your farms in the Philippines">
            {Array.from({ length: 6 }, (_, i) => { const lat = 6 + i * 2.5, y = xy([lat, 120])[1]; return <g key={'la' + i}><line x1="0" x2={MW} y1={y} y2={y} stroke="#2f3b34" /><text x="6" y={y - 4} fill="#5d6b63" fontSize="10">{lat}°N</text></g>; })}
            {Array.from({ length: 5 }, (_, i) => { const lon = 118 + i * 2, x = xy([10, lon])[0]; return <g key={'lo' + i}><line y1="0" y2={MH} x1={x} x2={x} stroke="#2f3b34" /><text x={x + 4} y={MH - 6} fill="#5d6b63" fontSize="10">{lon}°E</text></g>; })}
            {Object.entries(PROVINCES).map(([p, c]) => { const [x, y] = xy(c); return <circle key={p} cx={x} cy={y} r="2" fill="#4a5a50" />; })}
            {shown.map((x, i) => {
              const [px, py] = xy(PROVINCES[x.province] || [12, 122]), on = x.id === f?.id, dx = (i % 2 ? 1 : -1) * 6;
              return (
                <g key={x.id} transform={`translate(${px + dx},${py})`} style={{ cursor: 'pointer' }} onClick={() => setSel(x.id)} tabIndex={0} role="button" aria-label={x.name} onKeyDown={(e) => e.key === 'Enter' && setSel(x.id)}>
                  <circle r={on ? 9 : 6} fill={on ? MANGO : '#e9eee9'} stroke="#1c2620" strokeWidth="2" />
                  <text x="14" y="4" fill={on ? '#fff' : '#b9c4bc'} fontSize="12" fontWeight={on ? 700 : 500}>{x.name}</text>
                </g>
              );
            })}
          </svg>
        </div>
        {f && <aside className={s.side} aria-label="Selected farm">
          <Silhouette ring={f.ring} size={150} title={`${f.name} boundary`} />
          <div>
            <Title3 as="h1">{f.name}</Title3>
            <Text block style={{ color: tokens.colorNeutralForeground3, display: 'flex', gap: 4, alignItems: 'center' }}><LocationRegular />{f.town ? `${f.town}, ` : ''}{f.province}</Text>
          </div>
          <div><Badge appearance="tint" color={STAGE_COLOR[f.stage]}>{f.stage}</Badge></div>
          <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 16px', margin: 0 }}>
            <dt style={{ color: tokens.colorNeutralForeground3 }}>Land</dt><dd style={{ margin: 0, textAlign: 'right' }}>{fmtArea(ringArea(f.ring))}</dd>
            <dt style={{ color: tokens.colorNeutralForeground3 }}>Livestock</dt><dd style={{ margin: 0, textAlign: 'right' }}>{livestock(f)}</dd>
            <dt style={{ color: tokens.colorNeutralForeground3 }}>Updated</dt><dd style={{ margin: 0, textAlign: 'right' }}>{ago(f.updated)}</dd>
          </dl>
          <Divider />
          <div><Text weight="semibold" block>Next step</Text><Text>{f.next}</Text></div>
          <Button appearance="primary" size="large" icon={<OpenRegular />} onClick={() => onOpen(f.id)} style={{ marginTop: 'auto' }}>Open in planner</Button>
        </aside>}
      </div>
    </div>
  );
}
