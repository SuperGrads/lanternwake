// Broadsides: each side of a ship fires a fan of balls across its arc, they fly, splash or strike,
// and every hit throws splinters and smoke. Also answers "is that target inside my arc?" for aiming.
import { CANNON } from './config.js';
import { angleDiff, dist } from './geometry.js';

export const PORT = 'port';
export const STARBOARD = 'starboard';

/** Facing of a ship's broadside: port is the left of the bow, starboard the right. */
export function sideAngle(ship, side) {
  return ship.heading + (side === PORT ? -Math.PI / 2 : Math.PI / 2);
}

/** Which broadside faces a point, and how far off that side's centre line it lies. */
export function sideFacing(ship, x, y) {
  const a = Math.atan2(y - ship.y, x - ship.x);
  const off = angleDiff(ship.heading, a);
  const side = off < 0 ? PORT : STARBOARD;
  return { side, offset: Math.abs(angleDiff(sideAngle(ship, side), a)) };
}

/** True when (x, y) lies inside the given broadside's arc and range. */
export function inArc(ship, side, x, y, range = CANNON.range, halfArc = CANNON.halfArc) {
  if (dist(ship.x, ship.y, x, y) > range) return false;
  const a = Math.atan2(y - ship.y, x - ship.x);
  return Math.abs(angleDiff(sideAngle(ship, side), a)) <= halfArc;
}

/**
 * Fire one broadside of `guns` balls from `ship` into `balls`; each ball leaves its own gun port
 * along the hull and flies out across the arc. Returns false if that side is still reloading.
 */
export function fireBroadside(ship, side, guns, rng, balls, effects, opts = {}) {
  if (ship.reload[side] > 0) return false;
  const range = opts.range ?? CANNON.range;
  const damage = opts.damage ?? CANNON.damage;
  const facing = sideAngle(ship, side);
  for (let g = 0; g < guns; g += 1) {
    const along = (g / Math.max(1, guns - 1) - 0.5) * ship.length * 0.6;
    const px = ship.x + Math.cos(ship.heading) * along + Math.cos(facing) * ship.beam * 0.5;
    const py = ship.y + Math.sin(ship.heading) * along + Math.sin(facing) * ship.beam * 0.5;
    const a = facing + (g / Math.max(1, guns - 1) - 0.5) * CANNON.halfArc * 0.9 + rng.range(-CANNON.spread, CANNON.spread);
    const speed = CANNON.ballSpeed * rng.range(0.94, 1.06);
    balls.push({
      x: px, y: py,
      vx: Math.cos(a) * speed + Math.cos(ship.heading) * ship.speed * 0.6,
      vy: Math.sin(a) * speed + Math.sin(ship.heading) * ship.speed * 0.6,
      life: range / speed, age: 0, team: ship.team, damage, owner: ship.id,
    });
    effects.push({ kind: 'smoke', x: px, y: py, vx: Math.cos(facing) * 40, vy: Math.sin(facing) * 40, age: 0, life: 1.6 + rng.next(), size: 14 + rng.range(0, 10) });
    effects.push({ kind: 'flash', x: px, y: py, a: facing, age: 0, life: 0.14 });
  }
  ship.reload[side] = opts.reload ?? CANNON.reload;
  ship.heel += side === PORT ? 0.35 : -0.35;
  return true;
}

/** Tick reload timers. */
export function stepReload(ship, dt, rate = 1) {
  ship.reload.port = Math.max(0, ship.reload.port - dt * rate);
  ship.reload.starboard = Math.max(0, ship.reload.starboard - dt * rate);
}

/**
 * Move every ball; a ball that reaches a ship of the other team strikes it, one that runs out of
 * flight splashes. `onHit(ship, ball)` is called for each strike.
 */
export function stepBalls(balls, ships, dt, effects, rng, onHit) {
  for (let i = balls.length - 1; i >= 0; i -= 1) {
    const b = balls[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.age += dt;
    let struck = null;
    for (const s of ships) {
      if (s.team === b.team || s.sinking > 0) continue;
      const dx = b.x - s.x;
      const dy = b.y - s.y;
      const along = dx * Math.cos(s.heading) + dy * Math.sin(s.heading);
      const across = -dx * Math.sin(s.heading) + dy * Math.cos(s.heading);
      if (Math.abs(along) < s.length * 0.5 && Math.abs(across) < s.beam * 0.55) {
        struck = s;
        break;
      }
    }
    if (struck) {
      onHit(struck, b);
      for (let k = 0; k < 7; k += 1) {
        const a = rng.range(0, Math.PI * 2);
        effects.push({ kind: 'splinter', x: b.x, y: b.y, vx: Math.cos(a) * rng.range(40, 140), vy: Math.sin(a) * rng.range(40, 140), age: 0, life: 0.7, r: rng.range(0, 6) });
      }
      effects.push({ kind: 'smoke', x: b.x, y: b.y, vx: 0, vy: 0, age: 0, life: 2.2, size: 18 });
      balls.splice(i, 1);
    } else if (b.age >= b.life) {
      effects.push({ kind: 'splash', x: b.x, y: b.y, age: 0, life: 1.1 });
      balls.splice(i, 1);
    }
  }
}

/** Age the smoke, splashes, flashes and splinters, dropping the spent ones. */
export function stepEffects(effects, dt, wind) {
  for (let i = effects.length - 1; i >= 0; i -= 1) {
    const e = effects[i];
    e.age += dt;
    if (e.vx !== undefined) {
      e.x += e.vx * dt + (e.kind === 'smoke' ? Math.cos(wind.angle) * 26 * dt : 0);
      e.y += e.vy * dt + (e.kind === 'smoke' ? Math.sin(wind.angle) * 26 * dt : 0);
      e.vx *= 1 - 1.6 * dt;
      e.vy *= 1 - 1.6 * dt;
    }
    if (e.age >= e.life) effects.splice(i, 1);
  }
}
