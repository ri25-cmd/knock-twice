---
inclusion: always
---

# Tech stack and conventions

- Vite + React 18 + TypeScript (strict). Plain CSS with CSS variables, with no UI framework.
- Webcam blink detection: `@mediapipe/tasks-vision` FaceLandmarker in VIDEO mode with `outputFaceBlendshapes: true`, using the `eyeBlinkLeft` and `eyeBlinkRight` blendshape scores. Use the Context7 MCP server to confirm the current API before writing this code.
- Speech: Web Speech API `speechSynthesis`. Sound: Web Audio API oscillators for the telegraph click and tone, with no audio files.
- AI expansion: a single Vercel serverless function at `/api/expand` (Node runtime, TypeScript). It reads `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` plus `MODEL` from the environment. Keys are never exposed to the client. Timeout after 6 s, then the client falls back to the local phrase bank.
- Tests: Vitest + fast-check. Everything under `src/signal/` is pure and fully covered by property-based tests.
- Deployment: Vercel. `npm run build` must pass with zero TypeScript errors.

## Architecture rules
- `src/signal/` holds pure logic only (no DOM, no React): `calibrate.ts`, `classifier.ts`, `rest.ts`, `segmenter.ts`, `morse.ts`, `effort.ts`.
- `src/board/` holds the séance board (scanning) and `tiles.ts`.
- `src/input/` holds signal sources. Every source (`face.ts` covering blink, mouth or brow; `keyboard.ts`; `pointer.ts`) emits the same event shape `{ type: 'down' | 'up', t: number, source }`. The rest of the app does not know which source is active.
- `src/predict/` holds the local word suggester (a frequency-ranked core-vocabulary list) and `expand.ts` (calls `/api/expand` and falls back to `phrases.ts`).
- `src/ui/` holds React components only.
- All timing thresholds live in one `settings` object, persisted to localStorage inside try/catch.

## Do not
- Do not add a backend database, auth or accounts.
- Do not send webcam frames or images anywhere.
- Do not add dependencies beyond react, react-dom, @mediapipe/tasks-vision, vitest, fast-check and @vercel/node types without asking.
