import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './styles.css';
import { SITE, ZONES } from './config/site.js';
import { HOUSE as H, D, FLOCK, PAES_SPACE } from './config/poultry.js';
import { V, cutPlane } from './shared/helpers.js';
import { TYPES } from './catalog.js';
import { buildSite } from './site/index.js';
import { createWorld } from './world/items.js';
import { defaultLayout } from './world/defaults.js';
import { houseParts } from './zones/poultry/parts.js';
import { createEditor } from './editor/editor.js';
import { readDraft, loadSaved } from './editor/storage.js';
import savedLayout from './data/layout.json';

const $ = (id) => document.getElementById(id);
const stage = $('stage');

// ---------- renderer, camera, controls ----------
// Logarithmic depth keeps thin ground layers (map, roads, pads) from flickering at farm scale.
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 4000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 1.5;
controls.maxDistance = 1400;
controls.autoRotateSpeed = 0.5;

// ---------- build the farm ----------
const site = buildSite(scene);
const world = createWorld(scene);
// Start from this browser's draft, else src/data/layout.json, else the config defaults.
// The layout saved on claude.ai is checked once the page is up (see below).
const draft = readDraft();
const startLayout = () => (Array.isArray(savedLayout) ? savedLayout : null) || defaultLayout();
world.load(draft?.items || startLayout());
const zoneCenter = V(ZONES.poultry.center[0], 0, ZONES.poultry.center[1]);

const houseItems = () => world.list('broilerHouse');
const houses = () => houseItems().map((i) => i.handle);

// ---------- facts ----------
function facts() {
  const n = houseItems().length;
  const count = (t) => world.list(t).length;
  const rows = [
    ['Farm', `${SITE.acres} acres (${(SITE.acres * 0.404686).toFixed(1)} ha)`],
    ['Broiler houses', `${n} × ${FLOCK.heads.toLocaleString()} heads`],
    ['Birds per cycle', (n * FLOCK.heads).toLocaleString()],
    ['Each house', `${D.length} m × ${H.width} m, ${Math.round(D.bedArea)} m² of beds`],
    ['PAES space', `${PAES_SPACE.over4Weeks} m² / 100 birds → fits ${D.capacity.toLocaleString()}`],
    ['Piggeries', String(count('piggery'))],
    ['Corrals / cattle sheds', `${count('corral')} / ${count('cattleShed')}`],
    ['Solar rows', String(count('solarRow'))],
    ['Trees', String(count('tree'))],
  ];
  $('facts').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

// ---------- markers ----------
// A marker is [name, point, info, object?]; with an object, the point is in that object's local space.
const worldOf = (p, out) => (p[3] ? p[3].localToWorld(out.copy(p[1])) : out.copy(p[1]));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let focus = null;   // the broiler house the House views and markers use
const focusHouse = () => (focus && world.items.has(focus.id) ? focus : (focus = houseItems()[0] || null));

const sets = {
  farm: () => [
    ...site.parts,
    ...world.list().filter((i) => TYPES[i.type].marker && i.group)
      .map((i) => [world.nameOf(i), V(0, TYPES[i.type].height + 1, 0), TYPES[i.type].info, i.group]),
  ],
  house: () => {
    const h = focusHouse();
    return h ? houseParts(V(0, 0, 0)).map((p) => [...p, h.group]) : [];
  },
};
const tags = $('tags'), list = $('parts');
let active = 'farm', parts = [], tagEls = [], listEls = [];
function showSet(name) {
  active = name;
  parts = sets[name]();
  tags.innerHTML = parts.map((p, i) => `<button class="tag" data-i="${i}" aria-label="${esc(p[0])}">${i + 1}</button>`).join('');
  list.innerHTML = parts.map((p, i) => `<button data-i="${i}">${i + 1}. ${esc(p[0])}</button>`).join('');
  tagEls = [...tags.children];
  listEls = [...list.children];
  document.querySelectorAll('#sets button').forEach((b) => b.classList.toggle('on', b.dataset.s === name));
  $('iT').textContent = name === 'farm' ? 'Whole farm' : (focusHouse() ? world.nameOf(focusHouse()) : 'No broiler house yet');
  $('iD').textContent = parts.length ? 'Tap a number, or tap anything on the model, to see what it is.' : 'Add a broiler house in the editor first.';
}
function pick(i, fly) {
  const p = parts[i];
  tagEls.forEach((e, j) => e.classList.toggle('on', j === i));
  listEls.forEach((e, j) => e.classList.toggle('on', j === i));
  $('iT').textContent = p[0];
  $('iD').textContent = p[2];
  if (fly) {
    const t = worldOf(p, new THREE.Vector3());
    const dist = active === 'house' ? 9 : 60;
    const d = camera.position.clone().sub(controls.target).normalize().multiplyScalar(dist);
    goTo(t.clone().add(d).setY(Math.max(1.4, t.y + dist * 0.35)), t);
  }
}
tags.addEventListener('click', (e) => { const b = e.target.closest('.tag'); if (b) pick(+b.dataset.i, false); });
list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i, true); });
document.querySelectorAll('#sets button').forEach((b) => b.addEventListener('click', () => showSet(b.dataset.s)));

