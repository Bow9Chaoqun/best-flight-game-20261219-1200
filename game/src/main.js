// Emberwing Courier — game state and flight loop.
// Bank to turn, pitch to climb, boost to hurry; thread every glowing
// ring in order, collect parcel balloons, and watch fuel and hull.

import { LEGS, PLANE, SCORES, clamp, lerp, angleDelta } from './config.js';
import { buildLeg, terrainHeight, updateWorld } from './world.js';
import { drawScene, project } from './render.js';
import { drawHud, drawMenu, drawPause, drawLegComplete, drawSettlement } from './hud.js';
import { Input } from './input.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new FlightAudio();

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', fitStage);
fitStage();

const state = {
  screen: 'menu', // menu | flying | paused | legcomplete | victory | gameover
  legIndex: 0,
  leg: LEGS[0],
  world: buildLeg(LEGS[0]),
  plane: freshPlane(),
  score: 0, best: Number(localStorage.getItem('emberwing-best') || 0),
  combo: 0, bestCombo: 0,
  fuel: 100, hull: 100,
  nextRing: 0, ringsDone: 0, parcelsGot: 0,
  totalRings: 0, totalParcels: 0,
  legTime: 0, message: '', messageT: 0,
  particles: [], floaters: [], shake: 0, propAngle: 0,
  lastBonus: { leg: 0, fuel: 0, hull: 0, time: 0 },
  endReason: '', hurtCooldown: 0, warnT: 0,
};

function freshPlane() {
  return {
    x: 0, y: PLANE.startAltitude, z: -40,
    heading: 0, speed: PLANE.cruiseSpeed,
    roll: 0, pitchVis: 0, throttle: 0.45,
  };
}

function startLeg(index, keepScore) {
  state.legIndex = index;
  state.leg = LEGS[index];
  state.world = buildLeg(state.leg);
  state.plane = freshPlane();
  // Aim the nose at the first ring so the run opens on a clear target.
  const first = state.world.rings[0];
  state.plane.heading = Math.atan2(first.x - state.plane.x, first.z - state.plane.z);
  state.plane.y = clamp(first.y, 44, 96);
  if (!keepScore) {
    state.score = 0;
    state.totalRings = 0;
    state.totalParcels = 0;
    state.bestCombo = 0;
  }
  state.combo = 0;
  state.fuel = state.leg.fuel;
  state.hull = 100;
  state.nextRing = 0;
  state.ringsDone = 0;
  state.parcelsGot = 0;
  state.legTime = 0;
  state.particles = [];
  state.floaters = [];
  state.shake = 0;
  state.hurtCooldown = 0;
  say(state.leg.name, 2.6);
  state.screen = 'flying';
}

function say(text, seconds = 1.8) {
  state.message = text;
  state.messageT = seconds;
}

function burst(x, y, z, color, count = 22, size = 5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 8 + Math.random() * 22;
    state.particles.push({
      x, y, z,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 + 4, vz: (Math.random() - 0.5) * 16,
      life: 0.9, maxLife: 0.9, size: size * (0.6 + Math.random() * 0.8),
      color, alpha: 0.9,
    });
  }
}

function floater(worldPos, text, color = '#ffd166') {
  const p = project(state, worldPos.x, worldPos.y, worldPos.z);
  state.floaters.push({
    sx: p ? clamp(p.sx, 90, 1190) : 640,
    sy: p ? clamp(p.sy, 90, 620) : 300,
    text, color, t: 1.4,
  });
}

function addScore(points, at, labelText) {
  state.score += points;
  if (at) floater(at, labelText || `+${points}`);
}

function hurt(amount, reason, at) {
  if (state.hurtCooldown > 0 || state.screen !== 'flying') return;
  state.hull -= amount;
  state.hurtCooldown = 1.1;
  state.shake = 1;
  state.combo = 0;
  audio.thud();
  if (at) burst(at.x, at.y, at.z, '#8a8f9e', 16, 6);
  say(reason, 1.6);
  if (state.hull <= 0) endRun(false, 'The Emberwing broke up over the water. The parcels got wet.');
}

function endRun(won, reason) {
  state.screen = won ? 'victory' : 'gameover';
  state.endReason = reason || '';
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem('emberwing-best', String(state.best)); } catch (e) { /* private mode */ }
  }
  audio.setFlight(0, 0, false);
  if (won) audio.fanfare();
}

function completeLeg() {
  const par = state.world.rings.length * SCORES.timeParPerRing;
  const bonus = {
    leg: SCORES.legBonus,
    fuel: Math.round(Math.max(0, state.fuel)) * SCORES.fuelBonusPerUnit,
    hull: Math.round(Math.max(0, state.hull)) * SCORES.hullBonusPerUnit,
    time: Math.max(0, Math.round((par - state.legTime) * 12)),
  };
  state.lastBonus = bonus;
  state.score += bonus.leg + bonus.fuel + bonus.hull + bonus.time;
  state.totalRings += state.ringsDone;
  state.totalParcels += state.parcelsGot;
  audio.fanfare();
  if (state.legIndex >= LEGS.length - 1) {
    endRun(true);
  } else {
    state.screen = 'legcomplete';
  }
}

