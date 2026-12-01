// High-craft illustrated rendering for the Fen-Ranger player and 4 distinct original creatures.

export function renderPlayerRanger(ctx, player, inventory, camera, time) {
  const sx = player.x - camera.x;
  const sy = player.y - camera.y;
  const bob = Math.sin(player.walkCycle) * 2.2;
  const stride = Math.sin(player.walkCycle) * 4.5;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1.18, 1.18);

  // Soft ambient occlusion ground shadow
  ctx.fillStyle = 'rgba(5, 10, 14, 0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 19, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player.dodgeTimer > 0) {
    ctx.strokeStyle = 'rgba(255, 224, 142, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Articulated leather boots stepping beneath cloak
  ctx.fillStyle = '#3b2416';
  ctx.beginPath();
  ctx.ellipse(-6, 10 + stride * 0.4, 5, 3.6, 0, 0, Math.PI * 2);
  ctx.ellipse(6, 10 - stride * 0.4, 5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Held / swinging weapon (Ember Spear or Flint Axe)
  const weaponId = player.swingTimer > 0
    ? player.swingWeapon
    : inventory.tools.emberSpear ? 'emberSpear' : 'flintAxe';
  const swingProg = player.swingTimer > 0 ? 1 - player.swingTimer / player.swingDuration : 0;
  const weaponAngle = player.swingTimer > 0
    ? player.swingAngle - 1.15 + swingProg * 2.3
    : player.facing + 0.34;

  ctx.save();
  ctx.rotate(weaponAngle);
  if (weaponId === 'emberSpear') {
    ctx.strokeStyle = '#5c381c';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(44, 0);
    ctx.stroke();
    // Brass spear collar
    ctx.fillStyle = '#d9a448';
    ctx.fillRect(34, -4, 7, 8);
    // Blazing ember spearhead with hot white core
    ctx.fillStyle = '#ff9824';
    ctx.strokeStyle = '#471d08';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(39, -7.5);
    ctx.lineTo(62, 0);
    ctx.lineTo(39, 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.moveTo(43, -3);
    ctx.lineTo(56, 0);
    ctx.lineTo(43, 3);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = '#6c4322';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(32, 0);
    ctx.stroke();
    ctx.fillStyle = '#c4d6e0';
    ctx.strokeStyle = '#1f282e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(22, -2);
    ctx.lineTo(34, -13);
    ctx.lineTo(38, 0);
    ctx.lineTo(25, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Flowing oiled ranger cloak tail + rolled bedroll survival pack
  ctx.save();
  ctx.rotate(player.facing);
  ctx.fillStyle = '#1f4232';
  ctx.strokeStyle = '#0e1f17';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.quadraticCurveTo(-24, -14, -26, 0);
  ctx.quadraticCurveTo(-24, 14, -6, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Leather pack with bedroll & brass buckle
  ctx.fillStyle = '#734a28';
  ctx.beginPath();
  ctx.roundRect(-18, -10, 10, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c4a874';
  ctx.fillRect(-17, -9, 4, 18);
  ctx.restore();

  // Layered moss-green hooded shoulders with painterly highlight
  const cloakGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 17);
  cloakGrad.addColorStop(0, player.hitFlash > 0 ? '#ffc4b8' : '#468262');
  cloakGrad.addColorStop(1, player.hitFlash > 0 ? '#d9685a' : '#214734');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#102119';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, bob * 0.4, 16.5, 14.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Briar Mantle bronze-stitched shoulder pauldrons when crafted
  if (inventory.tools.briarMantle) {
    ctx.fillStyle = '#cfa04c';
    ctx.strokeStyle = '#38230a';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(-12, -2 + bob * 0.4, 7.2, 5, -0.35, 0, Math.PI * 2);
    ctx.ellipse(12, -2 + bob * 0.4, 7.2, 5, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe5a3';
    ctx.beginPath();
    ctx.arc(-13, -3 + bob * 0.4, 1.8, 0, Math.PI * 2);
    ctx.arc(13, -3 + bob * 0.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Amber scarf collar & pointed ranger hood
  ctx.fillStyle = '#d48e3a';
  ctx.beginPath();
  ctx.arc(0, -2 + bob * 0.4, 11.2, 0, Math.PI * 2);
  ctx.fill();

  const fx = Math.cos(player.facing);
  const fy = Math.sin(player.facing);
  ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#356b4e';
  ctx.strokeStyle = '#13241c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(fx * 1.8, -4.5 + bob * 0.4, 10.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hood brow rim & expressive eyes
  ctx.fillStyle = '#1c1816';
  ctx.beginPath();
  ctx.arc(fx * 5.2, -4.2 + fy * 4.2 + bob * 0.4, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffeec4';
  ctx.beginPath();
  ctx.arc(fx * 6.5 - fy * 2.6, -4.2 + fy * 5.2 + fx * 2.6 + bob * 0.4, 1.8, 0, Math.PI * 2);
  ctx.arc(fx * 6.5 + fy * 2.6, -4.2 + fy * 5.2 - fx * 2.6 + bob * 0.4, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Handheld glowing Brass Lantern
  if (inventory.tools.brassLantern) {
    const lx = Math.cos(player.facing + 0.85) * 16;
    const ly = Math.sin(player.facing + 0.85) * 16;
    ctx.fillStyle = '#d9a84a';
    ctx.strokeStyle = '#2e1e09';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(lx, ly, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 242, 168, ${0.86 + Math.sin(time * 12) * 0.14})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderOriginalCreature(ctx, c, camera, time) {
  const sx = c.x - camera.x;
  const sy = c.y - camera.y;
  const flash = c.hitFlash > 0;

  ctx.save();
  ctx.translate(sx, sy);

  // Soft contact shadow
  ctx.fillStyle = 'rgba(4, 8, 12, 0.54)';
  ctx.beginPath();
  ctx.ellipse(0, c.radius * 0.72, c.radius * 1.32, c.radius * 0.68, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tactical attack telegraph cone & aggro ground ring
  if (c.aggro) {
    const pulse = 0.46 + Math.sin(time * 9 + c.id) * 0.22;
    ctx.strokeStyle = c.kind === 'fenWraith'
      ? `rgba(102, 232, 255, ${pulse.toFixed(3)})`
      : c.lungeTimer > 0
      ? 'rgba(255, 212, 92, 0.95)'
      : `rgba(255, 84, 70, ${pulse.toFixed(3)})`;
    ctx.lineWidth = c.lungeTimer > 0 ? 3.4 : 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 6, c.radius * 1.54, c.radius * 0.96, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (c.kind === 'mireStalker' || c.kind === 'peatHulk') {
      ctx.save();
      ctx.rotate(c.facing);
      const coneGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, c.radius * 2.75);
      coneGrad.addColorStop(0, c.lungeTimer > 0 ? 'rgba(255, 196, 76, 0.36)' : 'rgba(255, 72, 62, 0.24)');
      coneGrad.addColorStop(1, 'rgba(255, 72, 62, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, c.radius * 2.75, -0.5, 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.scale(1.24, 1.24);
  ctx.rotate(c.facing);

  if (c.kind === 'mireStalker') {
    // Articulated 6-limbed Bog-Stalker predator with segmented carapace, dorsal bone spines & scythe claws
    const swing = Math.sin(c.animPhase) * 6;
    ctx.strokeStyle = flash ? '#ffe6ad' : '#18142b';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    for (let l = -1; l <= 1; l++) {
      const lx = l * 9;
      const bend = swing * (l === 0 ? -1 : 1);
      // Bent arachnid knee joints
      ctx.beginPath();
      ctx.moveTo(lx, -7); ctx.lineTo(lx + 4 + bend * 0.4, -18); ctx.lineTo(lx - 4 + bend, -29);
      ctx.moveTo(lx, 7); ctx.lineTo(lx + 4 - bend * 0.4, 18); ctx.lineTo(lx - 4 - bend, 29);
      ctx.stroke();
    }

    // Sweeping razor fore-scythes
    ctx.strokeStyle = '#d9d2be';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(14, -8); ctx.quadraticCurveTo(30, -20, 35, -6);
    ctx.moveTo(14, 8); ctx.quadraticCurveTo(30, 20, 35, 6);
    ctx.stroke();

    // Segmented chitin abdomen + muscular thorax
    const bodyGrad = ctx.createLinearGradient(-22, 0, 20, 0);
    bodyGrad.addColorStop(0, flash ? '#6a3c6e' : '#1d1633');
    bodyGrad.addColorStop(0.55, flash ? '#874c82' : '#3a2a5e');
    bodyGrad.addColorStop(1, flash ? '#a66498' : '#291f47');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = flash ? '#fff2b8' : '#9f87eb';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(-11, 0, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(7, 0, 15, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pale dorsal spine crest along back
    ctx.fillStyle = '#e8dfc4';
    for (const sxOff of [-14, -4, 5]) {
      ctx.beginPath();
      ctx.moveTo(sxOff - 3, 0); ctx.lineTo(sxOff + 4, -4); ctx.lineTo(sxOff + 4, 4);
      ctx.closePath();
      ctx.fill();
    }

    // Glowing emerald-jade compound predator eyes
    ctx.fillStyle = 'rgba(84, 255, 174, 0.42)';
    ctx.beginPath();
    ctx.arc(17, -5, 7.8, 0, Math.PI * 2);
    ctx.arc(17, 5, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#84ffcb';
    ctx.beginPath();
    ctx.arc(17, -5, 3.8, 0, Math.PI * 2);
    ctx.arc(17, 5, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'peatHulk') {
    // Colossal Moss-and-Basalt Siege Titan with magma fissure chest & crushing stone fists
    const stomp = Math.sin(c.animPhase * 0.7) * 5;

    // Massive jagged basalt fists
    ctx.fillStyle = flash ? '#73533d' : '#323b35';
    ctx.strokeStyle = flash ? '#ffebb3' : '#121714';
    ctx.lineWidth = 2.8;
    for (const [fx, fy] of [[20 + stomp, -24], [20 - stomp, 24]]) {
      ctx.beginPath();
      ctx.moveTo(fx - 12, fy - 7); ctx.lineTo(fx + 6, fy - 12);
      ctx.lineTo(fx + 14, fy); ctx.lineTo(fx + 5, fy + 12); ctx.lineTo(fx - 11, fy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing magma knuckles
      ctx.strokeStyle = '#ff9830';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(fx + 3, fy - 6); ctx.lineTo(fx + 9, fy); ctx.lineTo(fx + 3, fy + 6);
      ctx.stroke();
      ctx.strokeStyle = '#121714';
      ctx.lineWidth = 2.8;
    }

    // Craggy boulder torso
    const hulkGrad = ctx.createRadialGradient(-4, -4, 4, -2, 0, 30);
    hulkGrad.addColorStop(0, flash ? '#7a5940' : '#536154');
    hulkGrad.addColorStop(1, flash ? '#4f3828' : '#2a332d');
    ctx.fillStyle = hulkGrad;
    ctx.beginPath();
    ctx.moveTo(-28, -14); ctx.lineTo(-12, -27); ctx.lineTo(14, -23);
    ctx.lineTo(24, -8); ctx.lineTo(24, 8); ctx.lineTo(14, 23);
    ctx.lineTo(-12, 27); ctx.lineTo(-28, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Thick moss & vine shoulder plates
    ctx.fillStyle = '#4c7a45';
    ctx.beginPath();
    ctx.ellipse(-9, -15, 13, 8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-9, 15, 13, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Molten magma core + glowing fissure cracks radiating outward
    const pulse = 0.84 + Math.sin(time * 6 + c.id) * 0.16;
    ctx.strokeStyle = `rgba(255, 134, 24, ${pulse})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-18, -10); ctx.lineTo(-4, 0); ctx.lineTo(12, -10);
    ctx.moveTo(-16, 12); ctx.lineTo(-4, 0); ctx.lineTo(12, 10);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 154, 40, ${pulse})`;
    ctx.beginPath();
    ctx.arc(-4, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(-4, 0, 5.4, 0, Math.PI * 2);
    ctx.fill();

    // Fiery brow eyes
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath();
    ctx.arc(17, -6, 3.6, 0, Math.PI * 2);
    ctx.arc(17, 6, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'fenWraith') {
    // Spectral Hooded Frost Siren clutching a glowing cyan decoy soul-lantern
    const floatOff = Math.sin(time * 4.2 + c.id) * 4;
    ctx.translate(floatOff, 0);

    // Swirling frost aura ring on water/ground
    ctx.strokeStyle = 'rgba(134, 238, 255, 0.48)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Billowing tattered ghost-cloak ribbons
    for (let t = -2; t <= 2; t++) {
      ctx.strokeStyle = t % 2 === 0 ? 'rgba(92, 224, 252, 0.78)' : 'rgba(54, 156, 212, 0.65)';
      ctx.lineWidth = 4.2 - Math.abs(t) * 0.6;
      ctx.beginPath();
      ctx.moveTo(-4, t * 5.5);
      ctx.quadraticCurveTo(-20, t * 9 + Math.sin(time * 7 + t) * 5, -36, t * 5);
      ctx.stroke();
    }

    // Sculpted tattered spectral cowl & pointed ghost hood
    const cowlGrad = ctx.createRadialGradient(4, 0, 2, 0, 0, 22);
    cowlGrad.addColorStop(0, '#c8fbff');
    cowlGrad.addColorStop(0.45, '#3aa8cc');
    cowlGrad.addColorStop(1, '#184a6b');
    ctx.fillStyle = flash ? '#d8f8ff' : cowlGrad;
    ctx.strokeStyle = '#c4f9ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(10, -17, -14, -14);
    ctx.quadraticCurveTo(-8, 0, -14, 14);
    ctx.quadraticCurveTo(10, 17, 22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark recessed hood face + piercing ice-star eyes
    ctx.fillStyle = '#0c2336';
    ctx.beginPath();
    ctx.ellipse(9, 0, 7, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8ffff';
    ctx.beginPath();
    ctx.arc(11, -3, 2.3, 0, Math.PI * 2);
    ctx.arc(11, 3, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Extended skeletal claw holding counterfeit cyan lantern lure
    ctx.strokeStyle = '#a8e8f5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, 9); ctx.lineTo(25, 13);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(27, 13, 4.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Thorn-Boar: bristled woodland beast with muscular shoulders & curved ivory tusks
    const boarGrad = ctx.createLinearGradient(-20, 0, 20, 0);
    boarGrad.addColorStop(0, '#543424');
    boarGrad.addColorStop(1, '#8c5a3e');
    ctx.fillStyle = flash ? '#b57452' : boarGrad;
    ctx.strokeStyle = '#24150d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dorsal thorny ridge
    ctx.strokeStyle = '#3b2216';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 0); ctx.lineTo(10, 0);
    ctx.stroke();

    // Curved ivory tusks
    ctx.strokeStyle = '#f7eed4';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(15, -6); ctx.quadraticCurveTo(27, -13, 24, -2);
    ctx.moveTo(15, 6); ctx.quadraticCurveTo(27, 13, 24, 2);
    ctx.stroke();

    ctx.fillStyle = '#18100c';
    ctx.beginPath();
    ctx.arc(13, -5, 2.3, 0, Math.PI * 2);
    ctx.arc(13, 5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Crisp enemy health bar + tiny species nameplate when hostile so creatures read unmistakably!
  if (c.hp < c.maxHp || c.aggro) {
    const bw = c.kind === 'peatHulk' ? 62 : 48;
    const by = -c.radius * 1.32 - 16;
    ctx.fillStyle = 'rgba(10, 14, 18, 0.90)';
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = c.kind === 'fenWraith' ? '#6be8ff' : c.kind === 'peatHulk' ? '#ff9d38' : '#f25c50';
    ctx.fillRect(-bw / 2, by, bw * (c.hp / c.maxHp), 5);
  }
  ctx.restore();
}
