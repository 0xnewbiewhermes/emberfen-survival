// Real-time offscreen dynamic lighting engine: darkness mask, flickering fire cones, and warm bloom.

export function createLightField(width = 1280, height = 800) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(width / 2);
  canvas.height = Math.floor(height / 2);
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, scale: 0.5 };
}

export function collectDynamicLights(state, time) {
  const lights = [];
  const { player, world, inventory } = state;

  // Player handheld Brass Lantern (or small personal aura)
  const hasLantern = Boolean(inventory.tools.brassLantern);
  const lanternFlicker = 1 + Math.sin(time * 9.5) * 0.03 + Math.cos(time * 15.2) * 0.018;
  const handOffsetX = Math.cos(player.facing + 0.55) * 16;
  const handOffsetY = Math.sin(player.facing + 0.55) * 16;
  lights.push({
    x: player.x + handOffsetX,
    y: player.y + handOffsetY,
    radius: (hasLantern ? 205 : 108) * lanternFlicker,
    color: hasLantern ? 'rgba(255, 204, 118, 0.92)' : 'rgba(220, 210, 180, 0.62)',
    bloomColor: hasLantern ? 'rgba(255, 168, 62, 0.09)' : 'rgba(255, 210, 140, 0.03)',
    intensity: hasLantern ? 0.92 : 0.62,
  });

  // Weapon swing fiery arc glow when using Ember Spear
  if (player.swingTimer > 0 && inventory.tools.emberSpear) {
    lights.push({
      x: player.x + Math.cos(player.facing) * 48,
      y: player.y + Math.sin(player.facing) * 48,
      radius: 120,
      color: 'rgba(255, 186, 86, 0.85)',
      bloomColor: 'rgba(255, 140, 42, 0.10)',
      intensity: 0.78,
    });
  }

  // Campfires and Lantern Towers
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.kind === 'campfire' && s.fuel > 0) {
      const fuelRatio = Math.max(0.28, s.fuel / (s.maxFuel || 100));
      const tierBoost = s.tier >= 2 ? 1.24 : 1.0;
      const flick = 1 + Math.sin(time * 11.3 + s.id * 2.1) * 0.045 + Math.cos(time * 17.7 + s.id) * 0.025;
      lights.push({
        x: s.x,
        y: s.y - 4,
        radius: (160 + 195 * fuelRatio) * tierBoost * flick,
        color: 'rgba(255, 196, 102, 1.0)',
        bloomColor: s.tier >= 2 ? 'rgba(255, 152, 48, 0.17)' : 'rgba(255, 142, 42, 0.14)',
        intensity: 1.0,
      });
    } else if (s.kind === 'lanternTower') {
      const flick = 1 + Math.sin(time * 7.8 + s.id * 3.4) * 0.025;
      lights.push({
        x: s.x,
        y: s.y - 26,
        radius: 250 * flick,
        color: 'rgba(255, 214, 134, 0.95)',
        bloomColor: 'rgba(255, 174, 68, 0.11)',
        intensity: 0.92,
      });
    } else if (s.kind === 'shelter') {
      lights.push({
        x: s.x,
        y: s.y + 8,
        radius: 118,
        color: 'rgba(255, 200, 126, 0.65)',
        bloomColor: 'rgba(255, 165, 76, 0.06)',
        intensity: 0.55,
      });
    }
  }

  // Bioluminescent Ember Vents and Glowberries
  for (let i = 0; i < world.nodes.length; i++) {
    const n = world.nodes[i];
    if (n.depleted) continue;
    if (n.kind === 'emberVent') {
      const pulse = 1 + Math.sin(time * 4.2 + n.id) * 0.08;
      lights.push({
        x: n.x,
        y: n.y,
        radius: 105 * pulse,
        color: 'rgba(255, 132, 48, 0.85)',
        bloomColor: 'rgba(255, 110, 32, 0.20)',
        intensity: 0.8,
      });
    } else if (n.kind === 'glowberryBush') {
      lights.push({
        x: n.x,
        y: n.y,
        radius: 64,
        color: 'rgba(116, 245, 202, 0.62)',
        bloomColor: 'rgba(84, 235, 190, 0.12)',
        intensity: 0.55,
      });
    }
  }

  // Glowing creature signatures (Peat-Hulk molten core, Fen-Wraith spectral lure, Mire-Stalker eyes)
  for (let i = 0; i < world.creatures.length; i++) {
    const c = world.creatures[i];
    if (c.hp <= 0) continue;
    if (c.kind === 'peatHulk') {
      lights.push({
        x: c.x,
        y: c.y - 4,
        radius: 110,
        color: 'rgba(255, 148, 44, 0.85)',
        bloomColor: 'rgba(255, 120, 32, 0.22)',
        intensity: 0.8,
      });
    } else if (c.kind === 'fenWraith') {
      lights.push({
        x: c.x,
        y: c.y - 6,
        radius: 120,
        color: 'rgba(98, 224, 248, 0.85)',
        bloomColor: 'rgba(72, 206, 245, 0.24)',
        intensity: 0.85,
      });
    } else if (c.kind === 'mireStalker') {
      lights.push({
        x: c.x,
        y: c.y,
        radius: 68,
        color: 'rgba(128, 255, 186, 0.58)',
        bloomColor: 'rgba(98, 245, 168, 0.14)',
        intensity: 0.5,
      });
    }
  }

  return lights;
}

