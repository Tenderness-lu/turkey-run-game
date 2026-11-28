// Zone weather — the sky over each stage, painted purely from the distance
// the turkey has already run. Farmyard rain, barn dust in a moonlight shaft,
// kitchen steam off the pie table. Purely visual: it never touches the
// turkey, the farmer, the score or the gap, so it cannot break a run.
// Determinism: every drop, mote and puff is placed once from a fixed seed,
// then moved only by the distance in metres. No Math.random, no wall clock,
// no drifting state — the same run always paints the same sky.
import { W, GROUND_Y, RAIN_DROPS, RAIN_SLANT, MOTE_COUNT, STEAM_PUFFS, STEAM_RATE } from './config.js';
import { mulberry32 } from './world.js';

// Rain: one whole sky-height of fall every RAIN_CYCLE metres run.
const RAIN_CYCLE = 46;
const RAIN_LEN_MIN = 14;
const RAIN_LEN_MAX = 30;
// Barn: the moonlight shaft leans in from the high loft window.
const SHAFT_X0 = 740;
const SHAFT_X1 = 990;
const SHAFT_TOP = 0;
const SHAFT_BOTTOM = GROUND_Y;
// Kitchen: steam rises from the pie table and the pots on the stove.
const PIE_X = 880;
const PIE_Y = 556;
const POT_X = 1060;
const POT_Y = 582;
const STEAM_TOP = 290;

// Fill the three tables from one fixed seed, so a fresh run and a restart
// paint the same sky. Tables are built once; draw only reads them.
function seedTables(wx) {
  const rng = mulberry32(0x7ea7bea7);
  wx.rain = [];
  for (let i = 0; i < RAIN_DROPS; i++) {
    wx.rain.push({
      x: rng() * W,
      len: RAIN_LEN_MIN + rng() * (RAIN_LEN_MAX - RAIN_LEN_MIN),
      fall: 0.7 + rng() * 0.6, // sky-heights fallen per RAIN_CYCLE metres
      shade: 0.10 + rng() * 0.16, // alpha of the streak
      splash: rng(), // phase offset, and which drops leave a splash tick
    });
  }
  wx.motes = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    wx.motes.push({
      x: SHAFT_X0 + rng() * (SHAFT_X1 - SHAFT_X0),
      y: 40 + rng() * (SHAFT_BOTTOM - 120),
      r: 1 + rng() * 2.4,
      ph: rng() * Math.PI * 2,
      drift: 6 + rng() * 14, // sideways sway in px
      glow: 0.25 + rng() * 0.45,
    });
  }
  wx.puffs = [];
  for (let i = 0; i < STEAM_PUFFS; i++) {
    const fromPie = i % 2 === 0;
    wx.puffs.push({
      x: (fromPie ? PIE_X : POT_X) + (rng() - 0.5) * 90,
      baseY: fromPie ? PIE_Y : POT_Y,
      size: 9 + rng() * 16,
      ph: rng(), // offset inside the rise cycle
      wob: 8 + rng() * 18, // sideways wobble in px
      soft: 0.10 + rng() * 0.12,
    });
  }
}

export function createWeather() {
  const wx = { rain: [], motes: [], puffs: [], distance: 0, stage: 0 };
  seedTables(wx);
  return wx;
}

export function resetWeather(wx) {
  wx.distance = 0;
  wx.stage = 0;
  seedTables(wx);
}

// The loop's once-a-frame call: remember where the run is. Positions are
// derived from wx.distance at draw time, so this stores and nothing more.
export function updateWeather(wx, dt, distance, stage) {
  wx.distance = distance;
  wx.stage = stage;
}

function drawRainDrop(ctx, d, distance) {
  // How far through its fall this drop is: 0 at the top of the sky, 1 at
  // the ground, then it wraps back to the top for the next cycle.
  const cyc = (d.fall * distance) / RAIN_CYCLE + d.splash;
  const frac = cyc - Math.floor(cyc);
  const y = 10 + frac * (GROUND_Y - 18);
  const x = d.x + RAIN_SLANT * y;
  ctx.strokeStyle = `rgba(210,225,245,${d.shade})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - RAIN_SLANT * d.len, y + d.len);
  ctx.stroke();
  // A drop about to land leaves a splash tick on the ground line.
  if (frac > 0.94 && d.splash > 0.5) {
    ctx.strokeStyle = `rgba(210,225,245,${d.shade * 0.9})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawRain(ctx, wx, distance) {
  ctx.save();
  for (const d of wx.rain) drawRainDrop(ctx, d, distance);
  ctx.restore();
}

function drawShaft(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(247,217,160,0.10)';
  ctx.beginPath();
  ctx.moveTo(SHAFT_X0, SHAFT_TOP);
  ctx.lineTo(SHAFT_X1, SHAFT_TOP);
  ctx.lineTo(SHAFT_X1 - 160, SHAFT_BOTTOM);
  ctx.lineTo(SHAFT_X0 - 160, SHAFT_BOTTOM);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMote(ctx, m, distance) {
  // Motes hang in the shaft and sway with the distance run, never leaving it.
  const sway = Math.sin(distance * 0.02 + m.ph) * m.drift;
  const bob = Math.cos(distance * 0.013 + m.ph * 1.7) * 7;
  const tw = 0.6 + 0.4 * Math.sin(distance * 0.05 + m.ph * 2.3);
  ctx.fillStyle = `rgba(255,240,200,${(m.glow * tw).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(m.x + sway, m.y + bob, m.r, 0, Math.PI * 2);
  ctx.fill();
}

function drawMotes(ctx, wx, distance) {
  ctx.save();
  drawShaft(ctx);
  for (const m of wx.motes) drawMote(ctx, m, distance);
  ctx.restore();
}

function drawSteamPuff(ctx, p, distance) {
  // A puff climbs from its pot to STEAM_TOP, growing and fading as it goes,
  // then starts again at the bottom: its place is a pure function of distance.
  const cyc = ((distance * STEAM_RATE) / 100 + p.ph) % 1;
  const y = p.baseY - cyc * (p.baseY - STEAM_TOP);
  const grow = 1 + cyc * 1.6;
  const fade = (1 - cyc) * p.soft;
  const x = p.x + Math.sin(distance * 0.03 + p.ph * 6.28) * p.wob * cyc;
  ctx.fillStyle = `rgba(255,250,240,${fade.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(x, y, p.size * grow, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + p.size * 0.5, y - p.size * 0.4, p.size * grow * 0.7, 0, Math.PI * 2);
  ctx.fill();
}

function drawSteam(ctx, wx, distance) {
  ctx.save();
  for (const p of wx.puffs) drawSteamPuff(ctx, p, distance);
  ctx.restore();
}

export function drawWeather(ctx, wx, stage, distance) {
  if (!wx) return;
  if (stage === 0) drawRain(ctx, wx, distance);
  else if (stage === 1) drawMotes(ctx, wx, distance);
  else drawSteam(ctx, wx, distance);
}
