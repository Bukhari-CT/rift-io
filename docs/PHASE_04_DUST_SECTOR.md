# RIFT.io v0.4 — Dust Sector playable foundation

**Status:** private, local, non-combat first-person traversal and asset review. RECON v0.3 was conditionally approved for this first gameplay integration; the customization GLB and all earlier release archives are untouched. There is no multiplayer service, matchmaking, real bot opponent, arena combat or public playtest in this milestone.

## Try it

Open the existing private Asset Review Lab at **Phase 0.4 → Load playable section → Enter Dust Sector**. Click the play viewport for pointer lock; Escape releases it. Drag to look if pointer lock is not granted. Follow the yard, enter the shaded Archive, and climb the eastern gantry. Face each survey marker up close and press **E**; the HUD updates to one, two and three registered sectors. The examples are fictional scanner interactions. No real weapon behavior is implemented.

- **WASD/arrows:** move; **Shift:** sprint; **C/Ctrl:** crouch; crouch while sprinting to slide; **Space:** jump.
- **Right mouse/F:** aim the scanner; **I:** inspect; **R:** replace the fictional energy cell visually; **Q:** switch scanner mode. FOV, look speed and reduced-sway controls are available. Touch controls exist, but mobile comfort and real-device frame rate have not been signed off.
- **Show animated team references** is off by default. The opt-in controlled Blue/Red pair is not a player or a bot. Use the 5/10/20/30 m selector from the spawn point; the UI reports actual slant-range distances. Explore all three arena light presets. Shorter ranges make the glyphs clearer; do not infer human recognition in a moving match from these fixed captures.
- The enabled first-person controller uses the same source rig and animation mixer throughout. Ten authored moves: Idle, Walk, Sprint, Aim, Recharge/Reload, Switch, Inspect, Jump, Land and Slide. Crouch reduces the player's eye height and uses the transition/movement rig; there is no separate Crouch named asset take.
- Three explicit scan targets, compact indoor/exterior route, two occupiable interiors, a nine-step service gantry (0.18 m maximum riser, 1.62 m deck), yard cover, permanently parked vehicles, roof utilities and recognizable tower/crane landmarks. No complete competitive map is implied.

## Model and browser data

| Item | Measured v0.4 |
|---|---:|
| Dust Sector | 33,284 triangles; 85 glTF meshes / 91 primitives; 16 materials; 6,856,464 bytes |
| Dust Sector collision | 62 explicit stage bounds/wall/prop/step collision solids |
| First-person scanner, gloves and sleeves | 7,462 triangles; 10 glTF meshes; 6 materials; 50 joints; 10 actions; 3,476,880 bytes |
| Base RECON (unchanged) | 51,273 triangles; 87 joints; 12 actions; 5,784,244 bytes |
| First-person environment + rig + optional base RECON | 16,117,588 GLB bytes on disk, before HTTP encoding; optional RECON is loaded only for the reference feature |
| Tested helmet-only RECON LOD | 35,353 triangles (−31.1%); 5,143,392 bytes (−11.1%); not enabled in live runtime |

The imported Danly sleeves/gloves retain the professional topology, original UVs, normal/roughness and finger rig; the scanner is an authored textured bobjh prop. The WRAD comparison was actually imported and rendered, but did not match this project's graphite clothing direction. Do not confuse newly authored animation with an acquired motion pack: all ten first-person takes were built in Blender on the adapted rig; the established Quaternius RECON motion bank remains third-person only. The visual animation review is 109 actual rendered sample frames, delivered as a nine-second 24 fps MP4 with duplicate frames. It is not a recording of a live gameplay frame rate. Pouch, wrist and sleeve clipping through real mouse movement and camera clearance are further device QA concerns, not claims of complete coverage.

## Optimization and limitations

The reference LOD uses meshoptimizer 0.22.0 (MIT), preserving UV borders and normal/UV attributes. It reduces only the Danly helmet/headset submesh: 26,532 → 10,612 triangles. 773 of 779 GLB buffer views, and all node, skin, clip, material and texture definitions outside that geometry operation, remain byte-identical. Team identifiers and skinned fabric geometry are not simplified. This is an opt-in test artifact and not a runtime LOD switch. Near-visor readability and transition pop must be tested on hardware before shipping it.

The first-person hands and arena use embedded standard browser images. No KTX2 runtime decoder/encoder path was signed off or shipped. Browser-view and movement checks are WebGL software evidence, not a physical GPU or network performance pass. Relative mesh/bandwidth measurements are useful; no demand, monetization or frame-rate claim follows from them. The first serious title-scale performance pass should measure a small physical desktop and a representative mobile device with memory, cold load, p95 frame time, and a full-screen team recognition trial.

## Rebuild and archive

Archives are private and separate: **Source and Evidence**, **Arena Input Assets**, and **Offline Review Build**. Source contains packed Blender masters, editable camera-space rig scripts, the Babylon app, GLBs, release evidence, metadata, checksums and licensing. The creator model ZIPs or their local derivative maps live in the input archive. Older milestones and original Danly model archives remain in the RIFT.io Drive folder. Extract the Offline Review Build into the extracted `v0.4/review-app` directory and run `python3 tools/start-review.py` there. Source uses `npm ci`, then `npm test` and `npm run build`. The offline bundle is the full private review lab including prior phases, not a CrazyGames submission package.

The arena is built by `assets/phase04/arena/build_arena.py` from creator ZIPs and documented texture assets, using Blender 4.3.2. First-person provenance and export commands are in `assets/phase04/viewmodel/`. See `PHASE_04_MULTIPLAYER.md` for the server and queue design: public humans by default, separate opt-in bots and human-only ranked. There were no asset purchases or paid infrastructure.
