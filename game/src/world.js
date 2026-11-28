// The track: stages, obstacles, corn, haystacks, falling knives, collisions,
// and every background the turkey runs through. All art is drawn, no assets.
import { W, H, GROUND_Y, BASE_SPEED, SPEED_PER_M, MAX_SPEED, GOAL_M, STAGE_MARKS, GAP_STUMBLE, GAP_HIDE, STAGE_BONUS, DASH_SPEED, PAL, STAGES } from './config.js';
import { turkeyBox } from './turkey.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stageAt(distance) {
  if (distance >= STAGE_MARKS[2]) return 2;
  if (distance >= STAGE_MARKS[1]) return 1;
  return 0;
}

export function createWorld() {
  return {
    distance: 0, speed: BASE_SPEED, stage: 0,
    obstacles: [], corns: [], knives: [], haystacks: [], peppers: [],
    spawnIn: 260, // px until next spawn
    knifeIn: 2.2, // seconds until next knife (kitchen only)
    dashT: 0, // spicy-dash seconds left; the loop sets this on a pepper pickup
    shake: 0, banner: '', bannerT: 0,
    cleanT: 0, // seconds since last stumble
  };
}

const OBSTACLES = {
  fence:    { w: 26, h: 62, kind: 'jump' },
  haybale:  { w: 58, h: 48, kind: 'jump' },
  puddle:   { w: 96, h: 12, kind: 'jump' },
  scarecrow:{ w: 34, h: 78, kind: 'jump' },
  crate:    { w: 56, h: 56, kind: 'jump' },
  pitchfork:{ w: 30, h: 42, kind: 'jump' },
  beam:     { w: 78, h: 30, kind: 'slide', top: GROUND_Y - 96 },
  oven:     { w: 74, h: 96, kind: 'jump' },
  pot:      { w: 62, h: 44, kind: 'jump' },
};
const STAGE_OBSTACLES = [
  ['fence', 'haybale', 'puddle', 'scarecrow'],
  ['crate', 'pitchfork', 'beam', 'haybale', 'fence'],
  ['oven', 'pot', 'crate', 'beam'],
];

function boxOf(o) {
  if (o.type === 'beam') return { x: o.x, y: GROUND_Y - 96, w: o.w, h: 30 };
  const d = OBSTACLES[o.type];
  return { x: o.x, y: GROUND_Y - d.h, w: d.w, h: d.h };
}

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnPattern(w, rng) {
  const types = STAGE_OBSTACLES[w.stage];
  const roll = rng();
  const x0 = W + 60;
  if (roll < 0.16 && w.stage < 2) {
    // Haystack hide spot + a corn trail behind it.
    w.haystacks.push({ x: x0, w: 92, h: 72, used: false, hit: false });
    for (let i = 0; i < 3; i++) w.corns.push({ x: x0 + 130 + i * 36, y: GROUND_Y - 46, gold: false, taken: false });
  } else if (roll < 0.52) {
    // One obstacle, sometimes two close together (jump both in one leap at speed).
    const t1 = types[Math.floor(rng() * types.length)];
    w.obstacles.push({ type: t1, x: x0, hit: false });
    if (rng() < 0.3) {
      const t2 = types[Math.floor(rng() * types.length)];
      w.obstacles.push({ type: t2, x: x0 + 150 + rng() * 60, hit: false });
    }
  } else if (roll < 0.78) {
    // Corn arc over a jump: the reward line shows the jump.
    const t1 = types[Math.floor(rng() * types.length)];
    w.obstacles.push({ type: t1, x: x0 + 120, hit: false });
    for (let i = 0; i < 5; i++) {
      w.corns.push({ x: x0 + 40 + i * 40, y: GROUND_Y - 46 - Math.sin((i / 4) * Math.PI) * 90, gold: i === 2 && rng() < 0.4, taken: false });
    }
    // A chili pepper sometimes rides the arc: grab it for a spicy dash.
    if (rng() < 0.3) w.peppers.push({ x: x0 + 200, y: GROUND_Y - 130, taken: false });
  } else {
    // Flat corn row on the ground.
    for (let i = 0; i < 5; i++) w.corns.push({ x: x0 + i * 38, y: GROUND_Y - 46, gold: rng() < 0.12, taken: false });
    if (rng() < 0.22) w.peppers.push({ x: x0 + 260, y: GROUND_Y - 50, taken: false });
  }
}

