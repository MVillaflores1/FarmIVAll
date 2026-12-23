import '@fontsource-variable/public-sans';
import * as THREE from 'three';
import {
  createIcons, Eye, Pencil, Undo2, Redo2, Save, Search, Map as MapIcon, LayoutGrid, Warehouse, House, Footprints, Scissors, Ruler,
  RotateCcw, RotateCw, RefreshCw, Copy, Trees, X, Trash2, MousePointer2, Info, ClipboardList, Bird, Layers,
  SquareDashedMousePointer, ClipboardCopy, Download, PiggyBank, Fence, Building2, Zap, Route, TreeDeciduous, Shapes, Pentagon, Lock, Group, Plus, FileImage, Sheet, Camera, FileDown, FileUp, MapPin, CopyPlus, CircleHelp, ChevronDown,
} from 'lucide';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './styles.css';
import { SITE, ZONES } from './config/site.js';
import { HOUSE as H, D, FLOCK, PAES_SPACE } from './config/poultry.js';
import { V, cutPlane } from './shared/helpers.js';
import { TYPES, GROUPS } from './catalog.js';
import { buildSite } from './site/index.js';
import { createWorld } from './world/items.js';
import { defaultLayout } from './world/defaults.js';
import { houseParts } from './zones/poultry/parts.js';
import { createEditor } from './editor/editor.js';
import { createMeasure } from './editor/measure.js';
import { createShapeTool, ZONE_COLORS, zoneArea, fmtArea, polyLength } from './editor/shapeTool.js';
import { STATUS, STATUSES, PHASE, PHASES, statusOf, phaseOf, peso } from './plan.js';
import { settings, applySettings, DEFAULT_RATES, len, money } from './settings.js';
import { bom, bomTotals, itemCost, costSource, MAT, MATERIALS } from './plan/materials.js';
import { schedule, parseDay, fmtDay, addDays, niceDay, today } from './plan/schedule.js';
import { checkRules, TARGETS } from './plan/rules.js';
import { renderSitePlan, buildingDrawing, svgToPng } from './plan/exporter.js';
import { production } from './plan/production.js';
import { farmRecord, starterItems, EMBED, FARM_ID } from './prototype/farmContext.js';
import { startBridge } from './prototype/bridge.js';
import { startDesigns } from './prototype/designs.js';
let bridgeSend = null;
import { getDownloads, listScenarios, saveScenario, loadScenario, deleteScenario } from './editor/storage.js';
import { createTerrain } from './site/terrain.js';
import { sunPosition, sunVector, createWind } from './site/climate.js';
import { parseKml, projector, ringArea } from './site/kml.js';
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
applySettings(draft?.settings);
// PROTOTYPE: a farm made in the SaaS wizard brings its own boundary and starter buildings, and has no satellite photo.
const protoFarm = farmRecord();
if (protoFarm && !draft) settings.boundary = protoFarm.ring;
const startLayout = () => (protoFarm ? starterItems(protoFarm) : null) || (Array.isArray(savedLayout) ? savedLayout : null) || defaultLayout();
world.load(draft?.items || startLayout());
const allHouses = () => world.list('broilerHouse');
// Houses drawn with the stock model (fans, airflow, curtains). Houses drawn from a Structures design have no such parts.
const houseItems = () => allHouses().filter((i) => i.handle);
const houses = () => houseItems().map((i) => i.handle);

