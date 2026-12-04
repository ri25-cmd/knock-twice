/**
 * Web Audio API helpers — telegraph click and SOS tone.
 * No audio files; pure oscillators.
 */

let _ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!_ctx) {
    _ctx = new AudioContext();
  }
  // Resume if suspended (browser autoplay policy)
  if (_ctx.state === 'suspended') {
    void _ctx.resume();
  }
  return _ctx;
}

/** Short telegraph click on signal activation. */
export function playClick(): void {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.06);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.06);
  } catch {
    // Silently ignore if AudioContext unavailable
  }
}

/** SOS alert tone — repeating beeps managed by the caller via the returned stop function. */
export function startSosTone(): () => void {
  let stopped = false;
  let osc: OscillatorNode | null = null;
  let gain: GainNode | null = null;

  function beep() {
    if (stopped) return;
    try {
      const ctx = getCtx();
      osc = ctx.createOscillator();
      gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);
      osc.onended = () => {
        if (!stopped) setTimeout(beep, 500);
      };
    } catch {
      // ignore
    }
  }

  beep();

  return () => {
    stopped = true;
    try {
      gain?.disconnect();
      osc?.stop();
    } catch {
      // ignore
    }
  };
}
