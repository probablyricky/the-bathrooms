# HOLD IT (ToiletGame)

PS1-style Backrooms maze survival game in the browser. TypeScript + Three.js + Vite, no external assets (everything procedural).

## Commands
- `npm install` — setup
- `npm run dev` — dev server on port 5173
- `npm run typecheck` — verification: must pass before committing
- `npm run build` — production build (runs typecheck first)

## Conventions
- Source in `src/` by concern: `core/` game state, `world/` maze gen, `entities/`, `render/` PS1 shaders, `systems/`, `rpg/`, `audio/`, `ui/`, `config/`
- No external art/audio assets — procedural generation is a design constraint
- Keep gameplay simple; the user prefers small, self-contained mechanics
