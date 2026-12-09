# RIFT.io 0.5 · Dust Sector

**Gate:** Private playable offline vertical slice, not a commercial launch or visual sign-off.

## Start a match

Open the private lab and select **Play v0.5**, or extract the complete offline build and
run `python3 tools/play-offline.py` (Windows: `py tools/play-offline.py`).
Choose Team Deathmatch or Free for All, difficulty, the count of clearly tagged AI players,
a time limit, and a score limit. Select **Deploy to Dust Sector** and click inside the first-person
view to capture the mouse. Play, finish the match, then choose **Rematch** or **Match setup**.
An existing v0.4 save or network does not need to be running.

WASD: move; mouse: look; left/right click: fictional fire/aim; Shift: sprint; C: crouch, or
press while sprinting to slide; Space: jump; R: reload; Q or 1/2: switch equipment; I: inspect;
Tab: hold for scoreboard; P: pause. Esc releases the mouse. F can fire without pointer capture;
V toggles aim. On devices that deny pointer lock, hold and drag in the viewport to look.
Settings provide volume, sensitivity, FOV, reduced motion and an FPS counter. Graphics changes
apply the next time you deploy from match setup. Touch inputs are present but not signed off.

## What shipped

- **Complete offline match authority.** Fixed 60 Hz simulation, finite-ammo primary and secondary,
  sprint/crouch/slide/jump, collision-aware hits, shielded respawns, elapsed/score-end conditions,
  team score or individual tally, kill feed, per-actor scoreboard and rematch. If the software
  renderer bottlenecks badly, the fixed-step game clock slows rather than skipping controls.
- **AI, not multiplayer.** Easy, Intermediate and Hard alter perception cadence, errors,
  decisions and reaction. Players are acquired through limited-range unobstructed perception,
  target memory expires, navigation routes around existing collision, and bots have finite kit.
  TDM allows 0–3 blue AI teammates and 1–4 red opponents; FFA allows 1–5 AI opponents.
- **Two distinct props.** ARC-7 (longer cyan automatic), LUMA-2 (compact amber single pulse),
  both purely fictional, exterior game art. Existing character clothing, practical aiming,
  stylized reload and graphical pulse states. Viewmodels: 11,175 and 10,538 triangles,
  respectively; 50 joints, 11 camera-space takes x 150 tracks each. No new character redesign.
- **Dust Sector.** Existing textured CC0 yard, covered Archive, Relay House, elevated approach
  and vehicle landmarks remain. Added warm light, localized room fills, an original atmospheric
  horizon, layered terrain, ground contacts, navigational markers and a new match HUD.
  The near architecture and collision set are retained rather than a new fully remodeled map.
- **Audio.** Original Web Audio synthesis: footsteps, movement, service and switch, pitch-ducked
  equipment cues, hit and result tonal feedback, wind and menu cues. Distant bot cues use
  distance gain and stereo pan. No third-party sound recording or audio download.
- **Optimization.** Performance uses the real 35,353-triangle RECON candidate in live bot matches
  and render-scale 1.28 or lower resolution on high-DPI screens, with no dynamic sun shadows.
  Quality keeps full 51,273-triangle RECON and enables static-world shadow casting.
  Repeated team actors share texture/material resources with team-specific material clones where needed.
  No KTX2 transcode/sign-off, automatic distance-based mesh swaps or proprietary rig dependencies.

## Files and provenance

- `play.html` and `src/phase05/`: match entry, state, presentation, art, audio and controls.
- `public/phase05/equipment/` + `assets/phase05/equipment/`: browser GLBs, editable Blender masters,
  exact source donor GLBs, generation scripts, proof and attribution. Approximately 1.94/1.87 MB.
- `public/phase05/recon-lod40.glb`: 5,143,392 B tested existing simplified helmet mesh;
  31.1% fewer triangles vs v0.3 full character. Full GLB/Blender asset and animation data retained.
- `public/phase05/credits.txt`: runtime licensing manifest. Both donor props are CC0; the
  DanlyVostok suit-derived glove/RECON work remains CC BY 4.0 with attribution and modifications noted.
- `public/phase04/` and historical release archives are unchanged. The index gains one Play link;
  v0.1, v0.2, v0.3 and v0.4 retain their earlier Git history and Drive folders.
- `docs/PHASE_05_NETWORK_CONTRACT.md`: integration contract for a future real authoritative server.
- Companion QA report and actual browser footage are supplied separately from the code.

## Release limits

No public matchmaking, ranked queue, online bots, live multiplayer, monetization or player retention
claim. The models are authored visual props, not functional hardware. Hand contact is keyframed,
not IK. A first external keyboard/mouse playtest on physical devices is the next gate: three
complete matches, at least two PC performance profiles, and feedback on first encounter,
silhouette visibility, hit readability and voluntary rematch. Do not add more maps before that.
