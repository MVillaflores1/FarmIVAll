import * as THREE from 'three';
import { TYPES } from '../catalog.js';

export const ZONE_COLORS = ['#2f9e6b', '#1f6fd1', '#e07b24', '#a259d9', '#d1355b', '#c9a227', '#14a3a3', '#7b5e3b'];

// Area of a zone in m² (rotation doesn't change it).
export function zoneArea(item) {
  const pts = item.dims?.points || [];
  let a = 0;
  pts.forEach(([x1, z1], i) => { const [x2, z2] = pts[(i + 1) % pts.length]; a += x1 * z2 - x2 * z1; });
  return Math.abs(a) / 2;
}
export const fmtArea = (a) => `${Math.round(a).toLocaleString()} m² · ${(a / 4046.86).toFixed(2)} ac`;
export const polyLength = (pts) => pts.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

// Shapes drawn point by point: zones (closed) and roads, pipes and fences (open lines).
const isShape = (type) => type === 'zone' || !!TYPES[type]?.draw;
const isClosed = (type) => type === 'zone' || TYPES[type]?.draw === 'closed';

// Draw shapes by clicking points, and reshape a selected one by dragging its handles:
// big handles move a point (double-click removes it), small handles between points add one.
export function createShapeTool({ scene, camera, controls, dom, world, getEditor, ui }) {
  const ed = () => getEditor();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p = new THREE.Vector3();
  let drawing = null, pts = [], down = null, dragging = null;

  const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false }));
  const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x2f9e6b, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.25;
  const dotGeo = new THREE.SphereGeometry(0.7, 12, 10);
  const dots = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), 400);
  const handles = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), 400);
  const mids = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0x9fe0b8, depthTest: false }), 400);
  [line, fill, dots, handles, mids].forEach((o) => { o.renderOrder = 10; o.frustumCulled = false; o.visible = false; scene.add(o); });
  const d = new THREE.Object3D();

  function aim(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  const groundAt = (e) => { aim(e); return ray.ray.intersectPlane(ground, p) ? p.clone() : null; };
  const toScreen = ([x, z]) => {
    const v = new THREE.Vector3(x, 0.3, z).project(camera), r = dom.getBoundingClientRect();
    return [(v.x * 0.5 + 0.5) * r.width + r.left, (-v.y * 0.5 + 0.5) * r.height + r.top];
  };
  // Handle size grows with distance so they stay easy to grab.
  const handleScale = (x, z) => Math.max(0.8, camera.position.distanceTo(new THREE.Vector3(x, 0, z)) * 0.012);

  // ---------- drawing ----------
  function drawPreview() {
    const closed = isClosed(drawing);
    const v = pts.map(([x, z]) => new THREE.Vector3(x, 0.4, z));
    if (closed && pts.length > 2) v.push(v[0].clone());
    line.geometry.setFromPoints(v);
    pts.forEach(([x, z], i) => { d.position.set(x, 0.4, z); d.scale.setScalar(handleScale(x, z) * (i === 0 ? 1.3 : 1)); d.updateMatrix(); dots.setMatrixAt(i, d.matrix); });
    dots.count = pts.length;
    dots.instanceMatrix.needsUpdate = true;
    if (closed && pts.length > 2) {
      fill.geometry.dispose();
      fill.geometry = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))));
      fill.visible = true;
    } else fill.visible = false;
    const need = closed ? 3 : 2;
    const label = TYPES[drawing].label.toLowerCase();
    ui.chipText.textContent = pts.length < need
      ? `Drawing a ${label}: click the map to place points (${pts.length} so far)`
      : closed
        ? `${pts.length} corners · ${fmtArea(zoneArea({ dims: { points: pts } }))} · click the first corner or Finish`
        : `${pts.length} points · ${polyLength(pts).toFixed(1)} m · double-click, Enter or Finish`;
    ui.finish.disabled = pts.length < need;
  }
  function start(type = 'zone') {
    if (!isShape(type)) return;
    if (!ed().on) ed().setOn(true);
    ed().select([]);
    drawing = type;
    pts = [];
    [line, dots].forEach((o) => (o.visible = true));
    ui.chip.hidden = false;
    ui.draw.setAttribute('aria-pressed', type === 'zone');
    dom.style.cursor = 'crosshair';
    drawPreview();
  }
  function stop() {
    drawing = null;
    pts = [];
    [line, fill, dots].forEach((o) => (o.visible = false));
    ui.chip.hidden = true;
    ui.draw.setAttribute('aria-pressed', false);
    dom.style.cursor = '';
  }
  function finish() {
    const type = drawing;
    if (!type || pts.length < (isClosed(type) ? 3 : 2)) return;
    const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const points = pts.map(([x, z]) => [+(x - cx).toFixed(2), +(z - cz).toFixed(2)]);
    stop();
    const data = { type, x: +cx.toFixed(2), z: +cz.toFixed(2), ry: 0, dims: { ...(TYPES[type].dims || {}), points }, status: 'planned', phase: 1 };
    if (type === 'zone') {
      const n = world.list('zone').length;
      Object.assign(data, { name: `Zone ${n + 1}`, color: ZONE_COLORS[n % ZONE_COLORS.length] });
      delete data.status; delete data.phase;
    }
    const item = ed().addItem(data);
    ui.onCreated?.(item);
  }

  // ---------- handles on the selected shape ----------
  const selectedShape = () => { const s = ed().items; return ed().on && s.length === 1 && isShape(s[0].type) && !s[0].locked ? s[0] : null; };
  const worldPts = (it) => it.dims.points.map(([x, y]) => { const v = it.group.localToWorld(new THREE.Vector3(x, 0.4, y)); return [v.x, v.z]; });
  const midPts = (it, w) => {
    const out = [], n = w.length, closed = isClosed(it.type);
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = w[i], b = w[(i + 1) % n]; out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
    return out;
  };
  function updateHandles() {
    const it = selectedShape();
    handles.visible = mids.visible = !!it && !drawing;
    if (!it) return;
    const w = worldPts(it);
    w.forEach(([x, y], i) => { d.position.set(x, 0.4, y); d.scale.setScalar(handleScale(x, y) * 1.15); d.updateMatrix(); handles.setMatrixAt(i, d.matrix); });
    handles.count = w.length;
    const m = midPts(it, w);
    m.forEach(([x, y], i) => { d.position.set(x, 0.4, y); d.scale.setScalar(handleScale(x, y) * 0.7); d.updateMatrix(); mids.setMatrixAt(i, d.matrix); });
    mids.count = m.length;
    [handles, mids].forEach((h) => { h.instanceMatrix.needsUpdate = true; h.computeBoundingSphere(); });
  }
  function setPoints(it, points) {
    it.dims = { ...it.dims, points };
    world.rebuild(it);
    updateHandles();
    ed().refresh();
  }

  // Registered before the editor's listeners, so these run first.
  dom.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (drawing) { down = { x: e.clientX, y: e.clientY }; return; }
    const it = selectedShape();
    if (!it) return;
    aim(e);
    const h = ray.intersectObject(handles, false)[0];
    const m = h ? null : ray.intersectObject(mids, false)[0];
    if (!h && !m) return;
    let k = h ? h.instanceId : m.instanceId + 1;
    if (m) {   // insert a new point between two existing ones
      ed().checkpoint();
      const q = groundAt(e), local = it.group.worldToLocal(new THREE.Vector3(q.x, 0, q.z));
      const pts2 = [...it.dims.points];
      pts2.splice(k, 0, [+local.x.toFixed(2), +local.z.toFixed(2)]);
      setPoints(it, pts2);
    }
    dragging = { it, k, moved: !!m, inserted: !!m };
    controls.enabled = false;
    dom.setPointerCapture(e.pointerId);
  }, { capture: true });

  dom.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const q = groundAt(e);
    if (!q) return;
    if (!dragging.moved) { ed().checkpoint(); dragging.moved = true; }
    const it = dragging.it, local = it.group.worldToLocal(new THREE.Vector3(q.x, 0, q.z));
    setPoints(it, it.dims.points.map((pt, i) => (i === dragging.k ? [+local.x.toFixed(2), +local.z.toFixed(2)] : pt)));
  }, { capture: true });

  dom.addEventListener('pointerup', (e) => {
    if (dragging) {
      if (dom.hasPointerCapture(e.pointerId)) dom.releasePointerCapture(e.pointerId);
      controls.enabled = true;
      if (dragging.moved) ed().commit();
      dragging = null;
      return;
    }
    if (!drawing || !down) return;
    const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5;
    down = null;
    if (!tap) return;
    if (isClosed(drawing) && pts.length >= 3) {
      const [sx, sy] = toScreen(pts[0]);
      if (Math.hypot(e.clientX - sx, e.clientY - sy) < 14) { finish(); return; }
    }
    const q = groundAt(e);
    if (q) { pts.push([q.x, q.z]); drawPreview(); }
  }, { capture: true });

  dom.addEventListener('dblclick', (e) => {
    if (drawing) {
      // The double-click's own clicks added two points at the same spot; drop the duplicate.
      if (pts.length > 1) { const [a, b] = pts.slice(-2); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5) pts.pop(); }
      finish();
      return;
    }
    const it = selectedShape();
    if (!it) return;
    aim(e);
    const h = ray.intersectObject(handles, false)[0];
    if (!h || it.dims.points.length <= (isClosed(it.type) ? 3 : 2)) return;
    ed().checkpoint();
    setPoints(it, it.dims.points.filter((_, i) => i !== h.instanceId));
    ed().commit();
  });
  window.addEventListener('keydown', (e) => {
    if (!drawing || e.target.closest?.('input,textarea,select')) return;
    if (e.key === 'Enter') finish();
    if (e.key === 'Escape') stop();
    if (e.key === 'Backspace') { e.preventDefault(); pts.pop(); drawPreview(); }
  });
  ui.draw.addEventListener('click', () => (drawing ? stop() : start('zone')));
  ui.finish.addEventListener('click', finish);
  ui.cancel.addEventListener('click', stop);

  return {
    get busy() { return !!drawing || !!dragging; },
    isShape,
    start,
    stop,
    update: updateHandles,
  };
}
