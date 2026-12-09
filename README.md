# RIFT.io

Competitive browser FPS in development (TypeScript · Babylon.js 9.38.1 · Vite 8). Target: commercial web release.

**Status (v0.5.3 + recovery fixes): offline playtest build.** You play against labeled AI bots on three maps (Metro District, RIFT Station, Dust Sector) in Free for All or Team Deathmatch. There is **no online multiplayer**. Art quality is not yet at the commercial bar; see `docs/KNOWN_ISSUES.md` and `docs/ROADMAP.md`.

## Quick start (Node 24, Google Chrome/Chromium)
```
npm ci
npm run dev          # http://127.0.0.1:5173/play.html
```
Production build and local play:
```
npm run build
npm run preview      # serves dist/ ; open /play.html
# or, for the standalone offline package: python3 tools/play-offline.py
```
Do **not** open `dist/play.html` by double-click (`file://`): browsers block the game scripts. The page now says so instead of failing silently.

## Commands
| Command | What it does |
|---|---|
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build:full` | Same as build plus the legacy review lab (`index.html`, `public/lab/`) |
| `npm test` | 41 tests (node:test): deterministic simulation incl. full Metro/Dust matches for FFA/TDM × 3 bot levels, plus crosshair logic |
| `npm run test:e2e` | Real-browser regression in Chrome (needs `npm run build`): boot, file:// guard, movement, sprint, look, fire, reload, switch, pause, blur, crosshair settings/preview/HUD (23 tests incl. lab). Software WebGL by default; `RIFT_GPU=1` for real GPU, `RIFT_HEADED=1` to watch, `CHROMIUM=…` to pick a browser |
| `npm run verify` | typecheck + build + unit + e2e |
| `npm run assets:check` | verify `assets/manifests/runtime-assets.json` checksums are current |

Results and what is not covered: `docs/TEST_REPORT.md`.

## Assets
Runtime assets are in `public/` (tracked, ~110 MB). Archival masters (Blender files, creator ZIPs, old offline builds) are not in git; see `docs/ASSET_ACQUISITION.md`. Licenses and credits: `docs/ASSET_LICENSES.md`, `public/*/credits.txt`. One equipment derivative is CC BY-SA 4.0.

## Contributing
Branch from `develop`/`main` as `feature/*` or `fix/*`, conventional commits, run `npm run verify`, update docs. Rules for humans and agents: `CLAUDE.md`, `AGENTS.md`, `.claude/rules/`.

## Repository layout
```
src/          game · sim · input · render · audio · hud · profile · characters · menu · lab
public/       maps/ characters/ equipment/ credits/ (shipped) · lab/ (review lab only, not shipped)
tests/        unit/ · integration/ · e2e/
tools/        launchers, asset pipeline scripts, browser audits
assets/       manifests (checksums); sources live outside git
docs/         architecture (with old→new path table), status, issues, reports, asset docs
.claude/rules path-scoped development rules
```
Legacy asset-review lab: `index.html` (previous README: `docs/LEGACY_README_v0.5.2.md`).

## Known limitations
No GPU performance data, no pointer-lock automation, art below target, two equipment items only, CI unverified, mobile untested. Full list: `docs/KNOWN_ISSUES.md`.
