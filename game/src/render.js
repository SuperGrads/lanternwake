// One frame of Lanternwake: the camera over the Lantern, the sea and everything on it in world
// space, then the instruments in screen space, then whichever screen sits on top.
import { CANNON, COLORS } from './config.js';
import { drawChartLabels, drawChartLines, drawEdgeFog, drawIslands, drawShoals, drawWater } from './seaArt.js';
import { drawShip, drawWake, LOOKS } from './shipArt.js';
import { drawBalls, drawDangerArc, drawEffects, drawFlotsam, drawPlayerArcs } from './combatArt.js';
import { drawChart, drawGunBoards, drawHelm, drawLedger, drawLog, drawLookout, drawPlaque, drawPrompt } from './hud.js';
import { inArc, PORT, STARBOARD } from './cannons.js';
import { nearestIsland } from './islands.js';
import { dist } from './geometry.js';
import { drawBanner, drawDigParty, drawOrders, drawRaiderBars, drawTargetArrow, drawTargetMark } from './commissionArt.js';

/** Camera for a canvas of w by h: centred a little ahead of the Lantern's bow. */
export function cameraFor(v, w, h) {
  const zoom = Math.min(w / 1280, h / 800) * 1.0;
  const p = v.player;
  const ahead = Math.min(140, p.speed * 0.7);
  return { x: p.x + Math.cos(p.heading) * ahead, y: p.y + Math.sin(p.heading) * ahead + 30 / zoom, zoom };
}

/** Which waters the Lantern is in, for the plaque. */
function watersName(v) {
  const { island, gap } = nearestIsland(v.islands, v.player.x, v.player.y);
  if (island && gap < 700) return `off ${island.name}`;
  return 'open water';
}

/**
 * Draw the whole frame. `opts`: { time, aimSide, hud (bool), cam (optional override) }.
 */
export function drawFrame(ctx, w, h, v, opts) {
  const time = opts.time;
  const cam = opts.cam ?? cameraFor(v, w, h);
  const z = cam.zoom;
  const view = { left: cam.x - w / 2 / z, right: cam.x + w / 2 / z, top: cam.y - h / 2 / z, bottom: cam.y + h / 2 / z };
  const toScreen = (x, y) => [(x - cam.x) * z + w / 2, (y - cam.y) * z + h / 2];

  ctx.setTransform(z, 0, 0, z, w / 2 - cam.x * z, h / 2 - cam.y * z);
  drawWater(ctx, view, time, v.wind);
  drawChartLines(ctx, view, z);
  drawShoals(ctx, v.islands, view, time);
  for (const r of v.raiders) drawWake(ctx, r);
  drawWake(ctx, v.player);
  drawFlotsam(ctx, v.flotsam, time);
  drawIslands(ctx, v.islands, view, time, z);
  if (opts.hud && !v.lost) drawTargetMark(ctx, v, time);
  drawDigParty(ctx, v, time);

  const p = v.player;
  const targets = [];
  for (const r of v.raiders) {
    if (r.sinking > 0) continue;
    for (const side of [PORT, STARBOARD]) {
      if (r.reload[side] <= 0 && dist(r.x, r.y, p.x, p.y) < r.build.range * 1.4 && r.mind.mode === 'broadside' && side === r.mind.side) drawDangerArc(ctx, r, side);
    }
    if (inArc(p, PORT, r.x, r.y) || inArc(p, STARBOARD, r.x, r.y)) targets.push(r);
  }
  if (opts.hud && !v.lost) drawPlayerArcs(ctx, p, opts.aimSide, CANNON.reload, targets, time, !v.dig);
  for (const r of v.raiders) drawShip(ctx, r, LOOKS[r.kind], v.wind, time);
  drawShip(ctx, p, { ...LOOKS.lantern, guns: v.guns }, v.wind, time);
  if (opts.hud) drawRaiderBars(ctx, v);
  drawBalls(ctx, v.balls);
  drawEffects(ctx, v.effects);
  drawEdgeFog(ctx, view, time);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Dusk vignette and a lantern-warm centre.
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, 'rgba(2, 10, 16, 0.38)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  if (!opts.hud) return;

  drawChartLabels(ctx, view, toScreen, w, h);
  drawOffscreenMarkers(ctx, v, toScreen, w, h);
  if (!v.lost) drawTargetArrow(ctx, v, toScreen, w, h);
  drawPlaque(ctx, v, 16, 16, watersName(v));
  drawLedger(ctx, v, 16, 86);
  if (h >= 640) drawOrders(ctx, v, w - 248, 250);
  drawHelm(ctx, v, 16, h - 166);
  drawLookout(ctx, v, w / 2, 18, time);
  drawChart(ctx, v, w - 206, 18, 190);
  const logW = 340;
  drawLog(ctx, v, w - logW - 16, h - 26 - Math.min(4, v.log.length) * 19 - 30, logW);
  drawGunBoards(ctx, v, w / 2, h - 78, opts.aimSide);
  drawPrompt(ctx, v.prompt, w / 2, h - 128, v.dig ? v.dig.t / 2.4 : 0);
  drawBanner(ctx, v, w);
}

/** Chevrons at the screen edge pointing to raiders beyond the view. */
function drawOffscreenMarkers(ctx, v, toScreen, w, h) {
  for (const r of v.raiders) {
    const [sx, sy] = toScreen(r.x, r.y);
    if (sx > 0 && sx < w && sy > 0 && sy < h) continue;
    const cx = Math.min(w - 260, Math.max(260, sx));
    const cy = Math.min(h - 110, Math.max(150, sy));
    const a = Math.atan2(sy - h / 2, sx - w / 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = COLORS.bad;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-6, -9);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-6, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