const input = new Input(canvas, {
  pause() {
    if (state.screen === 'flying') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'flying';
  },
  restart() {
    if (state.screen === 'flying' || state.screen === 'paused' || state.screen === 'gameover') {
      audio.unlock();
      startLeg(state.screen === 'gameover' ? 0 : state.legIndex, state.screen !== 'gameover');
    }
  },
  mute() {
    audio.muted = !audio.muted;
    say(audio.muted ? 'Sound off' : 'Sound on', 1.1);
  },
  confirm() { confirm(); },
  pointer() {
    audio.unlock();
    if (state.screen === 'menu' || state.screen === 'legcomplete'
      || state.screen === 'victory' || state.screen === 'gameover') confirm();
  },
});

function confirm() {
  audio.unlock();
  audio.click();
  if (state.screen === 'menu') startLeg(0, false);
  else if (state.screen === 'legcomplete') startLeg(state.legIndex + 1, true);
  else if (state.screen === 'victory' || state.screen === 'gameover') startLeg(0, false);
}

function updateFlight(dt, time, autopilot) {
  const p = state.plane;
  let axes;
  if (autopilot) {
    // Menu attract mode: gentle S-turns over the lagoon.
    axes = { bank: Math.sin(time * 0.24) * 0.55, pitch: Math.sin(time * 0.4) * 0.25, boost: false, brake: false };
    if (p.z > state.world.routeEnd - 300 || Math.abs(p.x) > 700) {
      state.world = buildLeg(state.leg);
      state.plane = freshPlane();
      return;
    }
  } else {
    axes = input.axes();
  }

  // Bank rolls the plane; a banked plane turns. Pitch trades speed.
  p.roll = lerp(p.roll, axes.bank, 1 - Math.exp(-dt * 5.2));
  p.pitchVis = lerp(p.pitchVis, axes.pitch, 1 - Math.exp(-dt * 4.4));
  const turnAuthority = clamp(p.speed / PLANE.cruiseSpeed, 0.55, 1.25);
  p.heading += p.roll * PLANE.turnRate * turnAuthority * dt;

  const targetThrottle = state.fuel <= 0 ? 0.12
    : axes.boost ? 1 : axes.brake ? 0.16 : 0.45;
  p.throttle = lerp(p.throttle, targetThrottle, 1 - Math.exp(-dt * 2.6));
  const targetSpeed = lerp(PLANE.minSpeed, PLANE.maxSpeed, p.throttle)
    - axes.pitch * 7; // climbing bleeds speed, diving gains it
  p.speed = lerp(p.speed, clamp(targetSpeed, 14, 96), 1 - Math.exp(-dt * 1.15));

  const lift = clamp((p.speed - 20) / 30, 0, 1);
  p.y += axes.pitch * PLANE.climbRate * lift * dt;
  if (p.speed < 26) p.y -= (26 - p.speed) * 0.55 * dt; // stall sink
  p.y = clamp(p.y, 4, PLANE.ceiling);

  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  state.propAngle += dt * (14 + p.throttle * 46);

  if (autopilot) return;

  state.legTime += dt;
  state.fuel -= state.leg.fuelBurn * (0.45 + p.throttle * 1.15) * dt;
  if (state.fuel <= 0) {
    state.fuel = 0;
    if (p.y <= 6) { endRun(false, 'Out of fuel — a gentle splashdown ends the run.'); return; }
  }
  if (state.fuel > 0 && state.fuel < 24) {
    state.warnT -= dt;
    if (state.warnT <= 0) { audio.warning(); state.warnT = 2.4; }
  }
  state.hurtCooldown = Math.max(0, state.hurtCooldown - dt);

  // Exhaust puffs stream from the cowling.
  if (Math.random() < dt * 22) {
    state.particles.push({
      x: p.x - Math.sin(p.heading) * 8, y: p.y - 1.5, z: p.z - Math.cos(p.heading) * 8,
      vx: (Math.random() - 0.5) * 2, vy: 1.5, vz: (Math.random() - 0.5) * 2,
      life: 0.8, maxLife: 0.8, size: 2.6,
      color: state.hull < 40 ? '#555a66' : '#ffffff', alpha: 0.34,
    });
  }

  checkRing();
  checkParcels();
  checkHazards(dt);
}

