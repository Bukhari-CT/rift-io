# Architecture

## Current structure (v0.5.3 + recovery fixes)
Flat Vite app, grouped by milestone. Two entry points:
- `play.html` → `src/phase05/main.ts`: the game (menu, match loop, HUD, settings, hangar).
- `index.html` → `src/main.ts`: legacy asset-review lab. Retained, not extended.

| Area | Files |
|---|---|
| Simulation (deterministic, renderer-independent) | `src/phase05/sim.ts`, `src/phase04/movement.ts` |
| Input | `src/phase05/input.ts` |
| Rendering, lighting, actors, viewmodel | `src/phase05/render.ts`, `src/phase05/rig.ts`, `src/phase05/arenaArt.ts` |
| Audio | `src/phase05/audio.ts` |
| Profile, operators, equipment catalog, hangar UI | `src/phase052/profile.ts`, `operator.ts`, `hangar.ts` |
| Maps (GLB + JSON layout/collision) | `public/phase04` (Dust), `public/phase052/station`, `public/phase053/metro` |
| Boot diagnostics | `public/boot-guard.js` (classic script; runs even on `file://`) |

`render.ts` (~310 dense lines), `sim.ts` (~510) and `phase05/main.ts` (~220) are monolithic; extract when touching them.

## Target structure
`apps/client` (game), `packages/shared` (types/config), `apps/server` only when real multiplayer begins. Migrate one move per commit with `npm run verify` between moves. **Not started**: it was deferred until the git baseline and browser regression suite existed (they now do).

## Build and test
Vite 8 + TypeScript 7 (`tsc --noEmit` gate). Unit/sim tests: `node --test` (35 tests). Browser tests: `playwright-core` driving system Chrome (`tests/e2e`). CI: `.github/workflows/ci.yml` (not yet run on GitHub).

## Dependency decisions
Runtime: `@babylonjs/core` + `@babylonjs/loaders` 9.38.1 only. Dev: `vite`, `typescript`, `playwright-core` (added 2026-12-09 for e2e; Apache-2.0; browsers are not downloaded, system Chrome is used).

Evaluated, **not adopted** (see `RIFT-v0.5.3-Toolchain-Review.md` in the owner's workspace for the evidence trail): Rapier (WASM, would change collision feel), Yuka (bots already implemented and tested), Howler (current audio works), Tween.js (Babylon animation suffices), Recast (revisit only if Metro navigation fails). Vitest: not adopted; `node:test` already runs the sim suite and adding a second runner has no benefit yet. glTF Transform/meshoptimizer/Khronos validator: offline tools only.

## Decisions log
- 2026-12-09: `FPP-RIFT` verified byte-identical to `RIFT-v0.5.3-Metro-Editable-Source.zip`; imported as the git baseline (`baseline/v0.5.3-import`). Rebuilt `dist/` verified byte-identical to the shipped `RIFT-v0.5.3-Metro-Offline/dist`.
- 2026-12-09: plain git (no LFS). Largest tracked file 18.9 MB, repo ~108 MB.
