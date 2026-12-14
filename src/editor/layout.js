import * as THREE from 'three';
import { HOUSE as H, D, POULTRY_ZONE } from '../config/poultry.js';

const KEY = 'farmivall-layout-v1';
const SNAP = 0.5;          // metres
const ROT_STEP = 15;       // degrees

// Point-in-polygon on [x, z] pairs.
function inside([x, z], ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// World-space footprint corners of a house (walls + roof overhang).
function corners(g) {
  const fx = D.length / 2 + 1, fz = D.run;
  return [[-fx, -fz], [fx, -fz], [fx, fz], [-fx, fz]].map(([x, z]) => {
    const v = g.localToWorld(new THREE.Vector3(x, 0, z));
    return [v.x, v.z];
  });
}

const box = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
  z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])),
});

// Clear distance between two footprints (bounding boxes; exact for 0/90° turns).
function gap(a, b) {
  const gx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0);
  const gz = Math.max(a.z0 - b.z1, b.z0 - a.z1, 0);
  return gx === 0 && gz === 0 ? -1 : Math.hypot(gx, gz);
}

export function createLayoutEditor({ camera, controls, dom, zone, houses, ring, ui, onChange }) {
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2(), hitPt = new THREE.Vector3(), offset = new THREE.Vector3();
  let on = false, sel = -1, drag = false;

  const deg = (g) => Math.round(THREE.MathUtils.radToDeg(g.rotation.y) * 10) / 10;
  const layout = () => houses.map(({ group: g }) => [g.position.x, g.position.z, deg(g)]);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(layout())); } catch (e) { /* storage unavailable */ } };

  function apply(list) {
    list.forEach(([x, z, d], i) => {
      if (!houses[i]) return;
      houses[i].group.position.set(x, 0, z);
      houses[i].group.rotation.y = THREE.MathUtils.degToRad(d);
      houses[i].group.updateMatrixWorld(true);
    });
  }
  try { const saved = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(saved)) apply(saved); } catch (e) { /* ignore */ }

  function check() {
    zone.updateMatrixWorld(true);
    const fp = houses.map((h) => corners(h.group));
    const boxes = fp.map(box);
    return houses.map((h, i) => {
      const inBounds = fp[i].every((p) => inside(p, ring));
      let nearest = Infinity;
      boxes.forEach((b, j) => { if (j !== i) nearest = Math.min(nearest, gap(boxes[i], b)); });
      return { inBounds, nearest };
    });
  }

  function refresh() {
    const res = check();
    houses.forEach((h, i) => {
      const r = res[i];
      const bad = !r.inBounds || r.nearest < 0;
      const tight = r.nearest >= 0 && r.nearest < POULTRY_ZONE.houseGap;
      h.outline.visible = on;
      h.outline.material.color.set(bad ? 0xe0392b : tight ? 0xf2a400 : i === sel ? 0x1f6fd1 : 0xffffff);
    });
    if (sel < 0) {
      ui.status.textContent = on ? 'Tap a house to select it, then drag it to move.' : 'Turn on editing to move houses.';
      ui.readout.innerHTML = '';
      return;
    }
    const g = houses[sel].group, r = res[sel];
    const gapTxt = r.nearest < 0 ? 'overlapping another house' : `${r.nearest.toFixed(1)} m`;
    const gapCls = r.nearest < 0 ? 'bad' : r.nearest < POULTRY_ZONE.houseGap ? 'warn' : 'ok';
    ui.status.textContent = `${houses[sel].name} selected. Drag to move, or use the buttons.`;
    ui.readout.innerHTML = [
      ['Position', `${g.position.x.toFixed(1)} m E, ${(-g.position.z).toFixed(1)} m N of zone center`, ''],
      ['Rotation', `${deg(g)}°`, ''],
      ['Inside boundary', r.inBounds ? 'Yes' : 'No, outside the farm', r.inBounds ? 'ok' : 'bad'],
      ['Gap to nearest house', `${gapTxt} (aim for ${POULTRY_ZONE.houseGap} m+)`, gapCls],
    ].map(([k, v, c]) => `<dt>${k}</dt><dd class="${c}">${v}</dd>`).join('');
  }

  function pickAt(e) {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }

  dom.addEventListener('pointerdown', (e) => {
    if (!on || e.button !== 0) return;
    pickAt(e);
    const hit = ray.intersectObjects(houses.map((h) => h.hit), false)[0];
    if (!hit) return;
    sel = hit.object.userData.house;
    controls.enabled = false;            // stop the camera orbiting while dragging
    drag = true;
    dom.setPointerCapture(e.pointerId);
    ray.ray.intersectPlane(ground, hitPt);
    const g = houses[sel].group;
    offset.copy(g.getWorldPosition(new THREE.Vector3())).sub(hitPt);
    dom.style.cursor = 'grabbing';
    refresh();
    onChange();
  }, { capture: true });

  dom.addEventListener('pointermove', (e) => {
    if (!on) return;
    pickAt(e);
    if (!drag) {
      dom.style.cursor = ray.intersectObjects(houses.map((h) => h.hit), false).length ? 'grab' : '';
      return;
    }
    if (!ray.ray.intersectPlane(ground, hitPt)) return;
    const w = hitPt.add(offset);
    const g = houses[sel].group;
    g.position.x = Math.round((w.x - zone.position.x) / SNAP) * SNAP;
    g.position.z = Math.round((w.z - zone.position.z) / SNAP) * SNAP;
    g.updateMatrixWorld(true);
    refresh();
  });

  const end = (e) => {
    if (!drag) return;
    drag = false;
    controls.enabled = true;
    dom.style.cursor = 'grab';
    if (dom.hasPointerCapture(e.pointerId)) dom.releasePointerCapture(e.pointerId);
    save();
    onChange();
  };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);

  function rotate(step) {
    if (sel < 0) return;
    const g = houses[sel].group;
    g.rotation.y = THREE.MathUtils.degToRad(((deg(g) + step) % 360 + 360) % 360);
    g.updateMatrixWorld(true);
    save(); refresh(); onChange();
  }

  ui.rotL.addEventListener('click', () => rotate(ROT_STEP));
  ui.rotR.addEventListener('click', () => rotate(-ROT_STEP));
  ui.rot90.addEventListener('click', () => rotate(90));
  ui.reset.addEventListener('click', () => {
    apply(houses.map((h) => h.home));
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    refresh(); onChange();
  });
  ui.copy.addEventListener('click', async () => {
    const txt = `housePositions: [\n${layout().map(([x, z, d]) => `    [${x}, ${z}, ${d}],`).join('\n')}\n  ],`;
    ui.out.value = txt;
    ui.out.hidden = false;
    try { await navigator.clipboard.writeText(txt); ui.copy.textContent = 'Copied'; } catch (e) { ui.copy.textContent = 'Select and copy below'; }
    setTimeout(() => (ui.copy.textContent = 'Copy layout'), 2000);
  });
  window.addEventListener('keydown', (e) => {
    if (!on || e.target.closest?.('input,textarea')) return;
    if (e.key === 'r' || e.key === 'R') rotate(e.shiftKey ? -ROT_STEP : ROT_STEP);
    if (e.key === 'Escape') { sel = -1; refresh(); }
  });

  return {
    setOn(v) {
      on = v;
      if (!v) { sel = -1; dom.style.cursor = ''; }
      ui.tools.hidden = !v;
      refresh();
    },
    get on() { return on; },
    refresh,
  };
}
