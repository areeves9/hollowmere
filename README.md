# Hollowmere

An original isometric action RPG in the classic late-90s style: click-to-move, a gothic village hub,
merchants, and a sealed crypt below. TypeScript + Canvas 2D, all art drawn in code.

## Run

```
npm install
npm run dev        # http://localhost:5173
npm test           # vitest
npm run typecheck
```

Dev shortcuts (dev server only): `?dev=warden` (or `strider`, `mystic`) skips the menus;
add `&talk=brannoc` to open an NPC, and `&shop` to open their shop.

## Controls

| Input | Action |
| --- | --- |
| Left click / hold | Move, talk to NPCs |
| Right click | Cast (blocked in town) |
| C / Q / I / B | Character, quests, inventory, spellbook |
| Tab | Automap |
| 1–8 | Drink a belt potion |
| Esc | Close panels / game menu (save, quit) |
| Arrows + Enter, wheel | Navigate menus and shops |

## Layout

- `src/map.ts` town generation · `src/path.ts` A* · `src/iso.ts` projection
- `src/render.ts` floor, buildings, props, lighting · `src/sprites.ts` characters
- `src/game.ts` town scene, NPC interaction, shops · `src/hud.ts` bottom panel and side panels
- `src/screens.ts` title, class select, name entry · `src/npcs.ts` cast and dialogue
- `src/data.ts` classes and items · `src/hero.ts` hero state and saves · `src/shop.ts` trade rules

## Roadmap

1. ~~Map, movement, camera, lighting~~
2. ~~Town, NPCs, dialogue, shops~~
3. Grid inventory and equipment slots
4. Leveling and stat points
5. The crypt: monsters, combat, loot, spells
6. Sound, quests, polish

## License

MIT — see [LICENSE](LICENSE).