export function renderDynamicLighting(ctx, lightField, camera, lights, dayPhase, weatherProfile, lightningFlash) {
  const { width, height } = camera;
  const lctx = lightField.ctx;
  const lw = lightField.canvas.width;
  const lh = lightField.canvas.height;
  const scale = lightField.scale;

  const effectiveDarkness = Math.min(
    0.84,
    Math.max(0.02, dayPhase.darkness + weatherProfile.darknessBoost - lightningFlash * 0.55)
  );

  // Subtle warm daytime sunlight grade
  if (effectiveDarkness < 0.20) {
    ctx.save();
    ctx.fillStyle = `rgba(${dayPhase.ambientRgb[0]}, ${dayPhase.ambientRgb[1]}, ${dayPhase.ambientRgb[2]}, ${(0.12 - effectiveDarkness * 0.4).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Build offscreen darkness shadow mask with punched radial light cutouts
  lctx.save();
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, lw, lh);
  const [r, g, b] = dayPhase.ambientRgb;
  const darkR = Math.round(r * 0.42 + 6);
  const darkG = Math.round(g * 0.45 + 10);
  const darkB = Math.round(b * 0.62 + 18);
  lctx.fillStyle = `rgba(${darkR}, ${darkG}, ${darkB}, ${effectiveDarkness.toFixed(3)})`;
  lctx.fillRect(0, 0, lw, lh);

  lctx.globalCompositeOperation = 'destination-out';
  const z = camera.zoom ?? 1;
  for (let i = 0; i < lights.length; i++) {
    const light = lights[i];
    const sx = (light.x - camera.x) * z * scale;
    const sy = (light.y - camera.y) * z * scale;
    const sr = light.radius * z * scale;
    if (sx + sr < -20 || sy + sr < -20 || sx - sr > lw + 20 || sy - sr > lh + 20) continue;

    const grad = lctx.createRadialGradient(sx, sy, sr * 0.08, sx, sy, sr);
    grad.addColorStop(0, `rgba(255,255,255,${Math.min(1, light.intensity * 1.0)})`);
    grad.addColorStop(0.52, `rgba(255,255,255,${(light.intensity * 0.68).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(sx, sy, sr, 0, Math.PI * 2);
    lctx.fill();
  }
  lctx.restore();

  // Composite atmospheric shadow mask onto main canvas
  ctx.save();
  ctx.drawImage(lightField.canvas, 0, 0, width, height);

  // Warm golden firelight wash (rich Rembrandt amber hearth glow contrasting with twilight indigo!)
  ctx.globalCompositeOperation = 'source-over';
  const warmScale = 0.34 + effectiveDarkness * 1.15;
  for (let i = 0; i < lights.length; i++) {
    const light = lights[i];
    const sx = (light.x - camera.x) * z;
    const sy = (light.y - camera.y) * z;
    const sr = light.radius * 0.88 * z;
    if (sx + sr < -40 || sy + sr < -40 || sx - sr > width + 40 || sy - sr > height + 40) continue;

    const grad = ctx.createRadialGradient(sx, sy, sr * 0.05, sx, sy, sr);
    grad.addColorStop(0, light.bloomColor.replace(/[\d.]+\)$/, (m) => `${Math.min(0.32, parseFloat(m) * 1.95 * warmScale).toFixed(3)})`));
    grad.addColorStop(0.55, light.bloomColor.replace(/[\d.]+\)$/, (m) => `${Math.min(0.16, parseFloat(m) * 0.85 * warmScale).toFixed(3)})`));
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lightning flash during storm
  if (lightningFlash > 0.02) {
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `rgba(198, 224, 255, ${(lightningFlash * 0.35).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}
