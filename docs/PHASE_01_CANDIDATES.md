# RIFT.io Phase 0.1 — actual operator comparison

**Decision:** Evaluate DanlyVostok’s **Military Tactical Suit** as the first RECON body. Keep **Soldier Full Tactical Gear** as the visual reference for a layered helmet and vest. Do not advance BAMEN as a visual candidate. **None is final RECON.** No production styling, team variants on replacement bodies, motion retarget, or gameplay changes were made in this comparison.

All three original archives were downloaded from the owner’s Drive and retained unchanged outside the deployment. Each creator’s exact Sketchfab listing is linked in the comparison and in [asset credits](../public/phase01/CREDITS.txt). All three listings explicitly identify CC BY 4.0. Attribution and review changes are recorded. These are third-party creations; their authors do not endorse RIFT.io.

| Candidate | Measured from FBX import | Material read | Fit |
|---|---|---|---|
| Military Tactical Suit — DanlyVostok | 31,771 triangles; 15 mesh objects; 7 used materials; 87 imported joints | Real cloth folds and gear read well at character distance. Olive/tan, a cap and visible eyes are not the brief. 20 images after review export. | **Recommended body base.** Strong proportions and believable silhouette at under two-fifths the Full Gear geometry. Retain its cloth and pouches; replace the cap/headset look with an enclosed helmet and broad angular cyan visor. |
| Soldier Full Tactical Gear — DanlyVostok | 84,158 triangles; 23 mesh objects; 10 used materials; 113 imported joints | Most convincing supplied helmet, carrier and pouches. 23 embedded review images; muted olive and sunglasses rather than the enclosed RIFT silhouette. | **Visual benchmark / backup base.** If chosen, test reductions and topology on hardware before committing. Rear silhouette would still need an authored night-readable detail pass. |
| Military Soldier Rigged — BAMEN | 11,104 triangles; one mesh object; 11 scalar materials; 78 imported joints | No texture images packaged or bound. Smooth panels, exposed hands and an untextured sci-fi helmet show less detail than needed. | **Not a hero candidate.** Useful to compare rig and budget, but not a solution to the visual rejection. |

## Evidence and reproducibility

- **Blender:** Actual model renders, front, side, rear, and three-quarter, 600×600 Cycles CPU at 16 samples, using the evaluator’s orthographic framing and shared studio setup. No generated concept imagery shown as evidence. Some thumbnails show render grain because they are an evaluation pass, not final marketing renders.
- **Texture preparation:** Danly author-machine texture paths were rebound only to exact supplied local maps. Some roughness/metallic and embedded image roles were combined by normal glTF export. For BAMEN no external images were invented. Browser derivatives preserve source geometry and original aesthetic, export the evaluation/rest poses without animation, and downsize review maps. The raw models and texture archives remain unchanged. A compatible Blender import is not proof of good gameplay deformation.
- **Archive hashes (SHA-256):**
  - Military Tactical Suit, 181,595,635 B: `53e684c77e6e253f82b9f741f2c2d1609daf636d5425ee33060932551369ec33`.
  - Soldier Full Tactical Gear, 388,979,071 B: `8dca619b79fbda3b01bf23bf0f141a65bff10218ae8893a90ecf57679ba91bda`.
  - Military Soldier Rigged, 1,026,496 B: `f8dc1270e7863f0db1b99e35f857a16095e786c5e63c1333f39cefb0907a48d6`.
- **Phase 0 archive:** The old art is retained under the pinned revision documented in [the archive record](../archive/phase-0-reference/README.md), with digest checks. Original review modes, tools, source images, tests, animation banks and project history remain intact.

## Next decision

The next original art pass should keep the Military Tactical Suit’s proportions and wear surfaces, move to a graphite palette, author a professionally shaped helmet, cover the face correctly and use a broad angular emissive visor. Show neutral, blue and red variants on one shared mesh; keep most of the body graphite. Only after that visual sign-off should Idle, Walk, Run and Sprint be retargeted and checked for boots sliding, cloth/hardware clipping and transitions. Use the existing Quaternius banks; Mixamo is not a prerequisite.

## Browser evidence

The local Babylon.js render fixture captured all three GLBs from front, side, rear and three-quarter, with all 12 captures rendered at 640×640 using equivalent framing and studio lighting. The standalone runtime variants are 12,931,244 B, 19,777,608 B and 797,760 B, with 20, 23 and zero ready textures respectively. All four image hashes differed for each model; no external asset requests, page errors or console warnings were recorded. Captures use Chromium/ANGLE/SwiftShader (software rendering), not a hardware or game benchmark. No claim is made about game FPS or multi-character load. See `evidence/phase01/babylon-evidence.json` and `tools/phase01-candidate-capture.mjs`.
