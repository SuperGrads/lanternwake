// The screens around the voyage: the title card, the Lantern Haven quay where plunder becomes
// refits, and the reckoning when the Lantern goes down. Each returns its clickable rows.
import { COLORS, GOODS, UPGRADES } from './config.js';
import { roundRect } from './hud.js';
import { SERVICES, cargoCount } from './voyage.js';
import { drawRose } from './seaArt.js';

const SERIF = 'Georgia, "Palatino Linotype", "Times New Roman", serif';
const SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

function scrim(ctx, w, h, alpha) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, `rgba(6, 18, 24, ${alpha * 0.5})`);
  g.addColorStop(1, `rgba(6, 18, 24, ${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function parchmentCard(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 30;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#f1e0b4');
  g.addColorStop(1, '#d9c08a');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 3;
  roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 10);
  ctx.stroke();
}

/** Title card over the living sea. */
export function drawTitle(ctx, w, h, time, best) {
  scrim(ctx, w, h, 0.4);
  let cx = w / 2;
  const top = h * 0.06;
  drawRose(ctx, cx, top + 70, 90, 0.35 + 0.05 * Math.sin(time));
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold 92px ${SERIF}`;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillText('LANTERNWAKE', cx + 4, top + 104);
  const g = ctx.createLinearGradient(0, top + 30, 0, top + 110);
  g.addColorStop(0, '#ffe3a3');
  g.addColorStop(1, '#e08a2e');
  ctx.fillStyle = g;
  ctx.fillText('LANTERNWAKE', cx, top + 100);
  ctx.font = `italic 24px ${SERIF}`;
  ctx.fillStyle = COLORS.text;
  ctx.fillText('A privateer’s voyage through the Ember Reach', cx, top + 146);

  const cardW = 560;
  const cardH = 250;
  const cy = top + 200;
  cx = Math.max(w / 2, w - cardW / 2 - 40);
  parchmentCard(ctx, cx - cardW / 2, cy, cardW, cardH);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `bold 20px ${SERIF}`;
  ctx.fillText('Standing orders', cx, cy + 42);
  ctx.font = `16px ${SERIF}`;
  const lines = [
    'W / S  set more or less canvas  ·  A / D  or  ← →  put the helm over',
    'Q  fire the port broadside  ·  E  fire starboard  ·  or click either side',
    'Sail across the wind: a beam reach is fastest, the eye of the wind is dead',
    'Sink the Ashen Fleet, haul their plunder, dig where the chart says X',
    'Sell at the Lantern Haven quay (P) and refit: hull, guns, canvas, hold',
  ];
  lines.forEach((l, i) => ctx.fillText(l, cx, cy + 78 + i * 30));
  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.font = `bold 26px ${SERIF}`;
  ctx.fillStyle = `rgba(255, 196, 92, ${pulse})`;
  ctx.fillText('Press Enter or click to weigh anchor', cx, cy + cardH + 58);
  if (best > 0) {
    ctx.font = `15px ${SANS}`;
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(`Best haul so far: ${best} gold`, cx, cy + cardH + 88);
  }
  ctx.restore();
}

