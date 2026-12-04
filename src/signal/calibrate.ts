function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function calibrate(durations: number[]): number {
  if (durations.length === 0) {
    return 450;
  }

  const sorted = [...durations].sort((a, b) => a - b);
  const index = clamp(Math.ceil(0.95 * sorted.length) - 1, 0, sorted.length - 1);
  const p95 = sorted[index];

  return clamp(Math.round(1.3 * p95), 400, 900);
}
