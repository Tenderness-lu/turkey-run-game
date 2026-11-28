// Screenshot posing: ?shot=title|play|kitchen|caught sets up one fixed, readable
// scene so the four screenshots are deterministic renders of the real game.
import { GROUND_Y, GAP_START } from './config.js';
import { createTurkey } from './turkey.js';
import { createWorld, stageAt } from './world.js';
import { seedAmbient, popup, sparkleBurst } from './effects.js';

export function shotMode() {
  const m = new URLSearchParams(location.search).get('shot');
  return ['title', 'play', 'kitchen', 'caught'].includes(m) ? m : null;
}

// Pose the game object for a shot. Returns nothing; mutates g.
export function poseShot(g, mode) {
  const turkey = createTurkey();
  const world = createWorld();
  g.turkey = turkey;
  g.world = world;
  g.score = 0;
  g.gap = GAP_START;
  g.combo = 0;
  g.dashT = 0;
  g.state = 'playing';
  g.bannerT = 0;
  seedAmbient(g.fx, 0);

  if (mode === 'title') {
    g.state = 'title';
    return;
  }
  if (mode === 'caught') {
    g.state = 'caught';
    g.score = 1840;
    g.distance = 512;
    g.world.distance = 512;
    g.gap = 0;
    return;
  }
  if (mode === 'kitchen') {
    // Mid-kitchen, turkey leaping an oven while a knife falls — and a chili
    // pepper lit the spicy dash, so the HUD shows the dash bar and a combo.
    world.distance = 720;
    world.stage = 2;
    g.distance = 720;
    g.stage = 2;
    g.score = 1480;
    g.combo = 2;
    g.dashT = 1.6;
    g.gap = 34;
    turkey.x = 300;
    turkey.y = GROUND_Y - 120;
    turkey.vy = 120;
    turkey.onGround = false;
    world.obstacles.push({ type: 'oven', x: 430, hit: false });
    world.obstacles.push({ type: 'pot', x: 640, hit: false });
    world.obstacles.push({ type: 'crate', x: 900, hit: false });
    world.corns.push({ x: 520, y: GROUND_Y - 150, gold: true, taken: false });
    world.corns.push({ x: 560, y: GROUND_Y - 150, gold: false, taken: false });
    world.corns.push({ x: 600, y: GROUND_Y - 150, gold: false, taken: false });
    world.peppers.push({ x: 720, y: GROUND_Y - 150, taken: false });
    world.knives.push({ x: 250, y: 240, vy: 500, state: 'fall', warnT: 0, stuckT: 0 });
    world.knives.push({ x: 760, y: -30, vy: 0, state: 'warn', warnT: 0.55, stuckT: 0 });
    world.knives.push({ x: 980, y: GROUND_Y - 8, vy: 0, state: 'stuck', warnT: 0, stuckT: 0.9 });
    popup(g.fx, 330, GROUND_Y - 230, '+50  x2', '#ffd700');
    return;
  }
  // play: farmyard, turkey mid-jump over a fence, corn arc ahead, a chili
  // pepper in reach, combo x3 on the HUD — and the farmer close behind.
  world.distance = 118;
  g.distance = 118;
  g.score = 420;
  g.combo = 3;
  g.gap = 24;
  turkey.x = 260;
  turkey.y = GROUND_Y - 110;
  turkey.vy = 200;
  turkey.onGround = false;
  world.obstacles.push({ type: 'fence', x: 380, hit: false });
  world.obstacles.push({ type: 'haybale', x: 640, hit: false });
  world.haystacks.push({ x: 830, w: 92, h: 72, used: false, hit: false });
  for (let i = 0; i < 5; i++) {
    world.corns.push({ x: 430 + i * 40, y: GROUND_Y - 46 - Math.sin((i / 4) * Math.PI) * 90, gold: i === 2, taken: false });
  }
  world.peppers.push({ x: 690, y: GROUND_Y - 120, taken: false });
  sparkleBurst(g.fx, 510, GROUND_Y - 150, true);
  popup(g.fx, 300, GROUND_Y - 220, '+30  x3', '#fff6e0');
  world.stage = stageAt(world.distance);
}
