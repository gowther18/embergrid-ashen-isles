// Battle rendering: terrain tiles with procedural texture, move and
// attack overlays, unit sprites drawn per class, the turn-order strip,
// forecast panel, action buttons and combat log. All canvas, 1280x720.
'use strict';

EG.TILE = 64; EG.BX = 16; EG.BY = 108;
EG.tileAtPixel = function tileAtPixel(px, py) {
  const x = Math.floor((px - EG.BX) / EG.TILE);
  const y = Math.floor((py - EG.BY) / EG.TILE);
  return EG.inBoard(x, y) ? { x, y } : null;
};
EG.tileCenter = (x, y) => ({ px: EG.BX + x * EG.TILE + EG.TILE / 2,
                             py: EG.BY + y * EG.TILE + EG.TILE / 2 });

EG.panel = function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(29,21,15,0.94)';
  ctx.strokeStyle = '#8a613c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
};

EG.button = function button(ctx, x, y, w, h, label, action, opts) {
  const o = opts || {};
  ctx.fillStyle = o.disabled ? '#3a332c' : (o.fill || '#5a3d22');
  ctx.strokeStyle = o.disabled ? '#55504a' : '#d9a55c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = o.disabled ? '#8d8578' : '#ffe9c4';
  ctx.font = 'bold ' + (o.font || 16) + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1, w - 10);
  EG.buttons.push({ x, y, w, h, action, disabled: !!o.disabled });
};

EG.text = function text(ctx, str, x, y, size, color, align, bold) {
  ctx.fillStyle = color || '#f3e7cf';
  ctx.font = (bold ? 'bold ' : '') + size
    + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
};

// Deterministic speckle so tiles have texture without random flicker.
EG.hash2 = function hash2(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + (salt || 0) * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
};

EG.drawTile = function drawTile(ctx, b, x, y) {
  const terr = EG.terrainAt(b, x, y);
  const px = EG.BX + x * EG.TILE, py = EG.BY + y * EG.TILE;
  const pal = b.biome;
  ctx.fillStyle = terr.key === 'plain'
    ? ((x + y) % 2 ? pal.plain : pal.plainAlt) : pal[terr.key];
  ctx.fillRect(px, py, EG.TILE, EG.TILE);
  if ((x * 7 + y * 13) % 5 === 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(px + 10 + EG.hash2(x, y, 1) * 40,
      py + 10 + EG.hash2(y, x, 2) * 40, 4, 4);
  }
  const cx = px + 32, cy = py + 32;
  if (terr.key === 'forest') {
    [[-14, 6, 15], [12, 8, 18], [0, -8, 20]].forEach(([ox, oy, s]) => {
      ctx.fillStyle = '#24351f';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s * 0.55, cy + oy + s * 0.6);
      ctx.lineTo(cx + ox + s * 0.55, cy + oy + s * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff8a3c';
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy - s + 4, 2.6, 0, 7); ctx.fill();
    });
  } else if (terr.key === 'water') {
    ctx.strokeStyle = 'rgba(190,235,245,0.55)'; ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.arc(px + 16 + r * 16, py + 20 + (r % 2) * 22, 7, 0.2, 2.8);
      ctx.stroke();
    }
  } else if (terr.key === 'lava') {
    ctx.fillStyle = '#ffb03c';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(px + 12 + EG.hash2(x, y, i + 20) * 40,
        py + 12 + EG.hash2(y, x, i + 30) * 40, 4 + i, 0, 7);
      ctx.fill();
    }
  } else if (terr.key === 'high') {
    ctx.strokeStyle = 'rgba(255,240,210,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 8); ctx.lineTo(cx, cy - 8);
    ctx.lineTo(cx + 16, cy + 8); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 18); ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx + 16, cy + 18); ctx.stroke();
  } else if (terr.key === 'rubble') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    [[-14, 8, 12], [8, -6, 15], [14, 12, 9]].forEach(([ox, oy, s]) => {
      ctx.beginPath();
      ctx.moveTo(cx + ox - s, cy + oy + s * 0.6);
      ctx.lineTo(cx + ox, cy + oy - s * 0.7);
      ctx.lineTo(cx + ox + s, cy + oy + s * 0.6);
      ctx.closePath(); ctx.fill();
    });
  } else if (terr.key === 'bridge') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 15, 56, 3);
  } else if (terr.key === 'beacon') {
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(cx - 4, cy - 6, 8, 26);
    const glow = ctx.createRadialGradient(cx, cy - 14, 2, cx, cy - 14, 26);
    glow.addColorStop(0, 'rgba(255,214,110,0.95)');
    glow.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy - 14, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd66e';
    ctx.beginPath(); ctx.arc(cx, cy - 14, 7, 0, 7); ctx.fill();
  } else if (terr.key === 'wall') {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(px + 4, py + 4, 56, 12);
    ctx.fillRect(px + 4, py + 34, 56, 8);
  }
  ctx.strokeStyle = 'rgba(20,14,10,0.55)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, EG.TILE - 1, EG.TILE - 1);
  if (b.smoke.has(EG.key(x, y))) {
    ctx.fillStyle = 'rgba(200,200,210,0.55)';
    ctx.beginPath(); ctx.arc(cx - 10, cy, 20, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 12, cy - 6, 16, 0, 7); ctx.fill();
  }
};

