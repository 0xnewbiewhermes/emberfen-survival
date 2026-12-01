// Original fen creatures (Mire-Stalker, Peat-Hulk, Fen-Wraith, Thorn-Boar): spawning & AI behaviors.

import { CREATURE_TYPES, WORLD_CONFIG } from './config.js';
import { damageStructure } from './building.js';
import { isWaterAt } from './world.js';

let nextCreatureId = 1;

export function createCreature(kind, x, y, overrides = {}) {
  const spec = CREATURE_TYPES[kind];
  return {
    id: nextCreatureId++,
    kind,
    name: spec.name,
    x,
    y,
    vx: 0,
    vy: 0,
    knockVx: 0,
    knockVy: 0,
    radius: spec.radius,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    speed: spec.speed,
    damage: spec.damage,
    facing: 0,
    state: spec.hostileByDefault ? 'prowl' : 'wander',
    aggro: spec.hostileByDefault,
    attackTimer: 0,
    lungeTimer: 0,
    hitFlash: 0,
    wanderAngle: 0,
    wanderTimer: 1.5,
    animPhase: nextCreatureId * 0.9,
    ...overrides,
  };
}

export function spawnInitialWildlife(world) {
  const rng = world.rng;
  let placed = 0;
  let tries = 0;
  while (placed < 8 && tries < 180) {
    tries++;
    const ang = rng() * Math.PI * 2;
    const dist = 340 + rng() * 680;
    const x = WORLD_CONFIG.centerX + Math.cos(ang) * dist;
    const y = WORLD_CONFIG.centerY + Math.sin(ang) * dist;
    if (isWaterAt(world, x, y)) continue;
    world.creatures.push(createCreature('thornBoar', x, y));
    placed++;
  }
}

export function spawnNightCreatures(world, player, dayPhase, dt, state) {
  if (dayPhase.threatLevel < 0.35) return;
  state.spawnCooldown -= dt;
  if (state.spawnCooldown > 0) return;

  const hostileCount = world.creatures.filter((c) => c.hp > 0 && c.kind !== 'thornBoar').length;
  const maxHostiles = Math.min(10, 3 + dayPhase.day * 2);
  if (hostileCount >= maxHostiles) {
    state.spawnCooldown = 4.0;
    return;
  }

  const rng = world.rng;
  for (let attempt = 0; attempt < 16; attempt++) {
    const ang = rng() * Math.PI * 2;
    const dist = 540 + rng() * 240;
    const x = Math.max(120, Math.min(world.width - 120, player.x + Math.cos(ang) * dist));
    const y = Math.max(120, Math.min(world.height - 120, player.y + Math.sin(ang) * dist));
    const roll = rng();
    const kind = roll < 0.48 ? 'mireStalker' : roll < 0.78 ? 'peatHulk' : 'fenWraith';
    if (kind !== 'fenWraith' && isWaterAt(world, x, y)) continue;

    world.creatures.push(createCreature(kind, x, y));
    state.spawnCooldown = Math.max(3.6, 8.2 - dayPhase.day * 0.9);
    return;
  }
  state.spawnCooldown = 3.0;
}

