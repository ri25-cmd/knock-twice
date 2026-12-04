# Knock Twice: Blink to Speak

**One signal is enough.** A free browser communicator for people who can't speak or type (ALS, stroke, ventilated ICU patients). It brings back two 19th-century single-signal codes: Morse (1844) and the séance knock (1848, once for yes, twice for no).

## What it does
- **Séance Board:** a planchette scans common needs (water, pain, toilet, turn me, nurse, SOS). One held signal speaks a full sentence.
- **Yes/No mode:** 1 signal = Yes, 2 = No.
- **SOS:** full-screen help alert.
- **Any single signal:** a deliberate blink (MediaPipe, on-device), any key, or a tap. Camera frames never leave the device.

## Built with Kiro
- **Spec-first signal engine:** `.kiro/specs/signal-engine` (12 requirements, 7 correctness properties, task plan)
- **Steering:** `.kiro/steering` (product, tech, accessibility, AAC fatigue budget)
- **21 property-based and example tests** (Vitest + fast-check)
- The Séance Board UI was built in a fast-iteration Kiro session on top of the engine.

## Run it
    npm install
    npm run dev

*A communication aid, not a medical device.* MIT licensed.
