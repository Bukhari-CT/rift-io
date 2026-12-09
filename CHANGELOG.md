# Changelog

## Unreleased (fix/v0.5.3-game-recovery)
- Fixed: `file://` and failed-startup now show an explanatory message instead of a dead menu (`public/boot-guard.js`).
- Fixed: `/favicon.ico` 404.
- Added: real-browser regression suite (`npm run test:e2e`), `npm run verify`, asset checksum manifest, CI workflow, project rules (`CLAUDE.md`, `.claude/rules/`, `AGENTS.md`), docs.
- Added: redesigned crosshair (`src/hud/crosshair.ts`): thickness, length, gap, outline, center dot, dot size, color, opacity, static/animated style, live preview in Settings, reset, persisted under `rift-crosshair-v1` (migrates color/opacity/dot from the old reticle; old size setting dropped). Crosshair is `pointer-events:none`.
- Changed: `public/`, `src/` and `tests/` reorganized by purpose (see `docs/ARCHITECTURE.md` for the old→new map). `npm run build` now ships the game only (dist 117 MB → 52 MB); `npm run build:full` keeps the review lab. The game footer no longer links to the lab page. Map catalog moved to `src/game/maps.ts`.
- Fixed: `tools/play-offline.py` refuses to serve an incomplete/truncated build and lists missing files.
- Repo: imported v0.5.3 editable source as git baseline `baseline/v0.5.3-import`.

## 0.5.3 (playtest, not a release)
Metro District street slice added to the existing game. See `docs/PHASE_053_METRO.md`.