export function updateWorld(w, turkey, dt, rng) {
  const target = Math.min(MAX_SPEED, BASE_SPEED + w.distance * SPEED_PER_M);
  if (w.dashT > 0) w.dashT -= dt;
  w.speed = w.dashT > 0 ? target * DASH_SPEED : target;
  const dx = w.speed * dt;
  w.distance += dx / 50; // 50 px = 1 m
  if (w.shake > 0) w.shake -= dt;
  if (w.bannerT > 0) w.bannerT -= dt;
  w.cleanT += dt;

  const stage = stageAt(w.distance);
  if (stage !== w.stage) {
    w.stage = stage;
    w.banner = STAGES[stage].name + ' — ' + STAGES[stage].sub;
    w.bannerT = 2.2;
    w.distance += 0; // stage bonus is scored by the loop via banner event
  }

  // Spawning
  w.spawnIn -= dx;
  if (w.spawnIn <= 0) {
    spawnPattern(w, rng);
    w.spawnIn = 340 + rng() * 260 + (MAX_SPEED - w.speed) * 0.25;
  }

  // Kitchen knives: telegraphed, then they fall.
  if (w.stage === 2) {
    w.knifeIn -= dt;
    if (w.knifeIn <= 0) {
      const tx = turkey.x + (rng() * 260 - 60);
      w.knives.push({ x: Math.max(200, Math.min(1150, tx)), y: -30, vy: 0, state: 'warn', warnT: 0.55, stuckT: 0 });
      w.knifeIn = 2.0 + rng() * 1.4;
    }
  }
  for (const k of w.knives) {
    if (k.state === 'warn') {
      k.warnT -= dt;
      if (k.warnT <= 0) { k.state = 'fall'; k.vy = 60; }
    } else if (k.state === 'fall') {
      k.vy += 2600 * dt;
      k.y += k.vy * dt;
      if (k.y >= GROUND_Y - 8) { k.y = GROUND_Y - 8; k.state = 'stuck'; k.stuckT = 0.9; }
    } else {
      k.stuckT -= dt;
    }
  }
  w.knives = w.knives.filter((k) => k.state !== 'stuck' || k.stuckT > 0);

  // Move everything left; cull what passed.
  for (const o of w.obstacles) o.x -= dx;
  for (const c of w.corns) c.x -= dx;
  for (const h of w.haystacks) h.x -= dx;
  for (const p of w.peppers) p.x -= dx;
  w.obstacles = w.obstacles.filter((o) => o.x + 120 > 0);
  w.corns = w.corns.filter((c) => c.x > -40 && !c.taken);
  w.haystacks = w.haystacks.filter((h) => h.x + 120 > 0);
  w.peppers = w.peppers.filter((p) => p.x > -40 && !p.taken);

  // Collisions. Returns events for the loop to score.
  const events = [];
  const tb = turkeyBox(turkey);
  for (const o of w.obstacles) {
    if (o.hit) continue;
    if (overlap(tb, boxOf(o))) {
      o.hit = true;
      events.push({ type: 'stumble', what: o.type });
    }
  }
  for (const h of w.haystacks) {
    if (h.hit) continue;
    const hb = { x: h.x, y: GROUND_Y - h.h, w: h.w, h: h.h };
    if (overlap(tb, hb)) {
      h.hit = true;
      if (turkey.sliding) events.push({ type: 'hide' });
      else events.push({ type: 'stumble', what: 'haystack' });
    }
  }
  for (const c of w.corns) {
    if (c.taken) continue;
    const cb = { x: c.x - 14, y: c.y - 14, w: 28, h: 28 };
    if (overlap(tb, cb)) { c.taken = true; events.push({ type: c.gold ? 'gold' : 'corn' }); }
  }
  for (const p of w.peppers) {
    if (p.taken) continue;
    const pb = { x: p.x - 16, y: p.y - 16, w: 32, h: 32 };
    if (overlap(tb, pb)) { p.taken = true; events.push({ type: 'pepper' }); }
  }
  for (const k of w.knives) {
    if (k.state !== 'fall' && k.state !== 'stuck') continue;
    const kb = { x: k.x - 8, y: k.y, w: 16, h: 74 };
    if (overlap(tb, kb)) { k.state = 'stuck'; k.stuckT = 0.01; events.push({ type: 'stumble', what: 'knife' }); }
  }
  return events;
}

