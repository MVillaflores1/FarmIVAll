// Floor plan designer for one structure, in the manner of a drafting tool.
// 2D: a drawing sheet with grid, walls with thickness, doors and windows, dimension lines, snapping, pan and zoom, measuring, undo.
// 3D: the same model with wall openings, a roof, standard views, perspective or orthographic projection and a section cut.
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Badge, Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Dropdown, Field, Input, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, Option, Slider, SpinButton, Switch, Tab, TabList, Text, Title2,
  ToggleButton, Tooltip, tokens,
} from '@fluentui/react-components';
import {
  AddRegular, DeleteRegular, WarningRegular, CheckmarkCircleRegular, ArrowLeftRegular, SaveRegular, CursorRegular, DoorRegular, WindowRegular, RulerRegular,
  HandRightRegular, ZoomFitRegular, WandRegular, FlipHorizontalRegular, SquareRegular, ArrowUndoRegular, ArrowRedoRegular,
} from '@fluentui/react-icons';
import { MANGO } from './theme.js';
import { MATERIALS } from './project.js';
import { planBroiler, layoutBroiler, bedAisle } from '../shared/autoEquip.js';
import { CATALOG, SYSTEMS, defOf, colorOf, isLine, sized, lineLen, newId, equipTotals, storedProducts } from '../shared/equipment.js';
import { ROOMS, T, DOOR_H, SILL, WIN_H, oH, oSill, outdoor, roomSides, absOpening, wallKey, wv, wallKind, wallHt, wallTh, ROOF0, FLOOR0, onSide, buildDesignModel, resolveDesign, autoOpenings } from '../shared/design.js';
export { ROOMS, absOpening, wallKind, autoOpenings };

// Room kinds, their plan colours, and the National Building Code (PD 1096, Sec. 806) minimums where they apply.
const K = 50;                       // drawing units per metre
const INK = '#1c2620', DIM = '#3f5b8a';
const DOOR_STYLES = ['Single swing', 'Double swing', 'Sliding', 'Roll-up', 'Open doorway'];
const DOOR_MATS = ['Wood', 'Steel', 'Glass', 'Steel mesh'];
const DOOR_SIZES = [['0.70 × 2.10 m, toilet', 0.7, 2.1, 'Single swing'], ['0.80 × 2.10 m, room', 0.8, 2.1, 'Single swing'], ['0.90 × 2.10 m, main door', 0.9, 2.1, 'Single swing'],
  ['1.20 × 2.10 m, double', 1.2, 2.1, 'Double swing'], ['1.80 × 2.10 m, double', 1.8, 2.1, 'Double swing'], ['2.40 × 2.40 m, roll-up', 2.4, 2.4, 'Roll-up'], ['3.00 × 3.00 m, roll-up', 3, 3, 'Roll-up']];
const WIN_SIZES = [['0.60 × 0.60 m, toilet', 0.6, 0.6, 1.5], ['1.00 × 1.00 m', 1, 1, 1.0], ['1.20 × 1.20 m', 1.2, 1.2, 0.9], ['1.50 × 1.20 m', 1.5, 1.2, 0.9], ['2.00 × 1.20 m', 2, 1.2, 0.9]];
const area = (r) => r.w * r.d;
const r2 = (v) => +v.toFixed(2);
const fmt = (v) => v.toFixed(2);
const overlap = (a, b) => a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.d - 1e-6 && b.y < a.y + a.d - 1e-6;
// An opening sits on one wall of one room: `pos` metres from that wall's start. This gives its place on the sheet.
// Each wall can have its own material; walls without one use the building's "Walls or sides" material.
const WALL_2D = {
  'Concrete hollow blocks': { stroke: INK, width: T * K, cap: 'square' }, 'Steel mesh': { stroke: '#5f6b76', width: 3, dash: '2 4' },
  'Wood or bamboo slats': { stroke: '#8a5a2b', width: 6, dash: '7 3' }, 'Open sides with curtains': { stroke: '#4f86b8', width: 4, dash: '12 4' },
  None: { stroke: '#9aa3ab', width: 1, dash: '2 6' },
};
const BLOCK_SHARE = (kind, H) => (kind === 'Concrete hollow blocks' ? 1 : kind === 'Open sides with curtains' ? Math.min(1, 0.6 / H) : 0);
const SIDE_NAME = { N: 'Back', S: 'Front', W: 'Left', E: 'Right' };
const ROOF_COLORS = [['Brick red', '#9a4a35'], ['Forest green', '#2f6b4a'], ['Blue', '#2f5d8a'], ['Charcoal', '#4a4f55'], ['Galvanized', '#aeb6bb'], ['Nipa or cogon', '#b79a5b']];


export function checks(rooms, L, W, openings = []) {
  const out = [], abs = openings.map((o) => absOpening(o, rooms)).filter(Boolean);
  const has = (r, type) => roomSides(r).some((s) => abs.some((o) => o.type === type && onSide(s, o)));
  rooms.forEach((r) => {
    const m = ROOMS[r.kind]?.min;
    if (m && (area(r) < m[0] - 1e-6 || Math.min(r.w, r.d) < m[1] - 1e-6)) out.push({ room: r.id, text: `${r.name} is ${area(r).toFixed(1)} m², ${Math.min(r.w, r.d)} m wide. The building code minimum for a ${r.kind.toLowerCase()} is ${m[0]} m² and ${m[1]} m.` });
    if (r.x < -1e-6 || r.y < -1e-6 || r.x + r.w > L + 1e-6 || r.y + r.d > W + 1e-6) out.push({ room: r.id, text: `${r.name} goes past the building's footprint.` });
    if (!outdoor(r) && openings.length) {
      if (!has(r, 'door')) out.push({ room: r.id, text: `${r.name} has no door.` });
      if (ROOMS[r.kind]?.light && !has(r, 'window')) out.push({ room: r.id, text: `${r.name} has no window for daylight and air.` });
    }
  });
  rooms.forEach((a, i) => rooms.slice(i + 1).forEach((b) => overlap(a, b) && out.push({ room: b.id, text: `${a.name} and ${b.name} overlap.` })));
  return out;
}
// Rough wall quantities: shared walls counted once; door and window openings taken out.
export function quantities(rooms, L, W, H, openings = [], walls = {}, defWall = 'Concrete hollow blocks') {
  const inside = rooms.filter((r) => !outdoor(r));
  const enclosed = inside.reduce((t, r) => t + area(r), 0);
  // Half of every room's perimeter counts each shared wall once but each outside wall only half,
  // so add half the perimeter of the enclosed block.
  const bx = inside.length ? Math.max(...inside.map((r) => r.x + r.w)) - Math.min(...inside.map((r) => r.x)) : 0;
  const by = inside.length ? Math.max(...inside.map((r) => r.y + r.d)) - Math.min(...inside.map((r) => r.y)) : 0;
  const wallLen = inside.length ? inside.reduce((t, r) => t + (r.w + r.d), 0) + bx + by : 2 * (L + W);   // no rooms yet: just the outside walls
  const live = openings.filter((o) => inside.some((r) => r.id === o.room));
  const openArea = live.reduce((t, o) => t + o.width * Math.min(oH(o), H), 0);
  const wallArea = Math.max(0, wallLen * H - openArea);
  // Share of the walls that is hollow block: outside walls count in full, walls shared by two rooms count half from each side.
  let all = 0, block = 0;
  inside.forEach((r) => roomSides(r).forEach((s) => {
    const m = (s.a + s.b) / 2, d = 0.1, [qx, qy] = s.axis === 'h' ? [m, s.c + (s.side === 'N' ? -d : d)] : [s.c + (s.side === 'W' ? -d : d), m];
    const wgt = inside.some((b) => b !== r && qx > b.x && qx < b.x + b.w && qy > b.y && qy < b.y + b.d) ? 0.5 : 1, len = (s.b - s.a) * wgt;
    all += len; block += len * BLOCK_SHARE(wallKind(walls, defWall, r.id, s.side), H) * (wallHt(walls, r.id, s.side, H) / H);
  }));
  const share = all ? block / all : BLOCK_SHARE(wallKind({}, defWall), H);
  return { enclosed, porch: rooms.filter(outdoor).reduce((t, r) => t + area(r), 0), wallLen, wallArea, openArea, blockArea: wallArea * share, blocks: Math.ceil(wallArea * share * 12.5), slab: L * W,
    doors: live.filter((o) => o.type === 'door').length, windows: live.filter((o) => o.type === 'window').length };
}

const TOOLS = [['select', 'Select and move', 'V', CursorRegular], ['door', 'Door: click a wall', 'D', DoorRegular], ['window', 'Window: click a wall', 'W', WindowRegular],
  ['measure', 'Measure: click two points', 'M', RulerRegular], ['pan', 'Pan the sheet', 'H', HandRightRegular]];
const SNAPS = [0.05, 0.1, 0.25, 0.5, 1];
const snapLabel = (v) => (v >= 1 ? `${v} m` : `${v * 100} cm`);

