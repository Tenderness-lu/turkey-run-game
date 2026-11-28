// Lucky Acorn — the bonus event. One job: give the run a lucky break.
//
// Every so often a golden acorn rides the track. Grab it and the run goes
// into ACORN RUSH for a few seconds: every point is doubled, gold confetti
// bursts around the turkey, and a little jingle plays. The acorn is the
// game's "lucky break": it is rare enough to feel earned and strong enough
// to turn a bad run around, but it never saves a turkey that keeps
// stumbling — the farmer still gains on every stumble.
//
// Spawn is driven by distance, never by Math.random: the first acorn shows
// up after ACORN_FIRST_M metres, then one every ACORN_EVERY_M metres.
// Two runs that reach the same distance see the same acorns, in the same
// spots. The confetti is visual only — it never changes the score — so the
// burst angles are fixed by index and cost the game no determinism.
import { W, GROUND_Y, ACORN_FIRST_M, ACORN_EVERY_M, ACORN_SCORE, RUSH_TIME, RUSH_MULT, ACORN_CONFETTI } from './config.js';
import { turkeyBox } from './turkey.js';
import { sparkleBurst, popup } from './effects.js';

// Confetti colours: gold, amber, orange and a warm red, the autumn set.
const CONFETTI_COLOURS = ['#ffd700', '#f7c948', '#ff9d5c', '#e8590c', '#fff6e0'];
// How far an acorn may sit above the ground line, by spawn number.
const ACORN_HEIGHTS = [46, 140, 46, 100, 140, 46, 100, 46];

// The bonus state. It lives on the game object beside the combo and the
// dash timer, and reset() builds a fresh one for every run.
export function createBonus() {
  return {
    acorns: [], // { x, y, bob, taken } riding the track right now
    nextAt: ACORN_FIRST_M, // distance (m) of the next acorn
    spawned: 0, // acorns placed so far this run
    collected: 0, // acorns the turkey has grabbed
    rushT: 0, // ACORN RUSH seconds left (0 when the rush is over)
    rushes: 0, // rushes started this run
    trailT: 0, // seconds until the next acorn trail sparkle
    prevRush: 0, // rush seconds left on the previous step, for end detection
    bestChain: 0, // most rushes chained in one run without a stumble
    chain: 0, // rushes chained since the last stumble
  };
}

// A tiny deterministic wobble: the n-th acorn bobs on a different phase,
// so two acorns in a row never sit at exactly the same height.
function acornPhase(n) {
  return (n * 0.9) % (Math.PI * 2);
}

// Where the next acorn sits. The height cycles through ACORN_HEIGHTS by
// spawn number, so the player sometimes has to jump for it and sometimes
// just runs through it. The x is always just off the right edge.
function spawnAcorn(bonus) {
  const n = bonus.spawned;
  const height = ACORN_HEIGHTS[n % ACORN_HEIGHTS.length];
  bonus.acorns.push({
    x: W + 60,
    y: GROUND_Y - height,
    baseY: GROUND_Y - height,
    bob: acornPhase(n),
    taken: false,
  });
  bonus.spawned++;
  bonus.nextAt += ACORN_EVERY_M;
}