// ---------- facts ----------
function facts() {
  const n = allHouses().length;
  const count = (t) => world.list(t).length;
  const rows = [
    ['Farm', (() => { const a = ringArea(site.ring); return `${(a / 4046.86).toFixed(1)} acres (${(a / 10000).toFixed(1)} ha)`; })()],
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
  list.innerHTML = `<option value="">${parts.length} items on the map: choose one</option>` + parts.map((p, i) => `<option value="${i}">${i + 1}. ${esc(p[0])}</option>`).join('');
  tagEls = [...tags.children];
  listEls = [...list.children];
  document.querySelectorAll('#sets button').forEach((b) => b.classList.toggle('on', b.dataset.s === name));
  $('iT').textContent = name === 'farm' ? 'Whole farm' : (focusHouse() ? world.nameOf(focusHouse()) : 'No broiler house yet');
  $('iD').textContent = parts.length ? 'Pick an item below, or click a number or anything on the model.' : 'Add a broiler house in the editor first.';
}
function pick(i, fly) {
  const p = parts[i];
  tagEls.forEach((e, j) => e.classList.toggle('on', j === i));
  list.value = String(i);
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
list.addEventListener('change', () => { if (list.value !== '') pick(+list.value, true); });
document.querySelectorAll('#sets button').forEach((b) => b.addEventListener('click', () => showSet(b.dataset.s)));

// ---------- camera views ----------
let tween = null;
function goTo(pos, target) {
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, k: 0 };
}
const add = (v, x, y, z) => v.clone().add(V(x, y, z));
const inHouse = (x, y, z) => focusHouse().group.localToWorld(V(x, y, z));   // follows the house wherever it is
const views = {
  // Narrow (phone) screens need the camera further back to fit the whole farm.
  // Fit the whole boundary on screen, whatever the screen's shape.
  farm: () => {
    const r = site.ring, xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const rad = Math.max(...r.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2, hf = Math.atan(Math.tan(vf) * camera.aspect);
    const dist = (rad / Math.sin(Math.min(vf, hf))) * (camera.aspect < 1 ? 0.8 : 0.7);
    const dir = V(80, 330, 470).normalize();
    return [V(cx, 0, cz).addScaledVector(dir, dist), V(cx, 0, cz), false, 'farm'];
  },
  top: () => {                                                // north up, fitted to the boundary
    const r = site.ring, xs = r.map((p) => p[0]), zs = r.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const w = Math.max(...xs) - Math.min(...xs), d = Math.max(...zs) - Math.min(...zs);
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const h = Math.max(d / 2 / t, w / 2 / (t * camera.aspect)) * 1.08;
    return [V(cx, h, cz + 0.01), V(cx, 0, cz), false, 'farm'];
  },
  house: () => [inHouse(36, 16, 40), inHouse(0, 2, 0), false, 'house'],
  aisle: () => [inHouse(-D.hl + 1, 1.7, 0), inHouse(4, 1.2, 0), false, 'house'],
  cut: () => [inHouse(16, 7, 13), inHouse(-3, 2.2, 0), true, 'house'],
};
const viewBtns = [...document.querySelectorAll('#views button[data-v]')];
const qTmp = new THREE.Quaternion();
let cutHouse = null;
function setCut(on) {
  // Cut the focused house across its middle and hide the other houses while cut.
  cutHouse = on ? focusHouse() : null;
  if (cutHouse) {
    cutHouse.group.getWorldQuaternion(qTmp);
    cutPlane.setFromNormalAndCoplanarPoint(V(-1, 0, 0).applyQuaternion(qTmp), cutHouse.group.getWorldPosition(V(0, 0, 0)));
  } else cutPlane.set(V(-1, 0, 0), 1e5);
  applyPlan();
}

// ---------- project plan: timeline, colors, checks, budget, schedule, materials, rules ----------
const plan = { color: 'none', mode: 'phase', upTo: 5, date: null };
const TIMELINE = ['Today: existing and under construction', 'Through Phase 1', 'Through Phase 2', 'Through Phase 3', 'Through Phase 4', 'Everything, including ideas'];
const layerOn = {};
let sched = new Map(), violations = [], badIds = new Set();
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const LISTED = (i) => !['tree', 'zone', 'roadSegment', 'pipeRun', 'fenceRun'].includes(i.type);

function dateRange() {
  const v = [...sched.values()];
  if (!v.length) return null;
  return [new Date(Math.min(...v.map((s) => s.start))), new Date(Math.max(...v.map((s) => s.end)))];
}
function shownOnTimeline(i) {
  if (layerOn[TYPES[i.type].group] === false) return false;
  if (i.type === 'zone') return state.zones;
  const st = statusOf(i);
  if (st === 'existing') return true;
  if (plan.mode === 'date') {
    const s = sched.get(i.id);
    if (!s || !plan.date) return st === 'building';
    return s.start <= plan.date;
  }
  if (st === 'building') return true;
  if (st === 'idea') return plan.upTo >= 5;
  return plan.upTo >= phaseOf(i);
}
const progressColor = (i) => {
  const p = +i.progress || 0;
  if (statusOf(i) === 'existing' || p >= 100) return 0x18a058;
  return p > 0 ? 0xf2a400 : 0x9aa3ab;
};
function applyPlan() {
  world.list().forEach((i) => {
    if (!i.group) return;
    i.group.visible = shownOnTimeline(i) && (!cutHouse || i.type !== 'broilerHouse' || i === cutHouse);
    const color = plan.color === 'status' ? STATUS[statusOf(i)].color
      : plan.color === 'phase' ? (statusOf(i) === 'existing' ? STATUS.existing.color : PHASE[phaseOf(i)]?.color)
        : plan.color === 'progress' ? progressColor(i)
          : plan.color === 'flock' ? (i.type === 'broilerHouse' ? flockColor(i) : null) : null;
    world.tint(i, color);
  });
}
function refreshPlan() {
  sched = schedule(world.list().filter(LISTED));
  violations = checkRules(world, site.ring, (i) => i.group?.visible !== false);
  badIds = new Set(violations.flatMap((v) => [v.a.id, v.b?.id].filter(Boolean)));
}
function focusItem(i) {
  const [fw] = TYPES[i.type].footprint(i.dims || {});
  const d = Math.max(25, Math.min(fw, 200) * 1.6);
  goTo(V(i.x + d * 0.6, d * 0.7, i.z + d), V(i.x, 0, i.z));
  if (editor.on) editor.select([i]); else showInfo(i);
}

function planPanel() {
  refreshPlan();
  // Checks: broken spacing rules.
  $('checks').innerHTML = violations.length
    ? violations.map((v, k) => `<button data-v="${k}"><svg class="lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg><span><b>${esc(world.nameOf(v.a))}</b> is ${len(v.dist)} from ${v.b ? '<b>' + esc(world.nameOf(v.b)) + '</b>' : 'the boundary'}<small>Needs at least ${len(+v.rule.min, 0)}</small></span></button>`).join('')
    : '<p class="chk-ok">All spacing rules are met.</p>';

  // Budget by phase, using typed costs or the materials estimate.
  const all = world.list().filter(LISTED);
  const sum = (arr) => arr.reduce((t, i) => t + itemCost(i), 0);
  const rows = [
    ...PHASES.map((p) => [p.label, all.filter((i) => statusOf(i) !== 'existing' && statusOf(i) !== 'idea' && phaseOf(i) === p.key), p.color]),
    ['Ideas', all.filter((i) => statusOf(i) === 'idea'), STATUS.idea.color],
  ].filter(([, arr]) => arr.length);
  const planned = all.filter((i) => statusOf(i) !== 'existing');
  const total = sum(planned.filter((i) => statusOf(i) !== 'idea'));
  const noCost = planned.filter((i) => !itemCost(i)).length;
  $('budget').innerHTML = rows.map(([l, arr, c]) =>
    `<div class="brow"><span class="sw" style="background:${hex(c)}"></span><span>${l}</span><span class="n">${arr.length} items</span><b>${sum(arr) ? money(sum(arr)) : '—'}</b></div>`).join('')
    + `<div class="brow tot"><span></span><span>Total (excluding ideas)</span><span></span><b>${total ? money(total) : '—'}</b></div>`
    + (noCost ? `<p class="note">${noCost} planned item${noCost > 1 ? 's have' : ' has'} no cost yet: enter material prices below, or type a cost on the item.</p>` : '');

  // Schedule (Gantt).
  const range = dateRange();
  if (!range) $('gantt').innerHTML = '<p class="muted small0">No dates yet. Select an item in Edit mode and give it a start date and duration, or make it start after another item.</p>';
  else {
    const [a, b] = range, span = Math.max(1, (b - a) / 864e5 + 1);
    const pct = (dt) => ((dt - a) / 864e5 / span) * 100;
    const t = today(), tp = pct(t);
    const rowsG = [...sched.entries()].map(([id, s]) => [world.items.get(id), s]).filter(([i]) => i).sort((x, y) => x[1].start - y[1].start);
    $('gantt').innerHTML = `<div class="gantt"><div class="scale"><span>${niceDay(a)}</span><span>${niceDay(b)}</span></div>`
      + rowsG.map(([i, s]) => `<div class="g" data-id="${i.id}" title="${esc(world.nameOf(i))}: ${niceDay(s.start)} – ${niceDay(s.end)} (${s.days} days)"><span>${esc(world.nameOf(i))}</span><div class="track"><div class="bar" style="left:${pct(s.start)}%;width:${Math.max(1.5, (s.days / span) * 100)}%"><i style="width:${+i.progress || 0}%"></i></div>${tp >= 0 && tp <= 100 ? `<div class="todayl" style="left:${tp}%"></div>` : ''}</div></div>`).join('') + '</div>';
  }

  // Materials with editable prices.
  const mats = bomTotals(planned.filter((i) => statusOf(i) !== 'idea'));
  const matTotal = mats.reduce((t, m) => t + m.qty * (+settings.prices[m.key] || 0), 0);
  $('materials').innerHTML = mats.length ? `<table class="mat"><thead><tr><th>Material</th><th>Qty</th><th>Price (${esc(settings.currency)})</th><th>Amount</th></tr></thead><tbody>`
    + mats.map((m) => `<tr><td>${esc(m.label)}</td><td class="n">${m.qty.toLocaleString()} ${m.unit}</td><td><input data-price="${m.key}" inputmode="decimal" value="${settings.prices[m.key] ?? ''}" placeholder="0" aria-label="Price per ${m.unit} for ${esc(m.label)}"></td><td class="n">${settings.prices[m.key] ? money(m.qty * settings.prices[m.key]) : '—'}</td></tr>`).join('')
    + `</tbody><tfoot><tr><td colspan="3">Materials total</td><td class="n">${matTotal ? money(matTotal) : '—'}</td></tr></tfoot></table>` : '<p class="muted small0">No planned items to estimate.</p>';
  $('rates').innerHTML = Object.entries(DEFAULT_RATES).map(([k, r]) => `<label>${esc(r.label)} (${r.unit})<input data-rate="${k}" inputmode="decimal" value="${settings.rates[k]}"></label>`).join('');

  // Spacing rules.
  const opts = TARGETS().map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('');
  $('rules').innerHTML = settings.rules.map((r, k) => `<div class="rule" data-r="${k}"><input type="checkbox" data-f="on" ${r.on ? 'checked' : ''} aria-label="Rule ${k + 1} on"><select data-f="a" aria-label="Rule ${k + 1}: this item">${opts.replace('<option value="@boundary">Farm boundary</option>', '')}</select><input data-f="min" inputmode="decimal" value="${r.min}" aria-label="Minimum metres"><select data-f="b" aria-label="Rule ${k + 1}: must be this far from">${opts}</select><button data-f="del" aria-label="Remove rule">✕</button></div>`).join('');
  [...$('rules').children].forEach((row, k) => { row.querySelector('[data-f=a]').value = settings.rules[k].a; row.querySelector('[data-f=b]').value = settings.rules[k].b; });

  // Projects list.
  const items = all.filter((i) => statusOf(i) !== 'existing');
  const groups = [...PHASES.map((p) => [p.label, items.filter((i) => statusOf(i) !== 'idea' && phaseOf(i) === p.key)]), ['Ideas', items.filter((i) => statusOf(i) === 'idea')]];
  $('projects').innerHTML = groups.filter(([, a]) => a.length).map(([l, a]) =>
    `<h4>${l}</h4>` + a.map((i) => `<button data-id="${i.id}"><span class="sw" style="background:${hex(STATUS[statusOf(i)].color)}"></span>${esc(world.nameOf(i))}<em>${itemCost(i) ? money(itemCost(i)) : ''}</em></button>`).join('')).join('');

  // Map legend.
  const key = plan.color === 'phase' ? [['Existing', STATUS.existing.color], ...PHASES.map((p) => [p.label, p.color])]
    : plan.color === 'status' ? STATUSES.map((s) => [s.label, s.color])
      : plan.color === 'progress' ? [['Not started', 0x9aa3ab], ['In progress', 0xf2a400], ['Done / existing', 0x18a058]]
        : plan.color === 'flock' ? [['Mortality under 3%', 0x18a058], ['3–6%', 0xf2a400], ['Over 6%', 0xd1355b], ['No records', 0x9aa3ab]] : [];
  $('legend').innerHTML = key.map(([l, c]) => `<span><i style="background:${hex(c)}"></i>${l}</span>`).join('');
  syncTimeline();
}
function syncTimeline() {
  const r = $('timeline');
  if (plan.mode === 'phase') {
    r.min = 0; r.max = 5; r.step = 1; r.value = plan.upTo;
    $('timelineV').textContent = TIMELINE[plan.upTo];
    $('ticks').innerHTML = '<span>Today</span><span>P1</span><span>P2</span><span>P3</span><span>P4</span><span>All</span>';
    return;
  }
  const range = dateRange();
  if (!range) { $('timelineV').textContent = 'Give items start dates to use the date timeline'; $('ticks').innerHTML = ''; return; }
  const days = Math.round((range[1] - range[0]) / 864e5);
  r.min = 0; r.max = days; r.step = 1;
  if (!plan.date || plan.date < range[0] || plan.date > range[1]) plan.date = range[1];
  r.value = Math.round((plan.date - range[0]) / 864e5);
  $('timelineV').textContent = `As of ${niceDay(plan.date)}`;
  $('ticks').innerHTML = `<span>${niceDay(range[0])}</span><span>${niceDay(range[1])}</span>`;
}
document.querySelectorAll('#colorBy button').forEach((b) => b.addEventListener('click', () => {
  plan.color = b.dataset.c;
  document.querySelectorAll('#colorBy button').forEach((x) => x.classList.toggle('on', x === b));
  applyPlan(); planPanel();
}));
document.querySelectorAll('#tlMode button').forEach((b) => b.addEventListener('click', () => {
  plan.mode = b.dataset.m;
  document.querySelectorAll('#tlMode button').forEach((x) => x.classList.toggle('on', x === b));
  syncTimeline(); applyPlan(); editor.deselectHidden();
}));
$('timeline').addEventListener('input', (e) => {
  if (plan.mode === 'phase') { plan.upTo = +e.target.value; $('timelineV').textContent = TIMELINE[plan.upTo]; }
  else { const r = dateRange(); if (r) { plan.date = addDays(r[0], +e.target.value); $('timelineV').textContent = `As of ${niceDay(plan.date)}`; } }
  applyPlan();
  editor.deselectHidden();
});
$('projects').addEventListener('click', (e) => { const b = e.target.closest('button[data-id]'); const i = b && world.items.get(+b.dataset.id); if (i) focusItem(i); });
$('gantt').addEventListener('click', (e) => { const g = e.target.closest('.g'); const i = g && world.items.get(+g.dataset.id); if (i) focusItem(i); });
$('checks').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-v]'); const v = b && violations[+b.dataset.v];
  if (!v) return;
  if (editor.on) editor.select([v.a, v.b].filter(Boolean)); else showInfo(v.a);
  focusItem(v.a);
});
$('materials').addEventListener('change', (e) => {
  const k = e.target.dataset.price; if (!k) return;
  const v = parseFloat(String(e.target.value).replace(/[^\d.]/g, ''));
  if (Number.isFinite(v) && v > 0) settings.prices[k] = v; else delete settings.prices[k];
  editor.touch(); planPanel();
});
$('rates').addEventListener('change', (e) => {
  const k = e.target.dataset.rate; if (!k) return;
  const v = parseFloat(e.target.value);
  if (Number.isFinite(v) && v > 0) settings.rates[k] = v; else e.target.value = settings.rates[k];
  editor.touch(); planPanel();
});
$('rules').addEventListener('change', (e) => {
  const row = e.target.closest('.rule'); if (!row) return;
  const r = settings.rules[+row.dataset.r], f = e.target.dataset.f;
  if (f === 'on') r.on = e.target.checked;
  else if (f === 'min') { const v = parseFloat(e.target.value); if (Number.isFinite(v) && v >= 0) r.min = v; }
  else r[f] = e.target.value;
  editor.touch(); planPanel(); editor.refresh();
});
$('rules').addEventListener('click', (e) => {
  if (e.target.dataset.f !== 'del') return;
  settings.rules.splice(+e.target.closest('.rule').dataset.r, 1);
  editor.touch(); planPanel(); editor.refresh();
});
$('ruleAdd').addEventListener('click', () => {
  settings.rules.push({ id: 'r' + Date.now().toString(36), a: '@building', b: '@building', min: 10, on: true });
  editor.touch(); planPanel();
});
function showInfo(i) {
  if (!i) return;
  if (i.type === 'zone') {
    $('iT').textContent = world.nameOf(i);
    const inside = itemsInZone(i);
    $('iD').textContent = `${fmtArea(zoneArea(i))}. ${inside.length ? 'Contains ' + summarize(inside) + '.' : 'Nothing placed inside yet.'}${i.notes ? ' ' + i.notes : ''}`;
    return;
  }
  $('iT').textContent = world.nameOf(i);
  const bits = [STATUS[statusOf(i)].label];
  if (statusOf(i) !== 'existing') bits.push(PHASE[phaseOf(i)]?.label);
  if (itemCost(i)) bits.push(`${money(itemCost(i))}${costSource(i) === 'estimated' ? ' est.' : ''}`);
  const sc = sched.get(i.id);
  if (sc) bits.push(`${niceDay(sc.start)} – ${niceDay(sc.end)}`);
  if (+i.progress) bits.push(`${i.progress}% done`);
  $('iD').textContent = `${bits.filter(Boolean).join(' · ')}. ${i.notes ? i.notes + ' ' : ''}${TYPES[i.type].info}`;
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
const state = { air: true, lit: true, roof: true, sat: true, spin: false, tags: true, zones: true, cur: 0, curTarget: 0, day: 22 };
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
    h.structure.setCurtains(h.tunnel ? 1 : state.cur);
    if (h.day !== state.day) { h.flock.grow(state.day); h.day = state.day; }
  });
}
toggle('tAir', 'air', syncHouses);
toggle('tLit', 'lit', syncHouses);
toggle('tRoof', 'roof', syncHouses);
toggle('tSat', 'sat', (on) => { site.setSatellite(on); if (env.terrain) updateTerrain(); });
toggle('tSpin', 'spin', (on) => (controls.autoRotate = on));
toggle('tTags', 'tags', () => (tags.hidden = editor.on || !state.tags));
toggle('tZones', 'zones', () => { applyPlan(); zoneLabels.hidden = !state.zones; });
site.setSatellite(!protoFarm);
if (protoFarm) { const t = document.getElementById('tSat'); if (t) t.setAttribute('aria-pressed', 'false'); document.querySelector('.brand span').textContent = protoFarm.name; }
if (EMBED) document.body.classList.add('embedded');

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
// The measure tool listens first, so a tap while measuring never selects or moves anything.
const measure = createMeasure({
  scene, camera, dom: renderer.domElement,
  ui: { toggle: $('tMeasure'), chip: $('measureChip'), readout: $('measureV'), undo: $('mUndo'), clear: $('mClear') },
});
// Zone drawing and corner handles also listen ahead of the editor.
const shapeTool = createShapeTool({
  scene, camera, controls, dom: renderer.domElement, world, getEditor: () => editor,
  ui: {
    draw: $('zDraw'), finish: $('zFinish'), cancel: $('zCancel'), chip: $('zoneChip'), chipText: $('zoneChipText'),
    onCreated() { showTab('details'); setTimeout(() => { $('edName').focus(); $('edName').select(); }, 60); },
  },
});
$('zDraw2').addEventListener('click', () => shapeTool.start('zone'));
const editor = createEditor({
  scene, camera, controls, dom: renderer.domElement, stage, world, ring: site.ring, defaults: defaultLayout,
  ui: {
    toggle: $('tEdit'), tools: document.createElement('div'),   // the catalog's visibility is handled by CSS (body.editing)
    hint: $('edHint'), selected: $('edSel'), selType: $('edType'),
    name: $('edName'), dims: $('edDims'), readout: $('edReadout'),
    save: $('edSave'), saveStatus: $('edSaveStat'), download: $('edDownload'),
    rotL: $('edRotL'), rotR: $('edRotR'), rot90: $('edRot90'), dup: $('edDup'), del: $('edDel'), clearTrees: $('edTrees'),
    undo: $('edUndo'), redo: $('edRedo'), reset: $('edReset'), copy: $('edCopy'), out: $('edOut'),
    actions: $('edActions'), multi: $('edMulti'), multiTitle: $('edMultiTitle'), multiList: $('edMultiList'),
    multiReadout: $('edMultiReadout'), multiCost: $('edMultiCost'), mStatus: $('edMStatus'), mPhase: $('edMPhase'),
    status: $('edStatus'), phase: $('edPhase'), cost: $('edCost'), notes: $('edNotes'),
    box: $('selbox'), boxTrees: $('edBoxTrees'), deselect: $('edDeselect'), selAll: $('edSelAll'),
    posE: $('edPosE'), posN: $('edPosN'), rot: $('edRot'), paint: $('edPaint'), wallColors: $('edWallColors'), roofColors: $('edRoofColors'),
    lock: $('edLock'), lockLabel: $('edLockLabel'), group: $('edGroup'), groupLabel: $('edGroupLabel'), locked: $('edLocked'), dragInfo: $('dragInfo'),
  },
  onChange() {
    bridgeSend?.();
    syncHouses();
    facts();
    applyPlan();
    planPanel();
    tags.hidden = editor?.on || !state.tags;
    showSet(active);
    renderZones();
    if (typeof updateTerrain === 'function' && world.list('spotHeight').length) updateTerrain();
    renderLivestock();
    renderFlock();
    renderCycle();
  },
  onSelect(item) {
    if (item?.type === 'broilerHouse') focus = item;
    zoneDetails(item);
    itemExtras(item);
    if (item) { showInfo(item); if (!editor?.on) showTab('details'); }
  },
  onSelection(n, changed) {
    bridgeSend?.();
    $('selCount').textContent = n === 1 ? '1 selected' : `${n} selected`;
    if (n && changed) showTab('details');
  },
  busy: () => measure.on || shapeTool.busy,
  extraBad: (i) => badIds.has(i.id),
});

