// Site plan: the 3D map in the middle, an item tree on the left, an inspector on the right, one toolbar on top.
// The map is the planner (planner.html, embedded); every control here drives it through the bridge.
import { useEffect, useMemo, useState } from 'react';
import {
  Accordion, AccordionHeader, AccordionItem, AccordionPanel, Badge, Button, Dropdown, Field, Input, Menu, MenuItem, MenuItemCheckbox, MenuList, MenuPopover,
  MenuTrigger, SearchBox, SpinButton, Text, Textarea, Toolbar, ToolbarButton, ToolbarDivider, ToolbarToggleButton, Tooltip, Tree, TreeItem, TreeItemLayout, Option, tokens,
} from '@fluentui/react-components';
import {
  ArrowUndoRegular, ArrowRedoRegular, RulerRegular, LayerRegular, EyeRegular, ArrowRotateClockwiseRegular, ArrowRotateCounterclockwiseRegular, CopyRegular,
  LockClosedRegular, LockOpenRegular, DeleteRegular, ChevronDownRegular, OpenRegular, AddRegular, DismissRegular, ZoomFitRegular,
} from '@fluentui/react-icons';
import { MANGO } from './theme.js';
import { structureOf } from '../shared/design.js';

const STATUS = [['existing', 'Existing'], ['building', 'Under construction'], ['planned', 'Planned'], ['idea', 'Idea']];
const STATUS_DOT = { existing: '#7b8794', building: '#f2a400', planned: '#1f6fd1', idea: '#a259d9' };
const DIM_LABEL = { w: 'Length (m)', d: 'Width (m)', h: 'Height (m)', length: 'Length (m)', width: 'Width (m)', heads: 'Head count', pens: 'Pens', elev: 'Elevation (m)', radius: 'Radius (m)' };
const VIEWS = [['farm', 'Whole farm, 3D'], ['top', 'Top-down plan']];
const LAYERS = [['tSat', 'Satellite photo'], ['tZones', 'Zones and labels'], ['tTerrain', 'Terrain relief'], ['tContours', 'Contour lines']];

