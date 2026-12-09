---
paths:
  - "src/game/**"
  - "src/sim/**"
  - "src/input/**"
  - "src/profile/**"
  - "src/characters/**"
  - "tests/**"
---
# Gameplay

- **Input is sacred.** Never regress or add latency to: movement, mouse look, firing, and combinations of them held at the same time. Do not lock movement during ordinary action animations.
- Preserve: usernames, guest profiles, operator customization, equipment choice, profile and settings persistence, FFA, TDM, scoreboard, timer, respawn, rematch, bot difficulty and counts, map selection, graphics and audio settings.
- FFA must not force blue/red appearance. TDM keeps personal clothing and adds team identifiers. Operators: RECON, PHANTOM, SANDSTORM, GHOSTLINE, TITAN, ROGUE.
- Every participant visibly holds their selected equipment. Distinct equipment identities must have distinct models, not recolors.
- Bots are always labeled AI. Real multiplayer (future) is human-only by default; never present bots as online users.
- Everything is a fictional video-game system. Recoil/animation is visual only; do not model real firearm physics.
- The crosshair is visible during normal active gameplay, centered, independent of click state, and never intercepts input.
- Comfort: provide reduced-motion and camera-shake settings; keep effects readable.
