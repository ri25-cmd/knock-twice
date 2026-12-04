# Design Document: Signal Engine

## Overview

The signal engine converts raw physical events (webcam face gestures, key presses, pointer taps) into Morse classification output that the rest of Knock Twice consumes. It is split into two folders:

- `src/input/` — three thin adapters that normalise browser events into a uniform `InputEvent`.
- `src/signal/` — six pure modules (no DOM, no React) that handle calibration, classification, rest-mode, segmentation, the Morse table, and effort scoring.

A React component (`src/ui/HoldRing.tsx`) and a wizard component (`src/ui/CalibrationWizard.tsx`) handle the visual layer. All timing thresholds live in a single `Settings` object persisted to `localStorage`.

## Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Blendshape two-frame hysteresis for blink | Require two consecutive frames above threshold | Single-frame spikes from eye flutter produce false `down` events; two frames at ~30 fps adds only ~33 ms latency, well within the 100 ms requirement |
| Classifier as a closure factory | `createClassifier(T, dashExtra)` returns a pure `(d) => Classification` | Makes the function trivially testable without side effects or global state |
| Segmenter tick-driven | Caller drives time by calling `tick(now)` | Keeps segmenter pure with respect to real clocks; tests can inject deterministic time |
| Morse commands encoded as dot-dash strings | Reuse the same symbol alphabet | Avoids a parallel encoding scheme; collision freedom is verified at test time |
| Web Audio ticks | Two short oscillator bursts, no audio files | Satisfies the no-file constraint and works with Web Audio's autoplay policy since ticks are always triggered by a user gesture |

## Architecture

```mermaid
flowchart TD
    subgraph Input Sources [src/input/]
        F[face.ts\nMediaPipe + webcam]
        K[keyboard.ts\nkeydown/keyup]
        P[pointer.ts\npointerdown/up]
    end

    subgraph Signal Logic [src/signal/]
        CAL[calibrate.ts]
        CLS[classifier.ts]
        RST[rest.ts]
        SEG[segmenter.ts]
        MOR[morse.ts]
        EFF[effort.ts]
    end

    subgraph UI [src/ui/]
        HR[HoldRing.tsx]
        CW[CalibrationWizard.tsx]
        FP[FacePreview.tsx]
    end

    F -->|InputEvent| Bus[Active Source Bus]
    K -->|InputEvent| Bus
    P -->|InputEvent| Bus

    Bus --> CLS
    Bus --> RST
    CLS --> SEG
    SEG -->|letter callback| MOR
    MOR -->|decoded char| App[App / board]

    CAL --> CLS
    MOR --> EFF
    EFF --> App

    CW --> CAL
    Bus --> HR
    HR -->|Web Audio| Audio[AudioContext]
```

## Module Specifications

### `src/input/types.ts`

```typescript
export type SourceId = 'face' | 'keyboard' | 'pointer';

export interface InputEvent {
  type: 'down' | 'up';
  t: number;        // performance.now() ms
  source: SourceId;
}

export type InputHandler = (e: InputEvent) => void;
export type Unsubscribe = () => void;
```

### `src/input/face.ts`

Responsibilities:
- Obtain `getUserMedia({ video: true })` and render to a mirrored `<video>` element.
- Initialise `FaceLandmarker` via `FaceLandmarker.createFromOptions(wasmFileset, { runningMode: 'VIDEO', outputFaceBlendshapes: true, numFaces: 1 })`.
- On each `requestAnimationFrame`, call `detectForVideo(videoElement, performance.now())`.
- Extract the first face's blendshapes and apply the active `FaceSignal` logic (blink / mouth / brow) with the thresholds and hysteresis rules from Requirements 2.3–2.5.
- Overlay a `<canvas>` or `<div>` indicator dot: green when signal is `down`, grey otherwise.
- On `getUserMedia` rejection: render a localised error message in the preview container; do not throw.
- Export `subscribe`, `setFaceSignal`, and `dispose` (removes the video track and cancels the rAF loop).

**Blendshape hysteresis for blink:**

```
state: 'up' | 'down'
consecutiveAbove: number  // reset to 0 on any frame below threshold

on each frame:
  if state === 'up':
    if eyeBlinkLeft > 0.5 AND eyeBlinkRight > 0.5:
      consecutiveAbove++
      if consecutiveAbove >= 2: emit 'down', state = 'down'
    else:
      consecutiveAbove = 0
  if state === 'down':
    if eyeBlinkLeft < 0.35 AND eyeBlinkRight < 0.35:
      emit 'up', state = 'up', consecutiveAbove = 0
```

