// Where the farm layout is kept.
// - Draft: every edit is written to this browser right away, so nothing is lost on a reload.
// - Saved: the Save button stores the layout with the artifact on claude.ai (works on any
//   device, and Claude can read it). Outside claude.ai, Save keeps it in this browser.

const DRAFT = 'farmivall-draft-v3';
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
  const db = await getDb();
  const savedAt = Date.now();
  if (!db) { writeDraft(items, false); return { where: 'browser', savedAt }; }
  const { main, trees } = split(items);
  await timeout(db.doc(TREES).set({ trees, savedAt }), 20000);
  await timeout(db.doc(DOC).set({ items: main, settings: serializeSettings(), savedAt, version: 3 }), 20000);
  writeDraft(items, false);
  return { where: 'cloud', savedAt };
}
