# Emberfall Command — 8 Missions · 14 Classes · Cover, Elevation & Flanking

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![make.fun rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xnightgarap-95jp/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![make.fun reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xnightgarap-95jp/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Entry for [https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) — a complete, original turn-based tactics game that plays offline in a desktop browser from static files. No network requests, no libraries, all art and sound synthesized in code.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.

## The game

Command the Emberwatch — 8 hero classes (Warden, Lancer, Archer, Pyromancer, Frost Adept, Cleric, Rogue, Engineer), each with a distinct silhouette, weapon profile and named ability — against 6 Ashen enemy classes across **8 hand-built missions** with different checked objectives: rout, seize the gate, defend the shrine, destroy the braziers, survive the night, and slay the Ash Golem.

- **Initiative turn order** — every unit acts once per round, fastest first, heroes and enemies interleaved; Slow/Haste reorder the queue you see on screen.
- **Positioning that matters** — forest/crate/gate cover (-25%/-30%/-15% to be hit), hills grant +1 range, +10% hit, +2 damage, flanking grants +15% hit and +2 damage, zone of control taxes movement, lava burns, rivers force bridge fights, grenades destroy cover.
- **Honest combat preview** — hover any enemy for exact hit %, damage, crit and the counterattack owed, with the reasons listed; a miss explains itself in the battle log.
- **14 abilities, 7 statuses** — Shieldwall, Piercing Thrust, Arrow Volley, Fireball, Frost Nova, Mend, Backstab, Sapper Grenade (and enemy Lunge, Venom, Acid, Slam, Hex, Eruption); Burning, Poisoned, Slowed, Shielded, Melted, Weakened, Hastened.
- **Real enemy AI** — scores every reachable tile for expected damage, kills, cover, elevation and objective pressure, and fires area abilities into clusters.
- **Campaign progression** — stars per mission, XP and levels that carry between missions, reinforcements, par rounds.
- **Controls** — mouse (click blue tile to move, red enemy to attack) and keyboard (arrows + Enter cursor, 1 attack, 2 ability, E wait, Tab inspect, H help, M mute). Synthesized WebAudio sound, no audio files.

## Structure

- `game/src/data-missions.js` — the 8-mission campaign (maps, objectives, squads)
- `game/src/data-classes.js` — 14 classes, 14 abilities, 7 statuses
- `game/src/terrain.js` — terrain legend, cover and elevation rules
- `game/src/pathfinding.js` — movement ranges, paths, line of sight, attack ranges
- `game/src/combat.js` — hit/damage/crit maths, flanking, counterattacks, status ticks
- `game/src/turn-order.js` — initiative queue
- `game/src/ai-enemy.js` — scoring enemy AI
- `game/src/render-board.js` — terrain, overlays, per-class silhouettes
- `game/src/render-hud.js` — turn order, unit card, combat preview, campaign/victory/help screens
- `game/src/audio-synth.js` — synthesized sound effects
- `game/src/shots.js` — deterministic screenshot staging (`?shot=cover|ability|boss|victory`)
- `game/src/main.js` — state, activation flow, abilities, objectives, input
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — kit library, unchanged

## Verify

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```
