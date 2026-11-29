// Canvas 2D rendering. The playfield is a fixed 1280x720 logical area; the
// canvas is scaled to the window, so all drawing is in logical coordinates.

import { FIELD, PARTS, TOOLBAR, PALETTE, FONT, GRID, BUILD, LEVELS } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.62, PALETTE.skyBottom);
    g.addColorStop(1, '#e8d9b8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1080, 110, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(247,215,116,0.35)';
    ctx.beginPath();
    ctx.arc(1080, 110, 62, 0, Math.PI * 2);
    ctx.fill();
    // Clouds.
    ctx.fillStyle = PALETTE.cloud;
    const clouds = [[220, 110, 90], [520, 70, 70], [820, 150, 80]];
    for (const [x, y, w] of clouds) {
      ctx.beginPath();
      ctx.ellipse(x, y, w, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 40, y + 8, w * 0.6, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGround(edges) {
    const gy = FIELD.groundY;
    // Gorge pit.
    ctx.fillStyle = PALETTE.gorge;
    ctx.fillRect(edges.left, gy, edges.right - edges.left, FIELD.height - gy);
    ctx.fillStyle = PALETTE.gorgeInner;
    ctx.fillRect(edges.left + 26, gy + 46, edges.right - edges.left - 52, FIELD.height - gy - 46);
    // Cliff tops.
    for (const [x0, x1] of [[0, edges.left], [edges.right, FIELD.width]]) {
      ctx.fillStyle = PALETTE.cliff;
      ctx.fillRect(x0, gy, x1 - x0, FIELD.height - gy);
      ctx.fillStyle = PALETTE.cliffDark;
      ctx.fillRect(x0, gy + 26, x1 - x0, 6);
      // Grass.
      ctx.fillStyle = PALETTE.grass;
      ctx.fillRect(x0, gy - 8, x1 - x0, 10);
      ctx.fillStyle = PALETTE.grassDark;
      ctx.fillRect(x0, gy + 2, x1 - x0, 4);
      // Rock speckles.
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 14; i += 1) {
        const rx = x0 + ((i * 67 + 13) % Math.max(1, x1 - x0 - 20)) + 10;
        const ry = gy + 44 + ((i * 37) % 70);
        ctx.fillRect(rx, ry, 8, 5);
      }
    }
    // Gorge edge warning stripes.
    ctx.fillStyle = PALETTE.warn;
    for (const x of [edges.left - 4, edges.right]) {
      ctx.fillRect(x, gy - 8, 4, 10);
    }
  }

  function drawAnchors(anchors) {
    ctx.fillStyle = PALETTE.anchor;
    for (const a of anchors) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.strokeRect(a.x - 7, a.y - 7, 14, 14);
    }
  }

  function drawGrid(edges) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    const x0 = edges.left - BUILD.padX;
    const x1 = edges.right + BUILD.padX;
    for (let x = Math.ceil(x0 / GRID) * GRID; x <= x1; x += GRID) {
      for (let y = BUILD.topY; y <= BUILD.bottomY; y += GRID) {
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }

  function stressColor(s) {
    if (s < 0.45) return PALETTE.good;
    if (s < 0.75) return PALETTE.warn;
    return PALETTE.bad;
  }

  function drawBeam(beam, stress, showStress) {
    const def = PARTS[beam.kind];
    const b = beam.body;
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    const len = beam.len;
    const t = def.thickness;
    ctx.fillStyle = def.color;
    rr(-len / 2, -t / 2, len, t, t / 2 - 1);
    ctx.fill();
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (beam.kind === 'wood') {
      ctx.strokeStyle = def.dark;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-len / 2 + 6, -t / 4);
      ctx.lineTo(len / 2 - 6, -t / 4);
      ctx.moveTo(-len / 2 + 6, t / 4);
      ctx.lineTo(len / 2 - 6, t / 4);
      ctx.stroke();
    } else if (beam.kind === 'steel') {
      ctx.fillStyle = def.light;
      for (let x = -len / 2 + 10; x < len / 2 - 6; x += 22) {
        ctx.beginPath();
        ctx.arc(x, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    if (showStress && stress > 0.05) {
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      ctx.strokeStyle = stressColor(stress);
      ctx.globalAlpha = 0.35 + 0.6 * stress;
      ctx.lineWidth = 3;
      rr(-len / 2, -t / 2 - 2, len, t + 4, 4);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCable(cable, bridge) {
    const { a, b } = bridge.jointPoints(cable);
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const slack = cable.rest - d;
    ctx.strokeStyle = PARTS.cable.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (slack > 2) {
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + Math.min(26, slack * 0.9);
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
    } else {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  function drawJoint(joint, bridge, showStress) {
    const { a, b } = bridge.jointPoints(joint);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const s = showStress ? Math.max(0, Math.min(1, bridge.jointStretch(joint) / joint.breakStretch)) : 0;
    ctx.fillStyle = showStress && s > 0.05 ? stressColor(s) : '#2b2f36';
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawVehicle(v) {
    const c = v.chassis;
    ctx.save();
    ctx.translate(c.position.x, c.position.y);
    ctx.rotate(c.angle);
    // Chassis.
    ctx.fillStyle = PALETTE.rover;
    rr(-45, -9, 90, 18, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.roverDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cabin and flag.
    ctx.fillStyle = '#f7f3ea';
    rr(-12, -17, 24, 10, 3);
    ctx.fill();
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, -9);
    ctx.lineTo(20, -28);
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(20, -28);
    ctx.lineTo(34, -24);
    ctx.lineTo(20, -20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Wheels.
    for (const w of [v.wheelL, v.wheelR]) {
      ctx.save();
      ctx.translate(w.position.x, w.position.y);
      ctx.rotate(w.angle);
      ctx.fillStyle = PALETTE.wheel;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.hub;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(12, 0);
      ctx.moveTo(0, -12);
      ctx.lineTo(0, 12);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      if (p.kind === 'dust') {
        ctx.fillStyle = '#b9a98c';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (1 - a)), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(p.size, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(drag, selected) {
    if (!drag) return;
    const len = Math.hypot(drag.bx - drag.ax, drag.by - drag.ay);
    const def = PARTS[selected] || PARTS.wood;
    const ok = len >= 40 && len <= def.maxLen;
    const angle = Math.atan2(drag.by - drag.ay, drag.bx - drag.ax);
    ctx.save();
    ctx.translate((drag.ax + drag.bx) / 2, (drag.ay + drag.by) / 2);
    ctx.rotate(angle);
    ctx.fillStyle = ok ? PALETTE.ghost : PALETTE.ghostBad;
    rr(-len / 2, -def.thickness / 2, len, def.thickness, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = ok ? PALETTE.good : PALETTE.bad;
    ctx.beginPath();
    ctx.arc(drag.ax, drag.ay, 5, 0, Math.PI * 2);
    ctx.arc(drag.bx, drag.by, 5, 0, Math.PI * 2);
    ctx.fill();
    if (ok) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = '600 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(len)} px  ·  $${Math.ceil(len / 20) * def.unitCost}`, (drag.ax + drag.bx) / 2, (drag.ay + drag.by) / 2 - 16);
    }
  }

  function drawCablePending(first, mouse) {
    if (!first) return;
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(mouse.x, mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(first.x, first.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawToolbar(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, TOOLBAR.height);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOOLBAR.height - 2, FIELD.width, 2);
    // Title.
    ctx.fillStyle = PALETTE.text;
    ctx.font = '900 26px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPAN', 16, TOOLBAR.height / 2 + 1);
    ctx.font = '600 11px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('BRIDGE BUILDER', 16, TOOLBAR.height - 12);
    // Part and action buttons.
    for (const b of TOOLBAR.buttons) {
      const isPart = b.id === 'wood' || b.id === 'steel' || b.id === 'cable' || b.id === 'eraser';
      const active = isPart && state.selected === b.id;
      const isRun = b.id === 'run';
      const isReset = b.id === 'reset';
      const disabled = (isRun && state.mode !== 'build') || (isReset && state.mode === 'build');
      ctx.fillStyle = active ? PALETTE.accent : (isRun ? '#3f7a52' : isReset ? '#7a3f3f' : '#2e3442');
      if (disabled) ctx.fillStyle = '#262b36';
      rr(b.x, TOOLBAR.buttonY, b.w, TOOLBAR.buttonH, 8);
      ctx.fill();
      ctx.fillStyle = active ? '#20242e' : (disabled ? PALETTE.muted : PALETTE.text);
      ctx.font = '700 15px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, TOOLBAR.buttonY + 19);
      if (isPart && b.id !== 'eraser') {
        const def = PARTS[b.id];
        ctx.font = '600 11px ' + FONT;
        ctx.fillStyle = active ? '#20242e' : PALETTE.muted;
        ctx.fillText(`$${def.unitCost} / 20px`, b.x + b.w / 2, TOOLBAR.buttonY + 37);
      } else if (b.id === 'eraser') {
        ctx.font = '600 11px ' + FONT;
        ctx.fillStyle = active ? '#20242e' : PALETTE.muted;
        ctx.fillText('click a beam', b.x + b.w / 2, TOOLBAR.buttonY + 37);
      }
    }
    // Level buttons.
    for (const l of TOOLBAR.levels) {
      const active = state.level + 1 === l.n;
      ctx.fillStyle = active ? PALETTE.accent : '#2e3442';
      rr(l.x, TOOLBAR.buttonY, TOOLBAR.levelW, TOOLBAR.buttonH, 8);
      ctx.fill();
      ctx.fillStyle = active ? '#20242e' : PALETTE.text;
      ctx.font = '700 16px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(String(l.n), l.x + TOOLBAR.levelW / 2, TOOLBAR.buttonY + 25);
    }
    // Budget.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 15px ' + FONT;
    ctx.fillText(`Budget $${state.budget - state.spent} / $${state.budget}`, FIELD.width - 16, 26);
    ctx.font = '600 12px ' + FONT;
    ctx.fillStyle = state.mode === 'run' ? PALETTE.warn : PALETTE.muted;
    const modeText = state.mode === 'build' ? `${LEVELS[state.level].name} · build, then Run` : state.mode === 'run' ? `Running · ${state.runTime.toFixed(1)}s` : state.mode;
    ctx.fillText(modeText, FIELD.width - 16, 50);
    ctx.textBaseline = 'alphabetic';
  }

  function drawOverlay(state) {
    if (state.mode !== 'won' && state.mode !== 'lost') return;
    ctx.fillStyle = 'rgba(16,18,24,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#f7f3ea';
    rr(FIELD.width / 2 - 260, 250, 520, 190, 16);
    ctx.fill();
    ctx.textAlign = 'center';
    if (state.mode === 'won') {
      ctx.fillStyle = PALETTE.good;
      ctx.font = '900 44px ' + FONT;
      ctx.fillText('CROSSED!', FIELD.width / 2, 310);
      ctx.fillStyle = '#20242e';
      ctx.font = '600 18px ' + FONT;
      ctx.fillText(`The rover made it across ${LEVELS[state.level].name}.`, FIELD.width / 2, 350);
      ctx.font = '700 22px ' + FONT;
      ctx.fillText(`Score ${state.score}  ·  spent $${state.spent} of $${state.budget}`, FIELD.width / 2, 386);
    } else {
      ctx.fillStyle = PALETTE.bad;
      ctx.font = '900 44px ' + FONT;
      ctx.fillText('IT FELL!', FIELD.width / 2, 310);
      ctx.fillStyle = '#20242e';
      ctx.font = '600 18px ' + FONT;
      ctx.fillText('The bridge gave way. Rebuild it stronger, then Run again.', FIELD.width / 2, 350);
      ctx.font = '700 22px ' + FONT;
      ctx.fillText('Press R to rebuild', FIELD.width / 2, 386);
    }
    ctx.font = '600 14px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press R to go back to building', FIELD.width / 2, 420);
  }

  function draw(state) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.save();
    if (state.shake > 0.2) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    drawSky();
    drawGround(state.edges);
    if (state.mode === 'build') {
      drawGrid(state.edges);
      drawAnchors(state.anchors);
    }
    for (const beam of state.bridge.beams) {
      drawBeam(beam, state.mode === 'run' ? state.bridge.beamStress(beam) : 0, state.mode === 'run');
    }
    for (const cable of state.bridge.cables) {
      if (!cable.broken) drawCable(cable, state.bridge);
    }
    for (const joint of state.bridge.joints) drawJoint(joint, state.bridge, state.mode === 'run');
    drawVehicle(state.vehicle);
    drawParticles(state.particles);
    if (state.mode === 'build') {
      drawGhost(state.drag, state.selected);
      drawCablePending(state.cableFirst, state.mouse);
    }
    ctx.restore();
    drawToolbar(state);
    drawOverlay(state);
    // Hint line.
    if (state.mode === 'build' && state.hint) {
      ctx.fillStyle = 'rgba(16,18,24,0.6)';
      rr(16, FIELD.height - 34, ctx.measureText(state.hint).width + 24, 24, 12);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = '600 13px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(state.hint, 28, FIELD.height - 17);
    }
  }

  return { draw };
}
