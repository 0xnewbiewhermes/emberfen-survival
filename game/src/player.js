// Player movement, dodge-rolling, survival vitals (health, hunger, warmth, stamina), and consumption.

import { SURVIVAL_RATES, WORLD_CONFIG } from './config.js';
import { isShallowAt, isWaterAt } from './world.js';
import { isNearLitCampfire, isUnderShelter } from './crafting.js';
import { getPlayerDefenseProfile } from './progression.js';
import { screenToWorld } from './camera.js';

export function createPlayer(x = WORLD_CONFIG.centerX, y = WORLD_CONFIG.centerY + 46) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 17,
    facing: -Math.PI / 4,
    health: SURVIVAL_RATES.maxHealth,
    hunger: 88,
    warmth: 92,
    stamina: SURVIVAL_RATES.maxStamina,
    speed: 196,
    sprintMult: 1.48,
    swingTimer: 0,
    swingDuration: 0.24,
    swingCooldown: 0,
    swingAngle: 0,
    swingWeapon: 'flintAxe',
    dodgeTimer: 0,
    dodgeCooldown: 0,
    dodgeDirX: 0,
    dodgeDirY: 0,
    hitFlash: 0,
    walkCycle: 0,
    isNearFire: false,
    isSheltered: false,
    alive: true,
    causeOfDeath: '',
    kills: 0,
    gatheredTotal: 0,
    builtTotal: 0,
  };
}

export function triggerPlayerDodge(player, moveX, moveY) {
  if (!player.alive || player.dodgeCooldown > 0 || player.stamina < SURVIVAL_RATES.dodgeStaminaCost) {
    return false;
  }
  const len = Math.hypot(moveX, moveY);
  player.dodgeDirX = len > 0.1 ? moveX / len : Math.cos(player.facing);
  player.dodgeDirY = len > 0.1 ? moveY / len : Math.sin(player.facing);
  player.dodgeTimer = 0.24;
  player.dodgeCooldown = 0.72;
  player.stamina = Math.max(0, player.stamina - SURVIVAL_RATES.dodgeStaminaCost);
  player.hunger = Math.max(0, player.hunger - 1.1);
  return true;
}

export function updatePlayerMovement(player, input, world, camera, dt) {
  if (!player.alive) return;

  if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
  if (player.swingCooldown > 0) player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  if (player.dodgeCooldown > 0) player.dodgeCooldown = Math.max(0, player.dodgeCooldown - dt);
  if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - dt);

  // Face mouse cursor in zoomed world coordinates
  const mouseWorld = screenToWorld(camera, input.mouseX, input.mouseY);
  player.facing = Math.atan2(mouseWorld.y - player.y, mouseWorld.x - player.x);

  let moveX = (input.keys.d || input.keys.arrowright ? 1 : 0) - (input.keys.a || input.keys.arrowleft ? 1 : 0);
  let moveY = (input.keys.s || input.keys.arrowdown ? 1 : 0) - (input.keys.w || input.keys.arrowup ? 1 : 0);
  const mag = Math.hypot(moveX, moveY);
  if (mag > 0) {
    moveX /= mag;
    moveY /= mag;
  }

  let currentSpeed = player.speed;
  const sprinting = Boolean(input.keys.shift) && mag > 0 && player.stamina > 6 && player.dodgeTimer <= 0;
  if (sprinting) {
    currentSpeed *= player.sprintMult;
    player.stamina = Math.max(0, player.stamina - SURVIVAL_RATES.sprintStaminaCost * dt);
    player.hunger = Math.max(0, player.hunger - SURVIVAL_RATES.sprintHungerBonus * dt);
  } else if (player.dodgeTimer <= 0) {
    player.stamina = Math.min(SURVIVAL_RATES.maxStamina, player.stamina + SURVIVAL_RATES.staminaRegenPerSec * dt);
  }

  if (isShallowAt(world, player.x, player.y)) {
    currentSpeed *= 0.78;
  }

  if (player.dodgeTimer > 0) {
    player.dodgeTimer = Math.max(0, player.dodgeTimer - dt);
    player.vx = player.dodgeDirX * 420;
    player.vy = player.dodgeDirY * 420;
  } else {
    player.vx = moveX * currentSpeed;
    player.vy = moveY * currentSpeed;
  }

  if (mag > 0 || player.dodgeTimer > 0) {
    player.walkCycle += dt * (sprinting ? 14 : 9.5);
  }

  // Axis-separated collision with deep water, resource nodes, and solid structures
  const nextX = Math.max(70, Math.min(world.width - 70, player.x + player.vx * dt));
  if (!collidesWorldSolid(world, nextX, player.y, player.radius)) {
    player.x = nextX;
  }
  const nextY = Math.max(70, Math.min(world.height - 70, player.y + player.vy * dt));
  if (!collidesWorldSolid(world, player.x, nextY, player.radius)) {
    player.y = nextY;
  }
}

