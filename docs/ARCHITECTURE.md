# Architecture

## Current structure
Single Vite app. Two entry points:
- `play.html` → `src/game/main.ts`: the game (menu, match loop, HUD, settings, hangar).
- `index.html` → `src/lab/main.ts`: legacy asset-review lab. Retained, not extended. **Not shipped** in `npm run build`; `npm run build:full` includes it.

```
src/
  game/        main.ts (entry, match loop, DOM wiring), maps.ts (map catalog), style.css
  sim/         sim.ts, movement.ts  — deterministic, renderer-independent authority
  input/       input.ts
  render/      render.ts, rig.ts (viewmodel + weapons), arenaArt.ts
  audio/       audio.ts
  hud/         crosshair.ts
  profile/     profile.ts           — guest profile, equipment catalog
  characters/  operator.ts          — operator skins/appearance
  menu/        hangar.ts            — operator + loadout previews
  lab/         legacy review lab (main, lab, candidates, phase02/03/04) + style.css
public/
  maps/{dust,station,metro}/   arena.glb, arena.json (layout + collision), cover/hero images, credits
  characters/                  recon.glb (full), recon-lod40.glb, actor-motion.json
  equipment/                   primary, secondary, world-* ; fallback/{first-person,world}/ legacy props
  credits/                     base credits
  lab/                         review-lab-only assets (~57 MB), excluded from the game package
  boot-guard.js                classic script: explains file:// and failed start-up
tests/   unit/ (pure logic, asset checks) · integration/ (full simulated matches) · e2e/ (real Chrome)
```
`render.ts` (~310 dense lines), `sim.ts` (~510) and `game/main.ts` (~220) are still monolithic; extract when touching them.

### Old → new paths (historic `docs/PHASE_*.md` use the old names)
| Old | New |
|---|---|
| `src/phase05/{main,sim,render,rig,arenaArt,audio,input,crosshair}.ts` | `src/game/main.ts`, `src/sim/sim.ts`, `src/render/…`, `src/audio/audio.ts`, `src/input/input.ts`, `src/hud/crosshair.ts` |
| `src/phase04/movement.ts` | `src/sim/movement.ts` |
| `src/phase052/{profile,operator,hangar}.ts` | `src/profile/profile.ts`, `src/characters/operator.ts`, `src/menu/hangar.ts` |
| `src/{main,lab,candidates,phase02,phase03,phase04}.ts` | `src/lab/…` |
| `public/phase04/arena.*` · `phase052/station/` · `phase053/metro/` | `public/maps/dust/` · `maps/station/` · `maps/metro/` |
| `public/phase03/recon.glb` · `phase05/recon-lod40.glb` | `public/characters/recon.glb` · `characters/recon-lod40.glb` |
| `public/phase052/equipment/` · `phase05/equipment/` · `phase051/equipment/` | `public/equipment/` · `equipment/fallback/first-person/` · `equipment/fallback/world/` |
| `public/{phase01,phase02,models,previews,asset-inventory.json}`, rest of `phase03/`, `phase04/` | `public/lab/…` |
| `tests/phase05-sim` · `phase051-sim` · `phase052-sim` · `phase053-metro` | `tests/integration/sim-core` · `sim-input` · `profile-and-modes` · `metro-sim` |
| `tests/{assets,phase03,phase04}.test.mjs` | `tests/unit/lab-models` · `recon-model` · `dust-assets` |

## Target structure
`apps/client` + `packages/shared` + `apps/server` is **deferred on purpose**: it only pays off when a server exists and shares the simulation. The `src/` folders above are the module boundaries that split would use (`sim/` → `packages/shared`, the rest → `apps/client`). Do it then, one move per commit, with `npm run verify` between moves.

## Build and test
Vite 8 + TypeScript 7 (`tsc --noEmit` gate). Unit + integration: `node --test` (41 tests). Browser: `playwright-core` driving system Chrome (`tests/e2e`, 23 tests). `npm run build` = game only, `npm run build:full` = game + lab. CI: `.github/workflows/ci.yml` (not yet run on GitHub).

## Dependency decisions
Runtime: `@babylonjs/core` + `@babylonjs/loaders` 9.38.1 only. Dev: `vite`, `typescript`, `@types/node` (types for `vite.config.ts`), `playwright-core` (added 2026-12-09 for e2e; Apache-2.0; browsers are not downloaded, system Chrome is used).

Evaluated, **not adopted** (see `RIFT-v0.5.3-Toolchain-Review.md` in the owner's workspace for the evidence trail): Rapier (WASM, would change collision feel), Yuka (bots already implemented and tested), Howler (current audio works), Tween.js (Babylon animation suffices), Recast (revisit only if Metro navigation fails). Vitest: not adopted; `node:test` already runs the sim suite and adding a second runner has no benefit yet. glTF Transform/meshoptimizer/Khronos validator: offline tools only.

## Decisions log
- 2026-12-09: `FPP-RIFT` verified byte-identical to `RIFT-v0.5.3-Metro-Editable-Source.zip`; imported as the git baseline (`baseline/v0.5.3-import`). Rebuilt `dist/` verified byte-identical to the shipped `RIFT-v0.5.3-Metro-Offline/dist`.
- 2026-12-09: plain git (no LFS). Largest tracked file 18.9 MB, repo ~108 MB.
- 2026-12-09: `public/` and `src/` reorganized by purpose; game package split from the review lab (`dist` 117 MB → 52 MB, measured with `du -sh dist`).
- 2026-12-09: `apps/client`/`packages/shared` split deferred until a server exists.
