// Smooth follow camera with mouse look-ahead, trauma screen shake, and off-screen threat projection.

import { WORLD_CONFIG } from './config.js';

export function createCamera(width = WORLD_CONFIG.viewportWidth, height = WORLD_CONFIG.viewportHeight) {
  return {
    x: WORLD_CONFIG.centerX - width / 2,
    y: WORLD_CONFIG.centerY - height / 2,
    width,
    height,
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    addShake(amount) {
      this.shake = Math.min(1, this.shake + amount);
    },
  };
}

export function updateCamera(camera, player, world, input, dt, snap = false) {
  // Subtle look-ahead toward cursor so the player sees danger before it closes in
  const lookX = ((input.mouseX - camera.width * 0.5) / camera.width) * 115;
  const lookY = ((input.mouseY - camera.height * 0.5) / camera.height) * 85;

  const targetX = Math.max(0, Math.min(world.width - camera.width, player.x + lookX - camera.width * 0.5));
  const targetY = Math.max(0, Math.min(world.height - camera.height, player.y + lookY - camera.height * 0.5));

  if (snap) {
    camera.x = targetX;
    camera.y = targetY;
  } else {
    const smooth = 1 - Math.exp(-7.5 * dt);
    camera.x += (targetX - camera.x) * smooth;
    camera.y += (targetY - camera.y) * smooth;
  }

  if (camera.shake > 0) {
    camera.shake = Math.max(0, camera.shake - dt * 2.6);
    const mag = camera.shake * camera.shake * 14;
    const t = world.elapsed * 58;
    camera.shakeX = Math.sin(t * 1.3) * mag;
    camera.shakeY = Math.cos(t * 1.7) * mag;
  } else {
    camera.shakeX = 0;
    camera.shakeY = 0;
  }
}

export function getOffscreenThreatMarkers(camera, world, player) {
  const markers = [];
  const margin = 48;
  const cx = camera.width * 0.5;
  const cy = camera.height * 0.5;

  for (let i = 0; i < world.creatures.length; i++) {
    const c = world.creatures[i];
    if (c.hp <= 0 || !c.aggro) continue;
    const sx = c.x - camera.x;
    const sy = c.y - camera.y;
    const onScreen = sx > 28 && sx < camera.width - 28 && sy > 28 && sy < camera.height - 28;
    if (onScreen) continue;

    const dist = Math.hypot(c.x - player.x, c.y - player.y);
    if (dist > 920) continue;

    const ang = Math.atan2(sy - cy, sx - cx);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const halfW = cx - margin;
    const halfH = cy - margin;
    const tx = Math.abs(cos) > 0.001 ? halfW / Math.abs(cos) : Infinity;
    const ty = Math.abs(sin) > 0.001 ? halfH / Math.abs(sin) : Infinity;
    const t = Math.min(tx, ty);

    markers.push({
      x: cx + cos * t,
      y: cy + sin * t,
      angle: ang,
      dist,
      kind: c.kind,
      name: c.name,
      urgency: Math.max(0.25, 1 - dist / 920),
    });
  }
  return markers;
}
