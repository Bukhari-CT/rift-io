# Phase 0 capability and validation
## Actually exercised
- **Cloud browser:** opened Adobe Mixamo and observed its login controls plus its explicit WebGL-required notice. This browser does not provide WebGL to Mixamo; no Adobe sign-in, upload, DRMed download, or service account change was attempted. Signing in alone would not solve that prerequisite. Use the verified CC0 bank and Blender; if Adobe is required later, use an authorized WebGL-capable session and secure handoff, never password sharing.
- **Commercial asset download and archive handling:** acquired and extracted both Quaternius Standard CC0 packs and the documented Kenney/ambientCG materials. Archive hashes or exact provenance are recorded alongside the originals. Source and runtime GLBs are separated. The tool does not treat public visibility as a license.
- **Tooling:** Node 24.22.3, Python 3.12.16, Blender 4.3.2 and FFmpeg executed. Blender Python created, reimported, validated and rendered assets. Standard npm tooling and pinned Babylon.js bundled a separate review application. Native Chromium wrapper did not have a runnable binary here; a separate bundled Chromium with SwiftShader ran the isolated local WebGL regression fixture.
- **glTF checks and optimization:** checked embedded binary structure and texture references, slimmed CC0 motion data, normalized orientations and reviewed deformation in Blender. Asset-specific QA includes Khronos checks where noted. Browser inventory reports actual GLB bytes, primitives, triangles, textures and clips. No cloud-side Draco/KTX2 performance claim.
- **Babylon review:** isolated SW-WebGL fixture renders the three GLBs and verifies that team changes, kit toggles, orbit angle/zoom and animation scrubbing alter rendered pixels. The review lab also supports a clearly labeled no-WebGL gallery with actual renders and recordings. Screenshots in evidence/ are from real rendering, not concept art.
- **Git and collaboration:** separate RIFT.io repository, review app, documented workstreams, worker-created assets and source files. The Facility 09 project was not modified as part of this task.
## Interpretation of measurements
Read evidence/webgl-audit.json for measured median FPS, p95 frame time, sample count and active meshes. It describes isolated CPU SwiftShader on a 1440×950 test page (device scale 1) in the Standard profile, not FPS on a hardware GPU or in a complete game. Real-device, mobile, animation blend leading/trailing pose and game context budget approval are separate gates.
## Latest measurements
- recon: 12.8 FPS median · 169.7 ms p95 · 180 frames · 34 active meshes
- viewmodel: 12.9 FPS median · 172.0 ms p95 · 91 frames · 18 active meshes
- station: 8.3 FPS median · 514.6 ms p95 · 29 frames · 50 active meshes
- The station is slow in CPU software rendering, including warm-up frames. Test real target hardware and mobile before calling this a normal game budget.
- Managed browser fallback verified the Blue still, actual station image, first-person still, and 604×408 / 1.8-second motion metadata.
## Phase boundary
One station section and the four modular GLBs are delivered. Dust Sector and The Cage are planned scope only. Real game movement, weapon logic, network matches, and publication on a games platform were deliberately not started. The lab is for visual approval first.
