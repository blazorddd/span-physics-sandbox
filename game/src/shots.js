// Screenshot scenes behind ?shot=play|collapse|goal|build. Each one builds a
// fixed bridge, runs the real physics forward a fixed number of steps (or not
// at all for build), so the frame is what real play looks like and the same
// seed always gives the same frame. No randomness is used here.

import { STEP } from './config.js';

/** A steel deck for the cover: long 80 px beams, so the deck is a smooth
 * curve under the rover instead of a bumpy chain of short beams. */
function trussDeck(game) {
  const B = game.bridge;
  for (let x = 480; x < 800; x += 80) B.addBeam(x, 580, x + 80, 580, 'steel');
}

/** A bare deck with no truss, spanning only the gorge so nothing pins its
 * ends to the cliffs: it is a floating chain that gives way under the rover. */
function bareDeck(game) {
  const B = game.bridge;
  for (let x = 520; x < 760; x += 40) B.addBeam(x, 580, x + 40, 580, 'wood');
}

/** A strong deck with a steel spine, for the crossing shot. */
function strongDeck(game) {
  const B = game.bridge;
  for (let x = 480; x < 800; x += 40) B.addBeam(x, 580, x + 40, 580, 'steel');
  for (let x = 560; x < 720; x += 40) B.addBeam(x, 540, x + 40, 540, 'steel');
  const diagonals = [
    [520, 580, 560, 540], [560, 540, 600, 580],
    [600, 580, 640, 540], [640, 540, 680, 580],
    [680, 580, 720, 540], [720, 540, 760, 580],
  ];
  for (const [ax, ay, bx, by] of diagonals) B.addBeam(ax, ay, bx, by, 'steel');
}

/**
 * Set `game` to the named scene and return the screen to draw. The game is
 * frozen after staging: the shot is a single frame, not a running game.
 * Names: play (cover), collapse, goal, build. Any other name is build.
 */
export function stageShot(name, game) {
  game.setLevel(0);
  game.clearBridge();
  game.setMode('build');
  if (name === 'build') {
    const B = game.bridge;
    for (let x = 480; x < 640; x += 40) B.addBeam(x, 580, x + 40, 580, 'wood');
    B.addBeam(520, 580, 560, 540, 'wood');
    B.addBeam(560, 540, 600, 580, 'wood');
    game.setDrag({ ax: 640, ay: 580, bx: 680, by: 580 });
    return { screen: 'build' };
  }
  if (name === 'collapse') {
    bareDeck(game);
    game.startRun();
    // Drive the rover to mid-bridge, then snap the pins under it: the deck
    // comes apart and the rover drops, all under real gravity.
    for (let i = 0; i < 60 / STEP; i += 1) {
      game.stepOnce();
      if (game.vehicle.chassis.position.x >= 620) break;
      if (game.state.mode !== 'run') break;
    }
    game.snapJoints(640, 580, 120);
    for (let i = 0; i < 0.45 / STEP; i += 1) game.stepOnce();
    return { screen: 'run' };
  }
  if (name === 'goal') {
    strongDeck(game);
    game.startRun();
    for (let i = 0; i < 60 / STEP; i += 1) {
      game.stepOnce();
      if (game.state.mode === 'won') break;
    }
    // Report the real outcome: only a crossing shows the win overlay.
    return { screen: game.state.mode === 'won' ? 'won' : game.state.mode === 'lost' ? 'lost' : 'run' };
  }
  // Default: play (the cover). Step until the rover is just past the
  // quarter mark (x 600), capped at 4 s so a stalled rover still gives a frame.
  trussDeck(game);
  game.startRun();
  for (let i = 0; i < 4 / STEP; i += 1) {
    game.stepOnce();
    if (game.vehicle.chassis.position.x >= 600) break;
    if (game.state.mode !== 'run') break;
  }
  return { screen: 'run' };
}