// Weapon glyphs keep classes readable at thumbnail size.
EG.drawWeapon = function drawWeapon(ctx, weapon, cx, cy, s, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3.4 * s;
  ctx.lineCap = 'round';
  if (weapon === 'sword') {
    ctx.beginPath(); ctx.moveTo(cx, cy + 8 * s);
    ctx.lineTo(cx + 13 * s, cy - 15 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 4 * s, cy + 2 * s);
    ctx.lineTo(cx + 5 * s, cy + 9 * s); ctx.stroke();
  } else if (weapon === 'bow') {
    ctx.beginPath(); ctx.arc(cx + 2 * s, cy - 2 * s, 15 * s, -1.25, 1.25);
    ctx.stroke();
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 2 * s + 15 * s * Math.cos(-1.25),
      cy - 2 * s + 15 * s * Math.sin(-1.25));
    ctx.lineTo(cx + 2 * s + 15 * s * Math.cos(1.25),
      cy - 2 * s + 15 * s * Math.sin(1.25));
    ctx.stroke();
  } else if (weapon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(cx - 11 * s, cy - 15 * s); ctx.lineTo(cx + 13 * s, cy - 15 * s);
    ctx.lineTo(cx + 13 * s, cy + 2 * s); ctx.lineTo(cx + 1 * s, cy + 16 * s);
    ctx.lineTo(cx - 11 * s, cy + 2 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(cx + 1 * s, cy - 4 * s, 4.5 * s, 0, 7); ctx.fill();
  } else if (weapon === 'staff') {
    ctx.beginPath(); ctx.moveTo(cx - 4 * s, cy + 16 * s);
    ctx.lineTo(cx + 9 * s, cy - 12 * s); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 11 * s, cy - 15 * s, 6 * s, 0, 7); ctx.fill();
  } else if (weapon === 'lantern') {
    ctx.strokeRect(cx - 2 * s, cy - 14 * s, 15 * s, 20 * s);
    ctx.fillStyle = '#ffd66e';
    ctx.beginPath(); ctx.arc(cx + 5.5 * s, cy - 4 * s, 5 * s, 0, 7); ctx.fill();
  } else if (weapon === 'dagger') {
    ctx.beginPath(); ctx.moveTo(cx - 2 * s, cy + 6 * s);
    ctx.lineTo(cx + 12 * s, cy - 10 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 2 * s, cy + 10 * s);
    ctx.lineTo(cx + 14 * s, cy - 2 * s); ctx.stroke();
  } else if (weapon === 'hammer') {
    ctx.beginPath(); ctx.moveTo(cx - 5 * s, cy + 15 * s);
    ctx.lineTo(cx + 8 * s, cy - 8 * s); ctx.stroke();
    ctx.fillRect(cx + 1 * s, cy - 18 * s, 17 * s, 10 * s);
  } else if (weapon === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(cx + 8 * s, cy - 18 * s); ctx.lineTo(cx - 4 * s, cy + 1 * s);
    ctx.lineTo(cx + 3 * s, cy + 1 * s); ctx.lineTo(cx - 7 * s, cy + 17 * s);
    ctx.lineTo(cx + 10 * s, cy - 4 * s); ctx.lineTo(cx + 2 * s, cy - 4 * s);
    ctx.closePath(); ctx.fill();
  } else { // claw
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 7 * s, cy - 8 * s);
      ctx.quadraticCurveTo(cx + (i * 7 + 8) * s, cy + 2 * s,
        cx + i * 7 * s, cy + 13 * s);
      ctx.stroke();
    }
  }
};

