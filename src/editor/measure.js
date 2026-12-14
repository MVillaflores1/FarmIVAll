import * as THREE from 'three';

// Tap points on the ground to measure distance; three or more points also give the enclosed area.
export function createMeasure({ scene, camera, dom, ui }) {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p = new THREE.Vector3();
  const pts = [];
  let on = false, down = null;

  const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 2, gapSize: 1, depthTest: false }));
  const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false }), 200);
  [line, fill, dots].forEach((o) => { o.renderOrder = 10; o.frustumCulled = false; scene.add(o); });
  dots.count = 0;

  const fmt = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(1)} m`);
  function draw() {
    const v = pts.map(([x, z]) => new THREE.Vector3(x, 0.6, z));
    line.geometry.setFromPoints(v);
    line.computeLineDistances();
    const d = new THREE.Object3D();
    pts.forEach(([x, z], i) => { d.position.set(x, 0.6, z); d.updateMatrix(); dots.setMatrixAt(i, d.matrix); });
    dots.count = pts.length;
    dots.instanceMatrix.needsUpdate = true;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let txt = pts.length < 2 ? 'Tap the ground to start measuring.' : `Distance ${fmt(len)}`;
    if (pts.length >= 3) {
      let a = 0;
      pts.forEach(([x1, z1], i) => { const [x2, z2] = pts[(i + 1) % pts.length]; a += x1 * z2 - x2 * z1; });
      a = Math.abs(a) / 2;
      txt += ` · Area ${Math.round(a).toLocaleString()} m² (${(a / 10000).toFixed(2)} ha, ${(a / 4046.86).toFixed(2)} acres)`;
      const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      fill.geometry.dispose();
      fill.geometry = new THREE.ShapeGeometry(shape);
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = 0.4;
      fill.visible = true;
    } else fill.visible = false;
    ui.readout.textContent = txt;
  }

  function aim(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  dom.addEventListener('pointerdown', (e) => { if (on && e.button === 0) down = { x: e.clientX, y: e.clientY }; }, { capture: true });
  dom.addEventListener('pointerup', (e) => {
    if (!on || !down) return;
    const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5;
    down = null;
    if (!tap || pts.length >= 200) return;
    aim(e);
    if (ray.ray.intersectPlane(ground, p)) { pts.push([p.x, p.z]); draw(); }
  });

  function set(v) {
    on = v;
    ui.toggle.setAttribute('aria-pressed', v);
    ui.chip.hidden = !v;
    [line, fill, dots].forEach((o) => (o.visible = v));
    if (v) draw();
    dom.style.cursor = v ? 'crosshair' : '';
  }
  ui.toggle.addEventListener('click', () => set(!on));
  ui.undo.addEventListener('click', () => { pts.pop(); draw(); });
  ui.clear.addEventListener('click', () => { pts.length = 0; draw(); });
  window.addEventListener('keydown', (e) => {
    if (!on || e.target.closest?.('input,textarea,select')) return;
    if (e.key === 'Escape') set(false);
    if (e.key === 'Backspace') { e.preventDefault(); pts.pop(); draw(); }
  });
  set(false);
  return { get on() { return on; }, set };
}