// ---------- app chrome: mode switch, inspector tabs, catalog ----------
function setMode(edit) {
  if (editor.on !== edit) editor.setOn(edit);
  $('modeView').classList.toggle('on', !edit);
  if (edit) { setCut(false); viewBtns.forEach((b) => b.classList.remove('on')); showTab('details'); }
}
$('tEdit').addEventListener('click', () => setMode(true));
$('modeView').addEventListener('click', () => setMode(false));
// Add: jump straight to the catalog from either mode.
function openCatalog() {
  setMode(true);
  if (typeof foldPalette === 'function') foldPalette(false);
  const q = $('palSearch');
  q.value = ''; renderPalette('');
  q.focus();
  $('palette').scrollIntoView?.({ block: 'nearest' });
}
$('addBtn').addEventListener('click', () => (EMBED && parent !== window ? parent.postMessage({ type: 'farmivall:add-structure' }, location.origin) : openCatalog()));
// PROTOTYPE: structures added through the workspace's quiz arrive queued in localStorage (or by message) and are placed here.
function placeQueued() {
  if (!protoFarm && FARM_ID === 'demo' && !EMBED) return;
  const key = `PROTOTYPE-farmivall-pending-${FARM_ID}`;
  let q = [];
  try { q = JSON.parse(localStorage.getItem(key)) || []; localStorage.removeItem(key); } catch (e) { return; }
  q.forEach((d, k) => {
    const t = controls.target;
    editor.addItem({ ...d, x: +(t.x + 6 + k * 14).toFixed(1), z: +(t.z + 6).toFixed(1) });
  });
  if (q.length) { setMode(true); showTab('details'); }
}
addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.type === 'farmivall:place-queued') placeQueued(); });
setTimeout(placeQueued, 800);
// PROTOTYPE: inside the workspace, the planner is only the map; the workspace draws all controls through the bridge.
if (EMBED) setTimeout(() => {   // after the whole module has run
  setMode(true);
  const pressed = (id) => document.getElementById(id)?.getAttribute('aria-pressed') === 'true';
  const syncDesigns = startDesigns(world, { onChange: () => editor.touch() });
  setTimeout(syncDesigns, 900);   // buildings are drawn from their Structures design
  bridgeSend = startBridge({
    editor, world, view, focusItem, syncDesigns, clickEl: (id) => document.getElementById(id)?.click(),
    layers: () => ({ tSat: pressed('tSat'), tZones: pressed('tZones'), tTags: pressed('tTags'), tTerrain: pressed('tTerrain'), tContours: pressed('tContours') }),
    measureOn: () => pressed('tMeasure'),
  });
  setTimeout(bridgeSend, 600);
}, 0);
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'a' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;
  e.preventDefault(); openCatalog();
});

