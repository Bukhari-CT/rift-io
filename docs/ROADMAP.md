# Roadmap (v0.5.4)

Order follows the directive: recovery → foundation → visual repair → first-person quality → urban environment → integration/perf → release. Nothing below is claimed done unless listed in `DEVELOPMENT_STATUS.md`.

- **A. Recovery** — done (see DEVELOPMENT_STATUS).
- **B. Foundation** — rules, git, docs, CI, e2e suite done; GitHub push awaits owner approval; folder restructure done (2026-12-09); `apps/client`/`packages/shared` split deferred until a server exists.
- **C. Rendering repair** — audit lighting/tone mapping/color space per map; fix washed-out look; Low/Med/High presets; verify with engine screenshots.
- **D. First-person** — ~~crosshair redesign with live preview~~ (done); per-item viewmodel animation profiles (recoil, sway, idle/walk/run, reload, switch, inspect, jump/land); reduced-motion + camera-shake settings; two distinct high-quality models first (needs owner-approved assets).
- **E. Urban environment** — candidate list with real links/licenses → owner sign-off → one polished street slice → visual gate → full Metro arena.
- **F. Integration/perf** — game-only runtime package, lazy per-map loading, measured on a real GPU.
- **G. Release** — full regression, recorded evidence, verified `v0.5.4` tag.
