// Turkey Trot — game loop and state machine.
// States: title -> playing <-> paused -> caught | escaped. R restarts any time.
import { W, H, GROUND_Y, GOAL_M, GAP_START, GAP_STUMBLE, GAP_HIDE, GAP_REGEN, GAP_MAX, CORN_SCORE, GOLD_SCORE, STAGE_BONUS, STAGE_MARKS, COMBO_MAX, DASH_TIME, DASH_GAP, PEPPER_SCORE } from './config.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { createTurkey, updateTurkey, drawTurkey } from './turkey.js';
import { createFarmer, updateFarmer, drawFarmer, farmerX } from './farmer.js';
import { createWorld, updateWorld, drawWorld, stageAt, mulberry32 } from './world.js';
import { drawHUD, drawTitle, drawPause, drawEnd } from './render.js';
import { shotMode, poseShot } from './shots.js';
import { createEffects, dustPuff, featherBurst, sparkleBurst, dashFlames, popup, updateEffects, drawEffects, seedAmbient } from './effects.js';
import { createBonus, updateBonus, collectAcorn, breakAcornChain, bonusMultiplier, drawBonus } from './bonus.js';
import { createWeather, updateWeather } from './weather.js';
import { ACORN_SCORE } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input(canvas);
const sfx = new Sfx();
const rng = mulberry32((Math.random() * 0xffffffff) >>> 0);

const g = {
  state: 'title',
  score: 0,
  distance: 0,
  gap: GAP_START,
  stage: 0,
  best: 0,
  muted: false,
  bannerT: 0,
  banner: '',
  combo: 0, // corn in a row without a stumble; multiplies points up to x5
  dashT: 0, // spicy-dash seconds left
  bonus: createBonus(), // Lucky Acorn state: acorns on the track, rush timer
  dustT: 0,
  turkey: createTurkey(),
  farmer: createFarmer(),
  world: createWorld(),
  fx: createEffects(),
  weather: createWeather(),
  titleBtn: null,
  endBtn: null,
  endT: 0,
};
try { g.best = Number(localStorage.getItem('turkey-trot-best') || 0) || 0; } catch { g.best = 0; }
seedAmbient(g.fx, 0);

function reset() {
  g.state = 'playing';
  g.score = 0;
  g.distance = 0;
  g.gap = GAP_START;
  g.stage = 0;
  g.bannerT = 0;
  g.banner = '';
  g.combo = 0;
  g.dashT = 0;
  g.bonus = createBonus();
  g.dustT = 0;
  g.turkey = createTurkey();
  g.farmer = createFarmer();
  g.world = createWorld();
  g.fx = createEffects();
  g.weather = createWeather();
  seedAmbient(g.fx, 0);
  sfx.startMusic();
}

function stumble(what) {
  const w = g.world;
  g.gap = Math.max(0, g.gap + GAP_STUMBLE);
  g.turkey.stumbleT = 0.6;
  g.turkey.squash = 1;
  w.cleanT = 0;
  w.shake = 0.35;
  g.combo = 0; // a stumble breaks the combo
  breakAcornChain(g.bonus); // and it breaks the acorn chain too
  featherBurst(g.fx, g.turkey.x, g.turkey.y);
  popup(g.fx, g.turkey.x, g.turkey.y - 110, 'STUMBLE!', '#ff9d8a');
  sfx.stumble();
  if (g.gap <= 0) endRun(false);
}

function endRun(won) {
  g.state = won ? 'escaped' : 'caught';
  g.endT = 0;
  if (won) sfx.escaped(); else sfx.caught();
  sfx.stopMusic();
  if (g.score > g.best) {
    g.best = g.score;
    try { localStorage.setItem('turkey-trot-best', String(g.best)); } catch { /* private mode */ }
  }
}

