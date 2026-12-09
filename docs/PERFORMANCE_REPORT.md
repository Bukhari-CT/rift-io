# Performance report

**No hardware-GPU measurement has been taken.** Everything below ran on Chrome with software WebGL (SwiftShader) on a headless Linux machine; frame times (~1.1–1.5 s) reflect CPU rasterization, not the game's real performance. Do not read them as FPS targets.

## Scene complexity (renderer-independent), Metro FFA, 1280×720 viewport, 2026-12-09
| Map | Draw calls | Active meshes | Active indices |
|---|---:|---:|---:|
| Metro District | 991 | 105 | 388,779 |
| RIFT Station | 739 | 324 | 290,598 |
| Dust Sector | 1,459 | 152 | 332,118 |
(Observed at the spawn view in one run each; values vary with view direction.)

## Package size
`dist/` 117 MB (includes ~57 MB of review-lab-only assets: phase01, phase02, models, previews); main game JS chunk 4.7 MB (1.03 MB gzip); Metro arena GLB 6.6 MB; Station 8.1 MB; Dust 6.5 MB. Deploy-to-first-frame in the existing browser check was 6.9 s on SwiftShader (not representative).

## Needed
Real-GPU runs (average FPS, frame time, p95, draw calls, memory) on at least one desktop and one low-end device, before and after any optimization.
