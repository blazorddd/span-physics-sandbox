// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 580, gorgeCentre: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Levels: gorge width and budget. Edges are computed from the centre. Widths
 * are multiples of 80 so the gorge edges land on the 40 px grid. */
export const LEVELS = [
  { name: 'Gorge 1', gorge: 240, budget: 120 },
  { name: 'Gorge 2', gorge: 320, budget: 150 },
  { name: 'Gorge 3', gorge: 480, budget: 180 },
];

export function levelEdges(level) {
  const half = LEVELS[level].gorge / 2;
  return { left: FIELD.gorgeCentre - half, right: FIELD.gorgeCentre + half };
}

/** Snap grid spacing, in pixels. 20, not 40: the ground (y 580) and the
 * anchors (y 580, 620, 660) sit on multiples of 20, so a 40 px grid would
 * snap a deck to y 600, twenty pixels below the cliff tops, and the rover
 * would drop off the edge and stall on the sagging deck. With a 20 px grid
 * the deck lands flush with the ground and the rover rolls straight on. */
export const GRID = 20;

/** Build region, relative to the level's gorge edges. */
export const BUILD = { padX: 120, topY: 320, bottomY: 660 };

/** Top toolbar: y 0..72. Buttons are hit-tested by input.js and drawn by render.js. */
export const TOOLBAR = {
  y: 0, height: 72,
  buttons: [
    { id: 'wood', label: 'Wood', x: 120, w: 150 },
    { id: 'steel', label: 'Steel', x: 280, w: 150 },
    { id: 'cable', label: 'Cable', x: 440, w: 150 },
    { id: 'eraser', label: 'Eraser', x: 600, w: 120 },
    { id: 'run', label: 'Run', x: 740, w: 110 },
    { id: 'reset', label: 'Reset', x: 860, w: 110 },
  ],
  buttonY: 12, buttonH: 48,
  levels: [{ n: 1, x: 980 }, { n: 2, x: 1028 }, { n: 3, x: 1076 }],
  levelW: 40,
};

/** Parts: thickness, density, cost per 20 px, max length, joint stiffness, break stretch.
 * Joints are pins with a little spring: a triangle of beams shares the load,
 * so a truss holds, while a bare chain loads its few pins past the snap point. */
export const PARTS = {
  wood: {
    label: 'Wood beam', thickness: 10, density: 0.001,
    unitCost: 2, maxLen: 200, stiffness: 0.9, breakStretch: 20,
    color: '#a4713a', dark: '#7d5230', light: '#c08d4e',
  },
  steel: {
    label: 'Steel beam', thickness: 8, density: 0.002,
    unitCost: 5, maxLen: 200, stiffness: 0.95, breakStretch: 35,
    color: '#8a94a6', dark: '#5f6878', light: '#b9c2d0',
  },
  cable: {
    label: 'Cable', thickness: 3, density: 0.0002,
    unitCost: 1, maxLen: 280, stiffness: 1.0, breakStretch: 25,
    color: '#3a3f4a', dark: '#23262e', light: '#5a6070',
  },
};

export const MIN_BEAM_LEN = 40;

/** The rover. Positive wheel spin is clockwise in screen coordinates, which
 * rolls the rover right; 0.12 rad per step is about 115 px/s, slow enough
 * that a crossing reads on screen instead of flashing past. No push force:
 * the wheels alone drive it, so it holds a steady speed instead of
 * accelerating across the bridge. Wide and low, so it stays planted on a
 * deck that sags instead of tipping over. */
export const VEHICLE = {
  chassisW: 90, chassisH: 18, wheelR: 16, density: 0.001,
  wheelSpeed: 0.12, pushForce: 0,
};

/** Run limit in seconds; goal and fall lines. */
export const RUN_LIMIT = 15;
export const GOAL_PAD = 50;
export const FALL_Y = 700;

export const PALETTE = {
  skyTop: '#bcd9ea', skyBottom: '#f2e3c2', sun: '#f7d774',
  cloud: 'rgba(255,255,255,0.85)',
  cliff: '#8a6a48', cliffDark: '#6b4f36', grass: '#5d8a4a', grassDark: '#486b38',
  gorge: '#241a12', gorgeInner: '#171009',
  rover: '#e0652f', roverDark: '#a34a22', wheel: '#2b2f36', hub: '#c8ccd4',
  panel: '#20242e', panelEdge: '#39404f', text: '#eef1f5', muted: '#9aa1af',
  accent: '#f2c94c', good: '#4caf6d', warn: '#e8a13a', bad: '#d9534f',
  ghost: 'rgba(76,175,109,0.55)', ghostBad: 'rgba(217,83,79,0.55)',
  anchor: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