// Move the acorns with the world, spawn new ones on distance, and check
// the turkey against each one. Returns the events the loop should score:
// one { type: 'acorn' } per acorn grabbed this step, usually none, and one
// { type: 'rushEnd' } on the step the rush runs out, so the loop can say so.
export function updateBonus(bonus, w, turkey, dt, fx) {
  // Rush ticks down in real time, even while the turkey is mid-jump.
  bonus.prevRush = bonus.rushT;
  if (bonus.rushT > 0) bonus.rushT -= dt;

  // A new acorn is due once the run passes its distance mark. The mark
  // moves on by the interval each time, so acorns stay evenly spaced
  // down the whole 1,000 metres, farmyard to kitchen.
  while (w.distance >= bonus.nextAt && w.distance < 1000) {
    spawnAcorn(bonus);
  }

  // Ride the track left at world speed, bobbing gently as they go.
  const dx = w.speed * dt;
  for (const a of bonus.acorns) {
    a.x -= dx;
    a.y = a.baseY + Math.sin(a.bob) * 4;
    a.bob += dt * 3;
  }
  bonus.acorns = bonus.acorns.filter((a) => a.x > -50 && !a.taken);

  // A live acorn leaves a faint gold trail: one sparkle every third of a
  // second, so the player can spot the next acorn from halfway across the
  // screen. The trail is visual only and never touches the score.
  bonus.trailT -= dt;
  if (fx && bonus.acorns.length > 0 && bonus.trailT <= 0) {
    const lead = bonus.acorns[0];
    fx.parts.push({
      x: lead.x, y: lead.y, vx: -30, vy: -12,
      life: 0.45, max: 0.45, size: 3,
      color: '#ffd700', shape: 'star',
    });
    fx.parts.push({
      x: lead.x - 8, y: lead.y + 6, vx: -20, vy: -6,
      life: 0.4, max: 0.4, size: 2,
      color: '#f7c948', shape: 'dot',
    });
    bonus.trailT = 0.3;
  }

  // Collisions: an acorn is a 30 px box, same size as a corn pickup.
  const events = [];
  const tb = turkeyBox(turkey);
  for (const a of bonus.acorns) {
    if (a.taken) continue;
    const ab = { x: a.x - 15, y: a.y - 15, w: 30, h: 30 };
    const hit = ab.x < tb.x + tb.w && ab.x + ab.w > tb.x
      && ab.y < tb.y + tb.h && ab.y + ab.h > tb.y;
    if (hit) {
      a.taken = true;
      events.push({ type: 'acorn' });
    }
  }

  // The rush just ended on this step: say so once, so the loop can mark it.
  if (bonus.prevRush > 0 && bonus.rushT <= 0) {
    events.push({ type: 'rushEnd' });
  }
  return events;
}

// The rush itself: double points for RUSH_TIME seconds, a confetti burst
// around the turkey, and the counts the end screen can brag about.
// Grabbing an acorn while a rush is already live extends the rush instead
// of restarting it, up to twice the base length: chaining acorns is the
// skill play, and the chain counter is what a good run is measured by.
export function collectAcorn(bonus, fx, turkey) {
  if (bonus.rushT > 0) {
    bonus.rushT = Math.min(bonus.rushT + RUSH_TIME, RUSH_TIME * 2);
    bonus.chain++;
  } else {
    bonus.rushT = RUSH_TIME;
    bonus.chain = 1;
  }
  bonus.bestChain = Math.max(bonus.bestChain, bonus.chain);
  bonus.rushes++;
  bonus.collected++;
  confettiBurst(fx, turkey.x + 10, turkey.y - 50);
  sparkleBurst(fx, turkey.x + 10, turkey.y - 50, true);
  popup(fx, turkey.x + 30, turkey.y - 140, 'LUCKY ACORN!', '#ffd700');
}

// A stumble breaks the chain, not the rush: the rush keeps its seconds,
// but the next acorn starts a fresh chain of one. The loop calls this
// from its stumble handler so the two stay in step.
export function breakAcornChain(bonus) {
  bonus.chain = 0;
}

// Re-arm the bonus state for a fresh run without allocating a new object.
// reset() in the loop builds a new one instead; this is for the posed
// screenshot modes, which reuse the game object across poses.
export function resetBonus(bonus) {
  bonus.acorns = [];
  bonus.nextAt = ACORN_FIRST_M;
  bonus.spawned = 0;
  bonus.collected = 0;
  bonus.rushT = 0;
  bonus.rushes = 0;
  bonus.trailT = 0;
  bonus.prevRush = 0;
  bonus.bestChain = 0;
  bonus.chain = 0;
}

// Metres until the next acorn, for a HUD hint or a debug readout. Never
// negative: once the run passes 1,000 m the game is over anyway.
export function metresToAcorn(bonus, distance) {
  return Math.max(0, bonus.nextAt - distance);
}

// Whole seconds of rush left, for the ribbon and the HUD bar.
export function rushSecondsLeft(bonus) {
  return Math.max(0, bonus.rushT);
}