// `embedded`: used inside the Add structure quiz. No title bar or save button; changes go to onChange as they happen,
// and `extraLeft` (materials, templates) sits at the top of the left panel.
// Snap and centre settings, shown on the 2D sheet's status bar and on the 3D toolbar.
function SnapControls({ step, setStep, snapOn, setSnapOn, mid, setMid }) {
  const sel = { font: 'inherit', color: 'inherit', background: 'transparent', border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: 4 };
  const lab = { display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap', cursor: 'pointer' };
  return (
    <>
      <label style={lab}><input type="checkbox" checked={snapOn} onChange={(e) => setSnapOn(e.target.checked)} />Snap to grid</label>
      <select value={step} disabled={!snapOn} onChange={(e) => setStep(+e.target.value)} aria-label="Grid size" style={sel}>{SNAPS.map((x) => <option key={x} value={x}>{snapLabel(x)}</option>)}</select>
      <Tooltip content="Doors and windows catch the middle of a wall when placed or dragged near it" relationship="description">
        <label style={lab}><input type="checkbox" checked={mid} onChange={(e) => setMid(e.target.checked)} />Snap to center</label>
      </Tooltip>
    </>
  );
}

export function FloorPlan({ st, onBack, onSave, embedded, onChange, extraLeft }) {
  const [L, setL] = useState(st.dims.length || 9);
  const [W, setW] = useState(st.dims.width || 7);
  const d0 = useMemo(() => resolveDesign(st), []);   // saved design plus the type's defaults: the same start the site plan draws from
  const [H, setH] = useState(d0.H);
  const [roof, setRoof] = useState(d0.roof);
  const [rooms, setRooms] = useState(d0.rooms);
  const [openings, setOpenings] = useState(d0.openings);
  const [walls, setWalls] = useState(d0.walls);
  const defWall = st.mat?.walls;
  const [equip, setEquip] = useState(d0.equipment);   // fans, lights, pipes, feeders, furniture…
  const [equipKey, setEquipKey] = useState(null);
  const [lineA, setLineA] = useState(null);           // first point of a pipe, wire or feeder run being drawn
  const [showEq, setShowEq] = useState(true);
  const [autoDlg, setAutoDlg] = useState(false);
  const products = useMemo(() => storedProducts(), []);
  const [roofP, setRoofP] = useState(d0.roofP);
  const [floorP, setFloorP] = useState(d0.floorP);
  const [sel, setSel] = useState(() => (rooms[0] ? { t: 'room', id: rooms[0].id } : null));
  const [view, setView] = useState('plan');
  const [tool, setTool] = useState('select');
  const [drawKind, setDrawKind] = useState('Bedroom');
  const [step, setStep] = useState(0.25);
  const [dims, setDims] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [meas, setMeas] = useState(null);           // { a: [x, y], b: [x, y] | null }
  const [box, setBox] = useState(null);             // room being drawn
  const fitBox = () => ({ x: -1.8 * K, y: -1.8 * K, w: (L + 3.4) * K, h: (W + 3.8) * K });
  const [vb, setVb] = useState(fitBox);
  const [, bump] = useState(0);
  const svg = useRef(null), drag = useRef(null), hist = useRef({ u: [], r: [] }), keys = useRef(null);
  const state = { L, W, H, roof, rooms, openings, walls, roofP, floorP, equip };
  const [snapOn, setSnapOn] = useState(true);   // snap to the grid
  const [mid, setMid] = useState(true);         // doors and windows catch the middle of a wall
  const sn = (v) => (snapOn ? r2(Math.round(v / step) * step) : r2(v));
  // Where a door or window lands along a wall: the wall's middle when it is close and centring is on, else the grid.
  const alongPos = (raw, len, width) => {
    const c = (len - width) / 2;
    if (mid && Math.abs(raw - c) <= Math.max(0.15, snapOn ? step / 2 : 0)) return r2(Math.max(0.05, c));
    return r2(Math.min(Math.max(0.05, sn(raw)), Math.max(0.05, len - width - 0.05)));
  };
  const snapProps = { step, setStep, snapOn, setSnapOn, mid, setMid };
  const centred = (o) => { const r = rooms.find((x) => x.id === o.room); if (!r) return false; const len = o.side === 'N' || o.side === 'S' ? r.w : r.d; return Math.abs(o.pos - (len - o.width) / 2) < 0.008; };

  // Undo and redo: a snapshot before each change.
  const mark = () => { hist.current.u.push(JSON.stringify(state)); if (hist.current.u.length > 80) hist.current.u.shift(); hist.current.r = []; setDirty(true); bump((n) => n + 1); };
  const restore = (s) => { const x = JSON.parse(s); setL(x.L); setW(x.W); setH(x.H); setRoof(x.roof); setRooms(x.rooms); setOpenings(x.openings); setWalls(x.walls || {}); setEquip(x.equip || []); setRoofP(x.roofP || ROOF0); setFloorP(x.floorP || FLOOR0); setDirty(true); };
  const undo = () => { const h = hist.current; if (!h.u.length) return; h.r.push(JSON.stringify(state)); restore(h.u.pop()); bump((n) => n + 1); };
  const redo = () => { const h = hist.current; if (!h.r.length) return; h.u.push(JSON.stringify(state)); restore(h.r.pop()); bump((n) => n + 1); };

  const room = sel?.t === 'room' ? rooms.find((r) => r.id === sel.id) : null;
  const opening = sel?.t === 'opening' ? openings.find((o) => o.id === sel.id) : null;
  const abs = useMemo(() => openings.map((o) => absOpening(o, rooms)).filter(Boolean), [openings, rooms]);
  const issues = useMemo(() => checks(rooms, L, W, openings), [rooms, L, W, openings]);
  const q = useMemo(() => quantities(rooms, L, W, H, openings, walls, defWall), [rooms, L, W, H, openings, walls, defWall]);
  const wallSel = sel?.t === 'wall' ? (() => { const r = rooms.find((x) => x.id === sel.room); return r ? { r, s: roomSides(r).find((x) => x.side === sel.side) } : null; })() : null;
  const bad = new Set(issues.map((i) => i.room));
  const shell = !rooms.some((r) => !outdoor(r));   // nothing divided yet: show the building's outside walls
  useEffect(() => { if (embedded) onChange?.({ dims: { ...st.dims, length: L, width: W, height: Math.max(st.dims.height || 0, H + 0.3) }, design: { rooms, wallH: H, openings, roof, walls, roofP, floorP, equipment: equip } }); }, [rooms, openings, L, W, H, roof, walls, roofP, floorP, equip]);

  // ----- sheet geometry and pointer work -----
  const toM = (e) => { const p = svg.current.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const m = p.matrixTransform(svg.current.getScreenCTM().inverse()); return [m.x / K, m.y / K]; };
  const sideOf = (o) => { const r = rooms.find((x) => x.id === o.room); return r ? (o.side === 'N' || o.side === 'S' ? r.w : r.d) : 0; };
  const nearestWall = (mx, my, list = rooms) => {
    let best = null;
    list.filter((r) => !outdoor(r)).forEach((r) => roomSides(r).forEach((s) => {
      const along = s.axis === 'h' ? mx : my, across = s.axis === 'h' ? my : mx;
      if (along < s.a || along > s.b) return;
      const d = Math.abs(across - s.c);
      if (d < 0.45 && (!best || d < best.d)) best = { r, s, d, along };
    }));
    return best;
  };
  // Put a door or window on the wall nearest a point (used by the 2D sheet and by clicks on the 3D model).
  const placeAt = (type, mx, my) => {
    let list = rooms;
    if (!list.some((r) => !outdoor(r))) list = [...rooms, { id: 'r' + Date.now().toString(36), kind: 'Storage', name: 'Main room', x: 0, y: 0, w: L, d: W }];   // undivided building: one room first
    const hit = nearestWall(mx, my, list); if (!hit) return;
    const width = type === 'door' ? 0.8 : 1.2, len = hit.s.b - hit.s.a; if (len < width + 0.1) return;
    const o = { id: `${type[0]}-${Math.random().toString(36).slice(2, 7)}`, type, room: hit.r.id, side: hit.s.side, width, pos: alongPos(hit.along - hit.s.a - width / 2, len, width) };
    mark(); if (list !== rooms) setRooms(list); setOpenings([...openings, o]); setSel({ t: 'opening', id: o.id });
  };
  // Put a piece of equipment at a point. Wall-mounted items jump to the nearest wall; runs take two clicks.
  const placeEquip = (mx, my) => {
    const def = defOf(equipKey, products); if (!def) return;
    const cl = (v, max) => Math.min(Math.max(0, v), max);
    let x = cl(sn(mx), L), y = cl(sn(my), W), rot = 0;
    if (isLine(def)) {
      if (!lineA) { setLineA([x, y]); return; }
      if (Math.hypot(x - lineA[0], y - lineA[1]) < 0.1) return;
      const it = { id: newId(), key: def.key, pts: [lineA, [x, y]] };
      mark(); setEquip([...equip, it]); setSel({ t: 'equip', id: it.id }); setLineA(null); return;
    }
    if (def.mount === 'wall') {
      const shellRooms = rooms.some((r) => !outdoor(r)) ? rooms : [{ id: '__shell', kind: 'Storage', x: 0, y: 0, w: L, d: W }];
      const hit = nearestWall(mx, my, shellRooms);
      if (hit) { if (hit.s.axis === 'h') { y = hit.s.c; x = cl(sn(mx), L); } else { x = hit.s.c; y = cl(sn(my), W); rot = 90; } }
    }
    const it = { id: newId(), key: def.key, x: r2(x), y: r2(y), rot };
    mark(); setEquip([...equip, it]); setSel({ t: 'equip', id: it.id });
  };
  const eqSel = sel?.t === 'equip' ? equip.find((e) => e.id === sel.id) : null;
  const patchEq = (x) => { mark(); setEquip(equip.map((e) => (e.id === sel.id ? { ...e, ...x } : e))); };
  const eqAt = (mx, my) => [...equip].reverse().find((it) => {
    const def = defOf(it.key, products); if (!def) return false;
    if (isLine(def)) return (it.pts || []).slice(1).some((p, i) => { const a = it.pts[i], t = Math.max(0, Math.min(1, ((mx - a[0]) * (p[0] - a[0]) + (my - a[1]) * (p[1] - a[1])) / ((p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2 || 1))); return Math.hypot(mx - (a[0] + t * (p[0] - a[0])), my - (a[1] + t * (p[1] - a[1]))) < 0.2; });
    const z = sized(it, def, H), w = Math.max(0.3, z.turn ? z.d : z.w), d = Math.max(0.3, z.turn ? z.w : z.d);
    return Math.abs(mx - it.x) <= w / 2 && Math.abs(my - it.y) <= d / 2;
  });
  // Select whatever is at a point: equipment first, then a door or window, then the room.
  const pickAt = (mx, my) => {
    const e0 = showEq && eqAt(mx, my); if (e0) { setSel({ t: 'equip', id: e0.id }); return; }
    const o = abs.find((x) => { const along = x.axis === 'h' ? mx : my, across = x.axis === 'h' ? my : mx; return along >= x.a - 0.05 && along <= x.b + 0.05 && Math.abs(across - x.c) < 0.3; });
    if (o) { setSel({ t: 'opening', id: o.id }); return; }
    let list = rooms;
    if (!list.some((r) => !outdoor(r)) && mx > -0.3 && my > -0.3 && mx < L + 0.3 && my < W + 0.3) list = [...rooms, { id: 'r' + Date.now().toString(36), kind: 'Storage', name: 'Main room', x: 0, y: 0, w: L, d: W }];
    const w = nearestWall(mx, my, list);
    if (w && w.d < 0.2) { if (list !== rooms) { mark(); setRooms(list); } setSel({ t: 'wall', room: w.r.id, side: w.s.side }); return; }
    const r = [...rooms].reverse().find((x) => mx >= x.x && mx <= x.x + x.w && my >= x.y && my <= x.y + x.d);
    setSel(r ? { t: 'room', id: r.id } : null);
  };
  // A wall shared by two rooms is one wall: change both sides together.
  const setWall = (kind) => patchWall({ m: kind || undefined });
  const patchWall = (x) => {
    if (!wallSel) return; mark();
    const next = { ...walls }, keys = [wallKey(wallSel.r.id, wallSel.s.side)];
    rooms.filter((b) => b.id !== wallSel.r.id && !outdoor(b)).forEach((b) => roomSides(b).forEach((t) => {
      if (t.axis === wallSel.s.axis && Math.abs(t.c - wallSel.s.c) < 0.02 && Math.min(t.b, wallSel.s.b) - Math.max(t.a, wallSel.s.a) > 0.1) keys.push(wallKey(b.id, t.side));
    }));
    keys.forEach((k) => { const v = { ...(typeof next[k] === 'string' ? { m: next[k] } : next[k]), ...x }; Object.keys(v).forEach((f) => v[f] == null && delete v[f]); if (Object.keys(v).length) next[k] = v; else delete next[k]; });
    setWalls(next);
  };
  const down = (e) => {
    const [mx, my] = toM(e);
    if (tool === 'pan' || e.button === 1) { svg.current.setPointerCapture?.(e.pointerId); drag.current = { mode: 'pan', cx: e.clientX, cy: e.clientY, vb, k: 1 / svg.current.getScreenCTM().a }; return; }
    if (e.button !== 0) return;
    if (tool === 'measure') { setMeas(meas && !meas.b ? { a: meas.a, b: [sn(mx), sn(my)] } : { a: [sn(mx), sn(my)], b: null }); return; }
    if (tool === 'door' || tool === 'window') { placeAt(tool, mx, my); return; }
    if (tool === 'equip') { placeEquip(mx, my); return; }
    if (tool === 'room') { svg.current.setPointerCapture?.(e.pointerId); drag.current = { mode: 'draw', x0: sn(mx), y0: sn(my) }; setBox({ x: sn(mx), y: sn(my), w: 0, d: 0 }); return; }
    pickAt(mx, my);   // a wall of an undivided building, or nothing
  };
  const grab = (e, target, mode) => {
    if (tool !== 'select' || e.button !== 0) return;
    e.stopPropagation(); svg.current.setPointerCapture?.(e.pointerId);
    const [mx, my] = toM(e);
    setSel(mode === 'open' ? { t: 'opening', id: target.id } : mode === 'equip' ? { t: 'equip', id: target.id } : { t: 'room', id: target.id });
    drag.current = { mode, id: target.id, mx, my, o: { ...target } };
  };
  const move = (e) => {
    const [mx, my] = toM(e); setCursor([mx, my]);
    const d = drag.current; if (!d) return;
    if (d.mode === 'pan') { setVb({ ...d.vb, x: d.vb.x - (e.clientX - d.cx) * d.k, y: d.vb.y - (e.clientY - d.cy) * d.k }); return; }
    if (d.mode === 'draw') { const x1 = sn(mx), y1 = sn(my); setBox({ x: Math.min(d.x0, x1), y: Math.min(d.y0, y1), w: Math.abs(x1 - d.x0), d: Math.abs(y1 - d.y0) }); return; }
    if (!d.marked) { mark(); d.marked = true; }
    const dx = mx - d.mx, dy = my - d.my;
    if (d.mode === 'open') {
      const r = rooms.find((x) => x.id === d.o.room); if (!r) return;
      const h = d.o.side === 'N' || d.o.side === 'S', len = h ? r.w : r.d, along = (h ? mx - r.x : my - r.y) - d.o.width / 2;
      setOpenings((os) => os.map((o) => (o.id === d.id ? { ...o, pos: alongPos(along, len, o.width) } : o)));
      return;
    }
    if (d.mode === 'equip') {
      setEquip((es) => es.map((it) => (it.id !== d.id ? it : it.pts ? { ...it, pts: d.o.pts.map(([x, y]) => [r2(x + sn(dx)), r2(y + sn(dy))]) }
        : { ...it, x: r2(Math.min(Math.max(0, sn(d.o.x + dx)), L)), y: r2(Math.min(Math.max(0, sn(d.o.y + dy)), W)) })));
      return;
    }
    setRooms((rs) => rs.map((r) => r.id !== d.id ? r : d.mode === 'move'
      ? { ...r, x: sn(Math.min(Math.max(0, d.o.x + dx), L - r.w)), y: sn(Math.min(Math.max(0, d.o.y + dy), W - r.d)) }
      : { ...r, w: Math.max(0.5, sn(Math.min(d.o.w + dx, L - r.x))), d: Math.max(0.5, sn(Math.min(d.o.d + dy, W - r.y))) }));
  };
  const up = () => {
    const d = drag.current; drag.current = null;
    if (d?.mode === 'draw') {
      if (box && box.w >= 0.5 && box.d >= 0.5) {
        const n = rooms.filter((r) => r.kind === drawKind).length + 1;
        const r = { id: 'r' + Date.now().toString(36), kind: drawKind, name: drawKind === 'Bedroom' ? `Bedroom ${n}` : n > 1 ? `${drawKind} ${n}` : drawKind, ...box };
        mark(); setRooms([...rooms, r]); setSel({ t: 'room', id: r.id });
      }
      setBox(null); setTool('select');
    }
  };
  // Wheel zooms about the pointer.
  useEffect(() => {
    const el = svg.current; if (!el) return undefined;
    const wheel = (e) => {
      e.preventDefault();
      const p = el.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const c = p.matrixTransform(el.getScreenCTM().inverse());
      setVb((v) => { const f = Math.exp(e.deltaY * 0.0015), w = Math.min(Math.max(v.w * f, 3 * K), 200 * K), k = w / v.w; return { x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k, w, h: v.h * k }; });
    };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, [view]);

  // ----- edits from the panels -----
  const addRoom = (kind) => {
    const n = rooms.filter((r) => r.kind === kind).length + 1, w = Math.min(3, L), d = Math.min(ROOMS[kind].outdoor ? 2 : 3, W);
    const r = { id: 'r' + Date.now().toString(36), kind, name: kind === 'Bedroom' ? `Bedroom ${n}` : n > 1 ? `${kind} ${n}` : kind, x: 0, y: 0, w, d };
    mark(); setRooms([...rooms, r]); setSel({ t: 'room', id: r.id });
  };
  const setR = (k, v) => { mark(); setRooms(rooms.map((r) => (r.id === sel.id ? { ...r, [k]: v } : r))); };
  const setO = (k, v) => { mark(); setOpenings(openings.map((o) => (o.id === sel.id ? { ...o, [k]: v, ...(k === 'width' ? { pos: r2(Math.max(0.05, Math.min(o.pos, sideOf(o) - v - 0.05))) } : {}) } : o))); };
  const remove = () => {
    if (!sel) return;
    if (sel.t === 'wall') { setWall('None'); return; }
    mark();
    if (sel.t === 'equip') { setEquip(equip.filter((e) => e.id !== sel.id)); setSel(null); return; }
    if (sel.t === 'room') { setRooms(rooms.filter((r) => r.id !== sel.id)); setOpenings(openings.filter((o) => o.room !== sel.id)); } else setOpenings(openings.filter((o) => o.id !== sel.id));
    setSel(null);
  };
  const nudge = (dx, dy) => { if (!room) return; mark(); setRooms(rooms.map((r) => (r.id === room.id ? { ...r, x: r2(Math.min(Math.max(0, r.x + dx * step), L - r.w)), y: r2(Math.min(Math.max(0, r.y + dy * step), W - r.d)) } : r))); };
  const num = (d, fallback) => { const v = +(d.value ?? d.displayValue); return Number.isFinite(v) ? v : fallback; };
  const save = () => {
    onSave({ dims: { ...st.dims, length: L, width: W }, design: { rooms, wallH: H, openings, roof, walls, roofP, floorP, equipment: equip } }, `Design saved: ${rooms.length} rooms, ${q.doors} doors, ${q.windows} windows, ${equip.length} equipment items`);
    setDirty(false);
  };
  keys.current = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName) || e.target?.isContentEditable) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = { v: 'select', d: 'door', w: 'window', m: 'measure', h: 'pan' }[k];
    if (t) { setTool(t); if (t !== 'measure') setMeas(null); return; }
    if (k === 'f') setVb(fitBox());
    if (k === 'escape') { setLineA(null); if (tool === 'equip') setTool('select'); }
    if (k === 'r' && eqSel && !eqSel.pts) patchEq({ rot: ((eqSel.rot || 0) + 90) % 360 });
    if ((k === 'delete' || k === 'backspace') && sel) { e.preventDefault(); remove(); }
    const a = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (a && room) { e.preventDefault(); nudge(...a); }
  };
  useEffect(() => { const h = (e) => keys.current?.(e); addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, []);

  // ----- drawing pieces -----
  const px = (m) => m * K;
  const xs = [...new Set([0, L, ...rooms.flatMap((r) => [r.x, r.x + r.w])].filter((v) => v >= 0 && v <= L).map(r2))].sort((a, b) => a - b);
  const ys = [...new Set([0, W, ...rooms.flatMap((r) => [r.y, r.y + r.d])].filter((v) => v >= 0 && v <= W).map(r2))].sort((a, b) => a - b);
  const tick = (x, y, key) => <line key={key} x1={x - 4} y1={y + 4} x2={x + 4} y2={y - 4} />;
  const dimH = (a, b, y, key, strong) => (
    <g key={key} stroke={DIM} strokeWidth="1" fill="none">
      <line x1={px(a)} x2={px(b)} y1={px(y)} y2={px(y)} />{tick(px(a), px(y), 'a')}{tick(px(b), px(y), 'b')}
      {(b - a >= 0.7 || strong) && <text x={px((a + b) / 2)} y={px(y) - 4} textAnchor="middle" fontSize={strong ? 12 : 10} fontWeight={strong ? 600 : 400} fill={DIM} stroke="none">{fmt(b - a)}</text>}
    </g>
  );
  const dimV = (a, b, x, key, strong) => (
    <g key={key} stroke={DIM} strokeWidth="1" fill="none">
      <line y1={px(a)} y2={px(b)} x1={px(x)} x2={px(x)} />{tick(px(x), px(a), 'a')}{tick(px(x), px(b), 'b')}
      {(b - a >= 0.7 || strong) && <text x={px(x) - 4} y={px((a + b) / 2)} textAnchor="middle" fontSize={strong ? 12 : 10} fontWeight={strong ? 600 : 400} fill={DIM} stroke="none" transform={`rotate(-90 ${px(x) - 4} ${px((a + b) / 2)})`}>{fmt(b - a)}</text>}
    </g>
  );
  const drawOpening = (o) => {
    const on = sel?.t === 'opening' && sel.id === o.id, h = o.axis === 'h', t = T * K + 2, c = px(o.c), a = px(o.a), b = px(o.b), w = b - a, col = on ? MANGO : INK;
    const gap = h ? <rect x={a} y={c - t / 2} width={w} height={t} fill="#fbfcfa" /> : <rect x={c - t / 2} y={a} width={t} height={w} fill="#fbfcfa" />;
    const cl = on && centred(o), m = (a + b) / 2, e = 0.5 * K;
    const centre = cl ? <line x1={h ? m : c - e} y1={h ? c - e : m} x2={h ? m : c + e} y2={h ? c + e : m} stroke={MANGO} strokeWidth="1.5" strokeDasharray="7 3 2 3" /> : null;
    let mark2;
    if (o.type === 'window') {
      mark2 = h ? <><rect x={a} y={c - t / 2 + 1} width={w} height={t - 2} fill="#eaf3fb" stroke={col} strokeWidth="1" /><line x1={a} x2={b} y1={c} y2={c} stroke={col} strokeWidth="1" /></>
        : <><rect x={c - t / 2 + 1} y={a} width={t - 2} height={w} fill="#eaf3fb" stroke={col} strokeWidth="1" /><line y1={a} y2={b} x1={c} x2={c} stroke={col} strokeWidth="1" /></>;
    } else {
      const style = o.style || 'Single swing';
      const leaf = (hinge, end, key) => {
        const len = Math.abs(end - hinge), [hx, hy] = h ? [hinge, c] : [c, hinge], [ex, ey] = h ? [end, c] : [c, end], lx = hx + o.inward[0] * len, ly = hy + o.inward[1] * len;
        const sweep = (lx - hx) * (ey - hy) - (ly - hy) * (ex - hx) > 0 ? 1 : 0;
        return <g key={key}><line x1={hx} y1={hy} x2={lx} y2={ly} stroke={col} strokeWidth="2" /><path d={`M ${lx} ${ly} A ${len} ${len} 0 0 ${sweep} ${ex} ${ey}`} fill="none" stroke={col} strokeWidth="1" strokeDasharray="4 3" /></g>;
      };
      const at = (along, off) => (h ? [along, c + o.inward[1] * off] : [c + o.inward[0] * off, along]);
      const seg = (p1, p2, extra) => <line x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke={col} {...extra} />;
      if (style === 'Double swing') mark2 = <>{leaf(a, (a + b) / 2, 'l')}{leaf(b, (a + b) / 2, 'r')}</>;
      else if (style === 'Sliding') { const d = t / 2 + 4, to = o.flip ? a - w * 0.9 : b + w * 0.9; mark2 = <>{seg(at(a, d), at(b, d), { strokeWidth: 3 })}{seg(at(Math.min(a, to), d + 3), at(Math.max(b, to), d + 3), { strokeWidth: 1, strokeDasharray: '3 3' })}</>; }
      else if (style === 'Roll-up') mark2 = <>{seg(at(a, -2), at(b, -2), { strokeWidth: 1, strokeDasharray: '5 3' })}{seg(at(a, 2), at(b, 2), { strokeWidth: 1, strokeDasharray: '5 3' })}</>;
      else if (style === 'Open doorway') mark2 = null;
      else mark2 = leaf(o.flip ? b : a, o.flip ? a : b, 's');
    }
    return (
      <g key={o.id} style={{ cursor: tool === 'select' ? (h ? 'ew-resize' : 'ns-resize') : undefined }} onPointerDown={(e) => grab(e, openings.find((x) => x.id === o.id), 'open')}>
        {gap}{mark2}{centre}
        <rect x={h ? a : c - 10} y={h ? c - 10 : a} width={h ? w : 20} height={h ? 20 : w} fill="transparent" />
        {on && <text x={h ? (a + b) / 2 : c - o.inward[0] * 16} y={h ? c - o.inward[1] * 16 + 3 : (a + b) / 2} textAnchor="middle" fontSize="9" fontWeight="700" fill={INK} stroke="#fff" strokeWidth="3" paintOrder="stroke" pointerEvents="none">{fmt(o.width)} × {fmt(oH(o))}</text>}
      </g>
    );
  };
  const drawEquip = (it) => {
    const def = defOf(it.key, products); if (!def) return null;
    const on = sel?.t === 'equip' && sel.id === it.id, col = colorOf(def), hand = { cursor: tool === 'select' ? 'move' : undefined };
    const tip = <title>{it.name || def.label}</title>;
    if (isLine(def)) {
      const pts = (it.pts || []).map(([x, y]) => `${px(x)},${px(y)}`).join(' '), thick = Math.max(2.5, (it.w ?? def.w) * K);
      return (
        <g key={it.id} style={hand} onPointerDown={(e) => grab(e, it, 'equip')}>{tip}
          <polyline points={pts} fill="none" stroke={on ? MANGO : col} strokeWidth={thick} strokeOpacity={thick > 6 ? 0.45 : 0.9} strokeDasharray={def.sys === 'Electrical' ? '7 4' : undefined} strokeLinecap="round" />
          <polyline points={pts} fill="none" stroke="transparent" strokeWidth={Math.max(14, thick)} />
          {on && it.pts.map(([x, y], i) => <circle key={i} cx={px(x)} cy={px(y)} r="4" fill="#fff" stroke={MANGO} strokeWidth="2" />)}
        </g>
      );
    }
    const z = sized(it, def, H), w = Math.max(z.w * K, 9), d = Math.max(z.d * K, 9), round = ['cyl', 'bulb', 'ring', 'pole'].includes(def.shape);
    return (
      <g key={it.id} transform={`translate(${px(it.x)} ${px(it.y)}) rotate(${it.rot || 0})`} style={hand} onPointerDown={(e) => grab(e, it, 'equip')}>{tip}
        {round ? <ellipse rx={w / 2} ry={d / 2} fill={def.shape === 'ring' ? 'none' : col + '33'} stroke={on ? MANGO : col} strokeWidth={on ? 2.5 : 1.5} />
          : <rect x={-w / 2} y={-d / 2} width={w} height={d} rx="1.5" fill={col + '33'} stroke={on ? MANGO : col} strokeWidth={on ? 2.5 : 1.5} />}
        {def.shape === 'fan' && <path d={`M ${-w / 2} ${-d / 2} L ${w / 2} ${d / 2} M ${-w / 2} ${d / 2} L ${w / 2} ${-d / 2}`} stroke={col} strokeWidth="1" />}
        {def.shape === 'bed' && Array.from({ length: Math.max(3, Math.round(z.w / 0.3)) - 1 }, (_, i) => { const x = -w / 2 + ((i + 1) * w) / Math.max(3, Math.round(z.w / 0.3)); return <line key={i} x1={x} y1={-d / 2} x2={x} y2={d / 2} stroke={col} strokeWidth="0.8" />; })}
        {def.shape === 'bulb' && <path d={`M ${-w / 2} 0 H ${w / 2} M 0 ${-d / 2} V ${d / 2}`} stroke={col} strokeWidth="1" />}
        <rect x={-Math.max(w, 16) / 2} y={-Math.max(d, 16) / 2} width={Math.max(w, 16)} height={Math.max(d, 16)} fill="transparent" />
      </g>
    );
  };
  const equipMenu = (
        <Menu>
          <MenuTrigger disableButtonEnhancement><ToggleButton size="small" appearance="subtle" checked={tool === 'equip'} icon={<AddRegular />} title="Add equipment: fans, lights, sockets, pipes, feeders, furniture">Equipment</ToggleButton></MenuTrigger>
          <MenuPopover><MenuList>
            {[...(products.length ? [['My products', products.map((x) => defOf(x.id, products))]] : []), ...Object.keys(SYSTEMS).map((sys) => [sys, CATALOG.filter((c) => c.sys === sys)])].map(([sys, items]) => (
              <Menu key={sys}><MenuTrigger disableButtonEnhancement><MenuItem>{sys}</MenuItem></MenuTrigger>
                <MenuPopover><MenuList style={{ maxHeight: 420, overflowY: 'auto' }}>{items.map((c) => <MenuItem key={c.key} secondaryContent={isLine(c) ? 'run' : c.mount} onClick={() => { setEquipKey(c.key); setLineA(null); setTool('equip'); setShowEq(true); }}>{c.label}</MenuItem>)}</MenuList></MenuPopover></Menu>))}
          </MenuList></MenuPopover>
        </Menu>
  );
  const cur = { select: 'default', room: 'crosshair', door: 'copy', window: 'copy', equip: 'copy', measure: 'crosshair', pan: 'grab' }[tool];
  const zoom = Math.round(((L + 3.4) * K / vb.w) * 100);
  const mEnd = meas && (meas.b || (cursor && [sn(cursor[0]), sn(cursor[1])]));

  const sheet = (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'auto minmax(0, 1fr) auto', minWidth: 0, minHeight: 0, overflow: 'hidden', background: tokens.colorNeutralBackground1 }}>
      <div role="toolbar" aria-label="Drawing tools" style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '4px 8px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, flexWrap: 'wrap' }}>
        {TOOLS.slice(0, 1).map(([k, l, key, I]) => <Tooltip key={k} content={`${l} (${key})`} relationship="label"><ToggleButton size="small" appearance="subtle" checked={tool === k} icon={<I />} onClick={() => setTool(k)} /></Tooltip>)}
        <Menu>
          <MenuTrigger disableButtonEnhancement><ToggleButton size="small" appearance="subtle" checked={tool === 'room'} icon={<SquareRegular />} title="Draw a room: pick a type, then drag on the sheet">Room</ToggleButton></MenuTrigger>
          <MenuPopover><MenuList>{Object.keys(ROOMS).map((k) => <MenuItem key={k} onClick={() => { setDrawKind(k); setTool('room'); }}>{k}</MenuItem>)}</MenuList></MenuPopover>
        </Menu>
        {TOOLS.slice(1).map(([k, l, key, I]) => <Tooltip key={k} content={`${l} (${key})`} relationship="label"><ToggleButton size="small" appearance="subtle" checked={tool === k} icon={<I />} onClick={() => { setTool(k); if (k !== 'measure') setMeas(null); }}>{k === 'door' ? 'Door' : k === 'window' ? 'Window' : k === 'measure' ? 'Measure' : undefined}</ToggleButton></Tooltip>)}
        {equipMenu}
        {st.type === 'broilerHouse' && <Tooltip content="Lay out feeder and drinker lines, lights, fans and services for this flock" relationship="description">
          <Button size="small" appearance="subtle" icon={<WandRegular />} onClick={() => setAutoDlg(true)}>Lay out equipment</Button></Tooltip>}
        <span style={{ width: 1, alignSelf: 'stretch', margin: '4px 6px', background: tokens.colorNeutralStroke2 }} />
        <Tooltip content="Undo (Ctrl+Z)" relationship="label"><Button size="small" appearance="subtle" icon={<ArrowUndoRegular />} disabled={!hist.current.u.length} onClick={undo} /></Tooltip>
        <Tooltip content="Redo (Ctrl+Shift+Z)" relationship="label"><Button size="small" appearance="subtle" icon={<ArrowRedoRegular />} disabled={!hist.current.r.length} onClick={redo} /></Tooltip>
        <Tooltip content="Place doors and windows for every room automatically. Replaces the ones on the plan." relationship="description">
          <Button size="small" appearance="subtle" icon={<WandRegular />} disabled={!rooms.length} onClick={() => { mark(); setOpenings(autoOpenings(rooms)); setSel(null); }}>Auto doors and windows</Button></Tooltip>
        <span style={{ marginLeft: 'auto' }} />
        <Switch checked={showEq} onChange={(_, d) => setShowEq(d.checked)} label="Equipment" style={{ fontSize: 12 }} />
        <Switch checked={dims} onChange={(_, d) => setDims(d.checked)} label="Dimensions" style={{ fontSize: 12 }} />
      </div>
      <div style={{ position: 'relative', minHeight: embedded ? 300 : 380 }}>
        <svg ref={svg} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', background: '#fbfcfa', touchAction: 'none', userSelect: 'none', cursor: cur }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => setCursor(null)} role="img" aria-label={`Floor plan of ${st.name}`}>
          <defs>
            <pattern id="fp-minor" width={K / 4} height={K / 4} patternUnits="userSpaceOnUse"><path d={`M ${K / 4} 0 L 0 0 0 ${K / 4}`} fill="none" stroke="#edf0ea" strokeWidth="0.6" /></pattern>
            <pattern id="fp-major" width={K} height={K} patternUnits="userSpaceOnUse"><rect width={K} height={K} fill="url(#fp-minor)" /><path d={`M ${K} 0 L 0 0 0 ${K}`} fill="none" stroke="#d9dfd5" strokeWidth="1" /></pattern>
          </defs>
          <rect x={-60 * K} y={-60 * K} width={(L + 120) * K} height={(W + 120) * K} fill="url(#fp-major)" />
          {shell ? <>
            <rect x={0} y={0} width={px(L)} height={px(W)} fill="rgba(46,107,63,.05)" stroke={INK} strokeWidth={T * K} />
            <text x={px(L / 2)} y={px(W / 2)} textAnchor="middle" fontSize="12" fill="#5b665f" pointerEvents="none">One open space, {fmt(L)} × {fmt(W)} m. Add rooms to divide it.</text>
          </> : <rect x={0} y={0} width={px(L)} height={px(W)} fill="rgba(46,107,63,.04)" stroke="#7d8a82" strokeWidth="1" strokeDasharray="10 4 2 4" />}
          {rooms.map((r) => {
            const on = sel?.t === 'room' && sel.id === r.id, out = outdoor(r);
            return (
              <g key={r.id}>
                <rect x={px(r.x)} y={px(r.y)} width={px(r.w)} height={px(r.d)} fill={ROOMS[r.kind].color} fillOpacity=".75" stroke={bad.has(r.id) ? '#c2410c' : INK} strokeWidth={out ? 1.5 : bad.has(r.id) ? 2 : 0} strokeDasharray={out ? '6 4' : undefined}
                  style={{ cursor: tool === 'select' ? 'move' : undefined }} onPointerDown={(e) => grab(e, r, 'move')} />
                {!out && roomSides(r).map((sd) => {
                  const k2 = WALL_2D[wallKind(walls, defWall, r.id, sd.side)], h = sd.axis === 'h';
                  const P = h ? { x1: px(sd.a), x2: px(sd.b), y1: px(sd.c), y2: px(sd.c) } : { y1: px(sd.a), y2: px(sd.b), x1: px(sd.c), x2: px(sd.c) };
                  const picked = sel?.t === 'wall' && sel.room === r.id && sel.side === sd.side;
                  return (
                    <g key={sd.side}>
                      <line {...P} stroke={k2.stroke} strokeWidth={k2.cap ? wallTh(walls, r.id, sd.side) * K : k2.width} strokeDasharray={k2.dash} strokeLinecap={k2.cap} pointerEvents="none" />
                      {picked && <line {...P} stroke={MANGO} strokeWidth="3" pointerEvents="none" />}
                      <line {...P} stroke="transparent" strokeWidth="14" style={{ cursor: tool === 'select' ? 'pointer' : undefined }}
                        onPointerDown={(e) => { if (tool !== 'select' || e.button !== 0) return; e.stopPropagation(); setSel({ t: 'wall', room: r.id, side: sd.side }); }} />
                    </g>
                  );
                })}
                {on && <rect x={px(r.x) + 6} y={px(r.y) + 6} width={px(r.w) - 12} height={px(r.d) - 12} fill="none" stroke={MANGO} strokeWidth="2" pointerEvents="none" />}
                <text x={px(r.x + r.w / 2)} y={px(r.y + r.d / 2) - 3} textAnchor="middle" fontSize={Math.max(8, Math.min(13, px(r.w) / 8))} fontWeight="600" fill={INK} pointerEvents="none">{r.name}</text>
                <text x={px(r.x + r.w / 2)} y={px(r.y + r.d / 2) + 12} textAnchor="middle" fontSize={Math.max(7, Math.min(11, px(r.w) / 10))} fill="#5b665f" pointerEvents="none">{fmt(r.w)} × {fmt(r.d)} · {area(r).toFixed(1)} m²</text>
                {on && tool === 'select' && <rect x={px(r.x + r.w) - 7} y={px(r.y + r.d) - 7} width="14" height="14" rx="2" fill={MANGO} stroke="#fff" strokeWidth="2" style={{ cursor: 'nwse-resize' }} onPointerDown={(e) => grab(e, r, 'size')} />}
              </g>
            );
          })}
          {abs.map(drawOpening)}
          {showEq && equip.map(drawEquip)}
          {lineA && <circle cx={px(lineA[0])} cy={px(lineA[1])} r="5" fill={MANGO} pointerEvents="none" />}
          {lineA && cursor && <line x1={px(lineA[0])} y1={px(lineA[1])} x2={px(sn(cursor[0]))} y2={px(sn(cursor[1]))} stroke={MANGO} strokeWidth="2" strokeDasharray="5 4" pointerEvents="none" />}
          {box && <rect x={px(box.x)} y={px(box.y)} width={px(box.w)} height={px(box.d)} fill="rgba(232,163,23,.15)" stroke={MANGO} strokeWidth="2" strokeDasharray="6 4" pointerEvents="none" />}
          {box && box.w > 0 && <text x={px(box.x + box.w / 2)} y={px(box.y) - 6} textAnchor="middle" fontSize="11" fill={INK}>{fmt(box.w)} × {fmt(box.d)} m</text>}
          {dims && <g pointerEvents="none">
            {xs.map((x) => <line key={'ex' + x} x1={px(x)} x2={px(x)} y1={-0.2 * K} y2={-1.25 * K} stroke={DIM} strokeWidth=".5" />)}
            {ys.map((y) => <line key={'ey' + y} y1={px(y)} y2={px(y)} x1={-0.2 * K} x2={-1.25 * K} stroke={DIM} strokeWidth=".5" />)}
            {xs.slice(1).map((x, i) => dimH(xs[i], x, -0.6, 'cx' + i))}
            {ys.slice(1).map((y, i) => dimV(ys[i], y, -0.6, 'cy' + i))}
            {dimH(0, L, -1.15, 'ox', true)}{dimV(0, W, -1.15, 'oy', true)}
          </g>}
          {dims && <g style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()}>
            <rect x={px(L / 2) - 34} y={px(-1.15) - 18} width="68" height="20" fill="transparent" onClick={() => { const el = document.getElementById('fp-len'); el?.focus(); el?.select?.(); }}><title>Click to change the length</title></rect>
            <rect x={px(-1.15) - 18} y={px(W / 2) - 34} width="20" height="68" fill="transparent" onClick={() => { const el = document.getElementById('fp-wid'); el?.focus(); el?.select?.(); }}><title>Click to change the width</title></rect>
          </g>}
          <g pointerEvents="none">
            {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={px(i)} y={px(W + 0.75)} width={K} height="5" fill={i % 2 ? '#fff' : INK} stroke={INK} strokeWidth=".75" />)}
            {[0, 1, 5].map((i) => <text key={i} x={px(i)} y={px(W + 0.75) + 17} textAnchor="middle" fontSize="9" fill="#5b665f">{i}{i === 5 ? ' m' : ''}</text>)}
            <text x={px(L / 2)} y={px(W) + 16} textAnchor="middle" fontSize="10" fill="#5b665f">Front</text>
            <text x={px(L)} y={px(W + 0.75) + 6} textAnchor="end" fontSize="11" fontWeight="600" fill={INK}>{st.name || st.typeLabel}</text>
            <text x={px(L)} y={px(W + 0.75) + 19} textAnchor="end" fontSize="9" fill="#5b665f">Floor plan · metres · {new Date().toISOString().slice(0, 10)}</text>
          </g>
          {meas && mEnd && <g pointerEvents="none" stroke={MANGO} strokeWidth="2">
            <line x1={px(meas.a[0])} y1={px(meas.a[1])} x2={px(mEnd[0])} y2={px(mEnd[1])} />
            <circle cx={px(meas.a[0])} cy={px(meas.a[1])} r="3" fill="#fff" /><circle cx={px(mEnd[0])} cy={px(mEnd[1])} r="3" fill="#fff" />
            <text x={px((meas.a[0] + mEnd[0]) / 2)} y={px((meas.a[1] + mEnd[1]) / 2) - 8} textAnchor="middle" fontSize="12" fontWeight="700" fill={INK} stroke="#fff" strokeWidth="3" paintOrder="stroke">{fmt(Math.hypot(mEnd[0] - meas.a[0], mEnd[1] - meas.a[1]))} m</text>
          </g>}
        </svg>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '3px 10px', borderTop: `1px solid ${tokens.colorNeutralStroke2}`, fontSize: 12, color: tokens.colorNeutralForeground3, fontVariantNumeric: 'tabular-nums' }}>
        <span style={{ minWidth: 150, whiteSpace: 'nowrap' }}>{cursor ? `X ${fmt(cursor[0])}   Y ${fmt(cursor[1])} m` : 'X —   Y —'}</span>
        <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{{ select: 'Click a wall to set its material. Drag rooms, doors and windows. Delete removes.', room: `Drag on the sheet to draw a ${drawKind.toLowerCase()}.`, door: 'Click a wall to place a door.', window: 'Click a wall to place a window.', equip: (() => { const df = defOf(equipKey, products); return !df ? '' : isLine(df) ? (lineA ? `Click where the ${df.label.toLowerCase()} ends. Esc cancels.` : `Click where the ${df.label.toLowerCase()} starts.`) : `Click to place: ${df.label}. Keep clicking to add more. Esc to stop.`; })(), measure: 'Click two points to measure.', pan: 'Drag to move the sheet. Scroll to zoom.' }[tool]}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}><SnapControls {...snapProps} /></span>
        <span>{zoom}%</span>
        <Tooltip content="Fit the drawing (F)" relationship="label"><Button size="small" appearance="subtle" icon={<ZoomFitRegular />} onClick={() => setVb(fitBox())} /></Tooltip>
      </div>
    </div>
  );

  const tabs = <TabList selectedValue={view} onTabSelect={(_, d) => setView(d.value)}><Tab value="plan">2D plan</Tab><Tab value="split">Split</Tab><Tab value="3d">3D model</Tab></TabList>;
  return (
    <div style={{ display: 'grid', gridTemplateRows: 'auto minmax(0, 1fr)', height: '100%', flex: 1, minHeight: 0 }}>
      {embedded ? <div style={{ display: 'flex', alignItems: 'center', padding: '0 16px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1 }}>
        {tabs}
        <Text size={200} style={{ marginLeft: 'auto', color: tokens.colorNeutralForeground3 }}>{q.enclosed.toFixed(0)} m² enclosed · {issues.length ? `${issues.length} check${issues.length > 1 ? 's' : ''} to fix` : 'all checks pass'}</Text>
      </div> :
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 24px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1, flexWrap: 'wrap' }}>
        <Button appearance="subtle" icon={<ArrowLeftRegular />} onClick={onBack} aria-label="Back to structures" />
        <div><Title2 as="h1" style={{ fontSize: 20 }}>{st.name}: design</Title2><Text block size={200} style={{ color: tokens.colorNeutralForeground3 }}>{st.typeLabel} · {[st.mat.frame, st.mat.walls, st.mat.roof].filter((m) => m !== 'None').join(', ')}</Text></div>
        <div style={{ marginLeft: 24 }}>{tabs}</div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          {dirty && <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>Unsaved changes</Text>}
          <Button appearance="primary" icon={<SaveRegular />} disabled={!dirty} onClick={save}>Save design</Button>
        </div>
      </div>}
      <div style={{ display: 'grid', gridTemplateColumns: embedded ? '270px minmax(0, 1fr) 240px' : '290px minmax(0, 1fr) 280px', minHeight: 0 }}>
        <aside className="fp-side" style={{ borderRight: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1, padding: 16, overflowY: 'auto', display: 'grid', alignContent: 'start', gap: 12 }}>
          {extraLeft}
          <Text weight="semibold">Building</Text>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <Field label="Length"><SpinButton input={{ id: 'fp-len' }} value={L} min={2} max={60} step={0.5} onChange={(_, d) => { mark(); setL(Math.max(2, num(d, L))); }} /></Field>
            <Field label="Width"><SpinButton input={{ id: 'fp-wid' }} value={W} min={2} max={40} step={0.5} onChange={(_, d) => { mark(); setW(Math.max(2, num(d, W))); }} /></Field>
            <Field label="Walls"><SpinButton value={H} min={2.1} max={5} step={0.1} onChange={(_, d) => { mark(); setH(Math.max(2.1, num(d, H))); }} /></Field>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <Field label="Floor above ground" hint={floorP.elev >= 0.3 ? 'Raised on posts' : undefined}><SpinButton value={floorP.elev} min={0} max={3} step={0.1} onChange={(_, d) => { mark(); setFloorP({ ...floorP, elev: r2(Math.min(Math.max(0, num(d, 0)), 3)) }); }} /></Field>
            <Field label="Floor thickness"><SpinButton value={floorP.thick} min={0.05} max={0.5} step={0.05} onChange={(_, d) => { mark(); setFloorP({ ...floorP, thick: r2(Math.min(Math.max(0.05, num(d, 0.2)), 0.5)) }); }} /></Field>
          </div>
          <div ref={(el) => sel?.t === 'roof' && el?.scrollIntoView?.({ block: 'nearest' })} style={{ display: 'grid', gap: 8, ...(sel?.t === 'roof' ? { padding: 12, borderRadius: 8, border: `2px solid ${MANGO}` } : {}) }}>
            <Field label="Roof"><Dropdown value={roof === 'None' ? 'Not drawn' : roof} selectedOptions={[roof]} onOptionSelect={(_, d) => { mark(); setRoof(d.optionValue); }}>
              <Option value="None">Not drawn</Option><Option value="Gable">Gable</Option><Option value="Shed">Shed</Option></Dropdown></Field>
            {roof !== 'None' && <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Field label="Pitch (°)"><SpinButton value={roofP.pitch} min={5} max={45} step={1} onChange={(_, d) => { mark(); setRoofP({ ...roofP, pitch: Math.min(Math.max(5, num(d, 22)), 45) }); }} /></Field>
                <Field label="Overhang (m)"><SpinButton value={roofP.over} min={0} max={1.5} step={0.1} onChange={(_, d) => { mark(); setRoofP({ ...roofP, over: r2(Math.min(Math.max(0, num(d, 0.6)), 1.5)) }); }} /></Field>
              </div>
              <Field label="Roof color"><Dropdown value={(ROOF_COLORS.find((c) => c[1] === roofP.color) || ROOF_COLORS[0])[0]} selectedOptions={[roofP.color]} onOptionSelect={(_, d) => { mark(); setRoofP({ ...roofP, color: d.optionValue }); }}>
                {ROOF_COLORS.map(([n, c]) => <Option key={c} value={c} text={n}><span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: c, marginRight: 8 }} />{n}</Option>)}</Dropdown></Field>
            </>}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <Text weight="semibold">Rooms</Text>
            <Menu><MenuTrigger disableButtonEnhancement><Button size="small" icon={<AddRegular />}>Add room</Button></MenuTrigger>
              <MenuPopover><MenuList>{Object.keys(ROOMS).map((k) => <MenuItem key={k} onClick={() => addRoom(k)}>{k}</MenuItem>)}</MenuList></MenuPopover></Menu>
          </div>
          <div role="listbox" aria-label="Rooms" style={{ display: 'grid', gap: 2 }}>
            {rooms.map((r) => (
              <button key={r.id} role="option" aria-selected={room?.id === r.id} onClick={() => setSel({ t: 'room', id: r.id })} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', border: 0, borderRadius: 6, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', background: room?.id === r.id ? tokens.colorNeutralBackground1Selected : 'transparent' }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: ROOMS[r.kind].color, border: `1px solid ${tokens.colorNeutralStroke1}` }} />
                <Text style={{ flex: 1 }}>{r.name}</Text>
                {bad.has(r.id) && <WarningRegular style={{ color: tokens.colorPaletteDarkOrangeForeground1 }} />}
                <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{area(r).toFixed(1)} m²</Text>
              </button>
            ))}
            {!rooms.length && <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>No rooms yet. Use Add room, or the Room tool to draw one on the sheet.</Text>}
          </div>
          {room && <div style={{ display: 'grid', gap: 8, paddingTop: 12, borderTop: `1px solid ${tokens.colorNeutralStroke2}` }}>
            <Field label="Name"><Input value={room.name} onChange={(_, v) => setR('name', v.value)} /></Field>
            <Field label="Room type"><Dropdown value={room.kind} selectedOptions={[room.kind]} onOptionSelect={(_, v) => setR('kind', v.optionValue)}>{Object.keys(ROOMS).map((k) => <Option key={k}>{k}</Option>)}</Dropdown></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Field label="X (m)"><SpinButton value={room.x} min={0} max={L} step={step} onChange={(_, d) => setR('x', Math.max(0, num(d, room.x)))} /></Field>
              <Field label="Y (m)"><SpinButton value={room.y} min={0} max={W} step={step} onChange={(_, d) => setR('y', Math.max(0, num(d, room.y)))} /></Field>
              <Field label="Width (m)"><SpinButton value={room.w} min={0.5} max={L} step={step} onChange={(_, d) => setR('w', Math.max(0.5, num(d, room.w)))} /></Field>
              <Field label="Depth (m)"><SpinButton value={room.d} min={0.5} max={W} step={step} onChange={(_, d) => setR('d', Math.max(0.5, num(d, room.d)))} /></Field>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Button size="small" disabled={Math.abs(room.x - (L - room.w) / 2) < 0.008} onClick={() => setR('x', r2(Math.max(0, (L - room.w) / 2)))}>Center left to right</Button>
              <Button size="small" disabled={Math.abs(room.y - (W - room.d) / 2) < 0.008} onClick={() => setR('y', r2(Math.max(0, (W - room.d) / 2)))}>Center front to back</Button>
            </div>
            <Button icon={<DeleteRegular />} onClick={remove}>Remove room</Button>
          </div>}
          {wallSel && <div ref={(el) => el?.scrollIntoView?.({ block: 'nearest' })} style={{ display: 'grid', gap: 8, padding: 12, borderRadius: 8, border: `2px solid ${MANGO}` }}>
            <Text weight="semibold">{SIDE_NAME[wallSel.s.side]} wall of {wallSel.r.name}</Text>
            <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{fmt(wallSel.s.b - wallSel.s.a)} m long. Change its length by resizing the room.</Text>
            <Field label="Material">
              <Dropdown value={wv(walls, wallSel.r.id, wallSel.s.side).m || `Same as building (${wallKind({}, defWall)})`} selectedOptions={[wv(walls, wallSel.r.id, wallSel.s.side).m || '']} onOptionSelect={(_, d) => setWall(d.optionValue)}>
                <Option value="">{`Same as building (${wallKind({}, defWall)})`}</Option>
                {MATERIALS.walls.map((m) => <Option key={m} value={m}>{m === 'None' ? 'None (open)' : m}</Option>)}
              </Dropdown>
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Field label="Height (m)"><SpinButton value={wallHt(walls, wallSel.r.id, wallSel.s.side, H)} min={0.3} max={H} step={0.1} onChange={(_, d) => { const v = r2(Math.min(Math.max(0.3, num(d, H)), H)); patchWall({ h: v >= H ? undefined : v }); }} /></Field>
              <Field label="Thickness (cm)"><SpinButton value={Math.round(wallTh(walls, wallSel.r.id, wallSel.s.side) * 100)} min={5} max={40} step={5} onChange={(_, d) => { const v = Math.min(Math.max(5, num(d, 15)), 40) / 100; patchWall({ t: Math.abs(v - T) < 0.001 ? undefined : v }); }} /></Field>
            </div>
            <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>A lower height makes a half wall. The building's wall height is {fmt(H)} m.</Text>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button icon={<DoorRegular />} onClick={() => placeAt('door', ...(wallSel.s.axis === 'h' ? [(wallSel.s.a + wallSel.s.b) / 2, wallSel.s.c] : [wallSel.s.c, (wallSel.s.a + wallSel.s.b) / 2]))}>Add door</Button>
              <Button icon={<WindowRegular />} onClick={() => placeAt('window', ...(wallSel.s.axis === 'h' ? [(wallSel.s.a + wallSel.s.b) / 2, wallSel.s.c] : [wallSel.s.c, (wallSel.s.a + wallSel.s.b) / 2]))}>Add window</Button>
            </div>
          </div>}
          {eqSel && (() => {
            const def = defOf(eqSel.key, products); if (!def) return null;
            const line = isLine(def), z = line ? null : sized(eqSel, def, H);
            const fld = (label, k, val, step = 0.05, min = 0) => <Field label={label}><SpinButton value={val} min={min} step={step} onChange={(_, d) => patchEq({ [k]: r2(Math.max(min, num(d, val))) })} /></Field>;
            return (
              <div ref={(el) => el?.scrollIntoView?.({ block: 'nearest' })} style={{ display: 'grid', gap: 8, padding: 12, borderRadius: 8, border: `2px solid ${MANGO}` }}>
                <Text weight="semibold">{def.label}</Text>
                <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{def.sys}{line ? ` · ${lineLen(eqSel).toFixed(2)} m long` : ` · ${def.mount === 'floor' ? 'sits on the floor' : def.mount === 'wall' ? 'fixed to a wall' : def.mount === 'ceiling' ? 'hangs from the ceiling' : 'on the roof'}`}</Text>
                <Field label="Name or tag"><Input value={eqSel.name || ''} placeholder={def.label} onChange={(_, v) => patchEq({ name: v.value })} /></Field>
                {!line && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {fld('X (m)', 'x', eqSel.x, step)}{fld('Y (m)', 'y', eqSel.y, step)}
                  {fld('Width (m)', 'w', z.w, 0.05, 0.02)}{fld('Depth (m)', 'd', z.d, 0.05, 0.02)}
                  {fld('Height (m)', 'h', z.h, 0.05, 0.02)}{fld('Above floor (m)', 'z', r2(z.z), 0.1)}
                </div>}
                {line && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>{fld('Above floor (m)', 'z', eqSel.z ?? def.z ?? 0, 0.1)}{fld('Thickness (m)', 'w', eqSel.w ?? def.w, 0.01, 0.01)}</div>}
                {def.spec && <Field label={`${def.spec} (${def.unit})`} hint="A typical value. Change it to match your product."><SpinButton value={+(eqSel.val ?? def.val) || 0} min={0} step={def.unit === 'W' ? 10 : 1} onChange={(_, d) => patchEq({ val: Math.max(0, num(d, 0)) })} /></Field>}
                <Field label="Notes"><Input value={eqSel.note || ''} placeholder="Brand, model, circuit…" onChange={(_, v) => patchEq({ note: v.value })} /></Field>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {!line && <Button onClick={() => patchEq({ rot: ((eqSel.rot || 0) + 90) % 360 })}>Turn 90° (R)</Button>}
                  <Button onClick={() => { const c = { ...eqSel, id: newId(), ...(eqSel.pts ? { pts: eqSel.pts.map(([x, y]) => [x + step, y + step]) } : { x: r2(Math.min(L, eqSel.x + Math.max(step, z.w + 0.1))) }) }; mark(); setEquip([...equip, c]); setSel({ t: 'equip', id: c.id }); }}>Duplicate</Button>
                </div>
                <Button icon={<DeleteRegular />} onClick={remove}>Remove</Button>
              </div>
            );
          })()}
          {opening && (() => {
            const door = opening.type === 'door', maxW = Math.max(0.4, r2(sideOf(opening) - 0.1)), sizes = door ? DOOR_SIZES : WIN_SIZES;
            const patch = (x) => { mark(); setOpenings(openings.map((o) => { if (o.id !== opening.id) return o; const n = { ...o, ...x }; n.width = r2(Math.min(n.width, maxW)); n.pos = r2(Math.max(0.05, Math.min(n.pos, sideOf(o) - n.width - 0.05))); return n; })); };
            return (
              <div ref={(el) => el?.scrollIntoView?.({ block: 'nearest' })} style={{ display: 'grid', gap: 8, padding: 12, borderRadius: 8, border: `2px solid ${MANGO}` }}>
                <Text weight="semibold">{door ? 'Door' : 'Window'} in {rooms.find((r) => r.id === opening.room)?.name}</Text>
                {door && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <Field label="Design"><Dropdown value={opening.style || 'Single swing'} selectedOptions={[opening.style || 'Single swing']} onOptionSelect={(_, d) => patch({ style: d.optionValue })} style={{ minWidth: 0 }}>{DOOR_STYLES.map((x) => <Option key={x}>{x}</Option>)}</Dropdown></Field>
                  <Field label="Made of"><Dropdown value={opening.mat || 'Wood'} selectedOptions={[opening.mat || 'Wood']} disabled={opening.style === 'Open doorway'} onOptionSelect={(_, d) => patch({ mat: d.optionValue })} style={{ minWidth: 0 }}>{DOOR_MATS.map((x) => <Option key={x}>{x}</Option>)}</Dropdown></Field>
                </div>}
                <Field label="Standard size"><Dropdown placeholder="Pick a size" value="" selectedOptions={[]} onOptionSelect={(_, d) => { const z = sizes[+d.optionValue]; patch(door ? { width: z[1], height: Math.min(z[2], H), style: z[3] } : { width: z[1], height: z[2], sill: Math.min(z[3], Math.max(0, H - z[2])) }); }} style={{ minWidth: 0 }}>
                  {sizes.map((z, i) => <Option key={z[0]} value={String(i)} disabled={z[1] > maxW}>{z[0]}</Option>)}</Dropdown></Field>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <Field label="Width (m)"><SpinButton value={opening.width} min={0.4} max={maxW} step={0.05} onChange={(_, d) => patch({ width: Math.min(Math.max(0.4, num(d, opening.width)), maxW) })} /></Field>
                  <Field label="Height (m)"><SpinButton value={oH(opening)} min={0.3} max={door ? H : Math.max(0.3, r2(H - oSill(opening)))} step={0.05} onChange={(_, d) => patch({ height: r2(Math.min(Math.max(0.3, num(d, oH(opening))), door ? H : H - oSill(opening))) })} /></Field>
                  {!door && <Field label="Sill height (m)"><SpinButton value={oSill(opening)} min={0} max={Math.max(0, r2(H - oH(opening)))} step={0.05} onChange={(_, d) => patch({ sill: r2(Math.min(Math.max(0, num(d, oSill(opening))), H - oH(opening))) })} /></Field>}
                  <Field label="From corner (m)"><SpinButton value={opening.pos} min={0.05} max={Math.max(0.05, r2(sideOf(opening) - opening.width - 0.05))} step={step} onChange={(_, d) => patch({ pos: num(d, opening.pos) })} /></Field>
                </div>
                {door && !['Roll-up', 'Open doorway'].includes(opening.style) && <Button icon={<FlipHorizontalRegular />} onClick={() => patch({ flip: !opening.flip })}>{opening.style === 'Sliding' ? 'Slide the other way' : 'Flip swing'}</Button>}
                <Button disabled={centred(opening)} onClick={() => patch({ pos: r2(Math.max(0.05, (sideOf(opening) - opening.width) / 2)) })}>{centred(opening) ? 'Centered on this wall' : 'Center on wall'}</Button>
                <Button icon={<DeleteRegular />} onClick={remove}>Remove {opening.type}</Button>
              </div>
            );
          })()}
        </aside>

        <section style={{ minWidth: 0, minHeight: 0, display: 'grid', gridTemplateColumns: view === 'split' ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: view === 'split' ? 1 : 0, background: tokens.colorNeutralStroke2 }}>
          {view !== '3d' && sheet}
          {view !== 'plan' && <Preview rooms={shell ? [...rooms, { id: '__shell', kind: 'Storage', x: 0, y: 0, w: L, d: W }] : rooms} abs={abs} L={L} W={W} H={H} roof={roof}
            tool={tool} setTool={setTool} sel={sel} onPlace={placeAt} onPick={pickAt} onPickRoof={() => setSel({ t: 'roof' })} equipMenu={equipMenu} equipLabel={tool === 'equip' ? defOf(equipKey, products)?.label : ''} lineOpen={!!lineA} onPlaceEq={placeEquip} findEq={eqAt} onPickEq={(id) => setSel({ t: 'equip', id })} onDragEq={(id, o, dx, dy, first) => { if (first) mark();
              setEquip((es) => es.map((it) => (it.id !== id ? it : o.pts ? { ...it, pts: o.pts.map(([x, y]) => [r2(x + sn(dx)), r2(y + sn(dy))]) } : { ...it, x: r2(Math.min(Math.max(0, sn(o.x + dx)), L)), y: r2(Math.min(Math.max(0, sn(o.y + dy)), W)) }))); }} walls={walls} defWall={defWall} roofP={roofP} floorP={floorP} snapProps={snapProps} equipment={showEq ? equip : []} />}
        </section>

        <aside style={{ borderLeft: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1, padding: 16, overflowY: 'auto' }}>
          <Text weight="semibold" block>Checks</Text>
          {issues.length ? issues.map((i, k) => (
            <div key={k} style={{ display: 'flex', gap: 8, padding: '8px 0', borderBottom: `1px solid ${tokens.colorNeutralStroke3}`, cursor: 'pointer' }} onClick={() => setSel({ t: 'room', id: i.room })}>
              <WarningRegular style={{ flex: 'none', marginTop: 2, color: tokens.colorPaletteDarkOrangeForeground1 }} /><Text size={300}>{i.text}</Text>
            </div>
          )) : <Text block style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '8px 0', color: tokens.colorPaletteGreenForeground1 }}><CheckmarkCircleRegular /> Rooms fit, meet the code minimums and have doors and windows</Text>}
          <Text size={200} block style={{ color: tokens.colorNeutralForeground3, marginTop: 6 }}>Minimum room sizes follow the National Building Code (PD 1096, Section 806). Have an architect or engineer sign off the final plans for the building permit.</Text>
          <Text weight="semibold" block style={{ marginTop: 20 }}>Rough quantities</Text>
          <dl style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 12px', margin: '8px 0 0' }}>
            {[['Enclosed floor', `${q.enclosed.toFixed(1)} m²`], ['Porch', `${q.porch.toFixed(1)} m²`], ['Floor slab', `${q.slab.toFixed(1)} m²`], ['Wall length', `${q.wallLen.toFixed(1)} m`], ['Doors', q.doors], ['Windows', q.windows],
              ['Wall area, net', `${q.wallArea.toFixed(0)} m²`], ['Of which hollow block', `${q.blockArea.toFixed(0)} m²`], ['Hollow blocks (10 cm)', `about ${q.blocks.toLocaleString()}`]].map(([a, b]) => [<dt key={a} style={{ color: tokens.colorNeutralForeground3 }}>{a}</dt>, <dd key={a + 'v'} style={{ margin: 0, textAlign: 'right' }}>{b}</dd>])}
          </dl>
          <Text size={200} block style={{ color: tokens.colorNeutralForeground3, marginTop: 8 }}>Blocks at 12.5 per m² of hollow block wall, with door and window openings taken out. Mesh, slat and open walls need none.</Text>
          <div style={{ marginTop: 16 }}><Badge appearance="tint" color={q.enclosed + q.porch > L * W + 0.01 ? 'danger' : 'informative'}>{((q.enclosed + q.porch) / (L * W) * 100).toFixed(0)}% of the footprint used</Badge></div>
          {equip.length > 0 && (() => { const t = equipTotals(equip, products); return <>
            <Text weight="semibold" block style={{ marginTop: 20 }}>Equipment</Text>
            <dl style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '4px 12px', margin: '8px 0 0' }}>
              {t.rows.map((r) => [<dt key={r.name} style={{ color: tokens.colorNeutralForeground2 }}>{r.name}</dt>, <dd key={r.name + 'v'} style={{ margin: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{r.qty} {r.unit === 'm' ? 'm' : ''}</dd>])}
            </dl>
            {(t.watts > 0 || t.pvWp > 0 || t.storage > 0) && <Text size={200} block style={{ color: tokens.colorNeutralForeground3, marginTop: 8 }}>
              {[t.watts > 0 && `Connected load ${(t.watts / 1000).toFixed(2)} kW with everything on`, t.pvWp > 0 && `Solar ${(t.pvWp / 1000).toFixed(2)} kWp`, t.storage > 0 && `Battery ${t.storage} kWh`].filter(Boolean).join(' · ')}. From the wattage on each item.</Text>}
          </>; })()}
        </aside>
      </div>
      {autoDlg && <AutoEquipDialog L={L} W={W} st={st} has={equip.filter((e) => e.auto).length} close={() => setAutoDlg(false)}
        apply={(items) => { mark(); setEquip([...equip.filter((e) => !e.auto), ...items]); setShowEq(true); setSel(null); setAutoDlg(false); }} />}
    </div>
  );
}

