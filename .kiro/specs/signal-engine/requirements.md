# Requirements Document

## Introduction

The signal engine is the core of Knock Twice, a browser-based AAC communicator for people with severe motor impairments. It converts raw physical signals (deliberate blink, key press, or pointer tap) into classified Morse dots and dashes, groups them into letters and words, and exposes calibration, fatigue protection, and effort measurement — all as pure, testable logic decoupled from any UI framework.

This spec covers two layers:

1. **Input sources** (`src/input/`): three adapters that normalise different physical inputs into a single event shape.
2. **Pure signal logic** (`src/signal/`): calibration, classification, rest-mode detection, Morse segmentation, the Morse alphabet + commands, and effort scoring.

## Glossary

| Term | Definition |
|---|---|
| **Signal** | A deliberate physical action by the primary user: an intentional blink, key press, or pointer tap. |
| **Input Source** | An adapter that converts raw browser or webcam events into `InputEvent` objects. |
| **InputEvent** | `{ type: 'down' \| 'up', t: number, source: SourceId }` — the unified event emitted by every input source. `t` is `performance.now()` in milliseconds. |
| **SourceId** | One of `'face'`, `'keyboard'`, or `'pointer'`. |
| **Closure** | The interval between a `down` event and the following `up` event from the same source. Its duration `d = t_up - t_down` in milliseconds. |
| **T** | The calibrated threshold (ms). Closures shorter than `T` are involuntary and must be ignored. |
| **dashExtra** | Additional milliseconds beyond `T` that mark the start of a long (dash) signal. Default 600 ms. |
| **Classification** | The result of evaluating a closure duration: `none`, `short` (dot), or `long` (dash). |
| **Blendshape** | A named facial-movement coefficient (0–1) produced by MediaPipe FaceLandmarker. |
| **FaceSignal** | The active blendshape mode for the face source: `blink`, `mouth`, or `brow`. |
| **Natural blink** | An involuntary blink recorded during calibration, used to compute `T`. |
| **p95** | 95th percentile of a numeric dataset. |
| **Rest mode** | A paused state in which no signal is processed and no Morse output is emitted. |
| **Letter gap** | The silence duration between closures that separates one Morse letter from the next. |
| **Word gap** | The silence duration between letters that separates one Morse word from the next. |
| **Morse letter** | A sequence of dots and dashes that encodes one character. |
| **Command sequence** | A special Morse sequence that triggers an action and is guaranteed not to collide with any letter or digit encoding. |
| **Effort** | The number of individual signal closures required to encode a string in Morse. |
| **Hold ring** | A visual arc that fills during an open closure and changes colour at `T` and `T + dashExtra`. |
| **Calibration wizard** | A two-step guided flow that records natural blinks and confirms the resulting `T`. |
| **WasmFileset** | The configuration object used by `@mediapipe/tasks-vision` to locate the WASM binary. |
| **System** | The Knock Twice signal engine and its input adapters, collectively. |

---

## Requirements

### Requirement 1: Unified Input Event Shape

**User Story:** As a developer integrating the signal engine, I want all input sources to emit the same event shape so that I can swap between face, keyboard, and pointer inputs without changing any downstream code.

#### Acceptance Criteria

1.1 THE System SHALL emit `InputEvent` objects of the shape `{ type: 'down' | 'up', t: number, source: SourceId }` from every input source, where `t` is `performance.now()` at the moment the physical event occurred.

1.2 THE System SHALL define `SourceId` as the union `'face' | 'keyboard' | 'pointer'`.

1.3 THE System SHALL export a `subscribe(handler: (e: InputEvent) => void): () => void` function from each source module; calling the returned function unsubscribes the handler without side effects on other subscribers.

---

### Requirement 2: Face Input Source

**User Story:** As a primary user with limited movement, I want the app to detect my deliberate blinks (or mouth opens or brow raises) via the webcam so that I can communicate using only facial gestures.

#### Acceptance Criteria

2.1 THE System SHALL initialise `FaceLandmarker` via `FaceLandmarker.createFromOptions(wasmFileset, options)` with `options.runningMode = 'VIDEO'`, `options.outputFaceBlendshapes = true`, and `options.numFaces = 1`.

2.2 THE System SHALL call `detectForVideo(videoFrame, timestamp)` on each animation frame, passing the current webcam `HTMLVideoElement` as `videoFrame` and `performance.now()` as `timestamp`.

2.3 WHEN the active `FaceSignal` is `blink`, THE System SHALL emit `{ type: 'down', … }` when both `eyeBlinkLeft` and `eyeBlinkRight` blendshape scores exceed `0.5` for two consecutive frames, and SHALL emit `{ type: 'up', … }` when both scores fall below `0.35`.

