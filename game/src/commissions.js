// The Admiralty's commissions: eight named contracts the Lantern works through one at a time
// (first blood, a survey, cargo runs, bounties, a buried cache) up to the hunt for the Ashen
// flagship, the Cinder Queen. Each pays gold on completion and lifts the captain's rank.
import { dist } from './geometry.js';
import { treasureSpot } from './islands.js';

export const RANKS = ['Privateer', 'Lieutenant', 'Captain', 'Commodore', 'Admiral of the Reach'];

/** How close counts as having charted an island, in world units from its coast. */
const SURVEY_RANGE = 260;

/** The captain's rank after `done` commissions. */
export function rankFor(done) {
  return RANKS[Math.min(RANKS.length - 1, Math.floor(done / 2))];
}

/** The chain of commissions for a voyage, built from its own islands so every chart differs. */
export function createCommissions(islands) {
  const port = islands[0];
  const wild = islands
    .filter((i) => i.kind === 'wild')
    .sort((a, b) => Math.hypot(a.x - port.x, a.y - port.y) - Math.hypot(b.x - port.x, b.y - port.y));
  const survey = wild[0];
  const cache = wild.find((i, n) => n > 0 && i.treasure) ?? wild[1];
  // The commissioned cache always exists, even on an island the seed left bare.
  if (!cache.treasure) cache.treasure = { a: 0.6, found: false, gold: 110 };
  const list = [
    { id: 'blood', title: 'First Blood', brief: 'Sink any ship of the Ashen Fleet.', goal: 'sink', need: 1, reward: 60 },
    { id: 'survey', title: `Chart ${survey.name}`, brief: `Sail within a cable of ${survey.name}.`, goal: 'visit', island: survey, need: 1, reward: 50 },
    { id: 'larder', title: "The Governor's Larder", brief: 'Sell 5 crates at the Lantern Haven quay.', goal: 'sell', need: 5, reward: 90 },
    { id: 'clip', title: 'Clip Their Wings', brief: 'Sink 3 raiders of the Ashen Fleet.', goal: 'sink', need: 3, reward: 120 },
    { id: 'cache', title: `X Marks ${cache.name}`, brief: `Dig up the cache buried on ${cache.name}.`, goal: 'dig', island: cache, need: 1, reward: 100 },
    { id: 'brigs', title: 'Brig Hunting', brief: 'Sink 2 Ashen brigs.', goal: 'sink', kind: 'brig', need: 2, reward: 160 },
    { id: 'coffers', title: 'Full Holds, Full Coffers', brief: 'Sell 8 crates at the quay.', goal: 'sell', need: 8, reward: 150 },
    { id: 'queen', title: 'The Cinder Queen', brief: 'Hunt down and sink the Ashen flagship.', goal: 'sink', kind: 'flagship', need: 1, reward: 400 },
  ];
  return list.map((c) => ({ ...c, have: 0, done: false }));
}

/** The commission being worked now, or null once all eight are done. */
export function activeCommission(v) {
  return v.commissions[v.commissionIndex] ?? null;
}

export function commissionsDone(v) {
  return v.commissions.filter((c) => c.done).length;
}

/**
 * Count something that happened toward the active commission: `what` is 'sink' (with the
 * raider's kind), 'dig' (with the island), 'sell' (with a crate count) or 'visit' (the island).
 * Returns the commission it completed, or null.
 */
export function creditCommission(v, what, detail) {
  const c = activeCommission(v);
  if (!c || c.goal !== what) return null;
  if (what === 'sink' && c.kind && c.kind !== detail) return null;
  if ((what === 'dig' || what === 'visit') && c.island !== detail) return null;
  c.have = Math.min(c.need, c.have + (what === 'sell' ? detail : 1));
  if (c.have < c.need) return null;
  c.done = true;
  v.commissionIndex += 1;
  v.gold += c.reward;
  v.plunder += c.reward;
  v.banner = { title: c.title, reward: c.reward, rank: rankFor(commissionsDone(v)), last: v.commissionIndex >= v.commissions.length, age: 0 };
  return c;
}

/** Each step: a survey completes by sailing close; returns the island being charted, if any. */
export function checkSurvey(v) {
  const c = activeCommission(v);
  if (!c || c.goal !== 'visit') return null;
  const i = c.island;
  const gap = Math.hypot(v.player.x - i.x, v.player.y - i.y) - i.r;
  return gap < SURVEY_RANGE ? i : null;
}

/**
 * Where the active commission points on the chart: an island, a cache, the quay, or the
 * flagship once she is raised. Null for a bounty that any raider can fill.
 */
export function commissionTarget(v) {
  const c = activeCommission(v);
  if (!c) return null;
  if (c.goal === 'visit') return { x: c.island.x, y: c.island.y, r: c.island.r + SURVEY_RANGE * 0.5, label: c.island.name };
  if (c.goal === 'dig') {
    const [x, y] = treasureSpot(c.island);
    return { x, y, r: 70, label: `Cache on ${c.island.name}` };
  }
  if (c.goal === 'sell') return { x: v.port.x, y: v.port.y, r: v.port.r + 120, label: 'Lantern Haven quay' };
  if (c.kind === 'flagship') {
    const queen = v.raiders.find((r) => r.kind === 'flagship' && r.sinking === 0);
    return queen ? { x: queen.x, y: queen.y, r: queen.length * 0.8, label: 'The Cinder Queen', ship: true } : null;
  }
  return null;
}

/** Distance from the Lantern to the active commission's mark, or null. */
export function targetDistance(v) {
  const t = commissionTarget(v);
  return t ? dist(v.player.x, v.player.y, t.x, t.y) : null;
}
