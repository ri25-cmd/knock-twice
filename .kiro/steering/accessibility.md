---
inclusion: always
---

# Accessibility rules (apply to every UI change)

The user may have very limited movement and may be tired or in pain. Design for that first.

1. **No fine motor control required.** Every action the primary user takes must be reachable with the single signal. Mouse or touch controls are for the caregiver only and must be clearly separate.
2. **Big and legible.** The composed message is at least 48px. The current letter candidate is at least 96px. Body text is at least 18px. Contrast is at least 7:1 for message text and at least 4.5:1 everywhere else.
3. **Forgiving timing.** Signal thresholds are adjustable, and calibration sets them from the user's own blinks. Involuntary blinks (shorter than the ignore threshold) are never counted.
4. **Always undoable.** Delete-last and clear are always available as Morse commands.
5. **Screen-reader friendly.** The composed message and the spoken output sit in an `aria-live="polite"` region. Alerts (SOS) use `role="alert"`.
6. **Motion.** Respect `prefers-reduced-motion`, and offer a toggle to turn off flicker and animation. Never flash faster than 3 times per second, including in SOS mode.
7. **Feedback on every signal.** Each signal gives visible feedback (glow), audible feedback (click) and state feedback (the dot or dash appears) within 100 ms.
8. **Plain language.** Use short labels and no jargon in user-facing text. Morse commands always have a visible cheat sheet.
