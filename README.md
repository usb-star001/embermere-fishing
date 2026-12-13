# Embermere — A Golden-Hour Fishing Day

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/usb-star001/embermere-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/usb-star001/embermere-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**[▶ Play Embermere in your browser](https://usb-star001.github.io/embermere-fishing/)**

[![Embermere: a Sapphire Koi on the line at dusk, tension in the safe zone](screenshots/1-cover-fight.jpg)](https://usb-star001.github.io/embermere-fishing/)

Embermere is a complete fishing game for a desktop browser. It runs from static files with no network request and no build step. You read fish shadows under the water, cast near one at its depth, hook on the bite, and fight the fish on a tension line that snaps if you mash through a surge and goes slack if you stop reeling. Catches fill a creel. The dockside shop buys them, sells gear and bait, and pays a daily quest. A day lasts 6 minutes and ends with a summary of what the day was worth.

## What is in the game

- 24 fish species: 7 Common, 6 Uncommon, 5 Rare, 3 Epic, 3 Legendary. Each has a rarity, a home depth, spot pools, best hours, a fight strength, a weight range and a coin value. Size varies per catch.
- 3 Legendary fish with stated conditions: the Gilded Moonfish (night, Glow Grubs), the Stormfather Sturgeon (Deepmere Channel in rain, deep water), Old Ember the Leviathan (Lantern Falls at dusk, Ember Fly).
- 4 fishing spots: Reedshore Dock, Lilyglass Bay, Deepmere Channel, and Lantern Falls (unlocked by the Lantern Skiff). Each spot has its own species pool and look.
- 4 times of day (Dawn, Day, Dusk, Night) that change the sky and bite rates, and 3 weathers (Clear, Rain, Wind) that change bite speed and bobber drift.
- 5 baits: Crumb Bait (free), Worm Tin, Glow Grubs, Silver Lure, Ember Fly. Bait changes bite speed and rare-fish odds. Paid bait is spent per cast.
- 10 upgrades with real effects: Carbon Rod (cast reach), Braided Line (tension limit), Wide Spool Reel (reel speed), Lantern Skiff (unlocks Lantern Falls), Lucky Charm (rare odds), Tackle Box (bait discount), Rain Coat (rain-proof bites), Sonar Charm (rarity rings on shadows), Big Net (slack grace), Golden Hook (catch value).
- 6 daily quest types: sell coins, catch fish, land a Rare-or-better fish, land total weight, catch a named species, land 4 in a row with no loss.
- A catch log with per-species counts and best weights, a shop that sells the creel, a day summary, pause, and localStorage saving so a refresh keeps coins, gear, bait, creel and journal.
- Sound made in code with WebAudio: cast splash, nibble plips, bite alarm, reel clicks, surge creak, catch jingles by rarity, line snap, coin clinks, and a soft water and pad loop. M mutes.
- Original canvas art: layered sky, shore, surface and underwater scenes, species-shaped fish shadows, splash particles, rain and wind. No image or audio files.

## How to play

Aim with the mouse, touch, or A/D. Set depth with W/S or the depth buttons. Hold to charge the cast, release to throw. Small bobber dips are nibbles; when HOOK flashes, click or press Space. Hold to reel and keep tension in the green safe zone. The fish tenses and shakes 0.45 seconds before each surge: ease off then, or the line snaps. Keys: 1-4 spots, L log, B shop, H help, M mute, Esc pause.

## Run it

Play the hosted copy above, or serve the files yourself:

```sh
node serve.ts
# open http://localhost:8080
```

Hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node tests/sim.test.mjs
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`. It needs Node.js 22.18 or later and installs nothing.

## How balance was tested

`tests/sim.test.mjs` plays whole simulated days through the same `game/src/sim.js` the browser runs. A fair policy (reel in the safe zone, ease off on surges) lands most fights; holding reel through surges snaps lines; never reeling loses fish to slack. Simulated days at three spots land 18-19 fish with no soft-locks. The tests also check that the catch card and day summary fire from the actions that end them, and that A/D/W/S aim left, right, up and down on screen. A scripted browser playtest casts, hooks, lands a fish, sells it and ends the day in headless Chrome. Human play is slower than the scripted policy, so real days land fewer fish than the simulations.

## Layout

- `game/index.html`, `game/style.css` — page shell, HUD, panels
- `game/src/data.js` — species, spots, baits, upgrades, weathers, quests
- `game/src/sim.js` — pure fishing rules, shared by the browser and the tests
- `game/src/render.js` — canvas lake, sky, shadows, line and fish
- `game/src/audio.js` — procedural WebAudio sound
- `game/src/game.js` — game flow, input, panels, saving, screenshot scenes
- `main.ts` — copies the game out and writes the dossier
- `vendor/makefun-game.ts` — the kit library, unchanged
- `screenshots/` — 4 real renders of the game (cover first)
- `tests/sim.test.mjs` — headless balance and transition tests

MIT licensed. Built for make.fun's "Make the best fishing game" bounty.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
