import { Game } from './game';
import { createHero, deserialize } from './hero';
import { LH, LW, SAVE_KEY, type App, type Scene } from './scene';
import { TitleScene } from './screens';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

let scene: Scene;

const app: App = {
  ps: 1,
  goto(s) { scene = s; },
  toTitle() { scene = new TitleScene(app); },
  startGame(hero) { scene = new Game(app, hero); },
  loadSave() {
    try {
      return deserialize(localStorage.getItem(SAVE_KEY));
    } catch {
      return null;
    }
  },
};

function resize(): void {
  const s = Math.max(0.5, Math.min(innerWidth / LW, innerHeight / LH));
  const dpr = devicePixelRatio || 1;
  canvas.style.width = `${LW * s}px`;
  canvas.style.height = `${LH * s}px`;
  canvas.width = Math.round(LW * s * dpr);
  canvas.height = Math.round(LH * s * dpr);
  app.ps = (canvas.width / LW);
}

function toLogical(e: MouseEvent): [number, number] {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * LW, ((e.clientY - r.top) / r.height) * LH];
}

canvas.addEventListener('mousedown', (e) => { const [x, y] = toLogical(e); scene.onMouseDown?.(x, y, e.button); });
window.addEventListener('mouseup', (e) => { const [x, y] = toLogical(e); scene.onMouseUp?.(x, y, e.button); });
window.addEventListener('mousemove', (e) => { const [x, y] = toLogical(e); scene.onMouseMove?.(x, y); });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); scene.onWheel?.(e.deltaY); }, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => scene.onKey?.(e));
window.addEventListener('resize', resize);

resize();
// Dev shortcut: ?dev=warden|strider|mystic skips the menus and drops straight into town.
const devClass = import.meta.env.DEV ? new URLSearchParams(location.search).get('dev') : null;
if (devClass === 'warden' || devClass === 'strider' || devClass === 'mystic') {
  const game = new Game(app, createHero('Tester', devClass));
  const p = new URLSearchParams(location.search);
  const talk = p.get('talk');
  if (talk) game.devOpen(talk, p.has('shop'));
  app.goto(game);
} else {
  app.toTitle();
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ctx.setTransform(app.ps, 0, 0, app.ps, 0, 0);
  scene.update(dt);
  scene.render(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
