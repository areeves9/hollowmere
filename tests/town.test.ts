import { describe, expect, it } from 'vitest';
import { buildTown, isWalkable } from '../src/map';
import { NPCS } from '../src/npcs';
import { findPath } from '../src/path';

describe('town layout', () => {
  const m = buildTown();
  const walk = (x: number, y: number) => isWalkable(m, x, y);

  it('every NPC spot, building door and the crypt stair can be reached from the start', () => {
    const targets = [
      ...NPCS.map((n) => ({ name: n.id, x: n.x, y: n.y })),
      ...m.buildings.map((b) => ({ name: `${b.id} door`, x: b.x + b.doorOff, y: b.y + b.d })),
      { name: 'beside crypt stair', x: m.entrance.x - 1, y: m.entrance.y },
    ];
    const unreachable = targets
      .filter((t) => findPath(m.w, m.h, walk, m.start, t, 1e6) === null)
      .map((t) => t.name);
    expect(unreachable).toEqual([]);
  });
});