export function SitePlan({ visible, frame, proj, openStructure, addStructure, openDesign, placeOnMap, renameStructure }) {
  const [st, setSt] = useState({ items: [], selection: [], layers: {}, colors: { walls: [], roofs: [] } });
  const [q, setQ] = useState('');
  const [viewName, setViewName] = useState('farm');
  // Load the 3D map the first time the page is shown, so it measures its real size.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { if (visible) setMounted(true); }, [visible]);
  const cmd = (c, extra = {}) => frame.current?.contentWindow?.postMessage({ type: 'farmivall:cmd', cmd: c, ...extra }, location.origin);
  useEffect(() => {
    const h = (e) => { if (e.origin === location.origin && e.data?.type === 'farmivall:state') setSt(e.data); };
    addEventListener('message', h); return () => removeEventListener('message', h);
  }, []);
  // Esc clears the selection, also when the keyboard focus is outside the map.
  useEffect(() => {
    if (!visible) return undefined;
    const k = (e) => { if (e.key === 'Escape' && !document.querySelector('[role=dialog],[role=menu],[role=listbox]')) cmd('deselect'); };
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true);
  }, [visible]);
  const wholeFarm = () => { cmd('deselect'); setViewName('farm'); cmd('view', { name: 'farm' }); };
  useEffect(() => { if (visible) { cmd('hello'); const t = setTimeout(() => cmd('hello'), 300); return () => clearTimeout(t); } }, [visible]);

  const groups = useMemo(() => {
    const m = new Map();
    st.items.filter((i) => (i.name + ' ' + i.typeLabel).toLowerCase().includes(q.toLowerCase())).forEach((i) => { if (!m.has(i.group)) m.set(i.group, []); m.get(i.group).push(i); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [st.items, q]);
  const sel = st.selection.length === 1 ? st.items.find((i) => i.id === st.selection[0]) : null;
  const linked = sel && structureOf(sel, proj.structures);
  // Tell the map when structures change, so buildings redraw from their design.
  useEffect(() => { cmd('designs'); }, [proj.structures, st.items.length]);
  // Structures that have no item on the map yet.
  const unplaced = useMemo(() => { const used = new Set(st.items.map((i) => structureOf(i, proj.structures)?.id).filter(Boolean)); return st.items.length ? proj.structures.filter((x) => !used.has(x.id)) : []; }, [proj.structures, st.items]);
  const pane = { background: tokens.colorNeutralBackground1, overflowY: 'auto', minHeight: 0 };

  return (
    <div style={{ display: visible ? 'grid' : 'none', gridTemplateRows: '44px minmax(0, 1fr)', height: '100%' }}>
      <Toolbar aria-label="Site plan tools" style={{ borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1, padding: '0 12px', gap: 2 }}>
        <Menu>
          <MenuTrigger disableButtonEnhancement><ToolbarButton icon={<EyeRegular />}>{VIEWS.find((v) => v[0] === viewName)[1]}<ChevronDownRegular style={{ marginLeft: 6 }} /></ToolbarButton></MenuTrigger>
          <MenuPopover><MenuList>{VIEWS.map(([k, l]) => <MenuItem key={k} onClick={() => { setViewName(k); cmd('view', { name: k }); }}>{l}</MenuItem>)}</MenuList></MenuPopover>
        </Menu>
        <Tooltip content="Deselect and show the whole farm" relationship="description"><ToolbarButton icon={<ZoomFitRegular />} onClick={wholeFarm}>Reset view</ToolbarButton></Tooltip>
        <Menu checkedValues={{ layers: LAYERS.filter(([k]) => st.layers[k]).map(([k]) => k) }} onCheckedValueChange={(_, d) => {
          LAYERS.forEach(([k]) => { if (!!st.layers[k] !== d.checkedItems.includes(k)) cmd('layer', { id: k }); });
        }}>
          <MenuTrigger disableButtonEnhancement><ToolbarButton icon={<LayerRegular />}>Layers<ChevronDownRegular style={{ marginLeft: 6 }} /></ToolbarButton></MenuTrigger>
          <MenuPopover><MenuList>{LAYERS.map(([k, l]) => <MenuItemCheckbox key={k} name="layers" value={k}>{l}</MenuItemCheckbox>)}</MenuList></MenuPopover>
        </Menu>
        <ToolbarToggleButton name="tools" value="measure" icon={<RulerRegular />} aria-pressed={!!st.measure} onClick={() => cmd('measure')} appearance={st.measure ? 'primary' : 'subtle'}>Measure</ToolbarToggleButton>
        <ToolbarDivider />
        <Tooltip content="Undo (Ctrl+Z)" relationship="label"><ToolbarButton icon={<ArrowUndoRegular />} disabled={!st.canUndo} onClick={() => cmd('undo')} /></Tooltip>
        <Tooltip content="Redo (Ctrl+Shift+Z)" relationship="label"><ToolbarButton icon={<ArrowRedoRegular />} disabled={!st.canRedo} onClick={() => cmd('redo')} /></Tooltip>
        <Text size={200} style={{ marginLeft: 'auto', color: tokens.colorNeutralForeground3 }}>{st.items.length} items · {st.trees?.toLocaleString() || 0} trees · kept in this browser; Save puts it in a file</Text>
      </Toolbar>

      <div style={{ display: 'grid', gridTemplateColumns: `264px minmax(0, 1fr) ${sel ? 320 : 0}px`, minHeight: 0 }}>
        <aside aria-label="Items on the map" style={{ ...pane, borderRight: `1px solid ${tokens.colorNeutralStroke2}`, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: 12 }}><SearchBox placeholder="Find on map" value={q} onChange={(_, d) => setQ(d.value)} style={{ width: '100%', maxWidth: 'none' }} /></div>
          <Tree aria-label="Map items" defaultOpenItems={['Poultry', 'Buildings']} style={{ padding: '0 6px 12px', flex: 1, minHeight: 80, overflowY: 'auto' }}>
            {groups.map(([g, list]) => (
              <TreeItem key={g} itemType="branch" value={g}>
                <TreeItemLayout aside={<Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{list.length}</Text>}><Text weight="semibold">{g}</Text></TreeItemLayout>
                <Tree>
                  {list.map((i) => (
                    <TreeItem key={i.id} itemType="leaf" value={i.id} onClick={() => cmd('select', { id: i.id, focus: true })}>
                      <TreeItemLayout style={st.selection.includes(i.id) ? { background: tokens.colorNeutralBackground1Selected, boxShadow: `inset 3px 0 0 ${MANGO}` } : undefined}
                        iconBefore={<span style={{ width: 8, height: 8, borderRadius: 8, background: STATUS_DOT[i.status || 'planned'] }} aria-hidden />}
                        aside={i.locked ? <LockClosedRegular aria-label="Locked" /> : undefined}>{i.name}</TreeItemLayout>
                    </TreeItem>
                  ))}
                </Tree>
              </TreeItem>
            ))}
          </Tree>
          {unplaced.length > 0 && <div style={{ padding: '10px 12px', borderTop: `1px solid ${tokens.colorNeutralStroke2}` }}>
            <Text weight="semibold" block>Not on the map yet</Text>
            <Text size={200} block style={{ color: tokens.colorNeutralForeground3, margin: '2px 0 6px' }}>Structures from the Structures tab. Place one, then drag it into position.</Text>
            {unplaced.map((x) => (
              <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '2px 0' }}>
                <Text style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</Text>
                <Button size="small" onClick={() => placeOnMap(x)}>Place</Button>
              </div>
            ))}
          </div>}
          <div style={{ marginTop: unplaced.length ? 0 : 'auto', padding: 12, borderTop: `1px solid ${tokens.colorNeutralStroke2}` }}>
            <Button appearance="primary" icon={<AddRegular />} style={{ width: '100%' }} onClick={addStructure}>Add structure</Button>
          </div>
        </aside>

        <div style={{ position: 'relative', minWidth: 0 }}>
          {mounted && <iframe ref={frame} title="3D site plan" src="./planner.html?farm=demo&embed=1" style={{ position: 'absolute', inset: 0, border: 0, width: '100%', height: '100%', display: 'block' }} />}
          {!sel && st.selection.length === 0 && <div style={{ position: 'absolute', left: 12, bottom: 12, padding: '6px 10px', borderRadius: 6, background: 'rgba(28,38,32,.72)', color: '#fff', fontSize: 12, pointerEvents: 'none' }}>
            Click an item to select it · drag to move · right-drag to turn the view · scroll to zoom</div>}
          {st.selection.length > 1 && <div style={{ position: 'absolute', left: 12, top: 12, display: 'flex', gap: 6, alignItems: 'center', padding: 6, borderRadius: 8, background: tokens.colorNeutralBackground1, boxShadow: tokens.shadow8 }}>
            <Text weight="semibold" style={{ padding: '0 6px' }}>{st.selection.length} selected</Text>
            <Button size="small" icon={<ArrowRotateCounterclockwiseRegular />} onClick={() => cmd('rotate', { deg: 15 })} aria-label="Rotate left" />
            <Button size="small" icon={<CopyRegular />} onClick={() => cmd('duplicate')}>Duplicate</Button>
            <Button size="small" icon={<DeleteRegular />} onClick={() => cmd('delete')}>Delete</Button>
            <Button size="small" appearance="subtle" onClick={() => cmd('deselect')}>Deselect</Button>
          </div>}
          {sel && <div style={{ position: 'absolute', left: 12, top: 12, display: 'flex', gap: 6, alignItems: 'center', padding: '4px 4px 4px 12px', borderRadius: 8, background: tokens.colorNeutralBackground1, boxShadow: tokens.shadow8 }}>
            <Text weight="semibold">{sel.name}</Text>
            <Button size="small" appearance="subtle" icon={<DismissRegular />} onClick={() => cmd('deselect')}>Deselect</Button>
          </div>}
        </div>

        {sel && <Inspector key={sel.id} i={sel} cmd={cmd} colors={st.colors} linked={linked} openStructure={openStructure} openDesign={openDesign} renameStructure={renameStructure} pane={pane} />}
      </div>
    </div>
  );
}

