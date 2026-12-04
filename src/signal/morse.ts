export type CommandId =
  | 'accept'
  | 'expand'
  | 'speak'
  | 'delete'
  | 'clear'
  | 'sos';

const MORSE_TABLE: ReadonlyMap<string, string> = new Map([
  // Letters
  ['A', '.-'],
  ['B', '-...'],
  ['C', '-.-.'],
  ['D', '-..'],
  ['E', '.'],
  ['F', '..-.'],
  ['G', '--.'],
  ['H', '....'],
  ['I', '..'],
  ['J', '.---'],
  ['K', '-.-'],
  ['L', '.-..'],
  ['M', '--'],
  ['N', '-.'],
  ['O', '---'],
  ['P', '.--.'],
  ['Q', '--.-'],
  ['R', '.-.'],
  ['S', '...'],
  ['T', '-'],
  ['U', '..-'],
  ['V', '...-'],
  ['W', '.--'],
  ['X', '-..-'],
  ['Y', '-.--'],
  ['Z', '--..'],
  // Digits
  ['0', '-----'],
  ['1', '.----'],
  ['2', '..---'],
  ['3', '...--'],
  ['4', '....-'],
  ['5', '.....'],
  ['6', '-....'],
  ['7', '--...'],
  ['8', '---..'],
  ['9', '----.'],
]);

const REVERSE_TABLE: ReadonlyMap<string, string> = new Map(
  [...MORSE_TABLE.entries()].map(([ch, seq]) => [seq, ch])
);

/**
 * Returns the dot-dash Morse sequence for a single A–Z or 0–9 character.
 * Input is case-insensitive. Returns `'?'` for unknown characters.
 */
export function encode(ch: string): string {
  return MORSE_TABLE.get(ch.toUpperCase()) ?? '?';
}

/**
 * Returns the character for a given dot-dash sequence.
 * Returns `'?'` for unknown sequences.
 */
export function decode(seq: string): string {
  return REVERSE_TABLE.get(seq) ?? '?';
}

/**
 * Command sequences — verified non-colliding with every letter/digit encoding.
 */
export const COMMANDS: Record<CommandId, string> = {
  accept: '..--',
  expand: '.-.-',
  speak:  '.-.-.',
  delete: '----',
  clear:  '........',
  sos:    '...---...',
} as const;
