import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { createSegmenter } from '../segmenter';

// ─── Task 3.6 — Property 6: Segmentation Conserves Symbols ───────────────────
// Validates: Requirements 3.6

describe('Property 6: Segmentation Conserves Symbols', () => {
  it('total symbols across all onLetter callbacks equals total addSignal calls', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            cls: fc.constantFrom('short' as const, 'long' as const),
            gap: fc.integer({ min: 0, max: 500 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        (signals) => {
          const letterGap = 300;
          const wordGap = 700;
          let totalSymbols = 0;

          const segmenter = createSegmenter({
            letterGap,
            wordGap,
            onLetter: (syms) => { totalSymbols += syms.length; },
            onWord: () => {},
          });

          let t = 0;
          // Initialise the internal clock before any addSignal call.
          segmenter.tick(0);

          for (const signal of signals) {
            t += signal.gap;
            segmenter.tick(t);
            segmenter.addSignal(signal.cls);
          }

          // Flush any symbols still buffered.
          segmenter.tick(t + letterGap + 1);

          expect(totalSymbols).toBe(signals.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─── Task 4.4 — Example tests ────────────────────────────────────────────────

describe('Segmenter example tests', () => {
  it('two signals separated by 50 ms flush as one letter with 2 symbols', () => {
    const onLetter = vi.fn();
    const segmenter = createSegmenter({
      letterGap: 300,
      wordGap: 700,
      onLetter,
      onWord: vi.fn(),
    });

    segmenter.tick(0);
    segmenter.addSignal('short');
    segmenter.tick(50);
    segmenter.addSignal('long');
    // Advance past letterGap from the second signal (50 + 300 + 1 = 351).
    segmenter.tick(400);

    expect(onLetter).toHaveBeenCalledOnce();
    expect(onLetter).toHaveBeenCalledWith(['short', 'long']);
  });

  it('one signal at t=100 flushes as a letter with 1 symbol', () => {
    const onLetter = vi.fn();
    const segmenter = createSegmenter({
      letterGap: 300,
      wordGap: 700,
      onLetter,
      onWord: vi.fn(),
    });

    segmenter.tick(0);
    segmenter.tick(100);
    segmenter.addSignal('short');
    // Advance past letterGap from t=100 (100 + 350 = 450).
    segmenter.tick(450);

    expect(onLetter).toHaveBeenCalledOnce();
    expect(onLetter).toHaveBeenCalledWith(['short']);
  });

  it('fires onWord after the word gap elapses following a flushed letter', () => {
    const onWord = vi.fn();
    const segmenter = createSegmenter({
      letterGap: 300,
      wordGap: 700,
      onLetter: vi.fn(),
      onWord,
    });

    // Insert a signal, flush the letter, then wait for the word gap.
    segmenter.tick(0);
    segmenter.addSignal('short');

    const flushTick = 0 + 300 + 1; // 301 — flush the letter
    segmenter.tick(flushTick);

    const wordTick = 0 + 700 + 300 + 1; // 1001 — past wordGap from lastSignalTime (0)
    segmenter.tick(wordTick);

    expect(onWord).toHaveBeenCalledOnce();
  });

  it('wordGap test: short at t=0, tick at t=350 flushes letter, tick at t=750 fires word', () => {
    const onLetter = vi.fn();
    const onWord = vi.fn();
    const segmenter = createSegmenter({
      letterGap: 300,
      wordGap: 700,
      onLetter,
      onWord,
    });

    segmenter.tick(0);
    segmenter.addSignal('short');
    segmenter.tick(350);    // 350 >= 300 → flushes letter
    segmenter.tick(750);    // 750 >= 700 from lastSignalTime (0) → fires word

    expect(onLetter).toHaveBeenCalledOnce();
    expect(onLetter).toHaveBeenCalledWith(['short']);
    expect(onWord).toHaveBeenCalledOnce();
  });
});
