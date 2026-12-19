import type { Hero } from './hero';

export const LW = 640;
export const LH = 480;
export const VIEW_H = 336;
export const SAVE_KEY = 'hollowmere.save.v1';

export interface Scene {
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  onMouseDown?(x: number, y: number, button: number): void;
  onMouseUp?(x: number, y: number, button: number): void;
  onMouseMove?(x: number, y: number): void;
  onKey?(e: KeyboardEvent): void;
  onWheel?(dy: number): void;
}

export interface App {
  /** Device pixels per logical pixel. */
  ps: number;
  goto(scene: Scene): void;
  toTitle(): void;
  startGame(hero: Hero): void;
  loadSave(): Hero | null;
}
