// Drawing the fight on the water: the broadside arcs laid across the sea with range rings and
// reload sweeps, the raiders' own danger arcs, cannonballs in flight, smoke, splashes and plunder.
import { CANNON, COLORS } from './config.js';
import { PORT, STARBOARD, sideAngle } from './cannons.js';
import { TAU } from './geometry.js';

const SERIF = 'Georgia, "Palatino Linotype", "Times New Roman", serif';

/**
 * The Lantern's two firing arcs on the water. `aimSide` is the side the captain is aiming;
 * `reloadMax` scales the sweep that shows each side filling as the guns are run out again.
 */
export function drawPlayerArcs(ctx, ship, aimSide, reloadMax, targets, time, labels = true) {
  for (const side of [PORT, STARBOARD]) {
    const aimed = side === aimSide;
    const ready = ship.reload[side] <= 0;
    const a = sideAngle(ship, side);
    const inner = ship.beam * 0.9;
    const outer = CANNON.range;
    const h = CANNON.halfArc;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    // Body of the arc.
    const g = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
    if (aimed && ready) {
      g.addColorStop(0, 'rgba(255, 196, 92, 0.42)');
      g.addColorStop(0.75, 'rgba(255, 170, 70, 0.20)');
      g.addColorStop(1, 'rgba(255, 150, 60, 0.04)');
    } else {
      g.addColorStop(0, aimed ? 'rgba(255, 196, 92, 0.18)' : 'rgba(170, 215, 225, 0.16)');
      g.addColorStop(1, 'rgba(170, 215, 225, 0.02)');
    }
    ctx.fillStyle = g;
    sector(ctx, inner, outer, a - h, a + h);
    ctx.fill();
    // Reload sweep: the loaded share of the arc, filling from aft to fore.
    if (!ready) {
      // Reload as a ring creeping out toward full range.
      const share = 1 - ship.reload[side] / reloadMax;
      ctx.strokeStyle = 'rgba(255, 210, 120, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, inner + (outer - inner) * share, a - h, a + h);
      ctx.stroke();
    }
    // Edges, dashed range rings and tick marks.
    ctx.strokeStyle = aimed ? COLORS.arcEdge : 'rgba(190, 225, 230, 0.45)';
    ctx.lineWidth = aimed ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - h) * inner, Math.sin(a - h) * inner);
    ctx.lineTo(Math.cos(a - h) * outer, Math.sin(a - h) * outer);
    ctx.moveTo(Math.cos(a + h) * inner, Math.sin(a + h) * inner);
    ctx.lineTo(Math.cos(a + h) * outer, Math.sin(a + h) * outer);
    ctx.stroke();
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -time * 20;
    ctx.beginPath();
    ctx.arc(0, 0, outer, a - h, a + h);
    ctx.stroke();
    ctx.setLineDash([3, 9]);
    ctx.lineWidth = 1;
    for (const r of [outer * 0.4, outer * 0.7]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, a - h, a + h);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Side label on the water, left off when a raider sits in the arc (its brackets say enough).
    const busy = targets.some((t) => Math.abs(Math.atan2(Math.sin(Math.atan2(t.y - ship.y, t.x - ship.x) - a), Math.cos(Math.atan2(t.y - ship.y, t.x - ship.x) - a))) < h + 0.25);
    ctx.save();
    if (busy || !labels) ctx.globalAlpha = 0;
    ctx.translate(Math.cos(a) * (outer + 26), Math.sin(a) * (outer + 26));
    ctx.font = `bold 15px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10, 30, 38, 0.8)';
    const label = `${side === PORT ? 'PORT' : 'STARBOARD'} · ${side === PORT ? 'Q' : 'E'}${ready ? '' : ' (loading)'}`;
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = aimed ? COLORS.lantern : COLORS.textDim;
    ctx.fillText(label, 0, 0);
    ctx.restore();
    ctx.restore();
  }
  // Target brackets on raiders inside an arc.
  for (const t of targets) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(time * 0.8);
    ctx.strokeStyle = COLORS.lantern;
    ctx.lineWidth = 2.5;
    const r = t.length * 0.62;
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(TAU / 4);
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.3, 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** A raider's loaded arc toward the Lantern, faint red: where not to sail. */
export function drawDangerArc(ctx, ship, side) {
  const a = sideAngle(ship, side);
  const h = 0.36;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.fillStyle = 'rgba(226, 87, 74, 0.10)';
  sector(ctx, ship.beam * 0.8, ship.build.range, a - h, a + h);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 87, 74, 0.45)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, ship.build.range, a - h, a + h);
  ctx.stroke();
  ctx.restore();
}

function sector(ctx, r0, r1, a0, a1) {
  ctx.beginPath();
  ctx.arc(0, 0, r1, a0, a1);
  ctx.arc(0, 0, r0, a1, a0, true);
  ctx.closePath();
}

/** Balls in flight: iron shot with a short streak and a shadow below. */
export function drawBalls(ctx, balls) {
  for (const b of balls) {
    const k = b.age / b.life;
    const lift = Math.sin(k * Math.PI) * 10;
    ctx.fillStyle = 'rgba(0, 10, 16, 0.35)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 3.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03 - lift);
    ctx.lineTo(b.x, b.y - lift);
    ctx.stroke();
    ctx.fillStyle = b.team === 'lantern' ? '#1a1a1a' : '#2a0e0a';
    ctx.beginPath();
    ctx.arc(b.x, b.y - lift, 4.2, 0, TAU);
    ctx.fill();
  }
}

/** Smoke, muzzle flashes, splashes and splinters. */
export function drawEffects(ctx, effects) {
  for (const e of effects) {
    const t = e.age / e.life;
    if (e.kind === 'smoke') {
      ctx.fillStyle = `rgba(210, 205, 195, ${0.55 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (0.6 + t * 1.8), 0, TAU);
      ctx.fill();
    } else if (e.kind === 'flash') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.a);
      ctx.fillStyle = `rgba(255, 200, 90, ${1 - t})`;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(34 * (1 - t * 0.5), 0);
      ctx.lineTo(0, 6);
      ctx.fill();
      ctx.restore();
    } else if (e.kind === 'splash') {
      ctx.strokeStyle = `rgba(235, 248, 245, ${0.8 * (1 - t)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 6 + t * 26, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = `rgba(235, 248, 245, ${0.9 * (1 - t)})`;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        ctx.beginPath();
        ctx.arc(e.x + Math.cos(a) * (4 + t * 14), e.y + Math.sin(a) * (4 + t * 14) - Math.sin(t * Math.PI) * 10, 2.2, 0, TAU);
        ctx.fill();
      }
    } else if (e.kind === 'splinter') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.r + t * 8);
      ctx.fillStyle = `rgba(120, 80, 40, ${1 - t})`;
      ctx.fillRect(-4, -1.2, 8, 2.4);
      ctx.restore();
    }
  }
}

/** Plunder afloat: crates of goods and gold chests, bobbing with a glint. */
export function drawFlotsam(ctx, flotsam, time) {
  for (const f of flotsam) {
    const bob = Math.sin(time * 2.4 + f.bob) * 2;
    ctx.save();
    ctx.translate(f.x, f.y + bob);
    ctx.strokeStyle = 'rgba(235, 248, 245, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + Math.sin(time * 2 + f.bob) * 2, 0, TAU);
    ctx.stroke();
    if (f.kind === 'gold') {
      ctx.fillStyle = '#6b4226';
      ctx.fillRect(-11, -7, 22, 14);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(-11, -2, 22, 3);
      ctx.fillStyle = `rgba(255, 240, 180, ${0.5 + 0.5 * Math.sin(time * 6 + f.bob)})`;
      ctx.beginPath();
      ctx.arc(6, -7, 2.5, 0, TAU);
      ctx.fill();
    } else {
      ctx.rotate(f.bob);
      ctx.fillStyle = f.kind === 'rum' ? '#8a5a2b' : f.kind === 'spice' ? '#a8642a' : '#7a6a9a';
      ctx.fillRect(-8, -8, 16, 16);
      ctx.strokeStyle = '#2a1a0c';
      ctx.strokeRect(-8, -8, 16, 16);
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(8, 8);
      ctx.stroke();
    }
    ctx.restore();
  }
}
