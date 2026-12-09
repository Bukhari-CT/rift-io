# Known issues

Status as of 2026-12-09, branch `fix/v0.5.3-game-recovery`. "Verified" means observed in a real browser session this date.

## Defects
| # | Issue | Status |
|---|---|---|
| 1 | Opening `dist/play.html` by double-click (`file://`) left a visible but dead menu with no explanation (ES modules blocked by CORS). The v0.5.3 notes say not to do this, but nothing told the user. | **Fixed**: boot guard shows an explanation and the launcher command. Covered by e2e. |
| 2 | Silent failure if the game script fails to load or throws before boot. | **Fixed** (same guard). Covered by e2e. |
| 3 | `/favicon.ico` 404 on every page load. | **Fixed** (inline favicon). |
| 5 | **Truncated release zips** in `v0.5.3 - Metro District playtest/` (inner Offline and Editable-Source zips cannot be opened; bundle zip fails inflate). Root-level zips are intact. | Cause of the owner's failure unconfirmed. Mitigated: launcher checks completeness. Still needed: ship a `SHA256SUMS` next to every release zip. Do not distribute the playtest-folder zips. |
| 6 | Metro collider for the parked car at x 1.18–3.86, z −14.4…−9.9 is 2.34 m tall; the rendered car is about 1.3 m (verified from GLB vertices). Players cannot see-over/hop it; it can also block a lane edge at x≈1.0. | Open, minor; revisit when Metro art is rebuilt. |
| 4 | `README-ARCHIVE.txt` says v0.5.2 / commit `080f8f5…`; stale. | Open (superseded by git history; delete when approved). |

## Quality problems (owner-reported, confirmed by screenshot)
- Metro District art is low-poly/blocky (Kenney kits: boxy cars, flat-shaded buildings), flat hazy lighting, little surface detail. Does not meet the commercial bar. Needs the visual-acceptance-gate street slice (directive §26).
- RIFT AR-01 and Phantom P9 are the only playable equipment; Viper X9 and Spectre X do not exist. Distinct high-quality models still to be sourced.
- Crosshair redesigned (2026-12-09, see CHANGELOG) with thickness/length/gap/outline/dot/color/opacity/static-or-animated and a live preview. Not yet verified on every map background or with pointer lock; hit-confirm marker (×) is unchanged from v0.5.3 and not redesigned. No camera-shake setting exists yet (reduced motion only).
- Viewmodel feel (recoil, sway, idle/walk/run, reload, jump/land) not yet audited against the owner's "static" complaint.

## Unverified / not covered
- No real-GPU run exists. All browser results are SwiftShader (≈1.1–1.5 s/frame), so **no FPS or frame-time claim can be made**.
- Pointer-lock mouse look is not covered by automation (headless uses the window-look fallback).
- Respawn flow, rematch, persistence across reload, and bot navigation are covered by the deterministic sim tests, not by the e2e suite. Full-match completion in a browser is covered by `tools/phase053/check-browser.mjs` (see `docs/TEST_REPORT.md`).
- Mobile/touch not tested. Firefox/WebKit not tested.
- CI workflow written but never executed on GitHub.

## Packaging
- `dist/` is 117 MB because the legacy review-lab-only assets (`public/phase01`, `phase02`, `models`, `previews`; ~57 MB, not referenced by `play.html` code) ship with the game; the game itself loads `phase03/recon.glb`, `phase04`, `phase05`, `phase051`, `phase052`, `phase053`. A game-only runtime package is not yet produced. The main JS chunk is 4.7 MB (1.03 MB gzip).
