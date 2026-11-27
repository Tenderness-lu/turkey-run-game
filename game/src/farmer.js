// The farmer: chases from the left, closes in on every stumble, falls back
// when Tom runs clean or hides. His screen position IS the gap meter.
import { GROUND_Y, PAL } from './config.js';

export function createFarmer() {
  return { runPhase: 0, armSwing: 0 };
}

// gap 0..100 -> farmer's x: at gap 100 he is off-screen left, at 0 he is on Tom.
export function farmerX(gap, turkeyX) {
  const behind = 60 + (100 - gap) * 2.6; // px behind the turkey
  return turkeyX - behind;
}

export function updateFarmer(f, dt, speed) {
  f.runPhase += dt * (6 + speed / 90);
}

export function drawFarmer(ctx, f, x, gap) {
  if (x < -90) return; // still out of frame
  ctx.save();
  ctx.translate(x, GROUND_Y);
  const swing = Math.sin(f.runPhase) * 9;
  const lean = 0.12; // leaning into the chase
  ctx.rotate(lean);
  // Legs (overalls)
  ctx.strokeStyle = PAL.farmerPants;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -52); ctx.lineTo(-4 + swing, 0);
  ctx.moveTo(6, -52); ctx.lineTo(6 - swing, 0);
  ctx.stroke();
  // Body: plaid shirt
  ctx.fillStyle = PAL.farmerShirt;
  ctx.beginPath();
  ctx.roundRect(-16, -96, 34, 48, 8);
  ctx.fill();
  ctx.strokeStyle = '#2c4a73';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(-16, -86 + i * 14); ctx.lineTo(18, -86 + i * 14); ctx.stroke();
  }
  // Arms pumping
  ctx.strokeStyle = PAL.farmerShirt;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-12, -88); ctx.lineTo(-26, -64 + swing);
  ctx.moveTo(14, -88); ctx.lineTo(28, -64 - swing);
  ctx.stroke();
  // Head + hat
  ctx.fillStyle = PAL.farmerSkin;
  ctx.beginPath(); ctx.arc(2, -108, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8d8d8'; // moustache
  ctx.fillRect(-6, -102, 16, 4);
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(6, -112, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.farmerHat;
  ctx.beginPath(); ctx.ellipse(2, -118, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-10, -134, 24, 16, 4); ctx.fill();
  // Rolling pin in the back hand — the threat, in plain sight.
  ctx.strokeStyle = '#c9a06a';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(28, -64 - swing); ctx.lineTo(44, -78 - swing); ctx.stroke();
  ctx.restore();

  // "!" bubble when he is close enough to smell the turkey.
  if (gap < 30) {
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#2b1d12';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 34, GROUND_Y - 158, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c0392b';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x + 34, GROUND_Y - 150);
    ctx.restore();
  }
}
