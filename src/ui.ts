import { ITEMS, type Item, type ItemDef } from './data';

type Ctx = CanvasRenderingContext2D;

export const SERIF = 'Georgia, "Times New Roman", serif';
export const C = {
  gold: '#d8b86a',
  white: '#e6dfcf',
  grey: '#8c8372',
  red: '#d0493c',
  blue: '#8ea4ff',
  dim: '#5e574a',
};

export interface Desc {
  title: string;
  lines?: string[];
  color?: string;
}

export interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  click?: () => void;
  hover?: () => void;
  desc?: Desc;
}

export interface MenuRow {
  text: string;
  sub?: string;
  right?: string;
  color?: string;
  icon?: ItemDef;
  disabled?: boolean;
  act?: () => void;
}

export interface Menu {
  title: string;
  text: string[];
  rows: MenuRow[];
  sel: number;
  scroll: number;
  footer?: string;
  back?: () => void;
}

const selectable = (r: MenuRow) => !r.disabled && !!r.act;

export function makeMenu(title: string, text: string[], rows: MenuRow[], opts: Partial<Menu> = {}): Menu {
  const first = rows.findIndex(selectable);
  return { title, text, rows, sel: Math.max(0, first), scroll: 0, ...opts };
}

export function label(ctx: Ctx, s: string, x: number, y: number,
  o: { size?: number; color?: string; align?: CanvasTextAlign; bold?: boolean } = {}): void {
  ctx.font = `${o.bold ? 'bold ' : ''}${o.size ?? 13}px ${SERIF}`;
  ctx.textAlign = o.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillText(s, x + 1, y + 1);
  ctx.fillStyle = o.color ?? C.white;
  ctx.fillText(s, x, y);
}

