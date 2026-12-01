// Drawing ships from above: a tapered hull with planked deck and gun ports, masts carrying canvas
// that fills on the side the wind blows toward, pennants streaming, a foaming wake and bow wave.
// The Lantern sails cream canvas with an amber lantern; the Ashen Fleet flies rust-red sails.
import { COLORS } from './config.js';
import { angleDiff, clamp, TAU } from './geometry.js';

/** The foam a ship leaves behind it, widening and fading. */
export function drawWake(ctx, ship) {
  const w = ship.wake;
  if (w.length < 2) return;
  ctx.save();
  ctx.lineCap = 'butt';
  for (let i = 1; i < w.length; i += 1) {
    const a = w[i - 1];
    const b = w[i];
    const t = b.age / 2.4;
    const spread = b.w * (1 + t * 2.2);
    const alpha = (1 - t) * 0.42 * Math.min(1, b.v / 120);
    ctx.strokeStyle = `rgba(232, 246, 240, ${alpha})`;
    ctx.lineWidth = spread * 0.38;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function hullPath(ctx, L, B) {
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.36, -B * 0.42, L * 0.12, -B * 0.52, -L * 0.12, -B * 0.5);
  ctx.lineTo(-L * 0.46, -B * 0.4);
  ctx.quadraticCurveTo(-L * 0.52, 0, -L * 0.46, B * 0.4);
  ctx.lineTo(-L * 0.12, B * 0.5);
  ctx.bezierCurveTo(L * 0.12, B * 0.52, L * 0.36, B * 0.42, L * 0.5, 0);
  ctx.closePath();
}

/**
 * Draw one ship. `look` picks its colours: { sail, sailDark, hull, emblem: 'lantern' | 'skull' },
 * `wind` trims the canvas, `time` flutters the pennant.
 */
export function drawShip(ctx, ship, look, wind, time) {
  const L = ship.length;
  const B = ship.beam;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  if (ship.sinking > 0) {
    const s = clamp(ship.sinking / 3.2, 0, 1);
    ctx.globalAlpha = 1 - s * 0.9;
    ctx.rotate(s * 0.6);
    ctx.scale(1 - s * 0.25, 1 - s * 0.25);
  }
  ctx.rotate(ship.heading);
  const bob = Math.sin(time * 2.1 + ship.id) * 0.04;

  // Shadow on the water and the bow wave.
  ctx.fillStyle = 'rgba(2, 14, 20, 0.38)';
  ctx.beginPath();
  ctx.ellipse(-4, 6, L * 0.52, B * 0.55, 0, 0, TAU);
  ctx.fill();
  if (ship.speed > 30 && ship.sinking === 0) {
    const k = Math.min(1, ship.speed / 180);
    ctx.strokeStyle = `rgba(240, 250, 246, ${0.35 + 0.45 * k})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(L * 0.2, -B * 0.62 - 6 * k);
    ctx.quadraticCurveTo(L * 0.5, -B * 0.25, L * 0.56, 0);
    ctx.quadraticCurveTo(L * 0.5, B * 0.25, L * 0.2, B * 0.62 + 6 * k);
    ctx.stroke();
  }

  ctx.rotate(bob + ship.heel * 0.05);
  // Hull, then a lighter deck inset, planks and a dark rail.
  hullPath(ctx, L, B);
  ctx.fillStyle = ship.flash > 0 ? '#e9c08a' : look.hull;
  ctx.fill();
  ctx.save();
  ctx.scale(0.84, 0.74);
  hullPath(ctx, L, B);
  ctx.fillStyle = look.deck;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(60, 36, 18, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = -B * 0.5; y <= B * 0.5; y += 4) {
    ctx.moveTo(-L * 0.5, y);
    ctx.lineTo(L * 0.5, y);
  }
  ctx.stroke();
  ctx.restore();
  hullPath(ctx, L, B);
  ctx.strokeStyle = '#1d130b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Gun ports and their cannon muzzles along each side.
  const guns = look.guns ?? 4;
  for (let g = 0; g < guns; g += 1) {
    const x = (g / Math.max(1, guns - 1) - 0.5) * L * 0.6;
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#1b1b1b';
      ctx.fillRect(x - 3, side * B * 0.44 - 2.5, 6, 5);
      ctx.fillStyle = '#3c3c3c';
      ctx.fillRect(x - 1.5, side * B * 0.5 - 2, 3, 5 * side > 0 ? 5 : -5);
    }
  }
  // Stern cabin.
  ctx.fillStyle = look.cabin;
  ctx.fillRect(-L * 0.44, -B * 0.28, L * 0.16, B * 0.56);
  ctx.strokeStyle = '#1d130b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-L * 0.44, -B * 0.28, L * 0.16, B * 0.56);
  if (look.emblem === 'lantern') {
    const flick = 0.7 + 0.3 * Math.sin(time * 9 + ship.id);
    const g = ctx.createRadialGradient(-L * 0.5, 0, 0, -L * 0.5, 0, 46);
    g.addColorStop(0, `rgba(255, 190, 90, ${0.6 * flick})`);
    g.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-L * 0.5 - 46, -46, 92, 92);
    ctx.fillStyle = COLORS.lantern;
    ctx.beginPath();
    ctx.arc(-L * 0.5, 0, 4, 0, TAU);
    ctx.fill();
  }
  // Bowsprit.
  ctx.strokeStyle = '#4a321c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(L * 0.45, 0);
  ctx.lineTo(L * 0.72, 0);
  ctx.stroke();

  drawRig(ctx, ship, look, wind, time);
  ctx.restore();
}

/** Masts, yards and the canvas they carry, trimmed to the wind. */
function drawRig(ctx, ship, look, wind, time) {
  const L = ship.length;
  const B = ship.beam;
  const masts = ship.masts;
  const local = angleDiff(ship.heading, wind.angle);
  // Yards swing toward the wind's line; the canvas bellies downwind.
  const trim = clamp(local * 0.45, -0.9, 0.9);
  const belly = Math.cos(local) * 0.7 + 0.3;
  const furl = ship.sail / 3;
  const spots = masts === 1 ? [0.05] : masts === 2 ? [0.2, -0.16] : [0.26, 0.02, -0.24];
  spots.forEach((at, i) => {
    const mx = at * L;
    const span = B * (i === 0 && masts === 3 ? 1.55 : 1.85) * (masts === 1 ? 1.25 : 1);
    ctx.save();
    ctx.translate(mx, 0);
    ctx.rotate(trim);
    // Yard.
    ctx.strokeStyle = '#3a2614';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -span * 0.55);
    ctx.lineTo(0, span * 0.55);
    ctx.stroke();
    if (furl > 0) {
      const depth = (8 + 12 * furl) * belly * (1 + 0.04 * Math.sin(time * 3 + i));
      const g = ctx.createLinearGradient(0, 0, depth, 0);
      g.addColorStop(0, look.sailDark);
      g.addColorStop(1, look.sail);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -span * 0.5);
      ctx.bezierCurveTo(depth * 1.3, -span * 0.42, depth * 1.3, span * 0.42, 0, span * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(40, 24, 14, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Reef bands.
      ctx.strokeStyle = 'rgba(60, 40, 24, 0.25)';
      ctx.beginPath();
      for (let k = 1; k <= 2; k += 1) {
        const f = k / 3;
        ctx.moveTo(depth * 0.3 * f, -span * 0.5 * (1 - f * 0.1));
        ctx.quadraticCurveTo(depth * f * 1.1, 0, depth * 0.3 * f, span * 0.5 * (1 - f * 0.1));
      }
      ctx.stroke();
      if (i === Math.floor(spots.length / 2)) drawEmblem(ctx, look.emblem, depth * 0.6, 0, Math.min(10, span * 0.18));
    }
    ctx.restore();
    ctx.fillStyle = '#2a1a0c';
    ctx.beginPath();
    ctx.arc(mx, 0, 3.2, 0, TAU);
    ctx.fill();
  });
  // Pennant at the main truck, streaming downwind.
  const top = spots[Math.floor(spots.length / 2)] * L;
  ctx.save();
  ctx.translate(top, 0);
  ctx.rotate(local);
  ctx.fillStyle = look.pennant;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  const wave = Math.sin(time * 8 + ship.id) * 3;
  ctx.quadraticCurveTo(12, -3 + wave, 26, wave * 0.6);
  ctx.quadraticCurveTo(12, 3 + wave, 0, 2);
  ctx.fill();
  ctx.restore();
}

function drawEmblem(ctx, emblem, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  if (emblem === 'lantern') {
    ctx.fillStyle = '#d9882b';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.75, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe2a0';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.38, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = '#1e1414';
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.7);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(-r * 0.6, r * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The colours each kind of ship flies. */
export const LOOKS = {
  lantern: { sail: COLORS.playerSail, sailDark: '#cbb98f', hull: COLORS.playerHull, deck: '#b58a5a', cabin: '#5a3820', pennant: COLORS.lantern, emblem: 'lantern' },
  cutter: { sail: '#c4523b', sailDark: COLORS.enemySailDark, hull: COLORS.enemyHull, deck: '#6f5a4a', cabin: '#2a1d18', pennant: '#1e1414', emblem: 'skull', guns: 2 },
  brig: { sail: COLORS.enemySail, sailDark: COLORS.enemySailDark, hull: COLORS.enemyHull, deck: '#6f5a4a', cabin: '#2a1d18', pennant: '#1e1414', emblem: 'skull', guns: 3 },
  galleon: { sail: '#8d2a3a', sailDark: '#521522', hull: '#2b1e1e', deck: '#5d4a3e', cabin: '#c9a25c', pennant: '#c9a25c', emblem: 'skull', guns: 5 },
  flagship: { sail: '#2f2a30', sailDark: '#141114', hull: '#1d1414', deck: '#5a4536', cabin: '#d4a64a', pennant: '#e2574a', emblem: 'skull', guns: 6 },
};
