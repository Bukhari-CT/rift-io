---
paths:
  - "*.html"
  - "src/**/*.css"
  - "src/game/**"
  - "src/hud/**"
  - "src/menu/**"
---
# UI / UX

- Must look like a game, not an admin dashboard. Consistent typography, spacing, color, hierarchy, button/icon/hover/focus/disabled states, transitions.
- No non-functional buttons. Unimplemented features are shown as unavailable, never faked.
- Screens: main menu, profile, operator selection, loadout, map selection, bot config, settings, HUD, scoreboard, pause, results.
- Crosshair settings (color, opacity, thickness, length, gap, outline, center dot, static/animated) with a live preview in Settings.
- UI overlays must not swallow gameplay input (`pointer-events` discipline). Keyboard-reachable controls; sensible focus handling; reduced-motion respected.
- 3D previews use the real animated assets.
