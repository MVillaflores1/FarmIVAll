import * as THREE from 'three';
import { TYPES, GROUPS } from '../catalog.js';
import { POULTRY_ZONE, HOUSE } from '../config/poultry.js';
import { writeDraft, save as saveLayout, getDownloads } from './storage.js';

const SNAP = 0.5;
const ROT = 15;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function inside([x, z], ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const bbox = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
});
function gap(a, b) {
  const gx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0), gz = Math.max(a.z0 - b.z1, b.z0 - a.z1, 0);
  return gx === 0 && gz === 0 ? -1 : Math.hypot(gx, gz);
}

// Select, move, rotate, resize, duplicate, delete and add anything on the farm.
export function createEditor({ camera, controls, dom, world, ring, ui, defaults, onChange, onSelect }) {
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2(), pt = new THREE.Vector3(), offset = new THREE.Vector3();
  let on = false, sel = null, drag = null, down = null;
  let dirty = false, savedAt = 0, savedWhere = '', saving = false;
  const undo = [], redo = [];

  const snap = (v) => Math.round(v / SNAP) * SNAP;
  // Every edit is kept as a browser draft; the Save button stores it for good.
  const save = () => { dirty = true; writeDraft(world.serialize(), true); status(); };
  const time = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  function status(msg, cls) {
    ui.saveStatus.className = 'savestat ' + (cls || (dirty ? 'warn' : 'ok'));
    ui.saveStatus.textContent = msg || (dirty ? 'Unsaved changes'
      : savedAt ? `Saved ${savedWhere === 'cloud' ? 'to your farm on claude.ai' : 'in this browser'} · ${time(savedAt)}` : 'No changes yet');
    ui.save.disabled = saving || !dirty;
  }
  async function doSave() {
    if (saving || !dirty) return;
    saving = true;
    status('Saving…', 'mute');
    try {
      const r = await saveLayout(world.serialize());
      dirty = false; savedAt = r.savedAt; savedWhere = r.where;
      saving = false;
      status();
    } catch (e) {
      saving = false;
      status('Couldn’t save just now. Your changes are still kept in this browser; try Save again.', 'bad');
    }
  }
  const checkpoint = () => { undo.push(JSON.stringify(world.serialize())); if (undo.length > 60) undo.shift(); redo.length = 0; syncUndo(); };
  const changed = () => { save(); refresh(); onChange(); };
  function syncUndo() { ui.undo.disabled = !undo.length; ui.redo.disabled = !redo.length; }

  function restore(json) {
    const id = sel?.id;
    world.load(JSON.parse(json));
    sel = id != null ? world.items.get(id) || null : null;
    changed(); panel();
  }

  // ---------- add menu ----------
  ui.addType.innerHTML = GROUPS.map((g) => `<optgroup label="${g}">${Object.entries(TYPES)
    .filter(([, t]) => t.group === g).map(([k, t]) => `<option value="${k}">${esc(t.label)}</option>`).join('')}</optgroup>`).join('');

  // ---------- checks + outlines ----------
  function check() {
    const solid = world.list().filter((i) => !TYPES[i.type].pooled);
    const boxes = new Map(solid.map((i) => [i.id, bbox(world.corners(i))]));
    const res = new Map();
    solid.forEach((i) => {
      const inB = world.corners(i).every((p) => inside(p, ring));
      let overlap = false, nearHouse = Infinity;
      if (!TYPES[i.type].flat) solid.forEach((j) => {
        if (j === i || TYPES[j.type].flat) return;
        const gp = gap(boxes.get(i.id), boxes.get(j.id));
        if (gp < 0) overlap = true;
        // Footprints include the roof overhang; report the gap wall to wall.
        if (i.type === 'broilerHouse' && j.type === 'broilerHouse') nearHouse = Math.min(nearHouse, gp < 0 ? gp : gp + 2 * HOUSE.overhang);
      });
      res.set(i.id, { inB, overlap, nearHouse });
    });
    return res;
  }

  function refresh() {
    const res = on ? check() : null;
    world.list().forEach((i) => {
      if (!i.outline) return;
      i.outline.visible = on && (i === sel || !TYPES[i.type].flat);
      if (!on) return;
      const r = res.get(i.id);
      const bad = !r.inB || r.overlap;
      const tight = r.nearHouse >= 0 && r.nearHouse < POULTRY_ZONE.houseGap;
      i.outline.material.color.set(bad ? 0xe0392b : tight ? 0xf2a400 : i === sel ? 0x1f6fd1 : 0xffffff);
    });
    if (sel) readout(res?.get(sel.id));
  }

  function readout(r) {
    const rows = [
      ['Position', `${sel.x.toFixed(1)} m E, ${(-sel.z).toFixed(1)} m N`, ''],
      ['Rotation', `${+(sel.ry || 0).toFixed(1)}°`, ''],
    ];
    if (r) {
      rows.push(['Inside boundary', r.inB ? 'Yes' : 'No, outside the farm', r.inB ? 'ok' : 'bad']);
      if (!TYPES[sel.type].flat) rows.push(['Overlaps', r.overlap ? 'Yes, touching another item' : 'No', r.overlap ? 'bad' : 'ok']);
      if (sel.type === 'broilerHouse' && r.nearHouse !== Infinity) {
        const t = r.nearHouse < 0 ? 'overlapping' : `${r.nearHouse.toFixed(1)} m`;
        rows.push(['Wall-to-wall gap to nearest house', `${t} (aim for ${POULTRY_ZONE.houseGap} m+)`, r.nearHouse < 0 ? 'bad' : r.nearHouse < POULTRY_ZONE.houseGap ? 'warn' : 'ok']);
      }
    } else if (sel.slot === -1) rows.push(['Note', 'Tree limit reached', 'bad']);
    ui.readout.innerHTML = rows.map(([k, v, c]) => `<dt>${k}</dt><dd class="${c}">${v}</dd>`).join('');
  }

  // ---------- selection panel ----------
  function panel() {
    ui.selected.hidden = !sel;
    ui.hint.hidden = !!sel;
    ui.hint.textContent = 'Tap anything to select it, then drag to move. Use Add to place something new where the camera is looking.';
    if (!sel) { onSelect(null); return; }
    const T = TYPES[sel.type];
    ui.selType.textContent = T.label;
    ui.name.value = world.nameOf(sel);
    const dims = sel.dims || {};
    const labels = { w: 'Length (m)', d: 'Width (m)', length: 'Length (m)', width: 'Width (m)', size: 'Size (m)' };
    ui.dims.innerHTML = Object.keys(T.dims || {}).map((k) =>
      `<label>${labels[k] || k}<input type="number" inputmode="decimal" step="0.5" min="0.5" max="500" data-k="${k}" value="${dims[k]}"></label>`).join('');
    ui.clearTrees.hidden = !!(T.pooled || T.flat);
    readout(on ? check().get(sel.id) : null);
    onSelect(sel);
  }

  function select(item) {
    sel = item;
    refresh();
    panel();
  }

  // ---------- pointer ----------
  function aim(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }

  dom.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY };
    if (!on) return;
    aim(e);
    const item = world.pick(ray, true);
    if (!item) return;
    controls.enabled = false;      // the camera stays put while an item is dragged
    if (sel !== item) select(item);
    ray.ray.intersectPlane(ground, pt);
    offset.set(item.x - pt.x, 0, item.z - pt.z);
    drag = { item, moved: false, pointer: e.pointerId };
    dom.setPointerCapture(e.pointerId);
    dom.style.cursor = 'grabbing';
  }, { capture: true });

  dom.addEventListener('pointermove', (e) => {
    if (!on) return;
    aim(e);
    if (!drag) {
      dom.style.cursor = world.pick(ray, false) ? 'grab' : '';
      return;
    }
    if (!ray.ray.intersectPlane(ground, pt)) return;
    if (!drag.moved) { checkpoint(); drag.moved = true; }
    drag.item.x = snap(pt.x + offset.x);
    drag.item.z = snap(pt.z + offset.z);
    world.move(drag.item);
    refresh();
  });

  const end = (e) => {
    const tap = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5;
    if (drag) {
      if (dom.hasPointerCapture(drag.pointer)) dom.releasePointerCapture(drag.pointer);
      controls.enabled = true;
      dom.style.cursor = 'grab';
      if (drag.moved) changed();
      drag = null;
    } else if (tap) {
      // A tap on empty ground deselects; outside edit mode a tap on an item shows what it is.
      aim(e);
      const item = world.pick(ray, on);
      if (on) select(item || null);
      else onSelect(item || null);
    }
    down = null;
  };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);

  // ---------- actions ----------
  function rotate(step) {
    if (!sel || TYPES[sel.type].pooled) return;
    checkpoint();
    sel.ry = (((sel.ry || 0) + step) % 360 + 360) % 360;
    world.move(sel);
    changed(); panel();
  }
  function remove() {
    if (!sel) return;
    checkpoint();
    world.remove(sel.id);
    sel = null;
    changed(); panel();
  }
  function duplicate() {
    if (!sel) return;
    checkpoint();
    const { type, x, z, ry, dims, name } = sel;
    const [fw] = TYPES[type].footprint(dims || {});
    const copy = world.add({ type, x: x + Math.min(fw, 40) + 4, z, ry, dims: { ...dims }, name: name ? `${name} copy` : undefined, id: undefined });
    sel = copy;
    changed(); panel();
  }
  function addNew() {
    const type = ui.addType.value;
    checkpoint();
    const t = controls.target;
    const item = world.add({ type, x: snap(t.x), z: snap(t.z), ry: 0, id: undefined });
    if (!on) api.setOn(true);
    select(item);
    changed();
  }
  function clearTrees() {
    if (!sel) return;
    const poly = world.corners(sel);
    const doomed = world.list('tree').filter((t) => inside([t.x, t.z], poly));
    if (!doomed.length) { ui.hint.hidden = false; ui.hint.textContent = 'No trees under this item.'; return; }
    checkpoint();
    doomed.forEach((t) => world.remove(t.id));
    changed();
  }

  ui.rotL.addEventListener('click', () => rotate(ROT));
  ui.rotR.addEventListener('click', () => rotate(-ROT));
  ui.rot90.addEventListener('click', () => rotate(90));
  ui.del.addEventListener('click', remove);
  ui.dup.addEventListener('click', duplicate);
  ui.add.addEventListener('click', addNew);
  ui.clearTrees.addEventListener('click', clearTrees);
  ui.undo.addEventListener('click', () => { if (undo.length) { redo.push(JSON.stringify(world.serialize())); restore(undo.pop()); syncUndo(); } });
  ui.redo.addEventListener('click', () => { if (redo.length) { undo.push(JSON.stringify(world.serialize())); restore(redo.pop()); syncUndo(); } });
  ui.reset.addEventListener('click', () => {
    checkpoint();
    sel = null;
    world.load(defaults());
    save();
    refresh(); onChange(); panel();
  });
  ui.save.addEventListener('click', doSave);
  getDownloads().then((dl) => {
    if (!dl) return;
    ui.download.hidden = false;
    ui.download.addEventListener('click', async () => {
      try {
        await dl.save({ filename: 'farm-layout.json', data: JSON.stringify(world.serialize()) });
        status('Layout file downloaded', 'ok');
      } catch (e) {
        if (e?.code !== 'declined') status('Couldn’t download the file here. Use Copy layout instead.', 'bad');
      }
      setTimeout(() => status(), 3000);
    });
  });
  ui.copy.addEventListener('click', async () => {
    const txt = JSON.stringify(world.serialize());
    ui.out.value = txt;
    ui.out.hidden = false;
    try { await navigator.clipboard.writeText(txt); ui.copy.textContent = 'Copied'; } catch (e) { ui.copy.textContent = 'Copy from the box'; ui.out.select(); }
    setTimeout(() => (ui.copy.textContent = 'Copy layout'), 2000);
  });
  ui.name.addEventListener('change', () => {
    if (!sel) return;
    checkpoint();
    const v = ui.name.value.trim();
    sel.name = v && v !== TYPES[sel.type].label ? v : undefined;
    changed(); panel();
  });
  ui.dims.addEventListener('change', (e) => {
    const k = e.target.dataset.k;
    if (!sel || !k) return;
    const v = Math.min(500, Math.max(0.5, parseFloat(e.target.value)));
    if (!Number.isFinite(v)) { e.target.value = sel.dims[k]; return; }
    checkpoint();
    sel.dims = { ...sel.dims, [k]: v };
    world.rebuild(sel);
    changed(); panel();
  });

  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(); return; }
    if (!on || e.target.closest?.('input,textarea,select')) return;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? ui.redo : ui.undo).click(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); ui.redo.click(); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); }
    if (e.key === 'r' || e.key === 'R') rotate(e.shiftKey ? -ROT : ROT);
    if (e.key === 'Escape') select(null);
  });

  const api = {
    setOn(v) {
      on = v;
      ui.tools.hidden = !v;
      ui.toggle.setAttribute('aria-pressed', v);
      document.body.classList.toggle('editing', v);
      ui.toggle.closest('aside')?.scrollTo({ top: 0 });
      if (!v) { dom.style.cursor = ''; sel = null; panel(); }
      refresh();
      onChange();
    },
    get on() { return on; },
    get selected() { return sel; },
    get dirty() { return dirty; },
    // Called after loading: where the layout came from and whether it has unsaved edits.
    setSaved({ isDirty, at, where }) { dirty = isDirty; savedAt = at || 0; savedWhere = where || ''; status(); },
    refresh,
  };
  syncUndo();
  status();
  return api;
}
