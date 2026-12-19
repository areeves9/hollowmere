import { ITEMS, type Item } from './data';
import { INV_CAP } from './hero';

export interface Purse {
  gold: number;
  inventory: Item[];
}

export type TradeResult = 'ok' | 'gold' | 'full';

export const IDENTIFY_COST = 100;

export function buy(p: Purse, item: Item, price: number, cap = INV_CAP): TradeResult {
  if (p.gold < price) return 'gold';
  if (p.inventory.length >= cap) return 'full';
  p.gold -= price;
  p.inventory.push(item);
  return 'ok';
}

/** Merchants pay a quarter of list price, scaled down by wear. */
export function sellPrice(item: Item): number {
  let v = ITEMS[item.id].price / 4;
  if (item.maxDur && item.dur !== undefined) v *= item.dur / item.maxDur;
  return Math.max(1, Math.floor(v));
}

export function sell(p: Purse, item: Item): number {
  const i = p.inventory.indexOf(item);
  if (i < 0) return 0;
  const v = sellPrice(item);
  p.inventory.splice(i, 1);
  p.gold += v;
  return v;
}

export function repairCost(item: Item): number {
  if (!item.maxDur || item.dur === undefined || item.dur >= item.maxDur) return 0;
  const missing = (item.maxDur - item.dur) / item.maxDur;
  return Math.max(1, Math.ceil(ITEMS[item.id].price * missing * 0.4));
}

export function repair(p: Purse, item: Item): TradeResult {
  const cost = repairCost(item);
  if (p.gold < cost) return 'gold';
  p.gold -= cost;
  item.dur = item.maxDur;
  return 'ok';
}
