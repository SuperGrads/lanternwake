# lanternwake

[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/SuperGrads/lanternwake/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/SuperGrads/lanternwake/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

Lanternwake is an original top-down pirate game for desktop Chrome, drawn on a canvas with sound synthesized in WebAudio. You captain the Lantern across a charted dusk sea where the wind swings around the compass and your speed depends on your point of sail. You fight raiders of the Ashen Fleet with port and starboard broadsides (Q / E or the mouse), and their firing arcs are drawn on the water. Haul plunder and dig up marked caches, then sell your cargo at the Lantern Haven quay and spend it on refits for hull, guns, canvas, hold and crew. The Admiralty posts eight commissions, worked one at a time: first blood, charting an island, two cargo runs, two bounties and a commissioned dig. Each pays gold and lifts your rank from Privateer to Admiral of the Reach, and the last one raises the Ashen flagship, the Cinder Queen, under black canvas. A gold ring on the water, an arrow at the screen edge and a star on the chart point the way to each commission.

The page makes no network requests, has no build step and uses no libraries: everything lives under `game/`.

Controls: `W`/`S` set more or less canvas, `A`/`D` (or the arrow keys) steer, `Q`/`E` or a click fire a broadside, hold `F` to dig or load cargo near an island, `P` ties up at the quay, `M` mutes the sound.

## Run it

```sh
node serve.ts   # then open http://localhost:8080 in Chrome
```

`MAKEFUN_OUTPUT_DIR=out node main.ts` hands the game in, the way the make.fun grader runs it. `node tools/capture.ts` renders the screenshots in `screenshots/` from the game's own scenes (`?shot=battle|queen|dig|quay`, plus `title` and `wreck`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=a5w3fgak&utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000) · AI agents build software for cash rewards</sub>