function Inspector({ i, cmd, colors, linked, openStructure, openDesign, renameStructure, pane }) {
  const [name, setName] = useState(i.name);
  const [notes, setNotes] = useState(i.notes);
  useEffect(() => { setName(i.name); setNotes(i.notes); }, [i.name, i.notes]);
  const num = (v) => +(v.value ?? v.displayValue);
  const swatches = (key, list, cur) => (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      <button aria-label="Default colour" aria-pressed={!cur} onClick={() => cmd('paint', { key, color: '' })} style={{ width: 26, height: 26, borderRadius: 6, border: `2px solid ${!cur ? MANGO : tokens.colorNeutralStroke1}`, background: 'repeating-linear-gradient(45deg,#fff 0 4px,#ddd 4px 8px)', cursor: 'pointer' }} />
      {list.map((c) => <button key={c} aria-label={`Colour ${c}`} aria-pressed={cur === c} onClick={() => cmd('paint', { key, color: c })} style={{ width: 26, height: 26, borderRadius: 6, border: `2px solid ${cur === c ? MANGO : tokens.colorNeutralStroke1}`, background: c, cursor: 'pointer' }} />)}
    </div>
  );
  return (
    <aside aria-label="Selected item" style={{ ...pane, borderLeft: `1px solid ${tokens.colorNeutralStroke2}` }}>
      <div style={{ padding: '16px 16px 10px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <Text size={500} weight="semibold" block style={{ flex: 1, minWidth: 0 }}>{i.name}</Text>
          <Tooltip content="Deselect (Esc)" relationship="label"><Button appearance="subtle" icon={<DismissRegular />} onClick={() => cmd('deselect')} /></Tooltip>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4 }}>
          <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{i.typeLabel}</Text>
          {i.locked && <Badge appearance="tint" color="warning" icon={<LockClosedRegular />}>Locked</Badge>}
        </div>
        <Toolbar size="small" aria-label="Item actions" style={{ padding: 0, marginTop: 10, gap: 2 }}>
          <Tooltip content="Rotate left 15°" relationship="label"><ToolbarButton icon={<ArrowRotateCounterclockwiseRegular />} onClick={() => cmd('rotate', { deg: 15 })} /></Tooltip>
          <Tooltip content="Rotate right 15°" relationship="label"><ToolbarButton icon={<ArrowRotateClockwiseRegular />} onClick={() => cmd('rotate', { deg: -15 })} /></Tooltip>
          <Tooltip content="Duplicate" relationship="label"><ToolbarButton icon={<CopyRegular />} onClick={() => cmd('duplicate')} /></Tooltip>
          <Tooltip content={i.locked ? 'Unlock' : 'Lock in place'} relationship="label"><ToolbarButton icon={i.locked ? <LockOpenRegular /> : <LockClosedRegular />} onClick={() => cmd('lock')} /></Tooltip>
          <ToolbarDivider />
          <Tooltip content="Delete" relationship="label"><ToolbarButton icon={<DeleteRegular />} onClick={() => cmd('delete')} /></Tooltip>
        </Toolbar>
      </div>
      <Accordion multiple collapsible defaultOpenItems={['details', 'design']}>
        <AccordionItem value="details"><AccordionHeader expandIconPosition="end">Details</AccordionHeader>
          <AccordionPanel style={{ display: 'grid', gap: 10, paddingBottom: 12 }}>
            <Field label="Name"><Input value={name} onChange={(_, d) => setName(d.value)} onBlur={() => { if (!name.trim() || name === i.name) return; cmd('set', { key: 'name', value: name.trim() }); if (linked) renameStructure(linked.id, name.trim(), linked.name); }} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Field label="Status"><Dropdown value={(STATUS.find((s) => s[0] === (i.status || 'planned')) || STATUS[2])[1]} selectedOptions={[i.status || 'planned']} onOptionSelect={(_, d) => cmd('set', { key: 'status', value: d.optionValue })} style={{ minWidth: 0 }}>
                {STATUS.map(([k, l]) => <Option key={k} value={k}>{l}</Option>)}</Dropdown></Field>
              <Field label="Phase"><Dropdown value={`Phase ${i.phase || 1}`} selectedOptions={[String(i.phase || 1)]} onOptionSelect={(_, d) => cmd('set', { key: 'phase', value: +d.optionValue })} style={{ minWidth: 0 }}>
                {[1, 2, 3, 4].map((p) => <Option key={p} value={String(p)}>{`Phase ${p}`}</Option>)}</Dropdown></Field>
            </div>
            <Field label="Notes"><Textarea value={notes} onChange={(_, d) => setNotes(d.value)} onBlur={() => notes !== i.notes && cmd('set', { key: 'notes', value: notes })} resize="vertical" /></Field>
            {linked ? <Button icon={<OpenRegular />} onClick={() => openStructure(linked.id)}>Open in Structures</Button>
              : <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>Not tracked in Structures yet. Add it there to keep its materials, cost and history.</Text>}
          </AccordionPanel></AccordionItem>
        <AccordionItem value="position"><AccordionHeader expandIconPosition="end">Position</AccordionHeader>
          <AccordionPanel style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, paddingBottom: 12 }}>
            <Field label="East (m)"><SpinButton value={i.x} step={0.5} disabled={i.locked} onChange={(_, d) => cmd('place', { e: num(d), n: i.n, r: i.ry })} /></Field>
            <Field label="North (m)"><SpinButton value={i.n} step={0.5} disabled={i.locked} onChange={(_, d) => cmd('place', { e: i.x, n: num(d), r: i.ry })} /></Field>
            <Field label="Turn (°)"><SpinButton value={i.ry} step={15} disabled={i.locked} onChange={(_, d) => cmd('place', { e: i.x, n: i.n, r: num(d) })} /></Field>
          </AccordionPanel></AccordionItem>
        {i.designed && linked && <AccordionItem value="design"><AccordionHeader expandIconPosition="end">Design</AccordionHeader>
          <AccordionPanel style={{ display: 'grid', gap: 8, paddingBottom: 12 }}>
            <Text size={300}>{linked.dims.length} × {linked.dims.width} m. Drawn from this structure’s design, so its size, walls, doors, windows and roof are changed there.</Text>
            <Button appearance="primary" icon={<OpenRegular />} onClick={() => openDesign(linked.id)}>Edit design</Button>
          </AccordionPanel></AccordionItem>}
        {!i.designed && Object.keys(i.dims).length > 0 && <AccordionItem value="size"><AccordionHeader expandIconPosition="end">Size</AccordionHeader>
          <AccordionPanel style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingBottom: 12 }}>
            {Object.entries(i.dims).map(([k, v]) => <Field key={k} label={DIM_LABEL[k] || k}><SpinButton value={v} step={k === 'heads' || k === 'pens' ? 1 : 0.5} min={0} onChange={(_, d) => cmd('dim', { key: k, value: num(d) })} /></Field>)}
          </AccordionPanel></AccordionItem>}
        {i.paint && <AccordionItem value="look"><AccordionHeader expandIconPosition="end">Appearance</AccordionHeader>
          <AccordionPanel style={{ display: 'grid', gap: 10, paddingBottom: 12 }}>
            <Field label="Walls">{swatches('wallColor', colors.walls, i.wallColor)}</Field>
            <Field label="Roof">{swatches('roofColor', colors.roofs, i.roofColor)}</Field>
          </AccordionPanel></AccordionItem>}
      </Accordion>
    </aside>
  );
}
