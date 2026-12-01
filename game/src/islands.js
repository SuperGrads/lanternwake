// The islands of the Ember Reach: seeded coastlines, the free port of Lantern Haven, and buried
// caches marked on the chart for a captain bold enough to drop anchor and dig.
import { SEA } from './config.js';
import { TAU } from './geometry.js';

const NAMES = [
  'Cinder Key', 'Gullbone Isle', 'The Saltjaw', "Widow's Lamp", 'Kettle Rock', 'Mirefen Cay', 'Bellmoor',
  'Ashfall Atoll', 'Thistle Cay', 'Drowned Choir', 'Copperpine', 'Smokewhistle', 'Marrow Reef', 'Hollow Tern',
];

const COAST_POINTS = 36;

/** Build the archipelago from `rng`; the port sits near the middle of the sea, the player starts beside it. */
export function createIslands(rng) {
  const islands = [];
  const mid = SEA.size / 2;
  islands.push(makeIsland(rng, mid - 260, mid - 120, 210, 'Lantern Haven', 'port'));
  let tries = 0;
  let nameIndex = 0;
  while (islands.length < 15 && tries < 900) {
    tries += 1;
    const r = rng.range(110, 300);
    const x = rng.range(SEA.edgeFog + r, SEA.size - SEA.edgeFog - r);
    const y = rng.range(SEA.edgeFog + r, SEA.size - SEA.edgeFog - r);
    if (islands.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 420)) continue;
    islands.push(makeIsland(rng, x, y, r, NAMES[nameIndex % NAMES.length], 'wild'));
    nameIndex += 1;
  }
  return islands;
}

function makeIsland(rng, x, y, r, name, kind) {
  // A coastline: smoothed random radii around the centre, so every island has its own outline.
  const raw = [];
  for (let i = 0; i < COAST_POINTS; i += 1) raw.push(rng.range(0.68, 1.12));
  const radii = raw.map((_, i) => {
    let sum = 0;
    for (let k = -2; k <= 2; k += 1) sum += raw[(i + k + COAST_POINTS) % COAST_POINTS];
    return (sum / 5) * r;
  });
  const palms = [];
  const count = Math.round(r / 22);
  for (let i = 0; i < count; i += 1) {
    const a = rng.range(0, TAU);
    const d = rng.range(0.1, 0.62) * r;
    palms.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, s: rng.range(0.7, 1.3), a: rng.range(0, TAU) });
  }
  const ta = rng.range(0, TAU);
  const island = {
    x, y, r, name, kind, radii, palms,
    treasure: kind === 'wild' && rng.next() < 0.7 ? { a: ta, found: false, gold: rng.int(60, 160) } : null,
    goods: kind === 'wild' && rng.next() < 0.5 ? rng.pick(['rum', 'spice', 'silk']) : null,
    seed: rng.int(1, 1e6),
  };
  return island;
}

/** Coast radius of an island in direction `a` from its centre. */
export function coastRadius(island, a) {
  let t = (a / TAU) * COAST_POINTS;
  t = ((t % COAST_POINTS) + COAST_POINTS) % COAST_POINTS;
  const i = Math.floor(t);
  const f = t - i;
  return island.radii[i] * (1 - f) + island.radii[(i + 1) % COAST_POINTS] * f;
}

/** World point of a coast vertex, scaled by `k` (k > 1 draws reef and shoal rings). */
export function coastPoint(island, i, k = 1) {
  const a = (i / COAST_POINTS) * TAU;
  const rr = island.radii[i % COAST_POINTS] * k;
  return [island.x + Math.cos(a) * rr, island.y + Math.sin(a) * rr];
}

export const COAST_COUNT = COAST_POINTS;

/** How far a point is inside the coast (positive) or out at sea (negative). */
export function landDepth(island, x, y) {
  const dx = x - island.x;
  const dy = y - island.y;
  const d = Math.hypot(dx, dy);
  return coastRadius(island, Math.atan2(dy, dx)) - d;
}

/** World position of an island's buried cache: on the beach, so a ship can anchor close by. */
export function treasureSpot(island) {
  const a = island.treasure.a;
  const rr = coastRadius(island, a) * 0.82;
  return [island.x + Math.cos(a) * rr, island.y + Math.sin(a) * rr];
}

/** The island whose coast is nearest a point, with the sea distance to it. */
export function nearestIsland(islands, x, y) {
  let best = null;
  let bestGap = Infinity;
  for (const island of islands) {
    const gap = -landDepth(island, x, y);
    if (gap < bestGap) {
      bestGap = gap;
      best = island;
    }
  }
  return { island: best, gap: bestGap };
}
