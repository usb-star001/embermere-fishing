// Embermere rendering: layered canvas art for a calm lake at golden hour.
// Sky, distant shore, water surface, then the underwater world where fish
// shadows swim. Every shape is drawn in code; there are no image files.

import { PHASES, rarityById, speciesById } from './data.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WATER_Y = 302;
export const ANGLER_X = 216;
export const CAST_MIN_X = 330;
export const CAST_MAX_X = 1236;

export function depthY(depth) {
  return [372, 488, 612][depth];
}

export function aimToX(aimX) {
  return CAST_MIN_X + aimX * (CAST_MAX_X - CAST_MIN_X);
}

function phaseColors(phaseId) {
  return PHASES.find((p) => p.id === phaseId);
}

function drawSky(c, view) {
  const col = phaseColors(view.phase);
  const grad = c.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, col.skyTop);
  grad.addColorStop(0.72, col.skyGlow);
  grad.addColorStop(1, '#F2D492');
  c.fillStyle = grad;
  c.fillRect(0, 0, VIEW_W, WATER_Y);
  const sunT = { dawn: 0.16, day: 0.5, dusk: 0.82, night: 0.35 }[view.phase];
  const sunX = 140 + sunT * 980;
  const sunY = view.phase === 'night' ? 86 : 238 - Math.sin(sunT * Math.PI) * 150;
  if (view.phase === 'night') {
    c.fillStyle = '#F2F8FB';
    c.beginPath(); c.arc(sunX, sunY, 26, 0, Math.PI * 2); c.fill();
    c.fillStyle = col.skyTop;
    c.beginPath(); c.arc(sunX + 11, sunY - 6, 22, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(242,248,251,0.85)';
    for (let i = 0; i < 42; i++) {
      const sx = (i * 173 + 41) % VIEW_W;
      const sy = (i * 67 + 13) % 190;
      c.fillRect(sx, sy, 2.4, 2.4);
    }
  } else {
    const glow = c.createRadialGradient(sunX, sunY, 6, sunX, sunY, 150);
    glow.addColorStop(0, 'rgba(245,158,11,0.75)');
    glow.addColorStop(1, 'rgba(245,158,11,0)');
    c.fillStyle = glow;
    c.fillRect(sunX - 150, sunY - 150, 300, 300);
    c.fillStyle = '#FFD98A';
    c.beginPath(); c.arc(sunX, sunY, 30, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = 'rgba(242,248,251,0.32)';
  const drift = view.reducedMotion ? 0 : view.time * 6;
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 311 + drift * (0.4 + i * 0.12)) % (VIEW_W + 240)) - 120;
    const cy = 40 + (i % 3) * 30;
    cloud(c, cx, cy, 30 + (i % 3) * 9);
  }
}

function cloud(c, x, y, r) {
  c.beginPath();
  c.ellipse(x, y, r * 1.5, r * 0.42, 0, 0, Math.PI * 2);
  c.ellipse(x - r * 0.7, y + 4, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
  c.ellipse(x + r * 0.7, y + 4, r * 0.9, r * 0.32, 0, 0, Math.PI * 2);
  c.fill();
}

function drawShore(c, view) {
  c.fillStyle = view.phase === 'night' ? '#12293C' : '#2E5A4C';
  c.beginPath();
  c.moveTo(0, WATER_Y);
  c.quadraticCurveTo(220, WATER_Y - 66, 470, WATER_Y - 40);
  c.quadraticCurveTo(760, WATER_Y - 84, 1010, WATER_Y - 44);
  c.quadraticCurveTo(1160, WATER_Y - 62, VIEW_W, WATER_Y - 30);
  c.lineTo(VIEW_W, WATER_Y);
  c.closePath();
  c.fill();
  c.fillStyle = view.phase === 'night' ? '#0D1F30' : '#22473C';
  for (let i = 0; i < 26; i++) {
    const tx = 30 + i * 50 + ((i * 37) % 19);
    const th = 26 + ((i * 53) % 30);
    const ty = WATER_Y - 34 - ((i * 29) % 22);
    c.beginPath();
    c.moveTo(tx, ty - th);
    c.lineTo(tx - 11, ty + 6);
    c.lineTo(tx + 11, ty + 6);
    c.closePath();
    c.fill();
  }
  if (view.spot === 'lantern') drawFalls(c, view);
}

function drawFalls(c, view) {
  const x = 800;
  c.fillStyle = '#3A4A56';
  c.fillRect(x - 8, WATER_Y - 150, 120, 150);
  const grad = c.createLinearGradient(0, WATER_Y - 150, 0, WATER_Y);
  grad.addColorStop(0, '#DFF4FC');
  grad.addColorStop(1, '#7FD1E8');
  c.fillStyle = grad;
  const wob = view.reducedMotion ? 0 : Math.sin(view.time * 7) * 2;
  c.fillRect(x + 18 + wob, WATER_Y - 148, 52, 148);
  c.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 5; i++) {
    const fx = x + 24 + ((i * 29 + view.time * 40) % 44);
    c.fillRect(fx, WATER_Y - 140 + ((i * 47 + view.time * 90) % 128), 3, 14);
  }
  for (const lx of [x - 34, x + 116]) {
    c.strokeStyle = '#102A3A';
    c.lineWidth = 4;
    c.beginPath(); c.moveTo(lx, WATER_Y); c.lineTo(lx, WATER_Y - 56); c.stroke();
    const lit = view.phase === 'night' || view.phase === 'dusk';
    c.fillStyle = lit ? '#F59E0B' : '#E8D8A8';
    c.fillRect(lx - 7, WATER_Y - 72, 14, 18);
    if (lit) {
      const glow = c.createRadialGradient(lx, WATER_Y - 63, 2, lx, WATER_Y - 63, 52);
      glow.addColorStop(0, 'rgba(245,158,11,0.5)');
      glow.addColorStop(1, 'rgba(245,158,11,0)');
      c.fillStyle = glow;
      c.fillRect(lx - 52, WATER_Y - 115, 104, 104);
    }
  }
}

