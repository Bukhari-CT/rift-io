# RIFT.io v0.5.3 Metro District playtest

This is an integrated, playable street slice, not a complete v0.5.3 release. It uses the existing Babylon.js 9.38.1 / Vite application and match authority, and leaves RIFT Station and Dust Sector in the arena menu.

## Run

- Offline distribution: extract the whole ZIP, run `python3 tools/play-offline.py` (Windows: `py -3 tools/play-offline.py`), then open `http://127.0.0.1:41752/play.html` if a browser does not open. Do not double-click `play.html` directly; browser fetches require localhost.
- Pick **Metro District · street slice**, choose Free for All or Team Deathmatch, and deploy. All non-player participants are bots; this is not online multiplayer.
- Source distribution: Node 24, `npm ci`, `npm run build`, `npm test`. The toolchain does not add runtime dependencies. 
- Art rebuild: Python/Pillow `tools/phase053/prepare-surfaces.py ORIGINAL_TEXTURES RUNTIME_TEXTURES`; then `blender -b -t 3 -P tools/phase053/build-metro.py -- SUPPLIED_ARCHIVES RUNTIME_TEXTURES public/phase053/metro /absolute/path/Metro-District-Editable.blend`. The five expected original filenames and exact models are in the script and the asset manifest. Only open source production scripts authored for this project are run; no scripts from the downloaded asset packages are used.
- Browser script: `CHROMIUM=/path/to/chromium PLAYWRIGHT_MODULE=/path/to/playwright-core/index.mjs node tools/phase053/check-browser.mjs dist ./metro-browser-evidence`. Set `RIFT_BROWSER_COMPLETE=1` for match-results checks, `RIFT_SOFTWARE_WEBGL=1` for SwiftShader CI, `RIFT_BROWSER_MODES=ffa,tdm` to choose modes, or `RIFT_BROWSER_CLIP=1` for an optional canvas recording when the browser supports it.

## License and output

- Kenney City Kit Suburban 2.0, Car Kit 3.1, Commercial 2.1, Roads 2.2 and Modular Buildings 2.1, each CC0 1.0 as stated by the archive's included License.txt. [Creator's licensing guidance](https://kenney.nl/support). The editable scene packs their atlases; the runtime ships selected transformed/merged models as one GLB, not the full packs. 
- [Asphalt 012](https://ambientcg.com/view?id=Asphalt012) and [Paving Stones 092](https://ambientcg.com/view?id=PavingStones092), ambientCG CC0 1.0. Color and OpenGL normal maps are 1024²; derived roughness is 512². The original downloaded libraries are separate from the game.
- Runtime Metro arena: 6,874,228 bytes, about 3.96 MB gzipped, 24 meshes, 19 materials, 39,521 triangles and 11 embedded images. No new remote asset dependencies or optional decoders. Khronos validator: 0 errors and 0 warnings, with info-level exporter diagnostics.
- Blender uses the existing automated import/export pipeline. Existing creator licenses and model provenance remain in docs/ASSET_LICENSES.md and the separate baseline credits.

## Regression and limitations

The TypeScript and Vite production build passes, along with 35 automated Node tests, including six complete fixed-step Metro match simulations across FFA/TDM and Easy/Intermediate/Hard. A test caught an overlapping spawn and it was moved clear of its collider before the final build. Two Chromium browser runs reached actual score-limit results, one FFA and one TDM, following movement and pause/resume checks. Both had zero page or same-origin request errors and made no external requests. Local deployment to first live frame took 2.54 and 2.87 seconds. Browser evidence tests use Chromium software WebGL, not a physical GPU. Measured software-renderer stutters must not be interpreted as a hardware FPS target.

Not done: fully accessible interiors, final art and lighting, new equipment or animation overhaul, multiplayer, all acceptance-matrix browser rounds, mobile sign-off, hardware performance certification or independent player replay assessment. No public publishing, paid assets or infrastructure. Keep v0.5.2 as the comparison build. The delivered source archive is an editable snapshot, not a new independent Git history; merge only the documented Metro changes into the existing project.
