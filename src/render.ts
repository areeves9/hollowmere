import { TH, TW, toScreen, toWorld } from './iso';
import { mulberry32, T, type Building, type Prop, type TownMap } from './map';

type Ctx = CanvasRenderingContext2D;
type V = [number, number];

const CACHE_SCALE = 3;
const VARIANTS = 4;

const STYLE = {
  stone: { wallL: '#5b5650', wallR: '#3d3935', line: '#2b2825', roofA: '#26221e', roofB: '#383129', trim: '#1e1b18' },
  timber: { wallL: '#8a7a60', wallR: '#5c503f', line: '#33251a', roofA: '#3a2517', roofB: '#55361f', trim: '#2b1d12' },
  plaster: { wallL: '#a39a86', wallR: '#6c665a', line: '#4a4438', roofA: '#35302d', roofB: '#4b4340', trim: '#2a2522' },
  chapel: { wallL: '#67655f', wallR: '#46443f', line: '#302e2b', roofA: '#1f2227', roofB: '#2c3038', trim: '#18191d' },
  hut: { wallL: '#6a5a44', wallR: '#463b2d', line: '#2e2618', roofA: '#4a4528', roofB: '#625a33', trim: '#2a2418' },
} as const;

function fillPoly(ctx: Ctx, pts: V[], color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

function strokeLine(ctx: Ctx, a: V, b: V, color: string, w = 1): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

function makeTile(type: number, rand: () => number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = (TW + 2) * CACHE_SCALE;
  c.height = (TH + 2) * CACHE_SCALE;
  const g = c.getContext('2d')!;
  g.scale(CACHE_SCALE, CACHE_SCALE);
  // Tile top corner sits at (33,1); the diamond is enlarged half a pixel to hide seams.
  g.beginPath();
  g.moveTo(33, 0.4);
  g.lineTo(66, 17);
  g.lineTo(33, 33.6);
  g.lineTo(0, 17);
  g.closePath();
  const base: Record<number, string> = {
    [T.GRASS]: '#2b361f', [T.DIRT]: '#463a29', [T.COBBLE]: '#3a3937',
    [T.WATER]: '#0a1217', [T.BRIDGE]: '#4e3820', [T.MUD]: '#332b1e',
  };
  g.fillStyle = base[type];
  g.fill();
  g.save();
  g.clip();
  const local = (u: number, v: number): V => [33 + (u - v) * 32, 1 + (u + v) * 16];
  const specks = (n: number, colors: string[], w: number, h: number) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[Math.floor(rand() * colors.length)];
      g.fillRect(rand() * 66, rand() * 34, w, h);
    }
  };
  if (type === T.GRASS) {
    specks(70, ['#232d19', '#344228', '#3b4829', '#28331c'], 1, 2);
    specks(6, ['#4a4a2c'], 1, 1);
  } else if (type === T.DIRT) {
    specks(60, ['#3b3022', '#55462f', '#4e402c'], 1.5, 1);
    specks(8, ['#6a6052'], 1.5, 1.5);
  } else if (type === T.MUD) {
    specks(40, ['#2a2318', '#3c3324'], 2, 1);
  } else if (type === T.COBBLE) {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const [x, y] = local((i + 0.5) / 4, (j + 0.5) / 4);
        g.fillStyle = ['#55534d', '#4b4944', '#5d5a53', '#47453f'][Math.floor(rand() * 4)];
        g.beginPath();
        g.ellipse(x + (rand() - 0.5), y, 6.3, 3.3, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#262523';
        g.lineWidth = 0.8;
        g.stroke();
      }
    }
  } else if (type === T.BRIDGE) {
    for (let k = 1; k < 6; k++) {
      const [ax, ay] = local(k / 6, 0);
      const [bx, by] = local(k / 6, 1);
      g.strokeStyle = '#2c1f12';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
    }
    specks(20, ['#5e4428', '#3f2d19'], 2, 0.6);
  } else if (type === T.WATER) {
    specks(14, ['#0e1a21', '#08100f'], 3, 0.7);
  }
  g.restore();
  return c;
}

export class WorldRenderer {
  private tiles: HTMLCanvasElement[][] = [];
  private dark: HTMLCanvasElement = document.createElement('canvas');
  private darkScale = 0;

  constructor(private map: TownMap) {
    const rand = mulberry32(99);
    for (let t = 0; t <= 5; t++) {
      this.tiles[t] = [];
      for (let v = 0; v < VARIANTS; v++) this.tiles[t].push(makeTile(t, rand));
    }
  }

