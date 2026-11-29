// The bridge: beams, joints and cables, all on a Matter.js engine. A beam is
// a rigid rectangle between two grid points. Two beams that share a grid
// point are joined there by a pin constraint; a beam endpoint on a cliff
// anchor is pinned to the static ground. A cable is a constraint strung
// between two existing joints or anchors: it only pulls when taut.

import { PARTS, MIN_BEAM_LEN } from './config.js';

const M = window.Matter;

function toLocal(body, wx, wy) {
  const dx = wx - body.position.x;
  const dy = wy - body.position.y;
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

function toWorld(body, lx, ly) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return {
    x: body.position.x + lx * cos - ly * sin,
    y: body.position.y + lx * sin + ly * cos,
  };
}

function key(x, y) {
  return `${Math.round(x)},${Math.round(y)}`;
}

export function createBridge(engine, anchors) {
  const world = engine.world;
  const beams = [];
  const joints = [];
  const cables = [];
  let nextId = 1;

  function jointPoints(joint) {
    const a = joint.bodyA ? toWorld(joint.bodyA, joint.pointA.x, joint.pointA.y) : joint.pointA;
    const b = joint.bodyB ? toWorld(joint.bodyB, joint.pointB.x, joint.pointB.y) : joint.pointB;
    return { a, b };
  }

  function jointStretch(joint) {
    const { a, b } = jointPoints(joint);
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return d - joint.rest;
  }

  /** All beam endpoints and anchors, as {x, y, beam?, anchor?}. */
  function points() {
    const out = new Map();
    for (const a of anchors) out.set(key(a.x, a.y), { x: a.x, y: a.y, anchor: true });
    for (const beam of beams) {
      out.set(key(beam.ax, beam.ay), { x: beam.ax, y: beam.ay, beam });
      out.set(key(beam.bx, beam.by), { x: beam.bx, y: beam.by, beam });
    }
    return out;
  }

  function addJoint(bodyA, pointA, bodyB, pointB, material) {
    const def = PARTS[material];
    const c = M.Constraint.create({
      bodyA, pointA, bodyB, pointB,
      length: 0, stiffness: def.stiffness, damping: 0.1,
    });
    const joint = {
      id: nextId, kind: 'joint', material,
      constraint: c, bodyA, pointA, bodyB, pointB,
      rest: 0, breakStretch: def.breakStretch, broken: false,
    };
    nextId += 1;
    M.Composite.add(world, c);
    joints.push(joint);
    return joint;
  }

  /** Place a beam from (ax, ay) to (bx, by). Returns the beam or null. */
  function addBeam(ax, ay, bx, by, kind) {
    const def = PARTS[kind];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < MIN_BEAM_LEN || len > def.maxLen) return null;
    const cx = (ax + bx) / 2;
    const cy = (ay + by) / 2;
    const angle = Math.atan2(by - ay, bx - ax);
    const body = M.Bodies.rectangle(cx, cy, len, def.thickness, {
      angle, density: def.density, friction: 0.6, restitution: 0,
      label: `beam-${kind}`,
    });
    M.Composite.add(world, body);
    const beam = {
      id: nextId, kind, body, ax, ay, bx, by, len,
      cost: Math.ceil(len / 20) * def.unitCost,
    };
    nextId += 1;
    beams.push(beam);

    // Join to every beam and anchor that shares an endpoint. At an anchor
    // point the anchor pin alone holds the beam; adding beam-to-beam pins
    // there over-constrains the solver and the joints tear themselves apart.
    const ends = [{ x: ax, y: ay }, { x: bx, y: by }];
    for (const end of ends) {
      const k = key(end.x, end.y);
      const anchor = anchors.find((a) => key(a.x, a.y) === k);
      if (anchor) {
        addJoint(beam.body, toLocal(beam.body, end.x, end.y), null, { x: anchor.x, y: anchor.y }, kind);
        continue;
      }
      for (const other of beams) {
        if (other === beam) continue;
        const otherEnds = [{ x: other.ax, y: other.ay }, { x: other.bx, y: other.by }];
        for (const oe of otherEnds) {
          if (key(oe.x, oe.y) !== k) continue;
          const mat = def.breakStretch <= PARTS[other.kind].breakStretch ? kind : other.kind;
          addJoint(beam.body, toLocal(beam.body, end.x, end.y),
            other.body, toLocal(other.body, oe.x, oe.y), mat);
        }
      }
    }
    return beam;
  }

  /** String a cable between two existing points. Returns the cable or null. */
  function addCable(pa, pb) {
    const def = PARTS.cable;
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    if (len < MIN_BEAM_LEN || len > def.maxLen) return null;
    const pts = points();
    const a = pts.get(key(pa.x, pa.y));
    const b = pts.get(key(pb.x, pb.y));
    if (!a || !b) return null;
    const bodyA = a.beam ? a.beam.body : null;
    const pointA = a.beam ? toLocal(a.beam.body, pa.x, pa.y) : { x: pa.x, y: pa.y };
    const bodyB = b.beam ? b.beam.body : null;
    const pointB = b.beam ? toLocal(b.beam.body, pb.x, pb.y) : { x: pb.x, y: pb.y };
    const c = M.Constraint.create({
      bodyA, pointA, bodyB, pointB,
      length: len, stiffness: 1, damping: 0.05,
    });
    const cable = {
      id: nextId, kind: 'cable', constraint: c,
      bodyA, pointA, bodyB, pointB,
      pa: { x: pa.x, y: pa.y }, pb: { x: pb.x, y: pb.y },
      rest: len, breakStretch: def.breakStretch,
      cost: Math.ceil(len / 20) * def.unitCost, broken: false,
    };
    nextId += 1;
    M.Composite.add(world, c);
    cables.push(cable);
    return cable;
  }

  function removeBeam(beam) {
    for (let i = joints.length - 1; i >= 0; i -= 1) {
      if (joints[i].bodyA === beam.body || joints[i].bodyB === beam.body) {
        M.Composite.remove(world, joints[i].constraint);
        joints.splice(i, 1);
      }
    }
    for (let i = cables.length - 1; i >= 0; i -= 1) {
      if (cables[i].bodyA === beam.body || cables[i].bodyB === beam.body) {
        M.Composite.remove(world, cables[i].constraint);
        cables.splice(i, 1);
      }
    }
    M.Composite.remove(world, beam.body);
    beams.splice(beams.indexOf(beam), 1);
    return beam.cost;
  }

  function beamAt(x, y) {
    let best = null;
    let bestD = 26;
    for (const beam of beams) {
      const d = M.Query.point([beam.body], { x, y }).length > 0 ? 0 : Infinity;
      if (d === 0) return beam;
      // Fall back to distance to the beam segment for thin beams.
      const dx = beam.bx - beam.ax;
      const dy = beam.by - beam.ay;
      const t = Math.max(0, Math.min(1, ((x - beam.ax) * dx + (y - beam.ay) * dy) / (beam.len * beam.len)));
      const px = beam.ax + t * dx;
      const py = beam.ay + t * dy;
      const dist = Math.hypot(x - px, y - py);
      if (dist < bestD) { bestD = dist; best = beam; }
    }
    return best;
  }

  function pointNear(x, y, radius) {
    const pts = points();
    let best = null;
    let bestD = radius;
    for (const p of pts.values()) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  /** Step the joints: slack cables go limp, overstressed joints break. */
  function updateJoints(onBreak) {
    let broke = 0;
    for (const cable of cables) {
      if (cable.broken) continue;
      const { a, b } = jointPoints(cable);
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      cable.constraint.stiffness = d <= cable.rest ? 0 : 1;
      if (d - cable.rest > cable.breakStretch) {
        cable.broken = true;
        M.Composite.remove(world, cable.constraint);
        broke += 1;
        if (onBreak) onBreak('cable', (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
    }
    for (let i = joints.length - 1; i >= 0; i -= 1) {
      const joint = joints[i];
      if (joint.broken) continue;
      const stretch = jointStretch(joint);
      if (stretch > joint.breakStretch) {
        joint.broken = true;
        const { a, b } = jointPoints(joint);
        M.Composite.remove(world, joint.constraint);
        joints.splice(i, 1);
        broke += 1;
        if (onBreak) onBreak('joint', (a.x + b.x) / 2, (a.y + b.y) / 2);
      }
    }
    return broke;
  }

  /** Stress ratio 0..1 for a beam: the worst stretch of its joints. */
  function beamStress(beam) {
    let worst = 0;
    for (const joint of joints) {
      if (joint.bodyA !== beam.body && joint.bodyB !== beam.body) continue;
      const s = jointStretch(joint) / joint.breakStretch;
      if (s > worst) worst = s;
    }
    return Math.max(0, Math.min(1, worst));
  }

  function setStatic(isStatic) {
    // Kept for callers that freeze the bridge: beams are dynamic bodies and
    // only move when the engine steps, which happens in run mode only, so
    // there is nothing to toggle. This is a no-op by design.
  }

  /** Snap every joint whose midpoint is near (x, y): the pins give way and
   * the beams become free bodies that fall. Used to stage a collapse shot. */
  function breakJointsNear(x, y, r, onBreak) {
    let broke = 0;
    for (let i = joints.length - 1; i >= 0; i -= 1) {
      const joint = joints[i];
      if (joint.broken) continue;
      const { a, b } = jointPoints(joint);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      if (Math.hypot(mx - x, my - y) > r) continue;
      joint.broken = true;
      M.Composite.remove(world, joint.constraint);
      joints.splice(i, 1);
      broke += 1;
      if (onBreak) onBreak('joint', mx, my);
    }
    return broke;
  }

  /** Rebuild the bridge from its placed specs, restoring broken joints. */
  function reset() {
    const beamSpecs = beams.map((b) => ({ ax: b.ax, ay: b.ay, bx: b.bx, by: b.by, kind: b.kind }));
    const cableSpecs = cables.map((c) => ({ pa: c.pa, pb: c.pb }));
    clear();
    for (const s of beamSpecs) addBeam(s.ax, s.ay, s.bx, s.by, s.kind);
    for (const s of cableSpecs) addCable(s.pa, s.pb);
  }

  function totalCost() {
    let sum = 0;
    for (const beam of beams) sum += beam.cost;
    for (const cable of cables) if (!cable.broken) sum += cable.cost;
    return sum;
  }

  function clear() {
    for (const beam of [...beams]) removeBeam(beam);
    for (const cable of [...cables]) {
      M.Composite.remove(world, cable.constraint);
      cables.splice(cables.indexOf(cable), 1);
    }
  }

  return {
    beams, joints, cables,
    addBeam, addCable, removeBeam, beamAt, pointNear, points,
    updateJoints, beamStress, setStatic, reset, breakJointsNear, totalCost, clear,
    jointPoints, jointStretch,
  };
}
