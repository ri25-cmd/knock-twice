export type Classification = 'none' | 'short' | 'long';

/**
 * Returns a classifier function that maps a closure duration `d` (ms) to a
 * Classification:
 *   - 'none'  if d < T
 *   - 'short' if T <= d < T + dashExtra
 *   - 'long'  if d >= T + dashExtra
 */
export function createClassifier(
  T: number,
  dashExtra: number,
): (d: number) => Classification {
  return (d: number): Classification => {
    if (d < T) return 'none';
    if (d < T + dashExtra) return 'short';
    return 'long';
  };
}

/** Classifier for keyboard / pointer input (T = 0, short/long boundary at 250 ms). */
export const keyClassifier = createClassifier(0, 250);
