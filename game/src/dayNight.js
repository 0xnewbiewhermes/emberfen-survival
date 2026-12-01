// Continuous Day-Night cycle controlling ambient lighting, shadow geometry, chill, and night threats.

import { WORLD_CONFIG } from './config.js';

export function createDayNightCycle(initialDay = 1, initialProgress = 0.24) {
  return {
    day: initialDay,
    progress: initialProgress, // 0.0 = midnight, 0.25 = morning, 0.5 = noon, 0.74 = dusk, 0.88 = deep night
    totalSeconds: initialProgress * WORLD_CONFIG.dayDurationSec,
  };
}

export function updateDayNightCycle(cycle, dt) {
  cycle.totalSeconds += dt;
  const step = dt / WORLD_CONFIG.dayDurationSec;
  cycle.progress += step;
  if (cycle.progress >= 1) {
    cycle.progress -= 1;
    cycle.day += 1;
    return true; // New dawn cycle rollover
  }
  return false;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

const KEYFRAMES = [
  { p: 0.0, label: 'MIDNIGHT', darkness: 0.84, tint: [10, 17, 34], chill: 7.4, threat: 1.0, shadowLen: 0.9 },
  { p: 0.16, label: 'DAWN', darkness: 0.44, tint: [56, 46, 72], chill: 3.6, threat: 0.3, shadowLen: 1.35 },
  { p: 0.28, label: 'MORNING', darkness: 0.08, tint: [248, 224, 178], chill: 0.4, threat: 0.0, shadowLen: 0.95 },
  { p: 0.48, label: 'NOON', darkness: 0.03, tint: [255, 246, 220], chill: 0.0, threat: 0.0, shadowLen: 0.55 },
  { p: 0.66, label: 'AFTERNOON', darkness: 0.22, tint: [215, 138, 72], chill: 1.4, threat: 0.15, shadowLen: 1.15 },
  { p: 0.77, label: 'DUSK', darkness: 0.62, tint: [32, 26, 62], chill: 4.9, threat: 0.78, shadowLen: 1.45 },
  { p: 0.88, label: 'NIGHTFALL', darkness: 0.82, tint: [12, 20, 42], chill: 7.2, threat: 1.0, shadowLen: 1.0 },
  { p: 1.0, label: 'MIDNIGHT', darkness: 0.84, tint: [10, 17, 34], chill: 7.4, threat: 1.0, shadowLen: 0.9 },
];

export function getPhaseProfile(cycle) {
  const p = ((cycle.progress % 1) + 1) % 1;
  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (p >= KEYFRAMES[i].p && p <= KEYFRAMES[i + 1].p) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.p - k0.p);
  const t = (p - k0.p) / span;
  const smooth = t * t * (3 - 2 * t);
  const tint = lerpColor(k0.tint, k1.tint, smooth);
  const darkness = lerp(k0.darkness, k1.darkness, smooth);
  const chill = lerp(k0.chill, k1.chill, smooth);
  const threat = lerp(k0.threat, k1.threat, smooth);
  const shadowLen = lerp(k0.shadowLen, k1.shadowLen, smooth);
  const sunAngle = (p - 0.25) * Math.PI * 2;
  const isNight = p < 0.17 || p > 0.74;
  const isDusk = p >= 0.70 && p <= 0.83;

  return {
    day: cycle.day,
    progress: p,
    label: t < 0.5 ? k0.label : k1.label,
    darkness,
    ambientRgb: tint,
    chillRate: chill,
    threatLevel: threat,
    shadowLength: shadowLen,
    shadowDx: Math.cos(sunAngle + 0.6) * shadowLen,
    shadowDy: Math.sin(sunAngle + 0.6) * 0.45 * shadowLen + 0.35,
    isNight,
    isDusk,
  };
}
