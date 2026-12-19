import { CLASSES, ITEMS } from './data';
import { maxLife, maxMana, type Hero } from './hero';
import { LW, VIEW_H } from './scene';
import { C, divider, drawItemIcon, frame, itemLine, label, type Desc, type Hit } from './ui';

type Ctx = CanvasRenderingContext2D;

export type LeftPanel = 'char' | 'quest' | null;
export type RightPanel = 'inv' | 'spells' | null;

export interface HudActions {
  toggleLeft(p: Exclude<LeftPanel, null>): void;
  toggleRight(p: Exclude<RightPanel, null>): void;
  toggleMap(): void;
  openMenu(): void;
  useBelt(i: number): void;
}

const ORB_R = 48;

function orb(ctx: Ctx, cx: number, cy: number, frac: number, hi: string, lo: string, t: number): void {
  const r = ORB_R;
  ctx.fillStyle = '#0a0807';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
  ctx.fill();
  const rim = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  rim.addColorStop(0, '#7a6448');
  rim.addColorStop(1, '#2e2518');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#0d0605';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const top = cy + r - 2 * r * Math.max(0, Math.min(1, frac));
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 4, cx, cy, r);
  g.addColorStop(0, hi);
  g.addColorStop(1, lo);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r);
  for (let x = -r; x <= r; x += 4) ctx.lineTo(cx + x, top + Math.sin(t * 2 + x * 0.12) * 1.6);
  ctx.lineTo(cx + r, cy + r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.3, cy - r * 0.45, r * 0.38, r * 0.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function button(ctx: Ctx, hits: Hit[], x: number, y: number, w: number, text: string, on: boolean, click: () => void, desc: string): void {
  const h = 22;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, on ? '#4a3a26' : '#2e261c');
  g.addColorStop(1, on ? '#2a2016' : '#15110c');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = on ? '#a08050' : '#4a3d2b';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  label(ctx, text, x + w / 2, y + 15, { size: 11, color: on ? C.gold : '#b8a888', align: 'center', bold: true });
  hits.push({ x, y, w, h, click, desc: { title: desc } });
}

export function drawBottomPanel(
  ctx: Ctx, hero: Hero, desc: Desc | null, hits: Hit[], t: number,
  state: { left: LeftPanel; right: RightPanel; map: boolean }, act: HudActions,
): void {
  const y0 = VIEW_H;
  const g = ctx.createLinearGradient(0, y0, 0, 480);
  g.addColorStop(0, '#2a241c');
  g.addColorStop(1, '#14110d');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, LW, 480 - y0);
  // Stone blocks
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (let row = 0; row < 6; row++) {
    const yy = y0 + row * 24;
    ctx.beginPath();
    ctx.moveTo(0, yy + 0.5);
    ctx.lineTo(LW, yy + 0.5);
    ctx.stroke();
    for (let x = (row % 2) * 30; x < LW; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, yy);
      ctx.lineTo(x + 0.5, yy + 24);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#5a4a33';
  ctx.fillRect(0, y0, LW, 2);

  const ml = maxLife(hero);
  const mm = maxMana(hero);
  orb(ctx, 64, 410, hero.life / ml, '#e04030', '#4a0808', t);
  orb(ctx, LW - 64, 410, hero.mana / mm, '#5070ff', '#0a1048', t);
  hits.push({ x: 16, y: 362, w: 96, h: 96, desc: { title: `Life: ${Math.floor(hero.life)} of ${ml}`, color: C.red } });
  hits.push({ x: LW - 112, y: 362, w: 96, h: 96, desc: { title: `Mana: ${Math.floor(hero.mana)} of ${mm}`, color: C.blue } });

  button(ctx, hits, 126, 350, 64, 'CHAR', state.left === 'char', () => act.toggleLeft('char'), 'Character Information (C)');
  button(ctx, hits, 126, 376, 64, 'QUEST', state.left === 'quest', () => act.toggleLeft('quest'), 'Quest Log (Q)');
  button(ctx, hits, 126, 402, 64, 'MAP', state.map, () => act.toggleMap(), 'Automap (Tab)');
  button(ctx, hits, 126, 428, 64, 'MENU', false, () => act.openMenu(), 'Main Menu (Esc)');
  button(ctx, hits, 450, 350, 64, 'INV', state.right === 'inv', () => act.toggleRight('inv'), 'Inventory (I)');
  button(ctx, hits, 450, 376, 64, 'SPELLS', state.right === 'spells', () => act.toggleRight('spells'), 'Spellbook (B)');

  // Description box
  frame(ctx, 200, 348, 240, 74, 1);
  if (desc) {
    label(ctx, desc.title, 320, 372, { size: 14, color: desc.color ?? C.gold, align: 'center', bold: true });
    (desc.lines ?? []).slice(0, 3).forEach((l, i) => label(ctx, l, 320, 390 + i * 14, { size: 11, color: C.white, align: 'center' }));
  }

  // Belt
  for (let i = 0; i < 8; i++) {
    const x = 201 + i * 30;
    const y = 430;
    ctx.fillStyle = '#0d0b09';
    ctx.fillRect(x, y, 28, 28);
    ctx.strokeStyle = '#4a3d2b';
    ctx.strokeRect(x + 0.5, y + 0.5, 27, 27);
    const it = hero.belt[i];
    if (it) {
      const d = ITEMS[it.id];
      drawItemIcon(ctx, d, x + 6, y + 5);
      hits.push({ x, y, w: 28, h: 28, click: () => act.useBelt(i), desc: { title: d.name, lines: [d.note ?? '', `Press ${i + 1} or click to use`] } });
    }
    label(ctx, String(i + 1), x + 3, y + 10, { size: 9, color: C.grey });
  }
}

