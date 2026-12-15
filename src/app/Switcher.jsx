// PROTOTYPE switcher: flips between home-screen variants. ←/→ keys work too. Remove when a variant wins.
import { useEffect } from 'react';
import { ChevronLeftRegular, ChevronRightRegular } from '@fluentui/react-icons';

export function Switcher({ variants, current, onChange }) {
  const i = variants.findIndex((v) => v.key === current);
  const go = (d) => onChange(variants[(i + d + variants.length) % variants.length].key);
  useEffect(() => {
    const k = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;
      if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1);
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const btn = { all: 'unset', cursor: 'pointer', display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: 999 };
  return (
    <div role="toolbar" aria-label="Prototype layouts" style={{ position: 'fixed', left: '50%', bottom: 16, transform: 'translateX(-50%)', zIndex: 1000, display: 'flex', alignItems: 'center', gap: 4, padding: 4, borderRadius: 999, background: '#111', color: '#fff', boxShadow: '0 6px 24px rgba(0,0,0,.35)', font: "600 13px 'Public Sans Variable', system-ui" }}>
      <button style={btn} onClick={() => go(-1)} aria-label="Previous layout"><ChevronLeftRegular fontSize={18} /></button>
      <span style={{ padding: '0 8px', whiteSpace: 'nowrap' }}>Prototype {current}: {variants[i]?.name}</span>
      <button style={btn} onClick={() => go(1)} aria-label="Next layout"><ChevronRightRegular fontSize={18} /></button>
    </div>
  );
}
