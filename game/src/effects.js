// Juice: particles and floating score popups. One job: make the run feel alive.
// All drawing is canvas primitives; nothing loads, nothing random at rest.
// Particles are spawned by gameplay events, so the dossier's two runs stay
// byte-identical (main.ts only copies files; it never runs this code).
import { GROUND_Y } from './config.js';

export function createEffects() {
  return { parts: [], pops: [], leaves: [], birds: [] };
}

function spawn(fx, x, y, vx, vy, life, size, color, shape) {
  fx.parts.push({ x, y, vx, vy, life, max: life, size, color, shape: shape || 'dot' });
}

export function dustPuff(fx, x, y, n = 6) {
  for (let i = 0; i < n; i++) {
    spawn(fx, x + (Math.random() - 0.5) * 30, y - 2, (Math.random() - 0.5) * 60, -20 - Math.random() * 50, 0.5 + Math.random() * 0.3, 3 + Math.random() * 4, 'rgba(214,178,120,0.8)');
  }
}

export function featherBurst(fx, x, y) {
  const cols = ['#b5533c', '#c96a3f', '#f7d9a0', '#8d5a2b'];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
    spawn(fx, x, y - 30, Math.cos(a) * (60 + Math.random() * 120), Math.sin(a) * 80 - 60, 0.8 + Math.random() * 0.4, 4 + Math.random() * 4, cols[i % cols.length], 'feather');
  }
}

export function sparkleBurst(fx, x, y, gold) {
  const col = gold ? '#ffd700' : '#f7c948';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    spawn(fx, x, y, Math.cos(a) * 70, Math.sin(a) * 70, 0.45, 3, col, 'star');
  }
}

export function dashFlames(fx, x, y) {
  spawn(fx, x - 30 + (Math.random() - 0.5) * 10, y - 20, -120 - Math.random() * 60, (Math.random() - 0.5) * 30, 0.35, 5 + Math.random() * 5, Math.random() < 0.5 ? '#e8590c' : '#ffd166', 'flame');
}

export function popup(fx, x, y, text, color) {
  fx.pops.push({ x, y, text, color: color || '#fff6e0', life: 0.9, max: 0.9 });
}

// Ambient life, seeded once per scene so the posed screenshots stay stable.
export function seedAmbient(fx, stage) {
  fx.leaves = [];
  fx.birds = [];
  if (stage === 0) {
    for (let i = 0; i < 12; i++) {
      fx.leaves.push({ x: 60 + i * 105, y: 90 + ((i * 53) % 260), ph: i * 0.7, s: 0.7 + (i % 3) * 0.3 });
    }
    for (let i = 0; i < 3; i++) {
      fx.birds.push({ x: 200 + i * 380, y: 120 + i * 45, ph: i * 1.9, s: 0.9 + i * 0.15 });
    }
  }
}

export function updateEffects(fx, dt, t, running) {
  for (const p of fx.parts) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.shape === 'feather' ? 500 * dt : 140 * dt;
    p.life -= dt;
  }
  fx.parts = fx.parts.filter((p) => p.life > 0);
  for (const p of fx.pops) { p.y -= 46 * dt; p.life -= dt; }
  fx.pops = fx.pops.filter((p) => p.life > 0);
  // Drifting leaves and birds only move while the run is live.
  if (running) {
    for (const l of fx.leaves) {
      l.x -= (14 + Math.sin(t * 0.8 + l.ph) * 10) * dt;
      l.y += (10 + Math.cos(t * 0.6 + l.ph) * 8) * dt;
      if (l.x < -20) { l.x = 1300; l.y = 60 + Math.random() * 200; }
      if (l.y > 560) l.y = 60;
    }
    for (const b of fx.birds) {
      b.x -= 46 * dt;
      if (b.x < -60) { b.x = 1340; b.y = 90 + Math.random() * 160; }
    }
  }
}

function drawLeaf(ctx, l, t) {
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.rotate(Math.sin(t * 2 + l.ph) * 0.6);
  ctx.fillStyle = ['#d97b4f', '#e8a33d', '#b5533c'][(l.ph * 10 | 0) % 3];
  ctx.beginPath();
  ctx.ellipse(0, 0, 7 * l.s, 4 * l.s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBird(ctx, b, t) {
  const flap = Math.sin(t * 9 + b.ph) * 6;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.strokeStyle = 'rgba(43,29,18,0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-12 * b.s, 0);
  ctx.quadraticCurveTo(-5 * b.s, -8 * b.s - flap, 0, 0);
  ctx.quadraticCurveTo(5 * b.s, -8 * b.s - flap, 12 * b.s, 0);
  ctx.stroke();
  ctx.restore();
}

export function drawEffects(ctx, fx, t, stage) {
  if (stage === 0) {
    for (const b of fx.birds) drawBird(ctx, b, t);
    for (const l of fx.leaves) drawLeaf(ctx, l, t);
  }
  for (const p of fx.parts) {
    const a = Math.max(0, p.life / p.max);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.shape === 'feather') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 6);
      ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    } else if (p.shape === 'star') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
    } else if (p.shape === 'flame') {
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.6, p.size, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (const p of fx.pops) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / p.max * 1.4);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#2b1d12';
    ctx.lineWidth = 4;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();
  }
}
