# RIFT Phase 0 · first-person viewmodel

This package is original commissioned project artwork, authored procedurally and by positioned mesh components in Blender. It contains no downloaded models, Mixamo data, trademarks, or existing firearm replicas. The pulse instrument is a fictional, solid-shell prop with visual charge indicators only. No functional mechanical parts or manufacturing reference are included. No paid asset, subscription, or external account was used for these assets.

| Asset | Source | Commercial provenance | Production metrics |
|---|---|---|---|
| RIFT first-person sleeves, articulated gloves, fictional pulse prop | `assets/viewmodel/build.py` and `assets/viewmodel/viewmodel.blend` | Original project artwork, no third-party asset license or attribution | `public/models/viewmodel-rift.glb`; 1,538,436 B; 16,748 triangles; 17 material primitives; one 20-bone skin |
| Standalone equipment | Exported from the above original mesh, skin stripped, presentation origin centered | Same as above | `public/models/viewmodel-pulse.glb`; 277,500 B; 3,644 triangles; 9 material primitives |
| Studio still | Blender Cycles CPU render of the same mesh | Same as above | `public/models/viewmodel-preview.png`; transparent 990×670, not a concept image |
| Charging motion evidence | Renders sampled after re-importing the exported GLB into Blender | Same as above | `assets/viewmodel/viewmodel-motion.mp4`; 604×408, 18 unique sampled frames with 30 fps video encoding |

**Coordinate convention:** Camera pivot at 0,0,0. Right-handed GLB uses +Y up, −Z forward. Main model rest bounds are approximately X −0.521 to 0.631, Y −0.725 to −0.039, Z −1.331 to 0.010. In Babylon's default left-handed scene let the glTF loader convert handedness; attach the imported asset roots together rather than moving the skinned mesh alone. Camera near plane approximately 0.02–0.05 for the visual asset review. Standalone equipment has no skin or animation.

**Animation group names and durations:** Idle 2.40 s, Walk 0.93 s, Sprint 0.57 s, Swap 1.10 s, Inspect 1.97 s, Charge 1.67 s, Aim 1.40 s. Idle/walk/sprint have loop-compatible sampled endpoints. Swap, Inspect, Charge and Aim are one-shots for review. Finger articulation, wrist and arm controls share the rig; separate in-game weapon and camera blend/IK systems are outside Phase 0.

**Reproducibility:** Blender 4.3.2. Run `blender -b -t 4 -P assets/viewmodel/build.py` from the project to generate optimized GLBs and still. `assets/viewmodel/render_motion.py` re-imports the GLB and renders frames into the directory from the `RIFT_FRAME_DIR` environment variable; use FFmpeg at 10 fps source sampling to assemble the preview. Blender's optional Draco library / denoiser was missing on the work computer; GLBs use standard uncompressed accessors, and true previews use Cycles CPU without denoising. The geometry budget was cut from 28,256 triangles by reducing bevel segments without removing the animation rig.

**Verification:** Both final GLBs returned zero errors and zero warnings with the [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator). `node assets/viewmodel/validate.mjs` imports both with Babylon.js 9.38.1 NullEngine and independently verifies all seven named animation groups produce distinct keyed poses. This verifies data, skin and playback, not measured GPU frame rate or tactile feel in a complete game. The transparent Blender still was visually inspected and revised to close the visible original glove/cuff gap.
