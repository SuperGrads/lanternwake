// Sailing for every hull on the sea, the Lantern and the raiders alike: speed from the wind and
// the canvas set, a rudder that bites at once, cargo that weighs a ship down, and hard coasts.
import { SEA } from './config.js';
import { clamp } from './geometry.js';
import { landDepth } from './islands.js';
import { sailFactor } from './wind.js';

let nextId = 1;

/** A ship of the given build at (x, y), bow pointing along `heading`. */
export function createShip(build, x, y, heading, team) {
  return {
    id: nextId++,
    team,
    x, y, heading,
    speed: 0,
    rudder: 0,
    sail: 3,
    length: build.length,
    beam: build.beam,
    masts: build.masts ?? 3,
    maxSpeed: build.maxSpeed,
    turnRate: build.turnRate,
    hull: build.hull,
    hullMax: build.hull,
    reload: { port: 0, starboard: 0 },
    wake: [],
    wakeClock: 0,
    heel: 0,
    flash: 0,
    sinking: 0,
    grounded: 0,
  };
}

/** Top speed with this much load aboard: a full hold costs up to a fifth of the ship's pace. */
export function loadFactor(cargoCount, holdMax) {
  if (holdMax <= 0) return 1;
  return 1 - 0.2 * clamp(cargoCount / holdMax, 0, 1);
}

/** Advance one ship by `dt` seconds. `load` is the cargo factor (1 when empty). Returns grounding damage. */
export function stepShip(ship, dt, wind, islands, load = 1) {
  if (ship.sinking > 0) {
    ship.sinking += dt;
    ship.speed *= 1 - 0.8 * dt;
    advance(ship, dt);
    return 0;
  }
  const windPush = 0.6 + 0.4 * wind.strength;
  const target = ship.maxSpeed * windPush * sailFactor(wind, ship.heading) * (ship.sail / 3) * load;
  // A small steerage way even in irons, so the helm always answers.
  const floor = ship.sail > 0 ? 14 : 0;
  const goal = Math.max(target, floor);
  const rate = goal > ship.speed ? 0.75 : 1.4;
  ship.speed += (goal - ship.speed) * Math.min(1, rate * dt);
  const bite = 0.5 + 0.5 * Math.min(1, ship.speed / (ship.maxSpeed * 0.45));
  ship.heading += ship.rudder * ship.turnRate * bite * dt;
  ship.heel += (ship.rudder * Math.min(1, ship.speed / 120) - ship.heel) * Math.min(1, 4 * dt);
  advance(ship, dt);
  if (ship.flash > 0) ship.flash -= dt;
  return collide(ship, islands);
}

function advance(ship, dt) {
  ship.x += Math.cos(ship.heading) * ship.speed * dt;
  ship.y += Math.sin(ship.heading) * ship.speed * dt;
  ship.wakeClock += dt;
  if (ship.wakeClock > 0.05 && ship.speed > 12) {
    ship.wakeClock = 0;
    const back = ship.length * 0.48;
    ship.wake.push({ x: ship.x - Math.cos(ship.heading) * back, y: ship.y - Math.sin(ship.heading) * back, age: 0, w: ship.beam * 0.5, v: ship.speed });
  }
  for (const w of ship.wake) w.age += dt;
  while (ship.wake.length > 0 && ship.wake[0].age > 2.4) ship.wake.shift();
  const m = 40;
  ship.x = clamp(ship.x, m, SEA.size - m);
  ship.y = clamp(ship.y, m, SEA.size - m);
}

/** Push a ship off any coast it has run onto; returns the hull damage of the grounding. */
function collide(ship, islands) {
  let damage = 0;
  for (const island of islands) {
    const depth = landDepth(island, ship.x, ship.y) + ship.beam * 0.7;
    if (depth <= 0) continue;
    const a = Math.atan2(ship.y - island.y, ship.x - island.x);
    ship.x += Math.cos(a) * depth;
    ship.y += Math.sin(a) * depth;
    if (ship.speed > 60 && ship.grounded <= 0) {
      damage += Math.round(ship.speed / 22);
      ship.grounded = 1;
    }
    ship.speed *= 0.35;
  }
  if (ship.grounded > 0) ship.grounded -= 1 / 60;
  return damage;
}

/** True once a ship's hull is gone; it then settles and slips under. */
export function isSunk(ship) {
  return ship.sinking > 3.2;
}
