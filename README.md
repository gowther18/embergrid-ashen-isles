# Embergrid — Wardens of the Ashen Isles

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/gowther18/embergrid-ashen-isles/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/gowther18/embergrid-ashen-isles/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Built for the [make.fun turn-based tactics bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

A complete turn-based tactics game in the browser. The floating isles are
going dark one beacon at a time; you lead six lantern-wardens across an
8-mission campaign to relight them, fighting the ashbound on a 12x9 grid
where every unit acts in visible speed order and every attack shows a
damage forecast before you commit.

## What is inside

- **8 campaign missions** across 4 islands (Ashen Shore, Emberwood,
  Sunken Foundry, Skybreak Spire) with 4 objective types: rout the enemy,
  seize the beacon, defend it for N rounds, and rescue the keeper then
  escape — ending in a campaign victory screen with rank and statistics.
- **8 warden classes** (Lanternblade, Tidearcher, Bulwark, Cinder Mage,
  Mistmender, Gale Runner, Stonecaller, Storm Herald), each with a
  distinct silhouette, weapon, passive trait and **2 active abilities**
  (16 total; the second unlocks at level 3). A roster of 10 named
  wardens, 6 deployed per mission.
- **13 ashbound enemy kinds**, including 3 named bosses (Vesskar the Ash
  Herald, the Mother of Cinders, the Hollow Beacon) who slam clustered
  wardens. Enemy AI scores every reachable tile, hunts healers and the
  weak, mends its own, and avoids hazards.
- **9 terrain types** (plain, emberwood cover, high ground, shallow
  water, ember vents, rubble, bridges, beacon tiles, basalt walls) and
  **6 status effects** (burning, soaked, marked, stunned, shielded,
  hasted) that combo: mark then focus fire, soak then chain lightning,
  shove foes into vents, hide behind smoke that blocks ranged sight.
- **Damage forecast panel**: damage, hit %, crit %, counterattack and
  every modifier named (cover, flanking, high ground, guard), so a miss
  always explains itself in the combat log.
- XP and levelling between missions, a gold shop (potions, elixirs and
  permanent gear), a codex of classes/abilities/foes/terrain, a seeded
  skirmish mode, three difficulties (Story / Normal / Ember), and
  progress saved in the browser.
- Original procedural canvas art and synthesised WebAudio sound. No
  libraries, no network requests, no external assets.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any
static server). Mouse: click blue tiles to move, click a foe in red
range to preview the forecast, then confirm. Keyboard: arrows/WASD move
the cursor, Enter confirms, Esc cancels, Space ends the turn, 1-2 pick
abilities, H help, M mute. Click any ashbound to see its threat range.

## Hand-in

`node main.ts` (Node 22.18+) copies `game/` and `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with the
kit's `buildDossier`. `vendor/makefun-game.ts` is the kit copy,
unchanged. MIT licensed; see `LICENSE`.
