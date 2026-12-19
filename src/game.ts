import { CLASSES, ITEMS, itemDefsOfKinds, makeItem, SMITH_KINDS, type Item, type Look } from './data';
import { maxLife, maxMana, meetsReq, serialize, stashInBelt, type Hero } from './hero';
import {
  drawBottomPanel, drawCharPanel, drawInvPanel, drawQuestPanel, drawSpellPanel,
  type HudActions, type LeftPanel, type RightPanel,
} from './hud';
import { toScreen, toWorld } from './iso';
import { buildTown, isWalkable, mulberry32, T, type TownMap } from './map';
import { NPCS, type NpcDef } from './npcs';
import { findPath, nearestWalkable, type Pt } from './path';
import { chimneyBase, WorldRenderer } from './render';
import { LW, SAVE_KEY, VIEW_H, type App, type Scene } from './scene';
import { buy, IDENTIFY_COST, repair, repairCost, sell, sellPrice } from './shop';
import { drawHumanoid, drawShadow } from './sprites';
import { C, drawMenu, itemLine, label, makeMenu, menuKey, menuMove, type Desc, type Hit, type Menu, type MenuRow } from './ui';

interface Actor {
  x: number;
  y: number;
  path: Pt[];
  speed: number;
  side: number;
  away: boolean;
  phase: number;
  moving: boolean;
  look: Look;
  npc?: NpcDef;
  home?: Pt;
  wanderT: number;
}

type Target = { kind: 'npc'; actor: Actor } | { kind: 'stairs' } | null;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  kind: 'smoke' | 'spark';
}

const PLAYER_SPEED = 3.6;
const TALK_RANGE = 1.6;
const AMBIENT_DARK = 0.68;

export class Game implements Scene {
  private map: TownMap = buildTown();
  private renderer = new WorldRenderer(this.map);
  private player: Actor;
  private npcs: Actor[];
  private menu: Menu | null = null;
  private talkingTo: Actor | null = null;
  private left: LeftPanel = null;
  private right: RightPanel = null;
  private automap = false;
  private hover: Target = null;
  private goal: Target = null;
  private mouse = { x: 0, y: 0, down: false, ground: false };
  private holdT = 0;
  private flashText = '';
  private flashT = 0;
  private t = 0;
  private particles: Particle[] = [];
  private hits: Hit[] = [];
  private desc: Desc | null = null;
  private gossipIdx: Record<string, number> = {};
  private smithStock: Item[];
  private pipItem: Item | null;
  private cam = { x: 0, y: 0 };

  constructor(private app: App, public hero: Hero) {
    const start = hero.pos ?? this.map.start;
    this.player = this.actor(start.x, start.y, CLASSES[hero.cls].look, PLAYER_SPEED);
    this.npcs = NPCS.map((n) => {
      const a = this.actor(n.x, n.y, n.look, 1.4);
      a.npc = n;
      a.home = { x: n.x, y: n.y };
      a.side = n.x > 20 ? -1 : 1;
      a.wanderT = 2 + Math.random() * 3;
      return a;
    });
    const rand = mulberry32(Date.now() & 0xffffffff);
    const smithDefs = itemDefsOfKinds(SMITH_KINDS);
    this.smithStock = Array.from({ length: 10 }, () => makeItem(smithDefs[Math.floor(rand() * smithDefs.length)].id))
      .sort((a, b) => ITEMS[a.id].price - ITEMS[b.id].price);
    const pipPool = ['copper_band', 'bone_charm', 'lantern_ring', 'kite_shield', 'broad_blade'];
    this.pipItem = makeItem(pipPool[Math.floor(rand() * pipPool.length)]);
    this.flash(`Welcome to Hollowmere, ${hero.name}.`);
  }

  private actor(x: number, y: number, look: Look, speed: number): Actor {
    return { x: x + 0.5, y: y + 0.5, path: [], speed, side: 1, away: false, phase: 0, moving: false, look, wanderT: 0 };
  }

  // ---------- helpers ----------

  private tileOf(a: Actor): Pt {
    return { x: Math.floor(a.x), y: Math.floor(a.y) };
  }

  private occupied(x: number, y: number, except: Actor): boolean {
    for (const a of [this.player, ...this.npcs]) {
      if (a === except) continue;
      if (Math.floor(a.x) === x && Math.floor(a.y) === y) return true;
    }
    return false;
  }