// ---------- drawing ----------

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,246,224,0.85)';
  ctx.beginPath();
  ctx.ellipse(x, y, 42 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 30 * s, y + 4 * s, 30 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 32 * s, y + 5 * s, 26 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBackground(ctx, w, t) {
  const stage = w.stage;
  const scroll = w.distance * 50;
  if (stage === 0) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, PAL.skyTop); g.addColorStop(0.55, PAL.skyMid); g.addColorStop(1, PAL.skyLow);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Sun + clouds
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(1080, 110, 46, 0, Math.PI * 2); ctx.fill();
    drawCloud(ctx, 300 - (scroll * 0.1 % 1400), 110, 1);
    drawCloud(ctx, 800 - (scroll * 0.16 % 1400), 180, 0.8);
    drawCloud(ctx, 1200 - (scroll * 0.07 % 1400), 80, 1.2);
    // Hills
    ctx.fillStyle = PAL.hillFar;
    ctx.beginPath(); ctx.moveTo(0, 560);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 520 + Math.sin((x + scroll * 0.3) * 0.006) * 26);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    // Distant red barn + autumn trees on the far hill.
    const barnX = 980 - (scroll * 0.3 % 1400);
    ctx.fillStyle = PAL.barnRed;
    ctx.fillRect(barnX, 448, 150, 84);
    ctx.beginPath(); ctx.moveTo(barnX - 10, 448); ctx.lineTo(barnX + 75, 400); ctx.lineTo(barnX + 160, 448); ctx.fill();
    ctx.fillStyle = PAL.barnDark;
    ctx.fillRect(barnX + 60, 478, 34, 54);
    ctx.fillStyle = '#f7d9a0';
    ctx.fillRect(barnX + 22, 462, 20, 20);
    for (const [tx, ts] of [[420, 1], [520, 0.8], [160, 0.9]]) {
      const treeX = tx - (scroll * 0.3 % 1400);
      ctx.fillStyle = '#6b4220';
      ctx.fillRect(treeX - 4, 480, 8, 60);
      ctx.fillStyle = '#c96a3f';
      ctx.beginPath(); ctx.arc(treeX, 462, 34 * ts, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d97b4f';
      ctx.beginPath(); ctx.arc(treeX - 18, 476, 20 * ts, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = PAL.hillNear;
    ctx.beginPath(); ctx.moveTo(0, 590);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 566 + Math.sin((x + scroll * 0.5) * 0.008) * 18);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    // Fence posts scrolling by
    ctx.fillStyle = PAL.wood;
    const off = scroll % 120;
    for (let x = -off; x < W; x += 120) {
      ctx.fillRect(x, 520, 10, 84);
      ctx.fillRect(x + 10, 540, 110, 8);
      ctx.fillRect(x + 10, 566, 110, 8);
    }
  } else if (stage === 1) {
    // Barn interior: plank walls, a lantern, hay at the edges.
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PAL.wood;
    for (let x = 0; x < W; x += 96) {
      ctx.fillRect(x, 0, 90, H);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x + 90, 0, 6, H);
      ctx.fillStyle = PAL.wood;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 0, W, 60);
    // Hanging lanterns
    for (const lx of [320, 900]) {
      ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, 74); ctx.stroke();
      const flick = 0.75 + Math.sin(t * 7 + lx) * 0.1;
      ctx.fillStyle = `rgba(255,190,80,${0.25 * flick})`;
      ctx.beginPath(); ctx.arc(lx, 108, 90, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a18';
      ctx.beginPath(); ctx.roundRect(lx - 16, 74, 32, 40, 6); ctx.fill();
      ctx.fillStyle = '#ffcf6e';
      ctx.beginPath(); ctx.roundRect(lx - 10, 82, 20, 24, 4); ctx.fill();
    }
    // Round hayloft window with a moonlight shaft.
    ctx.fillStyle = '#f7d9a0';
    ctx.beginPath(); ctx.arc(620, 120, 52, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d3617'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(620, 120, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(568, 120); ctx.lineTo(672, 120); ctx.moveTo(620, 68); ctx.lineTo(620, 172); ctx.stroke();
    ctx.fillStyle = 'rgba(247,217,160,0.10)';
    ctx.beginPath(); ctx.moveTo(580, 160); ctx.lineTo(660, 160); ctx.lineTo(780, 600); ctx.lineTo(520, 600); ctx.closePath(); ctx.fill();
    // Coiled rope on a peg.
    ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(1140, 200 + i * 10, 22 - i * 4, 0, Math.PI * 2); ctx.stroke();
    }
    // Hay piles at the floor edges
    ctx.fillStyle = PAL.hay;
    ctx.beginPath(); ctx.ellipse(70, GROUND_Y + 40, 120, 70, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1230, GROUND_Y + 40, 110, 64, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // Kitchen: tile wall, window, hanging pans, counter.
    ctx.fillStyle = PAL.tile; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = PAL.tileLine; ctx.lineWidth = 2;
    for (let y = 0; y < 480; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let x = 0; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 480); ctx.stroke(); }
    // Window with night sky
    ctx.fillStyle = '#2c3e6b';
    ctx.fillRect(880, 60, 260, 190);
    ctx.fillStyle = '#f7d9a0';
    ctx.beginPath(); ctx.arc(1060, 110, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 8;
    ctx.strokeRect(880, 60, 260, 190);
    ctx.beginPath(); ctx.moveTo(1010, 60); ctx.lineTo(1010, 250); ctx.moveTo(880, 155); ctx.lineTo(1140, 155); ctx.stroke();
    // Hanging pans
    for (const [px, pr] of [[180, 34], [280, 26], [380, 30]]) {
      ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, 90 - pr); ctx.stroke();
      ctx.fillStyle = '#4a4a4a';
      ctx.beginPath(); ctx.arc(px, 90, pr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6a6a6a';
      ctx.beginPath(); ctx.arc(px, 90, pr - 8, 0, Math.PI * 2); ctx.fill();
    }
    // Shelf with jars + hanging garlic strings (fills the bare wall).
    ctx.fillStyle = '#7a5a3a';
    ctx.fillRect(500, 120, 300, 12);
    ctx.fillRect(500, 220, 300, 12);
    for (const [jx, jc] of [[530, '#c96a3f'], [590, '#7fb069'], [650, '#e8a33d'], [720, '#b5533c'], [770, '#7fb3d5']]) {
      ctx.fillStyle = jc;
      ctx.beginPath(); ctx.roundRect(jx, 88, 34, 32, 5); ctx.fill();
      ctx.fillStyle = '#5d4026';
      ctx.fillRect(jx + 8, 80, 18, 8);
    }
    for (const [gx, gy] of [[480, 250], [520, 250]]) {
      ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gx, 232); ctx.lineTo(gx, gy); ctx.stroke();
      ctx.fillStyle = '#fff6e0';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(gx, gy + i * 14, 7, 0, Math.PI * 2); ctx.fill(); }
    }
    // Wall oven with a glowing door (the one Tom must never enter).
    ctx.fillStyle = '#3f3a35';
    ctx.beginPath(); ctx.roundRect(60, 360, 200, 110, 8); ctx.fill();
    ctx.fillStyle = `rgba(232,89,12,${0.85 + Math.sin(t * 3) * 0.1})`;
    ctx.beginPath(); ctx.roundRect(76, 380, 120, 56, 4); ctx.fill();
    ctx.fillStyle = '#2b2724';
    ctx.fillRect(76, 380, 120, 10);
    ctx.fillStyle = '#c9c9c9';
    ctx.fillRect(210, 392, 36, 6);
    ctx.fillRect(210, 410, 36, 6);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOT!', 136, 462);
    // Table with a pie, steam curling off it.
    ctx.fillStyle = '#7a5a3a';
    ctx.fillRect(1180, 420, 100, 16);
    ctx.fillRect(1196, 436, 10, 40);
    ctx.fillRect(1254, 436, 10, 40);
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath(); ctx.ellipse(1230, 416, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,224,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(1230, 400); ctx.quadraticCurveTo(1238, 384, 1230, 372); ctx.stroke();
    // Counter + oven glow at the back
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(0, 470, W, 130);
    ctx.fillStyle = '#5d4026'; ctx.fillRect(0, 470, W, 14);
  }
  // Ground strip (all stages)
  ctx.fillStyle = stage === 2 ? '#c9b18a' : PAL.ground;
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = stage === 2 ? '#a98f66' : PAL.groundTop;
  ctx.fillRect(0, GROUND_Y, W, 10);
  if (stage === 2) {
    // Checkerboard floor
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let x = 0; x < W; x += 80) {
      for (let y = GROUND_Y + 10; y < H; y += 40) {
        if (((x / 80) + (y / 40)) % 2 === 0) ctx.fillRect(x, y, 80, 40);
      }
    }
  } else {
    // Grass tufts
    ctx.strokeStyle = '#6b8f3e'; ctx.lineWidth = 2;
    const off = scroll % 90;
    for (let x = -off; x < W; x += 90) {
      ctx.beginPath(); ctx.moveTo(x, GROUND_Y + 26); ctx.lineTo(x + 5, GROUND_Y + 12); ctx.moveTo(x + 8, GROUND_Y + 26); ctx.lineTo(x + 12, GROUND_Y + 14); ctx.stroke();
    }
  }
}

