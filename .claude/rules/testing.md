---
paths:
  - "tests/**"
  - "tools/**"
  - ".github/**"
---
# Testing

- `tests/unit/` (pure logic, asset file checks) and `tests/integration/` (full simulated matches): node:test, no browser. `tests/e2e/*.e2e.mjs`: real Chrome against `dist/` via `tests/e2e/harness.mjs`. Name test files by subject, not by milestone.
- Tests must be able to fail. No always-pass tests; no weakening assertions to turn red green; do not mark unexecuted tests as passed.
- Browser tests: account for WebGL availability and pointer-lock limits (headless uses the window-look fallback). Assert on sim ticks/state, not wall-clock timing. Label tests needing a physical GPU or a human.
- Coverage targets (track gaps in `docs/TEST_REPORT.md`): init, menu, asset loading, match start, all movement incl. simultaneous input, sprint/jump/crouch/slide, crosshair, equipment animation/switch/reload, attachments, textures, respawn, pause/resume, focus change, FFA/TDM, easy/intermediate/hard bots, scoreboard, results, rematch, username/skin/settings persistence, map collision, bot navigation, no browser errors.
- Run repeated full matches where the environment allows. State what was and was not executed.
