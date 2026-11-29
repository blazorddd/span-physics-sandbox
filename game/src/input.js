// Mouse and keyboard input. The canvas holds the game and the toolbar; this
// module translates pointer and key events into game actions through the
// hooks the main module provides. All coordinates are logical (1280x720).

import { FIELD, GRID, TOOLBAR } from './config.js';

export function createInput(canvas, hooks) {
  let selected = 'wood';
  let drag = null;
  let cableFirst = null;
  let mouse = { x: 0, y: 0, inside: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const sx = FIELD.width / rect.width;
    const sy = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * sx,
      y: (event.clientY - rect.top) * sy,
    };
  }

  function snap(v) {
    return Math.round(v / GRID) * GRID;
  }

  function snapPoint(p) {
    return { x: snap(p.x), y: snap(p.y) };
  }

  function toolbarHit(p) {
    if (p.y < TOOLBAR.y || p.y > TOOLBAR.y + TOOLBAR.height) return null;
    for (const b of TOOLBAR.buttons) {
      if (p.x >= b.x && p.x < b.x + b.w && p.y >= TOOLBAR.buttonY && p.y < TOOLBAR.buttonY + TOOLBAR.buttonH) return b.id;
    }
    for (const l of TOOLBAR.levels) {
      if (p.x >= l.x && p.x < l.x + TOOLBAR.levelW && p.y >= TOOLBAR.buttonY && p.y < TOOLBAR.buttonY + TOOLBAR.buttonH) return `level${l.n}`;
    }
    return 'toolbar';
  }

  function onPointerDown(event) {
    const p = toLogical(event);
    mouse = { x: p.x, y: p.y, inside: true };
    if (event.button === 2) { drag = null; cableFirst = null; return; }
    const hit = toolbarHit(p);
    if (hit) {
      if (hit === 'run') { hooks.run(); return; }
      if (hit === 'reset') { hooks.reset(); return; }
      if (hit.startsWith('level')) { hooks.setLevel(Number(hit.slice(5))); return; }
      if (hit !== 'toolbar') {
        selected = hit;
        cableFirst = null;
        hooks.click();
      }
      return;
    }
    if (hooks.mode() !== 'build') return;
    if (selected === 'eraser') {
      hooks.eraseAt(p.x, p.y);
      return;
    }
    if (selected === 'cable') {
      const pt = hooks.pointNear(p.x, p.y, 30);
      if (!pt) { cableFirst = null; return; }
      if (!cableFirst) { cableFirst = pt; hooks.click(); return; }
      const placed = hooks.placeCable(cableFirst, pt);
      if (placed) hooks.placed('cable');
      else hooks.deny();
      cableFirst = null;
      return;
    }
    const s = snapPoint(p);
    drag = { ax: s.x, ay: s.y, bx: s.x, by: s.y };
  }

  function onPointerMove(event) {
    const p = toLogical(event);
    mouse = { x: p.x, y: p.y, inside: true };
    if (!drag) return;
    const s = snapPoint(p);
    drag.bx = s.x;
    drag.by = s.y;
  }

  function onPointerUp(event) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (hooks.mode() !== 'build') return;
    if (d.ax === d.bx && d.ay === d.by) return;
    const placed = hooks.placeBeam(d.ax, d.ay, d.bx, d.by, selected);
    if (placed) hooks.placed(selected);
    else hooks.deny();
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const k = event.key;
    if (k === ' ') { event.preventDefault(); hooks.run(); }
    else if (k === 'r' || k === 'R') hooks.reset();
    else if (k === 'Escape') { drag = null; cableFirst = null; }
    else if (k === '1') hooks.setLevel(1);
    else if (k === '2') hooks.setLevel(2);
    else if (k === '3') hooks.setLevel(3);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);

  return {
    get selected() { return selected; },
    setSelected(v) { selected = v; cableFirst = null; },
    get drag() { return drag; },
    get cableFirst() { return cableFirst; },
    get mouse() { return mouse; },
    snapPoint,
  };
}
