# RIFT.io — project rules for Claude Code

Competitive browser FPS (TypeScript, Babylon.js 9.38.1, Vite 8). Offline bot matches only; **no real multiplayer exists**. Target: commercial-quality web release. Quality of what actually plays beats feature count.

## Commands (tested; Node 24)
- `npm ci` · `npm run dev` · `npm run build` · `npm run preview`
- `npm run build:full` (game + legacy review lab; plain `build` ships the game only)
- `npm run typecheck` · `npm test` (unit + integration, node:test) · `npm run test:e2e` (real Chrome via playwright-core; needs `npm run build` first)
- `npm run verify` = typecheck + build + unit + e2e. Run it before claiming anything works.
- Never open `dist/play.html` via `file://`; serve it (`python3 tools/play-offline.py`, or `npm run preview`).

## Non-negotiable
1. Never claim a feature works, or a build works, without running it in a real browser session. Compiling is not evidence.
2. Never fabricate test results, performance numbers, screenshots or asset provenance. Report failures and skipped checks plainly.
3. Software WebGL (SwiftShader) results are not GPU results. Always label which renderer ran. No FPS claims without before/after data.
4. Do not hide, delete or regress working features to get a green build. Do not suppress errors.
5. No fake multiplayer; bots are always labeled AI. No placeholder or primitive art as final artwork.
6. No unlicensed, ripped, or purchased assets. Record source+license+checksum for every asset (see `.claude/rules/licensing.md`).
7. Do not push, publish, upload, tag a release, or enable paid services without the owner's explicit approval after showing what will be sent.
8. Do not delete user files or rewrite git history; never force-push.

## Workflow
- Source of truth is this repo. Version history = git branches/tags, not copied folders or zips.
- Branches: `main` (verified releases only), `develop`, `feature/*`, `fix/*`. Conventional commits.
- A feature is done only when: integrated in the real game, typechecks, relevant tests pass, works in a browser session, no regression, docs updated, limitations recorded in `docs/KNOWN_ISSUES.md`.
- Update `docs/DEVELOPMENT_STATUS.md` after meaningful changes.

## Where things are
- Detailed rules load by path from `.claude/rules/` (architecture, code-quality, gameplay, asset-quality, rendering, ui-ux, performance, testing, git-workflow, licensing).
- Layout, status, known issues: `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT_STATUS.md`, `docs/KNOWN_ISSUES.md`, `docs/TEST_REPORT.md`.
- Other agents: `AGENTS.md`.
