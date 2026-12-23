// One building model for the whole app: the design tool's 3D view and the site plan both draw a structure from here,
// so a building looks the same wherever it appears. Plain JS (no React) so the map can use it too.
import * as THREE from 'three';
import { drawEquipment } from './equipment.js';

// Room kinds, their plan colours, and the National Building Code (PD 1096, Sec. 806) minimums where they apply.
export const ROOMS = {
  Bedroom: { color: '#dbe8f5', min: [6, 2], light: true }, 'Living and dining': { color: '#f3ead7', min: [6, 2], light: true }, Kitchen: { color: '#f8dfcf', min: [3, 1.5], light: true },
  'Toilet and bath': { color: '#d6efef', min: [1.2, 0.9] }, Office: { color: '#e6e1f3', min: [6, 2], light: true }, Hallway: { color: '#f1efe6' }, Storage: { color: '#e9e9e4' },
  Laundry: { color: '#e3eedd' }, Porch: { color: '#eef3e6', outdoor: true },
};
export const T = 0.15;                     // wall thickness, m
export const DOOR_H = 2.1, SILL = 0.9, WIN_H = 1.2;
export const oH = (o) => o.height ?? (o.type === 'door' ? DOOR_H : WIN_H), oSill = (o) => o.sill ?? SILL;
export const outdoor = (r) => !!ROOMS[r.kind]?.outdoor;
export const roomSides = (r) => [
  { side: 'N', axis: 'h', c: r.y, a: r.x, b: r.x + r.w }, { side: 'S', axis: 'h', c: r.y + r.d, a: r.x, b: r.x + r.w },
  { side: 'W', axis: 'v', c: r.x, a: r.y, b: r.y + r.d }, { side: 'E', axis: 'v', c: r.x + r.w, a: r.y, b: r.y + r.d },
];
export function absOpening(o, rooms) {
  const r = rooms.find((x) => x.id === o.room); if (!r) return null;
  const s = roomSides(r).find((x) => x.side === o.side);
  const inward = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[o.side];
  return { ...o, axis: s.axis, c: s.c, a: s.a + o.pos, b: s.a + o.pos + o.width, inward };
}
export const WALL_KINDS = ['Concrete hollow blocks', 'Steel mesh', 'Wood or bamboo slats', 'Open sides with curtains', 'None'];
export const wallKey = (roomId, side) => `${roomId}:${side}`;
export const wv = (walls, roomId, side) => { const v = walls?.[wallKey(roomId, side)]; return typeof v === 'string' ? { m: v } : v || {}; };
export const wallKind = (walls, def, roomId, side) => wv(walls, roomId, side).m || (WALL_KINDS.includes(def) ? def : 'Concrete hollow blocks');
export const wallHt = (walls, roomId, side, H) => Math.min(H, wv(walls, roomId, side).h ?? H);
export const wallTh = (walls, roomId, side) => wv(walls, roomId, side).t ?? T;
export const ROOF0 = { pitch: 22, over: 0.6, color: '#9a4a35' }, FLOOR0 = { elev: 0, thick: 0.2 };
export const onSide = (s, o) => o && o.axis === s.axis && Math.abs(o.c - s.c) < 0.02 && o.a < s.b - 0.01 && o.b > s.a + 0.01;

let TEX = null;
export function wallTextures() {
  if (TEX) return TEX;
  const mk = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
  TEX = {
    mesh: mk((g) => { g.strokeStyle = '#39424a'; g.lineWidth = 8; g.strokeRect(0, 0, 64, 64); }),
    slats: mk((g) => { g.fillStyle = '#a9743f'; g.fillRect(0, 0, 46, 64); g.fillStyle = '#7d5226'; g.fillRect(42, 0, 4, 64); }),
  };
  return TEX;
}