// ---------- camera views ----------
let tween = null;
function goTo(pos, target) {
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, k: 0 };
}
const add = (v, x, y, z) => v.clone().add(V(x, y, z));
const inHouse = (x, y, z) => focusHouse().group.localToWorld(V(x, y, z));   // follows the house wherever it is
const views = {
  farm: () => [V(80, 330, 470), V(0, 0, 10), false, 'farm'],
  top: () => [V(0.1, 720, 0.1), V(0, 0, 0), false, 'farm'],
  zone: () => [add(zoneCenter, 95, 75, 115), zoneCenter.clone(), false, 'farm'],
  house: () => [inHouse(36, 16, 40), inHouse(0, 2, 0), false, 'house'],
  aisle: () => [inHouse(-D.hl + 1, 1.7, 0), inHouse(4, 1.2, 0), false, 'house'],
  cut: () => [inHouse(16, 7, 13), inHouse(-3, 2.2, 0), true, 'house'],
};
const viewBtns = [...document.querySelectorAll('#views button')];
const qTmp = new THREE.Quaternion();
function setCut(on) {
  // Cut the focused house across its middle and hide the other houses while cut.
  const h = on ? focusHouse() : null;
  if (h) {
    h.group.getWorldQuaternion(qTmp);
    cutPlane.setFromNormalAndCoplanarPoint(V(-1, 0, 0).applyQuaternion(qTmp), h.group.getWorldPosition(V(0, 0, 0)));
  } else cutPlane.set(V(-1, 0, 0), 1e5);
  houseItems().forEach((i) => (i.group.visible = !h || i === h));
}
function view(name) {
  if (['house', 'aisle', 'cut'].includes(name) && !focusHouse()) { $('iT').textContent = 'No broiler house yet'; $('iD').textContent = 'Add one in the editor.'; return; }
  const [pos, target, cutaway, set] = views[name]();
  viewBtns.forEach((b) => b.classList.toggle('on', b.dataset.v === name));
  setCut(cutaway);
  showSet(set);
  goTo(pos, target);
}
viewBtns.forEach((b) => b.addEventListener('click', () => view(b.dataset.v)));
camera.position.copy(views.farm()[0]);
controls.target.copy(views.farm()[1]);
setCut(false);

// ---------- house controls ----------
const state = { air: true, lit: true, roof: true, sat: true, spin: false, cur: 0, curTarget: 0, day: 22 };
function toggle(id, key, fn) {
  const b = $(id);
  b.addEventListener('click', () => {
    state[key] = !state[key];
    b.setAttribute('aria-pressed', state[key]);
    fn(state[key]);
  });
}
// Bring every house (including newly added ones) in line with the current controls.
function syncHouses() {
  houses().forEach((h) => {
    h.airflow.points.visible = state.air;
    h.equipment.setLights(state.lit);
    h.structure.roof.visible = state.roof;
    h.structure.setCurtains(state.cur);
    if (h.day !== state.day) { h.flock.grow(state.day); h.day = state.day; }
  });
}
toggle('tAir', 'air', syncHouses);
toggle('tLit', 'lit', syncHouses);
toggle('tRoof', 'roof', syncHouses);
toggle('tSat', 'sat', (on) => site.setSatellite(on));
toggle('tSpin', 'spin', (on) => (controls.autoRotate = on));
site.setSatellite(true);

const day = $('day');
day.max = FLOCK.days;
function onDay() {
  state.day = +day.value;
  const stg = state.day <= FLOCK.broodingDays ? ' · brooding' : state.day >= FLOCK.nearHarvestDay ? ' · near harvest' : '';
  $('dayV').textContent = `Day ${state.day}${stg}`;
  syncHouses();
}
day.addEventListener('input', onDay);
$('cur').addEventListener('input', (e) => {
  state.curTarget = e.target.value / 100;
  $('curV').textContent = `${e.target.value}%`;
});

