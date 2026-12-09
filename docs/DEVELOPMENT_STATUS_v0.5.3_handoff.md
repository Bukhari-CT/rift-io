# RIFT.io development status

**Milestone:** v0.5.2, private visual playtest. **Previous:** v0.5.1 remains the accepted input foundation and is separately archived.
**Launch status:** Offline browser sessions only. No account, online matchmaking, rank, store, or commercial release.

## Current scope

- One new map, RIFT Station, with Reactor, Research and a raised Promenade, using selected authored Quaternius modules and texture derivatives. Dust Sector remains the preserved comparison map. Cargo Nexus and a ground-up Dust art pass are not shipped.
- Versioned guest profile, editable safe display name, six selectable textured RECON-derived visual variants, animated operator inspection, two equipped prop preview models, and the saved choice of which kit draws first. Different compact silhouettes and material palettes are not six separately sculpted bodies. Viper X9 and Spectre X are not playable.
- FFA has independent appearances and individual scores. TDM preserves personal outfits and adds team markings and optional symbols. All non-player actors are labeled AI.
- Low, Medium, and High graphics, existing audio controls and crosshair, map-specific original indoor machinery tone, distinct first- and third-person art, preserved v0.5.1 browser input mechanics.

## Asset provenance

The original archives remain separate in the existing private RIFT Drive folder. The runtime ships selected GLBs and derivative maps, not whole collections.

| Owner upload | Status |
| --- | --- |
| Quaternius Modular Sci-Fi MegaKit Standard | Acquired; source modules and texture dependencies used in RIFT Station match the owner ZIP byte for byte. The separately downloaded creator archive is structurally different, but chosen dependent files match. |
| Kenney City Kit Industrial 2.0 | Acquired and license inspected; reserve for Cargo Nexus. Dust Sector already contains its credited existing Kenney derivatives. No change to the archive map. |
| Quaternius Stylized Nature MegaKit Standard | Acquired; retained, not integrated into the indoor station. |
| Poly Haven Goegap | Acquired owner file is 4096×2048 EXR (4K), not 2K. Retained for outdoor work; not shipped into Station. |
| Quaternius Sci-Fi Essentials Kit Standard | Acquired; retained but not used for final equipment. |
| Unity Desert Buildings Modular, ambientCG terrain and other Poly Haven props | Optional. Not downloaded or needed in this indoor milestone. |

Actor textures retain the source albedo/detail, normals and available packed metallic/roughness/occlusion maps across supported levels. Prior Performance shading lost normal/roughness/AO assignments and overly dark maps flattened details. See the operator art audit. The FFA runtime does not treat personal red or blue palette elements as teams.

- RIFT AR-01: Viktor Hahn's Red Eclipse fictional visual donor, CC BY-SA 4.0; the modified prop derivative retains ShareAlike with source and attribution. Application code is separate.
- Phantom P9: DREAM_SEARCH_REPEAT, CC0 fictional 3D visual donor and authored surface treatment.
- See asset folders for actual candidate evidence, license terms, exact sources and modifications. The prior cartoonish props are not used when final first/world pairs load. Runtime can fall back truthfully to older props if new asset files are removed; the release QA checks the real new files loaded.

## Sign-off boundaries

The test report distinguishes fixed-step tests, actual WebGL browser controls, rig fixtures and software-only timing. The owner's real-device frame stability, mobile play, subjective animation quality and voluntary replay are still open. No 60 FPS on hardware or CrazyGames approval is claimed.

Next: real-device comparison of Low/Medium in one FFA and one Team Deathmatch, then check holding movement, look and actions together after one respawn. Improve Station scenery and multi-device consistency before expanding scope.

## v0.5.3 Metro District: street-slice playtest

The v0.5.2 release remains a separate, unchanged baseline. This source copy adds Metro District as an optional third map in the same game. The match simulation, input, settings, existing maps, RECON rigs, and equipment are not rewritten.

Metro includes a daylight four-corner neighborhood, authored apartment and residential buildings, shops, native road modules, tiled PBR asphalt and pavement, stationary civilian vehicles, streetlights, trees, and three local signs. Kenney's five supplied CC0 packs were inspected file by file; two ambientCG CC0 materials were downloaded and resized for runtime. Render geometry and collision data are separate. The scene is intentionally stylized; this is not the final commercial art direction or a finished full map.

Build and validation details, exact source hashes, and additional work are in docs/PHASE_053_METRO.md and public/phase053/metro/asset-evidence.json.