const tabBtns = [...document.querySelectorAll('.tabs button')];
function showTab(name) {
  tabBtns.forEach((b) => { b.classList.toggle('on', b.dataset.tab === name); b.setAttribute('aria-selected', b.dataset.tab === name); });
  document.querySelectorAll('.tab').forEach((t) => (t.hidden = t.dataset.panel !== name));
}
tabBtns.forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

const GROUP_ICON = { Survey: 'map-pin', Poultry: 'bird', Swine: 'piggy-bank', Cattle: 'fence', Buildings: 'building-2', Utilities: 'zap', Access: 'route', Nature: 'tree-deciduous' };
function renderPalette(q = '') {
  const t = q.trim().toLowerCase();
  $('palList').innerHTML = GROUPS.map((g) => {
    const items = Object.entries(TYPES).filter(([, x]) => x.group === g && !x.hidden && (!t || x.label.toLowerCase().includes(t) || g.toLowerCase().includes(t)));
    return items.length ? `<h4><i data-lucide="${GROUP_ICON[g]}"></i>${g}</h4>` + items.map(([k, x]) => `<button data-type="${k}" title="${esc(x.info)}">${esc(x.label)}${x.draw ? '<em>draw</em>' : ''}</button>`).join('') : '';
  }).join('') || '<p class="muted">No matching items.</p>';
  icons();
}
$('palList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-type]');
  if (!b) return;
  // Roads, pipes and fences are drawn point by point; everything else drops at the center of the view.
  if (TYPES[b.dataset.type].draw) shapeTool.start(b.dataset.type); else editor.add(b.dataset.type);
});
$('palSearch').addEventListener('input', (e) => renderPalette(e.target.value));
const ICONS = {
  Eye, Pencil, Undo2, Redo2, Save, Search, Map: MapIcon, LayoutGrid, Warehouse, House, Footprints, Scissors, Ruler,
  RotateCcw, RotateCw, RefreshCw, Copy, Trees, X, Trash2, MousePointer2, Info, ClipboardList, Bird, Layers,
  SquareDashedMousePointer, ClipboardCopy, Download, PiggyBank, Fence, Building2, Zap, Route, TreeDeciduous, Shapes, Pentagon, Lock, Group, Plus, FileImage, Sheet, Camera, FileDown, FileUp, MapPin, CopyPlus, CircleHelp, ChevronDown,
};
function icons() { createIcons({ icons: ICONS }); }
renderPalette();
icons();
onDay();
facts();
applyPlan();
planPanel();
showSet('farm');
editor.setSaved({ isDirty: !!draft?.dirty, at: draft && !draft.dirty ? draft.at : 0, where: '' });

// Use the layout saved on claude.ai unless this browser has newer unsaved edits.
loadSaved().then((cloud) => {
  if (!cloud) return;
  if (draft?.dirty && draft.at > cloud.savedAt) { editor.setSaved({ isDirty: true, at: cloud.savedAt, where: 'cloud' }); return; }
  applySettings(cloud.settings);
  world.load(cloud.items);
  editor.setSaved({ isDirty: false, at: cloud.savedAt, where: 'cloud' });
  editor.refresh();
  syncHouses(); facts(); applyPlan(); planPanel(); showSet(active);
});

// ---------- item details: cost, schedule, progress, photos, drawing ----------
let extrasItem = null;
const hasDrawing = (i) => i && (i.type === 'broilerHouse' || TYPES[i.type].paint);
function itemExtras(item) {
  const box = $('edExtras');
  const show = editor.on && item && editor.items.length === 1 && item.type !== 'zone' && item.type !== 'tree';
  box.hidden = !show;
  extrasItem = show ? item : null;
  if (!show) return;
  const T = TYPES[item.type];
  $('xDesignL').hidden = !T.designs;
  if (T.designs) { $('xDesign').innerHTML = Object.entries(T.designs).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join(''); $('xDesign').value = item.design || 'open'; }
  const grazing = item.type === 'paddock' || item.type === 'corral';
  $('xStock').hidden = !grazing;
  if (grazing) {
    const a = item.type === 'paddock' ? zoneArea(item) : item.dims.w * item.dims.d;
    $('xStock').textContent = `${fmtArea(a)} · ${(+item.dims.heads || 0)} head · ${(((+item.dims.heads || 0) / a) * 10000).toFixed(1)} head per hectare`;
  }
  const b = bom(item), src = costSource(item), c = itemCost(item);
  $('xCost').innerHTML = src === 'entered' ? `${money(c)} <span>typed in</span>`
    : src === 'estimated' ? `${money(c)} <span>estimated from materials</span>`
      : `— <span>${b.length ? 'enter prices under Plan › Materials, or type a cost above' : 'type a cost above'}</span>`;
  $('xBom').innerHTML = b.map(({ key, qty }) => `<tr><td>${esc(MAT[key].label)}</td><td>${qty.toLocaleString()} ${MAT[key].unit}</td></tr>`).join('');
  $('xStart').value = item.start || '';
  $('xDays').value = item.days || '';
  const others = world.list().filter((i) => LISTED(i) && i !== item);
  $('xAfter').innerHTML = '<option value="">—</option>' + others.map((i) => `<option value="${i.id}">${esc(world.nameOf(i))}</option>`).join('');
  $('xAfter').value = item.after || '';
  const sc = sched.get(item.id);
  $('xStart').disabled = !!item.after;
  $('xStart').title = item.after && sc ? `Starts ${niceDay(sc.start)}, after ${world.nameOf(world.items.get(+item.after) || {})}` : '';
  $('xProg').value = +item.progress || 0;
  $('xProgV').textContent = `${+item.progress || 0}%`;
  $('xPhotos').innerHTML = (item.photos || []).map((ph) => `<a href="${ph.url.startsWith('/_blob/') || ph.url.startsWith('https://') ? esc(ph.url) : '#'}" target="_blank" rel="noopener"><img src="${esc(ph.url)}" alt="Site photo"></a>`).join('');
  $('xDrawing').hidden = !hasDrawing(item);
}
const setX = (key, value) => {
  const i = extrasItem; if (!i) return;
  editor.checkpoint();
  if (value === '' || value == null) delete i[key]; else i[key] = value;
  editor.commit();
};
$('xStart').addEventListener('change', (e) => setX('start', e.target.value));
$('xDesign').addEventListener('change', (e) => { const i = extrasItem; if (!i) return; editor.checkpoint(); i.design = e.target.value === 'open' ? undefined : e.target.value; world.rebuild(i); editor.commit(); });
$('xDays').addEventListener('change', (e) => { const v = Math.round(+e.target.value); setX('days', v > 0 ? v : ''); });
$('xAfter').addEventListener('change', (e) => setX('after', e.target.value ? +e.target.value : ''));
$('xProg').addEventListener('input', (e) => ($('xProgV').textContent = `${e.target.value}%`));
$('xProg').addEventListener('change', (e) => setX('progress', +e.target.value || ''));
// Photos go to the artifact's file storage on claude.ai.
const assetsP = typeof window.claude?.use === 'function' ? window.claude.use('assets').catch(() => null) : Promise.resolve(null);
assetsP.then((a) => { if (a) $('xAddPhoto').hidden = false; });
$('xAddPhoto').addEventListener('click', () => $('xFile').click());
$('xFile').addEventListener('change', async (e) => {
  const assets = await assetsP, i = extrasItem;
  const files = [...e.target.files].filter((f) => f.type.startsWith('image/'));
  e.target.value = '';
  if (!assets || !i || !files.length) return;
  $('xAddPhoto').disabled = true;
  try {
    const added = [];
    for (const f of files) { const r = await assets.upload(f); added.push({ id: r.id, url: r.url, at: fmtDay(today()) }); }
    editor.checkpoint();
    i.photos = [...(i.photos || []), ...added];
    editor.commit();
  } catch (err) {
    $('xCost').insertAdjacentHTML('afterend', `<p class="muted small0">Couldn’t upload: ${esc(err?.message || 'try again')}</p>`);
  } finally { $('xAddPhoto').disabled = false; }
});