// Works out a standard equipment layout for a broiler house and lets the user adjust it before it is placed.
function AutoEquipDialog({ L, W, st, has, close, apply }) {
  const heads = +st.spec?.heads || +String(st.capacity || '').replace(/[^0-9]/g, '') || 2000, young = /^Up to/.test(st.spec?.stage || '');
  const plan = useMemo(() => planBroiler({ L, W, heads, young }), [L, W, heads, young]);
  const [o, setO] = useState({ feedLines: plan.feedLines, drinkLines: plan.drinkLines, lightGap: plan.lightGap, fans: plan.fans, inlets: true, services: true, beds: /on the ground/i.test(st.spec?.style || '') ? 0 : plan.beds, bedW: plan.bedW, bedH: 0.75 });
  const num = (k, min, max, step = 1) => <SpinButton value={o[k]} min={min} max={max} step={step} onChange={(_, d) => { const v = +(d.value ?? d.displayValue); if (Number.isFinite(v)) setO({ ...o, [k]: Math.min(max, Math.max(min, v)) }); }} style={{ width: 110 }} />;
  const pans = o.feedLines * plan.perLine, water = +(o.drinkLines * plan.run).toFixed(1), lights = o.lightGap > 0 ? Math.max(1, Math.round(L / o.lightGap)) * Math.max(1, Math.round(W / o.lightGap)) : 0;
  const ok = (good) => <Text size={200} style={{ color: good ? tokens.colorPaletteGreenForeground1 : tokens.colorPaletteDarkOrangeForeground1 }}>{good ? 'Meets the minimum' : 'Below the minimum'}</Text>;
  const row = (label, input, detail, verdict) => (
    <div style={{ display: 'grid', gridTemplateColumns: '150px 120px 1fr', gap: 12, alignItems: 'center', padding: '8px 0', borderBottom: `1px solid ${tokens.colorNeutralStroke3}` }}>
      <Text weight="semibold">{label}</Text>{input}<div><Text size={200} block style={{ color: tokens.colorNeutralForeground2 }}>{detail}</Text>{verdict}</div>
    </div>
  );
  return (
    <Dialog open onOpenChange={(_, v) => !v.open && close()}>
      <DialogSurface style={{ maxWidth: 720 }}><DialogBody>
        <DialogTitle>Lay out equipment for {heads.toLocaleString()} birds</DialogTitle>
        <DialogContent>
          <Text block size={300} style={{ marginBottom: 6 }}>A first layout for a {L} × {W} m house{young ? ', birds up to 4 weeks' : ''}. Adjust the numbers, then place it. Everything stays editable afterwards.</Text>
          {(() => { const aisle = bedAisle(W, o.bedW, o.beds), area = +(o.beds * o.bedW * plan.run).toFixed(1), fit = Math.floor(area / plan.perBird), need = +(heads * plan.perBird).toFixed(1); return <>
            {row('Raised bed rows', num('beds', 0, Math.max(0, Math.floor(W / o.bedW))), o.beds ? `${o.beds} beds, each ${plan.run} m long, with ${aisle} m walkways. Bed floor ${area} m², room for ${fit.toLocaleString()} birds. The standard asks for ${need} m² for this flock (${plan.perBird * 100} m² per 100 birds) and walkways of at least 1 m.` : 'No raised beds: birds are on the house floor.',
              o.beds ? <Text size={200} style={{ color: area >= need && aisle >= 1 ? tokens.colorPaletteGreenForeground1 : tokens.colorPaletteDarkOrangeForeground1 }}>{area < need ? `Below the minimum: short by ${(need - area).toFixed(1)} m²` : aisle < 1 ? 'Walkways are under 1 m' : 'Meets the minimum'}</Text> : null)}
            {o.beds > 0 && row('Bed width (m)', num('bedW', 0.6, 3, 0.05), 'Feeder and drinker lines are placed along the beds.')}
          </>; })()}
          {row('Feeder lines', num('feedLines', 0, 12), `${pans} pans at one every 0.75 m. The standard asks for ${plan.pans} (${young ? 4 : 5} round feeders per 100 birds).`, ok(pans >= plan.pans))}
          {row('Drinker lines', num('drinkLines', 0, 12), `${water} m of drinker line. The standard asks for ${plan.waterM} m (${young ? 2.5 : 4} m per 100 birds) and no bird more than 3 m from water.`, ok(water >= plan.waterM && o.drinkLines >= Math.ceil(W / 6)))}
          {row('Light spacing (m)', num('lightGap', 0, 10, 0.5), `${lights} lights on an even grid. The standard asks for 200 lux at floor level; the spacing that gives it depends on your lamp, so this is a starting point.`)}
          {row('Fans', num('fans', 0, 12), 'On the far end wall, with air inlets facing them. The standard gives no fan count; set it from your fan’s rated airflow and your supplier’s advice.')}
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', padding: '10px 0 2px' }}>
            <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={o.inlets} onChange={(e) => setO({ ...o, inlets: e.target.checked })} />Air inlets opposite the fans</label>
            <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={o.services} onChange={(e) => setO({ ...o, services: e.target.checked })} />Panel, switches and water header at the entrance</label>
          </div>
          <Text block size={200} style={{ color: tokens.colorNeutralForeground3, marginTop: 8 }}>Minimums from PAES 402:2001, Housing for Broiler Production (Tables 3 and 4, Sections 8.3 to 8.6). Pan spacing, light spacing and fan count are not in the standard. These are planning figures; confirm with your builder and equipment supplier.</Text>
          {has > 0 && <Text block size={200} style={{ marginTop: 8 }}>This replaces the {has} items placed by the last layout. Equipment you added yourself is kept.</Text>}
        </DialogContent>
        <DialogActions><Button onClick={close}>Cancel</Button><Button appearance="primary" onClick={() => apply(layoutBroiler({ L, W }, o))}>Place equipment</Button></DialogActions>
      </DialogBody></DialogSurface>
    </Dialog>
  );
}