// Builds the model into group `g`, centred on the origin with the floor top at y = 0 and length along X.
// `sel` highlights a selection and `snap` draws the snap grid (design tool only); `clip` holds section-cut planes.
export function buildDesignModel(g, { rooms, abs, L, W, H, roof, walls, defWall, roofP, floorP, sel = null, snap = null, clip = [], equipment = [] }) {
    const M = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, clippingPlanes: clip, ...extra });
    const wallM = M(0xf4f2ec), lineM = new THREE.LineBasicMaterial({ color: 0x2b3a33, clippingPlanes: clip }), glassM = M(0x9cc7e6, { transparent: true, opacity: 0.45 });
    const curtainM = M(0x7fb2de, { transparent: true, opacity: 0.4, side: THREE.DoubleSide }), pickLine = new THREE.LineBasicMaterial({ color: 0xe8a317, clippingPlanes: clip });
    const texM = (kind, len, h) => {
      const tx = wallTextures()[kind].clone(); tx.needsUpdate = true;
      tx.repeat.set(Math.max(1, Math.round(len / (kind === 'mesh' ? 0.15 : 0.12))), kind === 'mesh' ? Math.max(1, Math.round(h / 0.15)) : 1);
      return new THREE.MeshStandardMaterial({ map: tx, transparent: true, side: THREE.DoubleSide, roughness: 0.8, clippingPlanes: clip, ...(kind === 'mesh' ? { alphaTest: 0.04, depthWrite: false } : { alphaTest: 0.35 }) });
    };
    const doorM = M(0xb48a5c), steelM = M(0x8d979e, { roughness: 0.5, metalness: 0.4 }), pickM = M(0xe8a317), selRoom = sel?.t === 'room' ? sel.id : null, selOpen = sel?.t === 'opening' ? sel.id : null;
    const box = (w, h, d, x, y, z, mat, edges = true) => {
      const geo = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m);
      if (edges === 'pick') { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), pickLine); e.position.copy(m.position); g.add(e); m.visible = false; m.userData.skip = true; }
      else if (edges) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineM); e.position.copy(m.position); g.add(e); }
    };
    const ox = -L / 2, oz = -W / 2;
    box(L + 0.3, floorP.thick, W + 0.3, 0, -floorP.thick / 2, 0, M(0xbdbbb4));
    if (snap) {   // the snap grid, drawn on the floor (never finer than 25 cm so it stays readable)
      const gs = Math.max(0.25, snap.step), pts = [];
      for (let x = 0; x <= L + 1e-6; x += gs) pts.push(ox + x, 0.03, oz, ox + x, 0.03, oz + W);
      for (let z = 0; z <= W + 1e-6; z += gs) pts.push(ox, 0.03, oz + z, ox + L, 0.03, oz + z);
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      g.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0x2b3a33, transparent: true, opacity: 0.16, clippingPlanes: clip })));
      const cp = [ox + L / 2, 0.035, oz, ox + L / 2, 0.035, oz + W, ox, 0.035, oz + W / 2, ox + L, 0.035, oz + W / 2];   // the building's centre lines
      const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
      const cl = new THREE.LineSegments(cg, new THREE.LineDashedMaterial({ color: 0xc98a06, dashSize: 0.3, gapSize: 0.15, clippingPlanes: clip })); cl.computeLineDistances(); g.add(cl);
    }
    if (floorP.elev >= 0.3) {   // raised floor: posts down to the ground
      const nx = Math.max(1, Math.ceil(L / 2.5)), nz = Math.max(1, Math.ceil(W / 2.5)), ph = floorP.elev - floorP.thick;
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) box(0.15, ph, 0.15, ox + (L * i) / nx, -floorP.thick - ph / 2, oz + (W * j) / nz, wallM);
    }
    rooms.forEach((r) => {
      box(r.w - 0.04, 0.02, r.d - 0.04, ox + r.x + r.w / 2, 0.011, oz + r.y + r.d / 2, M(r.id === selRoom ? 0xf3cf7a : ROOMS[r.kind].color), false);
      if (outdoor(r)) {
        [[r.x + 0.1, r.y + 0.1], [r.x + r.w - 0.1, r.y + 0.1], [r.x + 0.1, r.y + r.d - 0.1], [r.x + r.w - 0.1, r.y + r.d - 0.1]].forEach(([x, z]) => box(0.12, H, 0.12, ox + x, H / 2, oz + z, wallM));
        return;
      }
      roomSides(r).forEach((s) => {
        const holes = abs.filter((o) => onSide(s, o)).map((o) => ({ a: Math.max(o.a, s.a), b: Math.min(o.b, s.b), type: o.type, on: o.id === selOpen, hh: Math.min(oH(o), H), sill: oSill(o), style: o.style || 'Single swing', mat: o.mat || 'Wood', dir: s.axis === 'h' ? o.inward[1] : o.inward[0] })).sort((p, q2) => p.a - q2.a);
        const kind = r.id === '__shell' ? wallKind({}, defWall) : wallKind(walls, defWall, r.id, s.side);
        const wH = r.id === '__shell' ? H : wallHt(walls, r.id, s.side, H), wT = r.id === '__shell' ? T : wallTh(walls, r.id, s.side);
        const put = (len, mid, y0, y1, mat, thick, edges, off = 0) => {
          if (y1 - y0 < 0.01) return; const y = (y0 + y1) / 2;
          if (s.axis === 'h') box(len, y1 - y0, thick, ox + mid, y, oz + s.c + off, mat, edges); else box(thick, y1 - y0, len, ox + s.c + off, y, oz + mid, mat, edges);
        };
        // A solid stretch of wall, drawn in this wall's material. `mat` is given for glass and door leaves.
        const piece = (a, b, y0, y1, ea, eb, mat, thick = T, off = 0) => {
          if (b - a < 0.01 || y1 - y0 < 0.01) return;
          const a2 = a - (ea ? T / 2 : 0), b2 = b + (eb ? T / 2 : 0), len = b2 - a2, mid = (a2 + b2) / 2;
          if (kind === 'None') return;   // an open side has no wall, door leaf or glass
          if (mat) { put(len, mid, y0, y1, mat, thick, true, off); return; }
          if (kind === 'Steel mesh') put(len, mid, y0, y1, texM('mesh', len, y1 - y0), 0.04, false);
          else if (kind === 'Wood or bamboo slats') put(len, mid, y0, y1, texM('slats', len, y1 - y0), 0.05, false);
          else if (kind === 'Open sides with curtains') { put(len, mid, y0, Math.min(y1, 0.6), wallM, wT, true); put(len, mid, Math.max(y0, 0.6), y1, curtainM, 0.02, false); }
          else put(len, mid, y0, y1, wallM, wT, true);
        };
        if (sel?.t === 'wall' && sel.room === r.id && sel.side === s.side) put(s.b - s.a + T + 0.06, (s.a + s.b) / 2, 0, wH + 0.03, wallM, wT + 0.08, 'pick');
        if (kind !== 'Concrete hollow blocks' && kind !== 'Open sides with curtains') [s.a, s.b].forEach((e) => put(0.1, e, 0, wH, wallM, 0.1, true));   // end posts
        let at = s.a;
        holes.forEach((h) => {
          piece(at, h.a, 0, wH, at === s.a, false); h.hh = Math.min(h.hh, wH);
          if (h.type === 'door') {
            piece(h.a, h.b, h.hh, wH);
            const lm = h.on ? pickM : h.mat === 'Steel' ? steelM : h.mat === 'Glass' ? glassM : h.mat === 'Steel mesh' ? texM('mesh', h.b - h.a, h.hh) : doorM, mid = (h.a + h.b) / 2;
            if (h.style === 'Double swing') { piece(h.a + 0.03, mid - 0.012, 0, h.hh, false, false, lm, 0.05); piece(mid + 0.012, h.b - 0.03, 0, h.hh, false, false, lm, 0.05); }
            else if (h.style === 'Sliding') { piece(h.a - 0.03, h.b + 0.03, 0, h.hh, false, false, lm, 0.05, h.dir * 0.13); piece(h.a - 0.1, h.b + 0.1, h.hh, Math.min(wH, h.hh + 0.08), false, false, steelM, 0.07, h.dir * 0.13); }
            else if (h.style === 'Roll-up') { piece(h.a + 0.03, h.b - 0.03, 0, h.hh, false, false, h.on ? pickM : h.mat === 'Wood' ? steelM : lm, 0.04); piece(h.a, h.b, Math.max(0, h.hh - 0.02), Math.min(wH, h.hh + 0.28), false, false, steelM, 0.26, h.dir * 0.2); }
            else if (h.style !== 'Open doorway') piece(h.a + 0.03, h.b - 0.03, 0, h.hh, false, false, lm, 0.05);
          } else {
            const top = Math.min(wH, h.sill + h.hh);
            piece(h.a, h.b, 0, Math.min(h.sill, wH)); piece(h.a, h.b, top, wH); piece(h.a, h.b, h.sill, top, false, false, h.on ? pickM : glassM, 0.03);
          }
          at = Math.max(at, h.b);
        });
        piece(at, s.b, 0, wH, at === s.a, true);
      });
    });
    if (equipment.length) drawEquipment(g, equipment, { L, W, H, clip, selId: sel?.t === 'equip' ? sel.id : null });
    if (roof !== 'None') {
      const o = roofP.over, tan = Math.tan((roofP.pitch * Math.PI) / 180), sh = new THREE.Shape();
      if (roof === 'Gable') { sh.moveTo(-W / 2 - o, H); sh.lineTo(W / 2 + o, H); sh.lineTo(0, H + (W / 2 + o) * tan); }
      else { sh.moveTo(-W / 2 - o, H); sh.lineTo(W / 2 + o, H); sh.lineTo(W / 2 + o, H + 0.12); sh.lineTo(-W / 2 - o, H + 0.12 + (W + 2 * o) * tan); }
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: L + 2 * o, bevelEnabled: false }); geo.rotateY(Math.PI / 2); geo.translate(-(L / 2 + o), 0, 0);
      const roofMesh = new THREE.Mesh(geo, M(sel?.t === 'roof' ? 0xe8a317 : roofP.color, { side: THREE.DoubleSide })); roofMesh.userData.roof = true; g.add(roofMesh);
      g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineM));
    }
}

