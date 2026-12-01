// The rules of a voyage: the Lantern's crew, shot, gold and hold; raiders gathering over the
// horizon; plunder floating from sunk hulls; buried caches; and the quay at Lantern Haven.
import { CANNON, ENEMY_CLASSES, GOODS, PLAYER_SHIP, SEA, SPAWN, STEP, UPGRADES } from './config.js';
import { dist } from './geometry.js';
import { createRng } from './rng.js';
import { createWind, stepWind } from './wind.js';
import { createIslands, nearestIsland, treasureSpot } from './islands.js';
import { createShip, isSunk, loadFactor, stepShip } from './ship.js';
import { fireBroadside, PORT, stepBalls, stepEffects, stepReload } from './cannons.js';
import { nextRaiderKind, spawnRaider, steerRaider } from './raiders.js';

/** Bits `stepVoyage` returns, so the sound and the log know what happened this step. */
export const EVENT = { FIRE: 1, HIT_THEM: 2, HIT_US: 4, SPLASH: 8, COIN: 16, SINK: 32, SAIL_HO: 64, DIG: 128, LOST: 256, GROUND: 512 };

const DIG_TIME = 2.4;
const DOCK_RANGE = 190;

/** A fresh voyage from `seed`: the Lantern under sail beside Lantern Haven. */
export function createVoyage(seed) {
  const rng = createRng(seed);
  const islands = createIslands(rng);
  const port = islands[0];
  const player = createShip({ ...PLAYER_SHIP, masts: 3 }, port.x + port.r + 230, port.y + 60, -0.35, 'lantern');
  player.sail = 2;
  return {
    seed, rng, time: 0, day: 1,
    wind: createWind(rng),
    islands, port, player,
    crew: PLAYER_SHIP.crew, crewMax: PLAYER_SHIP.crewMax,
    shot: PLAYER_SHIP.shot, gold: 50,
    cargo: { rum: 2, spice: 0, silk: 0 }, holdMax: PLAYER_SHIP.holdMax,
    guns: PLAYER_SHIP.gunsPerSide, speedBonus: 1, owned: {},
    raiders: [], balls: [], effects: [], flotsam: [],
    log: [{ text: 'The Lantern weighs anchor off Lantern Haven.', age: 0 }],
    spawnClock: SPAWN.first, sunk: 0, plunder: 0,
    dig: null, prompt: '', lost: false, sightings: new Set(),
  };
}

export function cargoCount(v) {
  return v.cargo.rum + v.cargo.spice + v.cargo.silk;
}

export function say(v, text) {
  v.log.unshift({ text, age: 0 });
  if (v.log.length > 6) v.log.pop();
}

/** Reload pace from the crew aboard: a full crew loads half again as fast as a skeleton one. */
export function reloadRate(v) {
  return 0.6 + CANNON.crewReloadBonus * (v.crew / v.crewMax) + (v.owned.crew ?? 0) * 0.08;
}

/** Fire the Lantern's `side` broadside if loaded and shot remains. */
export function playerFire(v, side) {
  if (v.lost || v.shot <= 0) return 0;
  const guns = Math.min(v.guns, v.shot);
  if (!fireBroadside(v.player, side, guns, v.rng, v.balls, v.effects, { reload: CANNON.reload })) return 0;
  v.shot -= guns;
  return EVENT.FIRE;
}

/**
 * One fixed step. `input` is { rudder (-1..1), sail (0..3), fire: 'port'|'starboard'|null, act }.
 * Returns the EVENT bits of what happened.
 */
