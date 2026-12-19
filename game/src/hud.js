// Instruments and screens: compass tape, speed and altitude dials,
// fuel and hull bars, route minimap, score panels, and the menu /
// pause / leg-complete / settlement overlays drawn over the scene.

import { VIEW, LEGS, clamp } from './config.js';
import { project } from './render.js';

const W = VIEW.width, H = VIEW.height, CX = W / 2;
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(18,14,42,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawCompass(ctx, state) {
  const headingDeg = ((state.plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  panel(ctx, CX - 190, 14, 380, 44, 12);
  const cardinals = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(CX - 182, 18, 292, 36, 9);
  ctx.clip();
  for (let d = -60; d <= 60; d += 15) {
    const deg = Math.round((headingDeg + d) / 15) * 15;
    const off = (deg - headingDeg) * 3.0;
    const norm = ((deg % 360) + 360) % 360;
    const x = CX + off;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = norm % 45 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 46);
    ctx.lineTo(x, norm % 45 === 0 ? 34 : 40);
    ctx.stroke();
    if (cardinals[norm]) {
      label(ctx, cardinals[norm], x, 32, norm % 90 === 0 ? 17 : 12,
        norm === 0 ? '#ffd166' : '#ffffff', 'center');
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(CX - 8, 58);
  ctx.lineTo(CX + 8, 58);
  ctx.lineTo(CX, 48);
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  label(ctx, `${String(Math.round(headingDeg)).padStart(3, '0')}°`, CX + 158, 43, 17, '#ffd166', 'center');
}

function drawDial(ctx, x, y, r, value01, title, readout, dangerBelow) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,18,40,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
  for (let i = 0; i <= 10; i++) {
    const a = start + sweep * (i / 10);
    const inner = i % 5 === 0 ? r - 13 : r - 8;
    ctx.strokeStyle = i / 10 < dangerBelow ? '#ff5964' : 'rgba(255,255,255,0.8)';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const na = start + sweep * clamp(value01, 0, 1);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(na) * 10, y - Math.sin(na) * 10);
  ctx.lineTo(x + Math.cos(na) * (r - 14), y + Math.sin(na) * (r - 14));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#f4c95d';
  ctx.fill();
  label(ctx, title, x, y + r * 0.52, 11, 'rgba(255,255,255,0.75)', 'center');
  label(ctx, readout, x, y + r + 19, 16, '#ffffff', 'center');
}

function drawBar(ctx, x, y, w, title, value01, color, warn) {
  label(ctx, title, x, y - 6, 12, 'rgba(255,255,255,0.85)');
  ctx.beginPath();
  ctx.roundRect(x, y, w, 13, 6);
  ctx.fillStyle = 'rgba(10,10,28,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const fillW = Math.max(0, (w - 4) * clamp(value01, 0, 1));
  if (fillW > 2) {
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, fillW, 9, 4);
    ctx.fillStyle = warn ? '#ff5964' : color;
    ctx.fill();
  }
}

function drawMinimap(ctx, state) {
  const x = W - 216, y = H - 196, w = 192, h = 172;
  panel(ctx, x, y, w, h, 14);
  label(ctx, 'ROUTE', x + 14, y + 24, 12, 'rgba(255,255,255,0.8)');
  const rings = state.world.rings;
  const maxZ = state.world.routeEnd;
  const toMap = (wx, wz) => [
    x + w / 2 + clamp(wx / 620, -0.46, 0.46) * w,
    y + h - 16 - clamp(wz / maxZ, 0, 1) * (h - 48),
  ];
  ctx.strokeStyle = 'rgba(143,232,236,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  const [sx0, sy0] = toMap(0, 0);
  ctx.moveTo(sx0, sy0);
  for (const ring of rings) {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.lineTo(mx, my);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  rings.forEach((ring, i) => {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.beginPath();
    ctx.arc(mx, my, i === state.nextRing ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = ring.done ? '#7fe0a0' : i === state.nextRing ? '#ffd166' : 'rgba(143,232,236,0.9)';
    ctx.fill();
    if (i === state.nextRing) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  });
  for (const parcel of state.world.parcels) {
    if (parcel.taken) continue;
    const [mx, my] = toMap(parcel.x, parcel.z);
    ctx.fillStyle = '#ff8fa3';
    ctx.fillRect(mx - 3, my - 3, 6, 6);
  }
  const [px, py] = toMap(state.plane.x, state.plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(6.5, 7);
  ctx.lineTo(0, 3.4);
  ctx.lineTo(-6.5, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#e85d3d';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawNextRingMarker(ctx, state, time) {
  const ring = state.world.rings[state.nextRing];
  if (!ring) return;
  const p = project(state, ring.x, ring.y, ring.z);
  const dx = ring.x - state.plane.x, dz = ring.z - state.plane.z;
  const dist = Math.round(Math.hypot(dx, dz));
  if (p && p.sx > 40 && p.sx < W - 40 && p.sy > 70 && p.sy < H - 60) {
    label(ctx, `${dist} m`, p.sx, p.sy + 17 * p.scale + 24, 15, '#ffffff', 'center');
    return;
  }
  // Off-screen: clamp an arrow to the frame edge pointing at the ring.
  const bearing = Math.atan2(dx, dz);
  let rel = bearing - state.plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const ex = clamp(CX + Math.sin(rel) * 560, 56, W - 56);
  const ey = clamp(330 - Math.cos(rel) * 60, 96, H - 120);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(rel);
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 10);
  ctx.lineTo(0, 4);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.restore();
  label(ctx, `${dist} m`, ex, ey + 32, 14, '#ffffff', 'center');
}

export function drawHud(ctx, state, time) {
  drawCompass(ctx, state);

  // Score block, top left.
  panel(ctx, 18, 14, 248, 96, 14);
  label(ctx, 'SCORE', 36, 40, 12, 'rgba(255,255,255,0.75)');
  label(ctx, state.score.toLocaleString('en-US'), 36, 74, 34, '#ffd166');
  if (state.combo > 1) {
    label(ctx, `COMBO ×${state.combo}`, 36, 98, 15, '#8fe8ec');
  } else {
    label(ctx, `BEST ${Math.max(state.best, state.score).toLocaleString('en-US')}`, 36, 98, 13, 'rgba(255,255,255,0.65)');
  }

  // Leg progress, top right.
  panel(ctx, W - 282, 14, 264, 96, 14);
  label(ctx, state.leg.name.toUpperCase(), W - 264, 40, 14, '#ffffff');
  const total = state.world.rings.length;
  for (let i = 0; i < total; i++) {
    const x = W - 264 + i * 24;
    ctx.beginPath();
    ctx.arc(x + 8, 62, 8, 0, Math.PI * 2);
    ctx.fillStyle = state.world.rings[i].done ? '#7fe0a0'
      : i === state.nextRing ? '#ffd166' : 'rgba(255,255,255,0.28)';
    ctx.fill();
  }
  const mins = Math.floor(state.legTime / 60);
  const secs = Math.floor(state.legTime % 60);
  label(ctx, `RINGS ${state.ringsDone}/${total}   PARCELS ${state.parcelsGot}   ${mins}:${String(secs).padStart(2, '0')}`,
    W - 264, 96, 14, 'rgba(255,255,255,0.88)');

  // Flight dials, bottom left.
  const knots = Math.round(state.plane.speed * 2.15);
  drawDial(ctx, 86, H - 118, 56, state.plane.speed / 92, 'SPEED KT', `${knots}`, 0.24);
  drawDial(ctx, 216, H - 118, 56, state.plane.y / 200, 'ALTITUDE', `${Math.round(state.plane.y * 9)} ft`, 0.10);

  // Fuel and hull, right side above the minimap.
  drawBar(ctx, W - 216, H - 262, 192, `FUEL ${Math.max(0, Math.round(state.fuel))}%`,
    state.fuel / 100, '#ffb26b', state.fuel < 24);
  drawBar(ctx, W - 216, H - 224, 192, `HULL ${Math.max(0, Math.round(state.hull))}%`,
    state.hull / 100, '#7fe0a0', state.hull < 32);

  drawMinimap(ctx, state);
  drawNextRingMarker(ctx, state, time);

  // Centre reticle.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CX, 330, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(CX - 26, 330); ctx.lineTo(CX - 19, 330);
  ctx.moveTo(CX + 19, 330); ctx.lineTo(CX + 26, 330);
  ctx.moveTo(CX, 304); ctx.lineTo(CX, 311);
  ctx.stroke();

  if (state.fuel < 24 && state.fuel > 0 && Math.sin(time * 5) > 0) {
    label(ctx, '⚠ LOW FUEL — BOOST LESS, GLIDE MORE', CX, 108, 19, '#ff8fa3', 'center');
  }
  if (state.messageT > 0 && state.message) {
    const a = clamp(state.messageT, 0, 1);
    ctx.globalAlpha = a;
    label(ctx, state.message, CX, 150, 34, '#ffffff', 'center', 800);
    ctx.globalAlpha = 1;
  }
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.t, 0, 1);
    label(ctx, f.text, f.sx, f.sy, 21, f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;

  label(ctx, '←→ bank · ↑↓ climb/dive · SPACE boost · P pause · M mute',
    24, H - 16, 13, 'rgba(255,255,255,0.62)');
}

function bigPanel(ctx, w, h) {
  const x = CX - w / 2, y = H / 2 - h / 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  ctx.fillStyle = 'rgba(16,12,40,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

export function drawMenu(ctx, state, time) {
  const { x, y } = bigPanel(ctx, 660, 548);
  label(ctx, 'EMBERWING', CX, y + 84, 64, '#ffd166', 'center', 800);
  label(ctx, 'C O U R I E R', CX, y + 124, 30, '#8fe8ec', 'center', 800);
  label(ctx, 'Sunset archipelago parcel run — thread the rings,', CX, y + 160, 17, 'rgba(255,255,255,0.88)', 'center', 500);
  label(ctx, 'snatch the parcels, bring her home before dark.', CX, y + 184, 17, 'rgba(255,255,255,0.88)', 'center', 500);

  LEGS.forEach((leg, i) => {
    const ly = y + 228 + i * 52;
    label(ctx, leg.name, x + 56, ly, 19, '#ffffff');
    label(ctx, leg.brief, x + 56, ly + 23, 14, 'rgba(255,255,255,0.66)', 'left', 500);
    label(ctx, `${leg.rings} rings`, x + 604, ly, 15, '#ffd166', 'right');
  });

  label(ctx, '← → / A D bank      ↑ ↓ / W S climb & dive      SPACE boost', CX, y + 408, 16, '#ffffff', 'center');
  label(ctx, 'Drag mouse to steer · P pause · R restart · M mute', CX, y + 434, 14, 'rgba(255,255,255,0.7)', 'center', 500);

  const pulse = 0.72 + Math.sin(time * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  label(ctx, '▶  PRESS ENTER OR CLICK TO FLY', CX, y + 492, 25, '#7fe0a0', 'center', 800);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    label(ctx, `Best score ${state.best.toLocaleString('en-US')}`, CX, y + 524, 14, 'rgba(255,255,255,0.65)', 'center', 500);
  }
}

export function drawPause(ctx) {
  bigPanel(ctx, 430, 230);
  label(ctx, 'PAUSED', CX, H / 2 - 34, 44, '#ffd166', 'center', 800);
  label(ctx, 'P or Esc to resume · R to restart leg', CX, H / 2 + 12, 17, '#ffffff', 'center', 500);
  label(ctx, 'The sunset waits for no courier… well, just this once.', CX, H / 2 + 44, 14, 'rgba(255,255,255,0.65)', 'center', 500);
}

export function drawLegComplete(ctx, state) {
  const b = state.lastBonus;
  const { y } = bigPanel(ctx, 560, 430);
  label(ctx, 'LEG COMPLETE!', CX, y + 70, 42, '#7fe0a0', 'center', 800);
  label(ctx, state.leg.name, CX, y + 106, 19, '#8fe8ec', 'center');
  const rows = [
    ['Rings threaded', `${state.ringsDone} / ${state.world.rings.length}`],
    ['Parcels collected', `${state.parcelsGot}`],
    ['Leg bonus', `+${b.leg}`],
    ['Fuel bonus', `+${b.fuel}`],
    ['Hull bonus', `+${b.hull}`],
    ['Time bonus', `+${b.time}`],
    ['Score so far', state.score.toLocaleString('en-US')],
  ];
  rows.forEach(([k, v], i) => {
    const ly = y + 152 + i * 34;
    label(ctx, k, CX - 210, ly, 17, 'rgba(255,255,255,0.85)', 'left', 500);
    label(ctx, v, CX + 210, ly, 17, '#ffd166', 'right');
  });
  const next = LEGS[state.legIndex + 1];
  if (next) label(ctx, `Next: ${next.name} — ${next.brief}`, CX, y + 402, 14, 'rgba(255,255,255,0.75)', 'center', 500);
}

export function drawSettlement(ctx, state) {
  const won = state.screen === 'victory';
  const { y } = bigPanel(ctx, 600, 500);
  label(ctx, won ? 'DELIVERY COMPLETE!' : 'DOWN IN THE LAGOON', CX, y + 72, 40,
    won ? '#ffd166' : '#ff8fa3', 'center', 800);
  label(ctx, won ? 'Every parcel home before dark. The archipelago salutes you.'
    : state.endReason, CX, y + 108, 16, 'rgba(255,255,255,0.88)', 'center', 500);

  const grade = state.score >= 15000 ? 'S' : state.score >= 11000 ? 'A'
    : state.score >= 7500 ? 'B' : state.score >= 4000 ? 'C' : 'D';
  ctx.beginPath();
  ctx.arc(CX, y + 196, 54, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,209,102,0.16)';
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  label(ctx, grade, CX, y + 220, 64, '#ffd166', 'center', 800);
  label(ctx, 'PILOT GRADE', CX, y + 276, 12, 'rgba(255,255,255,0.7)', 'center');

  const rows = [
    ['Final score', state.score.toLocaleString('en-US')],
    ['Best score', Math.max(state.best, state.score).toLocaleString('en-US')],
    ['Rings threaded', `${state.totalRings}`],
    ['Parcels delivered', `${state.totalParcels}`],
    ['Best combo', `×${state.bestCombo}`],
  ];
  rows.forEach(([k, v], i) => {
    const ly = y + 318 + i * 32;
    label(ctx, k, CX - 200, ly, 16, 'rgba(255,255,255,0.85)', 'left', 500);
    label(ctx, v, CX + 200, ly, 16, '#ffffff', 'right');
  });
  label(ctx, 'PRESS ENTER TO FLY AGAIN', CX, y + 478, 19, '#7fe0a0', 'center', 800);
}
