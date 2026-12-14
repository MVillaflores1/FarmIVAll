import * as THREE from 'three';

export const ZONE_COLORS = ['#2f9e6b', '#1f6fd1', '#e07b24', '#a259d9', '#d1355b', '#c9a227', '#14a3a3', '#7b5e3b'];

// Area of a zone in m² (rotation doesn't change it).
export function zoneArea(item) {
  const pts = item.dims?.points || [];
  let a = 0;
  pts.forEach(([x1, z1], i) => { const [x2, z2] = pts[(i + 1) % pts.length]; a += x1 * z2 - x2 * z1; });
  return Math.abs(a) / 2;
}
export const fmtArea = (a) => `${Math.round(a).toLocaleString()} m² · ${(a / 4046.86).toFixed(2)} ac`;

// Draw zones by clicking corners, and reshape a selected zone by dragging its corner handles.
export function createZoneTool({ scene, camera, controls, dom, world, getEditor, ui }) {
  const ed = () => getEditor();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p = new THREE.Vector3();
  let drawing = false, pts = [], down = null, dragging = null;

  // Drawing preview.
  const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false }));
  const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x2f9e6b, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.25;
  const dotGeo = new THREE.SphereGeometry(0.7, 12, 10);
  const dots = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), 300);
  // Corner handles for the selected zone.
  const handles = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), 300);
  [line, fill, dots, handles].forEach((o) => { o.renderOrder = 10; o.frustumCulled = false; o.visible = false; scene.add(o); });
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

  // ---------- drawing ----------
  function drawPreview() {
    const v = pts.map(([x, z]) => new THREE.Vector3(x, 0.4, z));
    if (pts.length > 2) v.push(v[0].clone());
    line.geometry.setFromPoints(v);
    pts.forEach(([x, z], i) => { d.position.set(x, 0.4, z); d.scale.setScalar(i === 0 ? 1.4 : 1); d.updateMatrix(); dots.setMatrixAt(i, d.matrix); });
    dots.count = pts.length;
    dots.instanceMatrix.needsUpdate = true;
    if (pts.length > 2) {
      fill.geometry.dispose();
      fill.geometry = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))));
      fill.visible = true;
    } else fill.visible = false;
    ui.chipText.textContent = pts.length < 3
      ? `Click the map to place corners (${pts.length} so far, need 3)`
      : `${pts.length} corners · ${fmtArea(zoneArea({ dims: { points: pts } }))} · click the first corner or Finish`;
    ui.finish.disabled = pts.length < 3;
  }
  function start() {
    if (!ed().on) ed().setOn(true);
    ed().select([]);
    drawing = true;
    pts = [];
    [line, dots].forEach((o) => (o.visible = true));
    ui.chip.hidden = false;
    ui.draw.setAttribute('aria-pressed', true);
    dom.style.cursor = 'crosshair';
    drawPreview();
  }
  function stop() {
    drawing = false;
    pts = [];
    [line, fill, dots].forEach((o) => (o.visible = false));
    ui.chip.hidden = true;
    ui.draw.setAttribute('aria-pressed', false);
    dom.style.cursor = '';
  }
  function finish() {
    if (pts.length < 3) return;
    const cx = pts.reduce((t, q) => t + q[0], 0) / pts.length, cz = pts.reduce((t, q) => t + q[1], 0) / pts.length;
    const n = world.list('zone').length;
    const points = pts.map(([x, z]) => [+(x - cx).toFixed(2), +(z - cz).toFixed(2)]);
    stop();
    const item = ed().addItem({ type: 'zone', x: +cx.toFixed(2), z: +cz.toFixed(2), ry: 0, dims: { points }, name: `Zone ${n + 1}`, color: ZONE_COLORS[n % ZONE_COLORS.length] });
    ui.onCreated?.(item);
  }

  // ---------- corner handles ----------
  const selectedZone = () => { const s = ed().items; return ed().on && s.length === 1 && s[0].type === 'zone' ? s[0] : null; };
  const worldPts = (z) => z.dims.points.map(([x, y]) => { const v = z.group.localToWorld(new THREE.Vector3(x, 0.4, y)); return [v.x, v.z]; });
  function updateHandles() {
    const z = selectedZone();
    handles.visible = !!z && !drawing;
    if (!z) return;
    worldPts(z).forEach(([x, y], i) => { d.position.set(x, 0.4, y); d.scale.setScalar(1.2); d.updateMatrix(); handles.setMatrixAt(i, d.matrix); });
    handles.count = z.dims.points.length;
    handles.instanceMatrix.needsUpdate = true;
    handles.computeBoundingSphere();
  }

  // These listeners are registered before the editor's, so they run first.
  dom.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (drawing) { down = { x: e.clientX, y: e.clientY }; return; }
    const z = selectedZone();
    if (!z) return;
    aim(e);
    const hit = ray.intersectObject(handles, false)[0];
    if (!hit) return;
    dragging = { zone: z, k: hit.instanceId, moved: false };
    controls.enabled = false;
    dom.setPointerCapture(e.pointerId);
  }, { capture: true });

  dom.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const q = groundAt(e);
    if (!q) return;
    if (!dragging.moved) { ed().checkpoint(); dragging.moved = true; }
    const z = dragging.zone;
    const local = z.group.worldToLocal(new THREE.Vector3(q.x, 0, q.z));
    const points = z.dims.points.map((pt, i) => (i === dragging.k ? [+local.x.toFixed(2), +local.z.toFixed(2)] : pt));
    z.dims = { ...z.dims, points };
    world.rebuild(z);
    updateHandles();
    ed().refresh();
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
    if (pts.length >= 3) {
      const [sx, sy] = toScreen(pts[0]);
      if (Math.hypot(e.clientX - sx, e.clientY - sy) < 14) { finish(); return; }
    }
    const q = groundAt(e);
    if (q) { pts.push([q.x, q.z]); drawPreview(); }
  }, { capture: true });

  dom.addEventListener('dblclick', () => { if (drawing && pts.length >= 3) finish(); });
  window.addEventListener('keydown', (e) => {
    if (!drawing || e.target.closest?.('input,textarea,select')) return;
    if (e.key === 'Enter') finish();
    if (e.key === 'Escape') stop();
    if (e.key === 'Backspace') { e.preventDefault(); pts.pop(); drawPreview(); }
  });
  ui.draw.addEventListener('click', () => (drawing ? stop() : start()));
  ui.finish.addEventListener('click', finish);
  ui.cancel.addEventListener('click', stop);

  return {
    get busy() { return drawing || !!dragging; },
    start,
    stop,
    update: updateHandles,
  };
}