export function collidesWorldSolid(world, x, y, radius) {
  if (isWaterAt(world, x, y)) return true;

  for (let i = 0; i < world.nodes.length; i++) {
    const n = world.nodes[i];
    if (n.depleted || n.kind === 'reedClump' || n.kind === 'glowberryBush') continue;
    const minDist = radius + n.radius * 0.65;
    if (Math.hypot(x - n.x, y - n.y) < minDist) return true;
  }

  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind === 'spikeTrap' || s.kind === 'shelter' || s.kind === 'palisadeGate') continue;
    const minDist = radius + s.radius * 0.82;
    if (Math.hypot(x - s.x, y - s.y) < minDist) return true;
  }

  return false;
}

export function updateSurvivalVitals(player, inventory, world, dayPhase, weatherProfile, dt) {
  if (!player.alive) return;

  // Hunger continuously ticks down
  player.hunger = Math.max(0, player.hunger - SURVIVAL_RATES.hungerDrainPerSec * dt);

  // Warmth balance: ambient chill vs campfire, lantern tower, brass lantern, and shelter
  player.isNearFire = isNearLitCampfire(world, player.x, player.y, 225);
  player.isSheltered = isUnderShelter(world, player.x, player.y);

  let heatGain = 0;
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    const dist = Math.hypot(player.x - s.x, player.y - s.y);
    if (s.kind === 'campfire' && s.fuel > 0) {
      const range = s.tier >= 2 ? 320 : 230;
      if (dist < range) {
        heatGain += SURVIVAL_RATES.campfireWarmthRate * (s.tier >= 2 ? 1.35 : 1.0) * (1 - dist / (range + 30));
      }
    } else if (s.kind === 'lanternTower' && dist < 130) {
      heatGain += 8.5 * (1 - dist / 150);
    }
  }
  if (inventory.tools.brassLantern) {
    heatGain += SURVIVAL_RATES.lanternWarmthBonus;
  }
  if (!dayPhase.isNight && weatherProfile.id === 'clear') {
    heatGain += 5.5;
  }

  const defense = getPlayerDefenseProfile(inventory);
  let chillLoss = (dayPhase.chillRate + weatherProfile.chillPenalty) * defense.chillMultiplier;
  if (player.isSheltered) {
    chillLoss *= 1 - SURVIVAL_RATES.shelterChillMitigation;
  }

  player.warmth = Math.max(0, Math.min(SURVIVAL_RATES.maxWarmth, player.warmth + (heatGain - chillLoss) * dt));

  // Starvation & hypothermia drain health; well-fed + warm slowly regenerates health
  if (player.hunger <= 0.1) {
    player.health -= SURVIVAL_RATES.starvationDamagePerSec * dt;
    if (player.health <= 0) player.causeOfDeath = 'Starved in the mire';
  }
  if (player.warmth <= 0.1) {
    player.health -= SURVIVAL_RATES.hypothermiaDamagePerSec * dt;
    if (player.health <= 0) player.causeOfDeath = 'Claimed by fen chill';
  }
  if (player.hunger > 60 && player.warmth > 55 && player.health < SURVIVAL_RATES.maxHealth) {
    player.health = Math.min(SURVIVAL_RATES.maxHealth, player.health + 1.8 * dt);
  }

  if (player.health <= 0) {
    player.health = 0;
    player.alive = false;
    if (!player.causeOfDeath) player.causeOfDeath = 'Overwhelmed in the dark';
  }
}

export function consumeItem(player, inventory, itemId) {
  if (!player.alive) return null;
  if ((inventory.resources[itemId] ?? 0) <= 0) return null;

  if (itemId === 'berries') {
    inventory.resources.berries -= 1;
    player.hunger = Math.min(SURVIVAL_RATES.maxHunger, player.hunger + 14);
    player.health = Math.min(SURVIVAL_RATES.maxHealth, player.health + 4);
    return { label: '+14 Hunger', color: '#8af5cb' };
  }
  if (itemId === 'rawMeat') {
    inventory.resources.rawMeat -= 1;
    player.hunger = Math.min(SURVIVAL_RATES.maxHunger, player.hunger + 12);
    return { label: '+12 Hunger (Raw)', color: '#e89088' };
  }
  if (itemId === 'cookedMeat') {
    inventory.resources.cookedMeat -= 1;
    player.hunger = Math.min(SURVIVAL_RATES.maxHunger, player.hunger + 42);
    player.health = Math.min(SURVIVAL_RATES.maxHealth, player.health + 22);
    player.warmth = Math.min(SURVIVAL_RATES.maxWarmth, player.warmth + 10);
    return { label: '+42 Hunger  +22 HP', color: '#ffd080' };
  }
  if (itemId === 'bandage') {
    inventory.resources.bandage -= 1;
    player.health = Math.min(SURVIVAL_RATES.maxHealth, player.health + 38);
    return { label: '+38 Health', color: '#9cf2a6' };
  }
  return null;
}
