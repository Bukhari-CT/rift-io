# RIFT.io — Phase 0 asset review
This is the review lab, not a playable FPS. Open the private review URL if supplied. To open the included local build with Python 3, run:
```
python3 tools/start-review.py
```
On Windows use `py tools/start-review.py`. The script opens the bundled `dist/` on a loopback port. Desktop Chromium/Firefox with WebGL is recommended. If WebGL cannot initialize, the lab shows **actual Blender renders and motion clips** and hides controls it cannot honor.

## What's included
- **RECON:** production GLB, one 20-joint skin, modular pack / utilities / goggles, and 19 authored clips. Orbit or use Front / Side / Rear / ¾, change only team accents, toggle kit, play / pause / scrub. The separate documented CC0 retarget bank is a motion candidate library, not loaded by the shipping viewer.
- **First-person rig:** separate animated arm and glove model, seven clips, original fictional nonfunctional pulse equipment and a standalone prop GLB.
- **RIFT Station:** one reactor sector and four independent modules. Dust Sector and The Cage are sourcing/design notes only.
- **Evidence:** final production GLBs, pre-rendered PNGs and clips, tool provenance, asset statistics, a browser-rendered evidence folder, and source pipelines. No gameplay development or Adobe upload occurred.

## Build and validate
Use Node 24 and Python 3.10+:
```
npm ci
python3 tools/inventory.py
npm test
npm run build
```
Model construction uses Blender 4.3.2. Reproduction commands, sources, individual rights and any tool limitations are in docs/ASSET_LICENSES.md, the three asset provenance files, and docs/CAPABILITY_REPORT.md. Run the standalone renderer fixture after a build with Playwright Core available and `CHROMIUM` pointing at a compatible Chromium executable:
```
CHROMIUM=/path/to/chromium node tools/webgl-audit.mjs
```

## Phase 0.2 visual review
The lab now includes an evidence-backed production candidate panel with the original Danly Suit and adapted RECON, exact team material colors, review lighting and verified gear switches. The Phase 0 and 0.1 sections above are retained. See `docs/PHASE_02_RECON.md`, `public/phase02/credits.txt` and `assets/phase02/`. Candidate approval is separate from file, browser and animation validation.

## Phase 0.5 — Dust Sector offline matches

Open `play.html` from a local HTTP server or select **Play v0.5** in the lab. The v0.4
survey remains available under its existing anchor. In the distributed offline build,
run `python3 tools/play-offline.py` (Windows: `py tools/play-offline.py`); no account,
internet connection, npm install, or multiplayer server is needed for the extracted build.
WebGL and a keyboard/mouse are recommended. See `docs/PHASE_05.md` and the runtime Credits.

## v0.5.1 — corrective owner playtest

v0.5 is preserved separately and was rejected in the owner’s hands-on test.
v0.5.1 is a repair candidate, not an approved release. See
[repair notes](docs/PHASE_051.md), [public reference review](docs/PHASE_051_REFERENCES.md),
and the separate verification folder. No online mode, new map, operators, or progression were added.

## Phase 0.5.2 — Station, skins and the field profile

From the review lab choose **Play v0.5.2**. The offline launch procedure is unchanged:
extract the build and run python3 tools/play-offline.py (Windows: py tools/play-offline.py).
See DEVELOPMENT_STATUS.md and the accompanying QA report. Historic milestones remain archived;
production multiplayer is not implemented.
