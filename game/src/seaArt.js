// Drawing the sea as an old chart come alive: night-blue water with a rolling swell, the chart's
// graticule and rhumb lines, shoals and reefs around hand-inked islands, and fog at the chart's edge.
import { COLORS, SEA } from './config.js';
import { TAU } from './geometry.js';
import { COAST_COUNT, coastPoint, treasureSpot } from './islands.js';
import { hash2 } from './rng.js';

const SERIF = 'Georgia, "Palatino Linotype", "Times New Roman", serif';

/** The fixed compass roses printed on the chart; their rhumb lines cross the whole sea. */
const ROSES = [
  [0.3, 0.32], [0.72, 0.28], [0.5, 0.7], [0.18, 0.78], [0.84, 0.74],
];

/** Fill the view with water and the swell, in world space (the caller has set the camera transform). */
export function drawWater(ctx, view, time, wind) {
  const { left, top, right, bottom } = view;
  const g = ctx.createLinearGradient(left, top, right, bottom);
  g.addColorStop(0, '#0f3a4a');
  g.addColorStop(0.5, COLORS.deep);
  g.addColorStop(1, '#0a2a38');
  ctx.fillStyle = g;
  ctx.fillRect(left - 10, top - 10, right - left + 20, bottom - top + 20);

  // Broad, slow light patches: the sea is never one flat colour.
  const cell = 260;
  for (let gx = Math.floor(left / cell) - 1; gx <= Math.ceil(right / cell); gx += 1) {
    for (let gy = Math.floor(top / cell) - 1; gy <= Math.ceil(bottom / cell); gy += 1) {
      const h = hash2(gx, gy);
      if (h > 0.45) continue;
      const x = gx * cell + hash2(gy, gx) * cell;
      const y = gy * cell + h * cell;
      const r = 120 + h * 200;
      const pg = ctx.createRadialGradient(x, y, 0, x, y, r);
      pg.addColorStop(0, `rgba(40, 120, 128, ${0.16 + 0.1 * Math.sin(time * 0.4 + h * 9)})`);
      pg.addColorStop(1, 'rgba(40, 120, 128, 0)');
      ctx.fillStyle = pg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  drawSwell(ctx, view, time, wind);
}

/** Crescent swell lines rolling downwind, faster in a strong wind. */
function drawSwell(ctx, view, time, wind) {
  const cell = 96;
  const drift = time * (24 + 30 * wind.strength);
  const dx = Math.cos(wind.angle) * drift;
  const dy = Math.sin(wind.angle) * drift;
  const across = wind.angle + Math.PI / 2;
  ctx.lineCap = 'round';
  for (let gx = Math.floor((view.left - dx) / cell) - 1; gx <= Math.ceil((view.right - dx) / cell) + 1; gx += 1) {
    for (let gy = Math.floor((view.top - dy) / cell) - 1; gy <= Math.ceil((view.bottom - dy) / cell) + 1; gy += 1) {
      const h = hash2(gx * 7 + 3, gy * 13 + 1);
      const x = gx * cell + h * cell * 0.8 + dx;
      const y = gy * cell + hash2(gy, gx * 5) * cell * 0.8 + dy;
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.3 + h * 40);
      const len = 16 + h * 22;
      ctx.strokeStyle = `rgba(178, 228, 222, ${0.05 + 0.13 * pulse * wind.strength})`;
      ctx.lineWidth = 1.4 + h;
      ctx.beginPath();
      const cx = Math.cos(across) * len;
      const cy = Math.sin(across) * len;
      const bx = Math.cos(wind.angle) * 11;
      const by = Math.sin(wind.angle) * 11;
      ctx.moveTo(x - cx, y - cy);
      ctx.quadraticCurveTo(x + bx, y + by, x + cx, y + cy);
      ctx.stroke();
    }
  }
}

/** The graticule and its degree labels, plus the rhumb lines of the printed compass roses. */
export function drawChartLines(ctx, view, zoom) {
  ctx.save();
  ctx.lineWidth = 1 / zoom;
  ctx.strokeStyle = COLORS.grid;
  const step = SEA.gridStep;
  ctx.beginPath();
  for (let x = Math.floor(view.left / step) * step; x <= view.right; x += step) {
    ctx.moveTo(x, Math.max(0, view.top));
    ctx.lineTo(x, Math.min(SEA.size, view.bottom));
  }
  for (let y = Math.floor(view.top / step) * step; y <= view.bottom; y += step) {
    ctx.moveTo(Math.max(0, view.left), y);
    ctx.lineTo(Math.min(SEA.size, view.right), y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(233, 214, 166, 0.07)';
  ctx.beginPath();
  for (const [fx, fy] of ROSES) {
    const rx = fx * SEA.size;
    const ry = fy * SEA.size;
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * TAU;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(a) * 2600, ry + Math.sin(a) * 2600);
    }
  }
  ctx.stroke();
  for (const [fx, fy] of ROSES) drawRose(ctx, fx * SEA.size, fy * SEA.size, 120, 0.18);
  ctx.restore();
}

/** A printed compass rose: alternating points, a ring, the north lily. */
export function drawRose(ctx, x, y, r, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const long = i % 2 === 0 ? r : r * 0.55;
    const side = a + Math.PI / 2;
    const w = r * 0.12;
    ctx.fillStyle = i % 2 === 0 ? COLORS.parchment : COLORS.parchmentDark;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * long, Math.sin(a) * long);
    ctx.lineTo(Math.cos(side) * w, Math.sin(side) * w);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * long, Math.sin(a) * long);
    ctx.lineTo(Math.cos(side + Math.PI) * w, Math.sin(side + Math.PI) * w);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = COLORS.parchment;
  ctx.lineWidth = r * 0.03;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Degree labels of the graticule along the screen's edges, in screen space. */
