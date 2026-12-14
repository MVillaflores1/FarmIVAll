import { describe, it, expect } from 'vitest';
import { production } from '../src/plan/production.js';

const z = { growDays: 45, cleanDays: 14, liveKg: 1.8, mortalityPct: 4, fcr: 1.65, feedBagKg: 50, stagger: 1 };

describe('production year', () => {
  it('works out one flock in one house', () => {
    const p = production(z, 2000, 1);
    expect(p.cycle).toBe(59);
    expect(p.sold).toBe(1920);
    expect(p.feedCycle).toBeCloseTo(1920 * 1.8 * 1.65);
    expect(p.bagsCycle).toBe(115);
  });
  it('scales to a year and to several houses', () => {
    const p = production(z, 2000, 3);
    expect(p.perYear).toBeCloseTo(365 / 59);
    expect(p.yearBirds).toBeCloseTo(1920 * (365 / 59) * 3);
    expect(p.gap).toBeCloseTo(59 / 3);
  });
  it('places all houses together when not staggered', () => {
    expect(production({ ...z, stagger: 0 }, 2000, 3).gap).toBe(0);
    expect(production(z, 2000, 0).yearFeed).toBe(0);
  });
});