EG.drawUnit = function drawUnit(ctx, b, unit, now) {
  const { px, py } = EG.tileCenter(unit.x, unit.y);
  const s = unit.scale || 1;
  const bob = Math.sin(now / 420 + unit.id * 1.7) * 1.6;
  const active = b.activeId === unit.id;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(px, py + 24 * s, 19 * s, 6 * s, 0, 0, 7);
  ctx.fill();
  ctx.strokeStyle = unit.side === 'warden' ? '#2ee6c8' : '#ff5340';
  ctx.lineWidth = active ? 4 : 2.6;
  ctx.beginPath(); ctx.ellipse(px, py + 24 * s, 21 * s, 7.5 * s, 0, 0, 7);
  ctx.stroke();
  if (active) {
    ctx.strokeStyle = '#ffd94c'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py + 2, 27 * s + Math.sin(now / 200) * 2, 0, 7);
    ctx.stroke();
  }
  // Robe body, head, hood trim, then the big class weapon.
  ctx.fillStyle = unit.color;
  ctx.beginPath();
  ctx.moveTo(px - 15 * s, py + 23 * s);
  ctx.quadraticCurveTo(px - 13 * s, py - 6 * s + bob, px - 6 * s, py - 13 * s + bob);
  ctx.lineTo(px + 8 * s, py - 13 * s + bob);
  ctx.quadraticCurveTo(px + 15 * s, py - 4 * s + bob, px + 15 * s, py + 23 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = unit.trim;
  ctx.fillRect(px - 15 * s, py + 17 * s, 30 * s, 5 * s);
  ctx.fillStyle = unit.side === 'warden' ? '#f2c79b' : '#c9beb2';
  ctx.beginPath(); ctx.arc(px + 1 * s, py - 19 * s + bob, 9.5 * s, 0, 7);
  ctx.fill();
  ctx.strokeStyle = unit.color; ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.arc(px + 1 * s, py - 20 * s + bob, 10.5 * s, 3.4, 6.0);
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.beginPath(); ctx.arc(px - 2.5 * s, py - 19 * s + bob, 1.6 * s, 0, 7);
  ctx.arc(px + 4.5 * s, py - 19 * s + bob, 1.6 * s, 0, 7); ctx.fill();
  EG.drawWeapon(ctx, unit.weapon, px + 13 * s, py - 2 * s + bob, s,
    unit.side === 'warden' ? '#fff3d6' : '#ffd9cf');
  // HP bar and status letters above the head.
  const bw = 46 * s, bx = px - bw / 2, by = py - 40 * s;
  ctx.fillStyle = 'rgba(10,8,6,0.8)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
  ctx.fillStyle = unit.side === 'warden' ? '#2ee6c8' : '#ff5340';
  ctx.fillRect(bx, by, bw * Math.max(0, unit.hp) / unit.maxhp, 7);
  const statuses = Object.keys(unit.status);
  statuses.forEach((key, i) => {
    const st = EG.STATUS[key];
    const sx = px - (statuses.length - 1) * 9 + i * 18;
    ctx.fillStyle = st.color;
    ctx.beginPath(); ctx.arc(sx, by - 11, 8, 0, 7); ctx.fill();
    EG.text(ctx, st.letter, sx, by - 10.5, 11, '#1d150f', 'center', true);
  });
  if (unit.boss) {
    EG.text(ctx, unit.name, px, by - 26, 15, '#ffd94c', 'center', true);
  }
};

EG.overlayTiles = function overlayTiles(ctx, tiles, fill, stroke) {
  tiles.forEach((t) => {
    const px = EG.BX + t.x * EG.TILE, py = EG.BY + t.y * EG.TILE;
    ctx.fillStyle = fill;
    ctx.fillRect(px + 2, py + 2, EG.TILE - 4, EG.TILE - 4);
    ctx.strokeStyle = stroke; ctx.lineWidth = 2;
    ctx.strokeRect(px + 2.5, py + 2.5, EG.TILE - 5, EG.TILE - 5);
  });
};

