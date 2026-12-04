import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { calibrate } from '../calibrate';

/**
 * Property 3: Calibration Invariant
 * Validates: Requirements 5.1, 5.4
 */
describe('calibrate', () => {
  it('Property 3 — Calibration Invariant: returns a value in [400, 900] for any non-empty array of non-negative numbers', () => {
    fc.assert(
      fc.property(
        fc.array(fc.float({ min: 0, noNaN: true }), { minLength: 1 }),
        (durations) => {
          const result = calibrate(durations);
          expect(result).toBeGreaterThanOrEqual(400);
          expect(result).toBeLessThanOrEqual(900);
        }
      ),
      { numRuns: 100 }
    );
  });
});
