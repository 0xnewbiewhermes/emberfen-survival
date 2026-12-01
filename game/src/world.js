// Procedural peat-fen terrain generation, resource node clustering, and harvesting mechanics.

import { WORLD_CONFIG } from './config.js';

export function createSeededRng(seed = 1) {
  let state = (seed >>> 0) || 1337;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function sampleTerrainElevation(x, y, seed = 7) {
  const dx = (x - WORLD_CONFIG.centerX) / (WORLD_CONFIG.width * 0.48);
  const dy = (y - WORLD_CONFIG.centerY) / (WORLD_CONFIG.height * 0.48);
  const centerDist = Math.hypot(dx, dy);

  const coarse = valueNoise2D(x * 0.0024, y * 0.0024, seed);
  const mid = valueNoise2D(x * 0.0056, y * 0.0056, seed + 19);
  const fine = valueNoise2D(x * 0.015, y * 0.015, seed + 47);

  // Guaranteed central meadow highland for camp + scenic winding fen lagoon along south & west margins
  const campMeadow = Math.max(0, 1 - centerDist * 3.1) * 0.56;
  const rx = x - WORLD_CONFIG.centerX;
  const ry = y - WORLD_CONFIG.centerY;
  // Scenic crescent lagoon curving gracefully south-west & south-east of the clearing with smooth ends
  const lagoonCurveY = 232 + Math.sin(rx * 0.0052) * 48;
  const lagoonDist = Math.abs(ry - lagoonCurveY);
  const lagoonSpan = Math.max(0, 1 - Math.pow(Math.abs(rx + 20) / 580, 2));
  const lagoonCarve = lagoonSpan * Math.max(0, 1 - lagoonDist / 116) * 0.50;
  // Secondary northern mire pond
  const northPondDist = Math.hypot(rx + 370, ry + 260);
  const northPondCarve = Math.max(0, 1 - northPondDist / 150) * 0.42;

  const edgeFalloff = Math.max(0, centerDist - 0.78) * 1.45;
  return coarse * 0.54 + mid * 0.30 + fine * 0.16 + campMeadow - lagoonCarve - northPondCarve - edgeFalloff;
}

export function sampleBiome(x, y, seed = 7) {
  const elevation = sampleTerrainElevation(x, y, seed);
  if (elevation < 0.34) return 'deepWater';
  if (elevation < 0.415) return 'shallowFen';
  if (elevation < 0.50) return 'peatMarsh';
  if (elevation < 0.68) return 'mossGlade';
  return 'birchRidge';
}

export function isWaterAt(world, x, y) {
  const biome = sampleBiome(x, y, world.seed);
  return biome === 'deepWater';
}

export function isShallowAt(world, x, y) {
  const biome = sampleBiome(x, y, world.seed);
  return biome === 'shallowFen';
}

export function generateWorld(seed = 7) {
  const rng = createSeededRng(seed);
  const nodes = [];
  const decor = [];
  const pools = [];
  let nextNodeId = 1;

  // Scan coarse grid to catalog reflective mire pools for lily pads and ambient ripples
  for (let gx = 160; gx < WORLD_CONFIG.width - 160; gx += 120) {
    for (let gy = 160; gy < WORLD_CONFIG.height - 160; gy += 120) {
      const biome = sampleBiome(gx, gy, seed);
      if (biome === 'deepWater' || biome === 'shallowFen') {
        if (rng() < 0.55) {
          pools.push({
            x: gx + (rng() - 0.5) * 60,
            y: gy + (rng() - 0.5) * 60,
            radius: 10 + rng() * 14,
            angle: rng() * Math.PI * 2,
            hasBloom: rng() < 0.35,
          });
        }
      }
    }
  }

  function tryAddNode(kind, x, y, minSpacing) {
    if (x < 140 || x > WORLD_CONFIG.width - 140 || y < 140 || y > WORLD_CONFIG.height - 140) return false;
    const biome = sampleBiome(x, y, seed);
    if (biome === 'deepWater') return false;
    if (kind === 'reedClump' && biome !== 'shallowFen' && biome !== 'peatMarsh') return false;
    if (kind !== 'reedClump' && biome === 'shallowFen') return false;

    const distCamp = Math.hypot(x - WORLD_CONFIG.centerX, y - WORLD_CONFIG.centerY);
    if (distCamp < 225) return false;
    // Keep the two elevated waterfall cliff plateaus clear of overlapping trees/boulders
    if (Math.hypot(x - (WORLD_CONFIG.centerX - 310), y - (WORLD_CONFIG.centerY - 196)) < 145) return false;
    if (Math.hypot(x - (WORLD_CONFIG.centerX + 490), y - (WORLD_CONFIG.centerY - 40)) < 145) return false;

    for (let i = 0; i < nodes.length; i++) {
      const other = nodes[i];
      if (Math.hypot(other.x - x, other.y - y) < minSpacing) return false;
    }

    const specs = {
      bogBirch: { radius: 24, maxHp: 75, resource: 'timber', amount: 3, secondary: 'reed', secChance: 0.25 },
      fenWillow: { radius: 25, maxHp: 70, resource: 'timber', amount: 3, secondary: 'reed', secChance: 0.65 },
      amberPine: { radius: 24, maxHp: 85, resource: 'timber', amount: 4, secondary: 'ember', secChance: 0.35 },
      basaltOutcrop: { radius: 26, maxHp: 90, resource: 'flint', amount: 3, secondary: 'ember', secChance: 0.2 },
      glowberryBush: { radius: 18, maxHp: 35, resource: 'berries', amount: 3, secondary: null, secChance: 0 },
      reedClump: { radius: 17, maxHp: 30, resource: 'reed', amount: 3, secondary: null, secChance: 0 },
      emberVent: { radius: 22, maxHp: 100, resource: 'ember', amount: 2, secondary: 'flint', secChance: 0.5 },
    };
    const spec = specs[kind];
    if (kind === 'fenWillow' && biome !== 'peatMarsh' && biome !== 'mossGlade') return false;
    if (kind === 'amberPine' && biome !== 'birchRidge' && biome !== 'mossGlade') return false;
    nodes.push({
      id: nextNodeId++,
      kind,
      x,
      y,
      radius: spec.radius,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      resource: spec.resource,
      amount: spec.amount,
      secondary: spec.secondary,
      secChance: spec.secChance,
      scale: 0.88 + rng() * 0.28,
      variant: Math.floor(rng() * 3),
      hitFlash: 0,
      swayPhase: rng() * Math.PI * 2,
      respawnTimer: 0,
      depleted: false,
    });
    return true;
  }

  // Hand-curated starter ring cleanly outside the fortified courtyard so nothing blocks structures
  const ringNodes = [
    { kind: 'amberPine', ang: -2.42, dist: 252 },
    { kind: 'bogBirch', ang: -1.65, dist: 258 },
    { kind: 'fenWillow', ang: 2.38, dist: 252 },
    { kind: 'fenWillow', ang: 0.72, dist: 268 },
    { kind: 'amberPine', ang: -0.78, dist: 282 },
    { kind: 'basaltOutcrop', ang: -0.45, dist: 245 },
    { kind: 'basaltOutcrop', ang: 2.9, dist: 258 },
    { kind: 'glowberryBush', ang: 0.34, dist: 238 },
    { kind: 'glowberryBush', ang: -2.05, dist: 238 },
    { kind: 'emberVent', ang: -1.12, dist: 268 },
    { kind: 'emberVent', ang: 1.52, dist: 278 },
  ];
  for (const item of ringNodes) {
    tryAddNode(
      item.kind,
      WORLD_CONFIG.centerX + Math.cos(item.ang) * item.dist,
      WORLD_CONFIG.centerY + Math.sin(item.ang) * item.dist,
      56
    );
  }

  // Populate wider fen world with rich varied flora clusters
  const targetCounts = [
    { kind: 'bogBirch', count: 72, spacing: 80 },
    { kind: 'fenWillow', count: 52, spacing: 84 },
    { kind: 'amberPine', count: 54, spacing: 84 },
    { kind: 'basaltOutcrop', count: 62, spacing: 86 },
    { kind: 'glowberryBush', count: 55, spacing: 72 },
    { kind: 'reedClump', count: 82, spacing: 50 },
    { kind: 'emberVent', count: 28, spacing: 115 },
  ];

  for (const entry of targetCounts) {
    let placed = 0;
    let tries = 0;
    while (placed < entry.count && tries < entry.count * 24) {
      tries++;
      const x = 180 + rng() * (WORLD_CONFIG.width - 360);
      const y = 180 + rng() * (WORLD_CONFIG.height - 360);
      if (tryAddNode(entry.kind, x, y, entry.spacing)) placed++;
    }
  }

  // Ground details (moss tufts, stepping stones, wild ferns, fallen twigs)
  for (let i = 0; i < 480; i++) {
    const x = 120 + rng() * (WORLD_CONFIG.width - 240);
    const y = 120 + rng() * (WORLD_CONFIG.height - 240);
    const biome = sampleBiome(x, y, seed);
    if (biome === 'deepWater') continue;
    decor.push({
      x,
      y,
      kind: biome === 'shallowFen' ? 'pebble' : rng() < 0.55 ? 'fern' : rng() < 0.8 ? 'moss' : 'stone',
      size: 4 + rng() * 8,
      angle: rng() * Math.PI * 2,
      tint: rng(),
    });
  }

  return {
    seed,
    width: WORLD_CONFIG.width,
    height: WORLD_CONFIG.height,
    nodes,
    decor,
    pools,
    structures: [],
    pickups: [],
    creatures: [],
    elapsed: 0,
    rng,
  };
}

export function harvestResourceNode(world, node, power, onDrop) {
  if (!node || node.depleted) return null;
  node.hp = Math.max(0, node.hp - power);
  node.hitFlash = 0.22;

  const result = {
    depleted: false,
    resource: node.resource,
    amount: 0,
    secondary: null,
  };

  // Yield 1 partial unit on solid strikes or full yield on depletion
  if (node.hp <= 0) {
    node.depleted = true;
    node.respawnTimer = 85;
    result.depleted = true;
    result.amount = node.amount;
    if (node.secondary && world.rng() < node.secChance) {
      result.secondary = { resource: node.secondary, amount: 1 };
    }
    if (onDrop) onDrop(node, result);
  } else if (node.hp <= node.maxHp * 0.5 && node.hp + power > node.maxHp * 0.5) {
    result.amount = 1;
    if (onDrop) onDrop(node, result);
  }

  return result;
}

export function updateWorldNodes(world, dt) {
  for (let i = 0; i < world.nodes.length; i++) {
    const node = world.nodes[i];
    if (node.hitFlash > 0) node.hitFlash = Math.max(0, node.hitFlash - dt);
    if (node.depleted) {
      node.respawnTimer -= dt;
      if (node.respawnTimer <= 0) {
        node.depleted = false;
        node.hp = node.maxHp;
      }
    }
  }
}

export function findNearestNode(world, x, y, maxDist = 96) {
  let best = null;
  let bestDist = maxDist;
  for (let i = 0; i < world.nodes.length; i++) {
    const node = world.nodes[i];
    if (node.depleted) continue;
    const d = Math.hypot(node.x - x, node.y - y) - node.radius;
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}