2.4 WHEN the active `FaceSignal` is `mouth`, THE System SHALL emit `{ type: 'down', … }` when `jawOpen` exceeds `0.5` and SHALL emit `{ type: 'up', … }` when `jawOpen` falls below `0.3`.

2.5 WHEN the active `FaceSignal` is `brow`, THE System SHALL emit `{ type: 'down', … }` when `browInnerUp` exceeds `0.5` and SHALL emit `{ type: 'up', … }` when `browInnerUp` falls below `0.3`.

2.6 THE System SHALL render a mirrored video preview and overlay a live indicator dot that is green while the face signal is `down` and grey otherwise, within 100 ms of the state change.

2.7 IF camera permission is denied or `getUserMedia` rejects, THEN THE System SHALL display a human-readable error message in the preview area and SHALL keep the keyboard and pointer sources fully operational.

2.8 THE System SHALL allow the caller to switch `FaceSignal` at runtime by calling a `setFaceSignal(mode: FaceSignal)` function without restarting the camera or reinitialising the model.

---

### Requirement 3: Keyboard Input Source

**User Story:** As a user who can press a key, I want any key press to act as a signal so that I can use the app even when the camera is unavailable.

#### Acceptance Criteria

3.1 THE System SHALL emit `{ type: 'down', … }` on `keydown` and `{ type: 'up', … }` on `keyup` for any key.

3.2 THE System SHALL ignore `keydown` events where `event.repeat` is `true`.

3.3 THE System SHALL attach listeners to `window` and SHALL remove them when unsubscribed.

---

### Requirement 4: Pointer Input Source

**User Story:** As a user who can tap a touchscreen or click a mouse, I want any touch or click on the screen to act as a signal so that I have a fallback that requires no fine motor control.

#### Acceptance Criteria

4.1 THE System SHALL emit `{ type: 'down', … }` on `pointerdown` and `{ type: 'up', … }` on `pointerup` and `pointercancel` on a full-screen overlay element.

4.2 THE System SHALL attach listeners to the overlay element and SHALL remove them when unsubscribed.

4.3 THE System SHALL call `setPointerCapture` on the target element on `pointerdown` so that `pointerup` is received even if the pointer leaves the element.

---

### Requirement 5: Calibration

**User Story:** As a primary user, I want the system to learn the typical duration of my involuntary blinks so that accidental closures are never counted as signals.

#### Acceptance Criteria

5.1 WHEN given a non-empty array of natural-blink durations, THE System SHALL return `T = clamp(1.3 × p95(durations), 400, 900)`, where `p95` is the 95th-percentile value of the array.

5.2 WHEN given an empty array, THE System SHALL return `T = 450`.

5.3 THE System SHALL export a pure function `calibrate(durations: number[]): number` with no side effects.

5.4 THE System SHALL guarantee `400 ≤ T ≤ 900` for any non-empty input array of non-negative durations.

---

### Requirement 6: Classifier

**User Story:** As a primary user, I want each closure to be reliably classified as a dot, a dash, or nothing so that only my intentional signals produce output.

#### Acceptance Criteria

6.1 WHEN evaluating a face-source closure of duration `d`, THE System SHALL return `'none'` if `d < T`, `'short'` if `T ≤ d < T + dashExtra`, and `'long'` if `d ≥ T + dashExtra`.

6.2 WHEN evaluating a keyboard or pointer closure, THE System SHALL use `T = 0` and a short/long boundary of `250` ms (i.e. `'short'` if `d < 250`, `'long'` if `d ≥ 250`).

6.3 THE System SHALL export a factory `createClassifier(T: number, dashExtra: number): (d: number) => Classification` where `Classification` is `'none' | 'short' | 'long'`.

6.4 IF `d < T`, THEN THE System SHALL return `'none'` for any `T > 0`, regardless of the value of `dashExtra`.

---

### Requirement 7: Rest Mode

**User Story:** As a primary user who needs to rest, I want to pause all input by holding a prolonged closure so that I can take a break without producing unintended output.

#### Acceptance Criteria

7.1 WHEN a closure duration is `≥ 4000` ms, THE System SHALL toggle rest mode (off → on, or on → off) and SHALL NOT emit any other classification for that closure.

7.2 WHILE rest mode is active, THE System SHALL suppress all classification output and SHALL NOT emit `short` or `long` signals.

7.3 THE System SHALL export a stateful factory `createRestDetector(onToggle: () => void): (d: number) => boolean` that returns `true` if the closure triggered a rest-mode toggle.

---

### Requirement 8: Segmenter

**User Story:** As a primary user spelling with Morse code, I want the system to automatically group my dots and dashes into letters and words based on the pauses between them so that I do not need to press a separate "confirm" signal.

#### Acceptance Criteria