export function drawCharPanel(ctx: Ctx, hero: Hero): void {
  frame(ctx, 0, 0, 320, VIEW_H);
  const c = CLASSES[hero.cls];
  label(ctx, hero.name, 160, 30, { size: 17, color: C.gold, align: 'center', bold: true });
  label(ctx, `Level ${hero.level} ${c.name}`, 160, 48, { size: 12, color: C.white, align: 'center' });
  divider(ctx, 20, 58, 280);
  const row = (k: string, v: string, y: number, col = C.white) => {
    label(ctx, k, 30, y, { size: 13, color: C.grey });
    label(ctx, v, 290, y, { size: 13, color: col, align: 'right' });
  };
  row('Experience', String(hero.xp), 80);
  row('Next level', String(2000 * hero.level), 98);
  divider(ctx, 20, 110, 280);
  row('Strength', String(hero.str), 132);
  row('Magic', String(hero.mag), 150);
  row('Dexterity', String(hero.dex), 168);
  row('Vitality', String(hero.vit), 186);
  divider(ctx, 20, 198, 280);
  row('Life', `${Math.floor(hero.life)} / ${maxLife(hero)}`, 220, C.red);
  row('Mana', `${Math.floor(hero.mana)} / ${maxMana(hero)}`, 238, C.blue);
  const weapon = hero.inventory.map((i) => ITEMS[i.id]).find((d) => d.dmg);
  const bonus = Math.floor((hero.str * hero.level) / 100);
  const dmg = weapon?.dmg ? `${weapon.dmg[0] + bonus}-${weapon.dmg[1] + bonus}` : `1-${2 + bonus}`;
  row('Armor class', String(Math.floor(hero.dex / 5)), 256);
  row('Chance to hit', `${50 + Math.floor(hero.dex / 2)}%`, 274);
  row('Damage', dmg, 292);
  row('Gold', String(hero.gold), 316, C.gold);
}

export function drawQuestPanel(ctx: Ctx): void {
  frame(ctx, 0, 0, 320, VIEW_H);
  label(ctx, 'Quest Log', 160, 30, { size: 17, color: C.gold, align: 'center', bold: true });
  divider(ctx, 20, 40, 280);
  label(ctx, 'The Sealed Stair', 30, 66, { size: 14, color: C.white, bold: true });
  const lines = [
    'The stone that sealed the crypt beneath',
    'the chapel has cracked. Elder Corvel',
    'believes something below is waking.',
    '',
    'Speak with the villagers to learn more.',
  ];
  lines.forEach((l, i) => label(ctx, l, 30, 88 + i * 16, { size: 12, color: C.grey }));
}

export function drawInvPanel(ctx: Ctx, hero: Hero): void {
  frame(ctx, LW - 320, 0, 320, VIEW_H);
  const x0 = LW - 320;
  label(ctx, 'Inventory', x0 + 160, 30, { size: 17, color: C.gold, align: 'center', bold: true });
  divider(ctx, x0 + 20, 40, 280);
  const max = 8;
  hero.inventory.slice(0, max).forEach((it, i) => {
    const y = 52 + i * 32;
    const d = ITEMS[it.id];
    drawItemIcon(ctx, d, x0 + 22, y + 4);
    label(ctx, d.name, x0 + 46, y + 14, { size: 13, color: C.white });
    label(ctx, itemLine(it), x0 + 46, y + 27, { size: 10, color: C.grey });
  });
  if (hero.inventory.length > max) label(ctx, `...and ${hero.inventory.length - max} more`, x0 + 160, 312, { size: 11, color: C.grey, align: 'center' });
  if (!hero.inventory.length) label(ctx, 'Your pack is empty.', x0 + 160, 80, { size: 12, color: C.grey, align: 'center' });
  divider(ctx, x0 + 20, VIEW_H - 30, 280);
  label(ctx, `${hero.gold} gold`, x0 + 160, VIEW_H - 12, { size: 13, color: C.gold, align: 'center' });
}

export function drawSpellPanel(ctx: Ctx, hero: Hero): void {
  frame(ctx, LW - 320, 0, 320, VIEW_H);
  const x0 = LW - 320;
  const c = CLASSES[hero.cls];
  label(ctx, 'Spellbook', x0 + 160, 30, { size: 17, color: C.gold, align: 'center', bold: true });
  divider(ctx, x0 + 20, 40, 280);
  label(ctx, `Skill: ${c.skill}`, x0 + 30, 66, { size: 14, color: C.white, bold: true });
  label(ctx, c.skillNote, x0 + 30, 84, { size: 12, color: C.grey });
  label(ctx, 'Spells', x0 + 30, 120, { size: 14, color: C.white, bold: true });
  const tomes = hero.inventory.filter((i) => ITEMS[i.id].kind === 'book');
  if (tomes.length) {
    tomes.forEach((tm, i) => label(ctx, `${ITEMS[tm.id].name} (unread)`, x0 + 30, 140 + i * 16, { size: 12, color: C.blue }));
  } else {
    label(ctx, 'You know no spells yet.', x0 + 30, 140, { size: 12, color: C.grey });
    label(ctx, 'Odessa Fenwick sells tomes across the river.', x0 + 30, 156, { size: 12, color: C.grey });
  }
}
