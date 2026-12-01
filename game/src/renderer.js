// Painterly 2D top-down renderer: textured peat-fen terrain, structures, articulated player, and original creatures.

import { BUILD_BLUEPRINTS, RESOURCE_META, WORLD_CONFIG } from './config.js';
import { sampleTerrainElevation } from './world.js';
import { canPlaceStructure, getPlacementPoint } from './building.js';

export function createWorldRenderer(world) {
  // Pre-bake painterly terrain map at 1:4 scale for buttery 60fps organic ground textures
  const mapScale = 4;
  const mapW = Math.ceil(world.width / mapScale);
  const mapH = Math.ceil(world.height / mapScale);
  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = mapW;
  terrainCanvas.height = mapH;
  const tctx = terrainCanvas.getContext('2d');
  const img = tctx.createImageData(mapW, mapH);
  const data = img.data;

  for (let py = 0; py < mapH; py++) {
    const wy = py * mapScale;
    for (let px = 0; px < mapW; px++) {
      const wx = px * mapScale;
      const e = sampleTerrainElevation(wx, wy, world.seed);
      const grain = (Math.sin(wx * 0.09) * Math.cos(wy * 0.09) + Math.sin((wx + wy) * 0.04)) * 7;
      let r;
      let g;
      let b;

      if (e < 0.30) {
        // Luminous deep turquoise-teal fen lagoon
        r = 22; g = 74; b = 94;
      } else if (e < 0.34) {
        // Water depth transition
        const t = (e - 0.30) / 0.04;
        r = 22 + t * 24; g = 74 + t * 38; b = 94 + t * 26;
      } else if (e < 0.415) {
        // Shallow sunlit aqua-jade fen margin
        const t = (e - 0.34) / 0.075;
        r = 46 + t * 22; g = 112 + t * 14; b = 120 - t * 32;
      } else if (e < 0.50) {
        // Rich dark peat bank
        const t = (e - 0.415) / 0.085;
        r = 62 + t * 18; g = 84 + t * 24; b = 54 - t * 6;
      } else if (e < 0.68) {
        // Painterly sage-moss meadow glade
        const t = (e - 0.50) / 0.18;
        r = 80 + t * 24; g = 110 + t * 22; b = 52 + t * 10;
      } else {
        // Warm amber-olive birch ridge highland
        const t = Math.min(1, (e - 0.68) / 0.25);
        r = 104 + t * 22; g = 132 + t * 14; b = 64 + t * 12;
      }

      // Multi-biome painterly soil patches: ochre heather, dark peat, emerald moss, and warm stone hearth ring
      const biomePatch = Math.sin(wx * 0.0085 + wy * 0.004) * Math.cos(wy * 0.0075 - wx * 0.003);
      if (e >= 0.48 && biomePatch > 0.38) {
        // Golden autumn heather patch
        const hb = Math.min(0.45, (biomePatch - 0.38) * 0.9);
        r = r * (1 - hb) + 148 * hb;
        g = g * (1 - hb) + 122 * hb;
        b = b * (1 - hb) + 56 * hb;
      } else if (e >= 0.44 && biomePatch < -0.42) {
        // Deep velvet peat moss patch
        const pb = Math.min(0.42, (-biomePatch - 0.42) * 0.85);
        r = r * (1 - pb) + 46 * pb;
        g = g * (1 - pb) + 76 * pb;
        b = b * (1 - pb) + 56 * pb;
      }

      // Subtle packed-earth clearing tone around central campsite + faint trail toward lagoon
      const campDist = Math.hypot(wx - WORLD_CONFIG.centerX, wy - WORLD_CONFIG.centerY);
      if (campDist < 205 && e >= 0.44) {
        const blend = Math.max(0, 1 - campDist / 205) * 0.52;
        r = r * (1 - blend) + 132 * blend;
        g = g * (1 - blend) + 106 * blend;
        b = b * (1 - blend) + 72 * blend;
      }

      // Crisp pale-aqua shoreline foam highlight
      if (e >= 0.330 && e <= 0.352) {
        r += 48; g += 56; b += 48;
      }

      const idx = (py * mapW + px) * 4;
      data[idx] = Math.max(0, Math.min(255, r + grain));
      data[idx + 1] = Math.max(0, Math.min(255, g + grain));
      data[idx + 2] = Math.max(0, Math.min(255, b + grain * 0.7));
      data[idx + 3] = 255;
    }
  }
  tctx.putImageData(img, 0, 0);

  return { terrainCanvas, mapScale };
}

