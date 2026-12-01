// High-resolution procedural painterly sprite & ground-texture atlas baked once at startup for crisp 60fps art.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function seeded(n) {
  let x = (n * 1664525 + 1013904223) >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function paintLeafCluster(ctx, cx, cy, rx, ry, palette, seedNum, count = 42) {
  const rng = seeded(seedNum);
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.pow(rng(), 0.58);
    const lx = cx + Math.cos(a) * rx * d;
    const ly = cy + Math.sin(a) * ry * d;
    // Directional sunlight from top-left creates lush 3D volume on every tree crown!
    const lightBias = (-Math.cos(a) * 0.55 - Math.sin(a) * 0.75) * d + (rng() - 0.5) * 0.45;
    const idx = lightBias > 0.36 ? 3 : lightBias > 0.04 ? 2 : lightBias > -0.28 ? 1 : 0;
    ctx.fillStyle = palette[idx];
    const sz = 4.2 + rng() * 6.5;
    ctx.beginPath();
    ctx.ellipse(lx, ly, sz, sz * 0.72, a * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bakeBogBirch(variant) {
  const { canvas, ctx } = makeCanvas(160, 190);
  const cx = 80;
  const baseY = 156;
  const palettes = [
    ['#1d3b2c', '#315c3d', '#588649', '#d2b45c'],
    ['#214030', '#3d6941', '#74984a', '#e3c062'],
    ['#19352b', '#2c543e', '#4f7d4c', '#c7a955'],
  ];
  const pal = palettes[variant % 3];

  // Mossy root flares & gnarled birch trunk with horizontal bark markings
  ctx.fillStyle = '#335232';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 22, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const trunkGrad = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);
  trunkGrad.addColorStop(0, '#eee7d6');
  trunkGrad.addColorStop(0.55, '#cfc5b0');
  trunkGrad.addColorStop(1, '#7a705f');
  ctx.fillStyle = trunkGrad;
  ctx.strokeStyle = '#2c251e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 14, baseY + 6);
  ctx.quadraticCurveTo(cx - 8, baseY - 22, cx - 7, baseY - 64);
  ctx.lineTo(cx + 7, baseY - 64);
  ctx.quadraticCurveTo(cx + 8, baseY - 22, cx + 15, baseY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Birch bark lenticels & mossy base
  ctx.strokeStyle = '#3d342a';
  ctx.lineWidth = 1.8;
  for (let y = baseY - 8; y > baseY - 56; y -= 9) {
    ctx.beginPath();
    ctx.moveTo(cx - 6 + (y % 3), y);
    ctx.lineTo(cx + 4 - (y % 4), y + 1);
    ctx.stroke();
  }

  // Painted multi-lobe organic foliage crown with sunlit highlights
  ctx.fillStyle = pal[0];
  ctx.beginPath();
  ctx.arc(cx - 22, baseY - 76, 30, 0, Math.PI * 2);
  ctx.arc(cx + 22, baseY - 74, 29, 0, Math.PI * 2);
  ctx.arc(cx, baseY - 98, 36, 0, Math.PI * 2);
  ctx.fill();

  paintLeafCluster(ctx, cx - 22, baseY - 78, 30, 24, pal, 101 + variant * 17, 46);
  paintLeafCluster(ctx, cx + 22, baseY - 76, 29, 24, pal, 203 + variant * 19, 44);
  paintLeafCluster(ctx, cx - 2, baseY - 102, 36, 30, pal, 307 + variant * 23, 62);
  // Crisp golden sunlit rim dabs on top-left crown
  ctx.fillStyle = '#f2d982';
  const rng = seeded(409 + variant);
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.arc(cx - 26 + rng() * 44, baseY - 122 + rng() * 28, 2.2 + rng() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return { canvas, ax: cx, ay: baseY };
}

function bakeAmberPine(variant) {
  const { canvas, ctx } = makeCanvas(150, 200);
  const cx = 75;
  const baseY = 172;
  const rng = seeded(501 + variant * 31);

  // Textured dark pine trunk & root mound
  ctx.fillStyle = '#2d442b';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 3, 20, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const trunkGrad = ctx.createLinearGradient(cx - 9, 0, cx + 9, 0);
  trunkGrad.addColorStop(0, '#78502e');
  trunkGrad.addColorStop(1, '#362111');
  ctx.fillStyle = trunkGrad;
  ctx.strokeStyle = '#1b1008';
  ctx.lineWidth = 2;
  ctx.fillRect(cx - 8, baseY - 34, 16, 38);
  ctx.strokeRect(cx - 8, baseY - 34, 16, 38);

  // Layered ragged conifer boughs painted with needle brushstrokes (NOT flat triangles!)
  const layers = [
    { y: baseY - 22, w: 50, h: 36, cDark: '#122b24', cMid: '#1f4739', cLit: '#3a6c4e' },
    { y: baseY - 50, w: 42, h: 36, cDark: '#16342a', cMid: '#265442', cLit: '#487e58' },
    { y: baseY - 78, w: 33, h: 35, cDark: '#1b3d30', cMid: '#2f634a', cLit: '#5b9260' },
    { y: baseY - 104, w: 22, h: 32, cDark: '#214736', cMid: '#3a7554', cLit: '#79ab6b' },
  ];
  for (const layer of layers) {
    // Jagged scalloped pine silhouette
    ctx.fillStyle = layer.cDark;
    ctx.strokeStyle = '#0c1c17';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, layer.y - layer.h);
    ctx.lineTo(cx + layer.w * 0.52, layer.y - layer.h * 0.35);
    ctx.lineTo(cx + layer.w, layer.y + 4);
    ctx.quadraticCurveTo(cx + layer.w * 0.45, layer.y + 12, cx, layer.y + 6);
    ctx.quadraticCurveTo(cx - layer.w * 0.45, layer.y + 12, cx - layer.w, layer.y + 4);
    ctx.lineTo(cx - layer.w * 0.52, layer.y - layer.h * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sunlit left-side pine needle dabs
    for (let b = 0; b < 22; b++) {
      const t = rng();
      const bx = cx + (rng() - 0.56) * layer.w * 1.65 * (0.25 + t * 0.75);
      const by = layer.y - layer.h * (1 - t) + 4;
      ctx.fillStyle = bx < cx + 4 ? layer.cLit : layer.cMid;
      ctx.beginPath();
      ctx.ellipse(bx, by, 5 + rng() * 4, 2.8 + rng() * 2, (bx - cx) * 0.015, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Glowing golden amber-sap resin cones
  for (const [rx, ry] of [[-14, baseY - 40], [11, baseY - 66], [-8, baseY - 90]]) {
    ctx.fillStyle = '#ffbe47';
    ctx.beginPath();
    ctx.arc(cx + rx, ry, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5c2';
    ctx.beginPath();
    ctx.arc(cx + rx - 1, ry - 1, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  return { canvas, ax: cx, ay: baseY };
}

function bakeFenWillow(variant) {
  const { canvas, ctx } = makeCanvas(170, 190);
  const cx = 85;
  const baseY = 158;
  const pal = ['#1a3d38', '#2c6154', '#4d876d', '#9dc282'];

  const trunkGrad = ctx.createLinearGradient(cx - 14, 0, cx + 14, 0);
  trunkGrad.addColorStop(0, '#7c6652');
  trunkGrad.addColorStop(1, '#3b2e24');
  ctx.fillStyle = trunkGrad;
  ctx.strokeStyle = '#1e1610';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 16, baseY + 6);
  ctx.quadraticCurveTo(cx - 6, baseY - 22, cx - 10, baseY - 64);
  ctx.lineTo(cx + 10, baseY - 64);
  ctx.quadraticCurveTo(cx + 8, baseY - 20, cx + 18, baseY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flowing weeping curtains painted with layered olive-teal leaf strands
  for (let s = -5; s <= 5; s++) {
    const sx = cx + s * 9.5;
    const len = 58 - Math.abs(s) * 4;
    ctx.strokeStyle = s < 1 ? '#5b9677' : '#2f5f52';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, baseY - 76);
    ctx.quadraticCurveTo(sx + s * 1.4, baseY - 76 + len * 0.55, sx + s * 0.8, baseY - 76 + len);
    ctx.stroke();
  }
  paintLeafCluster(ctx, cx, baseY - 84, 46, 30, pal, 709 + variant * 13, 86);
  return { canvas, ax: cx, ay: baseY };
}

function bakeBasaltOutcrop(variant) {
  const { canvas, ctx } = makeCanvas(110, 96);
  const cx = 55;
  const cy = 60;
  const rng = seeded(811 + variant * 29);

  // Chiseled multi-faceted mossy basalt rock
  ctx.fillStyle = '#3b474f';
  ctx.strokeStyle = '#182024';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy + 12);
  ctx.lineTo(cx - 28, cy - 22);
  ctx.lineTo(cx - 4, cy - 34);
  ctx.lineTo(cx + 24, cy - 20);
  ctx.lineTo(cx + 38, cy + 6);
  ctx.lineTo(cx + 20, cy + 22);
  ctx.lineTo(cx - 22, cy + 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sunlit top-left slate facet & sharp flint glint
  ctx.fillStyle = '#6f8490';
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy - 20);
  ctx.lineTo(cx - 4, cy - 32);
  ctx.lineTo(cx + 12, cy - 10);
  ctx.lineTo(cx - 12, cy + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#b4c9d4';
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy - 20);
  ctx.lineTo(cx - 4, cy - 30);
  ctx.lineTo(cx + 4, cy - 14);
  ctx.closePath();
  ctx.fill();

  // Painterly emerald moss cap draped over rock shoulder
  ctx.fillStyle = '#4f7a44';
  for (let m = 0; m < 10; m++) {
    ctx.beginPath();
    ctx.ellipse(cx + 4 + rng() * 20, cy - 16 + rng() * 14, 5 + rng() * 4, 3 + rng() * 2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  return { canvas, ax: cx, ay: cy };
}

function bakeGroundNoiseTile() {
  // Subtle painterly grass/pebble brushstroke texture tiled seamlessly over terrain
  const { canvas, ctx } = makeCanvas(256, 256);
  const rng = seeded(991);
  for (let i = 0; i < 420; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255, 245, 200, 0.045)' : 'rgba(12, 22, 16, 0.055)';
    ctx.beginPath();
    ctx.ellipse(x, y, 2.5 + rng() * 5.5, 1.2 + rng() * 2.2, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tiny delicate grass blade wisps
  ctx.strokeStyle = 'rgba(182, 206, 118, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 95; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 4, y - 4 - rng() * 4);
    ctx.stroke();
  }
  return canvas;
}

export function createSpriteAtlas() {
  return {
    birch: [bakeBogBirch(0), bakeBogBirch(1), bakeBogBirch(2)],
    pine: [bakeAmberPine(0), bakeAmberPine(1)],
    willow: [bakeFenWillow(0), bakeFenWillow(1)],
    basalt: [bakeBasaltOutcrop(0), bakeBasaltOutcrop(1)],
    groundTile: bakeGroundNoiseTile(),
  };
}