function drawObstacle(ctx, o) {
  const d = OBSTACLES[o.type];
  const x = o.x;
  ctx.save();
  switch (o.type) {
    case 'fence': {
      ctx.fillStyle = PAL.wood;
      ctx.fillRect(x, GROUND_Y - 62, 6, 62);
      ctx.fillRect(x + 20, GROUND_Y - 62, 6, 62);
      ctx.fillRect(x - 6, GROUND_Y - 54, 38, 7);
      ctx.fillRect(x - 6, GROUND_Y - 30, 38, 7);
      break;
    }
    case 'haybale': {
      ctx.fillStyle = PAL.hay;
      ctx.beginPath(); ctx.arc(x + 29, GROUND_Y - 24, 26, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PAL.hayDark; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x + 29, GROUND_Y - 24, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 29, GROUND_Y - 24, 9, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'puddle': {
      ctx.fillStyle = '#7fb3d5';
      ctx.beginPath(); ctx.ellipse(x + 48, GROUND_Y - 4, 48, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(x + 30, GROUND_Y - 6, 20, 3, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'scarecrow': {
      ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x + 17, GROUND_Y); ctx.lineTo(x + 17, GROUND_Y - 78); ctx.moveTo(x + 2, GROUND_Y - 58); ctx.lineTo(x + 32, GROUND_Y - 58); ctx.stroke();
      ctx.fillStyle = '#5d7a3a';
      ctx.beginPath(); ctx.roundRect(x + 2, GROUND_Y - 62, 30, 22, 4); ctx.fill();
      ctx.fillStyle = '#e8c88a';
      ctx.beginPath(); ctx.arc(x + 17, GROUND_Y - 70, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.moveTo(x + 5, GROUND_Y - 78); ctx.lineTo(x + 29, GROUND_Y - 78); ctx.lineTo(x + 17, GROUND_Y - 92); ctx.fill();
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#b98d4f';
      ctx.fillRect(x, GROUND_Y - 56, 56, 56);
      ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 3;
      ctx.strokeRect(x, GROUND_Y - 56, 56, 56);
      ctx.beginPath(); ctx.moveTo(x, GROUND_Y - 56); ctx.lineTo(x + 56, GROUND_Y); ctx.moveTo(x + 56, GROUND_Y - 56); ctx.lineTo(x, GROUND_Y); ctx.stroke();
      break;
    }
    case 'pitchfork': {
      ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + 15, GROUND_Y); ctx.lineTo(x + 15, GROUND_Y - 42); ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(x + 15 + i * 9, GROUND_Y - 42); ctx.lineTo(x + 15 + i * 9, GROUND_Y - 30); ctx.stroke();
      }
      ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x + 15, GROUND_Y - 10); ctx.lineTo(x + 15, GROUND_Y); ctx.stroke();
      break;
    }
    case 'beam': {
      ctx.fillStyle = PAL.woodDark;
      ctx.fillRect(x - 8, GROUND_Y - 96, d.w + 16, 30);
      ctx.fillStyle = 'rgba(255,220,120,0.9)';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DUCK!', x + d.w / 2, GROUND_Y - 104);
      break;
    }
    case 'oven': {
      ctx.fillStyle = PAL.oven;
      ctx.beginPath(); ctx.roundRect(x, GROUND_Y - 96, 74, 96, 8); ctx.fill();
      ctx.fillStyle = '#2b2724';
      ctx.beginPath(); ctx.roundRect(x + 10, GROUND_Y - 80, 54, 44, 4); ctx.fill();
      ctx.fillStyle = PAL.ovenHot;
      ctx.beginPath(); ctx.roundRect(x + 14, GROUND_Y - 76, 46, 36, 3); ctx.fill();
      ctx.fillStyle = '#ffd166';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(x + 22 + i * 15, GROUND_Y - 58, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#c9c9c9';
      ctx.fillRect(x + 14, GROUND_Y - 26, 46, 5);
      break;
    }
    case 'pot': {
      ctx.fillStyle = '#5a5a5a';
      ctx.beginPath(); ctx.roundRect(x, GROUND_Y - 40, 62, 40, 8); ctx.fill();
      ctx.fillStyle = '#7fb3d5';
      ctx.beginPath(); ctx.ellipse(x + 31, GROUND_Y - 40, 28, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 6, GROUND_Y - 32); ctx.lineTo(x, GROUND_Y - 28); ctx.moveTo(x + 62, GROUND_Y - 32); ctx.lineTo(x + 68, GROUND_Y - 28); ctx.stroke();
      break;
    }
    default: break;
  }
  ctx.restore();
}

function drawCorn(ctx, c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  if (c.gold) {
    ctx.fillStyle = '#ffd700';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
  } else {
    ctx.fillStyle = '#f7c948';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9a520';
    ctx.beginPath(); ctx.ellipse(0, -3, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawHaystack(ctx, h) {
  ctx.save();
  ctx.fillStyle = PAL.hay;
  ctx.beginPath();
  ctx.moveTo(h.x, GROUND_Y);
  ctx.quadraticCurveTo(h.x + h.w / 2, GROUND_Y - h.h - 26, h.x + h.w, GROUND_Y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PAL.hayDark; ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(h.x + (h.w * i) / 4, GROUND_Y - 6);
    ctx.quadraticCurveTo(h.x + (h.w * i) / 4 + 4, GROUND_Y - h.h * 0.6, h.x + (h.w * i) / 4, GROUND_Y - h.h - 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawKnife(ctx, k) {
  ctx.save();
  if (k.state === 'warn') {
    // Telegraph: a red shadow + a flashing marker where it will land.
    ctx.fillStyle = 'rgba(192,57,43,0.35)';
    ctx.beginPath(); ctx.ellipse(k.x, GROUND_Y + 4, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c0392b';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', k.x, GROUND_Y - 18);
  } else {
    ctx.translate(k.x, k.y);
    ctx.rotate(0.12);
    ctx.fillStyle = '#d8d8d8';
    ctx.beginPath();
    ctx.moveTo(-7, -34); ctx.lineTo(7, -34); ctx.lineTo(0, 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b1d12';
    ctx.fillRect(-9, -44, 18, 12);
  }
  ctx.restore();
}

function drawPepper(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y + Math.sin(t * 5 + p.x) * 3);
  // Glow ring so it reads as a power-up at a glance.
  ctx.strokeStyle = 'rgba(255,209,102,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
  // Chili: red curved body, green stem.
  ctx.fillStyle = '#d63031';
  ctx.beginPath();
  ctx.moveTo(-4, -12);
  ctx.quadraticCurveTo(14, -8, 12, 6);
  ctx.quadraticCurveTo(10, 16, 0, 14);
  ctx.quadraticCurveTo(-10, 10, -8, -2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2d7a3a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(4, -18, 10, -18); ctx.stroke();
  ctx.restore();
}

export function drawWorld(ctx, w, t) {
  drawBackground(ctx, w, t);
  for (const h of w.haystacks) drawHaystack(ctx, h);
  for (const o of w.obstacles) drawObstacle(ctx, o);
  for (const c of w.corns) drawCorn(ctx, c);
  for (const p of w.peppers) drawPepper(ctx, p, t);
  for (const k of w.knives) drawKnife(ctx, k);
}

export { GAP_STUMBLE, GAP_HIDE, STAGE_BONUS };
