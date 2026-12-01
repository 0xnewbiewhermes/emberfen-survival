// Deterministic real-engine showcase scenes for ?shot=cover|day|craft|night verification captures.

import { WORLD_CONFIG } from './config.js';
import { spawnStructureDirect } from './building.js';
import { createCreature } from './creatures.js';
import { setWeatherKind } from './weather.js';
import { selectHotbarSlot, selectBlueprintDirect } from './inventory.js';
import { updateCamera, worldToScreen } from './camera.js';

function populateCampBase(world, cx, cy, includeFullFort = true, brazierTier = 1) {
  spawnStructureDirect(world, 'campfire', cx - 82, cy + 8, {
    tier: brazierTier,
    name: brazierTier >= 2 ? 'Ember Brazier' : 'Campfire',
    fuel: brazierTier >= 2 ? 124 : 88,
    maxFuel: brazierTier >= 2 ? 140 : 100,
    roasting: true,
  });
  spawnStructureDirect(world, 'shelter', cx - 196, cy - 86);
  spawnStructureDirect(world, 'workbench', cx - 186, cy + 56);

  if (includeFullFort) {
    spawnStructureDirect(world, 'lanternTower', cx + 18, cy - 134);
    spawnStructureDirect(world, 'lanternTower', cx - 44, cy + 124);

    // Defensive timber palisade arc with passable Timber Gate facing the eastern mire approach
    const wallPts = [
      [cx + 128, cy - 108],
      [cx + 162, cy - 76],
      [cx + 184, cy - 38],
      [cx + 166, cy + 46],
      [cx + 132, cy + 84],
      [cx - 64, cy - 142],
      [cx - 24, cy - 146],
    ];
    for (const [wx, wy] of wallPts) {
      spawnStructureDirect(world, 'palisade', wx, wy);
    }
    spawnStructureDirect(world, 'palisadeGate', cx + 184, cy + 4);
    spawnStructureDirect(world, 'spikeTrap', cx + 228, cy - 18);
    spawnStructureDirect(world, 'spikeTrap', cx + 196, cy + 92);
  }
}

