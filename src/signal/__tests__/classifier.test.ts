import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createClassifier } from '../classifier';

/**
 * Property 1: Involuntary-Blink Immunity
 * Validates: Requirements 3.1
 *
 * For any threshold T in [400, 900], any dashExtra in [100, 1000], and any
 * duration d in [0, T-1], the classifier must return 'none'.
 */
describe('createClassifier — involuntary-blink immunity', () => {
  it('Property 1: duration below T always returns "none"', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 400, max: 900 }),  // T
        fc.integer({ min: 100, max: 1000 }), // dashExtra
        fc.integer({ min: 400, max: 900 }).chain((T) =>
          fc.integer({ min: 0, max: T - 1 }).map((d) => ({ T, d })),
        ),
        (_T, _dashExtra, { T, d }) => {
          const classify = createClassifier(T, _dashExtra);
          expect(classify(d)).toBe('none');
        },
      ),
      { numRuns: 100 },
    );
  });
});

/**
 * Property 2: Classifier Monotonicity
 * Validates: Requirements 6.1
 */
describe('createClassifier — monotonicity', () => {
  it('Property 2a: if classify(d1) === "long" then classify(d2) === "long" for all d2 > d1', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 400, max: 900 }),   // T
        fc.integer({ min: 100, max: 1000 }),  // dashExtra
        fc.nat(),                              // d1
        fc.nat(),                              // extra (d2 = d1 + extra + 1)
        (T, dashExtra, d1, extra) => {
          const classify = createClassifier(T, dashExtra);
          const d2 = d1 + extra + 1; // guarantees d2 > d1
          if (classify(d1) === 'long') {
            expect(classify(d2)).toBe('long');
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Property 2b: if classify(d1) !== "none" then classify(d2) !== "none" for all d2 > d1', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 400, max: 900 }),   // T
        fc.integer({ min: 100, max: 1000 }),  // dashExtra
        fc.nat(),                              // d1
        fc.nat(),                              // extra (d2 = d1 + extra + 1)
        (T, dashExtra, d1, extra) => {
          const classify = createClassifier(T, dashExtra);
          const d2 = d1 + extra + 1; // guarantees d2 > d1
          if (classify(d1) !== 'none') {
            expect(classify(d2)).not.toBe('none');
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
