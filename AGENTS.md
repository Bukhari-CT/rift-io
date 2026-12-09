# AGENTS.md — instructions for coding agents working on RIFT.io

Read `CLAUDE.md` first; it is the source of truth for rules. This file only adds what other agents need to get going.

## Setup and verification
```
npm ci
npm run verify      # typecheck + build + unit tests + real-browser tests
```
Browser tests need Google Chrome/Chromium (`CHROMIUM=/path/to/chrome` to override). They run on software WebGL by default (`RIFT_GPU=1` uses the real GPU, `RIFT_HEADED=1` shows the window). Frames are slow on software WebGL, so tests assert on simulation ticks, never on wall-clock FPS.

## Ground rules
- The game is `play.html` → `src/game/main.ts`. `index.html` → `src/lab/main.ts` is the legacy asset-review lab; keep it working (`npm run build:full`, covered by `tests/e2e/lab.e2e.mjs`) but do not extend it.
- Game rules live in the deterministic simulation (`src/sim/`). Rendering and input must not change simulation outcomes.
- Do not weaken or delete a test to make it pass. If a test is wrong, fix it and say why in the commit message.
- Do not add dependencies without evaluating license, size and maintenance and recording the decision in `docs/ARCHITECTURE.md`.
- Do not commit `node_modules/`, `dist/`, `.env`, raw marketplace archives, or `.blend` masters (see `.gitignore` and `docs/ASSET_ACQUISITION.md`).
- Never push to a remote or tag a release unless the owner has approved it in this session.
- Report honestly: say what you ran, what passed, what failed and what you did not test.
