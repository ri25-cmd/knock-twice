export interface SegmenterOptions {
  /** Milliseconds of silence after the last signal before the accumulated symbols are flushed as a letter. */
  letterGap: number;
  /** Milliseconds of silence after the last signal before a word boundary is fired (must be > letterGap). */
  wordGap: number;
  onLetter: (symbols: Array<'short' | 'long'>) => void;
  onWord: () => void;
}

export interface Segmenter {
  /** Append a symbol to the current letter buffer, timestamped at the last tick time. */
  addSignal(cls: 'short' | 'long'): void;
  /**
   * Advance the segmenter clock. The caller drives time (e.g. from rAF or setInterval).
   * - If elapsed since last signal >= letterGap and buffer is non-empty → flush letter.
   * - If elapsed since last signal >= wordGap and buffer is empty and a letter was flushed → fire word.
   */
  tick(now: number): void;
  /** Clear all state without firing any callbacks. */
  reset(): void;
}

export function createSegmenter(options: SegmenterOptions): Segmenter {
  const { letterGap, wordGap, onLetter, onWord } = options;

  let buffer: Array<'short' | 'long'> = [];
  /**
   * Timestamp of the last addSignal call (uses the currentNow value at that moment).
   * null = no signal has been added since last reset/flush.
   */
  let lastSignalTime: number | null = null;
  /**
   * Timestamp of the last letter flush.
   * Used to decide when to fire onWord (once silence >= wordGap from lastSignalTime).
   * null = no letter flushed yet, or word already fired.
   */
  let pendingWordSince: number | null = null;
  /** The most recent `now` value received via tick(). */
  let currentNow: number = 0;

  return {
    addSignal(cls: 'short' | 'long'): void {
      buffer.push(cls);
      lastSignalTime = currentNow;
      // A new signal cancels any pending word boundary.
      pendingWordSince = null;
    },

    tick(now: number): void {
      currentNow = now;

      // Check for letter flush: buffer non-empty + sufficient silence.
      if (lastSignalTime !== null && buffer.length > 0) {
        const elapsed = now - lastSignalTime;
        if (elapsed >= letterGap) {
          onLetter([...buffer]);
          buffer = [];
          // Record when the letter was flushed so we can time the word gap.
          pendingWordSince = lastSignalTime;
          lastSignalTime = null;
        }
      }

      // Check for word boundary: no pending letter, silence >= wordGap from last signal.
      if (pendingWordSince !== null && buffer.length === 0) {
        const totalSilence = now - pendingWordSince;
        if (totalSilence >= wordGap) {
          onWord();
          pendingWordSince = null;
        }
      }
    },

    reset(): void {
      buffer = [];
      lastSignalTime = null;
      pendingWordSince = null;
      currentNow = 0;
    },
  };
}
