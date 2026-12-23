// The questions a structure type asks (birds, litres, panels…) and the size check that follows from the answers.
import { Button, Dropdown, Field, Option, SpinButton, Text, tokens } from '@fluentui/react-components';
import { CheckmarkCircleRegular, WarningRegular } from '@fluentui/react-icons';
import { ruleFor, defaultsOf, evaluate } from './typeRules.js';

export function SpecFields({ typeKey, spec, onChange, size = 'small', cols = 2 }) {
  const rule = ruleFor(typeKey); if (!rule) return null;
  const a = { ...defaultsOf(rule), ...(spec || {}) };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 8 }}>
      {rule.ask.map((q) => (
        <Field key={q.k} label={q.label} size={size} style={q.opts ? { gridColumn: '1 / -1' } : undefined}>
          {q.opts ? <Dropdown size={size} value={a[q.k]} selectedOptions={[a[q.k]]} onOptionSelect={(_, v) => onChange({ ...a, [q.k]: v.optionValue })} style={{ minWidth: 0 }}>{q.opts.map((o) => <Option key={o}>{o}</Option>)}</Dropdown>
            : <SpinButton size={size} value={a[q.k]} min={q.min} step={q.step} onChange={(_, d) => { const v = +(d.value ?? d.displayValue); if (Number.isFinite(v)) onChange({ ...a, [q.k]: Math.max(q.min, v) }); }} />}
        </Field>
      ))}
    </div>
  );
}

// The verdict: enough room or not, with the standard it comes from. `apply` offers the recommended size.
export function SpecCheck({ typeKey, spec, dims, apply }) {
  const e = evaluate(typeKey, spec, dims); if (!e) return null;
  const good = tokens.colorPaletteGreenForeground1, warn = tokens.colorPaletteDarkOrangeForeground1;
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {e.need != null && <div style={{ display: 'grid', gridTemplateColumns: '18px 1fr', gap: 6, alignItems: 'start' }}>
        {e.ok ? <CheckmarkCircleRegular style={{ color: good, marginTop: 2 }} /> : <WarningRegular style={{ color: warn, marginTop: 2 }} />}
        <Text size={300}>{e.ok
          ? <>Enough room: {e.have.toLocaleString()} m² for a minimum of {e.need.toLocaleString()} m². It fits up to {e.fits.toLocaleString()} at {e.per} m² per {e.unit}.</>
          : <><Text weight="semibold" style={{ color: warn }}>Too small.</Text> It needs at least {e.need.toLocaleString()} m² and has {e.have.toLocaleString()} m², which fits {e.fits.toLocaleString()}. Try {e.rec.length} × {e.rec.width} m.</>}</Text>
      </div>}
      {e.need == null && e.rec && !e.ok && <div style={{ display: 'grid', gridTemplateColumns: '18px 1fr', gap: 6 }}><WarningRegular style={{ color: warn, marginTop: 2 }} /><Text size={300}>The size doesn’t match these answers. They work out to {e.rec.length} m long.</Text></div>}
      {e.facts.map(([k, v]) => <Text key={k} size={200} style={{ color: tokens.colorNeutralForeground3 }}>{k}: {v}</Text>)}
      {e.need != null && <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>Minimum from {e.source}. Floor space only: add room for aisles, feed and equipment. A planning figure; confirm with your builder.</Text>}
      {apply && e.rec && !e.ok && <Button size="small" onClick={() => apply(e.rec)} style={{ justifySelf: 'start' }}>Use {e.rec.length} × {e.rec.width} m</Button>}
    </div>
  );
}