export function updateCreatures(world, player, dayPhase, particles, camera, audio, dt) {
  for (let i = world.creatures.length - 1; i >= 0; i--) {
    const c = world.creatures[i];
    const spec = CREATURE_TYPES[c.kind];
    if (c.hp <= 0) {
      world.creatures.splice(i, 1);
      continue;
    }

    c.animPhase += dt * 7.5;
    if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
    if (c.attackTimer > 0) c.attackTimer = Math.max(0, c.attackTimer - dt);
    if (c.lungeTimer > 0) c.lungeTimer = Math.max(0, c.lungeTimer - dt);

    // Decay knockback impulse
    c.knockVx *= Math.pow(0.015, dt);
    c.knockVy *= Math.pow(0.015, dt);

    // Night threats retreat into the mist at bright morning
    if (c.kind !== 'thornBoar' && dayPhase.threatLevel < 0.08) {
      const awayAng = Math.atan2(c.y - player.y, c.x - player.x);
      c.facing = awayAng;
      c.x += Math.cos(awayAng) * c.speed * 1.15 * dt;
      c.y += Math.sin(awayAng) * c.speed * 1.15 * dt;
      if (Math.hypot(c.x - player.x, c.y - player.y) > 950) {
        world.creatures.splice(i, 1);
      }
      continue;
    }

    const distPlayer = Math.hypot(player.x - c.x, player.y - c.y);

    // Select target: Peat-Hulk smashes nearby palisades/campfires; others stalk the player
    let targetX = player.x;
    let targetY = player.y;
    let targetStructure = null;

    if (spec.targetsStructures && world.structures.length > 0) {
      let bestStructDist = 290;
      for (let sIdx = 0; sIdx < world.structures.length; sIdx++) {
        const s = world.structures[sIdx];
        if (s.kind === 'spikeTrap') continue;
        const sd = Math.hypot(s.x - c.x, s.y - c.y);
        if (sd < bestStructDist && sd < distPlayer + 55) {
          bestStructDist = sd;
          targetStructure = s;
        }
      }
      if (targetStructure) {
        targetX = targetStructure.x;
        targetY = targetStructure.y;
      }
    }

    const distTarget = Math.hypot(targetX - c.x, targetY - c.y);
    let moveVx = 0;
    let moveVy = 0;

    if (c.aggro && player.alive && (targetStructure || distPlayer < spec.aggroRange * 1.35)) {
      const ang = Math.atan2(targetY - c.y, targetX - c.x);
      c.facing = ang;

      // Fen-Wraith chills the player when close
      if (c.kind === 'fenWraith' && distPlayer < 135) {
        player.warmth = Math.max(0, player.warmth - (spec.chillDrain ?? 12) * dt);
        if (world.rng() < dt * 8) {
          particles.emitChillWisps(c.x, c.y, player.x, player.y);
        }
      }

      const stopDist = targetStructure ? targetStructure.radius + c.radius + 6 : spec.attackRange;
      if (distTarget > stopDist) {
        const rushMult = c.kind === 'mireStalker' && distTarget < 170 ? 1.24 : 1.0;
        moveVx = Math.cos(ang) * c.speed * rushMult;
        moveVy = Math.sin(ang) * c.speed * rushMult;
      } else if (c.attackTimer <= 0) {
        c.attackTimer = spec.attackCooldown;
        c.lungeTimer = 0.22;
        if (targetStructure) {
          const destroyed = damageStructure(world, targetStructure, spec.structureDamage ?? spec.damage);
          particles.emitWoodChips(targetStructure.x, targetStructure.y, '#c9935a', 9);
          particles.emitFloatingText(targetStructure.x, targetStructure.y - 24, `-${spec.structureDamage ?? spec.damage}`, '#ffae66');
          camera.addShake(0.28);
          audio.playBuildThud();
          if (destroyed) {
            particles.emitFloatingText(targetStructure.x, targetStructure.y - 42, `${targetStructure.name} Broken!`, '#ff6b5c');
          }
        } else if (player.dodgeTimer <= 0) {
          player.health = Math.max(0, player.health - c.damage);
          player.hitFlash = 0.28;
          particles.emitHitSparks(player.x, player.y, '#ff5f57', 10);
          particles.emitFloatingText(player.x, player.y - 30, `-${c.damage}`, '#ff6b6b');
          camera.addShake(0.36);
          audio.playHitImpact(true);
          if (player.health <= 0) {
            player.alive = false;
            player.causeOfDeath = `Slain by a ${c.name}`;
          }
        }
      }
    } else {
      c.wanderTimer -= dt;
      if (c.wanderTimer <= 0) {
        c.wanderTimer = 2.0 + world.rng() * 3.0;
        c.wanderAngle = world.rng() * Math.PI * 2;
      }
      c.facing = c.wanderAngle;
      moveVx = Math.cos(c.wanderAngle) * c.speed * 0.35;
      moveVy = Math.sin(c.wanderAngle) * c.speed * 0.35;
    }

    const nextX = Math.max(80, Math.min(world.width - 80, c.x + (moveVx + c.knockVx) * dt));
    const nextY = Math.max(80, Math.min(world.height - 80, c.y + (moveVy + c.knockVy) * dt));

    const blockedByWater = !spec.ignoresWater && isWaterAt(world, nextX, nextY);
    if (!blockedByWater && !creatureBlockedByPalisade(world, nextX, nextY, c.radius)) {
      c.x = nextX;
      c.y = nextY;
    } else if (!blockedByWater) {
      // Slide softly around palisades
      if (!creatureBlockedByPalisade(world, nextX, c.y, c.radius)) c.x = nextX;
      else if (!creatureBlockedByPalisade(world, c.x, nextY, c.radius)) c.y = nextY;
    }

    // Trigger Spike Traps when hostile steps over them
    if (c.aggro) {
      for (let sIdx = 0; sIdx < world.structures.length; sIdx++) {
        const trap = world.structures[sIdx];
        if (trap.kind !== 'spikeTrap' || trap.trapCooldown > 0) continue;
        if (Math.hypot(c.x - trap.x, c.y - trap.y) < c.radius + trap.radius) {
          trap.trapCooldown = 1.6;
          c.hp -= 34;
          c.hitFlash = 0.28;
          particles.emitHitSparks(c.x, c.y, '#ffcb6b', 12);
          particles.emitFloatingText(c.x, c.y - 26, '-34 TRAP', '#ffd875');
          damageStructure(world, trap, 26);
          audio.playHitImpact(false);
          if (c.hp <= 0) {
            spawnCreatureLoot(world, c, player);
          }
          break;
        }
      }
    }
  }
}

function creatureBlockedByPalisade(world, x, y, radius) {
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind !== 'palisade' && s.kind !== 'palisadeGate') continue;
    if (Math.hypot(x - s.x, y - s.y) < radius + s.radius * 0.85) return true;
  }
  return false;
}

export function spawnCreatureLoot(world, creature, player) {
  const spec = CREATURE_TYPES[creature.kind];
  if (!spec?.loot) return;
  player.kills += 1;
  for (const [resource, amount] of Object.entries(spec.loot)) {
    world.pickups.push({
      x: creature.x + (world.rng() - 0.5) * 26,
      y: creature.y + (world.rng() - 0.5) * 26,
      resource,
      amount,
      bobPhase: world.rng() * Math.PI * 2,
      life: 45,
    });
  }
}

export function evaluateCreatureThreat(world, player) {
  let nearbyHostiles = 0;
  let closestDist = Infinity;
  for (let i = 0; i < world.creatures.length; i++) {
    const c = world.creatures[i];
    if (c.hp <= 0 || !c.aggro) continue;
    const d = Math.hypot(c.x - player.x, c.y - player.y);
    if (d < 620) nearbyHostiles++;
    if (d < closestDist) closestDist = d;
  }
  return { nearbyHostiles, closestDist };
}
