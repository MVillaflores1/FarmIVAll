// The farm's workspace: one farm, every project, app and dataset for it in one place.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Accordion, AccordionHeader, AccordionItem, AccordionPanel, Avatar, Badge, Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Divider, Drawer, DrawerBody, DrawerHeader,
  DrawerHeaderTitle, Dropdown, Field, Input, Option, ProgressBar, SpinButton, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow,
  Text, Textarea, Title2, Title3, Tooltip, makeStyles, tokens,
} from '@fluentui/react-components';
import {
  GridRegular, MapRegular, BuildingRegular, BoardRegular, CalendarLtrRegular, MoneyRegular, CubeRegular, LibraryRegular, PeopleTeamRegular,
  SettingsRegular, AddRegular, DismissRegular, NotebookRegular, DatabaseRegular, EditRegular, SearchRegular, WeatherSunnyRegular, PeopleRegular, HistoryRegular, WarningRegular, ChevronRightRegular, ArrowRightRegular, ClockRegular,
} from '@fluentui/react-icons';
import { Silhouette } from './Silhouette.jsx';
import { StructureWizard } from './StructureWizard.jsx';
import { FloorPlan } from './FloorPlan.jsx';
import { SitePlan } from './SitePlan.jsx';
import { BuildSheet } from './BuildSheet.jsx';
import { SaveFarm } from './SaveFarm.jsx';
import { ringArea, fmtArea } from './data.js';
import { PHASES, STATUSES, STATUS_COLOR, TASK_COLS, MATERIALS, library, loadProject, saveProject, queueForPlanner, money, size } from './project.js';
import { MANGO } from './theme.js';

