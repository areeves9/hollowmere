import { describe, expect, it } from 'vitest';
import { makeItem } from '../src/data';
import { buy, repair, repairCost, sellPrice, type Purse } from '../src/shop';

describe('shop', () => {
  it('buying deducts gold and adds the item', () => {
    const p: Purse = { gold: 150, inventory: [] };
    const it = makeItem('short_blade');
    expect(buy(p, it, 120)).toBe('ok');
    expect(p).toEqual({ gold: 30, inventory: [it] });
  });

  it('refuses a purchase without enough gold or room, leaving the purse unchanged', () => {
    const poor: Purse = { gold: 10, inventory: [] };
    expect(buy(poor, makeItem('healing'), 50)).toBe('gold');
    expect(poor).toEqual({ gold: 10, inventory: [] });
    const full: Purse = { gold: 500, inventory: [makeItem('healing')] };
    expect(buy(full, makeItem('healing'), 50, 1)).toBe('full');
    expect(full.gold).toBe(500);
  });

  it('pays a quarter of list price, scaled by wear', () => {
    const it = makeItem('falchion'); // 280 gold, 28 dur
    expect(sellPrice(it)).toBe(70);
    it.dur = 14;
    expect(sellPrice(it)).toBe(35);
  });

  it('repair charges for missing durability and restores it', () => {
    const it = makeItem('falchion');
    it.dur = 14; // half worn: ceil(280 * 0.5 * 0.4) = 56
    const p: Purse = { gold: 100, inventory: [it] };
    expect(repairCost(it)).toBe(56);
    expect(repair(p, it)).toBe('ok');
    expect(p.gold).toBe(44);
    expect(it.dur).toBe(28);
    expect(repairCost(it)).toBe(0);
  });
});
