// SPAN: a physics sandbox bridge builder. The player builds a bridge across
// a gorge on a budget, then runs a rover over it. Matter.js (vendored) runs
// the physics; this module owns the state machine, the budget, the run, the
// particles, and the screenshot scenes.

import { FIELD, STEP, LEVELS, levelEdges, PARTS, BUILD, RUN_LIMIT, GOAL_PAD, FALL_Y, GRID } from './config.js';
import { createBridge } from './bridge.js';
import { createVehicle } from './vehicle.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { sfx, engineHum, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const M = window.Matter;

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const touchbar = document.getElementById('touchbar');
const touchStatus = document.getElementById('touchstatus');

// Touch devices get the large native toolbar at the bottom of the screen;
// the canvas toolbar still works by tap as well. Detect before the first
// fit so the canvas is sized into the space above the bar.
const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
if (isTouchDevice) document.body.classList.add('touch');

function fitCanvas() {
  const barH = (document.body.classList.contains('touch') && touchbar) ? touchbar.offsetHeight : 0;
  const availW = window.innerWidth;
  const availH = Math.max(1, window.innerHeight - barH);
  const scale = Math.min(availW / FIELD.width, availH / FIELD.height);
  const w = Math.floor(FIELD.width * scale);
  const h = Math.floor(FIELD.height * scale);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.style.left = `${Math.floor((availW - w) / 2)}px`;
  canvas.style.top = `${Math.floor((availH - h) / 2)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

/** Anchor points for a level: grid points on the cliff tops and faces. */
function computeAnchors(edges) {
  const gy = FIELD.groundY;
  const anchors = [];
  for (const [ex, dir] of [[edges.left, -1], [edges.right, 1]]) {
    anchors.push({ x: ex + dir * 80, y: gy });
    anchors.push({ x: ex + dir * 40, y: gy });
    anchors.push({ x: ex, y: gy });
    anchors.push({ x: ex, y: gy + 40 });
    anchors.push({ x: ex, y: gy + 80 });
  }
  return anchors;
}

const engine = M.Engine.create();
engine.gravity.y = 1;
// The truss has dozens of interlinked pin joints; give the solver more
// iterations so it converges instead of letting joints stretch and break.
engine.constraintIterations = 4;
engine.positionIterations = 10;
engine.velocityIterations = 8;

const state = {
  mode: 'build',
  level: 0,
  edges: levelEdges(0),
  anchors: [],
  budget: LEVELS[0].budget,
  spent: 0,
  runTime: 0,
  score: 0,
  particles: [],
  shake: 0,
  hint: 'Pick a part, drag between two dots to place a beam, then press Run.',
  broken: 0,
  frozen: false,
  ghostDrag: null,
};

let bridge = null;
let vehicle = null;
let groundBodies = [];

function buildGround() {
  for (const b of groundBodies) M.Composite.remove(engine.world, b);
  groundBodies = [];
  const gy = FIELD.groundY;
  const left = M.Bodies.rectangle(state.edges.left / 2, (gy + FIELD.height) / 2, state.edges.left, FIELD.height - gy, { isStatic: true, label: 'ground' });
  const right = M.Bodies.rectangle((state.edges.right + FIELD.width) / 2, (gy + FIELD.height) / 2, FIELD.width - state.edges.right, FIELD.height - gy, { isStatic: true, label: 'ground' });
  const wallL = M.Bodies.rectangle(-20, FIELD.height / 2, 40, FIELD.height, { isStatic: true, label: 'wall' });
  const wallR = M.Bodies.rectangle(FIELD.width + 20, FIELD.height / 2, 40, FIELD.height, { isStatic: true, label: 'wall' });
  groundBodies = [left, right, wallL, wallR];
  M.Composite.add(engine.world, groundBodies);
}

function resetVehicle() {
  if (vehicle) vehicle.remove();
  vehicle = createVehicle(engine, state.edges.left - 110, FIELD.groundY);
}

function setLevel(n) {
  const idx = Math.max(0, Math.min(LEVELS.length - 1, n - 1));
  if (state.mode !== 'build' && state.mode !== 'won' && state.mode !== 'lost') return;
  state.level = idx;
  state.edges = levelEdges(idx);
  state.anchors = computeAnchors(state.edges);
  state.budget = LEVELS[idx].budget;
  state.spent = 0;
  state.mode = 'build';
  state.runTime = 0;
  state.score = 0;
  state.particles = [];
  state.shake = 0;
  state.hint = `Level ${idx + 1}: ${LEVELS[idx].name}. Budget $${state.budget}. Build a bridge, then press Run.`;
  buildGround();
  if (bridge) bridge.clear();
  bridge = createBridge(engine, state.anchors);
  resetVehicle();
}

function spawnParticles(x, y, kind, n, color) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
      size: kind === 'dust' ? 4 + Math.random() * 6 : 3 + Math.random() * 5,
      color, kind, rot: Math.random() * Math.PI,
    });
  }
}

function onBreak(kind, x, y) {
  state.broken += 1;
  state.shake = Math.min(14, state.shake + 5);
  if (kind === 'joint') {
    spawnParticles(x, y, 'splinter', 8, '#a4713a');
    spawnParticles(x, y, 'dust', 5, '#b9a98c');
    sfx.crack();
  } else {
    spawnParticles(x, y, 'dust', 6, '#5a6070');
    sfx.crack();
  }
  if (state.broken === 3) sfx.collapse();
}

function placeBeam(ax, ay, bx, by, kind) {
  const def = PARTS[kind];
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 40 || len > def.maxLen) return null;
  const cost = Math.ceil(len / 20) * def.unitCost;
  if (state.spent + cost > state.budget) return null;
  const beam = bridge.addBeam(ax, ay, bx, by, kind);
  if (!beam) return null;
  state.spent += cost;
  return beam;
}

function placeCable(pa, pb) {
  const def = PARTS.cable;
  const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  if (len < 40 || len > def.maxLen) return null;
  const cost = Math.ceil(len / 20) * def.unitCost;
  if (state.spent + cost > state.budget) return null;
  const cable = bridge.addCable(pa, pb);
  if (!cable) return null;
  state.spent += cost;
  return cable;
}

function eraseAt(x, y) {
  const beam = bridge.beamAt(x, y);
  if (!beam) return false;
  const refund = bridge.removeBeam(beam);
  state.spent = Math.max(0, state.spent - refund);
  spawnParticles(x, y, 'dust', 4, '#b9a98c');
  sfx.erase();
  return true;
}

function startRun() {
  if (state.mode !== 'build') return;
  if (bridge.beams.length === 0 && bridge.cables.length === 0) {
    state.hint = 'Build something first: drag a beam between two dots.';
    sfx.deny();
    return;
  }
  vehicle.setDriving(true);
  state.mode = 'run';
  state.runTime = 0;
  state.broken = 0;
  state.hint = '';
  sfx.engineStart();
  engineHum(true);
}

function resetToBuild() {
  engineHum(false);
  // Rebuild the bridge exactly as placed: broken joints are restored.
  bridge.reset();
  vehicle.reset(state.edges.left - 110, FIELD.groundY);
  state.mode = 'build';
  state.runTime = 0;
  state.particles = [];
  state.shake = 0;
  state.hint = 'Adjust the bridge, then press Run again.';
}

/** One fixed physics step. Used by the loop and by the screenshot scenes. */
function stepOnce() {
  M.Engine.update(engine, 1000 / 60);
  if (state.mode === 'run') {
    vehicle.drive();
    bridge.updateJoints(onBreak);
    state.runTime += STEP;
    // Goal and fall.
    if (vehicle.chassis.position.x > state.edges.right + GOAL_PAD) {
      state.mode = 'won';
      const costBonus = Math.max(0, state.budget - state.spent);
      state.score = 100 + costBonus * 2 + Math.max(0, Math.round((RUN_LIMIT - state.runTime) * 5));
      engineHum(false);
      sfx.win();
      spawnParticles(vehicle.chassis.position.x, vehicle.chassis.position.y - 20, 'dust', 16, '#f2c94c');
    } else if (vehicle.chassis.position.y > FALL_Y) {
      state.mode = 'lost';
      engineHum(false);
      sfx.lose();
    } else if (state.runTime >= RUN_LIMIT) {
      state.mode = 'lost';
      engineHum(false);
      sfx.lose();
    }
  }
  // Particles.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= STEP;
    if (p.life <= 0) { state.particles.splice(i, 1); continue; }
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vy += 260 * STEP;
    p.rot += STEP * 3;
  }
  state.shake = Math.max(0, state.shake - STEP * 22);
}

const input = createInput(canvas, {
  mode: () => state.mode,
  run: () => { unlockAudio(); startRun(); },
  reset: () => { unlockAudio(); if (state.mode !== 'build') resetToBuild(); },
  setLevel: (n) => { unlockAudio(); setLevel(n); },
  click: () => { unlockAudio(); sfx.click(); },
  placed: () => sfx.place(),
  deny: () => sfx.deny(),
  placeBeam: (ax, ay, bx, by, kind) => placeBeam(ax, ay, bx, by, kind),
  placeCable: (pa, pb) => placeCable(pa, pb),
  eraseAt: (x, y) => eraseAt(x, y),
  pointNear: (x, y, r) => bridge.pointNear(x, y, r),
});

// The touch toolbar drives the same actions as the canvas toolbar and the
// keyboard, so a phone can play without a mouse or keys.
if (touchbar) {
  touchbar.addEventListener('click', (event) => {
    const btn = event.target.closest('button');
    if (!btn || btn.disabled) return;
    unlockAudio();
    if (btn.dataset.tool) { input.setSelected(btn.dataset.tool); sfx.click(); }
    else if (btn.dataset.action === 'run') startRun();
    else if (btn.dataset.action === 'reset') { if (state.mode !== 'build') resetToBuild(); }
    else if (btn.dataset.level) setLevel(Number(btn.dataset.level));
  });
}

// Keep the touch toolbar in step with the game: active tool and level,
// Run disabled outside build, Reset disabled in build, and a readable
// budget line (the canvas HUD text is too small on a phone). Runs once a
// frame but only touches the DOM when something changed.
let lastTouchSync = '';
function syncTouchbar() {
  if (!touchbar) return;
  const key = `${input.selected}|${state.mode}|${state.level}|${state.budget - state.spent}|${state.mode === 'run' ? state.runTime.toFixed(1) : ''}`;
  if (key === lastTouchSync) return;
  lastTouchSync = key;
  for (const btn of touchbar.querySelectorAll('[data-tool]')) {
    btn.classList.toggle('active', btn.dataset.tool === input.selected);
  }
  for (const btn of touchbar.querySelectorAll('[data-level]')) {
    btn.classList.toggle('active', Number(btn.dataset.level) === state.level + 1);
  }
  const runBtn = touchbar.querySelector('[data-action="run"]');
  const resetBtn = touchbar.querySelector('[data-action="reset"]');
  if (runBtn) runBtn.disabled = state.mode !== 'build';
  if (resetBtn) resetBtn.disabled = state.mode === 'build';
  if (touchStatus) {
    touchStatus.textContent = state.mode === 'build'
      ? `${LEVELS[state.level].name} · Budget $${state.budget - state.spent} / $${state.budget} · ${input.selected}`
      : state.mode === 'run' ? `Running · ${state.runTime.toFixed(1)}s` : state.mode;
  }
}

// The game object the screenshot scenes drive.
const game = {
  state,
  get bridge() { return bridge; },
  get vehicle() { return vehicle; },
  setLevel,
  clearBridge() { bridge.clear(); state.spent = 0; },
  setMode(m) { state.mode = m; },
  setDrag(d) { state.ghostDrag = d; },
  startRun,
  stepOnce,
  brokenCount() { return state.broken; },
  snapJoints(x, y, r) { return bridge.breakJointsNear(x, y, r, onBreak); },
};

/** Fixed-timestep loop: physics advances in real time (1/60 s steps) no
 * matter how fast or slow requestAnimationFrame fires, so the game plays
 * the same in a real browser and in headless screenshots. */
let lastTime = 0;
let accumulator = 0;
function frame(time) {
  if (!lastTime) lastTime = time;
  const dt = Math.min(0.1, (time - lastTime) / 1000);
  lastTime = time;
  if (!state.frozen && state.mode === 'run') {
    accumulator += dt;
    let n = 0;
    while (accumulator >= STEP && n < 5) {
      stepOnce();
      accumulator -= STEP;
      n += 1;
    }
    if (n === 5) accumulator = 0;
  }
  renderer.draw({
    mode: state.mode, level: state.level, edges: state.edges, anchors: state.anchors,
    budget: state.budget, spent: state.spent, runTime: state.runTime, score: state.score,
    bridge, vehicle, particles: state.particles, shake: state.shake, hint: state.hint,
    selected: input.selected, drag: input.drag || state.ghostDrag || null,
    cableFirst: input.cableFirst, mouse: input.mouse,
  });
  syncTouchbar();
  requestAnimationFrame(frame);
}

// Boot.
state.anchors = computeAnchors(state.edges);
buildGround();
bridge = createBridge(engine, state.anchors);
resetVehicle();

// Screenshot mode: stage one fixed scene, then freeze it.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, game);
  state.mode = staged.screen === 'build' ? 'build' : staged.screen === 'won' ? 'won' : 'run';
  state.frozen = true;
}

requestAnimationFrame(frame);
