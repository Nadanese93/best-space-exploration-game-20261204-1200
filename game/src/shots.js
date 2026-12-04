// The screenshot scenes behind ?shot=launch|route|trade|discovery. Each one plays the real
// rules forward from a fresh seeded world for a fixed number of steps, steered by a simple
// autopilot (burn toward the target, brake as it closes, dock, trade, scan), so the frame is
// what a short game really looks like and the same seed always gives the same frame.
import { PLANETS, SCAN_RANGE, STEP } from './config.js';
import { SCREEN_PLAY, buy, createWorld, refuel, scan, sell, stepWorld, tryDock } from './world.js';

const SAMPLE = STEP;

/**
 * Steer the ship toward (tx, ty): thrust in the direction of the velocity the ship
 * still needs, brake when close. Returns the input for one step.
 */
function steerTo(world, tx, ty) {
  const s = world.ship;
  const dx = tx - s.x;
  const dy = ty - s.y;
  const d = Math.hypot(dx, dy);
  const want = Math.min(220, d * 1.6); // desired speed: fast far away, slow up close
  const vx = (dx / Math.max(1, d)) * want;
  const vy = (dy / Math.max(1, d)) * want;
  const ax = vx - s.vx;
  const ay = vy - s.vy;
  const input = { up: false, down: false, left: false, right: false, brake: false, dock: false, scan: false, rescue: false };
  if (d < 26) {
    input.brake = true;
    return input;
  }
  if (ax > 30) input.right = true;
  if (ax < -30) input.left = true;
  if (ay > 30) input.down = true;
  if (ay < -30) input.up = true;
  return input;
}

function planet(id) {
  return PLANETS.find((p) => p.id === id);
}

/** Fly to a planet and dock, with a step budget. Returns true when docked. */
function flyAndDock(world, target, maxSeconds) {
  const steps = Math.floor(maxSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const input = steerTo(world, target.x, target.y);
    stepWorld(world, SAMPLE, input);
    if (world.docked === target.id) return true;
    const near = Math.hypot(world.ship.x - target.x, world.ship.y - target.y) - target.radius;
    if (near < 26) {
      stepWorld(world, SAMPLE, { ...input, dock: true });
      if (world.docked === target.id) return true;
    }
  }
  return world.docked === target.id;
}

function idle(world, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  const input = { up: false, down: false, left: false, right: false, brake: false, dock: false, scan: false, rescue: false };
  for (let i = 0; i < steps; i += 1) stepWorld(world, SAMPLE, input);
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * launch: the title screen over the home system. route: mid-flight to Kessar with a
 * nav line, a scan just fired and cargo aboard. trade: docked at Vireo with the trade
 * panel open. discovery: a scan pulse revealing an anomaly at Nadir Drift.
 */
export function stageShot(name, world) {
  if (name === 'route') {
    world.screen = SCREEN_PLAY;
    const vireo = planet('vireo');
    flyAndDock(world, vireo, 60);
    buy(world, 'ORE', 8);
    refuel(world);
    // Undock by hand: step away from the planet.
    world.docked = null;
    world.ship.x = vireo.x + vireo.radius + 60;
    world.ship.y = vireo.y;
    world.ship.vx = 60;
    world.ship.vy = -20;
    const kessar = planet('kessar');
    world.navTarget = { x: kessar.x, y: kessar.y, label: kessar.name };
    // Fly toward Kessar for a while, firing one scan on the way.
    for (let i = 0; i < Math.floor(26 / SAMPLE); i += 1) {
      const input = steerTo(world, kessar.x, kessar.y);
      if (i === Math.floor(10 / SAMPLE)) input.scan = true;
      stepWorld(world, SAMPLE, input);
      if (world.docked) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'trade') {
    world.screen = SCREEN_PLAY;
    const vireo = planet('vireo');
    flyAndDock(world, vireo, 60);
    buy(world, 'ORE', 8);
    buy(world, 'GAS', 4);
    refuel(world);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'discovery') {
    world.screen = SCREEN_PLAY;
    // Seed one revealed anomaly near Nadir Drift and fly to it.
    const nadir = planet('nadir');
    world.anomalies.push({
      kind: 'derelict', label: "Derelict 'Kestrel'", value: 45, color: '#ffd76a',
      x: nadir.x + 180, y: nadir.y - 120, revealed: true, found: false, pulse: 0,
    });
    const target = world.anomalies[0];
    for (let i = 0; i < Math.floor(70 / SAMPLE); i += 1) {
      const input = steerTo(world, target.x, target.y);
      stepWorld(world, SAMPLE, input);
      if (target.found) break;
    }
    // Fire a fresh scan pulse so the frame shows the ring expanding.
    world.scan = { x: world.ship.x, y: world.ship.y, r: 60, max: SCAN_RANGE };
    world.flash = 0.7;
    return { screen: SCREEN_PLAY };
  }
  // launch (and any unknown name): the title screen after a few idle seconds.
  idle(world, 3);
  return { screen: 'title' };
}

export { createWorld };
