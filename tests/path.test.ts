import { describe, expect, it } from 'vitest';
import { findPath } from '../src/path';

// 5x5 grid with a wall at x=2 for y=0..3; the gap is at y=4.
const wall = (x: number, y: number) => !(x === 2 && y <= 3);

describe('findPath', () => {
  it('routes around a wall through the only gap', () => {
    const p = findPath(5, 5, wall, { x: 0, y: 0 }, { x: 4, y: 0 })!;
    expect(p.at(-1)).toEqual({ x: 4, y: 0 });
    expect(p.some((s) => s.x === 2 && s.y === 4)).toBe(true);
  });

  it('does not cut a blocked corner diagonally', () => {
    // Moving (1,3) -> (2,4) diagonally would squeeze past the wall tile (2,3).
    const p = findPath(5, 5, wall, { x: 1, y: 3 }, { x: 3, y: 4 })!;
    expect(p[0]).toEqual({ x: 1, y: 4 });
  });

  it('returns null when the goal is sealed off', () => {
    const sealed = (x: number) => x !== 2;
    expect(findPath(5, 5, sealed, { x: 0, y: 0 }, { x: 4, y: 4 })).toBeNull();
  });
});
