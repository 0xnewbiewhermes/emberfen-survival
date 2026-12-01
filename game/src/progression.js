// Camp progression: Hearth Brazier upgrades, Briar Mantle armor bonuses, and fortification tier evaluation.

import { consumeResources, hasResources } from './inventory.js';

export const BRAZIER_UPGRADE_COST = { ember: 3, flint: 3 };

export function upgradeCampfireToBrazier(world, inventory, player) {
  let target = null;
  let bestDist = 170;
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind !== 'campfire' || s.tier >= 2) continue;
    const d = Math.hypot(s.x - player.x, s.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      target = s;
    }
  }
  if (!target) return { upgraded: false, reason: 'Need Tier-1 Campfire' };
  if (!hasResources(inventory, BRAZIER_UPGRADE_COST)) return { upgraded: false, reason: 'Need 3 Ember & 3 Flint' };

  consumeResources(inventory, BRAZIER_UPGRADE_COST);
  target.tier = 2;
  target.name = 'Ember Brazier';
  target.maxFuel = 140;
  target.fuel = 140;
  target.maxHp = 210;
  target.hp = 210;
  return { upgraded: true, structure: target, label: 'Upgraded to Ember Brazier!' };
}

export function getPlayerDefenseProfile(inventory) {
  const hasArmor = Boolean(inventory.tools.briarMantle);
  return {
    armorRating: hasArmor ? 30 : 0,
    damageMultiplier: hasArmor ? 0.70 : 1.0,
    chillMultiplier: hasArmor ? 0.65 : 1.0,
  };
}

export function evaluateCampTier(world, inventory) {
  const hasBench = world.structures.some((s) => s.kind === 'workbench');
  const hasShelter = world.structures.some((s) => s.kind === 'shelter');
  const hasBrazier = world.structures.some((s) => s.kind === 'campfire' && s.tier >= 2);
  const wallCount = world.structures.filter((s) => s.kind === 'palisade' || s.kind === 'palisadeGate').length;

  if (hasBrazier && inventory.tools.briarMantle && wallCount >= 5) {
    return { tier: 3, label: 'T3 BASTION', color: '#ffd978' };
  }
  if (hasBench && hasShelter && (inventory.tools.emberSpear || wallCount >= 3)) {
    return { tier: 2, label: 'T2 OUTPOST', color: '#a8f0b8' };
  }
  return { tier: 1, label: 'T1 CAMP', color: '#d8ccb2' };
}
