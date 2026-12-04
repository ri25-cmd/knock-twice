# Implementation Plan: Signal Engine

## Overview

Implement the signal engine for Knock Twice in two folders: `src/input/` for the three input source adapters and `src/signal/` for six pure logic modules. Property-based tests (Vitest + fast-check) cover all invariants for the pure modules. Example tests cover the adapters and UI components. The plan proceeds wave by wave: types → pure logic → PBT → adapters → adapter tests + settings → UI → App wiring → optional effort counter.

## Tasks

- [x] 1. Set up input types and project structure
  - [x] 1.1. Create `src/input/types.ts` exporting `SourceId`, `InputEvent`, `InputHandler`, and `Unsubscribe`
    _Requirements: 1.1, 1.2_
  - [x] 1.2. Create `src/signal/` and `src/input/` directory stubs so TypeScript paths resolve
    _Requirements: 1.1_
  - [x] 1.3. Add `@mediapipe/tasks-vision` to `package.json` dependencies and run `npm install`
    _Requirements: 2.1_

- [x] 2. Implement pure signal logic modules
  - [x] 2.1. Implement `src/signal/calibrate.ts`: `calibrate(durations: number[]): number` using p95 × 1.3 clamped to [400, 900]; return 450 for empty input
    _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 2.2. Implement `src/signal/classifier.ts`: `createClassifier(T, dashExtra)` factory returning `(d) => Classification`; also export `keyClassifier` with T=0, boundary=250
    _Requirements: 6.1, 6.2, 6.3, 6.4_
  - [x] 2.3. Implement `src/signal/rest.ts`: `createRestDetector(onToggle)` factory returning `(d) => boolean`; toggle on d ≥ 4000
    _Requirements: 7.1, 7.2, 7.3_
  - [x] 2.4. Implement `src/signal/morse.ts`: full A–Z and 0–9 International Morse table; `encode`, `decode`; `COMMANDS` record for accept/expand/speak/delete/clear/SOS
    _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_
  - [x] 2.5. Implement `src/signal/effort.ts`: `effort(s: string): number` summing `encode(ch).length` for each non-space character
    _Requirements: 10.1, 10.2, 10.3, 10.4_
  - [x] 2.6. Implement `src/signal/segmenter.ts`: `createSegmenter(options)` factory with `addSignal`, `tick(now)`, and `reset`; flush letter on letterGap silence, word on wordGap silence
    _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

- [ ] 3. Write property-based tests for pure signal logic (Vitest + fast-check, ≥ 100 iterations each)
  - [x] 3.1. `calibrate.test.ts` — Property 3: Calibration Invariant: `400 ≤ calibrate(durations) ≤ 900` for any non-empty non-negative input array
    _Requirements: 5.1, 5.4_
  - [x] 3.2. `classifier.test.ts` — Property 1: Involuntary-Blink Immunity: for any calibration data and any `d < T`, `classify(d) === 'none'`
    _Requirements: 5.4, 6.4_
  - [x] 3.3. `classifier.test.ts` — Property 2: Monotonicity: if `d1` is `long` then `d2 > d1` is `long`; if `d1` is not `none` then `d2 > d1` is not `none`
    _Requirements: 6.1_
  - [x] 3.4. `morse.test.ts` — Property 4: Round Trip: `decode(encode(ch)) === ch` for all A–Z and 0–9
    _Requirements: 9.1, 9.3_
  - [x] 3.5. `morse.test.ts` — Property 5: No command sequence collides with any letter or digit encoding
    _Requirements: 9.5_
  - [ ] 3.6. `segmenter.test.ts` — Property 6: Segmentation Conserves Symbols: total symbols in letter callbacks equals total symbols passed to `addSignal`
    _Requirements: 8.6_
  - [ ] 3.7. `effort.test.ts` — Property 7: Effort equals sum of encoded symbol lengths for any A–Z/0–9/space string
    _Requirements: 10.1, 10.2_

- [ ] 4. Write example tests for pure signal logic
  - [ ] 4.1. `calibrate.test.ts` — empty input returns 450; known sample returns correct clamped value
    _Requirements: 5.2_
  - [ ] 4.2. `classifier.test.ts` — d exactly at T returns `short`; d exactly at T+dashExtra returns `long`; `keyClassifier` boundaries
    _Requirements: 6.1, 6.2_
  - [ ] 4.3. `rest.test.ts` — closure < 4000 ms returns false; closure ≥ 4000 ms calls onToggle and returns true; second 4000 ms closure toggles back
    _Requirements: 7.1, 7.2, 7.3_
  - [ ] 4.4. `segmenter.test.ts` — signals within letterGap stay in same letter; silence ≥ letterGap flushes; silence ≥ wordGap fires onWord; face vs key/pointer gap values correct
    _Requirements: 8.1, 8.2, 8.3, 8.4_
  - [ ] 4.5. `morse.test.ts` — all 36 characters encode to non-empty non-'?' sequences; `decode` on unknown returns '?'; SOS command defined
    _Requirements: 9.1, 9.2, 9.3, 9.4_
  - [ ] 4.6. `effort.test.ts` — `effort('')` returns 0; `effort('S')` returns 3; space counts 0
    _Requirements: 10.3, 10.4_