  private walkFn(self: Actor, allow?: Pt) {
    return (x: number, y: number) =>
      (allow !== undefined && x === allow.x && y === allow.y) ||
      (isWalkable(this.map, x, y) && !this.occupied(x, y, self));
  }

  private offset(): { ox: number; oy: number } {
    const ps = this.app.ps;
    return { ox: Math.round((LW / 2 - this.cam.x) * ps) / ps, oy: Math.round((VIEW_H / 2 - this.cam.y) * ps) / ps };
  }

  private flash(text: string): void {
    this.flashText = text;
    this.flashT = 3;
  }

  private dist(a: Actor, b: { x: number; y: number }): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // ---------- movement ----------

  private pathPlayerTo(tile: Pt, interact: boolean): void {
    const walk = this.walkFn(this.player, interact ? tile : undefined);
    const p = findPath(this.map.w, this.map.h, walk, this.tileOf(this.player), tile);
    if (!p) return;
    if (interact) p.pop();
    this.player.path = p;
  }

  private moveToScreen(mx: number, my: number): void {
    const { ox, oy } = this.offset();
    const w = toWorld(mx - ox, my - oy);
    let tile: Pt | null = { x: Math.floor(w.x), y: Math.floor(w.y) };
    const walk = this.walkFn(this.player);
    if (!walk(tile.x, tile.y)) tile = nearestWalkable(this.map.w, this.map.h, walk, tile, 3);
    if (tile) this.pathPlayerTo(tile, false);
  }

  private stepActor(a: Actor, dt: number): void {
    if (!a.path.length) {
      a.moving = false;
      return;
    }
    const n = a.path[0];
    if (this.occupied(n.x, n.y, a)) {
      a.path = [];
      a.moving = false;
      return;
    }
    const tx = n.x + 0.5;
    const ty = n.y + 0.5;
    const dx = tx - a.x;
    const dy = ty - a.y;
    const d = Math.hypot(dx, dy);
    const step = a.speed * dt;
    if (d <= step) {
      a.x = tx;
      a.y = ty;
      a.path.shift();
    } else {
      a.x += (dx / d) * step;
      a.y += (dy / d) * step;
    }
    this.face(a, dx, dy);
    a.phase += dt * a.speed * 3.2;
    a.moving = true;
  }

  private face(a: Actor, dx: number, dy: number): void {
    const s = toScreen(dx, dy);
    if (Math.abs(s.x) > 0.01) a.side = s.x >= 0 ? 1 : -1;
    a.away = s.y < -Math.abs(s.x) * 0.25;
  }

  // ---------- scene ----------

  update(dt: number): void {
    this.t += dt;
    this.flashT = Math.max(0, this.flashT - dt);

    if (this.mouse.down && this.mouse.ground && !this.menu) {
      this.holdT -= dt;
      if (this.holdT <= 0) {
        this.holdT = 0.15;
        this.moveToScreen(this.mouse.x, this.mouse.y);
      }
    }

    this.stepActor(this.player, dt);
    this.checkGoal();

    for (const a of this.npcs) {
      if (a === this.talkingTo) {
        a.path = [];
        a.moving = false;
        this.face(a, this.player.x - a.x, this.player.y - a.y);
        continue;
      }
      const r = a.npc?.wander;
      if (r && a.home) {
        a.wanderT -= dt;
        if (a.wanderT <= 0 && !a.path.length) {
          a.wanderT = 3 + Math.random() * 4;
          const tx = a.home.x + Math.round((Math.random() * 2 - 1) * r);
          const ty = a.home.y + Math.round((Math.random() * 2 - 1) * r);
          const p = findPath(this.map.w, this.map.h, this.walkFn(a), this.tileOf(a), { x: tx, y: ty }, 200);
          if (p && p.length <= 6) a.path = p;
        }
      }
      this.stepActor(a, dt);
    }

    const ps = toScreen(this.player.x, this.player.y);
    this.cam.x = ps.x;
    this.cam.y = ps.y - 16;

    this.updateParticles(dt);
    this.updateHover();
  }

  private checkGoal(): void {
    const g = this.goal;
    if (!g) return;
    const pos = g.kind === 'npc' ? g.actor : { x: this.map.entrance.x + 0.5, y: this.map.entrance.y + 0.5 };
    if (this.dist(this.player, pos) < TALK_RANGE) {
      this.player.path = [];
      this.player.moving = false;
      this.face(this.player, pos.x - this.player.x, pos.y - this.player.y);
      this.goal = null;
      if (g.kind === 'npc') this.openNpc(g.actor);
      else this.flash('The stair is choked with rubble. The way below is not yet open.');
    } else if (!this.player.path.length) {
      this.goal = null;
    }
  }

