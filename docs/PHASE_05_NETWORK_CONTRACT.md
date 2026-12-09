# Phase 0.5 authority boundary

The local browser currently hosts the match. Not online, not ranked, no remote players.
The simulation at `src/phase05/sim.ts` owns time, positions, health, finite reserves, collision,
eliminations and scores; presentation can only submit finite camera-relative inputs and get projections.
It uses a fixed 60 Hz tick and a seeded random stream. All local actors except the player are marked AI.

## Hosted successor, intentionally not shipped

* Move `MatchSimulation` plus the version-locked collision manifest to one authority process per match.
  Decouple the single local PlayerInput path into one input channel per authenticated human actor. Do not
  claim the current `submitInput` is already a multiuser API.
* A server owns room membership, team assignment, match start, bot IDs and the 60 Hz tick.
  Clients send monotonic input sequences (not position, health, hits, eliminations or points).
  Add server-side rate and bounds validation. Server attaches its own actor id to inputs.
* Send sequence-tagged initial snapshots, then bounded state and ordered effect events (example target:
  20 Hz for remote entities; measure). Predict only local movement; reconcile against last acknowledged
  input. Interpolate previous snapshots for other actors. No speculative hit confirmation.
* Normal/private rooms and public queues start human-only. Leave bots off unless a private owner enables
  them, then allow explicit blue/red counts and a distinct optional fill-to-capacity toggle.
  The standalone Play with Bots menu remains a separate offline offering. Label any AI seat in room,
  scoreboard and results. Ranked policy rejects all AI seats server-side, independent of client settings.
* Practice first: measure RTT, packet loss, disagreement and reconnect on a dedicated session before
  enabling public matchmaking. No infrastructure, WebSocket endpoints, networking UI or paid service here.
