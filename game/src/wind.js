// The wind of the Ember Reach: a direction that wanders around the compass and a strength that
// gusts, and the sailing polar that turns them into speed for any heading.
import { POINTS_OF_SAIL, WIND } from './config.js';
import { angleDiff, interpolateTable, wrapAngle } from './geometry.js';

/** A new wind, blowing toward `angle`. */
export function createWind(rng) {
  return {
    angle: rng.range(-Math.PI, Math.PI),
    strength: 0.8,
    drift: rng.range(-1, 1),
    phase: rng.range(0, 100),
  };
}

/** Advance the wind by `dt` seconds at voyage time `time`. */
export function stepWind(wind, dt, time, rng) {
  if (rng.next() < dt * 0.05) wind.drift = rng.range(-1, 1);
  wind.angle = wrapAngle(wind.angle + wind.drift * WIND.turnRate * dt);
  const gust = 0.5 + 0.5 * Math.sin((time + wind.phase) * ((Math.PI * 2) / WIND.gustPeriod));
  const swell = 0.5 + 0.5 * Math.sin((time + wind.phase) * 0.11);
  wind.strength = WIND.minStrength + (WIND.maxStrength - WIND.minStrength) * (0.55 * gust + 0.45 * swell);
}

/** Share of top speed for a ship heading `heading` in this wind (0 in irons, 1 on a beam reach). */
export function sailFactor(wind, heading) {
  const off = Math.abs(angleDiff(wind.angle, heading)) * (180 / Math.PI);
  return interpolateTable(POINTS_OF_SAIL, off);
}

/** Name of the point of sail for a heading, for the helm readout. */
export function pointOfSailName(wind, heading) {
  const off = Math.abs(angleDiff(wind.angle, heading)) * (180 / Math.PI);
  if (off < 25) return 'Running';
  if (off < 70) return 'Broad reach';
  if (off < 110) return 'Beam reach';
  if (off < 145) return 'Close-hauled';
  return 'In irons';
}

/** Wind speed in knots for the readout. */
export function windKnots(wind) {
  return Math.round(9 + wind.strength * 16);
}