Mouth and brow use the same state machine with a single threshold (no hysteresis required, one frame suffices).

**MediaPipe initialisation pattern:**
```typescript
const vision = await FilesetResolver.forVisionTasks(
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
);
const landmarker = await FaceLandmarker.createFromOptions(vision, {
  baseOptions: {
    modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    delegate: 'GPU',
  },
  runningMode: 'VIDEO',
  outputFaceBlendshapes: true,
  numFaces: 1,
});
```

### `src/input/keyboard.ts`

```typescript
export function subscribe(handler: InputHandler): Unsubscribe {
  const onDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    handler({ type: 'down', t: performance.now(), source: 'keyboard' });
  };
  const onUp = () => handler({ type: 'up', t: performance.now(), source: 'keyboard' });
  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  return () => {
    window.removeEventListener('keydown', onDown);
    window.removeEventListener('keyup', onUp);
  };
}
```

### `src/input/pointer.ts`

Attaches `pointerdown`, `pointerup`, and `pointercancel` to a full-screen overlay element. Calls `element.setPointerCapture(e.pointerId)` on `pointerdown`.

### `src/signal/calibrate.ts`

```typescript
export function calibrate(durations: number[]): number {
  if (durations.length === 0) return 450;
  const sorted = [...durations].sort((a, b) => a - b);
  const idx = Math.ceil(0.95 * sorted.length) - 1;
  const p95 = sorted[Math.max(0, idx)];
  return Math.min(900, Math.max(400, Math.round(1.3 * p95)));
}
```

### `src/signal/classifier.ts`

```typescript
export type Classification = 'none' | 'short' | 'long';

export function createClassifier(T: number, dashExtra: number) {
  return function classify(d: number): Classification {
    if (d < T) return 'none';
    if (d < T + dashExtra) return 'short';
    return 'long';
  };
}

// Fixed classifier for keyboard and pointer
export const keyClassifier = createClassifier(0, 250);
```

### `src/signal/rest.ts`

```typescript
export function createRestDetector(onToggle: () => void) {
  return function detect(d: number): boolean {
    if (d >= 4000) {
      onToggle();
      return true;
    }
    return false;
  };
}
```

### `src/signal/segmenter.ts`

```typescript
export interface SegmenterOptions {
  letterGap: number;
  wordGap: number;
  onLetter: (symbols: Array<'short' | 'long'>) => void;
  onWord: () => void;
}

export interface Segmenter {
  addSignal(cls: 'short' | 'long'): void;
  tick(now: number): void;
  reset(): void;
}

export function createSegmenter(options: SegmenterOptions): Segmenter {
  // Internal state: current letter buffer, last signal time
}
```

Gap constants:
- Face source: `letterGap = 1500`, `wordGap = 3500`
- Key/pointer source: `letterGap = 800`, `wordGap = 2000`

### `src/signal/morse.ts`

The table is a `Map<string, string>` keyed by character and valued by dot-dash sequence. Dots are `'.'` and dashes are `'-'`. The reverse map supports `decode`.

International Morse (selected examples — full table in implementation):

```
A .-    B -...  C -.-.  D -..   E .
F ..-.  G --.   H ....  I ..    J .---
K -.-   L .-..  M --    N -.    O ---
P .--.  Q --.-  R .-.   S ...   T -
U ..-   V ...-  W .--   X -..-  Y -.--
Z --..
0 -----  1 .----  2 ..---  3 ...--  4 ....-
5 .....  6 -....  7 --...  8 ---..  9 ----.
```

Commands (verified non-colliding):
```typescript
export const COMMANDS = {
  accept:  '..-  -',  // ..-- (two dots, two dashes)
  expand:  '.-.-',    // AI expand
  speak:   '.-.-.',   // speak
  delete:  '----',    // delete last
  clear:   '........',// clear
  sos:     '...---...', // SOS
} as const;
```

> Note: collision freedom between all command sequences and all 36 letter/digit encodings is verified by the property test `no-command-collides` at build time.

### `src/signal/effort.ts`

