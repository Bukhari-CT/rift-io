# RIFT.io v0.5.1 — critical gameplay repair

**Status:** owner playtest candidate. The owner rejected v0.5 on a physical device.
The previous source commit, offline ZIP and Drive milestone remain archived. This pass
does not start multiplayer, new maps, additional operators, progression, or cosmetics.

## What broke and what changed

- The released v0.5 fallback registered a single short left click on release. A held or
  moving pointer was not a continuous trigger. In the archived production build with
  pointer lock intentionally denied, a W+LMB+mouse-move test changed position and yaw
  but consumed zero ammo while held. A stationary click did not consume ammo until release.
  The new controller samples held mouse buttons independently of keyboard and relative
  look. A native mouse chord can aim and fire while strafing. Mouse compatibility events
  previously could be suppressed by Babylon defaults during the repair; the scene now
  leaves those events to the controls layer while the canvas owns game focus.
- The old simulation blocked shots during a held sprint and could consume a semi-auto
  trigger edge before a weapon transition ended. Locomotion now falls back to normal
  movement for simultaneous aim or fire. A short slide still has a readable action limit.
  The secondary intentionally fires once per fresh press, with a short buffer at transitions.
- Losing focus discards held and pending actions; exiting pointer lock discards stale
  mouse buttons and continues in window-look mode rather than opening an unrelated modal.
  P always pauses or resumes. Reacquire lock by clicking the game when wanted; Escape
  releases a locked cursor. After respawn, WASD and camera orientation remain usable;
  stale jump, swap, reload and inspect impulses are discarded.
- A centered SVG reticle draws on the first live frame and stays the same center and size
  during aim/motion. It has a dark outline around pale marks and user-selected size,
  opacity, color and optional center dot. Hits/confirmed eliminations use separate cues.
  The scoreboard does not intercept mouse input, and settings suspend simulation.
- Third-person rigs now show the active slot using both licensed prop models. Actual
  skinned wrist attachment follows carry, aim, walk/strafe, fire, reload, hit and down;
  post-despawn operators are hidden, unarmed artefacts are not shown, and respawn resets
  their active item. Support-hand contact is approximate, not live IK.
- First-person aim holds its actual endpoint, sits slightly lower/forward, reduces sway
  and feedback displacement, and does not shake the actual camera. Slots visually lower
  before switch; ammo/feed/hit and sound continue reading confirmed simulation events.
- Reduced scene work: Performance uses the existing body LOD, fewer pooled effects,
  shared two-light diffuse/emissive shaders and lower render resolution. Quality retains
  the original lit materials, higher geometry and shadows. First load prepares scene
  materials before starting the match clock. Long frame stalls are bounded and measured,
  not passed off as responsive on a physical GPU.

## Play and test

Extract the bundle and use `python3 tools/play-offline.py` (Windows: `py tools/play-offline.py`).
You can also open the private Lab and choose Play v0.5.1. Start in Performance if the last
build felt sluggish. Click the viewport to capture the mouse, or use window-look if denied.
WASD moves independently from left click (primary action), right click (aim), and mouse
movement. Use R to reload, Q or 1/2 to equip, Tab for scores and P for pause/resume.
Selecting another graphics profile applies on the next deployment from match setup.

Run `npm ci && npm run build && npm test` from the editable source checkout. Browser
regressions use the shipped Vite output; install Playwright separately or point
`PLAYWRIGHT_MODULE` and `CHROMIUM` at a prepared test installation, then run
`node tools/phase051-browser-check.mjs all`. The script includes both fallback and actual
pointer-lock tests, two fixture render-quality runs, plus complete matches in both modes.
QA output distinguishes browser test automation from a real-person playtest.

## Remaining owner's gate

No claim of 60 FPS, hands-on approval, dependable mobile input, perfect animation
contacts, or replay enjoyment. Validate Win/Linux physical desktop over three full
matches. Watch for rapid look and movement at the same time as full-auto/aim, actual
body/held gear clarity during the fight, fresh context after one death and pause, and
whether the player chooses to rematch without prompting. See the separate measured report,
[reference comparison](PHASE_051_REFERENCES.md), and the equipment proof files.
