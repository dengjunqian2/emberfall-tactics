# emberfall-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dengjunqian2/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dengjunqian2/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberfall Tactics / 余烬战棋** — a turn-based tactics RPG. Command up to six heroes across a 14×11 grid battlefield where forest cover, high ground, weather and class synergies decide every fight. A 4-chapter, 20-stage campaign against four bosses, plus skirmish, endless defense, daily challenge and arena modes.

Entered in the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

## What's inside

- **Campaign**: 4 chapters × 5 stages (Burning Ford, Hollowwood, White Pass, Ember Throne), node map with 1–3 star ratings, chapter bosses with phase mechanics (enrage, fear scream, freezing aura, ember rain + royal guard), objectives: rout / slay the commander / hold N turns / capture the point / **escort an NPC to the exit gate** (one escort stage per chapter; enemies hunt the escort first, and if the NPC falls you lose), mid-battle reinforcements and a first-stage tutorial.
- **8 hero classes** — Knight, Blademaster, Ranger, Pyromancer, Cleric, Shadowblade, Lancer, Alchemist — each with 4 cooldown skills (single / cross / circle / line / fan shapes with area previews) and a passive; deploy screen to pick 6, swap 24 equipment pieces, level up with 3-choice boons, and at level 3 **promote each hero into one of two specialisations** (16 branches total: stat bonuses, a new title and a fifth signature skill).
- **18 enemy types** including summoning necromancers, regenerating trolls, healers, ballistae, flying gargoyles and 4 bosses — **every enemy has a named active skill** on a cooldown (AoE slams, hexes, drains, boss ultimates), and an **intent bubble** above each enemy telegraphs its next move; AI scores every reachable tile × target (expected damage, kill secure, focus-fire the wounded, cover/high-ground preference, healer retreat, taunt & stealth rules) across 3 difficulties.
- **16 terrain types**: plains, roads, forest cover, hills, mountains, rivers + bridges, ruins, fort walls, swamp, villages, lava, snowfields, frozen lakes, ember ground, treasure chests. Cover, height advantage, backstabs, weather (rain/fog/snow) and 12 status effects all feed the combat forecast (hit / damage / crit before you commit).
- **Modes & meta**: skirmish (seeded), endless defense (escalating waves), daily challenge (date seed), arena bouts; a **shop** spending victory gold on battle consumables (draughts, elixirs, bombs, tonics), equipment (buy/sell) and hero training; codex (heroes + specialisations / enemies + their skills / terrain / gear / statuses), 21 achievements, battle log, damage floaters, particles, undo move, keyboard play, EN/中文 bilingual UI, procedural WebAudio music + SFX, localStorage saves — all canvas/DOM, no assets, no network.

## Controls

Click a hero → blue tiles are its movement range (hover previews the path) → click to move → click a red-reticle enemy for the combat forecast, or pick a skill and target it. WASD/arrows move the cursor, Space confirms, Tab cycles heroes, E ends the turn, Esc cancels.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome — it plays offline from static files. Deterministic screenshot states: `?shot=battle`, `?shot=skill`, `?shot=campaign`, `?shot=title`.
