import { describe, it, expect, beforeEach } from 'vitest';
import { settings, applySettings, len, area, money, rate, DEFAULT_RATES } from '../src/settings.js';

describe('settings', () => {
  beforeEach(() => applySettings({ units: 'm', currency: '₱' }));
  it('formats lengths and areas in metres or feet', () => {
    expect(len(10)).toBe('10.0 m');
    applySettings({ units: 'ft' });
    expect(len(10)).toBe('32.8 ft');
    expect(area(4046.86)).toContain('1.00 ac');
  });
  it('formats money with the chosen currency', () => {
    applySettings({ currency: '$' });
    expect(money(1234.4)).toBe('$1,234');
  });
  it('rejects bad values', () => {
    applySettings({ units: 'yards', currency: 'too long', latitude: 400, sizing: { waterPig: -3 } });
    expect(settings.units).toBe('m');
    expect(settings.currency).toBe('₱');
    expect(settings.latitude).toBe(60);
    expect(settings.sizing.waterPig).toBeGreaterThan(0);
  });
  it('falls back to default rates', () => {
    settings.rates.postSpacing = 0;
    expect(rate('postSpacing')).toBe(DEFAULT_RATES.postSpacing.value);
  });
});