  drawFloor(ctx: Ctx, ox: number, oy: number, vw: number, vh: number, t: number): void {
    const m = this.map;
    const corners = [toWorld(-ox, -oy), toWorld(vw - ox, -oy), toWorld(-ox, vh - oy), toWorld(vw - ox, vh - oy)];
    const minI = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.x))) - 1);
    const maxI = Math.min(m.w - 1, Math.ceil(Math.max(...corners.map((c) => c.x))) + 1);
    const minJ = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.y))) - 1);
    const maxJ = Math.min(m.h - 1, Math.ceil(Math.max(...corners.map((c) => c.y))) + 1);
    for (let j = minJ; j <= maxJ; j++) {
      for (let i = minI; i <= maxI; i++) {
        const s = toScreen(i, j);
        const sx = s.x + ox;
        const sy = s.y + oy;
        if (sx < -40 || sx > vw + 40 || sy < -40 || sy > vh + 4) continue;
        const type = m.tiles[j * m.w + i];
        const v = ((i * 7349) ^ (j * 1931)) % VARIANTS;
        ctx.drawImage(this.tiles[type][v], sx - 33, sy - 1, TW + 2, TH + 2);
        if (type === T.WATER) {
          // The lake is unnaturally still: only a faint, slow glint.
          const a = 0.05 + 0.05 * Math.sin(t * 0.6 + i * 1.7 + j * 0.9);
          ctx.strokeStyle = `rgba(150,170,190,${a})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx - 8, sy + 15);
          ctx.lineTo(sx + 6, sy + 15);
          ctx.stroke();
        }
      }
    }
    for (const p of m.props) if (p.kind === 'stairs') this.drawStairs(ctx, p, ox, oy, t);
  }

  private drawStairs(ctx: Ctx, p: Prop, ox: number, oy: number, t: number): void {
    const P = (x: number, y: number): V => { const s = toScreen(x, y); return [s.x + ox, s.y + oy]; };
    const x = p.x;
    const y = p.y;
    fillPoly(ctx, [P(x - 0.15, y - 0.15), P(x + 1.15, y - 0.15), P(x + 1.15, y + 1.15), P(x - 0.15, y + 1.15)], '#5a5852');
    fillPoly(ctx, [P(x + 0.1, y + 0.1), P(x + 0.9, y + 0.1), P(x + 0.9, y + 0.9), P(x + 0.1, y + 0.9)], '#070606');
    for (let k = 1; k <= 3; k++) {
      const f = 0.1 + k * 0.18;
      strokeLine(ctx, P(x + 0.1, y + f), P(x + 0.9, y + f), `rgba(90,80,70,${0.7 - k * 0.15})`, 1.5);
    }
    const g = 0.25 + Math.sin(t * 1.5) * 0.1;
    fillPoly(ctx, [P(x + 0.3, y + 0.75), P(x + 0.7, y + 0.75), P(x + 0.7, y + 0.9), P(x + 0.3, y + 0.9)], `rgba(160,30,20,${g})`);
    // Cracked seal slab leaning beside the stair
    fillPoly(ctx, [P(x + 1.1, y + 0.2), P(x + 1.3, y + 0.2), P(x + 1.3, y + 0.8), P(x + 1.1, y + 0.8)], '#77746c');
    strokeLine(ctx, P(x + 1.15, y + 0.3), P(x + 1.25, y + 0.7), '#2a2826', 1);
  }

  drawBuilding(ctx: Ctx, b: Building, ox: number, oy: number, t: number): void {
    const st = STYLE[b.style];
    const P = (x: number, y: number, z: number): V => { const s = toScreen(x, y); return [s.x + ox, s.y + oy - z]; };
    const x0 = b.x;
    const y0 = b.y;
    const x1 = b.x + b.w;
    const y1 = b.y + b.d;
    const h = b.h;

    const left: V[] = [P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, h), P(x0, y1, h)];
    const right: V[] = [P(x1, y1, 0), P(x1, y0, 0), P(x1, y0, h), P(x1, y1, h)];
    fillPoly(ctx, left, st.wallL);
    fillPoly(ctx, right, st.wallR);

    // Wall texture
    ctx.save();
    if (b.style === 'stone' || b.style === 'chapel') {
      for (let z = 7; z < h; z += 7) {
        strokeLine(ctx, P(x0, y1, z), P(x1, y1, z), st.line, 0.8);
        strokeLine(ctx, P(x1, y1, z), P(x1, y0, z), st.line, 0.8);
      }
    } else {
      for (let x = x0; x <= x1; x++) strokeLine(ctx, P(x, y1, 0), P(x, y1, h), st.trim, x === x0 || x === x1 ? 3 : 2);
      for (let y = y0; y <= y1; y++) strokeLine(ctx, P(x1, y, 0), P(x1, y, h), st.trim, 2);
      for (const z of [h * 0.5, h - 1]) {
        strokeLine(ctx, P(x0, y1, z), P(x1, y1, z), st.trim, 2);
        strokeLine(ctx, P(x1, y1, z), P(x1, y0, z), st.trim, 2);
      }
    }
    // Base shadow line
    strokeLine(ctx, P(x0, y1, 1), P(x1, y1, 1), 'rgba(0,0,0,0.5)', 2);
    strokeLine(ctx, P(x1, y1, 1), P(x1, y0, 1), 'rgba(0,0,0,0.5)', 2);
    ctx.restore();

    const flick = 0.8 + Math.sin(t * 9 + b.x) * 0.1 + Math.sin(t * 23 + b.y) * 0.05;
    const glass = b.lit ? `rgba(255,185,95,${flick})` : '#131110';
    const zl = h * 0.42;
    const zh = Math.min(h * 0.42 + 13, h - 6);
    for (const c of b.windows) {
      const q: V[] = [P(x0 + c - 0.25, y1, zl), P(x0 + c + 0.25, y1, zl), P(x0 + c + 0.25, y1, zh), P(x0 + c - 0.25, y1, zh)];
      fillPoly(ctx, q, glass);
      strokeLine(ctx, P(x0 + c, y1, zl), P(x0 + c, y1, zh), st.trim, 1.2);
      strokeLine(ctx, P(x0 + c - 0.25, y1, (zl + zh) / 2), P(x0 + c + 0.25, y1, (zl + zh) / 2), st.trim, 1.2);
    }
    if (b.lit) {
      const ym = y0 + b.d / 2;
      fillPoly(ctx, [P(x1, ym - 0.25, zl), P(x1, ym + 0.25, zl), P(x1, ym + 0.25, zh), P(x1, ym - 0.25, zh)], glass);
    }
    // Door
    const dx = x0 + b.doorOff;
    const dh = b.style === 'chapel' ? 30 : 22;
    fillPoly(ctx, [P(dx + 0.12, y1, 0), P(dx + 0.88, y1, 0), P(dx + 0.88, y1, dh + 2), P(dx + 0.12, y1, dh + 2)], st.trim);
    fillPoly(ctx, [P(dx + 0.2, y1, 0), P(dx + 0.8, y1, 0), P(dx + 0.8, y1, dh), P(dx + 0.2, y1, dh)], b.style === 'chapel' ? '#0b0a0a' : '#3a2412');
    if (b.style !== 'chapel') strokeLine(ctx, P(dx + 0.5, y1, 0), P(dx + 0.5, y1, dh), '#22150a', 1);

    this.drawRoof(ctx, b, P);
    if (b.chimney) {
      const c = chimneyBase(b);
      const cw = 0.55;
      const base = c.z - 8;
      const top = c.z + 14;
      fillPoly(ctx, [P(c.x, c.y + cw, base), P(c.x + cw, c.y + cw, base), P(c.x + cw, c.y + cw, top), P(c.x, c.y + cw, top)], '#4a4642');
      fillPoly(ctx, [P(c.x + cw, c.y + cw, base), P(c.x + cw, c.y, base), P(c.x + cw, c.y, top), P(c.x + cw, c.y + cw, top)], '#33302d');
      fillPoly(ctx, [P(c.x, c.y, top), P(c.x + cw, c.y, top), P(c.x + cw, c.y + cw, top), P(c.x, c.y + cw, top)], '#141210');
    }
    if (b.style === 'chapel') this.drawSteeple(ctx, b, P);
  }

  private drawRoof(ctx: Ctx, b: Building, P: (x: number, y: number, z: number) => V): void {
    const st = STYLE[b.style];
    const o = 0.3;
    const x0 = b.x;
    const y0 = b.y;
    const x1 = b.x + b.w;
    const y1 = b.y + b.d;
    const h = b.h;
    const e = h - 3;
    const shingles = (a0: V, a1: V, b0: V, b1: V, color: string) => {
      for (let k = 1; k < 5; k++) {
        const f = k / 5;
        const p: V = [a0[0] + (b0[0] - a0[0]) * f, a0[1] + (b0[1] - a0[1]) * f];
        const q: V = [a1[0] + (b1[0] - a1[0]) * f, a1[1] + (b1[1] - a1[1]) * f];
        strokeLine(ctx, p, q, color, b.style === 'hut' ? 1.5 : 0.8);
      }
    };
    if (b.w >= b.d) {
      const ym = (y0 + y1) / 2;
      const r = b.d * 9;
      const back: V[] = [P(x0 - o, y0 - o, e), P(x1 + o, y0 - o, e), P(x1 + o, ym, h + r), P(x0 - o, ym, h + r)];
      fillPoly(ctx, back, st.roofA);
      fillPoly(ctx, [P(x1, y0, h), P(x1, y1, h), P(x1, ym, h + r)], st.wallR);
      const front: V[] = [P(x0 - o, ym, h + r), P(x1 + o, ym, h + r), P(x1 + o, y1 + o, e), P(x0 - o, y1 + o, e)];
      fillPoly(ctx, front, st.roofB);
      shingles(front[0], front[1], front[3], front[2], 'rgba(0,0,0,0.3)');
      strokeLine(ctx, front[0], front[1], 'rgba(255,255,255,0.08)', 1.5);
    } else {
      const xm = (x0 + x1) / 2;
      const r = b.w * 9;
      fillPoly(ctx, [P(x0 - o, y0 - o, e), P(xm, y0 - o, h + r), P(xm, y1 + o, h + r), P(x0 - o, y1 + o, e)], st.roofA);
      fillPoly(ctx, [P(x0, y1, h), P(x1, y1, h), P(xm, y1, h + r)], st.wallL);
      const side: V[] = [P(xm, y0 - o, h + r), P(x1 + o, y0 - o, e), P(x1 + o, y1 + o, e), P(xm, y1 + o, h + r)];
      fillPoly(ctx, side, st.roofB);
      shingles(side[0], side[3], side[1], side[2], 'rgba(0,0,0,0.3)');
      strokeLine(ctx, side[0], side[3], 'rgba(255,255,255,0.08)', 1.5);
    }
  }

  private drawSteeple(ctx: Ctx, b: Building, P: (x: number, y: number, z: number) => V): void {
    const st = STYLE.chapel;
    const sx = b.x + b.w / 2 - 0.6;
    const sy = b.y + b.d - 2;
    const s = 1.2;
    const z0 = b.h + b.w * 9 - 10;
    const z1 = z0 + 30;
    fillPoly(ctx, [P(sx, sy + s, z0), P(sx + s, sy + s, z0), P(sx + s, sy + s, z1), P(sx, sy + s, z1)], st.wallL);
    fillPoly(ctx, [P(sx + s, sy + s, z0), P(sx + s, sy, z0), P(sx + s, sy, z1), P(sx + s, sy + s, z1)], st.wallR);
    // Bell opening, empty
    fillPoly(ctx, [P(sx + 0.35, sy + s, z1 - 16), P(sx + 0.85, sy + s, z1 - 16), P(sx + 0.85, sy + s, z1 - 5), P(sx + 0.35, sy + s, z1 - 5)], '#060505');
    const apex = P(sx + s / 2, sy + s / 2, z1 + 26);
    fillPoly(ctx, [P(sx, sy + s, z1), P(sx + s, sy + s, z1), apex], st.roofB);
    fillPoly(ctx, [P(sx + s, sy + s, z1), P(sx + s, sy, z1), apex], st.roofA);
    strokeLine(ctx, apex, [apex[0], apex[1] - 12], '#2a2724', 2);
    strokeLine(ctx, [apex[0] - 4, apex[1] - 8], [apex[0] + 4, apex[1] - 8], '#2a2724', 2);
  }

  drawProp(ctx: Ctx, p: Prop, ox: number, oy: number, t: number): void {
    const s = toScreen(p.x + 0.5, p.y + 0.5);
    const x = s.x + ox;
    const y = s.y + oy;
    const v = p.v;
    switch (p.kind) {
      case 'tree': {
        const hgt = 34 + (v % 18);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2e2117';
        ctx.fillRect(x - 2.5, y - hgt * 0.55, 5, hgt * 0.55);
        const greens = ['#18220f', '#1f2b14', '#26341a', '#2c3b1e'];
        const blobs: [number, number, number][] = [[-8, -0.62, 11], [8, -0.66, 10], [0, -0.82, 13], [-3, -1.0, 9], [5, -0.95, 8]];
        blobs.forEach(([bx, by, br], k) => {
          ctx.fillStyle = greens[(k + v) % greens.length];
          ctx.beginPath();
          ctx.arc(x + bx, y + by * hgt, br + (v % 4), 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case 'pine': {
        const hgt = 46 + (v % 24);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2a1e14';
        ctx.fillRect(x - 2, y - 10, 4, 10);
        for (let k = 0; k < 3; k++) {
          const top = y - hgt + k * hgt * 0.22;
          const wdt = 9 + k * 4;
          ctx.fillStyle = ['#132017', '#17271b', '#1b2d1f'][k];
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x + wdt, top + hgt * 0.42);
          ctx.lineTo(x - wdt, top + hgt * 0.42);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'deadtree': {
        const hgt = 40 + (v % 20);
        ctx.strokeStyle = '#3a3026';
        ctx.lineCap = 'round';
        ctx.lineWidth = 4;
        strokeLine(ctx, [x, y], [x + 2, y - hgt], '#3a3026', 4);
        const branches: [number, number, number, number][] = [[0.5, -12, 0.35, 2.5], [0.65, 10, 0.3, 2], [0.8, -8, 0.2, 1.5], [0.9, 7, 0.15, 1.2]];
        for (const [f, dx, dy, w] of branches) {
          const bx = x + 2 * f;
          const by = y - hgt * f;
          strokeLine(ctx, [bx, by], [bx + dx, by - hgt * dy], '#3a3026', w);
        }
        break;
      }
      case 'well': {
        ctx.fillStyle = '#4e4a44';
        ctx.beginPath();
        ctx.ellipse(x, y - 4, 16, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 16, y - 4, 32, 6);
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 16, 8, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#050708';
        ctx.beginPath();
        ctx.ellipse(x, y - 4, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        strokeLine(ctx, [x - 13, y - 2], [x - 13, y - 34], '#3b2a1a', 3);
        strokeLine(ctx, [x + 13, y - 2], [x + 13, y - 34], '#3b2a1a', 3);
        fillPoly(ctx, [[x - 18, y - 32], [x, y - 44], [x + 18, y - 32], [x, y - 26]], '#3a2517');
        strokeLine(ctx, [x, y - 30], [x, y - 12], 'rgba(180,170,150,0.6)', 0.8);
        break;
      }
      case 'grave': {
        ctx.fillStyle = '#2a2219';
        ctx.beginPath();
        ctx.ellipse(x + 3, y + 2, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = v % 2 ? '#6b6962' : '#5a5852';
        if (v % 3 === 0) {
          ctx.fillRect(x - 1.5, y - 20, 3, 20);
          ctx.fillRect(x - 6, y - 15, 12, 3);
        } else {
          ctx.beginPath();
          ctx.moveTo(x - 6, y);
          ctx.lineTo(x - 6, y - 12);
          ctx.arc(x, y - 12, 6, Math.PI, 0);
          ctx.lineTo(x + 6, y);
          ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(x + 2, y - 14, 4, 14);
        }
        break;
      }
      case 'fence': {
        const neighbor = (dx: number, dy: number) =>
          this.map.props.some((q) => q.kind === 'fence' && q.x === p.x + dx && q.y === p.y + dy);
        for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
          if (!neighbor(dx, dy)) continue;
          const n = toScreen(p.x + 0.5 + dx, p.y + 0.5 + dy);
          for (const z of [7, 14]) strokeLine(ctx, [x, y - z], [n.x + ox, n.y + oy - z], '#4a3a28', 1.6);
        }
        strokeLine(ctx, [x, y], [x, y - 18], '#3a2c1c', 3);
        break;
      }
      case 'barrel': {
        ctx.fillStyle = '#4e3520';
        ctx.fillRect(x - 7, y - 18, 14, 18);
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 3, 0, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = '#5f4229';
        ctx.beginPath();
        ctx.ellipse(x, y - 18, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2a2522';
        ctx.fillRect(x - 7, y - 14, 14, 1.5);
        ctx.fillRect(x - 7, y - 5, 14, 1.5);
        break;
      }
      case 'crate': {
        const P = (dx: number, dy: number, z: number): V => { const q = toScreen(p.x + dx, p.y + dy); return [q.x + ox, q.y + oy - z]; };
        const a = 0.2;
        const b = 0.8;
        const hgt = 14;
        fillPoly(ctx, [P(a, b, 0), P(b, b, 0), P(b, b, hgt), P(a, b, hgt)], '#6a5032');
        fillPoly(ctx, [P(b, b, 0), P(b, a, 0), P(b, a, hgt), P(b, b, hgt)], '#4a3822');
        fillPoly(ctx, [P(a, a, hgt), P(b, a, hgt), P(b, b, hgt), P(a, b, hgt)], '#7a5e3c');
        strokeLine(ctx, P(a, b, 0), P(b, b, hgt), '#3a2a18', 1);
        break;
      }
      case 'anvil': {
        ctx.fillStyle = '#2a2a2c';
        ctx.fillRect(x - 4, y - 8, 8, 8);
        fillPoly(ctx, [[x - 12, y - 14], [x + 10, y - 14], [x + 6, y - 8], [x - 8, y - 8]], '#3c3d40');
        fillPoly(ctx, [[x + 10, y - 14], [x + 15, y - 13], [x + 10, y - 11]], '#3c3d40');
        strokeLine(ctx, [x - 12, y - 14], [x + 10, y - 14], '#6a6c70', 1);
        break;
      }
      case 'torch': {
        strokeLine(ctx, [x, y], [x, y - 34], '#2e2117', 3);
        strokeLine(ctx, [x - 3, y - 34], [x + 3, y - 34], '#1e1610', 2);
        const f = Math.sin(t * 14 + v) * 1.5 + Math.sin(t * 31 + v) * 0.8;
        ctx.fillStyle = 'rgba(255,140,40,0.9)';
        ctx.beginPath();
        ctx.ellipse(x, y - 40, 4, 7 + f * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,230,140,0.95)';
        ctx.beginPath();
        ctx.ellipse(x, y - 38, 2, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'reeds': {
        for (let k = 0; k < 6; k++) {
          const rx = x - 12 + ((v * (k + 3)) % 24);
          const ry = y - 4 + ((v * (k + 7)) % 8);
          const sway = Math.sin(t * 1.2 + k + v) * 1.5;
          strokeLine(ctx, [rx, ry], [rx + sway, ry - 10 - (k % 3) * 3], '#4a4a2a', 1);
        }
        break;
      }
      case 'rock': {
        ctx.fillStyle = '#4a4844';
        ctx.beginPath();
        ctx.ellipse(x, y - 3, 7 + (v % 4), 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5c5a55';
        ctx.beginPath();
        ctx.ellipse(x - 2, y - 5, 3.5, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'stairs':
        break;
    }
  }

  /** Darkness with holes cut for each light, then a warm additive glow. */
  drawLighting(
    ctx: Ctx, vw: number, vh: number, ps: number, ambient: number,
    lights: { x: number; y: number; r: number; rgb: string }[],
  ): void {
    if (this.darkScale !== ps || this.dark.width !== Math.round(vw * ps)) {
      this.dark.width = Math.round(vw * ps);
      this.dark.height = Math.round(vh * ps);
      this.darkScale = ps;
    }
    const d = this.dark.getContext('2d')!;
    d.setTransform(ps, 0, 0, ps, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, vw, vh);
    d.fillStyle = `rgba(3,3,10,${ambient})`;
    d.fillRect(0, 0, vw, vh);
    d.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      if (l.x < -l.r || l.x > vw + l.r || l.y < -l.r || l.y > vh + l.r) continue;
      const g = d.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.45, 'rgba(0,0,0,0.8)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g;
      d.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    ctx.drawImage(this.dark, 0, 0, vw, vh);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (l.rgb === 'none') continue;
      const r = l.r * 0.7;
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
      g.addColorStop(0, `rgba(${l.rgb},0.16)`);
      g.addColorStop(1, `rgba(${l.rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(l.x - r, l.y - r, r * 2, r * 2);
    }
    ctx.restore();
  }
}

/** Where a building's chimney sits, in world coords plus roof height. */
export function chimneyBase(b: Building): { x: number; y: number; z: number } {
  const x = b.x + 0.8;
  const y = b.y + 0.8;
  if (b.w >= b.d) {
    const ym = b.y + b.d / 2;
    const r = b.d * 9;
    return { x, y, z: b.h + r * (1 - Math.abs(y + 0.3 - ym) / (b.d / 2 + 0.3)) };
  }
  const xm = b.x + b.w / 2;
  const r = b.w * 9;
  return { x, y, z: b.h + r * (1 - Math.abs(x + 0.3 - xm) / (b.w / 2 + 0.3)) };
}
