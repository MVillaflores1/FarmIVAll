// Floor plan designer for one structure: rooms you drag and resize on the footprint, code checks, rough quantities, 3D preview.
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Badge, Button, Dropdown, Field, Input, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, SpinButton, Tab, TabList, Text, Title2, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular, WarningRegular, CheckmarkCircleRegular, ArrowLeftRegular, SaveRegular } from '@fluentui/react-icons';
import { Option } from '@fluentui/react-components';
import { MANGO } from './theme.js';

// Room kinds, their plan colours, and the National Building Code (PD 1096, Sec. 806) minimums where they apply.
export const ROOMS = {
  Bedroom: { color: '#dbe8f5', min: [6, 2] }, 'Living and dining': { color: '#f3ead7', min: [6, 2] }, Kitchen: { color: '#f8dfcf', min: [3, 1.5] },
  'Toilet and bath': { color: '#d6efef', min: [1.2, 0.9] }, Office: { color: '#e6e1f3', min: [6, 2] }, Storage: { color: '#e9e9e4' },
  Laundry: { color: '#e3eedd' }, Porch: { color: '#eef3e6', outdoor: true },
};
const SNAP = 0.25, snap = (v) => Math.round(v / SNAP) * SNAP;
const area = (r) => r.w * r.d;
const overlap = (a, b) => a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.d - 1e-6 && b.y < a.y + a.d - 1e-6;

export function checks(rooms, L, W) {
  const out = [];
  rooms.forEach((r) => {
    const m = ROOMS[r.kind]?.min;
    if (m && (area(r) < m[0] - 1e-6 || Math.min(r.w, r.d) < m[1] - 1e-6)) out.push({ room: r.id, text: `${r.name} is ${area(r).toFixed(1)} m², ${Math.min(r.w, r.d)} m wide. The building code minimum for a ${r.kind.toLowerCase()} is ${m[0]} m² and ${m[1]} m.` });
    if (r.x < -1e-6 || r.y < -1e-6 || r.x + r.w > L + 1e-6 || r.y + r.d > W + 1e-6) out.push({ room: r.id, text: `${r.name} goes past the building's footprint.` });
  });
  rooms.forEach((a, i) => rooms.slice(i + 1).forEach((b) => overlap(a, b) && out.push({ room: b.id, text: `${a.name} and ${b.name} overlap.` })));
  return out;
}
// Rough wall quantities: shared walls counted once (half of each room perimeter plus half the outside wall).
export function quantities(rooms, L, W, H) {
  const inside = rooms.filter((r) => !ROOMS[r.kind]?.outdoor);
  const enclosed = inside.reduce((t, r) => t + area(r), 0);
  // Half of every room's perimeter counts each shared wall once but each outside wall only half,
  // so add half the perimeter of the enclosed block.
  const bx = inside.length ? Math.max(...inside.map((r) => r.x + r.w)) - Math.min(...inside.map((r) => r.x)) : 0;
  const by = inside.length ? Math.max(...inside.map((r) => r.y + r.d)) - Math.min(...inside.map((r) => r.y)) : 0;
  const wallLen = inside.reduce((t, r) => t + (r.w + r.d), 0) + bx + by;
  const wallArea = wallLen * H;
  return { enclosed, porch: rooms.filter((r) => ROOMS[r.kind]?.outdoor).reduce((t, r) => t + area(r), 0), wallLen, wallArea, blocks: Math.ceil(wallArea * 12.5), slab: L * W };
}

