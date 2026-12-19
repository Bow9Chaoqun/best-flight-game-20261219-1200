// Rendering: sunset sky, a projected terrain mesh over the sea, rings,
// towers, parcels and flocks sorted far-to-near, the chase-view plane,
// then the instrument HUD. All 2D canvas, no image assets.

import { VIEW, clamp, lerp } from './config.js';
import { terrainHeight } from './world.js';
import { drawAircraft } from './aircraft.js';

const W = VIEW.width, H = VIEW.height, CX = W / 2;

// Project a world point into screen space; null when behind the camera.
export function project(state, x, y, z) {
  const p = state.plane;
  const dx = x - p.x, dz = z - p.z;
  const sinH = Math.sin(p.heading), cosH = Math.cos(p.heading);
  const fwd = dx * sinH + dz * cosH;
  if (fwd < 9) return null;
  const right = dx * cosH - dz * sinH;
  const camY = p.y + 15;
  return {
    sx: CX + (right / fwd) * VIEW.focal,
    sy: VIEW.horizon + ((camY - y) / fwd) * VIEW.focal,
    scale: VIEW.focal / fwd,
    fwd,
  };
}

function drawSky(ctx, state, time) {
  const pal = state.leg.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 190);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // The sun sits off the port bow; it slides as the pilot turns.
  const sunBearing = 0.42 - state.plane.heading;
  const sunX = CX + Math.tan(clamp(sunBearing, -1.1, 1.1)) * VIEW.focal;
  const sunY = pal.sunY;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 330);
  glow.addColorStop(0, 'rgba(255,240,200,0.95)');
  glow.addColorStop(0.25, 'rgba(255,205,140,0.45)');
  glow.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 340, sunY - 340, 680, 680);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fillStyle = pal.sun;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Early stars fade in on the dusk leg.
  if (state.legIndex === 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 70; i++) {
      const sx = ((i * 173.3) % W);
      const sy = ((i * 97.7) % 210);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.4 + i));
      ctx.globalAlpha = tw * (1 - sy / 240);
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