function step(dt) {
  const w = g.world;
  if (g.state !== 'playing') return;
  // Stage-up bonus
  const prevStage = g.stage;
  updateTurkey(g.turkey, input, dt);
  updateFarmer(g.farmer, dt, w.speed);
  w.dashT = g.dashT;
  const events = updateWorld(w, g.turkey, dt, rng);
  g.dashT = w.dashT;
  g.distance = w.distance;
  g.stage = w.stage;
  if (w.stage !== prevStage) {
    g.score += STAGE_BONUS;
    g.banner = w.banner;
    g.bannerT = w.bannerT;
  }
  if (w.bannerT > 0) { g.banner = w.banner; g.bannerT = w.bannerT; }
  // Lucky Acorn: move the acorns, spawn new ones on distance, and score
  // any the turkey just grabbed. A grab starts (or extends) the rush.
  for (const bev of updateBonus(g.bonus, w, g.turkey, dt, g.fx)) {
    if (bev.type === 'acorn') {
      collectAcorn(g.bonus, g.fx, g.turkey);
      g.score += ACORN_SCORE;
      popup(g.fx, g.turkey.x + 30, g.turkey.y - 130, 'ACORN RUSH! x2', '#ffd700');
      sfx.acorn();
    } else if (bev.type === 'rushEnd') {
      popup(g.fx, g.turkey.x + 30, g.turkey.y - 130, 'RUSH OVER', '#f7d9a0');
    }
  }
  // Passive recovery: run clean and the farmer falls behind.
  if (w.cleanT > 4 && g.gap < GAP_MAX) g.gap = Math.min(GAP_MAX, g.gap + GAP_REGEN * dt);

  // Running dust + dash flames.
  g.dustT -= dt;
  if (g.turkey.onGround && g.dustT <= 0) {
    dustPuff(g.fx, g.turkey.x - 20, GROUND_Y, 3);
    g.dustT = 0.22;
  }
  if (g.dashT > 0) dashFlames(g.fx, g.turkey.x, g.turkey.y);

  for (const ev of events) {
    if (ev.type === 'corn' || ev.type === 'gold') {
      g.combo = Math.min(g.combo + (ev.type === 'gold' ? 2 : 1), 99);
      const mult = Math.min(g.combo, COMBO_MAX);
      const pts = (ev.type === 'gold' ? GOLD_SCORE : CORN_SCORE) * mult;
      g.score += pts;
      g.score += pts * (bonusMultiplier(g.bonus) - 1); // ACORN RUSH doubles corn points
      sparkleBurst(g.fx, g.turkey.x + 20, g.turkey.y - 40, ev.type === 'gold');
      popup(g.fx, g.turkey.x + 30, g.turkey.y - 100, `+${pts}${mult > 1 ? '  x' + mult : ''}`, ev.type === 'gold' ? '#ffd700' : '#fff6e0');
      if (ev.type === 'gold') sfx.gold(); else sfx.coin();
    } else if (ev.type === 'pepper') {
      g.dashT = DASH_TIME;
      g.gap = Math.min(GAP_MAX, g.gap + DASH_GAP);
      g.score += PEPPER_SCORE;
      popup(g.fx, g.turkey.x + 30, g.turkey.y - 100, 'SPICY DASH!', '#ff9d5c');
      sparkleBurst(g.fx, g.turkey.x + 20, g.turkey.y - 40, true);
      sfx.dash();
    } else if (ev.type === 'hide') {
      g.gap = Math.min(GAP_MAX, g.gap + GAP_HIDE);
      g.turkey.hidden = true;
      g.turkey.hideT = 1.2;
      sfx.hide();
    } else if (ev.type === 'stumble') {
      stumble(ev.what);
      if (g.state !== 'playing') break;
    }
  }
  g.score += Math.floor(w.speed * dt / 50); // a point per metre, roughly
  updateWeather(g.weather, dt, g.distance, g.stage);
  if (g.distance >= GOAL_M) endRun(true);
}

function draw(t) {
  ctx.save();
  if (g.world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 10 * g.world.shake, (Math.random() - 0.5) * 8 * g.world.shake);
  }
  drawWorld(ctx, g.world, t);
  drawBonus(ctx, g.bonus, t); // golden acorns on the track, rush ribbon
  const fx = farmerX(g.gap, g.turkey.x);
  drawFarmer(ctx, g.farmer, fx, g.gap);
  drawTurkey(ctx, g.turkey);
  drawEffects(ctx, g.fx, t, g.world.stage);
  ctx.restore();

  if (g.state === 'playing' || g.state === 'paused') {
    drawHUD(ctx, g);
    if (g.state === 'paused') drawPause(ctx);
  } else if (g.state === 'title') {
    g.titleBtn = drawTitle(ctx, g.best);
  } else {
    g.endBtn = drawEnd(ctx, g);
  }
}

function inBtn(b, mx, my) {
  return b && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Global keys
  if (input.hit('KeyM')) { g.muted = !g.muted; sfx.muted = g.muted; }
  if (input.hit('KeyR') && g.state !== 'title') reset();
  if (input.hit('KeyP', 'Escape') && (g.state === 'playing' || g.state === 'paused')) {
    g.state = g.state === 'playing' ? 'paused' : 'playing';
    sfx.click();
  }

  if (g.state === 'title') {
    if (input.hit('Space', 'Enter', 'PointerJump') || (input.click() && inBtn(g.titleBtn, input.mouse.x, input.mouse.y))) {
      sfx.ensure();
      sfx.click();
      reset();
    }
  } else if (g.state === 'caught' || g.state === 'escaped') {
    g.endT += dt;
    if (g.endT > 0.4 && (input.hit('Space', 'Enter', 'KeyR', 'PointerJump') || (input.click() && inBtn(g.endBtn, input.mouse.x, input.mouse.y)))) {
      sfx.click();
      reset();
    }
  } else {
    step(dt);
  }
  updateEffects(g.fx, dt, now / 1000, g.state === 'playing' || g.state === 'title');

  draw(now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Screenshot posing (?shot=title|play|kitchen|caught) freezes one readable frame.
const mode = shotMode();
if (mode) {
  poseShot(g, mode); // poseShot sets the state: title, playing, or caught
  draw(0);
  // Keep the posed frame still; no loop, no music.
  window.TURKEY_GAME = { state: g.state, score: g.score, distance: g.distance, gap: g.gap, shot: mode };
} else {
  window.TURKEY_GAME = g;
  requestAnimationFrame(frame);
}