function drawWater(c, view) {
  const col = phaseColors(view.phase);
  const grad = c.createLinearGradient(0, WATER_Y, 0, VIEW_H);
  grad.addColorStop(0, '#7FD1E8');
  grad.addColorStop(0.08, col.water);
  grad.addColorStop(0.55, '#0E4D64');
  grad.addColorStop(1, '#07293A');
  c.fillStyle = grad;
  c.fillRect(0, WATER_Y, VIEW_W, VIEW_H - WATER_Y);
  c.strokeStyle = 'rgba(127,209,232,0.55)';
  c.lineWidth = 2;
  const amp = view.reducedMotion ? 0.6 : 2.2;
  for (let row = 0; row < 4; row++) {
    c.beginPath();
    for (let x = 0; x <= VIEW_W; x += 16) {
      const y = WATER_Y + 4 + row * 9 + Math.sin(x * 0.02 + view.time * (1.6 + row * 0.3) + row * 2) * amp;
      if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.globalAlpha = 0.75 - row * 0.14;
    c.stroke();
  }
  c.globalAlpha = 1;
  if (view.phase !== 'night') {
    c.fillStyle = 'rgba(255,217,138,0.07)';
    for (let i = 0; i < 4; i++) {
      const rx = 300 + i * 220 + Math.sin(view.time * 0.4 + i) * 12;
      c.beginPath();
      c.moveTo(rx, WATER_Y);
      c.lineTo(rx + 34, WATER_Y);
      c.lineTo(rx + 96, VIEW_H);
      c.lineTo(rx + 24, VIEW_H);
      c.closePath();
      c.fill();
    }
    const sunT = { dawn: 0.16, day: 0.5, dusk: 0.82 }[view.phase] ?? 0.5;
    const sunX = 140 + sunT * 980;
    c.fillStyle = 'rgba(245,158,11,0.2)';
    for (let i = 0; i < 12; i++) {
      const yy = WATER_Y + 6 + i * 8;
      const ww = 10 + i * 1.7 + Math.sin(view.time * 2.4 + i * 1.7) * 5;
      c.fillRect(sunX - ww / 2, yy, ww, 2.2);
    }
  }
  c.strokeStyle = 'rgba(127,209,232,0.16)';
  c.lineWidth = 1.5;
  c.setLineDash([8, 10]);
  c.font = '600 13px system-ui, sans-serif';
  c.textAlign = 'right';
  c.fillStyle = 'rgba(159,184,196,0.75)';
  for (let d = 0; d < 3; d++) {
    const y = depthY(d);
    c.beginPath();
    c.moveTo(286, y);
    c.lineTo(VIEW_W - 12, y);
    c.stroke();
    c.fillText(['Shallow', 'Mid', 'Deep'][d], VIEW_W - 16, y - 6);
  }
  c.setLineDash([]);
  drawLakeFloor(c, view);
  if (view.spot === 'lilyglass') drawLilies(c, view);
  if (view.spot === 'reedshore') drawReeds(c, view);
}

function drawLakeFloor(c, view) {
  c.fillStyle = '#0A3040';
  c.beginPath();
  c.moveTo(0, VIEW_H);
  c.quadraticCurveTo(320, VIEW_H - 36, 640, VIEW_H - 18);
  c.quadraticCurveTo(960, VIEW_H - 42, VIEW_W, VIEW_H - 22);
  c.lineTo(VIEW_W, VIEW_H);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(34,197,94,0.5)';
  c.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const px = 250 + i * 72 + ((i * 41) % 23);
    const sway = view.reducedMotion ? 0 : Math.sin(view.time * 1.3 + i * 1.7) * 6;
    c.beginPath();
    c.moveTo(px, VIEW_H - 16);
    c.quadraticCurveTo(px + sway, VIEW_H - 52, px + sway * 1.6, VIEW_H - 78 - (i % 3) * 12);
    c.stroke();
  }
  c.fillStyle = 'rgba(159,184,196,0.35)';
  for (let i = 0; i < 8; i++) {
    c.beginPath();
    c.ellipse(280 + i * 118, VIEW_H - 20 - (i % 2) * 8, 26, 10, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function drawLilies(c, view) {
  for (let i = 0; i < 7; i++) {
    const x = 380 + i * 118 + Math.sin(view.time * 0.7 + i * 2) * 3;
    const y = WATER_Y + 12 + (i % 3) * 12;
    c.fillStyle = '#2F7D4F';
    c.beginPath();
    c.ellipse(x, y, 30, 9, 0, 0.3, Math.PI * 1.85);
    c.fill();
    if (i % 3 === 0) {
      c.fillStyle = '#F2A7C3';
      c.beginPath(); c.arc(x + 8, y - 4, 6, 0, Math.PI * 2); c.fill();
    }
  }
}

function drawReeds(c, view) {
  c.strokeStyle = '#2F7D4F';
  c.lineWidth = 4;
  for (let i = 0; i < 10; i++) {
    const x = 292 + i * 26;
    const sway = view.reducedMotion ? 0 : Math.sin(view.time * 1.5 + i) * 5;
    c.beginPath();
    c.moveTo(x, WATER_Y + 22);
    c.quadraticCurveTo(x + sway, WATER_Y - 30, x + sway * 1.7, WATER_Y - 62 - (i % 4) * 9);
    c.stroke();
  }
}

export function drawFishShape(c, x, y, size, shape, dir, fill, alpha = 1) {
  c.save();
  c.translate(x, y);
  c.scale(dir * size, size);
  c.globalAlpha = alpha;
  c.fillStyle = fill;
  c.beginPath();
  if (shape === 'round') {
    c.ellipse(0, 0, 30, 17, 0, 0, Math.PI * 2);
    c.moveTo(-28, 0); c.lineTo(-44, -13); c.lineTo(-44, 13); c.closePath();
  } else if (shape === 'long') {
    c.ellipse(0, 0, 38, 10, 0, 0, Math.PI * 2);
    c.moveTo(-36, 0); c.lineTo(-52, -9); c.lineTo(-52, 9); c.closePath();
  } else if (shape === 'flat') {
    c.ellipse(0, 0, 24, 21, 0, 0, Math.PI * 2);
    c.moveTo(-22, 0); c.lineTo(-36, -12); c.lineTo(-36, 12); c.closePath();
  } else if (shape === 'eel') {
    c.moveTo(-46, 4);
    c.bezierCurveTo(-24, -12, -4, 12, 16, -4);
    c.bezierCurveTo(28, -13, 40, -6, 44, 0);
    c.bezierCurveTo(38, 8, 24, 10, 10, 5);
    c.bezierCurveTo(-8, -2, -26, 12, -46, 10);
    c.closePath();
  } else {
    c.ellipse(0, 0, 42, 19, 0, 0, Math.PI * 2);
    c.moveTo(-40, 0); c.lineTo(-60, -16); c.lineTo(-60, 16); c.closePath();
    c.moveTo(-6, -16); c.lineTo(8, -27); c.lineTo(16, -14); c.closePath();
  }
  c.fill();
  c.restore();
}

function drawShadows(c, view) {
  for (const s of view.shadows) {
    if (view.hookedShadow === s) continue;
    const sp = speciesById(s.species);
    const x = aimToX(s.x);
    const y = depthY(s.depth) + Math.sin(s.wobble) * 7;
    drawFishShape(c, x, y, s.size * 1.3, sp.shape, s.dir, '#04161F', 0.85);
    if (view.gear.sonar) {
      c.strokeStyle = rarityById(sp.rarity).color;
      c.globalAlpha = 0.9;
      c.lineWidth = 2.5;
      c.beginPath();
      c.ellipse(x, y, 52 * s.size, 24 * s.size, 0, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
    }
  }
}

function drawDockAndAngler(c, view) {
  c.fillStyle = '#6B4A2E';
  c.fillRect(0, WATER_Y - 12, 268, 14);
  c.fillStyle = '#54381F';
  for (const px of [26, 120, 232]) c.fillRect(px, WATER_Y, 14, 64);
  c.fillStyle = '#7A5836';
  for (let i = 0; i < 6; i++) c.fillRect(6 + i * 44, WATER_Y - 12, 38, 4);
  if (view.spot === 'lantern' || view.gear.sonar) {
    c.fillStyle = '#F59E0B';
    c.fillRect(238, WATER_Y - 44, 12, 16);
    c.strokeStyle = '#102A3A';
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(244, WATER_Y - 12); c.lineTo(244, WATER_Y - 28); c.stroke();
  }
  const ax = ANGLER_X;
  const ay = WATER_Y - 12;
  const bob = view.reducedMotion ? 0 : Math.sin(view.time * 1.8) * 1.6;
  c.fillStyle = '#7A3B2E';
  c.fillRect(ax - 12, ay - 46 + bob, 24, 46);
  c.fillStyle = '#102A3A';
  c.fillRect(ax - 12, ay - 16 + bob, 24, 16);
  c.fillStyle = '#E8B98A';
  c.beginPath(); c.arc(ax + 2, ay - 58 + bob, 13, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#F59E0B';
  c.beginPath();
  c.ellipse(ax + 2, ay - 68 + bob, 22, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.fillRect(ax - 8, ay - 82 + bob, 20, 13);
  c.strokeStyle = '#E8B98A';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(ax + 8, ay - 38 + bob);
  c.lineTo(ax + 26, ay - 28 + bob);
  c.stroke();
  const bend = view.fight ? view.fight.tension / 100 : view.mode === 'charging' ? view.power / 130 : 0.08;
  const tipX = ax + 132 - bend * 30;
  const tipY = ay - 112 + bend * 34 + bob;
  c.strokeStyle = '#2B2B2B';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(ax + 10, ay - 34 + bob);
  c.quadraticCurveTo(ax + 78, ay - 92 + bend * 16 + bob, tipX, tipY);
  c.stroke();
  return { tipX, tipY };
}

function drawLineAndBobber(c, view, tip) {
  if (!view.bobber) return;
  const b = view.bobber;
  const targetY = b.landed ? depthY(b.depth) : b.y;
  let endX = b.x;
  let endY = targetY;
  let fishPos = null;
  if (view.fight && view.hookedSpecies) {
    const size = Math.max(1.3, view.hookedSize || 1);
    const nearSurface = view.fight.distance < 34;
    const shake = view.fight.surge ? 16 : view.fight.warning ? 11 : 7;
    const fx = b.x + Math.sin(view.time * (view.fight.warning ? 22 : 7)) * shake;
    const fy = nearSurface ? WATER_Y + 30 + Math.sin(view.time * 11) * 6 : Math.min(targetY, WATER_Y + 40 + view.fight.distance * 0.6);
    fishPos = { fx, fy, size, nearSurface };
    endX = fx - 30 * size;
    endY = fy - 2;
  }
  c.strokeStyle = view.fight && view.fight.tension > 78 ? '#DC2626' : 'rgba(242,248,251,0.95)';
  c.lineWidth = view.fight && view.fight.tension > 78 ? 3 : 2.2;
  c.beginPath();
  c.moveTo(tip.tipX, tip.tipY);
  c.quadraticCurveTo((tip.tipX + endX) / 2, Math.min(tip.tipY, endY) + 22, endX, endY);
  c.stroke();
  if (!view.fight) {
    const dip = view.nibble ? 7 : 0;
    c.fillStyle = '#DC2626';
    c.beginPath(); c.arc(b.x, WATER_Y + 2 + dip, 7, Math.PI, 0); c.fill();
    c.fillStyle = '#F2F8FB';
    c.beginPath(); c.arc(b.x, WATER_Y + 2 + dip, 7, 0, Math.PI); c.fill();
    c.strokeStyle = 'rgba(127,209,232,0.8)';
    c.lineWidth = 2;
    const ripple = view.reducedMotion ? 12 : 10 + (view.time * 14) % 16;
    c.beginPath(); c.ellipse(b.x, WATER_Y + 4 + dip, ripple, ripple * 0.28, 0, 0, Math.PI * 2); c.stroke();
    if (b.landed) {
      c.strokeStyle = 'rgba(242,248,251,0.5)';
      c.setLineDash([4, 5]);
      c.beginPath(); c.moveTo(b.x, WATER_Y + 8); c.lineTo(b.x, targetY); c.stroke();
      c.setLineDash([]);
      c.fillStyle = '#E8D8A8';
      c.beginPath(); c.arc(b.x, targetY, 4, 0, Math.PI * 2); c.fill();
    }
  } else if (view.hookedSpecies && fishPos) {
    const sp = view.hookedSpecies;
    const { fx, fy, size, nearSurface } = fishPos;
    const col = rarityById(sp.rarity).color;
    drawFishShape(c, fx, fy, size * 1.06, sp.shape, -1, '#F2F8FB', 0.9);
    drawFishShape(c, fx, fy, size, sp.shape, -1, col, 1);
    c.fillStyle = 'rgba(242,248,251,0.5)';
    c.beginPath();
    c.ellipse(fx - 4 * size, fy + 7 * size, 15 * size, 4.5 * size, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#102A3A';
    c.beginPath(); c.arc(fx - 20 * size, fy - 4 * size, 3.2, 0, Math.PI * 2); c.fill();
    if (sp.rarity === 'legendary') {
      const glow = c.createRadialGradient(fx, fy, 4, fx, fy, 90 * size);
      glow.addColorStop(0, 'rgba(245,158,11,0.4)');
      glow.addColorStop(1, 'rgba(245,158,11,0)');
      c.fillStyle = glow;
      c.fillRect(fx - 90 * size, fy - 90 * size, 180 * size, 180 * size);
    }
    if (nearSurface) {
      c.strokeStyle = 'rgba(242,248,251,0.9)';
      c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(fx, WATER_Y + 6, 52 * size, 11, 0, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.ellipse(fx, WATER_Y + 6, 30 * size, 7, 0, 0, Math.PI * 2); c.stroke();
    }
  }
}

function drawAim(c, view) {
  if (view.mode !== 'aim' && view.mode !== 'charging') return;
  const x = aimToX(view.aimX);
  const y = depthY(view.aimDepth);
  c.strokeStyle = '#F59E0B';
  c.lineWidth = 3;
  c.beginPath(); c.arc(x, WATER_Y + 4, 16, 0, Math.PI * 2); c.stroke();
  c.beginPath();
  c.moveTo(x - 24, WATER_Y + 4); c.lineTo(x - 8, WATER_Y + 4);
  c.moveTo(x + 8, WATER_Y + 4); c.lineTo(x + 24, WATER_Y + 4);
  c.stroke();
  c.strokeStyle = 'rgba(245,158,11,0.55)';
  c.setLineDash([5, 6]);
  c.beginPath(); c.moveTo(x, WATER_Y + 10); c.lineTo(x, y); c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#F59E0B';
  c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill();
  c.font = '700 17px system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillText(['Shallow', 'Mid', 'Deep'][view.aimDepth], x, y + 26);
  if (view.mode === 'charging') {
    c.strokeStyle = 'rgba(245,158,11,0.8)';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(x, WATER_Y + 4, 30, -Math.PI / 2, -Math.PI / 2 + (view.power / 100) * Math.PI * 2);
    c.stroke();
  }
}

function drawParticles(c, view) {
  for (const p of view.particles) {
    c.globalAlpha = Math.max(0, Math.min(1, p.life));
    c.fillStyle = p.color;
    c.beginPath();
    c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

function drawRain(c, view) {
  if (view.weather !== 'rain') return;
  c.strokeStyle = 'rgba(191,227,242,0.55)';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = (i * 97 + view.time * 260) % VIEW_W;
    const y = (i * 61 + view.time * 420) % (WATER_Y + 60);
    c.moveTo(x, y);
    c.lineTo(x - 5, y + 16);
  }
  c.stroke();
}

function drawWind(c, view) {
  if (view.weather !== 'wind') return;
  c.strokeStyle = 'rgba(242,248,251,0.35)';
  c.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    const y = 120 + i * 36;
    const x = ((view.time * 180 + i * 340) % (VIEW_W + 200)) - 100;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 60, y - 8, x + 120, y);
    c.stroke();
  }
}

export function drawScene(c, view) {
  drawSky(c, view);
  drawShore(c, view);
  drawWater(c, view);
  drawShadows(c, view);
  const tip = drawDockAndAngler(c, view);
  drawAim(c, view);
  drawLineAndBobber(c, view, tip);
  drawParticles(c, view);
  drawRain(c, view);
  drawWind(c, view);
  if (view.phase === 'night') {
    c.fillStyle = 'rgba(7,20,34,0.16)';
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
