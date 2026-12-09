# Test report

Date: 2026-12-09. Branch `fix/v0.5.3-game-recovery`. Machine: Linux, Node 24.19, Google Chrome (system), **software WebGL (SwiftShader)** — no GPU run exists. Command: `npm run verify`.

## Results (executed)
| Suite | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm run build` | pass (4.2 s; main chunk 4.7 MB) |
| `npm test` (41 tests in `tests/unit` + `tests/integration`: 35 simulation/profile/asset + 6 crosshair) | 41 pass / 0 fail. Simulation part: Includes 6 full Dust matches (FFA+TDM × easy/intermediate/hard) and 6 full Metro matches, profile/persistence, input-interrupt, cosmetic-vs-authority tests |
| `npm run test:e2e` (23 browser tests: boot 3, gameplay 11, crosshair 7, lab/package 2) | 23 pass / 0 fail (a test may report skipped); gameplay file also passed 3 consecutive isolated runs |
| `npm run assets:check` | pass (134 files) |
| `tools/phase053/check-browser.mjs` with `RIFT_BROWSER_COMPLETE=1`, Metro FFA and TDM | Both reached the results screen (FFA: "Flint [AI] · Score limit reached"; TDM: "BLUE 3 / RED 1 · Score limit reached"). 0 page errors, 0 failed same-origin requests, 0 external requests. Deploy→first frame 6.9–7.4 s on SwiftShader |

## Browser e2e coverage (tests/e2e)
Menu boots with zero console errors/failed requests · `file://` shows explanation (and baseline `file://` was observed dead before the fix) · failed game script is reported · match starts on Metro with RIFT AR-01 · crosshair visible and centered (±1.5 px) · W/S/A/D move in correct, opposite directions · sprint faster than walk and reports `Sprint` · mouse look while moving (yaw and position both change) · firing while moving (ammo drops, movement continues) · reload refills · Q switches item and back · pause freezes sim ticks, resume restarts · window blur stops held movement · whole session error-free.

## Crosshair (added 2026-12-09)
Unit: sanitizing/clamping, exact centering and symmetry for all legal settings, bounds inside canvas, outline/dot toggles, spread rules (reduced motion = 0), persistence incl. corrupt/blocked storage and migration from the old reticle. Browser: live preview updates for gap/length/thickness/color/outline/dot, survives reload, HUD matches saved style and is centered with `pointer-events:none`, animated mode widens while sprinting and settles, reset works. Visually inspected in real engine screenshots (outline readable on both light and dark halves of the preview and in-game). Not tested: contrast over every map background, pointer-lock play, touch.

Regression guard (2026-12-09): the firing e2e test asserts the reticle's computed `filter` is `none` whenever the per-shot `fx` state is active. I confirmed it fails when the CSS fix is removed (a glow had leaked back in during the crosshair rewrite, caught in review) and passes with it.

## Not covered (do not read as passed)
Jump, crouch, slide in browser (sim only) · pointer-lock look · respawn and rematch in browser · username/skin/settings persistence across reload in browser (sim covers storage logic) · equipment/character attachment and texture correctness (no visual assertion) · crosshair contrast on bright/dark backgrounds · scoreboard (Tab) · Easy/Intermediate/Hard bots in browser (sim only) · Station and Dust in e2e (manually started once each in the repro, not asserted) · Firefox/WebKit/mobile · real-GPU behavior and performance · human feel · CI on GitHub.

## Caveats
- A flaky position-dependent failure was found and fixed in the tests (not the game): after the strafe tests the player could sit beside a parked car and be blocked while walking forward. Forward-movement tests now retreat to the open spawn end first. Diagnostics (alive/hp/motion/position per window) are printed on failure.
- Under SwiftShader a frame takes ~1 s, so the simulation advances slowly in wall time; assertions use sim ticks. The bot can kill the player mid-measure; helpers retry (and the blur test reports itself as **skipped** (`t.skip`) if the sample is invalid, so it can never count as a pass without a measurement).
- The e2e tests were run once as a final pass; earlier iterations failed on two test-design errors (retry sweep netting zero yaw; per-tick sprint comparison hitting geometry), both fixed in the tests after confirming movement itself was correct. No game code was changed to satisfy tests.