EG.drawTurnStrip = function drawTurnStrip(ctx, b) {
  EG.panel(ctx, 16, 56, 768, 46);
  EG.text(ctx, 'TURN ORDER', 28, 79, 13, '#d9a55c', 'left', true);
  const ids = b.order.filter((id) => {
    const u = b.units.find((w) => w.id === id);
    return u && u.hp > 0;
  });
  ids.slice(0, 13).forEach((id, i) => {
    const u = b.units.find((w) => w.id === id);
    const x = 144 + i * 48, y = 79;
    const isActive = b.activeId === id;
    const done = b.order.indexOf(id) < b.turnIdx;
    ctx.globalAlpha = done ? 0.35 : 1;
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(x, y, isActive ? 19 : 15, 0, 7); ctx.fill();
    ctx.strokeStyle = isActive ? '#ffd94c'
      : u.side === 'warden' ? '#2ee6c8' : '#ff5340';
    ctx.lineWidth = isActive ? 4 : 2.4;
    ctx.beginPath(); ctx.arc(x, y, isActive ? 19 : 15, 0, 7); ctx.stroke();
    EG.drawWeapon(ctx, u.weapon, x - 6, y + 2, 0.62, '#fff8ea');
    ctx.globalAlpha = 1;
    if (isActive) EG.text(ctx, '▼', x, 52, 14, '#ffd94c', 'center', true);
  });
};

