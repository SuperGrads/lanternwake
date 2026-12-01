// The captain's instruments, drawn over the sea in screen space: the ship's ledger (hull, crew,
// shot, gold, the hold), the lookout's spyglass strip with sails on the horizon, the chart, the
// wind rose and helm, the broadside boards, the log, and the shore prompt.
import { COLORS, GOODS, SEA } from './config.js';
import { clamp, compassName, TAU } from './geometry.js';
import { bearingFromBow } from './raiders.js';
import { cargoCount } from './voyage.js';
import { pointOfSailName, windKnots } from './wind.js';
import { PORT, STARBOARD } from './cannons.js';
import { CANNON } from './config.js';
import { drawChartStar } from './commissionArt.js';

const SERIF = 'Georgia, "Palatino Linotype", "Times New Roman", serif';
const SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

function panel(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201, 162, 92, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 7);
  ctx.stroke();
  if (title) {
    ctx.font = `bold 13px ${SERIF}`;
    ctx.fillStyle = COLORS.panelEdge;
    ctx.textBaseline = 'top';
    ctx.fillText(title.toUpperCase(), x + 14, y + 11);
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, share, color) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(h, w * clamp(share, 0, 1)), h, h / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

/** The ship's ledger: hull, crew, shot, gold, and the hold crate by crate. */
export function drawLedger(ctx, v, x, y) {
  const w = 232;
  const h = 248;
  panel(ctx, x, y, w, h, "Ship's ledger · crew & cargo");
  const p = v.player;
  ctx.textBaseline = 'alphabetic';
  let row = y + 48;
  const line = (label, value, share, color) => {
    ctx.font = `13px ${SANS}`;
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(label, x + 14, row);
    ctx.font = `bold 14px ${SANS}`;
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 14, row);
    ctx.textAlign = 'left';
    if (share !== null) bar(ctx, x + 14, row + 5, w - 28, 7, share, color);
    row += share !== null ? 31 : 22;
  };
  const hullShare = p.hull / p.hullMax;
  line('Hull', `${Math.ceil(p.hull)} / ${p.hullMax}`, hullShare, hullShare > 0.5 ? COLORS.good : hullShare > 0.25 ? COLORS.warn : COLORS.bad);
  line('Crew', `${v.crew} / ${v.crewMax} hands`, v.crew / v.crewMax, '#7fb6d8');
  line('Shot & powder', `${v.shot} balls`, Math.min(1, v.shot / 60), '#b9b2a4');
  line('Gold', `${v.gold} ◈`, null);
  ctx.fillStyle = COLORS.gold;
  ctx.font = `bold 12px ${SANS}`;
  ctx.fillText(`Guns ${v.guns} a side · Plunder ${v.plunder}`, x + 14, row - 4);
  row += 14;
  // The hold, drawn as crates in rows.
  const held = cargoCount(v);
  ctx.font = `13px ${SANS}`;
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('Hold', x + 14, row);
  ctx.textAlign = 'right';
  ctx.fillStyle = held >= v.holdMax ? COLORS.warn : COLORS.text;
  ctx.font = `bold 13px ${SANS}`;
  ctx.fillText(`${held} / ${v.holdMax} crates${held >= v.holdMax ? ' · full' : ''}`, x + w - 14, row);
  ctx.textAlign = 'left';
  row += 8;
  const order = [];
  for (const k of Object.keys(GOODS)) for (let i = 0; i < v.cargo[k]; i += 1) order.push(k);
  const size = 15;
  for (let i = 0; i < v.holdMax; i += 1) {
    const cx = x + 14 + (i % 12) * (size + 2);
    const cy = row + Math.floor(i / 12) * (size + 2);
    const kind = order[i];
    ctx.fillStyle = kind ? CRATE[kind] : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(cx, cy, size, size);
    ctx.strokeStyle = kind ? '#1d130b' : 'rgba(255, 255, 255, 0.12)';
    ctx.strokeRect(cx + 0.5, cy + 0.5, size - 1, size - 1);
  }
  row += Math.ceil(v.holdMax / 12) * (size + 2) + 16;
  ctx.font = `12px ${SANS}`;
  let lx = x + 14;
  for (const k of Object.keys(GOODS)) {
    ctx.fillStyle = CRATE[k];
    ctx.fillRect(lx, row - 9, 10, 10);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`${GOODS[k].label} ${v.cargo[k]}`, lx + 14, row);
    lx += 70;
  }
}

const CRATE = { rum: '#8a5a2b', spice: '#c47a2c', silk: '#7a6a9a' };

/**
 * The lookout's spyglass: a strip of sky and sea ahead, 240 degrees wide, with every raider in
 * sight standing as a sail on the horizon at its bearing, larger as it closes.
 */
