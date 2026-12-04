export type SourceId = 'face' | 'keyboard' | 'pointer';

export interface InputEvent {
  type: 'down' | 'up';
  t: number;        // performance.now() in ms
  source: SourceId;
}

export type InputHandler = (e: InputEvent) => void;
export type Unsubscribe = () => void;
