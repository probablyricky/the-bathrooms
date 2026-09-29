# HOLD IT

A tiny maze game set in **the Bathrooms** (a Backrooms parody) for Chrome and Firefox. You no-clipped into
the endless yellow halls and you *really* need to go. Find the toilet before your
bladder gives out, and don't let the things in the walls catch you.

- Over-the-shoulder third-person camera
- PS1-style rendering: low internal resolution, vertex snapping, affine textures,
  dithering and 15-bit colour
- Procedurally generated mazes, textures, models and audio (no external assets)

## Play

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/, host anywhere
```

| Input | Action |
| --- | --- |
| WASD / arrow up/down | move (A/D strafe) |
| Mouse (click to lock) / arrow left/right | look / turn |
| Shift | sprint (fills the bladder faster) |
| F | fart boost: short burst of speed, but builds gut pressure. Chain them and you shit yourself. Farts are loud. |
| 1 / 2 / 3 | use Energy Drink / Antacid / Almond Water (Adult Diapers work automatically) |
| P / Esc | pause |
| B (paused / after an accident) | quit to the Break Room |

## Lore

The Bathrooms are the temple of two gods: **URINOS**, the Golden Flood (piss), and **SKATHOTH**, the
Brown Below (shit). Every floor is a Trial. The toilet is the Porcelain Throne, the only proper place for
your tribute; soil yourself on the carpet and the gods take you instead. Smilers are Urinos' Grinning
Ushers, and Hounds serve Skathoth. Farts are prayers to Skathoth. Each floor hides one page of scripture
(+25 XP). All text is in `src/lore/lore.ts`.

## RPG layer

- **XP** is earned on each clear: a floor bonus, bladder left to spare, and a bonus for never being spotted.
- **Level-ups** offer a choice of three perks (Iron Bladder, Marathoner, Steel Gut, Silent But Deadly,
  Sneaky Shoes, Quick Feet, Scavenger). XP, level, and perks last the whole run.
- **Items** lie around each floor, mostly in dead ends. Your inventory carries between floors; on a
  retry it's restored to what you had when you started that floor.

## Layout

```
src/
  config.ts            tunables + LEVELS table (getLevelDef escalates past the list)
  core/                Game state machine, Input, OverShoulderCamera
  world/               Grid, MazeGenerator, Level (geometry, lights, toilet), Pickups, props
  entities/            Player, Creature AI, creatureTypes registry, low-poly models
  render/              PS1Renderer post pass, psxMaterial shader patch, textures
  systems/Bladder.ts   the timer
  systems/Gut.ts       fart boost + gut pressure
  rpg/                 Progression (XP/levels), perks registry, items registry, Inventory, Stats
  audio/AudioSystem.ts procedural WebAudio
  ui/HUD.ts            HUD + overlays
```

## Extending

- **New level**: add an entry to `LEVELS` in `src/config.ts` (size, rooms, loops,
  light density, bladder slack, creature spawns).
- **New creature**: add a `CreatureDef` to `CREATURE_TYPES` in
  `src/entities/creatureTypes.ts` with its stats and a model builder, then reference
  its id from a level's `creatures` list.
- **New perk**: add a `PerkDef` to `PERKS` in `src/rpg/perks.ts`; it modifies `PlayerStats`.
- **New item**: add an entry to `ITEMS` in `src/rpg/items.ts` (effect, hotkey, spawn weight, model).
- **New texture / look**: add a generator in `src/render/textures.ts`; PS1 feel is
  controlled by `RENDER` in `src/config.ts`.

## Collectibles & secrets

Progress below is saved in the browser (localStorage) and survives between runs.

- **Toilet Codex** — each floor's goal is one of several thrones (Porcelain, Golden Throne of Urinos, squat pit, urinal trough, porta-potty, janitor's bucket...). Using one for the first time adds it to the Codex. Press **C** on the title screen to view it. Add new ones in `src/world/toiletTypes.ts`.
- **Golden Door shrines** — some floors hide a dead end behind a wall you can walk straight through (look for wallpaper that glows a little more golden). Inside: a scripture page, sanctuary from creatures, and a bargain with the idol of Urinos (`src/rpg/shrine.ts`). Chance per floor is `SECRETS.shrineChance` in `src/config.ts`.
- **The Final Verse** — read all 10 scripture pages in one run and the next toilet leads to a hidden floor, *The Twin Thrones* (`SECRET_FLOOR`), with the true ending.

## Break Room, classes & curses

Clicking the title opens **the Break Room**, the only screen between runs:

- **Toilet paper** is earned on every cleared floor (more for better grades and deeper floors) and is kept even when you lose.
- **Pilgrim** — pick a class. Office Worker is free; the Intern, Janitor and Prophet are unlocked with toilet paper (`src/meta/classes.ts`).
- **Upgrades** — small permanent buffs bought with toilet paper (`src/meta/upgrades.ts`).
- **Curses** — optional handicaps; each active one adds +50% score and toilet paper (`src/meta/curses.ts`).

Each cleared floor gets a letter grade (S–D) from bladder left and stealth, scaled by depth and curses (`src/meta/score.ts`). The best run score is shown on the title screen.
