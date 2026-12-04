import type { InputHandler, Unsubscribe } from './types';

/**
 * Pointer input adapter (mouse click or touch tap anywhere on the document).
 */
export function attachPointer(handler: InputHandler): Unsubscribe {
  const onDown = () => {
    handler({ type: 'down', t: performance.now(), source: 'pointer' });
  };
  const onUp = () => {
    handler({ type: 'up', t: performance.now(), source: 'pointer' });
  };

  document.addEventListener('pointerdown', onDown);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onUp);

  return () => {
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onUp);
  };
}
