// The Ashen Fleet: raiders that rise over the horizon, close in, swing their broadside to bear
// and fire, and break off to come about when the Lantern slips past their arc.
import { ENEMY_CLASSES, SPAWN } from './config.js';
import { angleDiff, clamp, dist } from './geometry.js';
import { inArc, PORT, STARBOARD, fireBroadside, sideAngle } from './cannons.js';
import { createShip } from './ship.js';
import { landDepth } from './islands.js';

/** Raise a raider of `kind` at the edge of sight from the player, on a bearing clear of land. */
export function spawnRaider(kind, player, islands, rng) {
  const build = ENEMY_CLASSES[kind];
  for (let tries = 0; tries < 20; tries += 1) {
    const a = rng.range(0, Math.PI * 2);
    const x = player.x + Math.cos(a) * SPAWN.distance;
    const y = player.y + Math.sin(a) * SPAWN.distance;
    if (islands.some((i) => landDepth(i, x, y) > -120)) continue;
    const ship = createShip(build, x, y, a + Math.PI, 'ash');
    ship.kind = kind;
    ship.build = build;
    ship.mind = { mode: 'close', side: rng.next() < 0.5 ? PORT : STARBOARD, think: 0 };
    return ship;
  }
  return null;
}

/** Which raider to raise next, heavier as the voyage wears on. */
export function nextRaiderKind(voyageTime, rng) {
  const roll = rng.next();
  if (voyageTime > 160 && roll < 0.22) return 'galleon';
  if (voyageTime > 50 && roll < 0.6) return 'brig';
  return 'cutter';
}

/**
 * One raider's helm and guns for this step: close on the player while far, then turn so the
 * chosen broadside bears and fire when the player is inside it.
 */
export function steerRaider(ship, player, islands, dt, rng, balls, effects) {
  if (ship.sinking > 0) {
    ship.rudder = 0;
    return;
  }
  const m = ship.mind;
  const d = dist(ship.x, ship.y, player.x, player.y);
  const toPlayer = Math.atan2(player.y - ship.y, player.x - ship.x);
  m.think -= dt;
  if (m.think <= 0) {
    m.think = 0.6 + rng.next() * 0.6;
    if (d > ship.build.range * 1.25) m.mode = 'close';
    else m.mode = 'broadside';
    if (ship.hull < ship.hullMax * 0.25 && ship.kind === 'cutter') m.mode = 'flee';
  }
  let want;
  if (m.mode === 'close') {
    // Lead the player a little, as a hunter does.
    const lead = clamp(d / 500, 0, 1.4);
    const px = player.x + Math.cos(player.heading) * player.speed * lead;
    const py = player.y + Math.sin(player.heading) * player.speed * lead;
    want = Math.atan2(py - ship.y, px - ship.x);
  } else if (m.mode === 'flee') {
    want = toPlayer + Math.PI;
  } else {
    // Lay the chosen side on the player: heading = bearing minus that side's quarter turn.
    want = toPlayer + (m.side === PORT ? Math.PI / 2 : -Math.PI / 2);
    if (d < ship.build.range * 0.45) want += m.side === PORT ? -0.5 : 0.5;
  }
  // Feel for land ahead and bear away from it.
  const look = ship.length * 2.2;
  const ax = ship.x + Math.cos(ship.heading) * look;
  const ay = ship.y + Math.sin(ship.heading) * look;
  for (const island of islands) {
    if (landDepth(island, ax, ay) > -60) {
      const away = Math.atan2(ay - island.y, ax - island.x);
      want = away;
    }
  }
  ship.rudder = clamp(angleDiff(ship.heading, want) * 2.2, -1, 1);
  ship.sail = m.mode === 'broadside' && d < ship.build.range * 0.7 ? 2 : 3;
  for (const side of [PORT, STARBOARD]) {
    if (ship.reload[side] <= 0 && inArc(ship, side, player.x, player.y, ship.build.range, 0.36)) {
      fireBroadside(ship, side, ship.build.guns, rng, balls, effects, { range: ship.build.range, reload: ship.build.reload, damage: 7 });
      m.side = side === PORT ? STARBOARD : PORT;
    }
  }
}

/** Bearing from the player's bow to a raider, for the lookout's horizon strip. */
export function bearingFromBow(player, ship) {
  return angleDiff(player.heading, Math.atan2(ship.y - player.y, ship.x - player.x));
}

export { sideAngle };
