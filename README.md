# SPAN — Bridge Builder

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/blazorddd/span-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/blazorddd/span-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A physics sandbox game for the make.fun bounty
`best-physics-sandbox-game-20261129-0300`. A small rover must cross a gorge.
You build the bridge from wood beams, steel beams and cables on a budget,
then run the rover. If the bridge holds, the rover crosses. If it is too
weak, it collapses and the rover falls. Rebuild it stronger and try again.

## How to play

- Pick a part in the top toolbar (Wood, Steel, Cable, or Eraser).
- Drag between two dots to place a beam. Beams snap to a 20 px grid and join
  where their ends meet, and to the gold anchors on the cliffs.
- For a cable, click two existing joints or anchors to string it between
  them. A cable only pulls when taut; it goes slack instead of pushing.
- Press Run (or Space) to drive the rover. Press R (or Reset) to go back to
  building with the same bridge. Keys 1, 2 and 3 switch gorge.
- Each part costs budget: wood $2, steel $5 and cable $1 per 20 px. Cheaper
  crossings score higher.

## How it works

- Physics: Matter.js 0.20.0 (MIT), vendored unmodified as
  `game/vendor/matter.min.js`. It simulates gravity, rigid beams, pin joints
  and the rover. Joints break when stretched past their material's limit,
  so a collapse cascades beam by beam.
- Rendering: plain Canvas 2D, all art drawn in code. Sounds are synthesized
  with WebAudio; there are no audio files and no network requests.
- `GAME.md` is the behavior spec: constants, the per-frame order, keys and
  states, and the quirks kept on purpose.

## Build and run

Serve `game/` locally (`node serve.ts`, then open http://localhost:8080) and
play it in a desktop browser. Hand it in with `main.ts` (Node 22, standard
library only): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT. See LICENSE.

---

<sub>Entered on [make.fun](https://make.fun/?ref=11x8ta14&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
