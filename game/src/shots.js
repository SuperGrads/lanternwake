// The screenshot scenes behind ?shot=battle|queen|dig|quay|title|wreck. Each builds a real voyage from a
// seed and plays the real rules forward (wind, sailing, raider helms, broadsides in flight), so
// the frame is the game's own render and the same seed always gives the same picture.
import { STEP } from './config.js';
import { createVoyage, say, stepVoyage } from './voyage.js';
import { PORT, STARBOARD, fireBroadside } from './cannons.js';
import { spawnRaider } from './raiders.js';
import { createShip } from './ship.js';
import { ENEMY_CLASSES } from './config.js';
import { treasureSpot } from './islands.js';

function run(v, seconds, input) {
  for (let i = 0; i < seconds / STEP; i += 1) stepVoyage(v, typeof input === 'function' ? input(i * STEP) : input);
}

function raider(v, kind, dx, dy, heading, mode, side) {
  const p = v.player;
  const ship = createShip(ENEMY_CLASSES[kind], p.x + dx, p.y + dy, heading, 'ash');
  ship.kind = kind;
  ship.build = ENEMY_CLASSES[kind];
  ship.mind = { mode, side, think: 5 };
  ship.speed = ship.maxSpeed * 0.6;
  v.raiders.push(ship);
  return ship;
}

/** Mark the first `n` commissions done, as a voyage that far along would have them. */
function worked(v, n, have = 0) {
  v.commissions.forEach((c, i) => {
    c.done = i < n;
    c.have = i < n ? c.need : 0;
  });
  v.commissionIndex = n;
  if (v.commissions[n]) v.commissions[n].have = have;
}

/** Stage scene `name` from `seed`; returns { voyage, screen, time, aimSide, cam? }. */
export function stageShot(name, seed) {
  const v = createVoyage(seed);
  v.spawnClock = 999;
  if (name === 'title') {
    v.wind.angle = 0.3;
    run(v, 6, { rudder: 0.1, sail: 2, fire: null, act: false });
    return { voyage: v, screen: 'title', time: 2.2, aimSide: STARBOARD };
  }
  if (name === 'queen') return stageQueen(v);
  if (name === 'dig') return stageDig(v);
  if (name === 'quay') {
    worked(v, 4, 0);
    v.sunk = 4;
    v.gold = 412;
    v.cargo = { rum: 3, spice: 4, silk: 2 };
    v.player.hull = 71;
    v.owned.guns = 1;
    v.guns = 5;
    run(v, 1, { rudder: 0, sail: 0, fire: null, act: false });
    say(v, 'Tied up at the Lantern Haven quay.');
    return { voyage: v, screen: 'quay', time: 1.4, aimSide: STARBOARD };
  }
  if (name === 'wreck') {
    worked(v, 3, 1);
    v.wind.angle = 1.2;
    run(v, 4, { rudder: 0.2, sail: 3, fire: null, act: false });
    v.sunk = 7;
    v.plunder = 1184;
    v.gold = 236;
    v.crew = 11;
    v.time = 1320;
    v.day = 12;
    v.islands.slice(1, 4).forEach((i) => i.treasure && (i.treasure.found = true));
    raider(v, 'galleon', 260, -140, 2.6, 'broadside', PORT);
    v.player.hull = 0;
    v.player.sinking = 2.2;
    v.lost = true;
    return { voyage: v, screen: 'wreck', time: 3.1, aimSide: STARBOARD };
  }
  // The battle: the Lantern on a beam reach off a treasure island, a brig closing to starboard
  // with balls already flying both ways, a cutter ahead and a galleon rising on the horizon.
  const target = v.islands.find((i) => i.kind === 'wild' && i.treasure) ?? v.islands[1];
  v.player.x = target.x + target.r + 420;
  v.player.y = target.y + 420;
  v.player.heading = -1.25;
  v.wind.angle = -1.25 + Math.PI / 2 + 0.25;
  v.wind.drift = 0;
  v.player.sail = 3;
  v.gold = 287;
  v.plunder = 345;
  v.sunk = 2;
  v.crew = 21;
  v.shot = 28;
  v.cargo = { rum: 3, spice: 2, silk: 1 };
  v.player.hull = 78;
  worked(v, 3, 2);
  run(v, 3.2, { rudder: 0, sail: 3, fire: null, act: false });
  const p = v.player;
  const brig = raider(v, 'brig', 0, 0, p.heading + 0.15, 'broadside', PORT);
  brig.x = p.x + Math.cos(p.heading + 1.45) * 290;
  brig.y = p.y + Math.sin(p.heading + 1.45) * 290;
  const cutter = raider(v, 'cutter', 0, 0, p.heading + Math.PI - 0.4, 'broadside', STARBOARD);
  cutter.x = p.x + Math.cos(p.heading - 1.3) * 330;
  cutter.y = p.y + Math.sin(p.heading - 1.3) * 330;
  const galleon = raider(v, 'galleon', 0, 0, p.heading + Math.PI, 'close', PORT);
  galleon.x = p.x + Math.cos(p.heading + 0.5) * 1500;
  galleon.y = p.y + Math.sin(p.heading + 0.5) * 1500;
  v.flotsam.push({ x: p.x - 160, y: p.y + 120, kind: 'gold', amount: 90, bob: 1, age: 0 });
  v.flotsam.push({ x: p.x - 120, y: p.y + 170, kind: 'spice', bob: 2, age: 0 });
  v.flotsam.push({ x: p.x - 200, y: p.y + 60, kind: 'silk', bob: 3, age: 0 });
  v.log = [];
  say(v, 'A Cutter of the Ashen Fleet founders astern.');
  say(v, 'Sail ho! A Cinder galleon on the horizon.');
  say(v, 'Ashen brig closing to starboard: run out the guns!');
  say(v, 'Starboard battery, FIRE!');
  const pin = () => {
    // Hold the raiders on their marks while the shot flies, so the frame shows the exchange.
    brig.rudder = 0;
    cutter.rudder = 0;
  };
  run(v, 0.3, () => (pin(), { rudder: 0, sail: 3, fire: null, act: false }));
  fireBroadside(v.player, PORT, v.guns, v.rng, v.balls, v.effects, {});
  v.shot -= v.guns;
  run(v, 0.16, { rudder: 0, sail: 3, fire: null, act: false });
  brig.reload.port = 0;
  fireBroadside(brig, PORT, 3, v.rng, v.balls, v.effects, { range: brig.build.range, reload: 4, damage: 7 });
  run(v, 0.2, { rudder: 0, sail: 3, fire: null, act: false });
  v.player.reload.starboard = 0;
  v.player.hull = 74;
  void spawnRaider;
  return { voyage: v, screen: 'sea', time: 4.6, aimSide: STARBOARD };
}

