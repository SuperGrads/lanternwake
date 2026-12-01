// Angle and vector helpers shared by sailing, aiming and drawing. Angles are radians, 0 pointing
// east and growing clockwise on screen (the canvas y axis points south).

export const TAU = Math.PI * 2;

/** The angle wrapped into (-PI, PI]. */
export function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/** Signed shortest turn from angle `from` to angle `to`. */
export function angleDiff(from, to) {
  return wrapAngle(to - from);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Compass bearing name for an angle, e.g. "NE". */
export function compassName(a) {
  const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  let i = Math.round(wrapAngle(a) / (Math.PI / 4));
  if (i < 0) i += 8;
  return names[i % 8];
}

/** Linear interpolation over a table of [x, y] rows sorted by x. */
export function interpolateTable(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i += 1) {
    const [x1, y1] = table[i];
    if (x <= x1) {
      const [x0, y0] = table[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return table[table.length - 1][1];
}