```typescript
import { encode } from './morse';

export function effort(s: string): number {
  return [...s.toUpperCase()]
    .filter(ch => ch !== ' ')
    .reduce((sum, ch) => {
      const seq = encode(ch);
      return seq === '?' ? sum : sum + seq.length;
    }, 0);
}
```

### `src/ui/HoldRing.tsx`

Props: `{ elapsed: number; T: number; dashExtra: number; active: boolean }`.

Renders an SVG `<circle>` with `stroke-dashoffset` driven by `elapsed / (T + dashExtra)`. Uses two `useEffect` triggers to fire Web Audio ticks when `elapsed` crosses `T` and `T + dashExtra`. Respects `prefers-reduced-motion` via a `matchMedia` check: when reduced motion is enabled, the ring is not animated but ticks still play.

### `src/ui/CalibrationWizard.tsx`

A two-step modal:
1. Subscribe to the face source for 10 seconds, collect closure durations, call `calibrate`.
2. Display the hold ring; wait for three closures each `≥ T` ms. Show a progress indicator (1/3, 2/3, 3/3).
3. Display the final `T` in ms. Persist to `localStorage['knock-twice-settings']` inside `try/catch`.

A "Skip" button is visible at all times; clicking it closes the wizard and leaves `T = 450`.

## Components and Interfaces

| Component | Location | Responsibility |
|---|---|---|
| `InputEvent` | `src/input/types.ts` | Unified event shape emitted by all sources |
| `SourceId` | `src/input/types.ts` | Union type `'face' \| 'keyboard' \| 'pointer'` |
| `face.ts` | `src/input/face.ts` | MediaPipe webcam adapter; exports `subscribe`, `setFaceSignal`, `dispose` |
| `keyboard.ts` | `src/input/keyboard.ts` | `window` keydown/keyup adapter; exports `subscribe` |
| `pointer.ts` | `src/input/pointer.ts` | Full-screen pointer adapter; exports `subscribe` |
| `calibrate` | `src/signal/calibrate.ts` | Pure function: `number[] → number` (threshold T) |
| `createClassifier` | `src/signal/classifier.ts` | Factory: `(T, dashExtra) → (d) → Classification` |
| `createRestDetector` | `src/signal/rest.ts` | Factory: `(onToggle) → (d) → boolean` |
| `createSegmenter` | `src/signal/segmenter.ts` | Factory: `SegmenterOptions → Segmenter` |
| `encode` / `decode` | `src/signal/morse.ts` | Bidirectional Morse lookup; exports `COMMANDS` |
| `effort` | `src/signal/effort.ts` | Pure function: `string → number` (signal count) |
| `HoldRing` | `src/ui/HoldRing.tsx` | SVG ring + Web Audio ticks during open closure |
| `CalibrationWizard` | `src/ui/CalibrationWizard.tsx` | Two-step guided calibration modal |
| `FacePreview` | `src/ui/FacePreview.tsx` | Mirrored video element + signal-on/off dot overlay |

## Data Models

### Settings

```typescript
interface Settings {
  T: number;             // calibrated threshold ms, default 450
  dashExtra: number;     // dash boundary offset ms, default 600
  faceSignal: 'blink' | 'mouth' | 'brow';  // default 'blink'
  letterGap: number;     // ms, default depends on source
  wordGap: number;       // ms, default depends on source
}
```

Persisted as JSON under `localStorage['knock-twice-settings']`. All reads/writes wrapped in `try/catch`.

### Morse Table

```typescript
type MorseTable = Map<string, string>;   // char → dot-dash sequence
type ReverseMorseTable = Map<string, string>; // dot-dash → char
```

## Error Handling

| Error | Behaviour |
|---|---|
| `getUserMedia` rejected | Display "Camera not available. Using keyboard or tap." in preview; keep other sources active |
| MediaPipe WASM load failure | Display "Face detection unavailable." in preview; keep other sources active |
| `localStorage` write fails | Swallow error; keep T in memory |
| `localStorage` read fails | Use default Settings object |
| Unknown Morse sequence | `decode` returns `'?'`; `effort` skips the character |
| `encode` called with non-A–Z/0–9 | Returns `'?'` |

## Testing Strategy

