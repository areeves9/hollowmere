import { NPCS } from './npcs';
import type { Pt } from './path';

export const MAP_W = 48;
export const MAP_H = 48;

export const T = { GRASS: 0, DIRT: 1, COBBLE: 2, WATER: 3, BRIDGE: 4, MUD: 5 } as const;

export type PropKind =
  | 'tree' | 'pine' | 'deadtree' | 'well' | 'grave' | 'fence' | 'barrel' | 'crate'
  | 'anvil' | 'torch' | 'stairs' | 'reeds' | 'rock';

export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  v: number;
}

export type BuildingStyle = 'stone' | 'timber' | 'plaster' | 'chapel' | 'hut';

export interface Building {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  style: BuildingStyle;
  doorOff: number;
  windows: number[];
  chimney: boolean;
  lit: boolean;
}

export interface Light {
  x: number;
  y: number;
  r: number;
  rgb: string;
  flicker: number;
}

export interface TownMap {
  w: number;
  h: number;
  tiles: Uint8Array;
  block: Uint8Array;
  buildings: Building[];
  props: Prop[];
  lights: Light[];
  start: Pt;
  entrance: Pt;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isWalkable(m: TownMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
  const i = y * m.w + x;
  return !m.block[i] && m.tiles[i] !== T.WATER;
}

export function riverX(y: number): number {
  return 34 + Math.round(Math.sin(y * 0.22) * 1.3);
}

/** Builds the village of Hollowmere. Deterministic. */
export function buildTown(): TownMap {
  const W = MAP_W;
  const H = MAP_H;
  const rand = mulberry32(1337);
  const tiles = new Uint8Array(W * H);
  const block = new Uint8Array(W * H);
  const reserved = new Uint8Array(W * H);
  const props: Prop[] = [];
  const lights: Light[] = [];

  const inb = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const idx = (x: number, y: number) => y * W + x;
  const setT = (x: number, y: number, t: number) => { if (inb(x, y)) tiles[idx(x, y)] = t; };
  const getT = (x: number, y: number) => (inb(x, y) ? tiles[idx(x, y)] : T.GRASS);
  const reserve = (x: number, y: number, r = 0) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inb(x + dx, y + dy)) reserved[idx(x + dx, y + dy)] = 1;
  };
  const prop = (kind: PropKind, x: number, y: number, blocks = true) => {
    props.push({ kind, x, y, v: Math.floor(rand() * 1000) });
    if (blocks && inb(x, y)) block[idx(x, y)] = 1;
    reserve(x, y);
  };

  // River running north to south, and the black lake in the south-east.
  for (let y = 0; y < H; y++) {
    const cx = riverX(y);
    for (let x = cx - 1; x <= cx + 1; x++) setT(x, y, T.WATER);
    setT(cx - 2, y, T.MUD);
    setT(cx + 2, y, T.MUD);
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = (x - 43) ** 2 + ((y - 43) * 1.2) ** 2;
      if (d < 40) setT(x, y, T.WATER);
      else if (d < 58 && getT(x, y) === T.GRASS) setT(x, y, T.MUD);
    }
  }
  // Bridge (two tiles wide) on the east road.
  for (const y of [22, 23]) {
    const cx = riverX(y);
    for (let x = cx - 2; x <= cx + 2; x++) { setT(x, y, T.BRIDGE); reserve(x, y, 1); }
  }

  // Cobbled square around the well.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (Math.hypot(x - 20, y - 22) <= 5.2) { setT(x, y, T.COBBLE); reserve(x, y, 1); }
    }
  }

  const buildings: Building[] = [
    { id: 'smithy', x: 12, y: 13, w: 5, d: 4, h: 40, style: 'stone', doorOff: 2, windows: [0.8], chimney: true, lit: true },
    { id: 'tavern', x: 23, y: 10, w: 7, d: 5, h: 52, style: 'timber', doorOff: 2, windows: [0.8, 4.2, 5.8], chimney: true, lit: true },
    { id: 'healer', x: 9, y: 26, w: 5, d: 4, h: 42, style: 'plaster', doorOff: 2, windows: [0.9, 3.9], chimney: true, lit: true },
    { id: 'chapel', x: 24, y: 28, w: 6, d: 7, h: 60, style: 'chapel', doorOff: 3, windows: [1.2, 5], chimney: false, lit: false },
    { id: 'apothecary', x: 39, y: 14, w: 4, d: 4, h: 36, style: 'hut', doorOff: 1, windows: [2.8], chimney: false, lit: true },
    { id: 'cottage1', x: 3, y: 13, w: 4, d: 3, h: 34, style: 'plaster', doorOff: 1, windows: [2.8], chimney: true, lit: false },
    { id: 'cottage2', x: 4, y: 30, w: 4, d: 3, h: 34, style: 'timber', doorOff: 2, windows: [0.8], chimney: false, lit: false },
  ];
  for (const b of buildings) {
    for (let y = b.y; y < b.y + b.d; y++) for (let x = b.x; x < b.x + b.w; x++) block[idx(x, y)] = 1;
    for (let y = b.y - 1; y <= b.y + b.d; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) reserve(x, y);
    reserve(b.x + b.doorOff, b.y + b.d, 1);
  }

  // Dirt roads: horizontal leg at y0, then vertical leg at x1. Never paint over water, bridge or cobble.
  const paint = (x: number, y: number) => {
    const t = getT(x, y);
    if (t === T.GRASS || t === T.MUD) setT(x, y, T.DIRT);
    reserve(x, y, 1);
  };
  const road = (x0: number, y0: number, x1: number, y1: number, wid = 1) => {
    const sx = Math.sign(x1 - x0) || 1;
    for (let x = x0; ; x += sx) { for (let k = 0; k < wid; k++) paint(x, y0 + k); if (x === x1) break; }
    const sy = Math.sign(y1 - y0) || 1;
    for (let y = y0; ; y += sy) { for (let k = 0; k < wid; k++) paint(x1 + k, y); if (y === y1) break; }
  };
  road(0, 22, 15, 22, 2); // west road out of town
  road(25, 22, 31, 22, 2); // square to bridge
  road(36, 22, 40, 19, 2); // bridge to apothecary
  road(14, 17, 16, 21); // smithy
  road(25, 15, 22, 18); // tavern
  road(11, 30, 16, 25); // healer
  road(27, 35, 23, 26); // chapel
  road(24, 24, 31, 30); // crypt stair
  road(23, 35, 18, 37); // graveyard gate

  // Graveyard fence with a gate at (18,37).
  for (let x = 15; x <= 21; x++) {
    for (let y = 37; y <= 43; y++) {
      const edge = x === 15 || x === 21 || y === 37 || y === 43;
      if (edge && !(x === 18 && y === 37)) prop('fence', x, y);
      else reserve(x, y);
    }
  }
  for (const gx of [16, 18, 20]) for (const gy of [39, 41]) prop('grave', gx, gy);

  prop('well', 20, 22);
  prop('anvil', 17, 15);
  prop('barrel', 30, 11);
  prop('barrel', 30, 12);
  prop('crate', 22, 11);
  prop('barrel', 43, 16);
  prop('crate', 8, 27);
  const torches: Pt[] = [{ x: 24, y: 18 }, { x: 15, y: 19 }, { x: 15, y: 26 }, { x: 25, y: 26 }];
  for (const t of torches) {
    prop('torch', t.x, t.y);
    lights.push({ x: t.x + 0.5, y: t.y + 0.5, r: 120, rgb: '255,170,80', flicker: 1 });
  }
  const entrance = { x: 31, y: 31 };
  prop('stairs', entrance.x, entrance.y);
  reserve(entrance.x, entrance.y, 1);

  lights.push({ x: 17.6, y: 14.6, r: 150, rgb: '255,120,40', flicker: 1.6 }); // forge
  lights.push({ x: 25.5, y: 15.8, r: 95, rgb: '255,190,110', flicker: 0.6 }); // tavern door
  lights.push({ x: 11.5, y: 30.8, r: 75, rgb: '230,220,190', flicker: 0.3 }); // healer
  lights.push({ x: 40.5, y: 18.8, r: 85, rgb: '170,255,170', flicker: 0.5 }); // apothecary
  lights.push({ x: 31.5, y: 31.5, r: 70, rgb: '200,40,30', flicker: 0.8 }); // crypt

  const start = { x: 20, y: 25 };
  reserve(start.x, start.y, 1);
  for (const n of NPCS) reserve(n.x, n.y, 1 + (n.wander ?? 0));

  // Reeds on the lake shore; rocks and trees everywhere that is still free.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      if (reserved[i] || block[i]) continue;
      const t = tiles[i];
      if (t === T.MUD && rand() < 0.25) { prop('reeds', x, y, false); continue; }
      if (t !== T.GRASS) continue;
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      const p = edge < 2 ? 0.7 : edge < 4 ? 0.35 : 0.06;
      const r = rand();
      if (r < p) {
        const k = rand();
        prop(k < 0.45 ? 'tree' : k < 0.8 ? 'pine' : 'deadtree', x, y);
      } else if (r < p + 0.012) {
        prop('rock', x, y);
      }
    }
  }

  return { w: W, h: H, tiles, block, buildings, props, lights, start, entrance };
}
