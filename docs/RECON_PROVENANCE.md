# RECON character — provenance and hand-off

**Scope:** original RIFT.io third-person character, independently created for this project on December 8, 2026. No geometry, materials, textures, rig, motions, or props from Facility 09 were used. The supplied RIFT.io concept board guides the silhouette and restrained team markings; it is not embedded in the GLB or used as a rendered texture.

| Deliverable | Creator and source | Format and preparation | Rights |
| --- | --- | --- | --- |
| RECON body, rig, clothing and helmet | Original RIFT.io project artwork; `assets/recon/build_recon.py` | Blender procedural source → self-contained glTF 2.0 binary. Metres, Y-up, exported front +Z; 20-joint humanoid skin with weighted fabric and hard-gear weights. | No third-party source or attribution requirement. Created for use, modification and commercial distribution with the RIFT.io project. |
| Goggles, utility kit and pack | Original; mesh geometry generated in the same script, split into three skinned nodes | GLB scene nodes `recon_goggles`, `recon_util`, `recon_pack`, independently toggleable. The baseline body node is `recon_body`. | Same as above. |
| 19 baked in-place animation clips | Original keyed sequences in `assets/recon/build_recon.py`, not Mixamo | Baked GLB tracks. Shared skeleton, root shift authored for visual staging; no projectiles or physical machinery. Fast approximation of locomotion and gestures; no final game IK or state machine. | Same as above. Licensed Quaternius retarget work, if integrated separately by the motion author, has its own provenance. |
| Team and pose evidence | Blender rendered output using the authored GLB, not synthetic concept imagery | Transparent PNGs under `public/models/recon-*.png` and `assets/recon/rendered/`; evidence of asset/pose, not browser frame-rate evidence. | Same as above. |

## Automation and verification

From the RIFT.io root:

```sh
RIFT_RECON_RENDER=1 blender -b --factory-startup -t 2 --python assets/recon/build_recon.py
blender -b --factory-startup -t 2 --python assets/recon/verify_recon.py
```

- The first command generates `public/models/recon.glb` and actual neutral front/back/profile/three-quarter render PNGs. Omit the variable to skip stills.
- The second imports that exact shipped GLB into Blender, independently evaluates all 19 motion tracks on the skinned humanoid, validates modular node names, records measured bone displacements to `assets/recon/rendered/clip-motion-check.json`, and renders team and sampled action stills.
- To render an optional frame strip set `RIFT_RECON_PREVIEW_STRIP=1` on the verification command; the generated frames belong in `assets/recon/rendered/animation-strip`. Non-loop transitions such as Land, Hit and Defeat should be played once. Avoid blindly looping Defeat in gameplay.

Palette control: change only `recon_team_accent`: Neutral `#748891`, Blue `#2B85D8`, Red `#CC3949`. The cyan visor is a fixed separate material. Cosmetic tint is cosmetic only. Preserve the glTF conversion root when loading into a left-handed renderer.

Stock Blender 4.3.2 CPU builds and imports the asset pipeline. Action verification exercises the actual imported asset, not only compile success. GLB output contains scalar color materials and no external textures or runtime network dependencies. First-person arms/equipment, viewmodel clips, in-game transition balancing and real browser/GPU performance are outside this third-person asset hand-off.

Final verification: Khronos glTF Validator reported **0 errors / 0 warnings**. The texture-free all-in-one GLB measured 1,697,488 bytes, 32,692 triangles, 21 scalar materials, 4 skinned scene meshes and one 20-joint skin. Blender reimported the final container and confirmed actual joint displacement on all 19 authored clips. This is asset-level validation, not a claim of complete game readiness.

`assets/recon/rendered/recon-motion-review.mp4` is a six-second, 360 × 360, 15 fps sample sweep through Idle, Walk, Sprint, Crouch, Aim and Victory. Each segment samples one keyed clip across a one-second presentation slot, so playback speed is normalized for inspection. It was rendered from the imported skinned GLB, not generated concept art. The MP4 has 90 frames and passed full decode.
