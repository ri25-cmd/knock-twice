const REST_THRESHOLD = 4000;

/**
 * Creates a rest-mode detector.
 *
 * Returns a function that accepts a closure duration `d` (ms).
 * When `d >= 4000`, it calls `onToggle` and returns `true`.
 * For `d < 4000`, it returns `false` without calling `onToggle`.
 */
export function createRestDetector(onToggle: () => void): (d: number) => boolean {
  return function detectRest(d: number): boolean {
    if (d >= REST_THRESHOLD) {
      onToggle();
      return true;
    }
    return false;
  };
}