/**
 * The flagship duel: the last commission, the Cinder Queen under black canvas trading broadsides
 * with a refitted Lantern, an Ashen cutter running in to help her.
 */
function stageQueen(v) {
  const target = v.islands.filter((i) => i.kind === 'wild')[3] ?? v.islands[2];
  const p = v.player;
  p.x = target.x - target.r - 520;
  p.y = target.y - 120;
  p.heading = 0.35;
  v.wind.angle = 0.35 - Math.PI / 2 - 0.2;
  v.wind.drift = 0;
  p.sail = 3;
  worked(v, 7, 0);
  v.queenRaised = true;
  v.guns = 6;
  v.owned = { guns: 2, hull: 1, sails: 1 };
  p.hullMax = 130;
  v.gold = 905;
  v.plunder = 2140;
  v.sunk = 11;
  v.crew = 27;
  v.shot = 52;
  v.cargo = { rum: 2, spice: 3, silk: 4 };
  v.time = 1180;
  v.day = 10;
  run(v, 3, { rudder: 0, sail: 3, fire: null, act: false });
  const queen = raider(v, 'flagship', 0, 0, p.heading - 0.1, 'broadside', PORT);
  queen.x = p.x + Math.cos(p.heading + 1.45) * 320;
  queen.y = p.y + Math.sin(p.heading + 1.45) * 320;
  queen.hull = 170;
  const cutter = raider(v, 'cutter', 0, 0, p.heading + 2.6, 'close', PORT);
  cutter.x = p.x + Math.cos(p.heading + 0.3) * 520;
  cutter.y = p.y + Math.sin(p.heading + 0.3) * 520;
  v.log = [];
  say(v, 'New orders: The Cinder Queen.');
  say(v, 'Sail ho! Black canvas: the Cinder Queen herself is hunting us.');
  say(v, 'Starboard battery, FIRE! Six guns into her hull.');
  say(v, 'An Ashen cutter runs in on our starboard bow!');
  const pin = () => {
    queen.rudder = 0;
    cutter.rudder = 0;
  };
  run(v, 0.3, () => (pin(), { rudder: 0, sail: 3, fire: null, act: false }));
  fireBroadside(p, STARBOARD, v.guns, v.rng, v.balls, v.effects, {});
  v.shot -= v.guns;
  run(v, 0.22, () => (pin(), { rudder: 0, sail: 3, fire: null, act: false }));
  queen.reload.port = 0;
  fireBroadside(queen, PORT, 6, v.rng, v.balls, v.effects, { range: queen.build.range, reload: 4, damage: 7 });
  run(v, 0.18, () => (pin(), { rudder: 0, sail: 3, fire: null, act: false }));
  p.hull = 96;
  return { voyage: v, screen: 'sea', time: 7.3, aimSide: STARBOARD };
}

/**
 * The dig: commission V, the Lantern hove to off the commissioned island, the crew ashore with
 * spades and the dig two-thirds done, the gold ring laid around the X.
 */
function stageDig(v) {
  worked(v, 4, 0);
  const c = v.commissions[4];
  const island = c.island;
  const [tx, ty] = treasureSpot(island);
  const a = Math.atan2(ty - island.y, tx - island.x);
  const p = v.player;
  p.x = tx + Math.cos(a) * 165;
  p.y = ty + Math.sin(a) * 165;
  p.heading = a + Math.PI / 2;
  p.speed = 0;
  p.sail = 0;
  v.wind.angle = a + 0.4;
  v.wind.drift = 0;
  v.gold = 344;
  v.plunder = 690;
  v.sunk = 5;
  v.crew = 25;
  v.shot = 40;
  v.cargo = { rum: 2, spice: 3, silk: 0 };
  v.time = 640;
  v.day = 6;
  v.log = [];
  say(v, 'New orders: ' + c.title + '.');
  say(v, 'Sold the hold for 214 gold.');
  say(v, 'Hove to off ' + island.name + '. Boats away with spades!');
  run(v, 1.6, { rudder: 0, sail: 0, fire: null, act: true });
  const r = raider(v, 'brig', 0, 0, a + 2.2, 'close', PORT);
  r.x = p.x + Math.cos(a + 0.5) * 620;
  r.y = p.y + Math.sin(a + 0.5) * 620;
  run(v, 0.05, { rudder: 0, sail: 0, fire: null, act: true });
  // Frame the boat, the diggers and the ship together, a little closer than the sailing camera.
  const cam = { x: island.x * 0.45 + p.x * 0.55 + 30, y: island.y * 0.45 + p.y * 0.55 + 10, zoom: 1.35 };
  return { voyage: v, screen: 'sea', time: 5.2, aimSide: STARBOARD, cam };
}