export function drawChartLabels(ctx, view, toScreen, width, height) {
  ctx.save();
  ctx.font = `italic 12px ${SERIF}`;
  ctx.fillStyle = COLORS.gridLabel;
  const step = SEA.gridStep;
  ctx.textAlign = 'center';
  for (let x = Math.ceil(view.left / step) * step; x <= view.right; x += step) {
    const [sx] = toScreen(x, 0);
    if (sx < 250 || sx > width - 250) continue;
    ctx.fillText(degrees(61 + x / step / 3, 'W'), sx, height - 10);
  }
  ctx.textAlign = 'left';
  for (let y = Math.ceil(view.top / step) * step; y <= view.bottom; y += step) {
    const [, sy] = toScreen(0, y);
    if (sy < 150 || sy > height - 150) continue;
    ctx.fillText(degrees(18 - y / step / 3, 'N'), width - 64, sy - 4);
  }
  ctx.restore();
}

function degrees(value, hemi) {
  const d = Math.floor(value);
  const m = Math.round((value - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}′${hemi}`;
}

function coastPath(ctx, island, k) {
  ctx.beginPath();
  for (let i = 0; i <= COAST_COUNT; i += 1) {
    const [x, y] = coastPoint(island, i % COAST_COUNT, k);
    const [nx, ny] = coastPoint(island, (i + 1) % COAST_COUNT, k);
    if (i === 0) ctx.moveTo((x + nx) / 2, (y + ny) / 2);
    else ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  ctx.closePath();
}

/** The shoals around every island, drawn first so ships and wakes pass over them. */
export function drawShoals(ctx, islands, view, time) {
  for (const island of islands) {
    if (!near(island, view, 1.8)) continue;
    coastPath(ctx, island, 1.75);
    ctx.fillStyle = 'rgba(29, 106, 114, 0.35)';
    ctx.fill();
    coastPath(ctx, island, 1.38);
    ctx.fillStyle = 'rgba(52, 150, 150, 0.4)';
    ctx.fill();
    coastPath(ctx, island, 1.14);
    ctx.fillStyle = COLORS.reef;
    ctx.fill();
    // Surf breaking on the beach, pulsing.
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -time * 14;
    ctx.strokeStyle = `rgba(240, 250, 244, ${0.45 + 0.25 * Math.sin(time * 1.7 + island.seed)})`;
    ctx.lineWidth = 3;
    coastPath(ctx, island, 1.06);
    ctx.stroke();
    ctx.restore();
  }
}

/** The islands themselves: sand, hachured hills, jungle, palms, the quay, caches, and their names. */
export function drawIslands(ctx, islands, view, time, zoom) {
  for (const island of islands) {
    if (!near(island, view, 1.3)) continue;
    coastPath(ctx, island, 1);
    ctx.fillStyle = COLORS.land;
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    coastPath(ctx, island, 0.78);
    ctx.fillStyle = COLORS.landShade;
    ctx.fill();
    coastPath(ctx, island, 0.64);
    ctx.fillStyle = COLORS.jungle;
    ctx.fill();
    coastPath(ctx, island, 0.4);
    ctx.fillStyle = COLORS.jungleDark;
    ctx.fill();
    // Hachure strokes on the slopes, like an engraver's hills.
    ctx.strokeStyle = 'rgba(59, 42, 23, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < COAST_COUNT; i += 1) {
      const [ax, ay] = coastPoint(island, i, 0.82);
      const [bx, by] = coastPoint(island, i, 0.7);
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
    for (const palm of island.palms) drawPalm(ctx, island.x + palm.x, island.y + palm.y, palm.s, palm.a, time);
    if (island.kind === 'port') drawQuay(ctx, island, time);
    if (island.treasure && !island.treasure.found) {
      const [tx, ty] = treasureSpot(island);
      drawCacheMark(ctx, tx, ty, time);
    }
    if (island.goods) drawCove(ctx, island);
    ctx.save();
    ctx.font = `italic bold ${Math.round(22 / Math.max(0.7, zoom))}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(236, 217, 168, 0.85)';
    ctx.fillStyle = COLORS.ink;
    ctx.strokeText(island.name, island.x, island.y + 8);
    ctx.fillText(island.name, island.x, island.y + 8);
    ctx.restore();
  }
}

