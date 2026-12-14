// Printable outputs: a scaled 2D site plan of the whole farm, and dimensioned drawings of one building.
import * as THREE from 'three';
import { TYPES } from '../catalog.js';
import { HOUSE as H, D } from '../config/poultry.js';
import { SITE } from '../config/site.js';
import { settings } from '../settings.js';
import { STATUS, statusOf } from '../plan.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- site plan ----------
// Renders the farm straight down with an orthographic camera, then lays out a drawing sheet
// (map, labels, north arrow, scale bar, legend, title block) on a 2D canvas.
export function renderSitePlan({ scene, world, ring, hideDuring = [], title = 'Site plan' }) {
  const SW = 3300, SH = 2333;                  // A3 landscape at about 200 dpi
  const pad = 60, side = 620;
  const mapW = SW - side - pad * 3, mapH = SH - pad * 2;
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  let w = (Math.max(...xs) - Math.min(...xs)) * 1.08, h = (Math.max(...zs) - Math.min(...zs)) * 1.08;
  if (w / h > mapW / mapH) h = w * mapH / mapW; else w = h * mapW / mapH;

  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 2000);
  cam.position.set(cx, 800, cz);
  cam.up.set(0, 0, -1);                        // north (-Z) at the top of the sheet
  cam.lookAt(cx, 0, cz);
  cam.updateMatrixWorld();

  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true, logarithmicDepthBuffer: true });
  r.setPixelRatio(1);
  r.setSize(mapW, mapH, false);
  r.shadowMap.enabled = true;
  r.localClippingEnabled = true;
  const was = hideDuring.map((o) => [o, o.visible]);
  hideDuring.forEach((o) => (o.visible = false));
  r.render(scene, cam);
  was.forEach(([o, v]) => (o.visible = v));

  const c = document.createElement('canvas');
  c.width = SW; c.height = SH;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, SW, SH);
  g.drawImage(r.domElement, pad, pad);
  r.dispose();
  g.strokeStyle = '#17201a'; g.lineWidth = 3; g.strokeRect(pad, pad, mapW, mapH);

  // World point -> sheet pixel.
  const v = new THREE.Vector3();
  const toPx = (x, z) => { v.set(x, 0, z).project(cam); return [pad + (v.x * 0.5 + 0.5) * mapW, pad + (-v.y * 0.5 + 0.5) * mapH]; };
  const label = (text, x, y, size, bold) => {
    g.font = `${bold ? 700 : 500} ${size}px Inter, Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = Math.max(4, size / 4); g.strokeStyle = 'rgba(255,255,255,.92)'; g.strokeText(text, x, y);
    g.fillStyle = '#17201a'; g.fillText(text, x, y);
  };

  // Zones first (underneath), then buildings and their sizes.
  world.list('zone').forEach((zn) => { const [x, y] = toPx(zn.x, zn.z); label(world.nameOf(zn).toUpperCase(), x, y, 30, true); });
  const meters = settings.units === 'ft' ? (m) => `${Math.round(m * 3.28084)} ft` : (m) => `${+m.toFixed(1)} m`;
  world.list().filter((i) => !TYPES[i.type].flat && !TYPES[i.type].pooled && i.type !== 'zone' && i.group?.visible !== false).forEach((i) => {
    const [x, y] = toPx(i.x, i.z);
    const [fw, fd] = TYPES[i.type].footprint(i.dims || {});
    label(world.nameOf(i), x, y - 14, 22, true);
    label(`${meters(i.type === 'broilerHouse' ? D.length : fw)} × ${meters(i.type === 'broilerHouse' ? H.width : fd)}`, x, y + 14, 18, false);
  });

  // ---------- side panel ----------
  const sx = SW - side - pad, sy = pad;
  g.fillStyle = '#17201a'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = '700 56px Inter, Arial, sans-serif'; g.fillText(SITE.name, sx, sy + 60);
  g.font = '500 34px Inter, Arial, sans-serif'; g.fillStyle = '#5c6a61';
  g.fillText(title, sx, sy + 110);
  g.fillText(`${SITE.acres} acres · ${settings.scenario}`, sx, sy + 156);
  g.fillText(new Date().toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' }), sx, sy + 202);

  // North arrow.
  const nx = sx + 90, ny = sy + 360;
  g.fillStyle = '#17201a';
  g.beginPath(); g.moveTo(nx, ny - 80); g.lineTo(nx + 40, ny + 40); g.lineTo(nx, ny + 15); g.lineTo(nx - 40, ny + 40); g.closePath(); g.fill();
  g.font = '700 44px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('N', nx, ny - 100);

  // Scale bar: a round length about a quarter of the side panel wide.
  const mPerPx = w / mapW;
  const nice = [10, 20, 25, 50, 100, 200, 250, 500];
  const target = 420 * mPerPx;
  const lenM = nice.reduce((b, n) => (Math.abs(n - target) < Math.abs(b - target) ? n : b), nice[0]);
  const lenPx = lenM / mPerPx, bx = sx + 220, by = ny + 10;
  g.lineWidth = 3; g.strokeStyle = '#17201a';
  for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#17201a'; g.fillRect(bx + (lenPx / 4) * k, by - 14, lenPx / 4, 14); }
  g.strokeRect(bx, by - 14, lenPx, 14);
  g.fillStyle = '#17201a'; g.font = '500 26px Inter, Arial, sans-serif'; g.textAlign = 'center';
  g.fillText('0', bx, by + 40); g.fillText(meters(lenM), bx + lenPx, by + 40);
  g.textAlign = 'left'; g.fillText(`Scale 1:${Math.round(mPerPx * 1000 / 0.127).toLocaleString()} at A3`, bx, by - 40);

  // Legend: what's on the plan, by status.
  let ly = ny + 150;
  g.font = '700 30px Inter, Arial, sans-serif'; g.fillText('Items', sx, ly); ly += 46;
  const counts = {};
  world.list().filter((i) => !TYPES[i.type].pooled && i.type !== 'zone').forEach((i) => {
    const k = TYPES[i.type].label; counts[k] = counts[k] || { n: 0, st: {} }; counts[k].n++;
    const s = statusOf(i); counts[k].st[s] = (counts[k].st[s] || 0) + 1;
  });
  g.font = '500 24px Inter, Arial, sans-serif';
  Object.entries(counts).sort((a, b) => b[1].n - a[1].n).slice(0, 22).forEach(([k, { n, st }]) => {
    const main = Object.entries(st).sort((a, b) => b[1] - a[1])[0][0];
    g.fillStyle = '#' + STATUS[main].color.toString(16).padStart(6, '0'); g.fillRect(sx, ly - 18, 20, 20);
    g.fillStyle = '#17201a'; g.fillText(`${n} × ${k}`, sx + 34, ly); ly += 38;
  });
  const zones = world.list('zone');
  if (zones.length) {
    ly += 20; g.font = '700 30px Inter, Arial, sans-serif'; g.fillText('Zones', sx, ly); ly += 46; g.font = '500 24px Inter, Arial, sans-serif';
    zones.slice(0, 10).forEach((zn) => { g.fillStyle = zn.color || '#2f9e6b'; g.fillRect(sx, ly - 18, 20, 20); g.fillStyle = '#17201a'; g.fillText(world.nameOf(zn), sx + 34, ly); ly += 38; });
  }
  g.font = '500 20px Inter, Arial, sans-serif'; g.fillStyle = '#5c6a61';
  g.fillText('Planning drawing. Not for construction.', sx, SH - pad - 40);
  g.fillText('Boundary traced from satellite imagery.', sx, SH - pad - 12);
  return c;
}

// ---------- building drawings ----------
// Plan and cross-section of one building as an SVG with dimension lines (units follow settings).
export function buildingDrawing(item, nameOf) {
  const T = TYPES[item.type], d = { ...(T.dims || {}), ...(item.dims || {}) };
  const broiler = item.type === 'broilerHouse';
  const L = broiler ? D.length : d.w, W = broiler ? H.width : d.d;
  const wallH = broiler ? H.eave : d.h, ridge = broiler ? H.ridge : d.h + d.d * 0.22;
  const ft = settings.units === 'ft';
  const fmt = (m) => (ft ? `${(m * 3.28084).toFixed(1)} ft` : `${+m.toFixed(2)} m`);
  const S = Math.min(900 / L, 380 / W, 60);       // px per metre for the plan
  const P = { x: 90, y: 110 };
  const parts = [];
  const line = (x1, y1, x2, y2, extra = '') => parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`);
  const dim = (x1, y1, x2, y2, text, off = 30, vertical = false, scale = S) => {
    const o = vertical ? [off, 0] : [0, off];
    const ax = x1 + o[0], ay = y1 + o[1], bx = x2 + o[0], by = y2 + o[1];
    line(x1, y1, ax, ay, 'class="ext"'); line(x2, y2, bx, by, 'class="ext"');
    line(ax, ay, bx, by, 'class="dim" marker-start="url(#t)" marker-end="url(#t)"');
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    parts.push(vertical
      ? `<text x="${mx + 14}" y="${my}" class="dt" transform="rotate(90 ${mx + 14} ${my})">${fmt(Math.hypot(x2 - x1, y2 - y1) / scale)}</text>`
      : `<text x="${mx}" y="${my - 8}" class="dt">${fmt(Math.hypot(x2 - x1, y2 - y1) / scale)}</text>`);
  };

  // Plan view.
  const pw = L * S, ph = W * S;
  parts.push(`<text x="${P.x}" y="${P.y - 50}" class="h">Plan</text>`);
  parts.push(`<rect x="${P.x}" y="${P.y}" width="${pw}" height="${ph}" class="wall"/>`);
  const step = broiler ? H.bay : 4;
  for (let x = 0; x <= L + 0.01; x += step) [0, W].forEach((y) => parts.push(`<rect x="${P.x + x * S - 4}" y="${P.y + y * S - 4}" width="8" height="8" class="post"/>`));
  if (broiler) {
    const a0 = (W / 2 - H.aisle / 2) * S, a1 = (W / 2 + H.aisle / 2) * S;
    parts.push(`<rect x="${P.x + 0.5 * S}" y="${P.y + 0.4 * S}" width="${(L - 1) * S}" height="${a0 - 0.4 * S}" class="bed"/>`);
    parts.push(`<rect x="${P.x + 0.5 * S}" y="${P.y + a1}" width="${(L - 1) * S}" height="${ph - a1 - 0.4 * S}" class="bed"/>`);
    parts.push(`<text x="${P.x + pw / 2}" y="${P.y + ph / 2 + 5}" class="lbl">Center aisle ${fmt(H.aisle)}</text>`);
    parts.push(`<text x="${P.x + pw / 2}" y="${P.y + a0 / 2 + 5}" class="lbl">Raised slat bed</text>`);
  } else {
    parts.push(`<rect x="${P.x + pw / 2 - 0.6 * S}" y="${P.y + ph - 3}" width="${1.2 * S}" height="6" class="door"/>`);
  }
  dim(P.x, P.y + ph, P.x + pw, P.y + ph, '', 40);
  dim(P.x + pw, P.y, P.x + pw, P.y + ph, '', 40, true);

  // Cross-section (gable end).
  const SS = Math.min(500 / (W + 2), 240 / (ridge + 0.5), 60);
  const Q = { x: P.x, y: P.y + ph + 140 + ridge * SS };
  const X = (m) => Q.x + (m + 1) * SS, Y = (m) => Q.y - m * SS;
  parts.push(`<text x="${Q.x}" y="${Y(ridge) - 50}" class="h">Section</text>`);
  line(X(-1), Y(0), X(W + 1), Y(0), 'class="ground"');
  [0, W].forEach((x) => line(X(x), Y(0), X(x), Y(wallH), 'class="wall"'));
  parts.push(`<polyline points="${X(-0.6)},${Y(wallH - 0.25)} ${X(W / 2)},${Y(ridge)} ${X(W + 0.6)},${Y(wallH - 0.25)}" class="roof"/>`);
  if (broiler) {
    const b = H.bedHeight;
    parts.push(`<rect x="${X(W / 2 - D.bedOuter)}" y="${Y(b)}" width="${(D.bedOuter - D.bedInner) * SS}" height="4" class="slab"/>`);
    parts.push(`<rect x="${X(W / 2 + D.bedInner)}" y="${Y(b)}" width="${(D.bedOuter - D.bedInner) * SS}" height="4" class="slab"/>`);
    dim(X(W), Y(0), X(W), Y(b), '', 30, true, SS);
  }
  dim(X(0), Y(0), X(W), Y(0), '', 40, false, SS);
  dim(X(W + 0.6), Y(0), X(W + 0.6), Y(wallH), '', 40, true, SS);
  dim(X(-1.2), Y(0), X(-1.2), Y(ridge), '', -40, true, SS);

  const title = esc(nameOf(item));
  const totalW = Math.max(P.x + pw + 140, X(W + 2) + 120), totalH = Q.y + 90;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" font-family="Inter, Arial, sans-serif">
