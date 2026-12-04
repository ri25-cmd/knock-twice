import {
  FaceLandmarker,
  FilesetResolver,
  type FaceLandmarkerResult,
} from '@mediapipe/tasks-vision';
import type { InputHandler } from './types';

const BLINK_THRESHOLD = 0.5; // both eyes must exceed this to count as closed

/**
 * Webcam + MediaPipe FaceLandmarker blink adapter.
 *
 * Returns `{ start, stop, videoEl }`.
 * - `start()` requests camera permission, starts the landmarker loop, and
 *   calls `handler` with 'down' when both eyes are closed and 'up' when open.
 * - `stop()` tears everything down.
 * - `videoEl` is the hidden <video> element (attach to DOM for the preview).
 */
export interface FaceAdapter {
  start(): Promise<void>;
  stop(): void;
  videoEl: HTMLVideoElement;
}

export function createFaceAdapter(
  handler: InputHandler,
  onError: (msg: string) => void,
): FaceAdapter {
  const videoEl = document.createElement('video');
  videoEl.setAttribute('playsinline', '');
  videoEl.muted = true;

  let landmarker: FaceLandmarker | null = null;
  let stream: MediaStream | null = null;
  let rafId = 0;
  let eyeDown = false;
  let lastVideoTime = -1;

  async function start(): Promise<void> {
    try {
      const filesetResolver = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
      );
      landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
      });

      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 320, height: 240 },
        audio: false,
      });
      videoEl.srcObject = stream;
      await videoEl.play();

      loop();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Camera unavailable';
      onError(msg);
    }
  }

  function loop() {
    rafId = requestAnimationFrame(() => {
      if (!landmarker || videoEl.readyState < 2) {
        loop();
        return;
      }
      const now = performance.now();
      if (videoEl.currentTime !== lastVideoTime) {
        lastVideoTime = videoEl.currentTime;
        const result: FaceLandmarkerResult = landmarker.detectForVideo(videoEl, now);
        processResult(result, now);
      }
      loop();
    });
  }

  function processResult(result: FaceLandmarkerResult, t: number) {
    if (!result.faceBlendshapes || result.faceBlendshapes.length === 0) {
      if (eyeDown) {
        eyeDown = false;
        handler({ type: 'up', t, source: 'face' });
      }
      return;
    }
    const shapes = result.faceBlendshapes[0].categories;
    const left = shapes.find((c) => c.categoryName === 'eyeBlinkLeft')?.score ?? 0;
    const right = shapes.find((c) => c.categoryName === 'eyeBlinkRight')?.score ?? 0;
    const closed = left > BLINK_THRESHOLD && right > BLINK_THRESHOLD;

    if (closed && !eyeDown) {
      eyeDown = true;
      handler({ type: 'down', t, source: 'face' });
    } else if (!closed && eyeDown) {
      eyeDown = false;
      handler({ type: 'up', t, source: 'face' });
    }
  }

  function stop() {
    cancelAnimationFrame(rafId);
    stream?.getTracks().forEach((t) => t.stop());
    videoEl.srcObject = null;
    landmarker?.close();
    landmarker = null;
    eyeDown = false;
  }

  return { start, stop, videoEl };
}
