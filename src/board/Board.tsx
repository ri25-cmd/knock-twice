import { useEffect, useRef, useCallback, useState } from 'react';
import './Board.css';
import { TILES } from './tiles';
import { effort } from '../signal/effort';
import { playClick, startSosTone } from './audio';
import { attachKeyboard } from '../input/keyboard';
import { attachPointer } from '../input/pointer';
import { createFaceAdapter } from '../input/face';
import type { FaceAdapter } from '../input/face';
import type { InputEvent } from '../input/types';

// ── Constants ─────────────────────────────────────────────────────────────────
const SCAN_MS        = 1500;
const HOLD_MS        = 450;
const YESNO_WINDOW   = 3000;
const FLASH_DURATION = 3000;

// ── Sentences ─────────────────────────────────────────────────────────────────
const SENTENCES: Record<string, string> = {
  yes:     'Yes.',
  no:      'No.',
  water:   'Could I have some water, please?',
  pain:    'I am in pain. Please help me.',
  toilet:  'I need the toilet, please.',
  turn:    'Could you please turn me over?',
  toohot:  'I am too hot. Can you cool the room?',
  toocold: 'I am too cold. Can you warm the room?',
  nurse:   'Please call the nurse.',
  sos:     'HELP NEEDED',
};

// ── Speech helper ─────────────────────────────────────────────────────────────
function speak(text: string) {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch { /* unavailable */ }
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function Board() {
  // Board scan index
  const [scanIdx, setScanIdx]         = useState(0);
  // Which "screen" is showing
  const [screen, setScreen]           = useState<'board' | 'flash' | 'sos'>('board');
  // Flash message content
  const [flashMsg, setFlashMsg]       = useState('');
  const [flashEff, setFlashEff]       = useState(0);
  // Yes/No overlay
  const [yesnoOpen, setYesnoOpen]     = useState(false);
  // Camera
  const [camStatus, setCamStatus]     = useState<'off'|'starting'|'on'|'error'>('off');
  const [camError,  setCamError]      = useState('');

  // Refs (avoid stale closures)
  const screenRef    = useRef(screen);
  const scanIdxRef   = useRef(scanIdx);
  const yesnoRef     = useRef(yesnoOpen);

  useEffect(() => { screenRef.current  = screen;   }, [screen]);
  useEffect(() => { scanIdxRef.current = scanIdx;  }, [scanIdx]);
  useEffect(() => { yesnoRef.current   = yesnoOpen; }, [yesnoOpen]);

  // Hold ring
  const ringRef      = useRef<SVGCircleElement | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const holdRafRef   = useRef<number>(0);

  // Tile flash
  const tileEls = useRef<Record<string, HTMLDivElement | null>>({});

  // SOS tone
  const stopSosRef = useRef<(() => void) | null>(null);

  // Camera
  const faceRef         = useRef<FaceAdapter | null>(null);
  const videoWrapRef    = useRef<HTMLDivElement | null>(null);

  // Yes/No
  const ynCountRef  = useRef(0);
  const ynTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Hold ring animation ───────────────────────────────────────────────────
  const startRing = useCallback((t0: number) => {
    cancelAnimationFrame(holdRafRef.current);
    const r = 35, circ = 2 * Math.PI * r;
    function frame() {
      const pct = Math.min((performance.now() - t0) / HOLD_MS, 1);
      const el  = ringRef.current;
      if (el) {
        el.style.strokeDasharray  = String(circ);
        el.style.strokeDashoffset = String(circ * (1 - pct));
        el.style.stroke           = pct >= 1 ? 'var(--green)' : 'var(--brass)';
      }
      if (pct < 1) holdRafRef.current = requestAnimationFrame(frame);
    }
    holdRafRef.current = requestAnimationFrame(frame);
  }, []);

  const stopRing = useCallback(() => {
    cancelAnimationFrame(holdRafRef.current);
    const el = ringRef.current;
    if (el) {
      el.style.strokeDashoffset = String(2 * Math.PI * 35);
      el.style.stroke           = 'var(--brass)';
    }
  }, []);

  // ── Fire a selection ──────────────────────────────────────────────────────
  const fireSelect = useCallback(() => {
    playClick();

    // Flash the active tile border briefly
    const tileId = TILES[scanIdxRef.current]?.id;
    const el = tileId ? tileEls.current[tileId] : null;
    if (el) {
      el.classList.add('signal-flash');
      setTimeout(() => el.classList.remove('signal-flash'), 300);
    }

    // Yes/No overlay
    if (yesnoRef.current) {
      ynCountRef.current += 1;
      if (ynCountRef.current === 1) {
        ynTimerRef.current = setTimeout(() => {
          ynCountRef.current = 0;
          setYesnoOpen(false);
          const s = 'Yes.';
          speak(s);
          setFlashMsg(s); setFlashEff(1); setScreen('flash');
        }, YESNO_WINDOW);
      } else if (ynCountRef.current >= 2) {
        if (ynTimerRef.current) clearTimeout(ynTimerRef.current);
        ynCountRef.current = 0;
        setYesnoOpen(false);
        const s = 'No.';
        speak(s);
        setFlashMsg(s); setFlashEff(1); setScreen('flash');
      }
      return;
    }

    if (screenRef.current !== 'board') return;

    const tile = TILES[scanIdxRef.current];
    if (!tile) return;

    if (tile.id === 'sos') {
      setScreen('sos');
      return;
    }

    const sentence = SENTENCES[tile.id] ?? tile.sentence;
    speak(sentence);
    setFlashMsg(sentence);
    setFlashEff(effort(sentence));
    setScreen('flash');
  }, []);

  // ── Input handler ─────────────────────────────────────────────────────────
  const handleInput = useCallback((e: InputEvent) => {
    if (e.type === 'down') {
      holdStartRef.current = e.t;
      startRing(e.t);
    } else {
      const start = holdStartRef.current;
      holdStartRef.current = null;
      stopRing();
      if (start !== null && e.t - start >= HOLD_MS) {
        fireSelect();
      }
    }
  }, [startRing, stopRing, fireSelect]);

  // ── Attach keyboard + pointer ─────────────────────────────────────────────
  useEffect(() => {
    const uk = attachKeyboard(handleInput);
    const up = attachPointer(handleInput);
    return () => { uk(); up(); };
  }, [handleInput]);

  // ── Scanning ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (screen !== 'board') return;
    const id = setInterval(() => setScanIdx(i => (i + 1) % TILES.length), SCAN_MS);
    return () => clearInterval(id);
  }, [screen]);

  // ── Flash auto-dismiss ────────────────────────────────────────────────────
  useEffect(() => {
    if (screen !== 'flash') return;
    const id = setTimeout(() => { setScreen('board'); setScanIdx(0); }, FLASH_DURATION);
    return () => clearTimeout(id);
  }, [screen]);

  // ── SOS tone ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (screen === 'sos') {
      speak('Help needed');
      stopSosRef.current = startSosTone();
    } else {
      stopSosRef.current?.();
      stopSosRef.current = null;
    }
  }, [screen]);

  // ── Camera start ──────────────────────────────────────────────────────────
  function handleStartCamera() {
    setCamStatus('starting');
    const adapter = createFaceAdapter(handleInput, (msg) => {
      setCamStatus('error');
      setCamError(msg);
    });
    faceRef.current = adapter;
    adapter.start().then(() => {
      setCamStatus('on');
      const wrap = videoWrapRef.current;
      if (wrap) {
        const vid = adapter.videoEl;
        vid.className = 'camera-video';
        if (!wrap.contains(vid)) wrap.appendChild(vid);
      }
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────
  const activeTile = TILES[scanIdx];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return (
    <div className="board">

      {/* ── Header ── */}
      <header className="board-header">
        <h1 className="board-title">Knock Twice</h1>
        <div className="top-controls">
          <button
            className={`btn${yesnoOpen ? ' active' : ''}`}
            onClick={() => {
              ynCountRef.current = 0;
              if (ynTimerRef.current) clearTimeout(ynTimerRef.current);
              setYesnoOpen(v => !v);
            }}
            aria-pressed={yesnoOpen}
          >
            Yes / No Mode
          </button>
          <span className="mode-badge">
            {yesnoOpen ? 'Yes/No Active' : 'Séance Board'}
          </span>
        </div>
      </header>

      {/* ── Tile arc ── */}
      <main className="tile-arc" role="main">
        {TILES.map((tile, i) => {
          const isActive = i === scanIdx && screen === 'board';
          const isSos    = tile.id === 'sos';
          return (
            <div
              key={tile.id}
              ref={el => { tileEls.current[tile.id] = el; }}
              className={[
                'tile',
                isActive ? 'scanning' : '',
                isSos    ? 'sos-tile' : '',
              ].filter(Boolean).join(' ')}
              role="button"
              aria-label={tile.label}
              tabIndex={isActive ? 0 : -1}
              onClick={() => {
                if (screen !== 'board') return;
                setScanIdx(i);
                if (tile.id === 'sos') { setScreen('sos'); return; }
                const sentence = SENTENCES[tile.id] ?? tile.sentence;
                speak(sentence);
                setFlashMsg(sentence);
                setFlashEff(effort(sentence));
                setScreen('flash');
              }}
            >
              {isActive && <div className="planchette-dot" aria-hidden="true" />}
              <span className="tile-emoji" aria-hidden="true">{tile.emoji}</span>
              <span className="tile-label">{tile.label}</span>
            </div>
          );
        })}
      </main>

      {/* ── Hold ring ── */}
      <div className="hold-ring-wrap">
        <svg className="hold-ring-svg" viewBox="0 0 80 80" aria-hidden="true">
          <circle className="hold-ring-bg" cx="40" cy="40" r="35" />
          <circle
            ref={ringRef}
            className="hold-ring-arc"
            cx="40" cy="40" r="35"
            strokeDasharray={String(2 * Math.PI * 35)}
            strokeDashoffset={String(2 * Math.PI * 35)}
            style={{ stroke: 'var(--brass)' }}
          />
        </svg>
        <span className="hold-ring-label">
          Hold {HOLD_MS / 1000}&thinsp;s to select
          {activeTile && screen === 'board' ? ` · ${activeTile.label}` : ''}
        </span>
      </div>

      {/* ── Camera panel ── */}
      <aside className="camera-panel">
        <span className="camera-label">Camera</span>
        <div ref={videoWrapRef} />
        {camStatus === 'off' && (
          <button className="btn green" onClick={handleStartCamera}>Start Camera</button>
        )}
        {camStatus === 'starting' && <span className="camera-status">Starting…</span>}
        {camStatus === 'error'    && (
          <span className="camera-status" style={{ color: '#FF4444' }}>
            {camError || 'Camera unavailable'}
          </span>
        )}
        {camStatus === 'on'       && (
          <span className="camera-status" style={{ color: 'var(--green)' }}>Live ●</span>
        )}
      </aside>

      {/* ── Flash overlay ── */}
      {screen === 'flash' && (
        <div className="message-overlay" aria-live="polite" role="status">
          <p className="message-text">{flashMsg}</p>
          <p className="message-effort">1 signal · spelling it in Morse: {flashEff}</p>
        </div>
      )}

      {/* ── SOS overlay ── */}
      {screen === 'sos' && (
        <div
          className={`sos-overlay${reducedMotion ? '' : ' sos-pulse'}`}
          role="alert"
          aria-live="assertive"
        >
          <p className="sos-text">HELP NEEDED</p>
          <button
            className="sos-btn"
            onClick={() => { setScreen('board'); setScanIdx(0); }}
          >
            I&apos;m Here
          </button>
        </div>
      )}

      {/* ── Yes / No overlay ── */}
      {yesnoOpen && (
        <div className="yesno-overlay" aria-live="polite">
          <p className="yesno-title">Yes / No Mode</p>
          <p className="yesno-hint">1 signal = Yes &nbsp;·&nbsp; 2 signals within 3 s = No</p>
          <p className="yesno-counter">{ynCountRef.current}</p>
          <button
            className="btn"
            onClick={() => {
              if (ynTimerRef.current) clearTimeout(ynTimerRef.current);
              ynCountRef.current = 0;
              setYesnoOpen(false);
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* ── Footer ── */}
      <footer className="board-footer">
        A communication aid, not a medical device. Camera frames never leave this device.
      </footer>
    </div>
  );
}