export function wrap(ctx: Ctx, text: string, maxW: number, size = 13): string[] {
  ctx.font = `${size}px ${SERIF}`;
  const out: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > maxW && cur) {
      out.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** Dark stone box with a bevelled double border. */
export function frame(ctx: Ctx, x: number, y: number, w: number, h: number, alpha = 0.94): void {
  ctx.fillStyle = `rgba(10,8,7,${alpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#5a4a33';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = '#2a2219';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
  for (const [cx, cy] of [[x + 5, y + 5], [x + w - 5, y + 5], [x + 5, y + h - 5], [x + w - 5, y + h - 5]]) {
    ctx.fillStyle = '#8a6a3a';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function divider(ctx: Ctx, x: number, y: number, w: number): void {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(120,95,55,0)');
  g.addColorStop(0.5, 'rgba(160,125,70,0.8)');
  g.addColorStop(1, 'rgba(120,95,55,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, 1);
}

/** Small red diamond used as the selection marker. */
export function marker(ctx: Ctx, x: number, y: number, t = 0): void {
  const s = 4 + Math.sin(t * 6) * 0.6;
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb070';
  ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
}

export function drawItemIcon(ctx: Ctx, def: ItemDef, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  const st = (c: string, w: number, pts: number[]) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
  };
  switch (def.kind) {
    case 'weapon': st('#c8ccd2', 2, [3, 13, 13, 3]); st('#7a5a30', 2.5, [2, 10, 6, 14]); break;
    case 'bow': ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(4, 8, 8, -1.2, 1.2); ctx.stroke(); st('#ddd', 0.6, [7, 1, 7, 15]); break;
    case 'staff': st('#6b4a28', 2.2, [3, 15, 12, 2]); ctx.fillStyle = '#7fa8ff'; ctx.beginPath(); ctx.arc(12.5, 2, 2, 0, 7); ctx.fill(); break;
    case 'armor': ctx.fillStyle = '#6a6458'; ctx.fillRect(3, 3, 10, 11); ctx.fillStyle = '#4a453c'; ctx.fillRect(1, 3, 3, 6); ctx.fillRect(12, 3, 3, 6); break;
    case 'shield': ctx.fillStyle = '#6a5038'; ctx.beginPath(); ctx.arc(8, 8, 6.5, 0, 7); ctx.fill(); ctx.fillStyle = '#9a9a9a'; ctx.beginPath(); ctx.arc(8, 8, 2, 0, 7); ctx.fill(); break;
    case 'helm': ctx.fillStyle = '#7a7a7a'; ctx.beginPath(); ctx.arc(8, 9, 6, Math.PI, 0); ctx.fill(); ctx.fillRect(2, 9, 12, 3); break;
    case 'potion': {
      const col = def.id.includes('mana') ? '#3050d0' : def.id === 'restoration' ? '#b08ad0' : '#c0302a';
      ctx.fillStyle = '#9a9488'; ctx.fillRect(6, 1, 4, 4);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(8, 10, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(5, 7, 2, 3);
      break;
    }
    case 'scroll': ctx.fillStyle = '#cdbb8e'; ctx.fillRect(3, 4, 10, 9); ctx.fillStyle = '#a08a5a'; ctx.fillRect(2, 3, 12, 2); ctx.fillRect(2, 12, 12, 2); break;
    case 'book': ctx.fillStyle = '#5a1f1f'; ctx.fillRect(3, 2, 10, 12); ctx.fillStyle = '#c9a84a'; ctx.fillRect(5, 5, 6, 1.5); break;
    case 'ring': ctx.strokeStyle = '#d8b86a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(8, 9, 4.5, 0, 7); ctx.stroke(); break;
    case 'amulet': st('#a89a7a', 1, [3, 2, 8, 9, 13, 2]); ctx.fillStyle = '#e0d8c0'; ctx.beginPath(); ctx.arc(8, 11, 3, 0, 7); ctx.fill(); break;
  }
  ctx.restore();
}

export function itemLine(item: Item): string {
  const d = ITEMS[item.id];
  const parts: string[] = [];
  if (d.dmg) parts.push(`Damage: ${d.dmg[0]}-${d.dmg[1]}`);
  if (d.ac) parts.push(`Armor: ${d.ac}`);
  if (item.maxDur) parts.push(`Dur: ${item.dur}/${item.maxDur}`);
  if (d.note) parts.push(d.note);
  const r = d.req;
  if (r && (r.str || r.mag || r.dex)) {
    const req = [r.str && `${r.str} Str`, r.mag && `${r.mag} Mag`, r.dex && `${r.dex} Dex`].filter(Boolean).join(' ');
    parts.push(`Req: ${req}`);
  }
  return parts.join('   ');
}

export const MENU_BOX = { x: 110, y: 14, w: 420, h: 308 };

export function drawMenu(ctx: Ctx, m: Menu, hits: Hit[], t: number): void {
  const { x: X, y: Y, w: Wd, h: Ht } = MENU_BOX;
  frame(ctx, X, Y, Wd, Ht);
  label(ctx, m.title, X + Wd / 2, Y + 30, { size: 17, color: C.gold, align: 'center', bold: true });
  divider(ctx, X + 20, Y + 40, Wd - 40);
  let y = Y + 60;
  for (const para of m.text) {
    for (const ln of wrap(ctx, para, Wd - 48)) {
      label(ctx, ln, X + 24, y, { color: C.white });
      y += 17;
    }
    y += 5;
  }
  if (m.text.length) {
    divider(ctx, X + 20, y - 6, Wd - 40);
    y += 8;
  }

  const hasSub = m.rows.some((r) => r.sub !== undefined);
  const rh = hasSub ? 34 : 24;
  const bottom = Y + Ht - (m.footer ? 34 : 14);
  const vis = Math.max(1, Math.floor((bottom - y) / rh));
  if (m.sel < m.scroll) m.scroll = m.sel;
  if (m.sel >= m.scroll + vis) m.scroll = m.sel - vis + 1;
  m.scroll = Math.max(0, Math.min(m.scroll, m.rows.length - vis));

  for (let k = 0; k < vis; k++) {
    const i = m.scroll + k;
    const row = m.rows[i];
    if (!row) break;
    const ry = y + k * rh;
    const sel = i === m.sel && selectable(row);
    const color = row.disabled ? C.dim : row.color ?? (hasSub ? C.white : C.gold);
    if (sel) {
      ctx.fillStyle = 'rgba(255,190,110,0.07)';
      ctx.fillRect(X + 10, ry, Wd - 20, rh - 2);
    }
    if (hasSub) {
      if (row.icon) drawItemIcon(ctx, row.icon, X + 26, ry + 6);
      label(ctx, row.text, X + 48, ry + 15, { color });
      if (row.sub) label(ctx, row.sub, X + 48, ry + 29, { size: 11, color: C.grey });
      if (row.right) label(ctx, row.right, X + Wd - 26, ry + 15, { color: C.gold, align: 'right' });
      if (sel) marker(ctx, X + 17, ry + 11, t);
    } else {
      label(ctx, row.text, X + Wd / 2, ry + 16, { size: 14, color, align: 'center' });
      if (sel) {
        ctx.font = `14px ${SERIF}`;
        const tw = ctx.measureText(row.text).width;
        marker(ctx, X + Wd / 2 - tw / 2 - 14, ry + 11, t);
        marker(ctx, X + Wd / 2 + tw / 2 + 14, ry + 11, t);
      }
    }
    hits.push({
      x: X + 8, y: ry, w: Wd - 16, h: rh,
      hover: () => { if (selectable(row)) m.sel = i; },
      click: () => { if (selectable(row)) row.act!(); },
    });
  }
  if (m.scroll > 0) label(ctx, '▲', X + Wd - 16, y + 10, { size: 10, color: C.grey, align: 'center' });
  if (m.scroll + vis < m.rows.length) label(ctx, '▼', X + Wd - 16, bottom - 4, { size: 10, color: C.grey, align: 'center' });
  if (m.footer) {
    divider(ctx, X + 20, Y + Ht - 30, Wd - 40);
    label(ctx, m.footer, X + Wd / 2, Y + Ht - 13, { color: C.gold, align: 'center' });
  }
}

export function menuMove(m: Menu, d: number): void {
  const n = m.rows.length;
  if (!n) return;
  let i = m.sel;
  for (let k = 0; k < n; k++) {
    i = (i + d + n) % n;
    if (selectable(m.rows[i])) break;
  }
  m.sel = i;
}

/** Keyboard handling shared by every menu. Returns true if the key was used. */
export function menuKey(m: Menu, key: string): boolean {
  switch (key) {
    case 'ArrowUp': case 'w': menuMove(m, -1); return true;
    case 'ArrowDown': case 's': menuMove(m, 1); return true;
    case 'PageUp': for (let k = 0; k < 5; k++) menuMove(m, -1); return true;
    case 'PageDown': for (let k = 0; k < 5; k++) menuMove(m, 1); return true;
    case 'Enter': case ' ': {
      const r = m.rows[m.sel];
      if (r && selectable(r)) r.act!();
      return true;
    }
    case 'Escape': m.back?.(); return true;
  }
  return false;
}
