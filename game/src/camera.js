// Smooth follow camera with 2.5D cinematic zoom, mouse look-ahead, trauma shake, and threat edge projection.

import { WORLD_CONFIG } from './config.js';

export function createCamera(width = WORLD_CONFIG.viewportWidth, height = WORLD_CONFIG.viewportHeight) {
  const zoom = 1.24;
  return {
    x: WORLD_CONFIG.centerX - width / (2 * zoom),
    y: WORLD_CONFIG.centerY - height / (2 * zoom),
    width,
    height,
    zoom,
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    addShake(amount) {
      this.shake = Math.min(1, this.shake + amount);
    },
  };
}

export function screenToWorld(camera, sx, sy) {
  return {
    x: camera.x + sx / camera.zoom,
    y: camera.y + sy / camera.zoom,
  };
}

export function worldToScreen(camera, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom,
    y: (wy - camera.y) * camera.zoom,
  };
}

export function updateCamera(camera, player, world, input, dt, snap = false) {
  const viewW = camera.width / camera.zoom;
  const viewH = camera.height / camera.zoom;
  const lookX = ((input.mouseX - camera.width * 0.5) / camera.width) * 90;
  const lookY = ((input.mouseY - camera.height * 0.5) / camera.height) * 68;

  const targetX = Math.max(0, Math.min(world.width - viewW, player.x + lookX - viewW * 0.5));
  const targetY = Math.max(0, Math.min(world.height - viewH, player.y + lookY - viewH * 0.5));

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
  const margin = 54;
  const cx = camera.width * 0.5;
  const cy = camera.height * 0.5;

  for (let i = 0; i < world.creatures.length; i++) {
    const c = world.creatures[i];
    if (c.hp <= 0 || !c.aggro) continue;
    const sx = (c.x - camera.x) * camera.zoom;
    const sy = (c.y - camera.y) * camera.zoom;
    if (sx > 24 && sx < camera.width - 24 && sy > 24 && sy < camera.height - 24) continue;

    const dist = Math.hypot(c.x - player.x, c.y - player.y);
    if (dist > 960) continue;

    const ang = Math.atan2(sy - cy, sx - cx);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const tx = Math.abs(cos) > 0.001 ? (cx - margin) / Math.abs(cos) : Infinity;
    const ty = Math.abs(sin) > 0.001 ? (cy - margin) / Math.abs(sin) : Infinity;
    const t = Math.min(tx, ty);

    markers.push({
      x: cx + cos * t,
      y: cy + sin * t,
      angle: ang,
      dist,
      kind: c.kind,
      name: c.name,
      urgency: Math.max(0.3, 1 - dist / 960),
    });
  }
  return markers;
}
