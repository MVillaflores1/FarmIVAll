// A farm drawn as its own boundary shape: the product's signature mark.
import { MANGO } from './theme.js';

export function Silhouette({ ring, size = 44, stroke = MANGO, fill = 'rgba(46,107,63,.14)', title }) {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) || 1, h = Math.max(...zs) - Math.min(...zs) || 1, k = (size - 6) / Math.max(w, h);
  const pts = ring.map(([x, z]) => `${((x - Math.min(...xs)) * k + (size - w * k) / 2).toFixed(1)},${((z - Math.min(...zs)) * k + (size - h * k) / 2).toFixed(1)}`).join(' ');
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ flex: 'none' }}>
      <polygon points={pts} fill={fill} stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  );
}