// ---------- dialog + file saving ----------
function openModal(title, bodyHtml, actions) {
  $('mTitle').textContent = title;
  $('mBody').innerHTML = bodyHtml;
  $('mFoot').innerHTML = actions.map((a, k) => `<button class="btn ${a.primary ? 'primary' : ''}" data-a="${k}">${a.label}</button>`).join('');
  $('mFoot').onclick = (e) => { const b = e.target.closest('button[data-a]'); if (b) actions[+b.dataset.a].run(b); };
  $('modal').hidden = false;
}
const closeModal = () => { $('modal').hidden = true; $('mBody').innerHTML = ''; };
$('mClose').addEventListener('click', closeModal);
$('modal').addEventListener('click', (e) => { if (e.target === $('modal')) closeModal(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('modal').hidden) closeModal(); });
async function saveFile(name, data, btn) {
  const dl = await getDownloads();
  try {
    if (dl) await dl.save({ filename: name, data });
    else {
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = Object.assign(document.createElement('a'), { href: url, download: name });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    if (btn) { const t = btn.textContent; btn.textContent = 'Saved'; setTimeout(() => (btn.textContent = t), 1800); }
  } catch (err) {
    if (err?.code !== 'declined' && btn) { btn.textContent = 'Couldn’t save here'; }
  }
}
const stamp = () => fmtDay(today());

$('xDrawing').addEventListener('click', async () => {
  const i = extrasItem; if (!hasDrawing(i)) return;
  const svg = buildingDrawing(i, world.nameOf);
  const name = world.nameOf(i).replace(/[^\w\s.-]/g, '').trim().replace(/\s+/g, '-') || 'building';
  openModal(`${world.nameOf(i)}: plan and section`, svg, [
    { label: 'Download SVG', run: (b) => saveFile(`${name}-drawing.svg`, svg, b) },
    { label: 'Download PNG', primary: true, run: async (b) => saveFile(`${name}-drawing.png`, await svgToPng(svg), b) },
  ]);
});
$('expPlan').addEventListener('click', () => {
  const hide = houseItems().map((h) => h.handle.airflow.points);
  const canvas = renderSitePlan({ scene, world, ring: site.ring, hideDuring: hide, title: 'Site plan' });
  openModal('Site plan', `<img src="${canvas.toDataURL('image/jpeg', 0.85)}" alt="Site plan">`, [
    { label: 'Download PNG', run: (b) => canvas.toBlob((blob) => saveFile(`farm-site-plan-${stamp()}.png`, blob, b), 'image/png') },
    { label: 'Download PDF', primary: true, run: async (b) => {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 420, 297);
      saveFile(`farm-site-plan-${stamp()}.pdf`, pdf.output('blob'), b);
    } },
  ]);
});
$('expCsv').addEventListener('click', (e) => {
  const planned = world.list().filter((i) => LISTED(i) && statusOf(i) !== 'existing' && statusOf(i) !== 'idea');
  const rows = [['Material', 'Quantity', 'Unit', `Price (${settings.currency})`, 'Amount']]
    .concat(bomTotals(planned).map((m) => [m.label, m.qty, m.unit, settings.prices[m.key] || '', settings.prices[m.key] ? Math.round(m.qty * settings.prices[m.key]) : '']));
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  saveFile(`farm-materials-${stamp()}.csv`, csv, e.currentTarget);
});

// ---------- livestock and utility sizing ----------
const SIZING_LABELS = {
  waterBroiler: 'Water per broiler (L/day)', waterPig: 'Water per pig (L/day)', waterCattle: 'Water per head of cattle (L/day)',
  manureBroiler: 'Manure per broiler (kg/day)', manurePig: 'Manure per pig (kg/day)', manureCattle: 'Manure per head of cattle (kg/day)',
  storageDays: 'Days of water to store', fanW: 'Fan power (W)', fanHours: 'Fan hours per day', bulbW: 'Bulb power (W)', bulbHours: 'Light hours per day',
  pumpW: 'Pump power (W)', pumpHours: 'Pump hours per day', otherKwh: 'Other loads (kWh/day)', panelW: 'Solar panel rating (W)',
  sunHours: 'Peak sun hours', losses: 'System efficiency (0–1)', nightShare: 'Share of use at night (0–1)', batteryDays: 'Days of battery backup', dod: 'Battery usable depth (0–1)',
};
$('sizingIn').innerHTML = Object.entries(SIZING_LABELS).map(([k, l]) => `<label>${l}<input data-sz="${k}" inputmode="decimal"></label>`).join('');
$('sizingIn').addEventListener('change', (e) => {
  const k = e.target.dataset.sz; if (!k) return;
  const v = parseFloat(e.target.value);
  if (Number.isFinite(v) && v >= 0) settings.sizing[k] = v;
  editor.touch(); renderLivestock();
});
const TANK_M3 = Math.PI * 1.8 * 1.8 * 2.6;      // the tank drawn on the plan
function renderLivestock() {
  const z = settings.sizing, fmtN = (n, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d });
  document.querySelectorAll('#sizingIn input').forEach((i) => (i.value = z[i.dataset.sz]));
  const houses = allHouses().filter((i) => statusOf(i) !== 'idea');
  const sumDim = (types, k) => world.list().filter((i) => types.includes(i.type) && statusOf(i) !== 'idea').reduce((t, i) => t + (+i.dims?.[k] || 0), 0);
  const birds = houses.length * FLOCK.heads, pigs = sumDim(['piggery'], 'heads'), cattle = sumDim(['corral', 'paddock'], 'heads');
  $('heads').innerHTML = `<dt>Broilers</dt><dd>${fmtN(birds)} (${houses.length} houses)</dd><dt>Pigs</dt><dd>${fmtN(pigs)}</dd><dt>Cattle</dt><dd>${fmtN(cattle)}</dd>`;
  // Water.
  const litres = birds * z.waterBroiler + pigs * z.waterPig + cattle * z.waterCattle;
  const need = (litres * z.storageDays) / 1000, tanks = world.list('waterTank').length, have = tanks * TANK_M3;
  $('waterOut').innerHTML = `<dt>Daily use</dt><dd>${fmtN(litres)} L</dd><dt>Storage for ${z.storageDays} days</dt><dd>${fmtN(need, 1)} m³</dd>`
    + `<dt>Tanks on the plan</dt><dd class="${have >= need ? 'ok' : 'bad'}">${tanks} × ${TANK_M3.toFixed(1)} m³ = ${fmtN(have, 1)} m³</dd>`;
  // Solar.
  const fans = houses.reduce((t, h) => t + (h.handle?.equipment?.counts?.fans || 0) + (h.handle?.tunnel ? 4 : 0), 0);
  const bulbs = houses.reduce((t, h) => t + (h.handle?.equipment?.counts?.bulbs || 0), 0);
  const pumps = world.list('pumpHouse').length || 1;
  const kwh = (fans * z.fanW * z.fanHours + bulbs * z.bulbW * z.bulbHours + pumps * z.pumpW * z.pumpHours) / 1000 + z.otherKwh;
  const panels = Math.ceil(kwh / ((z.panelW / 1000) * z.sunHours * Math.max(0.1, z.losses)));
  const placed = world.list('solarRow').reduce((t, r) => t + Math.floor((r.dims?.length || 0) / settings.rates.panelWidth), 0);
  const battery = (kwh * z.nightShare * z.batteryDays) / Math.max(0.1, z.dod);
  $('solarOut').innerHTML = `<dt>Daily use</dt><dd>${fmtN(kwh, 1)} kWh</dd><dt>Loads</dt><dd>${fans} fans, ${bulbs} bulbs, ${pumps} pump${pumps > 1 ? 's' : ''}</dd>`
    + `<dt>Panels needed (${z.panelW} W)</dt><dd>${panels}</dd><dt>Panels on the plan</dt><dd class="${placed >= panels ? 'ok' : 'bad'}">${placed} in ${world.list('solarRow').length} rows</dd>`
    + `<dt>Battery</dt><dd>${fmtN(battery, 1)} kWh usable</dd>`;
  // Manure.
  const kg = birds * z.manureBroiler + pigs * z.manurePig + cattle * z.manureCattle;
  const shedArea = world.list('compostShed').reduce((t, c) => t + (c.dims?.w || 0) * (c.dims?.d || 0), 0);
  const month = (kg * 30) / 1000, pile = (month / 0.6) / 1.5;   // about 0.6 t per m³, piled 1.5 m high
  const pigKg = pigs * z.manurePig, digester = (pigKg * 2 * 40) / 1000;   // 1:1 water, about 40 days in the digester
  $('manureOut').innerHTML = `<dt>Fresh manure</dt><dd>${fmtN(kg)} kg/day · ${fmtN(month, 1)} t/month</dd>`
    + `<dt>Composting area for a month</dt><dd>about ${fmtN(pile)} m²</dd><dt>Compost sheds on the plan</dt><dd class="${shedArea >= pile ? 'ok' : 'warn2'}">${fmtN(shedArea)} m²</dd>`
    + (pigs ? `<dt>Biogas digester for the pigs</dt><dd>about ${fmtN(digester, 1)} m³</dd>` : '');
}

renderLivestock();

// ---------- production year: cycles, birds sold, feed ----------
const CYCLE_FIELDS = [['growDays', 'Days growing'], ['cleanDays', 'Days cleaning and resting'], ['liveKg', 'Live weight at sale (kg)'],
  ['mortalityPct', 'Expected mortality (%)'], ['fcr', 'Feed per kg gained (FCR)'], ['feedBagKg', 'Feed bag size (kg)']];