const NAV = [
  ['Build', [['overview', 'Overview', GridRegular], ['site', 'Site plan', MapRegular], ['structures', 'Structures', BuildingRegular],
    ['tasks', 'Tasks', BoardRegular], ['schedule', 'Schedule', CalendarLtrRegular], ['log', 'Daily log', NotebookRegular], ['budget', 'Budget', MoneyRegular]]],
  ['Farm', [['library', 'Structure library', LibraryRegular], ['apps', 'Apps', CubeRegular], ['data', 'Data', DatabaseRegular]]],
];
const PAGE_NAME = { ...Object.fromEntries(NAV.flatMap(([, l]) => l.map(([k, n]) => [k, n]))), design: 'Floor plan' };
const DAY = 86400000;
const dfmt = (iso) => (iso ? new Date(iso + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—');
const when = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const useS = makeStyles({
  shell: { height: '100vh', display: 'grid', gridTemplateColumns: '236px minmax(0, 1fr)', background: tokens.colorNeutralBackground2, '@media (max-width: 900px)': { gridTemplateColumns: '1fr', gridTemplateRows: 'auto 1fr' } },
  side: { background: tokens.colorNeutralBackground1, borderRight: `1px solid ${tokens.colorNeutralStroke2}`, display: 'flex', flexDirection: 'column', padding: '14px 10px', gap: '2px', overflowY: 'auto',
    '@media (max-width: 900px)': { flexDirection: 'row', overflowX: 'auto', padding: '8px', borderRight: 0, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` } },
  nav: { justifyContent: 'flex-start', width: '100%', minHeight: '32px', fontWeight: 500, flex: 'none', color: tokens.colorNeutralForeground3, '@media (max-width: 900px)': { width: 'auto' },
    ':hover': { color: tokens.colorNeutralForeground1 } },
  navOn: { color: tokens.colorNeutralForeground1, background: tokens.colorNeutralBackground1Selected, fontWeight: 600 },
  group: { fontSize: '12px', fontWeight: 600, color: tokens.colorNeutralForeground3, padding: '14px 10px 4px', '@media (max-width: 900px)': { display: 'none' } },
  bar: { position: 'sticky', top: 0, zIndex: 2, height: '52px', display: 'flex', alignItems: 'center', gap: '10px', padding: '0 20px', background: tokens.colorNeutralBackground1, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  main: { overflowY: 'auto', minHeight: 0 },
  page: { padding: '28px 36px 60px', maxWidth: '1280px', '@media (max-width: 900px)': { padding: '18px 14px 40px' } },
  head: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', marginBottom: '20px' },
  panel: { background: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusLarge, padding: '18px 20px' },
  row: { cursor: 'pointer', ':hover': { background: tokens.colorNeutralBackground1Hover } },
  muted: { color: tokens.colorNeutralForeground3 },
});

export function FarmApp({ farm }) {
  const s = useS();
  const [page, setPage] = useState('overview');
  const [proj, setProj] = useState(() => loadProject(farm));
  const [wizard, setWizard] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [taskDlg, setTaskDlg] = useState(null);
  const [cmd, setCmd] = useState(false);
  const [logDlg, setLogDlg] = useState(false);
  const [designId, setDesignId] = useState(null);
  // Keyboard: Ctrl/Cmd+K opens the command menu; C, T and L create things (not while typing).
  useEffect(() => {
    const k = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmd(true); return; }
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable || document.querySelector('[role=dialog]');
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'c') { e.preventDefault(); setWizard(true); }
      if (e.key === 't') { e.preventDefault(); setTaskDlg({}); }
      if (e.key === 'l') { e.preventDefault(); setPage('log'); setLogDlg(true); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  const frame = useRef(null);
  const update = (fn) => setProj((p) => { const n = fn(structuredClone(p)); saveProject(farm.id, n); return n; });
  useEffect(() => {
    const h = (e) => { if (e.origin === location.origin && e.data?.type === 'farmivall:add-structure') setWizard(true); };
    addEventListener('message', h); return () => removeEventListener('message', h);
  }, []);

  const addStructure = (x) => {
    const st = { ...x, id: x.name.replace(/\W+/g, '-').toLowerCase() + '-' + Date.now().toString(36).slice(-4), history: x.history || [{ at: Date.now(), text: 'Created' }] };
    update((p) => { p.structures.push(st); return p; });
    queueForPlanner(farm.id, st);
    frame.current?.contentWindow?.postMessage({ type: 'farmivall:place-queued' }, location.origin);
    setOpenId(st.id);
  };
  const editStructure = (id, patch, note) => update((p) => {
    const st = p.structures.find((x) => x.id === id); Object.assign(st, patch); st.history.push({ at: Date.now(), text: note }); return p;
  });

  const props = { s, farm, proj, update, setPage, open: setOpenId, add: () => setWizard(true), setTaskDlg, logDlg, setLogDlg };
  return (
    <div className={s.shell}>
      <nav className={s.side} aria-label="Farm">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 8px 16px', flex: 'none' }}>
          <Silhouette ring={farm.ring} size={34} />
          <div><Text weight="semibold" block>{farm.name}</Text><Text size={200} className={s.muted}>{farm.town}, {farm.province}</Text></div>
        </div>
        {NAV.map(([g, items]) => [
          <div key={g} className={s.group}>{g}</div>,
          ...items.map(([k, l, I]) => <Button key={k} className={`${s.nav} ${page === k ? s.navOn : ''}`} appearance="subtle" icon={<I fontSize={18} />} aria-current={page === k ? 'page' : undefined} onClick={() => setPage(k)}>{l}</Button>),
        ])}
        <div style={{ marginTop: 'auto', display: 'grid', gap: 2, paddingTop: 12 }}>
          {[[PeopleTeamRegular, 'Team'], [SettingsRegular, 'Settings']].map(([I, l]) => (
            <Tooltip key={l} content="Not in this prototype" relationship="description" positioning="after"><Button className={s.nav} appearance="subtle" icon={<I />} disabledFocusable>{l}</Button></Tooltip>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 8px 2px' }}><Avatar name="Mark Villaflores" size={28} /><Text size={300}>Mark Villaflores</Text></div>
        </div>
      </nav>
      <main className={s.main} style={{ display: 'flex', flexDirection: 'column' }}>
        <div className={s.bar}>
          <Text className={s.muted}>{farm.name}</Text><ChevronRightRegular className={s.muted} /><Text weight="semibold">{PAGE_NAME[page]}</Text>
          <Button appearance="outline" icon={<SearchRegular />} onClick={() => setCmd(true)} style={{ marginLeft: 'auto', minWidth: 240, justifyContent: 'flex-start', color: tokens.colorNeutralForeground3, fontWeight: 400 }}>
            Search or jump to…<kbd style={{ marginLeft: 'auto', fontSize: 11, padding: '1px 6px', borderRadius: 4, border: `1px solid ${tokens.colorNeutralStroke2}` }}>Ctrl K</kbd>
          </Button>
          <SaveFarm farm={farm} />
          <Tooltip content="Add structure (C)" relationship="label"><Button appearance="outline" icon={<AddRegular />} onClick={() => setWizard(true)}>Add structure</Button></Tooltip>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: page === 'site' || page === 'design' ? 'hidden' : 'auto' }}>
        {page === 'overview' && <Overview {...props} />}
        {page === 'log' && <DailyLog {...props} />}
        {page === 'design' && proj.structures.find((x) => x.id === designId) && <FloorPlan key={designId} st={proj.structures.find((x) => x.id === designId)}
          onBack={() => setPage('structures')} onSave={(patch, note) => editStructure(designId, patch, note)} />}
        {page === 'library' && <Library {...props} />}
        {page === 'structures' && <Structures {...props} />}
        {page === 'tasks' && <Tasks {...props} />}
        {page === 'schedule' && <Schedule {...props} />}
        {page === 'budget' && <Budget {...props} />}
        {page === 'apps' && <Apps {...props} />}
        {page === 'data' && <Data {...props} />}
        {/* The site plan stays mounted so switching pages doesn't reload the 3D map. */}
        <SitePlan visible={page === 'site'} frame={frame} proj={proj} openStructure={(id) => setOpenId(id)} addStructure={() => setWizard(true)} openDesign={(id) => { setDesignId(id); setPage('design'); }}
          placeOnMap={(x) => { queueForPlanner(farm.id, x); frame.current?.contentWindow?.postMessage({ type: 'farmivall:place-queued' }, location.origin); }} />
        </div>
      </main>
      <CommandMenu open={cmd} close={() => setCmd(false)} go={setPage} structures={proj.structures} openSt={setOpenId}
        actions={[['Add structure', () => setWizard(true), 'C'], ['Add task', () => setTaskDlg({}), 'T'], ['Add daily log entry', () => { setPage('log'); setLogDlg(true); }, 'L']]} />
      <StructureWizard open={wizard} onClose={() => setWizard(false)} onCreate={addStructure} structures={proj.structures} onOpenExisting={(id) => { setOpenId(id); }} />
      <StructureDrawer st={proj.structures.find((x) => x.id === openId)} onClose={() => setOpenId(null)} edit={editStructure} fx={proj.fx || { rate: 61.83, asOf: '2026-07-24', source: 'reference' }} setFx={(fx) => update((p) => { p.fx = fx; return p; })} tasks={proj.tasks} showOnPlan={() => { setOpenId(null); setPage('site'); }} design={(id) => { setOpenId(null); setDesignId(id); setPage('design'); }} />
      <TaskDialog dlg={taskDlg} close={() => setTaskDlg(null)} structures={proj.structures} save={(t) => update((p) => {
        const i = p.tasks.findIndex((x) => x.id === t.id); if (i >= 0) p.tasks[i] = t; else p.tasks.push(t); return p;
      })} />
    </div>
  );
}

function Header({ s, title, sub, children }) {
  return <div className={s.head}><div><Title2 as="h1">{title}</Title2>{sub && <Text block className={s.muted}>{sub}</Text>}</div><div style={{ display: 'flex', gap: 8 }}>{children}</div></div>;
}

function Overview({ s, farm, proj, setPage, open, add, setTaskDlg }) {
  const st = proj.structures, t = proj.tasks, today = new Date().toISOString().slice(0, 10);
  const by = (k) => st.filter((x) => x.status === k).length;
  const openTasks = t.filter((x) => x.col !== 'Done'), late = openTasks.filter((x) => x.due && x.due < today);
  const priced = st.filter((x) => x.cost != null);
  const activity = st.flatMap((x) => x.history.map((h) => ({ ...h, who: x.name, id: x.id }))).sort((a, b) => b.at - a.at).slice(0, 8);
  const stat = (label, value, hint, tone) => (
    <div className={s.panel} style={{ padding: '14px 18px' }}>
      <Text size={200} className={s.muted} block>{label}</Text>
      <Text size={700} weight="semibold" block style={{ color: tone, lineHeight: 1.2, margin: '4px 0' }}>{value}</Text>
      <Text size={200} className={s.muted}>{hint}</Text>
    </div>
  );
  return (
    <div className={s.page}>
      <Header s={s} title="Overview" sub={`${fmtArea(ringArea(farm.ring))} · ${st.length} structures · ${PHASES.length} phases`}>
        <Button icon={<AddRegular />} onClick={() => setTaskDlg({})}>Add task</Button>
      </Header>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 20 }}>
        {stat('Structures done', `${by('Done')} of ${st.length}`, `${by('In progress')} in progress, ${by('Planned') + by('Approved')} not started`)}
        {stat('Open tasks', openTasks.length, late.length ? `${late.length} overdue` : 'None overdue', late.length ? tokens.colorPaletteRedForeground1 : undefined)}
        {stat('Budget entered', `${priced.length} of ${st.length}`, priced.length ? money(priced.reduce((a, x) => a + x.cost, 0)) + ' so far' : 'Add costs as quotes come in')}
        {stat('Next start', (() => { const n = st.filter((x) => x.start >= today && x.status !== 'Done').sort((a, b) => a.start.localeCompare(b.start))[0]; return n ? dfmt(n.start) : '—'; })(),
          (() => { const n = st.filter((x) => x.start >= today && x.status !== 'Done').sort((a, b) => a.start.localeCompare(b.start))[0]; return n ? n.name : 'Nothing scheduled'; })())}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }} className="ov2">
        <section className={s.panel} aria-labelledby="ph">
          <Title3 as="h2" id="ph" style={{ fontSize: 16 }}>Progress by phase</Title3>
          <div style={{ display: 'grid', gap: 14, marginTop: 14 }}>
            {PHASES.map((p) => { const a = st.filter((x) => x.phase === p); if (!a.length) return null; const d = a.filter((x) => x.status === 'Done').length;
              return <div key={p}><div style={{ display: 'flex', justifyContent: 'space-between' }}><Text weight="semibold">{p}</Text><Text size={200} className={s.muted}>{d} of {a.length} done</Text></div>
                <ProgressBar value={d / a.length} thickness="large" style={{ marginTop: 6 }} aria-label={`${p} progress`} /></div>; })}
          </div>
          <Divider style={{ margin: '18px 0 10px' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title3 as="h2" style={{ fontSize: 16 }}>Due soon</Title3>
            <Button appearance="transparent" icon={<ArrowRightRegular />} iconPosition="after" onClick={() => setPage('tasks')}>All tasks</Button>
          </div>
          {openTasks.sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 5).map((x) => (
            <div key={x.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: `1px solid ${tokens.colorNeutralStroke3}`, cursor: 'pointer' }} onClick={() => setTaskDlg(x)}>
              {x.due && x.due < today ? <WarningRegular style={{ color: tokens.colorPaletteRedForeground1 }} /> : <ClockRegular className={s.muted} />}
              <Text style={{ flex: 1 }}>{x.title}</Text><Badge appearance="outline" color={x.col === 'Blocked' ? 'danger' : 'informative'}>{x.col}</Badge><Text size={200} className={s.muted} style={{ width: 54, textAlign: 'right' }}>{dfmt(x.due)}</Text>
            </div>
          ))}
        </section>
        <section className={s.panel} aria-labelledby="act">
          <Title3 as="h2" id="act" style={{ fontSize: 16 }}>Recent activity</Title3>
          <ol style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
            {activity.map((a, i) => (
              <li key={i} style={{ display: 'grid', gridTemplateColumns: '10px 1fr', gap: 12, padding: '8px 0' }}>
                <span style={{ width: 8, height: 8, borderRadius: 8, background: i ? tokens.colorNeutralStroke1 : MANGO, marginTop: 6 }} />
                <span><Button appearance="transparent" size="small" style={{ padding: 0, minWidth: 0, fontWeight: 600 }} onClick={() => open(a.id)}>{a.who}</Button>
                  <Text block size={300}>{a.text}</Text><Text size={200} className={s.muted}>{when(a.at)}</Text></span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

function Structures({ s, proj, open, add }) {
  const [filter, setFilter] = useState('All');
  const rows = proj.structures.filter((x) => filter === 'All' || x.status === filter);
  return (
    <div className={s.page}>
      <Header s={s} title="Structures" sub="Everything being built, with what it's made of and its history.">
        <Dropdown aria-label="Filter by status" value={filter} selectedOptions={[filter]} onOptionSelect={(_, v) => setFilter(v.optionValue)} style={{ minWidth: 150 }}>
          {['All', ...STATUSES].map((x) => <Option key={x}>{x}</Option>)}
        </Dropdown>
      </Header>
      <div className={s.panel} style={{ padding: 0, overflowX: 'auto' }}>
        <Table aria-label="Structures" style={{ minWidth: 900 }}>
          <TableHeader><TableRow>
            <TableHeaderCell>Name</TableHeaderCell><TableHeaderCell>Type</TableHeaderCell><TableHeaderCell>Made of</TableHeaderCell><TableHeaderCell>Size</TableHeaderCell>
            <TableHeaderCell>Phase</TableHeaderCell><TableHeaderCell>Status</TableHeaderCell><TableHeaderCell>Start</TableHeaderCell><TableHeaderCell style={{ textAlign: 'right' }}>Cost</TableHeaderCell><TableHeaderCell style={{ width: 36 }} />
          </TableRow></TableHeader>
          <TableBody>
            {PHASES.flatMap((ph) => { const g = rows.filter((x) => x.phase === ph); if (!g.length) return [];
              return [<TableRow key={ph} style={{ background: tokens.colorNeutralBackground3 }}><TableCell colSpan={9}><Text weight="semibold">{ph}</Text> <Text size={200} className={s.muted}>{g.length}</Text></TableCell></TableRow>,
              ...g.map((x) => (
              <TableRow key={x.id} className={s.row} tabIndex={0} onClick={() => open(x.id)} onKeyDown={(e) => e.key === 'Enter' && open(x.id)}>
                <TableCell><Text weight="semibold">{x.name}</Text></TableCell>
                <TableCell>{x.typeLabel}</TableCell>
                <TableCell><Text size={200}>{[x.mat.frame, x.mat.roof].filter((m) => m && m !== 'None').join(', ') || '—'}</Text></TableCell>
                <TableCell><Text size={200}>{x.dims.length} × {x.dims.width} m</Text></TableCell>
                <TableCell>{x.phase}</TableCell>
                <TableCell><Badge appearance="tint" color={STATUS_COLOR[x.status]}>{x.status}</Badge></TableCell>
                <TableCell>{dfmt(x.start)}</TableCell>
                <TableCell style={{ textAlign: 'right' }}>{money(x.cost)}</TableCell>
                <TableCell><ChevronRightRegular /></TableCell>
              </TableRow>
            ))]; })}
          </TableBody>
        </Table>
        {!rows.length && <Text block style={{ padding: 20 }} className={s.muted}>No structures with this status.</Text>}
      </div>
    </div>
  );
}

function StructureDrawer({ st, onClose, edit, tasks, showOnPlan, design, fx, setFx }) {
  const [cost, setCost] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { setCost(st?.cost ?? ''); setNote(''); }, [st?.id]);
  if (!st) return <Drawer open={false} />;
  const sel = (label, key, opts, val, set) => (
    <Field label={label}><Dropdown value={val} selectedOptions={[val]} onOptionSelect={(_, v) => v.optionValue !== val && set(v.optionValue)}>{opts.map((o) => <Option key={o}>{o}</Option>)}</Dropdown></Field>
  );
  const linked = tasks.filter((t) => t.structure === st.id);
  return (
    <Drawer type="overlay" position="end" size="large" open onOpenChange={(_, v) => !v.open && onClose()} style={{ maxWidth: '100vw' }}>
      <DrawerHeader><DrawerHeaderTitle action={<Button appearance="subtle" aria-label="Close" icon={<DismissRegular />} onClick={onClose} />}>{st.name}</DrawerHeaderTitle>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Text style={{ color: tokens.colorNeutralForeground3 }}>{st.typeLabel}{st.capacity ? ` · ${st.capacity}` : ''}</Text>
          <Badge appearance="tint" color={STATUS_COLOR[st.status]}>{st.status}</Badge>
          <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{st.phase} · starts {dfmt(st.start)} · {money(st.cost)}</Text>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {!['roadPath', 'fencePath', 'solarRow', 'lagoon', 'waterTank'].includes(library().find((t) => t.key === st.type)?.planner) &&
            <Button appearance="primary" icon={<EditRegular />} onClick={() => design(st.id)}>Open design: 2D and 3D</Button>}
          <Button icon={<MapRegular />} onClick={showOnPlan}>Show on site plan</Button>
        </div></DrawerHeader>
      <DrawerBody>
        <Accordion multiple collapsible defaultOpenItems={['build']}>
          <AccordionItem value="overview"><AccordionHeader expandIconPosition="end">Overview</AccordionHeader>
            <AccordionPanel style={{ paddingBottom: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {sel('Status', 'status', STATUSES, st.status, (v) => edit(st.id, { status: v }, `Status: ${st.status} → ${v}`))}
                {sel('Phase', 'phase', PHASES, st.phase, (v) => edit(st.id, { phase: v }, `Phase: ${st.phase} → ${v}`))}
                <Field label="Cost (₱)" style={{ gridColumn: '1 / -1' }}>
                  <Input type="number" min="0" value={cost} onChange={(_, v) => setCost(v.value)}
                    onBlur={() => { const n = cost === '' ? null : +cost; if (n !== st.cost) edit(st.id, { cost: n }, n == null ? 'Cost cleared' : `Cost set to ${money(n)}`); }} />
                </Field>
              </div>
              <Text block style={{ marginTop: 12 }}>{size(st.dims)}{st.dims.length && st.dims.width ? ` · ${(st.dims.length * st.dims.width).toLocaleString()} m² footprint` : ''}</Text>
              <Text block style={{ marginTop: 4 }}>Starts {dfmt(st.start)}, about {st.days} days to build</Text>
              {st.design?.rooms?.length > 0 && <Text block style={{ marginTop: 4 }}>Floor plan: {st.design.rooms.length} rooms ({st.design.rooms.map((r) => r.name).join(', ')})</Text>}
              {linked.length > 0 && <><Text weight="semibold" block style={{ margin: '16px 0 6px' }}>Tasks</Text>
                {linked.map((t) => <Text key={t.id} block size={300}>{t.col === 'Done' ? '✓ ' : '• '}{t.title} · {t.col}</Text>)}</>}
            </AccordionPanel></AccordionItem>
          <AccordionItem value="build"><AccordionHeader expandIconPosition="end">Build sheet: crew and materials</AccordionHeader>
            <AccordionPanel style={{ paddingBottom: 14 }}><BuildSheet key={st.id} st={st} edit={edit} fx={fx} setFx={setFx} /></AccordionPanel></AccordionItem>
          <AccordionItem value="made"><AccordionHeader expandIconPosition="end">Made of</AccordionHeader>
            <AccordionPanel style={{ paddingBottom: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {Object.keys(MATERIALS).map((k) => sel(k[0].toUpperCase() + k.slice(1), k, MATERIALS[k], st.mat[k], (v) => edit(st.id, { mat: { ...st.mat, [k]: v } }, `${k[0].toUpperCase() + k.slice(1)}: ${st.mat[k]} → ${v}`)))}
              </div>
            </AccordionPanel></AccordionItem>
          <AccordionItem value="history"><AccordionHeader expandIconPosition="end" icon={<HistoryRegular />}>History ({st.history.length})</AccordionHeader>
            <AccordionPanel style={{ paddingBottom: 14 }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <Textarea value={note} onChange={(_, v) => setNote(v.value)} placeholder="Add a note, e.g. delivery received" style={{ flex: 1 }} resize="vertical" />
                <Button disabled={!note.trim()} onClick={() => { edit(st.id, {}, `Note: ${note.trim()}`); setNote(''); }}>Add</Button>
              </div>
              <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {[...st.history].reverse().map((h, i) => (
                  <li key={i} style={{ display: 'grid', gridTemplateColumns: '12px 1fr', gap: 10, padding: '7px 0' }}>
                    <span style={{ width: 8, height: 8, borderRadius: 8, marginTop: 6, background: i ? tokens.colorNeutralStroke1 : MANGO }} />
                    <span><Text block size={300}>{h.text}</Text><Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{new Date(h.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</Text></span>
                  </li>
                ))}
              </ol>
            </AccordionPanel></AccordionItem>
        </Accordion>
      </DrawerBody>
    </Drawer>
  );
}

function Tasks({ s, proj, update, setTaskDlg }) {
  const today = new Date().toISOString().slice(0, 10);
  const name = (id) => proj.structures.find((x) => x.id === id)?.name;
  const move = (t, col) => update((p) => { p.tasks.find((x) => x.id === t.id).col = col; return p; });
  return (
    <div className={s.page}>
      <Header s={s} title="Tasks" sub="Open a task to edit it, or move it along with the arrow. Press T to add one.">
        <Button appearance="primary" icon={<AddRegular />} onClick={() => setTaskDlg({})}>Add task</Button>
      </Header>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(220px, 1fr))', gap: 12, overflowX: 'auto' }}>
        {TASK_COLS.map((c, ci) => {
          const list = proj.tasks.filter((t) => t.col === c);
          return (
            <section key={c} aria-label={c} style={{ background: tokens.colorNeutralBackground3, borderRadius: 10, padding: 10, minHeight: 200 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 4px 10px' }}><Text weight="semibold">{c}</Text><Text size={200} className={s.muted}>{list.length}</Text></div>
              <div style={{ display: 'grid', gap: 8 }}>
                {list.map((t) => (
                  <div key={t.id} style={{ background: tokens.colorNeutralBackground1, borderRadius: 8, padding: '10px 12px', border: `1px solid ${tokens.colorNeutralStroke2}`, borderLeft: `3px solid ${c === 'Blocked' ? tokens.colorPaletteRedBorder2 : c === 'Done' ? tokens.colorPaletteGreenBorder2 : MANGO}` }}>
                    <Button appearance="transparent" style={{ padding: 0, minWidth: 0, fontWeight: 600, textAlign: 'start', justifyContent: 'flex-start', height: 'auto' }} onClick={() => setTaskDlg(t)}>{t.title}</Button>
                    {t.structure && <Text size={200} block className={s.muted}>{name(t.structure)}</Text>}
                    {t.note && <Text size={200} block style={{ marginTop: 4 }}>{t.note}</Text>}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                      <Avatar name={t.who || '?'} size={20} /><Text size={200} style={{ flex: 1 }}>{t.who}</Text>
                      <Text size={200} style={{ color: t.due && t.due < today && c !== 'Done' ? tokens.colorPaletteRedForeground1 : tokens.colorNeutralForeground3 }}>{dfmt(t.due)}</Text>
                      {ci < TASK_COLS.length - 1 && <Button size="small" appearance="subtle" icon={<ArrowRightRegular />} aria-label={`Move to ${TASK_COLS[ci + 1]}`} title={`Move to ${TASK_COLS[ci + 1]}`} onClick={() => move(t, TASK_COLS[ci + 1])} />}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TaskDialog({ dlg, close, structures, save }) {
  const [t, setT] = useState({});
  useEffect(() => { if (dlg) setT({ title: '', structure: '', who: '', due: '', col: 'To do', note: '', ...dlg }); }, [dlg]);
  if (!dlg) return null;
  const set = (k) => (_, v) => setT({ ...t, [k]: v.value ?? v.optionValue });
  return (
    <Dialog open onOpenChange={(_, v) => !v.open && close()}>
      <DialogSurface style={{ maxWidth: 520 }}><DialogBody>
        <DialogTitle>{dlg.id ? 'Edit task' : 'Add task'}</DialogTitle>
        <DialogContent style={{ display: 'grid', gap: 12 }}>
          <Field label="Task" required><Input value={t.title} onChange={set('title')} /></Field>
          <Field label="For structure">
            <Dropdown value={structures.find((x) => x.id === t.structure)?.name || 'Whole farm'} selectedOptions={[t.structure || '']} onOptionSelect={(_, v) => setT({ ...t, structure: v.optionValue })}>
              <Option value="">Whole farm</Option>{structures.map((x) => <Option key={x.id} value={x.id}>{x.name}</Option>)}
            </Dropdown>
          </Field>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Who"><Input value={t.who} onChange={set('who')} /></Field>
            <Field label="Due"><Input type="date" value={t.due} onChange={set('due')} /></Field>
          </div>
          <Field label="Column"><Dropdown value={t.col} selectedOptions={[t.col]} onOptionSelect={(_, v) => setT({ ...t, col: v.optionValue })}>{TASK_COLS.map((c) => <Option key={c}>{c}</Option>)}</Dropdown></Field>
          <Field label="Note"><Textarea value={t.note} onChange={set('note')} /></Field>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Cancel</Button>
          <Button appearance="primary" disabled={!t.title?.trim()} onClick={() => { save({ ...t, id: t.id || 't' + Date.now().toString(36) }); close(); }}>{dlg.id ? 'Save task' : 'Add task'}</Button>
        </DialogActions>
      </DialogBody></DialogSurface>
    </Dialog>
  );
}

function Schedule({ s, proj, open }) {
  const items = proj.structures.filter((x) => x.start).sort((a, b) => a.start.localeCompare(b.start));
  if (!items.length) return <div className={s.page}><Header s={s} title="Schedule" /><Text>Add a start date to a structure to see it here.</Text></div>;
  const t = (iso) => new Date(iso + 'T00:00').getTime();
  const t0 = Math.min(...items.map((x) => t(x.start)), Date.now()) - 7 * DAY, t1 = Math.max(...items.map((x) => t(x.start) + x.days * DAY)) + 7 * DAY;
  const pct = (ms) => ((ms - t0) / (t1 - t0)) * 100;
  const months = []; for (let d = new Date(t0); d.getTime() < t1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(new Date(d.getFullYear(), d.getMonth(), 1));
  return (
    <div className={s.page}>
      <Header s={s} title="Schedule" sub="Build time for each structure, from its start date. Today is marked in mango." />
      <div className={s.panel} style={{ overflowX: 'auto' }}>
        <div style={{ minWidth: 820 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', marginBottom: 6 }}>
            <span />
            <div style={{ position: 'relative', height: 18 }}>{months.map((m) => pct(m.getTime()) >= 0 && <Text key={+m} size={200} className={s.muted} style={{ position: 'absolute', left: `${pct(m.getTime())}%` }}>{m.toLocaleDateString(undefined, { month: 'short' })}</Text>)}</div>
          </div>
          {items.map((x) => (
            <div key={x.id} style={{ display: 'grid', gridTemplateColumns: '200px 1fr', alignItems: 'center', minHeight: 34, cursor: 'pointer' }} onClick={() => open(x.id)}>
              <Text size={300} truncate wrap={false} style={{ paddingRight: 10 }}>{x.name}</Text>
              <div style={{ position: 'relative', height: 22, background: tokens.colorNeutralBackground3, borderRadius: 4 }}>
                <div style={{ position: 'absolute', left: `${pct(Date.now())}%`, top: -4, bottom: -4, width: 2, background: MANGO }} />
                <div title={`${dfmt(x.start)}, ${x.days} days`} style={{ position: 'absolute', top: 3, bottom: 3, left: `${pct(t(x.start))}%`, width: `${Math.max(0.6, pct(t(x.start) + x.days * DAY) - pct(t(x.start)))}%`, borderRadius: 3,
                  background: x.status === 'Done' ? tokens.colorPaletteGreenBackground3 : x.status === 'In progress' ? tokens.colorBrandBackground : tokens.colorBrandBackground2, border: `1px solid ${tokens.colorBrandStroke1}` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Budget({ s, proj, open }) {
  const st = proj.structures, total = st.reduce((a, x) => a + (x.cost || 0), 0), missing = st.filter((x) => x.cost == null);
  return (
    <div className={s.page}>
      <Header s={s} title="Budget" sub={missing.length ? `${missing.length} of ${st.length} structures have no cost yet. Open one to enter its quote.` : 'Every structure has a cost.'} />
      <div className={s.panel} style={{ padding: 0, overflowX: 'auto' }}>
        <Table aria-label="Budget by phase">
          <TableHeader><TableRow><TableHeaderCell>Structure</TableHeaderCell><TableHeaderCell>Status</TableHeaderCell><TableHeaderCell style={{ textAlign: 'right' }}>Cost</TableHeaderCell></TableRow></TableHeader>
          <TableBody>
            {PHASES.map((p) => { const a = st.filter((x) => x.phase === p); if (!a.length) return null; const sub = a.reduce((t, x) => t + (x.cost || 0), 0);
              return [
                <TableRow key={p} style={{ background: tokens.colorNeutralBackground3 }}><TableCell><Text weight="semibold">{p}</Text></TableCell><TableCell /><TableCell style={{ textAlign: 'right' }}><Text weight="semibold">{sub ? money(sub) : '—'}</Text></TableCell></TableRow>,
                ...a.map((x) => <TableRow key={x.id} className={s.row} onClick={() => open(x.id)}><TableCell style={{ paddingLeft: 28 }}>{x.name}</TableCell><TableCell><Badge appearance="tint" color={STATUS_COLOR[x.status]}>{x.status}</Badge></TableCell><TableCell style={{ textAlign: 'right' }}>{x.cost == null ? <Text className={s.muted}>Not entered</Text> : money(x.cost)}</TableCell></TableRow>),
              ]; })}
            <TableRow><TableCell><Text weight="bold">Total entered</Text></TableCell><TableCell /><TableCell style={{ textAlign: 'right' }}><Text weight="bold">{money(total)}</Text></TableCell></TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

const APPS = [
  { name: '3D farm planner', what: 'Site plan of the whole farm: place and size buildings, roads, water and power, check spacing.', status: 'Live', go: 'site' },
  { name: 'Broiler raising app', what: '45-day flock cycle: daily logs, schedules, harvest and costs, and your workers.', status: 'In development' },
  { name: 'Farm data and Copilot', what: 'Microsoft Fabric workspace and Power BI reports over the farm’s records, with Copilot to ask questions.', status: 'Setting up' },
];
function Apps({ s, setPage }) {
  const [own, setOwn] = useState(() => { try { return JSON.parse(localStorage.getItem('PROTOTYPE-farmivall-apps')) || []; } catch (e) { return []; } });
  const [dlg, setDlg] = useState(false);
  const [n, setN] = useState({ name: '', what: '', link: '' });
  const color = { Live: 'success', 'In development': 'warning', 'Setting up': 'informative', Idea: 'subtle' };
  return (
    <div className={s.page}>
      <Header s={s} title="Apps" sub="Every app and tool built for this farm, in one place."><Button appearance="primary" icon={<AddRegular />} onClick={() => setDlg(true)}>Add an app</Button></Header>
      <div className={s.panel} style={{ padding: 0 }}>
        {[...APPS, ...own].map((a, i) => (
          <div key={a.name + i} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 16, alignItems: 'center', padding: '16px 20px', borderBottom: `1px solid ${tokens.colorNeutralStroke3}` }}>
            <div><Text weight="semibold" size={400} block>{a.name}</Text><Text className={s.muted}>{a.what}</Text></div>
            <Badge appearance="tint" color={color[a.status] || 'subtle'}>{a.status}</Badge>
            {a.go ? <Button onClick={() => setPage(a.go)}>Open</Button> : a.link ? <Button as="a" href={a.link} target="_blank" rel="noreferrer">Open</Button> : <Button disabled>Open</Button>}
          </div>
        ))}
      </div>
      <Dialog open={dlg} onOpenChange={(_, v) => setDlg(v.open)}><DialogSurface style={{ maxWidth: 480 }}><DialogBody>
        <DialogTitle>Add an app</DialogTitle>
        <DialogContent style={{ display: 'grid', gap: 12 }}>
          <Field label="Name" required><Input value={n.name} onChange={(_, v) => setN({ ...n, name: v.value })} /></Field>
          <Field label="What it does"><Input value={n.what} onChange={(_, v) => setN({ ...n, what: v.value })} /></Field>
          <Field label="Link" hint="Optional web address"><Input type="url" value={n.link} onChange={(_, v) => setN({ ...n, link: v.value })} /></Field>
        </DialogContent>
        <DialogActions><Button onClick={() => setDlg(false)}>Cancel</Button>
          <Button appearance="primary" disabled={!n.name.trim()} onClick={() => { const x = [...own, { ...n, status: 'Idea' }]; setOwn(x); try { localStorage.setItem('PROTOTYPE-farmivall-apps', JSON.stringify(x)); } catch (e) { /* full */ } setN({ name: '', what: '', link: '' }); setDlg(false); }}>Add app</Button>
        </DialogActions>
      </DialogBody></DialogSurface></Dialog>
    </div>
  );
}

function Data({ s, proj, farm }) {
  const lib = library();
  const rows = [
    ['Farm boundary', 'Traced from the satellite photo; replace with a survey or Google Earth file', 'Site plan', `${fmtArea(ringArea(farm.ring))}`],
    ['Site layout', 'Every item on the 3D site plan', 'Site plan', 'Included in the farm file'],
    ['Structures and history', 'What is being built, materials, size, status, cost and every change', 'This workspace', `${proj.structures.length} structures, ${proj.structures.reduce((a, x) => a + x.history.length, 0)} history entries`],
    ['Structure library', 'Reusable structure types, including ones you created', 'This workspace', `${lib.length} types (${lib.filter((t) => t.custom).length} yours)`],
    ['Tasks', 'Construction tasks, who and when', 'This workspace', `${proj.tasks.length} tasks`],
    ['Flock records', 'Placements, mortality and weights per house', 'Broiler raising app', 'Import a CSV today; live link later'],
    ['Reports', 'Power BI over all of the above', 'Farm data and Copilot', 'Not connected yet'],
  ];
  return (
    <div className={s.page}>
      <Header s={s} title="Data" sub="What this farm's apps record, and where it lives." />
      <div className={s.panel} style={{ padding: 0, overflowX: 'auto' }}>
        <Table aria-label="Farm data">
          <TableHeader><TableRow><TableHeaderCell>Data</TableHeaderCell><TableHeaderCell>What it holds</TableHeaderCell><TableHeaderCell>Comes from</TableHeaderCell><TableHeaderCell>Now</TableHeaderCell></TableRow></TableHeader>
          <TableBody>{rows.map((r) => <TableRow key={r[0]}>{r.map((c, i) => <TableCell key={i}>{i ? <Text size={i === 1 ? 300 : 300}>{c}</Text> : <Text weight="semibold">{c}</Text>}</TableCell>)}</TableRow>)}</TableBody>
        </Table>
      </div>
      <Text block size={200} className={s.muted} style={{ marginTop: 12 }}>Prototype: changes are kept in this browser as you work. Save, at the top of the page, puts the whole farm in one file you can open on any computer. The full version stores it in Azure, shared with your team.</Text>
    </div>
  );
}

// Command menu: jump to any page or structure, or run an action. Ctrl/Cmd+K.
function CommandMenu({ open, close, go, structures, openSt, actions }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const box = useRef(null);
  useEffect(() => { if (open) { setQ(''); setI(0); const t = setTimeout(() => box.current?.focus(), 50); return () => clearTimeout(t); } }, [open]);
  const items = [
    ...actions.map(([l, run, key]) => ({ group: 'Actions', label: l, key, run })),
    ...Object.entries(PAGE_NAME).map(([k, l]) => ({ group: 'Go to', label: l, run: () => go(k) })),
    ...structures.map((x) => ({ group: 'Structures', label: x.name, hint: `${x.typeLabel} · ${x.status}`, run: () => openSt(x.id) })),
  ].filter((x) => x.label.toLowerCase().includes(q.toLowerCase()));
  const run = (x) => { close(); setTimeout(x.run, 0); };
  return (
    <Dialog open={open} onOpenChange={(_, v) => !v.open && close()}>
      <DialogSurface style={{ maxWidth: 560, padding: 0, alignSelf: 'start', marginTop: '12vh' }} aria-label="Command menu">
        <div style={{ padding: 12, borderBottom: `1px solid ${tokens.colorNeutralStroke2}` }}>
          <Input ref={box} appearance="underline" contentBefore={<SearchRegular />} placeholder="Type a page, structure or action" value={q} style={{ width: '100%' }}
            onChange={(_, v) => { setQ(v.value); setI(0); }}
            onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(items.length - 1, i + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); } if (e.key === 'Enter' && items[i]) run(items[i]); }} />
        </div>
        <div role="listbox" style={{ maxHeight: 380, overflowY: 'auto', padding: 6 }}>
          {items.map((x, k) => (
            <div key={x.group + x.label}>
              {(k === 0 || items[k - 1].group !== x.group) && <Text size={200} block style={{ padding: '8px 10px 4px', color: tokens.colorNeutralForeground3, fontWeight: 600 }}>{x.group}</Text>}
              <div role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => run(x)}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 6, cursor: 'pointer', background: k === i ? tokens.colorNeutralBackground1Selected : 'transparent' }}>
                <Text style={{ flex: 1 }}>{x.label}</Text>
                {x.hint && <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{x.hint}</Text>}
                {x.key && <kbd style={{ fontSize: 11, padding: '1px 6px', borderRadius: 4, border: `1px solid ${tokens.colorNeutralStroke2}` }}>{x.key}</kbd>}
              </div>
            </div>
          ))}
          {!items.length && <Text block style={{ padding: 14, color: tokens.colorNeutralForeground3 }}>No matches.</Text>}
        </div>
      </DialogSurface>
    </Dialog>
  );
}

// Daily log: what happened on site each day (weather, crew, work done, problems), like a site diary.
const WEATHER = ['Sunny', 'Cloudy', 'Light rain', 'Heavy rain', 'Typhoon signal'];
function DailyLog({ s, farm, proj, update, logDlg, setLogDlg }) {
  const logs = [...(proj.logs || [])].sort((a, b) => b.date.localeCompare(a.date));
  const blank = () => ({ date: new Date().toISOString().slice(0, 10), weather: 'Sunny', crew: 4, work: '', issues: '', structure: '' });
  const [e, setE] = useState(blank);
  useEffect(() => { if (logDlg) setE(blank()); }, [logDlg]);
  const name = (id) => proj.structures.find((x) => x.id === id)?.name;
  return (
    <div className={s.page}>
      <Header s={s} title="Daily log" sub="What happened on site each day. Press L to add today's entry."><Button icon={<AddRegular />} onClick={() => setLogDlg(true)}>Add entry</Button></Header>
      {!logs.length && <div className={s.panel}><Text>No entries yet. Add one at the end of each work day: weather, who was on site, what got done, and any problems.</Text></div>}
      <div style={{ display: 'grid', gap: 12 }}>
        {logs.map((l) => (
          <article key={l.id} className={s.panel} style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 16 }}>
            <div><Text weight="semibold" block>{new Date(l.date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
              <Text size={200} block className={s.muted} style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}><WeatherSunnyRegular />{l.weather}</Text>
              <Text size={200} block className={s.muted} style={{ display: 'flex', alignItems: 'center', gap: 4 }}><PeopleRegular />{l.crew} on site</Text></div>
            <div>{l.structure && <Badge appearance="outline" style={{ marginBottom: 6 }}>{name(l.structure)}</Badge>}
              <Text block>{l.work}</Text>
              {l.issues && <Text block style={{ marginTop: 6, color: tokens.colorPaletteRedForeground1, display: 'flex', gap: 6 }}><WarningRegular style={{ flex: 'none', marginTop: 3 }} />{l.issues}</Text>}</div>
          </article>
        ))}
      </div>
      <Dialog open={logDlg} onOpenChange={(_, v) => setLogDlg(v.open)}><DialogSurface style={{ maxWidth: 560 }}><DialogBody>
        <DialogTitle>Daily log entry</DialogTitle>
        <DialogContent style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <Field label="Date"><Input type="date" value={e.date} onChange={(_, v) => setE({ ...e, date: v.value })} /></Field>
            <Field label="Weather"><Dropdown value={e.weather} selectedOptions={[e.weather]} onOptionSelect={(_, v) => setE({ ...e, weather: v.optionValue })}>{WEATHER.map((w) => <Option key={w}>{w}</Option>)}</Dropdown></Field>
            <Field label="Crew on site"><SpinButton value={e.crew} min={0} max={200} onChange={(_, v) => setE({ ...e, crew: Math.max(0, +(v.value ?? v.displayValue) || 0) })} /></Field>
          </div>
          <Field label="Structure"><Dropdown value={name(e.structure) || 'Whole farm'} selectedOptions={[e.structure]} onOptionSelect={(_, v) => setE({ ...e, structure: v.optionValue })}>
            <Option value="">Whole farm</Option>{proj.structures.map((x) => <Option key={x.id} value={x.id}>{x.name}</Option>)}</Dropdown></Field>
          <Field label="Work done" required><Textarea value={e.work} onChange={(_, v) => setE({ ...e, work: v.value })} /></Field>
          <Field label="Problems or delays"><Textarea value={e.issues} onChange={(_, v) => setE({ ...e, issues: v.value })} /></Field>
        </DialogContent>
        <DialogActions><Button onClick={() => setLogDlg(false)}>Cancel</Button>
          <Button appearance="primary" disabled={!e.work.trim()} onClick={() => {
            update((p) => { p.logs = [...(p.logs || []), { ...e, id: 'l' + Date.now().toString(36) }];
              if (e.structure) { const st = p.structures.find((x) => x.id === e.structure); st.history.push({ at: Date.now(), text: `Daily log ${e.date}: ${e.work.trim().slice(0, 80)}` }); }
              return p; });
            setLogDlg(false); }}>Save entry</Button>
        </DialogActions>
      </DialogBody></DialogSurface></Dialog>
    </div>
  );
}

// Structure library: every type you can add, built in or created by you, with its usual materials and size.
function Library({ s, proj, add }) {
  const lib = library();
  return (
    <div className={s.page}>
      <Header s={s} title="Structure library" sub="The types the Add structure quiz suggests. Types you create there are saved here." />
      <div className={s.panel} style={{ padding: 0, overflowX: 'auto' }}>
        <Table aria-label="Structure types">
          <TableHeader><TableRow><TableHeaderCell>Type</TableHeaderCell><TableHeaderCell>Group</TableHeaderCell><TableHeaderCell>Usually made of</TableHeaderCell><TableHeaderCell>Typical size</TableHeaderCell><TableHeaderCell>On this farm</TableHeaderCell></TableRow></TableHeader>
          <TableBody>{lib.map((t) => (
            <TableRow key={t.key}>
              <TableCell><Text weight="semibold">{t.label}</Text>{t.custom && <Badge appearance="tint" color="warning" style={{ marginLeft: 8 }}>Yours</Badge>}</TableCell>
              <TableCell>{t.category}</TableCell>
              <TableCell><Text size={200}>{Object.values(t.mat || {}).filter((m) => m !== 'None').join(', ') || '—'}</Text></TableCell>
              <TableCell><Text size={200}>{t.dims ? `${t.dims.length} × ${t.dims.width} m` : '—'}</Text></TableCell>
              <TableCell>{proj.structures.filter((x) => x.type === t.key).length || '—'}</TableCell>
            </TableRow>))}</TableBody>
        </Table>
      </div>
    </div>
  );
}