function near(island, view, k) {
  const r = island.r * k;
  return island.x + r > view.left && island.x - r < view.right && island.y + r > view.top && island.y - r < view.bottom;
}

function drawPalm(ctx, x, y, s, a, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a + Math.sin(time * 0.9 + a) * 0.06);
  ctx.fillStyle = 'rgba(20, 40, 24, 0.35)';
  ctx.beginPath();
  ctx.ellipse(5, 6, 13 * s, 9 * s, 0, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    ctx.rotate(TAU / 5);
    ctx.fillStyle = i % 2 ? '#6c9a52' : '#5a8a46';
    ctx.beginPath();
    ctx.ellipse(8 * s, 0, 9 * s, 3.4 * s, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#8a6a3a';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6 * s, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Lantern Haven's quay: a pier into the shallows with lanterns burning along it. */
function drawQuay(ctx, island, time) {
  const a = 0.15;
  const r0 = island.radii[0];
  ctx.save();
  ctx.translate(island.x + Math.cos(a) * r0 * 0.85, island.y + Math.sin(a) * r0 * 0.85);
  ctx.rotate(a);
  ctx.fillStyle = '#7a5532';
  ctx.fillRect(0, -14, 150, 28);
  ctx.strokeStyle = '#3b2a17';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, -14, 150, 28);
  ctx.beginPath();
  for (let x = 10; x < 150; x += 12) {
    ctx.moveTo(x, -14);
    ctx.lineTo(x, 14);
  }
  ctx.stroke();
  for (let x = 20; x <= 140; x += 40) {
    const flick = 0.75 + 0.25 * Math.sin(time * 7 + x);
    const g = ctx.createRadialGradient(x, -20, 0, x, -20, 34);
    g.addColorStop(0, `rgba(255, 190, 90, ${0.55 * flick})`);
    g.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 34, -54, 68, 68);
    ctx.fillStyle = COLORS.lantern;
    ctx.beginPath();
    ctx.arc(x, -20, 4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // Warehouses behind the quay.
  ctx.fillStyle = '#9c4f37';
  for (let i = 0; i < 4; i += 1) {
    const hx = island.x + 30 + i * 26 - 60;
    const hy = island.y - 70 + (i % 2) * 22;
    ctx.fillRect(hx, hy, 22, 18);
    ctx.strokeStyle = COLORS.ink;
    ctx.strokeRect(hx, hy, 22, 18);
  }
}

/** A cache: a red X on the sand that throbs so it reads from afar. */
function drawCacheMark(ctx, x, y, time) {
  const s = 12 + Math.sin(time * 3) * 1.5;
  ctx.save();
  ctx.strokeStyle = '#a32a1c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s, y - s);
  ctx.lineTo(x + s, y + s);
  ctx.moveTo(x + s, y - s);
  ctx.lineTo(x - s, y + s);
  ctx.stroke();
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, s * 2.1, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawCove(ctx, island) {
  const [x, y] = coastPoint(island, 9, 0.9);
  ctx.fillStyle = '#7a5532';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(x - 12 + i * 9, y - 6 + (i % 2) * 6, 8, 8);
  }
}

/** Beyond the charted square: drifting fog over blank parchment, "Here the chart ends". */
export function drawEdgeFog(ctx, view, time) {
  const f = SEA.edgeFog;
  const bands = [
    [0, 0, SEA.size, f, 0, 0, 0, f],
    [0, SEA.size - f, SEA.size, f, 0, SEA.size, 0, SEA.size - f],
    [0, 0, f, SEA.size, 0, 0, f, 0],
    [SEA.size - f, 0, f, SEA.size, SEA.size, 0, SEA.size - f, 0],
  ];
  for (const [x, y, w, h, gx0, gy0, gx1, gy1] of bands) {
    if (x > view.right || x + w < view.left || y > view.bottom || y + h < view.top) continue;
    const g = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    g.addColorStop(0, 'rgba(225, 214, 190, 0.92)');
    g.addColorStop(1, 'rgba(225, 214, 190, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  ctx.fillStyle = 'rgba(225, 214, 190, 0.95)';
  ctx.fillRect(-4000, -4000, SEA.size + 8000, 4000);
  ctx.fillRect(-4000, SEA.size, SEA.size + 8000, 4000);
  ctx.fillRect(-4000, 0, 4000, SEA.size);
  ctx.fillRect(SEA.size, 0, 4000, SEA.size);
  void time;
}
