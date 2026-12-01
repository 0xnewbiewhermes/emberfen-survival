// Responsive mouse-aimed melee combat, resource harvesting strikes, knockback, and pickup collection.

import { RESOURCE_META, WEAPON_STATS } from './config.js';
import { addResource, getActiveWeaponId } from './inventory.js';
import { harvestResourceNode } from './world.js';
import { spawnCreatureLoot } from './creatures.js';
import { getPlacementPoint, placeStructure } from './building.js';
import { screenToWorld } from './camera.js';

function angleDiff(a, b) {
  let diff = ((a - b + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function performWeaponSwing(state) {
  const { player, inventory, world, camera, particles, audio, input } = state;
  if (!player.alive) return false;

  // Blueprint placement mode on left click
  if (inventory.selectedBlueprint) {
    const mouseWorld = screenToWorld(camera, input.mouseX, input.mouseY);
    const pt = getPlacementPoint(player, mouseWorld.x, mouseWorld.y, inventory.selectedBlueprint);
    const placed = placeStructure(world, inventory, player, inventory.selectedBlueprint, pt.x, pt.y);
    if (placed.placed) {
      particles.emitWoodChips(pt.x, pt.y, '#e2b678', 12);
      particles.emitFloatingText(pt.x, pt.y - 28, `Built ${placed.structure.name}`, '#f7d88b');
      camera.addShake(0.18);
      audio.playBuildThud();
      return true;
    }
    particles.emitFloatingText(pt.x, pt.y - 20, placed.reason, '#ff8e7a');
    return false;
  }

  if (player.swingCooldown > 0) return false;

  const weaponId = getActiveWeaponId(inventory);
  const stats = WEAPON_STATS[weaponId] ?? WEAPON_STATS.hand;

  player.swingWeapon = weaponId;
  player.swingAngle = player.facing;
  player.swingDuration = 0.24;
  player.swingTimer = player.swingDuration;
  player.swingCooldown = stats.cooldown;
  player.hunger = Math.max(0, player.hunger - 0.35);

  particles.emitSlashWave(
    player.x + Math.cos(player.facing) * 20,
    player.y + Math.sin(player.facing) * 20,
    player.facing,
    stats.range,
    stats.ignite ? '#ffb448' : '#e8f1f5'
  );
  audio.playWeaponSwing(Boolean(stats.ignite));

  const hitEnemy = resolveMeleeHit(world, player, stats, particles, camera, audio);
  if (!hitEnemy) {
    resolveHarvestSwing(world, player, inventory, stats, particles, camera, audio);
  }
  return true;
}

export function resolveMeleeHit(world, player, stats, particles, camera, audio) {
  let hitAny = false;
  for (let i = 0; i < world.creatures.length; i++) {
    const c = world.creatures[i];
    if (c.hp <= 0) continue;
    const dx = c.x - player.x;
    const dy = c.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > stats.range + c.radius + 10) continue;

    const angToEnemy = Math.atan2(dy, dx);
    if (Math.abs(angleDiff(angToEnemy, player.facing)) > stats.arc * 0.72) continue;

    hitAny = true;
    const dmg = stats.damage;
    c.hp = Math.max(0, c.hp - dmg);
    c.aggro = true;
    applyKnockbackAndFlash(c, angToEnemy, stats.ignite ? 320 : 250);

    particles.emitHitSparks(c.x, c.y, stats.ignite ? '#ffbe55' : '#fff0d0', 13);
    particles.emitFloatingText(c.x, c.y - c.radius - 12, `-${dmg}`, stats.ignite ? '#ffcb6b' : '#ffffff', 1.15);
    camera.addShake(stats.ignite ? 0.30 : 0.22);
    audio.playHitImpact(false);

    if (c.hp <= 0) {
      spawnCreatureLoot(world, c, player);
      particles.emitHitSparks(c.x, c.y, '#ff8648', 18);
      particles.emitFloatingText(c.x, c.y - 38, `${c.name} Slain!`, '#ffd478', 1.1);
    }
  }
  return hitAny;
}

export function applyKnockbackAndFlash(creature, angle, impulse) {
  creature.hitFlash = 0.24;
  creature.knockVx = Math.cos(angle) * impulse;
  creature.knockVy = Math.sin(angle) * impulse;
}

function resolveHarvestSwing(world, player, inventory, stats, particles, camera, audio) {
  let bestNode = null;
  let bestDist = stats.range + 28;

  for (let i = 0; i < world.nodes.length; i++) {
    const n = world.nodes[i];
    if (n.depleted) continue;
    const dx = n.x - player.x;
    const dy = n.y - player.y;
    const dist = Math.hypot(dx, dy) - n.radius;
    if (dist > stats.range + 8) continue;
    const ang = Math.atan2(dy, dx);
    if (Math.abs(angleDiff(ang, player.facing)) > stats.arc * 0.85) continue;
    if (dist < bestDist) {
      bestDist = dist;
      bestNode = n;
    }
  }

  if (!bestNode) return false;

  const chipColors = {
    bogBirch: '#d6a468',
    fenWillow: '#96b578',
    amberPine: '#c98842',
    basaltOutcrop: '#9fb0ba',
    glowberryBush: '#73e8be',
    reedClump: '#b8cc6e',
    emberVent: '#ff9b42',
  };
  particles.emitWoodChips(bestNode.x, bestNode.y, chipColors[bestNode.kind] ?? '#d6a468', 9);
  camera.addShake(0.14);
  audio.playHarvestSound(bestNode.kind === 'basaltOutcrop' || bestNode.kind === 'emberVent');

  harvestResourceNode(world, bestNode, stats.harvestPower, (node, drop) => {
    if (drop.amount > 0) {
      addResource(inventory, drop.resource, drop.amount);
      player.gatheredTotal += drop.amount;
      const meta = RESOURCE_META[drop.resource];
      particles.emitFloatingText(
        node.x,
        node.y - node.radius - 10,
        `+${drop.amount} ${meta?.name ?? drop.resource}`,
        meta?.accent ?? '#ffe299',
        1.05
      );
    }
    if (drop.secondary) {
      addResource(inventory, drop.secondary.resource, drop.secondary.amount);
      player.gatheredTotal += drop.secondary.amount;
      const meta = RESOURCE_META[drop.secondary.resource];
      particles.emitFloatingText(
        node.x + 14,
        node.y - node.radius - 30,
        `+${drop.secondary.amount} ${meta?.name ?? drop.secondary.resource}`,
        meta?.accent ?? '#ffd06b',
        1.0
      );
    }
  });
  return true;
}

export function updateWorldPickups(world, player, inventory, particles, audio, dt) {
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const p = world.pickups[i];
    p.bobPhase += dt * 4.5;
    p.life -= dt;
    if (p.life <= 0) {
      world.pickups.splice(i, 1);
      continue;
    }

    const dx = player.x - p.x;
    const dy = player.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 115 && player.alive) {
      const pull = (1 - dist / 115) * 320 + 80;
      p.x += (dx / Math.max(1, dist)) * pull * dt;
      p.y += (dy / Math.max(1, dist)) * pull * dt;
    }

    if (dist < player.radius + 16 && player.alive) {
      addResource(inventory, p.resource, p.amount);
      player.gatheredTotal += p.amount;
      const meta = RESOURCE_META[p.resource];
      particles.emitFloatingText(
        player.x,
        player.y - 34,
        `+${p.amount} ${meta?.name ?? p.resource}`,
        meta?.accent ?? '#ffe49e',
        1.05
      );
      audio.playPickupChime();
      world.pickups.splice(i, 1);
    }
  }
}
