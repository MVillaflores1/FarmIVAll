import { describe, it, expect } from 'vitest';
import { schedule, parseDay, fmtDay, addDays } from '../src/plan/schedule.js';

describe('schedule', () => {
  it('parses and formats calendar days', () => {
    expect(fmtDay(parseDay('2027-01-31'))).toBe('2027-01-31');
    expect(parseDay('31/01/2027')).toBeNull();
    expect(fmtDay(addDays(parseDay('2027-02-27'), 2))).toBe('2027-03-01');
  });
  it('chains "starts after" items and ignores loops', () => {
    const s = schedule([
      { id: 1, start: '2027-01-01', days: 10 },
      { id: 2, after: 1, days: 5 },
      { id: 3, after: 4, days: 2 },
      { id: 4, after: 3, days: 2 },
      { id: 5 },
    ]);
    expect(fmtDay(s.get(1).end)).toBe('2027-01-10');
    expect(fmtDay(s.get(2).start)).toBe('2027-01-11');
    expect(fmtDay(s.get(2).end)).toBe('2027-01-15');
    expect(s.has(5)).toBe(false);
    expect(s.has(3) && s.has(4)).toBe(false);
  });
});
