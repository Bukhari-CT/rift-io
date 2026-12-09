# Development status

**Milestone:** v0.5.4 in progress. **Working baseline:** v0.5.3 Metro playtest + recovery fixes, branch `fix/v0.5.3-game-recovery`. **Not a release; nothing tagged stable.**
Updated 2026-12-09. Previous handoff text: `DEVELOPMENT_STATUS_v0.5.3_handoff.md`.

## Recovery finding (Phase A)
The owner reported v0.5.3 as "not working". What was actually reproduced:
- Source (`FPP-RIFT`) = v0.5.3 editable-source zip, byte-identical. Fresh `npm run build` = shipped offline `dist/`, byte-identical. No source/build drift.
- Typecheck passes; 35/35 sim tests pass; build passes.
- Over HTTP (dev server, `vite preview`-style static server, shipped `play-offline.py`) all three maps start a match in Chrome with no page errors.
- **Corrupt packages found:** in `v0.5.3 - Metro District playtest/` (the owner's playtest folder), the inner `RIFT-v0.5.3-Metro-Offline.zip` (15,859,712 B) and `RIFT-v0.5.3-Metro-Editable-Source.zip` (30,998,528 B) are **truncated and cannot be opened** (`unzip -t`: no central directory); both sizes are exact multiples of 65,536 and far smaller than the intact 85 MB root-level zips. The bundle `v0.5.3 - Metro District playtest.zip` itself fails inflate on its inner Offline zip. The root-level `RIFT-v0.5.3-Metro-Offline.zip` and `-Editable-Source.zip` pass `unzip -t`. A truncated package is a strong candidate for "v0.5.3 is broken" if that is what the owner extracted. Unconfirmed: I do not know which file the owner ran. `tools/play-offline.py` now refuses to serve an incomplete build with a clear list of missing files.
- **Reproduced failure:** opening `play.html` via `file://` (double-click) shows a menu that does nothing, with no message. Fixed with a boot guard. This is the only reproduced "broken" state; I cannot confirm it is what the owner hit. If the owner's failure is different (GPU, browser, OS), it is unreproduced and needs their console output.

## Done and verified (browser, software WebGL)
Boot, menu, match start on all 3 maps, forward/back/strafe, sprint, mouse look while moving, fire while moving, reload, weapon switch, pause/resume, blur releases input, crosshair centered/visible, no console errors, full FFA+TDM Metro matches reaching results (see TEST_REPORT).

## Crosshair (Phase D, partial)
Redesigned and verified (unit + browser + screenshots). Rest of Phase D (viewmodel animation profiles, camera-shake setting, new equipment models) not started.

## Foundation done
Git baseline + fix branch, `CLAUDE.md`, `AGENTS.md`, 10 path-scoped rules, `.gitignore`, asset checksum manifest, e2e suite, CI workflow (unrun), docs.

## Structure (2026-12-09)
`public/`, `src/` and `tests/` reorganized by responsibility; game package split from the review lab (117 → 52 MB). Verified: typecheck, build, 41 unit/integration, 23 browser tests, all three maps and both character quality tiers in a real browser, equipment fallback path, every lab section, dev server. `apps/client`/`packages/shared` split intentionally deferred (needs a server first).

## Not done
GitHub push (awaiting owner approval; no remote). Rendering/lighting audit and repair. Viewmodel animation work. New equipment models. New urban environment and visual gate. GPU performance measurement. Mobile/Firefox/WebKit testing. Game-only runtime package.

## Next
1. Owner reviews repo contents/destination/visibility for the private GitHub push.
2. Lighting/tone-mapping/color-space audit (code-only, no new assets).
3. Viewmodel recoil/sway profiles and camera-shake setting (crosshair is done).
4. Asset candidate list (Metro street slice, 2 equipment models) with real sources and licenses for owner sign-off.
