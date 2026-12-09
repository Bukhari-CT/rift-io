# RIFT.io v0.3: RECON polish and team readability

Candidate for review. The v0.2 professional Danly body, UVs, rig, fabric, gear and animation library remain the base. No new operator, first-person item, or playable arena is part of this release. Prior versions and creator archives are retained separately.

## What changed

- Recessed the front edge of the visor by about 22 mm in the rest-pose Blender geometry, reduced the goggle-like lower profile, folded the side rails into the helmet, and separated smoked cobalt glass, optical rim, satin shell and dark rubber. Kept the textured donor helmet and comms. Bright-environment testing exposed transparency in the inherited balaclava, now fixed without replacing the skinned mesh.
- Regraded the professional base-color maps by surface and retained the original UVs, texture detail and mapping. Graphite softshell and ripstop, darker composite armor and rubber, warmer glove surfaces, isolated metal hardware, and a lower-roughness coated optic. The grade is not a single color multiplier or all-over gloss.
- Added larger chest, shoulder, wrist, knee, helmet and rear ID surfaces; selected markings transfer interpolated weights from the underlying authored triangles. Neutral **#408499**, Blue **#2979FF**, Red **#FF354D** are material overrides of one shared model. The bulk of the outfit stays graphite. Optional Blue split bars and Red triangle appear on chest, outer shoulders and pack in the review app. They are off by default in generic GLB viewers; the app turns on the relevant group. This adds a non-color cue, not a guarantee of colorblind readability at all distances.
- Comparison and teams sheets use equal Blender lighting and cameras. The Babylon distance matrix uses uncropped matched perspective at 5, 10, 20 and 30 m, across bright desert, industrial and dark-futuristic test lighting. These are review fixtures, not completed levels. Native frames are included separately from the resized contact sheets; game recognition under motion, fog and clutter still needs playtesting. The fixed-position 809×575 image-space signal retained 29–37 opposite-hue pixels at 30 m (versus 1,161–1,224 at 5 m). The hue remains measurable, but do not rely on the chest glyph alone at 30 m. This is a pixel diagnostic, not a human recognition test.

## Technical specifications

| Metric | v0.2 | v0.3 |
|---|---:|---:|
| Triangles, all meshes | 48,497 | 51,273 |
| glTF meshes / primitives | 37 / 37 | 30 / 30 |
| glTF materials | 18 | 22 |
| Texture descriptors / distinct embedded images | 23 / 21 | 35 / 28 |
| GLB with all takes | 5,407,124 B | 5,784,244 B |
| Skins / joints / animation takes | 1 / 87 / 12 | 1 / 87 / 12 |

Runtime texture payload: 2,649,239 compressed image bytes. The unique-image RGBA8 estimate is 94.3 MiB before mipmaps, about 125.8 MiB with a full chain; these are calculations, not measured GPU allocations. Batching compatible identifier meshes reduced the number of glTF primitives; the color treatments do not duplicate the suit. A separate lower-poly test kept the authored chest shape-key mesh and trimmed 51,273 to 44,885 triangles (−12.5%). It was not enabled in the review build: deeper LOD reduction, transition QA and clothing deformation on that test are not signed off. An offline color-only JPEG trial saved at most 99,086 bytes on positively improving maps and does not save decoded VRAM. KTX2/Basis and matched-image quality assessment are recommended next; no GPU texture-compressed output is represented as approved or shipped.

## Animation

One unchanged skin, inverse bind matrices verified byte-for-byte and 87 exact local joint transforms. All twelve named takes are preserved. Every track matches v0.2 exactly except the Y values in Sprint's pelvis translation, where a smooth periodic lift fixes sole penetration. A Blender re-import measured 129 Sprint samples: worst robust sole height improved from −4.62 cm to −0.70 cm; worst single boot vertex improved from about −4.83 cm to −0.90 cm; samples under −2 cm fell from 17 to zero. No X/Z displacement was added. See dense reports for conventions and precision.

The Babylon review has bounded clip blending and an animation-only Jump → Air → Land demonstration with preview elevation. The inherited Air take expects capsule height and is not a complete gameplay controller. Strafe still uses the v0.2 authored retarget adaptation; Aim is a static pose. Browser sampled all 12 takes, plus weighted blend and interrupted blend. Blender audit reports measured skin deformation, not a collision simulation. Pouch, wrist, crouch and clothing clearance still need review in authored gameplay poses and contact with an actual character controller. No exaggerated claim of fully production-ready movement is made.

## Files and sources

- Animated neutral GLB SHA-256: `da2e39534c75e85b8cb2c50f1651a5bf853cdd123a4b5bd4db9f7bc7993b2c6b`.
- Editable packed Blender source starts neutral/rest pose. To edit symbols, unhide a named `IFF_Symbol_Blue_*` or `IFF_Symbol_Red_*` group. The downloadable GLB carries the 12 runtime takes. Blender source and motion scripts are separated deliberately.
- Sources: [Danly Military Tactical Suit](https://sketchfab.com/3d-models/military-tactical-suit-lowpolygameready-ef698ce36b1545a78ce592dd3db4c7ed) and [Danly Soldier Full Tactical Gear](https://sketchfab.com/3d-models/soldier-full-tactical-gear-lowpolygameready-850593a8c7114c188395ba1849a66eb9), both previously verified CC BY 4.0. Motion: [Quaternius Universal Animation Library 1 Standard](https://quaternius.com/packs/universalanimationlibrary.html), CC0, plus labeled original adaptation. UAL2 remains in the archive but is not needed to build v0.3. See `public/phase03/credits.txt` for attribution and exceptions. No unlicensed new marketplace content was added.
- Reproduction: `assets/phase03/polish.py` opens the v0.2 packed Blender source and writes a separate art assembly; `keep_takes.py` copies verified motion from the archived v0.2 runtime; `animation/mesh_contact.py` and `animation/ground_sprint.py` regenerate the checked Sprint correction. `render_studio.py` and `sheets.py` build review evidence from measured model files. Do not substitute conceptual artwork for a review render.

## Measured WebGL stress check

The isolated Babylon harness loaded the release GLB and exercised separately animated rigs (not copies of one pose). Headless Chromium WebGL 2 on CPU SwiftShader, 960×540, fixed 24 samples per trial, shared executor under load:

| Visible animated rigs | Median frame interval | Median throughput | Draw calls |
|---|---:|---:|---:|
| 1 | 250.0 ms | 4.00 fps | 29 |
| 4 | 850.0 ms | 1.18 fps | 116 |
| 8 | 2,100.0 ms | 0.48 fps | 232 |

That is evidence the multi-rig rendering path works, **not** a physical GPU, mobile, match, or production FPS result. Draw calls scale linearly in this test. Team-material reuse and mesh batching help, but do not solve the need for distance-based geometry, GPU texture compression and character animation cadence in an arena. The motion recording is real Babylon output: 84 sampled poses at 12 fps, delivered as a 7-second 24 fps MP4 with frame duplication.
