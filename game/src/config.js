// Every tuning number and colour of Lanternwake in one place, so the feel of the sea, the ships
// and the guns can be adjusted without hunting through the rules.

/** The charted sea: a square of open water, in world units (one unit is about a fathom). */
export const SEA = { size: 7200, gridStep: 450, edgeFog: 520 };

/** Fixed simulation step, seconds. */
export const STEP = 1 / 60;

/** The palette: a dusk-teal sea on an old chart, warm lantern light, rust-red raiders. */
export const COLORS = {
  deep: '#165a6b',
  shallow: '#2a8689',
  swell: 'rgba(170, 225, 220, 0.22)',
  foam: 'rgba(238, 248, 240, 0.85)',
  grid: 'rgba(233, 214, 166, 0.16)',
  gridLabel: 'rgba(240, 222, 178, 0.55)',
  parchment: '#ecd9a8',
  parchmentDark: '#c9ae74',
  ink: '#3b2a17',
  land: '#d8c08a',
  landShade: '#b2925b',
  jungle: '#4f7a4a',
  jungleDark: '#355a3a',
  reef: 'rgba(120, 210, 200, 0.45)',
  lantern: '#ffb547',
  lanternGlow: 'rgba(255, 181, 71, 0.35)',
  playerSail: '#f4ead2',
  playerHull: '#6b4226',
  enemySail: '#b8402e',
  enemySailDark: '#7c2619',
  enemyHull: '#3a2a24',
  merchantSail: '#5f8fb6',
  arc: 'rgba(255, 196, 92, 0.20)',
  arcEdge: 'rgba(255, 210, 120, 0.85)',
  arcCold: 'rgba(160, 205, 215, 0.10)',
  panel: 'rgba(22, 30, 34, 0.84)',
  panelEdge: '#c9a25c',
  text: '#f3e6c4',
  textDim: 'rgba(243, 230, 196, 0.62)',
  good: '#7fcf8a',
  warn: '#f0b44a',
  bad: '#e2574a',
  gold: '#f6c445',
};

/** How the wind behaves: it swings slowly around the compass and gusts. */
export const WIND = { minStrength: 0.55, maxStrength: 1.0, turnRate: 0.035, gustPeriod: 23 };

/**
 * Speed as a share of the best, by the angle between the bow and the direction the wind blows
 * toward (0 = running before the wind, PI = heading straight into it). A beam reach is fastest.
 */
export const POINTS_OF_SAIL = [
  [0, 0.74], [30, 0.84], [60, 0.97], [90, 1.0], [115, 0.88], [135, 0.58], [150, 0.28], [165, 0.07], [180, 0.0],
];

/** The player's ship, the Lantern, before any refit. */
export const PLAYER_SHIP = {
  length: 100, beam: 32, maxSpeed: 230, accel: 0.9, turnRate: 1.55,
  hull: 100, crew: 24, crewMax: 30, shot: 36, holdMax: 12, gunsPerSide: 4,
};

/** The raider classes: each sails, turns, shoots and soaks up shot differently. */
export const ENEMY_CLASSES = {
  cutter: { name: 'Ashen cutter', length: 72, beam: 23, masts: 1, maxSpeed: 215, turnRate: 1.9, hull: 45, guns: 2, reload: 3.6, range: 320, bounty: 40, cargo: 2 },
  brig: { name: 'Ashen brig', length: 100, beam: 33, masts: 2, maxSpeed: 190, turnRate: 1.25, hull: 85, guns: 3, reload: 4.2, range: 350, bounty: 90, cargo: 4 },
  galleon: { name: 'Cinder galleon', length: 136, beam: 44, masts: 3, maxSpeed: 150, turnRate: 0.8, hull: 170, guns: 5, reload: 5.2, range: 380, bounty: 220, cargo: 7 },
  // The flagship, raised only by the last commission: the Ashen Fleet's admiral under black canvas.
  flagship: { name: 'The Cinder Queen', length: 160, beam: 52, masts: 3, maxSpeed: 165, turnRate: 0.85, hull: 300, guns: 6, reload: 4.4, range: 400, bounty: 400, cargo: 8 },
};

/** Broadsides: how far a ball flies, how wide each side's arc is, how hard it hits. */
export const CANNON = {
  range: 360, halfArc: 0.42, ballSpeed: 520, damage: 9, reload: 3.2, spread: 0.07, crewReloadBonus: 0.5,
};

/** Goods a hold carries: price at Lantern Haven, and each crate's weight on the sails. */
export const GOODS = {
  rum: { label: 'Rum', price: 14, weight: 1 },
  spice: { label: 'Spice', price: 26, weight: 1 },
  silk: { label: 'Silk', price: 41, weight: 1 },
};

/** Refits offered at the Lantern Haven quay. */
export const UPGRADES = [
  { id: 'hull', label: 'Ironoak planking', detail: '+30 hull, repairs fully', cost: 120 },
  { id: 'guns', label: 'Fifth gun each side', detail: 'one more ball per broadside', cost: 180 },
  { id: 'sails', label: 'Storm canvas', detail: '+12% top speed', cost: 140 },
  { id: 'hold', label: 'Deeper hold', detail: '+6 crates of cargo', cost: 90 },
  { id: 'crew', label: 'Hire six hands', detail: 'faster reloads', cost: 60 },
];

/** How the raiders gather: the first comes soon, then more and heavier ones. */
export const SPAWN = { first: 6, every: 26, maxAlive: 4, distance: 1150 };
