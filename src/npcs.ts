import type { ItemKind, Look } from './data';

export type Service = 'buy' | 'sell' | 'repair' | 'identify' | 'special';

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  place: string;
  x: number;
  y: number;
  look: Look;
  greeting: string;
  gossip: string[];
  services: Service[];
  shop?: 'smith' | 'healer' | 'apothecary' | 'pip';
  buys?: ItemKind[];
  heals?: boolean;
  wander?: number;
}

export const NPCS: NpcDef[] = [
  {
    id: 'brannoc', name: 'Brannoc Ashhand', role: 'Smith', place: "Ashhand's Forge", x: 15, y: 18,
    look: { skin: '#b88a6a', tunic: '#4a3a30', legs: '#2a221c', apron: '#2a1d14', beard: '#2b1d12', hair: '#2b1d12', weapon: 'hammer', scale: 1.12 },
    greeting: "Mind the sparks. If it's steel you need, I've got it. If it's courage, look elsewhere.",
    gossip: [
      "The lake used to freeze every winter. Children skated clear out to the reeds. Now it doesn't freeze, doesn't ripple, doesn't hold the moon. Water like that is no water I trust.",
      'Wick came back from the chapel road with his hand black to the wrist. I have seen a lot of burns. That was no burn.',
      "Bring me anything you find down there that still has an edge. Old steel was folded better than new, and I'd like to know whose hands folded it.",
      "Odessa across the river? She's no witch. Probably. She pays her debts, which is more than I can say for Garrow.",
    ],
    services: ['buy', 'sell', 'repair'], shop: 'smith', buys: ['weapon', 'bow', 'armor', 'shield', 'helm'],
  },
  {
    id: 'maelis', name: 'Sister Maelis', role: 'Healer', place: 'House of the Pale Lamp', x: 12, y: 31,
    look: { skin: '#e3c6a8', tunic: '#d8d2c0', legs: '#bdb6a4', hood: '#e9e4d4' },
    greeting: "Be still a moment. Let me see whether you are hurt or only tired.",
    gossip: [
      'I tend the sick for nothing. The draughts cost me herbs and the herbs cost me coin, so those I must sell. Forgive me.',
      "Three fishermen took ill the week the water went still. They sleep and do not wake, and when they murmur it is always the same word: 'below'.",
      'The chapel belonged to my order before it was abandoned. Its bell has not rung in twenty years. Some nights I hear it anyway.',
    ],
    services: ['buy'], shop: 'healer', heals: true,
  },
  {
    id: 'odessa', name: 'Odessa Fenwick', role: 'Apothecary', place: "Fenwick's Curios", x: 41, y: 19,
    look: { skin: '#cfa58a', tunic: '#3d2a4a', legs: '#2a1d33', cloak: '#2c1f38', hair: '#7a1f1f' },
    greeting: 'A customer who crossed the bridge on purpose. How rare. Touch whatever you like. Most of it will not bite.',
    gossip: [
      'Scrolls are only patience written down. Someone spent a month binding that fire to paper so you could spend it in a heartbeat.',
      'The river used to carry things down from the hills. Lately it carries nothing. Even the eels have left.',
      "Elder Corvel thinks I don't know about the crypt. I have known for years. I simply had the manners not to open it.",
    ],
    services: ['buy', 'sell'], shop: 'apothecary', buys: ['staff', 'scroll', 'book', 'potion'],
  },
  {
    id: 'corvel', name: 'Elder Corvel', role: 'Village Elder', place: 'Elder Corvel', x: 22, y: 24,
    look: { skin: '#d6b597', tunic: '#4b4536', legs: '#3a352a', cloak: '#2f2a22', beard: '#d9d4c8', hair: '#d9d4c8', weapon: 'staff', stoop: 2 },
    greeting: 'Sit, if your knees allow it. Mine no longer do. You have the look of someone who means to go below.',
    gossip: [
      'Hollowmere was raised on the bones of an older village. They laid their dead beneath the chapel and sealed the stair with a stone carved in a tongue no one here can read.',
      "Two months ago the seal cracked. That same night the lake went still. I no longer believe in coincidence.",
      'Bring me whatever strange things you find. I may not know what they are, but I know where to look, and an old man needs occupation.',
    ],
    services: ['identify'],
  },
  {
    id: 'hilde', name: 'Hilde Varrow', role: 'Innkeeper', place: 'The Drowned Lantern', x: 26, y: 16,
    look: { skin: '#e0b896', tunic: '#6a4a2a', legs: '#4a3420', apron: '#cfc4a8', hair: '#b0763a' },
    greeting: "Sit down before you fall down. The ale is warm, the stew is warmer, and the gossip is free.",
    gossip: [
      'Strangers come through, ask about the crypt, and take the chapel road. Not one has come back up to settle their tab.',
      "My husband carved the lantern above the door. He lit it the night the lake went black and it has burned ever since without a drop of oil. I don't touch it.",
      "Pip's been selling trinkets again. Don't ask where he finds them. I asked once. I didn't like the answer.",
    ],
    services: [],
  },
  {
    id: 'wick', name: 'Wick', role: 'Wounded Wanderer', place: 'Wick', x: 4, y: 24,
    look: { skin: '#a99080', tunic: '#3a3a34', legs: '#2a2a24', cloak: '#25251f', hair: '#4a4036', stoop: 3 },
    greeting: "Don't... don't come closer than that. My hand. Look at my hand.",
    gossip: [
      "We were four. We broke the seal because we thought there would be gold. There were stairs. Then there were more stairs than there should have been.",
      'Something down there sings. Not with a voice. It sings in your teeth.',
      "I won't go back. You shouldn't either. But you will. They all do.",
    ],
    services: [],
  },
  {
    id: 'garrow', name: 'Old Garrow', role: 'Town Drunk', place: 'Old Garrow', x: 21, y: 16,
    look: { skin: '#c98f7a', tunic: '#5a4a2a', legs: '#3a301c', beard: '#6a5a48', hair: '#6a5a48', stoop: 1 },
    greeting: 'Ah! A new face! Lend us a coin, friend? For medicinal purposes.',
    gossip: [
      "I used to dig graves. Now there's nothing to bury. The bodies keep... wandering off. Ha! Ha. ...That wasn't a joke.",
      "Hilde waters the ale. Don't tell her I told you. Don't tell anyone. Don't tell the lake.",
      "Buy me a drink and I'll tell you a secret. ...No? Fine. The secret is that I'm thirsty.",
    ],
    services: [],
  },
  {
    id: 'pip', name: 'Pip', role: 'Shore Scavenger', place: 'Pip', x: 17, y: 27,
    look: { skin: '#e2be9c', tunic: '#7a6a3a', legs: '#4a3e28', hair: '#a8662a', scale: 0.72 },
    greeting: "Psst. Over here. I've got something special. Real special. Don't tell my mum.",
    gossip: [
      'I find things along the shore. Shiny things. The water pushes them up like it doesn\'t want them.',
      "Wick says there are stairs that go down forever. I'm going to count them someday.",
    ],
    services: ['special'], shop: 'pip', wander: 2,
  },
];
