export type ClassId = 'warden' | 'strider' | 'mystic';
export type WeaponLook = 'blade' | 'bow' | 'staff' | 'hammer' | 'none';

/** How a humanoid sprite is drawn. All art is procedural. */
export interface Look {
  skin: string;
  tunic: string;
  legs: string;
  cloak?: string;
  hair?: string;
  hood?: string;
  apron?: string;
  beard?: string;
  weapon?: WeaponLook;
  glow?: string;
  scale?: number;
  stoop?: number;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  blurb: string;
  str: number;
  mag: number;
  dex: number;
  vit: number;
  baseLife: number;
  lifePerVit: number;
  baseMana: number;
  manaPerMag: number;
  skill: string;
  skillNote: string;
  kit: string[];
  look: Look;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  warden: {
    id: 'warden',
    name: 'Warden',
    blurb:
      'A sworn shield of the old roads. Wardens are hardy and strong, and they fight at arm\'s length behind a raised shield.',
    str: 30, mag: 10, dex: 20, vit: 25,
    baseLife: 20, lifePerVit: 2, baseMana: 0, manaPerMag: 1,
    skill: 'Shield Wall',
    skillNote: 'Briefly halves all damage taken',
    kit: ['short_blade', 'buckler', 'healing', 'healing'],
    look: { skin: '#c49a7a', tunic: '#6e2a20', legs: '#3a2c22', cloak: '#2b2119', hair: '#3b2a1a', weapon: 'blade' },
  },
  strider: {
    id: 'strider',
    name: 'Strider',
    blurb:
      'A wilderness scout who trusts the bow over the blade. Striders are quick and keen-eyed, and they see what others walk past.',
    str: 20, mag: 15, dex: 30, vit: 20,
    baseLife: 20, lifePerVit: 2, baseMana: 0, manaPerMag: 1,
    skill: 'Keen Eye',
    skillNote: 'Reveals hidden traps and caches nearby',
    kit: ['short_bow', 'healing', 'healing'],
    look: { skin: '#d1a988', tunic: '#2f4a2a', legs: '#3b3226', hood: '#24371f', weapon: 'bow' },
  },
  mystic: {
    id: 'mystic',
    name: 'Mystic',
    blurb:
      'A scholar of the burning arts. Mystics are frail but carry deep reserves of mana, and they can coax spent staves back to life.',
    str: 15, mag: 35, dex: 15, vit: 20,
    baseLife: 10, lifePerVit: 1, baseMana: 0, manaPerMag: 2,
    skill: 'Rekindle',
    skillNote: 'Restores charges to a staff',
    kit: ['ash_staff', 'mana', 'mana'],
    look: { skin: '#e0c0a0', tunic: '#2a2f5a', legs: '#1f2238', cloak: '#1a1d3a', hair: '#c9c3b5', weapon: 'staff', glow: '#7fa8ff' },
  },
};

export type ItemKind =
  | 'weapon' | 'bow' | 'staff' | 'armor' | 'shield' | 'helm'
  | 'potion' | 'scroll' | 'book' | 'ring' | 'amulet';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  price: number;
  dmg?: [number, number];
  ac?: number;
  dur?: number;
  req?: { str?: number; mag?: number; dex?: number };
  note?: string;
}

export interface Item {
  uid: number;
  id: string;
  dur?: number;
  maxDur?: number;
  identified: boolean;
}