function checkRing() {
  const p = state.plane;
  const ring = state.world.rings[state.nextRing];
  if (!ring) return;
  const dist = Math.hypot(ring.x - p.x, ring.y - p.y, ring.z - p.z);
  if (dist < PLANE.ringRadius) {
    ring.done = true;
    state.ringsDone += 1;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const points = Math.round(state.leg.ringScore * (1 + (state.combo - 1) * 0.15));
    addScore(points, ring, `+${points}`);
    burst(ring.x, ring.y, ring.z, '#ffd166', 30, 5);
    burst(ring.x, ring.y, ring.z, '#8fe8ec', 16, 4);
    audio.ringChime(state.combo);
    state.nextRing += 1;
    if (state.nextRing >= state.world.rings.length) {
      completeLeg();
    } else {
      say(`Ring ${state.ringsDone}/${state.world.rings.length}!`, 1.4);
    }
    return;
  }
  // Flew well past the ring without threading it: combo lost, ring
  // stays lit behind you — turn back or the leg cannot finish.
  const behind = (ring.x - p.x) * Math.sin(p.heading) + (ring.z - p.z) * Math.cos(p.heading);
  if (behind < -190 && !ring.missed) {
    ring.missed = true;
    state.combo = 0;
    say('Missed the ring — bank around!', 2.0);
    audio.warning();
  }
  if (behind > 0) ring.missed = false;
}

function checkParcels() {
  const p = state.plane;
  for (const parcel of state.world.parcels) {
    if (parcel.taken) continue;
    const dist = Math.hypot(parcel.x - p.x, parcel.y - p.y, parcel.z - p.z);
    if (dist < 19) {
      parcel.taken = true;
      state.parcelsGot += 1;
      state.fuel = Math.min(100, state.fuel + 7);
      addScore(SCORES.parcel, parcel, `PARCEL +${SCORES.parcel}`);
      burst(parcel.x, parcel.y, parcel.z, '#ff8fa3', 20, 4.5);
      audio.parcelPickup();
    }
  }
}

function checkHazards(dt) {
  const p = state.plane;
  const ground = terrainHeight(state.world, p.x, p.z);
  if (p.y < ground + 5) {
    p.y = ground + 9;
    hurt(26, ground > 1 ? 'Clipped the island!' : 'Skimmed the waves!', p);
  }
  for (const tower of state.world.towers) {
    const dx = tower.x - p.x, dz = tower.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 15 && p.y < tower.height + 4) {
      hurt(30, 'Tower strike!', p);
      p.heading += 0.5; // bounce away from the masonry
    } else if (dist < 34 && p.y < tower.height + 10 && !tower.warned) {
      tower.warned = true;
      addScore(SCORES.nearMiss, p, `NEAR MISS +${SCORES.nearMiss}`);
      audio.nearMiss();
    }
    if (dist > 160) tower.warned = false;
  }
  for (const flock of state.world.flocks) {
    const dist = Math.hypot(flock.x - p.x, flock.y - p.y, flock.z - p.z);
    if (dist < 17) hurt(16, 'Bird strike!', p);
  }
}

function updateFx(dt) {
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) {
    f.t -= dt;
    f.sy -= dt * 44;
  }
  state.floaters = state.floaters.filter((f) => f.t > 0);
  state.messageT = Math.max(0, state.messageT - dt);
  state.shake = Math.max(0, state.shake - dt * 2.4);
}

let lastTs = performance.now();
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
  lastTs = ts;
  const time = ts / 1000;

  if (state.screen === 'flying') {
    updateWorld(state.world, dt, time);
    updateFlight(dt, time, false);
    audio.setFlight(state.plane.throttle, state.plane.speed / PLANE.maxSpeed, true);
  } else if (state.screen === 'menu') {
    updateWorld(state.world, dt, time);
    updateFlight(dt, time, true);
  } else if (state.screen === 'legcomplete' || state.screen === 'victory' || state.screen === 'gameover') {
    // Coast onward behind the panel so the last ring falls away astern.
    updateWorld(state.world, dt, time);
    state.plane.x += Math.sin(state.plane.heading) * state.plane.speed * 0.55 * dt;
    state.plane.z += Math.cos(state.plane.heading) * state.plane.speed * 0.55 * dt;
    state.plane.roll = lerp(state.plane.roll, 0, 1 - Math.exp(-dt * 2));
    state.propAngle += dt * 22;
  }
  updateFx(dt);

  drawScene(ctx, state, time);
  if (state.screen === 'flying' || state.screen === 'paused') drawHud(ctx, state, time);
  if (state.screen === 'menu') drawMenu(ctx, state, time);
  else if (state.screen === 'paused') drawPause(ctx);
  else if (state.screen === 'legcomplete') { drawHud(ctx, state, time); drawLegComplete(ctx, state); }
  else if (state.screen === 'victory' || state.screen === 'gameover') drawSettlement(ctx, state);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small read-only handle for automated play-testing and screenshots.
window.__emberwing = {
  get state() {
    const ring = state.world.rings[state.nextRing];
    return {
      screen: state.screen,
      leg: state.legIndex,
      score: state.score,
      fuel: state.fuel,
      hull: state.hull,
      ringsDone: state.ringsDone,
      parcelsGot: state.parcelsGot,
      plane: { ...state.plane },
      nextRing: ring ? { ...ring } : null,
      ringBearingError: ring
        ? angleDelta(state.plane.heading, Math.atan2(ring.x - state.plane.x, ring.z - state.plane.z))
        : null,
    };
  },
};
