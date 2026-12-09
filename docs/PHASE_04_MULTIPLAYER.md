# RIFT.io multiplayer contract for the next build
Status: design only. v0.4 is a local movement/survey slice; arena operators shown by the review switch are staged rigs, not AI opponents or a network session.

## Match types and defaults

| Queue | Humans | Bots | Ranking |
|---|---|---|---|
| Play Online | Yes | Disabled; no implicit filling | Unranked prototype |
| Private Room | Invited players | Off by default; host may explicitly enable them | Unranked |
| Play with Bots | Player plus optional human squad | Explicit Easy / Intermediate / Hard, manual counts per team | No ranking |
| Ranked | Humans only | Server rejects all AI and autofill settings | Later release |

Private-room settings are `botsEnabled=false`, `fillEmptySlots=false`, `blueBotCount=0`, `redBotCount=0` on creation. A host may grant a finite number per side; explicit autofill up to that side's capacity is separate. Render an **AI** tag in scoreboard, nameplate and event feed for simulated participants. A disconnect is an empty slot, not a stealth replacement. Practice animations in the current yard never appear in a real match roster.

## Authoritative split

1. A separate session service owns identity, invite codes, queue membership, and short-lived room admission; a match process owns spawn, movement rules, input sequence validation, collision and scoreboard. A client starts a match only after accepting the server's capability/rules snapshot.
2. First implement one region and private rooms, not public ranked. Transport: authenticated WebSocket, sequenced input at a fixed server step. Start by testing 30 Hz simulation and 12–20 Hz delta snapshots; tune from measured jitter, replay and host cost. Clients predict local movement, reconcile against acknowledgements and interpolate remote actors. Never accept client position as authoritative.
3. Use explicit participant type, e.g. `{kind:'human'|'ai',team,displayName,difficulty?}`. UI cannot alter network identity and bots use the same in-game inputs/rules as humans. Keep bot navigation and decisions server-side, with optional deterministic seeded tests.
4. First acceptance: two clients run the same stairs and exterior corner with simulated 80/150 ms latency; verify reconnection, host disconnect, input-order handling, pose reconciliation, and fair roster; then dedicated bot lobby; then load tests. No paid infrastructure until budget and hosting are approved.