const LIST: ItemDef[] = [
  { id: 'short_blade', name: 'Short Blade', kind: 'weapon', price: 120, dmg: [2, 6], dur: 24, req: { str: 15 } },
  { id: 'falchion', name: 'Falchion', kind: 'weapon', price: 280, dmg: [3, 8], dur: 28, req: { str: 25 } },
  { id: 'broad_blade', name: 'Broad Blade', kind: 'weapon', price: 720, dmg: [4, 12], dur: 40, req: { str: 40 } },
  { id: 'hand_axe', name: 'Hand Axe', kind: 'weapon', price: 200, dmg: [3, 7], dur: 24, req: { str: 22 } },
  { id: 'war_maul', name: 'War Maul', kind: 'weapon', price: 1100, dmg: [6, 14], dur: 50, req: { str: 55 } },
  { id: 'spiked_club', name: 'Spiked Club', kind: 'weapon', price: 160, dmg: [2, 8], dur: 20, req: { str: 18 } },
  { id: 'short_bow', name: 'Short Bow', kind: 'bow', price: 100, dmg: [1, 4], dur: 30, req: { dex: 15 } },
  { id: 'hunters_bow', name: "Hunter's Bow", kind: 'bow', price: 400, dmg: [2, 7], dur: 35, req: { str: 20, dex: 35 } },
  { id: 'ash_staff', name: 'Ash Staff', kind: 'staff', price: 150, dmg: [2, 4], dur: 25 },
  { id: 'thorn_staff', name: 'Thornwood Staff', kind: 'staff', price: 900, dmg: [3, 8], dur: 35, req: { str: 20, mag: 25 }, note: 'Charges: Kindling (12)' },
  { id: 'quilted_vest', name: 'Quilted Vest', kind: 'armor', price: 90, ac: 4, dur: 18 },
  { id: 'hide_jerkin', name: 'Hide Jerkin', kind: 'armor', price: 260, ac: 9, dur: 26, req: { str: 15 } },
  { id: 'ring_mail', name: 'Ring Mail', kind: 'armor', price: 850, ac: 20, dur: 40, req: { str: 30 } },
  { id: 'scale_coat', name: 'Scale Coat', kind: 'armor', price: 1600, ac: 28, dur: 55, req: { str: 45 } },
  { id: 'buckler', name: 'Buckler', kind: 'shield', price: 60, ac: 3, dur: 16 },
  { id: 'round_shield', name: 'Round Shield', kind: 'shield', price: 300, ac: 8, dur: 30, req: { str: 20 } },
  { id: 'kite_shield', name: 'Kite Shield', kind: 'shield', price: 900, ac: 14, dur: 45, req: { str: 40 } },
  { id: 'leather_cap', name: 'Leather Cap', kind: 'helm', price: 50, ac: 2, dur: 14 },
  { id: 'iron_helm', name: 'Iron Helm', kind: 'helm', price: 420, ac: 7, dur: 32, req: { str: 25 } },
  { id: 'healing', name: 'Healing Draught', kind: 'potion', price: 50, note: 'Restores some life' },
  { id: 'greater_healing', name: 'Greater Healing Draught', kind: 'potion', price: 150, note: 'Restores much life' },
  { id: 'mana', name: 'Mana Draught', kind: 'potion', price: 50, note: 'Restores some mana' },
  { id: 'restoration', name: 'Restoration Elixir', kind: 'potion', price: 600, note: 'Fully restores life and mana' },
  { id: 'scroll_return', name: 'Scroll of Return', kind: 'scroll', price: 200, note: 'Opens a way back to town' },
  { id: 'scroll_insight', name: 'Scroll of Insight', kind: 'scroll', price: 100, note: "Reveals an item's nature" },
  { id: 'scroll_embers', name: 'Scroll of Embers', kind: 'scroll', price: 150, note: 'Hurls a bolt of fire' },
  { id: 'tome_kindling', name: 'Tome of Kindling', kind: 'book', price: 1000, req: { mag: 17 }, note: 'Teaches: Kindling' },
  { id: 'tome_warding', name: 'Tome of Warding', kind: 'book', price: 1500, req: { mag: 20 }, note: 'Teaches: Warding' },
  { id: 'copper_band', name: 'Copper Band', kind: 'ring', price: 1200, note: '+5 to Dexterity' },
  { id: 'bone_charm', name: 'Bone Charm', kind: 'amulet', price: 1800, note: '+8 to Life, +8 to Mana' },
  { id: 'lantern_ring', name: 'Ring of the Drowned Lantern', kind: 'ring', price: 2400, note: '+3 to all attributes, brighter light' },
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));

export const SMITH_KINDS: ItemKind[] = ['weapon', 'bow', 'armor', 'shield', 'helm'];

let nextUid = 1;
export function setNextUid(n: number): void {
  nextUid = Math.max(nextUid, n);
}

export function makeItem(id: string): Item {
  const d = ITEMS[id];
  if (!d) throw new Error(`Unknown item: ${id}`);
  const it: Item = { uid: nextUid++, id, identified: true };
  if (d.dur) {
    it.dur = d.dur;
    it.maxDur = d.dur;
  }
  return it;
}

export function itemDefsOfKinds(kinds: ItemKind[]): ItemDef[] {
  return LIST.filter((d) => kinds.includes(d.kind));
}
