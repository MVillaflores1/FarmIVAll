// Google Earth KML: read polygons (a boundary) and points (survey points) into farm metres.

// Parses KML text. Returns { polygons: [[[lon, lat, alt]...]], points: [{ name, lon, lat, alt }] }.
export function parseKml(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('That file is not valid KML.');
  const coords = (s) => s.trim().split(/\s+/).map((t) => t.split(',').map(Number)).filter((c) => c.length >= 2 && c.every(Number.isFinite));
  const polygons = [...doc.getElementsByTagName('Polygon')].map((p) => {
    const outer = p.getElementsByTagName('outerBoundaryIs')[0] || p;
    const c = outer.getElementsByTagName('coordinates')[0];
    return c ? coords(c.textContent) : [];
  }).filter((r) => r.length >= 3);
  // A LineString drawn around the farm also counts as a boundary.
  [...doc.getElementsByTagName('LineString')].forEach((l) => {
    const c = l.getElementsByTagName('coordinates')[0];
    const r = c ? coords(c.textContent) : [];
    if (r.length >= 3) polygons.push(r);
  });
  const points = [...doc.getElementsByTagName('Placemark')].flatMap((pm) => {
    const pt = pm.getElementsByTagName('Point')[0];
    const c = pt?.getElementsByTagName('coordinates')[0];
    if (!c) return [];
    const [lon, lat, alt] = coords(c.textContent)[0] || [];
    const name = pm.getElementsByTagName('name')[0]?.textContent?.trim() || 'Point';
    return Number.isFinite(lon) ? [{ name, lon, lat, alt: Number.isFinite(alt) ? alt : null }] : [];
  });
  return { polygons, points };
}

// Local metres around a reference latitude/longitude (accurate enough across a farm).
export function projector(lat0, lon0) {
  const R = 6371008.8, r = Math.PI / 180, k = Math.cos(lat0 * r);
  return ([lon, lat]) => [(lon - lon0) * r * R * k, -(lat - lat0) * r * R];   // +X east, -Z north
}

export const ringArea = (ring) => {
  let a = 0;
  ring.forEach(([x1, z1], i) => { const [x2, z2] = ring[(i + 1) % ring.length]; a += x1 * z2 - x2 * z1; });
  return Math.abs(a) / 2;
};
