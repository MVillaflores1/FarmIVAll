// Save and open the whole farm as one file.
// Everything the workspace and the site plan keep lives in this browser under the keys matched
// below. Save packs them into one JSON file; Open puts a file back and reloads.
// AZURE: when the app is hosted with a backend, replace `deliver` and `openFarmFile` with calls to
// the storage API. The snapshot format stays the same, so files saved now can be imported then.

const OWNED = /^(PROTOTYPE-)?farmivall-/;
const SKIP = new Set(['farmivall-help-seen']);
const STAMP = 'farmivall-last-saved';
const FORMAT = 'farmivall-farm';

export function snapshot(farm) {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (OWNED.test(k) && !SKIP.has(k) && k !== STAMP) data[k] = localStorage.getItem(k);
  }
  return { format: FORMAT, version: 1, farm: farm?.name || 'Farm', savedAt: Date.now(), data };
}

// A cheap fingerprint of what is stored, to tell whether anything changed since the last save.
export function fingerprint() {
  let h = 0, n = 0;
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OWNED.test(k) && !SKIP.has(k) && k !== STAMP) keys.push(k); }
    for (const k of keys.sort()) { const v = k + localStorage.getItem(k); n += v.length; for (let i = 0; i < v.length; i += 7) h = (h * 31 + v.charCodeAt(i)) | 0; }
  } catch (e) { /* storage unavailable */ }
  return `${n}:${h}`;
}

export function lastSaved() {
  try { return JSON.parse(localStorage.getItem(STAMP)) || null; } catch (e) { return null; }
}

const fileName = (farm, at) => {
  const d = new Date(at), p = (x) => String(x).padStart(2, '0');
  const name = (farm?.name || 'farm').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return `${name}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.farm.json`;
};

const withTimeout = (p, ms) => Promise.race([p, new Promise((res) => setTimeout(() => res(null), ms))]);

async function deliver(filename, text) {
  // On claude.ai the page hands the file over through the platform; anywhere else the browser downloads it.
  if (typeof window.claude?.use === 'function') {
    const dl = await withTimeout(window.claude.use('downloads').catch(() => null), 8000);
    if (dl) { await dl.save({ filename, data: text }); return; }
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Returns { filename, savedAt }. Throws { code: 'declined' } when the viewer cancels the download.
export async function saveFarmFile(farm) {
  const snap = snapshot(farm);
  const filename = fileName(farm, snap.savedAt);
  await deliver(filename, JSON.stringify(snap));
  try { localStorage.setItem(STAMP, JSON.stringify({ at: snap.savedAt, filename, mark: fingerprint() })); } catch (e) { /* storage full */ }
  return { filename, savedAt: snap.savedAt };
}

// Reads a file the user picked and checks it before anything is replaced.
export async function readFarmFile(file) {
  let snap;
  try { snap = JSON.parse(await file.text()); } catch (e) { throw new Error('That file isn’t a farm file. Choose a file saved with Save farm.'); }
  if (snap?.format !== FORMAT || !snap.data || typeof snap.data !== 'object') throw new Error('That file isn’t a farm file. Choose a file saved with Save farm.');
  const data = Object.fromEntries(Object.entries(snap.data).filter(([k, v]) => OWNED.test(k) && typeof v === 'string'));
  if (!Object.keys(data).length) throw new Error('That farm file is empty.');
  return { ...snap, data };
}

// Replaces what this browser holds with the file's contents. The caller reloads the page after.
export function applyFarmFile(snap, filename) {
  const old = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (OWNED.test(k) && !SKIP.has(k)) old.push(k); }
  old.forEach((k) => localStorage.removeItem(k));
  Object.entries(snap.data).forEach(([k, v]) => localStorage.setItem(k, v));
  localStorage.setItem(STAMP, JSON.stringify({ at: snap.savedAt, filename, mark: fingerprint() }));
}