const r2 = (v) => +v.toFixed(2);
// A sensible first set of doors and windows: every room reachable from the living room or hall, windows on outside walls.
export function autoOpenings(rooms) {
  const out = []; let n = 0;
  const add = (type, r, side, pos, width) => out.push({ id: `${type[0]}${++n}-${Math.random().toString(36).slice(2, 6)}`, type, room: r.id, side, pos: r2(Math.max(0.05, pos)), width });
  const inside = rooms.filter((r) => !outdoor(r));
  if (!inside.length) return out;
  const shared = (r, b) => {
    for (const s of roomSides(r)) for (const t of roomSides(b)) {
      if (s.axis === t.axis && s.side !== t.side && Math.abs(s.c - t.c) < 0.02) { const a = Math.max(s.a, t.a), e = Math.min(s.b, t.b); if (e - a >= 0.9) return { side: s.side, a: a - s.a, len: e - a }; }
    }
    return null;
  };
  const exterior = (r, s) => {
    const m = (s.a + s.b) / 2, d = 0.1, [px, py] = s.axis === 'h' ? [m, s.c + (s.side === 'N' ? -d : d)] : [s.c + (s.side === 'W' ? -d : d), m];
    return !inside.some((b) => b !== r && px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.d);
  };
  const hub = inside.find((r) => r.kind === 'Living and dining') || inside.find((r) => r.kind === 'Hallway') || [...inside].sort((a, b) => area(b) - area(a))[0];
  const prio = (r) => (['Living and dining', 'Hallway'].includes(r.kind) ? 0 : r.kind === 'Bedroom' ? 2 : r.kind === 'Toilet and bath' ? 3 : 1);
  const dw = (r) => (r.kind === 'Toilet and bath' ? 0.7 : 0.8);
  const done = new Set([hub.id]);
  for (;;) {
    let best = null;
    inside.filter((r) => !done.has(r.id)).forEach((r) => inside.filter((b) => done.has(b.id)).forEach((b) => {
      const sh = shared(r, b); if (!sh) return;
      const score = prio(b) * 10 + prio(r);
      if (!best || score < best.score) best = { r, sh, score };
    }));
    if (!best) break;
    const w = dw(best.r); add('door', best.r, best.sh.side, best.sh.a + (best.sh.len - w) / 2, w); done.add(best.r.id);
  }
  const entry = (r) => {
    const porch = rooms.filter(outdoor).map((p) => shared(r, p)).find(Boolean);
    if (porch) { add('door', r, porch.side, porch.a + (porch.len - 0.9) / 2, 0.9); return; }
    const s = ['S', 'E', 'W', 'N'].map((k) => roomSides(r).find((x) => x.side === k)).find((x) => x.b - x.a >= 1.2 && exterior(r, x));
    if (s) add('door', r, s.side, (s.b - s.a - 0.9) / 2, 0.9);
  };
  entry(hub); inside.filter((r) => !done.has(r.id)).forEach(entry);
  inside.forEach((r) => {
    const want = { Bedroom: 1.2, 'Living and dining': 1.5, Kitchen: 1.0, Office: 1.2, 'Toilet and bath': 0.6, Laundry: 0.8 }[r.kind]; if (!want) return;
    let count = 0;
    roomSides(r).forEach((s) => {
      const len = s.b - s.a;
      if (len < want + 0.6 || !exterior(r, s) || out.some((o) => o.room === r.id && o.side === s.side)) return;
      if (r.kind === 'Toilet and bath' && count) return;
      add('window', r, s.side, (len - want) / 2, want); count++;
    });
  });
  return out;
}