All modules in `src/signal/` are pure functions and use Vitest + fast-check for property-based tests. `src/input/` modules use Vitest example tests with mocked browser APIs (`getUserMedia`, `window` event listeners, `PointerEvent`). UI components use Vitest example tests with `@testing-library/react` or direct React test-renderer. MediaPipe integration is covered by an example test that uses a stub `FaceLandmarker` class.

### Testing file layout

```
src/signal/__tests__/
  calibrate.test.ts
  classifier.test.ts
  rest.test.ts
  segmenter.test.ts
  morse.test.ts
  effort.test.ts
src/input/__tests__/
  face.test.ts
  keyboard.test.ts
  pointer.test.ts
src/ui/__tests__/
  HoldRing.test.tsx
  CalibrationWizard.test.tsx
```

## Correctness Properties

The following properties use fast-check and target the pure modules in `src/signal/`. Each maps one-to-one to a property-based test.

---

### Property 1: Involuntary-Blink Immunity

**Statement:** For any calibration input `durations` and any closure duration `d < calibrate(durations)`, the classifier returns `'none'`.

**Formal:** ∀ `durations: number[]` (non-empty, values in [0, 2000]), ∀ `d ∈ [0, calibrate(durations))`: `createClassifier(calibrate(durations), 600)(d) === 'none'`.

**Validates: Requirements 5.4, 6.4**

```typescript
fc.property(
  fc.array(fc.float({ min: 0, max: 2000 }), { minLength: 1 }),
  fc.float({ min: 0 }),
  (durations, dRaw) => {
    const T = calibrate(durations);
    const d = dRaw % T; // guarantee d < T
    return createClassifier(T, 600)(d) === 'none';
  }
)
```

---

### Property 2: Classifier Monotonicity

**Statement 2a:** If `d1` is classified as `'long'`, then any `d2 > d1` is also `'long'`.

**Statement 2b:** If `d1` is classified as `'short'` or `'long'`, then any `d2 > d1` is not `'none'`.

**Formal:** ∀ `T ∈ [400, 900]`, ∀ `dashExtra ∈ [100, 1000]`, ∀ `d1`, `d2` where `d2 > d1 ≥ 0`:
- If `classify(d1) === 'long'` then `classify(d2) === 'long'`.
- If `classify(d1) !== 'none'` then `classify(d2) !== 'none'`.

**Validates: Requirements 6.1**

---

### Property 3: Calibration Invariant

**Statement:** For any non-empty array of non-negative durations, `calibrate` returns a value in `[400, 900]`.

**Formal:** ∀ `durations: number[]` with `durations.length ≥ 1` and all values `≥ 0`: `400 ≤ calibrate(durations) ≤ 900`.

**Validates: Requirements 5.1, 5.4**

---

### Property 4: Morse Round Trip

**Statement:** For any string consisting only of A–Z, 0–9, and spaces, `decode(encode(ch)) === ch` for each non-space character, and `effort` equals the sum of encoded lengths.

**Formal:** ∀ `s: string` where every character is in `[A-Z0-9 ]`:
- For each non-space character `ch` in `s`: `decode(encode(ch)) === ch`.

**Validates: Requirements 9.1, 9.3**

---

### Property 5: No Command Equals Any Letter or Digit

**Statement:** No value in `COMMANDS` equals any value in `encode(ch)` for any `ch ∈ A–Z, 0–9`.

**Formal:** ∀ `cmd ∈ Object.values(COMMANDS)`, ∀ `ch ∈ [A-Z0-9]`: `cmd !== encode(ch)`.

**Validates: Requirements 9.5**

---

### Property 6: Segmentation Conserves Symbols

**Statement:** For any sequence of `short`/`long` signals and any timing, the total count of symbols delivered to `onLetter` callbacks equals the total count of signals passed to `addSignal`.

**Formal:** ∀ sequence of `(cls, now)` pairs input to a Segmenter: `Σ |letter callback symbol lists|` = `count of addSignal calls`.

**Validates: Requirements 8.6**

---

### Property 7: Effort Equals Encoded Symbol Count

**Statement:** `effort(s)` equals the sum of the lengths of `encode(ch)` for each non-space character `ch` in `s.toUpperCase()`.

**Formal:** ∀ `s: string` where every character is in `[A-Z0-9 ]`:
`effort(s) === s.toUpperCase().split('').filter(c => c !== ' ').reduce((sum, c) => sum + encode(c).length, 0)`.

**Validates: Requirements 10.1, 10.2**
