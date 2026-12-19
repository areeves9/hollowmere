import { CLASSES, ITEMS, makeItem, setNextUid, type ClassId, type Item } from './data';

export const INV_CAP = 40;
export const BELT_SIZE = 8;

export interface Hero {
  name: string;
  cls: ClassId;
  level: number;
  xp: number;
  str: number;
  mag: number;
  dex: number;
  vit: number;
  life: number;
  mana: number;
  gold: number;
  inventory: Item[];
  belt: (Item | null)[];
  pos: { x: number; y: number } | null;
}

export function maxLife(h: Hero): number {
  const c = CLASSES[h.cls];
  return Math.floor(c.baseLife + h.vit * c.lifePerVit + (h.level - 1) * 2);
}

export function maxMana(h: Hero): number {
  const c = CLASSES[h.cls];
  return Math.floor(c.baseMana + h.mag * c.manaPerMag + (h.level - 1));
}

export function meetsReq(h: Hero, id: string): boolean {
  const r = ITEMS[id].req;
  if (!r) return true;
  return (r.str ?? 0) <= h.str && (r.mag ?? 0) <= h.mag && (r.dex ?? 0) <= h.dex;
}

/** Puts a potion in the first free belt slot. Returns false if it is not a potion or the belt is full. */
export function stashInBelt(h: Hero, it: Item): boolean {
  if (ITEMS[it.id].kind !== 'potion') return false;
  const i = h.belt.indexOf(null);
  if (i < 0) return false;
  h.belt[i] = it;
  return true;
}

export function createHero(name: string, cls: ClassId): Hero {
  const c = CLASSES[cls];
  const h: Hero = {
    name, cls, level: 1, xp: 0,
    str: c.str, mag: c.mag, dex: c.dex, vit: c.vit,
    life: 0, mana: 0, gold: 100,
    inventory: [], belt: Array<Item | null>(BELT_SIZE).fill(null), pos: null,
  };
  for (const id of c.kit) {
    const it = makeItem(id);
    // Starting gear is worn, so the smith has something to repair.
    if (it.maxDur) it.dur = Math.round(it.maxDur * 0.6);
    if (!stashInBelt(h, it)) h.inventory.push(it);
  }
  h.life = maxLife(h);
  h.mana = maxMana(h);
  return h;
}

export function serialize(h: Hero): string {
  return JSON.stringify({ v: 1, hero: h });
}

export function deserialize(s: string | null): Hero | null {
  if (!s) return null;
  try {
    const o = JSON.parse(s) as { v?: number; hero?: Hero };
    if (o.v !== 1 || !o.hero) return null;
    const h = o.hero;
    const all = [...h.inventory, ...h.belt.filter((b): b is Item => b !== null)];
    setNextUid(all.reduce((m, i) => Math.max(m, i.uid), 0) + 1);
    return h;
  } catch {
    return null;
  }
}
