import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './styles.css';
import { SITE, ZONES } from './config/site.js';
import { HOUSE as H, D, FLOCK, POULTRY_ZONE, PAES_SPACE } from './config/poultry.js';
import { V, cutPlane } from './shared/helpers.js';
import { buildSite } from './site/index.js';
import { buildPoultryZone } from './zones/poultry/zone.js';
import { buildSwineZone } from './zones/swine/index.js';
import { buildCattleZone } from './zones/cattle/index.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');

// ---------- renderer, camera, controls ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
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
const poultry = buildPoultryZone(scene, ZONES.poultry.center);
const swineParts = buildSwineZone(scene);
const cattleParts = buildCattleZone(scene);
const houses = poultry.houses;

const sets = {
  farm: [
    ...site.parts,
    ['Poultry zone', poultry.center.clone().setY(14), `${POULTRY_ZONE.houses} broiler houses of ${FLOCK.heads.toLocaleString()} heads with their own fence, gate, water, power and feed store. Placed in the open west lobe, about 120 m from the existing buildings.`],
    ...swineParts,
    ...cattleParts,
  ],
  poultry: poultry.parts,
  house: poultry.houseParts,
};

// ---------- facts ----------
const ha = SITE.acres * 0.404686;
const facts = [
  ['Farm', `${SITE.acres} acres (${ha.toFixed(1)} ha)`],
  ['Broiler houses', `${POULTRY_ZONE.houses} × ${FLOCK.heads.toLocaleString()} heads`],
  ['Birds per cycle', (POULTRY_ZONE.houses * FLOCK.heads).toLocaleString()],
  ['Each house', `${D.length} m × ${H.width} m, ${Math.round(D.bedArea)} m² of beds`],
  ['PAES space', `${PAES_SPACE.over4Weeks} m² / 100 birds → fits ${D.capacity.toLocaleString()}`],
  ['Swine', 'Existing building, details later'],
  ['Cattle', 'Corral planned, placeholder'],
];
$('facts').innerHTML = facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');

// ---------- hotspots ----------
const tags = $('tags'), list = $('parts');
let active = 'farm', tagEls = [], listEls = [];
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function showSet(name) {
  active = name;
  const parts = sets[name];
  tags.innerHTML = parts.map((p, i) => `<button class="tag" data-i="${i}" aria-label="${esc(p[0])}">${i + 1}</button>`).join('');
  list.innerHTML = parts.map((p, i) => `<button data-i="${i}">${i + 1}. ${esc(p[0])}</button>`).join('');
  tagEls = [...tags.children];
  listEls = [...list.children];
  document.querySelectorAll('#sets button').forEach((b) => b.classList.toggle('on', b.dataset.s === name));
  $('iT').textContent = { farm: 'Whole farm', poultry: 'Poultry zone', house: `${houses[Math.floor(houses.length / 2)].name}` }[name];
  $('iD').textContent = 'Tap a number on the model or pick one below.';
}
function pick(i, fly) {
  const p = sets[active][i];
  tagEls.forEach((e, j) => e.classList.toggle('on', j === i));
  listEls.forEach((e, j) => e.classList.toggle('on', j === i));
  $('iT').textContent = p[0];
  $('iD').textContent = p[2];
  if (fly) {
    const t = p[1].clone();
    const dist = active === 'house' ? 9 : active === 'poultry' ? 30 : 90;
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
const c = poultry.center, h = poultry.midWorld;
const add = (v, x, y, z) => v.clone().add(V(x, y, z));
const views = {
  farm: [V(80, 330, 470), V(0, 0, 10), false, 'farm'],
  top: [V(0.1, 720, 0.1), V(0, 0, 0), false, 'farm'],
  zone: [add(c, 95, 75, 115), add(c, 0, 0, 0), false, 'poultry'],
  house: [add(h, 36, 16, 40), add(h, 0, 2, 0), false, 'house'],
  aisle: [add(h, -D.hl + 1, 1.7, 0), add(h, 4, 1.2, 0), false, 'house'],
  cut: [add(h, 16, 7, 13), add(h, -3, 2.2, 0), true, 'house'],
};
const viewBtns = [...document.querySelectorAll('#views button')];
function view(name) {
  const [pos, target, cutaway, set] = views[name];
  viewBtns.forEach((b) => b.classList.toggle('on', b.dataset.v === name));
  cutPlane.constant = cutaway ? h.x : 1e5;
  showSet(set);
  goTo(pos, target);
}
viewBtns.forEach((b) => b.addEventListener('click', () => view(b.dataset.v)));
camera.position.copy(views.farm[0]);
controls.target.copy(views.farm[1]);
cutPlane.constant = 1e5;
showSet('farm');

// ---------- controls ----------
const state = { air: true, lit: true, roof: true, sat: true, spin: false, cur: 0, curTarget: 0 };
function toggle(id, key, fn) {
  const b = $(id);
  b.addEventListener('click', () => {
    state[key] = !state[key];
    b.setAttribute('aria-pressed', state[key]);
    fn(state[key]);
  });
}
const each = (fn) => houses.forEach(fn);
toggle('tAir', 'air', (on) => each((x) => (x.airflow.points.visible = on)));
toggle('tLit', 'lit', (on) => each((x) => x.equipment.setLights(on)));
toggle('tRoof', 'roof', (on) => each((x) => (x.structure.roof.visible = on)));
toggle('tSat', 'sat', (on) => site.setSatellite(on));
toggle('tSpin', 'spin', (on) => (controls.autoRotate = on));
site.setSatellite(true);

const day = $('day');
day.max = FLOCK.days;
function onDay() {
  const d = +day.value;
  const stg = d <= FLOCK.broodingDays ? ' · brooding' : d >= FLOCK.nearHarvestDay ? ' · near harvest' : '';
  $('dayV').textContent = `Day ${d}${stg}`;
  each((x) => x.flock.grow(d));
}
day.addEventListener('input', onDay);
onDay();

const cur = $('cur');
cur.addEventListener('input', () => {
  state.curTarget = cur.value / 100;
  $('curV').textContent = `${cur.value}%`;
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
  if (Math.abs(state.cur - state.curTarget) > 0.001) {
    state.cur += (state.curTarget - state.cur) * Math.min(1, dt * 5);
    each((x) => x.structure.setCurtains(state.cur));
  }
  // Animate airflow only when close enough to see it.
  const near = camera.position.distanceTo(c) < 260;
  if (state.air && !still && near) {
    each((x) => {
      x.equipment.fans.forEach((f) => (f.rotation.x += dt * 14));
      x.airflow.update(dt, state.cur);
    });
  }
  controls.update();
  site.followSun(controls.target);
  renderer.render(scene, camera);

  const w = stage.clientWidth, hh = stage.clientHeight;
  sets[active].forEach((p, i) => {
    tmp.copy(p[1]).project(camera);
    const hide = tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05 || (cutPlane.constant < 1e4 && p[1].x > cutPlane.constant + 0.5);
    tagEls[i].style.display = hide ? 'none' : 'block';
    if (!hide) tagEls[i].style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px,${(-tmp.y * 0.5 + 0.5) * hh}px)`;
  });
  requestAnimationFrame(loop);
}
$('load').remove();
loop();

window.__farm = { scene, camera, controls };