// ---------- editor ----------
const editor = createEditor({
  camera, controls, dom: renderer.domElement, world, ring: site.ring, defaults: defaultLayout,
  ui: {
    toggle: $('tEdit'), tools: $('edTools'), hint: $('edHint'), selected: $('edSel'), selType: $('edType'),
    name: $('edName'), dims: $('edDims'), readout: $('edReadout'), addType: $('edAddType'), add: $('edAdd'),
    save: $('edSave'), saveStatus: $('edSaveStat'), download: $('edDownload'),
    rotL: $('edRotL'), rotR: $('edRotR'), rot90: $('edRot90'), dup: $('edDup'), del: $('edDel'), clearTrees: $('edTrees'),
    undo: $('edUndo'), redo: $('edRedo'), reset: $('edReset'), copy: $('edCopy'), out: $('edOut'),
  },
  onChange() {
    syncHouses();
    facts();
    tags.hidden = editor?.on;
    showSet(active);
  },
  onSelect(item) {
    if (item?.type === 'broilerHouse') focus = item;
    if (!item) return;
    $('iT').textContent = world.nameOf(item);
    $('iD').textContent = TYPES[item.type].info;
  },
});
$('tEdit').addEventListener('click', () => {
  const on = !editor.on;
  editor.setOn(on);
  if (on) { setCut(false); viewBtns.forEach((b) => b.classList.remove('on')); }
});
onDay();
facts();
showSet('farm');
editor.setSaved({ isDirty: !!draft?.dirty, at: draft && !draft.dirty ? draft.at : 0, where: '' });

// Use the layout saved on claude.ai unless this browser has newer unsaved edits.
loadSaved().then((cloud) => {
  if (!cloud) return;
  if (draft?.dirty && draft.at > cloud.savedAt) { editor.setSaved({ isDirty: true, at: cloud.savedAt, where: 'cloud' }); return; }
  world.load(cloud.items);
  editor.setSaved({ isDirty: false, at: cloud.savedAt, where: 'cloud' });
  editor.refresh();
  syncHouses(); facts(); showSet(active);
});

// ---------- resize + loop ----------
new ResizeObserver(() => {
  const w = stage.clientWidth, hh = stage.clientHeight;
  renderer.setSize(w, hh, false);
  camera.aspect = w / hh;
  camera.updateProjectionMatrix();
}).observe(stage);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clock = new THREE.Clock(), tmp = new THREE.Vector3();

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (tween) {
    tween.k = Math.min(1, tween.k + dt * (still ? 99 : 1));
    const k = tween.k, e = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
    camera.position.lerpVectors(tween.p0, tween.p1, e);
    controls.target.lerpVectors(tween.t0, tween.t1, e);
    if (k >= 1) tween = null;
  }
  const hs = houses();
  if (Math.abs(state.cur - state.curTarget) > 0.001) {
    state.cur += (state.curTarget - state.cur) * Math.min(1, dt * 5);
    hs.forEach((h) => h.structure.setCurtains(state.cur));
  }
  // Animate airflow only for houses close enough to see.
  if (state.air && !still) {
    houseItems().forEach((i) => {
      if (camera.position.distanceTo(i.group.position) > 200) return;
      i.handle.equipment.fans.forEach((f) => (f.rotation.x += dt * 14));
      i.handle.airflow.update(dt, state.cur);
    });
  }
  controls.update();
  // Tight near/far planes for the current zoom keep depth precision where the camera is looking.
  const dist = camera.position.distanceTo(controls.target);
  const nearZ = THREE.MathUtils.clamp(dist * 0.002, 0.05, 4);
  if (Math.abs(nearZ - camera.near) > nearZ * 0.2) { camera.near = nearZ; camera.far = dist * 8 + 1500; camera.updateProjectionMatrix(); }
  site.followSun(controls.target);
  renderer.render(scene, camera);

  if (!tags.hidden) {
    const w = stage.clientWidth, hh = stage.clientHeight, cutOn = cutPlane.constant < 1e4;
    parts.forEach((p, i) => {
      worldOf(p, tmp);
      const cutAway = cutOn && cutPlane.distanceToPoint(tmp) < -0.5;
      tmp.project(camera);
      const hide = tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05 || cutAway || (p[3] && !p[3].visible);
      tagEls[i].style.display = hide ? 'none' : 'block';
      if (!hide) tagEls[i].style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px,${(-tmp.y * 0.5 + 0.5) * hh}px)`;
    });
  }
  requestAnimationFrame(loop);
}
$('load').remove();
loop();

window.__farm = { scene, camera, controls, world };