// 3D model: walls with door and window openings, optional roof, standard views, two projections and a section cut.

function Preview({ rooms, abs, L, W, H, roof, tool, setTool, sel, onPlace, onPick, onPickRoof, walls, defWall, roofP, floorP, snapProps, equipment, equipMenu, equipLabel, lineOpen, onPlaceEq, onPickEq, onDragEq, findEq }) {
  const host = useRef(null), three = useRef(null), live = useRef(null);
  live.current = { tool, onPlace, onPick, onPickRoof, L, W, equipment, onPlaceEq, onPickEq, onDragEq, findEq, selId: sel?.t === 'equip' ? sel.id : null };
  const [ortho, setOrtho] = useState(false);
  const [cut, setCut] = useState(100);
  const [active, setActive] = useState('iso');
  const rise = roof === 'None' ? 0 : (roof === 'Gable' ? W / 2 + roofP.over : W + 2 * roofP.over) * Math.tan((roofP.pitch * Math.PI) / 180);
  const top = floorP.elev + H + rise + 0.3;

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.localClippingEnabled = true;
    renderer.domElement.style.display = 'block'; el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#eef0ec');
    const persp = new THREE.PerspectiveCamera(40, 1, 0.1, 800), orth = new THREE.OrthographicCamera(-10, 10, 10, -10, -400, 800);
    const controls = new OrbitControls(persp, renderer.domElement); controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f85, 1.7)); const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(12, 22, 9); scene.add(sun);
    const grid = new THREE.GridHelper(80, 80, 0x9aa59c, 0xd3d9d0); grid.position.y = -0.21; scene.add(grid);
    const group = new THREE.Group(); scene.add(group);
    const t = { renderer, scene, persp, orth, controls, group, plane: new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000), cam: persp, span: 8 };
    t.size = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setSize(w, h); persp.aspect = w / h; persp.updateProjectionMatrix();
      orth.left = (-t.span * w) / h; orth.right = (t.span * w) / h; orth.top = t.span; orth.bottom = -t.span; orth.updateProjectionMatrix();
    };
    three.current = t;
    const ro = new ResizeObserver(t.size); ro.observe(el); t.size();
    // A click (not a drag) on the model places a door or window, or selects what was clicked.
    const ray = new THREE.Raycaster(); let start = null, drag = null;
    const aim = (e) => { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), t.cam); };
    const meshes = () => group.children.filter((o) => o.isMesh && !o.userData.skip);
    // Press on a piece of equipment and drag to move it across the floor; the view stays still while you do.
    const pd = (e) => {
      start = [e.clientX, e.clientY]; drag = null;
      const c = live.current; if (e.button !== 0 || c.tool !== 'select') return;
      aim(e); const hit = ray.intersectObjects(meshes(), false).find((h) => h.point.y <= t.plane.constant + 0.01);
      // The item under the pointer; for the selected item, anywhere over its footprint counts (open frames and thin tops are easy to miss).
      const under = hit && c.findEq(hit.point.x + c.L / 2, hit.point.z + c.W / 2);
      const id = hit?.object.userData.eq || (under && under.id === c.selId ? under.id : null), item = id && c.equipment.find((x) => x.id === id); if (!item) return;
      drag = { id, o: JSON.parse(JSON.stringify(item)), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y), from: hit.point.clone(), moved: false };
      controls.enabled = false; renderer.domElement.setPointerCapture?.(e.pointerId); c.onPickEq(id);
    };
    const pm = (e) => {
      if (!drag || Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) return;
      aim(e); const p = ray.ray.intersectPlane(drag.plane, new THREE.Vector3()); if (!p) return;
      live.current.onDragEq(drag.id, drag.o, p.x - drag.from.x, p.z - drag.from.z, !drag.moved); drag.moved = true;
    };
    const pu = (e) => {
      if (drag) { const was = drag; drag = null; controls.enabled = true; renderer.domElement.releasePointerCapture?.(e.pointerId); if (was.moved) return; }
      if (!start || e.button !== 0 || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return;
      const c = live.current;
      aim(e);
      if (c.tool === 'equip') {   // placing equipment: any point on the floor or the model will do
        const any = ray.intersectObjects(meshes(), false).find((h) => h.point.y <= t.plane.constant + 0.01 && !h.object.userData.roof && !h.object.userData.eq) || null;
        const p = any ? any.point : ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -group.position.y), new THREE.Vector3());
        if (p) c.onPlaceEq(p.x + c.L / 2, p.z + c.W / 2);
        return;
      }
      const placing2 = c.tool === 'door' || c.tool === 'window';
      const hit = ray.intersectObjects(group.children.filter((o) => o.isMesh && !o.userData.skip), false).find((h) => h.point.y <= t.plane.constant + 0.01 && !(placing2 && h.object.userData.roof));
      if (hit?.object.userData.eq) { c.onPickEq(hit.object.userData.eq); return; }
      if (hit?.object.userData.roof) { c.onPickRoof(); return; }
      if (!hit) { if (c.tool !== 'door' && c.tool !== 'window') c.onPick(-1, -1); return; }
      const mx = hit.point.x + c.L / 2, my = hit.point.z + c.W / 2;
      if (c.tool === 'door' || c.tool === 'window') c.onPlace(c.tool, mx, my); else c.onPick(mx, my);
    };
    renderer.domElement.addEventListener('pointerdown', pd); renderer.domElement.addEventListener('pointermove', pm); renderer.domElement.addEventListener('pointerup', pu);
    let raf; const loop = () => { controls.update(); renderer.render(scene, t.cam); raf = requestAnimationFrame(loop); }; loop();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); renderer.dispose(); el.removeChild(renderer.domElement); three.current = null; };
  }, []);

  const look = (name) => {
    const t = three.current; if (!t) return; setActive(name);
    const m = Math.max(L, W), d = m * 1.9;
    const p = { iso: [m * 1.25, m * 1.45, m * 2.0], top: [0, d * 1.25, 0.01], front: [0, H * 0.5, d * 1.3], right: [d * 1.3, H * 0.5, 0] }[name];
    const k = t.persp.aspect < 1.1 ? Math.min(2.4, 1.1 / t.persp.aspect) : 1; p.forEach((v, i) => { p[i] = v * k; });   // narrow pane: step back so the whole building shows
    t.controls.target.set(0, name === 'top' ? 0 : H * 0.4, 0);
    t.persp.position.set(...p); t.orth.position.set(...p); t.orth.zoom = 1; t.span = m * 0.85 * k; t.size(); t.controls.update();
  };
  useEffect(() => {
    const t = three.current; if (!t) return; const from = t.cam;
    t.cam = ortho ? t.orth : t.persp;
    if (from !== t.cam) { t.cam.position.copy(from.position); t.span = Math.max(2, from.position.distanceTo(t.controls.target) * 0.36); t.orth.zoom = 1; t.size(); }
    t.controls.object = t.cam; t.controls.update();
  }, [ortho]);
  useEffect(() => { const t = three.current; if (t) t.plane.constant = cut >= 100 ? 1000 : 0.25 + ((top - 0.25) * cut) / 100; }, [cut, top]);

  useEffect(() => {
    const t = three.current; if (!t) return; const g = t.group;
    g.traverse((o) => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); }); g.clear();
    g.position.y = floorP.elev;
    buildDesignModel(g, { rooms, abs, L, W, H, roof, walls, defWall, roofP, floorP, sel, snap: snapProps.snapOn ? snapProps : null, clip: [t.plane], equipment });
    if (!t.viewed) { t.viewed = true; look('iso'); }
  }, [rooms, abs, L, W, H, roof, sel, walls, defWall, roofP, floorP, snapProps.snapOn, snapProps.step, equipment]);

  const placing = tool === 'door' || tool === 'window';
  const chip = { background: tokens.colorNeutralBackground1, borderRadius: 8, boxShadow: tokens.shadow4, padding: 4, display: 'flex', alignItems: 'center', gap: 2 };
  return (
    <div style={{ position: 'relative', minWidth: 0, minHeight: 380, background: '#eef0ec' }}>
      <div ref={host} style={{ position: 'absolute', inset: 0, cursor: placing ? 'copy' : 'default' }} aria-label="3D model of the floor plan" />
      <div style={{ position: 'absolute', left: 10, top: 10, right: 10, display: 'flex', gap: 8, flexWrap: 'wrap', pointerEvents: 'none' }}>
        <div style={{ ...chip, pointerEvents: 'auto' }} role="toolbar" aria-label="3D tools">
          <Tooltip content="Select: click a room, door or window (V)" relationship="label"><ToggleButton size="small" appearance="subtle" checked={!placing && tool !== 'equip'} icon={<CursorRegular />} onClick={() => setTool('select')} /></Tooltip>
          <Tooltip content="Door: click a wall (D)" relationship="label"><ToggleButton size="small" appearance="subtle" checked={tool === 'door'} icon={<DoorRegular />} onClick={() => setTool('door')}>Door</ToggleButton></Tooltip>
          <Tooltip content="Window: click a wall (W)" relationship="label"><ToggleButton size="small" appearance="subtle" checked={tool === 'window'} icon={<WindowRegular />} onClick={() => setTool('window')}>Window</ToggleButton></Tooltip>
          {equipMenu}
        </div>
        <div style={{ ...chip, pointerEvents: 'auto', padding: '4px 10px', gap: 8, fontSize: 12 }} role="group" aria-label="Snapping"><SnapControls {...snapProps} /></div>
        <div style={{ ...chip, pointerEvents: 'auto' }} role="toolbar" aria-label="Views">
          {[['iso', '3D'], ['top', 'Top'], ['front', 'Front'], ['right', 'Side']].map(([k, l]) => <ToggleButton key={k} size="small" appearance="subtle" checked={active === k} onClick={() => look(k)}>{l}</ToggleButton>)}
        </div>
        <div style={{ ...chip, pointerEvents: 'auto', padding: '0 10px' }}><Switch checked={ortho} onChange={(_, d) => setOrtho(d.checked)} label="Orthographic" /></div>
        <div style={{ ...chip, pointerEvents: 'auto', padding: '0 10px', gap: 8 }}>
          <Text size={200}>Section cut</Text>
          <Slider size="small" min={5} max={100} value={cut} onChange={(_, d) => setCut(d.value)} aria-label="Section cut height" style={{ width: 120 }} />
          <Text size={200} style={{ width: 44, fontVariantNumeric: 'tabular-nums' }}>{cut >= 100 ? 'off' : `${(0.25 + ((top - 0.25) * cut) / 100).toFixed(1)} m`}</Text>
        </div>
      </div>
      <Text size={200} style={{ position: 'absolute', left: 12, bottom: 8, color: '#5b665f', pointerEvents: 'none' }}>{placing ? `Click a wall to place a ${tool}. Drag to orbit.` : tool === 'equip' && equipLabel ? (lineOpen ? `Click where the ${equipLabel.toLowerCase()} ends · Esc cancels` : `Click where the ${equipLabel.toLowerCase()} goes · keep clicking to add more · Esc to stop`) : 'Click anything to select it · drag equipment to move it · drag empty space to orbit · scroll to zoom'}</Text>
    </div>
  );
}
