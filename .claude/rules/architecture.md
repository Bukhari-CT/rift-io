---
paths:
  - "src/**"
  - "apps/**"
  - "packages/**"
  - "vite.config.ts"
  - "tsconfig.json"
---
# Architecture

- **Current reality:** flat Vite app, code grouped by milestone (`src/phase04`, `src/phase05`, `src/phase052`). Entry points: `play.html` (game) and `index.html` (legacy review lab).
- **Target:** `apps/client` (game), `packages/shared` (types/config shared with a future server), `apps/server` only when real multiplayer starts. Do not create empty packages to match a diagram.
- Target client modules: core/engine init, game state, input, movement, camera, animation, equipment, characters, bots, game modes, match management, rendering, lighting, materials, maps, audio, HUD, menu, customization, profiles, settings, config, types, utils.
- Migrate incrementally: one move per commit; update imports and asset paths; run `npm run verify` after each; never break the running game for a tidy-up.
- Keep the simulation deterministic and renderer-independent. Cosmetic choices must not alter authority geometry, movement, bot RNG or match events (existing tests enforce this).
- One implementation per concern. Before writing a generic system (input, tweening, audio, nav, physics), check Babylon.js built-ins and maintained libraries; record decisions in `docs/ARCHITECTURE.md`.
- Load assets lazily per map/character. Never load every map at startup.
