# HOLD IT

A tiny Backrooms-flavoured maze game for Chrome and Firefox. You no-clipped into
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
| F | fart boost: short burst of speed, but builds gut pressure. Chain them and you poop your pants. Farts are loud. |
| P / Esc | pause |

## Layout

```
src/
  config.ts            tunables + LEVELS table (getLevelDef escalates past the list)
  core/                Game state machine, Input, OverShoulderCamera
  world/               Grid, MazeGenerator, Level (geometry, lights, toilet), props
  entities/            Player, Creature AI, creatureTypes registry, low-poly models
  render/              PS1Renderer post pass, psxMaterial shader patch, textures
  systems/Bladder.ts   the timer
  systems/Gut.ts       fart boost + gut pressure
  audio/AudioSystem.ts procedural WebAudio
  ui/HUD.ts            HUD + overlays
```

## Extending

- **New level**: add an entry to `LEVELS` in `src/config.ts` (size, rooms, loops,
  light density, bladder slack, creature spawns).
- **New creature**: add a `CreatureDef` to `CREATURE_TYPES` in
  `src/entities/creatureTypes.ts` with its stats and a model builder, then reference
  its id from a level's `creatures` list.
- **New texture / look**: add a generator in `src/render/textures.ts`; PS1 feel is
  controlled by `RENDER` in `src/config.ts`.
