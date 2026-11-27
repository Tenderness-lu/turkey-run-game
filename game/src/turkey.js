// Tom the turkey: physics, stumble/hide state, and all of his vector drawing.
import { GROUND_Y, GRAVITY, JUMP_V, JUMP_CUT, MOVE_SPEED, TURKEY_MIN_X, TURKEY_MAX_X, TURKEY_HOME_X, PAL } from './config.js';

export function createTurkey() {
  return {
    x: TURKEY_HOME_X, y: GROUND_Y, vy: 0,
    onGround: true, sliding: false, slideT: 0,
    hidden: false, hideT: 0,
    stumbleT: 0, runPhase: 0, squash: 0,
  };
}

// Box used for collisions; sliding halves the height, hiding shrinks it to a haystack lump.
export function turkeyBox(t) {
  const w = t.sliding ? 62 : 52;
  const h = t.sliding ? 30 : (t.hidden ? 26 : 58);
  return { x: t.x - w / 2, y: t.y - h, w, h };
}

export function updateTurkey(t, input, dt) {
  if (t.stumbleT > 0) t.stumbleT -= dt;
  if (t.hideT > 0) { t.hideT -= dt; if (t.hideT <= 0) t.hidden = false; }

  // Horizontal shuffle: A/D or arrows, clamped to the front of the screen.
  const dir = (input.down('KeyD', 'ArrowRight') ? 1 : 0) - (input.down('KeyA', 'ArrowLeft') ? 1 : 0);
  t.x = Math.min(TURKEY_MAX_X, Math.max(TURKEY_MIN_X, t.x + dir * MOVE_SPEED * dt));

  // Jump: Space / W / Up / click. Variable height via early release.
  if ((input.hit('Space', 'KeyW', 'ArrowUp', 'PointerJump')) && t.onGround && t.stumbleT <= 0) {
    t.vy = -JUMP_V;
    t.onGround = false;
    t.sliding = false;
  }
  if (!input.down('Space', 'KeyW', 'ArrowUp') && t.vy < -JUMP_V * JUMP_CUT && !t.onGround) {
    t.vy = -JUMP_V * JUMP_CUT;
  }

  // Slide: S / Down, only on the ground.
  if (input.down('KeyS', 'ArrowDown') && t.onGround) {
    if (!t.sliding) { t.sliding = true; t.slideT = 0.55; }
  }
  if (t.sliding) {
    t.slideT -= dt;
    if (t.slideT <= 0 || !input.down('KeyS', 'ArrowDown')) t.sliding = false;
  }

  t.vy += GRAVITY * dt;
  t.y += t.vy * dt;
  if (t.y >= GROUND_Y) { t.y = GROUND_Y; t.vy = 0; t.onGround = true; }
  t.runPhase += dt * (t.onGround ? 14 : 6);
  t.squash = Math.max(0, t.squash - dt * 6);
}

export function drawTurkey(ctx, t) {
  ctx.save();
  ctx.translate(t.x, t.y);
  if (t.stumbleT > 0) ctx.rotate(0.25 * Math.sin(t.stumbleT * 30));
  const squashY = 1 - t.squash * 0.25;
  const squashX = 1 + t.squash * 0.25;
  ctx.scale(squashX, squashY);

  if (t.hidden) {
    // Tucked inside a haystack: only the tail feathers poke out.
    ctx.fillStyle = PAL.hayDark;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 12, -22, 7, 16, i * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const legSwing = t.onGround ? Math.sin(t.runPhase) * 10 : 6;
  // Legs
  ctx.strokeStyle = PAL.turkeyHead;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -26); ctx.lineTo(-6 + legSwing, 0);
  ctx.moveTo(8, -26); ctx.lineTo(8 - legSwing, 0);
  ctx.stroke();

  if (t.sliding) {
    // Low duck: body horizontal, head forward.
    ctx.fillStyle = PAL.turkeyBody;
    ctx.beginPath(); ctx.ellipse(4, -18, 34, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.turkeyHead;
    ctx.beginPath(); ctx.arc(36, -24, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath(); ctx.moveTo(46, -27); ctx.lineTo(58, -23); ctx.lineTo(46, -19); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(39, -28, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(40, -28, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }

  // Tail fan
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = i % 2 === 0 ? PAL.feather : '#c96a3f';
    ctx.beginPath();
    ctx.ellipse(-26 + i * 4, -52 - Math.abs(i) * -4, 9, 26, i * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7d9a0';
    ctx.beginPath();
    ctx.ellipse(-26 + i * 4, -66 - Math.abs(i) * -4, 3.5, 8, i * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body
  ctx.fillStyle = PAL.turkeyBody;
  ctx.beginPath(); ctx.ellipse(0, -34, 26, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.turkeyDark;
  ctx.beginPath(); ctx.ellipse(-4, -28, 18, 20, 0, 0, Math.PI * 2); ctx.fill();
  // Wing
  ctx.fillStyle = PAL.turkeyDark;
  ctx.beginPath(); ctx.ellipse(-8, -36, 14, 18, -0.5 + Math.sin(t.runPhase) * 0.12, 0, Math.PI * 2); ctx.fill();
  // Neck + head
  ctx.strokeStyle = PAL.turkeyHead;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(14, -52); ctx.quadraticCurveTo(24, -66, 26, -74); ctx.stroke();
  ctx.fillStyle = PAL.turkeyHead;
  ctx.beginPath(); ctx.arc(27, -76, 12, 0, Math.PI * 2); ctx.fill();
  // Beak + wattle + eye
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath(); ctx.moveTo(37, -79); ctx.lineTo(50, -75); ctx.lineTo(37, -71); ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.ellipse(30, -66, 4, 7, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(30, -80, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(31, -80, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
