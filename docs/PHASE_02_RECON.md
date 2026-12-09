# RIFT.io Phase 0.2 — RECON visual candidate

**Status: ready for visual review, not approved for production or gameplay.** No new operator, map, or FPS work was started. Phase 0 and Phase 0.1 remain in source and in the review lab.

## What was actually changed

- Preserved DanlyVostok’s professionally modeled human body, arms, shoulders, hands, softshell folds, trouser folds, vest, belts, pouches, pads and boots. The production body is the selected Tactical Suit, not the old procedural RECON or BAMEN.
- Recolored the olive/tan albedo maps to charcoal and graphite by atlas, retaining UV detail, normal/metallic/roughness mapping, exact imported head alpha and compatible source AO maps. This is a textured surfacing pass, not just multiplied scalar colors. The original source is untouched.
- Fitted the Full Tactical Gear helmet, headset and microphone to the selected suit’s original head joint. Removed its cap and exposed eyes, kept the actual fabric head covering and skinned collar, and authored the faceted broad cyan visor housing, gaskets, rear/side/front ID accents, and compact telemetry pack. The helmet assembly follows the head; a sampled 26° rig rotation moved the head gear with a maximum rigid-follow deviation under 0.001 mm. This is an attachment test, not a full-motion approval.
- One mesh set, one materials system: Neutral **#408499**, Blue **#2979FF**, Red **#FF354D**. The two named team materials control small visible shoulder, chest, helmet/visor and rear-pack marks. The lens remains cyan, the team treatment does not recolor the suit. Blue and Red are preview material overrides, not duplicate models.
- Tested visibility switches for the fitted **helmet/headset**, **visor**, and **telemetry pack**. The balaclava/collar remains part of the original skin; arbitrary jacket, trouser, glove or vest swaps are not production supported. Hiding gear is not proof of interchangeable clothes.

## Review asset measurements

| Runtime | Result |
|---|---:|
| Source Tactical Suit triangles | 31,771 |
| Assembled RECON triangles | 48,497 |
| GLB mesh objects | 37 |
| Materials | 18 |
| glTF texture entries / embedded image records | 23 / 21 |
| Runtime skin | 1, 87 joints |
| Visual-only GLB | 5,084,616 B |
| Runtime GLB including 12 review takes | 5,407,124 B (~5.41 MB decimal, ~5.16 MiB) |
| Texture directions | Embedded JPEG/PNG; graphite color, normals, packed metallic/roughness and independently supplied AO where mapped; transparency preserved where needed |

This is slightly above the approximately 5 MB goal with animation; no texture quality or deformation was sacrificed to get under an exact number. No Draco, meshoptimizer compression, KTX2, game LODs or hardware performance claim. Duplicating body meshes for teams was avoided. Bandwidth and hardware FPS still need testing inside a real match context.

## Motion evidence and caveats

The candidate includes 12 **review takes**, not a production animation controller. Blender and Babylon exercise the actual skinned rig. The retarget maps 52 articulated joint rotations plus one hip translation channel while preserving the original 87-joint skin. Near-ground foot correction measured weighted boot vertices, not guessed contact. On sampled grounded motions, the corrected contacts cluster within a few millimeters of the review floor. No baked forward displacement. In particular:

- Idle, Walk, Run, Sprint, Jump Start, Jump Air, Land, Crouch Idle and Crouch Walk come from the free Quaternius UAL1 bank. Airborne poses depend on elevating the gameplay controller; Air on a stationary floor preview can place the boots below the floor.
- Left/Right Strafe are adaptations from the Walk torso with authored lateral contacts and two-bone IK, not claimed original library strafes. Aim is a static pose, not upper-body gameplay blending.
- Requested actions are represented, but full game transitions, repeated foot contact at gameplay speed, attachment clipping during every take, capsule elevation, lift/land timing and first-person equipment remain unapproved. The recording is an asset review of actual skinned motion. No real weapons or weapon systems were built.
- Pose details and measured contact reports: `evidence/phase02/`. Visual QA is a candidate check; it does not override the user’s approval gate.

## License and reproducibility

The acquired [Military Tactical Suit](https://sketchfab.com/3d-models/military-tactical-suit-lowpolygameready-ef698ce36b1545a78ce592dd3db4c7ed) and [Soldier Full Tactical Gear](https://sketchfab.com/3d-models/soldier-full-tactical-gear-lowpolygameready-850593a8c7114c188395ba1849a66eb9) are by **DanlyVostok** under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); retained attribution and documented alterations in the review app and `public/phase02/credits.txt`. Original archives are the user’s Drive copies with hashes in `docs/PHASE_01_CANDIDATES.md`. No other marketplace asset was added or purchased. Motion source for this build is **Quaternius** free Universal Animation Library 1 Standard under CC0, plus the labeled adapters; the separately acquired UAL2 is retained in source but not a dependency of these takes. No Adobe material is used.

Editable Blender source is packed. Neutral is its initial appearance; `assets/phase02/kit.py` `set_team('blue')` or `set_team('red')` changes only the tagged materials. The source assembly is editable and rest-pose; the separately delivered runtime GLB has the motion takes. Source pipeline is in `assets/phase02/`, with render scripts and comparison manifest. Open the existing private RIFT Asset Review Lab → **Production candidate** → **Open production candidate**. Viewer offers actual captured evidence when WebGL is unavailable. Measurements were generated from files, not copied from listing figures.
