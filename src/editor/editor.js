import * as THREE from 'three';
import { TYPES } from '../catalog.js';
import { POULTRY_ZONE, HOUSE } from '../config/poultry.js';
import { STATUSES, PHASES, statusOf } from '../plan.js';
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

// Select (tap, Shift+tap, drag a box), move, rotate, resize, duplicate, delete and add anything on
// the farm, and record each item's project status, phase, cost and notes.
export function createEditor({ camera, controls, dom, stage, world, ring, ui, defaults, onChange, onSelect, onSelection = () => {}, busy = () => false }) {
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2(), pt = new THREE.Vector3(), proj = new THREE.Vector3();
  let on = false, sel = [], drag = null, box = null, down = null;
  let dirty = false, savedAt = 0, savedWhere = '', saving = false;
  const undo = [], redo = [];
  const savedButtons = { ...controls.mouseButtons };

  const snap = (v) => Math.round(v / SNAP) * SNAP;
  const one = () => (sel.length === 1 ? sel[0] : null);
  const isSel = (i) => sel.includes(i);

  // ---------- saving ----------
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

  // ---------- history ----------
  const checkpoint = () => { undo.push(JSON.stringify(world.serialize())); if (undo.length > 60) undo.shift(); redo.length = 0; syncUndo(); };
  const changed = () => { save(); refresh(); onChange(); };
  function syncUndo() { ui.undo.disabled = !undo.length; ui.redo.disabled = !redo.length; }
  function restore(json) {
    const ids = sel.map((i) => i.id);
    world.load(JSON.parse(json));
    setSel(ids.map((id) => world.items.get(id)).filter(Boolean));
    changed();
  }

  // ---------- menus ----------
  const statusOpts = STATUSES.map((s) => `<option value="${s.key}">${s.label}</option>`).join('');
  const phaseOpts = PHASES.map((p) => `<option value="${p.key}">${p.label}</option>`).join('');
  ui.status.innerHTML = statusOpts;
  ui.phase.innerHTML = phaseOpts;
  ui.mStatus.innerHTML = `<option value="">Set status…</option>${statusOpts}`;
  ui.mPhase.innerHTML = `<option value="">Set phase…</option>${phaseOpts}`;

  // ---------- checks + outlines ----------
  function check() {
    const solid = world.list().filter((i) => !TYPES[i.type].pooled && i.group?.visible !== false);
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
      i.outline.visible = on && (isSel(i) || !TYPES[i.type].flat);
      if (!on) return;
      const r = res.get(i.id);
      if (!r) { i.outline.visible = false; return; }
      const bad = !r.inB || r.overlap;
      const tight = r.nearHouse >= 0 && r.nearHouse < POULTRY_ZONE.houseGap;
      i.outline.material.color.set(bad ? 0xe0392b : tight ? 0xf2a400 : isSel(i) ? 0x1f6fd1 : 0xffffff);
    });
    if (one()) readout(res?.get(one().id));
    else if (sel.length > 1) multiReadout(res);
  }

  function readout(r) {
    const s = one();
    const rows = [
      ['Position', `${s.x.toFixed(1)} m E, ${(-s.z).toFixed(1)} m N`, ''],
      ['Rotation', `${+(s.ry || 0).toFixed(1)}°`, ''],
    ];
    if (r) {
      rows.push(['Inside boundary', r.inB ? 'Yes' : 'No, outside the farm', r.inB ? 'ok' : 'bad']);
      if (!TYPES[s.type].flat) rows.push(['Overlaps', r.overlap ? 'Yes, touching another item' : 'No', r.overlap ? 'bad' : 'ok']);
      if (s.type === 'broilerHouse' && r.nearHouse !== Infinity) {
        const t = r.nearHouse < 0 ? 'overlapping' : `${r.nearHouse.toFixed(1)} m`;
        rows.push(['Wall-to-wall gap to nearest house', `${t} (aim for ${POULTRY_ZONE.houseGap} m+)`, r.nearHouse < 0 ? 'bad' : r.nearHouse < POULTRY_ZONE.houseGap ? 'warn' : 'ok']);
      }
    } else if (s.slot === -1) rows.push(['Note', 'Tree limit reached', 'bad']);
    ui.readout.innerHTML = rows.map(([k, v, c]) => `<dt>${k}</dt><dd class="${c}">${v}</dd>`).join('');
  }

  function multiReadout(res) {
    const counts = {};
    sel.forEach((i) => { const l = TYPES[i.type].label; counts[l] = (counts[l] || 0) + 1; });
    const out = res ? sel.filter((i) => res.get(i.id) && !res.get(i.id).inB).length : 0;
    const clash = res ? sel.filter((i) => res.get(i.id)?.overlap).length : 0;
    ui.multiList.innerHTML = Object.entries(counts).sort((a, b) => b[1] - a[1])
      .map(([l, n]) => `<li>${n} × ${esc(l)}</li>`).join('');
    const rows = [];
    if (out) rows.push(['Outside boundary', `${out} item${out > 1 ? 's' : ''}`, 'bad']);
    if (clash) rows.push(['Overlapping', `${clash} item${clash > 1 ? 's' : ''}`, 'bad']);
    if (!out && !clash) rows.push(['Checks', 'All inside the boundary, no overlaps', 'ok']);
    ui.multiReadout.innerHTML = rows.map(([k, v, c]) => `<dt>${k}</dt><dd class="${c}">${v}</dd>`).join('');
  }

  // ---------- selection ----------
  function setSel(list) {
    sel.forEach((i) => world.highlight(i, false));
    sel = [...new Set(list)].filter((i) => world.items.has(i.id));
    sel.forEach((i) => world.highlight(i, true));
    refresh();
    panel();
  }

  function panel() {
    const n = sel.length, s = one();
    onSelection(n);
    ui.hint.hidden = n > 0;
    ui.actions.hidden = n === 0;
    ui.selected.hidden = !s;
    ui.multi.hidden = n < 2;
    const anySolid = sel.some((i) => !TYPES[i.type].pooled && !TYPES[i.type].flat);
    ui.clearTrees.hidden = !anySolid;
    [ui.rotL, ui.rotR, ui.rot90].forEach((b) => (b.disabled = !(n > 1 || (s && !TYPES[s.type].pooled))));
    if (n >= 2) {
      ui.multiTitle.textContent = `${n} items selected`;
      ui.mStatus.value = ''; ui.mPhase.value = '';
      const cost = sel.reduce((t, i) => t + (+i.cost || 0), 0);
      ui.multiCost.textContent = cost ? `Cost of selection: ₱${Math.round(cost).toLocaleString('en-PH')}` : '';
      onSelect(null);
      return;
    }
    if (!s) { onSelect(null); return; }
    const T = TYPES[s.type];
    ui.selected.classList.toggle('is-zone', s.type === 'zone');
    ui.selType.textContent = T.label;
    ui.name.value = world.nameOf(s);
    const dims = s.dims || {};
    const labels = { w: 'Length (m)', d: 'Width (m)', length: 'Length (m)', width: 'Width (m)', size: 'Size (m)' };
    ui.dims.innerHTML = Object.keys(T.dims || {}).map((k) =>
      `<label>${labels[k] || k}<input type="number" inputmode="decimal" step="0.5" min="0.5" max="500" data-k="${k}" value="${dims[k]}"></label>`).join('');
    ui.status.value = statusOf(s);
    ui.phase.value = String(s.phase || 1);
    ui.phase.disabled = statusOf(s) === 'existing';
    ui.cost.value = s.cost ?? '';
    ui.notes.value = s.notes ?? '';
    readout(on ? check().get(s.id) : null);
    onSelect(s);
  }

  // ---------- pointer ----------
  function aim(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  const groundAt = (e) => { aim(e); return ray.ray.intersectPlane(ground, pt) ? pt.clone() : null; };
  // Zones are only grabbed once selected, so clicks inside a zone still reach the ground and items.
  const pickVisible = (withTrees) => {
    const i = world.pick(ray, withTrees, (x) => x.type !== 'zone' || isSel(x));
    return i && i.group?.visible === false ? null : i;
  };

  dom.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || busy()) return;
    down = { x: e.clientX, y: e.clientY };
    if (!on) return;
    aim(e);
    const item = pickVisible(true);
    controls.enabled = false;        // while editing, a left-drag moves items or draws a selection box
    dom.setPointerCapture(e.pointerId);
    if (item) {
      if (e.shiftKey) { setSel(isSel(item) ? sel.filter((i) => i !== item) : [...sel, item]); drag = null; return; }
      if (!isSel(item)) setSel([item]);
      drag = { start: groundAt(e), from: sel.map((i) => [i, i.x, i.z]), moved: false };
      dom.style.cursor = 'grabbing';
    } else {
      const r = stage.getBoundingClientRect();
      box = { x0: e.clientX - r.left, y0: e.clientY - r.top, add: e.shiftKey };
      ui.box.style.cssText = `left:${box.x0}px;top:${box.y0}px;width:0;height:0`;
      ui.box.hidden = false;
    }
  }, { capture: true });

  dom.addEventListener('pointermove', (e) => {
    if (!on || busy()) return;
    if (box) {
      const r = stage.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      Object.assign(box, { x1: x, y1: y });
      ui.box.style.cssText = `left:${Math.min(box.x0, x)}px;top:${Math.min(box.y0, y)}px;width:${Math.abs(x - box.x0)}px;height:${Math.abs(y - box.y0)}px`;
      return;
    }
    if (!drag) {
      aim(e);
      dom.style.cursor = pickVisible(false) ? 'grab' : 'crosshair';
      return;
    }
    const p = groundAt(e);
    if (!p || !drag.start) return;
    if (!drag.moved) { checkpoint(); drag.moved = true; }
    const dx = snap(p.x - drag.start.x), dz = snap(p.z - drag.start.z);
    drag.from.forEach(([i, x, z]) => { i.x = x + dx; i.z = z + dz; world.move(i); });
    refresh();
  });

  function finishBox() {
    const r = stage.getBoundingClientRect(), w = r.width, h = r.height;
    const x0 = Math.min(box.x0, box.x1 ?? box.x0), x1 = Math.max(box.x0, box.x1 ?? box.x0);
    const y0 = Math.min(box.y0, box.y1 ?? box.y0), y1 = Math.max(box.y0, box.y1 ?? box.y0);
    if (x1 - x0 < 4 && y1 - y0 < 4) return null;          // too small: treat as a tap
    const trees = ui.boxTrees.checked;
    return world.list().filter((i) => {
      if (TYPES[i.type].pooled && !trees) return false;
      if (i.type === 'zone' || i.group?.visible === false) return false;
      proj.set(i.x, 0.5, i.z).project(camera);
      if (proj.z > 1) return false;
      const sx = (proj.x * 0.5 + 0.5) * w, sy = (-proj.y * 0.5 + 0.5) * h;
      return sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1;
    });
  }

  const end = (e) => {
    if (busy()) { down = null; return; }
    const tap = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5;
    if (on) {
      if (dom.hasPointerCapture(e.pointerId)) dom.releasePointerCapture(e.pointerId);
      controls.enabled = true;
    }
    if (box) {
      const got = finishBox();
      ui.box.hidden = true;
      const add = box.add;
      box = null;
      if (got) setSel(add ? [...sel, ...got] : got);
      else if (tap && !add) setSel([]);
    } else if (drag) {
      dom.style.cursor = 'grab';
      if (drag.moved) changed();
      drag = null;
    } else if (tap && !on) {
      // Outside edit mode a tap on an item shows what it is.
      aim(e);
      onSelect(pickVisible(false) || null);
    }
    down = null;
  };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);

  // ---------- actions ----------
  function rotate(step) {
    if (!sel.length) return;
    checkpoint();
    const a = THREE.MathUtils.degToRad(step), c = Math.cos(a), s = Math.sin(a);
    const cx = sel.reduce((t, i) => t + i.x, 0) / sel.length, cz = sel.reduce((t, i) => t + i.z, 0) / sel.length;
    sel.forEach((i) => {
      if (sel.length > 1) {   // turn the whole group about its center
        const x = i.x - cx, z = i.z - cz;
        i.x = cx + x * c + z * s;
        i.z = cz - x * s + z * c;
      }
      if (!TYPES[i.type].pooled) i.ry = (((i.ry || 0) + step) % 360 + 360) % 360;
      world.move(i);
    });
    changed(); panel();
  }
  function remove() {
    if (!sel.length) return;
    checkpoint();
    sel.forEach((i) => world.remove(i.id));
    sel = [];
    changed(); panel();
  }
  function duplicate() {
    if (!sel.length) return;
    checkpoint();
    // Copies go just past the selection's east edge so they don't sit on top of the originals.
    const xs = sel.flatMap((i) => world.corners(i).map((p) => p[0]));
    const span = Math.max(...xs) - Math.min(...xs);
    const shift = sel.length === 1 ? Math.min(span, 40) + 4 : span + 6;
    const copies = sel.map(({ type, x, z, ry, dims, name, status: st, phase, cost, notes }) => world.add({
      type, x: x + shift, z, ry, dims: { ...dims }, name: name ? `${name} copy` : undefined,
      status: st === 'existing' ? 'planned' : st, phase, cost, notes, id: undefined,
    }));
    setSel(copies.filter(Boolean));
    changed();
  }
  function addNew(type) {
    if (!TYPES[type]) return;
    checkpoint();
    const t = controls.target;
    const item = world.add({ type, x: snap(t.x), z: snap(t.z), ry: 0, status: 'planned', phase: 1, id: undefined });
    if (!on) api.setOn(true);
    setSel([item]);
    changed();
  }
  function clearTrees() {
    const solids = sel.filter((i) => !TYPES[i.type].pooled && !TYPES[i.type].flat);
    if (!solids.length) return;
    const polys = solids.map((i) => world.corners(i));
    const doomed = world.list('tree').filter((t) => polys.some((p) => inside([t.x, t.z], p)));
    if (!doomed.length) { status('No trees under the selection', 'mute'); setTimeout(() => status(), 2500); return; }
    checkpoint();
    doomed.forEach((t) => world.remove(t.id));
    setSel(sel.filter((i) => world.items.has(i.id)));
    changed();
  }
  function selectAll() {
    setSel(world.list().filter((i) => i.type !== 'zone' && (ui.boxTrees.checked || !TYPES[i.type].pooled) && i.group?.visible !== false));
  }
  // Project fields on one or many items.
  function setField(items, key, value) {
    if (!items.length) return;
    checkpoint();
    items.forEach((i) => { if (value === '' || value == null) delete i[key]; else i[key] = value; });
    changed(); panel();
  }

  ui.rotL.addEventListener('click', () => rotate(ROT));
  ui.rotR.addEventListener('click', () => rotate(-ROT));
  ui.rot90.addEventListener('click', () => rotate(90));
  ui.del.addEventListener('click', remove);
  ui.dup.addEventListener('click', duplicate);
  ui.clearTrees.addEventListener('click', clearTrees);
  ui.deselect.addEventListener('click', () => setSel([]));
  ui.selAll.addEventListener('click', selectAll);
  ui.undo.addEventListener('click', () => { if (undo.length) { redo.push(JSON.stringify(world.serialize())); restore(undo.pop()); syncUndo(); } });
  ui.redo.addEventListener('click', () => { if (redo.length) { undo.push(JSON.stringify(world.serialize())); restore(redo.pop()); syncUndo(); } });
  ui.reset.addEventListener('click', () => {
    checkpoint();
    sel = [];
    world.load(defaults());
    save();
    refresh(); onChange(); panel();
  });
  ui.save.addEventListener('click', doSave);
  ui.copy.addEventListener('click', async () => {
    const txt = JSON.stringify(world.serialize());
    ui.out.value = txt;
    ui.out.hidden = false;
    try { await navigator.clipboard.writeText(txt); ui.copy.textContent = 'Copied'; } catch (e) { ui.copy.textContent = 'Copy from the box'; ui.out.select(); }
    setTimeout(() => (ui.copy.textContent = 'Copy layout'), 2000);
  });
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
  ui.name.addEventListener('change', () => {
    const s = one();
    if (!s) return;
    const v = ui.name.value.trim();
    setField([s], 'name', v && v !== TYPES[s.type].label ? v : '');
  });
  ui.dims.addEventListener('change', (e) => {
    const k = e.target.dataset.k, s = one();
    if (!s || !k) return;
    const v = Math.min(500, Math.max(0.5, parseFloat(e.target.value)));
    if (!Number.isFinite(v)) { e.target.value = s.dims[k]; return; }
    checkpoint();
    s.dims = { ...s.dims, [k]: v };
    world.rebuild(s);
    changed(); panel();
  });
  ui.status.addEventListener('change', () => one() && setField([one()], 'status', ui.status.value));
  ui.phase.addEventListener('change', () => one() && setField([one()], 'phase', +ui.phase.value));
  ui.cost.addEventListener('change', () => {
    const s = one();
    if (!s) return;
    const v = parseFloat(String(ui.cost.value).replace(/[₱,\s]/g, ''));
    setField([s], 'cost', Number.isFinite(v) && v > 0 ? Math.round(v) : '');
  });
  ui.notes.addEventListener('change', () => one() && setField([one()], 'notes', ui.notes.value.trim().slice(0, 1000)));
  ui.mStatus.addEventListener('change', () => ui.mStatus.value && setField(sel, 'status', ui.mStatus.value));
  ui.mPhase.addEventListener('change', () => ui.mPhase.value && setField(sel, 'phase', +ui.mPhase.value));

  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(); return; }
    if (!on || busy() || e.target.closest?.('input,textarea,select')) return;
    const k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); (e.shiftKey ? ui.redo : ui.undo).click(); return; }
    if (mod && k === 'y') { e.preventDefault(); ui.redo.click(); return; }
    if (mod && k === 'd') { e.preventDefault(); duplicate(); return; }
    if (mod && k === 'a') { e.preventDefault(); selectAll(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); }
    if (k === 'r') rotate(e.shiftKey ? -ROT : ROT);
    if (e.key === 'Escape') setSel([]);
  });

  const api = {
    setOn(v) {
      on = v;
      ui.tools.hidden = !v;
      ui.toggle.setAttribute('aria-pressed', v);
      document.body.classList.toggle('editing', v);
      ui.toggle.closest('aside')?.scrollTo({ top: 0 });
      // While editing, left-drag selects/moves; right-drag turns the camera; middle/scroll zooms.
      if (v) Object.assign(controls.mouseButtons, { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE });
      else Object.assign(controls.mouseButtons, savedButtons);
      if (!v) { dom.style.cursor = ''; setSel([]); }
      refresh();
      onChange();
    },
    get on() { return on; },
    get selected() { return one(); },
    get count() { return sel.length; },
    get items() { return [...sel]; },
    add: addNew,
    select: (list) => setSel(list),
    // For tools outside the editor (zone drawing, corner dragging) that change items.
    checkpoint,
    commit() { changed(); panel(); },
    addItem(data) {
      checkpoint();
      const item = world.add({ ...data, id: undefined });
      if (!on) api.setOn(true);
      setSel([item]);
      changed();
      return item;
    },
    get dirty() { return dirty; },
    setSaved({ isDirty, at, where }) { dirty = isDirty; savedAt = at || 0; savedWhere = where || ''; status(); },
    refresh,
    deselectHidden() { setSel(sel.filter((i) => i.group?.visible !== false)); },
  };
  syncUndo();
  status();
  return api;
}
