import type { Look } from './data';

type Ctx = CanvasRenderingContext2D;

export function drawShadow(ctx: Ctx, x: number, y: number, r = 12): void {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawWeapon(ctx: Ctx, look: Look, swing: number, t: number): void {
  const hx = 7 + swing * 0.5;
  const hy = -15;
  ctx.lineCap = 'round';
  switch (look.weapon) {
    case 'blade':
      ctx.strokeStyle = '#c8ccd2';
      ctx.lineWidth = 2;
      line(ctx, hx, hy, hx + 7, hy - 19);
      ctx.strokeStyle = '#6b5636';
      ctx.lineWidth = 2.5;
      line(ctx, hx - 3, hy - 2, hx + 3, hy + 1);
      break;
    case 'bow':
      ctx.strokeStyle = '#6b4a28';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx - 2, hy - 6, 15, -1.2, 1.2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220,210,190,0.7)';
      ctx.lineWidth = 0.7;
      line(ctx, hx - 2 + 15 * Math.cos(-1.2), hy - 6 + 15 * Math.sin(-1.2), hx - 2 + 15 * Math.cos(1.2), hy - 6 + 15 * Math.sin(1.2));
      break;
    case 'staff':
      ctx.strokeStyle = '#5a3f22';
      ctx.lineWidth = 2.5;
      line(ctx, hx + 1, 1, hx + 1, -44);
      if (look.glow) {
        const p = 0.6 + Math.sin(t * 4) * 0.25;
        ctx.fillStyle = look.glow;
        ctx.globalAlpha = p;
        circle(ctx, hx + 1, -46, 3.2);
        ctx.globalAlpha = p * 0.3;
        circle(ctx, hx + 1, -46, 7);
        ctx.globalAlpha = 1;
      }
      break;
    case 'hammer':
      ctx.strokeStyle = '#4a3420';
      ctx.lineWidth = 2.5;
      line(ctx, hx, hy + 2, hx + 4, hy - 14);
      ctx.fillStyle = '#55585c';
      ctx.fillRect(hx, hy - 19, 9, 5);
      break;
    default:
      break;
  }
}

/**
 * Procedural humanoid with feet at (x,y). `side` is +1 facing right, -1 facing left;
 * `away` shows the back. `phase` drives the walk cycle.
 */
export function drawHumanoid(
  ctx: Ctx, x: number, y: number, look: Look,
  side: number, away: boolean, phase: number, moving: boolean, t: number,
): void {
  const s = look.scale ?? 1;
  const swing = moving ? Math.sin(phase) * 4 : 0;
  const bob = moving ? Math.abs(Math.sin(phase)) * 1.5 : Math.sin(t * 2 + x) * 0.4;
  const stoop = look.stoop ?? 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (side < 0 ? -1 : 1), s);
  ctx.lineCap = 'round';

  // Legs and boots
  ctx.strokeStyle = look.legs;
  ctx.lineWidth = 4;
  line(ctx, -3, -12 - bob, -3 + swing, -1);
  line(ctx, 3, -12 - bob, 3 - swing, -1);
  ctx.fillStyle = '#1b130d';
  ctx.fillRect(-6 + swing, -2.5, 5, 3);
  ctx.fillRect(1 - swing, -2.5, 5, 3);

  ctx.translate(stoop, -bob);

  if (away) drawWeapon(ctx, look, swing, t);

  // Cloak behind the body when facing the viewer
  if (look.cloak && !away) {
    ctx.fillStyle = look.cloak;
    ctx.beginPath();
    ctx.moveTo(-7, -27);
    ctx.lineTo(7, -27);
    ctx.lineTo(9, -5);
    ctx.lineTo(-9, -5);
    ctx.closePath();
    ctx.fill();
  }

  // Back arm
  ctx.strokeStyle = look.tunic;
  ctx.lineWidth = 3.5;
  line(ctx, -5, -24, -7 - swing * 0.6, -14);
  ctx.fillStyle = look.skin;
  circle(ctx, -7 - swing * 0.6, -13.5, 1.8);

  // Torso
  ctx.fillStyle = look.tunic;
  ctx.beginPath();
  ctx.moveTo(-6, -27);
  ctx.lineTo(6, -27);
  ctx.lineTo(7, -11);
  ctx.lineTo(-7, -11);
  ctx.closePath();
  ctx.fill();
  if (look.apron && !away) {
    ctx.fillStyle = look.apron;
    ctx.fillRect(-4, -22, 8, 12);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-7, -14, 14, 2);

  if (look.cloak && away) {
    ctx.fillStyle = look.cloak;
    ctx.beginPath();
    ctx.moveTo(-7.5, -28);
    ctx.lineTo(7.5, -28);
    ctx.lineTo(9.5, -4);
    ctx.lineTo(-9.5, -4);
    ctx.closePath();
    ctx.fill();
  }

  // Head
  const hx = stoop * 0.5;
  const hy = -32;
  if (look.hood) {
    ctx.fillStyle = look.hood;
    circle(ctx, hx, hy, 6.4);
    ctx.beginPath();
    ctx.moveTo(hx - 6.4, hy);
    ctx.lineTo(hx - 7, hy + 7);
    ctx.lineTo(hx + 7, hy + 7);
    ctx.lineTo(hx + 6.4, hy);
    ctx.fill();
    if (!away) {
      ctx.fillStyle = look.skin;
      circle(ctx, hx + 1.6, hy + 0.5, 3.6);
    }
  } else {
    ctx.fillStyle = look.skin;
    circle(ctx, hx, hy, 5);
    if (look.hair) {
      ctx.fillStyle = look.hair;
      if (away) {
        circle(ctx, hx, hy - 0.5, 5.3);
      } else {
        ctx.beginPath();
        ctx.arc(hx - 0.5, hy - 1, 5.4, Math.PI * 0.95, Math.PI * 2.05);
        ctx.fill();
        ctx.fillRect(hx - 5.4, hy - 2, 2.5, 5);
      }
    }
  }
  if (!away) {
    ctx.fillStyle = '#1a120c';
    ctx.fillRect(hx + 1.4, hy - 0.5, 1.2, 1.2);
    ctx.fillRect(hx + 3.6, hy - 0.5, 1.2, 1.2);
    if (look.beard) {
      ctx.fillStyle = look.beard;
      ctx.beginPath();
      ctx.moveTo(hx - 3, hy + 2);
      ctx.lineTo(hx + 5, hy + 2);
      ctx.lineTo(hx + 2, hy + 9);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Front arm and weapon
  if (!away) drawWeapon(ctx, look, swing, t);
  ctx.strokeStyle = look.tunic;
  ctx.lineWidth = 3.5;
  line(ctx, 5, -24, 7 + swing * 0.5, -15);
  ctx.fillStyle = look.skin;
  circle(ctx, 7 + swing * 0.5, -14.5, 1.8);

  ctx.restore();
}
