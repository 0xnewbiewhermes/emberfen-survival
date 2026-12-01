// Camp construction, blueprint placement validation, campfire fuel stoking, and structure durability.

import { BUILD_BLUEPRINTS, SURVIVAL_RATES } from './config.js';
import { consumeResources, hasResources } from './inventory.js';
import { isWaterAt } from './world.js';

let nextStructureId = 1;

export function getPlacementPoint(player, mouseWorldX, mouseWorldY, blueprintId) {
  const maxReach = 185;
  const dx = mouseWorldX - player.x;
  const dy = mouseWorldY - player.y;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(dist, maxReach);
  const angle = Math.atan2(dy, dx);
  let x = player.x + Math.cos(angle) * Math.max(46, clamped);
  let y = player.y + Math.sin(angle) * Math.max(46, clamped);

  // Snap palisades, gates, and spike traps on a clean 36px tactical grid for tidy perimeters
  if (blueprintId === 'palisade' || blueprintId === 'palisadeGate' || blueprintId === 'spikeTrap') {
    x = Math.round(x / 36) * 36;
    y = Math.round(y / 36) * 36;
  }
  return { x, y };
}

export function canPlaceStructure(world, inventory, blueprintId, x, y, player) {
  const spec = BUILD_BLUEPRINTS[blueprintId];
  if (!spec) return { ok: false, reason: 'Invalid blueprint' };
  if (!hasResources(inventory, spec.cost)) return { ok: false, reason: 'Need materials' };
  if (isWaterAt(world, x, y)) return { ok: false, reason: 'Deep water' };
  if (Math.hypot(x - player.x, y - player.y) < player.radius + spec.radius + 4) {
    return { ok: false, reason: 'Too close' };
  }

  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    const pad = blueprintId === 'palisade' && s.kind === 'palisade' ? -10 : 4;
    if (Math.hypot(x - s.x, y - s.y) < spec.radius + s.radius + pad) {
      return { ok: false, reason: 'Blocked' };
    }
  }
  for (let i = 0; i < world.nodes.length; i++) {
    const n = world.nodes[i];
    if (n.depleted) continue;
    if (Math.hypot(x - n.x, y - n.y) < spec.radius + n.radius * 0.72) {
      return { ok: false, reason: 'Obstructed' };
    }
  }

  return { ok: true, reason: 'Build' };
}

export function spawnStructureDirect(world, blueprintId, x, y, overrides = {}) {
  const spec = BUILD_BLUEPRINTS[blueprintId];
  const structure = {
    id: nextStructureId++,
    kind: blueprintId,
    name: spec.name,
    x,
    y,
    radius: spec.radius,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    fuel: blueprintId === 'campfire' ? SURVIVAL_RATES.campfireFuelMax : 0,
    maxFuel: blueprintId === 'campfire' ? SURVIVAL_RATES.campfireFuelMax : 0,
    roasting: blueprintId === 'campfire',
    hitFlash: 0,
    trapCooldown: 0,
    ...overrides,
  };
  world.structures.push(structure);
  return structure;
}

export function placeStructure(world, inventory, player, blueprintId, x, y) {
  const check = canPlaceStructure(world, inventory, blueprintId, x, y, player);
  if (!check.ok) return { placed: false, reason: check.reason };
  const spec = BUILD_BLUEPRINTS[blueprintId];
  if (!consumeResources(inventory, spec.cost)) return { placed: false, reason: 'Need materials' };

  const built = spawnStructureDirect(world, blueprintId, x, y);
  player.builtTotal += 1;
  return { placed: true, structure: built };
}

export function stokeCampfireFuel(world, inventory, player) {
  let fire = null;
  let bestDist = 110;
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind !== 'campfire') continue;
    const d = Math.hypot(s.x - player.x, s.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      fire = s;
    }
  }
  if (!fire) return { stoked: false, reason: 'No campfire nearby' };
  if (fire.fuel >= fire.maxFuel - 4) return { stoked: false, reason: 'Fire is blazing' };

  if (inventory.resources.timber >= 1) {
    inventory.resources.timber -= 1;
    fire.fuel = Math.min(fire.maxFuel, fire.fuel + 34);
    return { stoked: true, fuelAdded: 34, used: 'Timber', fire };
  }
  if (inventory.resources.ember >= 1) {
    inventory.resources.ember -= 1;
    fire.fuel = fire.maxFuel;
    return { stoked: true, fuelAdded: 60, used: 'Ember', fire };
  }
  return { stoked: false, reason: 'Need Timber or Ember' };
}

export function damageStructure(world, structure, amount) {
  structure.hp = Math.max(0, structure.hp - amount);
  structure.hitFlash = 0.25;
  if (structure.hp <= 0) {
    const idx = world.structures.indexOf(structure);
    if (idx !== -1) world.structures.splice(idx, 1);
    return true;
  }
  return false;
}

export function updateStructures(world, weatherProfile, dt) {
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt);
    if (s.trapCooldown > 0) s.trapCooldown = Math.max(0, s.trapCooldown - dt);
    if (s.kind === 'campfire' && s.fuel > 0) {
      s.fuel = Math.max(0, s.fuel - SURVIVAL_RATES.campfireFuelBurnPerSec * weatherProfile.fuelBurnMult * dt);
    }
  }
}
