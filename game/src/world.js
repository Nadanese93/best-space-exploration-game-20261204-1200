// Starlight Hauler — the world: ship, planets, economy, contracts, discoveries.
// One step of the rules forward; rendering lives in render.js, input in input.js.
import {
  ANOMALY_TYPES, BRAKE, CARGO_MAX, CHARTER_SOLS, CONTRACT_REWARDS, DOCK_RANGE,
  DRAG, FUEL_BURN_PER_SECOND, FUEL_MAX, GOAL_CREDITS, PLANETS, REFUEL_PRICE,
  RESCUE_FUEL, RESCUE_PRICE, RESOURCES, SCAN_COOLDOWN, SCAN_RANGE, SOL_SECONDS,
  THRUST, WORLD,
} from './config.js';
import { mulberry32, pickWeighted } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';
export const EVENT_NONE = 0;
export const EVENT_OVER = 1;

const HOME = PLANETS[0];

function makeShip() {
  return {
    x: HOME.x, y: HOME.y + HOME.radius + 70, vx: 0, vy: 0,
    angle: -Math.PI / 2, fuel: FUEL_MAX, thrusting: false, thrustDir: 0,
  };
}

function makeContracts(rand, sol, count) {
  const out = [];
  const dests = PLANETS.filter((p) => p.id !== 'anchorage');
  for (let i = 0; i < count; i += 1) {
    const resource = RESOURCES[Math.floor(rand() * 3)]; // ORE, WATER or GAS
    const qty = 4 + Math.floor(rand() * 5); // 4..8 units
    const dest = dests[Math.floor(rand() * dests.length)];
    out.push({
      id: `c${Math.floor(rand() * 1e9)}`, resource, qty, dest: dest.id,
      destName: dest.name, reward: qty * CONTRACT_REWARDS[resource],
      deadlineSol: sol + 3 + Math.floor(rand() * 3), done: false,
    });
  }
  return out;
}

export function createWorld(seed = 1) {
  const rand = mulberry32(seed);
  const world = {
    seed,
    rand,
    screen: SCREEN_TITLE,
    time: 0,
    sol: 1,
    ship: makeShip(),
    credits: 120,
    cargo: { ORE: 0, WATER: 0, GAS: 0, RELIC: 0 },
    contracts: makeContracts(rand, 1, 3),
    log: [],
    anomalies: [],
    particles: [],
    scan: null, // { x, y, r, max }
    scanCooldown: 0,
    docked: null, // planet id while docked
    navTarget: null, // { x, y, label }
    anomalyTimer: 18,
    stats: { discoveries: 0, trades: 0, scans: 0, distance: 0, contractsDone: 0 },
    best: 0,
    muted: false,
    message: null, // { text, until } transient centre message
    flash: 0, // discovery flash, 0..1
  };
  logLine(world, 'Charter signed — 30 sols to make your fortune.');
  logLine(world, 'Fuel up at Meridian Anchorage. Vireo buys ore cheap.');
  return world;
}

export function logLine(world, text) {
  world.log.unshift({ sol: Math.max(1, Math.floor(world.sol)), text });
  if (world.log.length > 8) world.log.length = 8;
}

export function cargoUsed(world) {
  return RESOURCES.reduce((sum, r) => sum + world.cargo[r], 0);
}

export function cargoFree(world) {
  return CARGO_MAX - cargoUsed(world);
}