export function renderWorldTerrain(ctx, renderer, world, camera, time) {
  const sx = Math.max(0, camera.x / renderer.mapScale);
  const sy = Math.max(0, camera.y / renderer.mapScale);
  const sw = camera.width / renderer.mapScale;
  const sh = camera.height / renderer.mapScale;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(renderer.terrainCanvas, sx, sy, sw, sh, 0, 0, camera.width, camera.height);

  // Scenic weathered timber fen-dock jutting into the southern turquoise lagoon
  const dockX = WORLD_CONFIG.centerX - 150 - camera.x;
  const dockY = WORLD_CONFIG.centerY + 218 - camera.y;
  if (dockX > -120 && dockX < camera.width + 120 && dockY > -120 && dockY < camera.height + 120) {
    ctx.save();
    ctx.translate(dockX, dockY);
    // Shimmering water reflection streaks around dock
    ctx.strokeStyle = 'rgba(180, 240, 248, 0.36)';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 4; r++) {
      const rx = -34 + r * 24 + Math.sin(time * 2 + r) * 5;
      ctx.beginPath();
      ctx.moveTo(rx, 54 + r * 7);
      ctx.lineTo(rx + 28, 54 + r * 7);
      ctx.stroke();
    }
    // Dock timber planks
    ctx.fillStyle = '#6f4c2c';
    ctx.strokeStyle = '#281a0e';
    ctx.lineWidth = 1.8;
    for (let p = 0; p < 7; p++) {
      ctx.fillRect(-24, p * 11, 48, 9);
      ctx.strokeRect(-24, p * 11, 48, 9);
    }
    // Mooring pilings & coiled rope
    ctx.fillStyle = '#4e331b';
    for (const [px, py] of [[-24, 4], [24, 4], [-24, 68], [24, 68]]) {
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Subtle animated water shimmer ripples & lily pads
  for (let i = 0; i < world.pools.length; i++) {
    const p = world.pools[i];
    const px = p.x - camera.x;
    const py = p.y - camera.y;
    if (px < -40 || py < -40 || px > camera.width + 40 || py > camera.height + 40) continue;

    // Gentle water specular ring
    const ripple = (Math.sin(time * 1.9 + p.angle) * 0.5 + 0.5) * 6;
    ctx.strokeStyle = 'rgba(155, 224, 228, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(px, py, p.radius + ripple, (p.radius + ripple) * 0.58, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Lily pad with notched leaf
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p.angle + Math.sin(time + p.x) * 0.08);
    ctx.fillStyle = '#3b7c54';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.52, 0.25, Math.PI * 2 - 0.25);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5fa370';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    if (p.hasBloom) {
      ctx.fillStyle = '#f5e4bc';
      ctx.beginPath();
      ctx.arc(2, -1, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2b84b';
      ctx.beginPath();
      ctx.arc(2, -1, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Ground flora, moss tufts, and pebbles
  for (let i = 0; i < world.decor.length; i++) {
    const d = world.decor[i];
    const dx = d.x - camera.x;
    const dy = d.y - camera.y;
    if (dx < -20 || dy < -20 || dx > camera.width + 20 || dy > camera.height + 20) continue;

    if (d.kind === 'fern') {
      ctx.strokeStyle = d.tint > 0.5 ? 'rgba(62, 102, 48, 0.72)' : 'rgba(136, 152, 68, 0.65)';
      ctx.lineWidth = 1.8;
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx + b * d.size * 0.75, dy - d.size * 1.15);
        ctx.stroke();
      }
    } else if (d.kind === 'moss') {
      ctx.fillStyle = 'rgba(128, 154, 72, 0.36)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, d.size * 1.35, d.size * 0.78, d.angle, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(112, 122, 118, 0.55)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, d.size * 0.85, d.size * 0.55, d.angle, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function renderSortedWorldEntities(ctx, state, dayPhase, time) {
  const { world, player, camera, inventory } = state;
  const drawList = [];

  // Collect visible resource nodes
  for (let i = 0; i < world.nodes.length; i++) {
    const n = world.nodes[i];
    if (n.depleted) continue;
    if (n.x - camera.x < -100 || n.x - camera.x > camera.width + 100) continue;
    if (n.y - camera.y < -120 || n.y - camera.y > camera.height + 120) continue;
    drawList.push({ sortY: n.y, kind: 'node', ref: n });
  }

  // Collect visible built structures
  for (let i = 0; i < world.structures.length; i++) {
    const s = world.structures[i];
    if (s.x - camera.x < -110 || s.x - camera.x > camera.width + 110) continue;
    if (s.y - camera.y < -110 || s.y - camera.y > camera.height + 110) continue;
    drawList.push({ sortY: s.kind === 'spikeTrap' ? s.y - 30 : s.y, kind: 'structure', ref: s });
  }

  // Collect pickups
  for (let i = 0; i < world.pickups.length; i++) {
    const p = world.pickups[i];
    drawList.push({ sortY: p.y, kind: 'pickup', ref: p });
  }

  // Collect creatures
  for (let i = 0; i < world.creatures.length; i++) {
    const c = world.creatures[i];
    if (c.hp <= 0) continue;
    if (c.x - camera.x < -100 || c.x - camera.x > camera.width + 100) continue;
    if (c.y - camera.y < -100 || c.y - camera.y > camera.height + 100) continue;
    drawList.push({ sortY: c.y, kind: 'creature', ref: c });
  }

  // Collect player
  if (player.alive) {
    drawList.push({ sortY: player.y, kind: 'player', ref: player });
  }

  drawList.sort((a, b) => a.sortY - b.sortY);

  for (let i = 0; i < drawList.length; i++) {
    const item = drawList[i];
    if (item.kind === 'node') renderResourceNode(ctx, item.ref, camera, dayPhase, time, player);
    else if (item.kind === 'structure') renderStructure(ctx, item.ref, camera, dayPhase, time);
    else if (item.kind === 'pickup') renderPickup(ctx, item.ref, camera);
    else if (item.kind === 'creature') renderCreature(ctx, item.ref, camera, time);
    else if (item.kind === 'player') renderPlayer(ctx, item.ref, inventory, camera, time);
  }
}

function drawGroundShadow(ctx, sx, sy, rx, ry, dayPhase) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 14, 16, 0.34)';
  ctx.beginPath();
  ctx.ellipse(sx + dayPhase.shadowDx * 9, sy + dayPhase.shadowDy * 6 + 6, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderResourceNode(ctx, node, camera, dayPhase, time, player) {
  const sx = node.x - camera.x;
  const sy = node.y - camera.y;
  const shake = node.hitFlash > 0 ? Math.sin(time * 55) * 3.5 : 0;

  ctx.save();
  ctx.translate(sx + shake, sy);

  if (node.kind === 'bogBirch') {
    const sc = node.scale;
    const sway = Math.sin(time * 1.8 + node.swayPhase) * 3.2;
    drawGroundShadow(ctx, 0, 4, 34 * sc, 18 * sc, dayPhase);

    // Gnarled birch roots & pale-bark trunk
    ctx.fillStyle = '#d4cbb8';
    ctx.strokeStyle = '#3f3830';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9 * sc, 8 * sc);
    ctx.quadraticCurveTo(-6 * sc, -14 * sc, -4 * sc + sway * 0.25, -36 * sc);
    ctx.lineTo(5 * sc + sway * 0.25, -36 * sc);
    ctx.quadraticCurveTo(6 * sc, -14 * sc, 10 * sc, 8 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Birch bark stripes
    ctx.strokeStyle = '#4c4237';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5 * sc, -6 * sc); ctx.lineTo(2 * sc, -5 * sc);
    ctx.moveTo(-3 * sc, -18 * sc); ctx.lineTo(4 * sc, -17 * sc);
    ctx.stroke();

    // Fade canopy slightly if player is walking behind it
    const distP = Math.hypot(player.x - node.x, player.y - (node.y - 26));
    if (distP < 56 && player.y < node.y) ctx.globalAlpha = 0.62;

    // Multi-layered painterly foliage clusters (sage green + golden birch tips)
    const leafColors = node.variant === 0
      ? ['#2f5438', '#447244', '#6b944f', '#c7a454']
      : node.variant === 1
      ? ['#365a3c', '#537e47', '#899f4c', '#d4ae58']
      : ['#2a4c36', '#3d6946', '#618b50', '#b59a4e'];

    const blobs = [
      { ox: -16, oy: -42, r: 22, c: leafColors[0] },
      { ox: 15, oy: -40, r: 21, c: leafColors[0] },
      { ox: 0, oy: -56, r: 25, c: leafColors[1] },
      { ox: -11, oy: -52, r: 17, c: leafColors[2] },
      { ox: 12, oy: -50, r: 16, c: leafColors[2] },
      { ox: 2, oy: -62, r: 13, c: leafColors[3] },
    ];
    for (const b of blobs) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc((b.ox + sway) * sc, b.oy * sc, b.r * sc, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (node.kind === 'fenWillow') {
    // Weeping Fen-Willow: gnarled twisted trunk with drooping turquoise-olive willow curtains
    const sc = node.scale;
    const sway = Math.sin(time * 2.1 + node.swayPhase) * 4.2;
    drawGroundShadow(ctx, 0, 5, 38 * sc, 20 * sc, dayPhase);

    ctx.fillStyle = '#5c4b3c';
    ctx.strokeStyle = '#241c16';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-11 * sc, 9 * sc);
    ctx.quadraticCurveTo(-5 * sc, -14 * sc, -6 * sc, -36 * sc);
    ctx.lineTo(7 * sc, -36 * sc);
    ctx.quadraticCurveTo(5 * sc, -14 * sc, 12 * sc, 9 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const distP = Math.hypot(player.x - node.x, player.y - (node.y - 26));
    if (distP < 58 && player.y < node.y) ctx.globalAlpha = 0.62;

    // Arching willow crown
    ctx.fillStyle = '#2b594c';
    ctx.beginPath();
    ctx.ellipse(sway * 0.4, -46 * sc, 31 * sc, 22 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#477d66';
    ctx.beginPath();
    ctx.ellipse(sway * 0.5 - 4, -52 * sc, 23 * sc, 15 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hanging weeping willow tendrils swaying gently
    ctx.strokeStyle = '#6da683';
    ctx.lineWidth = 2.6;
    for (let f = -3; f <= 3; f++) {
      const fx = f * 8.5 * sc;
      ctx.beginPath();
      ctx.moveTo(fx + sway * 0.3, -44 * sc);
      ctx.quadraticCurveTo(fx + sway * 0.8, -22 * sc, fx + sway * 1.15, (-6 + Math.abs(f) * 3) * sc);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (node.kind === 'amberPine') {
    // Tall jagged highland Amber-Pine with layered dark spruce boughs & warm resin cones
    const sc = node.scale;
    const sway = Math.sin(time * 1.5 + node.swayPhase) * 2.4;
    drawGroundShadow(ctx, 0, 5, 32 * sc, 17 * sc, dayPhase);

    ctx.fillStyle = '#5c3c24';
    ctx.strokeStyle = '#21150c';
    ctx.lineWidth = 2;
    ctx.fillRect(-6 * sc, -16 * sc, 12 * sc, 25 * sc);
    ctx.strokeRect(-6 * sc, -16 * sc, 12 * sc, 25 * sc);

    const distP = Math.hypot(player.x - node.x, player.y - (node.y - 30));
    if (distP < 56 && player.y < node.y) ctx.globalAlpha = 0.62;

    const tiers = [
      { y: -12, w: 34, h: 28, c: '#1f4236' },
      { y: -30, w: 28, h: 27, c: '#2a5642' },
      { y: -48, w: 21, h: 26, c: '#3b6f4e' },
      { y: -64, w: 13, h: 20, c: '#5c8b58' },
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.c;
      ctx.strokeStyle = '#14261f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo((-t.w + sway * 0.3) * sc, t.y * sc);
      ctx.lineTo((sway * 0.8) * sc, (t.y - t.h) * sc);
      ctx.lineTo((t.w + sway * 0.3) * sc, t.y * sc);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Warm amber sap beads glinting on boughs
    ctx.fillStyle = '#ebb04a';
    ctx.beginPath();
    ctx.arc(-8 * sc, -24 * sc, 2.8 * sc, 0, Math.PI * 2);
    ctx.arc(7 * sc, -38 * sc, 2.5 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (node.kind === 'basaltOutcrop') {
    const sc = node.scale;
    drawGroundShadow(ctx, 0, 2, 28 * sc, 15 * sc, dayPhase);
    ctx.fillStyle = '#4c5961';
    ctx.strokeStyle = '#232a2f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-24 * sc, 6 * sc);
    ctx.lineTo(-16 * sc, -18 * sc);
    ctx.lineTo(4 * sc, -24 * sc);
    ctx.lineTo(22 * sc, -10 * sc);
    ctx.lineTo(20 * sc, 10 * sc);
    ctx.lineTo(-12 * sc, 14 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lit flint facets
    ctx.fillStyle = '#7e939e';
    ctx.beginPath();
    ctx.moveTo(-14 * sc, -14 * sc);
    ctx.lineTo(4 * sc, -21 * sc);
    ctx.lineTo(10 * sc, -4 * sc);
    ctx.lineTo(-8 * sc, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#b9cbd4';
    ctx.beginPath();
    ctx.moveTo(-4 * sc, -17 * sc);
    ctx.lineTo(4 * sc, -20 * sc);
    ctx.lineTo(6 * sc, -10 * sc);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === 'emberVent') {
    drawGroundShadow(ctx, 0, 2, 26, 14, dayPhase);
    // Cracked dark peat-stone mound with glowing magma ember fissures
    ctx.fillStyle = '#383032';
    ctx.strokeStyle = '#1b1617';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.lineTo(-14, -14);
    ctx.lineTo(2, -19);
    ctx.lineTo(19, -9);
    ctx.lineTo(21, 8);
    ctx.lineTo(-8, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const pulse = 0.78 + Math.sin(time * 4.5 + node.id) * 0.22;
    ctx.strokeStyle = `rgba(255, 138, 38, ${pulse})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-10, -4); ctx.lineTo(0, -10); ctx.lineTo(11, -2);
    ctx.moveTo(0, -10); ctx.lineTo(2, 6);
    ctx.stroke();

    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.arc(0, -8, 5 * pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.kind === 'glowberryBush') {
    drawGroundShadow(ctx, 0, 2, 20, 11, dayPhase);
    ctx.fillStyle = '#254c3b';
    ctx.beginPath();
    ctx.arc(-8, -3, 12, 0, Math.PI * 2);
    ctx.arc(8, -2, 11, 0, Math.PI * 2);
    ctx.arc(0, -9, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#397358';
    ctx.beginPath();
    ctx.arc(-3, -10, 9, 0, Math.PI * 2);
    ctx.arc(7, -6, 7, 0, Math.PI * 2);
    ctx.fill();

    // Luminous teal-jade glowberries
    const berries = [[-9, -6], [2, -14], [10, -4], [-2, -2], [6, -11]];
    for (const [bx, by] of berries) {
      ctx.fillStyle = '#7effd2';
      ctx.beginPath();
      ctx.arc(bx, by, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx - 1, by - 1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (node.kind === 'reedClump') {
    const sway = Math.sin(time * 2.4 + node.swayPhase) * 3.5;
    for (let r = -2; r <= 2; r++) {
      ctx.strokeStyle = r % 2 === 0 ? '#799346' : '#a8b85a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(r * 5, 6);
      ctx.quadraticCurveTo(r * 6 + sway * 0.5, -10, r * 7 + sway, -24 - Math.abs(r) * 2);
      ctx.stroke();

      // Golden cattail plume
      ctx.fillStyle = '#6c492c';
      ctx.beginPath();
      ctx.ellipse(r * 7 + sway, -20 - Math.abs(r) * 2, 2.6, 6.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hit flash & subtle resource HP bar when partially harvested
  if (node.hp < node.maxHp) {
    const ratio = node.hp / node.maxHp;
    ctx.fillStyle = 'rgba(14, 18, 20, 0.8)';
    ctx.fillRect(-18, 16, 36, 5);
    ctx.fillStyle = '#f2c166';
    ctx.fillRect(-17, 17, 34 * ratio, 3);
  }
  ctx.restore();
}

function renderStructure(ctx, s, camera, dayPhase, time) {
  const sx = s.x - camera.x;
  const sy = s.y - camera.y;
  const flash = s.hitFlash > 0;

  ctx.save();
  ctx.translate(sx, sy);

  if (s.kind === 'campfire') {
    const isBrazier = (s.tier ?? 1) >= 2;
    drawGroundShadow(ctx, 0, 2, isBrazier ? 34 : 30, isBrazier ? 18 : 16, dayPhase);

    // Hearth stone ring (or Tier-2 wrought-iron Ember Brazier rim!)
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.fillStyle = isBrazier ? (i % 2 === 0 ? '#5b565e' : '#b8823c') : (i % 2 === 0 ? '#768288' : '#5c666c');
      ctx.strokeStyle = '#252b2e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(Math.cos(ang) * (isBrazier ? 24 : 21), Math.sin(ang) * (isBrazier ? 17 : 15), 7.5, 5.5, ang, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (isBrazier) {
      ctx.strokeStyle = '#d9a44c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ash pit + crossed logs
    ctx.fillStyle = s.fuel > 0 ? '#3e2318' : '#2a2828';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#694225';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(12, 6);
    ctx.moveTo(-11, 6); ctx.lineTo(11, -6);
    ctx.stroke();

    // Animated roaring multi-tongue fire
    if (s.fuel > 0) {
      const ratio = Math.max(0.35, s.fuel / s.maxFuel);
      const flick = Math.sin(time * 15 + s.id) * 3.5;
      const h = (26 + flick) * ratio;

      ctx.fillStyle = '#ff6a1a';
      ctx.beginPath();
      ctx.moveTo(-13 * ratio, 3);
      ctx.quadraticCurveTo(-11 * ratio, -h * 0.7, flick * 0.4, -h);
      ctx.quadraticCurveTo(12 * ratio, -h * 0.65, 13 * ratio, 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffbe3b';
      ctx.beginPath();
      ctx.moveTo(-8 * ratio, 2);
      ctx.quadraticCurveTo(-6 * ratio, -h * 0.52, -flick * 0.3, -h * 0.78);
      ctx.quadraticCurveTo(7 * ratio, -h * 0.5, 8 * ratio, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fff6c4';
      ctx.beginPath();
      ctx.arc(0, -4 * ratio, 5 * ratio, 0, Math.PI * 2);
      ctx.fill();

      // Roasting wooden spit with sizzling meat skewer over the hearth
      ctx.strokeStyle = '#5c3c22';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-22, 6); ctx.lineTo(-19, -22);
      ctx.moveTo(22, 6); ctx.lineTo(19, -22);
      ctx.moveTo(-20, -19); ctx.lineTo(20, -19);
      ctx.stroke();
      ctx.fillStyle = '#bf5d34';
      ctx.beginPath();
      ctx.ellipse(0, -19, 8.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2b574';
      ctx.beginPath();
      ctx.ellipse(-2, -20, 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp fuel ring gauge beneath campfire
    ctx.fillStyle = 'rgba(15, 18, 20, 0.78)';
    ctx.fillRect(-20, 20, 40, 5);
    ctx.fillStyle = s.fuel > 30 ? '#ff9f38' : '#ff5247';
    ctx.fillRect(-19, 21, 38 * (s.fuel / s.maxFuel), 3);
  } else if (s.kind === 'palisade') {
    drawGroundShadow(ctx, 0, 3, 24, 12, dayPhase);
    // Three sharpened timber stakes lashed with reed cord
    const stakes = [-12, 0, 12];
    for (const ox of stakes) {
      ctx.fillStyle = flash ? '#fff2cc' : '#8a5d36';
      ctx.strokeStyle = '#2c1e12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ox - 6, 10);
      ctx.lineTo(ox - 6, -18);
      ctx.lineTo(ox, -28);
      ctx.lineTo(ox + 6, -18);
      ctx.lineTo(ox + 6, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Highlight edge
      ctx.fillStyle = '#b88450';
      ctx.fillRect(ox - 3, -17, 3, 24);
    }
    // Horizontal cross-beam & lashing
    ctx.fillStyle = '#6d4727';
    ctx.fillRect(-18, -8, 36, 7);
    ctx.strokeStyle = '#d4be88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -10); ctx.lineTo(-12, 0);
    ctx.moveTo(12, -10); ctx.lineTo(12, 0);
    ctx.stroke();
  } else if (s.kind === 'palisadeGate') {
    drawGroundShadow(ctx, 0, 3, 28, 12, dayPhase);
    // Double iron-hinged fort gate posts with overhead lintel beam
    ctx.fillStyle = flash ? '#fff2cc' : '#734b28';
    ctx.strokeStyle = '#26180d';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-22, -26, 9, 36);
    ctx.strokeRect(-22, -26, 9, 36);
    ctx.fillRect(13, -26, 9, 36);
    ctx.strokeRect(13, -26, 9, 36);
    // Hinged timber crossbar & brass latch
    ctx.fillStyle = '#a47240';
    ctx.fillRect(-13, -12, 26, 12);
    ctx.strokeRect(-13, -12, 26, 12);
    ctx.fillStyle = '#e0b75e';
    ctx.fillRect(-3, -9, 6, 6);
    // Overhead gate arch beam
    ctx.fillStyle = '#5e3c1f';
    ctx.fillRect(-25, -30, 50, 7);
    ctx.strokeRect(-25, -30, 50, 7);
  } else if (s.kind === 'shelter') {
    drawGroundShadow(ctx, 0, 10, 58, 30, dayPhase);

    // Stacked firewood logs beside the shelter wall
    for (let log = 0; log < 3; log++) {
      ctx.fillStyle = '#7c512d';
      ctx.strokeStyle = '#2a1b0f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(36, 4 + log * 6, 18, 6, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Timber log base walls
    ctx.fillStyle = '#5c3c21';
    ctx.strokeStyle = '#24160b';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-44, -2, 88, 26);
    ctx.strokeRect(-44, -2, 88, 26);

    // Warm dark interior doorway + hearth-rug floor
    ctx.fillStyle = '#1b1412';
    ctx.beginPath();
    ctx.moveTo(-16, 24);
    ctx.lineTo(-14, 0);
    ctx.quadraticCurveTo(0, -10, 14, 0);
    ctx.lineTo(16, 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9c5432';
    ctx.fillRect(-10, 14, 20, 9);

    // Peaked woven golden-reed thatched roof with overhanging eaves
    ctx.fillStyle = flash ? '#fff2cc' : '#c2994c';
    ctx.strokeStyle = '#382712';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-54, 4);
    ctx.lineTo(0, -48);
    ctx.lineTo(54, 4);
    ctx.lineTo(42, 10);
    ctx.lineTo(0, -32);
    ctx.lineTo(-42, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rich thatched roof upper slope
    ctx.fillStyle = '#a8803a';
    ctx.beginPath();
    ctx.moveTo(-48, 2);
    ctx.lineTo(0, -44);
    ctx.lineTo(48, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layered thatch ribs & sunlit roof ridges
    ctx.strokeStyle = '#7a5824';
    ctx.lineWidth = 1.8;
    for (let step = 1; step <= 4; step++) {
      const t = step / 5;
      const y = -44 + t * 44;
      const hw = t * 45;
      ctx.beginPath();
      ctx.moveTo(-hw, y);
      ctx.lineTo(hw, y);
      ctx.stroke();
    }
    // Crossed timber apex rafters + warm hanging fen-charm
    ctx.strokeStyle = '#4e3118';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-8, -50); ctx.lineTo(8, -36);
    ctx.moveTo(8, -50); ctx.lineTo(-8, -36);
    ctx.stroke();
    ctx.fillStyle = '#ffcf70';
    ctx.beginPath();
    ctx.arc(0, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'workbench') {
    drawGroundShadow(ctx, 0, 4, 32, 16, dayPhase);
    // Heavy oak legs
    ctx.fillStyle = '#4e331c';
    ctx.fillRect(-24, -4, 7, 18);
    ctx.fillRect(17, -4, 7, 18);
    // Timber bench tabletop
    ctx.fillStyle = flash ? '#fff2cc' : '#9c6b3d';
    ctx.strokeStyle = '#2d1d10';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-28, -18, 56, 20);
    ctx.strokeRect(-28, -18, 56, 20);
    // Stone anvil + saw blade + ember crystal on tabletop
    ctx.fillStyle = '#73828a';
    ctx.fillRect(-20, -14, 15, 10);
    ctx.fillStyle = '#d4dee3';
    ctx.fillRect(2, -13, 18, 4);
    ctx.fillStyle = '#ffae42';
    ctx.beginPath();
    ctx.arc(14, -4, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'lanternTower') {
    drawGroundShadow(ctx, 0, 3, 20, 10, dayPhase);
    // Stone plinth & timber post
    ctx.fillStyle = '#606c73';
    ctx.beginPath();
    ctx.ellipse(0, 6, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6e4928';
    ctx.strokeStyle = '#271a0e';
    ctx.lineWidth = 2;
    ctx.fillRect(-5, -42, 10, 48);
    ctx.strokeRect(-5, -42, 10, 48);

    // Crossbar & hanging wrought-brass lantern
    ctx.fillRect(-14, -42, 28, 5);
    ctx.fillStyle = '#d4a64a';
    ctx.strokeStyle = '#3b290f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.rect(-8, -36, 16, 18);
    ctx.fill();
    ctx.stroke();

    // Glowing golden beacon flame inside cage
    const glow = 0.85 + Math.sin(time * 9 + s.id) * 0.15;
    ctx.fillStyle = `rgba(255, 232, 148, ${glow})`;
    ctx.beginPath();
    ctx.arc(0, -27, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -27, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'spikeTrap') {
    // Timber base frame with sharp flint spikes
    ctx.fillStyle = '#5a3d24';
    ctx.strokeStyle = '#261a10';
    ctx.lineWidth = 1.8;
    ctx.fillRect(-18, -14, 36, 28);
    ctx.strokeRect(-18, -14, 36, 28);
    const pts = [[-10, -4], [0, -6], [10, -4], [-8, 8], [8, 8]];
    for (const [px, py] of pts) {
      ctx.fillStyle = '#c8d6dd';
      ctx.strokeStyle = '#2a3338';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px - 4, py + 4);
      ctx.lineTo(px, py - 11);
      ctx.lineTo(px + 4, py + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Structure durability bar when damaged
  if (s.hp < s.maxHp) {
    const ratio = s.hp / s.maxHp;
    ctx.fillStyle = 'rgba(12, 16, 18, 0.85)';
    ctx.fillRect(-22, 18, 44, 6);
    ctx.fillStyle = ratio > 0.45 ? '#7ed484' : '#ff6a5c';
    ctx.fillRect(-21, 19, 42 * ratio, 4);
  }
  ctx.restore();
}

function renderPickup(ctx, p, camera) {
  const sx = p.x - camera.x;
  const sy = p.y - camera.y + Math.sin(p.bobPhase) * 3.5;
  const meta = RESOURCE_META[p.resource] ?? { color: '#d8a66e', accent: '#fff2cc' };

  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 9, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = meta.color;
  ctx.strokeStyle = '#1b2022';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = meta.accent;
  ctx.beginPath();
  ctx.arc(-2.5, -2.5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderPlayer(ctx, player, inventory, camera, time) {
  const sx = player.x - camera.x;
  const sy = player.y - camera.y;
  const bob = Math.sin(player.walkCycle) * 2.2;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.18, 1.18);

  // Soft shadow
  ctx.fillStyle = 'rgba(6, 12, 14, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dodge trail halo
  if (player.dodgeTimer > 0) {
    ctx.strokeStyle = 'rgba(255, 224, 142, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Swinging or held weapon (Flint Axe or glowing Ember Spear)
  const weaponId = player.swingTimer > 0
    ? player.swingWeapon
    : inventory.tools.emberSpear ? 'emberSpear' : 'flintAxe';
  const swingProg = player.swingTimer > 0 ? 1 - player.swingTimer / player.swingDuration : 0;
  const weaponAngle = player.swingTimer > 0
    ? player.swingAngle - 1.15 + swingProg * 2.3
    : player.facing + 0.35;

  ctx.save();
  ctx.rotate(weaponAngle);
  if (weaponId === 'emberSpear') {
    // Long ash-wood spear with blazing ember-forged tip
    ctx.strokeStyle = '#6c4424';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(44, 0);
    ctx.stroke();

    ctx.fillStyle = '#ffae3b';
    ctx.strokeStyle = '#47210c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(40, -6);
    ctx.lineTo(58, 0);
    ctx.lineTo(40, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff8cf';
    ctx.beginPath();
    ctx.moveTo(44, -2.5);
    ctx.lineTo(54, 0);
    ctx.lineTo(44, 2.5);
    ctx.closePath();
    ctx.fill();
  } else {
    // Flint Axe
    ctx.strokeStyle = '#744b28';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.fillStyle = '#b4c6cf';
    ctx.strokeStyle = '#222b30';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(22, -2);
    ctx.lineTo(32, -12);
    ctx.lineTo(36, 0);
    ctx.lineTo(24, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Leather survival pack behind shoulders
  ctx.save();
  ctx.rotate(player.facing);
  ctx.fillStyle = '#6b4527';
  ctx.strokeStyle = '#24160b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-18, -11, 10, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Oiled moss-green hooded fen-ranger cloak
  ctx.fillStyle = player.hitFlash > 0 ? '#ff9d8f' : '#2e5c45';
  ctx.strokeStyle = '#14261d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, bob * 0.4, 16, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Briar Mantle bronze-stitched armor pauldrons when crafted!
  if (inventory.tools.briarMantle) {
    ctx.fillStyle = '#c28d42';
    ctx.strokeStyle = '#3b260c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-11, -3 + bob * 0.4, 6.5, 4.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(11, -3 + bob * 0.4, 6.5, 4.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Amber scarf trim & hood
  ctx.fillStyle = player.hitFlash > 0 ? '#ffe0d4' : '#c98838';
  ctx.beginPath();
  ctx.arc(0, -2 + bob * 0.4, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#3d7456';
  ctx.strokeStyle = '#182b21';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(Math.cos(player.facing) * 2, -4 + bob * 0.4, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp bright eyes looking toward facing direction
  const fx = Math.cos(player.facing);
  const fy = Math.sin(player.facing);
  ctx.fillStyle = '#f5e4c3';
  ctx.beginPath();
  ctx.arc(fx * 6 - fy * 3, -4 + fy * 5 + fx * 3, 2.1, 0, Math.PI * 2);
  ctx.arc(fx * 6 + fy * 3, -4 + fy * 5 - fx * 3, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Handheld glowing Brass Lantern on off-hand side
  const lx = Math.cos(player.facing + 0.9) * 15;
  const ly = Math.sin(player.facing + 0.9) * 15;
  if (inventory.tools.brassLantern) {
    ctx.fillStyle = '#d4a348';
    ctx.strokeStyle = '#33220b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 240, 165, ${0.85 + Math.sin(time * 12) * 0.15})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function renderCreature(ctx, c, camera, time) {
  const sx = c.x - camera.x;
  const sy = c.y - camera.y;
  const flash = c.hitFlash > 0;

  ctx.save();
  ctx.translate(sx, sy);

  // Ground shadow
  ctx.fillStyle = 'rgba(4, 8, 12, 0.50)';
  ctx.beginPath();
  ctx.ellipse(0, c.radius * 0.65, c.radius * 1.25, c.radius * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp tactical aggro ring + directional attack telegraph wedge under hostile threats!
  if (c.aggro) {
    const pulse = 0.44 + Math.sin(time * 9 + c.id) * 0.22;
    ctx.strokeStyle = c.kind === 'fenWraith'
      ? `rgba(98, 228, 255, ${pulse.toFixed(3)})`
      : c.lungeTimer > 0
      ? 'rgba(255, 208, 92, 0.94)'
      : `rgba(255, 86, 72, ${pulse.toFixed(3)})`;
    ctx.lineWidth = c.lungeTimer > 0 ? 3.2 : 2.1;
    ctx.beginPath();
    ctx.ellipse(0, 6, c.radius * 1.48, c.radius * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Forward lunge / slam telegraph wedge showing strike trajectory before impact
    if (c.kind === 'mireStalker' || c.kind === 'peatHulk') {
      ctx.save();
      ctx.rotate(c.facing);
      ctx.fillStyle = c.lungeTimer > 0 ? 'rgba(255, 190, 74, 0.28)' : 'rgba(255, 78, 66, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, c.radius * 2.45, -0.48, 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.scale(1.26, 1.26);
  ctx.rotate(c.facing);

  if (c.kind === 'mireStalker') {
    // Lean 6-legged shadow predator with thorny bone antlers & luminous jade eyes
    const legSwing = Math.sin(c.animPhase) * 6;
    ctx.strokeStyle = flash ? '#ffde9e' : '#171529';
    ctx.lineWidth = 3.6;
    for (let l = -1; l <= 1; l++) {
      const lx = l * 9;
      ctx.beginPath();
      ctx.moveTo(lx, -6); ctx.lineTo(lx + legSwing * (l === 0 ? -1 : 1), -25);
      ctx.moveTo(lx, 6); ctx.lineTo(lx - legSwing * (l === 0 ? -1 : 1), 25);
      ctx.stroke();
    }

    // Armored midnight-violet spine body (keeps dark contrast even on hit-flash rim!)
    ctx.fillStyle = flash ? '#59335c' : '#261d3d';
    ctx.strokeStyle = flash ? '#fff0b3' : '#967ee0';
    ctx.lineWidth = flash ? 3.2 : 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Jagged pale-bone antler horns forward
    ctx.strokeStyle = '#ebe3ca';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, -7); ctx.lineTo(31, -16); ctx.lineTo(25, -4);
    ctx.moveTo(14, 7); ctx.lineTo(31, 16); ctx.lineTo(25, 4);
    ctx.stroke();

    // Luminous jade predator eyes with bright bloom halo (cuts through dusk!)
    ctx.fillStyle = 'rgba(94, 255, 176, 0.38)';
    ctx.beginPath();
    ctx.arc(16, -4.5, 7.2, 0, Math.PI * 2);
    ctx.arc(16, 4.5, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7effc4';
    ctx.beginPath();
    ctx.arc(16, -4.5, 3.9, 0, Math.PI * 2);
    ctx.arc(16, 4.5, 3.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'peatHulk') {
    // Massive mossy-basalt siege brute with glowing molten amber core
    const stomp = Math.sin(c.animPhase * 0.7) * 4;
    ctx.fillStyle = flash ? '#6b4f3a' : '#353e37';
    ctx.strokeStyle = flash ? '#ffe6a6' : '#141a16';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(17 + stomp, -23, 12.5, 0, Math.PI * 2);
    ctx.arc(17 - stomp, 23, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#5c4636' : '#3d473e';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 28, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4c7844';
    ctx.beginPath();
    ctx.arc(-8, -14, 11, 0, Math.PI * 2);
    ctx.arc(-8, 14, 11, 0, Math.PI * 2);
    ctx.fill();

    // Glowing molten-amber cracked core on back & eyes
    const pulse = 0.82 + Math.sin(time * 6 + c.id) * 0.18;
    ctx.fillStyle = `rgba(255, 136, 28, ${pulse})`;
    ctx.beginPath();
    ctx.arc(-4, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath();
    ctx.arc(-4, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffbe42';
    ctx.beginPath();
    ctx.arc(19, -6, 3.6, 0, Math.PI * 2);
    ctx.arc(19, 6, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'fenWraith') {
    const floatOff = Math.sin(time * 4 + c.id) * 4;
    ctx.translate(floatOff, 0);

    for (let t = -1; t <= 1; t++) {
      ctx.strokeStyle = 'rgba(92, 226, 250, 0.72)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-6, t * 8);
      ctx.quadraticCurveTo(-22, t * 15 + Math.sin(time * 7 + t) * 5, -36, t * 7);
      ctx.stroke();
    }

    ctx.fillStyle = flash ? '#82d8f0' : 'rgba(34, 134, 174, 0.92)';
    ctx.strokeStyle = '#baf8ff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(2, 0, 19, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e0fdff';
    ctx.beginPath();
    ctx.arc(7, 0, 6.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Thorn-Boar: bristled russet hide & curved ivory tusks
    ctx.fillStyle = flash ? '#9c6348' : '#734a36';
    ctx.strokeStyle = '#24160e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f5ebd0';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(15, -6); ctx.quadraticCurveTo(26, -12, 23, -2);
    ctx.moveTo(15, 6); ctx.quadraticCurveTo(26, 12, 23, 2);
    ctx.stroke();

    ctx.fillStyle = '#1b1410';
    ctx.beginPath();
    ctx.arc(12, -5, 2.3, 0, Math.PI * 2);
    ctx.arc(12, 5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Crisp enemy health bar when hostile or wounded
  if (c.hp < c.maxHp || c.aggro) {
    const bw = c.kind === 'peatHulk' ? 58 : 46;
    const by = -c.radius * 1.25 - 16;
    ctx.fillStyle = 'rgba(10, 14, 18, 0.88)';
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = c.kind === 'fenWraith' ? '#5edcff' : '#f0564a';
    ctx.fillRect(-bw / 2, by, bw * (c.hp / c.maxHp), 5);
  }
  ctx.restore();
}

export function renderBuildPreview(ctx, state) {
  const { inventory, player, world, camera, input } = state;
  if (!inventory.selectedBlueprint || !player.alive) return;

  const spec = BUILD_BLUEPRINTS[inventory.selectedBlueprint];
  if (!spec) return;
  const mouseWorldX = input.mouseX + camera.x;
  const mouseWorldY = input.mouseY + camera.y;
  const pt = getPlacementPoint(player, mouseWorldX, mouseWorldY, inventory.selectedBlueprint);
  const check = canPlaceStructure(world, inventory, inventory.selectedBlueprint, pt.x, pt.y, player);

  const sx = pt.x - camera.x;
  const sy = pt.y - camera.y;

  ctx.save();
  ctx.translate(sx, sy);

  // Light / shelter radius ring preview
  if (spec.lightRadius || spec.shelterRadius) {
    ctx.strokeStyle = check.ok ? 'rgba(255, 214, 116, 0.35)' : 'rgba(255, 96, 86, 0.25)';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, spec.lightRadius ?? spec.shelterRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = check.ok ? 'rgba(110, 232, 152, 0.32)' : 'rgba(242, 92, 82, 0.32)';
  ctx.strokeStyle = check.ok ? '#8ef5b2' : '#ff7b70';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, spec.radius + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff5dc';
  ctx.strokeStyle = 'rgba(10, 14, 16, 0.9)';
  ctx.lineWidth = 3.5;
  const label = check.ok ? `Place ${spec.name} [LMB]` : `${spec.name}: ${check.reason}`;
  ctx.strokeText(label, 0, -spec.radius - 14);
  ctx.fillText(label, 0, -spec.radius - 14);
  ctx.restore();
}

export function renderAtmosphericWeather(ctx, weather, weatherProfile, camera, time) {
  const { width, height } = camera;
  ctx.save();

  // Drifting translucent bog-mist bands
  if (weatherProfile.mistAlpha > 0.04) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, `rgba(148, 178, 186, ${(weatherProfile.mistAlpha * 0.45).toFixed(3)})`);
    grad.addColorStop(0.5, 'rgba(148, 178, 186, 0)');
    grad.addColorStop(1, `rgba(116, 154, 166, ${(weatherProfile.mistAlpha * 0.65).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Soft rolling mist wisps
    ctx.fillStyle = `rgba(186, 212, 218, ${(weatherProfile.mistAlpha * 0.24).toFixed(3)})`;
    for (let i = 0; i < 6; i++) {
      const mx = ((i * 290 + weather.mistOffset * (0.7 + i * 0.15)) % (width + 420)) - 210;
      const my = 110 + i * 115 + Math.sin(time * 0.6 + i) * 24;
      ctx.beginPath();
      ctx.ellipse(mx, my, 220, 44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Slanted silver rain streaks
  if (weatherProfile.rainRate > 0) {
    const activeDrops = Math.floor(weather.drops.length * weatherProfile.rainRate);
    ctx.strokeStyle = weatherProfile.id === 'storm' ? 'rgba(202, 226, 245, 0.56)' : 'rgba(186, 216, 232, 0.38)';
    ctx.lineWidth = weatherProfile.id === 'storm' ? 1.8 : 1.25;
    ctx.beginPath();
    for (let i = 0; i < activeDrops; i++) {
      const d = weather.drops[i];
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + weatherProfile.windX * 0.055, d.y + d.len);
    }
    ctx.stroke();
  }
  ctx.restore();
}
