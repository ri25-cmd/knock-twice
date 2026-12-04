import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { effort } from '../effort';
import { encode } from '../morse';

const VALID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 '.split('');

describe('effort — Property 7: effort equals sum of encoded symbol lengths', () => {
  it('effort(s) equals the sum of encode(ch).length for each non-space character', () => {
    // Validates: Requirements 3.7
    fc.assert(
      fc.property(
        fc.stringOf(fc.constantFrom(...VALID_CHARS), { maxLength: 20 }),
        (s) => {
          const expected = [...s].reduce((sum, ch) => {
            if (ch === ' ') return sum;
            return sum + encode(ch).length;
          }, 0);
          return effort(s) === expected;
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('effort — example tests', () => {
  it('effort("") === 0', () => {
    expect(effort('')).toBe(0);
  });

  it('effort("S") === 3  (S encodes to "...")', () => {
    expect(effort('S')).toBe(3);
  });

  it('effort(" ") === 0  (space costs 0 signals)', () => {
    expect(effort(' ')).toBe(0);
  });

  it('effort("SOS") === 9  (3 + 3 + 3)', () => {
    expect(effort('SOS')).toBe(9);
  });

  it('effort("E") === 1  (E encodes to ".")', () => {
    expect(effort('E')).toBe(1);
  });
});
