---
paths:
  - "public/**"
  - "assets/**"
  - "tools/**"
---
# Asset quality

Judge every asset on: visual quality, geometry, textures, scale, material compatibility, style consistency, browser suitability, animation compatibility, license, runtime cost. "Free" is not a reason to ship it.

Reject: blocky/toy-like/untextured/inconsistent/incorrectly scaled/heavy assets, and procedural approximations of complex objects.
Primitives are fine for collision proxies, blockouts and dev helpers only, never as final art for complex visible objects.

- Prefer professionally authored models for buildings, vehicles, roads, vegetation, props, characters, equipment, animation.
- Keep originals separate from runtime derivatives. Process through a reproducible script (glTF Transform / Blender in `tools/`).
- Textures: start at 1K; 2K only for important foreground assets. Verify UV scale, no stretching, no obvious tiling.
- Render geometry and collision/navigation data are separate. Static background props must be optimized (merge/instance).
- Evaluate candidates in the actual engine under actual gameplay lighting before approving. Use real engine screenshots as evidence; concept art must be labeled as such.
- Do not use placeholder assets as final artwork. Record the decision in `docs/ASSET_GUIDELINES.md`.
