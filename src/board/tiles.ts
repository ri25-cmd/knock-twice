export interface Tile {
  id: string;
  label: string;
  sentence: string;
  emoji: string;
}

export const TILES: Tile[] = [
  { id: 'yes',       label: 'YES',        sentence: 'Yes.',                                      emoji: '✓'  },
  { id: 'no',        label: 'NO',         sentence: 'No.',                                       emoji: '✗'  },
  { id: 'water',     label: 'WATER',      sentence: 'Could I have some water, please?',          emoji: '💧' },
  { id: 'pain',      label: 'PAIN',       sentence: 'I am in pain. Please help me.',             emoji: '⚡' },
  { id: 'toilet',    label: 'TOILET',     sentence: 'I need the toilet, please.',                emoji: '🚻' },
  { id: 'turn',      label: 'TURN ME',    sentence: 'Could you please turn me over?',            emoji: '↺'  },
  { id: 'toohot',    label: 'TOO HOT',    sentence: 'I am too hot. Can you cool the room?',      emoji: '🌡' },
  { id: 'toocold',   label: 'TOO COLD',   sentence: 'I am too cold. Can you warm the room?',    emoji: '❄'  },
  { id: 'nurse',     label: 'CALL NURSE', sentence: 'Please call the nurse.',                    emoji: '🔔' },
  { id: 'sos',       label: 'SOS',        sentence: 'HELP NEEDED',                               emoji: '🆘' },
];