$('cycleIn').innerHTML = CYCLE_FIELDS.map(([k, l]) => `<label class="fld">${l}<input data-cy="${k}" inputmode="decimal"></label>`).join('');
$('cycleIn').addEventListener('change', (e) => {
  const k = e.target.dataset.cy; if (!k) return;
  const v = parseFloat(e.target.value);
  const ok = Number.isFinite(v) && v >= 0 && (k !== 'growDays' || v >= 1) && (k !== 'mortalityPct' || v < 100) && (k !== 'feedBagKg' || v > 0);
  if (ok) settings.sizing[k] = v;
  editor.touch(); renderCycle();
});
$('tStagger').addEventListener('click', (e) => {
  settings.sizing.stagger = settings.sizing.stagger ? 0 : 1;
  editor.touch(); renderCycle();
});
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function renderCycle() {
  const z = settings.sizing, fmtN = (n, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d });
  document.querySelectorAll('#cycleIn input').forEach((i) => (i.value = z[i.dataset.cy]));
  $('tStagger').setAttribute('aria-pressed', String(!!z.stagger));
  const houses = allHouses().filter((i) => statusOf(i) !== 'idea');
  const n = houses.length;
  const { cycle, perYear, feedCycle, bagsCycle, yearBirds, yearLive, yearFeed, gap } = production(z, FLOCK.heads, n);
  $('cycleOut').innerHTML = n ? `<dt>Cycle length</dt><dd>${fmtN(cycle)} days · ${fmtN(perYear, 1)} flocks per house per year</dd>`
    + `<dt>Chicks per placement</dt><dd>${fmtN(FLOCK.heads)} per house</dd>`
    + `<dt>Birds sold per year</dt><dd>${fmtN(yearBirds)} (${fmtN(yearLive / 1000, 1)} t live)</dd>`
    + `<dt>Feed per flock, one house</dt><dd>${fmtN(feedCycle / 1000, 1)} t · ${fmtN(bagsCycle)} bags</dd>`
    + `<dt>Feed per year, all houses</dt><dd>${fmtN(yearFeed / 1000, 1)} t</dd>`
    + (z.stagger && n > 1 ? `<dt>New flock placed</dt><dd>every ${fmtN(gap, 1)} days, rotating houses</dd>` : `<dt>Placement</dt><dd>all houses together, ${fmtN(perYear, 1)} times a year</dd>`)
    : '<dt>Broiler houses</dt><dd>none on the plan</dd>';
  // 12-month strip: one row per house, green while growing, grey while cleaning.
  if (!n) { $('cycleChart').innerHTML = ''; return; }
  const W = 300, rowH = 16, top = 16, lab = 46, days = 365, sx = (d) => lab + (d / days) * (W - lab);
  let svg = `<svg viewBox="0 0 ${W} ${top + n * (rowH + 4) + 4}" role="img" aria-label="Year plan: growing and cleaning periods for each house">`;
  MONTHS.forEach((m, k) => { const x = sx((k * days) / 12); svg += `<line x1="${x}" x2="${x}" y1="${top - 2}" y2="${top + n * (rowH + 4)}" class="cgrid"/><text x="${x + 2}" y="10" class="cmon">${m}</text>`; });
  houses.forEach((h, k) => {
    const y = top + k * (rowH + 4), off = gap * k;
    svg += `<text x="0" y="${y + 12}" class="clab">${esc(world.nameOf(h)).slice(0, 9)}</text>`;
    for (let t = off - cycle; t < days; t += cycle) {
      const g0 = Math.max(0, t), g1 = Math.min(days, t + z.growDays), c1 = Math.min(days, t + cycle);
      if (g1 > g0) svg += `<rect x="${sx(g0)}" y="${y}" width="${sx(g1) - sx(g0)}" height="${rowH}" rx="2" class="cgrow"/>`;
      const c0 = Math.max(0, t + z.growDays);
      if (c1 > c0) svg += `<rect x="${sx(c0)}" y="${y}" width="${sx(c1) - sx(c0)}" height="${rowH}" rx="2" class="cclean"/>`;
    }
  });
  $('cycleChart').innerHTML = svg + '</svg><div class="clegend"><span><i class="cgrow"></i>Growing</span><span><i class="cclean"></i>Cleaning and rest</span></div>';
}
renderCycle();

// ---------- flock records from the broiler app ----------
const mortality = (f) => (f && f.alive + f.deaths > 0 ? (f.deaths / (f.alive + f.deaths)) * 100 : null);
function flockColor(i) {
  const m = mortality(i.flockLog);
  return m == null ? 0x9aa3ab : m < 3 ? 0x18a058 : m < 6 ? 0xf2a400 : 0xd1355b;
}
function renderFlock() {
  const hs = allHouses();
  const rows = hs.filter((h) => h.flockLog);
  $('flockTable').innerHTML = rows.length ? `<table class="cmp"><thead><tr><th>House</th><th>Day</th><th>Alive</th><th>Deaths</th><th>Mortality</th><th>Avg kg</th></tr></thead><tbody>`
    + rows.map((h) => { const f = h.flockLog, m = mortality(f); return `<tr><td>${esc(world.nameOf(h))}</td><td>${f.day ?? '—'}</td><td>${(f.alive ?? 0).toLocaleString()}</td><td>${(f.deaths ?? 0).toLocaleString()}</td><td>${m == null ? '—' : m.toFixed(1) + '%'}</td><td>${f.weight ?? '—'}</td></tr>`; }).join('')
    + '</tbody></table>' : '';
}
$('flockImport').addEventListener('click', () => $('flockFile').click());
$('flockFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  const lines = (await f.text()).split(/\r?\n/).map((l) => l.split(/[,;\t]/).map((t) => t.trim())).filter((r) => r.length >= 2 && r[0]);
  const hs = allHouses();
  const find = (key) => hs.find((h) => world.nameOf(h).toLowerCase() === key.toLowerCase()) || hs[parseInt(key, 10) - 1] || hs.find((h) => world.nameOf(h).replace(/\D/g, '') === key.replace(/\D/g, '') && key.replace(/\D/g, ''));
  let n = 0;
  editor.checkpoint();
  lines.forEach(([key, day, alive, deaths, weight]) => {
    const h = key && find(key);
    if (!h || !Number.isFinite(+day)) return;
    h.flockLog = { day: +day, alive: +alive || 0, deaths: +deaths || 0, weight: Number.isFinite(+weight) ? +weight : null, date: fmtDay(today()) };
    n++;
  });
  editor.commit();
  renderFlock();
  $('flockTable').insertAdjacentHTML('afterbegin', `<p class="muted small0">${n ? `Updated ${n} house${n > 1 ? 's' : ''}.` : 'No rows matched a house. Use the house name (e.g. House 1) or its number in the first column.'}</p>`);
});
renderFlock();

// ---------- phone: fold the catalog away so the map stays visible ----------
const palette = $('palette'), palToggle = $('palToggle');
const phone = matchMedia('(max-width: 900px)');
function foldPalette(fold) { palette.classList.toggle('folded', fold); palToggle.setAttribute('aria-expanded', String(!fold)); }
palToggle.addEventListener('click', () => foldPalette(!palette.classList.contains('folded')));
foldPalette(phone.matches);
phone.addEventListener('change', (e) => foldPalette(e.matches));

// ---------- plans (scenarios) ----------
function stats() {
  const planned = world.list().filter((i) => LISTED(i) && statusOf(i) !== 'idea');
  const sumDim = (types, k) => planned.filter((i) => types.includes(i.type)).reduce((t, i) => t + (+i.dims?.[k] || 0), 0);
  return {
    houses: planned.filter((i) => i.type === 'broilerHouse').length,
    birds: planned.filter((i) => i.type === 'broilerHouse').length * FLOCK.heads,
    pigs: sumDim(['piggery'], 'heads'),
    cattle: sumDim(['corral', 'paddock'], 'heads'),
    buildings: planned.filter((i) => !TYPES[i.type].flat).length,
    cost: Math.round(planned.filter((i) => statusOf(i) !== 'existing').reduce((t, i) => t + itemCost(i), 0)),
    zones: world.list('zone').length,
    roads: Math.round(world.list('roadPath').reduce((t, r) => t + polyLength(r.dims.points), 0)),
  };
}
const STAT_ROWS = [['houses', 'Broiler houses'], ['birds', 'Birds per cycle'], ['pigs', 'Pigs'], ['cattle', 'Cattle'], ['buildings', 'Buildings and structures'], ['roads', 'Road length (m)'], ['zones', 'Zones'], ['cost', 'Planned cost']];
let scenarios = [];
async function renderScenarios() {
  $('scenName').value = settings.scenario;
  try { scenarios = await listScenarios(); } catch (e) { scenarios = []; }
  $('scenList').innerHTML = scenarios.length ? scenarios.map((sc) => `<div class="srow"><b>${esc(sc.name)}</b><span>${niceDay(new Date(sc.savedAt))}</span><button data-open="${esc(sc.id)}">Open</button><button data-del="${esc(sc.id)}" aria-label="Delete ${esc(sc.name)}">Delete</button></div>`).join('')
    : '<p class="muted small0">Save this plan to keep a copy, then try changes and compare them side by side.</p>';
  const cur = stats(), cols = [{ name: settings.scenario + ' (open)', stats: cur }, ...scenarios.slice(0, 3)];
  $('scenCompare').innerHTML = scenarios.length ? `<table class="cmp"><thead><tr><th></th>${cols.map((c) => `<th>${esc(c.name)}</th>`).join('')}</tr></thead><tbody>`
    + STAT_ROWS.map(([k, l]) => `<tr><td>${l}</td>${cols.map((c) => `<td>${c.stats?.[k] == null ? '—' : k === 'cost' ? (c.stats[k] ? money(c.stats[k]) : '—') : c.stats[k].toLocaleString()}</td>`).join('')}</tr>`).join('') + '</tbody></table>' : '';
}
$('scenName').addEventListener('change', (e) => { settings.scenario = e.target.value.trim() || 'Main plan'; editor.touch(); renderScenarios(); });
$('scenSave').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  const name = settings.scenario || 'Plan';
  b.disabled = true;
  try { await saveScenario(name, world.serialize(), stats()); await renderScenarios(); }
  catch (err) { $('scenList').insertAdjacentHTML('afterbegin', '<p class="muted small0">Couldn’t save the plan copy just now; try again.</p>'); }
  finally { b.disabled = false; }
});
$('scenList').addEventListener('click', async (e) => {
  const open = e.target.dataset.open, del = e.target.dataset.del;
  if (open) {
    const sc = await loadScenario(open);
    if (!sc) return;
    editor.checkpoint();
    applySettings(sc.settings);
    world.load(sc.items);
    settings.scenario = sc.name;
    if (settings.boundary) site.setBoundary(settings.boundary); else site.setBoundary(null);
    editor.commit();
    boundaryNote(); renderScenarios();
  }
  if (del) { await deleteScenario(del); renderScenarios(); }
});
renderScenarios();

