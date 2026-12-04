---
inclusion: always
---

# AAC rules: effort, fatigue and false signals

Every signal costs the user real effort. Treat signals like money.

## Effort budget (hard rules)
- Yes or No: at most 2 signals.
- Any core need on the séance board (water, pain, toilet, turn me, too hot, too cold, nurse, family, SOS): at most 1 signal after the planchette reaches it.
- Free text (spell mode) is the last resort, and the UI must offer a suggestion or AI expansion as early as possible.
- The app shows a live **effort counter**: signals used for this message, compared with spelling it letter by letter in Morse.

## False signals
- A signal is a deliberate closure longer than the user's calibrated threshold `T`.
- `T = clamp(1.3 × p95(natural blink durations), 400 ms, 900 ms)`. Default 450 ms before calibration.
- A closure shorter than `T` must never produce a signal. This is a property-tested invariant.
- Visual hold ring: while the eyes are closed, a ring fills. At `T` it turns green and ticks (dot or select). At `T + dashExtra` (default 600 ms) it turns amber and ticks again (dash). The user never has to count time.

## Fatigue
- Rest mode: a caregiver button, or eyes closed for ≥ 4 s, pauses all input. The screen says "Resting. Close eyes 4 s to wake."
- The scanning speed is adjustable (0.8–3 s per item, default 1.5 s).
- Every action can be undone with one signal or one Morse command.

## Alternative signals
The signal source can be blink, mouth open (`jawOpen`), brow raise (`browInnerUp`), any key, or a tap. All of them feed the same classifier.