<style>.wall{fill:none;stroke:#17201a;stroke-width:3}.post{fill:#17201a}.bed{fill:#cfe8b8;stroke:#5a8f3c;stroke-width:1.5}.door{fill:#17201a}.roof{fill:none;stroke:#17201a;stroke-width:3;stroke-linejoin:round}.ground{stroke:#8a6a45;stroke-width:3}.slab{fill:#5a8f3c}.ext{stroke:#888;stroke-width:1}.dim{stroke:#1f6fd1;stroke-width:1.5}.dt{fill:#1f6fd1;font-size:15px;font-weight:600;text-anchor:middle}.h{font-size:22px;font-weight:700;fill:#17201a}.lbl{font-size:14px;fill:#3c4a40;text-anchor:middle}.t{font-size:28px;font-weight:700}</style>
<defs><marker id="t" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M5 0v10" stroke="#1f6fd1" stroke-width="2"/></marker></defs>
<rect width="100%" height="100%" fill="#fff"/>
<text x="${P.x}" y="40" class="t">${title}</text>
${parts.join('\n')}
<text x="${P.x}" y="${totalH - 30}" font-size="13" fill="#5c6a61">${esc(SITE.name)} · planning drawing, not for construction</text>
</svg>`;
}

export function svgToPng(svg, scale = 2) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width * scale; c.height = img.height * scale;
      const g = c.getContext('2d'); g.scale(scale, scale); g.drawImage(img, 0, 0);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png');
    };
    img.onerror = reject;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
