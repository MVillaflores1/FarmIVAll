// Standard equipment layouts: outfit a structure from what is already known about it.
// Broiler house figures are the minimums in PAES 402:2001 (Philippine Agricultural Engineering Standard, Housing for
// Broiler Production). Where the standard gives no number, the value is a starting point the user sets, and says so.
import { newId } from './equipment.js';

const PAN_GAP = 0.75;   // metres between pans on a feeder line: a common spacing, not from the standard

// What a broiler house needs, and a sensible first answer for each choice.
export function planBroiler({ L, W, heads, young }) {
  const run = Math.max(1, L - 2);                                   // lines stop 1 m short of each end wall (PAES 402 Sec. 8.3: aisles at least 1 m)
  const pans = Math.ceil((heads / 100) * (young ? 4 : 5));          // Table 3: round feeders per 100 birds
  const perLine = Math.floor(run / PAN_GAP) + 1;
  const waterM = +((heads / 100) * (young ? 2.5 : 4)).toFixed(1);   // Table 4: linear waterer per 100 birds
  const reach = Math.ceil(W / 6);                                   // Sec. 8.4.2.3: no bird more than 3 m from water
  return {
    run, pans, perLine, waterM,
    feedLines: Math.max(1, Math.ceil(pans / perLine)),
    drinkLines: Math.max(reach, Math.ceil(waterM / run)),
    lightGap: 3, fans: Math.max(2, Math.round(W / 3)),
  };
}

// Places the equipment. `o` holds the user's choices: { feedLines, drinkLines, lightGap, fans, inlets, services }.
export function layoutBroiler({ L, W }, o) {
  const out = [], it = (x) => out.push({ id: newId(), auto: true, ...x });
  const n = o.feedLines + o.drinkLines, x0 = 1, x1 = Math.max(1.5, L - 1);
  // Feeder and drinker lines share the width evenly, alternating so water is never far from feed.
  const kinds = []; let f = o.feedLines, d = o.drinkLines;
  for (let i = 0; i < n; i++) { const wantD = d > 0 && (f === 0 || d / (f + d) >= 0.5 && i % 2 === 0 || f < d); if (wantD) { kinds.push('drinkLine'); d--; } else { kinds.push('feedLine'); f--; } }
  const ys = kinds.map((_, i) => +((W * (i + 1)) / (n + 1)).toFixed(2));
  kinds.forEach((key, i) => it({ key, pts: [[x0, ys[i]], [x1, ys[i]]] }));
  // Lights on an even grid under the ceiling.
  if (o.lightGap > 0) {
    const nx = Math.max(1, Math.round(L / o.lightGap)), ny = Math.max(1, Math.round(W / o.lightGap));
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) it({ key: 'poultryLight', x: +((L * (i + 0.5)) / nx).toFixed(2), y: +((W * (j + 0.5)) / ny).toFixed(2), rot: 0 });
  }
  // Fans on one end wall, air inlets on the other (PAES 402 Sec. 8.6.2: fans opposite the prevailing wind).
  for (let i = 0; i < o.fans; i++) it({ key: 'fan50', x: L, y: +((W * (i + 0.5)) / o.fans).toFixed(2), rot: 90 });
  if (o.inlets) for (let i = 0; i < o.fans; i++) it({ key: 'inlet', x: 0, y: +((W * (i + 0.5)) / o.fans).toFixed(2), rot: 90 });
  // Services by the entrance end: panel, light switch and dimmer, and the water header feeding the drinker lines.
  if (o.services) {
    it({ key: 'panel', x: 0.6, y: 0, rot: 0 }); it({ key: 'switch', x: 1.3, y: 0, rot: 0 }); it({ key: 'dimmer', x: 1.6, y: 0, rot: 0 });
    const dy = ys.filter((_, i) => kinds[i] === 'drinkLine');
    if (dy.length) {
      it({ key: 'pipe1', pts: [[0.5, 0.2], [0.5, dy[dy.length - 1]]] });
      dy.forEach((y) => it({ key: 'pipeHalf', pts: [[0.5, y], [x0, y]] }));
      it({ key: 'valve', x: 0.5, y: 0, rot: 0 }); it({ key: 'doser', x: 0, y: +(dy[0] / 2).toFixed(2), rot: 90 });
    }
  }
  return out;
}