// Gold confetti, pushed straight into the effects particle list so it draws
// with the same pass as the dust, feathers and sparkles. The burst is two
// fixed fans by index: an inner ring of slow gold dots that hangs in the
// air, and an outer ring of fast stars that flies out and falls back under
// the same gravity the other particles feel. Piece i of each ring flies out
// at angle i/n of a circle, faster the further round the fan it sits.
// Nothing here is random, so the same pickup always throws the same burst.
export function confettiBurst(fx, x, y) {
  const n = ACORN_CONFETTI;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.35;
    const speed = 90 + (i % 5) * 45;
    fx.parts.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 90,
      life: 0.9 + (i % 4) * 0.12,
      max: 1.3,
      size: 3 + (i % 3) * 2,
      color: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
      shape: i % 3 === 0 ? 'star' : 'dot',
    });
  }
  // Outer ring: fewer, bigger, faster stars in the warm reds and oranges,
  // thrown on the golden angle so they never line up with the inner ring.
  for (let i = 0; i < 10; i++) {
    const a = i * 2.39996;
    const speed = 220 + (i % 3) * 40;
    fx.parts.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 140,
      life: 0.7 + (i % 3) * 0.1,
      max: 1.0,
      size: 5 + (i % 2) * 2,
      color: i % 2 === 0 ? '#e8590c' : '#ff9d5c',
      shape: 'star',
    });
  }
}

// Points multiplier right now: 2 during a rush, 1 the rest of the run.
// The loop multiplies corn and gold-corn points by this, so a rush doubles
// the value of the corn line the turkey is already running through.
export function bonusMultiplier(bonus) {
  return bonus.rushT > 0 ? RUSH_MULT : 1;
}

// True while a rush is live. The HUD reads this to show the gold bar.
export function rushActive(bonus) {
  return bonus.rushT > 0;
}

// How many acorns the run has banked. The end screen could show it; the
// loop keeps it for the dossier's own record of the run.
export function acornsCollected(bonus) {
  return bonus.collected;
}

// The score value of one acorn pickup, before any multiplier. The loop
// adds this when it scores the 'acorn' event.
export function acornScore() {
  return ACORN_SCORE;
}

// ---------- drawing ----------

// One golden acorn: a glowing ring so it reads as a power-up at a glance,
// a gold body, a brown cap, and a pale highlight. It bobs with the sine
// in updateBonus, so it never sits dead still on the track.
function drawAcorn(ctx, a, t) {
  ctx.save();
  ctx.translate(a.x, a.y + Math.sin(t * 5 + a.bob) * 3);
  // Glow ring, pulsing slowly.
  ctx.strokeStyle = `rgba(255,215,0,${0.55 + Math.sin(t * 4 + a.bob) * 0.25})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  // Gold body.
  ctx.fillStyle = '#ffd700';
  ctx.beginPath();
  ctx.ellipse(0, 2, 11, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Brown cap.
  ctx.fillStyle = '#6b4220';
  ctx.beginPath();
  ctx.ellipse(0, -8, 11, 6, 0, 0, Math.PI);
  ctx.fill();
  // Stem.
  ctx.strokeStyle = '#6b4220';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(3, -18);
  ctx.stroke();
  // Pale highlight so the gold reads at a glance.
  ctx.fillStyle = 'rgba(255,246,224,0.85)';
  ctx.beginPath();
  ctx.ellipse(-4, -2, 3, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The rush ribbon: while a rush is live, a gold band rides across the top
// of the play field with the seconds left, so the player can see the
// double-points window closing without looking away from the turkey.
function drawRushRibbon(ctx, bonus) {
  if (bonus.rushT <= 0) return;
  const frac = Math.max(0, bonus.rushT / RUSH_TIME);
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 190, 96, 380, 34, 12);
  ctx.fill();
  ctx.fillStyle = '#ffd700';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 182, 104, 364 * frac, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ACORN RUSH x2 — ${bonus.rushT.toFixed(1)}s`, W / 2, 118);
  ctx.restore();
}

// Draw every live acorn, then the rush ribbon on top. Called from the
// main draw pass right after the world, so the acorns sit on the track
// and in front of the background but behind the turkey.
export function drawBonus(ctx, bonus, t) {
  for (const a of bonus.acorns) drawAcorn(ctx, a, t);
  drawRushRibbon(ctx, bonus);
}