8.1 THE System SHALL treat silence of `≥ letterGap` ms between signals as the end of a Morse letter and SHALL flush the accumulated dots/dashes as a letter candidate.

8.2 THE System SHALL treat silence of `≥ wordGap` ms between letters as a word boundary.

8.3 WHEN the active source is face, THE System SHALL use `letterGap = 1500` ms and `wordGap = 3500` ms.

8.4 WHEN the active source is keyboard or pointer, THE System SHALL use `letterGap = 800` ms and `wordGap = 2000` ms.

8.5 THE System SHALL export a factory `createSegmenter(options: SegmenterOptions): Segmenter` where `Segmenter` exposes `addSignal(cls: 'short' | 'long'): void`, `tick(now: number): void`, and `reset(): void`.

8.6 THE System SHALL guarantee that the total count of `short` and `long` signals emitted to `addSignal` equals the total count of `short` and `long` signals delivered to letter callbacks across the lifetime of the segmenter (conservation of symbols).

---

### Requirement 9: Morse Alphabet and Commands

**User Story:** As a primary user, I want to encode any letter, digit, or action using International Morse Code so that I can spell words and trigger commands with a single consistent set of patterns.

#### Acceptance Criteria

9.1 THE System SHALL encode all 26 uppercase English letters (A–Z) and 10 digits (0–9) using International Morse Code sequences of dots (`short`) and dashes (`long`).

9.2 THE System SHALL define the following command sequences that do not collide with any letter or digit encoding:

| Command | Sequence |
|---|---|
| Accept top suggestion | `..--` |
| AI expand | `.-.-` |
| Speak | `.-.-.` |
| Delete last | `----` |
| Clear | `........` |
| SOS | `...---...` |

9.3 THE System SHALL export `encode(ch: string): string` that returns the dot-dash sequence for a single A–Z or 0–9 character, and `decode(seq: string): string` that returns the character for a valid sequence, or `'?'` for an unknown sequence.

9.4 THE System SHALL export `COMMANDS` as a `Record<CommandId, string>` mapping command names to their dot-dash sequences.

9.5 THE System SHALL guarantee that no command sequence in `COMMANDS` equals any letter or digit sequence produced by `encode`.

---

### Requirement 10: Effort Scoring

**User Story:** As a primary user, I want to see how many signals it takes to encode a message so that I can choose the least tiring way to communicate.

#### Acceptance Criteria

10.1 THE System SHALL export a pure function `effort(s: string): number` that returns the total number of signal closures required to encode the string `s` in Morse.

10.2 THE System SHALL count each dot and each dash as one signal closure; inter-symbol gaps are not counted.

10.3 THE System SHALL treat a space character as a word gap (zero additional signals).

10.4 THE System SHALL return `0` for an empty string.

---

### Requirement 11: Hold Ring Feedback

**User Story:** As a primary user, I want a visible and audible indicator that tells me how long I have been holding a closure so that I can confidently produce dots or dashes without counting time in my head.

#### Acceptance Criteria

11.1 WHILE a closure is in progress, THE System SHALL render a circular arc (hold ring) that fills proportionally to `d / (T + dashExtra)`, clamped to 100%.

11.2 WHEN `d` reaches `T`, THE System SHALL transition the ring colour to green and SHALL play a short audible tick via the Web Audio API.

11.3 WHEN `d` reaches `T + dashExtra`, THE System SHALL transition the ring colour to amber and SHALL play a second audible tick via the Web Audio API.

11.4 THE System SHALL produce the tick sounds using Web Audio API oscillators with no audio files.

11.5 THE System SHALL respect `prefers-reduced-motion`; if the user has enabled reduced motion, THE System SHALL suppress ring animation while still playing ticks.

---

### Requirement 12: Calibration Wizard

**User Story:** As a new primary user, I want a guided wizard to measure my natural blink duration so that the system is tuned to ignore my involuntary blinks from the start.

#### Acceptance Criteria

12.1 THE System SHALL present a two-step calibration wizard that is skippable at any point, leaving `T` at its default value of 450 ms.

12.2 WHEN the wizard starts step 1, THE System SHALL display the instruction "Look at the screen and blink normally for 10 seconds" and SHALL record the duration of every closure during that period as a natural-blink sample.

12.3 WHEN step 1 completes, THE System SHALL call `calibrate(samples)` and SHALL advance to step 2.

12.4 WHEN the wizard starts step 2, THE System SHALL display the instruction "Now close your eyes until the ring turns green, 3 times" and SHALL require three confirmed long closures (each `≥ T` ms) before proceeding.

12.5 WHEN step 2 completes, THE System SHALL display the resulting value of `T` in milliseconds and SHALL save it to `localStorage` under the key `knock-twice-settings`.

12.6 IF `localStorage` is unavailable, THEN THE System SHALL continue with the in-memory value of `T` without throwing.
