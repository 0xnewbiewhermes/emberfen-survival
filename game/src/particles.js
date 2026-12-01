// Visual feedback particles: campfire embers, wood chips, weapon slash arcs, rain splashes, and floating text.

export function createParticlePool() {
  const sparks = [];
  const slashes = [];
  const texts = [];
  const splashes = [];

  return {
    sparks,
    slashes,
    texts,
    splashes,

    emitFireEmbers(x, y, count = 2) {
      for (let i = 0; i < count; i++) {
        sparks.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 26,
          vy: -28 - Math.random() * 44,
          size: 2 + Math.random() * 2.8,
          life: 0.7 + Math.random() * 0.75,
          maxLife: 1.45,
          color: Math.random() < 0.5 ? '#ffcf66' : '#ff7b2e',
          glow: true,
        });
      }
    },

    emitWoodChips(x, y, color = '#d6a468', count = 8) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 115;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          size: 2.8 + Math.random() * 3.2,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
          color,
          glow: false,
        });
      }
    },

    emitHitSparks(x, y, color = '#ffe599', count = 12) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 170;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.5 + Math.random() * 3.5,
          life: 0.28 + Math.random() * 0.28,
          maxLife: 0.56,
          color,
          glow: true,
        });
      }
    },

    emitChillWisps(fromX, fromY, toX, toY) {
      const ang = Math.atan2(toY - fromY, toX - fromX) + (Math.random() - 0.5) * 0.5;
      sparks.push({
        x: fromX,
        y: fromY,
        vx: Math.cos(ang) * 95,
        vy: Math.sin(ang) * 95,
        size: 4 + Math.random() * 3,
        life: 0.55,
        maxLife: 0.55,
        color: '#88ebff',
        glow: true,
      });
    },

    emitSlashWave(x, y, angle, radius, color = '#ffcf6b') {
      slashes.push({
        x,
        y,
        angle,
        radius,
        color,
        life: 0.24,
        maxLife: 0.24,
      });
    },

    emitRainSplash(x, y) {
      if (splashes.length > 55) return;
      splashes.push({ x, y, life: 0.32, maxLife: 0.32 });
    },

    emitFloatingText(x, y, text, color = '#fff2cc', scale = 1) {
      texts.push({
        x,
        y,
        vy: -42,
        text,
        color,
        scale,
        life: 1.25,
        maxLife: 1.25,
      });
    },
  };
}

export function updateParticles(pool, dt) {
  for (let i = pool.sparks.length - 1; i >= 0; i--) {
    const p = pool.sparks[i];
    p.life -= dt;
    if (p.life <= 0) {
      pool.sparks.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.2, dt);
    p.vy *= Math.pow(0.35, dt);
  }

  for (let i = pool.slashes.length - 1; i >= 0; i--) {
    pool.slashes[i].life -= dt;
    if (pool.slashes[i].life <= 0) pool.slashes.splice(i, 1);
  }

  for (let i = pool.splashes.length - 1; i >= 0; i--) {
    pool.splashes[i].life -= dt;
    if (pool.splashes[i].life <= 0) pool.splashes.splice(i, 1);
  }

  for (let i = pool.texts.length - 1; i >= 0; i--) {
    const t = pool.texts[i];
    t.life -= dt;
    if (t.life <= 0) {
      pool.texts.splice(i, 1);
      continue;
    }
    t.y += t.vy * dt;
    t.vy *= Math.pow(0.25, dt);
  }
}

export function renderParticles(ctx, pool, camera) {
  ctx.save();
  // Rain splash rings
  for (let i = 0; i < pool.splashes.length; i++) {
    const s = pool.splashes[i];
    const progress = 1 - s.life / s.maxLife;
    const sx = s.x - camera.x;
    const sy = s.y - camera.y;
    ctx.strokeStyle = `rgba(176, 214, 232, ${(1 - progress) * 0.42})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 3 + progress * 11, 1.8 + progress * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crescent weapon slash trails
  for (let i = 0; i < pool.slashes.length; i++) {
    const sl = pool.slashes[i];
    const ratio = sl.life / sl.maxLife;
    const sx = sl.x - camera.x;
    const sy = sl.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(sl.angle);
    ctx.globalAlpha = Math.min(1, ratio * 1.45);

    ctx.strokeStyle = sl.color;
    ctx.lineWidth = 12 * ratio + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, sl.radius * 0.74, -0.92, 0.92);
    ctx.stroke();

    ctx.strokeStyle = '#fffdf4';
    ctx.lineWidth = 4.5 * ratio + 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, sl.radius * 0.78, -0.82, 0.82);
    ctx.stroke();
    ctx.restore();
  }

  // Sparks, chips, and fire embers
  for (let i = 0; i < pool.sparks.length; i++) {
    const p = pool.sparks[i];
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife * 1.4));
    const sx = p.x - camera.x;
    const sy = p.y - camera.y;
    ctx.globalAlpha = alpha;
    if (p.glow) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * 0.72, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(sx - p.size * 0.5, sy - p.size * 0.5, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;

  // Floating combat damage & resource pickup numbers
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < pool.texts.length; i++) {
    const t = pool.texts[i];
    const alpha = Math.min(1, (t.life / t.maxLife) * 1.8);
    const sx = t.x - camera.x;
    const sy = t.y - camera.y;
    const fontSize = Math.round(17 * t.scale);
    ctx.font = `bold ${fontSize}px Georgia, serif`;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(12, 16, 18, 0.92)';
    ctx.strokeText(t.text, sx, sy);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, sx, sy);
  }
  ctx.restore();
}