// ---------- units, currency, help ----------
$('units').value = settings.units;
$('currency').value = settings.currency;
$('units').addEventListener('change', (e) => { settings.units = e.target.value; editor.touch(); planPanel(); renderZones(); facts(); editor.refresh(); });
$('currency').addEventListener('change', (e) => { settings.currency = e.target.value.trim().slice(0, 4) || '₱'; editor.touch(); planPanel(); });
function showHelp() {
  openModal('FarmIVAll: quick start', `<div class="help" style="background:var(--panel);padding:18px 22px;border-radius:10px;max-width:760px;margin:0 auto;color:var(--ink)">
    <h3>Getting around</h3><ol><li>Drag to orbit, scroll or pinch to zoom, and use the view buttons (Farm, Plan view, House, Aisle, Cutaway).</li><li>Click anything to see what it is. Numbered markers list the main items.</li></ol>
    <h3>Changing the farm</h3><ol><li>Press <b>Add</b> (or <kbd>A</kbd>) and pick from the catalog: buildings, tanks, solar, roads, fences and more; roads, pipes, fences and paddocks are drawn point by point.</li><li>Click to select, drag empty ground to box-select, drag to move. Use the toolbar to rotate, duplicate, group, lock or delete.</li><li>Set name, status, phase, cost, size, colors, schedule and progress in <b>Details</b>.</li><li>Press <b>Save</b> to keep the farm on claude.ai.</li></ol>
    <h3>Planning</h3><ol><li><b>Zones</b>: draw and name areas. <b>Plan</b>: plans, colors, timeline, checks, budget, schedule, materials, rules and exports.</li><li><b>Livestock</b>: flock, head counts, water, solar and manure sizing. <b>Layers</b>: terrain, sun, wind, boundary, categories, snapping and units.</li></ol>
    <h3>Keyboard</h3><table>
      <tr><td><kbd>Ctrl</kbd>+<kbd>S</kbd></td><td>Save</td><td><kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd></td><td>Undo / redo</td></tr>
      <tr><td><kbd>A</kbd></td><td>Add something</td><td><kbd>Ctrl</kbd>+<kbd>D</kbd></td><td>Duplicate</td></tr><tr><td><kbd>Ctrl</kbd>+<kbd>A</kbd></td><td>Select all</td></tr>
      <tr><td><kbd>R</kbd> / <kbd>Shift</kbd>+<kbd>R</kbd></td><td>Rotate 15°</td><td><kbd>Delete</kbd></td><td>Delete selection</td></tr>
      <tr><td><kbd>Shift</kbd>+click</td><td>Add to selection</td><td><kbd>Alt</kbd> while dragging</td><td>Skip snapping</td></tr>
      <tr><td><kbd>Enter</kbd> / double-click</td><td>Finish drawing</td><td><kbd>Esc</kbd></td><td>Cancel / deselect</td></tr></table>
    <p class="muted" style="margin-top:16px">Touch: in Edit, one finger selects and drags; two fingers zoom and turn the camera.</p></div>`, [{ label: 'Got it', primary: true, run: () => { closeModal(); try { localStorage.setItem('farmivall-help-seen', '1'); } catch (e) { /* ignore */ } } }]);
}
$('help').addEventListener('click', showHelp);
try { if (!localStorage.getItem('farmivall-help-seen')) setTimeout(showHelp, 600); } catch (e) { /* ignore */ }

// ---------- site conditions: terrain, sun, wind, surveyed boundary ----------
const terrain = createTerrain({ scene, satMaterial: site.satMesh.material });
const env = { terrain: false, contours: true, arrows: true, exag: 3, interval: 0.5, sun: false, hour: 12, date: today() };
function updateTerrain() {
  const pts = world.list('spotHeight').map((i) => [i.x, i.z, +(i.dims?.elev ?? 0)]);
  const ok = terrain.setPoints(pts);
  $('terrNote').textContent = ok
    ? (() => { const [lo, hi] = terrain.range(); return `${pts.length} spot heights · ground from ${lo.toFixed(1)} m to ${hi.toFixed(1)} m (${(hi - lo).toFixed(1)} m of fall).`; })()
    : `Add ${3 - pts.length} more spot height${3 - pts.length === 1 ? '' : 's'} (catalog › Survey), or import a heights file, to see slopes, contours and drainage.`;
  const on = env.terrain && ok;
  terrain.setExaggeration(env.exag);
  terrain.setOptions({ contours: env.contours, arrows: env.arrows, interval: env.interval });
  terrain.setMaterial(state.sat && site.hasSatellite ? site.satMesh.material : new THREE.MeshStandardMaterial({ color: 0x8db35a, roughness: 1 }));
  terrain.enable(on);
  site.satMesh.visible = !on && state.sat && site.hasSatellite;
  site.landMesh.visible = !on && !(state.sat && site.hasSatellite);
  world.setHeight(on ? terrain.heightAt : null);
  site.setLift(on ? terrain.heightAt : null);
}
const sw = (id, key, fn) => $(id).addEventListener('click', (e) => { const b = e.currentTarget; const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); env[key] = v; fn?.(v); });
sw('tTerrain', 'terrain', updateTerrain);
sw('tContours', 'contours', updateTerrain);
sw('tArrows', 'arrows', updateTerrain);
$('terrEx').addEventListener('change', (e) => { env.exag = +e.target.value; updateTerrain(); });
$('terrInt').addEventListener('change', (e) => { env.interval = +e.target.value; updateTerrain(); });
// Heights file: one point per line as east, north, elevation (metres, farm coordinates).
$('importHeights').addEventListener('click', () => $('heightsFile').click());
$('heightsFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  const rows = (await f.text()).split(/\r?\n/).map((l) => l.split(/[,;\t]/).map((t) => parseFloat(t))).filter((r) => r.length >= 3 && r.slice(0, 3).every(Number.isFinite));
  if (!rows.length) { $('terrNote').textContent = 'No points found. Use one line per point: east, north, elevation (metres).'; return; }
  editor.checkpoint();
  rows.forEach(([E, N, el]) => world.add({ type: 'spotHeight', x: E, z: -N, dims: { elev: el }, status: 'existing' }));
  editor.commit();
  if (!env.terrain) $('tTerrain').click(); else updateTerrain();
});

// Sun: real position for a date and time, or the default afternoon light.
$('sunDate').value = fmtDay(env.date);
$('sunLat').value = settings.latitude;
function updateSun() {
  const h = Math.floor(env.hour), m = Math.round((env.hour - h) * 60);
  $('sunV').textContent = `${h}:${String(m).padStart(2, '0')}`;
  if (!env.sun) { site.setSun(null); return; }
  const p = sunPosition(settings.latitude, env.date, env.hour);
  site.setSun(sunVector(p));
  $('sunV').textContent += p.elevation > 0 ? ` · sun ${Math.round(p.elevation)}° up` : ' · below the horizon';
}
sw('tSun', 'sun', updateSun);
$('sunHour').addEventListener('input', (e) => { env.hour = +e.target.value; updateSun(); });
$('sunDate').addEventListener('change', (e) => { env.date = parseDay(e.target.value) || today(); updateSun(); });
$('sunLat').addEventListener('change', (e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) { settings.latitude = v; editor.touch(); } updateSun(); });

// Wind streaks across the whole map.
const xsB = site.ring.map((p) => p[0]), zsB = site.ring.map((p) => p[1]);
const wind = createWind(scene, [Math.min(...xsB) - 60, Math.min(...zsB) - 60, Math.max(...xsB) + 60, Math.max(...zsB) + 60], (x, z) => terrain.heightAt(x, z));
$('wind').addEventListener('change', (e) => wind.set(e.target.value));

