// Variant A: workspace. Sidebar navigation, farms as a dense table. Familiar from Microsoft 365 admin tools.
import { Avatar, Badge, Button, ProgressBar, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, Text, Title2, makeStyles, tokens, Tooltip } from '@fluentui/react-components';
import { AddRegular, BuildingRegular, ChartMultipleRegular, PeopleTeamRegular, SettingsRegular, ReceiptRegular, ChevronRightRegular } from '@fluentui/react-icons';
import { Silhouette } from '../Silhouette.jsx';
import { ringArea, fmtArea, livestock, ago } from '../data.js';

export const STAGE_COLOR = { Planning: 'informative', Building: 'warning', Operating: 'success' };
const useS = makeStyles({
  shell: { minHeight: '100vh', display: 'grid', gridTemplateColumns: '232px 1fr', background: tokens.colorNeutralBackground2, '@media (max-width: 860px)': { gridTemplateColumns: '1fr' } },
  side: { background: tokens.colorNeutralBackground1, borderRight: `1px solid ${tokens.colorNeutralStroke2}`, display: 'flex', flexDirection: 'column', padding: '16px 10px', gap: '2px', '@media (max-width: 860px)': { display: 'none' } },
  nav: { justifyContent: 'flex-start', width: '100%', fontWeight: 500 },
  main: { padding: '28px 36px 96px', maxWidth: '1240px', width: '100%', '@media (max-width: 860px)': { padding: '20px 14px 96px' } },
  row: { cursor: 'pointer', ':hover': { background: tokens.colorNeutralBackground1Hover } },
});

export function Workspace({ farms, onOpen, onNew }) {
  const s = useS();
  const total = farms.reduce((t, f) => t + ringArea(f.ring), 0);
  const nav = [[BuildingRegular, 'Farms', true], [ChartMultipleRegular, 'Production'], [PeopleTeamRegular, 'Team'], [ReceiptRegular, 'Plan and billing'], [SettingsRegular, 'Settings']];
  return (
    <div className={s.shell}>
      <nav className={s.side} aria-label="Main">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 8px 18px' }}>
          <Avatar name="Villaflores Farms" shape="square" color="brand" size={32} />
          <div><Text weight="semibold" block>Villaflores Farms</Text><Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>Grower plan</Text></div>
        </div>
        {nav.map(([I, label, on]) => (
          <Tooltip key={label} content={on ? label : 'Not in this prototype'} relationship="description" positioning="after">
            <Button className={s.nav} appearance={on ? 'secondary' : 'subtle'} icon={<I />} aria-current={on ? 'page' : undefined}>{label}</Button>
          </Tooltip>
        ))}
        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 10, padding: 8 }}>
          <Avatar name="Mark Villaflores" size={28} /><Text size={300}>Mark Villaflores</Text>
        </div>
      </nav>
      <main className={s.main}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
          <div>
            <Title2 as="h1">Farms</Title2>
            <Text block style={{ color: tokens.colorNeutralForeground3 }}>{farms.length} farms · {fmtArea(total)} in total</Text>
          </div>
          <Button appearance="primary" icon={<AddRegular />} onClick={onNew}>New farm</Button>
        </div>
        <div style={{ background: tokens.colorNeutralBackground1, borderRadius: tokens.borderRadiusLarge, border: `1px solid ${tokens.colorNeutralStroke2}`, overflowX: 'auto' }}>
          <Table aria-label="Farms" style={{ minWidth: 860 }}>
            <TableHeader><TableRow>
              <TableHeaderCell style={{ width: '30%' }}>Farm</TableHeaderCell><TableHeaderCell>Land</TableHeaderCell><TableHeaderCell>Livestock</TableHeaderCell>
              <TableHeaderCell>Stage</TableHeaderCell><TableHeaderCell style={{ width: '22%' }}>Next step</TableHeaderCell><TableHeaderCell>Updated</TableHeaderCell><TableHeaderCell style={{ width: 40 }} />
            </TableRow></TableHeader>
            <TableBody>
              {farms.map((f) => (
                <TableRow key={f.id} className={s.row} onClick={() => onOpen(f.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen(f.id)} aria-label={`Open ${f.name}`}>
                  <TableCell><div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0' }}>
                    <Silhouette ring={f.ring} size={40} />
                    <div><Text weight="semibold" block>{f.name}</Text><Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{f.town ? `${f.town}, ` : ''}{f.province}</Text></div>
                  </div></TableCell>
                  <TableCell>{(ringArea(f.ring) / 10000).toFixed(1)} ha</TableCell>
                  <TableCell>{livestock(f)}</TableCell>
                  <TableCell><Badge appearance="tint" color={STAGE_COLOR[f.stage]}>{f.stage}</Badge></TableCell>
                  <TableCell><div style={{ display: 'grid', gap: 4 }}><Text size={300}>{f.next}</Text><ProgressBar value={f.done / f.steps} thickness="medium" aria-label={`${f.done} of ${f.steps} steps done`} /></div></TableCell>
                  <TableCell><Text size={200}>{ago(f.updated)}</Text></TableCell>
                  <TableCell><ChevronRightRegular /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </main>
    </div>
  );
}