// `embedded`: used inside the Add structure quiz. No title bar or save button; changes go to onChange as they happen,
// and `extraLeft` (materials, templates) sits at the top of the left panel.
export function FloorPlan({ st, onBack, onSave, embedded, onChange, extraLeft }) {
  const [L, setL] = useState(st.dims.length || 9);
  const [W, setW] = useState(st.dims.width || 7);
  const [H, setH] = useState(st.design?.wallH || 2.7);
  const [rooms, setRooms] = useState(() => st.design?.rooms?.map((r) => ({ ...r })) || []);
  const [sel, setSel] = useState(rooms[0]?.id);
  const [view, setView] = useState('plan');
  const [dirty, setDirty] = useState(false);
  const svg = useRef(null), drag = useRef(null);
  const change = (fn) => { setRooms((rs) => fn(rs.map((r) => ({ ...r })))); setDirty(true); };
  const room = rooms.find((r) => r.id === sel);
  const issues = useMemo(() => checks(rooms, L, W), [rooms, L, W]);
  const q = useMemo(() => quantities(rooms, L, W, H), [rooms, L, W, H]);
  const bad = new Set(issues.map((i) => i.room));
  useEffect(() => { if (embedded) onChange?.({ dims: { ...st.dims, length: L, width: W, height: Math.max(st.dims.height || 0, H + 0.3) }, design: { rooms, wallH: H } }); }, [rooms, L, W, H]);

  // Plan geometry: 1 m = K px, with a margin for dimension labels.
  const PAD = 36, K = Math.min(embedded ? 560 / L : 700 / L, embedded ? 380 / W : 460 / W);
  const px = (m) => PAD + m * K;
  const toM = (e) => { const r = svg.current.getBoundingClientRect(), s = (PAD * 2 + L * K) / r.width; return [((e.clientX - r.left) * s - PAD) / K, ((e.clientY - r.top) * s - PAD) / K]; };
  const down = (e, r, mode) => { e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setSel(r.id); const [mx, my] = toM(e); drag.current = { id: r.id, mode, mx, my, o: { ...r } }; };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    const [mx, my] = toM(e), dx = mx - d.mx, dy = my - d.my;
    change((rs) => rs.map((r) => r.id !== d.id ? r : d.mode === 'move'
      ? { ...r, x: snap(Math.min(Math.max(0, d.o.x + dx), L - r.w)), y: snap(Math.min(Math.max(0, d.o.y + dy), W - r.d)) }
      : { ...r, w: Math.max(SNAP * 2, snap(Math.min(d.o.w + dx, L - r.x))), d: Math.max(SNAP * 2, snap(Math.min(d.o.d + dy, W - r.y))) }));
  };
  const add = (kind) => {
    const n = rooms.filter((r) => r.kind === kind).length + 1, w = Math.min(3, L), d = Math.min(ROOMS[kind].outdoor ? 2 : 3, W);
    const r = { id: 'r' + Date.now().toString(36), kind, name: kind === 'Bedroom' ? `Bedroom ${n}` : n > 1 ? `${kind} ${n}` : kind, x: 0, y: 0, w, d };
    change((rs) => [...rs, r]); setSel(r.id);
  };
  const set = (k, v) => change((rs) => rs.map((r) => (r.id === sel ? { ...r, [k]: v } : r)));
  const save = () => { onSave({ dims: { ...st.dims, length: L, width: W }, design: { rooms, wallH: H } }, `Floor plan saved: ${rooms.length} rooms, ${q.enclosed.toFixed(0)} m² enclosed`); setDirty(false); };

  return (
    <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr', height: '100%' }}>
      {embedded ? <div style={{ display: 'flex', alignItems: 'center', padding: '0 16px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1 }}>
        <TabList selectedValue={view} onTabSelect={(_, d) => setView(d.value)}><Tab value="plan">Floor plan</Tab><Tab value="3d">3D preview</Tab></TabList>
        <Text size={200} style={{ marginLeft: 'auto', color: tokens.colorNeutralForeground3 }}>{q.enclosed.toFixed(0)} m² enclosed · {issues.length ? `${issues.length} check${issues.length > 1 ? 's' : ''} to fix` : 'meets the code minimums'}</Text>
      </div> :
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 24px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1, flexWrap: 'wrap' }}>
        <Button appearance="subtle" icon={<ArrowLeftRegular />} onClick={onBack} aria-label="Back to structures" />
        <div><Title2 as="h1" style={{ fontSize: 20 }}>{st.name}: floor plan</Title2><Text block size={200} style={{ color: tokens.colorNeutralForeground3 }}>{st.typeLabel} · {[st.mat.frame, st.mat.walls, st.mat.roof].filter((m) => m !== 'None').join(', ')}</Text></div>
        <TabList selectedValue={view} onTabSelect={(_, d) => setView(d.value)} style={{ marginLeft: 24 }}><Tab value="plan">Plan</Tab><Tab value="3d">3D</Tab></TabList>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          {dirty && <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>Unsaved changes</Text>}
          <Button appearance="primary" icon={<SaveRegular />} disabled={!dirty} onClick={save}>Save floor plan</Button>
        </div>
      </div>}
      <div style={{ display: 'grid', gridTemplateColumns: embedded ? '280px minmax(0, 1fr) 260px' : '300px minmax(0, 1fr) 300px', minHeight: 0 }}>
        <aside className="fp-side" style={{ borderRight: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1, padding: 16, overflowY: 'auto', display: 'grid', alignContent: 'start', gap: 12 }}>
          {extraLeft}
          <Text weight="semibold">Building</Text>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <Field label="Length"><SpinButton value={L} min={2} max={60} step={0.5} onChange={(_, d) => { setL(Math.max(2, +(d.value ?? d.displayValue) || L)); setDirty(true); }} /></Field>
            <Field label="Width"><SpinButton value={W} min={2} max={40} step={0.5} onChange={(_, d) => { setW(Math.max(2, +(d.value ?? d.displayValue) || W)); setDirty(true); }} /></Field>
            <Field label="Walls"><SpinButton value={H} min={2.1} max={5} step={0.1} onChange={(_, d) => { setH(Math.max(2.1, +(d.value ?? d.displayValue) || H)); setDirty(true); }} /></Field>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <Text weight="semibold">Rooms</Text>
            <Menu><MenuTrigger disableButtonEnhancement><Button size="small" icon={<AddRegular />}>Add room</Button></MenuTrigger>
              <MenuPopover><MenuList>{Object.keys(ROOMS).map((k) => <MenuItem key={k} onClick={() => add(k)}>{k}</MenuItem>)}</MenuList></MenuPopover></Menu>
          </div>
          <div role="listbox" aria-label="Rooms" style={{ display: 'grid', gap: 2 }}>
            {rooms.map((r) => (
              <button key={r.id} role="option" aria-selected={r.id === sel} onClick={() => setSel(r.id)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', border: 0, borderRadius: 6, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', background: r.id === sel ? tokens.colorNeutralBackground1Selected : 'transparent' }}>
                <span style={{ width: 12, height: 12, borderRadius: 3, background: ROOMS[r.kind].color, border: `1px solid ${tokens.colorNeutralStroke1}` }} />
                <Text style={{ flex: 1 }}>{r.name}</Text>
                {bad.has(r.id) && <WarningRegular style={{ color: tokens.colorPaletteDarkOrangeForeground1 }} />}
                <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>{area(r).toFixed(1)} m²</Text>
              </button>
            ))}
          </div>
          {room && <div style={{ display: 'grid', gap: 8, paddingTop: 12, borderTop: `1px solid ${tokens.colorNeutralStroke2}` }}>
            <Field label="Name"><Input value={room.name} onChange={(_, v) => set('name', v.value)} /></Field>
            <Field label="Room type"><Dropdown value={room.kind} selectedOptions={[room.kind]} onOptionSelect={(_, v) => set('kind', v.optionValue)}>{Object.keys(ROOMS).map((k) => <Option key={k}>{k}</Option>)}</Dropdown></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Field label="Width (m)"><SpinButton value={room.w} min={0.5} max={L} step={0.25} onChange={(_, d) => set('w', Math.max(0.5, +(d.value ?? d.displayValue) || room.w))} /></Field>
              <Field label="Depth (m)"><SpinButton value={room.d} min={0.5} max={W} step={0.25} onChange={(_, d) => set('d', Math.max(0.5, +(d.value ?? d.displayValue) || room.d))} /></Field>
            </div>
            <Button icon={<DeleteRegular />} onClick={() => { change((rs) => rs.filter((r) => r.id !== sel)); setSel(null); }}>Remove room</Button>
          </div>}
        </aside>

        <section style={{ minWidth: 0, minHeight: 0, background: tokens.colorNeutralBackground2, display: 'grid', placeItems: 'center', padding: 16, overflow: 'auto' }}>
          {view === 'plan' ? <>
            <svg ref={svg} viewBox={`0 0 ${PAD * 2 + L * K} ${PAD * 2 + W * K}`} style={{ width: '100%', maxWidth: PAD * 2 + L * K, height: 'auto', background: '#fff', borderRadius: 8, boxShadow: tokens.shadow4, touchAction: 'none', userSelect: 'none' }}
              onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerLeave={() => (drag.current = null)} onPointerDown={() => setSel(null)} role="img" aria-label={`Floor plan of ${st.name}`}>
              {Array.from({ length: Math.floor(L) + 1 }, (_, i) => <line key={'gx' + i} x1={px(i)} x2={px(i)} y1={px(0)} y2={px(W)} stroke="#eef0ec" />)}
              {Array.from({ length: Math.floor(W) + 1 }, (_, i) => <line key={'gy' + i} y1={px(i)} y2={px(i)} x1={px(0)} x2={px(L)} stroke="#eef0ec" />)}
              <rect x={px(0)} y={px(0)} width={L * K} height={W * K} fill="none" stroke="#1c2620" strokeWidth="4" />
              <text x={px(L / 2)} y={PAD - 12} textAnchor="middle" fontSize="12" fill="#5b665f">{L} m</text>
              <text x={PAD - 12} y={px(W / 2)} textAnchor="middle" fontSize="12" fill="#5b665f" transform={`rotate(-90 ${PAD - 12} ${px(W / 2)})`}>{W} m</text>
              {rooms.map((r) => {
                const on = r.id === sel, cx = px(r.x + r.w / 2), cy = px(r.y + r.d / 2), outdoor = ROOMS[r.kind]?.outdoor;
                return (
                  <g key={r.id}>
                    <rect x={px(r.x)} y={px(r.y)} width={r.w * K} height={r.d * K} fill={ROOMS[r.kind].color} stroke={bad.has(r.id) ? '#c2410c' : '#1c2620'} strokeWidth={outdoor ? 1.5 : 2.5} strokeDasharray={outdoor ? '6 4' : undefined}
                      style={{ cursor: 'move' }} onPointerDown={(e) => down(e, r, 'move')} />
                    {on && <rect x={px(r.x) + 2} y={px(r.y) + 2} width={r.w * K - 4} height={r.d * K - 4} fill="none" stroke={MANGO} strokeWidth="3" pointerEvents="none" />}
                    <text x={cx} y={cy - 4} textAnchor="middle" fontSize={Math.min(14, r.w * K / 8)} fontWeight="600" fill="#1c2620" pointerEvents="none">{r.name}</text>
                    <text x={cx} y={cy + 13} textAnchor="middle" fontSize={Math.min(12, r.w * K / 9)} fill="#5b665f" pointerEvents="none">{r.w} × {r.d} m · {area(r).toFixed(1)} m²</text>
                    {on && <rect x={px(r.x + r.w) - 7} y={px(r.y + r.d) - 7} width="14" height="14" rx="3" fill={MANGO} stroke="#fff" strokeWidth="2" style={{ cursor: 'nwse-resize' }} onPointerDown={(e) => down(e, r, 'size')} aria-label="Resize" />}
                  </g>
                );
              })}
              <text x={px(L / 2)} y={px(W) + 24} textAnchor="middle" fontSize="11" fill="#5b665f">Front</text>
            </svg>
            <Text size={200} style={{ color: tokens.colorNeutralForeground3, marginTop: 8 }}>Drag a room to move it; drag the mango corner to resize. Snaps to 25 cm.</Text>
          </> : <Preview rooms={rooms} L={L} W={W} H={H} />}
        </section>

        <aside style={{ borderLeft: `1px solid ${tokens.colorNeutralStroke2}`, background: tokens.colorNeutralBackground1, padding: 16, overflowY: 'auto' }}>
          <Text weight="semibold" block>Checks</Text>
          {issues.length ? issues.map((i, k) => (
            <div key={k} style={{ display: 'flex', gap: 8, padding: '8px 0', borderBottom: `1px solid ${tokens.colorNeutralStroke3}` }}>
              <WarningRegular style={{ flex: 'none', marginTop: 2, color: tokens.colorPaletteDarkOrangeForeground1 }} /><Text size={300}>{i.text}</Text>
            </div>
          )) : <Text block style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '8px 0', color: tokens.colorPaletteGreenForeground1 }}><CheckmarkCircleRegular /> Rooms fit and meet the code minimums</Text>}
          <Text size={200} block style={{ color: tokens.colorNeutralForeground3, marginTop: 6 }}>Minimum room sizes follow the National Building Code (PD 1096, Section 806). Have an architect or engineer sign off the final plans for the building permit.</Text>
          <Text weight="semibold" block style={{ marginTop: 20 }}>Rough quantities</Text>
          <dl style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 12px', margin: '8px 0 0' }}>
            {[['Enclosed floor', `${q.enclosed.toFixed(1)} m²`], ['Porch', `${q.porch.toFixed(1)} m²`], ['Floor slab', `${q.slab.toFixed(1)} m²`], ['Wall length', `${q.wallLen.toFixed(1)} m`],
              ['Wall area', `${q.wallArea.toFixed(0)} m²`], ['Hollow blocks (10 cm)', `about ${q.blocks.toLocaleString()}`]].map(([a, b]) => [<dt key={a} style={{ color: tokens.colorNeutralForeground3 }}>{a}</dt>, <dd key={a + 'v'} style={{ margin: 0, textAlign: 'right' }}>{b}</dd>])}
          </dl>
          <Text size={200} block style={{ color: tokens.colorNeutralForeground3, marginTop: 8 }}>Blocks at 12.5 per m² of wall, before subtracting doors and windows.</Text>
          <div style={{ marginTop: 16 }}><Badge appearance="tint" color={q.enclosed + q.porch > L * W + 0.01 ? 'danger' : 'informative'}>{((q.enclosed + q.porch) / (L * W) * 100).toFixed(0)}% of the footprint used</Badge></div>
        </aside>
      </div>
    </div>
  );
}

