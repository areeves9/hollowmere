export interface Pt {
  x: number;
  y: number;
}
export type Walkable = (x: number, y: number) => boolean;

const DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

function octile(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
}

/**
 * 8-way A* on a grid. Diagonal moves may not cut corners.
 * Returns the steps after `start` up to and including `goal`, [] if already there, null if unreachable.
 */
export function findPath(w: number, h: number, walkable: Walkable, start: Pt, goal: Pt, maxNodes = 6000): Pt[] | null {
  if (start.x === goal.x && start.y === goal.y) return [];
  const inb = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  if (!inb(goal.x, goal.y) || !walkable(goal.x, goal.y)) return null;

  const n = w * h;
  const g = new Float64Array(n).fill(Infinity);
  const f = new Float64Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap: number[] = [];
  const push = (node: number) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (f[heap[p]] <= f[heap[i]]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l;
        if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  const s = start.y * w + start.x;
  const goalIdx = goal.y * w + goal.x;
  g[s] = 0;
  f[s] = octile(start.x, start.y, goal.x, goal.y);
  push(s);
  let expanded = 0;

  while (heap.length) {
    const cur = pop();
    if (closed[cur]) continue;
    if (cur === goalIdx) break;
    closed[cur] = 1;
    if (++expanded > maxNodes) return null;
    const cx = cur % w;
    const cy = (cur - cx) / w;
    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inb(nx, ny) || !walkable(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!walkable(cx + dx, cy) || !walkable(cx, cy + dy))) continue;
      const ni = ny * w + nx;
      if (closed[ni]) continue;
      const ng = g[cur] + cost;
      if (ng < g[ni]) {
        g[ni] = ng;
        f[ni] = ng + octile(nx, ny, goal.x, goal.y);
        came[ni] = cur;
        push(ni);
      }
    }
  }

  if (came[goalIdx] === -1) return null;
  const out: Pt[] = [];
  for (let c = goalIdx; c !== s; c = came[c]) out.push({ x: c % w, y: Math.floor(c / w) });
  return out.reverse();
}

/** Closest walkable tile to p within maxR rings, or null. */
export function nearestWalkable(w: number, h: number, walkable: Walkable, p: Pt, maxR = 6): Pt | null {
  for (let r = 0; r <= maxR; r++) {
    let best: Pt | null = null;
    let bd = Infinity;
    for (let y = p.y - r; y <= p.y + r; y++) {
      for (let x = p.x - r; x <= p.x + r; x++) {
        if (Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) !== r) continue;
        if (x < 0 || y < 0 || x >= w || y >= h || !walkable(x, y)) continue;
        const d = (x - p.x) ** 2 + (y - p.y) ** 2;
        if (d < bd) { bd = d; best = { x, y }; }
      }
    }
    if (best) return best;
  }
  return null;
}
