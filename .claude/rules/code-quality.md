---
paths:
  - "src/**/*.ts"
  - "tools/**/*.mjs"
  - "tests/**"
---
# Code quality

- Strict TypeScript. No `any` without a comment saying why. Explicit interfaces for game state and config.
- Centralize tunables (speeds, timings, damage, UI sizes) in config modules; no magic numbers in logic.
- Small modules with one responsibility. Do not add to monolithic files (`render.ts`, `sim.ts`, `main.ts` are already large; extract when touching).
- No duplicate implementations. Remove dead code only after proving it is unused (grep + tests + build).
- Preserve behavior when refactoring; prove it with tests before and after.
- **Errors:** never swallow exceptions silently (`catch{}` needs a comment and is only for best-effort storage/audio). Surface initialization failures to the player and console with actionable text. A partially initialized scene must never enter gameplay. Missing assets fail gracefully with a clear message.
- **Lifecycle:** dispose scenes, meshes, materials, textures and event listeners you create. Handle blur, visibility change and interrupted input (existing handlers in `input.ts` are the pattern).
- No unnecessary dependencies. Exact-pin versions.