export function stepVoyage(v, input) {
  const dt = STEP;
  let events = 0;
  v.time += dt;
  v.day = 1 + Math.floor(v.time / 120);
  stepWind(v.wind, dt, v.time, v.rng);
  const p = v.player;
  if (!v.lost) {
    p.rudder = input.rudder * (v.crew < 6 ? 0.5 : 1);
    p.sail = input.sail;
    p.maxSpeed = PLAYER_SHIP.maxSpeed * v.speedBonus;
    if (input.fire) events |= playerFire(v, input.fire);
  }
  const grounding = stepShip(p, dt, v.wind, v.islands, loadFactor(cargoCount(v), v.holdMax));
  if (grounding > 0) {
    p.hull -= grounding;
    say(v, 'Aground! The keel scrapes the shoal.');
    events |= EVENT.GROUND | EVENT.HIT_US;
  }
  stepReload(p, dt, reloadRate(v));

  for (const r of v.raiders) {
    steerRaider(r, p, v.islands, dt, v.rng, v.balls, v.effects);
    const fired = r.reload.port === r.build.reload || r.reload.starboard === r.build.reload;
    if (fired) events |= EVENT.FIRE;
    stepShip(r, dt, v.wind, v.islands, 1);
    stepReload(r, dt, 1);
  }

  const ships = [p, ...v.raiders];
  stepBalls(v.balls, ships, dt, v.effects, v.rng, (ship, ball) => {
    ship.hull -= ball.damage;
    ship.flash = 0.25;
    if (ship === p) {
      events |= EVENT.HIT_US;
      if (v.rng.next() < 0.35 && v.crew > 0) v.crew -= 1;
    } else {
      events |= EVENT.HIT_THEM;
    }
    if (ship.hull <= 0 && ship.sinking === 0) {
      ship.hull = 0;
      ship.sinking = 0.01;
      if (ship !== p) {
        v.sunk += 1;
        events |= EVENT.SINK;
        say(v, `${ship.build.name} strikes her colours and founders!`);
        dropPlunder(v, ship);
      }
    }
  });
  if (v.effects.some((e) => e.kind === 'splash' && e.age === 0)) events |= EVENT.SPLASH;
  stepEffects(v.effects, dt, v.wind);

  for (let i = v.raiders.length - 1; i >= 0; i -= 1) if (isSunk(v.raiders[i])) v.raiders.splice(i, 1);

  // Raiders gather over the horizon.
  v.spawnClock -= dt;
  if (v.spawnClock <= 0 && !v.lost) {
    v.spawnClock = SPAWN.every * v.rng.range(0.8, 1.2);
    if (v.raiders.length < SPAWN.maxAlive) {
      const r = spawnRaider(nextRaiderKind(v.time, v.rng), p, v.islands, v.rng);
      if (r) {
        v.raiders.push(r);
        say(v, `Sail ho! ${r.build.name} sighted on the horizon.`);
        events |= EVENT.SAIL_HO;
      }
    }
  }

  events |= collectFlotsam(v);
  events |= workShore(v, input.act);

  for (const l of v.log) l.age += dt;
  if (p.hull <= 0 && !v.lost) {
    p.hull = 0;
    p.sinking = 0.01;
    v.lost = true;
    say(v, 'The Lantern is holed below the waterline...');
    events |= EVENT.LOST;
  }
  return events;
}

function dropPlunder(v, ship) {
  const build = ENEMY_CLASSES[ship.kind];
  const kinds = Object.keys(GOODS);
  for (let i = 0; i < build.cargo; i += 1) {
    const a = v.rng.range(0, Math.PI * 2);
    const d = v.rng.range(10, 60);
    v.flotsam.push({ x: ship.x + Math.cos(a) * d, y: ship.y + Math.sin(a) * d, kind: v.rng.pick(kinds), bob: v.rng.range(0, 6), age: 0 });
  }
  v.flotsam.push({ x: ship.x, y: ship.y, kind: 'gold', amount: build.bounty, bob: 0, age: 0 });
}

function collectFlotsam(v) {
  let events = 0;
  const p = v.player;
  for (let i = v.flotsam.length - 1; i >= 0; i -= 1) {
    const f = v.flotsam[i];
    f.age += STEP;
    if (dist(p.x, p.y, f.x, f.y) > 48 || v.lost) continue;
    if (f.kind === 'gold') {
      v.gold += f.amount;
      v.plunder += f.amount;
      say(v, `Hauled aboard a chest: +${f.amount} gold.`);
    } else if (cargoCount(v) < v.holdMax) {
      v.cargo[f.kind] += 1;
      say(v, `A crate of ${GOODS[f.kind].label.toLowerCase()} swung into the hold.`);
    } else continue;
    v.flotsam.splice(i, 1);
    events |= EVENT.COIN;
  }
  return events;
}

