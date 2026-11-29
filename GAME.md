# SPAN: behavior spec

A physics sandbox bridge builder. A small rover must cross a gorge. The player
builds a bridge from beams and cables on a budget, then runs the rover. If the
bridge holds, the rover crosses. If it is too weak, it collapses and the rover
falls. The player rebuilds and tries again. Original: no commercial game's
names, characters, art, music or levels are used.

## What is simulated

The page runs in a desktop browser from static files. The canvas is a fixed
1280 x 720 logical area; the renderer scales it to the window. The physics is
Matter.js 0.20.0, vendored unmodified as `game/vendor/matter.min.js`. The game
code only drives that engine: it never edits the engine's source.

## Constants

| | |
|---|---|
| field | 1280 x 720; ground top `y = 580`; gorge centre `x = 640` |
| levels | L1 gorge 240 wide (left 520, right 760), budget 120; L2 gorge 320 (left 480, right 800), budget 150; L3 gorge 480 (left 400, right 880), budget 180 |
| grid | snap points every 20 px; build region `x` from left edge - 120 to right edge + 120, `y` from 320 to 660 |
| beam length | min 40, max 200 (wood and steel), max 280 (cable) |
| beam thickness | wood 10, steel 8, cable 3 |
| beam density | wood 0.001, steel 0.002, cable 0.0002 |
| cost | per 20 px of length, rounded up: wood 2, steel 5, cable 1 |
| joint stiffness | wood 0.9, steel 0.95, cable 1.0 while taut, 0 while slack |
| break stretch | the joint breaks when its current length exceeds its rest length by: wood 20, steel 35, cable 25 |
| vehicle | chassis 90 x 18, wheels radius 16, density 0.001; the wheels turn to drive it, and a restoring torque keeps the chassis level on a sagging deck |
| run limit | 15 seconds; the rover has not crossed by then, it is stuck |
| goal | rover chassis `x` past right edge + 50 |
| fall | rover chassis `y` past 700, it fell into the gorge |

A beam's endpoints snap to the nearest grid points. Two beams whose endpoints
share a grid point are joined there. A beam endpoint on a cliff anchor (a grid
point on the cliff top or face) is pinned to the static ground, and no
beam-to-beam pin is made at that point: pinning the same point twice
over-constrains the solver and the joints tear themselves apart. A joint is one
Matter constraint between the two bodies (or a body and a static point). The
engine runs with raised solver iterations (4 constraint, 10 position, 8
velocity) so a truss of dozens of pins converges instead of stretching apart.

## Order of operations in one frame

The frame loop is a 60 Hz fixed step: `Engine.update(engine, 1000 / 60)`. Each
frame, in this order:

1. **Input.** Mouse and keyboard set the pending actions (select a part, start
   or finish a drag, erase, run, reset, change level). A drag that ends places
   a beam when its length is in range and the budget covers it.
2. **Build edits.** In build mode, the engine is not stepped, so placed beams
   stay exactly where they were put. Erasing removes a beam and its joints
   and refunds its cost.
3. **Run start.** On Run, the engine starts stepping and the rover starts
   driving. Beams are dynamic bodies throughout; there is no static toggle,
   because toggling a body's static flag corrupts its position in Matter.js.
4. **Physics.** The engine steps once. Cables check slack: a cable whose
   current length is at or below its rest length has stiffness 0 (slack); above
   it, stiffness 1 (taut).
5. **Joints.** Every joint measures its stretch (current length minus rest
   length). A joint past its material's break stretch is removed: the two
   bodies part, splinters and dust spawn, a crack sounds.
6. **Vehicle.** While running, the wheels are driven and a restoring torque
   keeps the chassis level, so the rover stays upright on a deck that sags
   instead of nosediving. The goal and the fall are checked. The run timer
   counts up.
7. **Effects.** Particles age and fade. Stress colours are recomputed for the
   beams (green, then yellow, then red as stretch nears the break point).
8. **Render.** The sky, cliffs, beams, joints, rover, particles, toolbar and
   HUD are drawn. In build mode the grid and anchor points are drawn too.

## Keys and states

| key / action | effect |
|---|---|
| click a toolbar part | select it (wood, steel, cable, eraser) |
| drag in the build area | preview a beam from the drag start to the drag end, snapped to the grid; release to place it when the length and budget allow |
| right-click a beam, or eraser then click | remove that beam and its joints, refund its cost |
| Space, or the Run button | start the run: the engine starts stepping, the rover drives |
| R, or the Reset button | back to build mode: the bridge is rebuilt from its placed parts (broken joints restored), the rover returns to the start |
| 1, 2, 3 | switch level (only in build mode) |
| Esc | cancel the current drag |

States: `build` (place and erase, physics frozen), `run` (physics live, the
rover driving), `won` (the rover crossed; score shown), `lost` (the rover fell
or the run timed out; the wreck is shown). Reset returns to `build` with the
same bridge. Changing level clears the bridge and gives that level's budget.

## Randomness

The bridge and the rover are deterministic: the same build and the same inputs
give the same run. Dust and splinter particles use `Math.random()` for visual
variety, so their exact placement varies from run to run while the bridge and
the rover do not.

## Quirks (kept on purpose)

- A cable goes slack instead of pushing: it only pulls when taut, so a cable
  bridge sags under load and tightens as it takes weight.
- A beam placed so its endpoint lands on no grid point snaps to the nearest
  one; a beam that would be shorter than 40 px or longer than its material's
  max is refused with a shake of the preview.
- Joints break one at a time, in the order their stretch is measured, so a
  collapse cascades beam by beam instead of vanishing at once.
- The rover keeps driving after it crosses the goal line until the win overlay
  appears, so the crossing is visible, not cut short.
- Stress colour is a display only: it never changes a joint's strength.

## What is NOT modelled

- Wind, water, or weather. The gorge is still air.
- Beam bending as a continuum: a beam is one rigid body, and sag comes from
  the joints flexing, not from the beam itself bending.
- Fuel or a battery for the rover: it drives for the whole run once started.
