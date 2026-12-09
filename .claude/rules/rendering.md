---
paths:
  - "src/phase05/render.ts"
  - "src/phase052/**"
  - "src/phase02.ts"
  - "src/phase03.ts"
  - "src/phase04.ts"
  - "src/**/*.css"
---
# Rendering

- Check Babylon.js docs/Playground examples before building custom rendering systems.
- Audit and document, per map: sun/ambient light, environment map, exposure, tone mapping, color space, shadows, PBR texture channels (normal/roughness/AO), filtering, reflections, post-processing.
- Target look: natural daylight, balanced exposure, readable characters, visible architectural detail, natural contrast. Avoid washed-out gray, over-bright, dark interiors, oversaturation, heavy bloom, and costly effects with little visual gain.
- Lighting is a reusable per-map profile. Provide Low/Medium/High presets; all must keep gameplay readable (enemies visible against the map).
- Verify visuals with real engine screenshots at player eye height. Software WebGL screenshots are valid for appearance, not for performance.
- Do not flatten character materials to solid team colors; keep authored textures and apply team markers separately.
