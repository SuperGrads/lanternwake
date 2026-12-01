// Drawing the commissions: the orders panel under the ledger, the gold mark laid on the water
// where the active commission points, an edge arrow when that mark is out of view, the chart
// star, the hull bars and name pennant over raiders, and the banner when a commission is done.
import { COLORS } from './config.js';
import { clamp, TAU } from './geometry.js';
import { activeCommission, commissionsDone, commissionTarget, rankFor } from './commissions.js';
import { roundRect } from './hud.js';
import { treasureSpot } from './islands.js';

const SERIF = 'Georgia, "Palatino Linotype", "Times New Roman", serif';
const SANS = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

function plate(ctx, x, y, w, h) {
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
}

/** Split `text` into lines no wider than `w` in the current font. */
function wrap(ctx, text, w) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > w && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The orders panel: which commission of eight, its goal and progress, the reward and rank. */
export function drawOrders(ctx, v, x, y) {
  const w = 232;
  const h = 124;
  const c = activeCommission(v);
  const done = commissionsDone(v);
  ctx.save();
  plate(ctx, x, y, w, h);
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold 13px ${SERIF}`;
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillText(c ? `COMMISSION ${ROMAN[v.commissionIndex]} OF VIII` : 'ALL COMMISSIONS DONE', x + 14, y + 24);
  ctx.font = `bold 17px ${SERIF}`;
  ctx.fillStyle = COLORS.lantern;
  ctx.fillText(c ? c.title : 'The Reach is free', x + 14, y + 46);
  ctx.font = `12px ${SANS}`;
  ctx.fillStyle = COLORS.text;
  const brief = c ? c.brief : 'Every raider you sink still pays.';
  wrap(ctx, brief, w - 28).slice(0, 2).forEach((l, i) => ctx.fillText(l, x + 14, y + 64 + i * 15));
  if (c) {
    const share = c.have / c.need;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    roundRect(ctx, x + 14, y + 90, w - 80, 8, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.gold;
    roundRect(ctx, x + 14, y + 90, Math.max(8, (w - 80) * share), 8, 4);
    ctx.fill();
    ctx.font = `bold 12px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${c.have} / ${c.need}`, x + w - 14, y + 98);
    ctx.textAlign = 'left';
  }
  ctx.font = `italic 12px ${SERIF}`;
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`${c ? `Pays ${c.reward} ◈ · ` : ''}Rank: ${rankFor(done)}`, x + 14, y + 115);
  ctx.restore();
}

/** In world space: a turning gold ring of dashes, with a flag, where the commission points. */
export function drawTargetMark(ctx, v, time) {
  const t = commissionTarget(v);
  // The flagship carries her own pennant and hull bar; a ring would only cover her.
  if (!t || t.ship) return;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.strokeStyle = 'rgba(255, 205, 110, 0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 14]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath();
  ctx.arc(0, 0, t.r, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 3);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, t.r + 10, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** In screen space: a gold arrow at the edge pointing to the commission's mark when it is out of view. */
export function drawTargetArrow(ctx, v, toScreen, w, h) {
  const t = commissionTarget(v);
  if (!t) return;
  const [sx, sy] = toScreen(t.x, t.y);
  const inView = sx > 260 && sx < w - 230 && sy > 150 && sy < h - 110;
  const d = Math.round(Math.hypot(t.x - v.player.x, t.y - v.player.y) / 10) * 10;
  ctx.save();
  ctx.font = `bold 13px ${SERIF}`;
  ctx.textAlign = 'center';
  if (inView) {
    if (t.ship) {
      ctx.restore();
      return;
    }
    // The name sits just right of the ring, clear of the mark and the island's own name.
    const lx = toScreen(t.x + t.r, t.y)[0] + 14;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(20, 24, 26, 0.75)';
    const tw = ctx.measureText(t.label).width + 18;
    roundRect(ctx, lx, sy - 13, tw, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(t.label, lx + 9, sy + 3);
    ctx.restore();
    return;
  }
  const a = Math.atan2(sy - h / 2, sx - w / 2);
  const cx = clamp(w / 2 + Math.cos(a) * w, 280, w - 250);
  const cy = clamp(h / 2 + Math.sin(a) * h, 170, h - 130);
  ctx.translate(cx, cy);
  ctx.save();
  ctx.rotate(a);
  ctx.fillStyle = COLORS.gold;
  ctx.strokeStyle = '#3b2a17';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -13);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-8, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const label = `${t.label} · ${d} fm`;
  const tw = ctx.measureText(label).width + 18;
  const ly = Math.sin(a) > 0.5 ? -34 : 30;
  ctx.fillStyle = 'rgba(20, 24, 26, 0.75)';
  roundRect(ctx, -tw / 2, ly - 15, tw, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(label, 0, ly + 1);
  ctx.restore();
}

/** On the chart: a gold star on the commission's mark. */
export function drawChartStar(ctx, v, x, y, size, seaSize) {
  const t = commissionTarget(v);
  if (!t) return;
  const k = size / seaSize;
  const sx = x + t.x * k;
  const sy = y + t.y * k;
  ctx.save();
  ctx.fillStyle = '#e0a32a';
  ctx.strokeStyle = '#3b2a17';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 8 : 3.5;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** In world space: a hull bar over each raider, and the flagship's name pennant over her. */
export function drawRaiderBars(ctx, v) {
  for (const r of v.raiders) {
    if (r.sinking > 0) continue;
    const share = clamp(r.hull / r.hullMax, 0, 1);
    const bw = r.length * 0.8;
    const y = r.y - r.length * 0.62 - 10;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, r.x - bw / 2, y, bw, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = share > 0.5 ? '#e0a55a' : share > 0.25 ? '#e07a3a' : '#e2574a';
    roundRect(ctx, r.x - bw / 2, y, Math.max(7, bw * share), 7, 3.5);
    ctx.fill();
    if (r.kind === 'flagship') {
      ctx.font = `bold 17px ${SERIF}`;
      ctx.textAlign = 'center';
      const label = 'THE CINDER QUEEN';
      const tw = ctx.measureText(label).width + 22;
      ctx.fillStyle = 'rgba(25, 12, 12, 0.82)';
      roundRect(ctx, r.x - tw / 2, y - 30, tw, 24, 6);
      ctx.fill();
      ctx.strokeStyle = '#e2574a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffcf9a';
      ctx.fillText(label, r.x, y - 12);
    }
    ctx.restore();
  }
}

/** The banner when a commission is done: title, purse and rank, sliding in and fading out. */
export function drawBanner(ctx, v, w) {
  const b = v.banner;
  if (!b) return;
  const t = b.age;
  const alpha = clamp(Math.min(t / 0.35, (5 - t) / 0.8), 0, 1);
  const cw = 520;
  const ch = 112;
  const x = (w - cw) / 2;
  const y = 168 - (1 - clamp(t / 0.35, 0, 1)) * 30;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 24;
  const g = ctx.createLinearGradient(x, y, x, y + ch);
  g.addColorStop(0, '#f3e2b6');
  g.addColorStop(1, '#d8bd85');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, cw, ch, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 3;
  roundRect(ctx, x + 7, y + 7, cw - 14, ch - 14, 8);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a2a18';
  ctx.font = `bold 14px ${SANS}`;
  ctx.fillText(b.last ? 'THE LAST COMMISSION IS DONE' : 'COMMISSION COMPLETE', w / 2, y + 32);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `bold 28px ${SERIF}`;
  ctx.fillText(b.title, w / 2, y + 66);
  ctx.font = `italic 16px ${SERIF}`;
  ctx.fillText(`+${b.reward} gold from the Admiralty · Rank: ${b.rank}`, w / 2, y + 92);
  ctx.restore();
}

/**
 * In world space, while the crew digs: the jolly boat drawn up on the beach, three hands with
 * spades around the X, and earth flying from the hole as it deepens.
 */
export function drawDigParty(ctx, v, time) {
  if (!v.dig) return;
  const island = v.dig.island;
  const [tx, ty] = treasureSpot(island);
  const p = v.player;
  const a = Math.atan2(p.y - ty, p.x - tx);
  const share = clamp(v.dig.t / 2.4, 0, 1);
  ctx.save();
  // The jolly boat, nosed onto the sand between the ship and the X.
  const bx = tx + Math.cos(a) * 70;
  const by = ty + Math.sin(a) * 70;
  ctx.translate(bx, by);
  ctx.rotate(a);
  ctx.fillStyle = '#5a3820';
  ctx.strokeStyle = '#2a1a0e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 7, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b58a5a';
  ctx.fillRect(-9, -5, 3, 10);
  ctx.fillRect(2, -5, 3, 10);
  ctx.strokeStyle = '#c9a25c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-3, -6);
  ctx.lineTo(-10, -17);
  ctx.moveTo(-3, 6);
  ctx.lineTo(-10, 17);
  ctx.stroke();
  ctx.restore();
  // The hole and its spoil heap, growing with the dig.
  ctx.save();
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.ellipse(tx, ty, 9 + share * 7, 6 + share * 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a2814';
  ctx.beginPath();
  ctx.ellipse(tx, ty, 4 + share * 5, 3 + share * 3, 0, 0, TAU);
  ctx.fill();
  // Three diggers, each swinging a spade in turn.
  for (let i = 0; i < 3; i += 1) {
    const da = a + Math.PI * 0.6 + i * 1.6;
    const dx = tx + Math.cos(da) * 20;
    const dy = ty + Math.sin(da) * 20;
    const swing = Math.sin(time * 6 + i * 2.1);
    ctx.fillStyle = '#2a1d18';
    ctx.beginPath();
    ctx.arc(dx, dy, 5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = i === 1 ? '#c4523b' : '#e9dcc0';
    ctx.beginPath();
    ctx.arc(dx, dy, 3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#d9c7a0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + Math.cos(da + Math.PI + swing * 0.5) * 13, dy + Math.sin(da + Math.PI + swing * 0.5) * 13);
    ctx.stroke();
    // Earth flung up off the spade.
    if (swing > 0.2) {
      ctx.fillStyle = 'rgba(122, 90, 52, 0.9)';
      for (let k = 0; k < 3; k += 1) {
        const fa = da + 0.6 + k * 0.4;
        const fr = 8 + swing * 14 + k * 3;
        ctx.beginPath();
        ctx.arc(dx + Math.cos(fa) * fr, dy + Math.sin(fa) * fr, 1.8, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
