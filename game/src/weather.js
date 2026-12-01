// Dynamic peat-fen weather system: Clear skies, Fen Mist, Drizzle, and Tempest Storm.

const WEATHER_PROFILES = {
  clear: {
    id: 'clear',
    label: 'CLEAR',
    rainRate: 0,
    mistAlpha: 0.08,
    chillPenalty: 0,
    fuelBurnMult: 1.0,
    windX: 16,
    windY: 4,
    darknessBoost: 0,
  },
  mist: {
    id: 'mist',
    label: 'FEN MIST',
    rainRate: 0.08,
    mistAlpha: 0.24,
    chillPenalty: 1.3,
    fuelBurnMult: 1.08,
    windX: 28,
    windY: 8,
    darknessBoost: 0.05,
  },
  drizzle: {
    id: 'drizzle',
    label: 'DRIZZLE',
    rainRate: 0.45,
    mistAlpha: 0.20,
    chillPenalty: 2.6,
    fuelBurnMult: 1.25,
    windX: -72,
    windY: 18,
    darknessBoost: 0.08,
  },
  storm: {
    id: 'storm',
    label: 'TEMPEST',
    rainRate: 1.0,
    mistAlpha: 0.30,
    chillPenalty: 4.8,
    fuelBurnMult: 1.55,
    windX: -145,
    windY: 36,
    darknessBoost: 0.14,
  },
};

export function createWeatherSystem(initialKind = 'clear') {
  return {
    kind: initialKind,
    timer: 38,
    intensity: initialKind === 'clear' ? 0 : 1,
    lightningFlash: 0,
    mistOffset: 0,
    drops: Array.from({ length: 170 }, (_, i) => ({
      x: ((i * 197) % 1280),
      y: ((i * 313) % 800),
      len: 14 + (i % 12),
      speed: 520 + (i % 7) * 65,
    })),
  };
}

export function setWeatherKind(weather, kind) {
  if (!WEATHER_PROFILES[kind]) return;
  weather.kind = kind;
  weather.timer = 45;
  weather.lightningFlash = kind === 'storm' ? 0.18 : 0;
}

export function updateWeatherSystem(weather, dt, dayPhase, rng) {
  weather.timer -= dt;
  weather.mistOffset += dt * 18;
  if (weather.lightningFlash > 0) {
    weather.lightningFlash = Math.max(0, weather.lightningFlash - dt * 2.4);
  }

  if (weather.timer <= 0) {
    const roll = rng();
    if (dayPhase.isNight) {
      weather.kind = roll < 0.22 ? 'clear' : roll < 0.52 ? 'mist' : roll < 0.80 ? 'drizzle' : 'storm';
    } else {
      weather.kind = roll < 0.48 ? 'clear' : roll < 0.78 ? 'mist' : roll < 0.94 ? 'drizzle' : 'storm';
    }
    weather.timer = 32 + rng() * 34;
  }

  const profile = WEATHER_PROFILES[weather.kind];
  if (weather.kind === 'storm' && rng() < dt * 0.12) {
    weather.lightningFlash = 0.55;
  }

  if (profile.rainRate > 0) {
    const w = 1280;
    const h = 800;
    for (let i = 0; i < weather.drops.length; i++) {
      const d = weather.drops[i];
      d.x += profile.windX * dt * 2.2;
      d.y += d.speed * dt;
      if (d.y > h + 20) {
        d.y = -20;
        d.x = rng() * (w + 260) - 80;
      }
      if (d.x < -80) d.x += w + 160;
    }
  }
}

export function getWeatherProfile(weather) {
  return WEATHER_PROFILES[weather.kind] ?? WEATHER_PROFILES.clear;
}