function drawClouds(ctx, state) {
  const sorted = [...state.world.clouds]
    .map((c) => ({ c, p: project(state, c.x, c.y, c.z) }))
    .filter((e) => e.p && e.p.fwd < 2600)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { c, p } of sorted) {
    const w = c.scale * p.scale * 1.55;
    if (w < 14 || p.sx < -w || p.sx > W + w) continue;
    const h = w * 0.30;
    const warm = clamp(1 - p.fwd / 2400, 0.25, 1);
    ctx.fillStyle = `rgba(255,${Math.round(226 - 40 * (1 - warm))},${Math.round(214 - 60 * (1 - warm))},${0.16 + warm * 0.26})`;
    for (const [ox, oy, s] of [[0, 0, 1], [-0.42, 0.16, 0.68], [0.44, 0.14, 0.74], [0.1, -0.24, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p.sx + ox * w, p.sy + oy * h, w * 0.34 * s, h * 0.52 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(190,110,130,0.20)';
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy + h * 0.30, w * 0.40, h * 0.30, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

const ROWS = [24, 38, 56, 78, 106, 140, 182, 234, 298, 376, 470, 584, 722, 890, 1096, 1350, 1660, 2040, 2500];
const COLS = 41;

function terrainColor(pal, h, checker, sparkle) {
  if (h < 0.5) return checker ? pal.sea : pal.seaDeep;
  if (h < 3.5) return pal.sand;
  if (h < 30) return checker ? pal.grass : pal.grassDark;
  if (h < 58) return checker ? pal.rock : pal.grassDark;
  return pal.snow;
}

function drawTerrain(ctx, state) {
  const p = state.plane;
  const pal = state.leg.palette;
  const sinH = Math.sin(p.heading), cosH = Math.cos(p.heading);
  const camY = p.y + 15;
  const grid = [];
  for (const fwd of ROWS) {
    const half = fwd * 1.55 + 70;
    const row = [];
    for (let j = 0; j < COLS; j++) {
      const u = (j / (COLS - 1)) * 2 - 1;
      const right = u * half;
      const wx = p.x + sinH * fwd + cosH * right;
      const wz = p.z + cosH * fwd - sinH * right;
      const h = terrainHeight(state.world, wx, wz);
      row.push({
        sx: CX + (right / fwd) * VIEW.focal,
        sy: VIEW.horizon + ((camY - Math.max(h, 0)) / fwd) * VIEW.focal,
        h, wx, wz,
      });
    }
    grid.push(row);
  }
  // Far rows first so nearer ground paints over the horizon haze.
  for (let i = grid.length - 2; i >= 0; i--) {
    const fogA = clamp((ROWS[i] - 500) / 1900, 0, 0.82);
    for (let j = 0; j < COLS - 1; j++) {
      const a = grid[i][j], b = grid[i][j + 1];
      const c = grid[i + 1][j + 1], d = grid[i + 1][j];
      const hAvg = (a.h + b.h + c.h + d.h) / 4;
      const checker = ((Math.floor(a.wx / 34) + Math.floor(a.wz / 34)) & 1) === 0;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(c.sx, c.sy);
      ctx.lineTo(d.sx, d.sy);
      ctx.closePath();
      ctx.fillStyle = terrainColor(pal, hAvg, checker);
      ctx.fill();
      if (fogA > 0.02) {
        ctx.fillStyle = pal.fog + fogA.toFixed(3) + ')';
        ctx.fill();
      }
      // Sun glitter on the water.
      if (hAvg < 0.5 && checker && i < 9) {
        ctx.fillStyle = 'rgba(255,214,150,0.20)';
        ctx.fillRect((a.sx + b.sx) / 2 - 7, (a.sy + d.sy) / 2, 14, 2);
      }
    }
  }
}

function drawRing(ctx, state, ring, isNext, time) {
  const p = project(state, ring.x, ring.y, ring.z);
  if (!p) return;
  const r = 17 * p.scale;
  if (r < 3 || p.sx < -r * 2 || p.sx > W + r * 2) return;
  const pulse = isNext ? 1 + Math.sin(time * 4.2) * 0.045 : 1;
  const rr = r * pulse;

  if (isNext) {
    const glow = ctx.createRadialGradient(p.sx, p.sy, rr * 0.4, p.sx, p.sy, rr * 1.7);
    glow.addColorStop(0, 'rgba(255,190,80,0.30)');
    glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, rr * 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Depth ring, offset toward the pilot, gives the torus thickness.
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, rr * 0.90, 0, Math.PI * 2);
  ctx.strokeStyle = ring.done ? 'rgba(120,220,150,0.75)'
    : isNext ? 'rgba(255,150,50,0.95)' : 'rgba(64,200,205,0.85)';
  ctx.lineWidth = Math.max(2, rr * 0.16);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, rr, 0, Math.PI * 2);
  ctx.strokeStyle = ring.done ? '#7fe0a0' : isNext ? '#ffd166' : '#8fe8ec';
  ctx.lineWidth = Math.max(2, rr * 0.11);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, rr, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1, rr * 0.035);
  ctx.setLineDash([rr * 0.32, rr * 0.20]);
  ctx.lineDashOffset = -time * rr * 0.7;
  ctx.stroke();
  ctx.setLineDash([]);

  // Pennant flags at the ring's shoulders.
  for (const dir of [-1, 1]) {
    const fx = p.sx + dir * rr, fy = p.sy - rr * 0.25;
    const wave = Math.sin(time * 6 + dir) * rr * 0.05;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + dir * rr * 0.34, fy + rr * 0.10 + wave);
    ctx.lineTo(fx, fy + rr * 0.22);
    ctx.closePath();
    ctx.fillStyle = isNext ? '#ff5964' : '#ffe74c';
    ctx.fill();
  }
  if (isNext && rr > 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = `700 ${Math.round(clamp(rr * 0.34, 13, 30))}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('▼', p.sx, p.sy - rr - 12 + Math.sin(time * 4.2) * 4);
  }
}

function drawTower(ctx, state, tower, time) {
  const baseY = Math.max(0, terrainHeight(state.world, tower.x, tower.z));
  const base = project(state, tower.x, baseY, tower.z);
  const top = project(state, tower.x, baseY + tower.height, tower.z);
  if (!base || !top) return;
  const wBase = Math.max(2, 6.4 * base.scale);
  const wTop = Math.max(1.5, 4.2 * top.scale);
  if (base.sx < -80 || base.sx > W + 80) return;
  // Striped shaft.
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands;
    const y0 = lerp(base.sy, top.sy, t0), y1 = lerp(base.sy, top.sy, t1);
    const w0 = lerp(wBase, wTop, t0), w1 = lerp(wBase, wTop, t1);
    ctx.beginPath();
    ctx.moveTo(base.sx - w0, y0);
    ctx.lineTo(base.sx + w0, y0);
    ctx.lineTo(base.sx + w1, y1);
    ctx.lineTo(base.sx - w1, y1);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#f2ead8' : '#d94f30';
    ctx.fill();
  }
  // Lamp room, roof and a slowly sweeping beam.
  ctx.fillStyle = '#2e2a33';
  ctx.fillRect(top.sx - wTop * 1.25, top.sy - wTop * 1.5, wTop * 2.5, wTop * 1.5);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(top.sx, top.sy - wTop * 0.75, wTop * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(top.sx - wTop * 1.6, top.sy - wTop * 1.5);
  ctx.lineTo(top.sx, top.sy - wTop * 2.7);
  ctx.lineTo(top.sx + wTop * 1.6, top.sy - wTop * 1.5);
  ctx.closePath();
  ctx.fillStyle = '#b8432c';
  ctx.fill();
  const beamA = time * 0.7 + tower.x * 0.01;
  const beamLen = 150 * top.scale;
  ctx.beginPath();
  ctx.moveTo(top.sx, top.sy - wTop * 0.75);
  ctx.lineTo(top.sx + Math.cos(beamA) * beamLen, top.sy - wTop * 0.75 + Math.sin(beamA) * beamLen * 0.24);
  ctx.lineTo(top.sx + Math.cos(beamA) * beamLen, top.sy - wTop * 0.75 + Math.sin(beamA) * beamLen * 0.24 + beamLen * 0.10);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,225,150,0.16)';
  ctx.fill();
}

function drawParcel(ctx, state, parcel, time) {
  const p = project(state, parcel.x, parcel.y, parcel.z);
  if (!p) return;
  const s = Math.min(p.scale, 1.45);
  if (s < 0.06 || p.sx < -60 || p.sx > W + 60) return;
  const bobY = Math.sin(time * 1.6 + parcel.bob) * 3 * s;
  const cy = p.sy + bobY;
  // Striped balloon.
  const br = 9 * s;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(p.sx + i * br * 0.36, cy - 16 * s, br * 0.42, br * 1.05, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#ff5964' : '#fff3d6';
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60,40,30,0.7)';
  ctx.lineWidth = Math.max(1, 1.2 * s);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(p.sx + dir * br * 0.7, cy - 8 * s);
    ctx.lineTo(p.sx + dir * 5 * s, cy + 3 * s);
    ctx.stroke();
  }
  // The parcel crate with a gold star.
  const cw = 13 * s, ch = 11 * s;
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(p.sx - cw / 2, cy + 3 * s, cw, ch);
  ctx.strokeStyle = '#8a5a2c';
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.strokeRect(p.sx - cw / 2, cy + 3 * s, cw, ch);
  ctx.beginPath();
  ctx.moveTo(p.sx, cy + 3 * s);
  ctx.lineTo(p.sx, cy + 3 * s + ch);
  ctx.moveTo(p.sx - cw / 2, cy + 3 * s + ch / 2);
  ctx.lineTo(p.sx + cw / 2, cy + 3 * s + ch / 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = `${Math.round(11 * s)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('★', p.sx, cy + 3 * s + ch * 0.72);
}

function drawFlock(ctx, state, flock, time) {
  const dir = flock.vx >= 0 ? 1 : -1;
  for (let i = 0; i < 7; i++) {
    const rank = Math.ceil(i / 2);
    const side = i === 0 ? 0 : (i % 2 === 1 ? -1 : 1);
    const bx = flock.x - dir * rank * 9;
    const by = flock.y + Math.sin(time * 2.4 + flock.phase + i) * 1.6;
    const bz = flock.z + side * rank * 11;
    const p = project(state, bx, by, bz);
    if (!p || p.scale < 0.05) continue;
    const s = Math.min(p.scale, 1.1);
    const flap = Math.sin(time * 11 + flock.phase + i * 0.9) * 5 * s;
    ctx.strokeStyle = 'rgba(38,30,52,0.9)';
    ctx.lineWidth = Math.max(1, 2.4 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.sx - 8 * s, p.sy - flap);
    ctx.quadraticCurveTo(p.sx - 3 * s, p.sy + 2 * s, p.sx, p.sy);
    ctx.quadraticCurveTo(p.sx + 3 * s, p.sy + 2 * s, p.sx + 8 * s, p.sy - flap);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, 3.4 * s, 1.8 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(58,46,74,0.95)';
    ctx.fill();
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const p = project(state, pt.x, pt.y, pt.z);
    if (!p) continue;
    const life01 = pt.life / pt.maxLife;
    ctx.globalAlpha = clamp(life01, 0, 1) * pt.alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, Math.max(1, pt.size * p.scale * (1.6 - life01)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The full 3D-ish scene behind every screen (menus fly on autopilot).
export function drawScene(ctx, state, time) {
  drawSky(ctx, state, time);
  drawClouds(ctx, state);
  drawTerrain(ctx, state);

  const drawables = [];
  state.world.rings.forEach((ring, i) => {
    const p = project(state, ring.x, ring.y, ring.z);
    if (p) drawables.push({ fwd: p.fwd, draw: () => drawRing(ctx, state, ring, i === state.nextRing, time) });
  });
  for (const tower of state.world.towers) {
    const p = project(state, tower.x, tower.height, tower.z);
    if (p) drawables.push({ fwd: p.fwd, draw: () => drawTower(ctx, state, tower, time) });
  }
  for (const parcel of state.world.parcels) {
    if (parcel.taken) continue;
    const p = project(state, parcel.x, parcel.y, parcel.z);
    if (p) drawables.push({ fwd: p.fwd, draw: () => drawParcel(ctx, state, parcel, time) });
  }
  for (const flock of state.world.flocks) {
    const p = project(state, flock.x, flock.y, flock.z);
    if (p) drawables.push({ fwd: p.fwd, draw: () => drawFlock(ctx, state, flock, time) });
  }
  drawables.sort((a, b) => b.fwd - a.fwd);
  for (const d of drawables) d.draw();

  drawParticles(ctx, state);

  // Plane shadow racing over the water below.
  const groundH = Math.max(0, terrainHeight(state.world, state.plane.x, state.plane.z));
  const shadow = project(state, state.plane.x, groundH, state.plane.z + 26);
  if (shadow && state.plane.y - groundH < 130) {
    ctx.fillStyle = 'rgba(20,24,48,0.28)';
    ctx.beginPath();
    ctx.ellipse(shadow.sx, shadow.sy, 120 * shadow.scale, 20 * shadow.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
  drawAircraft(
    ctx, CX + state.plane.roll * 46 + shakeX, 512 + shakeY,
    0.94, state.plane.roll * 0.85, state.plane.pitchVis,
    state.propAngle, state.plane.throttle, time,
  );

  // Boost speed streaks at the frame edges.
  if (state.plane.throttle > 0.82 && state.screen === 'flying') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + time * 0.7;
      const r0 = 430 + ((time * 900 + i * 137) % 220);
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * r0, 360 + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(CX + Math.cos(a) * (r0 + 54), 360 + Math.sin(a) * (r0 + 54) * 0.62);
      ctx.stroke();
    }
  }

  // Warm vignette to seat the frame.
  const vig = ctx.createRadialGradient(CX, 360, 420, CX, 360, 880);
  vig.addColorStop(0, 'rgba(20,8,36,0)');
  vig.addColorStop(1, 'rgba(20,8,36,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}