export function drawLookout(ctx, v, cx, y, time) {
  const w = 460;
  const h = 96;
  const x = cx - w / 2;
  panel(ctx, x - 8, y - 8, w + 16, h + 34, null);
  ctx.save();
  roundRect(ctx, x, y, w, h, 46);
  ctx.clip();
  const horizon = y + h * 0.58;
  const sky = ctx.createLinearGradient(0, y, 0, horizon);
  sky.addColorStop(0, '#1b2b4a');
  sky.addColorStop(0.7, '#d0745a');
  sky.addColorStop(1, '#f2b46a');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, horizon - y);
  const sea = ctx.createLinearGradient(0, horizon, 0, y + h);
  sea.addColorStop(0, '#2c5a66');
  sea.addColorStop(1, '#0d2a36');
  ctx.fillStyle = sea;
  ctx.fillRect(x, horizon, w, y + h - horizon);
  ctx.fillStyle = 'rgba(255, 225, 160, 0.6)';
  ctx.beginPath();
  ctx.arc(cx + 120, horizon, 16, Math.PI, TAU);
  ctx.fill();
  for (let i = 0; i < 14; i += 1) {
    ctx.strokeStyle = `rgba(255, 220, 170, ${0.25 - i * 0.015})`;
    ctx.beginPath();
    ctx.moveTo(x, horizon + 4 + i * 3);
    ctx.lineTo(x + w, horizon + 4 + i * 3 + Math.sin(time + i) * 0.5);
    ctx.stroke();
  }
  // Islands as low dark humps.
  const p = v.player;
  const span = (240 * Math.PI) / 180;
  for (const island of v.islands) {
    const d = Math.hypot(island.x - p.x, island.y - p.y);
    if (d > 2400) continue;
    const b = Math.atan2(island.y - p.y, island.x - p.x) - p.heading;
    const bb = Math.atan2(Math.sin(b), Math.cos(b));
    if (Math.abs(bb) > span / 2) continue;
    const sx = cx + (bb / (span / 2)) * (w / 2);
    const s = clamp(island.r / d, 0.04, 0.5) * 140;
    ctx.fillStyle = 'rgba(30, 44, 40, 0.85)';
    ctx.beginPath();
    ctx.ellipse(sx, horizon, s, s * 0.32, 0, Math.PI, TAU);
    ctx.fill();
  }
  // Raiders as sails.
  for (const r of v.raiders) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    const bb = bearingFromBow(p, r);
    if (Math.abs(bb) > span / 2) continue;
    const sx = cx + (bb / (span / 2)) * (w / 2);
    const s = clamp(900 / d, 0.35, 2.2) * (r.kind === 'flagship' ? 1.5 : r.kind === 'galleon' ? 1.3 : r.kind === 'brig' ? 1.1 : 0.9);
    drawHorizonSail(ctx, sx, horizon, s, r, time);
    ctx.font = `bold 11px ${SANS}`;
    ctx.fillStyle = '#fff1d6';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(d / 10) * 10} fm`, sx, y + h - 6);
  }
  ctx.restore();
  // Bearing ticks and the bow mark.
  ctx.save();
  ctx.strokeStyle = 'rgba(243, 230, 196, 0.6)';
  ctx.fillStyle = COLORS.text;
  ctx.font = `10px ${SANS}`;
  ctx.textAlign = 'center';
  for (let deg = -90; deg <= 90; deg += 30) {
    const sx = cx + (deg / 120) * (w / 2);
    ctx.beginPath();
    ctx.moveTo(sx, y + h + 2);
    ctx.lineTo(sx, y + h + 8);
    ctx.stroke();
    const label = deg === 0 ? 'BOW' : deg === -90 ? 'PORT' : deg === 90 ? 'STBD' : `${Math.abs(deg)}°`;
    ctx.fillText(label, sx, y + h + 19);
  }
  ctx.font = `bold 12px ${SERIF}`;
  ctx.fillStyle = '#ffe2a8';
  ctx.textAlign = 'left';
  ctx.fillText("LOOKOUT'S GLASS", x + 34, y + 18);
  ctx.restore();
}

function drawHorizonSail(ctx, x, horizon, s, r, time) {
  const h = 30 * s;
  ctx.save();
  ctx.translate(x, horizon + Math.sin(time * 2 + r.id) * 1.2);
  ctx.fillStyle = '#20150f';
  ctx.beginPath();
  ctx.moveTo(-14 * s, 0);
  ctx.lineTo(14 * s, 0);
  ctx.lineTo(10 * s, 5 * s);
  ctx.lineTo(-10 * s, 5 * s);
  ctx.closePath();
  ctx.fill();
  const masts = r.masts;
  for (let i = 0; i < masts; i += 1) {
    const mx = (i - (masts - 1) / 2) * 9 * s;
    ctx.fillStyle = '#20150f';
    ctx.fillRect(mx - 0.8, -h, 1.6, h);
    ctx.fillStyle = r.kind === 'flagship' ? '#2f2a30' : r.kind === 'galleon' ? '#8d2a3a' : COLORS.enemySail;
    ctx.beginPath();
    ctx.moveTo(mx - 6 * s, -h * 0.9);
    ctx.quadraticCurveTo(mx + 2 * s, -h * 0.55, mx - 6 * s, -h * 0.2);
    ctx.lineTo(mx + 6 * s, -h * 0.2);
    ctx.quadraticCurveTo(mx + 10 * s, -h * 0.55, mx + 6 * s, -h * 0.9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The chart of the whole sea: islands, caches, the quay, raiders and the Lantern's track. */
export function drawChart(ctx, v, x, y, size) {
  panel(ctx, x - 6, y - 6, size + 12, size + 32, null);
  ctx.save();
  const k = size / SEA.size;
  ctx.fillStyle = COLORS.parchment;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = 'rgba(59, 42, 23, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let g = 0; g <= SEA.size; g += SEA.gridStep * 2) {
    ctx.moveTo(x + g * k, y);
    ctx.lineTo(x + g * k, y + size);
    ctx.moveTo(x, y + g * k);
    ctx.lineTo(x + size, y + g * k);
  }
  ctx.stroke();
  for (const island of v.islands) {
    ctx.fillStyle = island.kind === 'port' ? '#b0784a' : '#a5926a';
    ctx.beginPath();
    ctx.arc(x + island.x * k, y + island.y * k, Math.max(3, island.r * k), 0, TAU);
    ctx.fill();
    if (island.treasure && !island.treasure.found) {
      ctx.strokeStyle = '#a32a1c';
      ctx.lineWidth = 2;
      const tx = x + island.x * k;
      const ty = y + island.y * k;
      ctx.beginPath();
      ctx.moveTo(tx - 4, ty - 4);
      ctx.lineTo(tx + 4, ty + 4);
      ctx.moveTo(tx + 4, ty - 4);
      ctx.lineTo(tx - 4, ty + 4);
      ctx.stroke();
    }
  }
  drawChartStar(ctx, v, x, y, size, SEA.size);
  for (const r of v.raiders) {
    ctx.fillStyle = r.kind === 'flagship' ? '#1d1414' : COLORS.bad;
    ctx.beginPath();
    ctx.arc(x + r.x * k, y + r.y * k, r.kind === 'flagship' ? 5 : 3.5, 0, TAU);
    ctx.fill();
  }
  const p = v.player;
  ctx.save();
  ctx.translate(x + p.x * k, y + p.y * k);
  ctx.rotate(p.heading);
  ctx.fillStyle = '#d9882b';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, size, size);
  ctx.font = `bold 12px ${SERIF}`;
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillText('CHART OF THE EMBER REACH', x + 2, y + size + 18);
  ctx.restore();
}

/** Wind rose and helm: wind direction and strength, heading, point of sail, canvas set, speed. */
export function drawHelm(ctx, v, x, y) {
  const w = 232;
  const h = 150;
  panel(ctx, x, y, w, h, 'Wind & helm');
  const cx = x + 62;
  const cy = y + 86;
  const r = 44;
  ctx.save();
  ctx.strokeStyle = 'rgba(243, 230, 196, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  ctx.font = `bold 11px ${SERIF}`;
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - r - 8);
  ctx.fillText('S', cx, cy + r + 8);
  ctx.fillText('E', cx + r + 8, cy);
  ctx.fillText('W', cx - r - 8, cy);
  // Wind arrow: blowing toward its head.
  const wa = v.wind.angle;
  ctx.strokeStyle = '#9fd3e0';
  ctx.fillStyle = '#9fd3e0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(wa) * r * 0.85, cy - Math.sin(wa) * r * 0.85);
  ctx.lineTo(cx + Math.cos(wa) * r * 0.6, cy + Math.sin(wa) * r * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(wa) * r * 0.9, cy + Math.sin(wa) * r * 0.9);
  ctx.lineTo(cx + Math.cos(wa + 2.6) * r * 0.35 + Math.cos(wa) * r * 0.6, cy + Math.sin(wa + 2.6) * r * 0.35 + Math.sin(wa) * r * 0.6);
  ctx.lineTo(cx + Math.cos(wa - 2.6) * r * 0.35 + Math.cos(wa) * r * 0.6, cy + Math.sin(wa - 2.6) * r * 0.35 + Math.sin(wa) * r * 0.6);
  ctx.closePath();
  ctx.fill();
  // Heading needle.
  const ph = v.player.heading;
  ctx.strokeStyle = COLORS.lantern;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ph) * r, cy + Math.sin(ph) * r);
  ctx.stroke();
  ctx.fillStyle = COLORS.lantern;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.font = `13px ${SANS}`;
  ctx.textBaseline = 'alphabetic';
  const tx = x + 122;
  const knots = Math.round(v.player.speed / 18);
  ctx.fillStyle = COLORS.text;
  ctx.font = `bold 22px ${SANS}`;
  ctx.fillText(`${knots} kn`, tx, y + 56);
  ctx.font = `12px ${SANS}`;
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`heading ${compassName(ph)}`, tx, y + 74);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(pointOfSailName(v.wind, ph), tx, y + 92);
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`wind ${windKnots(v.wind)} kn from ${compassName(wa + Math.PI)}`, tx - 2, y + 110);
  // Canvas set: three bars.
  ctx.fillText('canvas', tx, y + 132);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < v.player.sail ? COLORS.playerSail : 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(tx + 48 + i * 18, y + 122, 14, 12);
  }
}

/** The two broadside boards: guns, loaded or reloading, and their keys. */
export function drawGunBoards(ctx, v, cx, y, aimSide) {
  const w = 220;
  for (const [side, dx, key] of [[PORT, -w - 8, 'Q'], [STARBOARD, 8, 'E']]) {
    const x = cx + dx;
    const aimed = side === aimSide;
    panel(ctx, x, y, w, 62, null);
    const ready = v.player.reload[side] <= 0;
    ctx.font = `bold 14px ${SERIF}`;
    ctx.fillStyle = aimed ? COLORS.lantern : COLORS.text;
    ctx.fillText(`${side === PORT ? 'Port' : 'Starboard'} guns`, x + 14, y + 24);
    ctx.font = `bold 12px ${SANS}`;
    ctx.fillStyle = ready ? COLORS.good : COLORS.warn;
    ctx.textAlign = 'right';
    ctx.fillText(ready ? 'READY' : 'LOADING', x + w - 14, y + 24);
    ctx.textAlign = 'left';
    const share = ready ? 1 : 1 - v.player.reload[side] / CANNON.reload;
    for (let g = 0; g < v.guns; g += 1) {
      const gx = x + 14 + g * 22;
      ctx.fillStyle = share * v.guns > g ? '#2b2b2b' : 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.arc(gx + 7, y + 44, 7, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = share * v.guns > g ? COLORS.lantern : 'rgba(255,255,255,0.2)';
      ctx.stroke();
    }
    ctx.font = `bold 13px ${SANS}`;
    ctx.fillStyle = COLORS.text;
    roundRect(ctx, x + w - 40, y + 32, 26, 22, 4);
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(key, x + w - 27, y + 48);
    ctx.textAlign = 'left';
  }
}

/** The ship's log: the newest lines brightest, older ones fading. */
export function drawLog(ctx, v, x, y, w) {
  const lines = v.log.slice(0, 4);
  panel(ctx, x, y, w, 26 + lines.length * 19, "Captain's log");
  ctx.font = `italic 13px ${SERIF}`;
  lines.forEach((l, i) => {
    ctx.fillStyle = i === 0 ? COLORS.text : COLORS.textDim;
    ctx.fillText(l.text, x + 14, y + 44 + i * 19);
  });
}

/** A shore prompt, centred low on the screen. */
export function drawPrompt(ctx, text, cx, y, progress) {
  if (!text) return;
  ctx.save();
  ctx.font = `bold 15px ${SERIF}`;
  const w = ctx.measureText(text).width + 40;
  panel(ctx, cx - w / 2, y, w, 36, null);
  ctx.fillStyle = COLORS.lantern;
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, y + 23);
  if (progress > 0) bar(ctx, cx - w / 2 + 12, y + 30, w - 24, 4, progress, COLORS.gold);
  ctx.restore();
}

/** Voyage title plaque: ship, day, waters. */
export function drawPlaque(ctx, v, x, y, waters) {
  panel(ctx, x, y, 232, 58, null);
  ctx.font = `bold 22px ${SERIF}`;
  ctx.fillStyle = COLORS.lantern;
  ctx.fillText('LANTERNWAKE', x + 14, y + 30);
  ctx.font = `italic 12px ${SERIF}`;
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`Day ${v.day} · ${waters} · ${v.sunk} sunk`, x + 14, y + 47);
}