// Surveyed boundary from Google Earth.
function boundaryNote() {
  const a = ringArea(site.ring);
  $('kmlNote').textContent = site.boundaryIsTraced
    ? `Traced from your satellite screenshot and scaled to ${SITE.acres} acres. Import a Google Earth KML for the surveyed boundary and survey points.`
    : `Surveyed boundary from KML: ${(a / 4046.86).toFixed(2)} acres (${(a / 10000).toFixed(2)} ha).`;
  $('resetBoundary').hidden = site.boundaryIsTraced;
  facts();
}
if (settings.boundary) site.setBoundary(settings.boundary);
boundaryNote();
$('importKml').addEventListener('click', () => $('kmlFile').click());
$('kmlFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  let k;
  try { k = parseKml(await f.text()); } catch (err) { $('kmlNote').textContent = err.message; return; }
  if (!k.polygons.length && !k.points.length) { $('kmlNote').textContent = 'No boundary or points found in that file.'; return; }
  const poly = k.polygons.sort((a, b) => b.length - a.length)[0];
  const ref = poly || k.points.map((p) => [p.lon, p.lat]);
  const lat0 = ref.reduce((t, c) => t + c[1], 0) / ref.length, lon0 = ref.reduce((t, c) => t + c[0], 0) / ref.length;
  const proj = projector(lat0, lon0);
  // Line the imported shape up with the current boundary's center (the satellite image has no coordinates).
  const cx = xsB.reduce((t, v) => t + v, 0) / xsB.length, cz = zsB.reduce((t, v) => t + v, 0) / zsB.length;
  const raw = poly ? poly.map(proj) : null;
  const ox = raw ? cx - raw.reduce((t, p) => t + p[0], 0) / raw.length : cx, oz = raw ? cz - raw.reduce((t, p) => t + p[1], 0) / raw.length : cz;
  const ring = raw ? raw.map(([x, z]) => [+(x + ox).toFixed(2), +(z + oz).toFixed(2)]) : null;
  if (ring && ring.length > 3 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
  const pts = k.points.map((p) => { const [x, z] = proj([p.lon, p.lat]); return { ...p, x: x + ox, z: z + oz }; });
  const withAlt = pts.filter((p) => p.alt != null);
  const a = ring ? ringArea(ring) : 0;
  openModal('Import from Google Earth', `<div style="background:var(--panel);padding:16px;border-radius:10px;max-width:560px;margin:0 auto">
    ${ring ? `<p><b>Boundary:</b> ${ring.length} corners, ${(a / 4046.86).toFixed(2)} acres (${(a / 10000).toFixed(2)} ha). The current boundary is ${(ringArea(site.ring) / 4046.86).toFixed(2)} acres.</p>` : ''}
    ${pts.length ? `<p><b>Points:</b> ${pts.length}${withAlt.length ? `, ${withAlt.length} with elevation (added as spot heights)` : ''}.</p>` : ''}
    <p class="muted">The imported shape is centered on the current boundary. If the satellite map doesn't line up, turn it off under Layers.</p></div>`, [
    { label: 'Cancel', run: closeModal },
    { label: ring ? 'Use this boundary' : 'Add points', primary: true, run: () => {
      if (ring) { site.setBoundary(ring); settings.boundary = ring; }
      if (pts.length) {
        editor.checkpoint();
        pts.forEach((p) => world.add({ type: 'spotHeight', x: +p.x.toFixed(2), z: +p.z.toFixed(2), dims: { elev: p.alt ?? 0 }, name: p.name, status: 'existing' }));
        editor.commit();
      } else editor.touch();
      boundaryNote(); planPanel(); editor.refresh(); closeModal();
    } },
  ]);
});
$('resetBoundary').addEventListener('click', () => { site.setBoundary(null); settings.boundary = null; editor.touch(); boundaryNote(); planPanel(); editor.refresh(); });

// ---------- layers by category + snapping ----------
const LAYER_GROUPS = [...GROUPS, 'Zones'];
$('layerList').innerHTML = LAYER_GROUPS.map((g) => `<button class="switch" data-layer="${g}" aria-pressed="true"><span>${g}</span></button>`).join('');
$('layerList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-layer]');
  if (!b) return;
  const on = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', on);
  layerOn[b.dataset.layer] = on;
  if (b.dataset.layer === 'Nature') world.setTreesVisible(on);
  if (b.dataset.layer === 'Zones') zoneLabels.hidden = !on || !state.zones;
  applyPlan();
  editor.deselectHidden();
});
const syncSnap = () => editor.setSnap(+$('snapGrid').value, $('tSnapEdges').getAttribute('aria-pressed') === 'true');
$('snapGrid').addEventListener('change', syncSnap);
$('tSnapEdges').addEventListener('click', (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); syncSnap(); });

// ---------- zones you draw ----------
const zoneLabels = $('zoneLabels');
function inPoly([x, z], ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const itemsInZone = (zn) => { const ring = world.corners(zn); return world.list().filter((i) => i.type !== 'zone' && i.type !== 'tree' && inPoly([i.x, i.z], ring)); };
function summarize(list) {
  const c = {};
  list.forEach((i) => { const l = i.name && i.type === 'broilerHouse' ? 'broiler house' : TYPES[i.type].label.toLowerCase(); c[l] = (c[l] || 0) + 1; });
  return Object.entries(c).map(([l, n]) => `${n} ${l}${n > 1 && !l.endsWith('s') ? 's' : ''}`).join(', ');
}
let zoneEls = [];
function renderZones() {
  const zones = world.list('zone');
  zoneLabels.innerHTML = zones.map((z) => `<button class="zlabel" data-id="${z.id}" style="--zc:${esc(z.color || '#2f9e6b')}">${esc(world.nameOf(z))}<small>${fmtArea(zoneArea(z))}</small></button>`).join('');
  zoneEls = [...zoneLabels.children].map((el) => [el, world.items.get(+el.dataset.id)]);
  $('zoneList').innerHTML = zones.length ? zones.map((z) => {
    const inside = itemsInZone(z);
    return `<button class="zrow" data-id="${z.id}"><i style="background:${esc(z.color || '#2f9e6b')}"></i><div><b>${esc(world.nameOf(z))}</b><span>${fmtArea(zoneArea(z))}${inside.length ? ' · ' + inside.length + ' item' + (inside.length > 1 ? 's' : '') : ''}</span></div></button>`;
  }).join('') : '<p class="empty">No zones yet. Draw one to mark out an area of the farm.</p>';
}
function focusZone(z) {
  const ring = world.corners(z), xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 30);
  goTo(V(z.x + span * 0.3, span * 1.1, z.z + span * 0.9), V(z.x, 0, z.z));
  if (editor.on) editor.select([z]); else { showInfo(z); }
}
zoneLabels.addEventListener('click', (e) => { const b = e.target.closest('.zlabel'); const z = b && world.items.get(+b.dataset.id); if (z) { if (editor.on) editor.select([z]); else { showInfo(z); showTab('details'); } } });
$('zoneList').addEventListener('click', (e) => { const b = e.target.closest('.zrow'); const z = b && world.items.get(+b.dataset.id); if (z) focusZone(z); });
function zoneDetails(item) {
  const isZone = item?.type === 'zone';
  $('zoneExtra').hidden = !isZone;
  if (!isZone) return;
  $('zColors').innerHTML = ZONE_COLORS.map((c) => `<button data-c="${c}" style="background:${c}" class="${c === item.color ? 'on' : ''}" aria-label="Color ${c}"></button>`).join('');
  const inside = itemsInZone(item);
  $('zStats').innerHTML = `<dt>Area</dt><dd>${fmtArea(zoneArea(item))}</dd><dt>Hectares</dt><dd>${(zoneArea(item) / 10000).toFixed(2)} ha</dd><dt>Corners</dt><dd>${item.dims.points.length}</dd><dt>Inside</dt><dd>${inside.length ? esc(summarize(inside)) : 'Nothing yet'}</dd>`;
}
$('zColors').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-c]');
  const z = editor.items.length === 1 && editor.items[0].type === 'zone' ? editor.items[0] : null;
  if (!b || !z) return;
  editor.checkpoint();
  z.color = b.dataset.c;
  world.rebuild(z);
  editor.commit();
  zoneDetails(z);
});
const zTmp = new THREE.Vector3();
function placeZoneLabels() {
  if (zoneLabels.hidden) return;
  const w = stage.clientWidth, hh = stage.clientHeight;
  zoneEls.forEach(([el, z]) => {
    if (!z) return;
    zTmp.set(z.x, 1, z.z).project(camera);
    const off = zTmp.z > 1 || Math.abs(zTmp.x) > 1.1 || Math.abs(zTmp.y) > 1.1;
    el.style.display = off ? 'none' : 'flex';
    if (!off) el.style.translate = `${(zTmp.x * 0.5 + 0.5) * w}px ${(-zTmp.y * 0.5 + 0.5) * hh}px`;
  });
}
renderZones();

let framed = false;
// ---------- resize + loop ----------
new ResizeObserver(() => {
  const w = stage.clientWidth, hh = stage.clientHeight;
  renderer.setSize(w, hh, false);
  camera.aspect = w / hh;
  camera.updateProjectionMatrix();
  if (!framed && w > 0) { framed = true; camera.position.copy(views.farm()[0]); }
  // Catalog opening or closing changes the map width: re-fit the whole-farm view, unless the camera was moved by hand.
  else if (w > 0 && !tween) {
    const [, t] = views.farm(), p = views.farm.last;
    if (p && controls.target.distanceTo(t) < 1 && camera.position.distanceTo(p) < 2) goTo(views.farm()[0], t);
  }
  views.farm.last = views.farm()[0];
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
    hs.forEach((h) => h.structure.setCurtains(h.tunnel ? 1 : state.cur));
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
  shapeTool.update();
  wind.update(dt);
  // Animals walk only where the camera is close enough to see them.
  if (!still) world.list().forEach((i) => { if (i.handle?.animate && i.group?.visible && camera.position.distanceTo(i.group.position) < 260) i.handle.animate(dt); });
  renderer.render(scene, camera);
  placeZoneLabels();

  if (!tags.hidden) {
    const w = stage.clientWidth, hh = stage.clientHeight, cutOn = cutPlane.constant < 1e4;
    // Markers that would sit on top of another hide until you zoom in; the selected one always shows.
    const shown = [], order = parts.map((_, i) => i).sort((a, b) => tagEls[b].classList.contains('on') - tagEls[a].classList.contains('on'));
    order.forEach((i) => {
      const p = parts[i];
      worldOf(p, tmp);
      const cutAway = cutOn && cutPlane.distanceToPoint(tmp) < -0.5;
      tmp.project(camera);
      const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * hh;
      const hide = tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05 || cutAway || (p[3] && !p[3].visible)
        || shown.some(([sx, sy]) => Math.abs(sx - x) < 24 && Math.abs(sy - y) < 24);
      tagEls[i].style.display = hide ? 'none' : 'block';
      if (!hide) { shown.push([x, y]); tagEls[i].style.transform = `translate(${x}px,${y}px)`; }
    });
  }
  requestAnimationFrame(loop);
}
$('load').remove();
loop();

window.__farm = { scene, camera, controls, world };