  private updateParticles(dt: number): void {
    for (const b of this.map.buildings) {
      if (!b.chimney) continue;
      const c = chimneyBase(b);
      const s = toScreen(c.x + 0.28, c.y + 0.28);
      const heavy = b.id === 'smithy';
      if (Math.random() < dt * (heavy ? 9 : 4)) {
        this.particles.push({ x: s.x + (Math.random() - 0.5) * 4, y: s.y - c.z - 14, vx: 6 + Math.random() * 6, vy: -14 - Math.random() * 8, life: 0, max: 3 + Math.random() * 2, kind: 'smoke' });
      }
    }
    const forge = toScreen(17.6, 14.6);
    if (Math.random() < dt * 6) {
      this.particles.push({ x: forge.x, y: forge.y - 12, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 30, life: 0, max: 0.6 + Math.random() * 0.5, kind: 'spark' });
    }
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 60 * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
  }

  private updateHover(): void {
    this.desc = null;
    this.hover = null;
    const { x: mx, y: my } = this.mouse;
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (mx >= h.x && mx < h.x + h.w && my >= h.y && my < h.y + h.h) {
        h.hover?.();
        if (h.desc) this.desc = h.desc;
        return;
      }
    }
    if (this.menu || my >= VIEW_H) return;
    if (this.left && mx < 320) return;
    if (this.right && mx >= LW - 320) return;

