import { CLASSES, type ClassId } from './data';
import { createHero } from './hero';
import { LH, LW, type App, type Scene } from './scene';
import { drawHumanoid, drawShadow } from './sprites';
import { C, divider, frame, label, marker, wrap, type Hit } from './ui';

type Ctx = CanvasRenderingContext2D;

interface Ember {
  x: number;
  y: number;
  vy: number;
  life: number;
}

/** Shared dark backdrop with rising embers. */
class Backdrop {
  private embers: Ember[] = [];
  t = 0;

  update(dt: number): void {
    this.t += dt;
    if (Math.random() < dt * 25) this.embers.push({ x: Math.random() * LW, y: LH + 4, vy: 15 + Math.random() * 30, life: 0 });
    for (const e of this.embers) {
      e.y -= e.vy * dt;
      e.x += Math.sin(this.t * 2 + e.vy) * 0.3;
      e.life += dt;
    }
    this.embers = this.embers.filter((e) => e.y > -10);
  }

  draw(ctx: Ctx): void {
    ctx.fillStyle = '#050304';
    ctx.fillRect(0, 0, LW, LH);
    const g = ctx.createRadialGradient(LW / 2, LH + 80, 20, LW / 2, LH + 80, 420);
    g.addColorStop(0, `rgba(150,40,15,${0.45 + Math.sin(this.t * 1.3) * 0.05})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LW, LH);
    for (const e of this.embers) {
      const a = Math.max(0, 1 - e.life / 9);
      ctx.fillStyle = `rgba(255,${120 + Math.floor(e.vy * 2)},50,${a})`;
      ctx.fillRect(e.x, e.y, 1.5, 1.5);
    }
  }
}

function hitAt(hits: Hit[], x: number, y: number): Hit | undefined {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h;
  }
  return undefined;
}

function logo(ctx: Ctx, y: number, size: number, t: number): void {
  ctx.font = `bold ${size}px ${'Georgia, "Times New Roman", serif'}`;
  ctx.textAlign = 'center';
  const g = ctx.createLinearGradient(0, y - size, 0, y);
  g.addColorStop(0, '#ffcf7a');
  g.addColorStop(0.55, '#c0441c');
  g.addColorStop(1, '#5a1208');
  ctx.shadowColor = `rgba(255,90,20,${0.55 + Math.sin(t * 2) * 0.15})`;
  ctx.shadowBlur = 24;
  ctx.fillStyle = g;
  ctx.fillText('HOLLOWMERE', LW / 2, y);
  ctx.shadowBlur = 0;
}

export class TitleScene implements Scene {
  private bg = new Backdrop();
  private sel = 0;
  private hits: Hit[] = [];
  private hasSave: boolean;

  constructor(private app: App) {
    this.hasSave = app.loadSave() !== null;
  }

  private options(): { text: string; enabled: boolean; act: () => void }[] {
    return [
      { text: 'New Hero', enabled: true, act: () => this.app.goto(new ClassScene(this.app)) },
      {
        text: 'Continue', enabled: this.hasSave, act: () => {
          const h = this.app.loadSave();
          if (h) this.app.startGame(h);
        },
      },
    ];
  }

  update(dt: number): void {
    this.bg.update(dt);
  }

  render(ctx: Ctx): void {
    this.hits = [];
    this.bg.draw(ctx);
    logo(ctx, 170, 64, this.bg.t);
    label(ctx, 'Something stirs beneath the black lake', LW / 2, 200, { size: 14, color: C.grey, align: 'center' });
    this.options().forEach((o, i) => {
      const y = 290 + i * 34;
      const col = o.enabled ? (i === this.sel ? C.gold : '#a89070') : C.dim;
      label(ctx, o.text, LW / 2, y, { size: 20, color: col, align: 'center' });
      if (i === this.sel && o.enabled) {
        ctx.font = `20px Georgia, serif`;
        const w = ctx.measureText(o.text).width;
        marker(ctx, LW / 2 - w / 2 - 18, y - 7, this.bg.t);
        marker(ctx, LW / 2 + w / 2 + 18, y - 7, this.bg.t);
      }
      this.hits.push({ x: LW / 2 - 110, y: y - 22, w: 220, h: 30, hover: () => { if (o.enabled) this.sel = i; }, click: () => o.enabled && o.act() });
    });
    label(ctx, 'Click to move and interact  ·  Esc for menu', LW / 2, LH - 20, { size: 11, color: C.dim, align: 'center' });
  }

  onMouseMove(x: number, y: number): void {
    hitAt(this.hits, x, y)?.hover?.();
  }

  onMouseDown(x: number, y: number): void {
    hitAt(this.hits, x, y)?.click?.();
  }

  onKey(e: KeyboardEvent): void {
    const opts = this.options();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const d = e.key === 'ArrowUp' ? -1 : 1;
      let i = this.sel;
      do i = (i + d + opts.length) % opts.length; while (!opts[i].enabled);
      this.sel = i;
    } else if (e.key === 'Enter') {
      opts[this.sel].act();
    }
  }
}

const ORDER: ClassId[] = ['warden', 'strider', 'mystic'];

export class ClassScene implements Scene {
  private bg = new Backdrop();
  private sel = 0;
  private hits: Hit[] = [];

  constructor(private app: App) {}

  update(dt: number): void {
    this.bg.update(dt);
  }

  private choose(): void {
    this.app.goto(new NameScene(this.app, ORDER[this.sel]));
  }

  render(ctx: Ctx): void {
    this.hits = [];
    this.bg.draw(ctx);
    logo(ctx, 58, 34, this.bg.t);
    label(ctx, 'Choose Class', LW / 2, 90, { size: 18, color: C.gold, align: 'center', bold: true });

    // Class list
    frame(ctx, 30, 110, 200, 300);
    ORDER.forEach((id, i) => {
      const y = 150 + i * 70;
      const on = i === this.sel;
      if (on) {
        ctx.fillStyle = 'rgba(255,190,110,0.08)';
        ctx.fillRect(40, y - 28, 180, 56);
        marker(ctx, 54, y, this.bg.t);
      }
      label(ctx, CLASSES[id].name, 130, y + 6, { size: 18, color: on ? C.gold : '#a89070', align: 'center' });
      this.hits.push({ x: 40, y: y - 28, w: 180, h: 56, hover: () => { this.sel = i; }, click: () => { this.sel = i; } });
    });

    // Detail panel
    const c = CLASSES[ORDER[this.sel]];
    frame(ctx, 250, 110, 360, 300);
    ctx.save();
    ctx.translate(330, 290);
    drawShadow(ctx, 0, 0, 30);
    ctx.scale(2.6, 2.6);
    drawHumanoid(ctx, 0, 0, c.look, 1, false, this.bg.t * 3, false, this.bg.t);
    ctx.restore();
    const stats: [string, number][] = [['Strength', c.str], ['Magic', c.mag], ['Dexterity', c.dex], ['Vitality', c.vit]];
    stats.forEach(([k, v], i) => {
      label(ctx, k, 420, 150 + i * 22, { size: 13, color: C.grey });
      label(ctx, String(v), 590, 150 + i * 22, { size: 13, color: C.white, align: 'right' });
    });
    divider(ctx, 420, 238, 170);
    label(ctx, `Skill: ${c.skill}`, 420, 258, { size: 13, color: C.gold });
    wrap(ctx, c.skillNote, 170, 11).forEach((l, i) => label(ctx, l, 420, 274 + i * 14, { size: 11, color: C.grey }));
    wrap(ctx, c.blurb, 330, 12).forEach((l, i) => label(ctx, l, 265, 340 + i * 16, { size: 12, color: C.white }));

    this.button(ctx, 'OK', 360, 430, () => this.choose());
    this.button(ctx, 'Cancel', 470, 430, () => this.app.toTitle());
  }

  private button(ctx: Ctx, text: string, x: number, y: number, act: () => void): void {
    frame(ctx, x, y, 100, 30, 1);
    label(ctx, text, x + 50, y + 20, { size: 14, color: C.gold, align: 'center' });
    this.hits.push({ x, y, w: 100, h: 30, click: act });
  }

  onMouseMove(x: number, y: number): void {
    hitAt(this.hits, x, y)?.hover?.();
  }

  onMouseDown(x: number, y: number): void {
    hitAt(this.hits, x, y)?.click?.();
  }

  onKey(e: KeyboardEvent): void {
    if (e.key === 'ArrowUp') this.sel = (this.sel + 2) % 3;
    else if (e.key === 'ArrowDown') this.sel = (this.sel + 1) % 3;
    else if (e.key === 'Enter') this.choose();
    else if (e.key === 'Escape') this.app.toTitle();
  }
}

export class NameScene implements Scene {
  private bg = new Backdrop();
  private name = '';
  private hits: Hit[] = [];

  constructor(private app: App, private cls: ClassId) {}

  update(dt: number): void {
    this.bg.update(dt);
  }

  private ok(): void {
    const n = this.name.trim();
    if (n) this.app.startGame(createHero(n, this.cls));
  }

  render(ctx: Ctx): void {
    this.hits = [];
    this.bg.draw(ctx);
    logo(ctx, 58, 34, this.bg.t);
    label(ctx, `Name your ${CLASSES[this.cls].name}`, LW / 2, 150, { size: 18, color: C.gold, align: 'center', bold: true });
    frame(ctx, 180, 180, 280, 44, 1);
    const caret = Math.floor(this.bg.t * 2) % 2 ? '_' : ' ';
    label(ctx, this.name + caret, 196, 209, { size: 18, color: C.white });
    label(ctx, 'Type a name, then press Enter', LW / 2, 250, { size: 12, color: C.grey, align: 'center' });
    for (const [text, x, act] of [['OK', 210, () => this.ok()], ['Cancel', 330, () => this.app.goto(new ClassScene(this.app))]] as const) {
      frame(ctx, x, 290, 100, 30, 1);
      label(ctx, text, x + 50, 310, { size: 14, color: C.gold, align: 'center' });
      this.hits.push({ x, y: 290, w: 100, h: 30, click: act });
    }
  }

  onMouseDown(x: number, y: number): void {
    hitAt(this.hits, x, y)?.click?.();
  }

  onKey(e: KeyboardEvent): void {
    if (e.key === 'Enter') this.ok();
    else if (e.key === 'Escape') this.app.goto(new ClassScene(this.app));
    else if (e.key === 'Backspace') this.name = this.name.slice(0, -1);
    else if (e.key.length === 1 && /[A-Za-z0-9 '-]/.test(e.key) && this.name.length < 15) this.name += e.key;
  }
}
