# RIFT Station — Phase 0 environment kit

This is an original cutaway of a research-station transfer chamber: a contained reactor, observation labs, branching service lanes, and a pressure gate. It is for inspecting look and scale; it is not a complete playable map. The project adds original hard-surface meshes, procedural architectural kits, stencilling, and lighting. The four GLB modules are positioned at their common scene origin, so they stack without offsets. The full sector should be loaded instead of, not alongside, those four modules.

| Production asset | Source and creator | Original → production | Rights and integration |
| --- | --- | --- | --- |
| Coated-steel bulkhead finish | [Painted Metal 006 — Lennart Demes / ambientCG](https://ambientcg.com/view?id=PaintedMetal006), [official 1K JPEG](https://ambientcg.com/get?file=PaintedMetal006_1K-JPG.zip) | 1K JPEG → resampled 512×512 color map → embedded GLB texture | [CC0 1.0](https://docs.ambientcg.com/license/), commercial use, modifications and redistribution allowed, attribution optional |
| Steel tread-plate finish | [Metal Plates 006 — Lennart Demes / ambientCG](https://ambientcg.com/view?id=MetalPlates006), [official 1K JPEG](https://ambientcg.com/get?file=MetalPlates006_1K-JPG.zip) | 1K JPEG → resampled 512×512 color map → shared embedded GLB texture | [CC0 1.0](https://docs.ambientcg.com/license/), commercial use, modifications and redistribution allowed, attribution optional |
| Lab consoles, industrial cabinets, screens, conduits | [Space Station Kit 1.0 — Kenney](https://kenney.nl/assets/space-station-kit), [author-posted original ZIP](https://opengameart.org/sites/default/files/kenney_space-station-kit.zip) | `computer-system`, `container-tall`, `display-wall-wide`, `wall-detail`: source GLTF → normalized and repaletted GLB → themed lab/catwalk props | CC0 1.0 per `assets/station/inputs/Space-Station-Kit-License.txt`; commercial use, modifications and redistribution allowed, attribution optional |
| Chamber architecture and reactor | Original RIFT.io environment, `assets/station/build_station.py` | Parametric Blender geometry, native light and camera rig → module and full-scene GLBs | No third-party geometry except Kenney entries above; the reactor itself is an original fictional set piece |

Optimized acquisition derivatives were reused from the already verified CC0 staging library. No purchase, subscription, online dependency, or account-only content is required to rebuild this section. The GLBs contain textures. Module geometry is batched per base material, with modular node roots retained and imported decorative props identifiable as Kenney instances.

## Build / import

```bash
blender -b --factory-startup -t 8 --python assets/station/build_station.py
python assets/station/validate_station.py
```

Blender 4.3.2 tested. Set `RIFT_SKIP_RENDER=1` for mesh-only production, or `RIFT_RENDER_PERCENT=100` for the full art-review still. The Blender stage generates the real offline beauty render, and saves a native Blender review scene. The beauty lighting rig is not exported as a browser asset, so the viewer should use its own lighting and glow; it is not a screenshot from the asset viewer.

Scale: metres, glTF Y up, floor at Y≈0, center reactor at X=Z≈0. Recommended Babylon ArcRotate target `(0, 2.2, 0)` and radius 13–19, with the foreground containing the cutaway front and the large octagonal transfer hatch behind the reactor. Leave the glTF coordinate conversion root intact; Babylon right/left handedness changes the sign needed for the camera azimuth. Use `rift-station-sector.glb` or load the four `rift-station-{reactor,gantry,lab,bulkhead}.glb` pieces into a common origin.

## Later kits (not built)

- **Dust Sector:** weathered sandstone building modules, low industrial loading covers, ramps and two clearly visible roof access points. Reuse the geometry system and floor alignment; seek CC0 ambientCG masonry, a Kenney industrial prop candidate and a Quaternius vehicle only after source and exact individual asset rights are documented. Neutral sun/desaturated blue-grey shadows; avoid hiding team reads in yellow dust.
- **The Cage:** mirrored entry, paired cover heights, a low central overlook and identical line-of-sight from the sides; reuse structural subdivisions, trim, handrails and silhouette from RIFT Station. Should be rebuilt as a symmetrical encounter space, not an art-only copy. The Quaternius Modular Sci-Fi Megakit was evaluated as a potential CC0 source but is not imported in this build.