- [ ] 5. Implement input source adapters
  - [ ] 5.1. Implement `src/input/keyboard.ts`: attach `keydown`/`keyup` to `window`, skip `event.repeat`, emit `InputEvent`, unsubscribe on returned function call
    _Requirements: 1.3, 3.1, 3.2, 3.3_
  - [ ] 5.2. Implement `src/input/pointer.ts`: attach `pointerdown`/`pointerup`/`pointercancel` to a full-screen overlay element, call `setPointerCapture` on down, unsubscribe on returned function call
    _Requirements: 1.3, 4.1, 4.2, 4.3_
  - [ ] 5.3. Implement `src/input/face.ts`: request `getUserMedia`, initialise `FaceLandmarker` with VIDEO mode, `outputFaceBlendshapes: true`, `numFaces: 1`; run per-frame `detectForVideo`; apply blink (2-frame hysteresis), mouth, brow signal logic; export `subscribe`, `setFaceSignal`, `dispose`
    _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.8_
  - [ ] 5.4. Add camera-denied error handling in `face.ts`: catch `getUserMedia` rejection and MediaPipe WASM load failure; surface human-readable message; leave keyboard and pointer sources unaffected
    _Requirements: 2.7_

- [ ] 6. Write example tests for input adapters and implement settings persistence
  - [ ] 6.1. `keyboard.test.ts` — `keydown` emits `down`; `keyup` emits `up`; repeat events ignored; unsubscribe removes listeners
    _Requirements: 3.1, 3.2, 3.3_
  - [ ] 6.2. `pointer.test.ts` — `pointerdown` emits `down`; `pointerup` emits `up`; `pointercancel` emits `up`; `setPointerCapture` called; unsubscribe cleans up
    _Requirements: 4.1, 4.2, 4.3_
  - [ ] 6.3. `face.test.ts` — stub `FaceLandmarker`: blink emits `down` after 2 frames, `up` on both below threshold; mouth and brow on single frame; `setFaceSignal` switches without reinit; camera denied renders error message
    _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 2.8_
  - [ ] 6.4. Create `src/signal/settings.ts`: `loadSettings()` reads from `localStorage` with try/catch and returns defaults on failure; `saveSettings(s)` writes JSON with try/catch
    _Requirements: 12.5, 12.6_

- [ ] 7. Implement UI components
  - [ ] 7.1. Implement `src/ui/FacePreview.tsx`: render mirrored video element and overlay dot (green when signal is down, grey when up); update within 100 ms of state change
    _Requirements: 2.6_
  - [ ] 7.2. Implement `src/ui/HoldRing.tsx`: SVG ring with `stroke-dashoffset` driven by elapsed / (T + dashExtra); fire Web Audio oscillator tick at T and second tick at T+dashExtra; respect `prefers-reduced-motion` (suppress animation, keep ticks)
    _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_
  - [ ] 7.3. Implement `src/ui/CalibrationWizard.tsx`: step 1 — 10-second blink recording; step 2 — 3 confirmed closures ≥ T with hold ring; show resulting T in ms; persist via `saveSettings`; "Skip" button always visible
    _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

- [ ] 8. Wire signal engine into App and integration checkpoint
  - [ ] 8.1. Update `src/App.tsx` to subscribe to the active input source; compute closure duration on each `up` event; run rest detector, classifier, segmenter; display decoded letter
    _Requirements: 1.1, 6.1, 6.2, 7.1, 7.2, 8.1, 8.2_
  - [ ] 8.2. Add source selector UI (caregiver-only control) to switch between face, keyboard, and pointer; switching updates the active source bus and segmenter gap values
    _Requirements: 8.3, 8.4_
  - [ ] 8.3. Show `HoldRing` during an open closure and hide it on `up`
    _Requirements: 11.1, 11.2, 11.3_
  - [ ] 8.4. Show `CalibrationWizard` on first load (or when triggered); apply resulting T to the classifier and persist via `saveSettings`
    _Requirements: 12.1, 12.5, 12.6_

- [ ]* 9. (Optional) Effort counter display
  - [ ]* 9.1. Display a live effort counter in the UI showing `effort(currentMessage)` vs. cost of spelling letter by letter
    _Requirements: 10.1_

## Notes

- All modules in `src/signal/` must be pure (no DOM, no React imports) so property tests run in Node without a browser environment.
- The PBT tasks (3.1–3.7) must run with `numRuns: 100` minimum in fast-check configuration.
- MediaPipe WASM and model files are loaded from CDN at runtime; no local copies are committed.
- The `face.ts` adapter uses `requestAnimationFrame` for the detect loop; tests should stub `requestAnimationFrame`.
- Settings are stored as a single JSON blob under `localStorage['knock-twice-settings']`; schema changes must be backward-compatible by merging with defaults.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "3.7", "4.1", "4.2", "4.3", "4.4", "4.5", "4.6"] },
    { "id": 3, "tasks": ["5.1", "5.2", "5.3", "5.4"] },
    { "id": 4, "tasks": ["6.1", "6.2", "6.3", "6.4"] },
    { "id": 5, "tasks": ["7.1", "7.2", "7.3"] },
    { "id": 6, "tasks": ["8.1", "8.2", "8.3", "8.4"] },
    { "id": 7, "tasks": ["9.1"] }
  ]
}
```
