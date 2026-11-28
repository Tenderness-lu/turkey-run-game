// Screens and HUD: title, pause, caught/escaped, the score bar and banners.
// All text is drawn on the canvas so the screenshots carry it.
import { W, H, GROUND_Y, GOAL_M, GAP_MAX, PAL, STAGES } from './config.js';
import { RUSH_TIME } from './config.js'; // ACORN RUSH bar length, in seconds
import { drawWeather } from './weather.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(43,29,18,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#f7d9a0'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.stroke();
}

function button(ctx, x, y, w, h, label, hot) {
  ctx.fillStyle = hot ? '#e8590c' : '#f7d9a0';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.fillStyle = hot ? '#fff6e0' : '#2b1d12';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 9);
  return { x, y, w, h };
}

export function drawHUD(ctx, g) {
  const { score, distance, gap, stage, muted, combo, dashT } = g;
  // Zone weather sits behind the HUD: rain in the farmyard, dust in the
  // barn, steam in the kitchen — all painted from the distance already run.
  drawWeather(ctx, g.weather, g.stage, g.distance);
  // Top bar
  ctx.fillStyle = 'rgba(43,29,18,0.82)';
  ctx.beginPath(); ctx.roundRect(16, 14, W - 32, 64, 14); ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`SCORE ${score}`, 34, 42);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`${Math.floor(distance)} m / ${GOAL_M} m`, 34, 66);
  // Combo chip: corn in a row multiplies points, shown once it matters.
  if (combo >= 2) {
    const mult = Math.min(combo, 5);
    ctx.fillStyle = '#e8590c';
    ctx.beginPath(); ctx.roundRect(280, 22, 118, 34, 10); ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`COMBO x${mult}`, 339, 46);
  }
  // Spicy-dash timer bar under the score.
  if (dashT > 0) {
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath(); ctx.roundRect(34, 82, 150, 12, 6); ctx.fill();
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath(); ctx.roundRect(34, 82, 150 * Math.min(1, dashT / 3), 12, 6); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SPICY DASH!', 192, 94);
  }
  // ACORN RUSH bar: a gold bar under the dash bar while the rush runs,
  // with the seconds left and the x2 the player is earning on every corn.
  if (g.bonus && g.bonus.rushT > 0) {
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath(); ctx.roundRect(34, 102, 150, 12, 6); ctx.fill();
    ctx.fillStyle = '#ffd700';
    ctx.beginPath(); ctx.roundRect(34, 102, 150 * Math.min(1, g.bonus.rushT / RUSH_TIME), 12, 6); ctx.fill();
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`ACORN RUSH x2! ${g.bonus.rushT.toFixed(1)}s`, 192, 114);
  }
  // Acorn tally: how many golden acorns this run has banked so far.
  if (g.bonus && g.bonus.collected > 0) {
    ctx.fillStyle = '#ffd700';
    ctx.beginPath(); ctx.roundRect(410, 22, 132, 34, 10); ctx.fill();
    ctx.fillStyle = '#2b1d12';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`ACORNS ${g.bonus.collected}`, 476, 46);
  }
  // Stage chip
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(STAGES[stage].name, W / 2, 42);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(STAGES[stage].sub, W / 2, 64);
  // Farmer gap bar (right): how far behind the farmer is.
  const bx = W - 300, by = 26, bw = 180, bh = 18;
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('FARMER', bx, by - 6 + 14);
  ctx.fillStyle = '#3a2a18';
  ctx.beginPath(); ctx.roundRect(bx, by + 12, bw, bh, 9); ctx.fill();
  const frac = Math.max(0, gap / GAP_MAX);
  ctx.fillStyle = gap < 30 ? '#c0392b' : '#7fb069';
  ctx.beginPath(); ctx.roundRect(bx, by + 12, bw * frac, bh, 9); ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(gap < 30 ? 'HE IS CLOSE!' : 'behind you', bx, by + 46);
  if (muted) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('MUTED (M)', W - 34, 100);
  }
  // Stage banner
  if (g.bannerT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, g.bannerT);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = '#fff6e0';
    ctx.strokeStyle = '#2b1d12';
    ctx.lineWidth = 6;
    ctx.strokeText(g.banner, W / 2, 200);
    ctx.fillText(g.banner, W / 2, 200);
    ctx.restore();
  }
}

export function drawTitle(ctx, best) {
  ctx.fillStyle = 'rgba(43,29,18,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 10;
  ctx.strokeText('TURKEY TROT', W / 2, 210);
  ctx.fillText('TURKEY TROT', W / 2, 210);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('The Great Escape', W / 2, 268);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Thanksgiving is coming. The farmer is coming faster.', W / 2, 316);
  ctx.fillText('Run 1,000 metres from the farmyard, through the barn, out of the kitchen —', W / 2, 350);
  ctx.fillText('and do not become dinner.', W / 2, 382);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('SPACE / CLICK — jump      S / ↓ — slide & hide in haystacks      A D — shuffle', W / 2, 440);
  ctx.fillText('Grab corn for points. A stumble lets the farmer gain. Three-ish stumbles and you are caught.', W / 2, 472);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.roundRect(W / 2 - 330, 486, 660, 26, 13); ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('NEW: corn combos multiply points  ·  chili peppers give a SPICY DASH', W / 2, 504);
  const btn = button(ctx, W / 2 - 150, 520, 300, 64, '▶  START THE RUN', true);
  if (best > 0) {
    ctx.fillStyle = '#fff6e0';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Best escape so far: ${best} points`, W / 2, 620);
  }
  return btn;
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(43,29,18,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, 320);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('P or Esc to keep running — R to restart', W / 2, 372);
}

export function drawEnd(ctx, g) {
  const won = g.state === 'escaped';
  ctx.fillStyle = won ? 'rgba(20,60,20,0.55)' : 'rgba(60,20,10,0.6)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 150, 660, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#a7f3a7' : '#ff9d8a';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(won ? 'ESCAPED!' : 'CAUGHT!', W / 2, 250);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(
    won ? 'Tom made it past the kitchen and into the wild. Dinner is cancelled.'
        : 'The farmer has Tom by the drumstick. The oven was already hot.',
    W / 2, 300,
  );
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`Score: ${g.score}    ·    Distance: ${Math.floor(g.distance)} m`, W / 2, 360);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(g.score > g.best ? 'NEW BEST ESCAPE!' : `Best escape: ${g.best} points`, W / 2, 402);
  const btn = button(ctx, W / 2 - 150, 440, 300, 60, '↻  RUN AGAIN  (R)', true);
  return btn;
}
