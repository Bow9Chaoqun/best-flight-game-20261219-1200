// Emberwing Courier — route table, palettes and tuning constants.
// One courier plane, three legs across a sunset archipelago: thread the
// glowing delivery rings, snatch floating parcels, mind fuel and hull.

export const VIEW = { width: 1280, height: 720, focal: 620, horizon: 318 };

export const PLANE = {
  cruiseSpeed: 46,      // world units per second at neutral throttle
  minSpeed: 22,
  maxSpeed: 86,
  turnRate: 0.62,       // radians per second at full bank
  climbRate: 26,        // altitude units per second at full pitch
  startAltitude: 64,
  ceiling: 190,
  ringRadius: 17,
};

export const LEGS = [
  {
    name: 'Leg 1 · Dawn Islands',
    brief: 'Warm up over the lagoon. Thread 6 rings, grab parcels.',
    rings: 6, parcels: 5, towers: 5, flocks: 2,
    fuel: 100, fuelBurn: 0.55, ringScore: 300, seed: 1907,
    palette: {
      skyTop: '#2e5aa8', skyMid: '#7fb2e0', skyLow: '#ffd9a0',
      sun: '#fff3c4', sunY: 150, sea: '#1e8299', seaDeep: '#1a7690',
      sand: '#eed9a4', grass: '#5da75c', grassDark: '#549a54',
      rock: '#8a7a68', snow: '#f4f7fa', fog: 'rgba(255,217,160,',
    },
  },
  {
    name: 'Leg 2 · Ember Canyon',
    brief: 'The canyon narrows. 8 rings between the spires.',
    rings: 8, parcels: 6, towers: 9, flocks: 4,
    fuel: 100, fuelBurn: 0.72, ringScore: 400, seed: 4711,
    palette: {
      skyTop: '#4a2a7a', skyMid: '#c65d7b', skyLow: '#ffb26b',
      sun: '#ffe9b0', sunY: 210, sea: '#7a4a72', seaDeep: '#71446c',
      sand: '#e8b07e', grass: '#b5724a', grassDark: '#a86944',
      rock: '#7c4a3a', snow: '#f7d9c0', fog: 'rgba(255,178,107,',
    },
  },
  {
    name: 'Leg 3 · Dusk Delivery',
    brief: 'Last light, thin fuel. 10 rings and bring her home.',
    rings: 10, parcels: 7, towers: 12, flocks: 6,
    fuel: 92, fuelBurn: 0.88, ringScore: 550, seed: 9021,
    palette: {
      skyTop: '#1c1440', skyMid: '#5e2a72', skyLow: '#ff8a5c',
      sun: '#ffd9a0', sunY: 268, sea: '#2a3a72', seaDeep: '#26356a',
      sand: '#c99a72', grass: '#4a6a58', grassDark: '#436252',
      rock: '#5c4a5e', snow: '#e8d9f0', fog: 'rgba(255,138,92,',
    },
  },
];

export const SCORES = {
  parcel: 150,
  nearMiss: 75,
  legBonus: 1000,
  fuelBonusPerUnit: 8,
  hullBonusPerUnit: 6,
  timeParPerRing: 26,
};

// Deterministic PRNG so every pilot flies the same archipelago.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

// Shortest signed angle from a to b, in (-PI, PI].
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