EG.drawBattle = function drawBattle(ctx, now) {
  const b = EG.G.battle;
  const camp = EG.G.campaign;
  ctx.fillStyle = b.biome.sky;
  ctx.fillRect(0, 0, 1280, 720);
  // Top bar: title, mission, objective, round and enemies left.
  EG.panel(ctx, 16, 8, 1248, 42);
  EG.text(ctx, 'EMBERGRID', 30, 29, 26, '#ffd94c', 'left', true);
  EG.text(ctx, b.mission.name, 228, 29, 18, '#f3e7cf', 'left', true);
  const ashLeft = b.units.filter((u) => u.hp > 0 && u.side === 'ash').length;
  let goalLine = b.mission.goal;
  if (b.mission.objective === 'defend') {
    goalLine += ' · ' + Math.max(0, b.mission.rounds - b.round + 1)
      + ' rounds to hold';
  }
  if (b.mission.objective === 'rescue') {
    goalLine = b.freed ? 'Keeper free — reach the sky-gate (glowing tile)'
      : 'Free the caged keeper (top right)';
  }
  EG.text(ctx, goalLine, 782, 29, 15, '#c9e8dd', 'center');
  EG.text(ctx, 'Round ' + b.round + ' · Enemies left ' + ashLeft,
    1250, 29, 19, '#ffb03c', 'right', true);

  EG.drawTurnStrip(ctx, b);
  EG.panel(ctx, 796, 56, 468, 46);
  const active = EG.activeUnit();
  EG.text(ctx, active
    ? (active.side === 'warden' ? 'Your move: ' : 'Ashbound move: ')
      + active.name
    : '—', 812, 79, 19,
    active && active.side === 'warden' ? '#2ee6c8' : '#ff9a7a',
    'left', true);
  EG.text(ctx, camp.difficulty + ' · Gold ' + camp.gold,
    1250, 79, 16, '#d9c9a8', 'right');

  // Board tiles, objective markers, overlays, then units on top.
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    EG.drawTile(ctx, b, x, y);
  }
  if (b.captive && !b.freed) {
    const c = EG.tileCenter(b.captive.x, b.captive.y);
    ctx.strokeStyle = '#ffd94c'; ctx.lineWidth = 3;
    ctx.strokeRect(c.px - 20, c.py - 24, 40, 48);
    EG.text(ctx, 'KEEPER', c.px, c.py - 34, 12, '#ffd94c', 'center', true);
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath(); ctx.arc(c.px, c.py - 8, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#63c7a5';
    ctx.fillRect(c.px - 10, c.py + 2, 20, 20);
  }
  if (b.exit) {
    const c = EG.tileCenter(b.exit.x, b.exit.y);
    ctx.strokeStyle = '#2ee6c8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(c.px, c.py, 24 + Math.sin(now / 250) * 3, 0, 7);
    ctx.stroke();
    EG.text(ctx, 'EXIT', c.px, c.py, 14, '#2ee6c8', 'center', true);
  }
  if (active && active.side === 'warden' && !b.over) {
    if (!active.moved && b.mode !== 'ability') {
      const reach = EG.reachableTiles(b, active);
      const tiles = [...reach.values()]
        .filter((n) => n.cost > 0 && !EG.unitAt(b, n.x, n.y));
      EG.overlayTiles(ctx, tiles, 'rgba(64,140,255,0.27)', '#6ab0ff');
      if (b.hover && reach.has(EG.key(b.hover.x, b.hover.y))) {
        const path = EG.pathTo(reach, b.hover.x, b.hover.y);
        ctx.fillStyle = '#ffffff';
        path.forEach((p) => {
          const c = EG.tileCenter(p.x, p.y);
          ctx.beginPath(); ctx.arc(c.px, c.py, 5, 0, 7); ctx.fill();
        });
      }
    }
    if (!active.acted && b.mode !== 'ability') {
      const rng = EG.effectiveRange(b, active);
      const tiles = EG.rangeTiles(b, active, rng.lo, rng.hi)
        .filter((t) => !(t.x === active.x && t.y === active.y));
      EG.overlayTiles(ctx, tiles, 'rgba(255,70,50,0.32)', '#ff6e50');
    }
    if (b.mode === 'ability' && b.abilityKey) {
      const ab = EG.ABILITIES[b.abilityKey];
      const tiles = EG.rangeTiles(b, active, ab.rngMin, ab.rngMax);
      EG.overlayTiles(ctx, tiles, 'rgba(170,110,255,0.30)', '#c49aff');
      if (b.hover && ab.kind === 'blast') {
        const area = [[0,0],[1,0],[-1,0],[0,1],[0,-1]]
          .map(([dx, dy]) => ({ x: b.hover.x + dx, y: b.hover.y + dy }))
          .filter((t) => EG.inBoard(t.x, t.y));
        EG.overlayTiles(ctx, area, 'rgba(255,180,60,0.45)', '#ffd94c');
      }
    }
  }
  if (b.threatFor) {
    const foe = b.units.find((u) => u.id === b.threatFor && u.hp > 0);
    if (foe) {
      const reach = EG.reachableTiles(b, foe);
      const threat = new Set();
      reach.forEach((n) => {
        EG.rangeTiles(b, foe, foe.rngMin, foe.rngMax, n)
          .forEach((t) => threat.add(EG.key(t.x, t.y)));
      });
      EG.overlayTiles(ctx, [...threat].map((k) => {
        const [x, y] = k.split(',').map(Number); return { x, y };
      }), 'rgba(255,40,40,0.13)', 'rgba(255,80,60,0.4)');
    }
  }
  if (b.cursor) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(EG.BX + b.cursor.x * EG.TILE + 3,
      EG.BY + b.cursor.y * EG.TILE + 3, EG.TILE - 6, EG.TILE - 6);
  }
  b.units.filter((u) => u.hp > 0)
    .sort((a, c) => a.y - c.y)
    .forEach((u) => EG.drawUnit(ctx, b, u, now));
  // Particles and floating combat text.
  b.particles = b.particles.filter((p) => p.life > 0);
  b.particles.forEach((p) => {
    p.x += p.vx; p.y += p.vy; p.vy += 0.004; p.life -= 0.03;
    const c = EG.tileCenter(p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(c.px, c.py, 4, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  });
  b.floaters = b.floaters.filter((f) => now - f.born < 1300);
  b.floaters.forEach((f) => {
    const c = EG.tileCenter(f.x, f.y);
    const rise = (now - f.born) / 1300 * 44;
    ctx.globalAlpha = 1 - (now - f.born) / 1300;
    EG.text(ctx, f.text, c.px, c.py - 52 - rise, 21, f.color,
      'center', true);
    ctx.globalAlpha = 1;
  });
  EG.drawSidePanel(ctx, b, active);
  EG.text(ctx, 'Click blue tile to move · click a foe in red range to '
    + 'preview damage · Arrows/WASD cursor · Enter confirm · Esc cancel · '
    + 'Space end turn · 1-2 abilities · H help · M mute',
    640, 702, 14.5, '#c9b48c', 'center');
};

// Right-hand panel: active unit card, forecast or action buttons,
// hovered terrain, and the last combat log lines.
EG.drawSidePanel = function drawSidePanel(ctx, b, active) {
  const camp = EG.G.campaign;
  EG.panel(ctx, 796, 108, 468, 576);
  let y = 132;
  if (active) {
    const kindName = active.side === 'warden'
      ? EG.CLASSES[active.cls].name + ' · Lv ' + active.level
      : (active.boss ? 'BOSS · ' : '') + active.name;
    EG.text(ctx, active.name, 816, y, 24,
      active.side === 'warden' ? '#2ee6c8' : '#ff9a7a', 'left', true);
    EG.text(ctx, kindName, 1244, y, 15, '#d9c9a8', 'right');
    y += 30;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(816, y - 8, 428, 16);
    ctx.fillStyle = active.side === 'warden' ? '#2ee6c8' : '#ff5340';
    ctx.fillRect(816, y - 8, 428 * active.hp / active.maxhp, 16);
    EG.text(ctx, 'HP ' + active.hp + ' / ' + active.maxhp, 1030, y,
      15, '#ffffff', 'center', true);
    y += 28;
    EG.text(ctx, 'ATK ' + active.atk + '   DEF ' + active.def
      + '   SPD ' + active.spd + '   MOVE ' + EG.moveBudget(active)
      + '   RANGE ' + active.rngMin + '-' + active.rngMax
      + '   HIT ' + active.hit + '   CRIT ' + active.crit + '%',
      816, y, 15, '#f3e7cf', 'left', true);
    y += 26;
    const st = Object.keys(active.status)
      .map((k) => EG.STATUS[k].name).join(', ');
    const terr = EG.terrainAt(b, active.x, active.y);
    EG.text(ctx, 'Standing on ' + terr.name
      + (st ? ' · ' + st : ''), 816, y, 15, '#c9e8dd');
    y += 14;
  }
  ctx.strokeStyle = '#8a613c'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(816, y); ctx.lineTo(1244, y); ctx.stroke();
  y += 26;

  if (b.mode === 'forecast' && b.forecast) {
    const att = b.units.find((u) => u.id === b.forecast.attId);
    const def = b.units.find((u) => u.id === b.forecast.defId);
    const f = EG.forecast(b, att, def, {});
    EG.text(ctx, 'DAMAGE FORECAST', 816, y, 17, '#ffd94c', 'left', true);
    y += 32;
    EG.text(ctx, att.name + '  →  ' + def.name, 816, y, 19,
      '#ffffff', 'left', true);
    y += 36;
    EG.text(ctx, 'Damage ' + f.dmg, 816, y, 26, '#ffb03c', 'left', true);
    EG.text(ctx, 'Hit ' + f.hit + '%', 1000, y, 26, '#7de8b0',
      'left', true);
    EG.text(ctx, 'Crit ' + f.crit + '% (' + f.critDmg + ')', 1112, y,
      19, '#ffd94c', 'left', true);
    y += 34;
    EG.text(ctx, def.name + ' HP ' + def.hp + ' → '
      + Math.max(0, def.hp - f.dmg)
      + (f.dmg >= def.hp ? '  KO!' : ''), 816, y, 17, '#f3e7cf');
    y += 30;
    EG.text(ctx, f.counter
      ? 'Counterattack: ' + f.counter.dmg + ' damage at '
        + f.counter.hit + '% hit'
      : 'No counterattack — out of their range', 816, y, 16,
      f.counter ? '#ff9a7a' : '#9ad17d');
    y += 28;
    f.notes.slice(0, 3).forEach((note) => {
      EG.text(ctx, '· ' + note, 816, y, 15, '#c9e8dd');
      y += 23;
    });
    y += 6;
    EG.button(ctx, 816, y, 204, 48, '⚔  CONFIRM ATTACK',
      () => EG.confirmForecast(), { fill: '#7a3a1e', font: 17 });
    EG.button(ctx, 1040, y, 204, 48, 'Cancel (Esc)', () => {
      b.mode = 'idle'; b.forecast = null;
    }, { font: 17 });
    y += 66;
  } else if (active && active.side === 'warden' && !b.over) {
    EG.text(ctx, b.mode === 'ability'
      ? 'Choose a target for ' + EG.ABILITIES[b.abilityKey].name
      : 'ACTIONS  (move and act in any order)', 816, y, 16,
      '#ffd94c', 'left', true);
    y += 16;
    const abilities = EG.abilitiesOf(active.cls, active.level);
    abilities.forEach((ab, i) => {
      const cd = active.cd[ab.key] || 0;
      y += 30;
      EG.button(ctx, 816, y - 22, 428, 44,
        (i + 1) + '. ' + ab.def.name
        + (cd ? '  (cooldown ' + cd + ')' : '  — ' + ab.def.text),
        () => {
          if (ab.def.kind === 'self') EG.useAbility(active, ab.key,
            active.x, active.y);
          else { b.mode = 'ability'; b.abilityKey = ab.key; }
        },
        { disabled: active.acted || cd > 0, font: 14.5,
          fill: b.abilityKey === ab.key ? '#5a3d7a' : '#5a3d22' });
      y += 22;
    });
    if (active.level < 3) {
      y += 24;
      EG.text(ctx, 'Second ability unlocks at level 3.', 816, y, 14,
        '#a89878');
    }
    y += 34;
    EG.button(ctx, 816, y - 22, 204, 44,
      'Potion +16 HP (' + camp.potions + ')', () => {
        if (camp.potions > 0 && !active.acted) {
          camp.potions--; active.acted = true;
          active.hp = Math.min(active.maxhp, active.hp + 16);
          EG.audio.heal();
          EG.floater(active, '+16 HP', '#7de8b0');
          EG.afterAction();
        }
      }, { disabled: camp.potions <= 0 || active.acted, font: 15 });
    EG.button(ctx, 1040, y - 22, 204, 44,
      'Elixir: reset CDs (' + camp.elixirs + ')', () => {
        if (camp.elixirs > 0) {
          camp.elixirs--;
          Object.keys(active.cd).forEach((k) => { active.cd[k] = 0; });
          EG.audio.heal();
        }
      }, { disabled: camp.elixirs <= 0, font: 15 });
    y += 56;
    EG.button(ctx, 816, y - 22, 204, 48, 'END TURN (Space)',
      () => EG.endActivation(), { fill: '#2e5a4a', font: 16 });
    EG.button(ctx, 1040, y - 22, 204, 48,
      EG.G.speedFast ? 'Enemy speed: FAST' : 'Enemy speed: normal',
      () => { EG.G.speedFast = !EG.G.speedFast; }, { font: 15 });
    y += 44;
  } else if (active) {
    EG.text(ctx, 'The ashbound are moving…', 816, y, 18, '#ff9a7a');
    EG.text(ctx, 'They hunt the weak, mend their own, and slam',
      816, y + 30, 15, '#d9c9a8');
    EG.text(ctx, 'clustered wardens. Spread out!', 816, y + 54, 15,
      '#d9c9a8');
    y += 96;
  }

  // Hovered tile / terrain card.
  const probe = b.hover || b.cursor;
  if (probe) {
    const terr = EG.terrainAt(b, probe.x, probe.y);
    const occ = EG.unitAt(b, probe.x, probe.y);
    EG.text(ctx, terr.name + (occ ? ' — ' + occ.name + ' (HP '
      + occ.hp + '/' + occ.maxhp + ')' : ''), 816, y, 16,
      '#ffd94c', 'left', true);
    y += 24;
    EG.text(ctx, terr.blurb, 816, y, 14.5, '#d9c9a8');
    y += 30;
  }
  ctx.strokeStyle = '#8a613c';
  ctx.beginPath(); ctx.moveTo(816, y); ctx.lineTo(1244, y); ctx.stroke();
  y += 24;
  EG.text(ctx, 'COMBAT LOG', 816, y, 14, '#d9a55c', 'left', true);
  y += 24;
  const logLines = Math.max(2, Math.min(5,
    Math.floor((676 - y) / 22)));
  b.log.slice(-logLines).forEach((line) => {
    EG.text(ctx, line, 816, y, 14.5, '#e8dcc2');
    y += 22;
  });
};
