# The Bathrooms

A PS1-style browser maze game about the oldest survival horror problem of all: you really need a bathroom.

Explore procedurally generated yellow halls, follow the WC arrows, manage your bladder and shart risk, grab supplies, and reach a working toilet before the pressure wins.

- Over-the-shoulder third-person camera
- Retro PS1 rendering: low internal resolution, vertex snapping, affine textures, dithering, and 15-bit color
- Procedurally generated mazes, textures, models, and audio — no external assets
- Bladder pressure, sprint stamina, fart-boost risk, pickups, XP, perks, and escalating floors
- Runs as a static web build

![Title screen](docs/screenshots/title.png)

![Gameplay](docs/screenshots/gameplay.png)

## Play

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static build in dist/, host anywhere
```

| Input | Action |
| --- | --- |
| WASD / arrow up/down | Move (A/D strafe) |
| Mouse (click to lock) / arrow left/right | Look / turn |
| Shift | Sprint; fills the bladder faster |
| F | Fart boost: a loud burst of speed that builds shart risk |
| 1 / 2 / 3 | Use Energy Drink / Antacid / Water Bottle |
| P / Esc | Pause |

Adult Diapers are passive and automatically save you from one full accident.

## Game systems

- **Bladder:** constantly fills and fills faster while sprinting. At 100%, the run is over unless a diaper saves you.
- **Shart risk:** fart boosts are fast and loud. Chain too many and the run ends badly.
- **Creatures:** Smilers track by sight; Hounds track sound. Sprinting and farting make you easier to find.
- **Items:** energy drinks restore sprinting, antacid reduces shart risk, water reduces bladder pressure, and diapers catch one accident.
- **Progression:** clearing floors earns XP. Level-ups offer perks such as Iron Bladder, Marathoner, Steel Gut, Sneaky Shoes, Quick Feet, and Scavenger.
- **Bathrooms:** later floors can end at different fixtures, including porcelain toilets, squat toilets, urinal troughs, porta-potties, and the deeply questionable janitor's bucket.

## Project layout

```
src/
  config.ts            tunables + LEVELS table
  core/                game state machine, input, camera
  world/               maze generation, geometry, pickups, bathroom fixtures
  entities/            player, creature AI, creature models
  render/              PS1 post-processing and procedural textures
  systems/             bladder and gut pressure mechanics
  rpg/                 XP, perks, inventory, items
  audio/               procedural WebAudio synthesis
  ui/                  HUD and overlays
```

## Support

If you enjoy the game, you can optionally [tip probablyricky on Ko-fi](https://ko-fi.com/probablyricky).

## Verification

```bash
npm run typecheck
npm run build
```
