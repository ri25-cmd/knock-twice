import type { InputHandler, Unsubscribe } from './types';

/**
 * Keyboard input adapter.
 * Any key press fires 'down'; key release fires 'up'.
 * Space is the primary key but all keys are accepted.
 */
export function attachKeyboard(handler: InputHandler): Unsubscribe {
  const onDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    handler({ type: 'down', t: performance.now(), source: 'keyboard' });
  };
  const onUp = (_e: KeyboardEvent) => {
    handler({ type: 'up', t: performance.now(), source: 'keyboard' });
  };

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);

  return () => {
    window.removeEventListener('keydown', onDown);
    window.removeEventListener('keyup', onUp);
  };
}