function planetById(id) {
  return PLANETS.find((p) => p.id === id) || null;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function nearestPlanet(world, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of PLANETS) {
    const d = distance(world.ship.x, world.ship.y, p.x, p.y) - p.radius;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** The ship is close enough to a planet to dock. */
export function dockablePlanet(world) {
  return nearestPlanet(world, DOCK_RANGE);
}

export function tryDock(world) {
  if (world.docked) return false;
  const p = dockablePlanet(world);
  if (!p) return false;
  world.docked = p.id;
  world.ship.vx = 0;
  world.ship.vy = 0;
  logLine(world, `Docked at ${p.name}.`);
  return true;
}

export function undock(world) {
  if (!world.docked) return false;
  const p = planetById(world.docked);
  world.docked = null;
  // Nudge the ship clear of the planet so it does not re-dock at once.
  const dx = world.ship.x - p.x;
  const dy = world.ship.y - p.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  world.ship.x = p.x + (dx / d) * (p.radius + DOCK_RANGE + 8);
  world.ship.y = p.y + (dy / d) * (p.radius + DOCK_RANGE + 8);
  return true;
}

/** Buy `qty` units of `resource` at the docked planet. Returns true on success. */
export function buy(world, resource, qty = 1) {
  const p = world.docked ? planetById(world.docked) : null;
  if (!p) return false;
  const price = p.buy[resource] * qty;
  if (world.credits < price || cargoFree(world) < qty) return false;
  world.credits -= price;
  world.cargo[resource] += qty;
  world.stats.trades += 1;
  return true;
}

/** Sell `qty` units of `resource` at the docked planet. Returns true on success. */
export function sell(world, resource, qty = 1) {
  const p = world.docked ? planetById(world.docked) : null;
  if (!p) return false;
  if (world.cargo[resource] < qty) return false;
  world.credits += p.sell[resource] * qty;
  world.cargo[resource] -= qty;
  world.stats.trades += 1;
  return true;
}

/** Fill the tank at the docked planet. Returns units bought (0 when it fails). */
export function refuel(world) {
  const p = world.docked ? planetById(world.docked) : null;
  if (!p) return 0;
  const need = Math.floor(FUEL_MAX - world.ship.fuel);
  if (need <= 0) return 0;
  const afford = Math.floor(world.credits / REFUEL_PRICE);
  const qty = Math.min(need, afford);
  if (qty <= 0) return 0;
  world.ship.fuel += qty;
  world.credits -= qty * REFUEL_PRICE;
  logLine(world, `Refuelled ${qty} fuel at ${p.name} (-${qty * REFUEL_PRICE} cr).`);
  return qty;
}

/** A rescue refuel when stranded with an empty tank. */
export function rescue(world) {
  if (world.ship.fuel > 0 || world.credits < RESCUE_PRICE) return false;
  world.credits -= RESCUE_PRICE;
  world.ship.fuel = RESCUE_FUEL;
  logLine(world, `Rescue tug refuelled you (-${RESCUE_PRICE} cr).`);
  return true;
}

/** Send a scan pulse: reveals anomalies inside the range and logs what it finds. */
export function scan(world) {
  if (world.scanCooldown > 0 || world.docked) return false;
  world.scan = { x: world.ship.x, y: world.ship.y, r: 10, max: SCAN_RANGE };
  world.scanCooldown = SCAN_COOLDOWN;
  world.stats.scans += 1;
  let found = 0;
  for (const a of world.anomalies) {
    if (!a.revealed && distance(world.ship.x, world.ship.y, a.x, a.y) <= SCAN_RANGE) {
      a.revealed = true;
      found += 1;
    }
  }
  if (found > 0) logLine(world, `Scan picked up ${found} anomal${found === 1 ? 'y' : 'ies'} — fly close to investigate.`);
  return true;
}

/** Discover a revealed anomaly by flying close to it. */
function discover(world, anomaly) {
  anomaly.found = true;
  world.credits += anomaly.value;
  world.stats.discoveries += 1;
  world.flash = 1;
  if (anomaly.kind === 'derelict') world.cargo.RELIC = Math.min(CARGO_MAX, world.cargo.RELIC + 1);
  logLine(world, `Discovered ${anomaly.label} — +${anomaly.value} cr${anomaly.kind === 'derelict' ? ', +1 RELIC' : ''}.`);
  world.message = { text: `${anomaly.label} — +${anomaly.value} cr`, until: world.time + 2.5 };
  // A discovery can open a new contract: the finder gets first refusal.
  if (world.contracts.length < 4 && world.rand() < 0.6) {
    const dest = PLANETS[Math.floor(world.rand() * PLANETS.length)];
    const resource = RESOURCES[Math.floor(world.rand() * 3)];
    const qty = 4 + Math.floor(world.rand() * 4);
    world.contracts.push({
      id: `c${Math.floor(world.rand() * 1e9)}`, resource, qty, dest: dest.id,
      destName: dest.name, reward: qty * CONTRACT_REWARDS[resource],
      deadlineSol: Math.floor(world.sol) + 3, done: false,
    });
    logLine(world, `New contract posted: ${qty} ${resource} to ${dest.name}.`);
  }
}

function spawnAnomaly(world) {
  const type = pickWeighted(world.rand, ANOMALY_TYPES);
  const angle = world.rand() * Math.PI * 2;
  const radius = 500 + world.rand() * 500;
  const cx = WORLD.width / 2 + Math.cos(angle) * radius;
  const cy = WORLD.height / 2 + Math.sin(angle) * radius;
  world.anomalies.push({
    kind: type.kind, label: type.label, value: type.value, color: type.color,
    x: Math.max(80, Math.min(WORLD.width - 80, cx)),
    y: Math.max(80, Math.min(WORLD.height - 80, cy)),
    revealed: false, found: false, pulse: world.rand() * Math.PI * 2,
  });
}

function checkContracts(world) {
  if (!world.docked) return;
  const p = planetById(world.docked);
  for (const c of world.contracts) {
    if (c.done || c.dest !== p.id) continue;
    if (world.cargo[c.resource] >= c.qty) {
      world.cargo[c.resource] -= c.qty;
      world.credits += c.reward;
      c.done = true;
      world.stats.contractsDone += 1;
      logLine(world, `Contract done: ${c.qty} ${c.resource} to ${c.destName} — +${c.reward} cr.`);
      world.message = { text: `Contract complete — +${c.reward} cr`, until: world.time + 2.5 };
    }
  }
  world.contracts = world.contracts.filter((c) => !c.done);
  if (world.contracts.length < 3) {
    world.contracts.push(...makeContracts(world.rand, Math.floor(world.sol), 3 - world.contracts.length));
  }
}

function expireContracts(world) {
  const now = Math.floor(world.sol);
  for (const c of world.contracts) {
    if (!c.done && c.deadlineSol < now) {
      logLine(world, `Contract expired: ${c.qty} ${c.resource} to ${c.destName}.`);
    }
  }
  world.contracts = world.contracts.filter((c) => c.done || c.deadlineSol >= now);
}

/**
 * One fixed step of the rules. `input` is { up, down, left, right, brake, dock, scan, rescue }.
 * Returns EVENT_OVER when the charter ends (win or loss is read from world.screen).
 */
export function stepWorld(world, dt, input) {
  if (world.screen !== SCREEN_PLAY) return EVENT_NONE;
  world.time += dt;
  const prevSol = Math.floor(world.sol);
  world.sol = 1 + world.time / SOL_SECONDS;
  if (Math.floor(world.sol) !== prevSol) expireContracts(world);

  const ship = world.ship;
  if (world.scanCooldown > 0) world.scanCooldown -= dt;
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt * 0.8);

  // Scan pulse grows and fades.
  if (world.scan) {
    world.scan.r += 320 * dt;
    if (world.scan.r >= world.scan.max) world.scan = null;
  }

  if (world.docked) {
    // Docked: no flying, but contracts settle and the clock runs.
    checkContracts(world);
  } else {
    // Thrust: 8-way, with inertia and mild drag so the drift is visible.
    let tx = 0;
    let ty = 0;
    if (input.left) tx -= 1;
    if (input.right) tx += 1;
    if (input.up) ty -= 1;
    if (input.down) ty += 1;
    if (tx !== 0 || ty !== 0) {
      const len = Math.hypot(tx, ty);
      tx /= len;
      ty /= len;
      if (ship.fuel > 0) {
        ship.vx += tx * THRUST * dt;
        ship.vy += ty * THRUST * dt;
        ship.fuel = Math.max(0, ship.fuel - FUEL_BURN_PER_SECOND * dt);
        ship.thrusting = true;
        ship.thrustDir = Math.atan2(ty, tx);
        ship.angle = ship.thrustDir;
        // Engine particles trail behind the burn.
        for (let i = 0; i < 2; i += 1) {
          world.particles.push({
            x: ship.x - Math.cos(ship.angle) * 14, y: ship.y - Math.sin(ship.angle) * 14,
            vx: -Math.cos(ship.angle) * 60 + (world.rand() - 0.5) * 40,
            vy: -Math.sin(ship.angle) * 60 + (world.rand() - 0.5) * 40,
            life: 0.4, max: 0.4, size: 2.5, color: '#ffb347',
          });
        }
      } else {
        ship.thrusting = false;
      }
    } else {
      ship.thrusting = false;
    }
    const drag = input.brake ? BRAKE : DRAG;
    ship.vx *= Math.max(0, 1 - drag * dt);
    ship.vy *= Math.max(0, 1 - drag * dt);
    const speed = Math.hypot(ship.vx, ship.vy);
    world.stats.distance += speed * dt;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The system edge is a soft wall: bounce gently back inside.
    if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }
    // Planets are solid: slide around them instead of passing through.
    for (const p of PLANETS) {
      const d = distance(ship.x, ship.y, p.x, p.y);
      if (d < p.radius + 12 && d > 0.01) {
        const push = (p.radius + 12 - d);
        ship.x += ((ship.x - p.x) / d) * push;
        ship.y += ((ship.y - p.y) / d) * push;
        const nx = (ship.x - p.x) / d;
        const ny = (ship.y - p.y) / d;
        const dot = ship.vx * nx + ship.vy * ny;
        if (dot < 0) { ship.vx -= dot * nx; ship.vy -= dot * ny; }
      }
    }
    // Discoveries: a revealed anomaly found by flying close.
    for (const a of world.anomalies) {
      if (!a.found && a.revealed && distance(ship.x, ship.y, a.x, a.y) < 90) discover(world, a);
    }
    if (input.dock) tryDock(world);
    if (input.scan) scan(world);
    if (input.rescue) rescue(world);
  }

  // Anomalies drift in over time; at most three at once.
  world.anomalyTimer -= dt;
  if (world.anomalyTimer <= 0) {
    world.anomalyTimer = 22 + world.rand() * 10;
    if (world.anomalies.filter((a) => !a.found).length < 3) spawnAnomaly(world);
  }
  // Particles age out.
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);

  // Win: the goal is reached. Loss: the charter ends first.
  if (world.credits >= GOAL_CREDITS) {
    world.screen = SCREEN_WIN;
    world.best = Math.max(world.best, world.credits);
    return EVENT_OVER;
  }
  if (world.sol >= CHARTER_SOLS) {
    world.screen = SCREEN_OVER;
    world.best = Math.max(world.best, world.credits);
    return EVENT_OVER;
  }
  return EVENT_NONE;
}

/** Reset the world for a new game, keeping the seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  fresh.best = world.best;
  fresh.muted = world.muted;
  Object.keys(world).forEach((k) => { delete world[k]; });
  Object.assign(world, fresh);
  world.screen = SCREEN_PLAY;
}