// Doll's-house 3D preview: coloured floors and walls around each room, no roof.
function Preview({ rooms, L, W, H }) {
  const host = useRef(null);
  useEffect(() => {
    const el = host.current, w = el.clientWidth, h = el.clientHeight;
    const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h); el.appendChild(r.domElement);
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#eceee8');
    const cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 500); cam.position.set(L * 1.1, Math.max(L, W) * 1.5, W * 2.1);
    const ctl = new OrbitControls(cam, r.domElement); ctl.target.set(0, 0, 0); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI / 2.1;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f85, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(10, 20, 8); scene.add(sun);
    const ox = -L / 2, oz = -W / 2, wall = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.9 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.2, W + 0.3), new THREE.MeshStandardMaterial({ color: 0xbdbbb4 })); slab.position.y = -0.1; scene.add(slab);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0xa7b39a })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.2; scene.add(ground);
    const T = 0.15;
    rooms.forEach((rm) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(rm.w - 0.02, 0.02, rm.d - 0.02), new THREE.MeshStandardMaterial({ color: ROOMS[rm.kind].color }));
      f.position.set(ox + rm.x + rm.w / 2, 0.01, oz + rm.y + rm.d / 2); scene.add(f);
      if (ROOMS[rm.kind]?.outdoor) return;
      [[rm.x + rm.w / 2, rm.y, rm.w, T], [rm.x + rm.w / 2, rm.y + rm.d, rm.w, T], [rm.x, rm.y + rm.d / 2, T, rm.d], [rm.x + rm.w, rm.y + rm.d / 2, T, rm.d]].forEach(([x, z, a, b]) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(a, H, b), wall); m.position.set(ox + x, H / 2, oz + z); scene.add(m);
      });
    });
    let raf; const loop = () => { ctl.update(); r.render(scene, cam); raf = requestAnimationFrame(loop); }; loop();
    return () => { cancelAnimationFrame(raf); ctl.dispose(); r.dispose(); el.removeChild(r.domElement); };
  }, [rooms, L, W, H]);
  return <div ref={host} style={{ width: '100%', height: '100%', minHeight: 420, borderRadius: 8, overflow: 'hidden' }} aria-label="3D preview of the floor plan" />;
}
