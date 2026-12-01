// Unified Oak, Brass & Parchment HUD: vitals, sun/moon chronometer, hotbar, crafting drawer, and threat arrows.

import { BUILD_BLUEPRINTS, RESOURCE_META } from './config.js';
import { getAvailableRecipes } from './crafting.js';
import { getSlotBadgeCount } from './inventory.js';
import { getOffscreenThreatMarkers } from './camera.js';
import { evaluateCampTier, getPlayerDefenseProfile } from './progression.js';

function drawOakPanel(ctx, x, y, w, h, radius = 10) {
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(6, 9, 12, 0.58)';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 4, w, h, radius);
  ctx.fill();

  // Carved dark bog-oak fill
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(37, 29, 24, 0.94)');
  bg.addColorStop(1, 'rgba(22, 18, 16, 0.96)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();

  // Aged brass bevel border
  ctx.strokeStyle = '#b98f4b';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(248, 220, 152, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, Math.max(2, radius - 2));
  ctx.stroke();

  // Corner brass rivets
  ctx.fillStyle = '#d9b168';
  const rOff = 7;
  for (const [rx, ry] of [[x + rOff, y + rOff], [x + w - rOff, y + rOff], [x + rOff, y + h - rOff], [x + w - rOff, y + h - rOff]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderSurvivalHud(ctx, state, dayPhase, weatherProfile, time) {
  const { player, inventory, camera } = state;

  // Subtle crimson vignette pulse on screen edges when wounded or under night siege
  if (player.alive && (player.health < 72 || player.hitFlash > 0)) {
    const edgeAlpha = player.hitFlash > 0 ? 0.24 : Math.max(0.05, ((72 - player.health) / 72) * 0.16);
    const vg = ctx.createRadialGradient(
      camera.width * 0.5, camera.height * 0.5, camera.height * 0.36,
      camera.width * 0.5, camera.height * 0.5, camera.width * 0.62
    );
    vg.addColorStop(0, 'rgba(180, 26, 22, 0)');
    vg.addColorStop(1, `rgba(190, 32, 24, ${edgeAlpha.toFixed(3)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, camera.width, camera.height);
  }

  renderThreatIndicators(ctx, state, time);
  renderVitalsPanel(ctx, player, inventory, state.world, 18, 16);
  renderGoalBanner(ctx, state, dayPhase, weatherProfile, 18, 162);
  renderDayNightDial(ctx, dayPhase, weatherProfile, player, camera.width * 0.5, 14);
  renderCompassMinimap(ctx, state, camera.width - 134, 16);
  renderHotbarAndPouch(ctx, state, camera.width * 0.5, camera.height - 100);

  if (state.craftOpen) {
    renderCraftDrawer(ctx, state, camera.width - 442, 144);
  }

  if (state.screen === 'title') {
    renderTitleOverlay(ctx, camera.width, camera.height);
  } else if (!player.alive) {
    renderDeathOverlay(ctx, state, dayPhase, camera.width, camera.height);
  }
}

function renderVitalsPanel(ctx, player, inventory, world, x, y) {
  drawOakPanel(ctx, x, y, 258, 138, 11);

  const meters = [
    { label: 'HEALTH', value: player.health, max: 100, color: '#d94d45', hi: '#ff8a80', icon: 'heart' },
    { label: 'HUNGER', value: player.hunger, max: 100, color: '#d48b36', hi: '#ffd082', icon: 'food' },
    { label: 'WARMTH', value: player.warmth, max: 100, color: player.warmth < 32 ? '#4da8d9' : '#e66c2c', hi: player.warmth < 32 ? '#9ee5ff' : '#ffc16b', icon: 'flame' },
    { label: 'STAMINA', value: player.stamina, max: 100, color: '#4da66b', hi: '#9ef2b4', icon: 'wind' },
  ];

  for (let i = 0; i < meters.length; i++) {
    const m = meters[i];
    const my = y + 12 + i * 25;
    const barX = x + 42;
    const barW = 152;
    const barH = 15;

    drawVitalIcon(ctx, m.icon, x + 23, my + 7.5, m.hi);

    ctx.fillStyle = '#120f0d';
    ctx.beginPath();
    ctx.roundRect(barX, my, barW, barH, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(185, 143, 75, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const ratio = Math.max(0, Math.min(1, m.value / m.max));
    if (ratio > 0) {
      const grad = ctx.createLinearGradient(barX, my, barX, my + barH);
      grad.addColorStop(0, m.hi);
      grad.addColorStop(1, m.color);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(barX + 1.5, my + 1.5, Math.max(4, (barW - 3) * ratio), barH - 3, 4);
      ctx.fill();
    }

    ctx.font = 'bold 11.5px "Trebuchet MS", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff9eb';
    ctx.strokeStyle = 'rgba(10, 8, 6, 0.95)';
    ctx.lineWidth = 3.2;
    ctx.strokeText(m.label, barX + 6, my + 8);
    ctx.fillText(m.label, barX + 6, my + 8);

    ctx.font = 'bold 13px "Trebuchet MS", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = m.value < 25 ? '#ff8b7d' : '#f7e6c4';
    ctx.fillText(`${Math.round(m.value)}`, x + 245, my + 8);
  }

  // Bottom strip inside vitals panel: crisp plain-English Fort Tier & Armor rating
  const campTier = evaluateCampTier(world, inventory);
  const def = getPlayerDefenseProfile(inventory);
  const fy = y + 122;
  ctx.font = 'bold 11.5px "Trebuchet MS", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = campTier.color;
  ctx.fillText(`FORT TIER ${campTier.tier}`, x + 14, fy);
  ctx.textAlign = 'right';
  ctx.fillStyle = def.armorRating > 0 ? '#ffd878' : '#8f8474';
  ctx.fillText(def.armorRating > 0 ? `ARMOR ${def.armorRating}%` : 'ARMOR 0%', x + 244, fy);
}

function renderGoalBanner(ctx, state, dayPhase, weatherProfile, x, y) {
  const hostiles = state.world.creatures.filter((c) => c.hp > 0 && c.aggro);
  const hasBench = state.world.structures.some((s) => s.kind === 'workbench');
  const hasShelter = state.world.structures.some((s) => s.kind === 'shelter');

  let badge = 'GOAL';
  let badgeColor = '#ffd578';
  let text = 'Gather Timber & Flint';
  if (hostiles.length > 0) {
    badge = 'RAID';
    badgeColor = '#ff7266';
    text = `${hostiles.length} Enemies Attacking`;
  } else if (!hasShelter) {
    text = 'Build Shelter before Night';
  } else if (!hasBench) {
    text = 'Build Workbench for Gear';
  } else if (weatherProfile.rainRate > 0.2 && !state.player.isSheltered) {
    badge = 'DAMP';
    badgeColor = '#7dd8ff';
    text = 'Seek Shelter or Stoke [F]';
  } else {
    text = 'Fortify Camp & Stoke Fire';
  }

  drawOakPanel(ctx, x, y, 258, 34, 8);
  ctx.fillStyle = 'rgba(12, 10, 8, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 6, 44, 22, 5);
  ctx.fill();
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px "Trebuchet MS", Arial, sans-serif';
  ctx.fillStyle = badgeColor;
  ctx.fillText(badge, x + 30, y + 17.5);

  ctx.textAlign = 'left';
  ctx.font = 'bold 12px "Trebuchet MS", Arial, sans-serif';
  ctx.fillStyle = '#f8ead0';
  ctx.fillText(text, x + 58, y + 17.5);

  // Color-coded creature pips on right side of RAID banner matching active threats!
  if (hostiles.length > 0) {
    const startPipX = x + 244 - (hostiles.length - 1) * 11;
    for (let i = 0; i < Math.min(4, hostiles.length); i++) {
      const k = hostiles[i].kind;
      ctx.fillStyle = k === 'peatHulk' ? '#ff9d38' : k === 'fenWraith' ? '#6be8ff' : '#d86bff';
      ctx.beginPath();
      ctx.arc(startPipX + i * 11, y + 17.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#140f0c';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

function drawVitalIcon(ctx, kind, cx, cy, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  if (kind === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-9, 0, -9, -7, -3.5, -7);
    ctx.bezierCurveTo(-1, -7, 0, -4.5, 0, -4.5);
    ctx.bezierCurveTo(0, -4.5, 1, -7, 3.5, -7);
    ctx.bezierCurveTo(9, -7, 9, 0, 0, 6);
    ctx.fill();
  } else if (kind === 'food') {
    ctx.beginPath();
    ctx.ellipse(-1, -1, 6.5, 4.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2e4c9';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(4, 3); ctx.lineTo(8, 6);
    ctx.stroke();
  } else if (kind === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(7, -1, 5, 5);
    ctx.quadraticCurveTo(0, 8, -5, 5);
    ctx.quadraticCurveTo(-7, -1, 0, -8);
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, -2); ctx.lineTo(5, -2);
    ctx.moveTo(-5, 3); ctx.lineTo(7, 3);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderDayNightDial(ctx, dayPhase, weatherProfile, player, centerX, topY) {
  const w = 408;
  const h = 76;
  const x = centerX - w * 0.5;
  drawOakPanel(ctx, x, topY, w, h, 14);

  // Semicircular brass sun/moon sky dial on the left
  const dialX = x + 46;
  const dialY = topY + 54;
  const dialR = 27;
  ctx.save();
  ctx.beginPath();
  ctx.arc(dialX, dialY, dialR, Math.PI, 0);
  ctx.closePath();
  ctx.clip();

  const skyGrad = ctx.createLinearGradient(dialX, dialY - dialR, dialX, dialY);
  if (dayPhase.isNight) {
    skyGrad.addColorStop(0, '#0f1b38');
    skyGrad.addColorStop(1, '#2c3d68');
  } else if (dayPhase.isDusk) {
    skyGrad.addColorStop(0, '#302554');
    skyGrad.addColorStop(1, '#d4743b');
  } else {
    skyGrad.addColorStop(0, '#3d7da6');
    skyGrad.addColorStop(1, '#e8c982');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(dialX - dialR, dialY - dialR, dialR * 2, dialR);

  // Moving Sun & Moon celestial icons along arc
  const celAngle = Math.PI + ((dayPhase.progress - 0.16 + 1) % 1) * Math.PI * 2;
  const sunX = dialX + Math.cos(celAngle) * 16;
  const sunY = dialY + Math.sin(celAngle) * 16;
  ctx.fillStyle = '#ffe078';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 6.2, 0, Math.PI * 2);
  ctx.fill();

  const moonX = dialX + Math.cos(celAngle + Math.PI) * 16;
  const moonY = dialY + Math.sin(celAngle + Math.PI) * 16;
  ctx.fillStyle = '#d4e8ff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Brass rim around sky dial
  ctx.strokeStyle = '#d4aa5a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, dialR, Math.PI, 0);
  ctx.closePath();
  ctx.stroke();

  // Crisp Day / Phase heading
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = '#f8e6bd';
  ctx.fillText(`DAY ${dayPhase.day}  ·  ${dayPhase.label}`, x + 86, topY + 25);

  // Weather readout on left, Shelter/Hearth pill neatly separated on right
  const weatherColor = weatherProfile.id === 'storm' ? '#8ad8ff' : weatherProfile.id === 'drizzle' ? '#a2d4e8' : '#d8c9a8';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillStyle = weatherColor;
  ctx.fillText(`WEATHER: ${weatherProfile.label}`, x + 86, topY + 51);

  const statusText = player.isSheltered ? 'SHELTERED' : player.isNearFire ? 'HEARTH WARM' : dayPhase.isNight ? 'CHILLING' : 'MILD';
  const statusColor = player.isSheltered ? '#92edb0' : player.isNearFire ? '#ffbe6b' : dayPhase.isNight ? '#7dd4ff' : '#d6d4b2';
  const isDamp = weatherProfile.rainRate > 0.25 && !player.isSheltered;
  const pillW = isDamp ? 142 : 104;
  const pillX = x + w - pillW - 14;
  const pillY = topY + 40;
  ctx.fillStyle = 'rgba(12, 10, 9, 0.78)';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, 22, 6);
  ctx.fill();
  ctx.strokeStyle = isDamp ? '#7dd8ff' : statusColor;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = 'bold 10.5px "Trebuchet MS", Arial, sans-serif';
  ctx.fillStyle = isDamp ? '#a8e6ff' : statusColor;
  ctx.fillText(isDamp ? `DAMP · ${statusText}` : statusText, pillX + pillW * 0.5, pillY + 11.5);
}

function renderCompassMinimap(ctx, state, x, y) {
  const size = 116;
  const cx = x + size * 0.5;
  const cy = y + size * 0.5;
  const r = size * 0.46;

  drawOakPanel(ctx, x, y, size, size, size * 0.5);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#183028';
  ctx.fillRect(x, y, size, size);

  // Paint turquoise fen lagoon water curve onto compass minimap
  ctx.fillStyle = '#1d5e72';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 44, 12, -0.08, 0, Math.PI * 2);
  ctx.fill();

  const mapRange = 900;
  const scale = (r - 6) / mapRange;

  // Structures on radar (gold for campfires/lanterns, tan for walls/shelter)
  for (let i = 0; i < state.world.structures.length; i++) {
    const s = state.world.structures[i];
    const rx = cx + (s.x - state.player.x) * scale;
    const ry = cy + (s.y - state.player.y) * scale;
    ctx.fillStyle = s.kind === 'campfire' ? '#ff9d38' : s.kind === 'lanternTower' ? '#ffe078' : '#c9a672';
    ctx.beginPath();
    ctx.arc(rx, ry, s.kind === 'campfire' ? 4.2 : 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hostile creatures as vivid pulsing red threat pips
  for (let i = 0; i < state.world.creatures.length; i++) {
    const c = state.world.creatures[i];
    if (c.hp <= 0) continue;
    const rx = cx + (c.x - state.player.x) * scale;
    const ry = cy + (c.y - state.player.y) * scale;
    ctx.fillStyle = c.aggro ? '#ff574d' : '#c99968';
    ctx.beginPath();
    ctx.arc(rx, ry, c.aggro ? 3.8 : 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player center dot
  ctx.fillStyle = '#9cf5be';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Brass compass cardinal N marker
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2d38a';
  ctx.fillText('N', cx, y + 12);
}

export function renderHotbarAndPouch(ctx, state, centerX, topY) {
  const { inventory } = state;
  const slotSize = 58;
  const gap = 8;
  const totalSlots = inventory.hotbar.length;
  const barW = totalSlots * slotSize + (totalSlots - 1) * gap + 24;
  const barX = centerX - barW * 0.5;

  // Compact Resource Pouch Strip right above the hotbar
  const pouchKeys = ['timber', 'flint', 'reed', 'ember', 'rawMeat'];
  const pouchW = 548;
  const pouchX = centerX - pouchW * 0.5;
  const pouchY = topY - 36;
  drawOakPanel(ctx, pouchX, pouchY, pouchW, 30, 8);

  const colW = (pouchW - 28) / pouchKeys.length;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < pouchKeys.length; i++) {
    const key = pouchKeys[i];
    const meta = RESOURCE_META[key];
    const rx = pouchX + 20 + i * colW;
    const ry = pouchY + 15;
    ctx.fillStyle = meta.color;
    ctx.beginPath();
    ctx.arc(rx, ry, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = meta.accent;
    ctx.beginPath();
    ctx.arc(rx - 1.5, ry - 1.5, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'bold 12.5px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f2e2bf';
    ctx.fillText(`${meta.name}: ${inventory.resources[key] ?? 0}`, rx + 11, ry + 0.5);
  }

  // Main 8-slot hotbar panel
  drawOakPanel(ctx, barX, topY, barW, 78, 12);
  state.uiHitboxes.hotbar = [];

  for (let i = 0; i < totalSlots; i++) {
    const slot = inventory.hotbar[i];
    const sx = barX + 12 + i * (slotSize + gap);
    const sy = topY + 10;
    const selected = inventory.selectedSlot === i;
    const locked = slot.kind === 'tool' && !inventory.tools[slot.id];

    state.uiHitboxes.hotbar.push({ x: sx, y: sy, w: slotSize, h: slotSize, index: i });

    ctx.fillStyle = selected ? 'rgba(198, 146, 62, 0.34)' : 'rgba(14, 12, 11, 0.78)';
    ctx.beginPath();
    ctx.roundRect(sx, sy, slotSize, slotSize, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd778' : 'rgba(164, 126, 68, 0.52)';
    ctx.lineWidth = selected ? 2.6 : 1.4;
    ctx.stroke();

    // Custom painted icon inside each slot
    ctx.save();
    if (locked) ctx.globalAlpha = 0.35;
    drawSlotIcon(ctx, slot.id, sx + slotSize * 0.5, sy + 24);
    ctx.restore();

    // Slot hotkey number (top-left)
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = selected ? '#ffe49e' : '#a89474';
    ctx.fillText(`${i + 1}`, sx + 5, sy + 11);

    // Slot short label (bottom-center)
    ctx.font = 'bold 10.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = locked ? '#7d7060' : '#f5e4c3';
    ctx.fillText(slot.label, sx + slotSize * 0.5, sy + slotSize - 8);

    // Resource/consumable count badge (top-right)
    const count = getSlotBadgeCount(inventory, slot);
    if (count !== null && slot.kind === 'consumable') {
      ctx.font = 'bold 12px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = count > 0 ? '#a8ffd0' : '#85776b';
      ctx.fillText(`x${count}`, sx + slotSize - 4, sy + 12);
    }
  }

  // Craft Workshop toggle button tucked cleanly to the right of hotbar
  const btnX = barX + barW + 10;
  const btnY = topY + 8;
  const btnW = 104;
  const btnH = 62;
  state.uiHitboxes.craftToggle = { x: btnX, y: btnY, w: btnW, h: btnH };
  drawOakPanel(ctx, btnX, btnY, btnW, btnH, 10);
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = state.craftOpen ? '#ffe082' : '#f2dfc0';
  ctx.fillText('CRAFT [C]', btnX + btnW * 0.5, btnY + 24);
  ctx.font = '11px Georgia, serif';
  ctx.fillStyle = '#c9b38c';
  ctx.fillText('Build & Cook', btnX + btnW * 0.5, btnY + 44);

  // Whisper-clean 1-line inline controls footer directly beneath hotbar (keeps bottom-left open!)
  ctx.font = 'bold 11px "Trebuchet MS", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(235, 220, 188, 0.85)';
  ctx.strokeStyle = 'rgba(8, 10, 12, 0.88)';
  ctx.lineWidth = 3;
  const hint = 'WASD Move · LMB Swing / Harvest / Build · F Stoke Fire · E Eat · Space Dodge · C Workshop';
  ctx.strokeText(hint, centerX, topY + 90);
  ctx.fillText(hint, centerX, topY + 90);
}

function drawSlotIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (id === 'flintAxe') {
    ctx.strokeStyle = '#996638';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-11, 11); ctx.lineTo(10, -10); ctx.stroke();
    ctx.fillStyle = '#c4d6df';
    ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(14, -4); ctx.lineTo(6, 2); ctx.closePath(); ctx.fill();
  } else if (id === 'emberSpear') {
    ctx.strokeStyle = '#8b572b';
    ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(-13, 12); ctx.lineTo(7, -8); ctx.stroke();
    ctx.fillStyle = '#ffb53d';
    ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(15, -14); ctx.lineTo(11, -3); ctx.closePath(); ctx.fill();
  } else if (id === 'berries') {
    ctx.fillStyle = '#6cf0be';
    ctx.beginPath(); ctx.arc(-5, 2, 5.5, 0, Math.PI * 2); ctx.arc(5, 3, 5.5, 0, Math.PI * 2); ctx.arc(0, -5, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'cookedMeat') {
    ctx.fillStyle = '#d47435';
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 7.5, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd38c';
    ctx.beginPath(); ctx.ellipse(-3, -2, 5, 2.5, -0.35, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'bandage') {
    ctx.fillStyle = '#e2e8d0';
    ctx.fillRect(-10, -8, 20, 16);
    ctx.fillStyle = '#5eb870';
    ctx.fillRect(-2.5, -6, 5, 12);
    ctx.fillRect(-6, -2.5, 12, 5);
  } else if (id === 'campfire') {
    ctx.fillStyle = '#ff7220';
    ctx.beginPath(); ctx.moveTo(-9, 9); ctx.quadraticCurveTo(-8, -4, 0, -13); ctx.quadraticCurveTo(8, -4, 9, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe378';
    ctx.beginPath(); ctx.arc(0, 3, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'palisade') {
    for (const ox of [-8, 0, 8]) {
      ctx.fillStyle = '#a87444';
      ctx.beginPath(); ctx.moveTo(ox - 3, 10); ctx.lineTo(ox - 3, -6); ctx.lineTo(ox, -12); ctx.lineTo(ox + 3, -6); ctx.lineTo(ox + 3, 10); ctx.closePath(); ctx.fill();
    }
  } else if (id === 'lanternTower' || id === 'brassLantern') {
    ctx.fillStyle = '#8b5e34';
    ctx.fillRect(-2.5, -10, 5, 22);
    ctx.fillStyle = '#ffd972';
    ctx.beginPath(); ctx.arc(0, -5, 6.8, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'briarMantle') {
    ctx.fillStyle = '#c9933c';
    ctx.strokeStyle = '#33200a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, -8); ctx.lineTo(11, -8); ctx.lineTo(9, 4); ctx.lineTo(0, 12); ctx.lineTo(-9, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'palisadeGate') {
    ctx.fillStyle = '#8b5c32';
    ctx.fillRect(-11, -9, 4, 20);
    ctx.fillRect(7, -9, 4, 20);
    ctx.fillStyle = '#b8824c';
    ctx.fillRect(-12, -11, 24, 4);
    ctx.fillRect(-7, -3, 14, 7);
  } else if (id === 'shelter') {
    ctx.fillStyle = '#c49b4d';
    ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(0, -11); ctx.lineTo(12, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#382414';
    ctx.fillRect(-4, 0, 8, 8);
  } else if (id === 'workbench') {
    ctx.fillStyle = '#9c6b3d';
    ctx.fillRect(-12, -6, 24, 8);
    ctx.fillStyle = '#684424';
    ctx.fillRect(-10, 2, 4, 8);
    ctx.fillRect(6, 2, 4, 8);
  } else if (id === 'spikeTrap') {
    ctx.fillStyle = '#7c512d';
    ctx.fillRect(-11, 2, 22, 8);
    ctx.fillStyle = '#d4e2ea';
    for (const ox of [-7, 0, 7]) {
      ctx.beginPath(); ctx.moveTo(ox - 3, 4); ctx.lineTo(ox, -8); ctx.lineTo(ox + 3, 4); ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#ff9830';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function renderCraftDrawer(ctx, state, x, y) {
  const { inventory, world, player } = state;
  const items = getAvailableRecipes(inventory, world, player).slice(0, 10);
  const cols = 2;
  const cardW = 200;
  const cardH = 74;
  const gap = 8;
  const rows = Math.ceil(items.length / cols);
  const w = cols * cardW + (cols - 1) * gap + 24;
  const h = 48 + rows * (cardH + gap) + 6;
  drawOakPanel(ctx, x, y, w, h, 12);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#fae5b8';
  ctx.fillText('WORKSHOP & TIER-2 FORGE', x + 14, y + 23);
  ctx.font = 'bold 11px "Trebuchet MS", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#c4ae86';
  ctx.fillText('[C] CLOSE', x + w - 14, y + 23);

  state.uiHitboxes.craftRows = [];

  for (let i = 0; i < items.length; i++) {
    const { recipe, status } = items[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const rx = x + 12 + col * (cardW + gap);
    const ry = y + 44 + row * (cardH + gap);

    state.uiHitboxes.craftRows.push({ x: rx, y: ry, w: cardW, h: cardH, recipeId: recipe.id });

    ctx.fillStyle = status.ok ? 'rgba(54, 92, 58, 0.42)' : 'rgba(18, 15, 13, 0.68)';
    ctx.beginPath();
    ctx.roundRect(rx, ry, cardW, cardH, 8);
    ctx.fill();
    ctx.strokeStyle = status.ok ? '#94e39e' : 'rgba(154, 122, 74, 0.38)';
    ctx.lineWidth = status.ok ? 1.8 : 1.1;
    ctx.stroke();

    // Illustrated icon medallion on the left of each card
    ctx.fillStyle = 'rgba(12, 10, 9, 0.78)';
    ctx.beginPath();
    ctx.roundRect(rx + 8, ry + 10, 38, 38, 7);
    ctx.fill();
    drawSlotIcon(ctx, recipe.yield.blueprint ?? recipe.yield.tool ?? recipe.yield.resource ?? 'campfire', rx + 27, ry + 29);

    // Recipe name + Tier pill
    const tag = recipe.tier ?? (recipe.category === 'cook' ? 'COOK' : recipe.category === 'build' ? 'FORT' : 'T1');
    const tagColor = tag === 'T2' ? '#ffd46b' : tag === 'COOK' ? '#ff9e66' : '#a8e6b4';
    ctx.textAlign = 'left';
    ctx.font = 'bold 12.5px Georgia, serif';
    ctx.fillStyle = status.ok ? '#fff6de' : '#aba08e';
    ctx.fillText(recipe.name, rx + 52, ry + 18);

    // Compact ingredient cost chips (fits cleanly inside 200px card with generous margin)
    const shortNames = { timber: 'Timber', flint: 'Flint', reed: 'Reed', ember: 'Ember', berries: 'Berry', rawMeat: 'Meat' };
    const costStr = Object.entries(recipe.cost)
      .map(([k, v]) => `${v} ${shortNames[k] ?? RESOURCE_META[k]?.name ?? k}`)
      .join(' · ');
    ctx.font = '10.5px "Trebuchet MS", Arial, sans-serif';
    ctx.fillStyle = status.ok ? '#d2ecc0' : '#968875';
    ctx.fillText(costStr, rx + 52, ry + 36);

    // Bottom status + Tier footer row
    ctx.font = 'bold 10px "Trebuchet MS", Arial, sans-serif';
    ctx.fillStyle = tagColor;
    ctx.fillText(tag, rx + 10, ry + 61);

    ctx.textAlign = 'right';
    ctx.font = 'bold 11px "Trebuchet MS", Arial, sans-serif';
    ctx.fillStyle = status.ok ? '#a8ffb8' : status.reason === 'Owned' || status.reason === 'Upgraded' ? '#ffd980' : '#d68a7a';
    ctx.fillText(status.ok ? (recipe.yield.blueprint ? 'BUILD' : 'CRAFT') : status.reason.toUpperCase(), rx + cardW - 10, ry + 61);
  }
}

function renderCompactActionHints(ctx, state, x, y) {
  drawOakPanel(ctx, x, y, 272, 68, 10);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillStyle = '#f5dfb2';
  ctx.fillText('WASD Move · LMB Swing / Harvest / Build', x + 14, y + 20);
  ctx.font = '11.5px Georgia, serif';
  ctx.fillStyle = '#cab99b';
  ctx.fillText('F Stoke Fire · E Eat · Space Dodge · C Craft', x + 14, y + 44);
}

export function renderThreatIndicators(ctx, state, time) {
  const markers = getOffscreenThreatMarkers(state.camera, state.world, state.player);
  const pulse = 0.72 + Math.sin(time * 8) * 0.28;

  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    ctx.save();
    ctx.translate(m.x, m.y);

    // Bold pulsing screen-edge warning beacon & directional brass-crimson chevron
    ctx.fillStyle = `rgba(245, 58, 46, ${(0.44 * pulse * m.urgency).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 198, 118, ${(0.82 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(m.angle);
    ctx.fillStyle = '#ff4f42';
    ctx.strokeStyle = '#ffebb3';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(-10, -12);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Crisp incoming threat banner
    ctx.font = 'bold 12px "Trebuchet MS", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffece4';
    ctx.strokeStyle = 'rgba(10, 12, 14, 0.95)';
    ctx.lineWidth = 3.6;
    const shortName = m.kind === 'peatHulk' ? 'HULK' : m.kind === 'fenWraith' ? 'WRAITH' : 'STALKER';
    const distLabel = `${shortName} ${Math.round(m.dist / 24)}m`;
    ctx.strokeText(distLabel, 0, 32);
    ctx.fillText(distLabel, 0, 32);
    ctx.restore();
  }
}

function renderTitleOverlay(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 13, 18, 0.56)';
  ctx.fillRect(0, 0, width, height);

  const w = 520;
  const h = 278;
  const x = width * 0.5 - w * 0.5;
  const y = height * 0.5 - h * 0.5;
  drawOakPanel(ctx, x, y, w, h, 16);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd782';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('EMBERFEN', width * 0.5, y + 66);

  ctx.fillStyle = '#d6e3cf';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('Lanterns of the Mire', width * 0.5, y + 98);

  ctx.fillStyle = '#e8d8ba';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Gather birch, flint & peat-ember by day. Fortify your hearth.', width * 0.5, y + 144);
  ctx.fillText('Hold the night against Mire-Stalkers, Peat-Hulks & Fen-Wraiths.', width * 0.5, y + 170);

  // Start button pill
  ctx.fillStyle = '#c87f2e';
  ctx.strokeStyle = '#ffe099';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 120, y + 202, 240, 46, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff9e8';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('CLICK OR PRESS ENTER', width * 0.5, y + 231);
  ctx.restore();
}

function renderDeathOverlay(ctx, state, dayPhase, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 8, 12, 0.68)';
  ctx.fillRect(0, 0, width, height);

  const w = 460;
  const h = 236;
  const x = width * 0.5 - w * 0.5;
  const y = height * 0.5 - h * 0.5;
  drawOakPanel(ctx, x, y, w, h, 16);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff7b6b';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('THE HEARTH WENT COLD', width * 0.5, y + 58);

  ctx.fillStyle = '#f2dfc0';
  ctx.font = '16px Georgia, serif';
  ctx.fillText(state.player.causeOfDeath || 'Claimed by the mire', width * 0.5, y + 96);
  ctx.fillText(
    `Survived Day ${dayPhase.day} · Built ${state.player.builtTotal} · Slain ${state.player.kills}`,
    width * 0.5,
    y + 128
  );

  ctx.fillStyle = '#b96d2c';
  ctx.strokeStyle = '#ffdc92';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 106, y + 162, 212, 42, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff7e6';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('PRESS R TO REKINDLE', width * 0.5, y + 188);
  ctx.restore();
}
