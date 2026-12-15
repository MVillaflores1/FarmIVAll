// Where the farm layout is kept.
// - Draft: every edit is written to this browser right away, so nothing is lost on a reload.
// - Saved: the Save button stores the layout with the artifact on claude.ai (works on any
//   device, and Claude can read it). Outside claude.ai, Save keeps it in this browser.

import { FARM_ID } from '../prototype/farmContext.js';
// PROTOTYPE: each prototype farm keeps its own draft; only the demo farm uses the claude.ai save.
const DRAFT = FARM_ID === 'demo' ? 'farmivall-draft-v3' : `farmivall-draft-v3-${FARM_ID}`;
const OLD_DRAFT = 'farmivall-layout-v2';
const DOC = 'layouts/current';
const TREES = 'layouts/current-trees';

import { serializeSettings } from '../settings.js';

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

let dbP = null, dlP = null;
const use = (name) => (typeof window.claude?.use === 'function' ? window.claude.use(name).catch(() => null) : Promise.resolve(null));
const getDb = () => (dbP ||= timeout(use('db'), 15000).catch(() => null));
export const getDownloads = () => (dlP ||= timeout(use('downloads'), 15000).catch(() => null));

export function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT));
    if (d && Array.isArray(d.items)) return d;
    const old = JSON.parse(localStorage.getItem(OLD_DRAFT));
    if (Array.isArray(old)) return { items: old, at: 0, dirty: true };
  } catch (e) { /* storage unavailable */ }
  return null;
}
export function writeDraft(items, dirty) {
  try { localStorage.setItem(DRAFT, JSON.stringify({ items, settings: serializeSettings(), at: Date.now(), dirty })); } catch (e) { /* storage unavailable */ }
}
export function clearDraft() {
  try { localStorage.removeItem(DRAFT); localStorage.removeItem(OLD_DRAFT); } catch (e) { /* ignore */ }
}

// Trees are many and simple, so they go in their own compact document.
const split = (items) => ({
  main: items.filter((i) => i.type !== 'tree'),
  trees: items.filter((i) => i.type === 'tree').map((t) => (t.status && t.status !== 'existing'
    ? [t.id, t.x, t.z, t.dims?.size ?? 5, t.status, t.phase || 1] : [t.id, t.x, t.z, t.dims?.size ?? 5])),
});
const join = (main, trees) => [...main, ...trees.map(([id, x, z, size, status, phase]) =>
  (status ? { id, type: 'tree', x, z, dims: { size }, status, phase } : { id, type: 'tree', x, z, dims: { size } }))];

// Returns { items, savedAt } from claude.ai, or null when there is no saved layout or no cloud.
export async function loadSaved() {
  if (FARM_ID !== 'demo') return null;   // PROTOTYPE farms stay in this browser
  const db = await getDb();
  if (!db) return null;
  try {
    const [a, b] = await timeout(Promise.all([db.doc(DOC).get(), db.doc(TREES).get()]), 12000);
    if (!a.exists) return null;
    const d = a.data();
    return { items: join(d.items || [], b.exists ? b.data().trees || [] : []), settings: d.settings || null, savedAt: d.savedAt || 0 };
  } catch (e) {
    return null;
  }
}

// Returns 'cloud' or 'browser' for where it was saved; throws if saving failed.
export async function save(items) {
  const db = FARM_ID === 'demo' ? await getDb() : null;   // PROTOTYPE farms save to this browser only
  const savedAt = Date.now();
  if (!db) { writeDraft(items, false); return { where: 'browser', savedAt }; }
  const { main, trees } = split(items);
  await timeout(db.doc(TREES).set({ trees, savedAt }), 20000);
  await timeout(db.doc(DOC).set({ items: main, settings: serializeSettings(), savedAt, version: 3 }), 20000);
  writeDraft(items, false);
  return { where: 'cloud', savedAt };
}

// ---------- scenarios: named copies of the whole plan ----------
const SCEN = 'layouts/current/scenarios';
const LOCAL_SCEN = FARM_ID === 'demo' ? 'farmivall-scenarios-v1' : `farmivall-scenarios-v1-${FARM_ID}`;
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL_SCEN)) || {}; } catch (e) { return {}; } };
const writeLocal = (o) => { try { localStorage.setItem(LOCAL_SCEN, JSON.stringify(o)); } catch (e) { /* full or unavailable */ } };

// Returns [{ id, name, savedAt, stats }] newest first.
export async function listScenarios() {
  const db = await getDb();
  if (!db) return Object.entries(readLocal()).map(([id, s]) => ({ id, name: s.name, savedAt: s.savedAt, stats: s.stats })).sort((a, b) => b.savedAt - a.savedAt);
  const snap = await timeout(db.collection(SCEN).get(), 12000);
  return snap.docs.map((d) => { const v = d.data(); return { id: d.id, name: v.name, savedAt: v.savedAt, stats: v.stats }; }).sort((a, b) => b.savedAt - a.savedAt);
}
export async function saveScenario(name, items, stats) {
  const id = 's' + Date.now().toString(36);
  const { main, trees } = split(items);
  const doc = { name: String(name).slice(0, 60), items: main, trees, settings: serializeSettings(), stats, savedAt: Date.now() };
  const db = await getDb();
  if (!db) { const all = readLocal(); all[id] = doc; writeLocal(all); return id; }
  await timeout(db.doc(`${SCEN}/${id}`).set(doc), 20000);
  return id;
}
export async function loadScenario(id) {
  const db = await getDb();
  const d = db ? (await timeout(db.doc(`${SCEN}/${id}`).get(), 12000)).data() : readLocal()[id];
  return d ? { name: d.name, items: join(d.items || [], d.trees || []), settings: d.settings } : null;
}
export async function deleteScenario(id) {
  const db = await getDb();
  if (!db) { const all = readLocal(); delete all[id]; writeLocal(all); return; }
  await timeout(db.doc(`${SCEN}/${id}`).delete(), 12000);
}
