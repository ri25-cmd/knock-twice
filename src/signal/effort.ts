import { encode } from './morse';

/**
 * Returns the total number of signal closures required to encode `s` in Morse.
 *
 * Rules:
 * - Space characters cost 0 (word gap, no signals).
 * - Each dot or dash in the encoded sequence counts as one signal closure.
 * - Unknown characters (encode returns '?') contribute 0.
 * - Returns 0 for an empty string.
 */
export function effort(s: string): number {
  let total = 0;
  for (const ch of s.toUpperCase()) {
    if (ch === ' ') continue;
    const seq = encode(ch);
    if (seq === '?') continue;
    total += seq.length;
  }
  return total;
}