    const { ox, oy } = this.offset();
    let best: Actor | null = null;
    let bd = Infinity;
    for (const a of this.npcs) {
      const s = toScreen(a.x, a.y);
      const sx = s.x + ox;
      const sy = s.y + oy;
      const hgt = 44 * (a.look.scale ?? 1);
      if (mx > sx - 12 && mx < sx + 12 && my > sy - hgt && my < sy + 4) {
        const d = Math.abs(my - (sy - hgt / 2)) + Math.abs(mx - sx);
        if (d < bd) { bd = d; best = a; }
      }
    }
    if (best?.npc) {
      this.hover = { kind: 'npc', actor: best };
      this.desc = { title: best.npc.name, lines: [best.npc.role] };
      return;
    }
    const w = toWorld(mx - ox, my - oy);
    if (Math.floor(w.x) === this.map.entrance.x && Math.floor(w.y) === this.map.entrance.y) {
      this.hover = { kind: 'stairs' };
      this.desc = { title: 'Crypt Stair', lines: ['Its seal lies cracked beside it'], color: C.red };
    }
  }

  // ---------- input ----------

  onMouseMove(x: number, y: number): void {
    this.mouse.x = x;
    this.mouse.y = y;
  }

  onMouseDown(x: number, y: number, button: number): void {
    this.mouse.x = x;
    this.mouse.y = y;
    this.updateHover();
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) {
        h.click?.();
        return;
      }
    }
    if (this.menu || y >= VIEW_H) return;
    if (this.left && x < 320) return;
    if (this.right && x >= LW - 320) return;

    if (button === 2) {
      this.flash('Spells cannot be cast within the village.');
      return;
    }
    this.mouse.down = true;
    const hv = this.hover;
    if (hv?.kind === 'npc') {
      this.goal = hv;
      if (this.dist(this.player, hv.actor) >= TALK_RANGE) this.pathPlayerTo(this.tileOf(hv.actor), true);
      this.checkGoal();
    } else if (hv?.kind === 'stairs') {
      this.goal = hv;
      this.pathPlayerTo(this.map.entrance, true);
      this.checkGoal();
    } else {
      this.goal = null;
      this.mouse.ground = true;
      this.holdT = 0.15;
      this.moveToScreen(x, y);
    }
  }

  onMouseUp(): void {
    this.mouse.down = false;
    this.mouse.ground = false;
  }

  onWheel(dy: number): void {
    if (this.menu) menuMove(this.menu, dy > 0 ? 1 : -1);
  }

  onKey(e: KeyboardEvent): void {
    if (e.key === 'Tab') e.preventDefault();
    if (this.menu) {
      menuKey(this.menu, e.key);
      return;
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    switch (k) {
      case 'Escape':
        if (this.left || this.right || this.automap) {
          this.left = null;
          this.right = null;
          this.automap = false;
        } else {
          this.openGameMenu();
        }
        break;
      case 'c': this.actions.toggleLeft('char'); break;
      case 'q': this.actions.toggleLeft('quest'); break;
      case 'i': this.actions.toggleRight('inv'); break;
      case 'b': this.actions.toggleRight('spells'); break;
      case 'Tab': this.automap = !this.automap; break;
      default:
        if (k >= '1' && k <= '8') this.useBelt(Number(k) - 1);
    }
  }

  private actions: HudActions = {
    toggleLeft: (p) => { this.left = this.left === p ? null : p; },
    toggleRight: (p) => { this.right = this.right === p ? null : p; },
    toggleMap: () => { this.automap = !this.automap; },
    openMenu: () => this.openGameMenu(),
    useBelt: (i) => this.useBelt(i),
  };

  private useBelt(i: number): void {
    const it = this.hero.belt[i];
    if (!it) return;
    const h = this.hero;
    const ml = maxLife(h);
    const mm = maxMana(h);
    switch (it.id) {
      case 'healing': h.life = Math.min(ml, h.life + Math.ceil(ml * 0.35)); break;
      case 'greater_healing': h.life = Math.min(ml, h.life + Math.ceil(ml * 0.7)); break;
      case 'mana': h.mana = Math.min(mm, h.mana + Math.ceil(mm * 0.35)); break;
      case 'restoration': h.life = ml; h.mana = mm; break;
    }
    h.belt[i] = null;
    this.flash(`You drink the ${ITEMS[it.id].name}.`);
  }

  // ---------- menus & shops ----------

  private close = (): void => {
    this.menu = null;
    this.talkingTo = null;
  };

  private openGameMenu(): void {
    this.menu = makeMenu('Hollowmere', [], [
      { text: 'Save Game', act: () => this.save() },
      { text: 'Return to Title', act: () => this.app.toTitle() },
      { text: 'Resume', act: this.close },
    ], { back: this.close });
  }

  private save(): void {
    this.hero.pos = this.tileOf(this.player);
    try {
      localStorage.setItem(SAVE_KEY, serialize(this.hero));
      this.flash('Game saved.');
    } catch {
      this.flash('The game could not be saved.');
    }
    this.close();
  }

  private openNpc(a: Actor): void {
    const n = a.npc!;
    this.talkingTo = a;
    this.left = null;
    this.right = null;
    const text = [n.greeting];
    if (n.heals) {
      const ml = maxLife(this.hero);
      if (this.hero.life < ml) {
        this.hero.life = ml;
        text.push('(Your wounds have been tended.)');
      }
    }
    const first = n.name.replace(/^(Sister|Elder|Old) /, '').split(' ')[0];
    const rows: MenuRow[] = [{ text: `Talk to ${first}`, act: () => this.talk(a) }];
    for (const s of n.services) {
      if (s === 'buy') rows.push({ text: n.shop === 'healer' ? 'Buy draughts' : 'Buy items', act: () => this.buyMenu(a) });
      if (s === 'sell') rows.push({ text: 'Sell items', act: () => this.sellMenu(a) });
      if (s === 'repair') rows.push({ text: 'Repair items', act: () => this.repairMenu(a) });
      if (s === 'identify') rows.push({ text: 'Identify an item', act: () => this.identifyMenu(a) });
      if (s === 'special') rows.push({ text: 'See what Pip found', act: () => this.pipMenu(a) });
    }
    rows.push({ text: 'Leave', act: this.close });
    this.menu = makeMenu(n.place, text, rows, { back: this.close });
  }

  /** Dev shortcut: open an NPC's menu (and optionally their shop) without walking there. */
  devOpen(id: string, shop: boolean): void {
    const a = this.npcs.find((n) => n.npc?.id === id);
    if (!a) return;
    this.openNpc(a);
    if (shop) this.buyMenu(a);
  }

  private talk(a: Actor): void {
    const n = a.npc!;
    const i = this.gossipIdx[n.id] ?? 0;
    this.gossipIdx[n.id] = (i + 1) % n.gossip.length;
    this.menu = makeMenu(n.name, [n.gossip[i]], [
      { text: 'Ask more', act: () => this.talk(a) },
      { text: 'Back', act: () => this.openNpc(a) },
    ], { back: () => this.openNpc(a) });
  }

  private gold(): string {
    return `Your gold: ${this.hero.gold}`;
  }

  private notice(title: string, msg: string, back: () => void): void {
    this.menu = makeMenu(title, [msg], [{ text: 'OK', act: back }], { back });
  }

  private itemRow(it: Item, price: number, act: () => void): MenuRow {
    const d = ITEMS[it.id];
    return {
      text: d.name, sub: itemLine(it), right: `${price}`, icon: d, act,
      color: meetsReq(this.hero, it.id) ? C.white : C.red,
    };
  }

  private confirm(title: string, question: string, yes: () => void, no: () => void): void {
    this.menu = makeMenu(title, [question], [{ text: 'Yes', act: yes }, { text: 'No', act: no }], { back: no });
  }

  private buyMenu(a: Actor, keepSel = 0): void {
    const n = a.npc!;
    let stock: { item: Item; price: number; finite: boolean }[];
    if (n.shop === 'smith') {
      stock = this.smithStock.map((item) => ({ item, price: ITEMS[item.id].price, finite: true }));
    } else if (n.shop === 'healer') {
      stock = ['healing', 'greater_healing', 'restoration'].map((id) => ({ item: makeItem(id), price: ITEMS[id].price, finite: false }));
    } else {
      stock = ['mana', 'scroll_insight', 'scroll_return', 'scroll_embers', 'ash_staff', 'thorn_staff', 'tome_kindling', 'tome_warding']
        .map((id) => ({ item: makeItem(id), price: ITEMS[id].price, finite: false }));
    }
    const back = () => this.openNpc(a);
    const rows = stock.map((s, i) => this.itemRow(s.item, s.price, () => {
      const name = ITEMS[s.item.id].name;
      this.confirm(n.place, `Buy the ${name} for ${s.price} gold?`, () => {
        const item = s.finite ? s.item : makeItem(s.item.id);
        const r = buy(this.hero, item, s.price);
        if (r === 'gold') return this.notice(n.place, 'You do not have enough gold.', () => this.buyMenu(a, i));
        if (r === 'full') return this.notice(n.place, 'You do not have enough room in your pack.', () => this.buyMenu(a, i));
        if (s.finite) this.smithStock.splice(this.smithStock.indexOf(s.item), 1);
        const inv = this.hero.inventory;
        if (stashInBelt(this.hero, item)) inv.splice(inv.indexOf(item), 1);
        this.flash(`Bought ${name}.`);
        this.buyMenu(a, Math.min(i, stock.length - (s.finite ? 2 : 1)));
      }, () => this.buyMenu(a, i));
    }));
    if (!rows.length) return this.notice(n.place, 'I have nothing left to sell you today.', back);
    rows.push({ text: 'Back', act: back, sub: '' });
    this.menu = makeMenu(n.place, ['I have these items for sale:'], rows, { back, footer: this.gold() });
    this.menu.sel = Math.min(keepSel, rows.length - 1);
  }

  private sellMenu(a: Actor, keepSel = 0): void {
    const n = a.npc!;
    const back = () => this.openNpc(a);
    const items = this.hero.inventory.filter((it) => n.buys?.includes(ITEMS[it.id].kind));
    if (!items.length) return this.notice(n.place, 'You have nothing I want.', back);
    const rows = items.map((it, i) => this.itemRow(it, sellPrice(it), () => {
      const price = sellPrice(it);
      this.confirm(n.place, `Sell the ${ITEMS[it.id].name} for ${price} gold?`, () => {
        sell(this.hero, it);
        this.flash(`Sold for ${price} gold.`);
        this.sellMenu(a, Math.max(0, i - 1));
      }, () => this.sellMenu(a, i));
    }));
    rows.push({ text: 'Back', act: back, sub: '' });
    this.menu = makeMenu(n.place, ['Which item is for sale?'], rows, { back, footer: this.gold() });
    this.menu.sel = Math.min(keepSel, rows.length - 1);
  }

  private repairMenu(a: Actor): void {
    const n = a.npc!;
    const back = () => this.openNpc(a);
    const items = this.hero.inventory.filter((it) => repairCost(it) > 0);
    if (!items.length) return this.notice(n.place, 'Your gear needs no work.', back);
    const rows = items.map((it) => this.itemRow(it, repairCost(it), () => {
      const cost = repairCost(it);
      this.confirm(n.place, `Repair the ${ITEMS[it.id].name} for ${cost} gold?`, () => {
        if (repair(this.hero, it) === 'gold') return this.notice(n.place, 'You do not have enough gold.', () => this.repairMenu(a));
        this.flash('Good as new.');
        this.repairMenu(a);
      }, () => this.repairMenu(a));
    }));
    rows.push({ text: 'Back', act: back, sub: '' });
    this.menu = makeMenu(n.place, ['Repair which item?'], rows, { back, footer: this.gold() });
  }

  private identifyMenu(a: Actor): void {
    const n = a.npc!;
    const back = () => this.openNpc(a);
    const items = this.hero.inventory.filter((it) => !it.identified);
    if (!items.length) return this.notice(n.place, 'You carry nothing I need to study. Bring me what you find below.', back);
    const rows = items.map((it) => this.itemRow(it, IDENTIFY_COST, () => {
      if (this.hero.gold < IDENTIFY_COST) return this.notice(n.place, 'You do not have enough gold.', back);
      this.hero.gold -= IDENTIFY_COST;
      it.identified = true;
      this.identifyMenu(a);
    }));
    rows.push({ text: 'Back', act: back, sub: '' });
    this.menu = makeMenu(n.place, ['Identify which item?'], rows, { back, footer: this.gold() });
  }

  private pipMenu(a: Actor): void {
    const n = a.npc!;
    const back = () => this.openNpc(a);
    const it = this.pipItem;
    if (!it) return this.notice(n.place, "That's all I had. Come back after the next storm.", back);
    const price = Math.ceil(ITEMS[it.id].price * 1.25);
    const rows: MenuRow[] = [
      this.itemRow(it, price, () => {
        this.confirm(n.place, `Buy the ${ITEMS[it.id].name} for ${price} gold?`, () => {
          const r = buy(this.hero, it, price);
          if (r !== 'ok') return this.notice(n.place, r === 'gold' ? "You can't afford it. Nobody can. That's how you know it's good." : 'Your pack is full.', back);
          this.pipItem = null;
          this.flash(`Bought ${ITEMS[it.id].name}.`);
          back();
        }, () => this.pipMenu(a));
      }),
      { text: 'Back', act: back, sub: '' },
    ];
    this.menu = makeMenu(n.place, ['Found it by the shore this morning. Still wet. Real rare.'], rows, { back, footer: this.gold() });
  }

  // ---------- render ----------

  render(ctx: CanvasRenderingContext2D): void {
    this.hits = [];
    const { ox, oy } = this.offset();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, LW, VIEW_H);
    ctx.clip();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, LW, VIEW_H);

    this.renderer.drawFloor(ctx, ox, oy, LW, VIEW_H, this.t);
    this.drawWorldObjects(ctx, ox, oy);
    this.drawParticles(ctx, ox, oy);

    const lights = this.map.lights.map((l, i) => {
      const s = toScreen(l.x, l.y);
      const f = 1 + (Math.sin(this.t * 11 + i * 3) * 0.04 + Math.sin(this.t * 27 + i) * 0.02) * l.flicker;
      return { x: s.x + ox, y: s.y + oy - 18, r: l.r * f, rgb: l.rgb };
    });
    const p = toScreen(this.player.x, this.player.y);
    lights.push({ x: p.x + ox, y: p.y + oy - 18, r: 240, rgb: 'none' });
    this.renderer.drawLighting(ctx, LW, VIEW_H, this.app.ps, AMBIENT_DARK, lights);

    if (this.automap) this.drawAutomap(ctx);
    if (this.flashT > 0 && !this.menu) {
      ctx.globalAlpha = Math.min(1, this.flashT);
      label(ctx, this.flashText, LW / 2, 30, { size: 14, color: C.gold, align: 'center' });
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (this.left === 'char') drawCharPanel(ctx, this.hero);
    if (this.left === 'quest') drawQuestPanel(ctx);
    if (this.right === 'inv') drawInvPanel(ctx, this.hero);
    if (this.right === 'spells') drawSpellPanel(ctx, this.hero);

    drawBottomPanel(ctx, this.hero, this.desc, this.hits, this.t,
      { left: this.left, right: this.right, map: this.automap }, this.actions);
    if (this.menu) drawMenu(ctx, this.menu, this.hits, this.t);
  }

  private drawWorldObjects(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
    type D = { kind: 'pt'; x: number; y: number; draw: () => void } | { kind: 'bld'; x0: number; y0: number; x1: number; y1: number; draw: () => void };
    const list: D[] = [];
    const vis = (x: number, y: number, m = 140) => {
      const s = toScreen(x, y);
      const sx = s.x + ox;
      const sy = s.y + oy;
      return sx > -m && sx < LW + m && sy > -40 && sy < VIEW_H + m;
    };
    for (const pr of this.map.props) {
      if (pr.kind === 'stairs' || !vis(pr.x, pr.y)) continue;
      list.push({ kind: 'pt', x: pr.x + 0.5, y: pr.y + 0.5, draw: () => this.renderer.drawProp(ctx, pr, ox, oy, this.t) });
    }
    for (const b of this.map.buildings) {
      list.push({ kind: 'bld', x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d, draw: () => this.renderer.drawBuilding(ctx, b, ox, oy, this.t) });
    }
    for (const a of [this.player, ...this.npcs]) {
      list.push({ kind: 'pt', x: a.x, y: a.y, draw: () => this.drawActor(ctx, a, ox, oy) });
    }
    // A point is in front of a building if it lies past its far x or far y edge.
    list.sort((a, b) => {
      if (a.kind === 'pt' && b.kind === 'pt') return a.x + a.y - (b.x + b.y);
      if (a.kind === 'bld' && b.kind === 'bld') return a.x0 + a.y0 - (b.x0 + b.y0);
      if (a.kind === 'bld' && b.kind === 'pt') return b.x >= a.x1 || b.y >= a.y1 ? -1 : 1;
      if (a.kind === 'pt' && b.kind === 'bld') return a.x >= b.x1 || a.y >= b.y1 ? 1 : -1;
      return 0;
    });
    for (const d of list) d.draw();
  }

  private drawActor(ctx: CanvasRenderingContext2D, a: Actor, ox: number, oy: number): void {
    const s = toScreen(a.x, a.y);
    const x = s.x + ox;
    const y = s.y + oy;
    const hovered = this.hover?.kind === 'npc' && this.hover.actor === a;
    if (hovered) {
      ctx.strokeStyle = `rgba(216,184,106,${0.6 + Math.sin(this.t * 6) * 0.2})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y, 15, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawShadow(ctx, x, y, 11 * (a.look.scale ?? 1));
    drawHumanoid(ctx, x, y, a.look, a.side, a.away, a.phase, a.moving, this.t);
  }

  private drawParticles(ctx: CanvasRenderingContext2D, ox: number, oy: number): void {
    for (const p of this.particles) {
      const k = p.life / p.max;
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(90,88,84,${0.28 * (1 - k)})`;
        ctx.beginPath();
        ctx.arc(p.x + ox, p.y + oy, 3 + k * 9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,${180 - k * 120},60,${1 - k})`;
        ctx.fillRect(p.x + ox, p.y + oy, 1.5, 1.5);
      }
    }
  }

  private drawAutomap(ctx: CanvasRenderingContext2D): void {
    const s = 6;
    const cx = LW / 2;
    const cy = VIEW_H / 2;
    const px = this.player.x;
    const py = this.player.y;
    const P = (x: number, y: number): [number, number] => [cx + (x - px - (y - py)) * s, cy + (x - px + (y - py)) * s / 2];
    const m = this.map;
    ctx.save();
    ctx.lineWidth = 1;
    for (let y = 0; y < m.h; y++) {
      for (let x = 0; x < m.w; x++) {
        const t = m.tiles[y * m.w + x];
        let col: string | null = null;
        if (t === T.WATER) col = 'rgba(70,110,160,0.35)';
        else if (t === T.DIRT || t === T.COBBLE || t === T.BRIDGE) col = 'rgba(200,170,110,0.35)';
        if (!col) continue;
        const [sx, sy] = P(x + 0.5, y + 0.5);
        ctx.fillStyle = col;
        ctx.fillRect(sx - 1.5, sy - 1, 3, 2);
      }
    }
    ctx.strokeStyle = 'rgba(216,184,106,0.85)';
    for (const b of m.buildings) {
      const pts = [P(b.x, b.y), P(b.x + b.w, b.y), P(b.x + b.w, b.y + b.d), P(b.x, b.y + b.d)];
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]);
      ctx.closePath();
      ctx.stroke();
    }
    for (const a of this.npcs) {
      const [sx, sy] = P(a.x, a.y);
      ctx.fillStyle = 'rgba(120,200,120,0.9)';
      ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
    }
    ctx.fillStyle = '#ff5040';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.restore();
  }
}
