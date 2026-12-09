---
paths:
  - "src/**"
  - "public/**"
  - "vite.config.ts"
---
# Performance

- Measure before and after; never claim a gain without both numbers. Record method, renderer (GPU vs SwiftShader), resolution and hardware in `docs/PERFORMANCE_REPORT.md`.
- Metrics: initial download size, cold start, map load time, average FPS, frame time, p95 frame time, draw calls, visible triangles, memory where available.
- Levers (apply only when measured): lazy per-map loading, shared materials/textures, static merging, hardware instancing, frustum culling, LODs, animation update rate, mesh optimization, KTX2/Basis, shadow cost, dynamic resolution, caching, disposal.
- Do not ship review-lab/legacy asset bundles in the runtime package without need. Do not add a runtime decoder (meshopt/Draco/KTX2) without offline + visual-parity verification.
- Never trade input responsiveness for visuals.
