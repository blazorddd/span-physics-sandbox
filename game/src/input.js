// Mouse, touch and keyboard input. The canvas holds the game and the toolbar;
// this module translates pointer, touch and key events into game actions
// through the hooks the main module provides. All coordinates are logical
// (1280x720). Touch and mouse run on separate paths: pointer handlers ignore
// touch pointers, and touch handlers (touchstart/move/end) drive the same
// actions, so one finger tap or drag never fires twice. One finger builds;
// extra fingers are ignored, and there is no pinch handling.

import { FIELD, GRID, TOOLBAR } from './config.js';

export function createInput(canvas, hooks) {
  let selected = 'wood';
  let drag = null;
  let cableFirst = null;
  let mouse = { x: 0, y: 0, inside: false };

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = FIELD.width / rect.width;
    const sy = FIELD.height / rect.height;
    return {
      x: (clientX - rect.left) * sx,
      y: (clientY - rect.top) * sy,
    };
  }

  function snap(v) {
    return Math.round(v / GRID) * GRID;
  }

  function snapPoint(p) {
    return { x: snap(p.x), y: snap(p.y) };
  }

  // Hit-test the toolbar. padX/padY grow the button boxes; touch gets a
  // larger pad because a fingertip is wider than a cursor.
  function toolbarHit(p, padX = 0, padY = 0) {
    if (p.y < TOOLBAR.y - padY || p.y > TOOLBAR.y + TOOLBAR.height + padY) return null;
    for (const b of TOOLBAR.buttons) {
      if (p.x >= b.x - padX && p.x < b.x + b.w + padX && p.y >= TOOLBAR.buttonY - padY && p.y < TOOLBAR.buttonY + TOOLBAR.buttonH + padY) return b.id;
    }
    for (const l of TOOLBAR.levels) {
      if (p.x >= l.x - padX && p.x < l.x + TOOLBAR.levelW + padX && p.y >= TOOLBAR.buttonY - padY && p.y < TOOLBAR.buttonY + TOOLBAR.buttonH + padY) return `level${l.n}`;
    }
    return 'toolbar';
  }

  function downAt(p, isTouch) {
    mouse = { x: p.x, y: p.y, inside: true };
    const padX = isTouch ? 6 : 0;
    const padY = isTouch ? 12 : 0;
    const hit = toolbarHit(p, padX, padY);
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

  function moveAt(p) {
    mouse = { x: p.x, y: p.y, inside: true };
    if (!drag) return;
    const s = snapPoint(p);
    drag.bx = s.x;
    drag.by = s.y;
  }

  function upAt() {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (hooks.mode() !== 'build') return;
    if (d.ax === d.bx && d.ay === d.by) return;
    const placed = hooks.placeBeam(d.ax, d.ay, d.bx, d.by, selected);
    if (placed) hooks.placed(selected);
    else hooks.deny();
  }

  function onPointerDown(event) {
    if (event.pointerType === 'touch') return;
    const p = toLogical(event.clientX, event.clientY);
    mouse = { x: p.x, y: p.y, inside: true };
    if (event.button === 2) { drag = null; cableFirst = null; return; }
    downAt(p, false);
  }

  function onPointerMove(event) {
    if (event.pointerType === 'touch') return;
    moveAt(toLogical(event.clientX, event.clientY));
  }

  function onPointerUp(event) {
    if (event.pointerType === 'touch') return;
    upAt();
  }

  function firstTouch(event) {
    return event.touches && event.touches.length > 0 ? event.touches[0] : null;
  }

  function onTouchStart(event) {
    // preventDefault stops the page from scrolling or zooming while the
    // finger is on the canvas, and suppresses the compatibility mouse events.
    event.preventDefault();
    const t = firstTouch(event);
    if (!t) return;
    downAt(toLogical(t.clientX, t.clientY), true);
  }

  function onTouchMove(event) {
    event.preventDefault();
    const t = firstTouch(event);
    if (!t) return;
    moveAt(toLogical(t.clientX, t.clientY));
  }

  function onTouchEnd(event) {
    event.preventDefault();
    upAt();
  }

  function onTouchCancel(event) {
    event.preventDefault();
    drag = null;
    cableFirst = null;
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
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });
  canvas.addEventListener('touchcancel', onTouchCancel, { passive: false });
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
