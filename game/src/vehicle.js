// The rover: a chassis with two driven wheels on axles. It starts on the
// left cliff and drives right. It wins by reaching the far cliff, and loses
// by falling into the gorge.

import { VEHICLE } from './config.js';

const M = window.Matter;

export function createVehicle(engine, startX, groundY) {
  const world = engine.world;
  const half = VEHICLE.chassisW / 2 - 15;
  const chassis = M.Bodies.rectangle(startX, groundY - 22, VEHICLE.chassisW, VEHICLE.chassisH, {
    density: VEHICLE.density, friction: 0.4, restitution: 0, label: 'rover-chassis',
  });
  const wheelY = groundY - VEHICLE.wheelR + 2;
  const wheelL = M.Bodies.circle(startX - half, wheelY, VEHICLE.wheelR, {
    density: VEHICLE.density, friction: 0.9, restitution: 0, label: 'rover-wheel',
  });
  const wheelR = M.Bodies.circle(startX + half, wheelY, VEHICLE.wheelR, {
    density: VEHICLE.density, friction: 0.9, restitution: 0, label: 'rover-wheel',
  });
  const axleL = M.Constraint.create({
    bodyA: chassis, pointA: { x: -half, y: 6 },
    bodyB: wheelL, pointB: { x: 0, y: 0 },
    length: 0, stiffness: 1,
  });
  const axleR = M.Constraint.create({
    bodyA: chassis, pointA: { x: half, y: 6 },
    bodyB: wheelR, pointB: { x: 0, y: 0 },
    length: 0, stiffness: 1,
  });
  M.Composite.add(world, [chassis, wheelL, wheelR, axleL, axleR]);

  let driving = false;

  function drive() {
    if (!driving) return;
    // Spin the wheels so the rover rolls right.
    M.Body.setAngularVelocity(wheelL, VEHICLE.wheelSpeed);
    M.Body.setAngularVelocity(wheelR, VEHICLE.wheelSpeed);
    // Self-leveling: a restoring torque proportional to tilt, so the rover
    // stays upright on a deck that sags instead of nosediving off it.
    chassis.torque = -chassis.angle * 0.6 * chassis.mass;
  }

  function reset(x, y) {
    M.Body.setPosition(chassis, { x, y: y - 22 });
    M.Body.setVelocity(chassis, { x: 0, y: 0 });
    M.Body.setAngle(chassis, 0);
    M.Body.setAngularVelocity(chassis, 0);
    M.Body.setPosition(wheelL, { x: x - half, y: y - VEHICLE.wheelR + 2 });
    M.Body.setVelocity(wheelL, { x: 0, y: 0 });
    M.Body.setAngle(wheelL, 0);
    M.Body.setAngularVelocity(wheelL, 0);
    M.Body.setPosition(wheelR, { x: x + half, y: y - VEHICLE.wheelR + 2 });
    M.Body.setVelocity(wheelR, { x: 0, y: 0 });
    M.Body.setAngle(wheelR, 0);
    M.Body.setAngularVelocity(wheelR, 0);
    driving = false;
  }

  function remove() {
    M.Composite.remove(world, [chassis, wheelL, wheelR, axleL, axleR]);
  }

  return {
    chassis, wheelL, wheelR,
    get driving() { return driving; },
    setDriving(v) { driving = v; },
    drive, reset, remove,
  };
}
