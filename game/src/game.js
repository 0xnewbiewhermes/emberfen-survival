// Main game loop orchestrator: wires world, day-night, weather, lighting, combat, HUD, and audio.

import { generateWorld, updateWorldNodes } from './world.js';
import { createDayNightCycle, getPhaseProfile, updateDayNightCycle } from './dayNight.js';
import { createWeatherSystem, getWeatherProfile, updateWeatherSystem } from './weather.js';
import { collectDynamicLights, createLightField, renderDynamicLighting } from './lighting.js';
import { createPlayer, updatePlayerMovement, updateSurvivalVitals } from './player.js';
import { createInventory } from './inventory.js';
import { spawnStructureDirect, updateStructures } from './building.js';
import { spawnInitialWildlife, spawnNightCreatures, updateCreatures } from './creatures.js';
import { performWeaponSwing, updateWorldPickups } from './combat.js';
import { createCamera, updateCamera } from './camera.js';
import { createParticlePool, renderParticles, updateParticles } from './particles.js';
import { createWorldRenderer, renderAtmosphericWeather, renderBuildPreview, renderSortedWorldEntities, renderWorldTerrain } from './renderer.js';
import { renderSurvivalHud } from './hud.js';
import { createProceduralAudio } from './audio.js';
import { bindInputHandlers, createInputState } from './input.js';
import { WORLD_CONFIG } from './config.js';
import { applyDeterministicShotScene } from './shots.js';

export function createGameState(seed = 7) {
  const world = generateWorld(seed);
  const player = createPlayer(WORLD_CONFIG.centerX + 26, WORLD_CONFIG.centerY + 42);
  const inventory = createInventory();
  const dayNight = createDayNightCycle(1, 0.28);
  const weather = createWeatherSystem('clear');
  const camera = createCamera(WORLD_CONFIG.viewportWidth, WORLD_CONFIG.viewportHeight);
  const particles = createParticlePool();
  const worldRenderer = createWorldRenderer(world);
  const lightField = createLightField(WORLD_CONFIG.viewportWidth, WORLD_CONFIG.viewportHeight);
  const audio = createProceduralAudio();
  const input = createInputState(WORLD_CONFIG.viewportWidth, WORLD_CONFIG.viewportHeight);

  // Starter clearing campfire so new players immediately have a warm focal landmark
  spawnStructureDirect(world, 'campfire', WORLD_CONFIG.centerX - 38, WORLD_CONFIG.centerY, { fuel: 90 });
  spawnInitialWildlife(world);

  return {
    seed,
    screen: 'title',
    craftOpen: false,
    world,
    player,
    inventory,
    dayNight,
    weather,
    camera,
    particles,
    worldRenderer,
    lightField,
    audio,
    input,
    spawnCooldown: 5,
    uiHitboxes: { hotbar: [], craftToggle: null, craftRows: [] },
  };
}

export function stepSimulation(state, dt) {
  const { world, player, inventory, dayNight, weather, camera, particles, audio, input } = state;
  world.elapsed += dt;

  const newDay = updateDayNightCycle(dayNight, dt);
  const dayPhase = getPhaseProfile(dayNight);
  if (newDay && player.alive) {
    particles.emitFloatingText(player.x, player.y - 54, `Dawn of Day ${dayPhase.day}`, '#ffe494', 1.25);
  }

  updateWeatherSystem(weather, dt, dayPhase, world.rng);
  const weatherProfile = getWeatherProfile(weather);

  if (state.screen === 'play') {
    updatePlayerMovement(player, input, world, camera, dt);
    updateSurvivalVitals(player, inventory, world, dayPhase, weatherProfile, dt);
    updateWorldPickups(world, player, inventory, particles, audio, dt);
    spawnNightCreatures(world, player, dayPhase, dt, state);
    updateCreatures(world, player, dayPhase, particles, camera, audio, dt);
    if (input.mouseDown && !state.craftOpen) {
      performWeaponSwing(state);
    }
  }

  updateWorldNodes(world, dt);
  updateStructures(world, weatherProfile, dt);

  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind === 'campfire' && s.fuel > 0 && world.rng() < dt * 8) {
      particles.emitFireEmbers(s.x, s.y - 8, 1);
    }
  }
  if (weatherProfile.rainRate > 0.25 && world.rng() < dt * 24 * weatherProfile.rainRate) {
    particles.emitRainSplash(
      camera.x + world.rng() * camera.width,
      camera.y + world.rng() * camera.height
    );
  }

  updateParticles(particles, dt);
  updateCamera(camera, player, world, input, dt, false);
  audio.updateAmbientSoundscape(weatherProfile, player.isNearFire);
}

export function renderFrame(ctx, state) {
  const { world, camera, dayNight, weather, worldRenderer, lightField, particles } = state;
  const dayPhase = getPhaseProfile(dayNight);
  const weatherProfile = getWeatherProfile(weather);
  const time = world.elapsed;

  ctx.save();
  ctx.clearRect(0, 0, camera.width, camera.height);

  ctx.save();
  ctx.translate(camera.shakeX, camera.shakeY);
  ctx.scale(camera.zoom, camera.zoom);
  renderWorldTerrain(ctx, worldRenderer, world, camera, time);
  renderBuildPreview(ctx, state);
  renderSortedWorldEntities(ctx, state, dayPhase, time);
  ctx.restore();

  const lights = collectDynamicLights(state, time);
  renderDynamicLighting(ctx, lightField, camera, lights, dayPhase, weatherProfile, weather.lightningFlash);
  renderAtmosphericWeather(ctx, weather, weatherProfile, camera, time, dayPhase);

  ctx.save();
  ctx.translate(camera.shakeX, camera.shakeY);
  ctx.scale(camera.zoom, camera.zoom);
  renderParticles(ctx, particles, camera);
  ctx.restore();

  renderSurvivalHud(ctx, state, dayPhase, weatherProfile, time);
  ctx.restore();
}

export function startGame() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || 7;
  const shotParam = params.get('shot');

  const stateRef = { current: createGameState(seed) };

  function restartGame() {
    stateRef.current = createGameState(seed + Math.floor(Math.random() * 999));
    stateRef.current.screen = 'play';
  }

  bindInputHandlers(canvas, stateRef, restartGame);

  if (shotParam) {
    applyDeterministicShotScene(shotParam, stateRef.current, (stepDt) => stepSimulation(stateRef.current, stepDt));
    renderFrame(ctx, stateRef.current);
    window.__emberfenState = stateRef.current;
    return;
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += dt;
    while (accumulator >= WORLD_CONFIG.fixedStep) {
      stepSimulation(stateRef.current, WORLD_CONFIG.fixedStep);
      accumulator -= WORLD_CONFIG.fixedStep;
    }
    renderFrame(ctx, stateRef.current);
    requestAnimationFrame(frame);
  }

  window.__emberfenState = stateRef.current;
  requestAnimationFrame(frame);
}

startGame();
