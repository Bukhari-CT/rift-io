---
description: Branching, commits, releases, and what must be approved before anything leaves this machine.
---
# Git workflow

- Branches: `main` (stable verified only), `develop`, `feature/<topic>`, `fix/<topic>`. Create only branches that match real work.
- Conventional commits (`fix:`, `feat:`, `refactor:`, `perf:`, `test:`, `docs:`, `chore:`). End commits with the attribution line the harness specifies.
- Tag only verified releases (`v0.5.4`). Never tag a broken build. Baseline/import tags use `baseline/*`.
- Never force-push or rewrite published history. Do not delete uncommitted user work. Do not initialize nested repositories.
- **Before any push/upload:** show the owner the file list, destination and visibility, then wait for approval. No remote is configured by default.
- Keep the repo light: no `node_modules/`, `dist/`, raw marketplace archives, old offline release zips, or secrets. Large masters live in external storage with a manifest entry (`docs/ASSET_ACQUISITION.md`). Do not enable paid LFS/storage without approval.
