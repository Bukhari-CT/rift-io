# RIFT.io animation provenance

## Source assets

| Artist / release | Evidence & license | Acquisition / local source |
|---|---|---|
| Quaternius, Universal Animation Library, free Standard | [Publisher page](https://quaternius.com/packs/universalanimationlibrary.html), [itch distribution](https://quaternius.itch.io/universal-animation-library), and packaged `assets/motion/UAL1_LICENSE.txt`: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) | In-place `assets/motion/UAL1_Standard.glb`, 43 embedded actions, 65 source joints; the 15,904,933-byte ZIP SHA-256 is `cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724`. |
| Quaternius, Universal Animation Library 2, free Standard | [Publisher page](https://quaternius.com/packs/universalanimationlibrary2.html), [itch distribution](https://quaternius.itch.io/universal-animation-library-2), and packaged `assets/motion/UAL2_LICENSE.txt`: CC0 1.0 Universal | In-place `assets/motion/UAL2_Standard.glb`, 43 embedded actions, the same 65-joint rig; the 18,735,003-byte ZIP SHA-256 is `4008ea208a604773a2b2177d965f0f5d3195498b5bf838c3f5785d68e95f2a68`. |

The byte-for-byte archive downloads came from the [public Ludots mirror, pinned to commit fab331e](https://github.com/MightyBubble/Ludots-Assets/tree/fab331eff1cb9c552c60399ea10186ef675cd460/animations). Each ZIP was checked against [the pinned manifest](https://github.com/MightyBubble/Ludots-Assets/blob/fab331eff1cb9c552c60399ea10186ef675cd460/manifest.animations.json), matched the declared file size and SHA-256 and contained Quaternius's agreement and README. The terms allow commercial use; optional credit is “Universal Animation Library by Quaternius (CC0).” No Pro, Source, or Adobe downloads are included. The publisher describes 120+ and 130+ library-wide clips; the actual free ZIPs contain 43 each, not the full paid libraries. These free packs did not contain a dedicated strafing or backward animation. Backward is a labeled reversed in-place walk cycle; retain original RECON authored clips for dedicated strafe/shoot/rig-specific first-person movements.

## Files and reproducibility

- `assets/motion/pack_motion.py`: produces a skeleton-only glTF with 25 authored/derived motions by trimming source clips, removing redundant bind-equivalent tracks, and deduplicating binary data. `rift-ual-motion.glb` is **828,780 bytes** uncompressed; no geometry, textures or skin data. This is the asset-selection bank, not a drop-in retarget for an arbitrary rig. `motion-manifest.json` maps each alias to original source action. Whole-body clips that depict fictional equipment motion are game animation only; this pack does not include weapon meshes.
- `assets/motion/retarget_recon.py`: samples compatible selected clips at 24 Hz and uses model-space swing/twist and parent transforms to retarget 19 animated joints (plus root node) to the local RECON GLB. Transfer uses model-space right/left rather than the source labels. Hips only preserve lateral/vertical movement; gameplay still drives root and forward movement.
- `assets/motion/recon-retargeted-motion.glb` is an **animation-only** overlay for this rig, **292,192 bytes**, 20 `UAL_*` clips. It includes idle, walk, backward, run, sprint, crouch, jump, land, roll, slide, mantle, recovery, hits, defeat and victory. Keep this file available as a separate optional source; do not silently replace the authored catalogue or 1P viewmodel actions. A web loader must apply the imported animation clips to the existing RECON joint targets, not render the skeleton scene as a visible mesh.
- `assets/motion/verify_recon_motion.py`: validates exact joint local bind, parents, timeline monotonicity, finite values, quaternion norms and in-place forward hips; remaps track indices into a disposable QA model without changing the character owner’s production GLB.
- Source GLBs and the QA model are not part of `public/` and should not be downloaded by players. Generated partial/thumbnail materials are internal QA and not production assets.

```sh
python3 assets/motion/pack_motion.py
# NumPy + SciPy required for only this offline production step.
python3 assets/motion/retarget_recon.py
python3 assets/motion/verify_recon_motion.py /tmp/recon-qa.glb
blender -b -t 2 -P assets/motion/qa_blender.py -- /tmp/recon-qa.glb /tmp/recon-qa
```

The retarget assumes the current RECON bind skeleton. Re-run the structural comparison after changing bind transforms or joint hierarchy. Clip transitions, advanced moves on contact surfaces, reload hand/attachment alignment, full weapon animation behavior, multiplayer prediction, and platform browser performance are separate acceptance tests; the source library alone does not establish any of them.

## Validation on the free Standard files and current RECON rig

- Binary QA passed for all 20 selected retargets and remapped all 20 channels per clip onto the character; the temporary merged model contains both the original catalogue and the UAL opt-in clips.
- Babylon.js 9.38.1 loaded the temporary merged GLB with its game loader and matched all 20 UAL groups to their target joints in a NullEngine. Repeat with `node assets/motion/qa_babylon.mjs /tmp/recon-qa.glb`.
- Blender 4.3.2 imported the active RECON skin and animated 20,460 skinned vertices. `assets/motion/qa/recon-motion-contact.jpg` shows sampled Idle, Walk, Run, Sprint, CrouchMove, Roll, Landing and Victory poses rendered on the current character. The pose review is not a full gameplay foot-contact test: full-body in-place roll has brief ground overlap at its inverted pose; keep it an overlay unless root-motion/capsule offsets and transitions are tuned.