/** The quay, the caches and the coves: what the Lantern can do close to land this step. */
function workShore(v, act) {
  const p = v.player;
  v.prompt = '';
  if (v.lost) return 0;
  const { island, gap } = nearestIsland(v.islands, p.x, p.y);
  if (!island) return 0;
  if (island.kind === 'port' && gap < DOCK_RANGE) {
    v.prompt = p.speed < 70 ? 'Press P to tie up at the Lantern Haven quay' : 'Shorten sail to come alongside the quay';
    return 0;
  }
  let events = 0;
  if (island.treasure && !island.treasure.found) {
    const [tx, ty] = treasureSpot(island);
    const d = dist(p.x, p.y, tx, ty);
    if (d < 230) {
      if (p.speed < 45) {
        v.prompt = `Hold F to row ashore and dig at ${island.name}`;
        if (act) {
          v.dig = v.dig && v.dig.island === island ? v.dig : { island, t: 0 };
          v.dig.t += STEP;
          if (v.dig.t >= DIG_TIME) {
            island.treasure.found = true;
            v.gold += island.treasure.gold;
            v.plunder += island.treasure.gold;
            say(v, `X marks it! ${island.treasure.gold} gold dug up on ${island.name}.`);
            v.dig = null;
            events |= EVENT.DIG | EVENT.COIN;
          }
        } else v.dig = null;
      } else v.prompt = `A cache is marked on ${island.name}: shorten sail to dig`;
      return events;
    }
  }
  if (island.goods && gap < 160 && p.speed < 45) {
    v.prompt = `Press F to load ${GOODS[island.goods].label.toLowerCase()} from the ${island.name} cove`;
    if (act && cargoCount(v) < v.holdMax) {
      const room = v.holdMax - cargoCount(v);
      const n = Math.min(3, room);
      v.cargo[island.goods] += n;
      say(v, `Loaded ${n} crates of ${GOODS[island.goods].label.toLowerCase()} at ${island.name}.`);
      island.goods = null;
      events |= EVENT.COIN;
    }
  }
  return events;
}

/** True when the Lantern may tie up at the quay. */
export function canDock(v) {
  const { island, gap } = nearestIsland(v.islands, v.player.x, v.player.y);
  return !v.lost && island?.kind === 'port' && gap < DOCK_RANGE && v.player.speed < 70;
}

/** Sell every crate in the hold at the quay. */
export function sellCargo(v) {
  let total = 0;
  for (const k of Object.keys(GOODS)) {
    total += v.cargo[k] * GOODS[k].price;
    v.cargo[k] = 0;
  }
  v.gold += total;
  v.plunder += total;
  if (total > 0) say(v, `Sold the hold for ${total} gold.`);
  return total;
}

/** Quay services beyond the refits: repairs and fresh shot. */
export const SERVICES = [
  { id: 'repair', label: 'Caulk and patch', detail: 'mend the hull', cost: 40 },
  { id: 'shot', label: 'Powder and shot', detail: '+24 balls', cost: 30 },
];

/** Buy refit or service `id` if the purse allows; returns true when bought. */
export function buy(v, id) {
  const item = UPGRADES.find((u) => u.id === id) ?? SERVICES.find((s) => s.id === id);
  if (!item || v.gold < item.cost) return false;
  if (id === 'repair' && v.player.hull >= v.player.hullMax) return false;
  v.gold -= item.cost;
  v.owned[id] = (v.owned[id] ?? 0) + 1;
  const p = v.player;
  if (id === 'hull') {
    p.hullMax += 30;
    p.hull = p.hullMax;
  } else if (id === 'guns') v.guns += 1;
  else if (id === 'sails') v.speedBonus *= 1.12;
  else if (id === 'hold') v.holdMax += 6;
  else if (id === 'crew') {
    v.crewMax += 6;
    v.crew = Math.min(v.crewMax, v.crew + 6);
  } else if (id === 'repair') p.hull = p.hullMax;
  else if (id === 'shot') v.shot += 24;
  say(v, `${item.label} bought at the quay.`);
  return true;
}

/** Edge of the charted sea: distance from the player to the fog. */
export function fogDistance(v) {
  const p = v.player;
  return Math.min(p.x, p.y, SEA.size - p.x, SEA.size - p.y);
}

export { PORT };