// ---------- one structure, one design ----------
// What a structure looks like when nothing has been drawn for it yet, by type.
const TYPE_DESIGN = {
  broilerHouse: { wallH: 2.4, roof: 'Gable', roofP: { color: '#aeb6bb' }, floorP: { elev: 1.2 } },
  piggery: { wallH: 2.2, roofP: { color: '#aeb6bb' } },
  feedStore: { wallH: 3.2, roofP: { color: '#aeb6bb' } },
  compostShed: { wallH: 2.6, roofP: { color: '#aeb6bb' } },
  pumpHouse: { wallH: 2.2, roofP: { color: '#aeb6bb' } },
};
// The full design of a structure: what was saved in the design tool, with type defaults for the rest.
// The design tool starts from this and the site plan draws from it, so the two always agree.
export function resolveDesign(st) {
  const d = st.design || {}, t = TYPE_DESIGN[st.type] || {}, dims = st.dims || {};
  const rooms = (d.rooms || []).map((r) => ({ ...r }));
  return {
    L: dims.length || 9, W: dims.width || 7,
    H: d.wallH || t.wallH || 2.7,
    roof: d.roof || (st.mat?.roof === 'None' ? 'None' : t.roof || 'Gable'),
    rooms, openings: d.openings ? d.openings.map((o) => ({ ...o })) : autoOpenings(rooms),
    walls: { ...(d.walls || {}) }, defWall: st.mat?.walls, equipment: (d.equipment || []).map((e) => ({ ...e })),
    roofP: { ...ROOF0, ...(t.roofP || {}), ...(d.roofP || {}) },
    // A house chosen as "litter floor on the ground" starts on the ground, not on posts.
    floorP: { ...FLOOR0, ...(t.floorP || {}), ...(/on the ground/i.test(st.spec?.style || '') ? { elev: 0 } : {}), ...(d.floorP || {}) },
  };
}
// Everything buildDesignModel needs, from a resolved design. An undivided building gets its outside walls.
export function modelOf(rd) {
  const shell = !rd.rooms.some((r) => !outdoor(r));
  const rise = rd.roof === 'None' ? 0 : (rd.roof === 'Gable' ? rd.W / 2 + rd.roofP.over : rd.W + 2 * rd.roofP.over) * Math.tan((rd.roofP.pitch * Math.PI) / 180);
  return { ...rd, rooms: shell ? [...rd.rooms, { id: '__shell', kind: 'Storage', x: 0, y: 0, w: rd.L, d: rd.W }] : rd.rooms,
    abs: rd.openings.map((o) => absOpening(o, rd.rooms)).filter(Boolean), top: rd.floorP.elev + rd.H + rise };
}

// Which structure a map item shows. Items placed from the workspace carry the structure's id; the starting layout matches by name.
export const DESIGNED_ITEMS = ['building', 'feedStore', 'guardhouse', 'compostShed', 'pumpHouse', 'batteryRoom', 'generator', 'cattleShed', 'piggery', 'broilerHouse'];
const ALIAS = { 'guardhouse / quarters': 'guardhouse', 'manure / compost shed': 'compost shed' };
const norm = (s) => String(s || '').trim().toLowerCase();
export function structureOf(item, structures) {
  if (item.structureId) { const s = structures.find((x) => x.id === item.structureId); if (s) return s; }
  const n = norm(item.name); if (!n) return null;
  // Starting-layout items carry no id: match the structure's name, or its id (the name it was created with) once it has been renamed.
  const slug = (v) => String(v || '').replace(/\W+/g, '-').toLowerCase();
  return structures.find((x) => norm(x.name) === n || norm(x.name) === ALIAS[n]) || structures.find((x) => x.id === slug(n) || x.id === slug(ALIAS[n])) || null;
}
