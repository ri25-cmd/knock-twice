import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { encode, decode, COMMANDS } from '../morse';

const CHARS = [
  'A','B','C','D','E','F','G','H','I','J','K','L','M',
  'N','O','P','Q','R','S','T','U','V','W','X','Y','Z',
  '0','1','2','3','4','5','6','7','8','9',
];

// Task 3.4 — Property 4: Round Trip
describe('Property 4: Round Trip', () => {
  it('decode(encode(ch)) === ch for every A–Z and 0–9', () => {
    fc.assert(
      fc.property(fc.constantFrom(...CHARS), (ch) => {
        expect(decode(encode(ch))).toBe(ch);
      }),
      { numRuns: 100 }
    );
  });
});

// Task 3.5 — Property 5: No Command Collision
// Validates: Requirements 3.5
describe('Property 5: No Command Collision', () => {
  it('every COMMANDS value decodes to "?" (no collision with letter/digit table)', () => {
    for (const id of Object.keys(COMMANDS) as (keyof typeof COMMANDS)[]) {
      expect(
        decode(COMMANDS[id]),
        `COMMANDS.${id} ("${COMMANDS[id]}") collides with a letter/digit encoding`
      ).toBe('?');
    }
  });
});

// Task 4.5 — Example tests
describe('encode / decode examples', () => {
  it('every A–Z and 0–9 character encodes to a non-empty string that is not "?"', () => {
    for (const ch of CHARS) {
      const seq = encode(ch);
      expect(seq, `encode("${ch}") should not be "?"`).not.toBe('?');
      expect(seq.length, `encode("${ch}") should not be empty`).toBeGreaterThan(0);
    }
  });

  it('decode of an unknown sequence returns "?"', () => {
    expect(decode('invalid-sequence-xyz')).toBe('?');
  });

  it('COMMANDS.sos is defined and equals "...---..."', () => {
    expect(COMMANDS.sos).toBeDefined();
    expect(COMMANDS.sos).toBe('...---...');
  });
});