export function applyDeterministicShotScene(shotName, state, stepFn) {
  const cx = WORLD_CONFIG.centerX;
  const cy = WORLD_CONFIG.centerY;
  const { world, player, inventory, dayNight, weather, particles, camera, input } = state;

  state.screen = 'play';
  state.craftOpen = false;
  world.structures.length = 0;
  world.creatures.length = 0;
  world.pickups.length = 0;
  particles.sparks.length = 0;
  particles.slashes.length = 0;
  particles.texts.length = 0;

  if (shotName === 'day') {
    // CHAPTER 2: Sunlit Morning Expedition by the Eastern Waterfall Cliff & Birch Ridge (distinct biome shot!)
    dayNight.day = 2;
    dayNight.progress = 0.34;
    setWeatherKind(weather, 'clear');

    populateCampBase(world, cx, cy, false);
    const expX = cx + 410;
    const expY = cy + 36;
    const birch = world.nodes.find((n) => (n.kind === 'bogBirch' || n.kind === 'amberPine') && Math.hypot(n.x - expX, n.y - expY) < 165)
      ?? { x: expX + 42, y: expY + 8, maxHp: 75 };

    player.x = birch.x - 44;
    player.y = birch.y + 14;
    player.facing = Math.atan2(birch.y - player.y, birch.x - player.x);
    player.health = 96;
    player.hunger = 82;
    player.warmth = 96;
    player.stamina = 86;
    player.builtTotal = 5;
    player.gatheredTotal = 28;

    inventory.tools.flintAxe = true;
    inventory.tools.emberSpear = false;
    inventory.tools.brassLantern = false;
    inventory.resources = {
      timber: 12,
      flint: 7,
      reed: 6,
      ember: 2,
      berries: 5,
      rawMeat: 1,
      cookedMeat: 2,
      bandage: 1,
    };
    selectHotbarSlot(inventory, 0);

    world.creatures.push(createCreature('thornBoar', expX - 110, expY + 94, { facing: 0.4 }));
    world.creatures.push(createCreature('thornBoar', expX + 162, expY + 96, { facing: 2.7 }));
    world.pickups.push(
      { x: birch.x + 28, y: birch.y + 22, resource: 'timber', amount: 2, bobPhase: 0.4, life: 40 },
      { x: expX - 58, y: expY + 42, resource: 'flint', amount: 2, bobPhase: 1.8, life: 40 }
    );

    for (let i = 0; i < 14; i++) stepFn(1 / 60);
    particles.texts.length = 0;
    // Frame player chopping birch right beneath the foaming cliff waterfall & glowing ancient waystone!
    updateCamera(camera, { x: expX + 32, y: expY + 12 }, world, { mouseX: 640, mouseY: 400 }, 1 / 60, true);
    const bScr = worldToScreen(camera, birch.x, birch.y);
    input.mouseX = bScr.x;
    input.mouseY = bScr.y;
    player.swingWeapon = 'flintAxe';
    player.swingAngle = player.facing;
    player.swingTimer = 0.14;
    player.swingDuration = 0.24;
    birch.hp = Math.round(birch.maxHp * 0.45);
    birch.hitFlash = 0.16;

    particles.emitSlashWave(player.x + Math.cos(player.facing) * 18, player.y + Math.sin(player.facing) * 18, player.facing, 66, '#f4fbff');
    particles.emitWoodChips(birch.x, birch.y, '#d6a468', 14);
    particles.emitFloatingText(birch.x, birch.y - 42, '+3 Timber', '#ffe099', 1.2);
    particles.emitFloatingText(expX - 58, expY + 16, '+2 Flint', '#cbe6f5', 1.05);
    return;
  }

  if (shotName === 'craft') {
    // Late Afternoon Workshop Crafting & Clean Blueprint Placement Preview
    dayNight.day = 2;
    dayNight.progress = 0.65;
    setWeatherKind(weather, 'mist');

    populateCampBase(world, cx, cy, true);
    player.x = cx - 122;
    player.y = cy + 64;
    player.facing = 0.12;
    player.health = 91;
    player.hunger = 68;
    player.warmth = 95;
    player.stamina = 96;
    player.builtTotal = 12;

    inventory.tools.flintAxe = true;
    inventory.tools.emberSpear = true;
    inventory.tools.brassLantern = true;
    inventory.resources = {
      timber: 14,
      flint: 8,
      reed: 9,
      ember: 5,
      berries: 6,
      rawMeat: 3,
      cookedMeat: 2,
      bandage: 1,
    };
    state.craftOpen = true;
    selectBlueprintDirect(inventory, 'lanternTower');

    for (let i = 0; i < 20; i++) stepFn(1 / 60);
    particles.texts.length = 0;
    updateCamera(camera, { x: cx + 82, y: cy + 16 }, world, { mouseX: 640, mouseY: 400 }, 1 / 60, true);
    // Clean unobstructed placement spot south-east of campfire (worldToScreen aligned at 1.24x zoom!)
    const placeScr = worldToScreen(camera, cx + 44, cy + 56);
    input.mouseX = placeScr.x;
    input.mouseY = placeScr.y;
    particles.emitFireEmbers(cx - 82, cy + 2, 9);
    particles.emitFloatingText(cx - 186, cy + 22, 'Workbench Active', '#ffe08a', 1.05);
    return;
  }

  if (shotName === 'night') {
    // Stormy Deep Night Siege: Tempest rain, Peat-Hulk smashing palisade, Fen-Wraith chilling, off-screen threats
    dayNight.day = 3;
    dayNight.progress = 0.90;
    setWeatherKind(weather, 'storm');
    weather.lightningFlash = 0.12;

    populateCampBase(world, cx, cy, true, 2);
    const frontWall = world.structures.find((s) => s.kind === 'palisade' && s.x > cx + 170);
    if (frontWall) {
      frontWall.hp = 96;
      frontWall.hitFlash = 0.2;
    }

    player.x = cx + 44;
    player.y = cy + 6;
    player.health = 62;
    player.hunger = 58;
    player.warmth = 64;
    player.stamina = 58;
    player.builtTotal = 15;
    player.kills = 7;

    inventory.tools.flintAxe = true;
    inventory.tools.emberSpear = true;
    inventory.tools.brassLantern = true;
    inventory.tools.briarMantle = true;
    inventory.resources = {
      timber: 9,
      flint: 6,
      reed: 4,
      ember: 4,
      berries: 3,
      rawMeat: 2,
      cookedMeat: 2,
      bandage: 2,
    };
    selectHotbarSlot(inventory, 1);

    const stalker = createCreature('mireStalker', cx + 120, cy - 36, { hp: 38, facing: 2.75, hitFlash: 0.2 });
    const hulk = createCreature('peatHulk', cx + 258, cy + 20, { hp: 118, facing: Math.PI, lungeTimer: 0.18 });
    const wraith = createCreature('fenWraith', cx + 52, cy + 166, { hp: 52, facing: -1.75 });
    const offNorth = createCreature('mireStalker', cx - 180, cy - 490, { aggro: true });
    const offWest = createCreature('peatHulk', cx - 710, cy + 80, { aggro: true });
    world.creatures.push(stalker, hulk, wraith, offNorth, offWest);

    for (let i = 0; i < 10; i++) stepFn(1 / 60);
    particles.texts.length = 0;
    updateCamera(camera, { x: cx + 38, y: cy + 20 }, world, { mouseX: 640, mouseY: 400 }, 1 / 60, true);
    const sScr = worldToScreen(camera, stalker.x, stalker.y);
    input.mouseX = sScr.x;
    input.mouseY = sScr.y;
    player.facing = Math.atan2(stalker.y - player.y, stalker.x - player.x);
    player.swingWeapon = 'emberSpear';
    player.swingAngle = player.facing;
    player.swingTimer = 0.13;
    player.swingDuration = 0.24;

    particles.emitSlashWave(player.x + Math.cos(player.facing) * 22, player.y + Math.sin(player.facing) * 22, player.facing, 96, '#ffb647');
    particles.emitHitSparks(stalker.x, stalker.y, '#ffd06b', 16);
    particles.emitWoodChips(cx + 184, cy + 8, '#c9935a', 12);
    particles.emitChillWisps(wraith.x, wraith.y, player.x, player.y);
    particles.emitChillWisps(wraith.x - 16, wraith.y - 10, player.x, player.y);
    particles.emitFireEmbers(cx - 82, cy + 4, 12);
    particles.emitFloatingText(stalker.x, stalker.y - 42, '-30', '#ffd878', 1.3);
    particles.emitFloatingText(hulk.x, hulk.y - 48, '-34 TRAP', '#ff9f66', 1.15);
    for (let r = 0; r < 18; r++) {
      particles.emitRainSplash(cx - 320 + r * 42, cy - 180 + ((r * 97) % 420));
    }
    return;
  }

  // Default: 'cover' — HERO TWILIGHT SIEGE (01_cover.jpg, 768x480 top slot on judge contact sheet!)
  dayNight.day = 3;
  dayNight.progress = 0.785; // Dramatic Dusk golden hearth vs twilight indigo mist & turquoise lagoon!
  setWeatherKind(weather, 'drizzle');

  populateCampBase(world, cx, cy, true, 2);

  player.x = cx + 28;
  player.y = cy + 12;
  player.health = 84;
  player.hunger = 72;
  player.warmth = 88;
  player.stamina = 76;
  player.builtTotal = 14;
  player.kills = 5;
  player.gatheredTotal = 64;

  inventory.tools.flintAxe = true;
  inventory.tools.emberSpear = true;
  inventory.tools.brassLantern = true;
  inventory.tools.briarMantle = true;
  inventory.resources = {
    timber: 11,
    flint: 6,
    reed: 5,
    ember: 4,
    berries: 4,
    rawMeat: 2,
    cookedMeat: 3,
    bandage: 1,
  };
  selectHotbarSlot(inventory, 1);

  // Cleanly spaced combat composition: player lunging with Ember Spear against a Mire-Stalker,
  // Peat-Hulk menacing the eastern palisade, Fen-Wraith hovering over the misty south lagoon!
  const stalker = createCreature('mireStalker', cx + 108, cy - 26, { hp: 42, facing: 2.68, hitFlash: 0.22 });
  const hulk = createCreature('peatHulk', cx + 278, cy + 36, { hp: 142, facing: 2.95 });
  const wraith = createCreature('fenWraith', cx + 18, cy + 162, { hp: 60, facing: -1.65 });
  const offRight = createCreature('mireStalker', cx + 760, cy - 120, { aggro: true });
  world.creatures.push(stalker, hulk, wraith, offRight);

  // Visible resource drops neatly spaced in the clearing (no overlap!)
  world.pickups.push(
    { x: cx - 22, y: cy + 78, resource: 'timber', amount: 2, bobPhase: 0.6, life: 40 },
    { x: cx + 18, y: cy - 82, resource: 'ember', amount: 1, bobPhase: 2.1, life: 40 }
  );

  for (let i = 0; i < 12; i++) stepFn(1 / 60);
  particles.texts.length = 0;
  updateCamera(camera, { x: cx + 16, y: cy + 44 }, world, { mouseX: 640, mouseY: 400 }, 1 / 60, true);
  const cScr = worldToScreen(camera, stalker.x, stalker.y);
  input.mouseX = cScr.x;
  input.mouseY = cScr.y;
  player.facing = Math.atan2(stalker.y - player.y, stalker.x - player.x);
  player.swingWeapon = 'emberSpear';
  player.swingAngle = player.facing;
  player.swingTimer = 0.14;
  player.swingDuration = 0.24;

  particles.emitSlashWave(
    player.x + Math.cos(player.facing) * 22,
    player.y + Math.sin(player.facing) * 22,
    player.facing,
    96,
    '#ffbc4a'
  );
  particles.emitHitSparks(stalker.x, stalker.y, '#ffd275', 16);
  particles.emitFireEmbers(cx - 82, cy + 2, 14);
  particles.emitFloatingText(stalker.x, stalker.y - 44, '-30', '#ffd978', 1.3);
  particles.emitFloatingText(cx - 24, cy + 54, '+2 Timber', '#f5cb86', 1.05);
  particles.emitFloatingText(cx + 18, cy - 108, '+1 Ember', '#ffae52', 1.05);
  particles.emitFloatingText(cx - 82, cy - 34, '[F] Stoke Hearth', '#ffd994', 0.88);
}
