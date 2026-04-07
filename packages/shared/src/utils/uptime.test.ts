import { describe, expect, it } from 'vitest';
import { calculateAverageLatency, calculateUptimePercentage } from './uptime.js';

describe('calculateUptimePercentage', () => {
  it('returns 100 with no samples', () => {
    expect(calculateUptimePercentage([])).toBe(100);
  });

  it('calculates percentage from samples', () => {
    const percentage = calculateUptimePercentage([
      { success: true, checkedAt: new Date() },
      { success: false, checkedAt: new Date() },
      { success: true, checkedAt: new Date() },
    ]);

    expect(percentage).toBe(66.67);
  });
});

describe('calculateAverageLatency', () => {
  it('ignores null values', () => {
    expect(calculateAverageLatency([100, null, 300])).toBe(200);
  });
});
