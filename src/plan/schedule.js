// Build schedule: each item has a start date and a duration in days, or starts after another item.
// Dates are local calendar days stored as 'YYYY-MM-DD'.

export const parseDay = (s) => {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const fmtDay = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
export const addDays = (dt, n) => { const x = new Date(dt); x.setDate(x.getDate() + n); return x; };
export const niceDay = (dt) => dt.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
export const today = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };

// Returns Map id -> { start, end } for every item that can be placed on the calendar.
export function schedule(items) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const out = new Map();
  const visiting = new Set();
  function resolve(i) {
    if (out.has(i.id)) return out.get(i.id);
    if (visiting.has(i.id)) return null;          // a loop of "starts after" links
    visiting.add(i.id);
    const days = Math.max(1, Math.round(+i.days || 0)) || 1;
    let start = null;
    if (i.after && byId.has(+i.after)) {
      const prev = resolve(byId.get(+i.after));
      if (prev) start = addDays(prev.end, 1);
    }
    if (!start) start = parseDay(i.start);
    visiting.delete(i.id);
    const r = start && (+i.days > 0 || i.start || i.after) ? { start, end: addDays(start, days - 1), days } : null;
    out.set(i.id, r);
    return r;
  }
  items.forEach(resolve);
  for (const [k, v] of out) if (!v) out.delete(k);
  return out;
}
