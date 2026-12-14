import { describe, it, expect } from 'vitest';
import { bom, bomCost, itemCost, costSource } from '../src/plan/materials.js';
import { settings } from '../src/settings.js';

describe('materials', () => {
  it('lists roofing and posts for a broiler house', () => {
    const list = bom({ type: 'broilerHouse', dims: {} });
    const keys = list.map((m) => m.key);
    expect(keys).toContain('roofSheet');
    expect(keys).toContain('post');
    expect(list.every((m) => m.qty > 0)).toBe(true);
  });
  it('costs nothing until prices are entered, and prefers an entered cost', () => {
    settings.prices = {};
    const house = { type: 'broilerHouse', dims: {} };
    expect(bomCost(bom(house))).toBe(0);
    expect(costSource(house)).toBe('none');
    settings.prices = { roofSheet: 500 };
    expect(costSource(house)).toBe('estimated');
    expect(itemCost({ ...house, cost: 250000 })).toBe(250000);
    settings.prices = {};
  });
});