/** The quay at Lantern Haven: sell the hold, buy refits and services. Returns click rows. */
export function drawQuay(ctx, v, w, h, time) {
  scrim(ctx, w, h, 0.7);
  const cardW = 640;
  const cardH = 520;
  const x = (w - cardW) / 2;
  const y = (h - cardH) / 2;
  parchmentCard(ctx, x, y, cardW, cardH);
  const rows = [];
  ctx.save();
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.font = `bold 30px ${SERIF}`;
  ctx.fillText('The Lantern Haven Quay', w / 2, y + 52);
  ctx.font = `italic 15px ${SERIF}`;
  ctx.fillText(`Purse: ${v.gold} gold · Hull ${Math.ceil(v.player.hull)}/${v.player.hullMax} · Hold ${cargoCount(v)}/${v.holdMax}`, w / 2, y + 78);
  ctx.textAlign = 'left';
  let ry = y + 104;
  const holdValue = Object.keys(GOODS).reduce((s, k) => s + v.cargo[k] * GOODS[k].price, 0);
  const items = [
    { id: 'sell', key: 'S', label: 'Sell the hold', detail: Object.keys(GOODS).map((k) => `${v.cargo[k]} ${GOODS[k].label.toLowerCase()}`).join(', '), cost: -holdValue },
    ...SERVICES.map((s, i) => ({ ...s, key: String(i + 1) })),
    ...UPGRADES.map((u, i) => ({ ...u, key: String(i + 1 + SERVICES.length), label: `${u.label}${v.owned[u.id] ? ` (×${v.owned[u.id]})` : ''}` })),
  ];
  for (const it of items) {
    const afford = it.cost <= 0 ? holdValue > 0 : v.gold >= it.cost;
    ctx.fillStyle = afford ? 'rgba(107, 74, 38, 0.12)' : 'rgba(107, 74, 38, 0.04)';
    roundRect(ctx, x + 30, ry, cardW - 60, 42, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(107, 74, 38, 0.4)';
    ctx.stroke();
    ctx.fillStyle = '#6b4a26';
    roundRect(ctx, x + 40, ry + 9, 26, 24, 4);
    ctx.fill();
    ctx.fillStyle = '#f1e0b4';
    ctx.font = `bold 14px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(it.key, x + 53, ry + 26);
    ctx.textAlign = 'left';
    ctx.fillStyle = afford ? COLORS.ink : 'rgba(59, 42, 23, 0.45)';
    ctx.font = `bold 16px ${SERIF}`;
    ctx.fillText(it.label, x + 80, ry + 20);
    ctx.font = `italic 13px ${SERIF}`;
    ctx.fillText(it.detail, x + 80, ry + 36);
    ctx.font = `bold 16px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = it.cost < 0 ? '#2f6a2f' : afford ? '#7a2a18' : 'rgba(122, 42, 24, 0.4)';
    ctx.fillText(it.cost < 0 ? `+${-it.cost} ◈` : `${it.cost} ◈`, x + cardW - 44, ry + 27);
    ctx.textAlign = 'left';
    rows.push({ id: it.id, key: it.key, x: x + 30, y: ry, w: cardW - 60, h: 42 });
    ry += 48;
  }
  ctx.textAlign = 'center';
  ctx.font = `bold 16px ${SERIF}`;
  ctx.fillStyle = `rgba(59, 42, 23, ${0.7 + 0.3 * Math.sin(time * 3)})`;
  ctx.fillText('Esc or P to cast off', w / 2, y + cardH - 22);
  ctx.restore();
  return rows;
}

/** The reckoning: the voyage's tally after the Lantern goes down. */
export function drawWreck(ctx, v, w, h, time) {
  scrim(ctx, w, h, 0.72);
  const cardW = 520;
  const cardH = 330;
  const x = (w - cardW) / 2;
  const y = (h - cardH) / 2 + 40;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold 64px ${SERIF}`;
  ctx.fillStyle = '#e2574a';
  ctx.fillText('THE LANTERN IS LOST', w / 2, y - 26);
  parchmentCard(ctx, x, y, cardW, cardH);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `italic 18px ${SERIF}`;
  ctx.fillText(`She went down on day ${v.day}, her lantern still burning.`, w / 2, y + 48);
  const stats = [
    ['Raiders sunk', v.sunk],
    ['Plunder taken', `${v.plunder} gold`],
    ['Gold in the purse', `${v.gold} gold`],
    ['Caches dug up', v.islands.filter((i) => i.treasure?.found).length],
    ['Crew who swam ashore', v.crew],
  ];
  ctx.font = `17px ${SERIF}`;
  stats.forEach(([k, val], i) => {
    ctx.textAlign = 'left';
    ctx.fillText(k, x + 60, y + 96 + i * 34);
    ctx.textAlign = 'right';
    ctx.font = `bold 17px ${SANS}`;
    ctx.fillText(String(val), x + cardW - 60, y + 96 + i * 34);
    ctx.font = `17px ${SERIF}`;
  });
  ctx.textAlign = 'center';
  ctx.font = `bold 22px ${SERIF}`;
  ctx.fillStyle = `rgba(255, 196, 92, ${0.6 + 0.4 * Math.sin(time * 3)})`;
  ctx.fillText('Press Enter to sail again', w / 2, y + cardH + 46);
  ctx.restore();
}
