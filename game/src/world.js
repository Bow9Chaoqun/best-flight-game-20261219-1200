// The archipelago: island heightfield, delivery rings, parcel buoys,
// lighthouse towers, bird flocks and drifting clouds for one leg.

import { makeRng, clamp } from './config.js';

const RING_SPACING = 270;

// Smooth value-noise from a hash of integer lattice points.
function lattice(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = lattice(ix, iz), b = lattice(ix + 1, iz);
  const c = lattice(ix, iz + 1), d = lattice(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// Build everything one leg needs. The route wanders in a gentle S-curve
// so the pilot must bank, and islands crowd the edges of the course.
export function buildLeg(leg) {
  const rng = makeRng(leg.seed);
  const rings = [];
  let x = 0;
  for (let i = 0; i < leg.rings; i++) {
    const z = 340 + i * RING_SPACING;
    x += (rng() - 0.5) * 190;
    x = clamp(x, -260, 260);
    const y = 52 + rng() * 62;
    rings.push({ x, y, z, done: false, missed: false, pulse: rng() * 6.28 });
  }
  const routeEnd = rings[rings.length - 1].z + 420;

  // Islands: big cones either side of the route plus a few low islets.
  const islands = [];
  for (let z = -160; z < routeEnd + 700; z += 150 + rng() * 170) {
    const side = rng() < 0.5 ? -1 : 1;
    islands.push({
      x: side * (210 + rng() * 420), z: z + rng() * 90,
      radius: 190 + rng() * 260, height: 34 + rng() * 78,
    });
    if (rng() < 0.55) {
      islands.push({
        x: -side * (300 + rng() * 520), z: z + 120 + rng() * 160,
        radius: 240 + rng() * 340, height: 26 + rng() * 60,
      });
    }
    if (rng() < 0.4) { // low islet near the course, a flying hazard
      islands.push({
        x: (rng() - 0.5) * 340, z: z + 200 + rng() * 200,
        radius: 90 + rng() * 90, height: 12 + rng() * 18,
      });
    }
  }

  // Parcels float on balloon buoys just off the racing line.
  const parcels = [];
  for (let i = 0; i < leg.parcels; i++) {
    const ring = rings[Math.floor(rng() * rings.length)];
    parcels.push({
      x: ring.x + (rng() - 0.5) * 150, y: clamp(ring.y + (rng() - 0.5) * 46, 30, 140),
      z: ring.z + 90 + rng() * 130, taken: false, bob: rng() * 6.28,
    });
  }

  // Striped lighthouse towers guarding the gaps between rings.
  const towers = [];
  for (let i = 0; i < leg.towers; i++) {
    const ring = rings[Math.floor(rng() * rings.length)];
    towers.push({
      x: ring.x + (rng() < 0.5 ? -1 : 1) * (66 + rng() * 90),
      z: ring.z + 110 + rng() * 120,
      height: 58 + rng() * 46, warned: false,
    });
  }

  // Bird flocks cross the course at ring height.
  const flocks = [];
  for (let i = 0; i < leg.flocks; i++) {
    const ring = rings[Math.floor(rng() * rings.length)];
    flocks.push({
      x: ring.x + (rng() - 0.5) * 420, y: clamp(ring.y + (rng() - 0.5) * 30, 36, 130),
      z: ring.z + 60 + rng() * 160,
      vx: (rng() < 0.5 ? -1 : 1) * (9 + rng() * 7), phase: rng() * 6.28,
    });
  }

  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rng() - 0.5) * 2600, y: 185 + rng() * 140,
      z: rng() * (routeEnd + 900), scale: 60 + rng() * 130, drift: 1.5 + rng() * 3,
    });
  }

  return { rings, parcels, towers, flocks, clouds, islands, routeEnd };
}

// Terrain height at a world point: island cones roughened by noise,
// below zero means open sea.
export function terrainHeight(world, x, z) {
  let h = -14;
  for (const isle of world.islands) {
    const dx = x - isle.x, dz = z - isle.z;
    const d2 = dx * dx + dz * dz;
    const r2 = isle.radius * isle.radius;
    if (d2 < r2) {
      const t = 1 - Math.sqrt(d2) / isle.radius;
      const cone = isle.height * t * t * (3 - 2 * t);
      if (cone - 14 > h) h = cone - 14;
    }
  }
  if (h > -6) {
    h += (valueNoise(x / 90, z / 90) - 0.5) * 16 * clamp((h + 6) / 30, 0, 1);
    h += (valueNoise(x / 26, z / 26) - 0.5) * 4;
  }
  return h;
}

// Advance the living parts of the world (birds, clouds, parcel bobbing).
export function updateWorld(world, dt, time) {
  for (const flock of world.flocks) {
    flock.x += flock.vx * dt;
    if (flock.x > 900) flock.vx = -Math.abs(flock.vx);
    if (flock.x < -900) flock.vx = Math.abs(flock.vx);
  }
  for (const cloud of world.clouds) cloud.x += cloud.drift * dt;
  for (const parcel of world.parcels) {
    if (!parcel.taken) parcel.y += Math.sin(time * 1.6 + parcel.bob) * dt * 2.2;
  }
}
